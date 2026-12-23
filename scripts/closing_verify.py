"""Closing-scene verification (no wish, then max-length wish): controls fully visible, hit-testable, clear of the nav.
python3 scripts/closing_verify.py <tag> <WxH,...>   (dev server on :5173)"""
import sys, json, os
from playwright.sync_api import sync_playwright
tag = sys.argv[1]; os.makedirs(f'shots/{tag}', exist_ok=True)
WISH = ('I want to finish what I started, call the people I love more often, and wake up unhurried. ' * 3)[:140]
CHECK = """()=>{const H=innerHeight,W=innerWidth,nav=document.querySelector('.nav'),nb=Math.max(...Array.from(document.querySelectorAll('.nav .brand,.nav .tools .chip,.nav .ticks')).map(c=>{const r=c.getBoundingClientRect();return c.classList.contains('ticks')?r.top+r.height/2+4:r.bottom}));
const out={H,navBottom:Math.round(nb),ctrls:[]};
const els=Array.from(document.querySelectorAll('.blk.close .chip, .blk.close summary'));
for(const e of els){const r=e.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;const hit=document.elementFromPoint(cx,cy);
 out.ctrls.push({t:e.textContent.trim().slice(0,20),top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),inView:r.top>=nb-1&&r.bottom<=H+0.5&&r.left>=0&&r.right<=W,hittable:!!hit&&(hit===e||e.contains(hit)),h:Math.round(r.height)})}
const card=document.querySelector('.blk.close .card').getBoundingClientRect();const y=document.querySelector('.blk.close .year').getBoundingClientRect();
out.cardTop=Math.round(card.top);out.cardClearOfNav=card.top>=nb-1;out.yearTop=Math.round(y.top);out.yearClearOfNav=y.top>=nb-1;
const b=document.querySelector('.blk.close');out.scrollH=b.scrollHeight;out.clientH=b.clientHeight;
out.closeVisible=parseFloat(getComputedStyle(b).opacity);out.docOverflowX=document.documentElement.scrollWidth-W;return out}"""
go = lambda pg, p: (pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"), pg.wait_for_timeout(2600))
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for W, H in [tuple(map(int, v.split('x'))) for v in sys.argv[2].split(',')]:
        c = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, is_mobile=W < 821, has_touch=W < 821); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto('http://localhost:5173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000); pg.evaluate("window.__fl.stage.setTier('mid');window.__fl.stage.q.dpr=1;window.__fl.stage.applyQuality()")
        go(pg, 94); go(pg, 99.8); r1 = pg.evaluate(CHECK); pg.screenshot(path=f'shots/{tag}/{W}x{H}-close-nowish.png')
        for p in (60, 31, 36): go(pg, p)
        pg.fill('#wish-input', WISH); pg.click('button.cta'); pg.wait_for_selector('.sealed', state='attached', timeout=30000); pg.wait_for_timeout(1200)
        go(pg, 94); go(pg, 99.8); r2 = pg.evaluate(CHECK); r2['wishLen'] = pg.evaluate("document.querySelector('.card .q').textContent.length"); pg.screenshot(path=f'shots/{tag}/{W}x{H}-close-wish140.png')
        # keyboard: every control reachable by Tab
        pg.evaluate("document.activeElement&&document.activeElement.blur();window.scrollTo(0,0)"); go(pg, 99.8)
        seen = []
        for _ in range(14):
            pg.keyboard.press('Tab'); t = pg.evaluate("(document.activeElement&&document.activeElement.closest('.blk.close')?document.activeElement.textContent.trim().slice(0,20):null)")
            if t and t not in seen: seen.append(t)
        for name, r in (('nowish', r1), ('wish140', r2)):
            ok = all(x['inView'] and x['hittable'] for x in r['ctrls']) and r['cardClearOfNav'] and r['yearClearOfNav'] and r['docOverflowX'] <= 0
            print(f"{W}x{H} {name}: {'PASS' if ok else 'FAIL'} nav={r['navBottom']} cardTop={r['cardTop']} yearTop={r['yearTop']} scroll={r['scrollH']}/{r['clientH']} ctrls=" + json.dumps([(x['t'], x['top'], x['bottom'], x['inView'], x['hittable'], x['h']) for x in r['ctrls']]), flush=True)
        print(f"{W}x{H} keyboard-reachable in closing scene: {seen} errors={errs[:3]}", flush=True); c.close()
    b.close()
