import * as THREE from 'three';
import { mulberry32, finishFrag } from './util';

export class Starfield {
  points: THREE.Points;
  mat: THREE.ShaderMaterial;
  constructor(count: number, seed = 2027) {
    const r = mulberry32(seed);
    const pos = new Float32Array(count * 3), size = new Float32Array(count), sd = new Float32Array(count), tint = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const near = r() < 0.06;
      pos[i * 3] = (r() - 0.5) * (near ? 70 : 260);
      pos[i * 3 + 1] = -8 + r() * (near ? 40 : 110);
      pos[i * 3 + 2] = near ? -30 - r() * 40 : -90 - r() * 120;
      const m = Math.pow(r(), 6); // few bright, many faint
      size[i] = 0.7 + m * 3.2; sd[i] = r(); tint[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aSize, aSeed, aTint; uniform float uTime, uPx; varying float vA; varying float vT;
        void main(){
          vec4 mv = modelViewMatrix*vec4(position,1.);
          float tw = .72+.28*sin(uTime*(.6+aSeed*2.2)+aSeed*40.);
          gl_PointSize = aSize*uPx*tw*(1.0+aSize*.12);
          vA = tw*(.35+aSize*.28); vT=aTint; gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; varying float vA; varying float vT;
        void main(){
          vec2 c=gl_PointCoord-.5; float d=length(c);
          float core=smoothstep(.5,0.,d); core*=core;
          float cross=max(0.,1.-abs(c.x)*14.)*max(0.,1.-abs(c.y)*2.2)+max(0.,1.-abs(c.y)*14.)*max(0.,1.-abs(c.x)*2.2);
          vec3 col=mix(vec3(1.,.86,.62),vec3(.72,.82,1.),vT*.8);
          gl_FragColor=vec4(col*(core+cross*.25*vA)*vA*uOpacity,1.);
          ${finishFrag}
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
  update(t: number, px: number, opacity: number) {
    this.mat.uniforms.uTime.value = t; this.mat.uniforms.uPx.value = px;
    this.mat.uniforms.uOpacity.value = opacity; this.points.visible = opacity > 0.002;
    this.points.rotation.z = Math.sin(t * 0.01) * 0.02; this.points.rotation.y = t * 0.0015;
  }
}
