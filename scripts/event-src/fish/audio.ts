// Procedural Web Audio underwater sound effects (zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    const a = this.getCtx();
    if (a && a.state === 'suspended') {
      a.resume().catch(() => {});
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ): void {
    const a = this.getCtx();
    if (!a) return;
    if (a.state === 'suspended') {
      a.resume().catch(() => {});
    }
    const now = a.currentTime + delay;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(a.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public playCorrect(combo: number): void {
    const pitchScale = 1 + Math.min(6, Math.max(0, combo - 1)) * 0.06;
    // Soft bubble pop + bright rising marimba-like chime
    this.tone(360 * pitchScale, 740 * pitchScale, 0.11, 'sine', 0.12, 0);
    this.tone(587 * pitchScale, 880 * pitchScale, 0.16, 'triangle', 0.1, 0.05);
    if (combo >= 3) {
      this.tone(1046 * pitchScale, 1318 * pitchScale, 0.2, 'sine', 0.08, 0.11);
    }
  }

  public playWrong(): void {
    this.tone(210, 125, 0.22, 'sawtooth', 0.085, 0);
    this.tone(155, 92, 0.28, 'triangle', 0.12, 0.07);
  }

  public playSharkWarn(): void {
    this.tone(120, 78, 0.25, 'sawtooth', 0.055, 0);
    this.tone(92, 65, 0.22, 'sine', 0.08, 0.04);
  }

  public playSharkBite(): void {
    this.tone(180, 62, 0.2, 'sawtooth', 0.14, 0);
    this.tone(90, 48, 0.3, 'square', 0.07, 0.04);
  }

  public playDash(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.tone(220 * jitter, 520 * jitter, 0.13, 'sine', 0.07, 0);
    this.tone(310 * jitter, 180 * jitter, 0.16, 'triangle', 0.04, 0.05);
  }

  public playTap(): void {
    this.tone(420, 560, 0.06, 'sine', 0.035, 0);
  }

  public playCountdown(go: boolean): void {
    if (go) {
      this.tone(587, 880, 0.22, 'triangle', 0.12, 0);
    } else {
      this.tone(440, 440, 0.11, 'sine', 0.08, 0);
    }
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, 0.24, 'triangle', 0.11, i * 0.11);
    });
  }

  public playLose(): void {
    const notes = [392, 349.23, 293.66, 220];
    notes.forEach((n, i) => {
      this.tone(n, n * 0.96, 0.25, 'sine', 0.09, i * 0.13);
    });
  }
}

export const sound = new SoundEngine();
