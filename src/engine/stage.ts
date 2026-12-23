import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { params, sky, qualityFor, detectTier, clamp, lerp, type Quality } from './util';
import { Starfield } from './stars';
import { Sky } from './sky';
import { Hourglass, makeEnvironment, makeHourglassEnv, HG } from './hourglass';
import { Digits } from './digits';
import { Fireworks } from './fireworks';
import { PhotoLayer } from './photos';
import { Dust } from './dust';

export type Group = 'core' | 'midnight' | 'dawn';
const FOG_N = new THREE.Color(0x0b1020), FOG_D = new THREE.Color(0xe8a779);
export interface Stats { fps: number; ms: number; dpr: number; tier: string; density: number; bloom: boolean; calls: number; tris: number; adaptive: boolean }

/** One renderer, one camera, one loop. React/GSAP only ever touch `params` and the public methods. */
export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1200);
  composer?: EffectComposer; bloomPass?: UnrealBloomPass; q: Quality; adaptive = true; reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  sky = new Sky(); stars!: Starfield; hourglass!: Hourglass; digits = new Digits(); fw!: Fireworks; dust!: Dust;
  photos: Record<string, PhotoLayer> = {}; backdrop = new THREE.Group();
  ptr = new THREE.Vector2(); private ptrS = new THREE.Vector2(); private ptrIn = false; private userRot = 0; private drag: { x: number; rot: number } | null = null;
  private variant = Stage.variantNow(); private swapTimer = 0;
  private t = 0; private last = performance.now(); private raf = 0; private ema = 16; private frames = 0; private running = false; private disposed = false;
  stats: Stats = { fps: 0, ms: 0, dpr: 1, tier: '', density: 1, bloom: false, calls: 0, tris: 0, adaptive: true };
  private ray = new THREE.Raycaster(); private tmp = new THREE.Vector3(); private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private onVis = () => { if (document.hidden) this.stop(); else this.start(); };

  canvas: HTMLCanvasElement; ready: Promise<void> = Promise.resolve(); external: boolean;
  loaded: Record<Group, boolean> = { core: false, midnight: false, dawn: false }; private groups: Partial<Record<Group, Promise<void>>> = {};
  private loader = new THREE.TextureLoader(); private ndc = new THREE.Vector2(); private ptrLocal = new THREE.Vector3(); private dOpts = { digits: 0, form: 0, dissolve: 0, solid: 0, flash: 0 }; private area = { w: 0, yMin: 0.5, yMax: 3.5 };
  constructor(canvas: HTMLCanvasElement, tier = detectTier(), external = false) {
    this.canvas = canvas; this.external = external; this.q = qualityFor(tier);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0; this.renderer.setClearColor(0x050609);
    this.scene.fog = new THREE.FogExp2(0x0b1020, 0.01); this.scene.add(this.camera, this.sky.group); this.camera.add(this.backdrop);
    this.scene.environment = makeEnvironment(this.renderer);
    const key = new THREE.DirectionalLight(0xffd7a0, 1.4); key.position.set(3, 4, 5); const rim = new THREE.DirectionalLight(0x6a86ff, 1.0); rim.position.set(-5, 2, -3);
    this.scene.add(key, rim, new THREE.AmbientLight(0x1a2036, 0.6));
    this.build(); this.applyQuality(); this.bind(); this.resize();
  }
  private build() {
    const q = this.q; this.stars = new Starfield(q.stars); this.hourglass = new Hourglass(q.sand, makeHourglassEnv(this.renderer)); this.fw = new Fireworks(q.fwSlots, q.fwPer); this.dust = new Dust(q.dust);
    const px = (p: string) => import.meta.env.BASE_URL + 'img/' + p + '-' + this.variant + '.webp';
    const P = this.photos;
    P.milky = new PhotoLayer(px('stars'), 'screen', 300, 0.008);
    P.city = new PhotoLayer(px('city'), 'screen', 220, 0.02, new THREE.Vector2(0.5, 0.45), -0.04);
    P.fwB = new PhotoLayer(px('fireworks-b'), 'screen', 260, 0.014, new THREE.Vector2(0.4, 0.62), -0.02, -0.24);
    P.fwA = new PhotoLayer(px('fireworks-a'), 'screen', 240, 0.026, new THREE.Vector2(0.5, 0.58), 0.1, 0.06);
    P.sunrise = new PhotoLayer(px('sunrise'), 'normal', 320, 0.01, new THREE.Vector2(0.6, 0.78), -0.2);
    P.mist = new PhotoLayer(px('mist'), 'normal', 315, 0.01, new THREE.Vector2(0.18, 0.6));
    P.ridgesPh = new PhotoLayer(px('ridges'), 'normal', 305, 0.012, new THREE.Vector2(0.5, 0.5));
    P.sunFg = new PhotoLayer(px('sunrise'), 'foreground', 120, 0.045, new THREE.Vector2(0.5, 0.5), -0.2);
    for (const k of Object.keys(P)) this.backdrop.add(P[k].mesh);
    this.scene.add(this.stars.points, this.dust.points, this.hourglass.group, this.fw.points, this.digits.group);
    this.ready = this.preload('core'); // only the opening scene blocks first reveal
  }
  /** Portrait crops below this aspect ratio, landscape crops otherwise. */
  private static variantNow(): 'mobile' | 'desktop' { return innerWidth / innerHeight < 0.9 ? 'mobile' : 'desktop'; }
  /** After a rotation/resize settles: if the crop variant changed, swap already-loaded photographs. The old texture stays on screen until the new one is uploaded, then it is freed. Layers not loaded yet just pick up the new url. */
  private syncVariant = () => {
    const v = Stage.variantNow(); if (v === this.variant || this.disposed) return; this.variant = v;
    const an = this.renderer.capabilities.getMaxAnisotropy(), P = this.photos;
    for (const [k, l] of Object.entries(P)) {
      l.url = l.url.replace(/-(mobile|desktop)\.webp$/, `-${v}.webp`);
      if (!l.started || k === 'sunFg') continue; // sunFg shares the sunrise texture
      l.load(this.loader, an).then((old) => {
        if (old === undefined || !l.tex || this.disposed) return; this.renderer.initTexture(l.tex);
        if (k === 'sunrise') P.sunFg.adopt(l.tex); // re-point the foreground layer before the old texture is freed
        if (old && old !== l.tex) old.dispose();
      }).catch((e) => console.warn('photo swap failed', k, e));
    }
  };
  private static GROUPS: Record<Group, string[]> = { core: ['milky', 'city'], midnight: ['fwB', 'fwA'], dawn: ['mist', 'sunrise', 'ridgesPh'] };
  /** Scene-based staging: each group is fetched once, textures are uploaded to the GPU on arrival so no frame hitches or blanks when the layer fades in. */
  preload(g: Group): Promise<void> {
    if (this.groups[g]) return this.groups[g]!;
    const an = this.renderer.capabilities.getMaxAnisotropy(), P = this.photos;
    const jobs: Promise<unknown>[] = Stage.GROUPS[g].map((k) => P[k].load(this.loader, an).then(() => { if (P[k].tex) this.renderer.initTexture(P[k].tex!); }).catch((e) => console.warn('photo failed', k, e)));
    if (g === 'midnight') jobs.push(this.digits.init(this.q.digits, 7).then(() => this.digits.setDensity(this.q.density)).catch((e) => console.error('digits failed', e)));
    if (g === 'dawn') jobs[Stage.GROUPS.dawn.indexOf('sunrise')] = (jobs[Stage.GROUPS.dawn.indexOf('sunrise')] as Promise<unknown>).then(() => { if (P.sunrise.tex) P.sunFg.adopt(P.sunrise.tex); }); // one texture, two layers
    return (this.groups[g] = Promise.all(jobs).then(() => { this.loaded[g] = true; }));
  }
  /** Estimated GPU texture memory in MB (width x height x 4 bytes x 1.33 for mip chain). Estimate, not a measurement. */
  textureMB() { const seen = new Set<THREE.Texture>(); let b = 0; for (const l of Object.values(this.photos)) { const t = l.tex; if (t && !seen.has(t)) { seen.add(t); const im = t.image as { width: number; height: number }; b += im.width * im.height * 4 * 1.33; } } return b / 1048576; }
  applyQuality() {
    const q = this.q; this.renderer.setPixelRatio(q.dpr); this.stats.tier = q.tier;
    this.hourglass.setDensity(q.density); this.dust.setDensity(q.density); if (this.digits.ready) this.digits.setDensity(q.density);
    if (q.bloom && !this.composer) {
      this.composer = new EffectComposer(this.renderer); this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.7, 0.78); this.composer.addPass(this.bloomPass); this.composer.addPass(new OutputPass());
      this.resize();
    }
    if (!q.bloom && this.composer) { this.composer.dispose(); this.composer = undefined; this.bloomPass = undefined; }
    if (this.composer) this.composer.setPixelRatio(q.dpr);
  }
  setTier(t: Quality['tier'] | 'auto') { this.adaptive = t === 'auto'; this.q = qualityFor(t === 'auto' ? detectTier() : t); this.applyQuality(); this.resize(); this.stats.adaptive = this.adaptive; }
  resize = () => {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w / h < 0.9 ? 58 : w / h < 1.3 ? 48 : 40; this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h); this.bloomPass?.resolution.set(w / 2, h / 2);
    clearTimeout(this.swapTimer); if (Stage.variantNow() !== this.variant) this.swapTimer = window.setTimeout(this.syncVariant, 350);
  };
  private bind() {
    addEventListener('resize', this.resize); document.addEventListener('visibilitychange', this.onVis);
    addEventListener('pointermove', this.onMove, { passive: true });
    this.canvas.addEventListener('pointerdown', this.onDown); addEventListener('pointerup', this.onUp); addEventListener('pointercancel', this.onUp);
  }
  private onMove = (e: PointerEvent) => {
    this.ptr.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)); this.ptrIn = e.pointerType !== 'touch' || !!this.drag;
    if (this.drag) { this.userRot = this.drag.rot + (e.clientX - this.drag.x) * 0.012; }
  };
  private onDown = (e: PointerEvent) => { if (params.hourglass > 0.5) this.drag = { x: e.clientX, rot: this.userRot }; this.onMove(e); };
  private onUp = () => { this.drag = null; this.ptrIn = false; };
  /** World point on the z = zPlane plane under a client position. */
  worldAt(cx: number, cy: number, zPlane: number, out = new THREE.Vector3()) {
    const r = this.canvas.getBoundingClientRect(); const ndc = this.ndc.set(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1));
    this.ray.setFromCamera(ndc, this.camera); this.plane.constant = -zPlane; return this.ray.ray.intersectPlane(this.plane, out) ?? out.set(0, 0, zPlane);
  }
  /** Seeded celebratory sequence for the reveal moment. */
  finale() { const xs = [-3.2, 0.2, 3.1, -1.4, 1.9]; xs.forEach((x, i) => setTimeout(() => this.fw.burst(x * Math.min(1, this.camera.aspect), 1.6 + (i % 3) * 0.9, -4 - (i % 2) * 2, (['peony', 'chrysanthemum', 'willow', 'ring', 'palm'] as const)[i], 100 + i, 0.5), i * 420)); }
  /** Golden ring around the hourglass when a wish is sealed. */
  sealBurst() { this.fw.burst(0, 0.4, -1.5, 'ring', 77, 0.1); this.fw.burst(0, 0.4, -1.5, 'double', 78, 0.45); }
  burstAt(cx: number, cy: number) { const p = this.worldAt(cx, cy, -5); this.fw.burst(p.x, p.y, p.z, undefined, undefined, 0.55); }
  private paused = false;
  start() { this.paused = false; if (this.external || this.running || this.disposed) return; this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  stop() { this.paused = true; this.running = false; cancelAnimationFrame(this.raf); }
  private loop = (now: number) => { if (!this.running) return; this.raf = requestAnimationFrame(this.loop); this.frame(now); };
  /** One frame. Called by our own RAF loop, or by gsap.ticker when `external` so the page has a single render loop. */
  frame(now: number) { if (this.paused || this.disposed) return; const dtRaw = (now - this.last) / 1000; this.last = now; if (dtRaw <= 0) return; const dt = Math.min(dtRaw, 0.05); this.t += dt; this.step(dt); this.render(); this.measure(dtRaw * 1000); }
  /** Deterministic single step (used by tests / reduced motion static frames). */
  step(dt: number) {
    const P = params, t = this.t, px = this.renderer.getPixelRatio();
    this.ptrS.lerp(this.ptr, 1 - Math.exp(-dt * 3)); const motion = this.reduced ? 0.25 : 1;
    const cam = this.camera, dist = P.camZ; cam.position.set(P.camX + this.ptrS.x * 0.4 * motion, P.camY + this.ptrS.y * 0.22 * motion, dist); cam.lookAt(this.ptrS.x * 0.1, P.lookY, -6); cam.updateMatrixWorld();
    const tf = Math.tan((cam.fov * Math.PI) / 360), hH = 2 * 8.6 * tf, hW = hH * cam.aspect, dW = 2 * 12 * tf * cam.aspect, visH = 2 * dist * tf, visW = visH * cam.aspect;
    const hgS = clamp(Math.min((0.74 * hH) / HG.TOTAL, (0.8 * hW) / HG.WIDTH), 0.3, 1.6); this.hourglass.group.scale.setScalar(hgS);
    const dgS = clamp(((cam.aspect < 0.9 ? 0.72 : 0.84) * dW) / this.digits.width, 0.3, 1.3); this.digits.group.scale.setScalar(dgS);
    // sky + fog follow dawn
    this.sky.update(t, P.dawn, cam, P.dawn > 0.04 ? Math.max(0, 1 - P.sunrise * 2.4) : 0); const fogC = (this.scene.fog as THREE.FogExp2).color; fogC.lerpColors(FOG_N, FOG_D, P.dawn * 0.8); (this.scene.fog as THREE.FogExp2).density = lerp(0.012, 0.006, P.dawn);
    this.scene.background = null;
    this.stars.update(t, px, P.stars * (1 - P.sunrise * 0.9) * (1 - P.dawn * 0.85));
    this.dust.update(t, px, P.dust, P.dawn);
    this.hourglass.update(t, px, P.sand, P.hourglass, P.hgRot + this.userRot, 0.12 * motion); this.hourglass.group.position.y = Math.sin(t * 0.6) * 0.04 * motion;
    // pointer → digit-local coords for particle repel
    let ptr: THREE.Vector3 | null = null;
    if (this.ptrIn && P.digits > 0.1) { this.worldAt(((this.ptr.x + 1) / 2) * innerWidth, ((1 - this.ptr.y) / 2) * innerHeight, 0, this.tmp); ptr = this.ptrLocal.copy(this.tmp).divideScalar(dgS); }
    const k = 1 - sky.clear, fl = Math.max(P.flash, this.fw.flashLevel) * k;
    const o = this.dOpts; o.digits = P.digits; o.form = P.form; o.dissolve = P.dissolve; o.solid = P.solid; o.flash = fl; this.digits.update(t, px, o, ptr);
    this.digits.group.rotation.y = this.ptrS.x * 0.16 * motion; this.digits.group.rotation.x = -this.ptrS.y * 0.08 * motion;
    this.area.w = visW * 0.7; this.area.yMax = Math.max(3.5, visH * 0.4); this.fw.update(dt, px, (this.reduced ? Math.min(P.fwAuto, 0.4) : P.fwAuto) * (k > 0.98 ? 1 : 0), k, this.area, this.reduced);
    const ph = this.photos, pt = this.ptrS, z = P.zoom;
    ph.milky.update(t, cam, 0.5 * P.stars * (1 - P.dawn), 2, pt);
    ph.city.update(t, cam, P.city * (1 - P.sunrise), 2, pt, z);
    ph.fwB.update(t, cam, 0.5 * P.photoFW * k, P.fwReveal * 0.85, pt, 1, 0.55);
    ph.fwA.update(t, cam, 0.8 * P.photoFW * k, P.fwReveal, pt, 1, 0.72);
    ph.mist.update(t, cam, P.mist, 2, pt, z, 1.1);
    ph.ridgesPh.update(t, cam, P.ridgesPh, 2, pt, z, 1.1);
    ph.sunrise.update(t, cam, P.sunrise, 0.15 + P.sunrise * 1.9, pt, z, 1.12);
    ph.sunFg.update(t, cam, P.sunrise, 2, pt, z, 1.12);
    if (this.bloomPass) this.bloomPass.strength = P.bloom + fl * 0.6;
  }
  render() { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    const i = this.renderer.info.render; this.stats.calls = i.calls; this.stats.tris = i.triangles; }
  private measure(ms: number) {
    this.ema = lerp(this.ema, Math.min(ms, 100), 0.06); this.stats.ms = this.ema; this.stats.fps = 1000 / this.ema; this.stats.dpr = this.renderer.getPixelRatio(); this.stats.density = this.q.density; this.stats.bloom = !!this.composer;
    if (!this.adaptive || ++this.frames % 90 !== 0) return; const q = this.q;
    // measured steps: DPR first, then particle density, then bloom; recover slowly when there is headroom
    if (this.ema > 24) { if (q.dpr > 0.8) q.dpr = Math.max(0.75, q.dpr - 0.25); else if (q.density > 0.5) q.density = Math.max(0.45, q.density - 0.15); else if (q.bloom) q.bloom = false; this.applyQuality(); }
    else if (this.ema < 13 && (q.dpr < Math.min(devicePixelRatio, q.dprCap) || q.density < 1)) { if (q.density < 1) q.density = Math.min(1, q.density + 0.15); else q.dpr = Math.min(q.dprCap, q.dpr + 0.25); this.applyQuality(); }
  }
  dispose() {
    this.disposed = true; clearTimeout(this.swapTimer); this.stop(); removeEventListener('resize', this.resize); document.removeEventListener('visibilitychange', this.onVis);
    removeEventListener('pointermove', this.onMove); removeEventListener('pointerup', this.onUp); removeEventListener('pointercancel', this.onUp); this.canvas.removeEventListener('pointerdown', this.onDown);
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose()); });
    Object.values(this.photos).forEach((p) => p.tex?.dispose()); this.composer?.dispose(); this.renderer.dispose();
  }
}
