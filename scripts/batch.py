import sys,json
from playwright.sync_api import sync_playwright
jobs=json.load(open(sys.argv[1]))
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for j in jobs:
        ctx=b.new_context(viewport={'width':j['w'],'height':j['h']},device_scale_factor=1,reduced_motion='reduce' if j.get('rm') else 'no-preference',has_touch=j['w']<600,is_mobile=j['w']<600)
        pg=ctx.new_page();logs=[];pg.on('pageerror',lambda e:logs.append(str(e)))
        pg.goto(j.get('url','http://localhost:4173/'));pg.wait_for_timeout(2200)
        pg.evaluate("(()=>{const a=document.querySelector('.pv-panel');if(a){a.hidden=true;document.querySelector('.pv-toggle').style.display='none'}const S=window.__stage;S.setTier('mid');S.stop();S.q.dpr=1;S.applyQuality();})()")
        pg.evaluate(f"(()=>{{const S=window.__stage,P=window.__params;window.__goTo('{j['state']}',0.01);}})()");pg.wait_for_timeout(300)
        pg.evaluate("(()=>{const S=window.__stage;for(let i=0;i<10;i++)S.step(0.05);})()")
        pg.evaluate(f"(()=>{{const S=window.__stage,P=window.__params;P.form={1 if j['state'] in('formation','midnight') else 0};{j.get('js','')} const n={j.get('steps',20)};for(let i=0;i<n;i++)S.step(0.05);S.render();}})()")
        pg.wait_for_timeout(400);pg.screenshot(path='shots/'+j['out']+'.png');print(j['out'],logs[:2],flush=True);ctx.close()
    b.close()
