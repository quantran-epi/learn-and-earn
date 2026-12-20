/**
 * Bộ tổng hợp âm thanh Web Audio thuần (0 file audio ngoài):
 * - Tiếng mái chèo khua nước êm ái (filtered noise sweep)
 * - Tiếng chuông chùa ngân ấm áp khi trả lời đúng / cập bến
 * - Tiếng gỗ trầm khi trả lời sai
 * Tự chờ user gesture qua unlock() để không sinh cảnh báo autoplay.
 */

class SpringStreamAudio {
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

  /** Tiếng mái chèo khua nước suối Yến nhẹ nhàng */
  playOarSplash(intensity = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.55;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / bufferSize);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(280, now + dur);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const vol = Math.min(0.16, 0.09 * intensity);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  /** Chuông chùa ngân ấm áp */
  playTempleBell(pitch = 392, volume = 0.11) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(pitch, now);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(volume, now + 0.02);
    g1.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);
    osc1.connect(g1);
    g1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 1.5);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(pitch * 2.02, now);
    g2.gain.setValueAtTime(0.001, now);
    g2.gain.linearRampToValueAtTime(volume * 0.25, now + 0.015);
    g2.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
    osc2.connect(g2);
    g2.connect(ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.9);
  }

  /** Đúng: chuông ngũ cung + mái chèo rẽ sóng */
  playCorrect(combo = 1) {
    const pentatonic = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
    const pitch = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, combo - 1))];
    this.playTempleBell(pitch, 0.1);
    this.playOarSplash(0.9 + Math.min(0.4, combo * 0.08));
  }

  /** Sai: âm gỗ nhẹ nhàng */
  playWrong() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(132, now + 0.18);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playStepClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.07);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playStageWin() {
    this.playOarSplash(1.2);
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((p, i) => {
      setTimeout(() => this.playTempleBell(p, 0.095), i * 140);
    });
  }

  playStageLose() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [311.13, 277.18, 246.94];
    notes.forEach((n, i) => {
      const start = ctx.currentTime + i * 0.16;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, start);
      g.gain.setValueAtTime(0.075, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.44);
    });
  }
}

export const sound = new SpringStreamAudio();
