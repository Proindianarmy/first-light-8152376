"""Is the closing scene reached at the end of the page on desktop, given enough frames? Polls scene opacities after jumping to 99.8%."""
import json, time
from playwright.sync_api import sync_playwright
Q = "()=>Object.fromEntries(['w3','w4','close'].map(k=>[k,+parseFloat(getComputedStyle(document.querySelector('[data-s='+k+']')).opacity).toFixed(2)]))"
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=1); pg = ctx.new_page()
    pg.goto('http://localhost:5173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000)
    pg.evaluate("window.__fl.stage.setTier('mid');window.__fl.stage.q.dpr=1;window.__fl.stage.applyQuality()")
    pg.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)"); t0 = time.time()
    for i in range(28):
        pg.wait_for_timeout(2500); s = pg.evaluate(Q); print(f'{time.time()-t0:5.1f}s', s, flush=True)
        if s['close'] >= 0.99: break
    pg.screenshot(path='shots/final/1440x900-close-settled.png', timeout=120000); b.close()
