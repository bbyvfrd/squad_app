# Onboarding design handoff (first-run intro)

> **Not in the app since 2026-12-28.** The founder asked for an introduction that shows how the app works, with animation but no 3D. The [onboarding spec](../../../engineering/specs/2026-12-28-onboarding-design.md) describes what `/welcome` is now, and it is not drawn. The files and paths below are history.

Read only design source for the three intro slides on `/welcome` (board artboards 02 to 04). Never import or render these files.

- **Live project:** Claude Design, "Mobile screens SQUAD", `all_screens/All Screens.html`, section First Run. Copied 2026-12-23.
- It replaces the slides in `../auth-screens/` (clay map and placeholder visuals). The other auth screens are unchanged.

| File here (byte copy) | Where it went |
|---|---|
| `onboarding-3d.js`, scenes | `src/components/auth/onboarding/scenes.js` |
| `onboarding-3d.js`, shared renderer | rewritten as `src/components/auth/onboarding/stage-renderer.ts` |
| `screens-onboarding.jsx` | `src/components/auth/onboarding/stage.tsx`, `src/app/(auth)/welcome/page.tsx` |
| `onboarding.css`, the `wl-*` headline block of `welcome.css` | `src/app/(auth)/auth.css` |

## Behaviour

- Each scene is one take: it plays once, eases to a stop and rests as a still. A tap replays it; slide 3 plays another sport each time (basketball, volleyball, tennis, football).
- The chip on the stage follows the scene's phases.
- Reduced motion shows the last frame. Without WebGL, or if the GPU context is lost, the SQUAD mark holds the stage.

## Deviations

- Light only, like every `(auth)` screen: the dark artboards are not wired up. The scenes keep their dark palette (`theme(true)`).
- The renderer draws one stage, not a board of phones: no zoom handling, one canvas that moves between slides. The clock starts at the first drawn frame, so a slow phone misses nothing. The next scene is built while the current one rests. Resolution is capped at 2x and drops while moving if frames are slow; the still is always sharp.
- `weekly` simulates only the sport on screen, not all four up front.
- The stage is 502px as drawn on an 844px screen, and shrinks on shorter ones. The header moves up with it, or the clothes rail would run through Skip.
- The eyebrow is `--steel-500`, not the caption ash, which fails AA at 11px. "Log in" keeps the app's darker link colour for the same reason.
- The copy promises only what the app does: no distances, no "near you", no reminder and no locked roster. Slide 1's chips show a day and time, and slide 3's second chip says Full.
- Chip icons are 16px (the app's icon scale), not 15px.

## Upgrading three.js

`three` is pinned to 0.170.0, the version the design bundles, because lighting and shadows change between releases. Compare all three slides with the board before bumping it.
