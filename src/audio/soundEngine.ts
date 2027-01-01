// Zero-dependency offline Web Audio API sound effects + optional Web Speech API dialect voice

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
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  // Realistic crisp jade-tile clack sound
  public playTileClick(pitch = 1) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(1450 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(320 * pitch, now + 0.045);
      osc2.frequency.setValueAtTime(2800 * pitch, now);
      osc2.frequency.exponentialRampToValueAtTime(900 * pitch, now + 0.03);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.07);
      osc2.stop(now + 0.07);
    } catch {
      // ignore
    }
  }

  // Soft discard thud onto felt table
  public playDiscard() {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Short filtered noise burst for ceramic tap
      const bufferSize = Math.floor(ctx.sampleRate * 0.05);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.16));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);

      // Add subtle jade body knock
      this.playTileClick(0.86 + Math.random() * 0.12);
    } catch {
      // ignore
    }
  }

  public playAction(kind: 'chi' | 'peng' | 'gang' | 'hu' | 'zimo' | 'horse' | 'dingque') {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      if (kind === 'hu' || kind === 'zimo') {
        // Pentatonic celebratory guzheng arpeggio
        const notes = kind === 'zimo' ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 523.25, 659.25, 880];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.075);
          g.gain.setValueAtTime(0.001, now + i * 0.075);
          g.gain.linearRampToValueAtTime(0.18, now + i * 0.075 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.65);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + i * 0.075);
          osc.stop(now + i * 0.075 + 0.7);
        });
        return;
      }

      if (kind === 'gang') {
        // Deep resonant gong/drum slam
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(62, now + 0.25);
        g.gain.setValueAtTime(0.32, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
        this.playTileClick(1.15);
        return;
      }

      if (kind === 'horse') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(990, now + 0.14);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
        return;
      }

      // Chi / Peng / Dingque crisp double knock
      this.playTileClick(kind === 'peng' ? 1.25 : 1.05);
      setTimeout(() => this.playTileClick(kind === 'peng' ? 1.4 : 1.15), 65);
    } catch {
      // ignore
    }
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
