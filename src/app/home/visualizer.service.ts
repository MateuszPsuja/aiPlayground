import { Injectable, NgZone, inject } from '@angular/core';

interface RainColumn {
  /** Head position in cell units (float). */
  y: number;
  /** Cells advanced per frame. */
  speed: number;
  /** Trail length in cells. */
  length: number;
  /** Integer head cell of the previous frame, used to roll accents once per new cell. */
  drawnY: number;
  /** Whether the column is currently raining; inactive columns wait to restart. */
  active: boolean;
  /** Frames remaining before an inactive column restarts. */
  respawnIn: number;
}

@Injectable({
  providedIn: 'root'
})
export class VisualizerService {
  /** CSS pixels per pixel cell; the low-res backing store is stretched by CSS. */
  private static readonly CELL = 8;
  private static readonly MAX_COLUMNS = 400;
  private static readonly MAX_ROWS = 220;

  private static readonly HEAD_COLOR = '#6bff8f';
  private static readonly TRAIL_COLOR = '#22c55e';
  private static readonly FADE_COLOR = 'rgba(5, 5, 16, 0.05)';
  private static readonly BG_COLOR = 'rgb(5, 5, 16)';
  private static readonly FRAME_INTERVAL_MS = 1000 / 60;
  /** Fraction of columns raining at any time; the rest wait before restarting. */
  private static readonly COLUMN_DENSITY = 0.3;

  private ngZone = inject(NgZone);

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private animationFrameId: number | null = null;
  private resizeHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private columns: RainColumn[] = [];
  private cols = 0;
  private rows = 0;
  private running = false;
  private lastFrameTime = 0;

  private initCanvas(): void {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'visualizer-canvas';
    const style = this.canvas.style;
    style.position = 'fixed';
    style.top = '0';
    style.left = '0';
    style.width = '100vw';
    style.height = '100vh';
    style.zIndex = '1';
    style.pointerEvents = 'none';
    style.imageRendering = 'pixelated';

    if (!document.getElementById('visualizer-canvas')) {
      document.body.appendChild(this.canvas);
    }

    this.ctx = this.canvas.getContext('2d');
    this.resizeHandler = () => this.resizeCanvas();
    window.addEventListener('resize', this.resizeHandler);
    this.resizeCanvas();
  }

  private resizeCanvas(): void {
    if (!this.canvas) {
      return;
    }
    this.cols = Math.min(
      VisualizerService.MAX_COLUMNS,
      Math.max(8, Math.ceil(window.innerWidth / VisualizerService.CELL))
    );
    this.rows = Math.min(
      VisualizerService.MAX_ROWS,
      Math.max(8, Math.ceil(window.innerHeight / VisualizerService.CELL))
    );
    this.canvas.width = this.cols;
    this.canvas.height = this.rows;
    if (this.ctx) {
      this.ctx.fillStyle = VisualizerService.BG_COLOR;
      this.ctx.fillRect(0, 0, this.cols, this.rows);
    }
    this.buildColumns();
  }

  private buildColumns(): void {
    this.columns = [];
    for (let i = 0; i < this.cols; i++) {
      const active = Math.random() < VisualizerService.COLUMN_DENSITY;
      this.columns.push(
        this.makeColumn(active ? Math.random() * this.rows : -1, active)
      );
    }
  }

  private makeColumn(y: number, active: boolean): RainColumn {
    return {
      y,
      speed: this.randomSpeed(),
      length: this.randomLength(),
      drawnY: -1,
      active,
      respawnIn: active ? 0 : this.randomRespawnDelay()
    };
  }

  private randomSpeed(): number {
    return 0.6 + Math.random() * 1.0;
  }

  private randomLength(): number {
    return 6 + Math.floor(Math.random() * 13);
  }

  /** 1–10 s of waiting before an inactive column restarts. */
  private randomRespawnDelay(): number {
    return 60 + Math.floor(Math.random() * 540);
  }

  startVisualization(): void {
    if (!this.canvas || !this.ctx) {
      this.initCanvas();
    }
    if (!this.ctx || !this.canvas) {
      return;
    }
    if (this.reducedMotionEnabled()) {
      this.drawStaticFrame();
      return;
    }
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastFrameTime = 0;
    this.visibilityHandler = () => this.onVisibilityChange();
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.ngZone.runOutsideAngular(() => this.animate(performance.now()));
  }

  stopVisualization(): void {
    this.running = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
    this.columns = [];
    this.lastFrameTime = 0;
  }

  private onVisibilityChange(): void {
    if (document.hidden) {
      if (this.animationFrameId !== null) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }
    } else if (this.running && this.animationFrameId === null && this.ctx && this.canvas) {
      this.ngZone.runOutsideAngular(() => this.animate(performance.now()));
    }
  }

  private reducedMotionEnabled(): boolean {
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private animate(timestamp: number): void {
    if (!this.running || !this.ctx || !this.canvas) {
      return;
    }
    if (timestamp - this.lastFrameTime >= VisualizerService.FRAME_INTERVAL_MS) {
      this.lastFrameTime = timestamp;
      const ctx = this.ctx;
      const rows = this.rows;

      ctx.fillStyle = VisualizerService.FADE_COLOR;
      ctx.fillRect(0, 0, this.cols, rows);

      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        if (!col.active) {
          if (--col.respawnIn <= 0) {
            col.y = -Math.random() * rows * 0.6 - col.length;
            col.speed = this.randomSpeed();
            col.length = this.randomLength();
            col.drawnY = -1;
            col.active = true;
          }
          continue;
        }
        const head = Math.floor(col.y);
        // Draw only the head cell; the per-frame fade darkens older cells,
        // which forms the trail. Columns that have not entered a new cell
        // are skipped entirely.
        if (head !== col.drawnY && head >= 0 && head < rows) {
          ctx.fillStyle = VisualizerService.HEAD_COLOR;
          ctx.fillRect(i, head, 1, 1);
        }
        col.drawnY = head;

        col.y += col.speed;
        if (col.y > rows + col.length) {
          if (Math.random() < VisualizerService.COLUMN_DENSITY) {
            col.y = -Math.random() * rows * 0.6 - col.length;
            col.speed = this.randomSpeed();
            col.length = this.randomLength();
            col.drawnY = -1;
          } else {
            col.active = false;
            col.y = -1;
            col.respawnIn = this.randomRespawnDelay();
            col.drawnY = -1;
          }
        }
      }
    }

    this.animationFrameId = requestAnimationFrame(t => this.animate(t));
  }

  /** One deterministic frame for prefers-reduced-motion; no rAF loop. */
  private drawStaticFrame(): void {
    if (!this.ctx || !this.canvas) {
      return;
    }
    const ctx = this.ctx;
    const rows = this.rows;

    ctx.fillStyle = VisualizerService.BG_COLOR;
    ctx.fillRect(0, 0, this.cols, rows);

    for (let i = 0; i < this.columns.length; i++) {
      // Deterministic pseudo-random layout seeded by column index.
      const seed = (i * 2654435761) % 1000;
      if (seed % 10 >= 3) {
        continue; // Keep only ~COLUMN_DENSITY of columns, like the animation.
      }
      const head = (seed * 7) % rows;
      const length = 6 + (seed % 13);
      for (let k = 0; k < length; k++) {
        const cellY = head - k;
        if (cellY < 0 || cellY >= rows) {
          continue;
        }
        if (k === 0) {
          ctx.fillStyle = VisualizerService.HEAD_COLOR;
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = VisualizerService.TRAIL_COLOR;
          ctx.globalAlpha = Math.max(0.04, 0.5 * (1 - k / length));
        }
        ctx.fillRect(i, cellY, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
}