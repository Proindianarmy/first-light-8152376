# THE FIRST LIGHT — 2027
A cinematic scroll journey from the last night of 2026 into the first sunrise of 2027. React 19 + TypeScript + Vite, Three.js (one shared renderer), GSAP + ScrollTrigger (one master timeline). No backend, no accounts; a sealed wish stays in the visitor's browser.

## Run
```bash
npm install
npm run dev        # http://localhost:5173  — the public experience
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ at http://localhost:4173
npm run lint
```
Node 20+ recommended (built with Node 22). `dist/` is static and uses relative URLs, so it can be hosted at a domain root or in a sub-folder.

## Development-only tools (never in the production build)
- `/?lab` — engine inspection preview (state buttons, sliders, quality selector, live stats).
- `/?preview=t-30` (30 s before midnight) · `/?preview=midnight` · `/?preview=after` — countdown states without changing the clock.

## How it is built
- `src/engine/` — the 3D engine. `stage.ts` owns the renderer/camera/loop and reads only the plain `params` object in `util.ts`. Modules: starfield, sky + ridges, hourglass, 2027 particles/extrusion, fireworks, photo layers, dust. `Stage.preload(group)` stages image loading.
- `src/site/choreography.ts` — the master timeline (0–100) scrubbed by ScrollTrigger; separate desktop / mobile / reduced-motion paths via `gsap.matchMedia()`. All copy is in a fixed overlay; the page scrolls natively (no pins, no smooth-scroll library).
- `src/site/Experience.tsx`, `site.css` — navigation, scenes, wish capsule, share, sound, accessibility.
- `src/lib/` — IST countdown (target `2027-01-01T00:00:00+05:30`, zone `Asia/Kolkata`), wish storage/share, procedural WebAudio.
- `scripts/make-typeface.py` — rebuilds `public/fonts/numerals.typeface.json` (Cormorant Garamond lining digits) from the font in `node_modules`.
- `scripts/*.py|sh` — the Playwright checks used for the test report (need `pip install playwright` and a Chromium).

## Behaviour notes
- Countdown: counts down to midnight IST; during the first 5 minutes after midnight it shows a "just turned midnight" state; afterwards it shows "day N of 2027". It never shows negative time. It uses the visitor's device clock.
- Midnight scene: tap/click the sky to clear the fireworks (smooth dissolve); "Light the fireworks again" relaunches them. Scrolling away resets the sky.
- Sound is off until the visitor presses Sound; nothing autoplays.
- Reduced motion: no flash, no text travel, shortened particle formation, gentler fireworks.
- Quality adapts (DPR → particle density → bloom) from measured frame time; device tier is guessed from pointer type, width and core count.

## Before launch (open items)
1. Confirm photographer names/licence tags for the five photographs marked *unverified* in `docs/CREDITS_AND_LICENCES.md`.
2. Test on real phones and a real GPU (see `docs/TEST_REPORT.md` → Not tested).
3. Decide on hosting; no deployment has been done.

## Documents
`STATUS.md` · `docs/STORYBOARD.md` · `docs/ASSET_MANIFEST.md` · `docs/CREDITS_AND_LICENCES.md` · `docs/TEST_REPORT.md`
