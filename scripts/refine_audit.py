"""Refinement audit: screenshots + DOM metrics for every viewport x scene position.

Usage (dev server must be running on :5173 — see scripts/with_server.sh):
  python3 scripts/refine_audit.py <tag> <WxH[,WxH...]> [positions]

Writes shots/<tag>/<W>x<H>-<pos>.png and shots/<tag>/audit-<W>x<H>.json.
Software WebGL (SwiftShader) only: use for layout / contrast / composition, never for performance.
"""
import json, os, sys
from playwright.sync_api import sync_playwright

tag = sys.argv[1]
vps = [tuple(map(int, v.split('x'))) for v in sys.argv[2].split(',')]
POS = [float(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [2, 16, 36, 46, 64, 81, 88, 94, 99.8]
BASE = os.environ.get('FL_URL', 'http://localhost:5173/')
SETTLE = int(os.environ.get('FL_SETTLE', '2200'))  # scrubbed GSAP scenes lag the scroll on slow (software GL) frames: raise for big viewports
out = f'shots/{tag}'
os.makedirs(out, exist_ok=True)

AUDIT = """() => {
  const W = innerWidth, H = innerHeight, res = { overflowX: document.documentElement.scrollWidth - W, small: [], navOverlap: [], smallTargets: [], clipped: [] };
  const vis = (e) => { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return false; let n = e; while (n && n !== document.body) { const c = getComputedStyle(n); if (c.visibility === 'hidden' || parseFloat(c.opacity) < 0.5) return false; n = n.parentElement; } const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const label = (e) => (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName.toLowerCase()) + ':' + (e.textContent || '').trim().slice(0, 28);
  const seen = new Set();
  document.querySelectorAll('.nav *, .blk *, .toast').forEach((e) => {
    if (!e.childNodes.length) return; const own = Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own || !vis(e)) return;
    const fs = parseFloat(getComputedStyle(e).fontSize); const k = label(e); if (seen.has(k)) return; seen.add(k);
    if (fs < 12) res.small.push([k, +fs.toFixed(2)]);
  });
  const navEls = ['.brand', '.tools .chip', '.ticks'].flatMap((s) => Array.from(document.querySelectorAll(s))).filter(vis).map((e) => [label(e), e.getBoundingClientRect()]);
  for (let i = 0; i < navEls.length; i++) for (let j = i + 1; j < navEls.length; j++) { const a = navEls[i][1], b = navEls[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) res.navOverlap.push([navEls[i][0], navEls[j][0]]); }
  document.querySelectorAll('button, a, summary, textarea').forEach((e) => { if (!vis(e) || e.closest('.skip')) return; const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) res.smallTargets.push([label(e), Math.round(r.width), Math.round(r.height)]); });
  document.querySelectorAll('.blk').forEach((b) => { if (!vis(b)) return; b.querySelectorAll('h1,h2,p,button,.cd,.card,.wish-form').forEach((e) => { if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1) res.clipped.push(['x', label(e)]); if (r.bottom > H + 2 && !b.classList.contains('close')) res.clipped.push(['y', label(e), Math.round(r.bottom)]); }); });
  document.querySelectorAll('.blk .w').forEach((e) => { if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.right > W + 0.5 || r.left < -0.5) res.clipped.push(['word', (e.textContent || '').trim(), Math.round(r.left), Math.round(r.right)]); });
  const nb = document.querySelector('.nav'); res.navBottom = nb ? Math.round(Math.max(...Array.from(nb.children).map((c) => c.getBoundingClientRect().bottom))) : 0;
  res.scrollTop = Math.round(scrollY); return res;
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for W, H in vps:
        mobile = W < 821
        ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page()
        logs, fails = [], []
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERR ' + str(e)))
        pg.on('requestfailed', lambda r: fails.append(r.url))
        pg.goto(BASE)
        pg.wait_for_selector('.fl[data-ready=true]', timeout=90000)
        pg.evaluate("window.__fl.stage.setTier('mid'); window.__fl.stage.q.dpr = 1; window.__fl.stage.applyQuality()")
        report = {'viewport': f'{W}x{H}', 'positions': {}}
        for p in POS:
            pre = max(0, p - 5)
            pg.evaluate(f"window.scrollTo(0,({pre}/100)*(document.documentElement.scrollHeight-innerHeight))")
            pg.wait_for_timeout(1000)
            pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))")
            pg.wait_for_timeout(SETTLE)
            try:
                report['positions'][str(p)] = pg.evaluate(AUDIT)
                pg.screenshot(path=f'{out}/{W}x{H}-{str(p).replace(".", "_")}.png', timeout=150000)
            except Exception as e:  # software GL can stall on large viewports; keep what we have
                report.setdefault('errors', []).append(f'{p}: {str(e)[:120]}')
            json.dump(report, open(f'{out}/audit-{W}x{H}.json', 'w'), indent=1)
        report['console'] = logs[:10]
        report['failedRequests'] = fails[:10]
        json.dump(report, open(f'{out}/audit-{W}x{H}.json', 'w'), indent=1)
        n_small = sum(len(v['small']) for v in report['positions'].values()); print('errors:', report.get('errors'))
        n_ovl = sum(len(v['navOverlap']) for v in report['positions'].values())
        n_clip = sum(len(v['clipped']) for v in report['positions'].values())
        ovf = max(v['overflowX'] for v in report['positions'].values())
        print(f'{W}x{H}: smallText={n_small} navOverlap={n_ovl} clipped={n_clip} maxOverflowX={ovf} console={len(logs)} failed={len(fails)}', flush=True)
        ctx.close()
    b.close()
