import * as THREE from 'three';

export interface EarthCity {
  name: string;
  country: string;
  cc: string;
  lat: number;
  lon: number;
  populationM: number;
}

export const BIGGEST_CITIES: EarthCity[] = [
  { name: 'Tokyo', country: 'Japan', cc: 'JP', lat: 35.68, lon: 139.69, populationM: 37.1 },
  { name: 'Delhi', country: 'India', cc: 'IN', lat: 28.61, lon: 77.21, populationM: 33.8 },
  { name: 'Shanghai', country: 'China', cc: 'CN', lat: 31.23, lon: 121.47, populationM: 29.9 },
  { name: 'Dhaka', country: 'Bangladesh', cc: 'BD', lat: 23.81, lon: 90.41, populationM: 23.9 },
  { name: 'São Paulo', country: 'Brazil', cc: 'BR', lat: -23.55, lon: -46.63, populationM: 22.8 },
  { name: 'Cairo', country: 'Egypt', cc: 'EG', lat: 30.04, lon: 31.24, populationM: 22.8 },
  { name: 'Mexico City', country: 'Mexico', cc: 'MX', lat: 19.43, lon: -99.13, populationM: 22.5 },
  { name: 'Beijing', country: 'China', cc: 'CN', lat: 39.9, lon: 116.41, populationM: 21.8 },
  { name: 'Mumbai', country: 'India', cc: 'IN', lat: 19.08, lon: 72.88, populationM: 21.7 },
  { name: 'New York', country: 'United States', cc: 'US', lat: 40.71, lon: -74.01, populationM: 19.5 },
  { name: 'Osaka', country: 'Japan', cc: 'JP', lat: 34.69, lon: 135.5, populationM: 19.0 },
  { name: 'Chongqing', country: 'China', cc: 'CN', lat: 29.56, lon: 106.55, populationM: 17.8 },
  { name: 'Karachi', country: 'Pakistan', cc: 'PK', lat: 24.86, lon: 67.01, populationM: 17.6 },
  { name: 'Istanbul', country: 'Turkey', cc: 'TR', lat: 41.01, lon: 28.98, populationM: 15.8 },
  { name: 'Buenos Aires', country: 'Argentina', cc: 'AR', lat: -34.6, lon: -58.38, populationM: 15.6 },
  { name: 'Kolkata', country: 'India', cc: 'IN', lat: 22.57, lon: 88.36, populationM: 15.5 },
  { name: 'Lagos', country: 'Nigeria', cc: 'NG', lat: 6.52, lon: 3.38, populationM: 15.4 },
  { name: 'Manila', country: 'Philippines', cc: 'PH', lat: 14.6, lon: 120.98, populationM: 14.7 },
  { name: 'Rio de Janeiro', country: 'Brazil', cc: 'BR', lat: -22.91, lon: -43.17, populationM: 12.3 },
  { name: 'Moscow', country: 'Russia', cc: 'RU', lat: 55.76, lon: 37.62, populationM: 12.7 },
  { name: 'London', country: 'United Kingdom', cc: 'GB', lat: 51.51, lon: -0.13, populationM: 14.8 },
  { name: 'Paris', country: 'France', cc: 'FR', lat: 48.86, lon: 2.35, populationM: 13.1 },
  { name: 'Berlin', country: 'Germany', cc: 'DE', lat: 52.52, lon: 13.4, populationM: 6.1 },
  { name: 'Madrid', country: 'Spain', cc: 'ES', lat: 40.42, lon: -3.7, populationM: 6.8 },
  { name: 'Rome', country: 'Italy', cc: 'IT', lat: 41.9, lon: 12.5, populationM: 4.3 },
  { name: 'Amsterdam', country: 'Netherlands', cc: 'NL', lat: 52.37, lon: 4.9, populationM: 2.5 },
  { name: 'Vienna', country: 'Austria', cc: 'AT', lat: 48.21, lon: 16.37, populationM: 2.0 },
  { name: 'Brussels', country: 'Belgium', cc: 'BE', lat: 50.85, lon: 4.35, populationM: 2.1 },
  { name: 'Stockholm', country: 'Sweden', cc: 'SE', lat: 59.33, lon: 18.07, populationM: 2.4 },
  { name: 'Athens', country: 'Greece', cc: 'GR', lat: 37.98, lon: 23.73, populationM: 3.1 },
  { name: 'Prague', country: 'Czechia', cc: 'CZ', lat: 50.08, lon: 14.44, populationM: 2.6 },
  { name: 'Budapest', country: 'Hungary', cc: 'HU', lat: 47.5, lon: 19.04, populationM: 3.0 },
  { name: 'Warsaw', country: 'Poland', cc: 'PL', lat: 52.23, lon: 21.01, populationM: 3.1 },
  { name: 'Kyiv', country: 'Ukraine', cc: 'UA', lat: 50.45, lon: 30.52, populationM: 3.0 },
  { name: 'Dublin', country: 'Ireland', cc: 'IE', lat: 53.35, lon: -6.26, populationM: 2.1 },
  { name: 'Copenhagen', country: 'Denmark', cc: 'DK', lat: 55.68, lon: 12.57, populationM: 2.1 },
  { name: 'Munich', country: 'Germany', cc: 'DE', lat: 48.14, lon: 11.58, populationM: 6.0 },
  { name: 'Zurich', country: 'Switzerland', cc: 'CH', lat: 47.38, lon: 8.54, populationM: 2.0 },
  { name: 'Seoul', country: 'South Korea', cc: 'KR', lat: 37.57, lon: 126.98, populationM: 25.5 },
  { name: 'Bangkok', country: 'Thailand', cc: 'TH', lat: 13.76, lon: 100.5, populationM: 17.1 },
  { name: 'Jakarta', country: 'Indonesia', cc: 'ID', lat: -6.21, lon: 106.85, populationM: 33.3 },
  { name: 'Sydney', country: 'Australia', cc: 'AU', lat: -33.87, lon: 151.21, populationM: 5.3 },
  { name: 'Toronto', country: 'Canada', cc: 'CA', lat: 43.65, lon: -79.38, populationM: 6.4 },
  { name: 'Tehran', country: 'Iran', cc: 'IR', lat: 35.69, lon: 51.39, populationM: 9.5 }
];

const CITY_RADIUS = 4.03;
const PIN_RADIUS = 0.022;
const HIT_RADIUS = 0.13;
const HIT_LIFT = 0.08;
const POLE_HEIGHT = 0.2;
const POLE_RADIUS = 0.004;
const FLAG_WIDTH = 0.18;
const FLAG_HEIGHT = 0.11;
const FLAG_BOTTOM = 0.09;
const FLAG_SEGMENTS_X = 14;
const FLAG_SEGMENTS_Y = 6;
const WAVE_AMPLITUDE = 0.016;
const WAVE_FREQUENCY = 45;
const WAVE_SPEED = 3;
const FLAG_URL_PREFIX = 'https://flagcdn.com/w80/';

const UP = new THREE.Vector3(0, 1, 0);

interface FlagState {
  mesh: THREE.Mesh;
  geometry: THREE.PlaneGeometry;
  base: Float32Array;
  phase: number;
}

function cityPosition(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -(radius * Math.sin(phi) * Math.cos(theta)),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

export class EarthCitiesLayer {
  private group = new THREE.Group();
  private pickables: THREE.Object3D[] = [];
  private flags: FlagState[] = [];

  constructor(private earth: THREE.Mesh) {}

  build(): void {
    this.earth.add(this.group);

    BIGGEST_CITIES.forEach((city, index) => {
      const position = cityPosition(city.lat, city.lon, CITY_RADIUS);
      const normal = position.clone().normalize();
      const marker = new THREE.Group();
      marker.position.copy(position);

      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(PIN_RADIUS, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffb454 })
      );
      marker.add(pin);

      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(HIT_RADIUS, 8, 8),
        new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
      );
      hit.position.copy(normal.clone().multiplyScalar(HIT_LIFT));
      hit.userData['city'] = city;
      marker.add(hit);
      this.pickables.push(hit);

      this.addFlag(city, marker, normal, index);

      this.group.add(marker);
    });
  }

  update(): void {
    if (!this.group.visible || this.flags.length === 0) {
      return;
    }

    const t = performance.now() * 0.001;
    for (const flag of this.flags) {
      const position = flag.geometry.attributes['position'];
      for (let i = 0; i < position.count; i++) {
        const bx = flag.base[i * 3];
        const by = flag.base[i * 3 + 1];
        const ramp = bx / FLAG_WIDTH;
        const wave = Math.sin(bx * WAVE_FREQUENCY - t * WAVE_SPEED + flag.phase);
        position.setXYZ(i, bx, by + wave * WAVE_AMPLITUDE * 0.45 * ramp, wave * WAVE_AMPLITUDE * ramp);
      }
      position.needsUpdate = true;
      flag.geometry.computeVertexNormals();
    }
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  getPickables(): THREE.Object3D[] {
    return this.pickables;
  }

  getCity(hit: THREE.Object3D): EarthCity | undefined {
    return hit.userData['city'] as EarthCity | undefined;
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material instanceof THREE.MeshPhongMaterial && material.map) {
            material.map.dispose();
          }
          material.dispose();
        }
      }
    });
    this.group.clear();
    this.pickables = [];
    this.flags = [];
  }

  private addFlag(city: EarthCity, marker: THREE.Group, normal: THREE.Vector3, index: number): void {
    const textureLoader = new THREE.TextureLoader();
    textureLoader.load(
      `${FLAG_URL_PREFIX}${city.cc.toLowerCase()}.png`,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        this.buildFlagMesh(marker, normal, texture, index);
      },
      undefined,
      () => undefined
    );
  }

  private buildFlagMesh(
    marker: THREE.Group,
    normal: THREE.Vector3,
    texture: THREE.Texture,
    index: number
  ): void {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(POLE_RADIUS, POLE_RADIUS, POLE_HEIGHT, 6),
      new THREE.MeshPhongMaterial({ color: 0xd8dde2, shininess: 30 })
    );
    pole.position.copy(normal.clone().multiplyScalar(POLE_HEIGHT / 2));
    pole.quaternion.setFromUnitVectors(UP, normal);
    marker.add(pole);

    const geometry = new THREE.PlaneGeometry(FLAG_WIDTH, FLAG_HEIGHT, FLAG_SEGMENTS_X, FLAG_SEGMENTS_Y);
    geometry.translate(FLAG_WIDTH / 2, 0, 0);

    const east = new THREE.Vector3().crossVectors(UP, normal);
    if (east.lengthSq() < 1e-6) {
      east.set(1, 0, 0);
    } else {
      east.normalize();
    }
    const zAxis = new THREE.Vector3().crossVectors(east, normal);
    const basis = new THREE.Matrix4().makeBasis(east, normal, zAxis);

    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshPhongMaterial({ map: texture, side: THREE.DoubleSide, shininess: 25 })
    );
    mesh.position.copy(normal.clone().multiplyScalar(FLAG_BOTTOM + FLAG_HEIGHT / 2));
    mesh.quaternion.setFromRotationMatrix(basis);
    marker.add(mesh);

    this.flags.push({
      mesh,
      geometry,
      base: Float32Array.from(geometry.attributes['position'].array as Float32Array),
      phase: index * 0.7
    });
  }
}