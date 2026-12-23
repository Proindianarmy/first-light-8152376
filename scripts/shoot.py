import sys,json
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2]);tag=sys.argv[3];names=sys.argv[4].split(',')
SETUP={
 'atmosphere':"",
 'hourglass':"P.sand=0.45;",
 'formation':"P.form=1;",
 'fireworks':"",
 'midnight':"P.form=1;",
 'firstlight':"",
}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H},device_scale_factor=1)
    logs=[];pg.on('console',lambda m:logs.append(m.type+': '+m.text));pg.on('pageerror',lambda e:logs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:4173/');pg.wait_for_timeout(2500);pg.evaluate("document.querySelector('.pv-panel').hidden=true;document.querySelector('.pv-toggle').style.display='none'")
    pg.evaluate("window.__stage.setTier('mid'); window.__stage.q.dpr=1; window.__stage.applyQuality()")
    for n in names:
        pg.evaluate(f"(()=>{{const P=window.__params;window.__goTo('{n}',0.01);}})()");pg.wait_for_timeout(600)
        pg.evaluate(f"(()=>{{const P=window.__params;const S=window.__stage;P.form={1 if n in('formation','midnight') else 0};{SETUP[n]} if('{n}'==='fireworks'||'{n}'==='midnight'){{for(let i=0;i<110;i++)S.step(0.05);}}}})()")
        pg.wait_for_timeout(2500)
        pg.screenshot(path=f'shots/{tag}-{n}.png')
    print('\n'.join(logs[:15]))
    b.close()
