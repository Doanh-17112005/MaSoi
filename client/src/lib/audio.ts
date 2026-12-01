export interface AudioSettings {
  masterVolume: number; // 0..1
  musicVolume: number;  // 0..1
  sfxVolume: number;    // 0..1
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  public settings: AudioSettings = {
    masterVolume: 0.6,
    musicVolume: 0.35,
    sfxVolume: 0.7,
  };

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType, gainScale = 0.2) {
    const ctx = this.getContext();
    if (!ctx) return;
    const vol = this.settings.masterVolume * this.settings.sfxVolume * gainScale;
    if (vol <= 0.001) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  public playKey() {
    this.playTone(540 + Math.random() * 60, 0.04, 'triangle', 0.12);
  }

  public playError() {
    this.playTone(170, 0.1, 'sawtooth', 0.22);
  }

  public playCountdownBeep(finalGo = false) {
    this.playTone(finalGo ? 880 : 440, finalGo ? 0.28 : 0.14, 'sine', 0.35);
  }

  public playNitro() {
    this.playTone(620, 0.18, 'sawtooth', 0.18);
  }

  public playFinish() {
    this.playTone(523.25, 0.15, 'triangle', 0.3);
    setTimeout(() => this.playTone(659.25, 0.15, 'triangle', 0.3), 110);
    setTimeout(() => this.playTone(783.99, 0.3, 'triangle', 0.35), 220);
  }
}

export const soundEngine = new SoundEngine();
