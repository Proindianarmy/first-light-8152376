/**
 * Scroll-mixed, three-stem soundtrack (ambient foundation / soft felt piano / delicate strings).
 *
 * No audio is bundled. Stems are optional files in public/audio, announced by public/audio/manifest.json (see docs/AUDIO.md).
 * All stems start on ONE shared clock, loop over one common length, and are never seeked: scroll progress only moves their
 * gains (smoothed with setTargetAtTime), so scrolling forwards or backwards crossfades the layers and never restarts the music.
 * If the manifest or every stem is unavailable, status becomes 'none' and SoundFX keeps its procedural drone.
 */
export type StemId = 'ambient' | 'piano' | 'strings';
const STEM_IDS: StemId[] = ['ambient', 'piano', 'strings'];
/** Per-stem headroom so the three layers sum safely (the master bus also has a limiter). */
const TRIM: Record<StemId, number> = { ambient: 0.62, piano: 0.5, strings: 0.45 };
/** Refuse oversized files: decoded audio is ~10x larger than the file and phones have little memory. */
const MAX_BYTES = 12 * 1024 * 1024;
const MIME: Record<string, string> = { m4a: 'audio/mp4; codecs="mp4a.40.2"', aac: 'audio/aac', mp3: 'audio/mpeg', ogg: 'audio/ogg; codecs="opus"', opus: 'audio/ogg; codecs="opus"', webm: 'audio/webm; codecs="opus"', wav: 'audio/wav', flac: 'audio/flac' };

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Relative stem levels (0..1, before trim) for normalised scroll progress p. Scenes: night 0-.28, hourglass .28-.52, midnight .52-.72, first light .74-.87, new beginning .87-1. */
export function mixAt(p: number): Record<StemId, number> {
  return {
    ambient: 0.55 + 0.10 * ss(0.22, 0.30, p) + 0.15 * ss(0.50, 0.58, p) + 0.20 * ss(0.84, 0.90, p), // quiet bed -> fuller at midnight -> fullest at the end
    piano: 0.55 * ss(0.24, 0.34, p) + 0.15 * ss(0.50, 0.58, p) + 0.10 * ss(0.84, 0.90, p), // sparse notes arrive in the hourglass scene
    strings: 0.55 * ss(0.72, 0.82, p) + 0.35 * ss(0.84, 0.92, p), // enter gently with the first light, deepen in the new beginning
  };
}

interface Manifest { stems?: Partial<Record<StemId, string[]>>; chimeHz?: number }

export class Soundtrack {
  status: 'idle' | 'loading' | 'ready' | 'none' = 'idle';
  chimeHz?: number; starts = 0; loopEnd = 0; decodedMB = 0;
  private gains = new Map<StemId, GainNode>(); private last = new Map<StemId, number>(); private lastT = 0; private p = 0; private sources: AudioBufferSourceNode[] = [];
  readonly out: GainNode;
  private ctx: AudioContext;
  constructor(ctx: AudioContext, dest: AudioNode) { this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(dest); }

  /** Fetch + decode whatever stems exist, then start them together. Resolves true if at least one stem is playing. Safe to call repeatedly. */
  async load(): Promise<boolean> {
    if (this.status !== 'idle') return this.status === 'ready';
    this.status = 'loading';
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return this.none('Save-Data is on');
    const manifest = await this.fetchManifest(); if (!manifest?.stems) return this.none();
    if (typeof manifest.chimeHz === 'number' && manifest.chimeHz > 80 && manifest.chimeHz < 4000) this.chimeHz = manifest.chimeHz;
    const probe = document.createElement('audio');
    const got = await Promise.all(STEM_IDS.map(async (id) => [id, await this.fetchStem(manifest.stems![id], probe)] as const));
    const ok = got.filter((g): g is readonly [StemId, AudioBuffer] => !!g[1]); if (!ok.length) return this.none('no stem could be loaded');
    const durs = ok.map(([, b]) => b.duration), minD = Math.min(...durs);
    if (Math.max(...durs) - minD > 0.05) console.warn('[soundtrack] stems differ in length by', (Math.max(...durs) - minD).toFixed(3), 's; looping all to the shortest');
    this.loopEnd = minD; this.decodedMB = ok.reduce((n, [, b]) => n + (b.length * b.numberOfChannels * 4) / 1048576, 0);
    const t0 = this.ctx.currentTime + 0.15; // one shared start time keeps every stem sample-aligned for the life of the page
    for (const [id, buf] of ok) {
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 0; src.loopEnd = minD;
      const g = this.ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.out); src.start(t0); this.gains.set(id, g); this.sources.push(src);
    }
    this.starts = ok.length; this.status = 'ready'; this.setProgress(this.p, true);
    this.out.gain.cancelScheduledValues(t0); this.out.gain.setTargetAtTime(1, t0, 1.2);
    return true;
  }

  /** Move the mix with scroll. Throttled; only gains change, never playback position. */
  setProgress(p: number, force = false) {
    this.p = p; if (this.status !== 'ready') return;
    const nowMs = performance.now(); if (!force && nowMs - this.lastT < 80) return; this.lastT = nowMs;
    const t = this.ctx.currentTime, m = mixAt(p);
    for (const [id, g] of this.gains) {
      const v = m[id] * TRIM[id]; if (!force && Math.abs(v - (this.last.get(id) ?? -1)) < 0.004) continue;
      this.last.set(id, v); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, 0.7);
    }
  }

  debug() {
    const m = mixAt(this.p), gains: Record<string, number> = {}, targets: Record<string, number> = {};
    for (const [id, g] of this.gains) { gains[id] = +g.gain.value.toFixed(4); targets[id] = +(m[id] * TRIM[id]).toFixed(4); }
    return { status: this.status, starts: this.starts, loopEnd: this.loopEnd, decodedMB: +this.decodedMB.toFixed(1), out: +this.out.gain.value.toFixed(3), gains, targets, chimeHz: this.chimeHz };
  }

  private none(why?: string) { this.status = 'none'; if (why && import.meta.env.DEV) console.info('[soundtrack] procedural fallback:', why); return false; }

  private async fetchManifest(): Promise<Manifest | null> {
    try {
      const res = await fetch(import.meta.env.BASE_URL + 'audio/manifest.json', { cache: 'no-cache' });
      if (!res.ok || (res.headers.get('content-type') || '').includes('text/html')) return null;
      const j = (await res.json()) as unknown; return j && typeof j === 'object' ? (j as Manifest) : null;
    } catch { return null; }
  }

  private async fetchStem(files: string[] | undefined, probe: HTMLAudioElement): Promise<AudioBuffer | null> {
    if (!Array.isArray(files)) return null;
    const names = files.filter((f): f is string => typeof f === 'string' && /^[\w.-]+$/.test(f));
    const playable = names.filter((f) => { const mt = MIME[f.split('.').pop()!.toLowerCase()]; return !mt || probe.canPlayType(mt) !== ''; });
    for (const f of playable) {
      try {
        const res = await fetch(import.meta.env.BASE_URL + 'audio/' + f);
        if (!res.ok || (res.headers.get('content-type') || '').includes('text/html')) continue;
        if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) { console.warn('[soundtrack]', f, 'is larger than', MAX_BYTES / 1048576, 'MB; skipped'); continue; }
        const data = await res.arrayBuffer();
        return await new Promise<AudioBuffer>((ok, bad) => { const r = this.ctx.decodeAudioData(data, ok, bad) as Promise<AudioBuffer> | undefined; r?.catch?.(bad); });
      } catch { /* try the next candidate format */ }
    }
    return null;
  }
}

/**
 * Single continuous track mode. Set TRACK to null to go back to the stem/manifest mode above.
 * A long, through-composed piece is streamed through an <audio> element into the shared master bus (it is never decoded into memory:
 * 7 minutes of stereo would be ~155 MB). It plays ONCE, on its own clock, with its own natural ending — scroll never seeks or
 * restarts it; scroll only moves its gain between gain[0] (night) and gain[1] (final scene). The file is requested only when the visitor presses Sound.
 */
export const TRACK: { file: string; gain: [number, number]; fadeIn: number } | null =
  import.meta.env.DEV && /[?&]stems\b/.test(location.search) ? null // dev/test only (compiled out of production): exercise the stem engine
    : { file: 'unfolding-mirrors.mp3', gain: [0.6, 1.0], fadeIn: 3 };

export class TrackPlayer {
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'error' = 'idle';
  onPlaying?: () => void; onError?: () => void;
  readonly el = new Audio();
  private ctx: AudioContext; private cfg: NonNullable<typeof TRACK>; private gain: GainNode; private p = 0; private lastT = 0; private lastV = -1; private fadeEnd = 0; private fadeT = 0;
  constructor(ctx: AudioContext, dest: AudioNode, cfg: NonNullable<typeof TRACK>) {
    this.ctx = ctx; this.cfg = cfg; const el = this.el; el.preload = 'none'; el.loop = false; // no src yet: nothing is requested until begin()
    this.gain = ctx.createGain(); this.gain.gain.value = 0; ctx.createMediaElementSource(el).connect(this.gain); this.gain.connect(dest);
    el.addEventListener('playing', () => { const first = this.status === 'loading'; this.status = 'playing'; if (first) this.onPlaying?.(); });
    el.addEventListener('ended', () => { this.status = 'ended'; });
    el.addEventListener('error', () => { this.status = 'error'; this.onError?.(); });
  }
  private target(p: number) { return this.cfg.gain[0] + (this.cfg.gain[1] - this.cfg.gain[0]) * ss(0.1, 0.95, p); }
  /** Call synchronously inside the user's tap: browsers only allow play() as part of a gesture. */
  begin(): Promise<boolean> {
    if (this.status === 'error') return Promise.resolve(false);
    if (this.status === 'idle') { this.status = 'loading'; this.el.src = import.meta.env.BASE_URL + 'audio/' + this.cfg.file; this.fadeIn(); }
    return this.resume();
  }
  /** Resume (never restarts) — resolves false if the browser wants another user gesture. */
  resume(): Promise<boolean> {
    if (this.status === 'ended' || this.status === 'error' || this.status === 'idle') return Promise.resolve(this.status === 'ended');
    if (this.el.currentTime < 0.5 && this.status === 'paused') this.fadeIn();
    return this.el.play().then(() => true, (e: unknown) => { if ((e as { name?: string })?.name === 'NotAllowedError') { if (this.status === 'playing') this.status = 'paused'; return false; } if ((e as { name?: string })?.name !== 'AbortError') { this.status = 'error'; this.onError?.(); } return true; });
  }
  pause() { if (this.status === 'playing' || this.status === 'loading') { this.el.pause(); if (this.status === 'playing') this.status = 'paused'; } }
  /** "Restart the journey": the music starts again from the beginning (call from the click handler). */
  restart() {
    const el = this.el; if (this.status === 'idle' || this.status === 'error') return;
    if (this.status === 'ended') { el.currentTime = 0; this.status = 'loading'; this.fadeIn(); void this.resume(); return; }
    if (this.status === 'playing') { const t = this.ctx.currentTime; this.gain.gain.cancelScheduledValues(t); this.gain.gain.setValueAtTime(this.gain.gain.value, t); this.gain.gain.linearRampToValueAtTime(0, t + 0.3); this.fadeEnd = t + 0.3; window.clearTimeout(this.fadeT); this.fadeT = window.setTimeout(() => { el.currentTime = 0; this.fadeIn(); }, 330); return; }
    el.currentTime = 0; // paused (muted): will fade in from the start when sound returns
  }
  private fadeIn() {
    const t = this.ctx.currentTime, v = this.target(this.p), d = this.cfg.fadeIn; const g = this.gain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + d); this.fadeEnd = t + d; this.lastV = v;
    window.clearTimeout(this.fadeT); this.fadeT = window.setTimeout(() => this.setProgress(this.p, true), d * 1000 + 60);
  }
  /** Scroll only moves the gain (throttled, smoothed) — never the playback position. */
  setProgress(p: number, force = false) {
    this.p = p; const t = this.ctx.currentTime; if (t < this.fadeEnd - 0.01) return; // a fade is running: it already ends at the right level
    const now = performance.now(); if (!force && now - this.lastT < 80) return; this.lastT = now;
    const v = this.target(p); if (!force && Math.abs(v - this.lastV) < 0.004) return; this.lastV = v;
    this.gain.gain.cancelScheduledValues(t); this.gain.gain.setTargetAtTime(v, t, 0.8);
  }
  debug() { return { status: this.status, t: +this.el.currentTime.toFixed(2), dur: Number.isFinite(this.el.duration) ? +this.el.duration.toFixed(2) : null, gain: +this.gain.gain.value.toFixed(3), target: +this.target(this.p).toFixed(3), src: this.el.getAttribute('src') }; }
}
