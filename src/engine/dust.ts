import * as THREE from 'three';
import { mulberry32, finishFrag } from './util';
export class Dust {
  points: THREE.Points; mat: THREE.ShaderMaterial; count: number;
  constructor(count: number) {
    this.count = count; const r = mulberry32(99), p = new Float32Array(count * 3), s = new Float32Array(count);
    for (let i = 0; i < count; i++) { p[i * 3] = (r() - 0.5) * 36; p[i * 3 + 1] = r() * 18 - 6; p[i * 3 + 2] = -22 + r() * 30; s[i] = r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 0 }, uWarm: { value: 0 } },
      vertexShader: /* glsl */ `attribute float aSeed; uniform float uTime,uPx; varying float vA; varying float vS;
        void main(){ vec3 p=position; p.y=mod(p.y+6.+uTime*(.08+aSeed*.18),18.)-6.; p.x+=sin(uTime*.15+aSeed*30.)*.9; p.z+=cos(uTime*.12+aSeed*20.)*.6;
          vec4 mv=modelViewMatrix*vec4(p,1.); float tw=.6+.4*sin(uTime*.9+aSeed*50.);
          vA=tw*smoothstep(-6.,-3.,p.y)*smoothstep(12.,8.,p.y); vS=aSeed; gl_PointSize=(1.2+aSeed*2.6)*uPx*(14.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: /* glsl */ `uniform float uOpacity,uWarm; varying float vA; varying float vS;
        void main(){ vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5) discard; float a=smoothstep(.5,0.,d); a*=a;
          vec3 col=mix(vec3(1.,.82,.5),vec3(1.,.7,.42),uWarm*vS); gl_FragColor=vec4(col*a*vA*uOpacity,1.); ${finishFrag} }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
  }
  update(t: number, px: number, o: number, warm: number) { const u = this.mat.uniforms; u.uTime.value = t; u.uPx.value = px; u.uOpacity.value = o; u.uWarm.value = warm; this.points.visible = o > 0.003; }
  setDensity(d: number) { this.points.geometry.setDrawRange(0, Math.floor(this.count * d)); }
}
