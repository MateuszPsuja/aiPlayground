# Text Generator Redesign — Slim Icon Sidebar + Bottom Animation Bar + Procedural Textures

## Context

`/text-generator` (Angular 19 standalone, Three.js 0.173, `MeshPhongMaterial` letters built from `helvetiker` typeface JSON) currently uses a 280px sidebar control panel plus a large header. The user wants:

- A **much smaller UI**: a slim icon sidebar with tabs that switch property groups.
- **Animation controls moved to the bottom** of the viewport, with an animation speed slider.
- **Procedural textures** for the 3D text (generated at runtime, no image assets).

Decisions confirmed with the user:

| Decision | Choice |
|---|---|
| Menu style | Slim icon sidebar with icon tabs switching property groups |
| Bottom bar | Effect buttons + animation speed slider |
| Textures | Core set: None, Marble, Wood, Noise (granite), Stripes, Checker, Gradient, Plasma |

## Design

### Layout (new)

```
┌──────────────────────────────────────────────┐
│ ┌──┐ ┌──────────────────────────┐            │
│ │T │ │  (compact panel, ~220px, │   3D       │
│ │C │ │  overlays viewport edge) │  viewport  │
│ │S │ └──────────────────────────┘  (fills    │
│ └──┘                                space)    │
│        ┌─────────────────────────────┐       │
│        │ 💥 ✨ 🚀 🌊 🔄 ⏸  ──●── speed│       │
│        └─────────────────────────────┘       │
└──────────────────────────────────────────────┘
```

- **Remove the header section** entirely (title/subtitle). App-level nav already provides context; the viewport gets the full height.
- **Slim icon rail** (~48px) on the left, vertically centered or top-aligned, semi-transparent dark glass style. Three tabs with inline SVG icons: **Text** (Aa), **Colors** (palette), **Surface** (sparkle/texture). Active tab highlighted with accent color.
- **Compact property panel** (~220px) absolutely positioned over the viewport's left edge, appearing when a tab is selected; has a small close (×) button. Selecting another tab swaps content. Panel is semi-transparent (`backdrop-filter: blur`) so the 3D scene stays visible.
- **Bottom animation bar**: centered floating pill at the bottom of the viewport. Six small icon buttons — Explode, Fly In, Fly Out, Wave, Spin, Reset — plus a compact speed slider (0.25×–3×, default 1×). Buttons get `title` tooltips. Disabled state when font not loaded / empty text (existing logic).
- Keep: OrbitControls (drag/zoom), loading overlay, error overlay, small drag-hint (keep existing hint pill, or fold into the bottom bar area).

### Panel contents (property groups)

**Text tab**
- Text input (maxlength 50, existing `onTextChange`).
- Sliders: Size (0.5–2.5), Depth (0.1–1.0), Bevel Thickness (0.01–0.2), Bevel Size (0.01–0.2).
- New: Letter spacing slider (0–0.5) — applied in `buildText()`.
- New: Font weight toggle (Regular / Bold) — `helvetiker_bold.typeface.json` already exists in `src/assets/fonts/`; import it and rebuild on toggle.

**Colors tab**
- Text color picker, Background color picker (existing handlers).

**Surface tab**
- Texture selector: 8 options (None, Marble, Wood, Noise, Stripes, Checker, Gradient, Plasma) as a small grid of swatch buttons (each swatch previews the generated texture as its background) or a compact `<select>`.
- Scale slider (0.5–4) controlling texture repeat.

### Procedural textures — new file `src/app/text-generator/procedural-textures.ts`

- Small seeded value-noise (hash-based) + fBm helper; deterministic, no dependencies.
- One function per texture type returning a 256×256 `THREE.CanvasTexture` drawn on an offscreen 2D canvas:
  - **Marble**: turbulence-warped sine bands.
  - **Wood**: concentric rings distorted by noise.
  - **Noise (granite)**: fBm grayscale speckle.
  - **Stripes**: diagonal stripes with slight noise jitter.
  - **Checker**: checkerboard with subtle noise.
  - **Gradient**: vertical two-tone gradient (uses text color as tint? No — keep neutral; color picker stays separate).
  - **Plasma**: sum-of-sines plasma pattern.
- `wrapS/wrapT = RepeatWrapping`, `colorSpace = THREE.SRGBColorSpace`.
- Cache textures by type (generate once, reuse); scale changes only mutate `texture.repeat.set(s, s)`; `dispose()` helper for teardown.
- Application: in `buildText()`, if a texture is selected, set `material.map = cachedTexture` (and `needsUpdate = true`); on texture/scale change, swap `map` on all existing letter materials. `None` → `map = null`.
- Note: `TextGeometry` (ExtrudeGeometry) generates world-space UVs, so `RepeatWrapping` + repeat scaling tiles correctly without UV fixes.

### Animation speed

- Replace direct `clock.getElapsedTime()` usage in the animate loop with an accumulated `animTime` (`animTime += clock.getDelta() * speed`). Effects (`effectStartTime` compared against `animTime`) and idle/wave/spin animations all use `animTime`, so the speed slider uniformly speeds up/slow down everything.
- Speed state: plain model property `speed = 1`, bound to the bottom-bar slider.

### Effects

Unchanged logic (explode, flyIn, flyOut, wave, spin, reset) — only relocated to the bottom bar and driven by `animTime`.

## Tasks

1. **Create `src/app/text-generator/procedural-textures.ts`** — noise/fBm helper, 7 texture generators, texture cache, `createTexture(type)`, `disposeTextures()`.
2. **Update `text-generator.component.ts`**
   - New state: `selectedTexture`, `textureScale`, `speed`, `letterSpacing`, `fontBold`; import bold font.
   - `buildText()`: apply letter spacing, font weight, current texture map.
   - Texture handlers: swap `map` on letter materials, update `repeat` on scale change.
   - Animate loop: accumulate `animTime` with `speed`; use it for effects and idle.
   - `ngOnDestroy`: dispose cached textures.
3. **Rewrite `text-generator.component.html`** — remove header; icon rail + 3 tabs + overlay panel (Text/Colors/Surface groups); bottom animation bar with 6 effect buttons + speed slider; keep loading/error overlays and hint.
4. **Rewrite `text-generator.component.scss`** — slim glass rail (~48px), compact overlay panel (~220px, blurred, rounded), bottom pill bar, smaller sliders/buttons, active-tab accent; responsive: on ≤768px the panel becomes a full-width bottom overlay above the animation bar.
5. **Validate**
   - `npm run build` compiles cleanly.
   - `npm run lint` passes.
   - Manual check at `http://localhost:4200/text-generator`: all 8 texture options render and swap live; scale slider tiles; speed slider changes animation rate; effect buttons animate and reset; panels open/close/switch; resize works; no console errors; UI footprint much smaller than before.

## Risks / notes

- TextGeometry UVs are world-based; if tiling looks off, tune `repeat` values per texture (start with scale ×1).
- Canvas textures are cheap (256², generated once per type) — no per-frame cost.
- No new dependencies; everything uses existing `three` + Angular forms.
- Keep the component in the existing file structure (ts/html/scss + one new helper file); no routing changes.