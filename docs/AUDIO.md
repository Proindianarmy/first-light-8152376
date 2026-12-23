# THE FIRST LIGHT — soundtrack stems

No music is bundled. The site plays an **optional, scroll-mixed three-stem soundtrack** if stem files and a manifest are placed in `public/audio/`.
Without them nothing changes: pressing **Sound** plays the original procedural drone, chime and boom.

## Current setup: ONE continuous track — "Unfolding Mirrors" by Shane Ivers
The site currently plays a single piece, `public/audio/unfolding-mirrors.mp3`: the official free 320 kbps MP3, **unmodified** (md5 `201d25419bf88db07c2ffe1b45c58b3f`, 7:20.8, 55 BPM, key G, © 2016 Shane Ivers).
* Source: https://www.silvermansound.com/free-music/unfolding-mirrors — licensed **CC BY 4.0** (free, including commercial use, **with credit**). The Pro licence was not purchased; no stems are used (their availability for this track is unconfirmed, and the music is not split or re-mixed).
* **Attribution is required and must stay visible.** A quiet line at the very bottom of the page appears with the final scene: `Music: Unfolding Mirrors by Shane Ivers - https://www.silvermansound.com`, plus a link to the CC BY 4.0 licence. If you ever re-encode, trim or otherwise edit the file, CC BY also requires saying that changes were made.
* How it plays (`TRACK` / `TrackPlayer` in `src/lib/soundtrack.ts`):
  * Nothing is requested until the visitor presses **Sound** (`preload="none"`; `src` is set inside the tap). It is **streamed** through an `<audio>` element into the shared master bus + limiter, never decoded into memory (7 minutes of stereo would be ~155 MB decoded).
  * It plays **once**, on its own clock, and ends naturally (the file fades out over its last ~13 s); afterwards the site is silent. Scrolling never seeks or restarts it: scroll only moves its **gain** from 0.6 (night) to 1.0 (final scene), smoothed. There is a 3 s fade-in at the start.
  * The procedural drone bridges the loading time, fades out once the music is playing, and is the fallback if the file is missing or blocked.
  * **Restart the journey** / **Replay** restart the music from the beginning. Muting or hiding the tab fades out, **pauses** the track (position kept) and suspends audio; unmuting/returning resumes the same moment. If the browser needs a gesture to resume, it waits for the next tap or key.
  * `navigator.audioSession.type = 'ambient'` is set where the browser supports it, as an optional enhancement only. Silent-switch behaviour on iOS is **not** guaranteed by it and has not been tested on a device.
* Loudness (measured with ffmpeg, not by ear): −10.5 LUFS integrated, true peak +0.6 dBFS, very little level change through the piece (−10.7 LUFS at the start, ~−9.1 at the end). The "quiet night → fuller finish" feel therefore comes from the scroll gain curve. The master runs at −6 dB with a −4 dB limiter.
* To switch to a different single track, change `TRACK.file`; to go back to the stem/manifest mode below, set `TRACK` to `null`. `python3 scripts/check_track.py` inspects the configured file.
* Dev/test only: `/?stems` on the dev server forces stem mode (compiled out of production builds).

## Stem mode (kept, currently inactive)
## What to supply
Three stems of **one composition** — same key, same tempo, **identical length**, bar-aligned, seamless loop (the end must flow into the start):

| stem | role | enters |
|---|---|---|
| `ambient` | warm, spacious foundation | always (quiet in Night, fuller at Midnight, fullest at the end) |
| `piano` | soft felt piano, sparse notes | during The Hourglass (~28%) |
| `strings` | delicate cinematic strings, no vibrato swells/impacts | with The First Light (~74%), deepest in A New Beginning |

No vocals/choir, no percussion, no loud impacts. Original or properly licensed audio only.

## Files
Put them in `public/audio/` and list them in `public/audio/manifest.json`:

```json
{
  "stems": {
    "ambient": ["ambient.m4a", "ambient.ogg"],
    "piano":   ["piano.m4a",   "piano.ogg"],
    "strings": ["strings.m4a", "strings.ogg"]
  },
  "chimeHz": 880
}
```
* List formats in preference order; the browser uses the first it can play. **AAC `.m4a` is required for iOS Safari**; add `.ogg` (Opus) or `.mp3` as alternates.
* `chimeHz` (optional, 80–4000) tunes the existing wish-seal chime to the composition's key (default 880).
* A stem may be omitted (a partial set plays). Missing manifest = procedural fallback (one request, no errors).
* **Size limits** (decoded audio is ~10x the file size and lives in memory): keep each stem **≤ 12 MB and ≲ 90–120 s**, 44.1/48 kHz. Mono is fine for the ambient bed. The engine skips files above 12 MB and logs the decoded-memory estimate (`fx.debug()` in dev).
* Equal length matters: stems are looped to the shortest one; the engine warns if they differ by more than 50 ms.

## How it behaves
* **Off by default**; nothing is fetched until the visitor presses Sound (and not at all with the browser's Save-Data setting on).
* All stems start on one shared clock and are **never seeked**. Scroll only moves their gains (`mixAt()` in `src/lib/soundtrack.ts`, smoothed with `setTargetAtTime`, τ = 0.7 s), so scrolling back reverses the layering and never restarts the music.
* The drone bridges the loading time, then fades out once stems start.
* Mute / hidden tab: fade out, then `AudioContext.suspend()`. Unmute / return: resume the same playback; if the browser demands a gesture, resume on the next tap/key.
* The iOS audio session is **not** overridden: the hardware silent switch is respected.
* A safety limiter (−4 dB) sits on the master bus; per-stem trims are in `TRIM`.

## Tuning
`mixAt(p)` and `TRIM` in `src/lib/soundtrack.ts` hold the whole arrangement (scenes: night 0–28%, hourglass 28–52%, midnight 52–72%, first light 74–87%, new beginning 87–100%).

## Integration checklist (when the real stems exist)
1. Export three **sample-exact, equal-length** stems of one composition, bar-aligned, with the loop point crossfaded/baked in so the end flows into the start. Keep a lossless master.
2. Encode: `.m4a` (AAC, ~96–128 kbps) for every stem (required for iOS), optionally `.ogg` (Opus) as a second choice.
3. Copy them into `public/audio/` and create `public/audio/manifest.json` from `docs/audio-manifest.example.json`. Only list files that exist.
4. Run `python3 scripts/check_stems.py` — fix every FAIL, read every WARN. It checks the manifest, the 12 MB cap, formats, equal lengths (engine tolerance 50 ms), a loop-seam click heuristic and a decoded-memory estimate.
5. Audition in the browser (`npm run dev`, press Sound, scroll both ways). `window.__fl.fx.debug()` (dev only) shows each stem's live gain vs target, decoded MB and the loop length. Listen to the loop seam on **Chrome and iOS Safari**: lossy codecs add encoder padding, so the seam check cannot prove gaplessness.
6. Tune levels by ear in `TRIM` and `mixAt()` (`src/lib/soundtrack.ts`) and set `chimeHz` to a pitch in the composition's key.
7. **When replacing a stem, give the new file a new name** (e.g. `ambient.v2.m4a`) and update the manifest: stem files are cached by the browser; only the manifest is always revalidated.
8. Test on real Android and iOS devices (including the silent switch, a phone call interruption, and backgrounding the tab) before release.

## Tests
`scripts/track_test.py <D|E|F>` covers the single-track path: D = synthetic 200 s tone MP3 served with HTTP Range support, E = the actual MP3, F = missing file (drone fallback). `scripts/credit_check.py <tag> <viewports> [wish]` verifies the attribution line (hidden until the final scene, no overlaps, legibility, links). The stem scenarios below run with `/?stems`.

`scripts/audio_test.py <A|B|C>` (dev server on :5173) exercises fallback, mixing, no-restart, mute/unmute, hidden tab and bad files using **synthetic test tones generated at run time** — they are fixtures, not a soundtrack, and are never shipped. Real-device (Android/iOS) playback must still be checked by ear.
