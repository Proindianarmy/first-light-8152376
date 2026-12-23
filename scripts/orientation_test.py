"""Orientation swap test: portrait -> landscape -> portrait, plus a same-variant resize (must cause no reloads).
python3 scripts/orientation_test.py   (dev server on :5173)"""
import json
from playwright.sync_api import sync_playwright
INFO = """()=>{const s=window.__fl.stage,P=s.photos,o={};for(const k of Object.keys(P)){const l=P[k];o[k]=[l.url.split('/').pop(),l.tex?l.tex.image.width:null]}
 return {layers:o,textures:s.renderer.info.memory.textures,sunFgShared:P.sunFg.tex===P.sunrise.tex}}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, is_mobile=True, has_touch=True); pg = ctx.new_page()
    reqs = []; errs = []
    pg.on('request', lambda r: reqs.append(r.url.split('/')[-1]) if '/img/' in r.url else None)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
    pg.goto('http://localhost:5173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000); pg.evaluate("window.__fl.stage.setTier('low')")
    for p in (20, 45, 76, 90):  # walk forward so every photo group is requested
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"); pg.wait_for_timeout(2500)
    pg.wait_for_timeout(4000)
    def snap(name, **kw):
        n0 = len(reqs); 
        return name, n0
    out = {}
    out['portrait'] = pg.evaluate(INFO); out['portrait_reqs'] = len(reqs); n = len(reqs)
    pg.set_viewport_size({'width': 400, 'height': 844}); pg.wait_for_timeout(1500)
    out['same_variant_new_requests'] = len(reqs) - n; n = len(reqs)
    pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(6000)
    out['landscape'] = pg.evaluate(INFO); out['landscape_new_requests'] = sorted(reqs[n:]); n = len(reqs)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(6000)
    out['back_portrait'] = pg.evaluate(INFO); out['back_new_requests'] = sorted(reqs[n:])
    out['errors'] = errs[:6]
    pg.screenshot(path='shots/orientation-back-portrait.png')
    json.dump(out, open('shots/orientation.json', 'w'), indent=1)
    summ = lambda d: {'variants': sorted({v[0].rsplit('-', 1)[1] for v in d['layers'].values()}), 'widths': sorted({v[1] for v in d['layers'].values()}), 'textures': d['textures'], 'sunFgShared': d['sunFgShared']}
    print('portrait      ', summ(out['portrait']), 'requests so far:', out['portrait_reqs'])
    print('390->400 wide  new requests:', out['same_variant_new_requests'])
    print('landscape     ', summ(out['landscape']), 'new requests:', len(out['landscape_new_requests']))
    print('back portrait ', summ(out['back_portrait']), 'new requests:', len(out['back_new_requests']))
    print('errors', out['errors']); b.close()
