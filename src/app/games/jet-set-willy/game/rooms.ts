import { COLS, COL_15, COL_16, ROWS } from './constants';

export type ExitDirection = 'top' | 'bottom' | 'left' | 'right';

export interface RoomTheme {
  paper: number;
  wall: number;
  shelf: number;
  wallStyle?: string;
  floorStyle?: string;
  stepStyle?: string;
}

export interface RoomProp {
  col: number;
  row: number;
  sprite: string;
  solid?: boolean;
  len?: number;
}

export interface RoomSpec {
  id: string;
  name: string;
  exits?: Partial<Record<ExitDirection, string>>;
  theme?: RoomTheme;
  pits?: [number, number][];
  platforms?: { col: number; row: number; len: number }[];
  stairs?: { col: number; row: number; dir: 'left' | 'right'; steps: number }[];
  ropes?: { col: number; row: number; length: number; maxLength?: number; initialAngle?: number }[];
  hazards?: { col: number; row: number; type: 'spikes' | 'candle' }[];
  guardians?: {
    col: number;
    row: number;
    type: 'patrol-h' | 'patrol-v' | 'bounce';
    range?: [number, number];
  }[];
  collectibles?: { col: number; row: number; type: 'glass' | 'bottle' }[];
  props?: RoomProp[];
  spawn: { col: number; row: number };
}

export interface RoomDef {
  id: string;
  name: string;
  map: string[];
  exits: Partial<Record<ExitDirection, string>>;
  theme: RoomTheme;
  spawn: { col: number; row: number };
  ropes: { col: number; row: number; length: number; maxLength: number; initialAngle: number }[];
  hazards: { col: number; row: number; type: 'spikes' | 'candle' }[];
  guardians: {
    col: number;
    row: number;
    type: 'patrol-h' | 'patrol-v' | 'bounce';
    range: [number, number];
  }[];
  collectibles: { col: number; row: number; type: 'glass' | 'bottle' }[];
  props: RoomProp[];
}

const DEFAULT_ROPE_MAX_LENGTH = 156;
const DEFAULT_THEME: RoomTheme = {
  paper: 0,
  wall: 7,
  shelf: 13,
  wallStyle: 'tile-brick-orange',
  floorStyle: 'band-floor-14',
  stepStyle: 'step-14',
};

/** Cells that must never be stamped solid: doorway columns and the spawn drop zone. */
function isProtectedCell(row: number, col: number, spawn: { col: number; row: number }): boolean {
  if ((row === 0 || row === ROWS - 1) && col >= COL_15 - 1 && col <= COL_16 + 1) return true;
  if ((col === 0 || col === COLS - 1) && row >= 9 && row <= 13) return true;
  if (Math.abs(col - spawn.col) <= 1 && row >= spawn.row - 1 && row <= spawn.row + 2) return true;
  return false;
}

export function buildRoom(spec: RoomSpec): RoomDef {
  const exits = spec.exits ?? {};
  const rows: string[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => '.')
  );

  // Top wall (row 0)
  for (let c = 0; c < COLS; c++) rows[0][c] = '#';
  if (exits.top) {
    rows[0][COL_15] = '.';
    rows[0][COL_16] = '.';
  }

  // Bottom wall (row ROWS - 1)
  for (let c = 0; c < COLS; c++) rows[ROWS - 1][c] = '#';
  if (exits.bottom) {
    rows[ROWS - 1][COL_15] = '.';
    rows[ROWS - 1][COL_16] = '.';
  }
  for (const [c0, c1] of spec.pits ?? []) {
    for (let c = c0; c <= c1; c++) rows[ROWS - 1][c] = '.';
  }

  // Left wall (col 0)
  for (let r = 0; r < ROWS; r++) rows[r][0] = '#';
  if (exits.left) {
    rows[10][0] = '.';
    rows[11][0] = '.';
    rows[12][0] = '.';
  }

  // Right wall (col COLS - 1)
  for (let r = 0; r < ROWS; r++) rows[r][COLS - 1] = '#';
  if (exits.right) {
    rows[10][COLS - 1] = '.';
    rows[11][COLS - 1] = '.';
    rows[12][COLS - 1] = '.';
  }

  // Platforms
  for (const p of spec.platforms ?? []) {
    for (let i = 0; i < p.len; i++) rows[p.row][p.col + i] = '=';
  }

  // Stairs (step i sits at (col + dir, row - i))
  for (const s of spec.stairs ?? []) {
    for (let i = 0; i < s.steps; i++) {
      const c = s.dir === 'right' ? s.col + i : s.col - i;
      const r = s.row - i;
      if (r >= 0 && c >= 0 && c < COLS) rows[r][c] = 'S';
    }
  }

  // Solid furniture props are stamped into the map so physics works with them.
  for (const p of spec.props ?? []) {
    if (!p.solid) continue;
    const len = p.len ?? 1;
    for (let i = 0; i < len; i++) {
      const c = p.col + i;
      if (c < 0 || c >= COLS) continue;
      if (rows[p.row][c] !== '.') continue;
      if (isProtectedCell(p.row, c, spec.spawn)) continue;
      rows[p.row][c] = '=';
    }
  }

  return {
    id: spec.id,
    name: spec.name,
    map: rows.map(r => r.join('')),
    exits,
    theme: { ...DEFAULT_THEME, ...spec.theme },
    spawn: spec.spawn,
    ropes: (spec.ropes ?? []).map(r => ({
      col: r.col,
      row: r.row,
      length: r.length,
      maxLength: r.maxLength ?? DEFAULT_ROPE_MAX_LENGTH,
      initialAngle: r.initialAngle ?? 0,
    })),
    hazards: spec.hazards ?? [],
    guardians: (spec.guardians ?? []).map(g => ({
      col: g.col,
      row: g.row,
      type: g.type,
      range: g.range ?? [g.col, g.col],
    })),
    collectibles: spec.collectibles ?? [],
    props: spec.props ?? [],
  };
}

export const ROOM_SPECS: RoomSpec[] = [
  {
    id: 'bathroom',
    name: 'Bathroom',
    exits: { bottom: 'first-landing' },
    theme: {
      paper: 0,
      wall: 7,
      shelf: 13,
      wallStyle: 'tile-tile-cyan',
      floorStyle: 'band-floor-13',
      stepStyle: 'step-13',
    },
    stairs: [{ col: 24, row: 22, dir: 'right', steps: 3 }],
    collectibles: [
      { col: 3, row: 15, type: 'glass' },
      { col: 7, row: 13, type: 'glass' },
      { col: 25, row: 18, type: 'bottle' },
    ],
    props: [
      { col: 4, row: 18, sprite: 'prop-bathtub', solid: true, len: 7 },
      { col: 1, row: 22, sprite: 'prop-sink' },
      { col: 1, row: 21, sprite: 'prop-mirror' },
      { col: 2, row: 22, sprite: 'prop-toilet' },
      { col: 10, row: 15, sprite: 'prop-towel' },
      { col: 8, row: 4, sprite: 'prop-window' },
      { col: 20, row: 4, sprite: 'prop-window' },
    ],
    spawn: { col: 4, row: 3 },
  },
  {
    id: 'first-landing',
    name: 'First Landing',
    exits: { top: 'bathroom', bottom: 'the-hall' },
    theme: {
      paper: 0,
      wall: 14,
      shelf: 14,
      wallStyle: 'tile-wood',
      floorStyle: 'band-floor-14',
      stepStyle: 'step-14',
    },
    platforms: [
      { col: 2, row: 18, len: 7 },
      { col: 24, row: 18, len: 7 },
    ],
    stairs: [{ col: 4, row: 22, dir: 'right', steps: 3 }],
    ropes: [{ col: 15, row: 2, length: 150, maxLength: 156 }],
    guardians: [{ col: 18, row: 22, type: 'patrol-h', range: [18, 26] }],
    collectibles: [
      { col: 3, row: 15, type: 'glass' },
      { col: 25, row: 15, type: 'glass' },
      { col: 16, row: 20, type: 'bottle' },
    ],
    props: [
      { col: 2, row: 17, sprite: 'prop-railing' },
      { col: 28, row: 17, sprite: 'prop-railing' },
      { col: 8, row: 4, sprite: 'prop-portrait' },
      { col: 21, row: 4, sprite: 'prop-portrait' },
      { col: 9, row: 1, sprite: 'prop-chandelier' },
      { col: 8, row: 22, sprite: 'prop-plant' },
      { col: 10, row: 22, sprite: 'prop-table' },
    ],
    spawn: { col: 4, row: 3 },
  },
  {
    id: 'the-hall',
    name: 'The Hall',
    exits: { top: 'first-landing', left: 'west-of-kitchen', right: 'the-chapel' },
    theme: {
      paper: 0,
      wall: 14,
      shelf: 6,
      wallStyle: 'tile-brick-orange',
      floorStyle: 'band-floor-6',
      stepStyle: 'step-6',
    },
    platforms: [
      { col: 2, row: 18, len: 11 },
      { col: 20, row: 18, len: 11 },
    ],
    stairs: [{ col: 24, row: 22, dir: 'right', steps: 3 }],
    ropes: [{ col: 15, row: 2, length: 150, maxLength: 156 }],
    guardians: [{ col: 4, row: 22, type: 'patrol-h', range: [4, 12] }],
    collectibles: [
      { col: 5, row: 15, type: 'glass' },
      { col: 27, row: 15, type: 'glass' },
      { col: 16, row: 14, type: 'bottle' },
    ],
    props: [
      { col: 4, row: 2, sprite: 'prop-column' },
      { col: 26, row: 2, sprite: 'prop-column' },
      { col: 13, row: 1, sprite: 'prop-chandelier' },
      { col: 8, row: 5, sprite: 'prop-portrait' },
      { col: 22, row: 5, sprite: 'prop-portrait' },
      { col: 16, row: 22, sprite: 'prop-rug', len: 7 },
    ],
    spawn: { col: 4, row: 3 },
  },
  {
    id: 'west-of-kitchen',
    name: 'West of Kitchen',
    exits: { right: 'the-hall', bottom: 'cold-store' },
    theme: {
      paper: 0,
      wall: 14,
      shelf: 12,
      wallStyle: 'tile-checker-green',
      floorStyle: 'band-floor-12',
      stepStyle: 'step-12',
    },
    platforms: [{ col: 2, row: 18, len: 8 }],
    stairs: [{ col: 20, row: 22, dir: 'right', steps: 3 }],
    guardians: [{ col: 14, row: 15, type: 'patrol-v', range: [15, 22] }],
    hazards: [
      { col: 12, row: 22, type: 'spikes' },
      { col: 13, row: 22, type: 'spikes' },
    ],
    collectibles: [
      { col: 4, row: 15, type: 'glass' },
      { col: 23, row: 15, type: 'bottle' },
      { col: 27, row: 20, type: 'glass' },
    ],
    props: [
      { col: 3, row: 10, sprite: 'prop-shelf-jars' },
      { col: 6, row: 17, sprite: 'prop-crate' },
      { col: 10, row: 22, sprite: 'prop-barrel' },
      { col: 16, row: 22, sprite: 'prop-crate' },
      { col: 25, row: 22, sprite: 'prop-barrel' },
      { col: 28, row: 5, sprite: 'prop-clock' },
    ],
    spawn: { col: 4, row: 3 },
  },
  {
    id: 'cold-store',
    name: 'Cold Store',
    exits: { top: 'west-of-kitchen' },
    theme: {
      paper: 9,
      wall: 13,
      shelf: 13,
      wallStyle: 'tile-tile-cyan',
      floorStyle: 'band-floor-13',
      stepStyle: 'step-13',
    },
    platforms: [
      { col: 4, row: 18, len: 9 },
      { col: 20, row: 18, len: 10 },
    ],
    stairs: [{ col: 6, row: 22, dir: 'left', steps: 3 }],
    ropes: [{ col: 15, row: 2, length: 150, maxLength: 156 }],
    hazards: [
      { col: 16, row: 22, type: 'candle' },
      { col: 17, row: 22, type: 'candle' },
    ],
    guardians: [{ col: 10, row: 22, type: 'patrol-h', range: [10, 22] }],
    collectibles: [
      { col: 5, row: 15, type: 'glass' },
      { col: 16, row: 14, type: 'bottle' },
      { col: 27, row: 15, type: 'glass' },
    ],
    props: [
      { col: 3, row: 4, sprite: 'snow' },
      { col: 9, row: 7, sprite: 'snow' },
      { col: 20, row: 4, sprite: 'snow' },
      { col: 26, row: 8, sprite: 'snow' },
      { col: 12, row: 10, sprite: 'snow' },
      { col: 29, row: 13, sprite: 'snow' },
      { col: 8, row: 17, sprite: 'prop-crate' },
      { col: 22, row: 17, sprite: 'prop-barrel' },
      { col: 26, row: 21, sprite: 'prop-fridge' },
      { col: 13, row: 1, sprite: 'prop-hanging-lamp' },
      { col: 18, row: 1, sprite: 'prop-hanging-lamp' },
    ],
    spawn: { col: 4, row: 3 },
  },
  {
    id: 'the-chapel',
    name: 'The Chapel',
    exits: { left: 'the-hall', bottom: 'the-beach' },
    theme: {
      paper: 0,
      wall: 7,
      shelf: 7,
      wallStyle: 'tile-brick-blue',
      floorStyle: 'band-floor-7',
      stepStyle: 'step-7',
    },
    ropes: [{ col: 22, row: 2, length: 150, maxLength: 156 }],
    hazards: [
      { col: 4, row: 22, type: 'spikes' },
      { col: 5, row: 22, type: 'spikes' },
      { col: 11, row: 20, type: 'candle' },
    ],
    guardians: [{ col: 10, row: 17, type: 'patrol-h', range: [6, 11] }],
    collectibles: [
      { col: 3, row: 15, type: 'glass' },
      { col: 12, row: 14, type: 'bottle' },
      { col: 22, row: 8, type: 'glass' },
    ],
    props: [
      { col: 4, row: 18, sprite: 'prop-pew', solid: true, len: 4 },
      { col: 8, row: 18, sprite: 'prop-pew', solid: true, len: 4 },
      { col: 13, row: 22, sprite: 'prop-altar' },
      { col: 16, row: 10, sprite: 'prop-cross' },
      { col: 4, row: 2, sprite: 'prop-stained-window' },
      { col: 26, row: 2, sprite: 'prop-stained-window' },
    ],
    spawn: { col: 4, row: 3 },
  },
  {
    id: 'the-beach',
    name: 'The Beach',
    exits: { top: 'the-chapel', bottom: 'the-bedroom' },
    theme: {
      paper: 0,
      wall: 14,
      shelf: 6,
      wallStyle: 'tile-hatch-yellow',
      floorStyle: 'band-floor-6',
      stepStyle: 'step-6',
    },
    pits: [
      [4, 6],
      [26, 28],
    ],
    platforms: [
      { col: 4, row: 18, len: 7 },
      { col: 22, row: 18, len: 8 },
    ],
    stairs: [{ col: 20, row: 22, dir: 'right', steps: 3 }],
    ropes: [{ col: 15, row: 2, length: 150, maxLength: 156 }],
    guardians: [{ col: 10, row: 22, type: 'patrol-h', range: [10, 14] }],
    collectibles: [
      { col: 3, row: 15, type: 'glass' },
      { col: 16, row: 14, type: 'bottle' },
      { col: 28, row: 15, type: 'glass' },
    ],
    props: [
      { col: 2, row: 21, sprite: 'prop-palm' },
      { col: 4, row: 22, sprite: 'prop-boat' },
      { col: 9, row: 21, sprite: 'prop-umbrella' },
      { col: 4, row: 23, sprite: 'prop-water' },
      { col: 5, row: 23, sprite: 'prop-water' },
      { col: 6, row: 23, sprite: 'prop-water' },
    ],
    spawn: { col: 4, row: 3 },
  },
  {
    id: 'the-bedroom',
    name: 'The Bedroom',
    exits: { top: 'the-beach' },
    theme: {
      paper: 0,
      wall: 13,
      shelf: 14,
      wallStyle: 'tile-brick-blue',
      floorStyle: 'band-floor-14',
      stepStyle: 'step-14',
    },
    platforms: [{ col: 20, row: 18, len: 8 }],
    stairs: [{ col: 11, row: 22, dir: 'right', steps: 3 }],
    ropes: [{ col: 15, row: 2, length: 150, maxLength: 156 }],
    hazards: [{ col: 24, row: 22, type: 'candle' }],
    guardians: [{ col: 10, row: 12, type: 'patrol-v', range: [12, 20] }],
    collectibles: [
      { col: 4, row: 15, type: 'glass' },
      { col: 16, row: 14, type: 'bottle' },
      { col: 27, row: 15, type: 'glass' },
    ],
    props: [
      { col: 4, row: 18, sprite: 'prop-bed', solid: true, len: 8 },
      { col: 28, row: 21, sprite: 'prop-wardrobe' },
      { col: 26, row: 22, sprite: 'prop-lamp' },
      { col: 13, row: 22, sprite: 'prop-rug' },
      { col: 6, row: 14, sprite: 'prop-picture' },
      { col: 20, row: 4, sprite: 'prop-clock' },
    ],
    spawn: { col: 4, row: 3 },
  },
];

export const ROOM_MAP: Record<string, RoomDef> = Object.fromEntries(
  ROOM_SPECS.map(spec => [spec.id, buildRoom(spec)])
);

export const TOTAL_GLASSES = ROOM_SPECS.reduce(
  (sum, spec) => sum + (spec.collectibles?.length ?? 0),
  0
);