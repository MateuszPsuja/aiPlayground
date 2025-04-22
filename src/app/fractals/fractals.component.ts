import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, HostListener, NgZone } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-fractals',
  imports: [RouterModule, FormsModule, CommonModule],
  templateUrl: './fractals.component.html',
  styleUrls: ['./fractals.component.scss'],
  standalone: true,
})
export class FractalsComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private worker!: Worker;
  private isCalculating = false;
  private lastRenderTime = 0;

  // Fractal settings
  public maxIterations: number = 150;
  public zoom: number = 300;
  public offsetX: number = 0;
  public offsetY: number = 0;
  public fractalType: string = 'mandelbrot';
  public colorScheme: string = 'rainbow';
  public animate: boolean = false;
  public juliaParams = {
    real: -0.7,
    imag: 0.27015
  };

  // Mouse interaction
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private animationId: number = 0;
  private time: number = 0;

  constructor(private ngZone: NgZone) {}

  ngAfterViewInit() {
    const canvas = this.canvasRef.nativeElement;
    this.setupCanvas();

    const context = canvas.getContext('2d');
    if (context) {
      this.ctx = context;

      // Setup mouse events for panning
      canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
      canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
      canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
      canvas.addEventListener('wheel', this.handleMouseWheel.bind(this), { passive: false });

      // Initialize Web Worker
      this.ngZone.runOutsideAngular(() => {
        if (typeof Worker !== 'undefined') {
          this.worker = new Worker(new URL('./fractal.worker', import.meta.url), { type: 'module' });
          this.worker.onmessage = ({ data }) => {
            this.updateCanvas(data.imageData, data.width, data.height);
            this.isCalculating = false;

            // Continue animation if enabled
            if (this.animate) {
              requestAnimationFrame(() => this.animateAndRender());
            }
          };
        } else {
          console.error('Web workers are not supported in this environment');
        }

        // Initial render
        this.updateFractal();
      });
    }
  }

  @HostListener('window:resize')
  setupCanvas() {
    const canvas = this.canvasRef.nativeElement;
    const dpr = window.devicePixelRatio || 1;

    // Account for header height (60px)
    const headerHeight = 60;
    const availableHeight = window.innerHeight - headerHeight;

    // Set canvas logical size (internal resolution)
    canvas.width = window.innerWidth * dpr;
    canvas.height = availableHeight * dpr;

    // Set display size (CSS)
    canvas.style.width = '100%';
    canvas.style.height = `${availableHeight}px`;

    // Position the canvas below the header
    const container = canvas.parentElement;
    if (container) {
      container.style.position = 'absolute';
      container.style.top = `${headerHeight}px`;
      container.style.left = '0';
      container.style.width = '100%';
      container.style.height = `${availableHeight}px`;
    }
  }

  updateCanvas(imageData: Uint8ClampedArray, width: number, height: number) {
    // Create ImageData object with the exact dimensions from the worker
    const imgData = new ImageData(imageData, width, height);
    const dpr = window.devicePixelRatio || 1;
    this.ctx.putImageData(imgData, 0, 0);
    console.log(`imageData width: ${width * dpr}, height: ${height * dpr}`);
  }

  updateFractal() {
    // Allow new updates when animating, even if a previous calculation is still in progress.
    if (this.isCalculating && !this.animate) return;
    this.isCalculating = true;
    const canvas = this.canvasRef.nativeElement;
    const dpr = window.devicePixelRatio || 1;

    this.worker.postMessage({
      width: canvas.width,
      height: canvas.height,
      maxIterations: this.maxIterations,
      zoom: this.zoom * dpr,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
      fractalType: this.fractalType,
      juliaReal: this.juliaParams.real,
      juliaImag: this.juliaParams.imag,
      colorScheme: this.colorScheme,
      colorOffset: this.time * 50
    });
  }

  animateAndRender() {
    if (!this.animate) return;

    const now = performance.now();
    // Limit to 30fps
    if (now - this.lastRenderTime < 33) {
      this.animationId = requestAnimationFrame(() => this.animateAndRender());
      return;
    }

    this.lastRenderTime = now;

    this.time += 0.02;

    // For Julia sets, animate the Julia parameters
    if (this.fractalType === 'julia' && this.animate) {
      this.juliaParams.real = -0.7 + 0.1 * Math.sin(this.time / 2);
      this.juliaParams.imag = 0.27015 + 0.05 * Math.cos(this.time / 3);
    }

    this.updateFractal();
  }

  // Add toggleAnimation method
  toggleAnimation() {
    this.animate = !this.animate;
    if (this.animate) {
      this.animateAndRender();
    }
  }

  // Mouse event handlers
  handleMouseDown(e: MouseEvent) {
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    e.preventDefault();
  }

  handleMouseMove(e: MouseEvent) {
    if (!this.isDragging) return;

    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;

    this.offsetX -= dx / this.zoom;
    this.offsetY -= dy / this.zoom;

    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    this.updateFractal();
    e.preventDefault();
  }

  handleMouseUp(e: MouseEvent) {
    this.isDragging = false;
    e.preventDefault();
  }

  handleMouseWheel(e: WheelEvent) {
    const zoomFactor = 1.1;

    // Get mouse position relative to canvas
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Convert to fractal coordinates
    const fractalX = (mouseX - rect.width / 2) / this.zoom + this.offsetX;
    const fractalY = (mouseY - rect.height / 2) / this.zoom + this.offsetY;

    // Zoom in or out
    if (e.deltaY < 0) {
      this.zoom *= zoomFactor;
    } else {
      this.zoom /= zoomFactor;
    }

    // Adjust offset to keep the point under the mouse fixed
    this.offsetX = fractalX - (mouseX - rect.width / 2) / this.zoom;
    this.offsetY = fractalY - (mouseY - rect.height / 2) / this.zoom;

    this.updateFractal();
    e.preventDefault();
  }

  resetView() {
    this.zoom = 300;
    if (this.fractalType === 'mandelbrot') {
      this.offsetX = -2.5;
      this.offsetY = -1;
    } else if (this.fractalType === 'julia') {
      this.juliaParams.real = -0.7;
      this.juliaParams.imag = 0.27015;
    } else {
      this.offsetX = 0;
      this.offsetY = 0;
    }
    this.updateFractal();
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.animationId);
    if (this.worker) {
      this.worker.terminate();
    }

    // Remove event listeners
    const canvas = this.canvasRef?.nativeElement;
    if (canvas) {
      canvas.removeEventListener('mousedown', this.handleMouseDown.bind(this));
      canvas.removeEventListener('mousemove', this.handleMouseMove.bind(this));
      canvas.removeEventListener('mouseup', this.handleMouseUp.bind(this));
      canvas.removeEventListener('wheel', this.handleMouseWheel.bind(this));
    }
  }
}
