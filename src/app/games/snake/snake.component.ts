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
import * as THREE from 'three';
import { SnakeSoundService } from './snake-sound.service';

type Direction = 'up' | 'down' | 'left' | 'right';
type GameStatus = 'ready' | 'running' | 'paused' | 'gameover';

interface Cell {
  x: number;
  z: number;
}

const SIZE = 15;
const CENTER = (SIZE - 1) / 2;
const START_INTERVAL = 140;
const MIN_INTERVAL = 70;
const SPEED_STEP = 5;
const FOOD_POINTS = 10;
const BEST_KEY = 'snake3d-best-score';

const DIRECTION_VECTORS: Record<Direction, Cell> = {
  up: { x: 0, z: -1 },
  down: { x: 0, z: 1 },
  left: { x: -1, z: 0 },
  right: { x: 1, z: 0 },
};

const OPPOSITES: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

@Component({
  selector: 'app-snake',
  standalone: true,
  imports: [],
  templateUrl: './snake.component.html',
  styleUrl: './snake.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class SnakeComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('boardContainer') private boardContainer!: ElementRef<HTMLDivElement>;

  private readonly sound = inject(SnakeSoundService);

  // Public game state (rendered by the template)
  status: GameStatus = 'ready';
  score = 0;
  best = 0;
  muted = false;
  snake: Cell[] = [];
  food: Cell | null = null;

  private direction: Direction = 'right';
  private queue: Direction[] = [];
  private foodEaten = 0;
  private prevSnake: Cell[] = [];
  private acc = 0;
  private lastTime = 0;
  private raf = 0;
  private interpT = 1;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private snakeGroup: THREE.Group | null = null;
  private foodMesh: THREE.Mesh | null = null;
  private segmentGeometry: THREE.BoxGeometry | null = null;
  private segmentMeshes: THREE.Mesh[] = [];
  private resizeObserver: ResizeObserver | null = null;
  private readonly headColor = new THREE.Color(0x34f5d5);
  private readonly tailColor = new THREE.Color(0x15803d);

  get length(): number {
    return this.snake.length;
  }

  ngOnInit(): void {
    this.loadBest();
    this.resetGame('ready');
  }

  ngAfterViewInit(): void {
    try {
      this.initThree();
    } catch {
      this.renderer = null;
      this.scene = null;
      this.camera = null;
    }
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.scene) {
      this.scene.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) {
          material.forEach(m => m.dispose());
        } else if (material) {
          material.dispose();
        }
      });
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.segmentMeshes = [];
  }

  // ------------------------------------------------------------------
  // Public actions (called from template / host listener)
  // ------------------------------------------------------------------

  /** Starts a fresh run from `ready`/`gameover`, or resumes from `paused`. */
  startGame(): void {
    if (this.status === 'ready' || this.status === 'gameover') {
      this.sound.unlock();
      this.resetGame();
    } else if (this.status === 'paused') {
      this.status = 'running';
    }
  }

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

  /** Starts a new game from `ready`/`gameover` (or resumes from `paused`), then queues the turn. */
  private steer(dir: Direction): void {
    if (this.status !== 'running') {
      this.startGame();
    }
    this.queueDirection(dir);
  }

  queueDirection(dir: Direction): void {
    if (this.status !== 'running') return;
    const reference = this.queue.length ? this.queue[this.queue.length - 1] : this.direction;
    if (dir === reference || dir === OPPOSITES[reference]) return;
    if (this.queue.length >= 2) return;
    this.queue.push(dir);
  }

  tick(): void {
    if (this.status !== 'running') return;
    if (this.queue.length) {
      this.direction = this.queue.shift()!;
    }
    const vec = DIRECTION_VECTORS[this.direction];
    const head = this.snake[0];
    const newHead: Cell = { x: head.x + vec.x, z: head.z + vec.z };
    if (newHead.x < 0 || newHead.x >= SIZE || newHead.z < 0 || newHead.z >= SIZE) {
      this.endGame();
      return;
    }
    const eating = this.food !== null && newHead.x === this.food.x && newHead.z === this.food.z;
    this.prevSnake = this.snake.map(c => ({ ...c }));
    const limit = eating ? this.snake.length : this.snake.length - 1;
    for (let i = 0; i < limit; i++) {
      if (this.snake[i].x === newHead.x && this.snake[i].z === newHead.z) {
        this.endGame();
        return;
      }
    }
    if (eating) {
      this.snake.unshift(newHead);
      this.score += FOOD_POINTS;
      this.foodEaten++;
      this.sound.eat();
      this.updateBest();
      if (!this.spawnFood()) {
        this.endGame();
        return;
      }
    } else {
      this.snake.unshift(newHead);
      this.snake.pop();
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
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.steer('up');
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.steer('down');
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.steer('left');
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.steer('right');
        break;
      case 'p':
      case 'P':
      case ' ':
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

  private resetGame(toStatus: GameStatus = 'running'): void {
    this.snake = [
      { x: 9, z: 7 },
      { x: 8, z: 7 },
      { x: 7, z: 7 },
    ];
    this.direction = 'right';
    this.queue = [];
    this.foodEaten = 0;
    this.score = 0;
    this.acc = 0;
    this.interpT = 1;
    this.prevSnake = this.snake.map(c => ({ ...c }));
    this.status = toStatus;
    this.spawnFood();
  }

  private spawnFood(): boolean {
    const free: Cell[] = [];
    for (let x = 0; x < SIZE; x++) {
      for (let z = 0; z < SIZE; z++) {
        if (!this.snake.some(seg => seg.x === x && seg.z === z)) {
          free.push({ x, z });
        }
      }
    }
    if (!free.length) {
      this.food = null;
      return false;
    }
    this.food = free[Math.floor(Math.random() * free.length)];
    return true;
  }

  private intervalMs(): number {
    return Math.max(MIN_INTERVAL, START_INTERVAL - this.foodEaten * SPEED_STEP);
  }

  private endGame(): void {
    this.status = 'gameover';
    this.updateBest();
    this.sound.gameOver();
  }

  private loadBest(): void {
    try {
      const raw = localStorage.getItem(BEST_KEY);
      if (raw !== null) {
        const parsed = parseInt(raw, 10);
        if (Number.isFinite(parsed) && parsed >= 0) this.best = parsed;
      }
    } catch {
      // localStorage unavailable (e.g. headless) — keep best at 0.
    }
  }

  private updateBest(): void {
    if (this.score > this.best) {
      this.best = this.score;
      try {
        localStorage.setItem(BEST_KEY, String(this.best));
      } catch {
        // Ignore storage failures.
      }
    }
  }

  // ------------------------------------------------------------------
  // Three.js rendering
  // ------------------------------------------------------------------

  private initThree(): void {
    const container = this.boardContainer?.nativeElement;
    if (!container) return;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f16);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    this.updateCameraFit();

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const directional = new THREE.DirectionalLight(0xffffff, 1.4);
    directional.position.set(6, 12, 8);
    this.scene.add(directional);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE, SIZE),
      new THREE.MeshStandardMaterial({ color: 0x131a24, roughness: 0.95, metalness: 0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.05;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(SIZE, SIZE, 0x2dd4bf, 0x223044);
    grid.position.y = 0.01;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    this.scene.add(grid);

    const borderMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.4, metalness: 0.1 });
    const half = SIZE / 2 + 0.15;
    const barLen = SIZE + 0.6;
    const horizontal = new THREE.BoxGeometry(barLen, 0.3, 0.3);
    const vertical = new THREE.BoxGeometry(0.3, 0.3, barLen);
    const north = new THREE.Mesh(horizontal, borderMat);
    north.position.set(0, 0.1, -half);
    const south = new THREE.Mesh(horizontal, borderMat);
    south.position.set(0, 0.1, half);
    const west = new THREE.Mesh(vertical, borderMat);
    west.position.set(-half, 0.1, 0);
    const east = new THREE.Mesh(vertical, borderMat);
    east.position.set(half, 0.1, 0);
    this.scene.add(north, south, west, east);

    this.segmentGeometry = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    this.snakeGroup = new THREE.Group();
    this.scene.add(this.snakeGroup);

    this.foodMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 24, 16),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.65,
        roughness: 0.3,
        metalness: 0.1,
      })
    );
    this.foodMesh.visible = false;
    this.scene.add(this.foodMesh);

    container.appendChild(this.renderer.domElement);
    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(container);
    this.onResize();
  }

  private onResize(): void {
    if (!this.renderer || !this.camera) return;
    const container = this.boardContainer?.nativeElement;
    if (!container) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.updateCameraFit();
  }

  private updateCameraFit(): void {
    if (!this.camera) return;
    const aspect = this.camera.aspect || 1;
    const vTan = Math.tan(THREE.MathUtils.degToRad(45 / 2));
    const hTan = vTan * aspect;
    // Include the border frame (half extent 7.65). The near (bottom) edge of
    // the board is closer to the tilted camera than the board center, so its
    // projected size is amplified by perspective: divide by the depth at the
    // near edge (distance - projectedDepthHalf), not by the center distance.
    const half = SIZE / 2 + 0.15;
    const projectedDepthHalf = half * Math.cos(Math.PI / 4);
    const distance =
      Math.max(half / hTan, projectedDepthHalf / vTan) / 0.88 + projectedDepthHalf + 1;
    const dir = new THREE.Vector3(0, 1, 1).normalize();
    this.camera.position.copy(dir.multiplyScalar(distance));
    this.camera.lookAt(0, 0, 0);
  }

  private loop = (time: number): void => {
    const dt = Math.min(time - this.lastTime, 100);
    this.lastTime = time;
    if (this.status === 'running') {
      this.acc += dt;
      const interval = this.intervalMs();
      while (this.acc >= interval) {
        this.acc -= interval;
        this.tick();
        if (this.status !== 'running') break;
      }
      this.interpT = Math.min(1, Math.max(0, this.acc / interval));
    } else if (this.status === 'gameover') {
      this.interpT = 1;
    }
    this.render(time);
    this.raf = requestAnimationFrame(this.loop);
  };

  private render(time: number): void {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.syncSnakeMeshes();
    this.syncFoodMesh(time);
    this.renderer.render(this.scene, this.camera);
  }

  private syncSnakeMeshes(): void {
    if (!this.snakeGroup || !this.segmentGeometry) return;
    while (this.segmentMeshes.length < this.snake.length) {
      const mesh = new THREE.Mesh(
        this.segmentGeometry,
        new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 })
      );
      this.snakeGroup.add(mesh);
      this.segmentMeshes.push(mesh);
    }
    while (this.segmentMeshes.length > this.snake.length) {
      const mesh = this.segmentMeshes.pop()!;
      this.snakeGroup.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    for (let i = 0; i < this.snake.length; i++) {
      const source = this.prevSnake[i] ?? this.prevSnake[this.prevSnake.length - 1] ?? this.snake[i];
      const target = this.snake[i];
      const wx = source.x - CENTER + (target.x - source.x) * this.interpT;
      const wz = source.z - CENTER + (target.z - source.z) * this.interpT;
      const mesh = this.segmentMeshes[i];
      mesh.position.set(wx, 0.46, wz);
      const t = this.snake.length <= 1 ? 0 : i / (this.snake.length - 1);
      (mesh.material as THREE.MeshStandardMaterial).color.lerpColors(this.headColor, this.tailColor, t);
    }
  }

  private syncFoodMesh(time: number): void {
    if (!this.foodMesh) return;
    if (!this.food) {
      this.foodMesh.visible = false;
      return;
    }
    this.foodMesh.visible = true;
    this.foodMesh.position.set(this.food.x - CENTER, 0.45, this.food.z - CENTER);
    const scale = 1 + 0.18 * Math.sin(time * 0.006);
    this.foodMesh.scale.setScalar(scale);
  }
}
