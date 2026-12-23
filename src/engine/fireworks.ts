import * as THREE from 'three';
import { mulberry32, finishFrag } from './util';

type Kind = 'peony' | 'chrysanthemum' | 'ring' | 'willow' | 'palm' | 'double';
const KINDS: Kind[] = ['peony', 'chrysanthemum', 'ring', 'willow', 'palm', 'double'];
const GOLD = [1, 0.78, 0.38], PALE = [1, 0.93, 0.76], AMBER = [1, 0.55, 0.18], WHITE = [1, 1, 0.95], ROSE = [1, 0.62, 0.45];
const TRAIL_M = 10, TRAIL_DT = 0.03, LAUNCH_M = 10;

/** Pooled GPU fireworks. Each shell grain has TRAIL_M delayed ghosts; position is analytic (drag + gravity) so the CPU only writes on spawn. */
export class Fireworks {
  points: THREE.Points; mat: THREE.ShaderMaterial; slots: number; per: number; next = 0; seedN = 0; t = 0;
  private a: Record<string, THREE.BufferAttribute>; private spawnTimes: number[]; private nextAuto = 0.5;
  private rng: () => number; flashLevel = 0;
  constructor(slots: number, per: number, seed = 7) {
    this.slots = slots; this.per = per * TRAIL_M + LAUNCH_M + 1; this.rng = mulberry32(seed);
    const total = this.slots * this.per, g = new THREE.BufferGeometry(); this.spawnTimes = new Array(slots).fill(-100);
    const mk = (name: string, size: number) => { const b = new THREE.BufferAttribute(new Float32Array(total * size), size); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b; };
    this.a = { position: mk('position', 3), aVel: mk('aVel', 3), aBirth: mk('aBirth', 1), aLife: mk('aLife', 1), aColor: mk('aColor', 3), aSize: mk('aSize', 1), aMisc: mk('aMisc', 4) };
    this.a.aBirth.array.fill(1e5);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 1 }, uClear: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 aVel,aColor; attribute float aBirth,aLife,aSize; attribute vec4 aMisc; // drag, gravity, trailJ, kind
        uniform float uTime,uPx,uClear; varying vec3 vC; varying float vA; varying float vK;
        void main(){
          float j=aMisc.z; float t=uTime-aBirth-j*${TRAIL_DT.toFixed(3)}*(aMisc.w>1.5?.55:1.); vK=aMisc.w;
          vec3 p=position; float k=t/aLife;
          if(t<0.||k>1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vA=0.; vC=vec3(0.); return; }
          if(aMisc.w<.5){ float dr=aMisc.x; p+=aVel*((1.-exp(-dr*t))/dr); p.y-=.5*aMisc.y*t*t; }
          else if(aMisc.w<1.5){ p+=vec3(0.); }
          else { float e=1.-pow(1.-clamp(k,0.,1.),2.2); p+=aVel*(1.-e); }
          p.y+=uClear*(.35+.9*fract(aBirth*7.31+j*.173)); p.x+=uClear*(fract(aBirth*3.7+j*.31)-.5)*.5; // dissolve: grains drift up and apart as they fade
          float fade=pow(1.-k,1.6)*(1.-uClear); float trail=1.-j/${TRAIL_M.toFixed(1)}*.85;
          vec3 c=mix(aColor,vec3(1.,.38,.12),smoothstep(.55,1.,k)*(aMisc.w<.5?.7:0.));
          float tw=aMisc.w<.5?(.7+.3*sin(t*40.+aBirth*90.+j)):1.;
          vA=fade*trail*tw; vC=c;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          float sz=aSize*(aMisc.w>.5&&aMisc.w<1.5?(1.-k)*9.+1.:1.)*(1.-j/${TRAIL_M.toFixed(1)}*.4);
          gl_PointSize=sz*uPx*(34.0/-mv.z); gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; varying vec3 vC; varying float vA; varying float vK;
        void main(){ vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5||vA<=0.) discard;
          float core=smoothstep(.5,0.,d); core=pow(core,vK>.5&&vK<1.5?1.6:2.2);
          gl_FragColor=vec4(vC*core*vA*uOpacity*(vK>.5&&vK<1.5?.4:1.1),1.); ${finishFrag} }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
  }
  /** Launch a shell. Pattern is derived from the seed so a given burst index is reproducible. */
  burst(x: number, y: number, z: number, kind?: Kind, seed?: number, delay = 0.7) {
    const rnd = mulberry32(seed ?? (this.seedN++ * 7919 + 13)); const k = kind ?? KINDS[Math.floor(rnd() * KINDS.length)];
    const s = this.next; this.next = (this.next + 1) % this.slots; const base = s * this.per; const A = this.a;
    const birth = this.t + delay; this.spawnTimes[s] = birth;
    const put = (i: number, vx: number, vy: number, vz: number, b: number, life: number, c: number[], size: number, drag: number, grav: number, j: number, kk: number, ox = x, oy = y, oz = z) => {
      const o = base + i; (A.position.array as Float32Array).set([ox, oy, oz], o * 3); (A.aVel.array as Float32Array).set([vx, vy, vz], o * 3);
      A.aBirth.array[o] = b; A.aLife.array[o] = life; (A.aColor.array as Float32Array).set(c, o * 3); A.aSize.array[o] = size; (A.aMisc.array as Float32Array).set([drag, grav, j, kk], o * 4);
    };
    let i = 0; const nGrain = Math.floor((this.per - LAUNCH_M - 1) / TRAIL_M);
    // rocket: rises from below along a slightly leaning arc
    const lx = (rnd() - 0.5) * 1.2, lh = 6 + rnd() * 2;
    for (let j = 0; j < LAUNCH_M; j++) put(i++, -lx, -lh, 0, birth - delay, delay, GOLD.map((v) => v * 0.9), 2.4, 0, 0, j, 2);
    put(i++, 0, 0, 0, birth, 0.32, WHITE, 5.2, 0, 0, 0, 1); // flash (kind 1)
    const pal = [GOLD, PALE, AMBER, WHITE, ROSE]; const main = k === 'willow' ? AMBER : k === 'palm' ? GOLD : pal[Math.floor(rnd() * 2)];
    const tilt = rnd() * Math.PI, tilt2 = rnd() * Math.PI * 2;
    for (let n = 0; n < nGrain; n++) {
      const f = n / nGrain; let dir: number[], sp = 3.6, drag = 1.5, grav = 1.4, life = 2.4, size = 2.6, col = main;
      const golden = Math.PI * (3 - Math.sqrt(5));
      const sph = () => { const yy = 1 - 2 * ((n + 0.5) / nGrain); const rr = Math.sqrt(1 - yy * yy), th = n * golden; return [Math.cos(th) * rr, yy, Math.sin(th) * rr]; };
      switch (k) {
        case 'ring': { const a = f * Math.PI * 2; const v = [Math.cos(a), Math.sin(a), 0]; // tilt ring in 3D
          const c1 = Math.cos(tilt), s1 = Math.sin(tilt); dir = [v[0], v[1] * c1 - v[2] * s1, v[1] * s1 + v[2] * c1]; sp = 3.5 + (n % 2) * 0.25; drag = 1.7; life = 2.1; col = n % 3 ? GOLD : PALE; break; }
        case 'chrysanthemum': dir = sph(); sp = 3.2 + rnd() * 1.8; drag = 1.1; grav = 1.0; life = 3.0; size = 2.2; col = n % 5 ? GOLD : WHITE; break;
        case 'willow': dir = sph(); sp = 2.4 + rnd() * 1.6; drag = 2.1; grav = 1.15; life = 4.4; size = 2.4; col = n % 4 ? AMBER : GOLD; break;
        case 'palm': { const arm = n % 7, a = (arm / 7) * Math.PI * 2 + tilt2, el = 0.5 + 0.35 * Math.sin(arm * 2.1);
          dir = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]; sp = 1.2 + (f * 7 % 1) * 3.2 + 0.4; drag = 1.25; grav = 0.9; life = 3.2; size = 3.0; col = GOLD; break; }
        case 'double': dir = sph(); if (n % 3 === 0) { sp = 1.8; col = WHITE; life = 1.9; } else { sp = 3.9 + rnd() * 0.4; col = GOLD; } break;
        default: dir = sph(); sp = 3.4 + rnd() * 0.9; col = n % 4 ? main : PALE;
      }
      const jit = 0.06, SC = 1.5; const vx = (dir[0] + (rnd() - 0.5) * jit) * sp * SC, vy = (dir[1] + (rnd() - 0.5) * jit) * sp * SC, vz = (dir[2] + (rnd() - 0.5) * jit) * sp * SC; size *= 1.5;
      for (let j = 0; j < TRAIL_M; j++) put(i++, vx, vy, vz, birth, life, col, size, drag, grav, j, 0);
    }
    for (const key of Object.keys(A)) { const at = A[key]; at.clearUpdateRanges(); at.addUpdateRange(base * at.itemSize, this.per * at.itemSize); at.needsUpdate = true; }
  }
  /** Drop every live shell (used once the sky has fully faded, so nothing can reappear). */
  flush() { const A = this.a.aBirth; A.array.fill(1e5); A.clearUpdateRanges(); A.needsUpdate = true; this.spawnTimes.fill(-100); this.flashLevel = 0; }
  update(dt: number, px: number, auto: number, opacity: number, spawnArea: { w: number; yMin: number; yMax: number }, reduced = false) {
    this.t += dt; const u = this.mat.uniforms; u.uTime.value = this.t; u.uPx.value = px; u.uOpacity.value = 1; u.uClear.value = 1 - opacity;
    this.points.visible = opacity > 0.003;
    if (auto > 0.01) { this.nextAuto -= dt; if (this.nextAuto <= 0) { const r = this.rng;
      this.burst((r() - 0.5) * spawnArea.w, spawnArea.yMin + r() * (spawnArea.yMax - spawnArea.yMin), -2 - r() * 7);
      this.nextAuto = (0.45 + r() * 1.15) / auto; } }
    let fl = 0; for (const b of this.spawnTimes) { const a = this.t - b; if (a > 0 && a < 0.5) fl = Math.max(fl, Math.exp(-a * 9)); }
    this.flashLevel = reduced ? 0 : Math.min(0.35, fl * 0.35);
  }
}
