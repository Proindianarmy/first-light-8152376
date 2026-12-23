from playwright.sync_api import sync_playwright
import json
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});logs=[];pg.on('pageerror',lambda e:logs.append(str(e)))
    pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000)
    pg.evaluate("localStorage.setItem('firstlight:wish:2027',JSON.stringify({text:'Be braver.',at:Date.now()}))");pg.reload();pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.wait_for_timeout(800)
    order=[]
    for i in range(8):
        pg.keyboard.press('Tab');order.append(pg.evaluate("(document.activeElement.getAttribute('aria-label')||document.activeElement.textContent||document.activeElement.tagName).slice(0,30)"))
    res['tab_order']=order
    res['wish_in_dom']=pg.evaluate("document.querySelector('.card .q')?.textContent")
    # keyboard-only: skip link to wish
    pg.evaluate("window.scrollTo(0,0)");pg.keyboard.press('Shift+Tab');
    res['hero_h1']=pg.inner_text('h1');res['nav_ticks']=pg.locator('.ticks button').count()
    # preview countdown states (dev-only)
    for q in ['t-3','after']:
        pg.goto('http://localhost:5173/?preview='+q);pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.wait_for_timeout(5500 if q=='t-3' else 800)
        res['preview_'+q]=pg.inner_text('[data-s=hero] h1')+' | '+pg.evaluate("(document.querySelector('[data-s=hero] .cd')||document.querySelector('[data-s=hero] .cd-after')).textContent.slice(0,70)")
    res['logs']=logs[:4];b.close()
print(json.dumps(res,indent=1))
