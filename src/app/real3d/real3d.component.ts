import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as THREE from 'three';
import { FaceTrackingService, FaceDetectionWithLandmarksAndExpressions } from '../services/face-tracking.service';

@Component({
  selector: 'app-real3d',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './real3d.component.html',
  styleUrls: ['./real3d.component.scss']
})
export class Real3DComponent implements OnInit, OnDestroy {
  private camera!: THREE.PerspectiveCamera;
  private scene!: THREE.Scene;
  private renderer!: THREE.WebGLRenderer;
  private animationId: number | null = null;
  private container: HTMLElement | null = null;
  private statusEl: HTMLDivElement | null = null;
  private debugCanvas: HTMLCanvasElement | null = null;
  private debugCtx: CanvasRenderingContext2D | null = null;
  private boundOnWindowResize = this.onWindowResize.bind(this);

  // Orbit camera state — dollhouse default: in front, slightly above, looking down ~45°
  private orbitRadius = 8.0;           // distance from room center
  private orbitAzimuth = Math.PI / 2;  // horizontal angle (0..2PI)
  private orbitElevation = Math.PI / 2.5; // ~72° from vertical = ~18° above horizontal looking down

  // Target values (where we want to be based on face tracking)
  private targetOrbitRadius = 8.0;
  private targetOrbitAzimuth = Math.PI / 2;
  private targetOrbitElevation = Math.PI / 2.5;

  // Smooth current values
  private currentOrbitRadius = 8.0;
  private currentOrbitAzimuth = Math.PI / 2;
  private currentOrbitElevation = Math.PI / 2.5;

  // Face tracking state
  private noFaceTimer: number = 0;
  private lastFaceTime: number = 0;
  private readonly AUTO_CENTER_DELAY = 2000; // ms before auto-centering

  constructor(private faceTrackingService: FaceTrackingService) {}

  async ngOnInit() {
    this.initThreeJS();

    this.faceTrackingService.loadModels()
      .then(() => {
        console.info('face models loaded');
        if (this.statusEl) this.statusEl.innerText = 'models loaded';
      })
      .catch((err) => {
        console.error('face models failed to load', err);
        if (this.statusEl) this.statusEl.innerText = 'models failed';
      });

    this.faceTrackingService.startVideo()
      .then(() => {
        console.info('video started');
        if (this.statusEl) this.statusEl.innerText = 'video started';
      })
      .catch((e) => {
        console.warn('startVideo failed or permission denied', e);
        if (this.statusEl) this.statusEl.innerText = 'video failed';
      });

    this.animate();
  }

  initThreeJS() {
    // Camera setup — outside the room, looking at the center
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 100);
    this.updateCameraFromOrbit();

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x444466); // Visible blue-grey background

    // Fog — disabled for debugging visibility
    // this.scene.fog = new THREE.Fog(0x444466, 20, 50);

    // Build the room and furniture
    this.buildRoom();
    this.buildFurniture();
    this.buildLighting();
    this.buildPlatform();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Linear tone mapping — ACES can crush Lambert materials to black
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = 1.8;

    this.container = document.getElementById('three-container') || document.body;
    if (this.container instanceof HTMLElement) {
      this.container.style.position = this.container.style.position || 'relative';
      this.container.style.width = '100%';
      this.container.style.height = '100vh';
    }
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    // Status overlay
    if (this.container instanceof HTMLElement) {
      this.statusEl = document.createElement('div');
      this.statusEl.style.position = 'absolute';
      this.statusEl.style.left = '8px';
      this.statusEl.style.top = '8px';
      this.statusEl.style.padding = '6px 8px';
      this.statusEl.style.background = 'rgba(0,0,0,0.45)';
      this.statusEl.style.color = 'white';
      this.statusEl.style.fontFamily = 'monospace';
      this.statusEl.style.fontSize = '12px';
      this.statusEl.style.zIndex = '1000';
      this.statusEl.style.borderRadius = '4px';
      this.statusEl.innerText = 'status: initializing';
      this.container.appendChild(this.statusEl);
    }

    // Debug sidebar setup
    const videoWrapper = document.getElementById('video-wrapper');
    this.debugCanvas = document.getElementById('debug-canvas') as HTMLCanvasElement | null;
    if (videoWrapper && this.debugCanvas) {
      const vid = this.faceTrackingService.getVideoElement();
      vid.style.width = '100%';
      vid.style.height = 'auto';
      vid.style.display = 'block';
      vid.style.transform = 'scaleX(-1)';
      if (!videoWrapper.contains(vid)) videoWrapper.appendChild(vid);
      this.debugCtx = this.debugCanvas.getContext('2d');
    }

    window.addEventListener('resize', this.boundOnWindowResize);
  }

  private updateCameraFromOrbit() {
    const r = this.currentOrbitRadius;
    const phi = this.currentOrbitElevation;
    const theta = this.currentOrbitAzimuth;

    this.camera.position.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
    this.camera.lookAt(0, 1.2, 0);
  }

  private buildRoom() {
    const roomSize = 7.5;
    const roomHeight = 3;

    // --- Floor ---
    const floorGeom = new THREE.PlaneGeometry(roomSize, roomSize);
    const floorMat = new THREE.MeshLambertMaterial({ color: 0xa67c52 });
    floorMat.polygonOffset = true;
    floorMat.polygonOffsetFactor = -1;
    floorMat.polygonOffsetUnits = -1;
    
    const floor = new THREE.Mesh(floorGeom, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Floor planks
    for (let i = -roomSize / 2 + 0.3; i < roomSize / 2; i += 0.6) {
      const plankMat = new THREE.MeshLambertMaterial({ color: 0x8b6239 });
      plankMat.polygonOffset = true;
      plankMat.polygonOffsetFactor = 4;
      plankMat.polygonOffsetUnits = 4;
      plankMat.depthWrite = false;
      
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.001, roomSize),
        plankMat
      );
      plank.position.set(i, 0.001, 0);
      plank.castShadow = false;
      plank.receiveShadow = false;
      this.scene.add(plank);
    }

    // --- Ceiling ---
    const ceilingGeom = new THREE.PlaneGeometry(roomSize, roomSize);
    const ceilingMat = new THREE.MeshLambertMaterial({ color: 0xf0ece4 });
    const ceiling = new THREE.Mesh(ceilingGeom, ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = roomHeight;
    ceiling.receiveShadow = true;
    this.scene.add(ceiling);

    // --- Walls (Lambert for nice shading) ---
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xf2efe9 });
    const accentWallMat = new THREE.MeshLambertMaterial({ color: 0x6b8f71 });
    const baseboardMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

    // Back wall (accent - with window)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomSize, roomHeight), accentWallMat);
    backWall.position.set(0, roomHeight / 2, -roomSize / 2);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

    // Left wall
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(roomSize, roomHeight), wallMat);
    leftWall.position.set(-roomSize / 2, roomHeight / 2, 0);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.receiveShadow = true;
    this.scene.add(leftWall);

    // Right wall
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(roomSize, roomHeight), wallMat);
    rightWall.position.set(roomSize / 2, roomHeight / 2, 0);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.receiveShadow = true;
    this.scene.add(rightWall);

    // NO FRONT WALL — removed so we can see inside from outside!

    // --- Baseboards ---
    const baseboardHeight = 0.12;
    const bbGeom = new THREE.BoxGeometry(roomSize, baseboardHeight, 0.05);
    const bbBack = new THREE.Mesh(bbGeom, baseboardMat);
    bbBack.position.set(0, baseboardHeight / 2, -roomSize / 2 + 0.025);
    this.scene.add(bbBack);
    const bbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, baseboardHeight, roomSize), baseboardMat);
    bbLeft.position.set(-roomSize / 2 + 0.025, baseboardHeight / 2, 0);
    this.scene.add(bbLeft);
    const bbRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, baseboardHeight, roomSize), baseboardMat);
    bbRight.position.set(roomSize / 2 - 0.025, baseboardHeight / 2, 0);
    this.scene.add(bbRight);

    // --- Outside view through window ---
    const skyMat = new THREE.MeshBasicMaterial({ color: 0x87ceeb });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), skyMat);
    sky.position.set(0, 2.5, -roomSize / 2 - 1);
    this.scene.add(sky);
    const groundMat = new THREE.MeshBasicMaterial({ color: 0x4a8a4a });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0.5, -roomSize / 2 - 1);
    this.scene.add(ground);

    // Window on back wall - increased size
    this.buildWindow(0, 1.8, -roomSize / 2 + 0.01, 2.8, 1.8);
    
    // Add window on right wall - properly rotated for side wall
    this.buildWindow(roomSize / 2 - 0.01, 1.8, 0, 1.6, 1.4, true);
  }

  private buildPlatform() {
    // Platform/base under the room (dollhouse feel)
    const platformGeom = new THREE.CylinderGeometry(5.5, 5.5, 0.15, 64);
    const platformMat = new THREE.MeshStandardMaterial({ 
      color: 0x3d3d3d, 
      roughness: 0.8,
      metalness: 0.2 
    });
    const platform = new THREE.Mesh(platformGeom, platformMat);
    platform.position.y = -0.075;
    platform.receiveShadow = true;
    platform.castShadow = true;
    this.scene.add(platform);

    // Inner rim (slightly smaller, lighter)
    const rimGeom = new THREE.TorusGeometry(5.2, 0.08, 16, 64);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.6 });
    const rim = new THREE.Mesh(rimGeom, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.05;
    this.scene.add(rim);
  }

  private buildWindow(x: number, y: number, z: number, width: number, height: number, isSideWall: boolean = false) {
    const frameMat = new THREE.MeshLambertMaterial({ color: 0xd4c5a9 }); // Warm wood frame instead of white
    const frameThickness = 0.06;

    if (isSideWall) {
      // Window placed on side wall (rotated 90 degrees)
      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, frameThickness, width + frameThickness), frameMat);
      topFrame.position.set(x, y + height / 2, z);
      this.scene.add(topFrame);

      const bottomFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, frameThickness, width + frameThickness), frameMat);
      bottomFrame.position.set(x, y - height / 2, z);
      this.scene.add(bottomFrame);

      const leftFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, frameThickness), frameMat);
      leftFrame.position.set(x, y, z - width / 2);
      this.scene.add(leftFrame);

      const rightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, frameThickness), frameMat);
      rightFrame.position.set(x, y, z + width / 2);
      this.scene.add(rightFrame);

      // Window glass for side wall
      const glassGeom = new THREE.PlaneGeometry(height, width - 0.05);
      const glassMat = new THREE.MeshLambertMaterial({
        color: 0xaaddff,
        transparent: true,
        opacity: 0.4,
      });
      const glass = new THREE.Mesh(glassGeom, glassMat);
      glass.rotation.y = Math.PI / 2;
      glass.position.set(x - 0.03, y, z);
      glass.renderOrder = 5;
      this.scene.add(glass);
    } else {
      // Normal window on back wall
      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(width + frameThickness, frameThickness, 0.08), frameMat);
      topFrame.position.set(x, y + height / 2, z);
      this.scene.add(topFrame);

      const bottomFrame = new THREE.Mesh(new THREE.BoxGeometry(width + frameThickness, frameThickness, 0.08), frameMat);
      bottomFrame.position.set(x, y - height / 2, z);
      this.scene.add(bottomFrame);

      const leftFrame = new THREE.Mesh(new THREE.BoxGeometry(frameThickness, height, 0.08), frameMat);
      leftFrame.position.set(x - width / 2, y, z);
      this.scene.add(leftFrame);

      const rightFrame = new THREE.Mesh(new THREE.BoxGeometry(frameThickness, height, 0.08), frameMat);
      rightFrame.position.set(x + width / 2, y, z);
      this.scene.add(rightFrame);

      // Window glass
      const glassGeom = new THREE.PlaneGeometry(width - 0.05, height - 0.05);
      const glassMat = new THREE.MeshLambertMaterial({
        color: 0xaaddff,
        transparent: true,
        opacity: 0.4,
      });
      const glass = new THREE.Mesh(glassGeom, glassMat);
      glass.position.set(x, y, z + 0.03);
      glass.renderOrder = 5;
      this.scene.add(glass);

      // Cross bars
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, 0.06), frameMat);
      hBar.position.set(x, y, z + 0.015);
      hBar.renderOrder = 6;
      this.scene.add(hBar);
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, height, 0.06), frameMat);
      vBar.position.set(x, y, z + 0.015);
      vBar.renderOrder = 6;
      this.scene.add(vBar);
    }
  }

  private buildFurniture() {
    // Increased furniture sizes for proper room scale
    this.buildSofa(-1.8, 0, -1.2, 2.4, 0.65, 1.05);
    this.buildBed(2.0, 0, -2.2, 1.8, 2.4);
    this.buildCoffeeTable(0, 0, 0.3, 1.3, 0.45);
    this.buildLamp(-2.2, 0, 1.5);
    this.buildCeilingLamp(0, 3, 0);
    this.buildRug(0, 0.01, 0, 2.5, 1.8);
    this.buildFlowers(0, 0.4, 0.3); // Placed on coffee table instead of floating
    // Removed flying pictures from back wall
    this.buildBookshelf(-2.5, 0, 0, 0.8, 1.8, 0.35);
  }

  private buildSofa(x: number, y: number, z: number, width: number, height: number, depth: number) {
    const sofaMat = new THREE.MeshLambertMaterial({ color: 0x6b8e8e });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x4a6b6b });

    const base = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.5, depth), sofaMat);
    base.position.set(x, y + height * 0.25, z);
    base.castShadow = true;
    this.scene.add(base);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.6, 0.15), sofaMat);
    backrest.position.set(x, y + height * 0.6, z - depth / 2 + 0.075);
    backrest.castShadow = true;
    backrest.renderOrder = 1;
    this.scene.add(backrest);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, height * 0.65, depth), darkMat);
    leftArm.position.set(x - width / 2 + 0.09, y + height * 0.33, z);
    leftArm.castShadow = true;
    leftArm.renderOrder = 3;
    darkMat.polygonOffset = true;
    darkMat.polygonOffsetFactor = 16;
    darkMat.polygonOffsetUnits = 16;
    this.scene.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, height * 0.65, depth), darkMat);
    rightArm.position.set(x + width / 2 - 0.09, y + height * 0.33, z);
    rightArm.castShadow = true;
    rightArm.renderOrder = 3;
    this.scene.add(rightArm);

    for (let i = -1; i <= 1; i += 2) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(width / 2.6, height * 0.12, depth * 0.65), sofaMat);
      cushion.position.set(x + i * width / 5.2, y + height * 0.55, z + 0.03);
      cushion.castShadow = false;
      cushion.renderOrder = 2;
      this.scene.add(cushion);
    }
  }

  private buildTV(x: number, y: number, z: number, width: number, height: number) {
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, height + 0.04, 0.06), frameMat);
    frame.position.set(x, y, z);
    frame.castShadow = true;
    this.scene.add(frame);

    const screenGeom = new THREE.PlaneGeometry(width - 0.04, height - 0.04);
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x2a4a6f });
    const screen = new THREE.Mesh(screenGeom, screenMat);
    screen.position.set(x, y, z - 0.031);
    this.scene.add(screen);

    const glowLight = new THREE.PointLight(0x4488ff, 1.5, 4);
    glowLight.position.set(x, y, z - 0.15);
    this.scene.add(glowLight);
  }

  private buildTVStand(x: number, y: number, z: number, width: number, height: number, depth: number) {
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), woodMat);
    stand.position.set(x, y, z);
    stand.castShadow = true;
    this.scene.add(stand);

    for (let i = 0; i < 2; i++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.03, depth - 0.05), woodMat);
      shelf.position.set(x, y - height / 3 + i * height / 3, z);
      this.scene.add(shelf);
    }

    const drawerMat = new THREE.MeshLambertMaterial({ color: 0x5a3a1e });
    for (let i = -1; i <= 1; i += 2) {
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(width / 2.5, height * 0.25, 0.02), drawerMat);
      drawer.position.set(x + i * width / 5, y, z + depth / 2 + 0.01);
      this.scene.add(drawer);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.02), new THREE.MeshLambertMaterial({ color: 0xc0c0c0 }));
      handle.position.set(x + i * width / 5, y, z + depth / 2 + 0.03);
      this.scene.add(handle);
    }
  }

  private buildBed(x: number, y: number, z: number, width: number, length: number) {
    const bedMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
    const mattressMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f0 });
    const blanketMat = new THREE.MeshLambertMaterial({ color: 0x7a5c3c });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(width, 0.35, length), bedMat);
    frame.position.set(x, y + 0.175, z);
    frame.castShadow = true;
    this.scene.add(frame);

    const headboard = new THREE.Mesh(new THREE.BoxGeometry(width, 1.0, 0.06), bedMat);
    headboard.position.set(x, y + 0.5, z - length / 2 + 0.03);
    headboard.castShadow = true;
    this.scene.add(headboard);

    const mattress = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.2, length - 0.2), mattressMat);
    mattress.position.set(x, y + 0.45, z);
    this.scene.add(mattress);

    const blanket = new THREE.Mesh(new THREE.BoxGeometry(width - 0.05, 0.06, length * 0.55), blanketMat);
    blanket.position.set(x, y + 0.54, z + length * 0.12);
    this.scene.add(blanket);

    const pillowMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let i = -1; i <= 1; i += 2) {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(width / 2.6, 0.1, 0.22), pillowMat);
      pillow.position.set(x + i * width / 5.2, y + 0.56, z - length / 2 + 0.32);
      this.scene.add(pillow);
    }
  }

  private buildCoffeeTable(x: number, y: number, z: number, width: number, height: number) {
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x8b6239 });

    const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, width * 0.55), woodMat);
    top.position.set(x, y + height, z);
    top.castShadow = true;
    this.scene.add(top);

    const legGeom = new THREE.BoxGeometry(0.04, height, 0.04);
    const positions = [
      [-width / 2 + 0.08, height / 2, -width * 0.275 + 0.04],
      [width / 2 - 0.08, height / 2, -width * 0.275 + 0.04],
      [-width / 2 + 0.08, height / 2, width * 0.275 - 0.04],
      [width / 2 - 0.08, height / 2, width * 0.275 - 0.04]
    ];
    positions.forEach(pos => {
      const leg = new THREE.Mesh(legGeom, woodMat);
      leg.position.set(x + pos[0], y + pos[1], z + pos[2]);
      leg.castShadow = true;
      this.scene.add(leg);
    });

    const cupMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.07, 12), cupMat);
    cup.position.set(x + 0.12, y + height + 0.035, z + 0.04);
    this.scene.add(cup);
  }

  private buildLamp(x: number, y: number, z: number) {
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x444444 });
    const shadeMat = new THREE.MeshLambertMaterial({ color: 0x9a7b4f }); // Warm beige instead of white - doesn't blend with wall

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.05, 16), metalMat);
    base.position.set(x, y + 0.025, z);
    base.castShadow = true;
    this.scene.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 8), metalMat);
    pole.position.set(x, y + 0.75, z);
    this.scene.add(pole);

    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.28, 16, 1, true), shadeMat);
    shade.position.set(x, y + 1.48, z);
    this.scene.add(shade);

    const bulb = new THREE.PointLight(0xffeebb, 3, 6);
    bulb.position.set(x, y + 1.35, z);
    this.scene.add(bulb);
  }

  private buildRug(x: number, y: number, z: number, width: number, depth: number) {
    const rugMat = new THREE.MeshLambertMaterial({ color: 0xa03030 });
    rugMat.polygonOffset = true;
    rugMat.polygonOffsetFactor = 8;
    rugMat.polygonOffsetUnits = 8;
    rugMat.depthWrite = false;
    
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(x, 0.003, z);
    rug.castShadow = false;
    rug.receiveShadow = false;
    this.scene.add(rug);

    const borderMat = new THREE.MeshLambertMaterial({ color: 0xc4a35a });
    borderMat.polygonOffset = true;
    borderMat.polygonOffsetFactor = 12;
    borderMat.polygonOffsetUnits = 12;
    borderMat.depthWrite = false;
    
    const border = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.2, depth - 0.2), borderMat);
    border.rotation.x = -Math.PI / 2;
    border.position.set(x, 0.004, z);
    border.castShadow = false;
    border.receiveShadow = false;
    this.scene.add(border);
  }

  private buildFlowers(x: number, y: number, z: number) {
    const vaseMat = new THREE.MeshLambertMaterial({ color: 0x4a6741 });
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.3, 12), vaseMat);
    vase.position.set(x, y + 0.15, z);
    this.scene.add(vase);

    const stemMat = new THREE.MeshLambertMaterial({ color: 0x228b22 });
    const flowerColors = [0xff69b4, 0xffd700, 0xff6347, 0xda70d6];
    const positions = [
      [-0.03, 0.35, 0.02],
      [0.02, 0.4, -0.01],
      [0.0, 0.38, 0.03],
      [-0.01, 0.42, 0.0]
    ];

    positions.forEach((pos, i) => {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 4), stemMat);
      stem.position.set(x + pos[0], y + pos[1], z + pos[2]);
      this.scene.add(stem);

      const flowerMat = new THREE.MeshLambertMaterial({ color: flowerColors[i] });
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), flowerMat);
      flower.position.set(x + pos[0], y + pos[1] + 0.1, z + pos[2]);
      this.scene.add(flower);
    });
  }

  private buildPictureFrame(x: number, y: number, z: number, width: number, height: number) {
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x8b6914 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, height + 0.06, 0.04), frameMat);
    frame.position.set(x, y, z);
    this.scene.add(frame);

    const canvasMat = new THREE.MeshLambertMaterial({ color: 0xf5f5dc });
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(width, height), canvasMat);
    canvas.position.set(x, y, z - 0.021);
    this.scene.add(canvas);

    const artMat = new THREE.MeshBasicMaterial({ color: 0x4a6741 });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.7, height * 0.5), artMat);
    art.position.set(x, y, z - 0.022);
    this.scene.add(art);
  }

  private buildCeilingLamp(x: number, y: number, z: number) {
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x444444 });
    const shadeMat = new THREE.MeshLambertMaterial({ color: 0xf5f5dc });

    // Ceiling plate
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 16), metalMat);
    plate.position.set(x, y - 0.015, z);
    this.scene.add(plate);

    // Lamp shade
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.25, 0.35, 20, 1, true), shadeMat);
    shade.position.set(x, y - 0.2, z);
    shade.castShadow = true;
    this.scene.add(shade);

    // Bottom diffuser
    const diffuser = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    diffuser.rotation.x = Math.PI / 2;
    diffuser.position.set(x, y - 0.38, z);
    this.scene.add(diffuser);
  }

  private buildBookshelf(x: number, y: number, z: number, width: number, height: number, depth: number) {
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x5c3a1e });

    const sideGeom = new THREE.BoxGeometry(0.04, height, depth);
    const leftSide = new THREE.Mesh(sideGeom, woodMat);
    leftSide.position.set(x - width / 2 + 0.02, y + height / 2, z);
    leftSide.castShadow = true;
    this.scene.add(leftSide);

    const rightSide = new THREE.Mesh(sideGeom, woodMat);
    rightSide.position.set(x + width / 2 - 0.02, y + height / 2, z);
    rightSide.castShadow = true;
    this.scene.add(rightSide);

    const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.02), woodMat);
    back.position.set(x, y + height / 2, z - depth / 2 + 0.01);
    this.scene.add(back);

    const shelfGeom = new THREE.BoxGeometry(width - 0.04, 0.03, depth - 0.02);
    for (let i = 0; i < 4; i++) {
      const shelf = new THREE.Mesh(shelfGeom, woodMat);
      shelf.position.set(x, y + 0.15 + i * (height / 4), z);
      this.scene.add(shelf);
    }

    const bookColors = [0x8b0000, 0x004d40, 0x1a237e, 0x4a6741, 0xd4af37];
    for (let shelf = 0; shelf < 4; shelf++) {
      for (let book = 0; book < 5; book++) {
        const bookHeight = 0.15 + Math.random() * 0.1;
        const bookWidth = 0.03 + Math.random() * 0.02;
        const bookMat = new THREE.MeshLambertMaterial({
          color: bookColors[Math.floor(Math.random() * bookColors.length)]
        });
        const bookMesh = new THREE.Mesh(new THREE.BoxGeometry(bookWidth, bookHeight, depth * 0.7), bookMat);
        bookMesh.position.set(
          x - width / 2 + 0.1 + book * 0.08,
          y + 0.15 + shelf * (height / 4) + bookHeight / 2 + 0.015,
          z
        );
        this.scene.add(bookMesh);
      }
    }
  }

  private buildLighting() {
    // Bright ambient so nothing is pitch black
    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(ambient);

    // Hemisphere light for natural sky/ground gradient
    const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x444444, 0.8);
    hemiLight.position.set(0, 10, 0);
    this.scene.add(hemiLight);

    // Main directional — sunlight-like, casting shadows (from above-back-right)
    const sunLight = new THREE.DirectionalLight(0xfff5e0, 2.5);
    sunLight.position.set(5, 10, 4);
    sunLight.target.position.set(0, 1, 0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 25;
    sunLight.shadow.camera.left = -8;
    sunLight.shadow.camera.right = 8;
    sunLight.shadow.camera.top = 8;
    sunLight.shadow.camera.bottom = -8;
    this.scene.add(sunLight);
    this.scene.add(sunLight.target);

    // FRONT FILL — critical: illuminates everything the camera sees
    const frontLight = new THREE.DirectionalLight(0xffffff, 1.5);
    frontLight.position.set(0, 4, 10);
    frontLight.target.position.set(0, 1, 0);
    this.scene.add(frontLight);
    this.scene.add(frontLight.target);

    // Window light (back)
    const windowLight = new THREE.DirectionalLight(0xaaccff, 0.8);
    windowLight.position.set(0, 3, -8);
    windowLight.target.position.set(0, 1, 0);
    this.scene.add(windowLight);
    this.scene.add(windowLight.target);

    // Center room light
    const centerLight = new THREE.PointLight(0xfff8f0, 1.2, 12);
    centerLight.position.set(0, 2.2, 0);
    this.scene.add(centerLight);

    // Corner accent (near bed)
    const cornerLight = new THREE.PointLight(0xffeebb, 0.8, 8);
    cornerLight.position.set(1.5, 1.8, -1.5);
    this.scene.add(cornerLight);

    // Floor bounce (subtle warm light from below)
    const bounceLight = new THREE.DirectionalLight(0xffeedd, 0.4);
    bounceLight.position.set(0, -2, 3);
    bounceLight.target.position.set(0, 1, 0);
    this.scene.add(bounceLight);
    this.scene.add(bounceLight.target);
  }

  onWindowResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  async animate() {
    this.animationId = requestAnimationFrame(this.animate.bind(this));

    try {
      const video = this.faceTrackingService.getVideoElement();
      const detection = await this.faceTrackingService.detectFace() as FaceDetectionWithLandmarksAndExpressions | null;
      
      if (detection) {
        this.lastFaceTime = performance.now();
        const videoW = video.videoWidth || video.width || 1;
        const videoH = video.videoHeight || video.height || 1;

        const pose = this.faceTrackingService.getHeadPose(detection, videoW, videoH);

        // Map face position to orbit
        // nx (-1..1): left/right face position -> orbit azimuth (camera moves around)
        // ny (-1..1): up/down face position -> orbit elevation
        // nz (0.3..3): face size (closer=farther zoom, bigger face = zoomed in)

        // Video is already horizontally mirrored, no extra inversion needed
        const faceX = pose.nx;
        const faceY = pose.ny;
        const depth = pose.nz;

        // Orbit azimuth: natural head movement range
        const azimuthRange = Math.PI * 0.4; // ±36 degrees from center (total 72°)
        const azimuthCenter = Math.PI / 2;   // looking at front (positive Z side, which is open)
        this.targetOrbitAzimuth = azimuthCenter + faceX * azimuthRange * 0.5;

        // Elevation: subtle vertical movement
        const elevMin = Math.PI / 3.5;  // ~51 degrees from top
        const elevMax = Math.PI / 2.2;  // ~82 degrees from top (total 31° movement)
        this.targetOrbitElevation = elevMin + (faceY + 1) * 0.5 * (elevMax - elevMin);
        // Clamp
        this.targetOrbitElevation = Math.max(elevMin, Math.min(elevMax, this.targetOrbitElevation));

        // Fixed camera distance - no zooming, locked orbit radius
        this.targetOrbitRadius = 4.0;

        // Also use yaw for additional azimuth shift (head turning amplifies orbit)
        const yawBoost = pose.yaw * 0.08;
        this.targetOrbitAzimuth += yawBoost;

        // Use pitch for elevation adjustment
        const pitchBoost = pose.pitch * 0.05;
        this.targetOrbitElevation += pitchBoost;

        if (this.statusEl) {
          this.statusEl.innerText = 
            `azm=${(this.currentOrbitAzimuth * 180 / Math.PI).toFixed(0)}° ` +
            `elev=${((Math.PI / 2 - this.currentOrbitElevation) * 180 / Math.PI).toFixed(0)}° ` +
            `r=${this.currentOrbitRadius.toFixed(1)} ` +
            `face nx=${pose.nx.toFixed(2)} ny=${pose.ny.toFixed(2)} nz=${pose.nz.toFixed(2)}`;
        }

        // Debug canvas drawing
        if (this.debugCanvas && this.debugCtx) {
          const intrinsicW = video.videoWidth || 320;
          const intrinsicH = video.videoHeight || 240;
          const displayW = video.clientWidth || intrinsicW;
          const displayH = video.clientHeight || intrinsicH;
          const scaleX = displayW / intrinsicW;
          const scaleY = displayH / intrinsicH;

          if (this.debugCanvas.width !== displayW || this.debugCanvas.height !== displayH) {
            this.debugCanvas.width = displayW;
            this.debugCanvas.height = displayH;
          }
          const ctx = this.debugCtx;
          ctx.clearRect(0, 0, this.debugCanvas.width, this.debugCanvas.height);
          ctx.save();
          ctx.translate(this.debugCanvas.width, 0);
          ctx.scale(-1, 1);
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#00ff00';
          ctx.fillStyle = '#00ff00';

          const detAny = detection as any;
          if (detAny.detection && detAny.detection.box) {
            const box = detAny.detection.box;
            ctx.strokeRect(box.x * scaleX, box.y * scaleY, box.width * scaleX, box.height * scaleY);
          }

          if (detAny.landmarks && detAny.landmarks.positions) {
            const pts = detAny.landmarks.positions as Array<any>;
            for (let i = 0; i < pts.length; i++) {
              const p = pts[i];
              ctx.beginPath();
              ctx.arc(p.x * scaleX, p.y * scaleY, 2, 0, Math.PI * 2);
              ctx.fill();
            }
            // Draw pose info
            ctx.font = '12px monospace';
            ctx.fillStyle = '#00ffff';
            ctx.fillText(`yaw:${pose.yaw.toFixed(2)} pitch:${pose.pitch.toFixed(2)}`, 10, 20);
            ctx.fillText(`depth:${pose.nz.toFixed(2)}`, 10, 35);
          }
          ctx.restore();
        }
      } else {
        // No face detected — check auto-center timer
        const now = performance.now();
        if (now - this.lastFaceTime > this.AUTO_CENTER_DELAY) {
          // Slowly return to default orbit
          const defaultAzimuth = Math.PI / 2;
          const defaultElevation = Math.PI / 2.5;
          const defaultRadius = 8.0;

          this.targetOrbitAzimuth = defaultAzimuth;
          this.targetOrbitElevation = defaultElevation;
          this.targetOrbitRadius = defaultRadius;

          if (this.statusEl) this.statusEl.innerText = 'no face — auto-centering';
        } else {
          if (this.statusEl) this.statusEl.innerText = 'no face';
        }
      }
    } catch (e) {
      if (this.statusEl) this.statusEl.innerText = 'error';
    }

    // Smooth interpolation (lerp) for orbit values
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const smoothSpeed = 0.06;

    this.currentOrbitAzimuth = lerp(this.currentOrbitAzimuth, this.targetOrbitAzimuth, smoothSpeed);
    this.currentOrbitElevation = lerp(this.currentOrbitElevation, this.targetOrbitElevation, smoothSpeed);
    this.currentOrbitRadius = lerp(this.currentOrbitRadius, this.targetOrbitRadius, smoothSpeed);

    // Update camera position from orbit
    this.updateCameraFromOrbit();

    this.renderer.render(this.scene, this.camera);
  }

  ngOnDestroy() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    window.removeEventListener('resize', this.boundOnWindowResize);
    if (this.renderer && this.renderer.domElement && this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
