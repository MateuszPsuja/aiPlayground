import { Component, OnInit, OnDestroy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { SafeResourceUrl, DomSanitizer } from '@angular/platform-browser';
import { VisualizerService } from './visualizer.service';

@Component({
  selector: 'app-home',
  imports: [RouterModule, CommonModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  standalone: true
})
export class HomeComponent implements OnInit, OnDestroy {
  private animationFrameId: number | null = null;
  private particles: {element: SVGElement, x: number, y: number, phase1: number, phase2: number}[] = [];
  private visualizerService: VisualizerService;

  constructor(private sanitizer: DomSanitizer, private visualizer: VisualizerService) {
    this.visualizerService = visualizer;
  }

  ngOnInit(): void {
    // Create SVG filters dynamically
    this.createSVGFilters();

    // Add random movement to decorative elements
    this.addRandomMovement();

    // Add Perlin noise-like movement to particles
    this.setupPerlinParticles();

    // Start animation loop
    this.startAnimationLoop();
    
    // Start visualizer
    this.visualizerService.startVisualization();
  }

  ngOnDestroy(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.visualizerService.stopVisualization();
  }

  private createSVGFilters(): void {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    svg.style.top = "-9999px";

    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");

    // Create glow filter
    const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
    filter.setAttribute("id", "glow");
    filter.setAttribute("x", "-20%");
    filter.setAttribute("y", "-20%");
    filter.setAttribute("width", "140%");
    filter.setAttribute("height", "140%");

    const feGaussianBlur = document.createElementNS("http://www.w3.org/2000/svg", "feGaussianBlur");
    feGaussianBlur.setAttribute("stdDeviation", "3");
    feGaussianBlur.setAttribute("result", "blur");

    filter.appendChild(feGaussianBlur);
    defs.appendChild(filter);
    svg.appendChild(defs);

    document.body.appendChild(svg);
  }

  private addRandomMovement(): void {
    // Get small decorative elements
    const smallElements = document.querySelectorAll('.small-elements circle');
    const goldenRatio = 1.61803398875;

    // For each element, add a slightly different animation with golden ratio timing
    smallElements.forEach((element: Element, index: number) => {
      const phi = goldenRatio;
      const randomDelay = index * phi % 5; // Distribute delays using golden ratio
      const randomDuration = 15 + (index * phi * 3) % 15; // Varying durations

      // Create a more complex animation for each element
      const svgElement = element as SVGElement;
      const baseX = parseFloat(svgElement.getAttribute('cx') || '0');
      const baseY = parseFloat(svgElement.getAttribute('cy') || '0');

      // Define a unique animation for each element using SMIL animation
      const animateX = document.createElementNS("http://www.w3.org/2000/svg", "animate");
      animateX.setAttribute('attributeName', 'cx');
      animateX.setAttribute('values', `${baseX};${baseX+((index%3)*5-10)};${baseX}`);
      animateX.setAttribute('dur', `${randomDuration}s`);
      animateX.setAttribute('repeatCount', 'indefinite');
      animateX.setAttribute('calcMode', 'spline');
      animateX.setAttribute('keySplines', '0.42 0 0.58 1; 0.42 0 0.58 1');

      const animateY = document.createElementNS("http://www.w3.org/2000/svg", "animate");
      animateY.setAttribute('attributeName', 'cy');
      animateY.setAttribute('values', `${baseY};${baseY+(((index+1)%4)*7-10)};${baseY}`);
      animateY.setAttribute('dur', `${randomDuration * phi}s`); // Golden ratio timing
      animateY.setAttribute('repeatCount', 'indefinite');
      animateY.setAttribute('calcMode', 'spline');
      animateY.setAttribute('keySplines', '0.42 0 0.58 1; 0.42 0 0.58 1');

      svgElement.appendChild(animateX);
      svgElement.appendChild(animateY);
    });

    // Add mathematical variations to pattern animations
    const carpetPatterns = document.querySelectorAll('.carpet-svg pattern');
    carpetPatterns.forEach((pattern: Element, index: number) => {
      const phi = goldenRatio;
      // Add mathematical transformations with golden ratio
      const svgPattern = pattern as SVGElement;
      const randomRotate = Math.sin(index * phi) * 5;
      const randomScaleX = 0.95 + Math.sin(index * 0.7) * 0.05;
      const randomScaleY = 0.95 + Math.sin(index * 0.5 + 1) * 0.05;

      const currentTransform = svgPattern.getAttribute('patternTransform') || '';
      svgPattern.setAttribute('patternTransform',
        `${currentTransform} rotate(${randomRotate}) scale(${randomScaleX}, ${randomScaleY})`);
    });
  }

  private setupPerlinParticles(): void {
    const perlinParticles = document.querySelectorAll('.perlin-particle');

    perlinParticles.forEach((particle, index) => {
      const svgParticle = particle as SVGElement;
      const cx = parseFloat(svgParticle.getAttribute('cx') || '0');
      const cy = parseFloat(svgParticle.getAttribute('cy') || '0');

      // Create unique phase offsets for more organic motion
      const phase1 = index * 0.3;
      const phase2 = index * 0.7;

      this.particles.push({
        element: svgParticle,
        x: cx,
        y: cy,
        phase1: phase1,
        phase2: phase2
      });
    });
  }

  private startAnimationLoop(): void {
    // Animation constants - based on mathematical principles
    const goldenRatio = 1.61803398875;
    let time = 0;

    // Animation function using requestAnimationFrame
    const animate = () => {
      time += 0.002; // Slow time progression

      // Update each particle with pseudo-perlin noise movement
      this.particles.forEach(particle => {
        const noiseX = this.smoothNoise(time + particle.phase1, particle.phase2);
        const noiseY = this.smoothNoise(time + particle.phase2, particle.phase1);

        // Apply golden ratio influenced movement with sine/cosine
        const offsetX = Math.sin(time * goldenRatio + particle.phase1) * 20 + Math.cos(time * 0.5) * 15;
        const offsetY = Math.cos(time * goldenRatio + particle.phase2) * 20 + Math.sin(time * 0.5) * 15;

        // Combine noise and trigonometric functions for natural movement
        particle.element.setAttribute('cx', (particle.x + noiseX * 40 + offsetX).toString());
        particle.element.setAttribute('cy', (particle.y + noiseY * 40 + offsetY).toString());
      });

      this.animationFrameId = requestAnimationFrame(animate);
    };

    // Start the animation loop
    this.animationFrameId = requestAnimationFrame(animate);
  }

  // Smooth noise function for organic motion (simplified Perlin-like)
  private smoothNoise(x: number, y: number): number {
    // Create smooth transitions between random values
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const x1 = x0 + 1;
    const y1 = y0 + 1;

    // Interpolation weights (fade function for smoother transition)
    const sx = this.fade(x - x0);
    const sy = this.fade(y - y0);

    // Generate pseudo-random values at grid points
    const n00 = this.randomValue(x0, y0);
    const n10 = this.randomValue(x1, y0);
    const n01 = this.randomValue(x0, y1);
    const n11 = this.randomValue(x1, y1);

    // Bilinear interpolation
    const nx0 = this.lerp(n00, n10, sx);
    const nx1 = this.lerp(n01, n11, sx);
    const nxy = this.lerp(nx0, nx1, sy);

    return nxy;
  }

  // Smooth fade function (ease curve) - 6t^5-15t^4+10t^3
  private fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  // Linear interpolation
  private lerp(a: number, b: number, t: number): number {
    return a + t * (b - a);
  }

  // Deterministic pseudo-random function
  private randomValue(x: number, y: number): number {
    // Combine values with prime numbers for better distribution
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return n - Math.floor(n);
  }
}
