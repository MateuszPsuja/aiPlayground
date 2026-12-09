import * as THREE from 'three';

export type TextureType =
  | 'none'
  | 'marble'
  | 'wood'
  | 'noise'
  | 'stripes'
  | 'checker'
  | 'gradient'
  | 'plasma';

const SIZE = 256;

const textureCache = new Map<TextureType, THREE.CanvasTexture>();
const previewCache = new Map<TextureType, string>();

function hash(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash(ix, iy, seed);
  const n10 = hash(ix + 1, iy, seed);
  const n01 = hash(ix, iy + 1, seed);
  const n11 = hash(ix + 1, iy + 1, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbm(x: number, y: number, octaves: number, seed: number): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise(x * frequency, y * frequency, seed + i * 101);
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return value / total;
}

function turbulence(x: number, y: number, seed: number): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  for (let i = 0; i < 5; i++) {
    value += amplitude * Math.abs(valueNoise(x * frequency, y * frequency, seed + i * 101) * 2 - 1);
    amplitude *= 0.5;
    frequency *= 2;
  }
  return value;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const m = l - c / 2;
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function drawMarble(img: ImageData): void {
  const d = img.data;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const nx = (x / SIZE) * 6;
      const ny = (y / SIZE) * 6;
      const t = turbulence(nx, ny, 7);
      const band = Math.sin((nx * 1.5 + ny * 0.6 + t * 3.5) * Math.PI);
      const m = Math.pow(Math.abs(band), 0.4);
      const val = 110 + m * 140;
      const shade = 0.92 + 0.08 * fbm(nx * 3, ny * 3, 3, 21);
      const i = (y * SIZE + x) * 4;
      d[i] = val * shade;
      d[i + 1] = val * shade * 0.985;
      d[i + 2] = val * shade * 0.96;
      d[i + 3] = 255;
    }
  }
}

function drawWood(img: ImageData): void {
  const d = img.data;
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (x - cx) / SIZE;
      const dy = (y - cy) / SIZE;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n = fbm((x / SIZE) * 8, (y / SIZE) * 8, 4, 13);
      const ring = Math.sin((dist * 28 + n * 6) * Math.PI);
      const v = Math.pow(0.5 + 0.5 * ring, 1.5);
      const grain = 0.9 + 0.1 * valueNoise(x * 0.6, y * 0.6, 71);
      const i = (y * SIZE + x) * 4;
      d[i] = (90 + v * 130) * grain;
      d[i + 1] = (55 + v * 90) * grain;
      d[i + 2] = (30 + v * 55) * grain;
      d[i + 3] = 255;
    }
  }
}

function drawNoise(img: ImageData): void {
  const d = img.data;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const n = fbm((x / SIZE) * 24, (y / SIZE) * 24, 5, 31);
      const speckle = valueNoise(x * 0.9, y * 0.9, 57);
      const v = 90 + n * 120 + (speckle - 0.5) * 36;
      const i = (y * SIZE + x) * 4;
      d[i] = v * 1.02;
      d[i + 1] = v;
      d[i + 2] = v * 0.98;
      d[i + 3] = 255;
    }
  }
}

function drawStripes(img: ImageData): void {
  const d = img.data;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const jitter = (fbm((x / SIZE) * 6, (y / SIZE) * 6, 3, 41) - 0.5) * 1.2;
      const s = Math.sin(((x + y) / SIZE * 10 + jitter) * Math.PI);
      const v = 0.5 + 0.5 * s;
      const base = 60 + v * 160;
      const i = (y * SIZE + x) * 4;
      d[i] = base * 0.95;
      d[i + 1] = base * 0.97;
      d[i + 2] = base;
      d[i + 3] = 255;
    }
  }
}

function drawChecker(img: ImageData): void {
  const d = img.data;
  const cell = SIZE / 8;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const on = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
      const n = (fbm((x / SIZE) * 12, (y / SIZE) * 12, 3, 23) - 0.5) * 30;
      const val = (on ? 225 : 70) + n;
      const i = (y * SIZE + x) * 4;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
      d[i + 3] = 255;
    }
  }
}

function drawGradient(img: ImageData): void {
  const d = img.data;
  const topR = 245;
  const topG = 230;
  const topB = 200;
  const botR = 74;
  const botG = 74;
  const botB = 106;
  for (let y = 0; y < SIZE; y++) {
    const t = y / SIZE;
    const dither = (hash(0, y, 91) - 0.5) * 6;
    const r = topR + (botR - topR) * t + dither;
    const g = topG + (botG - topG) * t + dither;
    const b = topB + (botB - topB) * t + dither;
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
}

function drawPlasma(img: ImageData): void {
  const d = img.data;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const px = (x / SIZE) * 8;
      const py = (y / SIZE) * 8;
      const v1 = Math.sin(px);
      const v2 = Math.sin(py * 1.3 + px * 0.7);
      const v3 = Math.sin(Math.sqrt(px * px + py * py) * 1.2);
      const v4 = Math.sin(px * py * 0.12);
      const sum = (v1 + v2 + v3 + v4) / 4;
      const hue = (sum * 0.5 + 0.5) * 300;
      const [r, g, b] = hslToRgb(hue, 0.75, 0.55);
      const i = (y * SIZE + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
}

const generators: Record<Exclude<TextureType, 'none'>, (img: ImageData) => void> = {
  marble: drawMarble,
  wood: drawWood,
  noise: drawNoise,
  stripes: drawStripes,
  checker: drawChecker,
  gradient: drawGradient,
  plasma: drawPlasma,
};

function makeTexture(draw: (img: ImageData) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(SIZE, SIZE);
  draw(img);
  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createTexture(type: TextureType): THREE.CanvasTexture | null {
  if (type === 'none') return null;
  let texture = textureCache.get(type);
  if (!texture) {
    texture = makeTexture(generators[type]);
    textureCache.set(type, texture);
  }
  return texture;
}

export function getTexturePreview(type: TextureType): string {
  if (type === 'none') return '';
  let url = previewCache.get(type);
  if (!url) {
    const texture = createTexture(type);
    url = (texture!.image as HTMLCanvasElement).toDataURL();
    previewCache.set(type, url);
  }
  return url;
}

export function disposeTextures(): void {
  textureCache.forEach((texture) => texture.dispose());
  textureCache.clear();
  previewCache.clear();
}