import { Component, ElementRef, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

@Component({
  selector: 'app-three-d-experiment',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './three-d-experiment.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './three-d-experiment.component.scss',
})
export class ThreeDExperimentComponent implements OnInit, OnDestroy {
  @ViewChild('rendererContainer', { static: true })
  rendererContainer!: ElementRef<HTMLDivElement>;

  textToSpeak = '';
  isSpeaking = false;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private clock = new THREE.Clock();
  private raf = 0;

  private creature = new THREE.Group();
  private leftEye = new THREE.Group();
  private rightEye = new THREE.Group();
  private leftPupil!: THREE.Mesh;
  private rightPupil!: THREE.Mesh;
  private mouth!: THREE.Mesh;
  private mouthOpen = 0;
  private bodyMesh!: THREE.Mesh;
  private leftHand!: THREE.Mesh;
  private rightHand!: THREE.Mesh;

  private blinkT = 0;
  private nextBlink = 2;
  private isBlinking = false;

  private pointer = new THREE.Vector2(0, 0);
  private gradientMap!: THREE.DataTexture;

  ngOnInit(): void {
    this.initThreeJS();
    this.buildCreature();
    this.buildFace();
    this.animate();
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onPointerMove);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    this.controls?.dispose();
    this.renderer?.dispose();
    window.speechSynthesis?.cancel();
  }

  private initThreeJS(): void {
    const el = this.rendererContainer.nativeElement;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    this.camera.position.set(0, 0.4, 7);
    this.camera.lookAt(0, 0.1, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    el.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.autoRotate = false;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 12;

    const ramp = new Uint8Array([110, 185, 255]);
    this.gradientMap = new THREE.DataTexture(ramp, ramp.length, 1, THREE.RedFormat);
    this.gradientMap.magFilter = THREE.NearestFilter;
    this.gradientMap.minFilter = THREE.NearestFilter;
    this.gradientMap.needsUpdate = true;

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const key = new THREE.DirectionalLight(0xfff6e8, 2.2);
    key.position.set(3, 5, 6);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9ad9ff, 1.0);
    rim.position.set(-4, 2, -5);
    this.scene.add(rim);
  }

  private toon(color: number): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({ color, gradientMap: this.gradientMap });
  }

  private buildCreature(): void {
    this.creature.position.y = 0.1;
    this.scene.add(this.creature);

    const shadowGeo = new THREE.CircleGeometry(1.5, 48);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12 });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.45;
    shadow.scale.set(1, 0.7, 1);
    this.scene.add(shadow);

    const bodyGeo = new THREE.SphereGeometry(1.35, 64, 48);
    this.bodyMesh = new THREE.Mesh(bodyGeo, this.toon(0x7fd8c8));
    this.bodyMesh.scale.set(1, 1.02, 0.96);
    this.creature.add(this.bodyMesh);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.95, 48, 36), this.toon(0xfff4dc));
    belly.position.set(0, -0.35, 0.62);
    belly.scale.set(1, 1.05, 0.5);
    this.creature.add(belly);

    const footMat = this.toon(0x6cc7b8);
    const footGeo = new THREE.SphereGeometry(0.32, 24, 20);
    [-0.55, 0.55].forEach((x) => {
      const f = new THREE.Mesh(footGeo, footMat);
      f.position.set(x, -1.28, 0.45);
      f.scale.set(1, 0.6, 1.3);
      this.creature.add(f);
    });

    this.leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 20), this.toon(0x7fd8c8));
    this.leftHand.position.set(-1.25, -0.25, 0.25);
    this.creature.add(this.leftHand);
    this.rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 20), this.toon(0x7fd8c8));
    this.rightHand.position.set(1.25, -0.25, 0.25);
    this.creature.add(this.rightHand);

    const tuft = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.06, 12, 24, Math.PI * 1.4), this.toon(0x5fc4b4));
    tuft.position.set(0.05, 1.42, 0.02);
    tuft.rotation.set(Math.PI / 2, 0, 0.4);
    this.creature.add(tuft);
  }

  private buildFace(): void {
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x2b2440 });
    const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const makeEye = (side: number) => {
      const g = new THREE.Group();
      g.position.set(side * 0.5, 0.35, 1.08);
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 32), eyeWhiteMat);
      white.scale.set(1, 1.15, 0.6);
      g.add(white);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 24), pupilMat);
      pupil.position.set(0, 0, 0.2);
      pupil.scale.set(1, 1.1, 0.5);
      g.add(pupil);
      const hi = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), hiMat);
      hi.position.set(0.09, 0.12, 0.3);
      g.add(hi);
      const hi2 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), hiMat);
      hi2.position.set(-0.06, -0.06, 0.31);
      g.add(hi2);
      this.creature.add(g);
      return { g, pupil };
    };

    const l = makeEye(-1);
    const r = makeEye(1);
    this.leftEye = l.g;
    this.rightEye = r.g;
    this.leftPupil = l.pupil;
    this.rightPupil = r.pupil;

    this.mouth = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), new THREE.MeshBasicMaterial({ color: 0x5b3a4a }));
    this.mouth.position.set(0, -0.3, 1.22);
    this.mouth.scale.set(1.7, 0.35, 0.4);
    this.creature.add(this.mouth);

    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff8fa3 }));
    tongue.position.set(0, -0.34, 1.26);
    tongue.scale.set(1.2, 0.45, 0.4);
    this.creature.add(tongue);

    const blushMat = new THREE.MeshBasicMaterial({ color: 0xff9bb3, transparent: true, opacity: 0.65 });
    [-1, 1].forEach((s) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), blushMat);
      b.position.set(s * 0.85, -0.15, 1.02);
      b.scale.set(1, 0.6, 0.2);
      this.creature.add(b);
    });
  }

  speak(): void {
    if (!this.textToSpeak.trim()) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(this.textToSpeak);
    u.lang = 'en-US'; u.rate = 0.95; u.pitch = 1.3;
    u.onstart = () => { this.isSpeaking = true; };
    u.onend = () => { this.isSpeaking = false; };
    u.onerror = () => { this.isSpeaking = false; };
    window.speechSynthesis.speak(u);
  }

  private animate = (): void => {
    this.raf = requestAnimationFrame(this.animate);
    const t = this.clock.getElapsedTime();

    // idle bob + tilt
    this.creature.position.y = 0.1 + Math.sin(t * 1.6) * 0.08;
    this.creature.rotation.z = Math.sin(t * 0.9) * 0.03;

    // breathing squash
    const breathe = 1 + Math.sin(t * 1.6) * 0.02;
    this.bodyMesh.scale.set(1, 1.02 * breathe, 0.96);

    // blink
    if (!this.isBlinking && t > this.nextBlink) {
      this.isBlinking = true;
      this.blinkT = 0;
    }
    if (this.isBlinking) {
      this.blinkT += 0.016;
      const p = Math.min(this.blinkT / 0.18, 1);
      const s = 1 - Math.sin(p * Math.PI) * 0.92;
      this.leftEye.scale.y = s;
      this.rightEye.scale.y = s;
      if (p >= 1) {
        this.isBlinking = false;
        this.leftEye.scale.y = 1;
        this.rightEye.scale.y = 1;
        this.nextBlink = t + 2 + Math.random() * 3;
      }
    }

    // eye look at pointer
    const tx = this.pointer.x * 0.1;
    const ty = -this.pointer.y * 0.08;
    this.leftPupil.position.x += (tx - this.leftPupil.position.x) * 0.15;
    this.leftPupil.position.y += (ty - this.leftPupil.position.y) * 0.15;
    this.rightPupil.position.x += (tx - this.rightPupil.position.x) * 0.15;
    this.rightPupil.position.y += (ty - this.rightPupil.position.y) * 0.15;

    // mouth animation
    const target = this.isSpeaking ? 0.6 + Math.abs(Math.sin(t * 14)) * 0.4 : 0.35;
    this.mouthOpen += (target - this.mouthOpen) * 0.25;
    this.mouth.scale.y = this.mouthOpen;
    this.mouth.scale.x = 1.7 + (this.mouthOpen - 0.35) * 0.4;

    // hands wave
    const handWave = this.isSpeaking ? Math.sin(t * 10) * 0.15 : Math.sin(t * 2) * 0.03;
    this.leftHand.position.y = -0.25 + handWave;
    this.rightHand.position.y = -0.25 - handWave;

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private onPointerMove = (e: PointerEvent) => {
    this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };

  private onResize = () => {
    const el = this.rendererContainer.nativeElement;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };
}
