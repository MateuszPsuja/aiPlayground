# Earth 3D — Add subtle planes, satellites & ships

## Goal
Add three layers of small, subtly-animated objects to the existing Earth globe at
`/earth`: **flying planes**, **orbiting satellites**, and **surface ships**. They must be
small, low-contrast, and unobtrusive ("subtle"), and each layer gets a HUD toggle.

## Confirmed decisions (from user)
- **Representation:** small recognizable 3D shapes built from Three.js primitives
  (no external model assets — the project has none and loads everything procedurally).
- **UI:** add a "Traffic" card to the existing HUD panel with three switches
  (Planes / Satellites / Ships), consistent with the existing Clouds / Night lights toggles.

## Existing context
- `src/app/earth/earth.component.ts` — standalone Angular component, Three.js `0.173`.
  - Earth = `THREE.SphereGeometry(4, …)`, tilted `rotation.x = 23.5°`, spins `rotation.y += 0.002`/frame.
  - Clouds at r=4.08 (child of earth), night lights r=4.02, atmosphere r=4.5, halo r=4.8.
  - Camera `PerspectiveCamera(45, …)` at `z=10`; `OrbitControls` min 5 / max 20.
  - Lights: ambient + hemisphere + several directional (objects are lit even on the night side).
  - `animate()` uses `requestAnimationFrame` with fixed per-frame increments (no clock).
  - `ngOnDestroy()` traverses `scene`, disposes every `Mesh` geometry/material.
- `src/app/earth/earth.component.html` — HUD panel with `.hud-card`, `.switch-row`, `.switch`
  markup (`role="switch"`, `aria-checked`, `aria-labelledby`) to mirror.
- `src/app/earth/earth.component.scss` — existing styles; the switch/card classes are reusable as-is.

## Approach
Create one new helper file that builds and animates all traffic, and wire it into the
component. Keep the component thin.

- **Planes & ships** are children of `this.earth` so they ride the globe's spin/tilt and stay
  glued to the surface frame; each is animated along its own great-circle path in local space.
- **Satellites** live in a group added to `this.scene` (NOT to earth) so they orbit
  independently of the planet's rotation, at radii above the atmosphere.
- Motion uses fixed per-frame angular increments to match the existing `animate()` style.

### New file: `src/app/earth/earth-traffic.ts`
Export a class `EarthTraffic` with:
- `constructor(scene: THREE.Scene, earth: THREE.Mesh)`
- `build(): void` — creates the three groups and all objects.
- `update(): void` — per-frame animation (called from `animate()`).
- `setVisible(layer: 'planes' | 'satellites' | 'ships', visible: boolean): void`
- `dispose(): void` — (optional) explicit cleanup; the existing scene traverse already covers it.

Internal structure:
- `planesGroup`, `shipsGroup` → added to `earth`.
- `satellitesGroup` → added to `scene`.
- Arrays of per-object state: `{ mesh, a, b, t, speed }` for planes/ships (great-circle
  endpoints + progress), and `{ pivot, mesh, radius, speed, phase }` for satellites.

### Object geometry (all from primitives, tiny)
Model each vehicle with **nose/forward along +Z** and **up along +Y**.

- **Plane** (~0.08 long): thin `CylinderGeometry`/`CapsuleGeometry` fuselage along Z +
  a flat `BoxGeometry` wing + small tail fin. Material `MeshPhongMaterial` light gray
  `0xd8dde2`, slight `emissive 0x0a0f14` so it reads on the night side.
- **Satellite** (~0.03 body, ~0.10 panel span): small `BoxGeometry` body + two thin
  `BoxGeometry` solar panels (`0x2b4a7a`) + optional tiny dish. Body `0x9aa4ad`.
- **Ship** (~0.07 long): elongated `BoxGeometry` hull + small cabin box. Dark gray `0x6a7480`.

Keep materials non-emissive-heavy; rely on scene lighting for subtlety. No shadows.

### Motion & placement
- **Great-circle path** between unit vectors `a`, `b`:
  - `axis = a.clone().cross(b).normalize()`, `Ω = a.angleTo(b)`.
  - Position at progress `t`: `p = a.clone().applyAxisAngle(axis, t * Ω)`, scaled to the
    layer radius. Advance `t` by `speed` each frame; wrap/respawn at `t >= 1` (pick a new
  random endpoint pair for a continuous look, or loop).
- **Planes:** radius **4.15** (just above the cloud layer so they stay visible), 6 planes,
  slow speed (~0.0015–0.002 rad/frame). Random start/end points at varied latitudes.
- **Ships:** radius **4.02** (on the surface), 8 ships, slowest (~0.0008). Random surface
  points; avoid extreme poles. (Ocean-vs-land accuracy is out of scope — placement is
  random and subtle; noted as a simplification.)
- **Satellites:** 10 satellites, orbit radius **4.7–5.3** (above atmosphere r=4.5), each on
  its own inclined circular orbit. Implement via a `pivot` `Group` per satellite: set the
  pivot's rotation to a random orientation (inclination + node), place the satellite at
  `(radius, 0, 0)` inside the pivot, then rotate the pivot about its local axis each frame
  for a stable circular orbit. Vary speeds (~0.003–0.006).

### Orientation (facing travel, top away from Earth)
For planes/ships (children of earth → use **local** space):
1. `up = p.clone().normalize()` (radial).
2. `forward` = tangent toward next path point, orthogonalized against `up`
   (`forward.sub(up * forward.dot(up)).normalize()`).
3. `right = up.clone().cross(forward)`.
4. `m.makeBasis(right, up, forward)` → `mesh.quaternion.setFromRotationMatrix(m)`.

For satellites, orientation is less critical (tiny); either reuse the same basis with the
orbital tangent, or give a slow self-rotation. **Verify visually** and flip 180° about the
up axis if a model appears reversed (axis conventions are easy to get backwards).

## Component wiring (`earth.component.ts`)
1. Add state: `showPlanes = true`, `showSatellites = true`, `showShips = true`.
2. Add field `private traffic?: EarthTraffic`.
3. In `createEarth(...)` (after earth exists), do
   `this.traffic = new EarthTraffic(this.scene, this.earth); this.traffic.build();`.
4. In `animate()`, after the earth/cloud rotation block, call `this.traffic?.update();`.
5. Add toggles:
   ```ts
   togglePlanes(): void { this.showPlanes = !this.showPlanes; this.traffic?.setVisible('planes', this.showPlanes); }
   toggleSatellites(): void { this.showSatellites = !this.showSatellites; this.traffic?.setVisible('satellites', this.showSatellites); }
   toggleShips(): void { this.showShips = !this.showShips; this.traffic?.setVisible('ships', this.showShips); }
   ```
   (`setVisible` sets the corresponding group's `.visible`.)
6. `ngOnDestroy()`: optionally call `this.traffic?.dispose()`. The existing scene traverse
   already disposes the child meshes/materials, so this is belt-and-braces.

## HUD markup (`earth.component.html`)
Add a new card after the "Layers" section, mirroring the existing switch rows:
```html
<section class="hud-card" aria-labelledby="earth-traffic-heading">
  <h2 class="card-eyebrow" id="earth-traffic-heading">Traffic</h2>
  <!-- three .switch-row blocks: Planes / Satellites / Ships -->
  <!-- each: <span class="switch-name" id="...">Label</span>
       <button role="switch" class="switch" [attr.aria-checked]="showX"
               aria-labelledby="..." (click)="toggleX()"><span class="switch-knob"></span></button> -->
</section>
```
Optionally add a chip like `Air, sea & orbital traffic` to the existing "Features" chips.
No SCSS changes required — reuse `.hud-card`, `.switch-row`, `.switch`.

## Risks / notes
- **Orientation handedness** (`makeBasis` axis order) is the most likely thing to need a
  visual flip; treat as a tweak, not a redesign.
- **Ship over land:** random placement may put a few ships on continents. Acceptable for a
  subtle decorative layer; sampling the day texture for ocean is deliberately out of scope.
- **Frame-rate dependence:** fixed increments match existing code; motion will vary slightly
  with FPS. A `THREE.Clock` delta is an optional improvement, not required.
- **Performance:** ~24 objects × a few meshes each ≈ well under 100 draw calls; negligible.
- **Disposal:** existing `scene.traverse` disposes child meshes; confirm traffic groups are
  reached (they are, since they're under `earth`/`scene`).

## Validation
1. `npm start`, open `http://localhost:4200/earth`.
2. Confirm planes, satellites, and ships are visible, small, and moving subtly; nothing
   looks oversized, bright, or z-fighting with clouds/atmosphere.
3. Zoom in (scroll) — shapes should read as plane/satellite/ship; zoom out — they stay subtle.
4. Toggle each switch in the "Traffic" card; the matching layer hides/shows immediately.
5. Toggle Rotation off — planes/ships should still follow their paths; satellites keep orbiting.
6. Resize the window — no layout/render regressions.
7. `npm run lint` and `npm run build` pass with no new errors/warnings.