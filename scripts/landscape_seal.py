"""Functional check: the wish form is fully on screen, reachable and can be sealed (incl. sealed state) at the given viewports.
python3 scripts/landscape_seal.py <tag> <WxH[,WxH]>  (dev server on :5173)"""
import sys, json, os
from playwright.sync_api import sync_playwright
tag = sys.argv[1]; vps = [tuple(map(int, v.split('x'))) for v in sys.argv[2].split(',')]
os.makedirs(f'shots/{tag}', exist_ok=True)
R = "(s)=>{const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right)}}"
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for W, H in vps:
        ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, is_mobile=W < 821, has_touch=W < 821); pg = ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto('http://localhost:5173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000)
        pg.evaluate("window.__fl.stage.setTier('low')")
        pg.evaluate("window.scrollTo(0,(31/100)*(document.documentElement.scrollHeight-innerHeight))"); pg.wait_for_timeout(1200)
        pg.evaluate("window.scrollTo(0,(36/100)*(document.documentElement.scrollHeight-innerHeight))"); pg.wait_for_timeout(2500)
        res = {'viewport': f'{W}x{H}', 'form': pg.evaluate(R, '.wish-form'), 'cta': pg.evaluate(R, '.cta'), 'textarea': pg.evaluate(R, '#wish-input')}
        cx, cy = (res['cta']['l'] + res['cta']['r']) // 2, (res['cta']['t'] + res['cta']['b']) // 2
        res['cta_hit'] = pg.evaluate(f"(()=>{{const e=document.elementFromPoint({cx},{cy}); return e && (e.className||e.tagName)}})()")
        pg.screenshot(path=f'shots/{tag}/{W}x{H}-form.png')
        pg.fill('#wish-input', 'Build something I am proud of.'); pg.wait_for_timeout(300)
        pg.click('button.cta'); pg.wait_for_selector('.sealed', state='attached', timeout=30000); pg.wait_for_timeout(1200)
        res['sealed'] = pg.evaluate(R, '.sealed'); res['sealed_chips'] = pg.evaluate("Array.from(document.querySelectorAll('.sealed .chip')).map(e=>{const r=e.getBoundingClientRect();return [e.textContent,Math.round(r.top),Math.round(r.bottom)]})")
        res['focus'] = pg.evaluate("document.activeElement && document.activeElement.textContent")
        pg.screenshot(path=f'shots/{tag}/{W}x{H}-sealed.png')
        res['fits_form'] = res['form']['b'] <= H and res['cta']['b'] <= H and res['cta_hit'] and 'cta' in res['cta_hit']
        res['fits_sealed'] = res['sealed']['b'] <= H and all(c[2] <= H for c in res['sealed_chips'])
        res['errors'] = errs[:5]
        print(json.dumps(res)); ctx.close()
    b.close()
