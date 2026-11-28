/**
 * RailPulse - Procedural Web Audio Engine
 * Dynamic rail joint clatter cadence (updates live with speed), traction inverter hum,
 * dual-tone pneumatic horn, air brake hiss, and station chimes.
 */

class RailSoundEngine {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.masterGain = null;
    this.engineGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;

    this.clatterTimeout = null;
    this.isClatterLoopActive = false;
    this.currentSpeed = 0;
    this.isHornPlaying = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.28, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.initEngineSound();
      this.initialized = true;
    } catch (e) {
      console.warn("Web Audio initialization skipped:", e);
    }
  }

  ensureContext() {
    if (!this.initialized) {
      this.init();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.28, this.ctx.currentTime, 0.05);
    }
    return this.isMuted;
  }

  initEngineSound() {
    if (!this.ctx) return;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.setValueAtTime(0.01, this.ctx.currentTime);

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = "triangle";
    this.engineOsc1.frequency.setValueAtTime(55, this.ctx.currentTime);

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = "sine";
    this.engineOsc2.frequency.setValueAtTime(110, this.ctx.currentTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(260, this.ctx.currentTime);

    this.engineOsc1.connect(filter);
    this.engineOsc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();
  }

  updateSpeed(kmh) {
    this.currentSpeed = kmh;
    if (!this.ctx || !this.initialized) return;

    if (this.isMuted) {
      this.stopClatter();
      return;
    }

    const targetFreq1 = 48 + kmh * 1.3;
    const targetFreq2 = 96 + kmh * 2.4;
    const targetVol = kmh > 2 ? Math.min(0.08, 0.012 + (kmh / 160) * 0.068) : 0.002;

    this.engineOsc1.frequency.setTargetAtTime(targetFreq1, this.ctx.currentTime, 0.12);
    this.engineOsc2.frequency.setTargetAtTime(targetFreq2, this.ctx.currentTime, 0.12);
    this.engineGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.12);

    this.manageClatter(kmh);
  }

  stopClatter() {
    if (this.clatterTimeout) {
      clearTimeout(this.clatterTimeout);
      this.clatterTimeout = null;
    }
    this.isClatterLoopActive = false;
  }

  // Dynamic self-rescheduling clatter so speed changes continuously alter rhythm
  manageClatter(kmh) {
    if (kmh < 10) {
      this.stopClatter();
      return;
    }

    if (!this.isClatterLoopActive) {
      this.isClatterLoopActive = true;
      const tick = () => {
        if (!this.isClatterLoopActive || this.currentSpeed < 10 || this.isMuted) {
          this.stopClatter();
          return;
        }
        this.playRailJointHit();
        const intervalMs = Math.max(240, Math.min(1800, Math.round(1650 - this.currentSpeed * 8.5)));
        this.clatterTimeout = setTimeout(tick, intervalMs);
      };
      this.clatterTimeout = setTimeout(tick, 180);
    }
  }

  playRailJointHit() {
    if (!this.ctx || this.isMuted || this.ctx.state !== "running") return;

    const playClick = (delaySec, freq, volume) => {
      const now = this.ctx.currentTime + delaySec;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.setValueAtTime(freq, now);
      bandpass.Q.setValueAtTime(3.2, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.005, volume * (this.currentSpeed / 140)), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

      noise.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(this.masterGain);

      noise.start(now);
    };

    playClick(0, 1750, 0.14);
    playClick(0.045, 1380, 0.1);
    playClick(0.16, 1700, 0.11);
    playClick(0.205, 1320, 0.08);
  }

  playHorn() {
    this.ensureContext();
    if (!this.ctx || this.isMuted || this.isHornPlaying) return;
    this.isHornPlaying = true;

    const now = this.ctx.currentTime;
    const hornDuration = 1.5;

    const frequencies = [311.13, 369.99, 622.25, 739.99];
    const hornGain = this.ctx.createGain();
    hornGain.gain.setValueAtTime(0, now);
    hornGain.gain.linearRampToValueAtTime(0.26, now + 0.09);
    hornGain.gain.setValueAtTime(0.26, now + hornDuration - 0.28);
    hornGain.gain.exponentialRampToValueAtTime(0.001, now + hornDuration);

    frequencies.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx < 2 ? "sawtooth" : "sine";
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1150, now);

      osc.connect(filter);
      filter.connect(hornGain);
      osc.start(now);
      osc.stop(now + hornDuration);
    });

    hornGain.connect(this.masterGain);

    setTimeout(() => {
      this.isHornPlaying = false;
    }, hornDuration * 1000);
  }

  playStationChime() {
    this.ensureContext();
    if (!this.ctx || this.isMuted) return;

    const notes = [659.25, 830.61, 987.77]; // E5, G#5, B5
    const now = this.ctx.currentTime;

    notes.forEach((freq, i) => {
      const startTime = now + i * 0.3;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.2, startTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.68);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + 0.72);
    });
  }

  playBrakeHiss() {
    this.ensureContext();
    if (!this.ctx || this.isMuted) return;

    const now = this.ctx.currentTime;
    const duration = 1.4;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.45;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2600, now);
    filter.Q.setValueAtTime(2.0, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(now);
  }
}

export const soundEngine = new RailSoundEngine();
