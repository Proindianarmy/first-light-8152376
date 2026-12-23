import gsap from 'gsap';
import { params } from './util';

export type StateName = 'atmosphere' | 'hourglass' | 'formation' | 'fireworks' | 'midnight' | 'firstlight';
const base = { stars: 1, city: 0, hourglass: 0, digits: 0, form: 0, dissolve: 0, solid: 0, photoFW: 0, fwReveal: 0, fwAuto: 0, dawn: 0, sunrise: 0, dust: 0.5, zoom: 1, camX: 0, camY: 0.4, camZ: 12, lookY: 1, bloom: 0.55 };
export const PRESETS: Record<StateName, Partial<typeof params>> = {
  atmosphere: { ...base, city: 0.62, dust: 0.7, camZ: 12, camY: 0.5, lookY: 1.6 },
  hourglass:  { ...base, hourglass: 1, stars: 0.8, city: 0.12, dust: 0.9, camZ: 8.6, camY: 0.3, lookY: 0.2, bloom: 0.5 },
  formation:  { ...base, digits: 1, form: 1, solid: 0.85, stars: 0.9, dust: 0.8, camZ: 11, camY: 0.2, lookY: 0.2, bloom: 0.7 },
  fireworks:  { ...base, photoFW: 1, fwReveal: 0.62, fwAuto: 1, city: 0.22, camZ: 11, camY: 0.6, lookY: 1.8, bloom: 0.7 },
  midnight:   { ...base, digits: 1, form: 1, solid: 0.6, photoFW: 0.8, fwReveal: 0.62, fwAuto: 0.55, city: 0.18, dust: 0.9, camZ: 13.5, camY: 0.3, lookY: 0.6, bloom: 0.8 },
  firstlight: { ...base, stars: 0, dawn: 1, sunrise: 0.95, dust: 1, camZ: 11, camY: 1.2, lookY: 2.2, zoom: 1, bloom: 0.45 },
};
/** Scripted transitions — the same params object ScrollTrigger will scrub later. */
export function goTo(name: StateName, duration = 2.4) {
  const p = { ...PRESETS[name] }; if (name !== 'formation' && name !== 'midnight') delete p.form;
  gsap.killTweensOf(params);
  if (name === 'formation' || name === 'midnight') { params.form = 0; params.dissolve = 0; }
  gsap.to(params, { ...p, duration, ease: 'power2.inOut', overwrite: 'auto' });
  if (name === 'formation') gsap.to(params, { form: 1, duration: 5.5, ease: 'power1.inOut', overwrite: false });
  if (name === 'midnight') gsap.to(params, { form: 1, duration: 4, ease: 'power1.inOut', overwrite: false });
}
export function drainSand() { gsap.killTweensOf(params, 'sand'); params.sand = 0; gsap.to(params, { sand: 1, duration: 9, ease: 'none' }); }
export function dissolveDigits() { gsap.to(params, { dissolve: 1, duration: 3, ease: 'power2.in', onComplete: () => { gsap.to(params, { dissolve: 0, form: 0, duration: 0.01, delay: 0.6 }); } }); }
