// ============ audio.js — fully procedural WebAudio (no assets) ============

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.camPos = [0, 0, 0];
    this.camRight = [1, 0, 0];
    this._alarmT = 0;
    this._alarmOn = false;
  }

  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);

    // noise buffers
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.whiteBuf = nb;
    const bb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const bd = bb.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bd.length; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      bd[i] = last * 3.5;
    }
    this.brownBuf = bb;

    const loopSrc = (buf) => {
      const s = ctx.createBufferSource();
      s.buffer = buf; s.loop = true; s.start();
      return s;
    };
    // rumble bed
    this.rumbleG = ctx.createGain(); this.rumbleG.gain.value = 0;
    const rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 110;
    loopSrc(this.brownBuf).connect(rl); rl.connect(this.rumbleG); this.rumbleG.connect(this.master);
    // plasma / re-entry roar
    this.plasmaG = ctx.createGain(); this.plasmaG.gain.value = 0;
    const pb = ctx.createBiquadFilter(); pb.type = 'bandpass'; pb.frequency.value = 420; pb.Q.value = 0.6;
    loopSrc(this.whiteBuf).connect(pb); pb.connect(this.plasmaG); this.plasmaG.connect(this.master);
    this.plasmaFilter = pb;
    // venting air
    this.ventG = ctx.createGain(); this.ventG.gain.value = 0;
    const vb = ctx.createBiquadFilter(); vb.type = 'bandpass'; vb.frequency.value = 1500; vb.Q.value = 0.4;
    loopSrc(this.whiteBuf).connect(vb); vb.connect(this.ventG); this.ventG.connect(this.master);
    // ship power hum
    const hum = ctx.createGain(); hum.gain.value = 0.028;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 54;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 108.7;
    const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 220;
    o1.connect(hf); o2.connect(hf); hf.connect(hum); hum.connect(this.master);
    o1.start(); o2.start();
  }

  setListener(pos, right) {
    this.camPos = pos; this.camRight = right;
  }

  _spatial(worldPos) {
    // returns {pan, g}
    const dx = worldPos[0] - this.camPos[0], dy = worldPos[1] - this.camPos[1], dz = worldPos[2] - this.camPos[2];
    const d = Math.hypot(dx, dy, dz);
    const g = 1 / (1 + d * 0.03);
    let pan = 0;
    if (d > 0.01) pan = Math.max(-1, Math.min(1, (dx * this.camRight[0] + dy * this.camRight[1] + dz * this.camRight[2]) / d));
    return { pan, g };
  }

  _chain(gainVal, panVal, build) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = gainVal;
    let out = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = panVal;
      g.connect(p); out = p;
    }
    out.connect(this.sfx);
    build(g);
    return g;
  }

  setAmbient({ rumble = 0, plasma = 0, vent = 0, alarm = false }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rumbleG.gain.setTargetAtTime(this.muted ? 0 : rumble * 0.5, t, 0.3);
    this.plasmaG.gain.setTargetAtTime(this.muted ? 0 : plasma * 0.16, t, 0.3);
    this.plasmaFilter.frequency.setTargetAtTime(300 + plasma * 900, t, 0.5);
    this.ventG.gain.setTargetAtTime(this.muted ? 0 : Math.min(vent, 1) * 0.09, t, 0.2);
    this._alarmOn = alarm;
  }

  boom(dist, size, wp) {
    if (!this.ctx || this.muted) return;
    if (wp) this._lastEventPos = wp;
    const ctx = this.ctx, t = ctx.currentTime;
    const { pan, g } = this._spatial(this._lastEventPos || [0, 0, 0]);
    const amp = g * Math.min(1.4, 0.5 + size * 0.4);
    if (amp < 0.01) return;
    // noise blast
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(1100 + size * 500, t);
    f.frequency.exponentialRampToValueAtTime(70, t + 0.5 + size * 0.2);
    const e = ctx.createGain();
    e.gain.setValueAtTime(amp * 0.9, t);
    e.gain.exponentialRampToValueAtTime(0.001, t + 0.55 + size * 0.25);
    src.connect(f); f.connect(e);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); p.connect(this.sfx); }
    else e.connect(this.sfx);
    src.start(t); src.stop(t + 1.2);
    // sub thump
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(85, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.4);
    const oe = ctx.createGain();
    oe.gain.setValueAtTime(amp * 0.8, t);
    oe.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(oe); oe.connect(this.sfx);
    o.start(t); o.stop(t + 0.6);
  }

  clank(dist, pitch = 1, wp) {
    if (!this.ctx || this.muted) return;
    if (wp) this._lastEventPos = wp;
    const ctx = this.ctx, t = ctx.currentTime;
    const { pan, g } = this._spatial(this._lastEventPos || [0, 0, 0]);
    const amp = g * 0.5;
    if (amp < 0.01) return;
    const f0 = 180 * pitch + Math.random() * 90;
    for (const [mult, a] of [[1, 0.5], [2.71, 0.3], [5.13, 0.16], [7.9, 0.08]]) {
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.value = f0 * mult;
      const e = ctx.createGain();
      e.gain.setValueAtTime(amp * a, t);
      e.gain.exponentialRampToValueAtTime(0.001, t + 0.16 + 0.1 * a);
      o.connect(e);
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); p.connect(this.sfx); }
      else e.connect(this.sfx);
      o.start(t); o.stop(t + 0.4);
    }
    // impact tick
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2200;
    const e2 = ctx.createGain();
    e2.gain.setValueAtTime(amp * 0.5, t);
    e2.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(f); f.connect(e2); e2.connect(this.sfx);
    src.start(t); src.stop(t + 0.1);
  }

  hiss(dist, dur = 0.6, wp) {
    if (!this.ctx || this.muted) return;
    if (wp) this._lastEventPos = wp;
    const ctx = this.ctx, t = ctx.currentTime;
    const { pan, g } = this._spatial(this._lastEventPos || [0, 0, 0]);
    const amp = g * 0.24;
    if (amp < 0.005) return;
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.7;
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, t);
    e.gain.exponentialRampToValueAtTime(amp, t + 0.06);
    e.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(e);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); p.connect(this.sfx); }
    else e.connect(this.sfx);
    src.start(t); src.stop(t + dur + 0.1);
  }

  scrape(dist, wp) {
    if (!this.ctx || this.muted) return;
    if (wp) this._lastEventPos = wp;
    const ctx = this.ctx, t = ctx.currentTime;
    const { pan, g } = this._spatial(this._lastEventPos || [0, 0, 0]);
    const amp = g * 0.16;
    if (amp < 0.005) return;
    const src = ctx.createBufferSource(); src.buffer = this.whiteBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = 2.2;
    const e = ctx.createGain();
    e.gain.setValueAtTime(amp, t);
    e.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(f); f.connect(e);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); p.connect(this.sfx); }
    else e.connect(this.sfx);
    src.start(t); src.stop(t + 0.35);
  }

  beep(dist, vol = 0.6, wp) {
    if (!this.ctx || this.muted) return;
    if (wp) this._lastEventPos = wp;
    const ctx = this.ctx, t = ctx.currentTime;
    const { g } = this._spatial(this._lastEventPos || [0, 0, 0]);
    const amp = Math.max(0.12, g) * vol * 0.3;
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 920;
    const e = ctx.createGain();
    e.gain.setValueAtTime(amp, t);
    e.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(e); e.connect(this.sfx);
    o.start(t); o.stop(t + 0.15);
  }

  creak(dist, wp) {
    if (!this.ctx || this.muted) return;
    if (wp) this._lastEventPos = wp;
    const ctx = this.ctx, t = ctx.currentTime;
    const { pan, g } = this._spatial(this._lastEventPos || [0, 0, 0]);
    const amp = g * 0.14;
    if (amp < 0.005) return;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f0 = 58 + Math.random() * 70;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * (1.3 + Math.random() * 0.5), t + 0.9);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 3;
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.001, t);
    e.gain.linearRampToValueAtTime(amp, t + 0.25);
    e.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    o.connect(f); f.connect(e);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; e.connect(p); p.connect(this.sfx); }
    else e.connect(this.sfx);
    o.start(t); o.stop(t + 1.3);
  }

  update(dt, sim) {
    if (!this.ctx) return;
    // ambient levels from sim
    const vent = Math.min(1, sim.breaches.length * 0.55);
    this.setAmbient({
      rumble: 0.25 + sim.shakeBase * 1.4 + (sim.phase >= 2 ? 0.5 : 0),
      plasma: sim.plasma * (sim.phase >= 1 ? 1 : 0.3),
      vent,
      alarm: sim.alarm > 0.5,
    });
    // alarm two-tone
    if (this._alarmOn && !this.muted) {
      this._alarmT -= dt;
      if (this._alarmT <= 0) {
        this._alarmT = 1.15;
        const ctx = this.ctx, t = ctx.currentTime;
        for (const [f0, dt0] of [[660, 0], [520, 0.18]]) {
          const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f0;
          const e = ctx.createGain();
          e.gain.setValueAtTime(0.0001, t + dt0);
          e.gain.exponentialRampToValueAtTime(0.05, t + dt0 + 0.02);
          e.gain.exponentialRampToValueAtTime(0.001, t + dt0 + 0.16);
          o.connect(e); e.connect(this.sfx);
          o.start(t + dt0); o.stop(t + dt0 + 0.2);
        }
      }
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }
}