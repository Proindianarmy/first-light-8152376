const KEY = 'firstlight:wish:2027';
export interface Wish { text: string; at: number }
export const MAX_WISH = 140;
export function loadWish(): Wish | null { try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as Wish) : null; } catch { return null; } }
export function saveWish(text: string): Wish { const w = { text: text.trim().slice(0, MAX_WISH), at: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* private mode: keep in memory only */ } return w; }
export function clearWish() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try { const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch { return false; }
  }
}
/** Web Share where available, otherwise copy. Returns what happened so the UI can say so. */
export async function shareLink(text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = location.origin + location.pathname;
  if (navigator.share) { try { await navigator.share({ title: 'THE FIRST LIGHT — 2027', text, url }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; } }
  return (await copyText(`${text} ${url}`)) ? 'copied' : 'failed';
}
