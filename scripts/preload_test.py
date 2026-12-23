from playwright.sync_api import sync_playwright
import json
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});reqs=[];pg.on('request',lambda r:reqs.append(r.url.split('/')[-1].split('?')[0]) if '/img/' in r.url or 'typeface' in r.url else None)
    pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.wait_for_timeout(800)
    res['at_ready']=sorted(set(reqs))
    def go(p):
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(1800)
    n0=len(reqs);go(5);res['p5_new']=sorted(set(reqs[n0:]))
    n0=len(reqs);go(12);res['p12_new']=sorted(set(reqs[n0:]))
    n0=len(reqs);go(30);res['p30_new']=sorted(set(reqs[n0:]))
    n0=len(reqs);go(40);res['p40_new']=sorted(set(reqs[n0:]))
    res['loaded']=pg.evaluate("window.__fl.stage.loaded");res['tex_MB_est']=round(pg.evaluate("window.__fl.stage.textureMB()"),1)
    pg.wait_for_timeout(1500);res['wait_indicator_visible_at_40']=pg.locator('.fl-loading').count()
    # jump test: fresh page straight to 80
    print(json.dumps(res,indent=1),flush=True)
    pg.reload();pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg2=pg
    pg2.evaluate("window.scrollTo(0,0.80*(document.documentElement.scrollHeight-innerHeight))");pg2.wait_for_timeout(250);res['jump80_indicator_shown']=pg2.locator('.fl-loading').count()
    pg2.wait_for_function("window.__fl.stage.loaded.dawn&&window.__fl.stage.loaded.midnight",timeout=30000);pg2.wait_for_timeout(500);res['jump80_indicator_after']=pg2.locator('.fl-loading').count()
    # single loop: rAF registrations per second
    cnt=pg.evaluate("""new Promise(r=>{let n=0;const o=window.requestAnimationFrame;window.requestAnimationFrame=function(f){n++;return o.call(window,f)};setTimeout(()=>{window.requestAnimationFrame=o;r(n)},2000)})""")
    res['raf_calls_per_2s']=cnt;res['frames_est']=pg.evaluate("Math.round(window.__fl.stage.stats.fps*2)")
    b.close()
print(json.dumps(res,indent=1))
