/**
 * Procedural Web Audio API sound synthesizer.
 * Zero external MP3/OGG downloads — works instantaneously everywhere.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer(1.2);
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  _createNoiseBuffer(duration) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buffer = this.ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _ready() {
    return this.ctx && this.ctx.state === "running" && !this.muted;
  }

  playShot(weaponId, distance = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Distance attenuation for remote gunfire
    const atten = distance <= 0 ? 1.0 : Math.max(0.06, 1 / (1 + distance * 0.085));

    if (weaponId === "shotgun") {
      // Heavy booming blast + wide grit tail + subtle pump click
      this._noiseBurst(t, 0.24, 950, "lowpass", 0.9 * atten, 0.002);
      this._noiseBurst(t, 0.14, 2400, "bandpass", 0.55 * atten, 0.001);
      this._tone(t, 125, 34, 0.22, "triangle", 0.85 * atten);
      this._click(t + 0.34, 1100, 0.16 * atten, 0.04);
      this._click(t + 0.45, 780, 0.14 * atten, 0.04);
    } else if (weaponId === "sniper") {
      // Supersonic whip crack + deep booming tail + metallic ring
      this._noiseBurst(t, 0.42, 1600, "lowpass", 0.85 * atten, 0.001);
      this._noiseBurst(t, 0.09, 4200, "highpass", 0.65 * atten, 0.001);
      this._tone(t, 190, 28, 0.34, "sawtooth", 0.55 * atten);
      this._tone(t + 0.01, 2100, 820, 0.18, "sine", 0.14 * atten);
    } else {
      // Assault rifle: crisp tactical crack + punchy low-mid body
      this._noiseBurst(t, 0.11, 2200, "bandpass", 0.55 * atten, 0.001);
      this._noiseBurst(t, 0.08, 900, "lowpass", 0.45 * atten, 0.002);
      this._tone(t, 210, 62, 0.09, "triangle", 0.45 * atten);
    }
  }

  playReload(duration = 1.7) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Mag release
    this._click(t + 0.08, 620, 0.24, 0.045);
    this._click(t + 0.18, 420, 0.18, 0.05);
    // Mag insert
    const mid = Math.max(0.45, duration * 0.52);
    this._click(t + mid, 520, 0.25, 0.05);
    this._click(t + mid + 0.08, 980, 0.28, 0.04);
    // Bolt rack
    const end = Math.max(mid + 0.3, duration * 0.84);
    this._noiseBurst(t + end, 0.06, 2600, "bandpass", 0.22, 0.004);
    this._click(t + end + 0.05, 1320, 0.24, 0.035);
  }

  playSwitch() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._click(t, 880, 0.16, 0.03);
    this._click(t + 0.05, 1240, 0.14, 0.025);
  }

  playFootstep(sprinting = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const vol = sprinting ? 0.16 : 0.09;
    const freq = (sprinting ? 480 : 380) + Math.random() * 140;
    this._noiseBurst(t, 0.055, freq, "lowpass", vol, 0.004);
    this._tone(t, 95 + Math.random() * 25, 42, 0.05, "sine", vol * 0.6);
  }

  playHitMarker(headshot = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    if (headshot) {
      // Crisp bright metallic double-chime for headshots
      this._tone(t, 1960, 1760, 0.09, "sine", 0.34);
      this._tone(t + 0.015, 2940, 2640, 0.11, "triangle", 0.24);
      this._click(t, 3600, 0.2, 0.02);
    } else {
      // Tactile body hit tick
      this._click(t, 2400, 0.24, 0.022);
      this._tone(t, 1180, 720, 0.04, "triangle", 0.16);
    }
  }

  playKill(headshot = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._tone(t, 523.25, 523.25, 0.08, "triangle", 0.24);
    this._tone(t + 0.06, headshot ? 1046.5 : 783.99, headshot ? 1318.5 : 987.77, 0.19, "sine", 0.28);
    if (headshot) {
      this._tone(t + 0.12, 1567.98, 2093, 0.22, "sine", 0.16);
    }
  }

  playDamaged() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._tone(t, 140, 48, 0.14, "triangle", 0.42);
    this._noiseBurst(t, 0.09, 600, "lowpass", 0.28, 0.002);
  }

  playDeath() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this._tone(t, 240, 58, 0.48, "sawtooth", 0.22);
    this._noiseBurst(t, 0.3, 450, "lowpass", 0.24, 0.01);
  }

  _tone(startTime, fStart, fEnd, dur, type, volume) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), startTime + dur);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  _click(startTime, freq, volume, dur) {
    this._tone(startTime, freq, freq * 0.45, dur, "square", volume * 0.5);
  }

  _noiseBurst(startTime, dur, filterFreq, filterType, volume, attack = 0.002) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
    if (filterType === "bandpass") filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(startTime, Math.random() * 0.4);
    src.stop(startTime + dur + 0.02);
  }
}
