import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { TetrisSoundService } from './tetris-sound.service';

type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
type GameStatus = 'running' | 'paused' | 'clearing' | 'gameover';

const COLS = 10;
const ROWS = 20;
const CLEAR_FLASH_MS = 220;
const BOARD_CELL_MIN = 12;

const SHAPES: Record<PieceType, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

const COLORS: Record<PieceType, string> = {
  I: '#22d3ee',
  O: '#facc15',
  T: '#c084fc',
  S: '#34d399',
  Z: '#fb7185',
  J: '#60a5fa',
  L: '#fb923c',
};

const LINE_SCORES = [0, 100, 300, 500, 800];
const PIECE_TYPES = Object.keys(SHAPES) as PieceType[];

function rotateMatrix(matrix: number[][]): number[][] {
  const size = matrix.length;
  const out = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      out[c][size - 1 - r] = matrix[r][c];
    }
  }
  return out;
}

function buildRotations(): Record<PieceType, number[][][]> {
  const out = {} as Record<PieceType, number[][][]>;
  for (const type of PIECE_TYPES) {
    const rotations = [SHAPES[type]];
    for (let i = 1; i < 4; i++) {
      rotations.push(rotateMatrix(rotations[i - 1]));
    }
    out[type] = rotations;
  }
  return out;
}

const ROTATIONS = buildRotations();

interface ActivePiece {
  type: PieceType;
  rotation: number;
  x: number;
  y: number;
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 0xff;
  let g = (n >> 8) & 0xff;
  let b = n & 0xff;
  if (amount >= 0) {
    r += (255 - r) * amount;
    g += (255 - g) * amount;
    b += (255 - b) * amount;
  } else {
    r *= 1 + amount;
    g *= 1 + amount;
    b *= 1 + amount;
  }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

@Component({
  selector: 'app-tetris',
  standalone: true,
  imports: [],
  templateUrl: './tetris.component.html',
  styleUrl: './tetris.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class TetrisComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('boardWrap') private boardWrap!: ElementRef<HTMLDivElement>;
  @ViewChild('boardCanvas') private boardCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('nextCanvas') private nextCanvas!: ElementRef<HTMLCanvasElement>;

  private readonly sound = inject(TetrisSoundService);

  // Public game state (rendered by the template)
  status: GameStatus = 'running';
  score = 0;
  lines = 0;
  level = 1;
  muted = false;

  private grid: (PieceType | 0)[][] = [];
  private active: ActivePiece | null = null;
  private nextType: PieceType = 'I';
  private clearingRows: number[] = [];
  private clearStart = 0;
  private gravityAccum = 0;
  private lastTime = 0;
  private raf = 0;
  private cell = 30;
  private boardCtx: CanvasRenderingContext2D | null = null;
  private nextCtx: CanvasRenderingContext2D | null = null;
  private holdDelay: number | null = null;
  private holdTimer: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  ngOnInit(): void {
    this.resetGame();
  }

  ngAfterViewInit(): void {
    this.setupCanvases();
    this.resizeObserver = new ResizeObserver(() => this.resizeBoard());
    const wrap = this.boardWrap?.nativeElement;
    if (wrap) this.resizeObserver.observe(wrap);
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.stopHoldRepeat();
  }

  // ------------------------------------------------------------------
  // Public actions (called from template / host listener)
  // ------------------------------------------------------------------

  togglePause(): void {
    if (this.status === 'running') {
      this.status = 'paused';
    } else if (this.status === 'paused') {
      this.status = 'running';
    }
  }

  restart(): void {
    this.sound.unlock();
    this.resetGame();
  }

  toggleMute(): void {
    this.sound.unlock();
    this.muted = this.sound.toggleMute();
  }

  moveLeft(): void {
    this.move(-1);
  }

  moveRight(): void {
    this.move(1);
  }

  rotatePiece(): void {
    this.rotate();
  }

  softDrop(): void {
    if (this.status !== 'running' || !this.active) return;
    this.sound.unlock();
    if (this.canPlace(this.active, 0, 1)) {
      this.active.y++;
      this.score += 1;
      this.sound.softDrop();
    } else {
      this.lockPiece();
    }
  }

  hardDrop(): void {
    if (this.status !== 'running' || !this.active) return;
    this.sound.unlock();
    const p = this.active;
    let dist = 0;
    while (this.canPlace(p, 0, 1)) {
      p.y++;
      dist++;
    }
    this.score += dist * 2;
    this.sound.hardDrop();
    this.lockPiece();
  }

  // ------------------------------------------------------------------
  // Touch control helpers (press-and-hold repeats)
  // ------------------------------------------------------------------

  startHoldRepeat(action: 'left' | 'right' | 'rotate' | 'soft'): void {
    this.sound.unlock();
    this.stopHoldRepeat();
    const fn = () => {
      if (action === 'left') this.move(-1);
      else if (action === 'right') this.move(1);
      else if (action === 'rotate') this.rotate();
      else this.softDrop();
    };
    fn();
    this.holdDelay = window.setTimeout(() => {
      this.holdTimer = window.setInterval(fn, 85);
    }, 240);
  }

  stopHoldRepeat(): void {
    if (this.holdDelay !== null) {
      window.clearTimeout(this.holdDelay);
      this.holdDelay = null;
    }
    if (this.holdTimer !== null) {
      window.clearInterval(this.holdTimer);
      this.holdTimer = null;
    }
  }

  // ------------------------------------------------------------------
  // Keyboard input
  // ------------------------------------------------------------------

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const key = event.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(key)) {
      event.preventDefault();
    }
    this.sound.unlock();
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.move(-1);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.move(1);
        break;
      case 'ArrowUp':
      case 'x':
      case 'X':
        this.rotate();
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.softDrop();
        break;
      case ' ':
        this.hardDrop();
        break;
      case 'p':
      case 'P':
        this.togglePause();
        break;
      case 'r':
      case 'R':
        this.restart();
        break;
    }
  }

  // ------------------------------------------------------------------
  // Game core
  // ------------------------------------------------------------------

  private resetGame(): void {
    this.grid = Array.from({ length: ROWS }, () => new Array<PieceType | 0>(COLS).fill(0));
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.clearingRows = [];
    this.gravityAccum = 0;
    this.nextType = this.randomPiece();
    this.status = 'running';
    this.spawnNext();
  }

  private spawnNext(): void {
    const type = this.nextType;
    this.nextType = this.randomPiece();
    const shape = ROTATIONS[type][0];
    const width = shape.length;
    const x = Math.floor((COLS - width) / 2);
    const y = type === 'I' ? -1 : 0;
    this.active = { type, rotation: 0, x, y };
    if (!this.canPlace(this.active, 0, 0)) {
      this.active = null;
      this.status = 'gameover';
      this.sound.gameOver();
    }
  }

  private randomPiece(): PieceType {
    return PIECE_TYPES[Math.floor(Math.random() * PIECE_TYPES.length)];
  }

  private canPlace(piece: ActivePiece, dx: number, dy: number): boolean {
    const shape = ROTATIONS[piece.type][piece.rotation];
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape.length; c++) {
        if (!shape[r][c]) continue;
        const nx = piece.x + dx + c;
        const ny = piece.y + dy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
        if (ny >= 0 && this.grid[ny][nx] !== 0) return false;
      }
    }
    return true;
  }

  private move(dx: number): void {
    if (this.status !== 'running' || !this.active) return;
    if (this.canPlace(this.active, dx, 0)) {
      this.active.x += dx;
      this.sound.move();
    }
  }

  private rotate(): void {
    if (this.status !== 'running' || !this.active) return;
    const p = this.active;
    const nextRotation = (p.rotation + 1) % 4;
    const kicks: [number, number][] = [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [-2, 0],
      [2, 0],
    ];
    for (const [dx, dy] of kicks) {
      const trial: ActivePiece = { ...p, rotation: nextRotation, x: p.x + dx, y: p.y + dy };
      if (this.canPlace(trial, 0, 0)) {
        p.rotation = nextRotation;
        p.x = trial.x;
        p.y = trial.y;
        this.sound.rotate();
        return;
      }
    }
  }

  private lockPiece(): void {
    if (!this.active) return;
    const p = this.active;
    const shape = ROTATIONS[p.type][p.rotation];
    let aboveTop = false;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape.length; c++) {
        if (!shape[r][c]) continue;
        const ny = p.y + r;
        if (ny < 0) {
          aboveTop = true;
          continue;
        }
        this.grid[ny][p.x + c] = p.type;
      }
    }
    this.active = null;
    if (aboveTop) {
      this.status = 'gameover';
      this.sound.gameOver();
      return;
    }
    this.sound.lock();
    const fullRows: number[] = [];
    for (let r = 0; r < ROWS; r++) {
      let full = true;
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c] === 0) {
          full = false;
          break;
        }
      }
      if (full) fullRows.push(r);
    }
    if (fullRows.length) {
      this.clearingRows = fullRows;
      this.clearStart = performance.now();
      this.status = 'clearing';
      this.sound.lineClear(fullRows.length);
      return;
    }
    this.spawnNext();
  }

  private finishClearing(): void {
    const removed = this.clearingRows.length;
    for (const r of [...this.clearingRows].sort((a, b) => b - a)) {
      this.grid.splice(r, 1);
    }
    while (this.grid.length < ROWS) {
      this.grid.unshift(new Array<PieceType | 0>(COLS).fill(0));
    }
    this.lines += removed;
    this.score += LINE_SCORES[removed] * this.level;
    const newLevel = Math.floor(this.lines / 10) + 1;
    if (newLevel > this.level) {
      this.level = newLevel;
      this.sound.levelUp();
    }
    this.clearingRows = [];
    this.status = 'running';
    this.spawnNext();
  }

  private updateGravity(dt: number): void {
    if (this.status !== 'running' || !this.active) return;
    this.gravityAccum += dt;
    const interval = this.gravityInterval();
    while (this.gravityAccum >= interval) {
      this.gravityAccum -= interval;
      if (this.status !== 'running' || !this.active) return;
      if (this.canPlace(this.active, 0, 1)) {
        this.active.y++;
      } else {
        this.lockPiece();
      }
    }
  }

  private gravityInterval(): number {
    return Math.max(80, 800 * Math.pow(0.82, this.level - 1));
  }

  // ------------------------------------------------------------------
  // Rendering
  // ------------------------------------------------------------------

  private loop = (time: number): void => {
    const dt = Math.min(time - this.lastTime, 100);
    this.lastTime = time;
    if (this.status === 'running') this.updateGravity(dt);
    if (this.status === 'clearing' && time - this.clearStart >= CLEAR_FLASH_MS) {
      this.finishClearing();
    }
    this.render(time);
    this.raf = requestAnimationFrame(this.loop);
  };

  private setupCanvases(): void {
    this.resizeBoard();
    const next = this.nextCanvas?.nativeElement;
    if (next) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const logical = 96;
      next.width = Math.round(logical * dpr);
      next.height = Math.round(logical * dpr);
      next.style.width = `${logical}px`;
      next.style.height = `${logical}px`;
      this.nextCtx = next.getContext('2d');
      this.nextCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  private resizeBoard(): void {
    const wrap = this.boardWrap?.nativeElement;
    const availW = wrap?.clientWidth || 320;
    const availH = wrap?.clientHeight || 600;
    this.cell = Math.max(BOARD_CELL_MIN, Math.floor(Math.min(availW / COLS, availH / ROWS)));
    const canvas = this.boardCanvas?.nativeElement;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.cell * COLS;
    const h = this.cell * ROWS;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    this.boardCtx = canvas.getContext('2d');
    this.boardCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private render(time: number): void {
    this.renderBoard(time);
    this.renderNext();
  }

  private renderBoard(time: number): void {
    const ctx = this.boardCtx;
    if (!ctx) return;
    const cell = this.cell;
    const w = COLS * cell;
    const h = ROWS * cell;

    ctx.clearRect(0, 0, w, h);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#131a26');
    bg.addColorStop(1, '#0b0f16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cell + 0.5, 0);
      ctx.lineTo(c * cell + 0.5, h);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * cell + 0.5);
      ctx.lineTo(w, r * cell + 0.5);
      ctx.stroke();
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const type = this.grid[r][c];
        if (type !== 0) this.drawBlock(ctx, c, r, cell, COLORS[type]);
      }
    }

    if (this.active && this.status !== 'gameover') {
      const p = this.active;
      const shape = ROTATIONS[p.type][p.rotation];
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape.length; c++) {
          if (!shape[r][c]) continue;
          const ny = p.y + r;
          if (ny < 0) continue;
          this.drawBlock(ctx, p.x + c, ny, cell, COLORS[p.type], 1.15);
        }
      }
    }

    if (this.clearingRows.length) {
      const alpha = 0.55 + 0.35 * Math.sin(time / 40);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      for (const r of this.clearingRows) {
        ctx.fillRect(0, r * cell, w, cell);
      }
    }
  }

  private drawBlock(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    color: string,
    glow = 1
  ): void {
    const pad = Math.max(2, size * 0.09);
    const px = x * size + pad;
    const py = y * size + pad;
    const w = size - pad * 2;

    const grad = ctx.createLinearGradient(px, py, px, py + w);
    grad.addColorStop(0, shade(color, 0.45));
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, shade(color, -0.3));

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 13 * glow;
    ctx.fillStyle = grad;
    roundRectPath(ctx, px, py, w, w, Math.max(2, size * 0.16));
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    roundRectPath(ctx, px + w * 0.14, py + w * 0.12, w * 0.72, w * 0.22, w * 0.1);
    ctx.fill();
  }

  private renderNext(): void {
    const ctx = this.nextCtx;
    if (!ctx) return;
    const size = 96;
    const cell = 24;
    ctx.clearRect(0, 0, size, size);

    const bg = ctx.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0, '#151d2b');
    bg.addColorStop(1, '#0c1119');
    ctx.fillStyle = bg;
    roundRectPath(ctx, 0, 0, size, size, 10);
    ctx.fill();

    const shape = SHAPES[this.nextType];
    const occupied: [number, number][] = [];
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape.length; c++) {
        if (shape[r][c]) occupied.push([r, c]);
      }
    }
    const minR = Math.min(...occupied.map(([r]) => r));
    const maxR = Math.max(...occupied.map(([r]) => r));
    const minC = Math.min(...occupied.map(([, c]) => c));
    const maxC = Math.max(...occupied.map(([, c]) => c));
    const shapeRows = maxR - minR + 1;
    const shapeCols = maxC - minC + 1;
    const originX = (size - shapeCols * cell) / 2;
    const originY = (size - shapeRows * cell) / 2;

    for (const [r, c] of occupied) {
      const px = originX + (c - minC) * cell;
      const py = originY + (r - minR) * cell;
      const pad = Math.max(2, cell * 0.09);
      const w = cell - pad * 2;
      const color = COLORS[this.nextType];
      const grad = ctx.createLinearGradient(px, py, px, py + w);
      grad.addColorStop(0, shade(color, 0.45));
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, shade(color, -0.3));
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = grad;
      roundRectPath(ctx, px + pad, py + pad, w, w, 3);
      ctx.fill();
      ctx.restore();
    }
  }
}
