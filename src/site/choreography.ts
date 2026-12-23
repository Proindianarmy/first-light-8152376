import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Stage } from '../engine/stage';
import { params, sky } from '../engine/util';
import type { SoundFX } from '../lib/audio';

gsap.registerPlugin(ScrollTrigger);
export const SCENES = [
  { id: 'before', label: 'Before the first light', at: 0 }, { id: 'moments', label: 'The final moments', at: 10 }, { id: 'capsule', label: 'The time capsule', at: 28 },
  { id: 'midnight', label: 'The midnight moment', at: 52 }, { id: 'light', label: 'The first light', at: 74 }, { id: 'world', label: 'A new world', at: 87 }, { id: 'close', label: 'A beautiful closing', at: 98 },
] as const;

interface Ctx { root: HTMLElement; stage: Stage; mobile: boolean; reduce: boolean; fx: SoundFX; onProgress: (p: number) => void }
const BASE = { stars: 1, city: 0, hourglass: 0, sand: 0, hgRot: 0, digits: 0, form: 0, dissolve: 0, solid: 0, photoFW: 0, fwReveal: 0, fwAuto: 0, dawn: 0, sunrise: 0, mist: 0, ridgesPh: 0,
  dust: 0.5, zoom: 1, camX: 0, camY: 0.6, camZ: 15, lookY: 1.8, bloom: 0.55, flash: 0 };

/** One master timeline, 0..100, scrubbed over the whole page and writing only to the shared `params`. Desktop / mobile / reduced-motion each get their own camera path and timings. */
export function buildScroll({ root, stage, mobile, reduce, fx, onProgress }: Ctx) {
  const q = (s: string) => root.querySelector<HTMLElement>(s)!;
  const dy = reduce ? 0 : mobile ? 22 : 44;
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: q('.fl-track'), start: 'top top', end: 'bottom bottom', scrub: reduce ? true : mobile ? 0.5 : 0.8, onUpdate: (s) => onProgress(s.progress) } });
  const P = (vars: Partial<typeof params>, at: number, dur: number, ease = 'none') => tl.to(params, { ...vars, duration: dur, ease }, at);
  tl.set(params, { ...BASE, camZ: mobile ? 17 : 15 }, 0);

  // ---- kinetic text helpers
  const words = (el: Element) => Array.from(el.querySelectorAll('.w'));
  const show = (sel: string, at: number, dur: number, out?: number, outDur = 2.2) => {
    const el = q(sel), w = words(el); tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: Math.min(dur, 1.2), ease: 'power1.out' }, at);
    if (w.length) tl.fromTo(w, { yPercent: reduce ? 0 : 105, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: reduce ? 0 : dur / (w.length * 2.2), duration: dur * 0.6, ease: 'power3.out' }, at);
    const rest = el.querySelectorAll('.fx'); if (rest.length) tl.fromTo(rest, { y: dy, opacity: 0 }, { y: 0, opacity: 1, stagger: reduce ? 0 : 0.25, duration: dur * 0.7, ease: 'power2.out' }, at + dur * 0.35);
    if (out !== undefined) tl.to(el, { autoAlpha: 0, y: -dy * 0.5, duration: outDur, ease: 'power1.in' }, out);
  };
  const M = mobile;
  // ---- camera path
  tl.to(params, { camZ: M ? 15 : 13.5, camY: 0.6, duration: 9 }, 0);
  P({ camZ: M ? 13 : 11, camY: 0.4, lookY: 1.4 }, 9, 15, 'power1.inOut');
  P({ camZ: M ? 18 : 8.8, camY: 0.3, lookY: M ? -1.15 : 0.2 }, 24, 6, 'power2.inOut');
  P({ camX: M ? 0 : 0.95 }, 25, 5, 'power2.inOut');
  P({ camZ: M ? 13 : 12, camX: 0, lookY: 0.2 }, 46, 5, 'power2.inOut');
  P({ camZ: M ? 7 : 7, camY: 0.2 }, 51, 6, 'power2.in'); // travel into the particle structure
  P({ camZ: M ? 15 : 14, camY: M ? 0.1 : 0.5, lookY: M ? 0.4 : -0.5 }, 57, 8, 'power3.out'); // …and pull back
  P({ camZ: M ? 13 : 12, camY: 1.1, lookY: 2.4 }, 66, 9, 'power1.inOut'); // tilt up toward the horizon
  P({ camZ: M ? 12 : 11, camY: 1.2, lookY: 2.2 }, 75, 11);
  P({ camZ: M ? 10.2 : 8.8, zoom: 1.18 }, 86, 11, 'power1.inOut'); // final camera movement into the landscape
  P({ zoom: 1.08, camZ: M ? 11 : 10 }, 97, 3, 'power1.out');

  // ---- environment
  P({ city: 0.62 }, 6, 12, 'power1.inOut'); P({ city: 0.12 }, 24, 6); P({ city: 0.18 }, 52, 6); P({ city: 0 }, 72, 2);
  P({ dust: 0.9 }, 22, 8); P({ dust: 1.0 }, 70, 12);
  P({ hourglass: 1 }, 25, 4.5, 'power2.out'); P({ sand: 1 }, 29, 18); P({ hgRot: 0.9 }, 29, 20, 'sine.inOut'); P({ hourglass: 0 }, 47, 4, 'power2.in');
  P({ digits: 1 }, 50, 3); P({ form: 1 }, 50.5, reduce ? 2 : 13, 'power2.inOut'); P({ solid: 0.75 }, 61, 6, 'power1.inOut'); P({ bloom: 0.62 }, 56, 8); P({ bloom: 0.5 }, 74, 6);
  if (!reduce) { P({ flash: 0.32 }, 60, 1.2, 'power2.out'); P({ flash: 0 }, 61.2, 3.5, 'power2.in'); }
  P({ photoFW: 1, fwReveal: 0.62 }, 55, 7, 'power2.out'); P({ fwAuto: 0.75 }, 57, 3); P({ fwAuto: 0 }, 68, 2); P({ photoFW: 0 }, 68, 5, 'power1.in');
  P({ dissolve: 1 }, 67, reduce ? 2 : 6, 'power2.in'); P({ digits: 0 }, 73, 0.5);
  P({ dawn: 0.35, mist: 0.5 }, 69, 5, 'power1.in'); P({ dawn: 1 }, 74, 9, 'power1.inOut'); P({ sunrise: 1 }, 75, 7, 'power1.inOut'); P({ mist: 0 }, 76, 4);
  P({ ridgesPh: 0.8 }, 88, 3, 'sine.inOut'); P({ ridgesPh: 0 }, 94, 3.5, 'sine.inOut'); P({ bloom: 0.42 }, 80, 6);
  tl.call(() => { const st = tl.scrollTrigger; if (st && st.direction === 1 && !reduce && tl.time() < 67 && Math.abs(st.getVelocity()) < 3500 && sky.clear < 0.5) { stage.finale(); fx.boom(); } }, undefined, 62);

  // ---- type
  gsap.set(q('[data-s=hero]'), { autoAlpha: 1 }); tl.to(q('[data-s=hero]'), { autoAlpha: 0, y: -dy, duration: 2.5, ease: 'power1.in' }, 6.5);
  show('[data-s=moments]', 10.5, 5, 22.5); show('[data-s=capsule]', 27.5, 4, 47, 2.6);
  show('[data-s=midnight]', 62, 3.2, 70.5); show('[data-s=light]', 78, 4.2, 84.6, 2.3);
  ['w1', 'w2', 'w3', 'w4'].forEach((k, i) => show(`[data-s=${k}]`, 87.2 + i * 2.5, 1.7, 87.2 + i * 2.5 + 2.3, 1.0));
  show('[data-s=close]', 97.8, 2.0);
  tl.fromTo(q('.fl-scrim'), { opacity: 0 }, { opacity: 1, duration: 8 }, 76);
  return tl;
}
export function scrollToProgress(p: number, smooth = true) {
  const top = (p / 100) * (document.documentElement.scrollHeight - innerHeight);
  window.scrollTo({ top, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
}
