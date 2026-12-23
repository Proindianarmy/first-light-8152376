import { Soundtrack, TrackPlayer, TRACK } from './soundtrack';

const LEVEL = 0.5; // master loudness when sound is on (unchanged from the original)

/**
 * Optional sound. Created only after an explicit user gesture; never autoplays.
 * Layers: (1) the original procedural drone — the loading bridge and the fallback, (2) an optional scroll-mixed stem soundtrack
 * (see soundtrack.ts / docs/AUDIO.md) that replaces the drone once its files have loaded, (3) the original chime and boom effects.
 * Muting or hiding the tab fades out and then suspends the AudioContext; it resumes only when sound is still wanted
 * (after a user gesture where the browser demands one). The iOS audio session is only ever set to 'ambient' (optional progressive enhancement, never relied on), so the silent switch is respected.
 */
export class SoundFX {
  private ctx?: AudioContext; private master?: GainNode; private pad?: GainNode; private padOscs: OscillatorNode[] = []; private track?: Soundtrack; private tp?: TrackPlayer;
  on = false; private p = 0; private padLive = true; private suspendT = 0; private armed: (() => void) | null = null;

  private ensure() {
    if (this.ctx) return; const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!C) return;
    const ctx = (this.ctx = new C()); this.master = ctx.createGain(); this.master.gain.value = 0;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.25; // safety limiter only
    this.master.connect(lim); lim.connect(ctx.destination);
    this.pad = ctx.createGain(); this.pad.gain.value = 0.0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; this.pad.connect(lp); lp.connect(this.master);
    [55, 82.41, 110.0, 164.81].forEach((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 4; const g = ctx.createGain(); g.gain.value = 0.12 / (i + 1); o.connect(g); g.connect(this.pad!); o.start(); this.padOscs.push(o); });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05; const lg = ctx.createGain(); lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); this.padOscs.push(lfo);
    if (TRACK) { this.tp = new TrackPlayer(ctx, this.master, TRACK); this.tp.onPlaying = () => this.retirePad(); } else this.track = new Soundtrack(ctx, this.master);
    try { const as = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (as) as.type = 'ambient'; } catch { /* optional enhancement; never relied on for silent-switch behaviour */ }
    document.addEventListener('visibilitychange', this.onVis);
    ctx.onstatechange = () => { if (this.on && !document.hidden && ctx.state !== 'running') this.armGesture(); }; // e.g. iOS "interrupted" after a call
  }

  private ramp(v: number, secs: number) { const m = this.master, c = this.ctx; if (!m || !c) return; const t = c.currentTime; m.gain.cancelScheduledValues(t); m.gain.setValueAtTime(m.gain.value, t); m.gain.linearRampToValueAtTime(v, t + secs); }

  async set(on: boolean) {
    this.ensure(); const ctx = this.ctx; if (!ctx || !this.master || (!this.track && !this.tp)) return false;
    clearTimeout(this.suspendT); this.on = on;
    if (on) { // resume() is the first call so it still counts as part of the user's tap (iOS Safari)
      const r = ctx.state !== 'running' ? ctx.resume().catch(() => undefined) : Promise.resolve(); this.ramp(LEVEL, 0.8);
      void this.tp?.begin(); // synchronous, still inside the tap: the music file is requested only now
      await r; this.track?.setProgress(this.p, true); this.tp?.setProgress(this.p, true); if (this.track) void this.loadTrack();
    } else { this.ramp(0, 0.8); this.suspendT = window.setTimeout(() => { if (!this.on) { this.tp?.pause(); void ctx.suspend(); } }, 1000); }
    return this.on;
  }

  /** Stems (if present) take over from the drone; otherwise the drone simply carries on. */
  private async loadTrack() {
    const tr = this.track, ctx = this.ctx; if (!tr || !ctx || !(await tr.load())) return;
    this.retirePad();
  }
  /** The real music is playing: fade the procedural drone out and free its oscillators. */
  private retirePad() {
    const ctx = this.ctx; if (!ctx || !this.padLive || !this.pad) return; this.padLive = false; this.pad.gain.cancelScheduledValues(ctx.currentTime); this.pad.gain.setTargetAtTime(0, ctx.currentTime, 0.9);
    setTimeout(() => { this.padOscs.forEach((o) => { try { o.stop(); } catch { /* already stopped */ } }); this.padOscs = []; }, 5000);
  }

  private onVis = () => {
    const ctx = this.ctx; if (!ctx || !this.on) return; clearTimeout(this.suspendT);
    if (document.hidden) { this.ramp(0, 0.25); this.suspendT = window.setTimeout(() => { if (document.hidden) { this.tp?.pause(); void ctx.suspend(); } }, 300); } else void this.resumeVisible();
  };
  private async resumeVisible() {
    const ctx = this.ctx; if (!ctx || !this.on) return;
    await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 600))]);
    const ok = this.tp ? await this.tp.resume() : true; // the track continues from where it paused (never restarts)
    if (ctx.state === 'running' && ok) { this.track?.setProgress(this.p, true); this.tp?.setProgress(this.p, true); this.ramp(LEVEL, 1.2); } else this.armGesture();
  }
  /** The browser refused to resume on its own: wait for the next real interaction. */
  private armGesture() {
    if (this.armed) return; const ev = ['pointerup', 'touchend', 'keydown', 'click'];
    const go = () => { ev.forEach((e) => window.removeEventListener(e, go, true)); this.armed = null; if (this.on && !document.hidden) void this.resumeVisible(); };
    ev.forEach((e) => window.addEventListener(e, go, true)); this.armed = go;
  }

  /** journey progress 0..1: drives the stem mix (or, until/unless stems exist, the drone swell) */
  progress(p: number) { this.p = p; if (this.padLive && this.pad && this.ctx) this.pad.gain.setTargetAtTime(0.35 + p * 0.65, this.ctx.currentTime, 0.6); this.track?.setProgress(p); this.tp?.setProgress(p); }
  /** "Restart the journey": the music begins again from the start (only affects single-track mode). */
  restart() { this.tp?.restart(); }

  private live() { return this.on && !!this.ctx && !!this.master && this.ctx.state === 'running'; }
  chime(freq = this.track?.chimeHz ?? 880) { if (!this.live()) return; const t = this.ctx!.currentTime;
    [1, 1.5, 2.01].forEach((m, i) => { const o = this.ctx!.createOscillator(); o.type = 'sine'; o.frequency.value = freq * m; const g = this.ctx!.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13 / (i + 1), t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + 2.4); o.connect(g); g.connect(this.master!); o.start(t); o.stop(t + 2.5); }); }
  boom() { if (!this.live()) return; const c = this.ctx!, t = c.currentTime, n = c.createBuffer(1, c.sampleRate * 0.9, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); const s = c.createBufferSource(); s.buffer = n;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; const g = c.createGain(); g.gain.value = 0.35; s.connect(f); f.connect(g); g.connect(this.master!); s.start(t); }

  /** dev/test only */
  debug() { return { ctx: this.ctx?.state ?? 'none', on: this.on, master: +(this.master?.gain.value ?? 0).toFixed(3), padLive: this.padLive, padGain: +(this.pad?.gain.value ?? 0).toFixed(3), track: this.track?.debug() ?? null, tp: this.tp?.debug() ?? null, time: this.ctx?.currentTime ?? 0 }; }
}
