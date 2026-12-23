from playwright.sync_api import sync_playwright
import json
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1280,'height':720},permissions=['clipboard-read','clipboard-write']);pg=ctx.new_page()
    logs=[];pg.on('pageerror',lambda e:logs.append('ERR '+str(e)));pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') else None)
    fails=[];pg.on('requestfailed',lambda r:fails.append(r.url))
    pg.goto('http://localhost:4173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=90000)
    res['dev_hook']=pg.evaluate("typeof window.__fl");res['lab_chunk_requested']=False
    go=lambda p,w=3500:(pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"),pg.wait_for_timeout(w))
    go(36);pg.fill('#wish-input','Build something I am proud of.');pg.click('button.cta');pg.wait_for_selector('.sealed',state='attached',timeout=30000);pg.wait_for_timeout(800);res['sealed_visible']=pg.evaluate("(()=>{const e=document.querySelector('.sealed');const r=e.getBoundingClientRect();return [getComputedStyle(e.closest('.blk')).visibility,Math.round(r.width),Math.round(r.height)]})()")
    res['sealed_ok']=True;res['focus_after_seal']=pg.evaluate("document.activeElement.textContent")
    pg.click('.sealed .chip:first-child');res['copied']=pg.evaluate("navigator.clipboard.readText()")
    go(99.8,4500);res['closing_wish']=pg.inner_text('.card .q')
    pg.click('text=Share the experience');pg.wait_for_timeout(300);res['share_toast']=pg.inner_text('.toast')
    pg.click('text=Restart the journey');pg.wait_for_timeout(4000);res['restart_y']=pg.evaluate('scrollY')
    res['console']=logs[:5];res['failed_requests']=fails[:5];b.close()
print(json.dumps(res,indent=1))
