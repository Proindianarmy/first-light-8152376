# STATUS — THE FIRST LIGHT 2027
Updated: 2026-12-06 · Final candidate for review. **Not deployed.** Git tags: `checkpoint-0..2` history + `final-candidate`.

## Complete
Core 3D engine · master ScrollTrigger timeline (desktop / mobile / reduced-motion) · full website (nav, countdown, capsule, midnight, first light, new world, closing, share, sound) · staged preloading · single render loop · accessibility pass · documentation.

## Phases 6–8 summary
- **Preloading:** 3 groups (opening / midnight / dawn), GPU upload on arrival, shared sunrise texture, loading indicator only when a jump outruns the network. Est. texture memory 29 → 103 MB (estimate).
- **Visual review fixes:** particle cloud no longer swells near the camera; flash and particle colour toned to gold; "HELLO, 2027." separated from the numerals; mist veil lightened; ridge lines fade out under the sunrise photo; text crossfades de-overlapped; closing scene darkened behind text; mobile capsule re-framed (hourglass between heading and form); mobile sunrise cropped on the sun.
- **Robustness:** seal animation has a wall-clock guard (slow devices); closing block no longer traps scroll chaining; GSAP ticker drives the single loop.
- **Accessibility:** axe 0 violations (3 positions); focus management on seal/reset; stable sound button name; scene announcer; 44 px targets; clearer focus ring. Contrast over photography is median-pass only (see test report).
- **Credits:** two photographs verified on Pexels (Robert So, Simon Rizzi) plus the Pexels licence page; five unverified (names from file names); unused ocean-sunset photo removed.
- **Build:** `npm run build` clean, lint 0/0.

## Post-review fix: sky clearing
Tapping/clicking the sky during the midnight scene now dissolves the fireworks (particles drift apart and fade, firework photos and flash fade, ~2.2 s) back to the clean night sky and never launches a firework. Launching is a separate button ("Light the fireworks again"); a focusable "Clear the sky" button gives keyboard users the same action. Verified in the production build with mouse and touch (see docs/TEST_REPORT.md addendum).

## Hourglass redesign (post-approval)
New luxury hourglass: slender teardrop crystal with real wall thickness, champagne-gold frame, fine natural sand with a physically plausible heap, reflection-only glass (no milkiness). Details, before/after evidence and limits: `docs/HOURGLASS_REFINEMENT.md`. Tag `checkpoint-3-pre-hourglass` preserves the previous version.

## Not verified (see docs/TEST_REPORT.md)
Real GPU/device performance and memory · Safari/Firefox · screen readers · real midnight rollover · Web Share dialog · audible sound · mobile + reduced motion · 5 of 7 photo credits · residual ~2 KB/frame JS allocation.

## Needs the owner
Approve deployment (not done), confirm photo credits, run a real-device pass.
