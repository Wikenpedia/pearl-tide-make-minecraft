// All sound is synthesised with WebAudio: a rolling surf bed, gulls, block
// knocks, a pearl chime, splashes and footsteps. No audio files are loaded.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.surfGain = null;
    this.muted = false;
    this.gullTimer = 9 + Math.random() * 9;
    this.ready = false;
  }

  unlock() {
    if (this.ready) {
      this.ctx?.resume?.();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.startSurf();
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  startSurf() {
    const ctx = this.ctx;
    const seconds = 4;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.965 + white * 0.035;
      data[i] = last * 3.1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.4;

    const gain = ctx.createGain();
    gain.gain.value = 0.10;

    // slow swell
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.045;
    lfo.connect(lfoGain).connect(gain.gain);
    lfo.start();

    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    this.surfGain = gain;
  }

  setTideIntensity(norm) {
    if (!this.surfGain || !this.ctx) return;
    const target = 0.075 + norm * 0.075;
    this.surfGain.gain.setTargetAtTime(target, this.ctx.currentTime, 1.2);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  tone(freq, duration, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ready || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  noise(duration, type, frequency, volume, sweepTo = null, delay = 0) {
    if (!this.ready || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  breakBlock(kind = 'sand') {
    const freq = kind === 'stone' ? 900 : kind === 'wood' ? 620 : 1400;
    this.noise(0.16, 'bandpass', freq, 0.22, freq * 0.5);
    this.tone(kind === 'stone' ? 140 : 190, 0.09, 'triangle', 0.09, 70);
  }

  placeBlock() {
    this.tone(280, 0.07, 'triangle', 0.10, 180);
    this.noise(0.07, 'lowpass', 1600, 0.10);
  }

  step() {
    this.noise(0.06, 'lowpass', 700, 0.045 + Math.random() * 0.02);
  }

  splash() {
    this.noise(0.45, 'lowpass', 1400, 0.22, 220);
    this.tone(190, 0.3, 'sine', 0.06, 90);
  }

  pearl() {
    this.tone(880, 0.5, 'sine', 0.16);
    this.tone(1320, 0.6, 'sine', 0.10, null, 0.07);
    this.tone(1760, 0.85, 'sine', 0.09, null, 0.15);
    this.tone(2640, 0.9, 'sine', 0.04, null, 0.22);
  }

  deny() {
    this.tone(220, 0.12, 'square', 0.06, 140);
  }

  gull() {
    const base = 1500 + Math.random() * 500;
    this.tone(base, 0.18, 'sine', 0.035, base * 0.62);
    this.tone(base * 1.2, 0.16, 'sine', 0.028, base * 0.75, 0.2);
  }

  shrine() {
    // a warm rising arpeggio and a shimmer for each pearl set on the altar
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => this.tone(n, 0.55, 'sine', 0.12, null, i * 0.08));
    this.tone(2093, 0.9, 'sine', 0.05, null, 0.3);
    this.noise(0.5, 'highpass', 3600, 0.05);
  }

  tideTurn() {
    // a long low swell, so the turn of the tide is heard before it is seen
    this.noise(1.4, 'lowpass', 900, 0.16, 180);
    this.tone(110, 1.6, 'sine', 0.07, 70);
    this.tone(165, 1.3, 'triangle', 0.03, 110, 0.2);
  }

  greatTide() {
    this.noise(2.2, 'lowpass', 1200, 0.20, 120);
    this.tone(98, 2.2, 'sine', 0.12, 58);
    this.tone(147, 2.0, 'triangle', 0.06, 82, 0.25);
    this.tone(196, 1.8, 'sine', 0.04, 110, 0.5);
  }

  win() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => this.tone(n, 0.7, 'sine', 0.13, null, i * 0.12));
    notes.forEach((n, i) => this.tone(n / 2, 0.9, 'triangle', 0.05, null, i * 0.12));
  }

  lose() {
    this.tone(330, 0.5, 'sine', 0.10, 180);
    this.tone(220, 0.9, 'triangle', 0.08, 110, 0.18);
  }

  update(dt) {
    if (!this.ready) return;
    this.gullTimer -= dt;
    if (this.gullTimer <= 0) {
      this.gullTimer = 14 + Math.random() * 18;
      this.gull();
    }
  }
}
