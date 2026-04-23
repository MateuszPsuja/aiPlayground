import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
  export class VisualizerService {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private animationFrameId: number | null = null;
  private time: number = 0;
  private hue: number = 0;
  private particles: Particle[] = [];
  private mouseX: number | null = null;
  private mouseY: number | null = null;
  private ribbons: Ribbon[] = [];
  private spirals: Spiral[] = [];
  private mandalas: Mandala[] = [];
  private neonWaves: NeonWave[] = [];
  private particleNetwork: ParticleNetwork | null = null;
  
  // Theme colors synchronized with home.component.scss
  private themeColors: string[] = ['#8b5cf6', '#ec4899', '#06b6d4'];
  private baseHues: number[] = [280, 180, 60, 320, 120, 30, 260, 200, 90, 340];
  private currentHueIndex: number = 0;

  constructor() {
    this.initCanvas();
  }

  private initCanvas(): void {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'visualizer-canvas';
    this.canvas.style.position = 'fixed';
    this.canvas.style.top = '0';
    this.canvas.style.left = '0';
    this.canvas.style.width = '100vw';
    this.canvas.style.height = '100vh';
    this.canvas.style.zIndex = '1';
    this.canvas.style.pointerEvents = 'none';
    
    // Add canvas to body if not already present
    if (!document.getElementById('visualizer-canvas')) {
      document.body.appendChild(this.canvas);
    }
    
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
      if (this.ctx) {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
      }
    }
  }

  private handleMouseMove(event: MouseEvent): void {
    this.mouseX = event.clientX;
    this.mouseY = event.clientY;
  }

  private resizeCanvas(): void {
    if (this.canvas) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
  }

  startVisualization(): void {
    // Re-initialize canvas if it was removed (e.g., after navigating away and back)
    if (!this.canvas || !this.ctx) {
      this.initCanvas();
    }
    if (this.ctx && this.canvas) {
      this.initParticles();
      this.animate();
    }
  }

  stopVisualization(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    // Remove the canvas from the DOM to prevent it from overlaying other pages
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    window.removeEventListener('resize', () => this.resizeCanvas());
    window.removeEventListener('mousemove', (e) => this.handleMouseMove(e));
  }

  private initParticles(): void {
    this.particles = [];
    // Increased particle count for more visual density
    const particleCount = Math.min(80, Math.floor((window.innerWidth * window.innerHeight) / 1200));
    
    for (let i = 0; i < particleCount; i++) {
      this.particles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        size: Math.random() * 2 + 1,
        speedX: (Math.random() - 0.5) * 2.0,
        speedY: (Math.random() - 0.5) * 2.0,
        color: this.themeColors[i % this.themeColors.length],
        life: Math.random() * 100 + 50,
        maxLife: 100
      });
    }
    
    // Initialize new pattern systems
    this.initRibbons();
    this.initSpirals();
    this.initMandalas();
    this.initNeonWaves();
    this.particleNetwork = new ParticleNetwork(window.innerWidth, window.innerHeight);
  }
  
  private initRibbons(): void {
    this.ribbons = [];
    const ribbonCount = 5;
    for (let i = 0; i < ribbonCount; i++) {
      this.ribbons.push({
        y: (window.innerHeight / ribbonCount) * i,
        phase: i * 0.5,
        speed: 0.02 + Math.random() * 0.02,
        amplitude: 50 + Math.random() * 100,
        frequency: 0.01 + Math.random() * 0.01,
        hue: this.baseHues[i % this.baseHues.length]
      });
    }
  }
  
  private initSpirals(): void {
    this.spirals = [];
    const spiralCount = 3;
    for (let i = 0; i < spiralCount; i++) {
      this.spirals.push({
        centerX: window.innerWidth / 2,
        centerY: window.innerHeight / 2,
        arms: 3 + i,
        rotation: i * (Math.PI / 3),
        speed: 0.01 + i * 0.005,
        hue: this.baseHues[(i + 2) % this.baseHues.length]
      });
    }
  }
  
  private initMandalas(): void {
    this.mandalas = [];
    const mandalaCount = 2;
    for (let i = 0; i < mandalaCount; i++) {
      this.mandalas.push({
        centerX: window.innerWidth / 2,
        centerY: window.innerHeight / 2,
        layers: 5 + i * 2,
        rotation: i * 0.5,
        speed: 0.005 + i * 0.002,
        hue: this.baseHues[(i + 4) % this.baseHues.length]
      });
    }
  }
  
  private initNeonWaves(): void {
    this.neonWaves = [];
    const waveCount = 4;
    for (let i = 0; i < waveCount; i++) {
      this.neonWaves.push({
        y: (window.innerHeight / waveCount) * i,
        phase: i * 0.3,
        frequency: 0.005 + i * 0.002,
        amplitude: 30 + i * 20,
        speed: 0.03 + i * 0.01,
        hue: this.baseHues[(i + 1) % this.baseHues.length]
      });
    }
  }

  private animate(): void {
    if (!this.ctx || !this.canvas) return;
    
    this.time += 0.02; // Slightly faster animation
    
    // Clear with semi-transparent black for trail effect
    this.ctx.fillStyle = 'rgba(5, 5, 16, 0.1)';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Draw multiple waveform patterns
    this.drawWaveform();
    this.drawSecondaryWaveforms();
    
    // Update and draw particles
    this.updateParticles();
    
    // Draw multiple center effects
    this.drawCenterPulse();
    this.drawSecondaryPulses();
    
    // Draw additional patterns
    this.drawGridPattern();
    this.drawCircularPatterns();
    
    this.animationFrameId = requestAnimationFrame(() => this.animate());
  }

  private drawWaveform(): void {
    if (!this.ctx) return;
    
    const width = this.canvas!.width;
    const height = this.canvas!.height;
    const centerY = height / 2;
    
    // Create gradient for waveform using theme colors
    const gradient = this.ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, this.themeColors[0]); // Violet
    gradient.addColorStop(0.5, this.themeColors[1]); // Pink
    gradient.addColorStop(1, this.themeColors[2]); // Cyan
    
    this.ctx.lineWidth = 3;
    this.ctx.strokeStyle = gradient;
    this.ctx.beginPath();
    
    const frequency = 0.02;
    const amplitude = height * 0.3;
    
    for (let x = 0; x < width; x += 2) {
      const y = centerY + 
        Math.sin(x * frequency + this.time) * amplitude * 0.5 +
        Math.sin(x * frequency * 2 + this.time * 1.3) * amplitude * 0.3 +
        Math.sin(x * frequency * 0.7 + this.time * 2) * amplitude * 0.2;
      
      if (x === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
    }
    
    this.ctx.stroke();
  }

  private drawSecondaryWaveforms(): void {
    if (!this.ctx) return;
    
    const width = this.canvas!.width;
    const height = this.canvas!.height;
    const centerY = height / 2;
    
    // Draw additional waveform layers with different properties
    this.ctx.lineWidth = 1;
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    
    for (let layer = 1; layer <= 4; layer++) {
      this.ctx.beginPath();
      for (let x = 0; x < width; x += 2) {
        const y = centerY + 
          Math.sin(x * (0.015 + layer * 0.002) + this.time * layer * 0.8) * (height * 0.15) * 0.4 +
          Math.sin(x * (0.02 + layer * 0.003) + this.time * layer * 1.2) * (height * 0.15) * 0.3;
        
        if (x === 0) {
          this.ctx.moveTo(x, y);
        } else {
          this.ctx.lineTo(x, y);
        }
      }
      this.ctx.stroke();
    }
  }

  private updateParticles(): void {
    if (!this.ctx) return;
    
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      
      // Update position with more dynamic movement
      p.x += p.speedX;
      p.y += p.speedY;
      
      // Add some circular motion for more interesting patterns
      const dx = p.x - (this.canvas!.width / 2);
      const dy = p.y - (this.canvas!.height / 2);
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance > 50) {
        p.speedX += (dx / distance) * 0.02;
        p.speedY += (dy / distance) * 0.02;
      }
      
      // Update life
      p.life--;
      
       // Reset particles that die or go off screen
       if (p.life <= 0 || 
           p.x < -10 || p.x > this.canvas!.width + 10 ||
           p.y < -10 || p.y > this.canvas!.height + 10) {
         this.particles.splice(i, 1);
         this.particles.push({
           x: Math.random() * this.canvas!.width,
           y: Math.random() * this.canvas!.height,
           size: Math.random() * 2 + 1,
           speedX: (Math.random() - 0.5) * 2.0,
           speedY: (Math.random() - 0.5) * 2.0,
           color: this.themeColors[Math.floor(Math.random() * this.themeColors.length)],
           life: Math.random() * 100 + 50,
           maxLife: 100
         });
         continue;
       }

      // Mouse interaction: Repel particles from mouse
      if (this.mouseX !== null && this.mouseY !== null) {
        const dx = p.x - this.mouseX;
        const dy = p.y - this.mouseY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const minDistance = 100;

        if (distance < minDistance) {
          const force = (minDistance - distance) / minDistance;
          p.speedX += (dx / distance) * force * 0.5;
          p.speedY += (dy / distance) * force * 0.5;
        }
      }
      
      // Draw particle with additive bloom effect
      this.ctx.globalCompositeOperation = 'lighter';
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fill();

      // Add a secondary larger, softer glow layer for bloom
      this.ctx.globalAlpha = 0.3;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.globalAlpha = 1.0;
      this.ctx.globalCompositeOperation = 'source-over';
    }
  }

  private drawCenterPulse(): void {
    if (!this.ctx) return;
    
    const width = this.canvas!.width;
    const height = this.canvas!.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const pulseSize = Math.sin(this.time * 3) * 50 + 100;
    
    // Create radial gradient for pulse
    const gradient = this.ctx.createRadialGradient(
      centerX, centerY, 0,
      centerX, centerY, pulseSize
    );
    
    gradient.addColorStop(0, 'rgba(255, 0, 255, 0.8)');
    gradient.addColorStop(0.5, 'rgba(0, 255, 255, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 0, 128, 0)');
    
    this.ctx.fillStyle = gradient;
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, pulseSize, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Add inner glow
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, pulseSize * 0.3, 0, Math.PI * 2);
    this.ctx.fill();
  }

  private drawSecondaryPulses(): void {
    if (!this.ctx) return;
    
    const width = this.canvas!.width;
    const height = this.canvas!.height;
    
    // Draw multiple smaller pulses at different positions
    for (let i = 0; i < 3; i++) {
      const pulseSize = Math.sin(this.time * 2 + i) * 30 + 60;
      const x = (width / 4) * (i + 1);
      const y = (height / 3) * 2;
      
      const gradient = this.ctx.createRadialGradient(
        x, y, 0,
        x, y, pulseSize
      );
      
      gradient.addColorStop(0, `rgba(${[255, 0, 255][i % 3]}, ${[0, 255, 255][i % 3]}, ${[0, 0, 128][i % 3]}, 0.6)`);
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
      
      this.ctx.fillStyle = gradient;
      this.ctx.beginPath();
      this.ctx.arc(x, y, pulseSize, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  private drawGridPattern(): void {
    if (!this.ctx) return;
    
    const width = this.canvas!.width;
    const height = this.canvas!.height;
    const gridSize = 40;
    
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    this.ctx.lineWidth = 1;
    
    // Draw vertical lines
    for (let x = 0; x < width; x += gridSize) {
      const alpha = Math.sin(this.time * 0.5 + x * 0.01) * 0.3 + 0.2;
      this.ctx.globalAlpha = alpha;
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, height);
      this.ctx.stroke();
    }
    
    // Draw horizontal lines
    for (let y = 0; y < height; y += gridSize) {
      const alpha = Math.cos(this.time * 0.5 + y * 0.01) * 0.3 + 0.2;
      this.ctx.globalAlpha = alpha;
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(width, y);
      this.ctx.stroke();
    }
    
    this.ctx.globalAlpha = 1;
  }

  private drawCircularPatterns(): void {
    if (!this.ctx) return;
    
    const width = this.canvas!.width;
    const height = this.canvas!.height;
    const centerX = width / 2;
    const centerY = height / 2;
    
    // Draw rotating circles
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    this.ctx.lineWidth = 1;
    
    for (let i = 0; i < 5; i++) {
      const radius = 100 + Math.sin(this.time * 0.5 + i) * 30;
      const rotation = this.time * 0.2 + i * (Math.PI / 2.5);
      
      this.ctx.beginPath();
      for (let angle = 0; angle < Math.PI * 2; angle += 0.2) {
        const x = centerX + Math.cos(angle + rotation) * radius;
        const y = centerY + Math.sin(angle + rotation) * radius;
        
        if (angle === 0) {
          this.ctx.moveTo(x, y);
        } else {
          this.ctx.lineTo(x, y);
        }
      }
      this.ctx.closePath();
      this.ctx.stroke();
    }
  }
}

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  color: string;
  life: number;
  maxLife: number;
}

interface Ribbon {
  y: number;
  phase: number;
  speed: number;
  amplitude: number;
  frequency: number;
  hue: number;
}

interface Spiral {
  centerX: number;
  centerY: number;
  arms: number;
  rotation: number;
  speed: number;
  hue: number;
}

interface Mandala {
  centerX: number;
  centerY: number;
  layers: number;
  rotation: number;
  speed: number;
  hue: number;
}

interface NeonWave {
  y: number;
  phase: number;
  frequency: number;
  amplitude: number;
  speed: number;
  hue: number;
}

class ParticleNetwork {
  constructor(width: number, height: number) {}
}
