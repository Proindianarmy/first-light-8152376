import * as THREE from 'three';
import { glslNoise, finishFrag, lerp, mulberry32, smooth } from './util';

const C = (h: number) => new THREE.Color(h);
const night = { top: C(0x03040a), mid: C(0x0b1020), hor: C(0x1a1a2c) };
const day = { top: C(0x3a4f7a), mid: C(0xc98f78), hor: C(0xffd29a) };
const NEAR_N = C(0x05060d), NEAR_D = C(0x2a1a22), HAZE_N = C(0x070a16), RIM = C(0xffc27a);

export class Sky {
  dome: THREE.Mesh; mats: THREE.ShaderMaterial; ridges: THREE.Mesh[] = []; group = new THREE.Group();
  constructor() {
    this.mats = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: night.top.clone() }, uMid: { value: night.mid.clone() }, uHor: { value: night.hor.clone() },
        uSun: { value: new THREE.Vector3(0.3, -0.1, -1).normalize() }, uSunI: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vD; void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: /* glsl */ `${glslNoise}
        uniform vec3 uTop,uMid,uHor,uSun; uniform float uSunI,uTime; varying vec3 vD;
        void main(){
          vec3 d=normalize(vD); float h=d.y;
          vec3 col=mix(uHor,uMid,smoothstep(-.02,.3,h)); col=mix(col,uTop,smoothstep(.15,.85,h));
          col=mix(col,uHor*.35,smoothstep(0.,-.35,h));
          float sd=max(dot(d,normalize(uSun)),0.);
          float ang=atan(d.y-uSun.y,d.x-uSun.x);
          float rays=(.5+.5*sin(ang*17.+uTime*.05))*(.5+.5*sin(ang*41.-uTime*.03));
          float glow=pow(sd,90.)*1.6+pow(sd,10.)*.5+pow(sd,3.)*.12+pow(sd,14.)*rays*.45;
          col+=vec3(1.,.8,.5)*glow*uSunI;
          float disc=smoothstep(.9992,.9997,sd); col=mix(col,vec3(1.,.95,.8)*3.,disc*uSunI);
          gl_FragColor=vec4(col,1.); ${finishFrag}
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), this.mats);
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    this.group.add(this.dome);
    // procedural ridge silhouettes — rim-lit by the sun, hazed toward the horizon colour
    const defs = [
      { z: -70, y: 1.5, amp: 9, f: 0.018, seed: 11, h: 0.9 },
      { z: -52, y: -0.5, amp: 8, f: 0.026, seed: 23, h: 0.62 },
      { z: -36, y: -2.2, amp: 6.5, f: 0.038, seed: 37, h: 0.34 },
      { z: -22, y: -4.2, amp: 5, f: 0.055, seed: 41, h: 0.1 },
    ];
    for (const d of defs) this.ridges.push(this.makeRidge(d));
    this.ridges.forEach((m) => this.group.add(m));
  }
  private makeRidge(d: { z: number; y: number; amp: number; f: number; seed: number; h: number }) {
    const r = mulberry32(d.seed), n = 220, W = 260;
    const ph = [r() * 9, r() * 9, r() * 9];
    const pos: number[] = [], dd: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * W;
      const y = d.y + d.amp * (0.55 * Math.sin(x * d.f + ph[0]) + 0.3 * Math.sin(x * d.f * 2.3 + ph[1]) + 0.15 * Math.sin(x * d.f * 5.1 + ph[2]) ) + Math.abs(Math.sin(x * d.f * 1.7 + ph[1])) * d.amp * 0.25;
      pos.push(x, y, 0, x, y - 60, 0); dd.push(0, 60);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(dd, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      fog: false, side: THREE.DoubleSide, transparent: true,
      uniforms: { uA: { value: 1 }, uNear: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uRimI: { value: 0 }, uH: { value: d.h } },
      vertexShader: `attribute float aD; varying float vD; void main(){vD=aD;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 uNear,uHaze,uRim; uniform float uRimI,uA; varying float vD;
        void main(){ vec3 c=mix(uHaze,uNear,1.-exp(-vD*.07)); c+=uRim*exp(-vD*9.)*uRimI; gl_FragColor=vec4(c,uA); ${finishFrag} }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(0, 0, d.z); mesh.frustumCulled = false; mesh.renderOrder = -5 + Math.round(d.z / -10) * -0.1;
    mesh.userData.h = d.h;
    return mesh;
  }
  update(t: number, dawn: number, cam: THREE.Camera, vis: number) {
    const u = this.mats.uniforms, k = smooth(0, 1, dawn);
    u.uTop.value.lerpColors(night.top, day.top, k); u.uMid.value.lerpColors(night.mid, day.mid, k); u.uHor.value.lerpColors(night.hor, day.hor, k);
    u.uSun.value.set(0.18, lerp(-0.16, 0.1, k), -1).normalize(); u.uSunI.value = smooth(0.08, 0.75, dawn); u.uTime.value = t;
    this.dome.position.copy(cam.position);
    for (const m of this.ridges) {
      const h = m.userData.h as number, mat = m.material as THREE.ShaderMaterial, uu = mat.uniforms;
      uu.uNear.value.copy(NEAR_N).lerp(NEAR_D, k * (1 - h * 0.5));
      uu.uHaze.value.copy(u.uHor.value).multiplyScalar(0.18 + 0.5 * h * k).lerp(HAZE_N, (1 - k) * 0.7);
      uu.uRim.value.copy(RIM); uu.uRimI.value = smooth(0.15, 1, dawn) * (1.4 - h * 0.6);
      uu.uA.value = vis; m.visible = vis > 0.01;
    }
  }
}
