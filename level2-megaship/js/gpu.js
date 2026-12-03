// ============ gpu.js — WebGPU device init + buffer helpers ============

export async function createGPU(canvas) {
  if (!navigator.gpu) {
    throw new Error('WebGPU is not available in this browser. Try the latest Chrome, Edge, or Firefox (141+), and make sure hardware acceleration is on.');
  }
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('No suitable WebGPU adapter found — GPU access may be blocked.');
  const device = await adapter.requestDevice();
  device.lost.then((info) => {
    if (info.reason !== 'destroyed') {
      window.__gpuLost = true;
      console.error('WebGPU device lost:', info.message);
    }
  });
  const context = canvas.getContext('webgpu');
  if (!context) throw new Error('Could not create WebGPU context.');
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  return { device, context, format, adapter };
}

export function makeBuffer(device, data, usage) {
  const buf = device.createBuffer({
    size: data.byteLength,
    usage: usage ?? (GPUBufferUsage.COPY_DST | GPUBufferUsage.VERTEX | GPUBufferUsage.INDEX),
    mappedAtCreation: true,
  });
  new Uint8Array(buf.getMappedRange()).set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  buf.unmap();
  return buf;
}

export function makeStorageBuffer(device, sizeBytes) {
  return device.createBuffer({ size: sizeBytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
}

export function makeUniformBuffer(device, sizeBytes) {
  return device.createBuffer({ size: sizeBytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
}

// Interleaved vertex layout (all meshes share it), 17 floats = 68 bytes:
//   loc0 pos  vec3 @0    loc1 nrm vec3 @12   loc2 col vec4 @24
//   loc3 uv  vec2 @40    loc4 emis vec4 @48  loc5 aux f32 @64
export const VERT_STRIDE = 68;
export const VERT_ARRAYS = [
  { arrayStride: VERT_STRIDE, stepMode: 'vertex', attributes: [
    { shaderLocation: 0, offset: 0,  format: 'float32x3' },
    { shaderLocation: 1, offset: 12, format: 'float32x3' },
    { shaderLocation: 2, offset: 24, format: 'float32x4' },
    { shaderLocation: 3, offset: 40, format: 'float32x2' },
    { shaderLocation: 4, offset: 48, format: 'float32x4' },
    { shaderLocation: 5, offset: 64, format: 'float32' },
  ]},
];

export function makeMesh(device, verts, indices) {
  const vbo = makeBuffer(device, verts, GPUBufferUsage.COPY_DST | GPUBufferUsage.VERTEX);
  const ibo = makeBuffer(device, new Uint32Array(indices), GPUBufferUsage.COPY_DST | GPUBufferUsage.INDEX);
  return { vbo, ibo, indexCount: indices.length };
}

export const DEPTH_STATE = (depthWrite) => ({
  format: 'depth24plus',
  depthWriteEnabled: depthWrite,
  depthCompare: 'less',
});

export function buildPipeline(device, { vsCode, fsCode, format, blend = 'opaque', depthWrite = true, useDepth = true, cullMode = 'none', topology = 'triangle-list', buffers = true }) {
  const target = { format };
  if (blend === 'additive') {
    target.blend = { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } };
  } else if (blend === 'alpha') {
    target.blend = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } };
  }
  const vertex = { module: device.createShaderModule({ code: vsCode }), entryPoint: 'vsMain' };
  if (buffers) vertex.buffers = VERT_ARRAYS;
  return device.createRenderPipeline({
    layout: 'auto',
    vertex,
    fragment: { module: device.createShaderModule({ code: fsCode }), entryPoint: 'fsMain', targets: [target] },
    primitive: { topology, cullMode, frontFace: 'ccw' },
    depthStencil: useDepth ? DEPTH_STATE(depthWrite) : null,
  });
}