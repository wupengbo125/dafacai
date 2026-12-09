class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  public enabled = true;

  private ensureAudioSession(): void {
    if (typeof navigator === 'undefined') return;
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore unsupported audioSession
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx && (this.ctx.state as string) !== 'closed') {
      return this.ctx;
    }
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.unlocked = false;
      return this.ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  private playSilentPulse(ctx: AudioContext): void {
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore silent pulse failures
    }
  }

  init(): void {
    this.ensureAudioSession();
    this.ensureContext();
  }

  unlock(): void {
    if (!this.enabled) return;
    this.ensureAudioSession();
    const ctx = this.ensureContext();
    if (!ctx) return;

    if ((ctx.state as string) !== 'running') {
      this.unlocked = false;
      void ctx
        .resume()
        .then(() => {
          if (!this.unlocked) {
            this.playSilentPulse(ctx);
            this.unlocked = true;
          }
        })
        .catch(() => {
          // Ignore unlock errors outside gesture
        });
      return;
    }

    if (!this.unlocked) {
      this.playSilentPulse(ctx);
      this.unlocked = true;
    }
  }

  resumeIfNeeded(): void {
    if (!this.enabled || !this.ctx) return;
    this.ensureAudioSession();
    if ((this.ctx.state as string) !== 'running') {
      this.unlocked = false;
      void this.ctx.resume().catch(() => {
        // Will recover on next user gesture
      });
    }
  }

  private async ensureReady(): Promise<AudioContext | null> {
    this.ensureAudioSession();
    let ctx = this.ensureContext();
    if (!ctx) return null;

    if ((ctx.state as string) === 'running') {
      return ctx;
    }

    try {
      await Promise.race([
        ctx.resume(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 250))
      ]);
    } catch {
      // Ignore resume error and recreate below
    }

    if ((ctx.state as string) !== 'running') {
      try {
        await ctx.close();
      } catch {
        // Ignore close error
      }
      this.ctx = null;
      ctx = this.ensureContext();
      if (!ctx) return null;
      try {
        await Promise.race([
          ctx.resume(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 250))
        ]);
      } catch {
        return null;
      }
    }

    if ((ctx.state as string) === 'running' && !this.unlocked) {
      this.playSilentPulse(ctx);
      this.unlocked = true;
    }
    return (ctx.state as string) === 'running' ? ctx : null;
  }

  private runWithReady(play: (ctx: AudioContext) => void): void {
    if (!this.enabled) return;
    this.ensureAudioSession();
    const ctx = this.ensureContext();
    if (!ctx) return;

    if ((ctx.state as string) === 'running') {
      play(ctx);
      return;
    }

    void this.ensureReady().then((readyCtx) => {
      if (readyCtx && this.enabled) {
        play(readyCtx);
      }
    });
  }

  ding(): void {
    this.runWithReady((ctx) => {
      const now = ctx.currentTime;
      [1318.5, 1975.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.04);
        gain.gain.setValueAtTime(0.0001, now + i * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.42 / (i + 1), now + i * 0.04 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.04 + 0.55);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.04);
        osc.stop(now + i * 0.04 + 0.6);
      });
    });
  }

  levelUp(): void {
    this.runWithReady((ctx) => {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.0001, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.3, now + i * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.4);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.45);
      });
    });
  }
}

export const SoundFX = new SoundEngine();
