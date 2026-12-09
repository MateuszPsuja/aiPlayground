# Plan: Improve 3D Experiment Talking Head

## Goal
Improve the talking head rendered on the `/three-d-experiment` page, starting with fixing its animation/behavior.

## Context
- Page: `src/app/three-d-experiment/` (`ThreeDExperimentComponent`, standalone, Angular 19).
- Renders a Three.js scene; loads `head.glb` via GLTFLoader from `/assets/models/head.glb` (332KB, untracked asset).
- Drives jaw (`mouthOpenValue`/`targetMouthOpen`), eyes (blink state machine), head group (idle sway / speaking tilt / nod), and speech via Web Speech API.

## Analysis findings
1. Critical bug — mouth never opens: `generateSpeech()` sets `targetMouthOpen = 0`; the animate loop lerps jaw toward `targetOpen = isSpeaking ? this.targetMouthOpen : 0`. `currentPhonemeShape` is computed in `onboundary` but never applied. Jaw animation is effectively dead.
2. Blink: fallback eyes hardcode `restScaleY: 1` while geometry scale is `1.3, 1, 0.6` → blink scale factor wrong for fallback head.
3. Blink transitions use fixed progress steps (0.15 / 0.08 / 0.12) — functional but could feel less organic.
4. Head motion: idle sway subtle; speaking tilt/nod applied to group rotation — verify no visual conflict.
5. Camera constraints: minDistance 2 / maxDistance 8, polar angle limits may restrict orbit; container height fixed at `60vh` inline.
6. No in-page heading — confirmed out of scope (user referred to the 3D head, not the page heading).
7. `FaceTrackingService` (face-api.js + MediaPipe models) exists but unused by this page — candidate future integration, out of scope now.

## Decisions
- Scope: fix animation & behavior bugs first (user-selected: "Fix animation and behavior bugs (Recommended)").
- Deferred: visual model replacement, webcam-driven tracking, page heading.

## Implementation tasks
1. Drive jaw opening from speech (phoneme shape / utterance timing); smooth via existing lerp; reset on speech end.
2. Fix blink `restScaleY` for fallback eyes; smooth transitions.
3. Polish idle/speaking head motion.
4. Preserve cleanup/dispose and resize handling.
5. Validate with lint, build, component tests; manual smoke test via dev server + speak.

## Risks
- GLTF node naming assumptions (`jaw`, `eye`, `eyelid`) must be validated against actual `head.glb` hierarchy.
- Phoneme heuristic is approximate; visual tuning likely needed.

## Validation
- `npm run lint`, `npm run build`, `ng test` (component spec).
- Manual: run dev server, enter text, speak, observe jaw/eyes/head motion.
