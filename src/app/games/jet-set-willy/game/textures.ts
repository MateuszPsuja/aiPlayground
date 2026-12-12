import type { Scene } from 'phaser';
import { PALETTE } from './constants';

type PixelPalette = Record<string, string>;

const PIXEL_PALETTE: PixelPalette = {
  W: '#ffffff', // bright white
  E: PALETTE[0], // black
  K: PALETTE[0], // black
  Y: PALETTE[14], // bright yellow
  B: PALETTE[9], // bright blue
  C: PALETTE[13], // bright cyan
  G: PALETTE[12], // bright green
  R: PALETTE[10], // bright red
  M: PALETTE[11], // bright magenta
};

const LIVES_COLORS = [PALETTE[14], PALETTE[13], PALETTE[12], PALETTE[11]];

/** Draws every sprite used by the game onto offscreen canvases and registers them as Phaser textures. */
export function createTextures(scene: Scene): void {
  drawPixelMap(scene, 'player-0', PLAYER_0);
  drawPixelMap(scene, 'player-1', PLAYER_1);
  drawPixelMap(scene, 'glass', GLASS);
  drawPixelMap(scene, 'bottle', BOTTLE);
  drawPixelMap(scene, 'guardian-patrol', GUARDIAN_PATROL);
  drawPixelMap(scene, 'guardian-bounce', GUARDIAN_BOUNCE);
  drawPixelMap(scene, 'spikes', SPIKES);
  drawPixelMap(scene, 'candle', CANDLE);
  drawPixelMap(scene, 'sparkle', SPARKLE);
  drawPixelMap(scene, 'snow', SNOW);
  drawPixelMap(scene, 'window', WINDOW);
  LIVES_COLORS.forEach((color, i) => {
    drawPixelMap(scene, `willy-mini-${i}`, WILLY_MINI, { C: color });
  });
}

function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function register(scene: Scene, key: string, canvas: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, canvas);
}

function drawPixelMap(scene: Scene, key: string, rows: string[], palette: PixelPalette = PIXEL_PALETTE): void {
  const height = rows.length;
  const width = Math.max(...rows.map(r => r.length));
  const { canvas, ctx } = makeCanvas(width, height);
  ctx.clearRect(0, 0, width, height);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  register(scene, key, canvas);
}

/** Willy: top hat, face, yellow jacket, blue trousers. 8x12 canvas over a 6x11 hitbox. */
const PLAYER_0 = [
  '..KKKK..',
  'KKKKKKKK',
  '..WWWW..',
  '..WEEW..',
  '.YYYYYY.',
  '.YYYYYY.',
  '.YYYYYY.',
  '..BBBB..',
  '..BBBB..',
  '..B..B..',
  '..B..B..',
  '.KK..KK.',
];

const PLAYER_1 = [
  '..KKKK..',
  'KKKKKKKK',
  '..WWWW..',
  '..WEEW..',
  '.YYYYYY.',
  '.YYYYYY.',
  '.YYYYYY.',
  '..BBBB..',
  '..BBBB..',
  '..BBBB..',
  '..KKKK..',
  '........',
];

/** Cocktail glass: 8x8, white outline so it reads on any paper color. */
const GLASS = [
  '.WWWWW..',
  '.WCCCW..',
  '..WCW...',
  '...W....',
  '...W....',
  '...W....',
  '.WWWWW..',
  '........',
];

/** Bottle: 8x8, white outline so it reads on any paper color. */
const BOTTLE = [
  '..WWWW..',
  '..WGGW..',
  '.WWGGWW.',
  '.WGGGGW.',
  '.WGGGWW.',
  '.WGGGGW.',
  '.WWWWWW.',
  '........',
];

/** Guardian patrol: spider, 8x9 (AABB 6x9). */
const GUARDIAN_PATROL = [
  '.K....K.',
  'KK.RR.KK',
  '.KRRRRK.',
  'RRWRRWRR',
  'RRRRRRRR',
  'RRRRRRRR',
  '.KRRRRK.',
  'KK.RR.KK',
  '.K....K.',
];

/** Guardian bounce: rabbit, 8x9 (AABB 6x9). */
const GUARDIAN_BOUNCE = [
  '.M....M.',
  '.MM..MM.',
  '.MMMMMM.',
  '.MWMMWM.',
  '.MMMMMM.',
  '.MMMMMM.',
  '.MMMMMM.',
  '.KK..KK.',
  '........',
];

/** Static spikes: 3 silver razors on a black base, 8x8. */
const SPIKES = [
  '........',
  'W..W..W.',
  'WC.WC.WC',
  'WC.WC.WC',
  'WC.WC.WC',
  'WC.WC.WC',
  'WC.WC.WC',
  'KKKKKKKK',
];

/** Static candle: 6x8, white dithered body. */
const CANDLE = [
  '..YY..',
  '..YM..',
  '..KK..',
  '.WWWW.',
  '.WKWW.',
  '.WWKW.',
  '.WKWW.',
  '.WWWW.',
];

/** Sparkle burst: 4x4. */
const SPARKLE = [
  '.WW.',
  'WWWW',
  'WWWW',
  '.WW.',
];

/** Snow decor: white asterisk, 8x8. */
const SNOW = [
  '...WW...',
  'W..WW..W',
  '.W.WW.W.',
  '..WWWW..',
  '..WWWW..',
  '.W.WW.W.',
  'W..WW..W',
  '...WW...',
];

/** Window decor: bright frame + cross, 8x8. */
const WINDOW = [
  'WWWWWWWW',
  'W......W',
  'W..WW..W',
  'WWWWWWWW',
  'W..WW..W',
  'W......W',
  'W......W',
  'WWWWWWWW',
];

/** Lives-strip Willy figure: 6x8, C = per-variant color. */
const WILLY_MINI = [
  '.CCCC.',
  'CCCCCC',
  '.WWWW.',
  '.WEEW.',
  '.CCCC.',
  '.CCCC.',
  '.CCCC.',
  '.K..K.',
];