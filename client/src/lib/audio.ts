export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  musicMuted?: boolean;
  pauseOnBlur?: boolean;
}

const AUDIO_STORAGE_KEY = 'werewolf_audio_settings';

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.55,
  musicVolume: 0.3,
  sfxVolume: 0.65,
  musicMuted: false,
  pauseOnBlur: true,
};

function loadSavedAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.masterVolume))
          : DEFAULT_AUDIO_SETTINGS.masterVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_AUDIO_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_AUDIO_SETTINGS.sfxVolume,
      musicMuted:
        typeof parsed.musicMuted === 'boolean'
          ? parsed.musicMuted
          : DEFAULT_AUDIO_SETTINGS.musicMuted,
      pauseOnBlur:
        typeof parsed.pauseOnBlur === 'boolean'
          ? parsed.pauseOnBlur
          : DEFAULT_AUDIO_SETTINGS.pauseOnBlur,
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

class WerewolfAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private gestureUnlocked = false;
  private gestureListenersBound = false;
  private visibilityBound = false;
  private windowBlurred = false;
  public settings: AudioSettings = loadSavedAudioSettings();

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private saveSettings() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
  }

  public updateSettings(patch: Partial<AudioSettings>): AudioSettings {
    this.settings = { ...this.settings, ...patch };
    this.saveSettings();
    this.syncMusicState();
    return { ...this.settings };
  }

  public enableMusicOnGesture() {
    if (typeof window === 'undefined') return;
    this.bindVisibilityHandlers();
    if (this.gestureUnlocked) {
      this.syncMusicState();
      return;
    }
    if (this.gestureListenersBound) return;
    this.gestureListenersBound = true;

    const unlock = () => {
      this.gestureUnlocked = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this.gestureListenersBound = false;
      this.syncMusicState();
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private bindVisibilityHandlers() {
    if (typeof window === 'undefined' || typeof document === 'undefined' || this.visibilityBound) {
      return;
    }
    this.visibilityBound = true;

    const handleBlur = () => {
      this.windowBlurred = true;
      this.syncMusicState();
    };
    const handleFocus = () => {
      this.windowBlurred = false;
      this.syncMusicState();
    };
    const handleVis = () => {
      this.windowBlurred = document.hidden;
      this.syncMusicState();
    };

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVis);
  }

  private shouldPlayMusic(): boolean {
    if (!this.gestureUnlocked) return false;
    if (this.settings.musicMuted) return false;
    if (this.settings.pauseOnBlur && (this.windowBlurred || (typeof document !== 'undefined' && document.hidden))) {
      return false;
    }
    return this.settings.masterVolume * this.settings.musicVolume > 0.01;
  }

  public syncMusicState() {
    if (this.shouldPlayMusic()) {
      this.startAmbientMusic();
    } else {
      this.stopAmbientMusic();
    }
  }

  private playAmbientNote() {
    if (!this.shouldPlayMusic()) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const vol = this.settings.masterVolume * this.settings.musicVolume * 0.07;
    if (vol <= 0.001) return;

    // Gentle twilight pixel-synth arpeggio in D minor / Dorian
    const notes = [293.66, 349.23, 440.0, 523.25, 392.0, 349.23, 329.63, 261.63];
    const freq = notes[this.stepIndex % notes.length];
    this.stepIndex += 1;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  public startAmbientMusic() {
    if (typeof window === 'undefined') return;
    if (this.musicTimer !== null) return;
    this.playAmbientNote();
    this.musicTimer = window.setInterval(() => {
      this.playAmbientNote();
    }, 850);
  }

  public stopAmbientMusic() {
    if (typeof window === 'undefined') return;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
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

  public playNightHowl() {
    const ctx = this.getContext();
    if (!ctx) return;
    const vol = this.settings.masterVolume * this.settings.sfxVolume * 0.16;
    if (vol <= 0.001) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.35);
    osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.9);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.95);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.0);
  }

  public playDawnBell() {
    this.playTone(587.33, 0.22, 'triangle', 0.22);
    setTimeout(() => this.playTone(880, 0.35, 'triangle', 0.24), 140);
  }

  public playVoteClick() {
    this.playTone(392, 0.08, 'triangle', 0.18);
  }

  public playHunterShot() {
    this.playTone(130, 0.18, 'sawtooth', 0.3);
  }

  public playVictory() {
    this.playTone(440, 0.14, 'triangle', 0.24);
    setTimeout(() => this.playTone(554.37, 0.14, 'triangle', 0.24), 120);
    setTimeout(() => this.playTone(659.25, 0.32, 'triangle', 0.28), 240);
  }

  private playSweep(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainScale = 0.22
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const vol = this.settings.masterVolume * this.settings.sfxVolume * gainScale;
    if (vol <= 0.001) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playCardTick() {
    this.playTone(620 + Math.random() * 140, 0.035, 'triangle', 0.11);
  }

  public playExecutionDrop() {
    this.playTone(95, 0.22, 'sawtooth', 0.22);
    setTimeout(() => this.playTone(196, 0.48, 'sine', 0.18), 150);
  }

  public playSeerVision() {
    this.playTone(523.25, 0.18, 'sine', 0.18);
    setTimeout(() => this.playTone(659.25, 0.18, 'sine', 0.19), 90);
    setTimeout(() => this.playTone(987.77, 0.34, 'sine', 0.21), 180);
  }

  public playWolfSlash() {
    this.playSweep(190, 72, 0.28, 'sawtooth', 0.22);
    setTimeout(() => this.playTone(320, 0.09, 'sawtooth', 0.18), 60);
  }

  public playShieldGuard() {
    this.playTone(440, 0.22, 'triangle', 0.2);
    setTimeout(() => this.playTone(880, 0.28, 'triangle', 0.18), 60);
  }

  public playWitchHeal() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 0.22, 'sine', 0.16), idx * 70);
    });
  }

  public playWitchPoison() {
    const notes = [311.13, 220, 146.83];
    notes.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 0.24, 'triangle', 0.2), idx * 95);
    });
  }

  public playCupidChime() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 0.24, 'sine', 0.15), idx * 75);
    });
  }

  public playBladeSlice() {
    this.playSweep(1450, 420, 0.18, 'sawtooth', 0.18);
  }

  public playVillagerTorch() {
    this.playTone(320, 0.09, 'square', 0.12);
    setTimeout(() => this.playTone(520, 0.14, 'triangle', 0.15), 55);
  }

  public playElderRune() {
    this.playTone(196, 0.36, 'triangle', 0.24);
    setTimeout(() => this.playTone(392, 0.32, 'sine', 0.2), 70);
    setTimeout(() => this.playTone(587.33, 0.4, 'sine', 0.16), 150);
  }

  public playJesterBells() {
    const notes = [523.25, 587.33, 622.25, 783.99, 987.77];
    notes.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 0.14, 'triangle', 0.17), idx * 55);
    });
  }

  public playBodyguardClash() {
    this.playSweep(1100, 260, 0.14, 'square', 0.15);
    setTimeout(() => this.playTone(220, 0.24, 'sawtooth', 0.18), 50);
  }

  public playAbilitySound(kind: string) {
    switch (kind) {
      case 'villager_vote':
        this.playVillagerTorch();
        break;
      case 'seer_investigate':
        this.playSeerVision();
        break;
      case 'werewolf_kill':
      case 'white_werewolf_kill':
        this.playWolfSlash();
        break;
      case 'guard_protect':
        this.playShieldGuard();
        break;
      case 'bodyguard_protect':
        this.playBodyguardClash();
        break;
      case 'witch_heal':
        this.playWitchHeal();
        break;
      case 'witch_poison':
        this.playWitchPoison();
        break;
      case 'cupid_link':
        this.playCupidChime();
        break;
      case 'sk_kill':
        this.playBladeSlice();
        break;
      case 'hunter_shot':
        this.playHunterShot();
        break;
      case 'mayor_reveal':
        this.playVictory();
        break;
      case 'elder_survive':
        this.playElderRune();
        break;
      case 'jester_triumph':
        this.playJesterBells();
        break;
      default:
        this.playVoteClick();
        break;
    }
  }
}

export const soundEngine = new WerewolfAudioEngine();
