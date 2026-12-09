import { Injectable } from '@angular/core';

interface RainColumn {
  /** Head position in cell units (float). */
  y: number;
  /** Cells advanced per frame. */
  speed: number;
  /** Trail length in cells. */
  length: number;
  /** Integer head cell of the previous frame, used to roll accents once per new cell. */
  drawnY: number;
}

@Injectable({
  providedIn: 'root'
})
export class VisualizerService {
  /** CSS pixels per pixel cell; the low-res backing store is stretched by CSS. */
  private static readonly CELL = 8;
  private static readonly MAX_COLUMNS = 400;
  private static readonly MAX_ROWS = 220;

  private static readonly HEAD_COLOR = '#7dffdc';
  private static readonly TRAIL_COLOR = '#0f9e8e';
  private static readonly ACCENT_COLORS = ['#8b5cf6', '#ec4899'];
  private static readonly FADE_COLOR = 'rgba(5, 5, 16, 0.12)';
  private static readonly BG_COLOR = 'rgb(5, 5, 16)';

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private animationFrameId: number | null = null;
  private resizeHandler: (() => void) | null = null;
  private columns: RainColumn[] = [];
  private cols = 0;
  private rows = 0;

  constructor() {
    this.initCanvas();
  }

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
      this.columns.push(this.makeColumn(Math.random() * this.rows));
    }
  }

  private makeColumn(y: number): RainColumn {
    return {
      y,
      speed: 0.25 + Math.random() * 0.65,
      length: 6 + Math.floor(Math.random() * 13),
      drawnY: -1
    };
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
    this.animate();
  }

  stopVisualization(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
    this.columns = [];
  }

  private reducedMotionEnabled(): boolean {
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private animate(): void {
    if (!this.ctx || !this.canvas) {
      return;
    }
    const ctx = this.ctx;
    const rows = this.rows;

    ctx.fillStyle = VisualizerService.FADE_COLOR;
    ctx.fillRect(0, 0, this.cols, rows);

    for (let i = 0; i < this.columns.length; i++) {
      const col = this.columns[i];
      const head = Math.floor(col.y);
      const newCell = head !== col.drawnY;
      col.drawnY = head;

      for (let k = 0; k < col.length; k++) {
        const cellY = head - k;
        if (cellY < 0 || cellY >= rows) {
          continue;
        }
        if (k === 0) {
          if (newCell && Math.random() < 0.05) {
            ctx.fillStyle =
              VisualizerService.ACCENT_COLORS[Math.random() < 0.5 ? 0 : 1];
          } else {
            ctx.fillStyle = VisualizerService.HEAD_COLOR;
          }
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = VisualizerService.TRAIL_COLOR;
          ctx.globalAlpha = Math.max(0.04, 0.5 * (1 - k / col.length));
        }
        ctx.fillRect(i, cellY, 1, 1);
      }
      ctx.globalAlpha = 1;

      col.y += col.speed;
      if (col.y > rows + col.length) {
        col.y = -Math.random() * rows * 0.6 - col.length;
        col.speed = 0.25 + Math.random() * 0.65;
        col.length = 6 + Math.floor(Math.random() * 13);
        col.drawnY = -1;
      }
    }

    this.animationFrameId = requestAnimationFrame(() => this.animate());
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
      const head = (seed * 7) % rows;
      const length = 6 + (seed % 13);
      for (let k = 0; k < length; k++) {
        const cellY = head - k;
        if (cellY < 0 || cellY >= rows) {
          continue;
        }
        if (k === 0) {
          ctx.fillStyle =
            seed % 20 === 0
              ? VisualizerService.ACCENT_COLORS[i % VisualizerService.ACCENT_COLORS.length]
              : VisualizerService.HEAD_COLOR;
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