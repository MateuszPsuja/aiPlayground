import { Injectable } from '@angular/core';

/**
 * Synthesizes short sound effects with the Web Audio API.
 * The AudioContext is created lazily and resumed on user gestures,
 * so sounds stay silent until the player interacts with the page.
 */
@Injectable({ providedIn: 'root' })
export class TetrisSoundService {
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

  move(): void {
    this.tone(220, 0.05, 'square', 0.045);
  }

  rotate(): void {
    this.tone(360, 0.06, 'square', 0.055);
  }

  softDrop(): void {
    this.tone(170, 0.04, 'square', 0.03);
  }

  hardDrop(): void {
    this.tone(150, 0.16, 'sawtooth', 0.09, 0, 55);
  }

  lock(): void {
    this.tone(190, 0.09, 'triangle', 0.08);
  }

  lineClear(count: number): void {
    for (let i = 0; i < Math.min(count, 4); i++) {
      this.tone(520 + i * 180, 0.09, 'square', 0.055, i * 0.07);
    }
  }

  levelUp(): void {
    [440, 554, 659, 880].forEach((freq, i) => this.tone(freq, 0.11, 'square', 0.055, i * 0.08));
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
