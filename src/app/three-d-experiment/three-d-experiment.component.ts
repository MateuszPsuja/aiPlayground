import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy, HostListener } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three-stdlib';

@Component({
  selector: 'app-three-d-experiment',
  templateUrl: './three-d-experiment.component.html',
  styleUrls: ['./three-d-experiment.component.scss']
})
export class ThreeDExperimentComponent implements AfterViewInit, OnDestroy {
  @ViewChild('rendererContainer', { static: true })
  rendererContainer!: ElementRef<HTMLDivElement>;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private animationId!: number;
  private head!: THREE.Group;
  private jaw!: THREE.Mesh;
  private isSpeaking: boolean = false;
  private mouthOpenValue: number = 0;
  private controls!: OrbitControls;

  ngAfterViewInit(): void {
    this.initThree();
    this.animate();
  }

  @HostListener('window:resize', ['$event'])
  onWindowResize() {
    this.resizeCanvas();
  }

  private initThree(): void {
    // Get container dimensions and clear its content
    const container = this.rendererContainer.nativeElement;
    container.innerHTML = ''; // Clear previous canvas if any
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Scene setup
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB);

    // Camera setup
    this.camera = new THREE.PerspectiveCamera(
      75,
      width / height,
      0.1,
      1000
    );
    this.camera.position.set(0, 1.5, 3);
    this.camera.lookAt(0, 1.0, 0); // Look at the head's y-position instead of (0,0,0)

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(this.renderer.domElement);

    // Add lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(5, 5, 5);
    this.scene.add(directionalLight);

    // Add fill light from the other side
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
    fillLight.position.set(-5, 0, -5);
    this.scene.add(fillLight);

    // Add rim light for better definition
    const rimLight = new THREE.DirectionalLight(0xffffff, 0.4);
    rimLight.position.set(0, 3, -5);
    this.scene.add(rimLight);

    // Add OrbitControls for camera manipulation
    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.rotateSpeed = 1; // changed from -1 to 1

    // Keep a reference to the controls
    this.controls = controls;

    // Create simplified head
    this.createSimplifiedHead();
  }

  private resizeCanvas() {
    const container = this.rendererContainer.nativeElement;
    const width = container.clientWidth;
    const height = container.clientHeight;

    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private createSimplifiedHead(): void {
    this.head = new THREE.Group();

    // Create head with a single geometry
    const headGeometry = new THREE.SphereGeometry(1, 32, 32);

    // Modify head vertices to make it more realistic
    for (let i = 0; i < headGeometry.attributes['position'].count; i++) {
      const x = headGeometry.attributes['position'].getX(i);
      const y = headGeometry.attributes['position'].getY(i);
      const z = headGeometry.attributes['position'].getZ(i);

      // Stretch the top of the head
      if (y > 0) {
        headGeometry.attributes['position'].setY(i, y * 1.2);
      }

      // Flatten the back of the head slightly
      if (z < 0) {
        headGeometry.attributes['position'].setZ(i, z * 0.9);
      }

      // Make the face more oval
      if (z > 0.5 && Math.abs(x) > 0.3) {
        headGeometry.attributes['position'].setX(i, x * 0.85);
      }
    }
    headGeometry.computeVertexNormals();

    // Head material with skin color
    const skinMaterial = new THREE.MeshStandardMaterial({
      color: 0xffe0bd,
      roughness: 0.7,
      metalness: 0.1,
    });

    const headMesh = new THREE.Mesh(headGeometry, skinMaterial);
    this.head.add(headMesh);

    // Add hair
    this.addHair();

    // Create simple eyes
    this.createSimpleEyes();

    // Create nose
    this.createSimpleNose();

    // Create mouth with movable jaw
    this.createSimpleMouth();

    // Position the head
    this.head.position.y = 0; // Center vertically
    this.head.position.z = 0; // Center horizontally
    this.head.scale.set(1.2, 1.2, 1.2); // Increase the size
    this.head.rotation.x = -Math.PI / 12; // rotate head in opposite direction (-15 degrees)
    this.scene.add(this.head);
  }

  private addHair(): void {
    // Create a simple hair object using a hemisphere
    const hairColor = 0x3d2314; // Dark brown

    // Simple hair as a single hemisphere
    const hairGeometry = new THREE.SphereGeometry(1.05, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);

    const hairMaterial = new THREE.MeshStandardMaterial({
      color: hairColor,
      roughness: 0.9,
      metalness: 0.0,
    });

    const hair = new THREE.Mesh(hairGeometry, hairMaterial);
    hair.position.y = 0.4;

    // Slightly adjust the hair to better fit the head
    hair.scale.set(1.05, 0.8, 1.05);
    this.head.add(hair);
  }

  private createSimpleEyes(): void {
    // Simple eyes with just whites and irises
    const eyeGeometry = new THREE.SphereGeometry(0.15, 16, 16);
    const eyeWhiteMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 0.0,
    });

    // Left eye
    const leftEye = new THREE.Mesh(eyeGeometry, eyeWhiteMaterial);
    leftEye.position.set(-0.3, 0.15, 0.9);
    this.head.add(leftEye);

    // Right eye
    const rightEye = new THREE.Mesh(eyeGeometry, eyeWhiteMaterial);
    rightEye.position.set(0.3, 0.15, 0.9);
    this.head.add(rightEye);

    // Irises
    const irisGeometry = new THREE.SphereGeometry(0.08, 16, 16);
    const irisMaterial = new THREE.MeshStandardMaterial({
      color: 0x3b60e4, // Blue iris
      roughness: 0.3,
      metalness: 0.3,
    });

    const leftIris = new THREE.Mesh(irisGeometry, irisMaterial);
    leftIris.position.set(-0.3, 0.15, 1.02);
    this.head.add(leftIris);

    const rightIris = new THREE.Mesh(irisGeometry, irisMaterial);
    rightIris.position.set(0.3, 0.15, 1.02);
    this.head.add(rightIris);

    // Simple eyebrows
    const eyebrowGeometry = new THREE.BoxGeometry(0.25, 0.04, 0.07);
    const eyebrowMaterial = new THREE.MeshStandardMaterial({
      color: 0x3d2314, // Dark brown
      roughness: 0.9,
      metalness: 0.0,
    });

    const leftEyebrow = new THREE.Mesh(eyebrowGeometry, eyebrowMaterial);
    leftEyebrow.position.set(-0.3, 0.35, 0.9);
    leftEyebrow.rotation.x = -Math.PI * 0.05;
    this.head.add(leftEyebrow);

    const rightEyebrow = new THREE.Mesh(eyebrowGeometry, eyebrowMaterial);
    rightEyebrow.position.set(0.3, 0.35, 0.9);
    rightEyebrow.rotation.x = -Math.PI * 0.05;
    this.head.add(rightEyebrow);
  }

  private createSimpleNose(): void {
    // Create a simple nose as a small pyramid
    const noseGeometry = new THREE.ConeGeometry(0.1, 0.2, 4);
    noseGeometry.rotateX(-Math.PI * 0.5);

    const noseMaterial = new THREE.MeshStandardMaterial({
      color: 0x8B4513, // Darker brown color
      roughness: 0.7,
      metalness: 0.1,
    });

    const nose = new THREE.Mesh(noseGeometry, noseMaterial);
    nose.position.set(0, -0.1, 1);
    nose.scale.x = 1.5;
    nose.scale.y = 0.5;
    nose.rotation.x = Math.PI * 0.1; // Rotate to be more vertical
    nose.rotation.z = Math.PI * 0.5; // Rotate 90 degrees around Z-axis
    this.head.add(nose);
  }

  private createSimpleMouth(): void {
    // Create a simple mouth with movable jaw
    const lipColor = 0xd5695a;

    // Upper lip
    const upperLipGeometry = new THREE.BoxGeometry(0.4, 0.05, 0.1);
    upperLipGeometry.translate(0, 0, 0.05);

    const lipMaterial = new THREE.MeshStandardMaterial({
      color: lipColor,
      roughness: 0.6,
      metalness: 0.1,
    });

    const upperLip = new THREE.Mesh(upperLipGeometry, lipMaterial);
    upperLip.position.set(0, -0.4, 0.9);
    upperLip.rotation.x = Math.PI * 0.1;
    this.head.add(upperLip);

    // Jaw/lower lip that will move
    const lowerLipGeometry = new THREE.BoxGeometry(0.4, 0.05, 0.1);
    lowerLipGeometry.translate(0, 0, 0.05);

    this.jaw = new THREE.Mesh(lowerLipGeometry, lipMaterial);
    this.jaw.position.set(0, -0.5, 0.9);
    this.jaw.rotation.x = -Math.PI * 0.1;
    this.head.add(this.jaw);
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());

    // Animate mouth for speech
    if (this.isSpeaking) {
      // Random mouth movement for speaking
      const oscillation = Math.sin(Date.now() * 0.01);
      const randomJitter = Math.sin(Date.now() * 0.03) * 0.02;
      this.mouthOpenValue = 0.12 + oscillation * 0.1 + randomJitter;
      this.jaw.position.y = -0.5 - this.mouthOpenValue;
    } else {
      // Return to closed position
      this.mouthOpenValue = Math.max(0, this.mouthOpenValue - 0.008);
      this.jaw.position.y = -0.5 - this.mouthOpenValue;
    }

    // Removed auto rotation for head to keep it fixed facing the camera

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  generateSpeech(): void {
    const speechInput = (document.getElementById('speechInput') as HTMLInputElement).value;
    if (!speechInput.trim()) {
      console.log('No text to speak');
      return;
    }

    console.log('Generating speech for:', speechInput);

    // Simulate speech duration based on text length
    const speechDuration = Math.max(2, speechInput.length * 80); // milliseconds per character

    // Start mouth animation
    this.isSpeaking = true;

    // End mouth animation after calculated duration
    setTimeout(() => {
      this.isSpeaking = false;
    }, speechDuration);

    // Use browser's built-in speech synthesis
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(speechInput);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;
      window.speechSynthesis.speak(utterance);
    } else {
      console.log('Speech synthesis not supported in this browser');
    }
  }

  ngOnDestroy(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}

