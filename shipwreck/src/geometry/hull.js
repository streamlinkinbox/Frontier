import * as THREE from 'three';
import { fbm2D } from '../noise.js';

/**
 * Parametric ship hull: a lofted surface swept from a family of smooth
 * cross-sections along a sheer line. No boxes anywhere — the hull is a
 * continuous curved shell with a rounded bilge, tapered bow and rocker keel.
 */

export function createHullProfile(opts = {}) {
  const {
    length = 40,          // overall length
    halfBeam = 5,         // max half width
    draft = 4,            // keel depth below waterline
    freeboard = 3.2,      // rail height at midship
    sheerRise = 1.6,      // extra rail height toward bow/stern
    sternFullness = 0.6,  // beam fraction at the transom
    bowSharp = 1.8,       // higher = finer bow taper
    rocker = 0.42,        // keel rise toward the ends
    sectionCurve = 0.75,  // <1 fuller/rounder bilge, >1 sharper V
  } = opts;

  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smoothstep = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const beamAt = (t) => {
    t = clamp01(t);
    const bowT = smoothstep(0.42, 1, t);
    const sternT = smoothstep(0, 0.42, t);
    const bowPart = 1 - Math.pow(bowT, bowSharp) * 0.985;
    const sternPart = sternFullness + (1 - sternFullness) * Math.pow(sternT, 1.05);
    return Math.max(0.015 * halfBeam, halfBeam * bowPart * sternPart);
  };

  const sheerAt = (t) => {
    t = clamp01(t);
    return freeboard + sheerRise * Math.pow(Math.abs(2 * t - 1), 1.8);
  };

  const draftAt = (t) => {
    t = clamp01(t);
    return draft * (1 - rocker * 0.62 * (1 - Math.pow(Math.sin(Math.PI * t), 0.45)));
  };

  const xAt = (t) => (clamp01(t) - 0.5) * length;

  // v in [0,1]: 0 = port rail, 0.5 = keel, 1 = starboard rail
  const sectionPoint = (t, v, out = new THREE.Vector3()) => {
    const theta = (clamp01(v) - 0.5) * Math.PI;
    const b = beamAt(t);
    const s = sheerAt(t);
    const d = draftAt(t);
    const sinT = Math.sin(theta);
    const z = b * sinT * (0.88 + 0.12 * Math.pow(Math.abs(sinT), 1.3));
    const y = s - (s + d) * Math.pow(Math.max(0, Math.cos(theta)), sectionCurve);
    return out.set(xAt(t), y, z);
  };

  return {
    length, halfBeam, draft, freeboard, sectionCurve,
    beamAt, sheerAt, draftAt, xAt, sectionPoint, opts: { ...opts, sectionCurve },
  };
}

/**
 * Build the hull shell. `tearStart` / `tearEnd` eat random quads near that
 * end so a broken wreck gets a ragged, torn edge instead of a clean cut.
 */
export function buildHullGeometry(profile, params = {}) {
  const {
    tStart = 0, tEnd = 1,
    lengthSegments = 110, girthSegments = 52,
    vStart = 0, vEnd = 1,
    tearStart = false, tearEnd = false,
    tearSeed = 11, tearThreshold = 0.5,
  } = params;

  const rows = lengthSegments + 1;
  const cols = girthSegments + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices = [];
  const p = new THREE.Vector3();

  for (let i = 0; i < rows; i++) {
    const tn = i / lengthSegments;
    const t = tStart + (tEnd - tStart) * tn;
    for (let j = 0; j < cols; j++) {
      const vn = j / girthSegments;
      const v = vStart + (vEnd - vStart) * vn;
      profile.sectionPoint(t, v, p);
      const k = (i * cols + j) * 3;
      positions[k] = p.x;
      positions[k + 1] = p.y;
      positions[k + 2] = p.z;
      const u = (i * cols + j) * 2;
      uvs[u] = tn;
      uvs[u + 1] = vn;
    }
  }

  for (let i = 0; i < lengthSegments; i++) {
    const tn = i / lengthSegments;
    for (let j = 0; j < girthSegments; j++) {
      const vn = j / girthSegments;
      const noise = fbm2D(i * 0.42 + 5, j * 0.55 + 2, 3, tearSeed);
      if (tearStart && tn < 0.17 && noise > tearThreshold) continue;
      if (tearEnd && tn > 0.83 && fbm2D(i * 0.42 + 9, j * 0.55 + 7, 3, tearSeed + 3) > tearThreshold) continue;
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Slightly cambered deck surface that follows the sheer line. */
export function buildDeckGeometry(profile, params = {}) {
  const {
    tStart = 0, tEnd = 1,
    lengthSegments = 90, acrossSegments = 26,
    inset = 0.94, drop = 0.3, camber = 0.22,
    tearStart = false, tearEnd = false, tearSeed = 5,
  } = params;

  const rows = lengthSegments + 1;
  const cols = acrossSegments + 1;
  const positions = new Float32Array(rows * cols * 3);
  const indices = [];

  for (let i = 0; i < rows; i++) {
    const tn = i / lengthSegments;
    const t = tStart + (tEnd - tStart) * tn;
    const b = profile.beamAt(t) * inset;
    for (let j = 0; j < cols; j++) {
      const u = (j / acrossSegments) * 2 - 1;
      const k = (i * cols + j) * 3;
      positions[k] = profile.xAt(t);
      positions[k + 1] = profile.sheerAt(t) - drop + camber * (1 - u * u);
      positions[k + 2] = u * b;
    }
  }

  for (let i = 0; i < lengthSegments; i++) {
    const tn = i / lengthSegments;
    for (let j = 0; j < acrossSegments; j++) {
      const noise = fbm2D(i * 0.5 + 2, j * 0.6 + 8, 3, tearSeed + 11);
      if (tearStart && tn < 0.15 && noise > 0.5) continue;
      if (tearEnd && tn > 0.85 && fbm2D(i * 0.5 + 4, j * 0.6 + 3, 3, tearSeed + 17) > 0.5) continue;
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Transom / bulkhead face closing a hull end: fan from centroid to the ring. */
export function buildTransomGeometry(profile, t, params = {}) {
  const { girthSegments = 52, inset = 0.99, bulge = 0.5 } = params;
  const ring = [];
  for (let j = 0; j <= girthSegments; j++) {
    ring.push(profile.sectionPoint(t, j / girthSegments));
  }
  const center = new THREE.Vector3();
  ring.forEach((p) => center.add(p));
  center.multiplyScalar(1 / ring.length);
  center.x -= bulge;

  const positions = new Float32Array((ring.length + 1) * 3);
  positions[0] = center.x;
  positions[1] = center.y;
  positions[2] = center.z;
  const indices = [];
  for (let j = 0; j < ring.length; j++) {
    positions[(j + 1) * 3] = ring[j].x * inset + (1 - inset) * center.x;
    positions[(j + 1) * 3 + 1] = ring[j].y;
    positions[(j + 1) * 3 + 2] = ring[j].z * inset;
  }
  for (let j = 0; j < ring.length - 1; j++) {
    indices.push(0, j + 1, j + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Points along the sheer rail (v=0 port, v=1 starboard). */
export function railPoints(profile, side = 1, tStart = 0, tEnd = 1, samples = 40) {
  const pts = [];
  const v = side > 0 ? 1 : 0;
  for (let i = 0; i <= samples; i++) {
    pts.push(profile.sectionPoint(tStart + (tEnd - tStart) * (i / samples), v));
  }
  return pts;
}

/** Smooth tube through points — ropes, stays, cables, anchor chain runs. */
export function ropeTube(points, radius = 0.05, tubularSegments = 32, radialSegments = 6) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

/** A point on the hull side at a given height fraction (0 = keel, 1 = rail). */
export function sidePoint(profile, t, side, heightFrac, out = new THREE.Vector3()) {
  const s = profile.sheerAt(t);
  const d = profile.draftAt(t);
  const targetY = -d + (s + d) * THREE.MathUtils.clamp(heightFrac, 0, 1);
  const f = THREE.MathUtils.clamp((s - targetY) / (s + d), 0, 1);
  const c = profile.sectionCurve ?? 0.75;
  const cosT = THREE.MathUtils.clamp(Math.pow(f, 1 / c), 0, 1);
  const theta = Math.acos(cosT);
  const v = side > 0 ? 0.5 + theta / Math.PI : 0.5 - theta / Math.PI;
  return profile.sectionPoint(t, v, out);
}
