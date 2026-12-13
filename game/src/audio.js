// Synthesized WebAudio: water plips, cast whoosh, bite chirp, reel clicks,
// catch chime and a soft dusk pad. Created lazily on first user gesture so
// autoplay policies never complain; every call is a no-op until then.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.pad();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { vol = 0.15, freq = 900, q = 0.8, delay = 0, slideTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  pad() {
    // Two detuned triangles a fifth apart, breathing very slowly.
    if (!this.ctx) return;
    for (const freq of [196, 294]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.value = 0.016;
      lfo.frequency.value = 0.07;
      lfoGain.gain.value = 0.008;
      lfo.connect(lfoGain).connect(gain.gain);
      osc.connect(gain).connect(this.master);
      osc.start();
      lfo.start();
    }
  }

  cast() { this.noise(0.35, { vol: 0.12, freq: 500, slideTo: 1800, q: 1.4 }); }
  splash(big = false) {
    this.noise(big ? 0.5 : 0.28, { vol: big ? 0.28 : 0.16, freq: big ? 700 : 1100, slideTo: 300 });
    this.tone(big ? 220 : 340, 0.18, { vol: 0.08, slideTo: 90 });
  }
  plip() { this.tone(620, 0.12, { vol: 0.10, slideTo: 240 }); }
  bite() {
    this.tone(880, 0.09, { type: 'square', vol: 0.07 });
    this.tone(1174, 0.14, { type: 'square', vol: 0.07, delay: 0.09 });
  }
  hook() { this.noise(0.16, { vol: 0.2, freq: 1400, slideTo: 500 }); this.splash(true); }
  reelTick() { this.tone(1500 + Math.random() * 500, 0.03, { type: 'square', vol: 0.025 }); }
  strain() { this.tone(140, 0.2, { type: 'sawtooth', vol: 0.05, slideTo: 190 }); }
  snap() { this.noise(0.12, { vol: 0.3, freq: 2600, q: 2 }); this.tone(300, 0.3, { vol: 0.12, slideTo: 60 }); }
  escape() { this.splash(false); this.tone(440, 0.35, { vol: 0.08, slideTo: 220 }); }
  caught(rarity = 0) {
    const notes = [523, 659, 784, 1046, 1318];
    const count = 3 + Math.min(2, rarity);
    for (let i = 0; i < count; i++) {
      this.tone(notes[i], 0.32, { type: 'triangle', vol: 0.16, delay: i * 0.09 });
    }
    this.splash(true);
  }
  coin() {
    this.tone(1568, 0.08, { type: 'square', vol: 0.05 });
    this.tone(2093, 0.16, { type: 'square', vol: 0.05, delay: 0.06 });
  }
  buy() { this.coin(); this.tone(784, 0.2, { type: 'triangle', vol: 0.12, delay: 0.1 }); }
  denied() { this.tone(196, 0.18, { type: 'square', vol: 0.06 }); }
  click() { this.tone(740, 0.05, { type: 'triangle', vol: 0.07 }); }
}
