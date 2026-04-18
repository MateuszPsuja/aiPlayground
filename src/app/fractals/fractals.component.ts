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
  private time: number = 0;
  private lastFrameTime: number = 0;
  private currentZoomScale: number = 1;
  private tempCanvas = document.createElement('canvas');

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

            if (this.animate) {
              requestAnimationFrame(() => this.triggerNextFrame());
            }
          };
        } else {
          console.error('Web workers are not supported in this environment');
        }

        // Initial render
        this.lastFrameTime = performance.now();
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
    const imgData = new ImageData(imageData as any, width, height);
    this.tempCanvas.width = width;
    this.tempCanvas.height = height;
    const tempCtx = this.tempCanvas.getContext('2d');
    if (tempCtx) {
      tempCtx.putImageData(imgData, 0, 0);
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.drawImage(
        this.tempCanvas,
        0, 0, width, height,
        0, 0, this.canvasRef.nativeElement.width, this.canvasRef.nativeElement.height
      );
    }
  }

  updateFractal() {
    if (this.isCalculating) return;
    this.isCalculating = true;
    const canvas = this.canvasRef.nativeElement;
    const dpr = window.devicePixelRatio || 1;

    // Use a lower resolution during animation to maintain high FPS
    const scale = this.animate ? 0.5 : 1;
    const targetWidth = Math.floor(canvas.width * scale);
    const targetHeight = Math.floor(canvas.height * scale);

    this.worker.postMessage({
      width: targetWidth,
      height: targetHeight,
      maxIterations: this.maxIterations,
      zoom: this.zoom * dpr * this.currentZoomScale,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
      fractalType: this.fractalType,
      juliaReal: this.juliaParams.real,
      juliaImag: this.juliaParams.imag,
      colorScheme: this.colorScheme,
      colorOffset: (this.time * 1440) % 360
    });
  }

  private triggerNextFrame() {
    if (!this.animate) return;

    const now = performance.now();
    const dt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;

    // time represents elapsed seconds since animation started
    this.time += dt;

    // For Julia sets, animate the Julia parameters
    if (this.fractalType === 'julia') {
      this.juliaParams.real = -0.7 + 0.1 * Math.sin(this.time / 2);
      this.juliaParams.imag = 0.27015 + 0.05 * Math.cos(this.time / 3);
    } else {
      // For Mandelbrot/Burning Ship, add a subtle zoom effect to make it "animate"
      // This creates a visual movement so the user sees something is happening.
      this.currentZoomScale = 1 + 0.05 * Math.sin(this.time);
    }

    this.updateFractal();
  }

  toggleAnimation() {
    this.animate = !this.animate;
    if (this.animate) {
      this.lastFrameTime = performance.now();
      this.currentZoomScale = 1; // Reset scale when starting animation
      this.updateFractal();
    } else {
      this.currentZoomScale = 1; // Reset scale when stopping animation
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

    this.offsetX -= dx / (this.zoom * this.currentZoomScale);
    this.offsetY -= dy / (this.zoom * this.currentZoomScale);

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
    const fractalX = (mouseX - rect.width / 2) / (this.zoom * this.currentZoomScale) + this.offsetX;
    const fractalY = (mouseY - rect.height / 2) / (this.zoom * this.currentZoomScale) + this.offsetY;

    // Zoom in or out
    if (e.deltaY < 0) {
      this.zoom *= zoomFactor;
    } else {
      this.zoom /= zoomFactor;
    }

    // Adjust offset to keep the point under the mouse fixed
    this.offsetX = fractalX - (mouseX - rect.width / 2) / (this.zoom * this.currentZoomScale);
    this.offsetY = fractalY - (mouseY - rect.height / 2) / (this.zoom * this.currentZoomScale);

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
