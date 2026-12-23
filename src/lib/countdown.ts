import { useEffect, useRef, useState } from 'react';

/** 1 January 2027, 00:00:00 in Asia/Kolkata (UTC+5:30, no DST). */
export const TARGET = Date.parse('2027-01-01T00:00:00+05:30');
export const TIMEZONE = 'Asia/Kolkata';
export type Phase = 'counting' | 'midnight' | 'after';
export interface CountdownState { phase: Phase; d: number; h: number; m: number; s: number; remaining: number; daysSince: number }

/** Development-only preview: ?preview=counting | t-30 (30s before) | midnight | after. Stripped from production builds. */
function previewOffset(): number {
  if (!import.meta.env.DEV) return 0;
  const q = new URLSearchParams(location.search).get('preview'); if (!q) return 0;
  const now = Date.now(); let remaining: number | null = null;
  if (q === 'midnight') remaining = -2000; else if (q === 'after') remaining = -3 * 864e5; else if (q.startsWith('t-')) remaining = parseFloat(q.slice(2)) * 1000;
  return remaining === null || Number.isNaN(remaining) ? 0 : TARGET - now - remaining;
}
const OFFSET = previewOffset();
export const nowMs = () => Date.now() + OFFSET;

export function compute(now = nowMs()): CountdownState {
  const remaining = TARGET - now;
  if (remaining > 0) {
    const t = Math.ceil(remaining / 1000);
    return { phase: 'counting', d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60, remaining, daysSince: 0 };
  }
  const since = -remaining; // never negative: after midnight we count up in days instead
  return { phase: since < 5 * 60 * 1000 ? 'midnight' : 'after', d: 0, h: 0, m: 0, s: 0, remaining: 0, daysSince: Math.floor(since / 864e5) + 1 };
}
export function useCountdown(onMidnight?: () => void) {
  const [st, setSt] = useState<CountdownState>(() => compute()); const prev = useRef(st.phase); const cb = useRef(onMidnight);
  useEffect(() => { cb.current = onMidnight; });
  useEffect(() => {
    let id = 0; const tick = () => {
      const n = compute(); setSt((o) => (o.s === n.s && o.m === n.m && o.phase === n.phase && o.daysSince === n.daysSince ? o : n));
      if (prev.current === 'counting' && n.phase !== 'counting') cb.current?.(); prev.current = n.phase;
      id = window.setTimeout(tick, 1000 - (nowMs() % 1000) + 5); // stay aligned to the second boundary
    };
    tick(); return () => clearTimeout(id);
  }, []);
  return st;
}
export const pad = (n: number) => String(n).padStart(2, '0');
/** The target moment rendered in the visitor's own time zone, so IST is never ambiguous. */
export function localEquivalent(): string {
  try { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZoneName: 'short' }).format(TARGET); } catch { return ''; }
}
