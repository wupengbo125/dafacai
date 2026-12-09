const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private iosAudioUnlocked = false;
  public enabled = true;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.iosAudioUnlocked = false;
          if (this.ctx) {
            try {
              void this.ctx.close();
            } catch {
              // Ignore close errors
            }
            this.ctx = null;
          }
        }
      });
    }
  }

  private unlockIosAudioOnce(): void {
    if (this.iosAudioUnlocked || typeof window === 'undefined') return;
    this.iosAudioUnlocked = true;
    try {
      const a = new Audio(SILENT_WAV);
      a.play().catch(() => {});
    } catch {
      // Ignore silent play errors
    }
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      if (
        this.ctx &&
        ((this.ctx.state as string) === 'interrupted' || (this.ctx.state as string) === 'closed')
      ) {
        try {
          void this.ctx.close();
        } catch {
          // Ignore close errors
        }
        this.ctx = null;
      }
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      return this.ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  init(): void {
    this.getAudioContext();
  }

  unlock(): void {
    if (!this.enabled) return;
    this.unlockIosAudioOnce();
    const ac = this.getAudioContext();
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
  }

  ding(): void {
    if (!this.enabled) return;
    try {
      this.unlockIosAudioOnce();
      const ac = this.getAudioContext();
      if (!ac) return;
      if (ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }

      const now = ac.currentTime;
      [1318.5, 1975.5].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.04);
        gain.gain.setValueAtTime(0.0001, now + i * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.42 / (i + 1), now + i * 0.04 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.55);
        osc.connect(gain).connect(ac.destination);
        osc.start(now + i * 0.04);
        osc.stop(now + i * 0.04 + 0.6);
      });
    } catch {
      // Never block UI actions
    }
  }

  levelUp(): void {
    if (!this.enabled) return;
    try {
      this.unlockIosAudioOnce();
      const ac = this.getAudioContext();
      if (!ac) return;
      if (ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }

      const now = ac.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.0001, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.3, now + i * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.4);
        osc.connect(gain).connect(ac.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.45);
      });
    } catch {
      // Never block UI actions
    }
  }
}

export const SoundFX = new SoundEngine();
