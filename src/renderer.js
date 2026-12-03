// ---------------------------------------------------------------------------
// renderer.js — WebGPU plumbing: device, pipelines, shadow map, MSAA resolve.
// ---------------------------------------------------------------------------

import { buildShaderSources, GLOBALS_BYTES, MATERIAL_BYTES, INSTANCE_STRIDE, MESH_STRIDE } from './shaders.js';
import { m4mul, m4ortho, m4lookAt, m4invert } from './math.js';
import { DECK_PIN } from './sway.js';

const SHADOW_SIZE = 2048;

export class Renderer {
  constructor() {
    this.ready = false;
  }

  async init(canvas) {
    this.canvas = canvas;
    if (!navigator.gpu) {
      throw new Error('WebGPU is not available in this browser. Try Chrome/Edge 113+, or Safari 26+.');
    }
    this.adapter = await navigator.gpu.requestAdapter();
    if (!this.adapter) throw new Error('No WebGPU adapter found.');
    this.device = await this.adapter.requestDevice();
    this.device.lost.then((info) => {
      console.error('WebGPU device lost:', info.message);
      if (this.onDeviceLost) this.onDeviceLost(info);
    });

    this.context = canvas.getContext('webgpu');
    if (!this.context) throw new Error('Could not get a WebGPU context from the canvas.');
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.gamma = this.format.endsWith('-srgb') ? 1.0 : 2.2;
    this.sampleCount = Math.min(4, this.device.limits.maxSampleCount || 1);

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.pixelRatio = dpr;
    this.resize();

    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: 'opaque',
    });

    const sources = buildShaderSources(this.gamma);
    const dev = this.device;
    const mk = (code) => dev.createShaderModule({ code });
    this.modScene = mk(sources.scene);
    this.modShadow = mk(sources.shadow);
    this.modSky = mk(sources.sky);
    this.modTerrain = mk(sources.terrain);
    this.modWater = mk(sources.water);

    // ---- bind group layouts (explicit, shared across pipelines) ----
    this.globalLayout = dev.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform' },
        },
        {
          binding: 1,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { sampleType: 'depth' },
        },
        {
          binding: 2,
          visibility: GPUShaderStage.FRAGMENT,
          sampler: { type: 'comparison' },
        },
      ],
    });
    // depth-only shadow pass: uniform-only group (it renders INTO tShadow,
    // so it must not bind the texture)
    this.shadowGlobalLayout = dev.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX,
          buffer: { type: 'uniform' },
        },
      ],
    });
    this.materialLayout = dev.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform' },
        },
      ],
    });

    // ---- shadow map ----
    this.shadowTex = dev.createTexture({
      size: [SHADOW_SIZE, SHADOW_SIZE],
      format: 'depth32float',
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.shadowView = this.shadowTex.createView();
    this.shadowSamp = dev.createSampler({
      compare: 'less',
      magFilter: 'nearest',
      minFilter: 'nearest',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    });

    // ---- vertex state ----
    this.vertexLayout = [
      {
        arrayStride: MESH_STRIDE,
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'float32x3' },
          { shaderLocation: 1, offset: 12, format: 'float32x3' },
          { shaderLocation: 2, offset: 24, format: 'float32x4' },
        ],
      },
    ];
    this.instanceAttribute = {
      arrayStride: INSTANCE_STRIDE,
      stepMode: 'instance',
      attributes: [
        { shaderLocation: 3, offset: 0, format: 'float32x4' },
        { shaderLocation: 4, offset: 16, format: 'float32x4' },
        { shaderLocation: 5, offset: 32, format: 'float32x4' },
        { shaderLocation: 6, offset: 48, format: 'float32x4' },
        { shaderLocation: 7, offset: 64, format: 'float32x4' },
      ],
    };

    const depthState = { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' };
    const prim = { topology: 'triangle-list', cullMode: 'none', frontFace: 'ccw' };

    const layoutTwo = [this.globalLayout, this.materialLayout];
    const layoutTwoShadow = [this.shadowGlobalLayout, this.materialLayout];
    const layoutOne = [this.globalLayout];

    this.pSky = dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layoutOne }),
      vertex: { module: this.modSky, entryPoint: 'vsSky' },
      fragment: { module: this.modSky, entryPoint: 'fsSky', targets: [{ format: this.format }] },
      primitive: prim,
      depthStencil: { ...depthState, depthWriteEnabled: false, depthCompare: 'always' },
    });
    this.pTerrain = dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layoutOne }),
      vertex: { module: this.modTerrain, entryPoint: 'vsTerrain', buffers: this.vertexLayout },
      fragment: { module: this.modTerrain, entryPoint: 'fsTerrain', targets: [{ format: this.format }] },
      primitive: prim,
      depthStencil: depthState,
    });
    this.pWater = dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layoutOne }),
      vertex: { module: this.modWater, entryPoint: 'vsWater', buffers: this.vertexLayout },
      fragment: { module: this.modWater, entryPoint: 'fsWater', targets: [{ format: this.format }] },
      primitive: prim,
      depthStencil: depthState,
    });
    this.pScene = dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layoutTwo }),
      vertex: { module: this.modScene, entryPoint: 'vsMain', buffers: this.vertexLayout },
      fragment: { module: this.modScene, entryPoint: 'fsMain', targets: [{ format: this.format }] },
      primitive: prim,
      depthStencil: depthState,
    });
    this.pSceneInst = dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layoutTwo }),
      vertex: { module: this.modScene, entryPoint: 'vsInst', buffers: [this.vertexLayout[0], this.instanceAttribute] },
      fragment: { module: this.modScene, entryPoint: 'fsMain', targets: [{ format: this.format }] },
      primitive: prim,
      depthStencil: depthState,
    });
    // depth-only pipelines still must declare their attachment state
    const shadowDepth = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' };
    this.pShadow = dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layoutTwoShadow }),
      vertex: { module: this.modShadow, entryPoint: 'vsShadow', buffers: this.vertexLayout },
      primitive: prim,
      depthStencil: shadowDepth,
    });
    this.pShadowInst = dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layoutTwoShadow }),
      vertex: { module: this.modShadow, entryPoint: 'vsShadowInst', buffers: [this.vertexLayout[0], this.instanceAttribute] },
      primitive: prim,
      depthStencil: shadowDepth,
    });

    // ---- global uniform ring (3 frames in flight) ----
    this.ringSize = 3;
    this.globalUBs = [];
    this.globalBGs = [];
    this.shadowBGs = [];
    for (let i = 0; i < this.ringSize; i++) {
      const ub = dev.createBuffer({ size: GLOBALS_BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const bg = dev.createBindGroup({
        layout: this.globalLayout,
        entries: [
          { binding: 0, resource: { buffer: ub } },
          { binding: 1, resource: this.shadowView },
          { binding: 2, resource: this.shadowSamp },
        ],
      });
      const bgShadow = dev.createBindGroup({
        layout: this.shadowGlobalLayout,
        entries: [{ binding: 0, resource: { buffer: ub } }],
      });
      this.globalUBs.push(ub);
      this.globalBGs.push(bg);
      this.shadowBGs.push(bgShadow);
    }
    this.ringIdx = 0;
    this.globalsData = new Float32Array(GLOBALS_BYTES / 4);

    dev.pushErrorScope('validation');
    this.ready = true;
  }

  popErrors() {
    return this.device.popErrorScope();
  }

  resize() {
    const c = this.canvas;
    const w = Math.max(1, Math.floor(c.clientWidth * this.pixelRatio));
    const h = Math.max(1, Math.floor(c.clientHeight * this.pixelRatio));
    if (c.width === w && c.height === h && this.msaaColor) return;
    c.width = w;
    c.height = h;
    if (!this.device) return;
    const dev = this.device;
    if (this.msaaColor) { this.msaaColor.destroy(); this.msaaDepth.destroy(); this.depthTex?.destroy(); }
    if (this.sampleCount > 1) {
      this.msaaColor = dev.createTexture({
        size: [w, h], sampleCount: this.sampleCount, format: this.format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
      this.msaaDepth = dev.createTexture({
        size: [w, h], sampleCount: this.sampleCount, format: 'depth24plus',
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
      this.msaaColorView = this.msaaColor.createView();
      this.msaaDepthView = this.msaaDepth.createView();
    } else {
      this.msaaColor = null;
      this.msaaDepth = null;
      this.depthTex = dev.createTexture({
        size: [w, h], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
      this.depthView = this.depthTex.createView();
    }
  }

  // upload a static mesh + its material uniform
  uploadMesh(name, mb, matDef, capacity = 0) {
    const dev = this.device;
    const { positions, normals, colors, indices } = mb.toArray();
    const vbuf = dev.createBuffer({
      size: positions.byteLength + normals.byteLength + colors.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    // interleave into one buffer (stride 40)
    const inter = new Float32Array(mb.vertexCount * 10);
    for (let i = 0; i < mb.vertexCount; i++) {
      const o = i * 10;
      inter[o] = positions[i * 3]; inter[o + 1] = positions[i * 3 + 1]; inter[o + 2] = positions[i * 3 + 2];
      inter[o + 3] = normals[i * 3]; inter[o + 4] = normals[i * 3 + 1]; inter[o + 5] = normals[i * 3 + 2];
      inter[o + 6] = colors[i * 4]; inter[o + 7] = colors[i * 4 + 1];
      inter[o + 8] = colors[i * 4 + 2]; inter[o + 9] = colors[i * 4 + 3];
    }
    dev.queue.writeBuffer(vbuf, 0, inter);
    const ibuf = dev.createBuffer({
      size: indices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    dev.queue.writeBuffer(ibuf, 0, indices);

    // material uniform
    const mat = new Float32Array(16);
    mat[0] = matDef.albedo[0]; mat[1] = matDef.albedo[1]; mat[2] = matDef.albedo[2]; mat[3] = 0;
    mat[4] = matDef.emissive[0]; mat[5] = matDef.emissive[1]; mat[6] = matDef.emissive[2];
    mat[7] = matDef.pulse ? 1 : 0;
    mat[8] = matDef.roughness; mat[9] = matDef.metallic;
    mat[10] = matDef.useVertexColor ? 1 : 0; mat[11] = matDef.isCable ? 1 : 0;
    mat[12] = matDef.useInstanceColor ? 1 : 0;
    const matUB = dev.createBuffer({ size: MATERIAL_BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    dev.queue.writeBuffer(matUB, 0, mat);
    const matBG = dev.createBindGroup({
      layout: this.materialLayout,
      entries: [{ binding: 0, resource: { buffer: matUB } }],
    });

    const meshObj = {
      name, vbuf, ibuf, vcount: mb.vertexCount, icount: mb.indexCount,
      matUB, matBG,
    };

    if (capacity > 0) {
      meshObj.instanceBuf = dev.createBuffer({
        size: capacity * INSTANCE_STRIDE,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
      meshObj.capacity = capacity;
    }
    return meshObj;
  }

  destroyMesh(meshObj) {
    meshObj.vbuf.destroy();
    meshObj.ibuf.destroy();
    meshObj.matUB.destroy();
    if (meshObj.instanceBuf) meshObj.instanceBuf.destroy();
  }

  computeShadowVP(sunDir, cfg) {
    // fit an ortho frustum around the bridge + immediate headlands
    const hx = cfg.deckEnd + 70;
    const hy0 = -30, hy1 = cfg.towerTopY + 50;
    const hz = 300;
    const center = [0, (hy0 + hy1) / 2, 0];
    const eye = [
      center[0] - sunDir[0] * 2800,
      center[1] - sunDir[1] * 2800,
      center[2] - sunDir[2] * 2800,
    ];
    const view = m4lookAt(eye, center, [0, 1, 0]);
    // project the 8 box corners into view space
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const sx of [-hx, hx]) {
      for (const sy of [hy0, hy1]) {
        for (const sz of [-hz, hz]) {
          const x = sx - center[0], y = sy - center[1], z = sz - center[2];
          const vx = view[0] * x + view[4] * y + view[8] * z + view[12];
          const vy = view[1] * x + view[5] * y + view[9] * z + view[13];
          const vz = view[2] * x + view[6] * y + view[10] * z + view[14];
          minX = Math.min(minX, vx); maxX = Math.max(maxX, vx);
          minY = Math.min(minY, vy); maxY = Math.max(maxY, vy);
          minZ = Math.min(minZ, vz); maxZ = Math.max(maxZ, vz);
        }
      }
    }
    const pad = 20;
    minX -= pad; maxX += pad; minY -= pad; maxY += pad;
    // snap to texel grid to reduce shimmering
    const texelX = (maxX - minX) / SHADOW_SIZE;
    const texelY = (maxY - minY) / SHADOW_SIZE;
    minX = Math.floor(minX / texelX) * texelX;
    minY = Math.floor(minY / texelY) * texelY;
    const near = Math.max(1, -maxZ - 40);   // vz is negative in front of camera
    const far = -minZ + 40;
    const proj = m4ortho(minX, maxX, minY, maxY, near, far);
    return m4mul(proj, view);
  }

  frame(cam, sway, palette, world, cfg) {
    if (!this.ready) return;
    const dev = this.device;

    // ---- globals ----
    this.resize();
    const g = this.globalsData;
    const vp = m4mul(cam.proj, cam.view);
    const ivp = m4invert(vp);
    g.set(cam.proj, 0);
    g.set(ivp, 16);
    g[32] = cam.eye[0]; g[33] = cam.eye[1]; g[34] = cam.eye[2]; g[35] = 0;
    g[36] = palette.sunDir[0]; g[37] = palette.sunDir[1]; g[38] = palette.sunDir[2]; g[39] = 0;
    g[40] = palette.sunColor[0]; g[41] = palette.sunColor[1]; g[42] = palette.sunColor[2];
    g[43] = palette.sunIntensity;
    g[44] = palette.zenith[0]; g[45] = palette.zenith[1]; g[46] = palette.zenith[2]; g[47] = 0;
    g[48] = palette.horizon[0]; g[49] = palette.horizon[1]; g[50] = palette.horizon[2]; g[51] = 0;
    g[52] = palette.fog[0]; g[53] = palette.fog[1]; g[54] = palette.fog[2];
    g[55] = 1.0 / 4600.0; // fog density
    g[56] = palette.ambientTop[0]; g[57] = palette.ambientTop[1]; g[58] = palette.ambientTop[2]; g[59] = 0;
    g[60] = palette.ambientBottom[0]; g[61] = palette.ambientBottom[1]; g[62] = palette.ambientBottom[2]; g[63] = 0;
    const shadowVP = this.computeShadowVP(palette.sunDir, cfg);
    g.set(shadowVP, 64);
    g[80] = sway.time; g[81] = sway.env; g[82] = cfg.deckY; g[83] = DECK_PIN;
    g[84] = 1.0 / SHADOW_SIZE; g[85] = 1.05; g[86] = 0; g[87] = 0;

    const ring = this.ringIdx;
    dev.queue.writeBuffer(this.globalUBs[ring], 0, g);
    this.ringIdx = (ring + 1) % this.ringSize;
    const bg0 = this.globalBGs[ring];

    const enc = dev.createCommandEncoder();

    // ---- upload dynamic instance data ----
    for (const grp of world.traffic.byType) {
      if (grp.meshObj.instanceBuf && grp.count > 0) {
        dev.queue.writeBuffer(grp.meshObj.instanceBuf, 0, grp.instances.subarray(0, grp.count * 20));
      }
    }

    // ---- shadow pass ----
    {
      const pass = enc.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: {
          view: this.shadowView,
          depthClearValue: 1.0,
          depthLoadOp: 'clear',
          depthStoreOp: 'store',
        },
      });
      pass.setBindGroup(0, this.shadowBGs[ring]);
      const solids = [world.terrainMesh, ...world.bridgeBuckets];
      for (const m of solids) {
        pass.setPipeline(this.pShadow);
        pass.setBindGroup(1, m.matBG);
        pass.setVertexBuffer(0, m.vbuf);
        pass.setIndexBuffer(m.ibuf, 'uint32');
        pass.drawIndexed(m.icount, 1, 0, 0, 0);
      }
      // instanced casters: trees + cars
      const drawInst = (m) => {
        if (m.count <= 0 || !m.instanceBuf) return;
        pass.setPipeline(this.pShadowInst);
        pass.setBindGroup(1, m.matBG);
        pass.setVertexBuffer(0, m.vbuf);
        pass.setVertexBuffer(1, m.instanceBuf);
        pass.setIndexBuffer(m.ibuf, 'uint32');
        pass.drawIndexed(m.icount, m.count, 0, 0, 0);
      };
      drawInst(world.trees);
      for (const grp of world.traffic.byType) {
        if (grp.count <= 0) continue;
        const m = grp.meshObj;
        pass.setPipeline(this.pShadowInst);
        pass.setBindGroup(1, m.matBG);
        pass.setVertexBuffer(0, m.vbuf);
        pass.setVertexBuffer(1, m.instanceBuf);
        pass.setIndexBuffer(m.ibuf, 'uint32');
        pass.drawIndexed(m.icount, grp.count, 0, 0, 0);
      }
      pass.end();
    }

    // ---- main pass ----
    {
      const swapView = this.context.getCurrentTexture().createView();
      const desc = this.msaaColor
        ? {
          colorAttachments: [{
            view: this.msaaColorView,
            resolveTarget: swapView,
            clearValue: { r: 0, g: 0, b: 0, a: 1 },
          }],
          depthStencilAttachment: {
            view: this.msaaDepthView,
            depthClearValue: 1.0, depthLoadOp: 'clear', depthStoreOp: 'discard',
          },
        }
        : {
          colorAttachments: [{
            view: swapView,
            clearValue: { r: 0, g: 0, b: 0, a: 1 },
            loadOp: 'clear', storeOp: 'store',
          }],
          depthStencilAttachment: {
            view: this.depthView,
            depthClearValue: 1.0, depthLoadOp: 'clear', depthStoreOp: 'discard',
          },
        };
      const pass = enc.beginRenderPass(desc);
      pass.setBindGroup(0, bg0);

      // sky
      pass.setPipeline(this.pSky);
      pass.draw(3, 1, 0, 0);

      // terrain
      pass.setPipeline(this.pTerrain);
      pass.setVertexBuffer(0, world.terrainMesh.vbuf);
      pass.setIndexBuffer(world.terrainMesh.ibuf, 'uint32');
      pass.drawIndexed(world.terrainMesh.icount, 1, 0, 0, 0);

      // water
      pass.setPipeline(this.pWater);
      pass.setVertexBuffer(0, world.waterMesh.vbuf);
      pass.setIndexBuffer(world.waterMesh.ibuf, 'uint32');
      pass.drawIndexed(world.waterMesh.icount, 1, 0, 0, 0);

      // bridge buckets
      for (const m of world.bridgeBuckets) {
        pass.setPipeline(this.pScene);
        pass.setBindGroup(1, m.matBG);
        pass.setVertexBuffer(0, m.vbuf);
        pass.setIndexBuffer(m.ibuf, 'uint32');
        pass.drawIndexed(m.icount, 1, 0, 0, 0);
      }

      // trees
      if (world.trees.count > 0 && world.trees.instanceBuf) {
        pass.setPipeline(this.pSceneInst);
        pass.setBindGroup(1, world.trees.matBG);
        pass.setVertexBuffer(0, world.trees.vbuf);
        pass.setVertexBuffer(1, world.trees.instanceBuf);
        pass.setIndexBuffer(world.trees.ibuf, 'uint32');
        pass.drawIndexed(world.trees.icount, world.trees.count, 0, 0, 0);
      }

      // cars
      for (const grp of world.traffic.byType) {
        if (grp.count <= 0) continue;
        pass.setPipeline(this.pSceneInst);
        pass.setBindGroup(1, grp.meshObj.matBG);
        pass.setVertexBuffer(0, grp.meshObj.vbuf);
        pass.setVertexBuffer(1, grp.meshObj.instanceBuf);
        pass.setIndexBuffer(grp.meshObj.ibuf, 'uint32');
        pass.drawIndexed(grp.meshObj.icount, grp.count, 0, 0, 0);
      }

      pass.end();
    }

    dev.queue.submit([enc.finish()]);
  }
}