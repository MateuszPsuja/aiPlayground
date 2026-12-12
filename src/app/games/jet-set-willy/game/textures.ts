import type { Scene } from 'phaser';

/** Draws every sprite used by the game onto offscreen canvases and registers them as Phaser textures. */
export function createTextures(scene: Scene): void {
  drawPlayerSprite(scene);
  drawCollectibleSprite(scene, 'glass', '#00ffff', '#ffffff');
  drawCollectibleSprite(scene, 'bottle', '#00ff00', '#ffffff');
  drawGuardianSprite(scene, 'guardian-patrol', '#ff0000');
  drawGuardianSprite(scene, 'guardian-bounce', '#ff00ff');
  drawSpikesSprite(scene);
  drawCandleSprite(scene);
  drawSparkleSprite(scene);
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

/** Willy: 6x11 AABB, drawn as a small pixel-art sprite. */
function drawPlayerSprite(scene: Scene): void {
  const { canvas, ctx } = makeCanvas(6, 11);
  ctx.clearRect(0, 0, 6, 11);
  // Head (white)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 0, 4, 3);
  // Jacket (bright yellow)
  ctx.fillStyle = '#ffff54';
  ctx.fillRect(0, 3, 6, 4);
  // Pants (dark blue)
  ctx.fillStyle = '#000075';
  ctx.fillRect(0, 7, 6, 3);
  // Shoes (black)
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 10, 6, 1);
  register(scene, 'player', canvas);
}

/** Glowing collectible: 8x8 sprite. */
function drawCollectibleSprite(scene: Scene, key: string, color: string, highlight: string): void {
  const { canvas, ctx } = makeCanvas(8, 8);
  ctx.clearRect(0, 0, 8, 8);
  // Body
  ctx.fillStyle = color;
  ctx.fillRect(2, 1, 4, 6);
  // Highlight
  ctx.fillStyle = highlight;
  ctx.fillRect(2, 1, 2, 2);
  // Base shadow
  ctx.fillStyle = '#000000';
  ctx.fillRect(2, 7, 4, 1);
  register(scene, key, canvas);
}

/** Guardian: 8x9 sprite (AABB 6x9). */
function drawGuardianSprite(scene: Scene, key: string, color: string): void {
  const { canvas, ctx } = makeCanvas(8, 9);
  ctx.clearRect(0, 0, 8, 9);
  ctx.fillStyle = color;
  ctx.fillRect(1, 0, 6, 7);
  // Eyes
  ctx.fillStyle = '#000000';
  ctx.fillRect(2, 2, 2, 2);
  ctx.fillRect(5, 2, 2, 2);
  // Feet
  ctx.fillStyle = '#000000';
  ctx.fillRect(1, 7, 6, 2);
  register(scene, key, canvas);
}

/** Static spikes: 8x8 (6x8 AABB). */
function drawSpikesSprite(scene: Scene): void {
  const { canvas, ctx } = makeCanvas(8, 8);
  ctx.clearRect(0, 0, 8, 8);
  ctx.fillStyle = '#ff0000';
  for (let i = 0; i < 4; i++) {
    const x = i * 2;
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x + 1, 1);
    ctx.lineTo(x + 2, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 7, 8, 1);
  register(scene, 'spikes', canvas);
}

/** Static candle: 6x8. */
function drawCandleSprite(scene: Scene): void {
  const { canvas, ctx } = makeCanvas(6, 8);
  ctx.clearRect(0, 0, 6, 8);
  // Flame
  ctx.fillStyle = '#ffff54';
  ctx.fillRect(2, 0, 2, 3);
  ctx.fillStyle = '#ff00ff';
  ctx.fillRect(3, 0, 1, 2);
  // Wick
  ctx.fillStyle = '#000000';
  ctx.fillRect(2, 3, 2, 1);
  // Candle body
  ctx.fillStyle = '#b8b8b8';
  ctx.fillRect(1, 4, 4, 4);
  register(scene, 'candle', canvas);
}

/** Sparkle burst: 4x4. */
function drawSparkleSprite(scene: Scene): void {
  const { canvas, ctx } = makeCanvas(4, 4);
  ctx.clearRect(0, 0, 4, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 0, 2, 4);
  ctx.fillRect(0, 1, 4, 2);
  register(scene, 'sparkle', canvas);
}
