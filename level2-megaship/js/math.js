// ============ math.js — vec3 / mat4 (column-major) / quat / utils ============

export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - t) * (1 - t);
export const easeIn = t => t * t;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

// deterministic RNG
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export class RNG {
  constructor(seed) { this.f = mulberry32(seed); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(this.range(a, b + 1 - 1e-9)); }
  pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
  sign() { return this.f() < 0.5 ? -1 : 1; }
  chance(p) { return this.f() < p; }
}

// ---- vec3 helpers (plain arrays [x,y,z]) ----
export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
export const v3add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const v3sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const v3scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const v3dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const v3cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const v3len = a => Math.hypot(a[0], a[1], a[2]);
export const v3dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const v3lerp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export function v3norm(a) { const l = v3len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
export function v3rotQuat(out, q, v) { // q = [x,y,z,w], rotates v -> out
  const [qx, qy, qz, qw] = q;
  const x = v[0], y = v[1], z = v[2];
  const ix = qw * x + qy * z - qz * y;
  const iy = qw * y + qz * x - qx * z;
  const iz = qw * z + qx * y - qy * x;
  const iw = -qx * x - qy * y - qz * z;
  out[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy;
  out[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz;
  out[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx;
  return out;
}

// ---- quat [x,y,z,w] ----
export const qIdent = () => [0, 0, 0, 1];
export function qMul(out, a, b) {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  out[0] = ax * bw + aw * bx + ay * bz - az * by;
  out[1] = ay * bw + aw * by + az * bx - ax * bz;
  out[2] = az * bw + aw * bz + ax * by - ay * bx;
  out[3] = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}
export function qFromAxisAngle(out, axis, rad) {
  const h = rad * 0.5, s = Math.sin(h);
  out[0] = axis[0] * s; out[1] = axis[1] * s; out[2] = axis[2] * s; out[3] = Math.cos(h);
  return out;
}
export function qNormalize(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l;
  return q;
}
export function qSlerp(out, a, b, t) {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let bx = b[0], by = b[1], bz = b[2], bw = b[3];
  if (cos < 0) { cos = -cos; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  if (cos > 0.9995) {
    out[0] = lerp(a[0], bx, t); out[1] = lerp(a[1], by, t); out[2] = lerp(a[2], bz, t); out[3] = lerp(a[3], bw, t);
    return qNormalize(out);
  }
  const th = Math.acos(cos), s = Math.sin(th);
  const fa = Math.sin((1 - t) * th) / s, fb = Math.sin(t * th) / s;
  out[0] = a[0] * fa + bx * fb; out[1] = a[1] * fa + by * fb;
  out[2] = a[2] * fa + bz * fb; out[3] = a[3] * fa + bw * fb;
  return out;
}
// integrate quaternion by angular velocity (world-frame omega) — q' = 1 + 0.5*w*q
export function qIntegrate(q, w, dt) {
  const hx = w[0] * dt * 0.5, hy = w[1] * dt * 0.5, hz = w[2] * dt * 0.5;
  const [x, y, z, qw] = q;
  const nx = x + (hx * qw + hy * z - hz * y);
  const ny = y + (hy * qw + hz * x - hx * z);
  const nz = z + (hz * qw + hx * y - hy * x);
  const nw = qw + (-hx * x - hy * y - hz * z);
  q[0] = nx; q[1] = ny; q[2] = nz; q[3] = nw;
  return qNormalize(q);
}
// approximate roll/pitch/yaw (radians) from quat, aerospace-ish ZYX order
export function qEuler(out, q) {
  const [x, y, z, w] = q;
  // yaw (Y), pitch (X), roll (Z)
  const sinp = 2 * (w * x - y * z);
  out[1] = Math.asin(clamp(sinp, -1, 1));                       // pitch
  out[0] = Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)); // yaw
  out[2] = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)); // roll
  return out;
}

// ---- mat4 column-major (Float32Array 16) ----
export function m4Ident() {
  const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m;
}
export function m4Mul(out, a, b) { // out = a * b
  const a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],
        a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
  let b0=b[0],b1=b[1],b2=b[2],b3=b[3];
  out[0]=b0*a00+b1*a10+b2*a20+b3*a30; out[1]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[2]=b0*a02+b1*a12+b2*a22+b3*a32; out[3]=b0*a03+b1*a13+b2*a23+b3*a33;
  b0=b[4];b1=b[5];b2=b[6];b3=b[7];
  out[4]=b0*a00+b1*a10+b2*a20+b3*a30; out[5]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[6]=b0*a02+b1*a12+b2*a22+b3*a32; out[7]=b0*a03+b1*a13+b2*a23+b3*a33;
  b0=b[8];b1=b[9];b2=b[10];b3=b[11];
  out[8]=b0*a00+b1*a10+b2*a20+b3*a30; out[9]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[10]=b0*a02+b1*a12+b2*a22+b3*a32; out[11]=b0*a03+b1*a13+b2*a23+b3*a33;
  b0=b[12];b1=b[13];b2=b[14];b3=b[15];
  out[12]=b0*a00+b1*a10+b2*a20+b3*a30; out[13]=b0*a01+b1*a11+b2*a21+b3*a31;
  out[14]=b0*a02+b1*a12+b2*a22+b3*a32; out[15]=b0*a03+b1*a13+b2*a23+b3*a33;
  return out;
}
export function m4Perspective(out, fovyRad, aspect, near, far) {
  const f = 1 / Math.tan(fovyRad / 2);
  out.fill(0);
  out[0] = f / aspect; out[5] = f;
  out[10] = far / (near - far); out[11] = -1;
  out[14] = (far * near) / (near - far);
  return out;
}
export function m4LookAt(out, eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out[0]=xx; out[1]=yx; out[2]=zx; out[3]=0;
  out[4]=xy; out[5]=yy; out[6]=zy; out[7]=0;
  out[8]=xz; out[9]=yz; out[10]=zz; out[11]=0;
  out[12]=-(xx*eye[0]+xy*eye[1]+xz*eye[2]);
  out[13]=-(yx*eye[0]+yy*eye[1]+yz*eye[2]);
  out[14]=-(zx*eye[0]+zy*eye[1]+zz*eye[2]);
  out[15]=1;
  return out;
}
export function m4Invert(out, m) {
  const a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],
        a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
  const b00=a00*a11-a01*a10, b01=a00*a12-a02*a10, b02=a00*a13-a03*a10,
        b03=a01*a12-a02*a11, b04=a01*a13-a03*a11, b05=a02*a13-a03*a12,
        b06=a20*a31-a21*a30, b07=a20*a32-a22*a30, b08=a20*a33-a23*a30,
        b09=a21*a32-a22*a31, b10=a21*a33-a23*a31, b11=a22*a33-a23*a32;
  let det = b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;
  if (!det) return out;
  det = 1.0 / det;
  out[0]=(a11*b11-a12*b10+a13*b09)*det; out[1]=(a02*b10-a01*b11-a03*b09)*det;
  out[2]=(a31*b05-a32*b04+a33*b03)*det; out[3]=(a22*b04-a21*b05-a23*b03)*det;
  out[4]=(a12*b08-a10*b11-a13*b07)*det; out[5]=(a00*b11-a02*b08+a03*b07)*det;
  out[6]=(a32*b02-a30*b05-a33*b01)*det; out[7]=(a20*b05-a22*b02+a23*b01)*det;
  out[8]=(a10*b10-a11*b08+a13*b06)*det; out[9]=(a01*b08-a00*b10-a03*b06)*det;
  out[10]=(a30*b04-a31*b02+a33*b00)*det; out[11]=(a21*b02-a20*b04-a23*b00)*det;
  out[12]=(a11*b07-a10*b09-a12*b06)*det; out[13]=(a00*b09-a01*b07+a02*b06)*det;
  out[14]=(a31*b01-a30*b03-a32*b00)*det; out[15]=(a20*b03-a21*b01+a22*b00)*det;
  return out;
}
// out = T(t) * R(q) * S(s)
export function m4Compose(out, q, t, s) {
  const [x, y, z, w] = q;
  const x2=x+x, y2=y+y, z2=z+z;
  const xx=x*x2, xy=x*y2, xz=x*z2, yy=y*y2, yz=y*z2, zz=z*z2;
  const wx=w*x2, wy=w*y2, wz=w*z2;
  out[0]=(1-(yy+zz))*s[0]; out[1]=(xy+wz)*s[0];   out[2]=(xz-wy)*s[0];   out[3]=0;
  out[4]=(xy-wz)*s[1];     out[5]=(1-(xx+zz))*s[1]; out[6]=(yz+wx)*s[1];   out[7]=0;
  out[8]=(xz+wy)*s[2];     out[9]=(yz-wx)*s[2];   out[10]=(1-(xx+yy))*s[2]; out[11]=0;
  out[12]=t[0]; out[13]=t[1]; out[14]=t[2]; out[15]=1;
  return out;
}
export function m4Point(out3, m, p) {
  const x=p[0], y=p[1], z=p[2];
  out3[0]=m[0]*x+m[4]*y+m[8]*z+m[12];
  out3[1]=m[1]*x+m[5]*y+m[9]*z+m[13];
  out3[2]=m[2]*x+m[6]*y+m[10]*z+m[14];
  return out3;
}
export function m4Dir(out3, m, d) {
  const x=d[0], y=d[1], z=d[2];
  out3[0]=m[0]*x+m[4]*y+m[8]*z;
  out3[1]=m[1]*x+m[5]*y+m[9]*z;
  out3[2]=m[2]*x+m[6]*y+m[10]*z;
  return out3;
}