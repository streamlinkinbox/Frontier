import * as THREE from 'three';

export type GlitterKind = 'ATTRACTOR' | 'REPULSOR';

export interface RigidAttachmentTransform {
  id: string;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
}

export interface GlitterParticle {
  active: boolean;
  absorbing: boolean;
  absorbTimer: number;
  kind: GlitterKind;
  pos: THREE.Vector3;
  normal: THREE.Vector3;
  attachedBodyId: string | null;
  localPos: THREE.Vector3;
  localNormal: THREE.Vector3;
  phase: number;
  size: number;
}

export interface AttractorFieldQuery {
  attractDir: THREE.Vector3;
  attractStrength: number;
  repulseDir: THREE.Vector3;
  repulseStrength: number;
  nearbyAttractors: number;
}

const MAX_GLITTER_PARTICLES = 9000;

export class GlitterAttractorSystem {
  public readonly group = new THREE.Group();
  public readonly particles: GlitterParticle[] = [];

  private readonly positions = new Float32Array(MAX_GLITTER_PARTICLES * 3);
  private readonly colors = new Float32Array(MAX_GLITTER_PARTICLES * 3);
  private readonly phases = new Float32Array(MAX_GLITTER_PARTICLES);
  private readonly sizes = new Float32Array(MAX_GLITTER_PARTICLES);

  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly pointsMesh: THREE.Points;

  /** 3D Surface-Normal Brush Ring Cursor */
  public readonly brushCursor: THREE.Group;
  private readonly cursorRingMesh: THREE.Mesh;
  private readonly cursorInnerGlow: THREE.Mesh;

  private writeCursor = 0;
  private readonly _tmpT1 = new THREE.Vector3();
  private readonly _tmpT2 = new THREE.Vector3();
  private readonly _tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly _tmpAlt = new THREE.Vector3(1, 0, 0);
  private readonly _invQuat = new THREE.Quaternion();

  constructor() {
    for (let i = 0; i < MAX_GLITTER_PARTICLES; i++) {
      this.particles.push({
        active: false,
        absorbing: false,
        absorbTimer: 0,
        kind: 'ATTRACTOR',
        pos: new THREE.Vector3(0, -999, 0),
        normal: new THREE.Vector3(0, 1, 0),
        attachedBodyId: null,
        localPos: new THREE.Vector3(),
        localNormal: new THREE.Vector3(0, 1, 0),
        phase: Math.random() * Math.PI * 2,
        size: 0,
      });
      this.positions[i * 3 + 1] = -999;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(this.phases, 1));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSize;
        varying vec3 vColor;
        varying float vSparkle;
        uniform float uTime;
        uniform float uPixelRatio;

        void main() {
          vColor = color;
          vec3 p = position;
          p += vec3(
            sin(uTime * 2.4 + aPhase * 3.1),
            cos(uTime * 2.9 + aPhase * 2.3),
            sin(uTime * 2.1 + aPhase * 4.7)
          ) * 0.006;

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          float viewAngle = dot(normalize(-mvPos.xyz), normalize(vec3(sin(aPhase * 7.1), cos(aPhase * 5.3), sin(aPhase * 3.7))));
          float glint = pow(max(0.0, sin(uTime * 5.6 + aPhase * 11.0 + viewAngle * 8.0)), 6.0);
          vSparkle = glint;

          float dist = max(0.6, -mvPos.z);
          gl_PointSize = aSize * uPixelRatio * (185.0 / dist) * (1.0 + glint * 0.75);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vSparkle;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float r = length(uv);
          if (r > 0.5) discard;

          float star = max(
            exp(-abs(uv.x) * 18.0) * exp(-abs(uv.y) * 5.5),
            exp(-abs(uv.y) * 18.0) * exp(-abs(uv.x) * 5.5)
          );
          float core = smoothstep(0.5, 0.04, r);
          float alpha = clamp(core * 0.85 + star * vSparkle * 0.95, 0.0, 1.0);
          vec3 col = mix(vColor, vec3(1.0, 0.99, 0.88), clamp(vSparkle * 0.85 + star * 0.45, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.pointsMesh = new THREE.Points(this.geometry, this.material);
    this.pointsMesh.frustumCulled = false;
    this.group.add(this.pointsMesh);

    this.brushCursor = new THREE.Group();
    this.brushCursor.visible = false;
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xaaff66,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.cursorRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.brushCursor.add(this.cursorRingMesh);

    const discGeo = new THREE.CircleGeometry(0.92, 48);
    const discMat = new THREE.MeshBasicMaterial({
      color: 0xaaff66,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.cursorInnerGlow = new THREE.Mesh(discGeo, discMat);
    this.brushCursor.add(this.cursorInnerGlow);
    this.group.add(this.brushCursor);
  }

  public updateCursor(
    visible: boolean,
    point?: THREE.Vector3,
    normal?: THREE.Vector3,
    radius = 0.45,
    hexColor = 0xaaff66
  ): void {
    this.brushCursor.visible = visible;
    if (!visible || !point || !normal) return;

    this.brushCursor.position.copy(point).addScaledVector(normal, 0.018);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    this.brushCursor.quaternion.copy(q);
    this.brushCursor.scale.setScalar(radius);
    (this.cursorRingMesh.material as THREE.MeshBasicMaterial).color.setHex(hexColor);
    (this.cursorInnerGlow.material as THREE.MeshBasicMaterial).color.setHex(hexColor);
  }

  /**
   * Sprays shimmering Bio-Auxin Attractor or Inhibitor Repulsor Glitter onto a 3D surface!
   * When painted onto a moving object (e.g. Car Windshield / Hood / Roof), particles ride with that body!
   */
  public sprayDab(
    center: THREE.Vector3,
    normal: THREE.Vector3,
    brushRadius: number,
    kind: GlitterKind,
    count = 18,
    attachedBody: RigidAttachmentTransform | null = null
  ): void {
    const ref = Math.abs(normal.y) < 0.9 ? this._tmpUp : this._tmpAlt;
    this._tmpT1.crossVectors(normal, ref).normalize();
    this._tmpT2.crossVectors(normal, this._tmpT1).normalize();

    if (attachedBody) {
      this._invQuat.copy(attachedBody.quaternion).invert();
    }

    for (let k = 0; k < count; k++) {
      const idx = this.writeCursor;
      this.writeCursor = (this.writeCursor + 1) % MAX_GLITTER_PARTICLES;

      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * brushRadius;
      const p = this.particles[idx];
      p.active = true;
      p.absorbing = false;
      p.absorbTimer = 0;
      p.kind = kind;
      p.normal.copy(normal);
      p.pos
        .copy(center)
        .addScaledVector(this._tmpT1, Math.cos(ang) * rad)
        .addScaledVector(this._tmpT2, Math.sin(ang) * rad)
        .addScaledVector(normal, 0.015 + Math.random() * 0.022);

      if (attachedBody) {
        p.attachedBodyId = attachedBody.id;
        p.localPos.copy(p.pos).sub(attachedBody.position).applyQuaternion(this._invQuat);
        p.localNormal.copy(normal).applyQuaternion(this._invQuat);
      } else {
        p.attachedBodyId = null;
      }

      p.phase = Math.random() * Math.PI * 2;
      p.size = 0.65 + Math.random() * 0.75;

      this.syncBufferSlot(idx);
    }

    this.markAttributesDirty();
  }

  public queryFieldAt(
    tipPos: THREE.Vector3,
    tipForward: THREE.Vector3,
    senseRadius = 2.65,
    onlyBodyId: string | null = null
  ): AttractorFieldQuery {
    const attractDir = new THREE.Vector3();
    const repulseDir = new THREE.Vector3();
    let attractWeightSum = 0;
    let repulseWeightSum = 0;
    let nearbyAttractors = 0;
    const rSq = senseRadius * senseRadius;

    for (let i = 0; i < MAX_GLITTER_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active || p.absorbing) continue;
      if (onlyBodyId !== null && p.attachedBodyId !== onlyBodyId) continue;

      const dx = p.pos.x - tipPos.x;
      const dy = p.pos.y - tipPos.y;
      const dz = p.pos.z - tipPos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > rSq || dSq < 1e-5) continue;

      const d = Math.sqrt(dSq);
      const invD = 1.0 / d;
      const ux = dx * invD;
      const uy = dy * invD;
      const uz = dz * invD;

      if (p.kind === 'ATTRACTOR') {
        const cosAng = ux * tipForward.x + uy * tipForward.y + uz * tipForward.z;
        if (cosAng > -0.45) {
          const w = (1.0 - d / senseRadius) * (0.65 + Math.max(0, cosAng) * 0.75);
          attractDir.x += ux * w;
          attractDir.y += uy * w;
          attractDir.z += uz * w;
          attractWeightSum += w;
          nearbyAttractors++;
        }
      } else if (d < senseRadius * 0.58) {
        const rw = Math.pow(1.0 - d / (senseRadius * 0.58), 2.0) * 2.2;
        repulseDir.x += ux * rw;
        repulseDir.y += uy * rw;
        repulseDir.z += uz * rw;
        repulseWeightSum += rw;
      }
    }

    if (attractWeightSum > 1e-4) attractDir.normalize();
    if (repulseWeightSum > 1e-4) repulseDir.normalize();

    return {
      attractDir,
      attractStrength: Math.min(1.8, attractWeightSum * 0.25),
      repulseDir,
      repulseStrength: Math.min(2.5, repulseWeightSum),
      nearbyAttractors,
    };
  }

  public consumeAttractorsNear(pos: THREE.Vector3, killRadius = 0.24): number {
    const rSq = killRadius * killRadius;
    let consumed = 0;
    for (let i = 0; i < MAX_GLITTER_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active || p.absorbing || p.kind !== 'ATTRACTOR') continue;
      const dx = p.pos.x - pos.x;
      const dy = p.pos.y - pos.y;
      const dz = p.pos.z - pos.z;
      if (dx * dx + dy * dy + dz * dz <= rSq) {
        p.absorbing = true;
        p.absorbTimer = 0.35;
        consumed++;
      }
    }
    return consumed;
  }

  public clearBodyParticles(bodyId: string): void {
    let dirty = false;
    for (let i = 0; i < MAX_GLITTER_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.active && p.attachedBodyId === bodyId) {
        p.active = false;
        p.absorbing = false;
        p.attachedBodyId = null;
        this.positions[i * 3 + 1] = -999;
        this.sizes[i] = 0;
        dirty = true;
      }
    }
    if (dirty) this.markAttributesDirty();
  }

  public clearAll(): void {
    for (let i = 0; i < MAX_GLITTER_PARTICLES; i++) {
      const p = this.particles[i];
      p.active = false;
      p.absorbing = false;
      p.attachedBodyId = null;
      this.positions[i * 3 + 1] = -999;
      this.sizes[i] = 0;
    }
    this.writeCursor = 0;
    this.markAttributesDirty();
  }

  public getActiveCounts(): { attractors: number; repulsors: number } {
    let attractors = 0;
    let repulsors = 0;
    for (let i = 0; i < MAX_GLITTER_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active || p.absorbing) continue;
      if (p.kind === 'ATTRACTOR') attractors++;
      else repulsors++;
    }
    return { attractors, repulsors };
  }

  public update(
    dt: number,
    elapsed: number,
    movingBodies: readonly RigidAttachmentTransform[] = []
  ): void {
    this.material.uniforms.uTime.value = elapsed;
    let dirty = false;

    for (let i = 0; i < MAX_GLITTER_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      if (p.attachedBodyId && !p.absorbing) {
        for (let b = 0; b < movingBodies.length; b++) {
          const body = movingBodies[b];
          if (body.id === p.attachedBodyId) {
            p.pos.copy(p.localPos).applyQuaternion(body.quaternion).add(body.position);
            p.normal.copy(p.localNormal).applyQuaternion(body.quaternion);
            this.positions[i * 3] = p.pos.x;
            this.positions[i * 3 + 1] = p.pos.y;
            this.positions[i * 3 + 2] = p.pos.z;
            dirty = true;
            break;
          }
        }
      }

      if (p.absorbing) {
        p.absorbTimer -= dt;
        if (p.absorbTimer <= 0) {
          p.active = false;
          p.absorbing = false;
          p.attachedBodyId = null;
          this.positions[i * 3 + 1] = -999;
          this.sizes[i] = 0;
        } else {
          p.pos.addScaledVector(p.normal, dt * 0.28);
          this.positions[i * 3] = p.pos.x;
          this.positions[i * 3 + 1] = p.pos.y;
          this.positions[i * 3 + 2] = p.pos.z;
          this.sizes[i] = p.size * (p.absorbTimer / 0.35) * 1.65;
        }
        dirty = true;
      }
    }

    if (dirty) this.markAttributesDirty();
  }

  private syncBufferSlot(idx: number): void {
    const p = this.particles[idx];
    this.positions[idx * 3] = p.pos.x;
    this.positions[idx * 3 + 1] = p.pos.y;
    this.positions[idx * 3 + 2] = p.pos.z;
    this.phases[idx] = p.phase;
    this.sizes[idx] = p.size;

    if (p.kind === 'ATTRACTOR') {
      const mix = (Math.sin(p.phase * 5.0) + 1) * 0.5;
      this.colors[idx * 3] = THREE.MathUtils.lerp(0.35, 1.0, mix);
      this.colors[idx * 3 + 1] = THREE.MathUtils.lerp(0.98, 0.86, mix);
      this.colors[idx * 3 + 2] = THREE.MathUtils.lerp(0.42, 0.22, mix);
    } else {
      const mix = (Math.cos(p.phase * 4.0) + 1) * 0.5;
      this.colors[idx * 3] = 1.0;
      this.colors[idx * 3 + 1] = THREE.MathUtils.lerp(0.16, 0.34, mix);
      this.colors[idx * 3 + 2] = THREE.MathUtils.lerp(0.38, 0.72, mix);
    }
  }

  private markAttributesDirty(): void {
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.attributes.aPhase.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
  }
}
