import { Injectable } from '@angular/core';

export type MusicTrack = 'title' | 'game';

/**
 * Original ZX Spectrum Jet Set Willy beeper tables, taken from the ROM
 * disassembly (skoolkid.github.io/jetsetwilly): the title theme is the
 * opening of Beethoven's "Moonlight Sonata" (99 notes at $85FB) and the
 * in-game theme is "If I Were a Rich Man" (64 notes at $865F).
 * Each byte is a beeper delay counter; pitch ≈ BEEPER_K / (byte + 1) Hz.
 * The title routine plays every note followed by the same note one octave
 * lower, which is reproduced here.
 */
const TITLE_TUNE: number[] = [
  0x51, 0x3c, 0x33, 0x51, 0x3c, 0x33, 0x51, 0x3c, 0x33, 0x51, 0x3c, 0x33, 0x51, 0x3c, 0x33, 0x51,
  0x3c, 0x33, 0x51, 0x3c, 0x33, 0x51, 0x3c, 0x33, 0x4c, 0x3c, 0x33, 0x4c, 0x3c, 0x33, 0x4c, 0x39,
  0x2d, 0x4c, 0x39, 0x2d, 0x51, 0x40, 0x2d, 0x51, 0x3c, 0x33, 0x51, 0x3c, 0x36, 0x5b, 0x40, 0x36,
  0x66, 0x51, 0x3c, 0x51, 0x3c, 0x33, 0x51, 0x3c, 0x33, 0x28, 0x3c, 0x28, 0x28, 0x36, 0x2d, 0x51,
  0x36, 0x2d, 0x51, 0x36, 0x2d, 0x28, 0x36, 0x28, 0x28, 0x3c, 0x33, 0x51, 0x3c, 0x33, 0x26, 0x3c,
  0x2d, 0x4c, 0x3c, 0x2d, 0x28, 0x40, 0x33, 0x51, 0x40, 0x33, 0x2d, 0x40, 0x36, 0x20, 0x40, 0x36,
  0x3d, 0x79, 0x3d,
];
const GAME_TUNE: number[] = [
  0x56, 0x60, 0x56, 0x60, 0x66, 0x66, 0x80, 0x80, 0x80, 0x80, 0x66, 0x60, 0x56, 0x60, 0x56, 0x60,
  0x66, 0x60, 0x56, 0x4c, 0x48, 0x4c, 0x48, 0x4c, 0x56, 0x56, 0x56, 0x56, 0x56, 0x56, 0x56, 0x56,
  0x40, 0x40, 0x40, 0x40, 0x44, 0x44, 0x4c, 0x4c, 0x56, 0x60, 0x66, 0x60, 0x56, 0x56, 0x66, 0x66,
  0x51, 0x56, 0x60, 0x56, 0x51, 0x51, 0x60, 0x60, 0x40, 0x40, 0x40, 0x40, 0x40, 0x40, 0x40, 0x40,
];
const BEEPER_K = 34050;
const MUSIC_NOTE_SECONDS = 0.15;
const MUSIC_VOLUME = 0.028;
const MUSIC_SCHEDULER_MS = 80;
const MUSIC_LOOKAHEAD_SECONDS = 0.2;

/**
 * Synthesizes short sound effects and background music with the Web Audio API.
 * The AudioContext is created lazily and resumed on user gestures,
 * so sounds stay silent until the player interacts with the page.
 */
@Injectable({ providedIn: 'root' })
export class JetSoundService {
  muted = false;
  private ctx: AudioContext | null = null;
  private musicTrack: MusicTrack | null = null;
  private musicTimer: number | null = null;
  private musicIndex = 0;
  private musicNextTime = 0;

  /** Call from a user gesture to create/resume the AudioContext. */
  unlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => this.beginMusic());
    } else {
      this.beginMusic();
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  /** Request background music for a game state; silent until the ctx is running. */
  startMusic(track: MusicTrack): void {
    this.musicTrack = track;
    this.musicIndex = 0;
    this.stopScheduler();
    this.beginMusic();
  }

  stopMusic(): void {
    this.stopScheduler();
    this.musicTrack = null;
  }

  private beginMusic(): void {
    if (this.musicTimer !== null || this.musicTrack === null) return;
    const ctx = this.ensure();
    if (!ctx || ctx.state !== 'running') return;
    this.musicNextTime = ctx.currentTime + 0.08;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), MUSIC_SCHEDULER_MS);
    this.scheduleMusic();
  }

  private stopScheduler(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    const ctx = this.ensure();
    if (!ctx || this.musicTrack === null) return;
    if (this.muted) {
      this.musicNextTime = ctx.currentTime + 0.08;
      return;
    }
    const notes = this.musicTrack === 'title' ? TITLE_TUNE : GAME_TUNE;
    const horizon = ctx.currentTime + MUSIC_LOOKAHEAD_SECONDS;
    while (this.musicNextTime < horizon) {
      const freq = BEEPER_K / (notes[this.musicIndex] + 1);
      if (this.musicTrack === 'title') {
        this.musicNote(freq, this.musicNextTime, MUSIC_NOTE_SECONDS);
        this.musicNote(freq / 2, this.musicNextTime + MUSIC_NOTE_SECONDS, MUSIC_NOTE_SECONDS);
        this.musicNextTime += MUSIC_NOTE_SECONDS * 2;
      } else {
        this.musicNote(freq, this.musicNextTime, MUSIC_NOTE_SECONDS * 0.92);
        this.musicNextTime += MUSIC_NOTE_SECONDS;
      }
      this.musicIndex = (this.musicIndex + 1) % notes.length;
    }
  }

  private musicNote(freq: number, start: number, duration: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(MUSIC_VOLUME, start + 0.012);
    gain.gain.setValueAtTime(MUSIC_VOLUME, start + duration - 0.035);
    gain.gain.linearRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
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
