import { Injectable } from '@angular/core';
import * as THREE from 'three';

const TEXTURE_BASE = 'https://threejs.org/examples/textures/planets/';

const TEXTURE_URLS = {
  day: `${TEXTURE_BASE}earth_atmos_2048.jpg`,
  bump: `${TEXTURE_BASE}earth_normal_2048.jpg`,
  specular: `${TEXTURE_BASE}earth_specular_2048.jpg`,
  clouds: `${TEXTURE_BASE}earth_clouds_1024.png`,
  night: `${TEXTURE_BASE}earth_lights_2048.png`,
};

@Injectable({
  providedIn: 'root'
})
export class EarthTexturesService {
  private dayTexture: THREE.Texture | null = null;
  private bumpTexture: THREE.Texture | null = null;
  private specularTexture: THREE.Texture | null = null;
  private cloudTexture: THREE.Texture | null = null;
  private nightTexture: THREE.Texture | null = null;

  getDayTexture(): Promise<THREE.Texture> {
    return this.loadOrFallback(TEXTURE_URLS.day, 'day', () => this.generateFallbackDayTexture());
  }

  getBumpTexture(): Promise<THREE.Texture> {
    return this.loadOrFallback(TEXTURE_URLS.bump, 'bump', () => this.generateFallbackBumpTexture());
  }

  getSpecularTexture(): Promise<THREE.Texture> {
    return this.loadOrFallback(TEXTURE_URLS.specular, 'specular', () => this.generateFallbackSpecularTexture());
  }

  getCloudTexture(): Promise<THREE.Texture> {
    return this.loadOrFallback(TEXTURE_URLS.clouds, 'clouds', () => this.generateFallbackCloudTexture());
  }

  getNightTexture(): Promise<THREE.Texture | null> {
    return this.loadOrFallbackNullable(TEXTURE_URLS.night, 'night');
  }

  private loadOrFallback(url: string, key: string, fallbackFactory: () => THREE.Texture): Promise<THREE.Texture> {
    const cached = this.getCached(key);
    if (cached) return Promise.resolve(cached);

    return new Promise((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          this.setCached(key, texture);
          resolve(texture);
        },
        undefined,
        () => {
          const fallback = fallbackFactory();
          this.setCached(key, fallback);
          resolve(fallback);
        }
      );
    });
  }

  private loadOrFallbackNullable(url: string, key: string): Promise<THREE.Texture | null> {
    const cached = this.getCached(key);
    if (cached) return Promise.resolve(cached);

    return new Promise((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          this.setCached(key, texture);
          resolve(texture);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  private getCached(key: string): THREE.Texture | null {
    switch (key) {
      case 'day': return this.dayTexture;
      case 'bump': return this.bumpTexture;
      case 'specular': return this.specularTexture;
      case 'clouds': return this.cloudTexture;
      case 'night': return this.nightTexture;
      default: return null;
    }
  }

  private setCached(key: string, texture: THREE.Texture): void {
    switch (key) {
      case 'day': this.dayTexture = texture; break;
      case 'bump': this.bumpTexture = texture; break;
      case 'specular': this.specularTexture = texture; break;
      case 'clouds': this.cloudTexture = texture; break;
      case 'night': this.nightTexture = texture; break;
    }
  }

  private generateFallbackDayTexture(): THREE.Texture {
    const size = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size / 2;
    const ctx = canvas.getContext('2d')!;

    const oceanGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    oceanGrad.addColorStop(0, '#1a3a5c');
    oceanGrad.addColorStop(0.3, '#0d4f8a');
    oceanGrad.addColorStop(0.5, '#0a5c9a');
    oceanGrad.addColorStop(0.7, '#0d4f8a');
    oceanGrad.addColorStop(1, '#1a3a5c');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 2000; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      const w = Math.random() * 120 + 30;
      const h = Math.random() * 40 + 10;
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '8,50,110' : '18,75,135'}, ${Math.random() * 0.06})`;
      ctx.fillRect(x, y, w, h);
    }

    const drawContinent = (blobs: { x: number; y: number; rx: number; ry: number; rotation: number; color: string }[], desertColor?: string, desertParams?: { xMin: number; xMax: number; yMin: number; yMax: number }) => {
      for (const blob of blobs) {
        ctx.save();
        ctx.translate(blob.x, blob.y);
        ctx.rotate(blob.rotation);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(blob.rx, blob.ry));
        grad.addColorStop(0, blob.color);
        grad.addColorStop(0.7, this.adjustColor(blob.color, -15));
        grad.addColorStop(1, this.adjustColor(blob.color, -30));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, blob.rx, blob.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < blobs.length * 15; i++) {
        const blob = blobs[Math.floor(Math.random() * blobs.length)];
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random();
        const px = blob.x + Math.cos(angle) * blob.rx * dist * 0.9;
        const py = blob.y + Math.sin(angle) * blob.ry * dist * 0.9;
        ctx.fillStyle = Math.random() > 0.5 ? '#3a7a28' : (Math.random() > 0.5 ? '#4a8a30' : '#2d6a1e');
        ctx.globalAlpha = 0.35 + Math.random() * 0.2;
        ctx.beginPath();
        ctx.ellipse(px, py, Math.random() * 50 + 15, Math.random() * 35 + 10, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (desertColor && desertParams) {
        for (let i = 0; i < 50; i++) {
          const px = desertParams.xMin + Math.random() * (desertParams.xMax - desertParams.xMin);
          const py = desertParams.yMin + Math.random() * (desertParams.yMax - desertParams.yMin);
          ctx.fillStyle = desertColor;
          ctx.globalAlpha = 0.3 + Math.random() * 0.25;
          ctx.beginPath();
          ctx.ellipse(px, py, Math.random() * 60 + 20, Math.random() * 30 + 10, Math.random() * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    };

    drawContinent([
      { x: 320, y: 130, rx: 140, ry: 60, rotation: -0.1, color: '#2d5a1e' },
      { x: 400, y: 160, rx: 120, ry: 70, rotation: 0.1, color: '#3a6b28' },
      { x: 450, y: 210, rx: 100, ry: 65, rotation: -0.05, color: '#4a7a30' },
      { x: 380, y: 250, rx: 90, ry: 55, rotation: 0.15, color: '#3d7a25' },
      { x: 300, y: 220, rx: 80, ry: 50, rotation: -0.2, color: '#4a8530' },
      { x: 480, y: 270, rx: 70, ry: 45, rotation: 0.1, color: '#5a8a35' },
      { x: 260, y: 100, rx: 60, ry: 40, rotation: 0.3, color: '#2d5a1e' },
      { x: 350, y: 90, rx: 80, ry: 35, rotation: -0.1, color: '#3a6b28' },
      { x: 370, y: 295, rx: 30, ry: 25, rotation: 0.3, color: '#4a8530' },
      { x: 355, y: 310, rx: 20, ry: 18, rotation: 0.2, color: '#3d7a25' },
    ]);
    drawContinent([
      { x: 430, y: 340, rx: 80, ry: 70, rotation: -0.05, color: '#1e6b2a' },
      { x: 440, y: 400, rx: 70, ry: 80, rotation: 0.05, color: '#2d7a35' },
      { x: 430, y: 460, rx: 55, ry: 60, rotation: -0.1, color: '#3a8a40' },
      { x: 420, y: 510, rx: 40, ry: 40, rotation: 0, color: '#4a9a48' },
      { x: 470, y: 330, rx: 50, ry: 55, rotation: 0.1, color: '#1e6b2a' },
      { x: 400, y: 370, rx: 55, ry: 45, rotation: -0.15, color: '#2d7a35' },
    ]);
    drawContinent([
      { x: 540, y: 120, rx: 70, ry: 50, rotation: 0.1, color: '#3a7a28' },
      { x: 580, y: 140, rx: 60, ry: 45, rotation: -0.1, color: '#4a8a30' },
      { x: 520, y: 150, rx: 50, ry: 40, rotation: 0.2, color: '#3d7a25' },
      { x: 600, y: 110, rx: 55, ry: 35, rotation: -0.05, color: '#4a8a30' },
      { x: 560, y: 170, rx: 45, ry: 35, rotation: 0.15, color: '#2d6a1e' },
      { x: 500, y: 130, rx: 30, ry: 25, rotation: -0.3, color: '#3a7a28' },
      { x: 590, y: 80, rx: 25, ry: 45, rotation: 0.2, color: '#3a7a28' },
      { x: 610, y: 70, rx: 20, ry: 35, rotation: 0.1, color: '#4a8a30' },
      { x: 490, y: 125, rx: 20, ry: 30, rotation: 0.1, color: '#4a8a30' },
    ]);
    drawContinent([
      { x: 580, y: 240, rx: 100, ry: 80, rotation: -0.05, color: '#4a8a2e' },
      { x: 560, y: 300, rx: 90, ry: 90, rotation: 0.05, color: '#3d7a25' },
      { x: 570, y: 360, rx: 80, ry: 85, rotation: -0.1, color: '#4a8a2e' },
      { x: 550, y: 420, rx: 60, ry: 60, rotation: 0.1, color: '#5a9a35' },
      { x: 620, y: 260, rx: 70, ry: 60, rotation: 0.15, color: '#3d7a25' },
      { x: 600, y: 320, rx: 75, ry: 70, rotation: -0.05, color: '#4a8a2e' },
      { x: 540, y: 350, rx: 50, ry: 55, rotation: -0.2, color: '#3d7a25' },
      { x: 670, y: 420, rx: 10, ry: 35, rotation: -0.1, color: '#4a8a2e' },
      { x: 650, y: 310, rx: 35, ry: 40, rotation: 0.3, color: '#4a8a2e' },
    ], '#c4a85a', { xMin: 530, xMax: 640, yMin: 210, yMax: 300 });
    drawContinent([
      { x: 750, y: 130, rx: 160, ry: 80, rotation: -0.05, color: '#3d7a25' },
      { x: 820, y: 170, rx: 130, ry: 70, rotation: 0.1, color: '#4a8530' },
      { x: 700, y: 160, rx: 100, ry: 60, rotation: -0.15, color: '#3a7a28' },
      { x: 780, y: 210, rx: 110, ry: 65, rotation: 0.05, color: '#4a8a30' },
      { x: 850, y: 230, rx: 90, ry: 55, rotation: -0.1, color: '#3d7a25' },
      { x: 680, y: 200, rx: 80, ry: 50, rotation: 0.2, color: '#4a8530' },
      { x: 920, y: 160, rx: 80, ry: 50, rotation: -0.05, color: '#3a7a28' },
      { x: 900, y: 200, rx: 60, ry: 45, rotation: 0.1, color: '#4a8a30' },
      { x: 750, y: 90, rx: 140, ry: 40, rotation: -0.05, color: '#2d6a1e' },
      { x: 830, y: 270, rx: 60, ry: 40, rotation: 0.2, color: '#3d7a25' },
      { x: 860, y: 290, rx: 40, ry: 30, rotation: -0.1, color: '#4a8530' },
      { x: 790, y: 310, rx: 45, ry: 55, rotation: -0.05, color: '#4a8530' },
      { x: 780, y: 350, rx: 30, ry: 30, rotation: 0.1, color: '#3d7a25' },
    ]);
    drawContinent([
      { x: 910, y: 430, rx: 80, ry: 55, rotation: -0.1, color: '#7a6a30' },
      { x: 940, y: 440, rx: 60, ry: 45, rotation: 0.15, color: '#8a7a38' },
      { x: 880, y: 420, rx: 50, ry: 40, rotation: -0.2, color: '#7a6a30' },
      { x: 920, y: 460, rx: 55, ry: 35, rotation: 0.05, color: '#8a7a38' },
    ], '#c4a050', { xMin: 870, xMax: 960, yMin: 415, yMax: 455 });
    drawContinent([
      { x: 512, y: 470, rx: 450, ry: 35, rotation: 0, color: '#d8dce8' },
      { x: 200, y: 475, rx: 200, ry: 30, rotation: -0.1, color: '#e0e4f0' },
      { x: 820, y: 475, rx: 200, ry: 30, rotation: 0.1, color: '#e0e4f0' },
      { x: 512, y: 490, rx: 350, ry: 20, rotation: 0, color: '#e8ecf5' },
    ]);
    drawContinent([
      { x: 560, y: 75, rx: 45, ry: 55, rotation: 0.2, color: '#d8dce8' },
      { x: 540, y: 90, rx: 35, ry: 40, rotation: -0.1, color: '#e0e4f0' },
      { x: 580, y: 85, rx: 30, ry: 45, rotation: 0.15, color: '#d8dce8' },
    ]);
    drawContinent([
      { x: 870, y: 310, rx: 40, ry: 15, rotation: -0.2, color: '#3d7a25' },
      { x: 900, y: 315, rx: 35, ry: 12, rotation: 0.1, color: '#4a8530' },
      { x: 930, y: 312, rx: 30, ry: 10, rotation: -0.1, color: '#3d7a25' },
      { x: 880, y: 330, rx: 25, ry: 12, rotation: 0.2, color: '#4a8530' },
      { x: 910, y: 332, rx: 20, ry: 10, rotation: -0.15, color: '#3d7a25' },
    ]);
    drawContinent([
      { x: 970, y: 160, rx: 12, ry: 35, rotation: 0.3, color: '#4a8a30' },
      { x: 985, y: 175, rx: 10, ry: 25, rotation: -0.2, color: '#3d7a25' },
      { x: 960, y: 185, rx: 8, ry: 20, rotation: 0.1, color: '#4a8530' },
    ]);
    drawContinent([
      { x: 1000, y: 450, rx: 12, ry: 30, rotation: 0.4, color: '#3a7a28' },
      { x: 1015, y: 460, rx: 10, ry: 20, rotation: -0.2, color: '#4a8a30' },
    ]);
    drawContinent([
      { x: 470, y: 95, rx: 18, ry: 10, rotation: 0.2, color: '#5a9a35' },
    ]);

    const polarGrad1 = ctx.createLinearGradient(0, 0, 0, 80);
    polarGrad1.addColorStop(0, 'rgba(235,242,255,0.95)');
    polarGrad1.addColorStop(0.6, 'rgba(235,242,255,0.5)');
    polarGrad1.addColorStop(1, 'rgba(235,242,255,0)');
    ctx.fillStyle = polarGrad1;
    ctx.fillRect(0, 0, canvas.width, 80);

    const polarGrad2 = ctx.createLinearGradient(0, canvas.height - 80, 0, canvas.height);
    polarGrad2.addColorStop(0, 'rgba(235,242,255,0)');
    polarGrad2.addColorStop(0.4, 'rgba(235,242,255,0.5)');
    polarGrad2.addColorStop(1, 'rgba(235,242,255,0.95)');
    ctx.fillStyle = polarGrad2;
    ctx.fillRect(0, canvas.height - 80, canvas.width, 80);

    for (let i = 0; i < 200; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() < 0.5 ? Math.random() * 80 : canvas.height - Math.random() * 80;
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.15})`;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.random() * 30 + 5, Math.random() * 8 + 2, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  private generateFallbackBumpTexture(): THREE.Texture {
    const size = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size / 2;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawBumpContinent = (blobs: { x: number; y: number; rx: number; ry: number; rotation: number }[]) => {
      for (const blob of blobs) {
        ctx.save();
        ctx.translate(blob.x, blob.y);
        ctx.rotate(blob.rotation);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(blob.rx, blob.ry));
        grad.addColorStop(0, '#aaaaaa');
        grad.addColorStop(0.6, '#888888');
        grad.addColorStop(1, '#555555');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, blob.rx, blob.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < blobs.length * 12; i++) {
        const blob = blobs[Math.floor(Math.random() * blobs.length)];
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random();
        const px = blob.x + Math.cos(angle) * blob.rx * dist * 0.85;
        const py = blob.y + Math.sin(angle) * blob.ry * dist * 0.85;
        const brightness = Math.floor(Math.random() * 60 + 100);
        ctx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.ellipse(px, py, Math.random() * 40 + 10, Math.random() * 30 + 8, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    drawBumpContinent([
      { x: 320, y: 130, rx: 140, ry: 60, rotation: -0.1 }, { x: 400, y: 160, rx: 120, ry: 70, rotation: 0.1 },
      { x: 450, y: 210, rx: 100, ry: 65, rotation: -0.05 }, { x: 380, y: 250, rx: 90, ry: 55, rotation: 0.15 },
      { x: 300, y: 220, rx: 80, ry: 50, rotation: -0.2 }, { x: 480, y: 270, rx: 70, ry: 45, rotation: 0.1 },
      { x: 260, y: 100, rx: 60, ry: 40, rotation: 0.3 }, { x: 350, y: 90, rx: 80, ry: 35, rotation: -0.1 },
      { x: 370, y: 295, rx: 30, ry: 25, rotation: 0.3 }, { x: 355, y: 310, rx: 20, ry: 18, rotation: 0.2 },
    ]);
    drawBumpContinent([
      { x: 430, y: 340, rx: 80, ry: 70, rotation: -0.05 }, { x: 440, y: 400, rx: 70, ry: 80, rotation: 0.05 },
      { x: 430, y: 460, rx: 55, ry: 60, rotation: -0.1 }, { x: 420, y: 510, rx: 40, ry: 40, rotation: 0 },
      { x: 470, y: 330, rx: 50, ry: 55, rotation: 0.1 }, { x: 400, y: 370, rx: 55, ry: 45, rotation: -0.15 },
    ]);
    drawBumpContinent([
      { x: 540, y: 120, rx: 70, ry: 50, rotation: 0.1 }, { x: 580, y: 140, rx: 60, ry: 45, rotation: -0.1 },
      { x: 520, y: 150, rx: 50, ry: 40, rotation: 0.2 }, { x: 600, y: 110, rx: 55, ry: 35, rotation: -0.05 },
      { x: 560, y: 170, rx: 45, ry: 35, rotation: 0.15 }, { x: 500, y: 130, rx: 30, ry: 25, rotation: -0.3 },
      { x: 590, y: 80, rx: 25, ry: 45, rotation: 0.2 }, { x: 610, y: 70, rx: 20, ry: 35, rotation: 0.1 },
      { x: 490, y: 125, rx: 20, ry: 30, rotation: 0.1 },
    ]);
    drawBumpContinent([
      { x: 580, y: 240, rx: 100, ry: 80, rotation: -0.05 }, { x: 560, y: 300, rx: 90, ry: 90, rotation: 0.05 },
      { x: 570, y: 360, rx: 80, ry: 85, rotation: -0.1 }, { x: 550, y: 420, rx: 60, ry: 60, rotation: 0.1 },
      { x: 620, y: 260, rx: 70, ry: 60, rotation: 0.15 }, { x: 600, y: 320, rx: 75, ry: 70, rotation: -0.05 },
      { x: 540, y: 350, rx: 50, ry: 55, rotation: -0.2 }, { x: 670, y: 420, rx: 10, ry: 35, rotation: -0.1 },
    ]);
    drawBumpContinent([
      { x: 750, y: 130, rx: 160, ry: 80, rotation: -0.05 }, { x: 820, y: 170, rx: 130, ry: 70, rotation: 0.1 },
      { x: 700, y: 160, rx: 100, ry: 60, rotation: -0.15 }, { x: 780, y: 210, rx: 110, ry: 65, rotation: 0.05 },
      { x: 850, y: 230, rx: 90, ry: 55, rotation: -0.1 }, { x: 680, y: 200, rx: 80, ry: 50, rotation: 0.2 },
      { x: 920, y: 160, rx: 80, ry: 50, rotation: -0.05 }, { x: 900, y: 200, rx: 60, ry: 45, rotation: 0.1 },
      { x: 750, y: 90, rx: 140, ry: 40, rotation: -0.05 }, { x: 830, y: 270, rx: 60, ry: 40, rotation: 0.2 },
      { x: 860, y: 290, rx: 40, ry: 30, rotation: -0.1 }, { x: 790, y: 310, rx: 45, ry: 55, rotation: -0.05 },
      { x: 780, y: 350, rx: 30, ry: 30, rotation: 0.1 },
    ]);
    drawBumpContinent([
      { x: 910, y: 430, rx: 80, ry: 55, rotation: -0.1 }, { x: 940, y: 440, rx: 60, ry: 45, rotation: 0.15 },
      { x: 880, y: 420, rx: 50, ry: 40, rotation: -0.2 }, { x: 920, y: 460, rx: 55, ry: 35, rotation: 0.05 },
    ]);
    drawBumpContinent([
      { x: 512, y: 470, rx: 450, ry: 35, rotation: 0 }, { x: 200, y: 475, rx: 200, ry: 30, rotation: -0.1 },
      { x: 820, y: 475, rx: 200, ry: 30, rotation: 0.1 }, { x: 512, y: 490, rx: 350, ry: 20, rotation: 0 },
    ]);
    drawBumpContinent([
      { x: 560, y: 75, rx: 45, ry: 55, rotation: 0.2 }, { x: 540, y: 90, rx: 35, ry: 40, rotation: -0.1 },
      { x: 580, y: 85, rx: 30, ry: 45, rotation: 0.15 },
    ]);
    drawBumpContinent([
      { x: 870, y: 310, rx: 40, ry: 15, rotation: -0.2 }, { x: 900, y: 315, rx: 35, ry: 12, rotation: 0.1 },
      { x: 930, y: 312, rx: 30, ry: 10, rotation: -0.1 }, { x: 880, y: 330, rx: 25, ry: 12, rotation: 0.2 },
      { x: 910, y: 332, rx: 20, ry: 10, rotation: -0.15 },
    ]);
    drawBumpContinent([
      { x: 970, y: 160, rx: 12, ry: 35, rotation: 0.3 }, { x: 985, y: 175, rx: 10, ry: 25, rotation: -0.2 },
      { x: 960, y: 185, rx: 8, ry: 20, rotation: 0.1 },
    ]);
    drawBumpContinent([
      { x: 1000, y: 450, rx: 12, ry: 30, rotation: 0.4 }, { x: 1015, y: 460, rx: 10, ry: 20, rotation: -0.2 },
    ]);
    drawBumpContinent([{ x: 470, y: 95, rx: 18, ry: 10, rotation: 0.2 }]);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  private generateFallbackSpecularTexture(): THREE.Texture {
    const size = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size / 2;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#333333';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      const brightness = Math.floor(Math.random() * 30 + 45);
      ctx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.ellipse(x, y, Math.random() * 20 + 3, Math.random() * 8 + 2, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const drawSpecularLand = (blobs: { x: number; y: number; rx: number; ry: number; rotation: number }[]) => {
      for (const blob of blobs) {
        ctx.save();
        ctx.translate(blob.x, blob.y);
        ctx.rotate(blob.rotation);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(blob.rx, blob.ry));
        grad.addColorStop(0, '#0a0a0a');
        grad.addColorStop(0.7, '#111111');
        grad.addColorStop(1, '#1a1a1a');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, blob.rx, blob.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    drawSpecularLand([
      { x: 320, y: 130, rx: 140, ry: 60, rotation: -0.1 }, { x: 400, y: 160, rx: 120, ry: 70, rotation: 0.1 },
      { x: 450, y: 210, rx: 100, ry: 65, rotation: -0.05 }, { x: 380, y: 250, rx: 90, ry: 55, rotation: 0.15 },
      { x: 300, y: 220, rx: 80, ry: 50, rotation: -0.2 }, { x: 480, y: 270, rx: 70, ry: 45, rotation: 0.1 },
      { x: 260, y: 100, rx: 60, ry: 40, rotation: 0.3 }, { x: 350, y: 90, rx: 80, ry: 35, rotation: -0.1 },
      { x: 370, y: 295, rx: 30, ry: 25, rotation: 0.3 }, { x: 355, y: 310, rx: 20, ry: 18, rotation: 0.2 },
    ]);
    drawSpecularLand([
      { x: 430, y: 340, rx: 80, ry: 70, rotation: -0.05 }, { x: 440, y: 400, rx: 70, ry: 80, rotation: 0.05 },
      { x: 430, y: 460, rx: 55, ry: 60, rotation: -0.1 }, { x: 420, y: 510, rx: 40, ry: 40, rotation: 0 },
      { x: 470, y: 330, rx: 50, ry: 55, rotation: 0.1 }, { x: 400, y: 370, rx: 55, ry: 45, rotation: -0.15 },
    ]);
    drawSpecularLand([
      { x: 540, y: 120, rx: 70, ry: 50, rotation: 0.1 }, { x: 580, y: 140, rx: 60, ry: 45, rotation: -0.1 },
      { x: 520, y: 150, rx: 50, ry: 40, rotation: 0.2 }, { x: 600, y: 110, rx: 55, ry: 35, rotation: -0.05 },
      { x: 560, y: 170, rx: 45, ry: 35, rotation: 0.15 }, { x: 500, y: 130, rx: 30, ry: 25, rotation: -0.3 },
      { x: 590, y: 80, rx: 25, ry: 45, rotation: 0.2 }, { x: 610, y: 70, rx: 20, ry: 35, rotation: 0.1 },
      { x: 490, y: 125, rx: 20, ry: 30, rotation: 0.1 },
    ]);
    drawSpecularLand([
      { x: 580, y: 240, rx: 100, ry: 80, rotation: -0.05 }, { x: 560, y: 300, rx: 90, ry: 90, rotation: 0.05 },
      { x: 570, y: 360, rx: 80, ry: 85, rotation: -0.1 }, { x: 550, y: 420, rx: 60, ry: 60, rotation: 0.1 },
      { x: 620, y: 260, rx: 70, ry: 60, rotation: 0.15 }, { x: 600, y: 320, rx: 75, ry: 70, rotation: -0.05 },
      { x: 540, y: 350, rx: 50, ry: 55, rotation: -0.2 }, { x: 670, y: 420, rx: 10, ry: 35, rotation: -0.1 },
    ]);
    drawSpecularLand([
      { x: 750, y: 130, rx: 160, ry: 80, rotation: -0.05 }, { x: 820, y: 170, rx: 130, ry: 70, rotation: 0.1 },
      { x: 700, y: 160, rx: 100, ry: 60, rotation: -0.15 }, { x: 780, y: 210, rx: 110, ry: 65, rotation: 0.05 },
      { x: 850, y: 230, rx: 90, ry: 55, rotation: -0.1 }, { x: 680, y: 200, rx: 80, ry: 50, rotation: 0.2 },
      { x: 920, y: 160, rx: 80, ry: 50, rotation: -0.05 }, { x: 900, y: 200, rx: 60, ry: 45, rotation: 0.1 },
      { x: 750, y: 90, rx: 140, ry: 40, rotation: -0.05 }, { x: 830, y: 270, rx: 60, ry: 40, rotation: 0.2 },
      { x: 860, y: 290, rx: 40, ry: 30, rotation: -0.1 }, { x: 790, y: 310, rx: 45, ry: 55, rotation: -0.05 },
      { x: 780, y: 350, rx: 30, ry: 30, rotation: 0.1 },
    ]);
    drawSpecularLand([
      { x: 910, y: 430, rx: 80, ry: 55, rotation: -0.1 }, { x: 940, y: 440, rx: 60, ry: 45, rotation: 0.15 },
      { x: 880, y: 420, rx: 50, ry: 40, rotation: -0.2 }, { x: 920, y: 460, rx: 55, ry: 35, rotation: 0.05 },
    ]);
    drawSpecularLand([
      { x: 512, y: 470, rx: 450, ry: 35, rotation: 0 }, { x: 200, y: 475, rx: 200, ry: 30, rotation: -0.1 },
      { x: 820, y: 475, rx: 200, ry: 30, rotation: 0.1 }, { x: 512, y: 490, rx: 350, ry: 20, rotation: 0 },
    ]);
    drawSpecularLand([
      { x: 560, y: 75, rx: 45, ry: 55, rotation: 0.2 }, { x: 540, y: 90, rx: 35, ry: 40, rotation: -0.1 },
      { x: 580, y: 85, rx: 30, ry: 45, rotation: 0.15 },
    ]);
    drawSpecularLand([
      { x: 870, y: 310, rx: 40, ry: 15, rotation: -0.2 }, { x: 900, y: 315, rx: 35, ry: 12, rotation: 0.1 },
      { x: 930, y: 312, rx: 30, ry: 10, rotation: -0.1 }, { x: 880, y: 330, rx: 25, ry: 12, rotation: 0.2 },
      { x: 910, y: 332, rx: 20, ry: 10, rotation: -0.15 },
    ]);
    drawSpecularLand([
      { x: 970, y: 160, rx: 12, ry: 35, rotation: 0.3 }, { x: 985, y: 175, rx: 10, ry: 25, rotation: -0.2 },
      { x: 960, y: 185, rx: 8, ry: 20, rotation: 0.1 },
    ]);
    drawSpecularLand([
      { x: 1000, y: 450, rx: 12, ry: 30, rotation: 0.4 }, { x: 1015, y: 460, rx: 10, ry: 20, rotation: -0.2 },
    ]);
    drawSpecularLand([{ x: 470, y: 95, rx: 18, ry: 10, rotation: 0.2 }]);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  private generateFallbackCloudTexture(): THREE.Texture {
    const size = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size / 2;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const cloudSystems = [
      { cx: 200, cy: 140, rx: 280, ry: 70, opacity: 0.7 },
      { cx: 500, cy: 100, rx: 320, ry: 80, opacity: 0.6 },
      { cx: 800, cy: 170, rx: 300, ry: 75, opacity: 0.75 },
      { cx: 150, cy: 340, rx: 290, ry: 70, opacity: 0.65 },
      { cx: 600, cy: 390, rx: 350, ry: 90, opacity: 0.7 },
      { cx: 950, cy: 360, rx: 240, ry: 65, opacity: 0.6 },
      { cx: 380, cy: 230, rx: 180, ry: 55, opacity: 0.5 },
      { cx: 720, cy: 240, rx: 200, ry: 60, opacity: 0.55 },
      { cx: 100, cy: 250, rx: 160, ry: 50, opacity: 0.45 },
      { cx: 870, cy: 290, rx: 170, ry: 55, opacity: 0.5 },
    ];

    for (const cloud of cloudSystems) {
      for (let i = 0; i < 25; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random();
        const x = cloud.cx + Math.cos(angle) * cloud.rx * dist;
        const y = cloud.cy + Math.sin(angle) * cloud.ry * dist * 0.5 + (Math.random() - 0.5) * 40;
        const r = Math.random() * 60 + 20;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(255,255,255,${cloud.opacity * 0.8})`);
        grad.addColorStop(0.5, `rgba(255,255,255,${cloud.opacity * 0.4})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = 0; i < 60; i++) {
      const x = Math.random() * canvas.width;
      const y = 240 + (Math.random() - 0.5) * 60;
      const r = Math.random() * 50 + 15;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(255,255,255,0.3)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  private adjustColor(hex: string, amount: number): string {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, Math.max(0, (num >> 16) + amount));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amount));
    const b = Math.min(255, Math.max(0, (num & 0x0000FF) + amount));
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
  }
}
