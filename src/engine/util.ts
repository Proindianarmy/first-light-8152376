export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Single source of truth for everything GSAP / ScrollTrigger tweens. The engine only reads this. */
export const params = {
  stars: 1, city: 0, hourglass: 0, sand: 0.0, hgRot: 0,
  digits: 0, form: 0, dissolve: 0, solid: 0,
  photoFW: 0, fwReveal: 0, fwAuto: 0,
  dawn: 0, sunrise: 0, mist: 0, ridgesPh: 0, dust: 0.5, zoom: 1,
  camX: 0, camY: 0.4, camZ: 12, lookY: 1.0,
  bloom: 0.55, flash: 0,
};
export type Params = typeof params;
/** Visitor-controlled, independent of scroll: 0 = fireworks as choreographed, 1 = sky cleared. Tweened by the UI. */
export const sky = { clear: 0 };

export interface Quality {
  tier: 'low' | 'mid' | 'high';
  dprCap: number;
  dpr: number;
  density: number; // 0..1 fraction of particles drawn
  bloom: boolean;
  stars: number; digits: number; sand: number; dust: number; fwSlots: number; fwPer: number;
}
export function qualityFor(tier: Quality['tier']): Quality {
  const base = {
    low:  { dprCap: 1.25, density: 1, bloom: false, stars: 1100, digits: 16000, sand: 8000, dust: 500,  fwSlots: 8,  fwPer: 90 },
    mid:  { dprCap: 1.75, density: 1, bloom: true,  stars: 1800, digits: 34000, sand: 14000, dust: 900,  fwSlots: 14, fwPer: 140 },
    high: { dprCap: 2,    density: 1, bloom: true,  stars: 2600, digits: 64000, sand: 22000, dust: 1500, fwSlots: 20, fwPer: 200 },
  }[tier];
  return { tier, dpr: Math.min(devicePixelRatio || 1, base.dprCap), ...base };
}
export function detectTier(): Quality['tier'] {
  const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const cores = navigator.hardwareConcurrency || 4;
  if (coarse) return cores >= 8 ? 'mid' : 'low';
  return cores >= 8 ? 'high' : 'mid';
}
export const glslNoise = /* glsl */ `
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
`;
export const finishFrag = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
