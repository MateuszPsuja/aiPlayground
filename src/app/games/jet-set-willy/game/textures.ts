import type { Scene } from 'phaser';
import { PALETTE, TILE } from './constants';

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
  u: PALETTE[6], // yellow ink (brick / wood)
  b: PALETTE[1], // blue ink
  r: PALETTE[2], // red ink
  m: PALETTE[3], // magenta ink
  g: PALETTE[4], // green ink
  c: PALETTE[5], // cyan ink
  A: PALETTE[7], // grey
  D: PALETTE[8], // dark blue
};

const LIVES_COLORS = [PALETTE[14], PALETTE[13], PALETTE[12], PALETTE[11]];

type TileFill = (x: number, y: number, w: number, h: number, color: string) => void;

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
  drawPixelMap(scene, 'prop-window', WINDOW);

  for (const [key, rows] of Object.entries(PROPS)) {
    drawPixelMap(scene, key, rows);
  }

  for (let i = 1; i < PALETTE.length; i++) {
    drawBandFloor(scene, `band-floor-${i}`, PALETTE[i]);
    drawStep(scene, `step-${i}`, PALETTE[i]);
  }

  drawTileTexture(scene, 'tile-brick-orange', fill => {
    fill(0, 0, TILE, TILE, PALETTE[0]);
    fill(0, 1, 3, 3, PALETTE[6]);
    fill(4, 1, 4, 3, PALETTE[6]);
    fill(0, 5, 7, 3, PALETTE[6]);
  });
  drawTileTexture(scene, 'tile-brick-blue', fill => {
    fill(0, 0, TILE, TILE, PALETTE[0]);
    fill(0, 1, 3, 3, PALETTE[1]);
    fill(4, 1, 4, 3, PALETTE[1]);
    fill(0, 5, 7, 3, PALETTE[1]);
  });
  drawTileTexture(scene, 'tile-tile-cyan', fill => {
    fill(0, 0, TILE, TILE, PALETTE[0]);
    fill(1, 1, 3, 3, PALETTE[5]);
    fill(5, 1, 2, 3, PALETTE[5]);
    fill(1, 5, 3, 2, PALETTE[5]);
    fill(5, 5, 2, 2, PALETTE[5]);
    fill(1, 1, 1, 1, '#ffffff');
    fill(5, 1, 1, 1, '#ffffff');
  });
  drawTileTexture(scene, 'tile-wood', fill => {
    fill(0, 0, TILE, TILE, PALETTE[6]);
    fill(0, 0, TILE, 1, PALETTE[0]);
    fill(0, 4, TILE, 1, PALETTE[0]);
    fill(2, 2, 1, 1, PALETTE[2]);
    fill(5, 3, 1, 1, PALETTE[2]);
    fill(3, 6, 1, 1, PALETTE[2]);
    fill(6, 7, 1, 1, PALETTE[2]);
  });
  drawTileTexture(scene, 'tile-checker-green', fill => {
    fill(0, 0, TILE, TILE, PALETTE[0]);
    fill(0, 0, 4, 4, PALETTE[4]);
    fill(4, 4, 4, 4, PALETTE[4]);
  });
  drawTileTexture(scene, 'tile-hatch-yellow', fill => {
    fill(0, 0, TILE, TILE, PALETTE[0]);
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        if ((x + y) % 4 === 0) fill(x, y, 1, 1, PALETTE[14]);
      }
    }
  });

  LIVES_COLORS.forEach((color, i) => {
    drawPixelMap(scene, `willy-mini-${i}`, WILLY_MINI, { C: color });
  });
}

export function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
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

function drawTileTexture(scene: Scene, key: string, paint: (fill: TileFill) => void): void {
  const { canvas, ctx } = makeCanvas(TILE, TILE);
  ctx.clearRect(0, 0, TILE, TILE);
  const fill: TileFill = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  paint(fill);
  register(scene, key, canvas);
}

/** Platform band: thin bright top line over a dithered underside. */
function drawBandFloor(scene: Scene, key: string, color: string): void {
  drawTileTexture(scene, key, fill => {
    fill(0, 0, TILE, 1, color);
    for (let y = 1; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        if ((x + y) % 2 === 0) fill(x, y, 1, 1, color);
      }
    }
  });
}

/** Stair block: solid highlighted top edge over a dithered body. */
function drawStep(scene: Scene, key: string, color: string): void {
  drawTileTexture(scene, key, fill => {
    fill(0, 0, TILE, 2, color);
    for (let y = 2; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        if ((x + y) % 2 === 0) fill(x, y, 1, 1, color);
      }
    }
  });
}

/** Willy: black hair, white face, yellow jacket, blue trousers — no top hat. 8x12 canvas over a 6x11 hitbox. */
const PLAYER_0 = [
  '..KKKK..',
  '.KKKKKK.',
  '.KWWWWK.',
  '.KWEWEK.',
  '.YYYYYY.',
  '.YYYYYY.',
  'YYYYYYYY',
  '.YYYYYY.',
  '..BBBB..',
  '..BBBB..',
  '..BBBB..',
  '..KKKK..',
];

const PLAYER_1 = [
  '..KKKK..',
  '.KKKKKK.',
  '.KWWWWK.',
  '.KWEWEK.',
  '.YYYYYY.',
  '.YYYYYY.',
  'YYYYYYYY',
  '.YYYYYY.',
  '..BBBB..',
  '.BBBBB..',
  '.BB..BB.',
  'KK....KK',
];

/** Cocktail glass: 8x8, white outline with a dithered shine so it reads on any background. */
const GLASS = [
  '.WWWWW..',
  '.WCWCW..',
  '.WCCCW..',
  '..WCW...',
  '...W....',
  '...W....',
  '.WWWWW..',
  '........',
];

/** Bottle: 8x8, narrow neck, green body, white outline. */
const BOTTLE = [
  '..WW....',
  '..WW....',
  '.WWWW...',
  '.WGGW...',
  'WWGGGGWW',
  'WGGGGGGW',
  'WGGGGGGW',
  '.WWWWWW.',
];

/** Guardian patrol: cyan bug with legs, 8x9 (AABB 6x9). */
const GUARDIAN_PATROL = [
  'C......C',
  '.C.CC.C.',
  '..CCCC..',
  '.CWCCWC.',
  'CCCCCCCC',
  'CC.CC.CC',
  '.C.CC.C.',
  'C..CC..C',
  '........',
];

/** Guardian bounce: magenta bouncing bug, 8x9 (AABB 6x9). */
const GUARDIAN_BOUNCE = [
  '..MMMM..',
  '.MMMMMM.',
  'MMWMMWMM',
  'MMMMMMMM',
  'MMMMMMMM',
  'M.MMMM.M',
  'M..MM..M',
  '.M.MM.M.',
  '........',
];

/** Static spikes: 3 silver razors on a grey base, 8x8. */
const SPIKES = [
  '........',
  'W..W..W.',
  'WC.WC.WC',
  'WC.WC.WC',
  'WC.WC.WC',
  'WC.WC.WC',
  'WC.WC.WC',
  'AAAAAAAA',
];

/** Static candle: white dithered body, brass holder, 6x8. */
const CANDLE = [
  '..YY..',
  '.YWWY.',
  '..AA..',
  '.WWWW.',
  '.WKWW.',
  '.WWKW.',
  '.WWWW.',
  '.uuuu.',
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

/** Window: white frame, blue panes with cyan shine, 8x8. */
const WINDOW = [
  'WWWWWWWW',
  'WBBWWBBW',
  'WBBWWBBW',
  'WWWWWWWW',
  'WBBWWBBW',
  'WBBWWBBW',
  'WWWWWWWW',
  '........',
];

/** Lives-strip Willy figure: 6x8, C = per-variant jacket colour. */
const WILLY_MINI = [
  '.KKKK.',
  '.KKKK.',
  '.WWWW.',
  '.WEWE.',
  '.CCCC.',
  '.CCCC.',
  '.CCCC.',
  '.K..K.',
];

/** Furniture and set-dressing props, keyed by texture name. */
const PROPS: Record<string, string[]> = {
  'prop-bathtub': [
    '................',
    '.WWWWWWWWWWWWWW.',
    '.WCCCCCCCCCCCCW.',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
    '.WWWWWWWWWWWWWW.',
    '..WW........WW..',
    '..AA........AA..',
  ],
  'prop-sink': [
    '...AA...',
    '.WWWWWW.',
    'WWWWWWWW',
    'WWCCCCWW',
    '.WWWWWW.',
    '..WWWW..',
    '..WWWW..',
    '.WWWWWW.',
  ],
  'prop-toilet': [
    '.WWWW...',
    '.WWWW...',
    '.WWWW...',
    'WWWWWWWW',
    'WW.CC.WW',
    '.WWWWWW.',
    '..WWWW..',
    '..WWWW..',
  ],
  'prop-mirror': [
    '.AAAAAA.',
    '.AWCCWA.',
    '.AWCCWA.',
    '.AWCCWA.',
    '.AWWCWA.',
    '.AWWCWA.',
    '.AAAAAA.',
    '........',
  ],
  'prop-towel': [
    'AAAAAAAA',
    '.WWWWWW.',
    '.WCCCCW.',
    '.WWWWWW.',
    '.WWWWWW.',
    '.WCCCCW.',
    '.WWWWWW.',
    '........',
  ],
  'prop-bed': [
    '................',
    '.WWW............',
    '.WWWDDDDDDDDDDD.',
    '.WWWDDDDDDDDDDD.',
    '.WWWDDDDDDDDDDD.',
    '.WWWDDDDDDDDDDD.',
    'uuuuuuuuuuuuuuuu',
    '..uu........uu..',
  ],
  'prop-wardrobe': [
    'uuuuuuuu',
    'uuuuuuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'AAAAAAAA',
  ],
  'prop-lamp': [
    '..YYYY..',
    '.YYYYYY.',
    '..YYYY..',
    '...AA...',
    '...AA...',
    '...AA...',
    '..AAAA..',
    '........',
  ],
  'prop-rug': [
    '................',
    '................',
    '................',
    '................',
    'RRRRRRRRRRRRRRRR',
    '.rRRRRRRRRRRRRr.',
    '..rrrrrrrrrrrr..',
    '................',
  ],
  'prop-portrait': [
    'uuuuuuuu',
    'uuuuuuuu',
    'uDDDDDDu',
    'uDDWWDDu',
    'uDDWWDDu',
    'uDDDDDDu',
    'uDDDDDDu',
    'uDDWWDDu',
    'uDDWWDDu',
    'uuuuuuuu',
    'uuuuuuuu',
    'uuuuuuuu',
  ],
  'prop-chandelier': [
    '.......AA.......',
    '.......AA.......',
    '.AAAAAAAAAAAAAA.',
    '.Y..Y..YY..Y..Y.',
    '.W..W..WW..W..W.',
    '.W..W..WW..W..W.',
    '..A.........A...',
    '................',
  ],
  'prop-railing': [
    'AAAAAAAA',
    'A.A.A.A.',
    'A.A.A.A.',
    'A.A.A.A.',
  ],
  'prop-table': [
    '................',
    'uuuuuuuuuuuuuuuu',
    'uuuuuuuuuuuuuuuu',
    '..AA........AA..',
    '..AA........AA..',
    '..AA........AA..',
    '..AA........AA..',
    '..AA........AA..',
  ],
  'prop-column': [
    'AAAAAAAA',
    '.AAAAAA.',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '..AWWA..',
    '.AAAAAA.',
    'AAAAAAAA',
  ],
  'prop-shelf-jars': [
    '................',
    '.R..G..C..R..G..',
    '.W..W..W..W..W..',
    '.W..W..W..W..W..',
    '.W..W..W..W..W..',
    'uuuuuuuuuuuuuuuu',
    '................',
    '................',
  ],
  'prop-crate': [
    'uuuuuuuu',
    'uKuuuuKu',
    'uuKuuKuu',
    'uuuKKuuu',
    'uuuKKuuu',
    'uuKuuKuu',
    'uKuuuuKu',
    'uuuuuuuu',
  ],
  'prop-barrel': [
    '.uuuuuu.',
    'uuuuuuuu',
    'KKKKKKKK',
    'uuuuuuuu',
    'uuuuuuuu',
    'KKKKKKKK',
    'uuuuuuuu',
    '.uuuuuu.',
  ],
  'prop-fridge': [
    'WWWWWWWW',
    'WWWWWWWW',
    'KKKKKKKK',
    'WWKWWWWA',
    'WWKWWWWA',
    'WWKWWWWA',
    'WWKWWWWA',
    'WWKWWWWA',
    'KKKKKKKK',
    'WWWWWWWW',
    'WWWWWWWW',
    'WWWWWWWW',
    'WWWWWWWW',
    'WWWWWWWW',
    'WWWWWWWW',
    'WWWWWWWW',
  ],
  'prop-hanging-lamp': [
    '...AA...',
    '...AA...',
    '...AA...',
    '..YYYY..',
    '.YYYYYY.',
    'YYYYYYYY',
    '.YYYYYY.',
    '..YYYY..',
    '...AA...',
    '...AA...',
    '........',
    '........',
  ],
  'prop-pew': [
    '................',
    '.AA.............',
    '.AA.............',
    '.AA.............',
    '.AAAAAAAAAAAAAA.',
    '.AuuuuuuuuuuuuA.',
    '.AAAAAAAAAAAAAA.',
    '..AA........AA..',
  ],
  'prop-altar': [
    '................',
    '..WWWWWWWWWWWW..',
    '..WWWWWWWWWWWW..',
    '..AAAAAAAAAAAA..',
    '..AAAAAAAAAAAA..',
    '..A..AAAA..A....',
    '..A..AAAA..A....',
    '................',
  ],
  'prop-cross': [
    '...YY...',
    '...YY...',
    '...YY...',
    'YYYYYYYY',
    'YYYYYYYY',
    '...YY...',
    '...YY...',
    '...YY...',
    '...YY...',
    '...YY...',
    '...YY...',
    '........',
  ],
  'prop-stained-window': [
    '...AA...',
    '..A..A..',
    '.A....A.',
    '.AGGGGA.',
    '.ARRRRA.',
    '.ABBBBA.',
    '.AGGGGA.',
    '.AMMMMA.',
    '.ARRRRA.',
    '.ABBBBA.',
    '.AGGGGA.',
    '.ACCCCA.',
    '.ARRRRA.',
    '.A....A.',
    '.A....A.',
    '.AAAAAA.',
  ],
  'prop-palm': [
    '................',
    '.....GG..GG.....',
    '...GGGGGGGGGG...',
    '..GGGGGGGGGGGG..',
    '..GGG.GGGG.GGG..',
    '..GG..GGGG..GG..',
    '......GGGG......',
    '......uuu.......',
    '......uuu.......',
    '.....uuu........',
    '.....uuu........',
    '....uuu.........',
    '....uuu.........',
    '...uuu..........',
    '...uu...........',
    '..KK............',
  ],
  'prop-boat': [
    '.......W........',
    '......WW........',
    '.....WWW........',
    '....WWWW........',
    '...WWWWW........',
    '..WWWWWW........',
    '.RRRRRRRRRRRR...',
    '..rrrrrrrrrr....',
  ],
  'prop-umbrella': [
    '...RRRR...',
    '..RRWWRR..',
    '.RRRWWRRR.',
    'RRRRWWRRRR',
    '....A.....',
    '....A.....',
    '....A.....',
    '....A.....',
    '....A.....',
    '....A.....',
    '....A.....',
    '....A.....',
    '....A.....',
    '....A.....',
    '...AAA....',
    '..........',
  ],
  'prop-plant': [
    '...GG...',
    '..GGGG..',
    '.GGGGGG.',
    '..GGGG..',
    '...gg...',
    '..rrrr..',
    '..rrrr..',
    '...rr...',
  ],
  'prop-picture': [
    'uuuuuuuu',
    'uDDDDDDu',
    'uDDYDDDu',
    'uDDDDDDu',
    'uGGGGGGu',
    'uuuuuuuu',
    '........',
    '........',
  ],
  'prop-clock': [
    '.AAAAAA.',
    'AWWWWWWA',
    'AWWKKWWA',
    'AWWWWWWA',
    'AWWWWWWA',
    'AWWWWWWA',
    '.AAAAAA.',
    '........',
  ],
  'prop-water': [
    'BBBBBBBB',
    'WWBBBBWW',
    'BBBBBBBB',
    'BBBWWBBB',
    'BBBBBBBB',
    'WWBBBBWW',
    'BBBBBBBB',
    'BBBBBBBB',
  ],
};