/**
 * Bộ tổng hợp âm thanh Web Audio API không cần file mp3 bên ngoài:
 * - Tiếng trống đồng Đông Sơn trầm ấm khi trả lời đúng / qua màn
 * - Chuông đồng ngân khi combo cao hoặc mở đầu hành trình
 * - Âm gỗ khẽ khi sai hoặc hết giờ
 *
 * Dev có thể copy nguyên file này vào Learn & Earn mà không cần hosting file audio.
 */

class HeritageAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;

  unlock() {
    this.unlocked = true;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || !this.unlocked || typeof window === 'undefined') return null;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** Tiếng trống đồng Đông Sơn trầm vang */
  playBronzeDrum(intensity = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const gainLevel = Math.min(0.32, 0.16 * intensity);

    // Thân trống trầm (pitch drop 135Hz -> 62Hz)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(135, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(62, now + 0.28);
    bodyGain.gain.setValueAtTime(gainLevel, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.74);

    // Bề mặt kim loại cộng hưởng
    const rimOsc = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rimOsc.type = 'sine';
    rimOsc.frequency.setValueAtTime(246, now);
    rimOsc.frequency.exponentialRampToValueAtTime(218, now + 0.45);
    rimGain.gain.setValueAtTime(gainLevel * 0.4, now);
    rimGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    rimOsc.connect(rimGain);
    rimGain.connect(ctx.destination);
    rimOsc.start(now);
    rimOsc.stop(now + 0.68);
  }

  /** Âm đúng: trống đồng nhẹ + chuông ngũ cung (tăng cao độ theo combo) */
  playCorrect(combo = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const idx = Math.min(pentatonic.length - 1, Math.max(0, combo - 1));
    const freq = pentatonic[idx];

    this.playBronzeDrum(0.7 + Math.min(0.45, combo * 0.08));

    const chime = ctx.createOscillator();
    const g = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(freq, now + 0.03);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    chime.connect(g);
    g.connect(ctx.destination);
    chime.start(now);
    chime.stop(now + 0.58);
  }

  /** Âm sai: tiếng mõ gỗ ngắn, trầm và nhẹ nhàng */
  playWrong() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Tiếng click chọn màn / bắt đầu hành trình */
  playStepClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.08);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Hồi trống đồng & hợp âm ngũ cung khi vượt đền */
  playStageWin() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playBronzeDrum(1.25);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      const start = ctx.currentTime + 0.1 + i * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.11, start + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.72);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.76);
    });
  }

  /** Âm khi chưa vượt chặng */
  playStageLose() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [329.63, 293.66, 246.94];
    notes.forEach((n, i) => {
      const start = ctx.currentTime + i * 0.15;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, start);
      g.gain.setValueAtTime(0.08, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.44);
    });
  }
}

export const sound = new HeritageAudio();
