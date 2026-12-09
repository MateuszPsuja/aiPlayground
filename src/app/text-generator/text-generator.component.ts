import { Component, ElementRef, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FontLoader, type Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import fontData from '../../assets/fonts/helvetiker_regular.typeface.json';
import boldFontData from '../../assets/fonts/helvetiker_bold.typeface.json';
import {
  createTexture,
  disposeTextures,
  getTexturePreview,
  type TextureType,
} from './procedural-textures';

type EffectType = 'none' | 'explode' | 'flyIn' | 'flyOut' | 'wave' | 'spin';
type PanelTab = 'text' | 'colors' | 'surface';

interface TextureOption {
  id: TextureType;
  label: string;
  preview: string;
}

interface LetterMesh {
  mesh: THREE.Mesh;
  homePosition: THREE.Vector3;
  homeRotation: THREE.Euler;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  effectStartTime: number;
}

@Component({
  selector: 'app-text-generator',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './text-generator.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './text-generator.component.scss',
})
export class TextGeneratorComponent implements OnInit, OnDestroy {
  @ViewChild('rendererContainer', { static: true })
  rendererContainer!: ElementRef<HTMLDivElement>;

  // Form model
  text = 'HELLO WORLD';
  fontSize = 1.2;
  fontDepth = 0.3;
  bevelThickness = 0.05;
  bevelSize = 0.04;
  bevelSegments = 3;
  curveSegments = 6;
  letterSpacing = 0.15;
  fontBold = false;
  textColor = '#ff6b9d';
  backgroundColor = '#1a1a2e';
  selectedTexture: TextureType = 'none';
  textureScale = 1;
  speed = 1;

  // UI state
  isLoading = false;
  isFontLoaded = false;
  activeTab: PanelTab | null = 'text';

  textureOptions: TextureOption[] = [
    { id: 'none', label: 'None', preview: '' },
    { id: 'marble', label: 'Marble', preview: getTexturePreview('marble') },
    { id: 'wood', label: 'Wood', preview: getTexturePreview('wood') },
    { id: 'noise', label: 'Noise', preview: getTexturePreview('noise') },
    { id: 'stripes', label: 'Stripes', preview: getTexturePreview('stripes') },
    { id: 'checker', label: 'Checker', preview: getTexturePreview('checker') },
    { id: 'gradient', label: 'Gradient', preview: getTexturePreview('gradient') },
    { id: 'plasma', label: 'Plasma', preview: getTexturePreview('plasma') },
  ];

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private clock = new THREE.Clock();
  private raf = 0;
  private viewOffsetRaf = 0;
  private initialFramed = false;
  private animTime = 0;

  private regularFont!: Font;
  private boldFont: Font | null = null;
  private lettersGroup = new THREE.Group();
  private letterMeshes: LetterMesh[] = [];
  private backgroundPlane!: THREE.Mesh;

  // Effect state
  private activeEffect: EffectType = 'none';
  private effectStartTime = 0;
  private effectDuration = 3.0;

  ngOnInit(): void {
    this.initThreeJS();
    this.loadFont();
    this.animate();
    window.addEventListener('resize', this.onResize);
    this.scheduleViewOffset();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.viewOffsetRaf);
    window.removeEventListener('resize', this.onResize);
    this.controls?.dispose();
    this.renderer?.dispose();
    this.disposeLetters();
    disposeTextures();
  }

  private initThreeJS(): void {
    const el = this.rendererContainer.nativeElement;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
    this.camera.position.set(0, 0, 8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(new THREE.Color(this.backgroundColor), 1);
    el.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 30;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
    directionalLight.position.set(5, 10, 7);
    this.scene.add(directionalLight);

    const backLight = new THREE.DirectionalLight(0x8888ff, 0.5);
    backLight.position.set(-5, -3, -5);
    this.scene.add(backLight);

    // Background plane
    this.createBackground();

    // Letters group
    this.scene.add(this.lettersGroup);
  }

  private createBackground(): void {
    const geometry = new THREE.PlaneGeometry(50, 50);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.backgroundColor),
      side: THREE.DoubleSide,
    });
    this.backgroundPlane = new THREE.Mesh(geometry, material);
    this.backgroundPlane.position.z = -10;
    this.scene.add(this.backgroundPlane);
  }

  private loadFont(): void {
    this.isLoading = true;
    
    // Parse font data directly from imported module (synchronous, reliable)
    try {
      const loader = new FontLoader();
      this.regularFont = loader.parse(fontData);
      this.isFontLoaded = true;
      this.buildText();
      this.isLoading = false;
    } catch (error) {
      console.error('Error parsing font:', error);
      this.isLoading = false;
    }
  }

  private get activeFont(): Font {
    if (this.fontBold) {
      if (!this.boldFont) {
        this.boldFont = new FontLoader().parse(boldFontData);
      }
      return this.boldFont;
    }
    return this.regularFont;
  }

  private disposeLetters(): void {
    for (const letter of this.letterMeshes) {
      letter.mesh.geometry.dispose();
      if (Array.isArray(letter.mesh.material)) {
        letter.mesh.material.forEach((m) => m.dispose());
      } else {
        letter.mesh.material.dispose();
      }
    }
    this.lettersGroup.clear();
    this.letterMeshes = [];
  }

  private buildText(): void {
    if (!this.regularFont || !this.text.trim()) return;

    this.disposeLetters();

    const chars = this.text.split('');
    let xOffset = 0;
    const spacing = this.letterSpacing;
    const texture = this.getActiveTexture();

    for (const char of chars) {
      if (char === ' ') {
        xOffset += 0.3;
        continue;
      }

      const geometry = new TextGeometry(char, {
        font: this.activeFont,
        size: this.fontSize,
        depth: this.fontDepth,
        curveSegments: this.curveSegments,
        bevelEnabled: true,
        bevelThickness: this.bevelThickness,
        bevelSize: this.bevelSize,
        bevelOffset: 0,
        bevelSegments: this.bevelSegments,
      });

      geometry.computeBoundingBox();
      const boundingBox = geometry.boundingBox!;
      const charWidth = boundingBox.max.x - boundingBox.min.x;

      // Center the character horizontally
      geometry.translate(-(boundingBox.max.x + boundingBox.min.x) / 2, 0, 0);

      const material = new THREE.MeshPhongMaterial({
        color: new THREE.Color(this.textColor),
        shininess: 80,
        specular: 0x444444,
      });

      if (texture) {
        material.map = texture;
        material.needsUpdate = true;
      }

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.x = xOffset + charWidth / 2;

      const letterMesh: LetterMesh = {
        mesh,
        homePosition: mesh.position.clone(),
        homeRotation: new THREE.Euler(0, 0, 0),
        velocity: new THREE.Vector3(),
        angularVelocity: new THREE.Vector3(),
        effectStartTime: 0,
      };

      this.letterMeshes.push(letterMesh);
      this.lettersGroup.add(mesh);

      xOffset += charWidth + spacing;
    }

    // Center the entire text group
    const totalWidth = chars.reduce((acc, char) => {
      if (char === ' ') return acc + 0.3;
      return acc + this.fontSize * 1.2 + spacing;
    }, 0);
    this.lettersGroup.position.x = -totalWidth / 2;
  }

  private animate = (): void => {
    this.raf = requestAnimationFrame(this.animate);
    this.animTime += this.clock.getDelta() * this.speed;
    const t = this.animTime;

    // Update letters based on active effect
    for (const letter of this.letterMeshes) {
      switch (this.activeEffect) {
        case 'none':
          this.updateIdle(letter, t);
          break;
        case 'explode':
          this.updateExplode(letter, t);
          break;
        case 'flyIn':
          this.updateFlyIn(letter, t);
          break;
        case 'flyOut':
          this.updateFlyOut(letter, t);
          break;
        case 'wave':
          this.updateWave(letter, t);
          break;
        case 'spin':
          this.updateSpin(letter, t);
          break;
      }
    }

    // Check if effect should end
    if (this.activeEffect !== 'none' && t - this.effectStartTime > this.effectDuration) {
      this.resetLetters();
      this.activeEffect = 'none';
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private updateIdle(letter: LetterMesh, t: number): void {
    letter.mesh.position.copy(letter.homePosition);
    letter.mesh.rotation.z = Math.sin(t * 0.5 + letter.homePosition.x) * 0.05;
    letter.mesh.position.y = letter.homePosition.y + Math.sin(t * 1.2 + letter.homePosition.x * 0.3) * 0.1;
  }

  private updateExplode(letter: LetterMesh, t: number): void {
    const elapsed = t - this.effectStartTime;
    const progress = Math.min(elapsed / this.effectDuration, 1);

    if (progress < 0.3) {
      // Explosion phase
      letter.mesh.position.x += letter.velocity.x * 0.02;
      letter.mesh.position.y += letter.velocity.y * 0.02;
      letter.mesh.position.z += letter.velocity.z * 0.02;

      letter.mesh.rotation.x += letter.angularVelocity.x * 0.05;
      letter.mesh.rotation.y += letter.angularVelocity.y * 0.05;
      letter.mesh.rotation.z += letter.angularVelocity.z * 0.05;
    } else {
      // Reassembly phase
      const reassembleProgress = (progress - 0.3) / 0.7;
      const easeOut = 1 - Math.pow(1 - reassembleProgress, 3);

      letter.mesh.position.lerp(letter.homePosition, easeOut * 0.1);
      letter.mesh.rotation.x *= 0.95;
      letter.mesh.rotation.y *= 0.95;
      letter.mesh.rotation.z *= 0.95;
    }
  }

  private updateFlyIn(letter: LetterMesh, t: number): void {
    const elapsed = t - this.effectStartTime;
    const progress = Math.min(elapsed / this.effectDuration, 1);
    const easeOut = 1 - Math.pow(1 - progress, 3);

    letter.mesh.position.lerp(letter.homePosition, easeOut * 0.15);
    letter.mesh.rotation.x *= 0.9;
    letter.mesh.rotation.y *= 0.9;
    letter.mesh.rotation.z *= 0.9;
  }

  private updateFlyOut(letter: LetterMesh, t: number): void {
    const elapsed = t - this.effectStartTime;
    const progress = Math.min(elapsed / this.effectDuration, 1);
    const easeIn = Math.pow(progress, 2);

    letter.mesh.position.x += letter.velocity.x * 0.03 * (1 + easeIn);
    letter.mesh.position.y += letter.velocity.y * 0.03 * (1 + easeIn);
    letter.mesh.position.z += letter.velocity.z * 0.03 * (1 + easeIn);

    letter.mesh.rotation.x += letter.angularVelocity.x * 0.08;
    letter.mesh.rotation.y += letter.angularVelocity.y * 0.08;
    letter.mesh.rotation.z += letter.angularVelocity.z * 0.08;
  }

  private updateWave(letter: LetterMesh, t: number): void {
    const waveOffset = Math.sin(t * 2 + letter.homePosition.x * 0.5) * 0.3;
    letter.mesh.position.y = letter.homePosition.y + waveOffset;
    letter.mesh.rotation.z = Math.cos(t * 2 + letter.homePosition.x * 0.5) * 0.1;
  }

  private updateSpin(letter: LetterMesh, t: number): void {
    letter.mesh.position.copy(letter.homePosition);
    letter.mesh.rotation.y += 0.03;
    letter.mesh.rotation.z = Math.sin(t + letter.homePosition.x) * 0.2;
  }

  private resetLetters(): void {
    for (const letter of this.letterMeshes) {
      letter.mesh.position.copy(letter.homePosition);
      letter.mesh.rotation.copy(letter.homeRotation);
    }
  }

  // Effect trigger methods
  triggerEffect(effect: EffectType): void {
    if (!this.isFontLoaded || !this.text.trim()) return;

    this.activeEffect = effect;
    this.effectStartTime = this.animTime;

    if (effect === 'explode' || effect === 'flyOut') {
      this.setRandomVelocities();
    } else if (effect === 'flyIn') {
      this.setFlyInPositions();
    }
  }

  private setRandomVelocities(): void {
    for (const letter of this.letterMeshes) {
      letter.velocity.set(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
      letter.angularVelocity.set(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      );
    }
  }

  private setFlyInPositions(): void {
    for (const letter of this.letterMeshes) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 15 + Math.random() * 10;
      letter.mesh.position.set(
        Math.cos(angle) * distance,
        Math.sin(angle) * distance,
        (Math.random() - 0.5) * 10
      );
    }
  }

  // Form change handlers
  onTextChange(): void {
    if (this.isFontLoaded) {
      this.buildText();
    }
  }

  onFontSizeChange(): void {
    if (this.isFontLoaded) {
      this.buildText();
    }
  }

  onFontDepthChange(): void {
    if (this.isFontLoaded) {
      this.buildText();
    }
  }

  onBevelThicknessChange(): void {
    if (this.isFontLoaded) {
      this.buildText();
    }
  }

  onBevelSizeChange(): void {
    if (this.isFontLoaded) {
      this.buildText();
    }
  }

  onLetterSpacingChange(): void {
    if (this.isFontLoaded) {
      this.buildText();
    }
  }

  onFontWeightToggle(): void {
    if (this.isFontLoaded) {
      this.buildText();
    }
  }

  onTextColorChange(): void {
    for (const letter of this.letterMeshes) {
      const material = letter.mesh.material as THREE.MeshPhongMaterial;
      material.color.set(this.textColor);
    }
  }

  onBackgroundColorChange(): void {
    this.renderer.setClearColor(new THREE.Color(this.backgroundColor), 1);
    if (this.backgroundPlane) {
      const material = this.backgroundPlane.material as THREE.MeshBasicMaterial;
      material.color.set(this.backgroundColor);
    }
  }

  onTextureChange(): void {
    const texture = this.getActiveTexture();
    for (const letter of this.letterMeshes) {
      const material = letter.mesh.material as THREE.MeshPhongMaterial;
      material.map = texture;
      material.needsUpdate = true;
    }
  }

  onTextureScaleChange(): void {
    const texture = this.getActiveTexture();
    if (!texture) return;
    texture.repeat.set(this.textureScale, this.textureScale);
  }

  private getActiveTexture(): THREE.CanvasTexture | null {
    if (this.selectedTexture === 'none') return null;
    const texture = createTexture(this.selectedTexture);
    if (texture) {
      texture.repeat.set(this.textureScale, this.textureScale);
    }
    return texture;
  }

  selectTab(tab: PanelTab): void {
    this.activeTab = this.activeTab === tab ? null : tab;
    this.scheduleViewOffset();
  }

  closePanel(): void {
    this.activeTab = null;
    this.scheduleViewOffset();
  }

  // Shift the camera projection so the scene centers in the area of the
  // viewport not covered by the overlay panel (right on desktop, up on mobile).
  private scheduleViewOffset(): void {
    cancelAnimationFrame(this.viewOffsetRaf);
    this.viewOffsetRaf = requestAnimationFrame(() => {
      this.updateViewOffset();
      if (!this.initialFramed) {
        this.initialFramed = true;
        this.fitCamera(true, 1.35);
      }
    });
  }

  private updateViewOffset(): void {
    const el = this.rendererContainer.nativeElement;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;

    if (!this.activeTab) {
      this.camera.clearViewOffset();
      this.camera.updateProjectionMatrix();
      return;
    }

    const mobile = window.matchMedia('(max-width: 768px)').matches;
    const container = el.closest('.text-generator-container') as HTMLElement | null;
    const panel = container?.querySelector('.property-panel') as HTMLElement | null;

    let dx = mobile ? 0 : 150;
    let dy = 0;

    if (panel && container) {
      const cRect = container.getBoundingClientRect();
      const pRect = panel.getBoundingClientRect();
      if (mobile) {
        const panelTop = pRect.top - cRect.top;
        dy = Math.max(0, (h - panelTop) / 2);
      } else {
        const visibleLeft = pRect.right - cRect.left + 16;
        dx = Math.min(visibleLeft / 2, w * 0.25);
      }
    }

    if (dx === 0 && dy === 0) {
      this.camera.clearViewOffset();
    } else {
      this.camera.setViewOffset(w, h, -dx, dy, w, h);
    }
    this.camera.updateProjectionMatrix();
  }

  // Pull the camera back (never closer) so the text fits the visible area
  // that is not covered by the overlay panel. On first load it forces the
  // distance so the default text starts smaller and fully visible.
  private fitCamera(force = false, margin = 1.15): void {
    if (!this.letterMeshes.length) return;

    const el = this.rendererContainer.nativeElement;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    const mobile = window.matchMedia('(max-width: 768px)').matches;

    const box = new THREE.Box3().setFromObject(this.lettersGroup);
    const textWidth = Math.max(box.max.x - box.min.x, 0.001);

    let fraction = 1;
    if (!mobile && this.activeTab) {
      const container = el.closest('.text-generator-container') as HTMLElement | null;
      const panel = container?.querySelector('.property-panel') as HTMLElement | null;
      if (panel && container) {
        const cRect = container.getBoundingClientRect();
        const pRect = panel.getBoundingClientRect();
        const visibleLeft = pRect.right - cRect.left + 16;
        fraction = Math.max((w - visibleLeft) / w, 0.3);
      }
    }

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const worldWidthAtUnit = 2 * tanHalf * (w / h);
    const dReq = THREE.MathUtils.clamp(
      (textWidth * margin) / (worldWidthAtUnit * fraction),
      this.controls.minDistance,
      this.controls.maxDistance
    );

    const dCur = this.camera.position.distanceTo(this.controls.target);
    if (!force && dCur >= dReq) return;

    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, dReq);
    this.controls.update();
  }

  private onResize = () => {
    const el = this.rendererContainer.nativeElement;
    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.updateViewOffset();
    this.fitCamera();
  };
}