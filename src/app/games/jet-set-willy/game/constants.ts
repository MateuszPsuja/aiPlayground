export const TILE = 8;
export const COLS = 32;
export const ROWS = 24;
export const WIDTH = COLS * TILE;
export const HEIGHT = ROWS * TILE;

export const STRIP_ROWS = 3;
export const TOTAL_ROWS = ROWS + STRIP_ROWS;
export const STRIP_TOP_ROW = ROWS;
export const DESIGN_W = WIDTH;
export const DESIGN_H = TOTAL_ROWS * TILE;
export const SCALE = 3;

export const LIVES = 8;

export const GRAVITY = 1700;
export const JUMP_VELOCITY = -410;
export const MOVE_SPEED = 96;
export const MAX_FALL_SPEED = 430;
export const PLAYER_W = 6;
export const PLAYER_H = 11;

export const COYOTE_TIME = 0.085;
export const JUMP_BUFFER_TIME = 0.09;

export const MIN_ROPE_LENGTH = 16;
export const MAX_STEP_HEIGHT = TILE;

export const COL_15 = 15;
export const COL_16 = 16;

export const PALETTE = [
  '#000000', // 0 black
  '#0000b4', // 1 blue
  '#b80000', // 2 red
  '#b800b8', // 3 magenta
  '#00b800', // 4 green
  '#00b8b8', // 5 cyan
  '#b8b800', // 6 yellow
  '#b8b8b8', // 7 grey
  '#000075', // 8 dark blue
  '#0000ff', // 9 bright blue
  '#ff0000', // 10 bright red
  '#ff00ff', // 11 bright magenta
  '#00ff00', // 12 bright green
  '#00ffff', // 13 bright cyan
  '#ffff54', // 14 bright yellow
] as const;
