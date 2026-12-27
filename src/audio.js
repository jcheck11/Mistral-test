// Old School RuneScape Clone — Procedural Retro Web Audio Synthesizer
// Produces authentic crisp OSRS-inspired sound effects with zero external audio files

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.22;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'triangle', vol = 1, slideTo = null, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(this.volume * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, vol = 0.7, filterFreq = 1200, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.volume * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  click() { this.playTone(520, 0.04, 'square', 0.25, 420); }
  slash() {
    this.playNoise(0.11, 0.65, 1900);
    this.playTone(320, 0.09, 'sawtooth', 0.35, 110);
  }
  hit() {
    this.playNoise(0.08, 0.8, 600);
    this.playTone(140, 0.1, 'triangle', 0.6, 55);
  }
  block() {
    this.playTone(280, 0.07, 'square', 0.28, 220);
  }
  bow() {
    this.playTone(460, 0.12, 'triangle', 0.45, 190);
    this.playNoise(0.06, 0.3, 2800);
  }
  magic() {
    this.playTone(540, 0.18, 'sine', 0.45, 920);
    this.playTone(270, 0.18, 'triangle', 0.35, 640);
  }
  eat() {
    this.playNoise(0.07, 0.55, 900, 0);
    this.playNoise(0.07, 0.45, 1100, 0.08);
  }
  drink() {
    this.playTone(380, 0.07, 'sine', 0.4, 560, 0);
    this.playTone(460, 0.08, 'sine', 0.4, 680, 0.07);
  }
  prayerOn() {
    this.playTone(523.25, 0.12, 'sine', 0.35, null, 0);
    this.playTone(659.25, 0.16, 'sine', 0.35, null, 0.06);
  }
  prayerOff() {
    this.playTone(440, 0.1, 'sine', 0.25, 310);
  }
  prayerDrain() {
    // Spooky eerie Barrows brother face drain
    this.playTone(190, 0.55, 'sawtooth', 0.42, 75);
    this.playTone(198, 0.55, 'sine', 0.4, 82);
  }
  dig() {
    this.playNoise(0.14, 0.8, 520, 0);
    this.playTone(120, 0.14, 'triangle', 0.5, 65, 0.02);
  }
  sarcophagus() {
    this.playNoise(0.35, 0.75, 340);
    this.playTone(95, 0.35, 'sawtooth', 0.35, 60);
  }
  teleport() {
    this.playTone(330, 0.35, 'sine', 0.45, 990);
    this.playTone(495, 0.35, 'triangle', 0.3, 1320, 0.05);
  }
  chop() {
    this.playNoise(0.09, 0.65, 780);
    this.playTone(180, 0.07, 'triangle', 0.5, 95);
  }
  splash() {
    this.playNoise(0.16, 0.55, 1600);
  }
  levelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.55, null, idx * 0.11);
      this.playTone(n * 0.5, 0.22, 'sine', 0.3, null, idx * 0.11);
    });
  }
  lootChest(isUnique = false) {
    const notes = isUnique
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [440, 554.37, 659.25];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.25, 'triangle', 0.55, null, idx * 0.09);
    });
  }
  death() {
    this.playTone(260, 0.28, 'sawtooth', 0.4, 180, 0);
    this.playTone(180, 0.45, 'sawtooth', 0.4, 85, 0.24);
  }
}

export const sfx = new SoundEngine();
