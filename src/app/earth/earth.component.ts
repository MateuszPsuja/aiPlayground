import { Component, ElementRef, OnDestroy, AfterViewInit, ViewChild, HostListener, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EarthTexturesService } from './earth-textures.service';
import { EarthTraffic } from './earth-traffic';
import { EarthCitiesLayer, EarthCity } from './earth-cities';

@Component({
  selector: 'app-earth',
  templateUrl: './earth.component.html',
  styleUrls: ['./earth.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: []
})
export class EarthComponent implements AfterViewInit, OnDestroy {
  @ViewChild('earthCanvas') private canvasRef!: ElementRef;

  title = 'Earth Visualization';
  isLoading = true;
  isRotating = true;
  rotationSpeed = 1;
  showClouds = true;
  showNightLights = true;
  showPlanes = true;
  showSatellites = true;
  showShips = true;
  showCities = true;
  hasNightLights = false;
  hoveredCity: EarthCity | null = null;
  tooltipX = 0;
  tooltipY = 0;

  private texturesService = inject(EarthTexturesService);
  private cdr = inject(ChangeDetectorRef);
  private camera!: THREE.PerspectiveCamera;
  private scene!: THREE.Scene;
  private renderer!: THREE.WebGLRenderer;
  private earth!: THREE.Mesh;
  private controls!: OrbitControls;
  private animationId = 0;
  private cloudMesh!: THREE.Mesh;
  private starField!: THREE.Points;
  private nightLightsMesh!: THREE.Mesh;
  private traffic?: EarthTraffic;
  private cities?: EarthCitiesLayer;
  private cityRaycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerInside = false;

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.initThreeJs();
      this.createStarField();
      this.addLights();
      this.loadTexturesAndCreateEarth();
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
    return this.canvasRef.nativeElement.parentElement?.clientWidth || 800;
  }

  private getCanvasHeight(): number {
    return this.canvasRef.nativeElement.parentElement?.clientHeight || 600;
  }

  private initThreeJs(): void {
    this.scene = new THREE.Scene();

    const width = this.getCanvasWidth();
    const height = this.getCanvasHeight();
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
    this.camera.position.z = 10;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvasRef.nativeElement,
      antialias: true
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.rotateSpeed = 0.5;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 20;
  }

  private async loadTexturesAndCreateEarth(): Promise<void> {
    try {
      const [dayTexture, bumpTexture, specularTexture, cloudTexture, nightTexture] = await Promise.all([
        this.texturesService.getDayTexture(),
        this.texturesService.getBumpTexture(),
        this.texturesService.getSpecularTexture(),
        this.texturesService.getCloudTexture(),
        this.texturesService.getNightTexture(),
      ]);

      this.createEarth(dayTexture, bumpTexture, specularTexture, cloudTexture, nightTexture);
    } catch (error) {
      console.error('Failed to load Earth textures:', error);
      const [dayTexture, bumpTexture, specularTexture, cloudTexture] = await Promise.all([
        this.texturesService.getDayTexture(),
        this.texturesService.getBumpTexture(),
        this.texturesService.getSpecularTexture(),
        this.texturesService.getCloudTexture(),
      ]);
      this.createEarth(dayTexture, bumpTexture, specularTexture, cloudTexture, null);
    } finally {
      this.isLoading = false;
      this.cdr.markForCheck();
      this.animate();
    }
  }

  private createEarth(
    dayTexture: THREE.Texture,
    bumpTexture: THREE.Texture,
    specularTexture: THREE.Texture,
    cloudTexture: THREE.Texture,
    nightTexture: THREE.Texture | null
  ): void {
    this.hasNightLights = nightTexture !== null;
    const geometry = new THREE.SphereGeometry(4, 128, 128);

    const earthMaterial = new THREE.MeshPhongMaterial({
      map: dayTexture,
      bumpMap: bumpTexture,
      bumpScale: 0.15,
      specularMap: specularTexture,
      specular: new THREE.Color(0xaaaaaa),
      shininess: 35
    });

    this.earth = new THREE.Mesh(geometry, earthMaterial);
    this.earth.rotation.x = THREE.MathUtils.degToRad(23.5);
    this.scene.add(this.earth);

    // Night lights layer
    if (nightTexture) {
      const nightGeometry = new THREE.SphereGeometry(4.02, 128, 128);
      const nightMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uLightDir: { value: new THREE.Vector3(5, 3, 5).normalize() }
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec2 vUv;
          void main() {
            vNormal = normalize(mat3(modelMatrix) * normal);
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uLightDir;
          varying vec3 vNormal;
          varying vec2 vUv;
          uniform sampler2D uNightTexture;
          void main() {
            float lightDot = dot(vNormal, uLightDir);
            float nightFactor = smoothstep(-0.1, -0.4, lightDot);
            vec4 nightColor = texture2D(uNightTexture, vUv);
            float intensity = nightColor.r * nightFactor;
            gl_FragColor = vec4(nightColor.rgb * 2.2, intensity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      nightMaterial.uniforms['uNightTexture'] = { value: nightTexture };
      this.nightLightsMesh = new THREE.Mesh(nightGeometry, nightMaterial);
      this.earth.add(this.nightLightsMesh);
    }

    // Cloud layer
    const cloudGeometry = new THREE.SphereGeometry(4.08, 128, 128);
    const cloudMaterial = new THREE.MeshPhongMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.cloudMesh = new THREE.Mesh(cloudGeometry, cloudMaterial);
    this.earth.add(this.cloudMesh);

    // Atmosphere glow with custom Fresnel shader
    const atmosphereGeometry = new THREE.SphereGeometry(4.5, 64, 64);
    const atmosphereMaterial = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        uniform vec3 uLightDir;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPosition);
          float rim = 1.0 - max(dot(viewDir, vNormal), 0.0);
          rim = pow(rim, 3.0);

          float lightDot = max(dot(vNormal, uLightDir), 0.0);
          float dayFactor = smoothstep(0.1, 0.5, lightDot);

          vec3 dayColor = mix(vec3(0.3, 0.6, 1.0), vec3(0.5, 0.8, 1.0), rim);
          vec3 nightColor = vec3(0.05, 0.1, 0.3);
          vec3 color = mix(nightColor, dayColor, dayFactor);

          float alpha = rim * (0.15 + 0.12 * dayFactor);
          gl_FragColor = vec4(color, alpha);
        }
      `,
      uniforms: {
        uLightDir: { value: new THREE.Vector3(5, 3, 5).normalize() }
      },
      side: THREE.FrontSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
    this.scene.add(atmosphereMesh);

    // Outer glow halo
    const haloGeometry = new THREE.SphereGeometry(4.8, 64, 64);
    const haloMaterial = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        uniform vec3 uLightDir;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPosition);
          float rim = 1.0 - max(dot(viewDir, vNormal), 0.0);
          rim = pow(rim, 5.0);

          float lightDot = max(dot(vNormal, uLightDir), 0.0);
          float dayFactor = smoothstep(0.0, 0.6, lightDot);

          vec3 color = mix(vec3(0.02, 0.05, 0.15), vec3(0.3, 0.6, 1.0), dayFactor);
          float alpha = rim * 0.1 * (0.2 + 0.5 * dayFactor);
          gl_FragColor = vec4(color, alpha);
        }
      `,
      uniforms: {
        uLightDir: { value: new THREE.Vector3(5, 3, 5).normalize() }
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const haloMesh = new THREE.Mesh(haloGeometry, haloMaterial);
    this.scene.add(haloMesh);

    this.traffic = new EarthTraffic(this.scene, this.earth);
    this.traffic.build();

    this.cities = new EarthCitiesLayer(this.earth);
    this.cities.build();
  }

  private createStarField(): void {
    const starsGeometry = new THREE.BufferGeometry();
    const count = 6000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const radius = 200 + Math.random() * 800;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i3 + 2] = radius * Math.cos(phi);

      const temp = Math.random();
      if (temp > 0.9) {
        colors[i3] = 0.8; colors[i3 + 1] = 0.85; colors[i3 + 2] = 1.0;
      } else if (temp > 0.7) {
        colors[i3] = 1.0; colors[i3 + 1] = 0.95; colors[i3 + 2] = 0.8;
      } else {
        colors[i3] = 1.0; colors[i3 + 1] = 1.0; colors[i3 + 2] = 1.0;
      }

      sizes[i] = Math.random() * 2.5 + 0.5;
    }

    starsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starsGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    starsGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const starMaterial = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `
        attribute float size;
        varying vec3 vColor;
        varying float vSize;
        void main() {
          vColor = color;
          vSize = size;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.starField = new THREE.Points(starsGeometry, starMaterial);
    this.scene.add(this.starField);
  }

  private addLights(): void {
    const ambientLight = new THREE.AmbientLight(0x6688aa, 1.4);
    this.scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0x99ccff, 0x557733, 1.2);
    this.scene.add(hemiLight);

    const directionalLight = new THREE.DirectionalLight(0xfff5e6, 1.4);
    directionalLight.position.set(8, 5, 6);
    this.scene.add(directionalLight);

    const fillLight1 = new THREE.DirectionalLight(0x6699cc, 0.8);
    fillLight1.position.set(-6, 3, -5);
    this.scene.add(fillLight1);

    const fillLight2 = new THREE.DirectionalLight(0x77aaee, 0.6);
    fillLight2.position.set(4, -5, 7);
    this.scene.add(fillLight2);

    const fillLight3 = new THREE.DirectionalLight(0x5588bb, 0.7);
    fillLight3.position.set(-4, 6, -3);
    this.scene.add(fillLight3);
  }

  private animate(): void {
    this.animationId = requestAnimationFrame(() => this.animate());

    if (this.isRotating) {
      this.earth.rotation.y += 0.002 * this.rotationSpeed;
      this.cloudMesh.rotation.y += 0.0008 * this.rotationSpeed;
    }

    this.traffic?.update();
    this.cities?.update();
    this.updateCityHover();

    if (this.starField) {
      this.starField.rotation.y += 0.0001;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    this.pointerInside = true;
    this.pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );

    const parent = canvas.parentElement;
    const width = parent?.clientWidth ?? rect.width;
    const height = parent?.clientHeight ?? rect.height;
    this.tooltipX = Math.max(8, Math.min(event.clientX - rect.left + 14, width - 180));
    this.tooltipY = Math.max(8, Math.min(event.clientY - rect.top + 14, height - 70));
  }

  @HostListener('pointerleave')
  onPointerLeave(): void {
    this.pointerInside = false;
  }

  private updateCityHover(): void {
    if (!this.cities || !this.showCities || !this.pointerInside) {
      if (this.hoveredCity) {
        this.hoveredCity = null;
        this.cdr.markForCheck();
      }
      return;
    }

    this.cityRaycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.cityRaycaster.intersectObjects(this.cities.getPickables(), false);

    let city: EarthCity | null = null;
    if (hits.length > 0) {
      const earthHits = this.cityRaycaster.intersectObject(this.earth, false);
      if (earthHits.length === 0 || earthHits[0].distance > hits[0].distance + 0.001) {
        city = this.cities.getCity(hits[0].object) ?? null;
      }
    }

    const changed = city !== this.hoveredCity;
    this.hoveredCity = city;
    if (changed) {
      this.cdr.markForCheck();
    }

    const canvas = this.canvasRef?.nativeElement;
    if (canvas) {
      canvas.style.cursor = city ? 'pointer' : '';
    }
  }

  toggleRotation(): void {
    this.isRotating = !this.isRotating;
  }

  setRotationSpeed(event: Event): void {
    this.rotationSpeed = Number((event.target as HTMLInputElement).value);
  }

  toggleClouds(): void {
    this.showClouds = !this.showClouds;
    if (this.cloudMesh) {
      this.cloudMesh.visible = this.showClouds;
    }
  }

  toggleNightLights(): void {
    if (!this.hasNightLights) {
      return;
    }
    this.showNightLights = !this.showNightLights;
    if (this.nightLightsMesh) {
      this.nightLightsMesh.visible = this.showNightLights;
    }
  }

  togglePlanes(): void {
    this.showPlanes = !this.showPlanes;
    this.traffic?.setVisible('planes', this.showPlanes);
  }

  toggleSatellites(): void {
    this.showSatellites = !this.showSatellites;
    this.traffic?.setVisible('satellites', this.showSatellites);
  }

  toggleShips(): void {
    this.showShips = !this.showShips;
    this.traffic?.setVisible('ships', this.showShips);
  }

  toggleCities(): void {
    this.showCities = !this.showCities;
    this.cities?.setVisible(this.showCities);
    if (!this.showCities && this.hoveredCity) {
      this.hoveredCity = null;
    }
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

    this.traffic?.dispose();
    this.cities?.dispose();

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

    if (this.starField) {
      this.starField.geometry.dispose();
      (this.starField.material as THREE.Material).dispose();
    }

    if (this.renderer) {
      this.renderer.dispose();
    }
  }
}
