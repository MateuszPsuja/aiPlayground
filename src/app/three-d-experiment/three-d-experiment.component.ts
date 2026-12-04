import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, HostListener } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls, GLTFLoader } from 'three-stdlib';

interface EyeInfo {
  mesh: THREE.Mesh;
  restScaleY: number;
  blinkState: 'open' | 'closing' | 'closed' | 'opening';
  nextBlinkTime: number;
  blinkStartTime: number;      // when current phase began (ms)
  blinkDuration: number;       // ms for closing/opening transition
  closeHoldDuration: number;   // ms to hold fully closed
  closeHoldStartedAt: number;  // when fully closed state began
  openStartedAt: number;       // when opening state began
}

type DesignMode = 'gltf' | 'procedural';

@Component({
  selector: 'app-three-d-experiment',
  templateUrl: './three-d-experiment.component.html',
  styleUrls: ['./three-d-experiment.component.scss']
})
export class ThreeDExperimentComponent implements AfterViewInit, OnDestroy {
  @ViewChild('rendererContainer', { static: false })
  rendererContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('speechInput', { static: false })
  speechInput!: ElementRef<HTMLInputElement>;

  // Design mode state
  designMode: DesignMode = 'procedural';
  skinColor = '#f0e1d9';
  hairColor = '#1a1a1a';
  lipColor = '#d46a7f';
  eyeColor = '#ffffff';
  showHair = true;
  showEars = true;
  enableBlink = true;
  enableIdleSway = true;
  headScale = 1.0;
  headRotationY = 0;
  manualJawOpen = 0;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private animationId!: number;
  private headGroup!: THREE.Group;
  private jawMesh!: THREE.Mesh | null;
  private jawRestY!: number;
  private jawRestZ!: number;
  private eyeMeshes: EyeInfo[] = [];
  private lipTopMesh!: THREE.Mesh | null;
  private lipBottomMesh!: THREE.Mesh | null;
  private hairMesh!: THREE.Mesh | null;
  private leftEarMesh!: THREE.Mesh | null;
  private rightEarMesh!: THREE.Mesh | null;
  private leftCheekMesh!: THREE.Mesh | null;
  private rightCheekMesh!: THREE.Mesh | null;
  private noseMesh!: THREE.Mesh | null;
  private lipRestY!: number;
  private isSpeaking = false;
  private mouthOpenValue = 0;
  private targetMouthOpen = 0;
  private controls!: OrbitControls;
  private headRestRotation: THREE.Euler = new THREE.Euler(0, 0, 0);
  private lastFaceTime = 0;
  private speakingStartTime = 0;
  private customHeadPath = '/assets/models/LeePerrySmith.glb';

  // Store procedural materials for live color updates
  private proceduralMaterials: {
    skin?: THREE.MeshStandardMaterial;
    hair?: THREE.MeshStandardMaterial;
    lip?: THREE.MeshStandardMaterial;
    eyeWhite?: THREE.MeshStandardMaterial;
    pupil?: THREE.MeshStandardMaterial;
  } = {};

  ngAfterViewInit(): void {
    this.initThree();
    this.animate();
  }

  ngOnDestroy(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
    if (this.controls) {
      this.controls.dispose();
    }
    if (this.scene) {
      this.scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          if (object.geometry) object.geometry.dispose();
          if (object.material) {
            if (Array.isArray(object.material)) {
              object.material.forEach(m => m.dispose());
            } else {
              object.material.dispose();
            }
          }
        }
      });
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.resizeCanvas();
  }

  private initThree(): void {
    const container = this.rendererContainer.nativeElement;
    container.innerHTML = '';
    const width = container.clientWidth;
    const height = container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);
    this.scene.fog = new THREE.Fog(0x1a1a2e, 5, 15);

    this.camera = new THREE.PerspectiveCamera(
      42, // narrower FOV for intimate portrait framing
      width / height,
      0.1,
      1000
    );
    this.camera.position.set(0, 1.05, 2.8); // closer portrait framing
    this.camera.lookAt(0, 1.0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Ambient: lower intensity for better contrast, warmer tone
    const ambientLight = new THREE.AmbientLight(0xfff0e0, 0.35);
    this.scene.add(ambientLight);

    // Hemisphere: cool sky + warm ground for natural color variation
    const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x332211, 0.4);
    this.scene.add(hemiLight);

    // Key light: strong directional from upper-right for facial depth
    const keyLight = new THREE.DirectionalLight(0xfff0e0, 2.2);
    keyLight.position.set(3, 5, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0001;
    this.scene.add(keyLight);

    // Fill light: soft blue from opposite side to lift shadows
    const fillLight = new THREE.DirectionalLight(0xc8d8ff, 0.7);
    fillLight.position.set(-4, 3, 2);
    this.scene.add(fillLight);

    // Rim light: warm backlight for hair/edge definition
    const rimLight = new THREE.DirectionalLight(0xffeedd, 1.8);
    rimLight.position.set(0, 2, -4);
    this.scene.add(rimLight);

    // Bounce light: warm from below to soften chin shadow
    const bounceLight = new THREE.DirectionalLight(0xfff0e0, 0.35);
    bounceLight.position.set(0, -0.5, -2);
    this.scene.add(bounceLight);

    // Bottom fill: subtle warm point light to illuminate chin/neck area
    const bottomFill = new THREE.PointLight(0xffd4a8, 0.5, 5);
    bottomFill.position.set(0, -1, 2);
    this.scene.add(bottomFill);

    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.rotateSpeed = 0.8;
    controls.target.set(0, 1.0, 0);
    controls.minDistance = 2;
    controls.maxDistance = 8;
    controls.maxPolarAngle = Math.PI * 0.75;
    controls.minPolarAngle = Math.PI * 0.2;
    this.controls = controls;

    this.loadHeadModel();
  }

  private createProceduralHead(): void {
    // Reset part references (they will be re-populated)
    this.headGroup = new THREE.Group();
    this.jawMesh = null;
    this.eyeMeshes = [];
    this.lipTopMesh = null;
    this.lipBottomMesh = null;
    this.hairMesh = null;
    this.leftEarMesh = null;
    this.rightEarMesh = null;
    this.leftCheekMesh = null;
    this.rightCheekMesh = null;
    this.noseMesh = null;

    // Materials (colors follow user design controls)
    const skinMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.skinColor), roughness: 0.4, metalness: 0.0 });
    const hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.hairColor), roughness: 0.8, metalness: 0.1 });
    const lipMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.lipColor), roughness: 0.3, metalness: 0.05 });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.eyeColor), roughness: 0.1, metalness: 0.0 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x14100a, roughness: 0.1, metalness: 0.2 });

    // Main head: cartoon round head (slightly taller than deep)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 32), skinMat);
    head.scale.set(1, 1.1, 0.9);
    head.position.set(0, 1.2, 0);
    head.castShadow = true;
    this.headGroup.add(head);

    // Cheeks (left/right) for fullness
    [-1, 1].forEach(side => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), skinMat);
      cheek.position.set(side * 0.38, 1.2, 0.1);
      cheek.castShadow = true;
      this.headGroup.add(cheek);
      if (side < 0) { this.leftCheekMesh = cheek; } else { this.rightCheekMesh = cheek; }
    });

    // Eyes (big cartoon white circles with dark pupils)
    [-1, 1].forEach(side => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 24), eyeWhiteMat);
      eye.scale.set(1.2, 0.7, 0.4);
      eye.position.set(side * 0.2, 1.5, 0.42);
      eye.castShadow = true;
      this.headGroup.add(eye);
      this.eyeMeshes.push(this.createEyeInfo(eye));

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), pupilMat);
      pupil.position.set(side * 0.2, 1.5, 0.56);
      pupil.castShadow = true;
      this.headGroup.add(pupil);
    });

    // Nose: small cone pointing forward (+Z)
    const noseGeom = new THREE.ConeGeometry(0.1, 0.2, 8);
    noseGeom.rotateX(Math.PI / 2);
    const nose = new THREE.Mesh(noseGeom, skinMat);
    nose.position.set(0, 1.35, 0.42);
    nose.castShadow = true;
    this.headGroup.add(nose);
    this.noseMesh = nose;

    // Mouth rings (front-facing tori around the mouth area)
    this.lipTopMesh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.08, 12, 24), lipMat);
    this.lipTopMesh.position.set(0, 1.15, 0.45);
    this.lipTopMesh.rotation.y = Math.PI / 2;
    this.lipTopMesh.castShadow = true;
    this.headGroup.add(this.lipTopMesh);
    this.lipBottomMesh = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.08, 12, 24), lipMat);
    this.lipBottomMesh.position.set(0, 1.05, 0.48);
    this.lipBottomMesh.rotation.y = Math.PI / 2;
    this.lipBottomMesh.castShadow = true;
    this.headGroup.add(this.lipBottomMesh);
    this.lipRestY = 1.15;

    // Jaw (lower face) for open/close animation
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), skinMat);
    jaw.position.set(0, 1.0, 0.15);
    jaw.castShadow = true;
    this.headGroup.add(jaw);
    this.jawMesh = jaw;
    this.jawRestY = jaw.position.y;
    this.jawRestZ = jaw.position.z;

    // Ears (left/right)
    [-1, 1].forEach(side => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 16), skinMat);
      ear.position.set(side * 0.5, 1.2, 0);
      ear.scale.set(0.8, 1.1, 0.6);
      ear.castShadow = true;
      this.headGroup.add(ear);
      if (side < 0) { this.leftEarMesh = ear; } else { this.rightEarMesh = ear; }
    });

    // Hair (top torus arc) if enabled
    if (this.showHair) {
      const hair = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 12, 32, Math.PI), hairMat);
      hair.position.set(0, 1.85, 0);
      hair.rotation.x = -Math.PI / 2;
      hair.castShadow = true;
      this.headGroup.add(hair);
      this.hairMesh = hair;
    }

    // Store materials for live color updates
    this.proceduralMaterials = { skin: skinMat, hair: hairMat, lip: lipMat, eyeWhite: eyeWhiteMat, pupil: pupilMat };

    // Center and scale the group so the head sits centered
    const box = new THREE.Box3().setFromObject(this.headGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 1.2 / maxDim;
    this.headGroup.scale.setScalar(scale);
    this.headGroup.rotation.y += this.headRotationY;
    this.headGroup.position.sub(center.multiplyScalar(scale));
    // Center the head vertically on the camera's look-at point (y = 1.0)
    this.headGroup.position.y += 1.0;

    this.headRestRotation = this.headGroup.rotation.clone();
    this.lastFaceTime = performance.now();

    this.scene.add(this.headGroup);
  }

  private loadHeadModel(): void {
    if (this.designMode === 'procedural') {
      this.createProceduralHead();
      return;
    }

    const loader = new GLTFLoader();
    loader.load(
      this.customHeadPath,
      (gltf) => {
        this.headGroup = gltf.scene;

        this.jawMesh = null;
        this.eyeMeshes = [];
        // Traverse nodes (not just meshes) because GLB node names are on objects,
        // while meshes are often anonymous. Grouped parts live under grp_eyeLeft/grp_eyeRight.
        let jawNode: THREE.Object3D | null = null;
        let eyeLeftNode: THREE.Object3D | null = null;
        let eyeRightNode: THREE.Object3D | null = null;
        let lipTopNode: THREE.Object3D | null = null;
        let lipBottomNode: THREE.Object3D | null = null;
        let hairNode: THREE.Object3D | null = null;
        let leftEarNode: THREE.Object3D | null = null;
        let rightEarNode: THREE.Object3D | null = null;
        let cheekLeftNode: THREE.Object3D | null = null;
        let cheekRightNode: THREE.Object3D | null = null;
        let noseNode: THREE.Object3D | null = null;
        const eyeMeshBySide: Map<string, THREE.Mesh[]> = new Map();

        this.headGroup.traverse((child: THREE.Object3D) => {
          const name = (child.name || '').toLowerCase();

          // Jaw equivalent: teeth mesh or jaw node
          if (name.includes('jaw') || name.includes('teeth')) {
            jawNode = child;
          }

          // Eye nodes: direct eye names or grp_eye* groups
          if (name.includes('eyeleft') || name === 'grp_eyeleft') {
            eyeLeftNode = child;
          }
          if (name.includes('eyeright') || name === 'grp_eyeright') {
            eyeRightNode = child;
          }

          // Lip nodes
          if (name.includes('lipupper') || name.includes('lips_top') || name.includes('lip_top')) {
            lipTopNode = child;
          }
          if (name.includes('liplower') || name.includes('lips_bottom') || name.includes('lip_bottom')) {
            lipBottomNode = child;
          }

          // Hair node
          if (name.includes('hair')) {
            hairNode = child;
          }

          // Ear nodes
          if (name.includes('earleft') || name.includes('left_ear') || name === 'ear_l') {
            leftEarNode = child;
          }
          if (name.includes('earright') || name.includes('right_ear') || name === 'ear_r') {
            rightEarNode = child;
          }

          // Cheek nodes
          if (name.includes('cheekleft') || name.includes('left_cheek')) {
            cheekLeftNode = child;
          }
          if (name.includes('cheekright') || name.includes('right_cheek')) {
            cheekRightNode = child;
          }

          // Nose node
          if (name.includes('nose')) {
            noseNode = child;
          }

          if (child instanceof THREE.Mesh) {
            const meshName = child.name.toLowerCase();
            if (meshName.includes('eye') || meshName.includes('eyelid') || meshName.includes('cornea')) {
              const side = meshName.includes('left') || meshName.includes('l_') ? 'left'
                : meshName.includes('right') || meshName.includes('r_') ? 'right' : 'unknown';
              const arr = eyeMeshBySide.get(side) ?? [];
              arr.push(child);
              eyeMeshBySide.set(side, arr);
            }
          }
        });

        // Build eye info list from node-assigned groups first, falling back to mesh names
        const collectEyesFromNode = (node: THREE.Object3D | null, side: string) => {
          if (!node) return;
          node.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              this.eyeMeshes.push(this.createEyeInfo(child));
            }
          });
        };
        collectEyesFromNode(eyeLeftNode, 'left');
        collectEyesFromNode(eyeRightNode, 'right');

        // If no eyes found via nodes, fall back to mesh-name collection
        if (this.eyeMeshes.length === 0) {
          eyeMeshBySide.forEach((meshes) => {
            meshes.forEach((m) => {
              this.eyeMeshes.push(this.createEyeInfo(m));
            });
          });
        }

        // Resolve the first mesh descendant of a node (teeth/lips/hair/ears are
        // typically Object3D wrappers around an anonymous mesh).
        const resolveFirstMesh = (node: THREE.Object3D | null): THREE.Mesh | null => {
          if (!node) { return null; }
          let found: THREE.Mesh | null = null;
          node.traverse((c: THREE.Object3D) => {
            if (!found && c instanceof THREE.Mesh) { found = c; }
          });
          return found;
        };

        this.jawMesh = resolveFirstMesh(jawNode);
        this.lipTopMesh = resolveFirstMesh(lipTopNode);
        this.lipBottomMesh = resolveFirstMesh(lipBottomNode);
        this.hairMesh = resolveFirstMesh(hairNode);
        this.leftEarMesh = resolveFirstMesh(leftEarNode);
        this.rightEarMesh = resolveFirstMesh(rightEarNode);
        this.leftCheekMesh = resolveFirstMesh(cheekLeftNode);
        this.rightCheekMesh = resolveFirstMesh(cheekRightNode);
        this.noseMesh = resolveFirstMesh(noseNode);

        const box = new THREE.Box3().setFromObject(this.headGroup);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 1.2 / maxDim;
        this.headGroup.scale.setScalar(scale);
        this.headGroup.position.sub(center.multiplyScalar(scale));
        this.headGroup.position.y += 0.3;

        if (this.lipTopMesh) {
          this.lipRestY = this.lipTopMesh.position.y;
        }

        this.headRestRotation = this.headGroup.rotation.clone();
        this.lastFaceTime = performance.now();

        this.scene.add(this.headGroup);
      },
      undefined,
      (error) => {
        console.error('Failed to load head model:', error);
        this.createFallbackHead();
      }
    );
  }

  private createFallbackHead(): void {
    this.headGroup = new THREE.Group();

    // Skin material with warm tone and slight roughness for natural diffusion
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf0e1d9, // warm skin tone
      roughness: 0.35,
      metalness: 0.0,
      // subsurface effect provided by rim lighting
    });

    // Main head: rounded icosahedron for a more natural than sphere shape
    const headGeom = new THREE.IcosahedronGeometry(0.5, 1); // 1 = 1 subdivision (20 faces)
    // Scale to be slightly longer Z and taller Y for a face shape
    headGeom.scale(1, 1.15, 0.95);
    const head = new THREE.Mesh(headGeom, skinMat);
    head.position.set(0, 1.2, 0);
    head.castShadow = true;
    this.headGroup.add(head);

    // Cheeks: two small side spheres for natural face fullness
    const cheekMat = skinMat;
    this.leftCheekMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 16),
      cheekMat
    );
    this.leftCheekMesh.position.set(-0.35, 1.15, 0.15);
    this.leftCheekMesh.castShadow = true;
    this.headGroup.add(this.leftCheekMesh);

    this.rightCheekMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 16),
      cheekMat
    );
    this.rightCheekMesh.position.set(0.35, 1.15, 0.15);
    this.rightCheekMesh.castShadow = true;
    this.headGroup.add(this.rightCheekMesh);

    // Nose: small cone between the eyes, pointing forward
    const noseGeom = new THREE.ConeGeometry(0.12, 0.3, 12);
    noseGeom.rotateX(-Math.PI / 2); // lay flat initially
    this.noseMesh = new THREE.Mesh(noseGeom, skinMat);
    this.noseMesh.position.set(0, 1.2, 0.25); // extends forward from face
    this.noseMesh.castShadow = true;
    this.headGroup.add(this.noseMesh);

    // Jaw (lower face): separate from head for opening motion
    const jawGeom = new THREE.SphereGeometry(0.35, 32, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    const teethMat = new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.3, metalness: 0.05 });
    this.jawMesh = new THREE.Mesh(jawGeom, teethMat);
    this.jawMesh.position.set(0, 0.9, 0.15); // slightly forward
    this.jawMesh.castShadow = true;
    this.headGroup.add(this.jawMesh);
    this.jawRestY = this.jawMesh.position.y;
    this.jawRestZ = this.jawMesh.position.z;

    // Ears: two ellipsoid meshes on the sides of the head
    const earMat = new THREE.MeshStandardMaterial({
      color: 0xf0e1d9,
      roughness: 0.4,
      metalness: 0.0
    });
    this.leftEarMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), earMat);
    this.leftEarMesh.position.set(-0.48, 1.2, 0);
    this.leftEarMesh.scale.set(0.8, 1.1, 0.6);
    this.leftEarMesh.castShadow = true;
    this.headGroup.add(this.leftEarMesh);

    this.rightEarMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), earMat);
    this.rightEarMesh.position.set(0.48, 1.2, 0);
    this.rightEarMesh.scale.set(0.8, 1.1, 0.6);
    this.rightEarMesh.castShadow = true;
    this.headGroup.add(this.rightEarMesh);

    // Hair: a torus ring on top of the head
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      roughness: 0.8,
      metalness: 0.1
    });
    this.hairMesh = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.18, 12, 32, Math.PI), hairMat);
    this.hairMesh.position.set(0, 1.75, 0);
    this.hairMesh.rotation.x = -Math.PI / 2;
    this.hairMesh.castShadow = true;
    this.headGroup.add(this.hairMesh);

    // Lips: two torus shapes around the mouth area
    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xd46a7f,
      roughness: 0.3,
      metalness: 0.05
    });
    this.lipTopMesh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.09, 12, 24), lipMat);
    this.lipTopMesh.position.set(0, 0.85, 0.38);
    this.lipTopMesh.rotation.z = Math.PI / 2;
    this.lipTopMesh.castShadow = true;
    this.headGroup.add(this.lipTopMesh);

    this.lipBottomMesh = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.09, 12, 24), lipMat);
    this.lipBottomMesh.position.set(0, 0.75, 0.42);
    this.lipBottomMesh.rotation.z = Math.PI / 2;
    this.lipBottomMesh.castShadow = true;
    this.headGroup.add(this.lipBottomMesh);

    this.lipRestY = 0.85;

    // Eyes with proper eye socket area hinted by head geometry shadow
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xf0e1d9,
      roughness: 0.1,
      metalness: 0.05
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x14100a,
      roughness: 0.1,
      metalness: 0.2
    });

    [-1, 1].forEach(side => {
      // Eye white: slightly recessed position
      const eyeGeom = new THREE.SphereGeometry(0.08, 32, 32);
      const eye = new THREE.Mesh(eyeGeom, eyeMat);
      eye.position.set(side * 0.18, 1.3, 0.4);
      eye.scale.set(1.3, 1, 0.6);
      eye.castShadow = true;
      this.headGroup.add(eye);
      this.eyeMeshes.push(this.createEyeInfo(eye));

      // Pupil
      const pupilGeom = new THREE.SphereGeometry(0.04, 16, 16);
      const pupil = new THREE.Mesh(pupilGeom, pupilMat);
      pupil.position.set(side * 0.18, 1.3, 0.48);
      pupil.castShadow = true;
      this.headGroup.add(pupil);
    });

    // Bottom fill light already added in initThree, but ensure shadow receipt
    this.headGroup.position.y += 0.3;
    this.headRestRotation = this.headGroup.rotation.clone();
    this.lastFaceTime = performance.now();
    this.scene.add(this.headGroup);
  }

  private augmentMissingFeatures(size: THREE.Vector3, scale: number): void {
    const s = size; // original bounding box size (pre-scale)
    const skinMat = this.headGroup.children.find(c => c instanceof THREE.Mesh)?.material as THREE.MeshStandardMaterial ||
      new THREE.MeshStandardMaterial({ color: 0xf0e1d9, roughness: 0.35, metalness: 0.0 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf0e1d9, roughness: 0.1, metalness: 0.05 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x14100a, roughness: 0.1, metalness: 0.2 });
    const lipMat = new THREE.MeshStandardMaterial({ color: 0xd46a7f, roughness: 0.3, metalness: 0.05 });
    const earMat = new THREE.MeshStandardMaterial({ color: 0xf0e1d9, roughness: 0.4, metalness: 0.0 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8, metalness: 0.1 });
    const cheekMat = skinMat;

    // Hair: torus around top of head
    if (!this.hairMesh) {
      this.hairMesh = new THREE.Mesh(
        new THREE.TorusGeometry(s.x * 0.55, s.x * 0.12, 12, 32, Math.PI),
        hairMat
      );
      this.hairMesh.position.set(0, s.y * 0.5, 0);
      this.hairMesh.rotation.x = -Math.PI / 2;
      this.hairMesh.castShadow = true;
      this.headGroup.add(this.hairMesh);
    }

    // Ears
    if (!this.leftEarMesh) {
      this.leftEarMesh = new THREE.Mesh(
        new THREE.SphereGeometry(s.x * 0.12, 16, 16),
        earMat
      );
      this.leftEarMesh.position.set(-s.x * 0.48, s.y * 0.1, 0);
      this.leftEarMesh.scale.set(0.8, 1.1, 0.6);
      this.leftEarMesh.castShadow = true;
      this.headGroup.add(this.leftEarMesh);
    }
    if (!this.rightEarMesh) {
      this.rightEarMesh = new THREE.Mesh(
        new THREE.SphereGeometry(s.x * 0.12, 16, 16),
        earMat
      );
      this.rightEarMesh.position.set(s.x * 0.48, s.y * 0.1, 0);
      this.rightEarMesh.scale.set(0.8, 1.1, 0.6);
      this.rightEarMesh.castShadow = true;
      this.headGroup.add(this.rightEarMesh);
    }

    // Cheeks
    if (!this.leftCheekMesh) {
      this.leftCheekMesh = new THREE.Mesh(
        new THREE.SphereGeometry(s.x * 0.2, 16, 16),
        cheekMat
      );
      this.leftCheekMesh.position.set(-s.x * 0.35, s.y * 0.05, s.z * 0.3);
      this.leftCheekMesh.castShadow = true;
      this.headGroup.add(this.leftCheekMesh);
    }
    if (!this.rightCheekMesh) {
      this.rightCheekMesh = new THREE.Mesh(
        new THREE.SphereGeometry(s.x * 0.2, 16, 16),
        cheekMat
      );
      this.rightCheekMesh.position.set(s.x * 0.35, s.y * 0.05, s.z * 0.3);
      this.rightCheekMesh.castShadow = true;
      this.headGroup.add(this.rightCheekMesh);
    }

    // Nose
    if (!this.noseMesh) {
      const noseGeom = new THREE.ConeGeometry(s.x * 0.12, s.y * 0.25, 12);
      noseGeom.rotateX(-Math.PI / 2);
      this.noseMesh = new THREE.Mesh(noseGeom, skinMat);
      this.noseMesh.position.set(0, s.y * 0.05, s.z * 0.4);
      this.noseMesh.castShadow = true;
      this.headGroup.add(this.noseMesh);
    }

    // Lips (if not already present from GLB)
    if (!this.lipTopMesh) {
      this.lipTopMesh = new THREE.Mesh(
        new THREE.TorusGeometry(s.x * 0.22, s.x * 0.09, 12, 24),
        lipMat
      );
      this.lipTopMesh.position.set(0, -s.y * 0.15, s.z * 0.45);
      this.lipTopMesh.rotation.z = Math.PI / 2;
      this.lipTopMesh.castShadow = true;
      this.headGroup.add(this.lipTopMesh);
      this.lipRestY = -s.y * 0.15;
    }
    if (!this.lipBottomMesh) {
      this.lipBottomMesh = new THREE.Mesh(
        new THREE.TorusGeometry(s.x * 0.2, s.x * 0.09, 12, 24),
        lipMat
      );
      this.lipBottomMesh.position.set(0, -s.y * 0.2, s.z * 0.48);
      this.lipBottomMesh.rotation.z = Math.PI / 2;
      this.lipBottomMesh.castShadow = true;
      this.headGroup.add(this.lipBottomMesh);
    }

    // Jaw (if missing - unlikely but safe)
    if (!this.jawMesh) {
      const jawGeom = new THREE.SphereGeometry(s.x * 0.35, 32, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
      const teethMat = new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.3, metalness: 0.05 });
      this.jawMesh = new THREE.Mesh(jawGeom, teethMat);
      this.jawMesh.position.set(0, -s.y * 0.25, s.z * 0.2);
      this.jawMesh.castShadow = true;
      this.headGroup.add(this.jawMesh);
      this.jawRestY = this.jawMesh.position.y;
      this.jawRestZ = this.jawMesh.position.z;
    }
  }

  private resizeCanvas(): void {
    const container = this.rendererContainer.nativeElement;
    const width = container.clientWidth;
    const height = container.clientHeight;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private randomBlinkTime(): number {
    return performance.now() + 2000 + Math.random() * 4000;
  }

  private createEyeInfo(mesh: THREE.Mesh): EyeInfo {
    return {
      mesh,
      restScaleY: mesh.scale.y,
      blinkState: 'open',
      nextBlinkTime: this.randomBlinkTime(),
      blinkStartTime: performance.now(),
      blinkDuration: 160,      // close/open transition duration (ms)
      closeHoldDuration: 120,  // hold fully closed (ms)
      closeHoldStartedAt: 0,
      openStartedAt: 0,
    };
  }

  private triggerBlink(eye: EyeInfo): void {
    eye.blinkState = 'closing';
    eye.blinkStartTime = performance.now();
  }

  private getPhonemeShape(text: string, charIndex: number): number {
    if (charIndex < 0 || charIndex >= text.length) return 0;
    const char = text[charIndex].toLowerCase();
    const vowels = 'aeiouáéíóúàèìòù';
    const nasalConsonants = 'm b p';
    const fricatives = 's f v th z sh j ch';
    const stops = 't d k g n l r';

    if (vowels.includes(char)) {
      return 0.18 + Math.random() * 0.07;
    } else if (nasalConsonants.includes(char)) {
      return 0.02 + Math.random() * 0.03;
    } else if (fricatives.includes(char)) {
      return 0.06 + Math.random() * 0.06;
    } else if (stops.includes(char)) {
      return 0.01 + Math.random() * 0.02;
    }
    return 0.05 + Math.random() * 0.05;
  }

  private easeInOutCubic(t: number): number {
    const clamped = Math.min(1, Math.max(0, t));
    return clamped < 0.5 ? 4 * clamped * clamped * clamped : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
  }

  private easeOutCubic(t: number): number {
    const clamped = Math.min(1, Math.max(0, t));
    return 1 - Math.pow(1 - clamped, 3);
  }

  public switchDesign(mode: DesignMode): void {
    if (mode === this.designMode) return;
    this.designMode = mode;
    // Dispose existing head meshes/materials before recreating
    if (this.headGroup) {
      this.headGroup.children.forEach(child => {
        if (child instanceof THREE.Mesh) {
          if (child.geometry) child.geometry.dispose();
          if (child.material) child.material.dispose();
        }
      });
    }
    if (mode === 'procedural') {
      this.createProceduralHead();
    } else {
      this.loadHeadModel();
    }
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());
    const now = performance.now();

    if (this.isSpeaking) {
      this.lastFaceTime = now;
    }

    if (this.jawMesh) {
      const targetOpen = this.isSpeaking ? this.targetMouthOpen : this.manualJawOpen;
      this.mouthOpenValue += (targetOpen - this.mouthOpenValue) * 0.25;

      const jawDrop = this.mouthOpenValue;
      const jawForward = this.mouthOpenValue * 0.3;
      this.jawMesh.position.y = this.jawRestY - jawDrop;
      this.jawMesh.position.z = this.jawRestZ + jawForward;
    }

    if (this.lipTopMesh) {
      const lipDrop = this.mouthOpenValue * 0.15;
      const lipForward = this.mouthOpenValue * 0.2;
      this.lipTopMesh.position.y = this.lipRestY - lipDrop;
      this.lipTopMesh.position.z = 0.38 + lipForward;
    }

    if (this.lipBottomMesh) {
      const lipDrop = this.mouthOpenValue * 0.3;
      const lipForward = this.mouthOpenValue * 0.25;
      this.lipBottomMesh.position.y = this.lipRestY - lipDrop;
      this.lipBottomMesh.position.z = 0.42 + lipForward;
    }

    if (this.headGroup && this.eyeMeshes.length > 0) {
      const isIdle = (now - this.lastFaceTime) > 3000;

      let idleSwayY = 0;
      let idleSwayX = 0;
      let speakingNod = 0;
      let speakingTilt = 0;

      if (isIdle && !this.isSpeaking && this.enableIdleSway) {
        idleSwayY = Math.sin(now * 0.0008) * 0.025;
        idleSwayX = Math.sin(now * 0.0012) * 0.012;
      } else if (this.isSpeaking) {
        const speakTime = (now - this.speakingStartTime) / 1000;
        const jawFactor = 0.4 + this.mouthOpenValue * 0.6;
        speakingTilt = Math.sin(speakTime * 1.5) * 0.04 * jawFactor + Math.sin(speakTime * 2.3) * 0.02;
        speakingNod = Math.sin(speakTime * 2.0) * 0.02 * jawFactor + Math.sin(speakTime * 3.1) * 0.01;
      }

      this.headGroup.rotation.y = this.headRestRotation.y + idleSwayY + speakingTilt;
      this.headGroup.rotation.x = this.headRestRotation.x + idleSwayX + speakingNod;
      this.headGroup.rotation.z = Math.sin(now * 0.001) * 0.008;
    }

    if (this.eyeMeshes.length > 0 && this.enableBlink) {
      for (const eye of this.eyeMeshes) {
        // Determine current phase based on blink state and elapsed time since state began.
        let now = performance.now();
        const state = eye.blinkState;

        if (state === 'open') {
          // Trigger next blink when user presses enter or boundary event fires.
          if (now >= eye.nextBlinkTime && eye.blinkState === 'open') {
            this.triggerBlink(eye);
          }
        } else if (state === 'closing') {
          const elapsed = now - eye.blinkStartTime;
          if (elapsed >= eye.blinkDuration) {
            eye.blinkState = 'closed';
            eye.closeHoldStartedAt = now;
          } else {
            const t = elapsed / eye.blinkDuration;
            const closeAmount = this.easeInOutCubic(t);
            eye.mesh.scale.y = eye.restScaleY * (1 - closeAmount * 0.9);
          }
        } else if (state === 'closed') {
          const elapsed = now - eye.closeHoldStartedAt;
          if (elapsed >= eye.closeHoldDuration) {
            eye.blinkState = 'opening';
            eye.openStartedAt = now;
          } else {
            const t = elapsed / eye.closeHoldDuration;
            const openAmount = this.easeOutCubic(t);
            eye.mesh.scale.y = eye.restScaleY * (0.1 + openAmount * 0.9);
          }
        } else if (state === 'opening') {
          const elapsed = now - eye.openStartedAt;
          if (elapsed >= eye.blinkDuration) {
            eye.blinkState = 'open';
            eye.mesh.scale.y = eye.restScaleY;
            eye.nextBlinkTime = this.randomBlinkTime();
          } else {
            const t = elapsed / eye.blinkDuration;
            const openAmount = this.easeOutCubic(t);
            eye.mesh.scale.y = eye.restScaleY * (0.1 + openAmount * 0.9);
          }
        }
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  generateSpeech(): void {
    const inputEl = this.speechInput?.nativeElement;
    const speechInput = inputEl ? inputEl.value : '';
    if (!speechInput.trim()) {
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();

      this.isSpeaking = true;
      this.speakingStartTime = performance.now();
      this.targetMouthOpen = this.getPhonemeShape(speechInput, 0);

      const utterance = new SpeechSynthesisUtterance(speechInput);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;

      utterance.onboundary = (event) => {
        if (event.name === 'word' || event.name === 'phoneme') {
          this.targetMouthOpen = this.getPhonemeShape(speechInput, event.charIndex);
        }
      };

      utterance.onend = () => {
        this.isSpeaking = false;
        this.targetMouthOpen = 0;
      };

      utterance.onerror = () => {
        this.isSpeaking = false;
        this.targetMouthOpen = 0;
      };

      window.speechSynthesis.speak(utterance);
    }
  }
}
