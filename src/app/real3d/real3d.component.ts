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
  private cube!: THREE.Mesh;
  private innerGroup!: THREE.Group;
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
    this.camera.position.set(0, 0, 0.12);

    // Scene setup
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111111);

    // Lighting
    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(5, 10, 2);
    this.scene.add(light);
    this.scene.add(new THREE.AmbientLight(0x404040, 0.7));

    // Outer cube (render inside faces so camera can be placed inside the box)
    const geometry = new THREE.BoxGeometry(2, 2, 2);
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, opacity: 0.95, transparent: true, side: THREE.BackSide, emissive: 0xffffff, emissiveIntensity: 0.15 });
    this.cube = new THREE.Mesh(geometry, material);

    // Inner group containing boxes that spell "TEST"; we'll place it forward inside the cube
    this.innerGroup = new THREE.Group();

    // Helper: create a block (small wireframe box)
    const blockGeom = new THREE.BoxGeometry(0.18, 0.18, 0.06);
    const blockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, wireframe: true, emissive: 0xffffff, emissiveIntensity: 0.08 });

    // 5x5 pixel font patterns for letters
    const patterns: Record<string, number[][]> = {
      T: [
        [1,1,1,1,1],
        [0,0,1,0,0],
        [0,0,1,0,0],
        [0,0,1,0,0],
        [0,0,1,0,0]
      ],
      E: [
        [1,1,1,1,1],
        [1,0,0,0,0],
        [1,1,1,1,0],
        [1,0,0,0,0],
        [1,1,1,1,1]
      ],
      S: [
        [0,1,1,1,1],
        [1,0,0,0,0],
        [0,1,1,1,0],
        [0,0,0,0,1],
        [1,1,1,1,0]
      ]
    };

    // Create a letter group from pattern with horizontal offset
    const makeLetter = (ch: string, offsetX: number) => {
      const pat = patterns[ch];
      const g = new THREE.Group();
      if (!pat) return g;
      const rows = pat.length;
      const cols = pat[0].length;
      const startX = -((cols - 1) * 0.2) / 2;
      const startY = ((rows - 1) * 0.2) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (pat[r][c]) {
            const b = new THREE.Mesh(blockGeom, blockMat);
            b.position.set(startX + c * 0.2 + offsetX, startY - r * 0.2, 0);
            g.add(b);
          }
        }
      }
      return g;
    };

    // Build "T E S T" with spacing
    const spacing = 1.05; // approximate spacing between letters
    const letters = ['T','E','S','T'];
    letters.forEach((ch, i) => {
      const lg = makeLetter(ch, (i - (letters.length-1)/2) * spacing);
      this.innerGroup.add(lg);
    });

    // put the inner group slightly forward inside the cube so camera (near front) sees it
    this.innerGroup.position.set(0, 0, 0.6);

    // make the inner group a child of the cube so rotations are relative
    this.cube.add(this.innerGroup);
    this.scene.add(this.cube);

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
      const detection = await this.faceTrackingService.detectFace() as FaceDetectionWithLandmarksAndExpressions | null;
      if (detection) {
        // compute normalized dx/dy in [-1,1] using landmarks if available, otherwise use detection box center
        let nx = 0, ny = 0; // normalized offsets

        if (detection.landmarks) {
          const leftEyePts = (detection.landmarks as any).getLeftEye?.() || (detection as any).leftEye || [];
          const rightEyePts = (detection.landmarks as any).getRightEye?.() || (detection as any).rightEye || [];
          const nosePts = (detection.landmarks as any).getNose?.() || (detection as any).nose || [];

          if (leftEyePts.length && rightEyePts.length && nosePts.length) {
            const left = this.avgPoint(leftEyePts);
            const right = this.avgPoint(rightEyePts);
            const nose = Array.isArray(nosePts) && nosePts.length ? nosePts[0] : { x: 0, y: 0 };
            const eyeMid = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
            // normalize relative to video size if available (face-api coords are in pixels)
            const vw = (this.faceTrackingService as any).video?.videoWidth || ((this.faceTrackingService as any).video?.width || 1);
            const vh = (this.faceTrackingService as any).video?.videoHeight || ((this.faceTrackingService as any).video?.height || 1);
            nx = ((eyeMid.x - nose.x) / vw) || 0;
            ny = ((eyeMid.y - nose.y) / vh) || 0;
          }
        }

        // fallback to detection box center if normalized values are zero
        if (nx === 0 && ny === 0 && (detection as any).detection && (detection as any).detection.box) {
          const box = (detection as any).detection.box;
          const vw = (this.faceTrackingService as any).video?.videoWidth || ((this.faceTrackingService as any).video?.width || 1);
          const vh = (this.faceTrackingService as any).video?.videoHeight || ((this.faceTrackingService as any).video?.height || 1);
          const cx = box.x + box.width / 2;
          const cy = box.y + box.height / 2;
          nx = ((cx - vw / 2) / (vw / 2)) || 0;
          ny = ((cy - vh / 2) / (vh / 2)) || 0;
        }

        // update status overlay
        if (this.statusEl) this.statusEl.innerText = `face: nx=${nx.toFixed(3)} ny=${ny.toFixed(3)}`;

        // draw debug overlays on canvas (box + landmarks)
        if (this.debugCanvas && this.debugCtx) {
          const video = this.faceTrackingService.getVideoElement();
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

          if ((detection as any).detection && (detection as any).detection.box) {
            const box = (detection as any).detection.box;
            ctx.strokeRect(box.x * scaleX, box.y * scaleY, box.width * scaleX, box.height * scaleY);
          }

          if ((detection as any).landmarks && (detection as any).landmarks.positions) {
            const pts = (detection as any).landmarks.positions as Array<any>;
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
        const sensitivity = 0.8; // rotation multiplier (radians)
        const parallax = 0.35; // inner objects parallax

        const lerp = (a:number,b:number,t:number) => a + (b - a) * t;
        const targetRotX = -ny * sensitivity; // invert Y so looking up tilts down
        const targetRotY = nx * sensitivity;

        this.cube.rotation.x = lerp(this.cube.rotation.x, targetRotX, 0.2);
        this.cube.rotation.y = lerp(this.cube.rotation.y, targetRotY, 0.2);

        this.innerGroup.position.x = lerp(this.innerGroup.position.x, -nx * parallax, 0.18);
        this.innerGroup.position.y = lerp(this.innerGroup.position.y, -ny * parallax, 0.18);

        this.camera.position.x = lerp(this.camera.position.x, -nx * parallax * 0.6, 0.08);
        this.camera.position.y = lerp(this.camera.position.y, ny * parallax * 0.6, 0.08);

        // rotate inner objects a bit for liveliness when face tracked
        this.innerGroup.children.forEach((child, i) => {
          child.rotation.x += 0.01 * (i + 1);
          child.rotation.y += 0.012 * (i + 1);
        });
      } else {
        if (this.statusEl) this.statusEl.innerText = 'no face';
        // when no detection, slowly return to neutral
        this.cube.rotation.x *= 0.95;
        this.cube.rotation.y *= 0.95;
        this.innerGroup.position.x *= 0.9;
        this.innerGroup.position.y *= 0.9;
        this.camera.position.x *= 0.9;
        this.camera.position.y *= 0.9;
      }
    } catch (e) {
      if (this.statusEl) this.statusEl.innerText = 'error';
    }

    // No autonomous cube z-rotation; cube rotates only from face tracking input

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
