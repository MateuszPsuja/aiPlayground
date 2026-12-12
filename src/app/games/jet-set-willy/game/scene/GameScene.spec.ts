import Phaser from 'phaser';

import { GameScene, type GameEvents, type GameStatus } from './GameScene';
import { JetSoundService } from '../sound.service';
import { ROOM_MAP, ROOM_SPECS } from '../rooms';

const SOLID_TILES = new Set(['#', '=', 'S']);

const soundStub = {
  jump: jasmine.createSpy('jump'),
  land: jasmine.createSpy('land'),
  grab: jasmine.createSpy('grab'),
  release: jasmine.createSpy('release'),
  pickup: jasmine.createSpy('pickup'),
  win: jasmine.createSpy('win'),
  gameOver: jasmine.createSpy('gameOver'),
  fall: jasmine.createSpy('fall'),
  death: jasmine.createSpy('death'),
  roomTransition: jasmine.createSpy('roomTransition'),
  unlock: jasmine.createSpy('unlock'),
  setMute: jasmine.createSpy('setMute'),
} as unknown as JetSoundService;

describe('GameScene', () => {
  let game: Phaser.Game;
  let scene: GameScene;
  let parent: HTMLDivElement;
  let glassesEvents: [number, number][];
  let statusEvents: GameStatus[];

  beforeEach(async () => {
    glassesEvents = [];
    statusEvents = [];
    const events: GameEvents = {
      onLivesChanged: jasmine.createSpy('onLivesChanged'),
      onGlassesChanged: (collected, total) => glassesEvents.push([collected, total]),
      onStatusChanged: status => statusEvents.push(status),
      onRoomChanged: jasmine.createSpy('onRoomChanged'),
    };
    scene = new GameScene(soundStub, events);
    parent = document.createElement('div');
    document.body.appendChild(parent);
    game = new Phaser.Game({
      type: Phaser.CANVAS,
      width: 256,
      height: 192,
      parent,
      scene: [scene],
      pixelArt: true,
      backgroundColor: '#000000',
    });
    await new Promise<void>((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        if ((scene as unknown as { collectibles?: unknown[] }).collectibles?.length) {
          clearInterval(timer);
          resolve();
        } else if (Date.now() - start > 5000) {
          clearInterval(timer);
          reject(new Error('GameScene did not become ready'));
        }
      }, 50);
    });
  });

  afterEach(() => {
    game.destroy(true);
    parent.remove();
  });

  it('builds the bathroom room with its collectibles', () => {
    const s = scene as unknown as { collectibles: { id: string }[] };
    expect(s.collectibles.length).toBe(3);
  });

  it('collects a glass on overlap and reports progress', () => {
    const s = scene as unknown as {
      player: { x: number; y: number };
      collectibles: { collected: boolean; sprite: { visible: boolean } }[];
    };
    const item = s.collectibles[0];
    s.player.x = 24;
    s.player.y = 120;
    (scene as unknown as { updateCollectibles(time: number, dt: number): void }).updateCollectibles(
      0,
      0.016
    );
    expect(item.collected).toBeTrue();
    expect(item.sprite.visible).toBeFalse();
    expect(glassesEvents).toEqual([[1, 24]]);
  });

  it('ignores non-overlapping positions and repeat pickups', () => {
    const s = scene as unknown as {
      player: { x: number; y: number };
      collectibles: { collected: boolean }[];
    };
    s.player.x = 200;
    s.player.y = 20;
    const update = (scene as unknown as {
      updateCollectibles(time: number, dt: number): void;
    }).updateCollectibles.bind(scene);
    update(0, 0.016);
    expect(s.collectibles.every(c => !c.collected)).toBeTrue();
    expect(glassesEvents.length).toBe(0);

    s.player.x = 56;
    s.player.y = 104;
    update(0, 0.016);
    update(0, 0.016);
    expect(glassesEvents).toEqual([[1, 24]]);
  });

  it('never places a collectible inside a solid tile', () => {
    for (const spec of ROOM_SPECS) {
      const room = ROOM_MAP[spec.id];
      for (const c of spec.collectibles ?? []) {
        const tile = room.map[c.row][c.col];
        expect(SOLID_TILES.has(tile)).toBeFalse();
      }
    }
  });
});