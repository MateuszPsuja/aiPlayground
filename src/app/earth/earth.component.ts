import { Component, ElementRef, OnDestroy, AfterViewInit, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

@Component({
  selector: 'app-earth',
  templateUrl: './earth.component.html',
  styleUrls: ['./earth.component.scss'],
  standalone: true,
  imports: [CommonModule]
})
export class EarthComponent implements AfterViewInit, OnDestroy {
  @ViewChild('earthCanvas') private canvasRef!: ElementRef;

  title = 'Earth Visualization';

  // Three.js properties
  private camera!: THREE.PerspectiveCamera;
  private scene!: THREE.Scene;
  private renderer!: THREE.WebGLRenderer;
  private earth!: THREE.Mesh;
  private controls!: OrbitControls;
  private animationId: number = 0;
  private isRotating: boolean = true;

  constructor() {}

  ngAfterViewInit(): void {
    // Ensure the canvas is ready
    setTimeout(() => {
      this.initThreeJs();
      this.createEarth();
      this.addLights();
      this.animate();
      console.log('Earth visualization initialized');
    }, 100);
  }

  @HostListener('window:resize')
  onResize(): void {
    if (!this.renderer || !this.camera) return;

    const width = this.getCanvasWidth();
    const height = this.getCanvasHeight();

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private getCanvasWidth(): number {
    return this.canvasRef.nativeElement.clientWidth || 800;
  }

  private getCanvasHeight(): number {
    return this.canvasRef.nativeElement.clientHeight || 600;
  }

  private initThreeJs(): void {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x121212);

    // Camera
    const width = this.getCanvasWidth();
    const height = this.getCanvasHeight();
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);

    // Position camera farther back to see the Earth
    this.camera.position.z = 10;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasRef.nativeElement,
      antialias: true
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(window.devicePixelRatio);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.rotateSpeed = 0.5;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 20;
  }

  private createEarth(): void {
    const geometry = new THREE.SphereGeometry(4, 32, 32);

    // Create a simple Earth texture with continents
    const texture = this.createSimpleContinentsTexture();

    const material = new THREE.MeshPhongMaterial({
      map: texture,
      shininess: 5
    });

    this.earth = new THREE.Mesh(geometry, material);
    this.earth.rotation.x = THREE.MathUtils.degToRad(23.5); // Earth's axial tilt
    this.scene.add(this.earth);

    console.log('Earth added to scene');
  }

  private createSimpleContinentsTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Fill ocean background
    ctx.fillStyle = '#0066AA';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw continents with more detailed shapes
    ctx.fillStyle = '#33AA33';

    // North America
    ctx.beginPath();
    ctx.moveTo(220, 140);  // Alaska
    ctx.lineTo(250, 130);
    ctx.lineTo(280, 150);
    ctx.lineTo(310, 135);  // Canada north coast
    ctx.lineTo(350, 140);
    ctx.lineTo(360, 155);
    ctx.lineTo(390, 160);  // East coast starting
    ctx.lineTo(380, 190);
    ctx.lineTo(390, 210);
    ctx.lineTo(380, 230);  // Florida
    ctx.lineTo(365, 220);
    ctx.lineTo(345, 235);  // Gulf of Mexico
    ctx.lineTo(330, 235);
    ctx.lineTo(315, 250);  // Central America
    ctx.lineTo(270, 260);
    ctx.lineTo(250, 240);  // West coast
    ctx.lineTo(220, 180);
    ctx.lineTo(220, 140);
    ctx.fill();

    // South America
    ctx.beginPath();
    ctx.moveTo(315, 270);
    ctx.lineTo(330, 280);  // North coast
    ctx.lineTo(350, 290);  // East bulge (Brazil)
    ctx.lineTo(340, 350);
    ctx.lineTo(320, 390);  // Southern tip
    ctx.lineTo(300, 370);
    ctx.lineTo(290, 320);  // West coast
    ctx.lineTo(295, 280);
    ctx.lineTo(315, 270);
    ctx.fill();

    // Europe
    ctx.beginPath();
    ctx.moveTo(490, 150);  // Scandinavia
    ctx.lineTo(520, 145);
    ctx.lineTo(535, 155);
    ctx.lineTo(550, 170);  // Eastern Europe
    ctx.lineTo(540, 190);
    ctx.lineTo(520, 190);  // Mediterranean
    ctx.lineTo(510, 195);
    ctx.lineTo(495, 185);  // Iberian Peninsula
    ctx.lineTo(480, 180);
    ctx.lineTo(490, 150);
    ctx.fill();

    // Africa
    ctx.beginPath();
    ctx.moveTo(510, 200);  // North Africa
    ctx.lineTo(550, 205);
    ctx.lineTo(580, 230);  // Horn of Africa
    ctx.lineTo(570, 280);
    ctx.lineTo(540, 340);  // Southern Africa
    ctx.lineTo(520, 335);
    ctx.lineTo(490, 280);  // West Africa bulge
    ctx.lineTo(480, 240);
    ctx.lineTo(495, 210);
    ctx.lineTo(510, 200);
    ctx.fill();

    // Asia
    ctx.beginPath();
    ctx.moveTo(550, 170);  // Connect to Europe
    ctx.lineTo(590, 150);  // Russia
    ctx.lineTo(650, 140);
    ctx.lineTo(700, 150);
    ctx.lineTo(750, 180);  // East Asia
    ctx.lineTo(770, 200);
    ctx.lineTo(750, 240);  // Southeast Asia
    ctx.lineTo(730, 260);
    ctx.lineTo(710, 255);
    ctx.lineTo(690, 230);  // India
    ctx.lineTo(650, 220);
    ctx.lineTo(620, 210);  // Middle East
    ctx.lineTo(580, 190);
    ctx.lineTo(550, 170);
    ctx.fill();

    // India subcontinent (more distinct)
    ctx.fillStyle = '#45B649';
    ctx.beginPath();
    ctx.moveTo(655, 220);
    ctx.lineTo(690, 210);
    ctx.lineTo(700, 230);
    ctx.lineTo(690, 245);
    ctx.lineTo(670, 250);
    ctx.lineTo(655, 230);
    ctx.fill();

    // Southeast Asian peninsula
    ctx.fillStyle = '#3DB054';
    ctx.beginPath();
    ctx.moveTo(710, 230);
    ctx.lineTo(730, 240);
    ctx.lineTo(740, 260);
    ctx.lineTo(720, 275);
    ctx.lineTo(710, 260);
    ctx.lineTo(710, 230);
    ctx.fill();

    // Japan
    ctx.fillStyle = '#3DB054';
    ctx.beginPath();
    ctx.moveTo(780, 190);
    ctx.lineTo(790, 200);
    ctx.lineTo(785, 220);
    ctx.lineTo(775, 210);
    ctx.fill();

    // Australia
    ctx.fillStyle = '#C19A6B'; // More arid/desert color
    ctx.beginPath();
    ctx.moveTo(780, 320);
    ctx.lineTo(820, 310);
    ctx.lineTo(840, 330);
    ctx.lineTo(830, 365);
    ctx.lineTo(800, 380);
    ctx.lineTo(770, 365);
    ctx.lineTo(770, 335);
    ctx.lineTo(780, 320);
    ctx.fill();

    // Antarctica
    ctx.fillStyle = '#FFFFFF'; // White for ice
    ctx.beginPath();
    ctx.arc(512, 450, 80, 0, Math.PI * 2);
    ctx.fill();

    // Add some terrain variety - mountains
    ctx.fillStyle = '#6B8E23'; // Darker green for forests
    this.addMountainRange(ctx, 250, 170, 60, 20, '#A0522D'); // Rocky mountains
    this.addMountainRange(ctx, 600, 180, 80, 15, '#A0522D'); // Himalayas
    this.addMountainRange(ctx, 530, 270, 50, 10, '#A0522D'); // African mountains

    // Forests
    this.addForestPatches(ctx, 300, 160, 40, 30);
    this.addForestPatches(ctx, 520, 160, 30, 20);
    this.addForestPatches(ctx, 320, 320, 25, 25);
    this.addForestPatches(ctx, 700, 180, 35, 15);

    // Deserts
    this.addDesertPatches(ctx, 510, 230, 40, 30);
    this.addDesertPatches(ctx, 800, 340, 25, 25);
    this.addDesertPatches(ctx, 270, 200, 30, 20);

    // Add some grid lines for reference
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 0.5;
    ctx.globalAlpha = 0.2;

    // Longitude lines
    for (let i = 0; i < canvas.width; i += canvas.width / 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
      ctx.stroke();
    }

    // Latitude lines
    for (let i = 0; i < canvas.height; i += canvas.height / 12) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(canvas.width, i);
      ctx.stroke();
    }

    // Equator (highlighted)
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();

    return new THREE.CanvasTexture(canvas);
  }

  private addMountainRange(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string): void {
    ctx.fillStyle = color;
    for (let i = 0; i < width; i += 5) {
      const peakHeight = height * (0.7 + Math.random() * 0.3);
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i + 3, y - peakHeight);
      ctx.lineTo(x + i + 5, y);
      ctx.fill();
    }
  }

  private addForestPatches(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): void {
    ctx.fillStyle = '#2E8B57'; // Sea green for forests
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 20; i++) {
      const dx = x + Math.random() * width - width/2;
      const dy = y + Math.random() * height - height/2;
      const radius = 2 + Math.random() * 5;
      ctx.beginPath();
      ctx.arc(dx, dy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  private addDesertPatches(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): void {
    ctx.fillStyle = '#DAA520'; // Goldenrod for deserts
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 15; i++) {
      const dx = x + Math.random() * width - width/2;
      const dy = y + Math.random() * height - height/2;
      const radius = 3 + Math.random() * 7;
      ctx.beginPath();
      ctx.arc(dx, dy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  private addLights(): void {
    // Add ambient light for base illumination
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);

    // Add directional light for shadows and highlights
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 3, 5);
    this.scene.add(directionalLight);

    console.log('Lights added to scene');
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());

    if (this.isRotating) {
      this.earth.rotation.y += 0.002;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  toggleRotation(): void {
    this.isRotating = !this.isRotating;
  }

  resetView(): void {
    this.camera.position.set(0, 0, 10);
    this.camera.lookAt(0, 0, 0);
    this.controls.reset();
  }

  ngOnDestroy(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }

    // Dispose resources
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        if (object.material instanceof THREE.Material) {
          object.material.dispose();
        } else if (Array.isArray(object.material)) {
          object.material.forEach(material => material.dispose());
        }
      }
    });

    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}
