# Asset manifest — THE FIRST LIGHT 2027
Credits and licence verification live in `CREDITS_AND_LICENCES.md` (two photographers/licences verified, five unverified).

## Source files
Eight JPEGs were supplied in `images.zip` (no PDF was included). Originals are **not** in this project; only the optimised WebP versions below ship. Original dimensions: Fireworks A 5607x4000 (verified on Pexels), Sunrise 5760x3840 (verified), Fireworks B 6240x4160, skyline 6864x4576, stars 5456x3632, mist 3840x2160, ridges 3923x2615 (from the supplied files).

## Use per scene
| Layer | Scene | Treatment |
|---|---|---|
| Milky Way (stars) | 0–1 | additive under procedural stars, tiny parallax |
| Night skyline (city) | 1–3 | additive, reveal 0→.62, dims behind hourglass, behind fireworks |
| Fireworks A / B | 3 | masked circular reveal at 72% / 55% of cover size, additive, offset left/right so they never fill the frame |
| Dawn mist | 4 (cool dawn before gold) | normal blend, max 0.5 |
| Sunrise (bg + grass foreground) | 4–6 | radial reveal from the sun; foreground cut by a hill-line mask and parallaxed separately; one texture shared by both layers |
| Golden ridges | 5 | cross-fades in during the middle of "A new world" |

## Responsive versions (`public/img`)
| File | Pixels | Size |
|---|---|---|
| city-desktop.webp | 2560x1536 | 483 KB |
| city-mobile.webp | 1080x1145 | 182 KB |
| fireworks-a-desktop.webp | 2560x1826 | 717 KB |
| fireworks-a-mobile.webp | 1080x1100 | 266 KB |
| fireworks-b-desktop.webp | 1920x1280 | 300 KB |
| fireworks-b-mobile.webp | 1080x1019 | 182 KB |
| mist-desktop.webp | 1600x900 | 24 KB |
| mist-mobile.webp | 1080x1350 | 24 KB |
| ridges-desktop.webp | 1600x1066 | 15 KB |
| ridges-mobile.webp | 1080x1440 | 12 KB |
| stars-desktop.webp | 1600x1065 | 75 KB |
| stars-mobile.webp | 1080x1797 | 117 KB |
| sunrise-desktop.webp | 2560x1706 | 188 KB |
| sunrise-mobile.webp | 1080x1800 | 73 KB |

Desktop files are width-capped (2560 for detailed photos; 1920 for fireworks B; 1600 for soft layers). Mobile files are portrait crops (1080 wide); the sunrise crop is centred on the sun (36–76% of the width). Image set is chosen at page load by aspect ratio.

## Loading stages (`Stage.preload`)
core (opening): stars, city · midnight (starts past 8% scroll): fireworks A/B + numeral font · dawn (starts past 38%): mist, sunrise, ridges. Estimated GPU texture memory (w x h x 4 x 1.33): ~29 MB at first reveal, ~65 MB at the capsule, ~103 MB once everything is resident (desktop). Estimate, not a measurement.
