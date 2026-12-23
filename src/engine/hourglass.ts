import * as THREE from 'three';
import { mulberry32, finishFrag, smooth } from './util';

/* ------------------------------------------------------------------------------------------------
 * Luxury hourglass: crystal glass with real wall thickness, champagne-gold frame, particle sand.
 * Units: chamber half-height H, glass is mirrored about y = 0 (the neck).
 * ---------------------------------------------------------------------------------------------- */
const H = 1.58; // neck → outer rim
const WALL = 0.02; // normal wall thickness
const CAP = 0.035; // end-cap thickness
const HIN = H - CAP; // inner cavity half-height
const DUR = 0.12; // fraction of progress a grain spends in flight
const ANGLE = Math.tan((33 * Math.PI) / 180); // angle of repose of the heap
/** Exported so the stage can fit the object to the viewport. */
export const HG = { H, TOTAL: 4.3, WIDTH: 1.7 };

// outer radius control points (radius, height above the neck): a long, smooth teardrop
const CTRL: [number, number][] = [[0.04, 0], [0.046, 0.05], [0.075, 0.14], [0.15, 0.28], [0.262, 0.46], [0.385, 0.7], [0.47, 0.98], [0.5, 1.22], [0.48, 1.4], [0.42, 1.5], [0.33, H]];
const prof = (() => {
  const c = new THREE.CatmullRomCurve3(CTRL.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const ys: number[] = [], rs: number[] = []; let last = -1;
  for (const p of c.getPoints(240)) if (p.y > last + 1e-4) { ys.push(p.y); rs.push(p.x); last = p.y; }
  return { ys, rs };
})();
const lerpTab = (y: number) => { // outer radius at height y (0..H)
  const { ys, rs } = prof; if (y <= 0) return rs[0]; if (y >= H) return rs[rs.length - 1];
  let lo = 0, hi = ys.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ys[m] > y) hi = m; else lo = m; }
  const t = (y - ys[lo]) / (ys[hi] - ys[lo]); return rs[lo] + (rs[hi] - rs[lo]) * t;
};
const rOut = (y: number) => lerpTab(Math.abs(y));
const rIn = (y: number) => { // inner radius with constant normal thickness, thicker toward the caps
  const a = Math.abs(y), e = 0.01, sl = (lerpTab(a + e) - lerpTab(Math.max(0, a - e))) / (2 * e);
  const t = (WALL + 0.02 * smooth(1.3, H, a)) * Math.sqrt(1 + sl * sl);
  return Math.max(0.017, lerpTab(a) - t);
};
/** Inner radius at depth d below/above the neck, d ∈ [0, HIN] (inner cavity is the outer profile squeezed by the caps). */
const rCav = (d: number) => rIn((d * H) / HIN);

export function makeEnvironment(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 20, 30), new THREE.MeshBasicMaterial({ color: 0x06080f, side: THREE.BackSide })));
  const panel = (c: number, i: number, w: number, h: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(0xffd9a0, 9, 8, 3, [6, 5, 7]);      // warm key
  panel(0xffb066, 5, 3, 10, [-9, 1, 3]);    // amber side strip
  panel(0x7d96ff, 2.2, 10, 2, [-4, 7, -8]); // cool rim
  panel(0xfff1d6, 4, 14, 1.5, [0, 9, 0]);   // top strip
  panel(0xd98a3a, 2.5, 12, 3, [0, -8, 4]);  // warm floor bounce
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02); pm.dispose();
  return rt.texture;
}


export function makeHourglassEnv(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 20, 30), new THREE.MeshBasicMaterial({ color: 0x04060c, side: THREE.BackSide })));
  const panel = (c: number, i: number, w: number, h: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(0xffe2b4, 10, 1.2, 9, [6, 0.5, 6]);     // tall warm softbox (key, right/front): long clean streaks on glass + metal
  panel(0xffd7a0, 5, 7, 2.2, [3, 6.5, 4]);       // warm top strip
  panel(0x9db4ff, 2.2, 1.4, 11, [-6.5, 0.5, -2.5]); // cool rim strip (left/back): wide + dim so it reads as a long edge light, not a dot
  panel(0xb7c8ff, 0.9, 10, 1.6, [-3, 7, -6]);    // soft cool top-back
  panel(0xc9964e, 1.8, 12, 2.5, [0, -8, 3]);     // low warm bounce
  panel(0xfff3dc, 1.4, 0.8, 7, [-3.5, 0, 7]);    // thin front-left kicker so the left edge reads
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(s, 0.03); pm.dispose(); return rt.texture;
}

export class Hourglass {
  group = new THREE.Group();
  sandMat: THREE.ShaderMaterial; rimMat!: THREE.ShaderMaterial; glassMats: THREE.MeshPhysicalMaterial[] = []; goldMats: THREE.MeshStandardMaterial[] = [];
  sand: THREE.Points; sandCount: number; private glassBase = [0.55, 0.62];
  constructor(sandCount: number, env: THREE.Texture) {
    this.sandCount = sandCount;
    // ---- champagne-gold family: soft, slightly desaturated, clearly not bright yellow
    const gm = (color: number, rough: number, ei: number) => { const m = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, envMap: env, envMapIntensity: ei }); this.goldMats.push(m); return m; };
    const champ = gm(0xd6b87f, 0.2, 1.55), bright = gm(0xf0dcae, 0.11, 1.8), aged = gm(0x8c7347, 0.42, 1.1);

    // ---- crystal glass: closed lathe loop (outer wall → rim → inner wall) so the wall has real thickness
    const low = sandCount <= 9000, N = low ? 56 : 90, loop: THREE.Vector2[] = [], samp = (k: number) => (H * (1 - Math.cos((Math.PI * k) / N))) / 2; // dense near neck and shoulders
    for (let k = N; k >= 0; k--) loop.push(new THREE.Vector2(rOut(samp(k)), -samp(k))); // bottom rim → neck (outer, going up)
    for (let k = 1; k <= N; k++) loop.push(new THREE.Vector2(rOut(samp(k)), samp(k))); // neck → top rim
    const ro = rOut(H), ri = rIn(H);
    loop.push(new THREE.Vector2(ro - 0.004, H + 0.003), new THREE.Vector2((ro + ri) / 2, H + 0.009), new THREE.Vector2(ri + 0.004, H + 0.003)); // rounded rim
    for (let k = N; k >= 0; k--) { const d = (HIN * (1 - Math.cos((Math.PI * k) / N))) / 2; loop.push(new THREE.Vector2(rCav(d), d)); } // inner, top → neck
    for (let k = 1; k <= N; k++) { const d = (HIN * (1 - Math.cos((Math.PI * k) / N))) / 2; loop.push(new THREE.Vector2(rCav(d), -d)); } // neck → bottom
    loop.push(new THREE.Vector2((ro + ri) / 2, -H - 0.009), loop[0].clone());
    const glassGeo = new THREE.LatheGeometry(loop, low ? 64 : 96);
    const glass = (side: THREE.Side, op: number, ei: number, order: number) => {
      const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.11, transparent: true, opacity: op, side, depthWrite: false, blending: THREE.AdditiveBlending, envMap: env, envMapIntensity: ei,
        clearcoat: 0.25, clearcoatRoughness: 0.28, ior: 1.52, specularIntensity: 0.5, iridescence: 0.18, iridescenceIOR: 1.25, iridescenceThicknessMinimum: 120, iridescenceThicknessMaximum: 380 });
      this.glassMats.push(m); const mesh = new THREE.Mesh(glassGeo, m); mesh.renderOrder = order; this.group.add(mesh);
    };
    glass(THREE.BackSide, this.glassBase[0], 1.1, 2); // far wall first, sand drawn between, near wall last → correct layering
    glass(THREE.FrontSide, this.glassBase[1], 1.5, 4);
    // fresnel edge shell: warm on the key side, cool on the rim side; additive so it never clouds the glass
    this.rimMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, fog: false, uniforms: { uOpacity: { value: 1 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=-mv.xyz; vY=position.y; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float uOpacity; varying vec3 vN; varying vec3 vV; varying float vY;
        void main(){ vec3 n=normalize(vN); float f=pow(1.-abs(dot(n,normalize(vV))),3.4); float side=smoothstep(-.6,.6,n.x);
          vec3 c=mix(vec3(.62,.76,1.),vec3(1.,.86,.6),side)*f*.62; c+=vec3(1.,.95,.85)*pow(f,2.)*smoothstep(.75,.95,sin(vY*5.+n.x*3.))*.22; gl_FragColor=vec4(c*uOpacity,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const rim = new THREE.Mesh(glassGeo, this.rimMat); rim.renderOrder = 5; this.group.add(rim);

    // ---- frame. Plates: slim stepped discs with beads; collars clamp the glass rims
    const V = (a: number[][]) => a.map(([x, y]) => new THREE.Vector2(x, y));
    const plateGeo = new THREE.LatheGeometry(V([[0, 0], [0.74, 0], [0.76, 0.012], [0.775, 0.03], [0.775, 0.05], [0.75, 0.07], [0.68, 0.078], [0.665, 0.09], [0.6, 0.098], [0.55, 0.115], [0.48, 0.124], [0.36, 0.13], [0.3, 0.16], [0.24, 0.175], [0, 0.175]]), 112);
    const collarGeo = new THREE.LatheGeometry(V([[ro - 0.01, 0.02], [ro + 0.035, 0.02], [ro + 0.07, -0.01], [ro + 0.075, -0.06], [ro + 0.052, -0.11], [ro + 0.026, -0.135], [ro + 0.012, -0.135], [ro + 0.012, -0.05]]), 80);
    const torus = (r: number, t: number, mat: THREE.Material, y: number, parent: THREE.Object3D) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 112), mat); m.rotation.x = Math.PI / 2; m.position.y = y; parent.add(m); };
    const plate = (sgn: number) => {
      const g = new THREE.Group(); g.add(new THREE.Mesh(plateGeo, champ));
      torus(0.768, 0.009, bright, 0.04, g); torus(0.64, 0.007, aged, 0.092, g); torus(0.43, 0.007, bright, 0.13, g);
      const col = new THREE.Mesh(collarGeo, champ); col.position.y = 0; g.add(col); torus(ro + 0.05, 0.006, bright, -0.05, g);
      g.position.y = sgn * (H + 0.012); if (sgn < 0) g.scale.y = -1; return g;
    };
    this.group.add(plate(1), plate(-1));
    // three slender tapered supports with fine beads (three, not four: the glass stays visible through every gap)
    const L = 2 * H + 0.3, cp: THREE.Vector2[] = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60, e = Math.min(smooth(0, 0.03, t), smooth(1, 0.97, t));
      const r = 0.019 + 0.004 * Math.cos(t * Math.PI * 2) + 0.026 * Math.exp(-Math.pow(t * 26, 2)) + 0.022 * Math.exp(-Math.pow((1 - t) * 26, 2)) + 0.011 * Math.exp(-Math.pow((t - 0.5) * 22, 2));
      cp.push(new THREE.Vector2(r * (0.55 + 0.45 * e), -L / 2 + t * L)); }
    const colGeo = new THREE.LatheGeometry(cp, 24), bead = new THREE.SphereGeometry(0.04, 16, 12), armGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 1, 8, 1);
    const RC = 0.655;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + Math.PI / 6, cx = Math.cos(a) * RC, cz = Math.sin(a) * RC;
      const c = new THREE.Mesh(colGeo, champ); c.position.set(cx, 0, cz); this.group.add(c);
      for (const yy of [-0.5, 0.5]) { const b = new THREE.Mesh(bead, bright); b.position.set(cx, yy * H, cz); b.scale.y = 1.25; this.group.add(b); }
      // fine mechanical detail: neck ring braced to each support by a slender arm
      const arm = new THREE.Mesh(armGeo, aged); const len = RC - 0.095; arm.scale.y = len; arm.rotation.z = Math.PI / 2; arm.rotation.y = -a; arm.position.set(Math.cos(a) * (0.095 + len / 2), 0, Math.sin(a) * (0.095 + len / 2)); this.group.add(arm);
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), bright); knuckle.position.set(cx, 0, cz); this.group.add(knuckle);
    }
    torus(0.095, 0.0085, bright, 0, this.group); torus(0.075, 0.005, aged, 0, this.group);
    // slender finials, mirrored top and bottom so the piece reads as one floating sculpture
    const finGeo = new THREE.LatheGeometry(V([[0, 0], [0.048, 0], [0.058, 0.025], [0.034, 0.07], [0.044, 0.115], [0.02, 0.17], [0.01, 0.26], [0.004, 0.36], [0, 0.4]]), 40);
    const fin = (sgn: number) => { const f = new THREE.Mesh(finGeo, bright); f.position.y = sgn * (H + 0.012 + 0.125); f.scale.y = sgn * (sgn > 0 ? 1 : 0.75); this.group.add(f);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), champ); ball.position.y = sgn * (H + 0.012 + 0.128); this.group.add(ball); };
    fin(1); fin(-1);

    // ---- sand: grains are timed on the GPU from params.sand; layout is solved on the CPU so the heap is a physically plausible mound
    const rnd = mulberry32(4242), n = sandCount, yB = 0.05, yT = 0.8;
    const rec: { y: number; x: number; z: number; key: number; rn: number }[] = [];
    let maxR = 0; for (let y = yB; y <= yT; y += 0.01) maxR = Math.max(maxR, rCav(y));
    while (rec.length < n) { const y = yB + rnd() * (yT - yB), rc = rCav(y); if (rnd() > (rc * rc) / (maxR * maxR)) continue;
      const rad = Math.max(0, rc - 0.012) * Math.sqrt(rnd()), a = rnd() * Math.PI * 2, rn = rc > 0 ? rad / rc : 0, yn = (y - yB) / (yT - yB);
      rec.push({ y, x: Math.cos(a) * rad, z: Math.sin(a) * rad, rn, key: 1 - yn + 0.16 * (1 - rn) + (rnd() - 0.5) * 0.015 }); } // surface lowers, centre dips first → a crater, as in real sand
    // sand volume (top) and the heap solver (bottom): similar cones on the floor first, then a rising level with a cone of repose on top
    let Vtop = 0; for (let y = yB; y < yT; y += 0.002) Vtop += Math.PI * Math.pow(rCav(y) - 0.006, 2) * 0.002;
    const floorD = HIN, rF = rCav(floorD) - 0.01;
    const volAt = (dL: number) => { let v = 0; for (let d = dL; d < floorD; d += 0.004) v += Math.PI * Math.pow(rCav(d) - 0.01, 2) * 0.004; const rb = rCav(dL) - 0.01; return v + (Math.PI * rb * rb * rb * ANGLE) / 3; };
    const heap: { dL: number; rb: number }[] = [];
    for (let k = 0; k <= 200; k++) { const V = (k / 200) * Vtop; const r0 = Math.cbrt((3 * V) / (Math.PI * ANGLE));
      if (r0 <= rF) heap.push({ dL: floorD, rb: r0 }); else { let lo = 0.05, hi = floorD; for (let it = 0; it < 28; it++) { const mid = (lo + hi) / 2; if (volAt(mid) > V) lo = mid; else hi = mid; } heap.push({ dL: hi, rb: rCav(hi) - 0.01 }); } }
    rec.sort((a, b) => a.key - b.key);
    const top = new Float32Array(n * 3), land = new Float32Array(n * 3), rank = new Float32Array(n), seed = new Float32Array(n);
    const perm = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    for (let q = 0; q < n; q++) {
      const i = perm[q], g = rec[q], f = q / n, h = heap[Math.min(200, Math.round(f * 200))];
      top[i * 3] = g.x; top[i * 3 + 1] = g.y; top[i * 3 + 2] = g.z; rank[i] = f * (1 - DUR); seed[i] = rnd();
      const a = rnd() * Math.PI * 2, rr = h.rb * Math.sqrt(rnd()), yy = -h.dL + h.rb * ANGLE * (1 - (h.rb > 0 ? rr / h.rb : 0)) - rnd() * 0.012; // a point on the heap surface at the moment this grain arrives
      land[i * 3] = Math.cos(a) * rr; land[i * 3 + 1] = Math.max(-floorD + 0.004, yy); land[i * 3 + 2] = Math.sin(a) * rr;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(top, 3)); g.setAttribute('aLand', new THREE.BufferAttribute(land, 3));
    g.setAttribute('aRank', new THREE.BufferAttribute(rank, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.sandMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uSand: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec3 aLand; attribute float aRank, aSeed; uniform float uSand,uTime,uPx; varying float vL; varying float vS; varying float vD;
        const float DUR=${DUR.toFixed(3)};
        float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
        void main(){
          float s=(uSand-aRank)/DUR; vec3 p=position; float fall=0.;
          vec2 nj=vec2(cos(aSeed*40.),sin(aSeed*40.))*.0075*(.4+aSeed);
          vec3 neck=vec3(nj.x,0.,nj.y);
          if(s>0.){
            if(s<.2){ float k=s/.2; k=k*k*(3.-2.*k); p=mix(position,neck+vec3(0.,.06,0.),k); fall=k*.4; }
            else if(s<1.){ float k=(s-.2)/.8; float y=mix(0.,aLand.y,k*k*(.55+.45*k)); vec2 xz=mix(nj,aLand.xz,smoothstep(.78,1.,k)); p=vec3(xz.x,y,xz.y); fall=1.-smoothstep(.85,1.,k)*.7; }
            else p=aLand;
          }
          p+=vec3(sin(uTime*.5+aSeed*60.),sin(uTime*.45+aSeed*33.),cos(uTime*.5+aSeed*47.))*.0006*(1.-fall);
          vL=fall; vS=aSeed; vD=h11(aSeed*91.7);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_PointSize=max((.9+aSeed*.8+fall*.45)*uPx*(8.0/-mv.z),1.35*uPx);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity,uTime; varying float vL; varying float vS; varying float vD;
        void main(){
          vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5) discard;
          float a=smoothstep(.5,.28,d);
          vec3 lo=vec3(.5,.3,.1), hi=vec3(.82,.56,.26);       // champagne gold, natural per-grain variation
          vec3 base=mix(lo,hi,vD*.8+vS*.2);
          float shade=.46+.32*vD+.1*smoothstep(.5,0.,d);       // faceted-grain shading, no halo
          float tw=pow(.5+.5*sin(uTime*1.6+vS*90.),18.);        // very rare glints
          vec3 col=base*shade+vec3(1.,.9,.7)*tw*.12+vec3(1.,.8,.5)*vL*.03;
          gl_FragColor=vec4(col,a*uOpacity); ${finishFrag}
        }`,
    });
    this.sand = new THREE.Points(g, this.sandMat); this.sand.frustumCulled = false; this.sand.renderOrder = 3; this.group.add(this.sand);

    // ---- lighting comes entirely from the dedicated studio environment (warm softbox key, cool rim strip): no point lights, so no hot spots on the glass
  }
  update(t: number, px: number, sand: number, opacity: number, rotY: number, spin = 0.12) {
    this.group.visible = opacity > 0.003;
    const u = this.sandMat.uniforms; u.uSand.value = sand; u.uTime.value = t; u.uPx.value = px; u.uOpacity.value = opacity; this.rimMat.uniforms.uOpacity.value = opacity;
    this.glassMats.forEach((m, i) => { m.opacity = this.glassBase[i] * opacity; });
    for (const m of this.goldMats) { m.transparent = opacity < 0.999; m.opacity = opacity; }
    this.group.rotation.y = rotY + t * spin;
  }
  setDensity(d: number) { this.sand.geometry.setDrawRange(0, Math.floor(this.sandCount * d)); }
}
