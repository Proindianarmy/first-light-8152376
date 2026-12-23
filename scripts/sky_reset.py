from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':800,'height':480});pg.goto('http://localhost:4173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=90000)
    go=lambda p,w:(pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"),pg.wait_for_timeout(w))
    go(56,2500);go(66,4000);pg.keyboard.press('Tab')
    pg.click('.sky-actions button');pg.wait_for_timeout(1500);print('after keyboard-accessible button:',pg.inner_text('#sky-hint'),flush=True)
    go(40,3500);go(66,4000);print('after scrolling away and back:',pg.inner_text('#sky-hint'),'|',pg.inner_text('.sky-actions button'),flush=True)
    b.close()
