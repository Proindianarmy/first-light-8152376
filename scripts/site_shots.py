import sys,json
from playwright.sync_api import sync_playwright
W,H,tag=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];ps=[float(x) for x in sys.argv[4].split(',')];rm=len(sys.argv)>5 and sys.argv[5]=='rm';extra=sys.argv[6] if len(sys.argv)>6 else ''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=1,reduced_motion='reduce' if rm else 'no-preference',has_touch=W<600,is_mobile=W<600)
    pg=ctx.new_page();logs=[];pg.on('pageerror',lambda e:logs.append('ERR '+str(e)));pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') else None)
    pg.goto('http://localhost:5173/'+extra);pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.wait_for_timeout(1500)
    pg.evaluate("(()=>{const S=window.__fl.stage;S.setTier('mid');S.q.dpr=1;S.applyQuality();})()")
    pre=max(0,ps[0]-4);pg.evaluate(f"window.scrollTo(0,({pre}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(4500)
    for pr in ps:
        pg.evaluate(f"(()=>{{const top=({pr}/100)*(document.documentElement.scrollHeight-innerHeight);window.scrollTo(0,top)}})()");pg.wait_for_timeout(3200)
        steps=130 if 56<=pr<=68 else 12
        pg.evaluate(f"(()=>{{const S=window.__fl.stage;S.stop();for(let i=0;i<{steps};i++)S.step(0.05);S.render();}})()");pg.wait_for_timeout(350)
        pg.screenshot(path=f'shots/s-{tag}-{str(pr).replace(".","_")}.png');print('shot',pr,flush=True)
        pg.evaluate("window.__fl.stage.start()")
    print(logs[:8]);b.close()
