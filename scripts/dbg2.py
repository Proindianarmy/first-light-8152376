from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});logs=[];pg.on('console',lambda m:logs.append(m.type+': '+m.text));pg.on('pageerror',lambda e:logs.append('ERR '+str(e)))
    pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.wait_for_timeout(1500)
    print(pg.evaluate("({sh:document.documentElement.scrollHeight,ih:innerHeight,track:getComputedStyle(document.querySelector('.fl')).getPropertyValue('--track'),trh:document.querySelector('.fl-track').getBoundingClientRect().height,p:getComputedStyle(document.querySelector('.fl')).getPropertyValue('--p'),heroVis:getComputedStyle(document.querySelector('[data-s=hero]')).visibility})"))
    pg.evaluate("window.scrollTo(0,3000)");pg.wait_for_timeout(2000)
    print(pg.evaluate("({y:scrollY,p:getComputedStyle(document.querySelector('.fl')).getPropertyValue('--p'),heroVis:getComputedStyle(document.querySelector('[data-s=hero]')).visibility})"))
    print(logs[:10]);b.close()
