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
  private headGroup!: THREE.Group;
  private animationId: number | null = null;
  private container: HTMLElement | null = null;
  private statusEl: HTMLDivElement | null = null;
  private debugCanvas: HTMLCanvasElement | null = null;
  private debugCtx: CanvasRenderingContext2D | null = null;
  private boundOnWindowResize = this.onWindowResize.bind(this);

  constructor(private faceTrackingService: FaceTrackingService) {}

  async ngOnInit() {
    // Initialize Three.js immediately so the canvas appears even if camera permission
    // or model loading is delayed. Start face tracking asynchronously.
    this.initThreeJS();

    // start loading models / video but don't block the UI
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
    // Camera setup (place camera inside the cube for interior view)
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.01, 1000);
    this.camera.position.set(0, 0, 2.6);

    // Scene setup
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111111);

    // Lighting
    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(5, 10, 2);
    this.scene.add(light);
    this.scene.add(new THREE.AmbientLight(0x404040, 0.7));

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0, 0);

    const wireMat = new THREE.LineBasicMaterial({ color: 0x6ff6ff, transparent: true, opacity: 0.8 });
    const fillMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.8, side: THREE.DoubleSide });

    // 1. Skull (Icosahedron for a techy look)
    const skullGeom = new THREE.IcosahedronGeometry(0.81, 2);
    const skullWire = new THREE.LineSegments(new THREE.WireframeGeometry(skullGeom), wireMat);
    skullWire.position.y = 0.25;
    this.headGroup.add(skullWire);
    
    // Inner skull blocker (to hide back lines)
    const skullMesh = new THREE.Mesh(skullGeom, fillMat);
    skullMesh.position.y = 0.25;
    skullMesh.scale.multiplyScalar(0.98); // slight inset
    this.headGroup.add(skullMesh);

    // 2. Jaw (Tapered Cylinder)
    // radiusTop, radiusBottom, height, radialSegments
    const jawGeom = new THREE.CylinderGeometry(0.69, 0.31, 0.81, 12, 4);
    // Rotate to have a point facing forward or flat side? 6 segments -> flat sides.
    const jawWire = new THREE.LineSegments(new THREE.WireframeGeometry(jawGeom), wireMat);
    jawWire.position.y = -0.56;
    this.headGroup.add(jawWire);

    // Inner jaw blocker
    const jawMesh = new THREE.Mesh(jawGeom, fillMat);
    jawMesh.position.y = -0.56;
    jawMesh.scale.multiplyScalar(0.98);
    this.headGroup.add(jawMesh);

    // 3. Eyes (Glowing strips)
    const eyeGeom = new THREE.PlaneGeometry(0.23, 0.08);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, side: THREE.DoubleSide });
    
    const leftEye = new THREE.Mesh(eyeGeom, eyeMat);
    leftEye.position.set(-0.28, 0.19, 0.73);
    leftEye.rotation.y = 0.25;
    this.headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeom, eyeMat);
    rightEye.position.set(0.28, 0.19, 0.73);
    rightEye.rotation.y = -0.25;
    this.headGroup.add(rightEye);

    this.scene.add(this.headGroup);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.container = document.getElementById('three-container') || document.body;
    // make container fill viewport and ensure canvas fills it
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

    // add a small status overlay to help debug face tracking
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
      this.statusEl.innerText = 'status: initializing';
      this.container.appendChild(this.statusEl);
    }

    // Attach video element to debug sidebar (if present) and find overlay canvas
    const videoWrapper = document.getElementById('video-wrapper');
    this.debugCanvas = document.getElementById('debug-canvas') as HTMLCanvasElement | null;
    if (videoWrapper && this.debugCanvas) {
      const vid = this.faceTrackingService.getVideoElement();
      vid.style.width = '100%';
      vid.style.height = 'auto';
      vid.style.display = 'block';
      // mirror for natural UX
      vid.style.transform = 'scaleX(-1)';
      // append video into wrapper (it may already be in DOM)
      if (!videoWrapper.contains(vid)) videoWrapper.appendChild(vid);

      this.debugCtx = this.debugCanvas.getContext('2d');
    }

    // Handle window resize
    window.addEventListener('resize', this.boundOnWindowResize);
  }

  onWindowResize() {
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // Helper: average point
  private avgPoint(points: { x: number; y: number }[]) {
    if (!points || points.length === 0) return { x: 0, y: 0 };
    const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
    return { x: sum.x / points.length, y: sum.y / points.length };
  }

  async animate() {
    // schedule next frame and keep id for cancelation
    this.animationId = requestAnimationFrame(this.animate.bind(this));

    // Face detection (landmarks) - map eye/nose relative offsets into rotations/parallax
    try {
      const video = this.faceTrackingService.getVideoElement();
      const detection = await this.faceTrackingService.detectFace() as FaceDetectionWithLandmarksAndExpressions | null;
      if (detection) {
        const videoW = video.videoWidth || video.width || 1;
        const videoH = video.videoHeight || video.height || 1;
        const clamp = (value: number) => Math.max(-1, Math.min(1, value));

        const detectionAny = detection as any;
        let nx = 0;
        let ny = 0;

        if (detectionAny.detection?.box) {
          const box = detectionAny.detection.box;
          const centerX = box.x + box.width / 2;
          const centerY = box.y + box.height / 2;
          nx = clamp(((centerX / videoW) - 0.5) * 2);
          ny = clamp(((centerY / videoH) - 0.5) * 2);
        }

        if (detectionAny.landmarks) {
          const leftEyePts = detectionAny.landmarks.getLeftEye?.() || detectionAny.leftEye || [];
          const rightEyePts = detectionAny.landmarks.getRightEye?.() || detectionAny.rightEye || [];
          const nosePts = detectionAny.landmarks.getNose?.() || detectionAny.nose || [];

          if (leftEyePts.length && rightEyePts.length && nosePts.length) {
            const left = this.avgPoint(leftEyePts);
            const right = this.avgPoint(rightEyePts);
            const nose = Array.isArray(nosePts) && nosePts.length ? nosePts[0] : { x: 0, y: 0 };
            const eyeMid = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
            const landmarkX = ((eyeMid.x - nose.x) / videoW) || 0;
            const landmarkY = ((eyeMid.y - nose.y) / videoH) || 0;
            const blend = detectionAny.detection?.box ? 0.5 : 0;
            nx = clamp(blend ? nx * blend + landmarkX * (1 - blend) : landmarkX);
            ny = clamp(blend ? ny * blend + landmarkY * (1 - blend) : landmarkY);
          }
        }

        // update status overlay
        if (this.statusEl) this.statusEl.innerText = `face: nx=${nx.toFixed(3)} ny=${ny.toFixed(3)}`;

        // draw debug overlays on canvas (box + landmarks)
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
          // mirror coordinates to match mirrored video
          ctx.translate(this.debugCanvas.width, 0);
          ctx.scale(-1, 1);
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'white';
          ctx.fillStyle = 'white';

          if (detectionAny.detection && detectionAny.detection.box) {
            const box = detectionAny.detection.box;
            ctx.strokeRect(box.x * scaleX, box.y * scaleY, box.width * scaleX, box.height * scaleY);
          }

          if (detectionAny.landmarks && detectionAny.landmarks.positions) {
            const pts = detectionAny.landmarks.positions as Array<any>;
            for (let i = 0; i < pts.length; i++) {
              const p = pts[i];
              ctx.beginPath();
              ctx.arc(p.x * scaleX, p.y * scaleY, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          ctx.restore();
        }

        // tune sensitivity to be visually noticeable
        const sensitivity = 1.5; // rotation multiplier (radians)
        const parallax = 0.2; // subtle positional offset

        const lerp = (a:number,b:number,t:number) => a + (b - a) * t;
        // Restricted to side movement only (yaw and x-position)
        const targetRotY = nx * sensitivity;

        this.headGroup.rotation.y = lerp(this.headGroup.rotation.y, targetRotY, 0.2);
        this.headGroup.position.x = lerp(this.headGroup.position.x, -nx * parallax, 0.18);
        this.camera.position.x = lerp(this.camera.position.x, -nx * parallax * 0.5, 0.08);
      } else {
        if (this.statusEl) this.statusEl.innerText = 'no face';
        // When no detection, maintain last known position/rotation (freeze)
      }
    } catch (e) {
      if (this.statusEl) this.statusEl.innerText = 'error';
    }

    // No autonomous z-rotation; the wireframe head only pivots when face tracking reports movement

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
