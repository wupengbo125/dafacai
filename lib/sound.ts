// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.
import type { SoundTheme } from './host-data';

const SILENT_WAV =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private iosAudioUnlocked = false;
  private lastDialTickMs = 0;
  public enabled = true;
  public theme: SoundTheme = 'jade';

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

  unlock(): void {
    if (!this.enabled) return;
    this.unlockIosAudioOnce();
    const ac = this.getAudioContext();
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
  }

  private prepareAudio(): AudioContext | null {
    this.unlockIosAudioOnce();
    const ac = this.getAudioContext();
    if (!ac) return null;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    return ac;
  }

  private playDingForTheme(ac: AudioContext, theme: SoundTheme): void {
    const now = ac.currentTime;


    if (theme === 'jade') {
      // ¥1万档（清玉）：原版极清脆双音叮咚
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
      return;
    }

    if (theme === 'chime') {
      // ¥10万档（星铃）：清脆玉音 + 通透水晶泛音
      const notes = [
        { freq: 1567.98, delay: 0, peak: 0.34, dur: 0.62 },
        { freq: 2093.0, delay: 0.035, peak: 0.24, dur: 0.68 },
        { freq: 3135.96, delay: 0.07, peak: 0.12, dur: 0.72 }
      ];
      notes.forEach((n) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);
        gain.gain.setValueAtTime(0.0001, now + n.delay);
        gain.gain.exponentialRampToValueAtTime(n.peak, now + n.delay + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
        osc.connect(gain).connect(ac.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.05);
      });
      return;
    }

    // ¥100万档（仙韵）：空灵五声仙磬和弦（带柔和泛音尾韵）
    const notes = [
      { freq: 1046.5, delay: 0, peak: 0.26, dur: 0.78 },
      { freq: 1318.5, delay: 0.03, peak: 0.22, dur: 0.82 },
      { freq: 1567.98, delay: 0.06, peak: 0.18, dur: 0.86 },
      { freq: 2637.02, delay: 0.09, peak: 0.09, dur: 0.9 }
    ];
    notes.forEach((n) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(0.0001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(n.peak, now + n.delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.05);
    });
  }

  private playLevelUpForTheme(ac: AudioContext, theme: SoundTheme): void {
    const now = ac.currentTime;


    if (theme === 'jade') {
      // ¥1万档（清玉）：原版四音清脆上行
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
      return;
    }

    if (theme === 'chime') {
      // ¥10万档（星铃）：五声音阶水晶铃阵
      [783.99, 1046.5, 1174.66, 1567.98, 2093.0].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.075);
        gain.gain.setValueAtTime(0.0001, now + i * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.26, now + i * 0.075 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.62);
        osc.connect(gain).connect(ac.destination);
        osc.start(now + i * 0.075);
        osc.stop(now + i * 0.075 + 0.66);
      });
      return;
    }

    // ¥100万档（仙韵）：空灵仙宫和弦（主音 + 八度清越泛音）
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(i >= 4 ? 0.16 : 0.24, now + i * 0.07 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.85);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.9);
    });
  }

  private scheduleHarmonicTone(
    ac: AudioContext,
    startTime: number,
    durSec: number,
    freq: number,
    peak: number,
    attackSec: number,
    harmonics: Array<[number, number]> = [[1, 1]]
  ): void {
    harmonics.forEach(([mult, hAmp]) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, startTime);
      const amp = Math.max(0.0002, peak * hAmp);
      const decayDur = mult > 1 ? durSec / (1 + 0.35 * (mult - 1)) : durSec;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(amp, startTime + attackSec);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + decayDur);
      osc.connect(gain).connect(ac.destination);
      osc.start(startTime);
      osc.stop(startTime + decayDur + 0.03);
    });
  }

  private withAudio(fn: (ac: AudioContext) => void): void {
    if (!this.enabled) return;
    try {
      const ac = this.prepareAudio();
      if (ac) fn(ac);
    } catch {
      // Never block UI actions
    }
  }

  startTask(): void {
    this.withAudio((ac) => {
      const now = ac.currentTime;
      this.scheduleHarmonicTone(ac, now, 0.34, 523.25, 0.28, 0.008, [
        [1, 1],
        [2, 0.25],
        [3, 0.08]
      ]);
      this.scheduleHarmonicTone(ac, now + 0.1, 0.65, 783.99, 0.32, 0.008, [
        [1, 1],
        [2, 0.3],
        [3, 0.06]
      ]);
      this.scheduleHarmonicTone(ac, now + 0.1, 0.52, 1567.98, 0.09, 0.012, [[1, 1]]);
    });
  }

  /** 水平刻度尺划过整数分钟时的极轻机械棘轮滴答音（22ms 冷却防高速糊音） */
  dialTick(major = false): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastDialTickMs < 22) return;
    this.lastDialTickMs = nowMs;
    this.withAudio((ac) => {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      const freq = major ? 920 : 1480;
      const peak = major ? 0.095 : 0.055;
      const dur = major ? 0.028 : 0.018;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.005);
    });
  }

  tick(): void {
    this.withAudio((ac) => {
      const now = ac.currentTime;
      this.scheduleHarmonicTone(ac, now, 0.085, 1200, 0.22, 0.002, [
        [1, 1],
        [2.4, 0.32]
      ]);
      this.scheduleHarmonicTone(ac, now, 0.045, 2400, 0.09, 0.001, [[1, 1]]);
    });
  }

  /** 任务过半 / 换边提示音（银霜微磬）：G6 极清高音玻璃微磬 */
  midpoint(): void {
    this.withAudio((ac) => {
      const now = ac.currentTime;
      const master = ac.createGain();
      master.gain.setValueAtTime(0.8, now);

      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(600, now);
      hp.Q.setValueAtTime(0.5, now);

      const shelf = ac.createBiquadFilter();
      shelf.type = 'highshelf';
      shelf.frequency.setValueAtTime(10500, now);
      shelf.gain.setValueAtTime(2.0, now);

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(13800, now);
      lp.Q.setValueAtTime(0.5, now);

      hp.connect(shelf);
      shelf.connect(lp);
      lp.connect(master);
      master.connect(ac.destination);

      const base = 1567.98;
      const partials = [
        { ratio: 1, gain: 0.24, atk: 0.0025, dur: 0.56 },
        { ratio: 2, gain: 0.095, atk: 0.002, dur: 0.36 },
        { ratio: 3, gain: 0.048, atk: 0.002, dur: 0.21 },
        { ratio: 4, gain: 0.022, atk: 0.002, dur: 0.12 },
        { ratio: 7, gain: 0.011, atk: 0.002, dur: 0.065 },
        { ratio: 8, gain: 0.006, atk: 0.002, dur: 0.045 }
      ];

      partials.forEach((p) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * p.ratio, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(p.gain, now + p.atk);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
        osc.connect(g);
        g.connect(hp);
        osc.start(now);
        osc.stop(now + p.dur + 0.02);
      });
    });
  }

  claimReward(): void {
    this.withAudio((ac) => {
      const now = ac.currentTime;
      // 短剧宿主系统爆金币音效：清脆双响入袋 + 连串碎金落盘泛音
      const cascade = [
        { freq: 987.77, t: 0, dur: 0.24, amp: 0.28 },
        { freq: 1318.51, t: 0.065, dur: 0.42, amp: 0.32 },
        { freq: 1567.98, t: 0.13, dur: 0.38, amp: 0.24 },
        { freq: 2093.0, t: 0.195, dur: 0.55, amp: 0.26 },
        { freq: 2637.02, t: 0.255, dur: 0.72, amp: 0.16 }
      ];
      cascade.forEach((c) => {
        this.scheduleHarmonicTone(ac, now + c.t, c.dur, c.freq, c.amp, 0.0025, [
          [1, 1],
          [2, 0.36],
          [3, 0.14]
        ]);
      });
    });
  }

  /** 违纪扣款 / 罚金扣除专属低沉警报双音（与正向奖励音明确区分） */
  penalty(): void {
    this.withAudio((ac) => {
      const now = ac.currentTime;
      [
        { freq: 329.63, t: 0, dur: 0.18, amp: 0.26 },
        { freq: 233.08, t: 0.11, dur: 0.34, amp: 0.3 }
      ].forEach((n) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, now + n.t);
        osc.frequency.exponentialRampToValueAtTime(n.freq * 0.88, now + n.t + n.dur);
        gain.gain.setValueAtTime(0.0001, now + n.t);
        gain.gain.linearRampToValueAtTime(n.amp, now + n.t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.dur);
        osc.connect(gain).connect(ac.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.dur + 0.03);
      });
    });
  }

  ding(): void {
    this.withAudio((ac) => this.playDingForTheme(ac, this.theme));
  }

  levelUp(): void {
    this.withAudio((ac) => this.playLevelUpForTheme(ac, this.theme));
  }

  preview(theme: SoundTheme): void {
    try {
      const ac = this.prepareAudio();
      if (!ac) return;
      this.playDingForTheme(ac, theme);
    } catch {
      // Never block UI actions
    }
  }
}

export const SoundFX = new SoundEngine();
