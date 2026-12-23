"""prefers-reduced-motion: page loads, scenes show copy, no errors, sound toggle works. python3 scripts/reduced_motion_check.py"""
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, reduced_motion='reduce'); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('http://localhost:5173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000); pg.evaluate("window.__fl.stage.setTier('low')")
    out = {'reduceMatches': pg.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")}
    for p in (2, 36, 81, 99.8):
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"); pg.wait_for_timeout(3000)
        out[str(p)] = pg.evaluate("()=>Array.from(document.querySelectorAll('.blk')).filter(b=>parseFloat(getComputedStyle(b).opacity)>.5&&getComputedStyle(b).visibility!=='hidden').map(b=>b.dataset.s+':'+(b.textContent||'').trim().slice(0,28))")
    pg.click('.chip.snd'); pg.wait_for_timeout(1500); out['soundPressed'] = pg.evaluate("document.querySelector('.chip.snd').getAttribute('aria-pressed')"); out['fx'] = pg.evaluate("window.__fl.fx.debug().ctx")
    out['errors'] = errs[:4]; print(json.dumps(out, indent=1)); b.close()
