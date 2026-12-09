# Earth Sidebar Redesign (`/earth`)

## Context

The `/earth` page (lazy-loaded `src/app/earth/earth.component.*`) has a legacy light-theme sidebar: dark-navy heading on the dark page background (poor contrast), default blue `#2980b9` buttons, plain bullet lists. The rest of the app uses a dark console design language defined as CSS tokens on `app-root`'s `:host` in `src/app/app.component.scss:10-41` (`--surface-1 #0b0f14`, `--surface-2 #131a24`, `--accent #2dd4bf`, `--accent-soft`, `--text-primary/secondary/muted`, `--border-subtle`, `--radius-pill/menu`, `--shadow-menu`, `--dur-fast`, `--ease-out`). These tokens are inherited by all routed components; `report-calc` and `experiment` already consume them. Page background is `#0b0f14` via inline body style in `src/index.html:11`.

Decisions confirmed with the user:

1. Scope is the Earth sidebar panel only — the global header nav is NOT redesigned.
2. Visual direction: dark HUD sidebar using the app's existing tokens, keeping the two-column layout (panel + globe viewport).
3. Add Clouds and Night-lights layer toggles that drive the existing `cloudMesh` / `nightLightsMesh` (small TS change, approved).

## Changes

### 1. `src/app/earth/earth.component.ts`

- Make `isRotating` public (template binds button state).
- Add public fields: `showClouds = true`, `showNightLights = true`, `hasNightLights = false`.
- In `createEarth()` set `this.hasNightLights = nightTexture !== null`.
- Add `toggleClouds()` and `toggleNightLights()` that flip the flags and set `cloudMesh.visible` / `nightLightsMesh.visible` (guard the night toggle with `hasNightLights`).
- `toggleRotation()` / `resetView()` unchanged.

### 2. `src/app/earth/earth.component.html` — restructure

Remove the centered page `<h1>` and old `.info-panel` markup. New structure:

- `.earth-container` > `.earth-layout` (CSS grid: sidebar + viewport)
  - `<aside class="hud-panel">`:
    - Header block: `h1` = `{{ title }}` ("Earth Visualization"), tagline paragraph "Real-time 3D globe with NASA/ESA satellite imagery."
    - Card "View": Rotation button (play/pause icon + label + On/Off state, `aria-pressed` bound to `isRotating`), Reset view button.
    - Card "Layers": two switch rows — Clouds (`showClouds`), Night lights (`showNightLights`; render disabled or omit row when `!hasNightLights`). Use `<button role="switch" [attr.aria-checked]>` styled as a toggle.
    - Card "Interactions": three compact icon rows (drag = rotate, scroll = zoom, right-drag = pan), same content as current list.
    - "Features" as pill chips: the five existing feature strings, no bullet list.
  - `.earth-viewport`: keep `canvas #earthCanvas` + loading overlay (restyled).

### 3. `src/app/earth/earth.component.scss` — full restyle

- Layout: `display: grid; grid-template-columns: minmax(300px, 360px) 1fr; gap: 1.5rem;` keep the viewport column filling available height (current `calc(100vh - …)` approach is fine; shrink the offset since the big page h1 is gone). Panel scrolls internally (`overflow-y: auto`).
- Cards: `background: var(--surface-2)`, `border: 1px solid var(--border-subtle)`, `border-radius: var(--radius-menu)`, padding ~1rem. Section eyebrow labels: uppercase, ~0.6875rem, letter-spacing 0.08em, `var(--text-muted)`.
- Typography: `h1` 1.25rem/600 `var(--text-primary)`; body/labels `var(--text-secondary)`; remove all legacy `#2c3e50/#1abc9c/#3498db/#2980b9` colors.
- Buttons: neutral ghost by default; Rotation button gets `var(--accent-soft)` bg + `var(--accent)` text + icon swap when `isRotating`; `:focus-visible` outline `2px solid var(--accent-ring)`; hover `var(--surface-hover)`.
- Switches: ~34x20px pill track, 14px knob; checked = `var(--accent)` track, unchecked = border + muted knob; transition `var(--dur-fast) var(--ease-out)`.
- Chips: pill, 0.75rem, `border: 1px solid var(--border-subtle)`, `var(--text-secondary)`, wrap with gap.
- Loading overlay: keep structure; spinner `border-top-color: var(--accent)`, text `var(--text-secondary)`.
- Responsive: `≤1024px` single column with viewport first (order), viewport ~55vh, panel full width below; `≤480px` tighten padding.
- `prefers-reduced-motion: reduce`: collapse transitions/animations to ~1ms, mirroring `app.component.scss:484-502`.

## Out of scope

Header nav, other pages, texture loading logic, three.js scene changes beyond mesh visibility toggles.

## Validation

1. `npm run lint` and `npm run build` for TS/template errors.
2. Browser check at `http://localhost:4200/earth`, desktop ~1440px and mobile ~390px:
   - Rotation button toggles state + icon; Reset view recenters.
   - Clouds switch hides/shows cloud layer; Night-lights switch toggles city lights (row present when texture loads).
   - Loading overlay still shows during texture load; canvas resizes with window.
   - Contrast/typography match the header chrome; no leftover light-theme colors.

## Risks

- Token inheritance: `EarthComponent` relies on tokens defined on `app-root` (established pattern used by other pages); it is only routed under the app shell, so this is safe.
- `nightLightsMesh` is a child of `earth`; visibility toggling is independent of the existing rotation logic — no interaction issues.