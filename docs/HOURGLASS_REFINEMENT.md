# Hourglass visual redesign (post-approval refinement)
Checkpoint before the change: git tag `checkpoint-3-pre-hourglass`. Evidence: `docs/test-evidence/hg-*.png` (before / after at full, medium, close distance and mobile portrait; in-site consistency sheet against the 2027 and sunrise scenes).

## What was wrong
Stubby egg-shaped bulbs, a thick neck, four chunky saturated orange-yellow rods, oversized glittering sand grains, and glass that read as a milky/grey veil (diffuse light on a low-opacity surface).

## What changed (`src/engine/hourglass.ts`, same public API, same `params.sand`)
- **Glass geometry:** a long, smooth teardrop profile (Catmull-Rom through control points) mirrored about a hair-thin neck, built as a closed outer → rim → inner loop so the wall has real thickness (constant normal thickness, heavier near the end caps, rounded rim). Sampling is denser at the neck and shoulders for a smooth silhouette.
- **Glass material:** reflection-only layers (black diffuse, additive) so nothing veils the interior: far wall → sand → near wall draw order, a dedicated studio environment (tall warm softbox key, cool rim strip, warm bounce) with slight iridescence, soft clearcoat, and a fresnel edge shell that is warm on the key side and cool on the rim side. **No true refraction:** the photo layers are transparent, so a transmission pass cannot see them; this was a deliberate trade-off.
- **Metalwork:** champagne gold (#D6B87F family, not yellow), three slender tapered supports with fine beads, slim stepped plates with bead rings, collars clamping the glass rims, a neck ring braced to the supports by hairline arms, and mirrored slender finials.
- **Sand:** 14 k–22 k fine grains on desktop tiers (8 k low tier) with per-grain colour variation, no halo and rare glints. A CPU solver lays out the sand: the top surface lowers with a centre crater; the bottom heap grows as similar cones on the floor, then as a rising level topped by a 33° cone of repose, so the mound forms naturally. A thin, continuous stream is visible through the neck. Still driven by `params.sand` through the same GPU timing.
- **Lighting:** removed the in-group point lights (they created hard hot spots); the hourglass has its own environment map, so the scene-wide environment used by the 2027 numerals is unchanged.
- **Mobile:** low tier uses fewer lathe segments; the mobile capsule camera was re-framed (distance 18, look target −1.15) so the taller, slimmer object sits between heading and form.

## Preserved / verified
Scroll-controlled draining (uSand 0.11 / 0.51 / 0.80 at 30 / 40 / 47 % scroll), drag-to-rotate (drag of 120 px rotated the group), shared renderer, GSAP params, fit-to-viewport (`HG.TOTAL`/`HG.WIDTH`), fade-out into the 2027 formation (frames at 48 % and 51 %), production build and production smoke test with an empty console. A deprecated three.js property name used in the first draft was caught by the console check and fixed.

## Cost
~255 k triangles for the glass (one 85 k-triangle geometry drawn in three passes) on desktop tiers, fewer on the low tier; 36 meshes; JS cost per frame unchanged (≈0.02 ms). These are counts, not GPU timings.

## Not verified
Real-GPU frame rate and memory, real-phone appearance, and Safari/Firefox rendering of the iridescence and additive glass. The sand colour is a champagne gold under ACES tone mapping and bloom; on a very bright or low-gamut display it may read paler.
