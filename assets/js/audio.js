// ============================================================
// Focus Sound & Professional Alarm Synthesizer (Web Audio API)
// Provides ambient focus soundscapes + pleasant, clear alarm tones
// with master DynamicsCompressor safety, volume & autoplay unlock.
// ============================================================

class FocusSoundPlayer {
  constructor() {
    this.ctx = null;
    this.activeNodes = [];
    this.currentTrack = null;
    this.volume = 0.5;
    this.gainNode = null;
    this.isPlaying = false;

    // Alarm state
    this.alarmEnabled = localStorage.getItem('slp_alarm_enabled') !== '0';
    this.alarmSound = localStorage.getItem('slp_alarm_sound') || 'marimba';
    const savedVol = Number(localStorage.getItem('slp_alarm_volume'));
    this.alarmVolume = Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 100 ? savedVol / 100 : 0.75;
    this.alarmGain = null;
    this.compressor = null;
    this.isAlarmRinging = false;
    this._alarmTimer = null;
    this._alarmAutoStop = null;
    this._alarmOscs = [];
    this.isUnlocked = false;

    this._bindUnlockListeners();
  }

  _bindUnlockListeners() {
    const unlock = () => {
      this.unlock().then((ok) => {
        if (ok) {
          window.removeEventListener('pointerdown', unlock, true);
          window.removeEventListener('keydown', unlock, true);
          window.removeEventListener('touchstart', unlock, true);
          document.dispatchEvent(new CustomEvent('slp:audio-unlocked'));
        }
      });
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);
      this.compressor.connect(this.ctx.destination);

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.gainNode.connect(this.compressor);

      this.alarmGain = this.ctx.createGain();
      this.alarmGain.gain.setValueAtTime(this.alarmVolume, this.ctx.currentTime);
      this.alarmGain.connect(this.compressor);
    }
    if (this.ctx.state === 'running') {
      this.isUnlocked = true;
    }
    return true;
  }

  async unlock() {
    if (!this.init() || !this.ctx) return false;
    try {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.isUnlocked = this.ctx.state === 'running';
      return this.isUnlocked;
    } catch (e) {
      return false;
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  setAlarmPreferences({ enabled, sound, volume } = {}) {
    if (typeof enabled === 'boolean') {
      this.alarmEnabled = enabled;
      localStorage.setItem('slp_alarm_enabled', enabled ? '1' : '0');
    }
    if (sound && ['marimba', 'horizon', 'bell', 'pulse'].includes(sound)) {
      this.alarmSound = sound;
      localStorage.setItem('slp_alarm_sound', sound);
    }
    if (volume !== undefined && volume !== null) {
      const pct = Math.max(0, Math.min(100, Number(volume)));
      this.alarmVolume = pct / 100;
      localStorage.setItem('slp_alarm_volume', String(Math.round(pct)));
      if (this.alarmGain && this.ctx) {
        this.alarmGain.gain.setValueAtTime(this.alarmVolume, this.ctx.currentTime);
      }
    }
  }

  stop() {
    this.activeNodes.forEach(node => {
      try {
        if (node.stop) node.stop();
        node.disconnect();
      } catch (e) {}
    });
    this.activeNodes = [];
    this.isPlaying = false;
    this.currentTrack = null;
  }

  playTrack(trackName) {
    this.init();
    this.unlock();
    this.stop();

    if (trackName === 'none') {
      return;
    }

    this.isPlaying = true;
    this.currentTrack = trackName;

    switch (trackName) {
      case 'rain':
        this._playRain();
        break;
      case 'ocean':
        this._playOcean();
        break;
      case 'cafe':
        this._playWhiteNoise();
        break;
    }
  }

  _playRain() {
    const bufferSize = 2 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    const whiteNoise = this.ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, this.ctx.currentTime);

    whiteNoise.connect(filter);
    filter.connect(this.gainNode);
    whiteNoise.start();
    this.activeNodes.push(whiteNoise, filter);
  }

  _playOcean() {
    const bufferSize = 2 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.2;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(350, this.ctx.currentTime);
    filter.Q.setValueAtTime(3, this.ctx.currentTime);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.12, this.ctx.currentTime);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(250, this.ctx.currentTime);

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    noise.connect(filter);
    filter.connect(this.gainNode);

    noise.start();
    lfo.start();
    this.activeNodes.push(noise, filter, lfo, lfoGain);
  }

  _playWhiteNoise() {
    const bufferSize = 2 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = (Math.random() * 2 - 1) * 0.15;
      output[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    noise.connect(this.gainNode);
    noise.start();
    this.activeNodes.push(noise);
  }

  /**
   * Gentle single completion chime (task done, dhikr counter finished)
   */
  playChime() {
    if (!this.alarmEnabled) return;
    if (!this.init()) return;
    this.unlock();
    const now = this.ctx.currentTime;
    this._scheduleNote(587.33, now, 0.9, 'sine', 0.22, this.alarmGain);        // D5
    this._scheduleNote(880.00, now + 0.08, 1.3, 'sine', 0.18, this.alarmGain); // A5
  }

  /**
   * Play a single synthesized note with smooth attack & natural exponential decay
   */
  _scheduleNote(freq, startTime, duration, type = 'sine', peakGain = 0.25, dest = null, filterHz = 2800) {
    if (!this.ctx) return;
    const target = dest || this.alarmGain || this.ctx.destination;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.18, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(env);
    env.connect(target);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 0.02);
    overtone.stop(startTime + duration + 0.02);

    this._alarmOscs.push(osc, overtone);
  }

  /**
   * Play one motif of the selected professional alarm sound
   */
  playAlarmMotif(tone = this.alarmSound) {
    if (!this.init()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime + 0.02;

    switch (tone) {
      case 'horizon':
        // Warm rising triad motif (C5 - E5 - G5 - B5)
        this._scheduleNote(523.25, now, 0.55, 'triangle', 0.28, this.alarmGain, 2200);
        this._scheduleNote(659.25, now + 0.18, 0.55, 'triangle', 0.28, this.alarmGain, 2200);
        this._scheduleNote(783.99, now + 0.36, 0.65, 'triangle', 0.30, this.alarmGain, 2400);
        this._scheduleNote(987.77, now + 0.56, 1.15, 'sine', 0.28, this.alarmGain, 2600);
        return 2400;

      case 'bell':
        // Clear crystal bell chime (G5 - D6 - B5 - G5)
        this._scheduleNote(783.99, now, 1.1, 'sine', 0.30, this.alarmGain, 3200);
        this._scheduleNote(1174.66, now + 0.24, 1.0, 'sine', 0.24, this.alarmGain, 3200);
        this._scheduleNote(987.77, now + 0.52, 1.1, 'sine', 0.26, this.alarmGain, 3000);
        return 2400;

      case 'pulse':
        // Focused modern double-chime pulse (A4 - E5 - A5)
        this._scheduleNote(440.00, now, 0.32, 'sine', 0.32, this.alarmGain, 2000);
        this._scheduleNote(659.25, now + 0.16, 0.32, 'sine', 0.32, this.alarmGain, 2200);
        this._scheduleNote(880.00, now + 0.34, 0.85, 'triangle', 0.28, this.alarmGain, 2400);
        return 2100;

      case 'marimba':
      default:
        // Pleasant marimba-style arpeggio (D5 - F#5 - A5 - D6)
        this._scheduleNote(587.33, now, 0.42, 'triangle', 0.32, this.alarmGain, 2100);
        this._scheduleNote(739.99, now + 0.14, 0.42, 'triangle', 0.32, this.alarmGain, 2300);
        this._scheduleNote(880.00, now + 0.28, 0.45, 'triangle', 0.32, this.alarmGain, 2400);
        this._scheduleNote(1174.66, now + 0.44, 0.95, 'sine', 0.28, this.alarmGain, 2600);
        return 2300;
    }
  }

  /**
   * Start looping alarm (auto-stops after 45s to avoid endless noise)
   */
  async startAlarm(tone = this.alarmSound, maxDurationMs = 45000) {
    if (!this.alarmEnabled || this.alarmVolume <= 0) return false;
    this.stopAlarm();
    await this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') {
      return false;
    }

    this.isAlarmRinging = true;
    const playCycle = () => {
      if (!this.isAlarmRinging) return;
      const intervalMs = this.playAlarmMotif(tone) || 2300;
      this._alarmTimer = setTimeout(playCycle, intervalMs);
    };
    playCycle();

    this._alarmAutoStop = setTimeout(() => {
      this.stopAlarm();
    }, maxDurationMs);

    return true;
  }

  async testAlarm(tone = this.alarmSound) {
    this.stopAlarm();
    const unlocked = await this.unlock();
    if (!unlocked) return false;
    this.isAlarmRinging = true;
    this.playAlarmMotif(tone);
    this._alarmAutoStop = setTimeout(() => {
      this.stopAlarm();
      document.dispatchEvent(new CustomEvent('slp:alarm-stopped'));
    }, 2200);
    return true;
  }

  stopAlarm() {
    this.isAlarmRinging = false;
    if (this._alarmTimer) {
      clearTimeout(this._alarmTimer);
      this._alarmTimer = null;
    }
    if (this._alarmAutoStop) {
      clearTimeout(this._alarmAutoStop);
      this._alarmAutoStop = null;
    }
    this._alarmOscs.forEach(osc => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (e) {}
    });
    this._alarmOscs = [];
  }
}

window.soundPlayer = new FocusSoundPlayer();
