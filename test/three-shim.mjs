// Shim: re-export three, but with a headless-safe WebGLRenderer so main.js
// can run under jsdom (no real WebGL context available).
export * from "three";
import * as THREE from "three";

export class WebGLRenderer {
  constructor(opts = {}) {
    this.domElement = opts.canvas || { addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) };
    this.shadowMap = { enabled: false, type: 0 };
    this.toneMapping = 0;
    this.toneMappingExposure = 1;
    this.renderCount = 0;
    this.info = { render: {}, memory: {} };
    globalThis.__renderer = this;
  }
  setPixelRatio() {}
  setSize(w, h) { this.width = w; this.height = h; }
  setClearColor() {}
  render() { this.renderCount++; }
  dispose() {}
  getContext() { return null; }
}
