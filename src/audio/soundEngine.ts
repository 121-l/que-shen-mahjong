// Zero-dependency offline Web Audio API rich sound effects + optional Web Speech API dialect voice

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private voiceEnabled = true;

  public setConfig(soundEnabled: boolean, voiceEnabled: boolean) {
    this.enabled = soundEnabled;
    this.voiceEnabled = voiceEnabled;
  }

  public unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Safe fallback for restricted webviews
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) this.unlock();
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'triangle',
    delay = 0,
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, start);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
      }
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.012, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // ignore
    }
  }

  private playNoiseBurst(duration: number, centerFreq: number, q: number, volume: number, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + delay;
      const size = Math.max(64, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < size; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (size * 0.2));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = centerFreq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(start);
    } catch {
      // ignore
    }
  }

  // Realistic crisp jade-tile clack sound
  public playTileClick(pitch = 1) {
    this.playTone(1450 * pitch, 320 * pitch, 0.055, 0.22, 'triangle');
    this.playTone(2800 * pitch, 920 * pitch, 0.032, 0.11, 'sine');
  }

  public playTileSelect() {
    this.playTone(1180, 1560, 0.045, 0.14, 'triangle');
    this.playTone(2200, 1750, 0.028, 0.07, 'sine');
  }

  public playTileCancel() {
    this.playTone(860, 540, 0.045, 0.11, 'triangle');
  }

  public playTileDraw() {
    this.playNoiseBurst(0.055, 2200, 1.8, 0.12, 0);
    this.playTone(760, 980, 0.06, 0.12, 'triangle', 0.03);
    this.playTone(1520, 1280, 0.04, 0.07, 'sine', 0.035);
  }

  // Soft discard thud onto felt table with subtle pitch variation per seat
  public playDiscard(seatOffset = 0) {
    const pitchBase = [0.96, 1.04, 0.9, 1.08][Math.abs(seatOffset) % 4];
    this.playNoiseBurst(0.055, 1750 * pitchBase, 2.4, 0.34, 0);
    this.playTileClick((0.84 + Math.random() * 0.12) * pitchBase);
  }

  // Opening shuffle/deal cascade
  public playShuffleDeal() {
    for (let i = 0; i < 6; i++) {
      const delay = i * 0.048;
      this.playNoiseBurst(0.04, 1500 + i * 260, 2.2, 0.16, delay);
      this.playTone(900 + i * 110, 420 + i * 60, 0.035, 0.08, 'triangle', delay);
    }
  }

  public playButtonClick() {
    this.playTone(720, 920, 0.035, 0.09, 'sine');
  }

  public playChatPop() {
    this.playTone(480, 880, 0.07, 0.12, 'sine');
    this.playTone(880, 1080, 0.06, 0.08, 'sine', 0.05);
  }

  public playClaimPrompt() {
    this.playTone(880, 880, 0.09, 0.14, 'triangle', 0);
    this.playTone(1174.66, 1174.66, 0.14, 0.16, 'triangle', 0.09);
  }

  public playTingAlert() {
    const notes = [659.25, 880, 1318.5];
    notes.forEach((f, i) => {
      this.playTone(f, f, 0.34, 0.11, 'sine', i * 0.065);
    });
  }

  public playHorseHit() {
    this.playTone(783.99, 783.99, 0.25, 0.18, 'triangle', 0);
    this.playTone(1046.5, 1046.5, 0.36, 0.2, 'triangle', 0.08);
    this.playTone(1567.98, 1567.98, 0.42, 0.14, 'sine', 0.14);
  }

  public playHorseMiss() {
    this.playTone(340, 220, 0.11, 0.14, 'triangle', 0);
  }

  public playCoinGain() {
    const notes = [987.77, 1318.51, 1567.98, 2093.0];
    notes.forEach((f, i) => {
      this.playTone(f, f * 1.01, 0.22, 0.14, 'sine', i * 0.06);
      this.playTone(f * 2, f * 2, 0.14, 0.05, 'triangle', i * 0.06);
    });
  }

  public playAction(kind: 'chi' | 'peng' | 'gang' | 'hu' | 'zimo' | 'horse' | 'dingque') {
    if (kind === 'hu' || kind === 'zimo') {
      const notes =
        kind === 'zimo'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
          : [440, 523.25, 659.25, 880, 1046.5];
      notes.forEach((freq, i) => {
        this.playTone(freq, freq, 0.65, 0.18, 'triangle', i * 0.072);
        this.playTone(freq * 1.5, freq * 1.5, 0.35, 0.06, 'sine', i * 0.072);
      });
      return;
    }

    if (kind === 'gang') {
      this.playTone(195, 58, 0.32, 0.34, 'sine', 0);
      this.playNoiseBurst(0.08, 900, 1.5, 0.2, 0);
      this.playTileClick(1.18);
      return;
    }

    if (kind === 'horse') {
      this.playTone(660, 990, 0.2, 0.15, 'sine', 0);
      return;
    }

    if (kind === 'dingque') {
      this.playTone(587.33, 587.33, 0.1, 0.12, 'triangle', 0);
      this.playTone(880, 880, 0.14, 0.13, 'triangle', 0.07);
      return;
    }

    // Chi / Peng crisp double knock
    this.playTileClick(kind === 'peng' ? 1.25 : 1.05);
    setTimeout(() => this.playTileClick(kind === 'peng' ? 1.42 : 1.18), 65);
  }

  public speak(text: string, dialect: 'yue' | 'chuan' | 'xiang' | 'mandarin' = 'mandarin') {
    if (!this.voiceEnabled || !this.enabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = dialect === 'yue' ? 'zh-HK' : 'zh-CN';
      utter.rate = dialect === 'yue' ? 1.05 : 1.12;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore if speech blocked on mobile
    }
  }
}

export const soundEngine = new SoundEngine();
