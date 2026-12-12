import { Injectable } from '@angular/core';

/**
 * Synthesizes short sound effects with the Web Audio API.
 * The AudioContext is created lazily and resumed on user gestures,
 * so sounds stay silent until the player interacts with the page.
 */
@Injectable({ providedIn: 'root' })
export class JetSoundService {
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

  jump(): void {
    this.tone(280, 0.12, 'square', 0.055, 0, 560);
  }

  land(): void {
    this.tone(140, 0.06, 'triangle', 0.05);
  }

  pickup(): void {
    this.tone(880, 0.07, 'square', 0.05);
    this.tone(1320, 0.09, 'square', 0.05, 0.06);
  }

  grab(): void {
    this.tone(180, 0.06, 'square', 0.045, 0, 260);
  }

  release(): void {
    this.tone(240, 0.06, 'square', 0.04, 0, 180);
  }

  death(): void {
    this.tone(420, 0.28, 'sawtooth', 0.07, 0, 90);
  }

  fall(): void {
    this.tone(360, 0.3, 'sawtooth', 0.06, 0, 60);
  }

  roomTransition(): void {
    this.tone(520, 0.09, 'square', 0.05);
    this.tone(780, 0.12, 'square', 0.05, 0.08);
  }

  win(): void {
    [523, 659, 784, 1046, 1318].forEach((freq, i) =>
      this.tone(freq, 0.14, 'square', 0.055, i * 0.11)
    );
  }

  gameOver(): void {
    [392, 311, 233, 156].forEach((freq, i) =>
      this.tone(freq, 0.24, 'sawtooth', 0.06, i * 0.17)
    );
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
