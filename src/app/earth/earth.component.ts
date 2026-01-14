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
    const geometry = new THREE.SphereGeometry(4, 64, 64);
    const loader = new THREE.TextureLoader();

    // Load textures
    const dayTexture = loader.load('assets/world-map.svg');
    // Load bump and specular textures from world-bump.svg
    const bumpTexture = loader.load('assets/world-bump.svg');
    const specularTexture = loader.load('assets/world-bump.svg');

    const earthMaterial = new THREE.MeshPhongMaterial({
      map: dayTexture,
      bumpMap: bumpTexture,
      bumpScale: 0.3,
      specularMap: specularTexture,
      specular: new THREE.Color(0x333333),
      shininess: 20
    });

    this.earth = new THREE.Mesh(geometry, earthMaterial);
    this.earth.rotation.x = THREE.MathUtils.degToRad(23.5);
    this.scene.add(this.earth);

    // Add cloud layer
    const cloudGeometry = new THREE.SphereGeometry(4.05, 64, 64);
    const cloudTexture = loader.load('assets/clouds.svg');
    const cloudMaterial = new THREE.MeshPhongMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.4,
      depthWrite: false
    });
    const cloudMesh = new THREE.Mesh(cloudGeometry, cloudMaterial);
    this.scene.add(cloudMesh);

    // Add atmosphere glow
    const atmosphereGeometry = new THREE.SphereGeometry(4.2, 64, 64);
    const atmosphereMaterial = new THREE.MeshBasicMaterial({
      color: 0x93cfef,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.2
    });
    const atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
    this.scene.add(atmosphereMesh);

    // Store cloud mesh for rotation
    this.earth.userData['clouds'] = cloudMesh;

    console.log('Earth, clouds, and atmosphere added to scene');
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
      const clouds = this.earth.userData['clouds'] as THREE.Mesh;
      clouds.rotation.y += 0.001;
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
