from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});logs=[];pg.on('pageerror',lambda e:logs.append('ERR '+str(e)));pg.on('console',lambda m:logs.append(m.type+': '+m.text))
    pg.goto('http://localhost:4173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=90000)
    pg.evaluate("window.scrollTo(0,0.36*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(3500)
    pg.fill('#wish-input','Build something I am proud of.');pg.click('button.cta')
    for i in range(6):
        pg.wait_for_timeout(1500);print(i,pg.evaluate("({sealed:document.querySelectorAll('.sealed').length,form:getComputedStyle(document.querySelector('.wish-form')||document.body).opacity,ls:!!localStorage.getItem('firstlight:wish:2027'),btn:document.querySelector('button.cta')?.textContent,y:scrollY})"),flush=True)
    print(logs[:6]);b.close()
