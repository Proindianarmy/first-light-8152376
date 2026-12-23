import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { mulberry32, finishFrag, glslNoise } from './util';

/** "2027" as real extruded geometry (Cormorant lining figures) + a surface/volume-sampled particle body. */
export class Digits {
  group = new THREE.Group();
  mat!: THREE.ShaderMaterial; points!: THREE.Points; solid!: THREE.Mesh; edges!: THREE.LineSegments;
  solidMat!: THREE.MeshStandardMaterial; edgeMat!: THREE.LineBasicMaterial; count = 0; width = 7; ready = false;
  async init(count: number, targetWidth = 7) {
    this.width = targetWidth; this.count = count;
    const json = await (await fetch(import.meta.env.BASE_URL + 'fonts/numerals.typeface.json')).json();
    const font = new FontLoader().parse(json);
    const geo = new TextGeometry('2027', { font, size: 2.4, depth: 0.55, curveSegments: 12, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.035, bevelSegments: 4 });
    geo.computeBoundingBox(); const b = geo.boundingBox!; const c = new THREE.Vector3(); b.getCenter(c);
    geo.translate(-c.x, -c.y, -c.z);
    const s = targetWidth / (b.max.x - b.min.x); geo.scale(s, s, s); geo.computeVertexNormals();
    geo.computeBoundingBox(); const bb = geo.boundingBox!;

    this.solidMat = new THREE.MeshStandardMaterial({ color: 0xe0b055, metalness: 1, roughness: 0.22, envMapIntensity: 2.3, emissive: 0x3a2208, transparent: true, opacity: 0 });
    this.solid = new THREE.Mesh(geo, this.solidMat); this.group.add(this.solid);
    this.edgeMat = new THREE.LineBasicMaterial({ color: 0xffe9ba, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), this.edgeMat); this.group.add(this.edges);

    // sample particles
    const smp = new MeshSurfaceSampler(this.solid).build(); const r = mulberry32(2027);
    const tgt = new Float32Array(count * 3), st = new Float32Array(count * 3), vel = new Float32Array(count * 3);
    const seed = new Float32Array(count), edge = new Float32Array(count), delay = new Float32Array(count);
    const p = new THREE.Vector3(), n = new THREE.Vector3(); const zmin = bb.min.z + 0.07, zmax = bb.max.z - 0.07;
    for (let i = 0; i < count; i++) {
      let e = 0;
      for (let tries = 0; tries < 8; tries++) {
        smp.sample(p, n); const face = Math.abs(n.z) > 0.9; e = 1 - Math.abs(n.z);
        if (!face || r() < 0.5) break; // oversample walls/bevels so edges stay crisp
      }
      if (Math.abs(n.z) > 0.9 && r() < 0.42) { p.z = zmin + r() * (zmax - zmin); e = 0.05; } // volume fill between the faces
      tgt[i * 3] = p.x; tgt[i * 3 + 1] = p.y; tgt[i * 3 + 2] = p.z;
      // start: loose luminous cloud biased toward the hourglass axis
      const a = r() * Math.PI * 2, rad = 2 + Math.pow(r(), 0.6) * 10, y = (r() - 0.5) * 9;
      st[i * 3] = Math.cos(a) * rad * 1.15; st[i * 3 + 1] = y * 0.8; st[i * 3 + 2] = Math.sin(a) * rad * 0.42 - 4.5; // a flattened vortex behind the numerals, never near the camera
      const va = r() * Math.PI * 2, vu = r() * 2 - 1, vr = Math.sqrt(1 - vu * vu);
      vel[i * 3] = Math.cos(va) * vr; vel[i * 3 + 1] = vu * 0.7 + 0.3; vel[i * 3 + 2] = Math.sin(va) * vr;
      seed[i] = r(); edge[i] = e; delay[i] = Math.min(1, (p.x / this.width + 0.5) * 0.55 + r() * 0.45);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(tgt, 3)); g.setAttribute('aStart', new THREE.BufferAttribute(st, 3));
    g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1)); g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uForm: { value: 0 }, uDis: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 1 }, uFlash: { value: 0 },
        uPtr: { value: new THREE.Vector3(999, 999, 0) }, uPtrOn: { value: 0 } },
      vertexShader: /* glsl */ `${glslNoise}
        attribute vec3 aStart,aVel; attribute float aSeed,aEdge,aDelay;
        uniform float uForm,uDis,uTime,uPx,uFlash,uPtrOn; uniform vec3 uPtr; varying float vE; varying float vS; varying float vF; varying float vY;
        void main(){
          float f=clamp((uForm-aDelay*.55)/.45,0.,1.); float e=1.-pow(1.-f,3.);
          float ang=(1.-e)*(2.5+aSeed*3.)*(1.-e*.3); float cs=cos(ang),sn=sin(ang);
          vec3 s=aStart; s=vec3(s.x*cs-s.z*sn,s.y,s.x*sn+s.z*cs);
          s.y+=sin(uTime*.7+aSeed*20.)*.3*(1.-e);
          vec3 p=mix(s,position,e);
          p+=(vec3(sin(uTime*.9+aSeed*50.),cos(uTime*.8+aSeed*31.),sin(uTime*.7+aSeed*17.)))*(.012+.05*(1.-e));
          float dis=uDis*(.6+aSeed*1.4); p+=aVel*dis*dis*3.2; p.y+=dis*dis*1.4;
          vec2 d=p.xy-uPtr.xy; float r=length(d); float push=smoothstep(1.35,0.,r)*uPtrOn;
          p.xy+=normalize(d+1e-4)*push*.55; p.z+=push*.7;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          float sz=(1.3+aSeed*1.6)*(.8+aEdge*.9)*(1.+(1.-e)*.5+push*.6);
          gl_PointSize=min(sz*uPx*(11.0/-mv.z)*(1.-uDis*.55),7.*uPx);
          vE=aEdge; vS=aSeed; vF=e*(1.-clamp(uDis,0.,1.)); vY=position.y; gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity,uTime,uFlash; varying float vE,vS,vF,vY;
        void main(){
          vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5) discard;
          float core=smoothstep(.5,0.,d); core*=core;
          vec3 deep=vec3(.78,.5,.16), gold=vec3(.96,.74,.36), hi=vec3(1.,.94,.78);
          float g=clamp(vE*1.25+(vY*.08+.5)*.25,0.,1.);
          vec3 col=mix(deep,gold,smoothstep(.0,.55,g)); col=mix(col,hi,smoothstep(.78,1.,g)*.6);
          float sp=pow(.5+.5*sin(uTime*3.+vS*80.),12.); col+=vec3(1.,.95,.8)*sp*1.4;
          float inten=(.3+vE*.5+sp*.5)*(.6+uFlash*.8)*(.55+.45*vF); col*=vec3(1.,.9,.68);
          gl_FragColor=vec4(col*core*inten*uOpacity,1.); ${finishFrag}
        }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.group.add(this.points);
    this.ready = true;
  }
  update(t: number, px: number, o: { digits: number; form: number; dissolve: number; solid: number; flash: number }, ptr: THREE.Vector3 | null) {
    if (!this.ready) return;
    this.group.visible = o.digits > 0.003;
    const u = this.mat.uniforms; u.uTime.value = t; u.uPx.value = px; u.uForm.value = o.form; u.uDis.value = o.dissolve; u.uOpacity.value = o.digits; u.uFlash.value = o.flash;
    if (ptr) { u.uPtr.value.copy(ptr); u.uPtrOn.value = 1; } else u.uPtrOn.value = 0;
    const so = o.solid * o.digits * (1 - o.dissolve); this.solidMat.opacity = so * 0.92; this.solid.visible = so > 0.01;
    this.edgeMat.opacity = so * 0.7; this.edges.visible = so > 0.01;
  }
  setDensity(d: number) { this.points.geometry.setDrawRange(0, Math.floor(this.count * d)); }
}
