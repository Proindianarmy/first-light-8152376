import * as THREE from 'three';
import { finishFrag, glslNoise } from './util';

export type PhotoMode = 'screen' | 'normal' | 'foreground';
const GRASS = 'float edge(float x){return x<.2?mix(.62,.46,x/.2):x<.45?mix(.46,.26,(x-.2)/.25):x<.65?mix(.26,.23,(x-.45)/.2):mix(.23,.13,(x-.65)/.35);}';

/** A photograph as an environment layer: camera-attached backdrop, cover-fitted, masked reveal, parallax. Originals are never altered. */
export class PhotoLayer {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; aspect = 1.5; depth: number; par: number; tex?: THREE.Texture; url: string; center: THREE.Vector2; private anchorY: number; private anchorX: number;
  constructor(url: string, mode: PhotoMode, depth: number, par: number, center = new THREE.Vector2(0.5, 0.5), anchorY = 0, anchorX = 0) {
    this.anchorX = anchorX; this.url = url; this.center = center; this.anchorY = anchorY; this.depth = depth; this.par = par;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false,
      blending: mode === 'screen' ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uMap: { value: null }, uOpacity: { value: 0 }, uReveal: { value: 2 }, uCenter: { value: center }, uAspect: { value: 1.5 }, uTime: { value: 0 },
        uTint: { value: new THREE.Color(1, 1, 1) }, uMode: { value: mode === 'screen' ? 0 : mode === 'normal' ? 1 : 2 } },
      vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: /* glsl */ `${glslNoise} ${GRASS}
        uniform sampler2D uMap; uniform float uOpacity,uReveal,uAspect,uTime,uMode; uniform vec2 uCenter; uniform vec3 uTint; varying vec2 vUv;
        void main(){
          vec4 c=texture2D(uMap,vUv);
          vec2 d=(vUv-uCenter)*vec2(uAspect,1.); float r=length(d);
          float n=vnoise(vUv*7.+uTime*.04)*.6+vnoise(vUv*19.-uTime*.03)*.4;
          float m=1.-smoothstep(uReveal-.35,uReveal,r+(n-.5)*.35);
          m*=smoothstep(0.,.06,vUv.x)*smoothstep(1.,.94,vUv.x)*smoothstep(0.,.08,vUv.y)*smoothstep(1.,.92,vUv.y);
          if(uMode>1.5){ m*=1.-smoothstep(edge(vUv.x)-.045,edge(vUv.x)+.01,vUv.y); }
          vec3 rgb=c.rgb*uTint;
          if(uMode<.5) gl_FragColor=vec4(rgb*m*uOpacity,1.); else gl_FragColor=vec4(rgb,m*uOpacity);
          ${finishFrag}
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -3 + (mode === 'foreground' ? 6 : 0) - depth * 0.001;
  }
  adopt(t: THREE.Texture) { this.tex = t; this.aspect = (t.image as { width: number; height: number }).width / (t.image as { width: number; height: number }).height; this.mat.uniforms.uMap.value = t; this.mat.uniforms.uAspect.value = this.aspect; }
  /** Set once load() has been called: layers never requested simply pick up a changed url later. */
  started = false; private req = 0;
  /** Resolves with the texture this load replaced (null on a first load), or undefined if a newer load superseded this one (its result is discarded). */
  load(loader: THREE.TextureLoader, maxAniso: number): Promise<THREE.Texture | null | undefined> {
    this.started = true; const id = ++this.req;
    return loader.loadAsync(this.url).then((t) => { if (id !== this.req) { t.dispose(); return undefined; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, maxAniso); const old = this.tex ?? null; this.tex = t;
      this.aspect = (t.image as { width: number; height: number }).width / (t.image as { width: number; height: number }).height; this.mat.uniforms.uMap.value = t; this.mat.uniforms.uAspect.value = this.aspect; return old; });
  }
  update(t: number, cam: THREE.PerspectiveCamera, opacity: number, reveal: number, ptr: THREE.Vector2, zoom = 1, extent = 1) {
    const u = this.mat.uniforms; u.uOpacity.value = opacity; u.uReveal.value = reveal; u.uTime.value = t;
    this.mesh.visible = opacity > 0.003 && !!this.tex; if (!this.mesh.visible) return;
    const vh = 2 * this.depth * Math.tan((cam.fov * Math.PI) / 360), vw = vh * cam.aspect; const k = 1.12 * zoom * extent;
    let w = vw * k, h = w / this.aspect; if (h < vh * k) { h = vh * k; w = h * this.aspect; }
    this.mesh.scale.set(w, h, 1);
    this.mesh.position.set(this.anchorX * vw - ptr.x * this.par * vw * 0.5, -ptr.y * this.par * vh * 0.5 + this.anchorY * vh, -this.depth);
  }
}
