from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':900,'height':500})
    logs=[];pg.on('console',lambda m:logs.append(m.text));pg.on('pageerror',lambda e:logs.append('ERR '+str(e)))
    pg.goto('http://localhost:4173/');pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('.pv-panel').hidden=true;document.querySelector('.pv-toggle').style.display='none';const S=window.__stage;S.setTier('low');S.stop();const P=window.__params;P.camZ=11;P.camY=.6;P.lookY=1.8;P.city=0;P.stars=0;P.dust=0;P.fwAuto=0;")
    for k,dt in [('peony',0.9),('peony2',1.8)]:
        pg.evaluate(f"(()=>{{const S=window.__stage;S.fw.t=0;S.fw.burst(0,2.2,-5,'peony',5,0.2);for(let i=0;i<{int(dt/0.05)};i++)S.step(0.05);S.render();}})()")
        pg.wait_for_timeout(300);pg.screenshot(path=f'shots/fwb-{k}.png')
    print(logs[:5]);b.close()
