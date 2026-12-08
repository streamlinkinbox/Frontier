/**
 * The level's sound.
 *
 * Everything is synthesised: no assets, no fetches. The bed is a low, slow filtered noise (the mass of
 * water overhead), with a pair of detuned sine partials for the pressure on the ears; on top of that
 * are occasional far-off whale calls, a shoal hiss, and the crackle of an eel discharge.
 *
 * Audio only starts on a user gesture, as browsers require.
 */
export class AbyssAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bedGain: GainNode | null = null;
  private whaleTimer = 6;
  private readonly rng = (() => {
    let a = 0x9e3779b9;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  public muted = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.55;
    master.connect(ctx.destination);
    this.master = master;

    // --- bed: pink-ish noise through a slow-moving lowpass ------------------------------------
    const seconds = 4;
    const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = this.rng() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.12) * 0.22;
      }
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.Q.value = 0.6;

    const sweep = ctx.createOscillator();
    sweep.type = 'sine';
    sweep.frequency.value = 0.06;
    const sweepGain = ctx.createGain();
    sweepGain.gain.value = 160;
    sweep.connect(sweepGain).connect(lp.frequency);

    const bed = ctx.createGain();
    bed.gain.value = 0.5;
    noise.connect(lp).connect(bed).connect(master);

    // Sub pressure: two sines a hair apart, beating slowly.
    const sub1 = ctx.createOscillator();
    sub1.type = 'sine';
    sub1.frequency.value = 41;
    const sub2 = ctx.createOscillator();
    sub2.type = 'sine';
    sub2.frequency.value = 41.7;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.07;
    sub1.connect(subGain);
    sub2.connect(subGain);
    subGain.connect(master);

    noise.start();
    sweep.start();
    sub1.start();
    sub2.start();
    this.bedGain = bed;
  }

  /** Distance-faded whale call. */
  public whaleCall(distance: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const level = Math.max(0, 1 - distance / 320) * 0.3;
    if (level <= 0.01) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(level, t0 + 0.6);
    gain.gain.linearRampToValueAtTime(level * 0.8, t0 + 1.6);
    gain.gain.linearRampToValueAtTime(0, t0 + 3.4);
    // A moan: slow glide down, then a lift.
    const base = 110 + this.rng() * 90;
    osc.frequency.setValueAtTime(base * 1.5, t0);
    osc.frequency.linearRampToValueAtTime(base, t0 + 1.4);
    osc.frequency.linearRampToValueAtTime(base * 1.22, t0 + 3.2);
    osc2.frequency.setValueAtTime(base * 0.5, t0);
    osc2.frequency.linearRampToValueAtTime(base * 0.42, t0 + 3.2);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(master);
    osc.start(t0);
    osc2.start(t0);
    osc.stop(t0 + 3.6);
    osc2.stop(t0 + 3.6);
  }

  /** Crackle of an eel discharging. */
  public eelCrackle(distance: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const level = Math.max(0, 1 - distance / 60) * 0.5;
    if (level <= 0.02) return;
    const t0 = ctx.currentTime;
    const dur = 0.28;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      // Impulses, not noise: an arc is a string of pops.
      const pop = this.rng() > 0.985 ? (this.rng() * 2 - 1) : 0;
      data[i] = (pop + (this.rng() * 2 - 1) * 0.12) * (1 - t) * (1 - t);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = level;
    src.connect(hp).connect(gain).connect(master);
    src.start(t0);
  }

  public update(dt: number, nearestWhale: number, nearestEel: number): void {
    if (!this.ctx) return;
    this.whaleTimer -= dt;
    if (this.whaleTimer <= 0) {
      this.whaleCall(nearestWhale);
      this.whaleTimer = 9 + this.rng() * 16;
    }
    void nearestEel;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.linearRampToValueAtTime(muted ? 0 : 0.55, this.ctx.currentTime + 0.25);
    }
  }
}
