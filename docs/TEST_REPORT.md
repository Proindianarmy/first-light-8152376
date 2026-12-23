# Final test report — THE FIRST LIGHT 2027
Date: 2026-12-06. **All rendering was done with Chromium + SwiftShader (software WebGL) via Playwright. No real GPU, no physical phone/tablet, no real browser other than Chromium was used.** Frame rates from this environment (roughly 1–10 fps) say nothing about hardware performance and are not reported as performance results.

## What was run and what it showed
| Area | Method | Result |
|---|---|---|
| Type check / lint | `tsc -b`, `oxlint` | 0 errors, 0 warnings |
| Production build | `npm run build` | passes, no warnings. Chunks: app 357 kB (122 kB gzip) · three.js engine 644 kB (165 kB gzip, lazy) · CSS 22 kB (5 kB gzip) · fonts split by subset |
| Production smoke (built files via `vite preview`, UI only) | scripted | loads, no console errors/warnings, no failed requests, no dev hooks exposed, lab preview not shipped; wish typed → sealed → focus moves to "Copy wish" → copy works → share falls back to copied link → restart returns to top |
| Functional (dev server) | scripted | countdown renders (days/hours/min/sec); prompt chips fill; 140-char counter; wish saved to localStorage and shown again after reload in the closing; copy; sound toggle `aria-pressed`; share fallback; restart; replay-midnight jumps to ~56%; scene ticks navigate (one slow test landed mid-way because smooth scrolling was unfinished); one ScrollTrigger instance after resizing between desktop and mobile sizes |
| Countdown states | `?preview=t-3`, `midnight`, `after` (dev-only) | t-3 flips live to "midnight" state; after shows "day N of 2027"; never negative |
| Preloading | request log + throttled network | at first reveal only skyline + stars load; fireworks + font after ~8% scroll; dawn images after ~38%; with a throttled link, jumping to 85% shows "Preparing the sky…" and clears when loaded |
| Render loop | code + runtime flags | one `requestAnimationFrame` loop (gsap.ticker drives both ScrollTrigger and the 3D frame); engine's own loop is off |
| JS frame cost | `Stage.step()` timing, 200 steps | 0.005–0.04 ms per frame update (CPU/JS only; excludes GPU) |
| Heap growth | 600 steps | ~1.2 MB (~2 KB/frame): small residual allocations remain (e.g. `forEach` closures in material updates). Not a leak pattern; not eliminated |
| GPU memory | counted textures × size | **estimate only**: ~29 MB first reveal → ~65 MB → ~103 MB all resident (desktop). Not measured on a GPU |
| Draw calls | `renderer.info` | not meaningful: with the post-processing composer the last pass resets the counter |
| Viewports (overflow/clipping script + frames) | 375x667, 390x844, 430x932, 768x1024, 1024x768, 1440x900, 1920x1080 at 7 scroll positions | no horizontal overflow, no clipped copy or controls, nothing under the nav. The only flag: example-prompt chips in an intentionally horizontal-scrolling row on phones |
| Visual review | frames at ~40 desktop scroll positions, ~20 mobile, 9 reduced-motion | transitions reviewed: night→hourglass, hourglass→2027, 2027→fireworks, fireworks→sunrise, sunrise→world, closing. Fixes made (see STATUS) |
| Reduced motion | `prefers-reduced-motion: reduce`, desktop, 9 positions | every scene complete; crossfades only; no flash; two world lines can overlap briefly while crossfading. **Mobile + reduced motion not tested** |
| Accessibility (automated) | axe-core 4, WCAG 2.0–2.2 A/AA + best practice, at 3 scroll positions | 0 violations after fixes (2 were found and fixed: brand button name/visible-text mismatch; transcript outside a landmark). "color-contrast" and "skip-link" are reported *incomplete* by axe because text sits on a WebGL canvas |
| Contrast (manual sampling) | text colour vs rendered scene behind it (text hidden), desktop + mobile | typical (median) contrast passes 4.5:1 / 3:1 for all sampled text. Brightest-pixel (worst-case) contrast is lower over photographs: closing tagline/subtitle ~2.5–3.2:1 in the brightest specks on mobile, moments text over city lights ~2.4–3.9:1. Mitigated with scrim, backing gradient and text shadow, **but text over photography cannot be certified as fully WCAG-AA compliant** |
| Keyboard | scripted Tab order | skip link first, then brand, scene ticks, sound; wish form reachable via skip link or scene tick; focus ring visible; focus moves to the sealed state / back to the text field |

## Not tested (be explicit)
- Real GPU performance, real mobile devices (iOS Safari address-bar behaviour, safe areas, touch drag on the hourglass), Safari/Firefox, low-end hardware, thermal behaviour. The adaptive-quality ladder is implemented but its thresholds are unvalidated.
- Screen readers (VoiceOver/NVDA/TalkBack): only automated checks and reasoning about the accessibility tree.
- Actual midnight rollover at 00:00 IST (simulated with the dev-only preview offset).
- Web Share dialog (only the clipboard fallback path ran).
- Sound output (AudioContext path only toggled; nothing was heard).
- Photo credits for five of seven photographs (see CREDITS_AND_LICENCES.md).

## Addendum — sky-clearing interaction (production build, `vite preview`)
Bug: the midnight scene advertised a tap/click interaction but tapping launched another firework instead of clearing the sky. Fixed so tapping/clicking the sky clears it; launching is now a separate, explicit control.
| Check | Result |
|---|---|
| Mouse click on the sky (960x540, production build) | hint changes to "The sky is clear."; mean brightness of the sky region 119 → 82 mid-fade → 46 cleared (procedural fireworks dissolve, firework photographs and flash fade; numerals, city, stars stay) |
| Touch tap on the sky (390x844, touch-enabled context) | 127 → 58 mid-fade → 12 cleared |
| Second click/tap on the cleared sky | no new burst (brightness unchanged: 46→37 mouse, 12.3→12.1 touch) |
| "Light the fireworks again" button | separate launch control: brightness returns (103 mouse, 129 touch) and the hint reverts |
| Keyboard path | the "Clear the sky" button is focusable and does the same thing (needed because the canvas is not keyboard-accessible) |
| Scroll away and back (40 → 66) | sky resets to the choreographed fireworks, label "Clear the sky" |
| Console | no errors |
Follow-ups done: axe re-run on the midnight scene with the new buttons (0 violations; colour-contrast and heading-order reported incomplete, as before); short-viewport overlap (960x540) fixed with a height media query and re-checked in a frame.
Not tested: a real finger swipe versus tap on a physical device (browsers do not fire `click` after a scroll gesture; this was reasoned, not observed).

## Addendum — hourglass redesign
Framings rendered before and after (desktop full / medium / close, mobile portrait) plus in-site frames at 36 %, 48 %, 51 % and a mobile frame; drag-rotation, scroll-to-sand wiring, lint (0/0), production build and production smoke (empty console, wish flow intact). Software WebGL only; no real-GPU timing. See `docs/HOURGLASS_REFINEMENT.md`.
