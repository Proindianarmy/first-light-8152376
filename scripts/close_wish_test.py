"""Closing scene with a maximum-length sealed wish: all controls must stay on screen. python3 scripts/close_wish_test.py <WxH,...>"""
import sys,json
from playwright.sync_api import sync_playwright
WISH=('I want to finish what I started, call the people I love more often, and wake up unhurried. ' * 3)[:140]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for W,H in [tuple(map(int,v.split('x'))) for v in sys.argv[1].split(',')]:
        c=b.new_context(viewport={'width':W,'height':H},is_mobile=W<821,has_touch=W<821);pg=c.new_page();pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=90000);pg.evaluate("window.__fl.stage.setTier('low')")
        for p in (31,36):
            pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(1500)
        pg.fill('#wish-input',WISH);pg.click('button.cta');pg.wait_for_selector('.sealed',state='attached',timeout=30000);pg.wait_for_timeout(1500)
        for p in (94,99.8):
            pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(2500)
        d=pg.evaluate("()=>{const b=document.querySelector('.blk.close');return {scrollH:b.scrollHeight,clientH:b.clientHeight,btns:Array.from(b.querySelectorAll('.chip,summary')).map(e=>[e.textContent.trim().slice(0,18),Math.round(e.getBoundingClientRect().bottom)]),q:document.querySelector('.card .q')?.textContent.length}}")
        print(W,H,json.dumps(d));pg.screenshot(path=f'shots/closewish-{W}x{H}.png');c.close()
    b.close()
