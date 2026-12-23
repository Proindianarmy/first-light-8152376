# Storyboard & architecture
Concept: darkness → light as ONE fixed WebGL stage (single renderer, single camera) driven by a master scroll progress p∈[0,1]; DOM copy is overlaid. Identity: engraved-gold-on-ink editorial (Cormorant Garamond display + Inter), unlike a botanical/pastel look.

## Master timeline (desktop total ≈ 1000vh; mobile ≈ 720vh, fewer pins)
| # | Scene | p range | Env / camera | Main motion | Particles | Type | Transition out |
|---|---|---|---|---|---|---|---|
| 0 | Before the first light | 0–.08 | black, stars (gammel), camera at z=14 | stars drift in, countdown fades up | starfield | "BEFORE THE FIRST LIGHT…", 2026 IS COMING TO AN END, countdown | camera dollies forward |
| 1 | Final moments | .08–.25 | city photo emerges at horizon, amber glow | push-in, parallax city, countdown becomes subtle | gold dust rises | EVERY ENDING HOLDS A BEGINNING | skyline dims, hourglass fades in |
| 2 | Time capsule | .25–.45 | pinned, hourglass centre, dark | sand level = scroll; slow rotation; pointer tilt | sand + ambient gold | WHAT WILL YOU CARRY INTO 2027? + wish form | capsule seals, particles stream upward |
| 3 | Midnight moment | .45–.70 | camera pull-back; points → 2027 | particles converge to numerals, flash (capped), fireworks photo layers masked in + procedural bursts | 2027 formation, bursts, trails | HELLO, 2027. | numerals dissolve to gold dust, camera tilts up |
| 4 | The first light | .70–.82 | mist → sunrise photo, horizon brightens, fog colour lerps navy→peach | sun rises (mask + glow), layered parallax | golden dust | THE FIRST LIGHT. | camera moves into valley |
| 5 | A new world | .82–.94 | ridges parallax + procedural terrain lines | 4 lines appear in depth | floating motes | MAKE ROOM FOR GROWTH… | brighten to ivory |
| 6 | Closing | .94–1 | sunrise, calm | 2027 + tagline, actions | slow dust | Whatever lies ahead, make it extraordinary. | Review/Copy/Share/Restart |

Desktop: wide dolly, 4–5 pinned scrubs, particle counts 60k (2027) / 4k sand. Mobile: portrait camera (FOV 60, z offset), crops from *-mobile.webp, 2 pins only, 18k/1.5k particles, DPR cap 1.75, no horizontal overflow, `100svh` units. Reduced motion: static composed frames + opacity transitions, no flashes, gentle idle only.

## Architecture
- Vite + React 19 + TS. `src/engine/` (renderer singleton, camera rig, stars, hourglass, digits particles, fireworks, dust, quality tiers), `src/scenes/` (DOM overlays per scene), `src/lib/` (countdown IST, storage, share).
- One RAF loop, paused on `visibilitychange`. Heavy 3D module via dynamic import. Scroll: native + ScrollTrigger only (no Lenis). `gsap.matchMedia()` for desktop/mobile/reduced.
- Countdown: target `2027-01-01T00:00:00+05:30`, `Intl` with Asia/Kolkata; states: counting / celebrating / welcome (never negative); `?preview=` dev override.
- Wish: localStorage only; share via Web Share API, clipboard fallback.
- Particle 2027 targets sampled from canvas-rasterised text (fine for glyph points; true extruded 3D numerals via TextGeometry for the hero edge glow).

---
## As built (differences from the plan above)
- Scroll architecture: **one master GSAP timeline (0–100), no pins.** A tall empty track (1280svh desktop / 880svh mobile) provides scroll length; all scene copy lives in a fixed overlay and fades with `autoAlpha`. This avoids pin-spacer and address-bar problems and keeps native touch scrolling.
- Final scene map (progress units): Before the first light 0–9 · Final moments 10–25 · Time capsule 25–50 (sand drains 29–47, wish form live 28–47) · Midnight 50–72 (camera dives into the particles 51–57, pull-back 57–65, "HELLO, 2027." 62–70) · First light 69–86 (cool mist dawn 69–75, sunrise 75–82, title 78–84) · New world 87–97 (four lines, golden ridges cross-fade, camera push 86–97) · Closing 97.8–100.
- Desktop vs mobile: different camera distances and look targets (mobile hourglass pitched upward to sit between heading and form), different track length, different text offsets, portrait photo crops; reduced motion removes y-offsets/flash, shortens particle formation to 2 units, scrubs without smoothing.
- The sea-sunset photo was not used (it is not fireworks) and was removed.
- Mobile uses fewer particles (tiers in `src/engine/util.ts`); there is a measured-DPR → density → bloom fallback ladder that is untested on real GPUs.
