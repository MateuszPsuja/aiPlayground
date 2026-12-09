import * as THREE from 'three';

export type TrafficLayer = 'planes' | 'satellites' | 'ships';

interface SurfaceTrafficState {
  mesh: THREE.Group;
  a: THREE.Vector3;
  b: THREE.Vector3;
  axis: THREE.Vector3;
  omega: number;
  t: number;
  speed: number;
  maxLatDeg: number;
}

interface SatelliteState {
  pivot: THREE.Group;
  mesh: THREE.Group;
  radius: number;
  speed: number;
  phase: number;
}

const PLANE_COUNT = 6;
const SHIP_COUNT = 8;
const SATELLITE_COUNT = 10;

const PLANE_RADIUS = 4.15;
const SHIP_RADIUS = 4.02;
const SATELLITE_MIN_RADIUS = 4.7;
const SATELLITE_MAX_RADIUS = 5.3;

const PLANE_SPEED_MIN = 0.0015;
const PLANE_SPEED_MAX = 0.002;
const SHIP_SPEED = 0.0008;
const SATELLITE_SPEED_MIN = 0.003;
const SATELLITE_SPEED_MAX = 0.006;

const LOCAL_Y = new THREE.Vector3(0, 1, 0);

export class EarthTraffic {
  private planesGroup = new THREE.Group();
  private shipsGroup = new THREE.Group();
  private satellitesGroup = new THREE.Group();

  private planes: SurfaceTrafficState[] = [];
  private ships: SurfaceTrafficState[] = [];
  private satellites: SatelliteState[] = [];

  private tmpP = new THREE.Vector3();
  private tmpUp = new THREE.Vector3();
  private tmpForward = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpMatrix = new THREE.Matrix4();

  constructor(
    private scene: THREE.Scene,
    private earth: THREE.Mesh
  ) {}

  build(): void {
    this.earth.add(this.planesGroup);
    this.earth.add(this.shipsGroup);
    this.scene.add(this.satellitesGroup);

    this.buildPlanes();
    this.buildShips();
    this.buildSatellites();
  }

  update(): void {
    this.updateSurfaceTraffic(this.planes, PLANE_RADIUS);
    this.updateSurfaceTraffic(this.ships, SHIP_RADIUS);

    for (const sat of this.satellites) {
      sat.pivot.rotateOnAxis(LOCAL_Y, sat.speed);
      sat.mesh.rotation.y += 0.004;
    }
  }

  setVisible(layer: TrafficLayer, visible: boolean): void {
    if (layer === 'planes') {
      this.planesGroup.visible = visible;
    } else if (layer === 'satellites') {
      this.satellitesGroup.visible = visible;
    } else {
      this.shipsGroup.visible = visible;
    }
  }

  dispose(): void {
    for (const group of [this.planesGroup, this.shipsGroup, this.satellitesGroup]) {
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (object.material instanceof THREE.Material) {
            object.material.dispose();
          } else if (Array.isArray(object.material)) {
            object.material.forEach((material) => material.dispose());
          }
        }
      });
      group.clear();
    }

    this.planes = [];
    this.ships = [];
    this.satellites = [];
  }

  private buildPlanes(): void {
    for (let i = 0; i < PLANE_COUNT; i++) {
      const mesh = this.createPlaneMesh();
      this.planesGroup.add(mesh);
      this.planes.push(this.createSurfaceState(mesh, PLANE_RADIUS, 85, PLANE_SPEED_MIN, PLANE_SPEED_MAX));
    }
  }

  private buildShips(): void {
    for (let i = 0; i < SHIP_COUNT; i++) {
      const mesh = this.createShipMesh();
      this.shipsGroup.add(mesh);
      this.ships.push(this.createSurfaceState(mesh, SHIP_RADIUS, 70, SHIP_SPEED, SHIP_SPEED));
    }
  }

  private buildSatellites(): void {
    for (let i = 0; i < SATELLITE_COUNT; i++) {
      const mesh = this.createSatelliteMesh();
      const pivot = new THREE.Group();
      const inclination = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-65, 65, Math.random()));
      const node = Math.random() * Math.PI * 2;
      pivot.rotation.set(inclination, node, 0);

      const radius = THREE.MathUtils.lerp(SATELLITE_MIN_RADIUS, SATELLITE_MAX_RADIUS, Math.random());
      mesh.position.set(radius, 0, 0);
      pivot.add(mesh);
      this.satellitesGroup.add(pivot);

      const phase = Math.random() * Math.PI * 2;
      pivot.rotateOnAxis(LOCAL_Y, phase);

      this.satellites.push({
        pivot,
        mesh,
        radius,
        speed: THREE.MathUtils.lerp(SATELLITE_SPEED_MIN, SATELLITE_SPEED_MAX, Math.random()),
        phase
      });
    }
  }

  private createSurfaceState(
    mesh: THREE.Group,
    radius: number,
    maxLatDeg: number,
    speedMin: number,
    speedMax: number
  ): SurfaceTrafficState {
    const { a, b, axis, omega } = this.randomPair(maxLatDeg);
    mesh.position.copy(a).multiplyScalar(radius);
    return {
      mesh,
      a,
      b,
      axis,
      omega,
      t: Math.random(),
      speed: THREE.MathUtils.lerp(speedMin, speedMax, Math.random()),
      maxLatDeg
    };
  }

  private updateSurfaceTraffic(states: SurfaceTrafficState[], radius: number): void {
    for (const s of states) {
      s.t += s.speed;
      if (s.t >= 1) {
        this.respawn(s);
      }

      const angle = s.t * s.omega;
      this.tmpP.copy(s.a).applyAxisAngle(s.axis, angle);
      s.mesh.position.copy(this.tmpP).multiplyScalar(radius);

      this.tmpUp.copy(this.tmpP).normalize();
      this.tmpForward.copy(s.axis).cross(this.tmpUp).normalize();
      this.tmpRight.copy(this.tmpUp).cross(this.tmpForward);
      this.tmpMatrix.makeBasis(this.tmpRight, this.tmpUp, this.tmpForward);
      s.mesh.quaternion.setFromRotationMatrix(this.tmpMatrix);
    }
  }

  private respawn(s: SurfaceTrafficState): void {
    const pair = this.randomPair(s.maxLatDeg);
    s.a.copy(pair.a);
    s.b.copy(pair.b);
    s.axis.copy(pair.axis);
    s.omega = pair.omega;
    s.t = 0;
  }

  private randomPair(maxLatDeg: number): {
    a: THREE.Vector3;
    b: THREE.Vector3;
    axis: THREE.Vector3;
    omega: number;
  } {
    const a = this.randomDirection(maxLatDeg);
    let axis: THREE.Vector3;
    do {
      const rand = this.randomDirection(90);
      axis = rand.cross(a);
    } while (axis.lengthSq() < 1e-6);
    axis.normalize();

    const omega = 0.6 + Math.random() * 1.4;
    const b = a.clone().applyAxisAngle(axis, omega);
    return { a, b, axis, omega };
  }

  private randomDirection(maxLatDeg: number): THREE.Vector3 {
    const maxLat = THREE.MathUtils.degToRad(maxLatDeg);
    const y = THREE.MathUtils.lerp(-Math.sin(maxLat), Math.sin(maxLat), Math.random());
    const r = Math.sqrt(1 - y * y);
    const theta = Math.random() * Math.PI * 2;
    return new THREE.Vector3(r * Math.cos(theta), y, r * Math.sin(theta));
  }

  private createPlaneMesh(): THREE.Group {
    const group = new THREE.Group();
    const material = new THREE.MeshPhongMaterial({
      color: 0xd8dde2,
      emissive: 0x0a0f14,
      shininess: 30
    });

    const fuselageGeometry = new THREE.CapsuleGeometry(0.01, 0.06, 4, 8);
    fuselageGeometry.rotateX(Math.PI / 2);
    const fuselage = new THREE.Mesh(fuselageGeometry, material);
    group.add(fuselage);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.002, 0.022), material);
    wing.position.z = -0.004;
    group.add(wing);

    const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.002, 0.012), material);
    tailPlane.position.z = -0.032;
    group.add(tailPlane);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.018, 0.012), material);
    fin.position.set(0, 0.01, -0.032);
    group.add(fin);

    return group;
  }

  private createShipMesh(): THREE.Group {
    const group = new THREE.Group();
    const material = new THREE.MeshPhongMaterial({ color: 0x6a7480, shininess: 10 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, 0.07), material);
    group.add(hull);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.009, 0.02), material);
    cabin.position.set(0, 0.011, -0.016);
    group.add(cabin);

    return group;
  }

  private createSatelliteMesh(): THREE.Group {
    const group = new THREE.Group();
    const bodyMaterial = new THREE.MeshPhongMaterial({ color: 0x9aa4ad, shininess: 20 });
    const panelMaterial = new THREE.MeshPhongMaterial({ color: 0x2b4a7a, shininess: 60 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.03), bodyMaterial);
    group.add(body);

    const panelGeometry = new THREE.BoxGeometry(0.036, 0.001, 0.02);
    const leftPanel = new THREE.Mesh(panelGeometry, panelMaterial);
    leftPanel.position.x = -0.036;
    group.add(leftPanel);

    const rightPanel = new THREE.Mesh(panelGeometry, panelMaterial);
    rightPanel.position.x = 0.036;
    group.add(rightPanel);

    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), bodyMaterial);
    dish.position.set(0, 0.016, 0.01);
    group.add(dish);

    return group;
  }
}