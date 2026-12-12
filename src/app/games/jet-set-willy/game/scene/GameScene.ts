import { Scene } from 'phaser';
import type { GameObjects } from 'phaser';
import { JetSoundService } from '../sound.service';
import { createTextures, makeCanvas } from '../textures';
import {
  TILE,
  COLS,
  ROWS,
  WIDTH,
  HEIGHT,
  STRIP_TOP_ROW,
  SCALE,
  DESIGN_W,
  DESIGN_H,
  LIVES,
  GRAVITY,
  JUMP_VELOCITY,
  MOVE_SPEED,
  MAX_FALL_SPEED,
  PLAYER_W,
  PLAYER_H,
  COYOTE_TIME,
  JUMP_BUFFER_TIME,
  MIN_ROPE_LENGTH,
  MAX_STEP_HEIGHT,
  COL_15,
  COL_16,
  PALETTE,
} from '../constants';
import { ROOM_MAP, TOTAL_GLASSES } from '../rooms';
import type { RoomDef, ExitDirection } from '../rooms';

export type GameStatus = 'title' | 'running' | 'paused' | 'gameover' | 'won';

export interface GameEvents {
  onLivesChanged: (lives: number) => void;
  onGlassesChanged: (collected: number, total: number) => void;
  onStatusChanged: (status: GameStatus) => void;
  onRoomChanged: (roomId: string, roomName: string) => void;
}

interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  grounded: boolean;
  grabbed?: RopeState | null;
}

interface RopeState {
  col: number;
  row: number;
  anchorX: number;
  anchorY: number;
  length: number;
  maxLength: number;
  theta: number;
  omega: number;
  line: GameObjects.Graphics;
  anchorDot: GameObjects.Arc;
}

interface GuardianState {
  col: number;
  row: number;
  type: 'patrol-h' | 'patrol-v' | 'bounce';
  range: [number, number];
  x: number;
  y: number;
  dir: number;
  vy: number;
  sprite: GameObjects.Image;
}

interface HazardState {
  col: number;
  row: number;
  type: 'spikes' | 'candle';
  sprite: GameObjects.Image;
}

interface CollectibleState {
  id: string;
  col: number;
  row: number;
  type: 'glass' | 'bottle';
  sprite: GameObjects.Image;
  collected: boolean;
}

const paletteNum = (i: number): number => parseInt(PALETTE[i].slice(1), 16);

const CLIMB_SPEED = 24;
const PUMP_RATE = 5;
const GUARDIAN_SPEED = 28;
const LAND_SPEED = 250;
const ROPE_REGRAB_COOLDOWN = 0.35;

export class GameScene extends Scene {
  private room!: RoomDef;
  private entryDirection: ExitDirection | null = null;
  private player!: PlayerState;
  private ropes: RopeState[] = [];
  private guardians: GuardianState[] = [];
  private hazards: HazardState[] = [];
  private collectibles: CollectibleState[] = [];
  private collectedIds = new Set<string>();
  private staticImage: GameObjects.Image | null = null;
  private playerSprite!: GameObjects.Image;
  private propSprites: GameObjects.Image[] = [];
  private roomNameText!: GameObjects.Text;
  private itemsText!: GameObjects.Text;
  private timeText!: GameObjects.Text;
  private lifeSprites: GameObjects.Image[] = [];
  private titleObjects: GameObjects.GameObject[] = [];

  private lives = LIVES;
  private glassesCollected = 0;
  private status: GameStatus = 'title';
  private gameTime = 0;
  private jumpBuffer = 0;
  private jumpReleased = false;
  private coyote = 0;
  private ropeCooldown = 0;
  private inputState = { left: false, right: false, climbUp: false, climbDown: false };
  private prevInputState = { left: false, right: false };
  private facing = 1;
  private animTimer = 0;
  private walkFrame = 0;

  constructor(
    private readonly gameSound: JetSoundService,
    private readonly gameEvents: GameEvents
  ) {
    super('jet-set-willy-scene');
  }

  create(): void {
    createTextures(this);
    this.cameras.main.setZoom(SCALE);
    this.cameras.main.setRoundPixels(true);
    // Zoom scales around the camera centre, so shift the scroll to put the
    // top-left of the zoomed view at the top-left of the 256x216 design buffer.
    this.cameras.main.setScroll((-DESIGN_W * (SCALE - 1)) / 2, (-DESIGN_H * (SCALE - 1)) / 2);
    this.cameras.main.setBackgroundColor(paletteNum(0));
    this.playerSprite = this.add.image(0, 0, 'player-0');
    this.playerSprite.setOrigin(0, 0);
    this.playerSprite.setDepth(5);
    this.buildStatusStrip();
    this.loadRoom('bathroom', null);
    this.setStatus('title');
    this.drawTitleOverlay();
  }

  private buildStatusStrip(): void {
    const stripTop = STRIP_TOP_ROW * TILE;
    this.roomNameText = this.add
      .text(WIDTH / 2, stripTop + 1, '', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: PALETTE[14],
      })
      .setOrigin(0.5, 0)
      .setDepth(4);
    this.itemsText = this.add
      .text(2, stripTop + 9, '', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#ffffff',
      })
      .setOrigin(0, 0)
      .setDepth(4);
    this.timeText = this.add
      .text(WIDTH - 2, stripTop + 9, 'Time 7:00am', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: PALETTE[14],
      })
      .setOrigin(1, 0)
      .setDepth(4);
    this.updateItemsStrip();
    this.updateLivesStrip();
  }

  private updateItemsStrip(): void {
    this.itemsText.setText(`ITEMS COLLECTED ${String(this.glassesCollected).padStart(3, '0')}`);
  }

  /** Original-style clock: starts at 7:00am and gains one minute every 5 seconds of play. */
  private updateGameTime(): void {
    const totalMinutes = Math.floor(this.gameTime / 5);
    const hour24 = 7 + Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    const hour12 = ((hour24 - 1) % 12) + 1;
    this.timeText.setText(`Time ${hour12}:${String(minute).padStart(2, '0')}am`);
  }

  private updateLivesStrip(): void {
    this.lifeSprites.forEach(sprite => sprite.destroy());
    this.lifeSprites = [];
    const stripTop = STRIP_TOP_ROW * TILE;
    for (let i = 0; i < this.lives; i++) {
      const sprite = this.add.image(4 + i * 10, stripTop + 16, `willy-mini-${i % 4}`);
      sprite.setOrigin(0, 0);
      sprite.setDepth(4);
      this.lifeSprites.push(sprite);
    }
  }

  override update(time: number, delta: number): void {
    if (this.status !== 'running') return;
    const dt = Math.min(delta / 1000, 1 / 30);
    this.gameTime += dt;
    this.updateGameTime();
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.ropeCooldown = Math.max(0, this.ropeCooldown - dt);
    const pressedLeft = this.inputState.left && !this.prevInputState.left;
    const pressedRight = this.inputState.right && !this.prevInputState.right;
    this.prevInputState.left = this.inputState.left;
    this.prevInputState.right = this.inputState.right;

    if (this.player.grabbed) {
      this.updateGrab(dt, pressedLeft, pressedRight);
    } else {
      this.updateMovement(dt);
      this.tryGrab();
    }
    this.updateGuardians(dt);
    this.updateCollectibles(time, dt);
    this.updateHazards();
    this.updateTransitions();
    if (this.inputState.right && !this.inputState.left) this.facing = 1;
    else if (this.inputState.left && !this.inputState.right) this.facing = -1;
    this.updateVisuals(time, dt);
  }

  // ------------------------------------------------------------------
  // Public input API (called from the Angular component)
  // ------------------------------------------------------------------

  setLeft(value: boolean): void {
    this.inputState.left = value;
  }

  setRight(value: boolean): void {
    this.inputState.right = value;
  }

  setClimbUp(value: boolean): void {
    this.inputState.climbUp = value;
  }

  setClimbDown(value: boolean): void {
    this.inputState.climbDown = value;
  }

  pressJump(): void {
    if (this.status === 'title') {
      this.startGame();
      return;
    }
    if (this.status !== 'running') return;
    this.jumpBuffer = JUMP_BUFFER_TIME;
    this.jumpReleased = false;
  }

  releaseJump(): void {
    this.jumpReleased = true;
  }

  togglePause(): void {
    if (this.status === 'running') {
      this.setStatus('paused');
    } else if (this.status === 'paused') {
      this.setStatus('running');
    }
  }

  startGame(): void {
    if (this.status !== 'title') return;
    this.clearTitleOverlay();
    this.setStatus('running');
  }

  /** Dev/validation aid: jump straight to a room (starts the game if on the title screen). */
  jumpToRoom(roomId: string): void {
    if (this.status === 'title') this.startGame();
    this.loadRoom(roomId, null);
  }

  private drawTitleOverlay(): void {
    const g = this.add.graphics();
    g.setDepth(10);
    g.fillStyle(paletteNum(0), 1);
    g.fillRect(0, 0, WIDTH, DESIGN_H);
    // Isometric 3D mark: cyan top, green left, blue right faces.
    const cx = WIDTH / 2;
    const cy = 48;
    const s = 14;
    g.fillStyle(paletteNum(13), 1);
    g.fillTriangle(cx, cy - s / 2, cx + s, cy, cx, cy + s / 2);
    g.fillTriangle(cx, cy - s / 2, cx, cy + s / 2, cx - s, cy);
    g.fillStyle(paletteNum(12), 1);
    g.fillTriangle(cx - s, cy, cx, cy + s / 2, cx, cy + s * 1.5);
    g.fillTriangle(cx - s, cy, cx, cy + s * 1.5, cx - s, cy + s);
    g.fillStyle(paletteNum(9), 1);
    g.fillTriangle(cx + s, cy, cx, cy + s / 2, cx, cy + s * 1.5);
    g.fillTriangle(cx + s, cy, cx, cy + s * 1.5, cx + s, cy + s);

    const titleStyle = {
      fontFamily: 'monospace',
      fontSize: '26px',
      fontStyle: 'bold',
      color: PALETTE[10],
    };
    const jet = this.add.text(WIDTH / 2, 88, 'JET SET', titleStyle).setOrigin(0.5).setDepth(11);
    jet.setShadow(2, 2, PALETTE[2], 0, true, true);
    const willy = this.add.text(WIDTH / 2, 118, 'WILLY', titleStyle).setOrigin(0.5).setDepth(11);
    willy.setShadow(2, 2, PALETTE[2], 0, true, true);
    const press = this.add
      .text(WIDTH / 2, 168, '++++ Press ENTER to Start ++++', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: PALETTE[14],
      })
      .setOrigin(0.5)
      .setDepth(11);
    this.tweens.add({ targets: press, alpha: 0.15, duration: 450, yoyo: true, repeat: -1 });
    this.titleObjects = [g, jet, willy, press];
  }

  private clearTitleOverlay(): void {
    this.tweens.killTweensOf(this.titleObjects);
    this.titleObjects.forEach(o => o.destroy());
    this.titleObjects = [];
  }

  restart(): void {
    this.lives = LIVES;
    this.glassesCollected = 0;
    this.gameTime = 0;
    this.collectedIds.clear();
    this.gameEvents.onLivesChanged(this.lives);
    this.gameEvents.onGlassesChanged(0, TOTAL_GLASSES);
    this.updateItemsStrip();
    this.updateGameTime();
    this.updateLivesStrip();
    this.setStatus('running');
    this.loadRoom('bathroom', null);
  }

  // ------------------------------------------------------------------
  // Room loading
  // ------------------------------------------------------------------

  private loadRoom(roomId: string, entryDirection: ExitDirection | null): void {
    const room = ROOM_MAP[roomId];
    if (!room) return;
    this.room = room;
    this.entryDirection = entryDirection;

    this.cameras.main.setBackgroundColor(paletteNum(room.theme.paper));
    this.clearRoomEntities();
    this.buildStaticTiles(room);
    this.placeProps(room);

    this.ropes = room.ropes.map(rope => this.createRope(rope));
    this.guardians = room.guardians.map(g => this.createGuardian(g));
    this.hazards = room.hazards.map(h => this.createHazard(h));
    this.collectibles = room.collectibles.map((c, i) => this.createCollectible(c, i));

    this.spawnPlayer(entryDirection);
    this.roomNameText.setText(room.name.toUpperCase());
    this.gameEvents.onRoomChanged(room.id, room.name);
  }

  private clearRoomEntities(): void {
    this.ropes.forEach(r => {
      r.line.destroy();
      r.anchorDot.destroy();
    });
    this.guardians.forEach(g => g.sprite.destroy());
    this.hazards.forEach(h => h.sprite.destroy());
    this.collectibles.forEach(c => c.sprite.destroy());
    this.propSprites.forEach(d => d.destroy());
    this.ropes = [];
    this.guardians = [];
    this.hazards = [];
    this.collectibles = [];
    this.propSprites = [];
    this.staticImage?.destroy();
    this.staticImage = null;
  }

  /** Bakes the room's wall/floor/step tiles into one canvas texture and shows it as a single image. */
  private buildStaticTiles(room: RoomDef): void {
    const key = `room-static-${room.id}`;
    if (!this.textures.exists(key)) {
      const { canvas, ctx } = makeCanvas(WIDTH, DESIGN_H);
      ctx.clearRect(0, 0, WIDTH, DESIGN_H);
      const wallKey = room.theme.wallStyle ?? 'tile-brick-orange';
      const floorKey = room.theme.floorStyle ?? 'band-floor-14';
      const stepKey = room.theme.stepStyle ?? 'step-14';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = room.map[r][c];
          if (ch === '.') continue;
          const texKey = ch === '#' ? wallKey : ch === '=' ? floorKey : stepKey;
          const source = this.textures.get(texKey).getSourceImage();
          ctx.drawImage(source as unknown as CanvasImageSource, c * TILE, r * TILE);
          if (ch === '#' && (r === 0 || room.map[r - 1][c] === '.')) {
            ctx.fillStyle = PALETTE[14];
            ctx.fillRect(c * TILE, r * TILE, TILE, 1);
          }
        }
      }
      ctx.fillStyle = PALETTE[0];
      ctx.fillRect(0, HEIGHT, WIDTH, DESIGN_H - HEIGHT);
      this.textures.addCanvas(key, canvas);
    }
    this.staticImage = this.add.image(0, 0, key);
    this.staticImage.setOrigin(0, 0);
    this.staticImage.setDepth(0);
  }

  private placeProps(room: RoomDef): void {
    for (const prop of room.props) {
      const sprite = this.add.image(prop.col * TILE, prop.row * TILE, prop.sprite);
      sprite.setOrigin(0, 0);
      sprite.setDepth(1);
      if (prop.len && prop.len * TILE > sprite.width) {
        sprite.setDisplaySize(prop.len * TILE, sprite.height);
      }
      this.propSprites.push(sprite);
    }
  }

  private createRope(rope: { col: number; row: number; length: number; maxLength: number; initialAngle: number }): RopeState {
    const anchorX = (rope.col + 0.5) * TILE;
    const anchorY = rope.row * TILE + TILE;
    const line = this.add.graphics();
    line.setDepth(2);
    const anchorDot = this.add.circle(anchorX, anchorY, 2, paletteNum(14));
    anchorDot.setDepth(2);
    const state: RopeState = {
      col: rope.col,
      row: rope.row,
      anchorX,
      anchorY,
      length: rope.length,
      maxLength: rope.maxLength,
      theta: rope.initialAngle,
      omega: 0,
      line,
      anchorDot,
    };
    this.renderRope(state);
    return state;
  }

  private renderRope(rope: RopeState): void {
    rope.line.clear();
    const endX = rope.anchorX + rope.length * Math.sin(rope.theta);
    const endY = rope.anchorY + rope.length * Math.cos(rope.theta);
    const dx = endX - rope.anchorX;
    const dy = endY - rope.anchorY;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    const stepX = (dx / dist) * 4;
    const stepY = (dy / dist) * 4;
    const steps = Math.floor(dist / 4);
    for (let i = 0; i <= steps; i++) {
      const px = rope.anchorX + stepX * i;
      const py = rope.anchorY + stepY * i;
      rope.line.fillStyle(i % 2 === 0 ? paletteNum(14) : 0xffffff, 1);
      rope.line.fillRect(px - 1, py - 1, 2, 2);
    }
  }

  private createGuardian(g: { col: number; row: number; type: 'patrol-h' | 'patrol-v' | 'bounce'; range: [number, number] }): GuardianState {
    const texture = g.type === 'bounce' ? 'guardian-bounce' : 'guardian-patrol';
    const sprite = this.add.image(g.col * TILE + 1, g.row * TILE - 1, texture);
    sprite.setOrigin(0, 0);
    sprite.setDepth(3);
    return {
      col: g.col,
      row: g.row,
      type: g.type,
      range: g.range,
      x: g.col * TILE + 1,
      y: g.type === 'bounce' ? g.row * TILE : g.row * TILE - 1,
      dir: 1,
      vy: 0,
      sprite,
    };
  }

  private createHazard(h: { col: number; row: number; type: 'spikes' | 'candle' }): HazardState {
    const texture = h.type === 'spikes' ? 'spikes' : 'candle';
    const sprite = this.add.image(h.col * TILE, h.row * TILE + (h.type === 'spikes' ? 2 : 0), texture);
    sprite.setOrigin(0, 0);
    sprite.setDepth(3);
    return { col: h.col, row: h.row, type: h.type, sprite };
  }

  private createCollectible(c: { col: number; row: number; type: 'glass' | 'bottle' }, index: number): CollectibleState {
    const id = `${this.room.id}:${index}`;
    const sprite = this.add.image(c.col * TILE + 4, c.row * TILE + 4, c.type);
    sprite.setOrigin(0.5, 0.5);
    sprite.setDepth(3);
    const collected = this.collectedIds.has(id);
    sprite.setVisible(!collected);
    return { id, col: c.col, row: c.row, type: c.type, sprite, collected };
  }

  private spawnPlayer(entryDirection: ExitDirection | null): void {
    let x: number;
    let y: number;
    if (entryDirection === 'top') {
      x = 12 * TILE + 4 - PLAYER_W / 2;
      y = 10;
    } else if (entryDirection === 'bottom') {
      x = 12 * TILE + 4 - PLAYER_W / 2;
      y = HEIGHT - 8 - PLAYER_H;
    } else if (entryDirection === 'left') {
      x = 10;
      y = 11 * TILE - PLAYER_H / 2;
    } else if (entryDirection === 'right') {
      x = WIDTH - 10 - PLAYER_W;
      y = 11 * TILE - PLAYER_H / 2;
    } else {
      x = this.room.spawn.col * TILE;
      y = this.room.spawn.row * TILE;
    }
    this.player = { x, y, vx: 0, vy: 0, w: PLAYER_W, h: PLAYER_H, grounded: false, grabbed: null };
    this.ropeCooldown = 0;
  }

  // ------------------------------------------------------------------
  // Movement and physics
  // ------------------------------------------------------------------

  private updateMovement(dt: number): void {
    const p = this.player;

    if (this.jumpBuffer > 0 && (p.grounded || this.coyote > 0)) {
      p.vy = JUMP_VELOCITY;
      p.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.gameSound.jump();
    }

    if (this.jumpReleased && p.vy < 0) {
      p.vy *= 0.45;
    }
    this.jumpReleased = false;

    const inputDir = (this.inputState.right ? 1 : 0) - (this.inputState.left ? 1 : 0);
    if (inputDir !== 0) {
      p.vx = inputDir * MOVE_SPEED;
    } else {
      const decay = Math.max(0, 1 - 9 * dt);
      p.vx *= decay;
      if (Math.abs(p.vx) < 3) p.vx = 0;
    }

    p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL_SPEED);

    const fallSpeed = p.vy;
    const prevGrounded = p.grounded;
    this.moveX(p, p.vx * dt);
    this.moveY(p, p.vy * dt);

    if (!prevGrounded && p.grounded && fallSpeed > LAND_SPEED) {
      this.gameSound.land();
    }

    if (p.grounded) {
      this.coyote = COYOTE_TIME;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }
  }

  private moveX(p: PlayerState, dx: number): void {
    if (dx === 0) return;
    const prevX = p.x;
    p.x += dx;
    if (this.collidesAt(p.x, p.y)) {
      let stepped = false;
      for (let step = 1; step <= MAX_STEP_HEIGHT; step++) {
        if (!this.collidesAt(p.x, p.y - step)) {
          p.y -= step;
          stepped = true;
          break;
        }
      }
      if (!stepped) {
        p.x = prevX;
      }
    }
  }

  private moveY(p: PlayerState, dy: number): void {
    p.grounded = false;
    const prevY = p.y;
    p.y += dy;
    if (this.collidesAt(p.x, p.y)) {
      if (dy > 0) {
        const r = Math.floor((p.y + p.h) / TILE);
        p.y = r * TILE - p.h;
        p.grounded = true;
        p.vy = 0;
      } else if (dy < 0) {
        const r = Math.floor(p.y / TILE);
        p.y = (r + 1) * TILE;
        p.vy = 0;
      } else {
        p.y = prevY;
      }
    } else {
      p.grounded = this.isGrounded(p);
    }
  }

  private isGrounded(p: PlayerState): boolean {
    const bottom = p.y + p.h;
    const r = Math.floor((bottom + 1) / TILE);
    const minCol = Math.floor(p.x / TILE);
    const maxCol = Math.floor((p.x + p.w) / TILE);
    for (let c = minCol; c <= maxCol; c++) {
      if (this.isSolidAt(c, r)) return true;
    }
    return false;
  }

  private isSolidAt(col: number, row: number): boolean {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    const ch = this.room.map[row][col];
    return ch === '#' || ch === '=' || ch === 'S';
  }

  private collidesAt(x: number, y: number): boolean {
    const p = this.player;
    const right = x + p.w;
    const bottom = y + p.h;
    const minCol = Math.floor(x / TILE);
    const maxCol = Math.floor((right - 0.001) / TILE);
    const minRow = Math.floor(y / TILE);
    const maxRow = Math.floor((bottom - 0.001) / TILE);
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (!this.isSolidAt(c, r)) continue;
        if (x < (c + 1) * TILE && right > c * TILE && y < (r + 1) * TILE && bottom > r * TILE) {
          return true;
        }
      }
    }
    return false;
  }

  // ------------------------------------------------------------------
  // Rope mechanics
  // ------------------------------------------------------------------

  private tryGrab(): void {
    if (this.player.grabbed || this.ropeCooldown > 0) return;
    const inputDir = (this.inputState.right ? 1 : 0) - (this.inputState.left ? 1 : 0);
    for (const rope of this.ropes) {
      if (!this.playerOverlapsRope(rope)) continue;
      const endVx = rope.length * rope.omega * Math.cos(rope.theta);
      if (Math.abs(endVx) < 5) {
        if (inputDir !== 0) {
          this.grabRope(rope);
          return;
        }
      } else if (Math.sign(inputDir) === Math.sign(endVx)) {
        this.grabRope(rope);
        return;
      }
    }
  }

  private grabRope(rope: RopeState): void {
    this.player.grabbed = rope;
    this.player.vx = 0;
    this.player.vy = 0;
    this.gameSound.grab();
  }

  private releaseGrab(vx: number, vy: number): void {
    this.player.grabbed = null;
    this.player.vx = vx;
    this.player.vy = vy;
    this.ropeCooldown = ROPE_REGRAB_COOLDOWN;
    this.gameSound.release();
  }

  private playerOverlapsRope(rope: RopeState): boolean {
    const p = this.player;
    const endX = rope.anchorX + rope.length * Math.sin(rope.theta);
    const endY = rope.anchorY + rope.length * Math.cos(rope.theta);
    const ax = rope.anchorX;
    const ay = rope.anchorY;
    const bx = endX;
    const by = endY;
    const minx = Math.min(ax, bx);
    const maxx = Math.max(ax, bx);
    const miny = Math.min(ay, by);
    const maxy = Math.max(ay, by);
    const px1 = p.x;
    const py1 = p.y;
    const px2 = p.x + p.w;
    const py2 = p.y + p.h;
    if (px2 < minx || px1 > maxx || py2 < miny || py1 > maxy) return false;
    return this.segmentIntersectsAABB(ax, ay, bx, by, px1, py1, px2, py2);
  }

  private segmentIntersectsAABB(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    px1: number,
    py1: number,
    px2: number,
    py2: number
  ): boolean {
    if (ax >= px1 && ax <= px2 && ay >= py1 && ay <= py2) return true;
    if (bx >= px1 && bx <= px2 && by >= py1 && by <= py2) return true;
    if (this.segmentIntersectsSegment(ax, ay, bx, by, px1, py1, px2, py1)) return true;
    if (this.segmentIntersectsSegment(ax, ay, bx, by, px2, py1, px2, py2)) return true;
    if (this.segmentIntersectsSegment(ax, ay, bx, by, px2, py2, px1, py2)) return true;
    if (this.segmentIntersectsSegment(ax, ay, bx, by, px1, py2, px1, py1)) return true;
    return false;
  }

  private segmentIntersectsSegment(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    dx: number,
    dy: number
  ): boolean {
    const d1 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
    const d2 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
    const d3 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const d4 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  private updateGrab(dt: number, pressedLeft: boolean, pressedRight: boolean): void {
    const rope = this.player.grabbed;
    if (!rope) return;

    if (this.jumpBuffer > 0) {
      this.releaseGrab(
        rope.length * rope.omega * Math.cos(rope.theta),
        JUMP_VELOCITY
      );
      this.jumpBuffer = 0;
      this.gameSound.jump();
      return;
    }

    const endVx = rope.length * rope.omega * Math.cos(rope.theta);
    const endVy = -rope.length * rope.omega * Math.sin(rope.theta);
    const swingDir = Math.sign(endVx);

    if (Math.abs(endVx) >= 5) {
      const inputDir = (this.inputState.right ? 1 : 0) - (this.inputState.left ? 1 : 0);
      if (inputDir === -swingDir) {
        this.releaseGrab(endVx, endVy);
        return;
      }
      if (inputDir === swingDir) {
        rope.omega += swingDir * PUMP_RATE * dt;
      }
    } else if (pressedLeft || pressedRight) {
      this.releaseGrab(endVx, endVy);
      return;
    }

    // Climbing
    if (this.inputState.climbUp) {
      const newLength = Math.max(MIN_ROPE_LENGTH, rope.length - CLIMB_SPEED * dt);
      if (newLength !== rope.length) {
        rope.omega *= rope.length / newLength;
        rope.length = newLength;
      }
    }
    if (this.inputState.climbDown) {
      const newLength = Math.min(rope.maxLength, rope.length + CLIMB_SPEED * dt);
      if (newLength !== rope.length) {
        rope.omega *= rope.length / newLength;
        rope.length = newLength;
      }
    }

    // Pendulum physics
    const alpha = -(GRAVITY / rope.length) * Math.sin(rope.theta) - 0.4 * rope.omega;
    rope.omega += alpha * dt;
    rope.theta += rope.omega * dt;

    // Position player at rope end
    const endX = rope.anchorX + rope.length * Math.sin(rope.theta);
    const endY = rope.anchorY + rope.length * Math.cos(rope.theta);
    this.player.x = endX - this.player.w / 2;
    this.player.y = endY - this.player.h;
    this.player.vx = endVx;
    this.player.vy = endVy;
    this.player.grounded = false;
  }

  // ------------------------------------------------------------------
  // Guardians
  // ------------------------------------------------------------------

  private updateGuardians(dt: number): void {
    for (const g of this.guardians) {
      if (g.type === 'patrol-h') {
        g.x += g.dir * GUARDIAN_SPEED * dt;
        const minX = g.range[0] * TILE + 1;
        const maxX = (g.range[1] + 1) * TILE - 7;
        if (g.x <= minX) {
          g.x = minX;
          g.dir = 1;
        } else if (g.x >= maxX) {
          g.x = maxX;
          g.dir = -1;
        }
        g.y = g.row * TILE - 1;
      } else if (g.type === 'patrol-v') {
        g.y += g.dir * GUARDIAN_SPEED * dt;
        const minY = g.range[0] * TILE;
        const maxY = (g.range[1] + 1) * TILE - 9;
        if (g.y <= minY) {
          g.y = minY;
          g.dir = 1;
        } else if (g.y >= maxY) {
          g.y = maxY;
          g.dir = -1;
        }
      } else if (g.type === 'bounce') {
        g.vy += GRAVITY * dt;
        g.y += g.vy * dt;
        const floorY = 23 * TILE - 9;
        if (g.y >= floorY) {
          g.y = floorY;
          g.vy = -260;
        }
      }
      g.sprite.setPosition(g.x + 1, g.y + 0.5);
    }
  }

  // ------------------------------------------------------------------
  // Collectibles, hazards, deaths
  // ------------------------------------------------------------------

  private updateCollectibles(time: number, dt: number): void {
    for (const c of this.collectibles) {
      if (c.collected) continue;
      const alpha = 0.65 + 0.35 * Math.sin(time / 180 + c.col * 1.7);
      c.sprite.setAlpha(alpha);
      if (Math.random() < dt * 0.6) {
        this.spawnSparkle(c.col * TILE + 4, c.row * TILE + 4, 1);
      }
      const cx = c.col * TILE;
      const cy = c.row * TILE;
      const p = this.player;
      if (p.x + p.w > cx && p.x < cx + 8 && p.y + p.h > cy && p.y < cy + 8) {
        c.collected = true;
        this.collectedIds.add(c.id);
        c.sprite.setVisible(false);
        this.glassesCollected++;
        this.gameEvents.onGlassesChanged(this.glassesCollected, TOTAL_GLASSES);
        this.updateItemsStrip();
        this.gameSound.pickup();
        this.spawnSparkle(cx + 4, cy + 4, 6);
        if (this.glassesCollected >= TOTAL_GLASSES) {
          this.setStatus('won');
          this.gameSound.win();
        }
      }
    }
  }

  private updateHazards(): void {
    const p = this.player;
    for (const h of this.hazards) {
      const hx = h.col * TILE + (h.type === 'candle' ? 1 : 0);
      const hy = h.row * TILE + (h.type === 'spikes' ? 2 : 0);
      const hw = h.type === 'spikes' ? 8 : 6;
      const hh = h.type === 'spikes' ? 6 : 8;
      if (p.x + p.w > hx && p.x < hx + hw && p.y + p.h > hy && p.y < hy + hh) {
        this.kill('hazard');
        return;
      }
    }
    for (const g of this.guardians) {
      if (p.x + p.w > g.x && p.x < g.x + 6 && p.y + p.h > g.y && p.y < g.y + 9) {
        this.kill('guardian');
        return;
      }
    }
  }

  private spawnSparkle(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 3 + Math.random() * 6;
      const sprite = this.add.image(x, y, 'sparkle');
      sprite.setDepth(4);
      sprite.setScale(0.4 + Math.random() * 0.5);
      const targetX = x + Math.cos(angle) * dist;
      const targetY = y + Math.sin(angle) * dist;
      this.tweens.add({
        targets: sprite,
        x: targetX,
        y: targetY,
        alpha: 0,
        scale: 0,
        duration: 350,
        onComplete: () => sprite.destroy(),
      });
    }
  }

  private kill(reason: 'hazard' | 'guardian' | 'fall'): void {
    if (this.status !== 'running') return;
    this.lives--;
    this.gameEvents.onLivesChanged(this.lives);
    this.updateLivesStrip();
    if (this.lives <= 0) {
      this.setStatus('gameover');
      this.gameSound.gameOver();
      return;
    }
    if (reason === 'fall') {
      this.gameSound.fall();
    } else {
      this.gameSound.death();
    }
    this.respawn();
  }

  private respawn(): void {
    this.ropes.forEach(r => {
      r.line.destroy();
      r.anchorDot.destroy();
    });
    this.guardians.forEach(g => g.sprite.destroy());
    this.hazards.forEach(h => h.sprite.destroy());
    this.ropes = this.room.ropes.map(rope => this.createRope(rope));
    this.guardians = this.room.guardians.map(g => this.createGuardian(g));
    this.hazards = this.room.hazards.map(h => this.createHazard(h));
    for (const c of this.collectibles) {
      c.sprite.setVisible(!c.collected);
    }
    this.player.grabbed = null;
    this.spawnPlayer(this.entryDirection);
  }

  // ------------------------------------------------------------------
  // Transitions and status
  // ------------------------------------------------------------------

  private updateTransitions(): void {
    const p = this.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    if (cy < -4) {
      if (this.room.exits.top) {
        this.transitionTo(this.room.exits.top, 'bottom');
      }
    } else if (cy > HEIGHT + 4) {
      const inDoorway = cx >= COL_15 * TILE && cx < (COL_16 + 1) * TILE;
      if (inDoorway && this.room.exits.bottom) {
        this.transitionTo(this.room.exits.bottom, 'top');
      } else {
        this.kill('fall');
      }
    } else if (cx < -4) {
      if (this.room.exits.left) {
        this.transitionTo(this.room.exits.left, 'right');
      }
    } else if (cx > WIDTH + 4) {
      if (this.room.exits.right) {
        this.transitionTo(this.room.exits.right, 'left');
      }
    }
  }

  private transitionTo(targetId: string, entryDirection: ExitDirection): void {
    this.gameSound.roomTransition();
    this.loadRoom(targetId, entryDirection);
  }

  private setStatus(status: GameStatus): void {
    this.status = status;
    this.gameEvents.onStatusChanged(status);
    if (status === 'title') {
      this.gameSound.startMusic('title');
    } else if (status === 'running') {
      this.gameSound.startMusic('game');
    } else {
      this.gameSound.stopMusic();
    }
  }

  private updateVisuals(time: number, dt: number): void {
    const p = this.player;
    this.playerSprite.setPosition(p.x - 1, p.y - 1);
    const moving = Math.abs(p.vx) > 1 && p.grounded && !p.grabbed;
    if (moving) {
      this.animTimer += dt;
      if (this.animTimer >= 0.15) {
        this.animTimer = 0;
        this.walkFrame = 1 - this.walkFrame;
      }
    } else {
      this.animTimer = 0;
      this.walkFrame = 0;
    }
    this.playerSprite.setTexture(this.walkFrame === 0 ? 'player-0' : 'player-1');
    this.playerSprite.setFlipX(this.facing === -1);
    for (const rope of this.ropes) this.renderRope(rope);
    for (const h of this.hazards) {
      if (h.type === 'candle') h.sprite.setAlpha(0.75 + 0.25 * Math.sin(time / 70 + h.col * 2.1));
    }
  }
}
