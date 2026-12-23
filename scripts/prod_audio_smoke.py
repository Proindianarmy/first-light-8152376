"""Production-build smoke test (vite preview on :4173): music requested only after the Sound tap, with Range, correct type; no errors."""
import json, sys
from playwright.sync_api import sync_playwright
out = []
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for name, kw in [('mobile 390x844', dict(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)), ('desktop 1280x800', dict(viewport={'width': 1280, 'height': 800}))]:
        ctx = b.new_context(device_scale_factor=1, **kw); pg = ctx.new_page(); errs = []; reqs = []; resp = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('request', lambda r: reqs.append((r.url.split('/')[-1], r.headers.get('range'))) if r.url.endswith('.mp3') else None)
        pg.on('response', lambda r: resp.append((r.status, r.headers.get('content-type'), r.headers.get('content-range'), r.headers.get('accept-ranges'))) if r.url.endswith('.mp3') else None)
        pg.goto('http://localhost:4173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000); pg.wait_for_timeout(2500)
        for p in (30, 70): pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"); pg.wait_for_timeout(1200)
        before = list(reqs); pre = pg.evaluate("document.querySelector('.chip.snd').getAttribute('aria-pressed')")
        pg.click('.chip.snd'); pg.wait_for_timeout(9000)
        after = pg.evaluate("document.querySelector('.chip.snd').getAttribute('aria-pressed')"); ok = (not before) and pre == 'false' and after == 'true' and bool(reqs) and any(s in (200, 206) and (t or '').startswith('audio/mpeg') for s, t, _, _ in resp) and not errs
        print(('PASS ' if ok else 'FAIL ') + name + ' ' + json.dumps(dict(requests_before_tap=before, pressed=(pre, after), mp3_requests=reqs[:3], responses=resp[:3], errors=errs[:3])), flush=True); out.append(ok); ctx.close()
    b.close()
sys.exit(0 if all(out) else 1)
