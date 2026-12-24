// Procedural Web Audio API Supermarket Sound Engine (Zero external audio assets)
(function (global) {
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicMuted = false;
      this.musicRunning = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicNextTime = 0;
      this.musicIntensity = 0; // 0 = base(1x), 1 = warm(2x), 2 = hot(4x+), 3 = turbo!
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    toggleMusic() {
      this.musicMuted = !this.musicMuted;
      return this.musicMuted;
    }

    setMusicIntensity(level) {
      this.musicIntensity = Math.max(0, Math.min(3, level));
    }

    startMusic() {
      this.init();
      if (!this.ctx || this.musicRunning) return;
      this.musicRunning = true;
      this.musicStep = 0;
      this.musicNextTime = this.ctx.currentTime + 0.05;
      this.musicTimer = setInterval(() => this._scheduleMusic(), 45);
    }

    stopMusic() {
      this.musicRunning = false;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    _scheduleMusic() {
      if (!this.ctx || !this.musicRunning) return;
      const bpm = [114, 120, 127, 138][this.musicIntensity] || 114;
      const stepDur = 60 / bpm / 4; // 16th note
      while (this.musicNextTime < this.ctx.currentTime + 0.14) {
        if (!this.muted && !this.musicMuted) {
          this._playGrooveStep(this.musicStep, this.musicNextTime, stepDur);
        }
        this.musicNextTime += stepDur;
        this.musicStep = (this.musicStep + 1) % 32;
      }
    }

    _playGrooveStep(step, t, stepDur) {
      const ctx = this.ctx;
      const inten = this.musicIntensity;
      const s16 = step % 16;

      // 1. Kick drum (funky four-on-the-floor / syncopated pop)
      if (s16 === 0 || s16 === 6 || s16 === 8 || (inten >= 2 && s16 === 14)) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
        g.gain.setValueAtTime(0.095, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.12);
      }

      // 2. Crisp hi-hat / shaker groove (16th shimmer)
      if (s16 % 2 === 0 || inten >= 2) {
        const accent = s16 === 4 || s16 === 12;
        this._musicNoiseAt(t, accent ? 0.055 : 0.028, accent ? 0.045 : 0.018, accent ? 4800 : 7500);
      }

      // 3. Bossa-funk electric piano chords (4-bar progression: Fmaj7 -> G7 -> Em7 -> Am7)
      const bar = Math.floor(step / 8);
      const chordRoots = [174.61, 196.0, 164.81, 220.0]; // F3, G3, E3, A3
      const chordOffsets = [
        [0, 4, 7, 11], // Fmaj7
        [0, 4, 7, 10], // G7
        [0, 3, 7, 10], // Em7
        [0, 3, 7, 10]  // Am7
      ];
      if (s16 === 0 || s16 === 3 || s16 === 10 || (inten >= 1 && s16 === 6)) {
        const root = chordRoots[bar];
        const ivs = chordOffsets[bar];
        for (const semitone of ivs) {
          const f = root * Math.pow(2, semitone / 12);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(0.022, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 2.2);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(t); osc.stop(t + stepDur * 2.3);
        }
      }

      // 4. Funky slap bassline (layers in at 2x combo / intensity >= 1)
      if (inten >= 1) {
        const bassPattern = [0, -1, 0, 12, -1, 7, 0, -1];
        const semi = bassPattern[step % 8];
        if (semi >= 0) {
          const baseFreq = (chordRoots[bar] * 0.5) * Math.pow(2, semi / 12);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(520, t);
          flt.frequency.exponentialRampToValueAtTime(190, t + stepDur * 1.4);
          osc.frequency.setValueAtTime(baseFreq, t);
          g.gain.setValueAtTime(0.055, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.5);
          osc.connect(flt); flt.connect(g); g.connect(ctx.destination);
          osc.start(t); osc.stop(t + stepDur * 1.6);
        }
      }

      // 5. Upbeat arcade synth melody (layers in at 4x+ combo / intensity >= 2)
      if (inten >= 2) {
        const melNotes = [
          523.25, 0, 659.25, 587.33, 0, 783.99, 659.25, 0,
          880.0, 783.99, 0, 659.25, 587.33, 659.25, 523.25, 0
        ];
        const f = melNotes[s16];
        if (f > 0) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = inten >= 3 ? 'square' : 'sine';
          osc.frequency.setValueAtTime(inten >= 3 ? f * 2 : f, t);
          g.gain.setValueAtTime(inten >= 3 ? 0.026 : 0.042, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.4);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(t); osc.stop(t + stepDur * 1.5);
        }
      }
    }

    _musicNoiseAt(t, dur, vol, freq) {
      const ctx = this.ctx;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination);
      src.start(t);
    }

    _tone(freq, dur, type = 'sine', vol = 0.14, delay = 0, slideTo = null) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    _noise(dur, vol = 0.1, filterFreq = 1800, filterType = 'bandpass', delay = 0) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * dur));
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.45));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    }

    // Iconic grocery laser scanner BEEP that ascends pentatonic scale with streak
    playScanBeep(streak = 0, isTurbo = false) {
      const idx = Math.min(streak, PENTATONIC.length - 1);
      const base = PENTATONIC[idx] * (isTurbo ? 1.25 : 1.0);
      this._tone(base * 2, 0.09, 'square', 0.075);
      this._tone(base * 2, 0.11, 'sine', 0.12);
      if (isTurbo) {
        this._tone(base * 2.5, 0.11, 'triangle', 0.08, 0.03);
      }
    }

    playGrab() {
      this._tone(240, 0.06, 'triangle', 0.09, 0, 420);
    }

    playBag(gentle = false) {
      if (gentle) {
        this._tone(440, 0.08, 'sine', 0.09, 0, 587);
        this._noise(0.09, 0.06, 900, 'lowpass');
      } else {
        this._noise(0.11, 0.12, 1200, 'bandpass');
        this._tone(190, 0.08, 'triangle', 0.1, 0, 110);
      }
    }

    playSmooth() {
      this._noise(0.09, 0.14, 3400, 'highpass');
      this._tone(620, 0.07, 'sine', 0.08, 0.02, 880);
    }

    playError() {
      this._tone(175, 0.12, 'sawtooth', 0.09);
      this._tone(135, 0.15, 'sawtooth', 0.09, 0.09);
    }

    playShatter() {
      this._noise(0.28, 0.24, 3800, 'highpass');
      this._noise(0.22, 0.16, 1100, 'bandpass', 0.03);
      this._tone(980, 0.06, 'triangle', 0.08, 0, 420);
      this._tone(220, 0.22, 'sawtooth', 0.11, 0.05, 95);
    }

    playKey(digit = 5) {
      const freq = 520 + (digit % 10) * 32;
      this._tone(freq, 0.045, 'sine', 0.09);
    }

    playWeighComplete() {
      this._tone(659.25, 0.07, 'triangle', 0.11, 0);
      this._tone(987.77, 0.11, 'sine', 0.12, 0.06);
      this._tone(1318.51, 0.14, 'sine', 0.11, 0.12);
    }

    playTurboStart() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._tone(f, 0.18, 'triangle', 0.12, i * 0.055);
      });
    }

    playReceiptRip() {
      this._noise(0.18, 0.14, 2800, 'bandpass');
      this._tone(784, 0.08, 'sine', 0.1, 0.12);
      this._tone(1046.5, 0.16, 'sine', 0.12, 0.19);
    }

    playWin() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._tone(f, 0.2, 'triangle', 0.11, i * 0.07);
      });
    }

    playFail() {
      [392, 349.23, 311.13, 261.63].forEach((f, i) => {
        this._tone(f, 0.2, 'sawtooth', 0.08, i * 0.09);
      });
    }

    // Self Check-Out specific SFX
    playCartRattle() {
      this._noise(0.08, 0.09, 2600, 'bandpass');
      this._tone(420, 0.045, 'triangle', 0.06, 0, 560);
      this._tone(680, 0.035, 'sine', 0.045, 0.025, 490);
    }

    playKioskAlert() {
      // Iconic self-checkout robotic 3-tone alert
      this._tone(880, 0.08, 'square', 0.065, 0);
      this._tone(660, 0.08, 'square', 0.065, 0.09);
      this._tone(880, 0.11, 'square', 0.065, 0.18);
    }

    playScaleTare() {
      this._tone(587.33, 0.06, 'sine', 0.1, 0);
      this._tone(880, 0.09, 'sine', 0.11, 0.06);
    }

    playClerkTap(step = 1) {
      this._tone(520 + step * 140, 0.06, 'triangle', 0.11);
    }

    playContactlessPay() {
      // Crisp NFC contactless payment double-chime + receipt zip
      this._tone(1046.5, 0.09, 'sine', 0.13, 0);
      this._tone(1318.51, 0.14, 'sine', 0.14, 0.095);
      this._noise(0.16, 0.11, 3000, 'bandpass', 0.22);
    }

    playDriveBy() {
      // Electric trick-shot chord sweep!
      this._tone(880, 0.08, 'triangle', 0.12, 0, 1760);
      this._tone(1318.5, 0.12, 'sine', 0.12, 0.04, 1567.98);
      this._tone(2093, 0.14, 'sine', 0.09, 0.08);
    }

    playZapGun(chain = 0) {
      // Ascending musical pentatonic laser pew-BEEP cascade!
      const idx = Math.min(chain, PENTATONIC.length - 1);
      const note = PENTATONIC[idx] * 2;
      this._tone(1680 + chain * 90, 0.065, 'sawtooth', 0.075, 0, 560);
      this._tone(note, 0.095, 'sine', 0.13, 0.035);
      this._tone(note * 1.5, 0.08, 'triangle', 0.065, 0.05);
    }

    playFlipItem() {
      // Snappy tactile 3D package flip thunk + upward chime
      this._noise(0.055, 0.09, 2200, 'bandpass');
      this._tone(340, 0.06, 'triangle', 0.1, 0, 680);
    }

    playBlastPhase() {
      // Dramatic laser arming chord when switching from Phase 1 (Flip) -> Phase 2 (Paint Blast!)
      [523.25, 659.25, 987.77, 1318.51].forEach((f, i) => {
        this._tone(f, 0.14, 'sawtooth', 0.065, i * 0.04);
      });
    }

    playDryClick() {
      // Subtle dry buzz when laser sweeps across an unflipped item
      this._tone(165, 0.065, 'square', 0.055, 0, 120);
    }

    playGunReady() {
      this._tone(440, 0.07, 'triangle', 0.11, 0, 880);
      this._tone(880, 0.12, 'sine', 0.12, 0.07, 1320);
    }

    playBagSwap() {
      this._noise(0.14, 0.13, 1900, 'bandpass');
      this._tone(523.25, 0.07, 'triangle', 0.1, 0.03, 783.99);
    }

    playSquish() {
      // Comical heavy-on-fragile crunch!
      this._noise(0.18, 0.16, 950, 'bandpass');
      this._tone(240, 0.16, 'sawtooth', 0.1, 0, 82);
    }

    playShopperPop() {
      this._tone(392, 0.06, 'sine', 0.08, 0, 587.33);
    }
  }

  global.ScanAudio = new SoundEngine();
})(window);
