/**
 * Procedural Web Audio API sound & gentle Andean ambient music generator.
 * Zero external audio assets required; handles unsupported or locked contexts gracefully.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.ambienceNodes = null;
    this.soundEnabled = true;
    this.musicEnabled = true;
    this.unlocked = false;
  }

  _ensureContext() {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.soundEnabled ? 0.65 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.14 : 0;
      this.musicGain.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  async unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      this.unlocked = ctx.state === 'running';
      if (this.unlocked && this.musicEnabled && !this.ambienceNodes) {
        this.startAmbience();
      }
      return this.unlocked;
    } catch {
      return false;
    }
  }

  setSoundEnabled(enabled) {
    this.soundEnabled = Boolean(enabled);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.soundEnabled ? 0.65 : 0, this.ctx.currentTime, 0.03);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.14 : 0, this.ctx.currentTime, 0.08);
    }
    if (this.musicEnabled && this.unlocked && !this.ambienceNodes) {
      this.startAmbience();
    } else if (!this.musicEnabled && this.ambienceNodes) {
      this.stopAmbience();
    }
  }

  startAmbience() {
    const ctx = this._ensureContext();
    if (!ctx || !this.musicEnabled || this.ambienceNodes || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.12, now);
      lfoGain.gain.setValueAtTime(140, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      // Warm D-minor/Andean pentatonic drone (D3, A3, F4)
      const freqs = [146.83, 220.0, 349.23];
      const oscs = freqs.map((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 2 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(idx === 2 ? 0.18 : 0.28, now);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        return osc;
      });

      filter.connect(this.musicGain);
      lfo.start(now);
      this.ambienceNodes = { oscs, lfo, filter };
    } catch {
      this.ambienceNodes = null;
    }
  }

  stopAmbience() {
    if (!this.ambienceNodes) return;
    try {
      for (const osc of this.ambienceNodes.oscs) {
        osc.stop();
        osc.disconnect();
      }
      this.ambienceNodes.lfo.stop();
      this.ambienceNodes.lfo.disconnect();
      this.ambienceNodes.filter.disconnect();
    } catch {
      // Ignore cleanup errors
    }
    this.ambienceNodes = null;
  }

  _playTone({ freq, endFreq = freq, type = 'sine', duration = 0.15, gain = 0.18, delay = 0 }) {
    if (!this.soundEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(env);
    env.connect(this.masterGain);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playSelect() {
    this._playTone({ freq: 520, endFreq: 660, type: 'sine', duration: 0.08, gain: 0.12 });
  }

  playRotate() {
    this._playTone({ freq: 340, endFreq: 420, type: 'triangle', duration: 0.065, gain: 0.14 });
    this._playTone({ freq: 880, endFreq: 720, type: 'sine', duration: 0.05, gain: 0.05, delay: 0.01 });
  }

  playPrismActivate() {
    this._playTone({ freq: 659.25, type: 'sine', duration: 0.22, gain: 0.11 });
    this._playTone({ freq: 987.77, type: 'sine', duration: 0.26, gain: 0.09, delay: 0.04 });
  }

  playBrazierIgnite() {
    this._playTone({ freq: 440, type: 'triangle', duration: 0.22, gain: 0.16 });
    this._playTone({ freq: 587.33, type: 'sine', duration: 0.28, gain: 0.15, delay: 0.06 });
    this._playTone({ freq: 880, type: 'sine', duration: 0.36, gain: 0.13, delay: 0.12 });
  }

  playFocusActivate() {
    const chord = [293.66, 440.0, 587.33, 880.0];
    chord.forEach((f, idx) => {
      this._playTone({
        freq: f,
        type: idx === 0 ? 'triangle' : 'sine',
        duration: 0.48,
        gain: 0.12,
        delay: idx * 0.035
      });
    });
  }

  playVictory() {
    const notes = [293.66, 349.23, 440.0, 587.33, 698.46, 880.0];
    notes.forEach((f, idx) => {
      this._playTone({
        freq: f,
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        duration: 0.42,
        gain: 0.14,
        delay: idx * 0.075
      });
    });
  }

  playError() {
    this._playTone({ freq: 185, endFreq: 120, type: 'sawtooth', duration: 0.16, gain: 0.09 });
  }

  playUiClick() {
    this._playTone({ freq: 587.33, endFreq: 783.99, type: 'sine', duration: 0.07, gain: 0.1 });
  }
}
