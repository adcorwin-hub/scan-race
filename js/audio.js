// Procedural Web Audio API Supermarket Sound Engine (Zero external audio assets)
(function (global) {
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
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
  }

  global.ScanAudio = new SoundEngine();
})(window);
