import { Injectable } from '@angular/core';

/**
 * Synthesizes short sound effects with the Web Audio API.
 * The AudioContext is created lazily and resumed on user gestures,
 * so sounds stay silent until the player interacts with the page.
 */
@Injectable({ providedIn: 'root' })
export class SnakeSoundService {
  muted = false;
  private ctx: AudioContext | null = null;

  /** Call from a user gesture to create/resume the AudioContext. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  eat(): void {
    this.tone(660, 0.08, 'square', 0.05);
    this.tone(880, 0.1, 'square', 0.05, 0.06);
  }

  gameOver(): void {
    [392, 311, 233, 156].forEach((freq, i) => this.tone(freq, 0.24, 'sawtooth', 0.06, i * 0.17));
  }

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ctor) return null;
    if (!this.ctx) this.ctx = new ctor();
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.06,
    delay = 0,
    slideTo?: number
  ): void {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }
}
