from playwright.sync_api import sync_playwright
import json
res={}
def go(pg,p,wait=3500):
    pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(wait)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1280,'height':720},permissions=['clipboard-read','clipboard-write'])
    pg=ctx.new_page();logs=[];pg.on('pageerror',lambda e:logs.append('ERR '+str(e)));pg.on('console',lambda m:logs.append(m.text) if m.type=='error' else None)
    pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.wait_for_timeout(1000)
    pg.evaluate("window.__fl.stage.setTier('low')")
    res['scrolltriggers']=pg.evaluate("window.__fl.ST.getAll().length")
    res['countdown_text']=pg.inner_text('[data-s=hero] .cd')[:60].replace('\n',' ')
    # wish
    go(pg,36);pg.fill('#wish-input','Finish the book I started.');res['counter']=pg.inner_text('#wish-count')
    pg.click('.prompts button:nth-child(2)');res['prompt_fills']=pg.input_value('#wish-input')
    pg.fill('#wish-input','Finish the book I started.');pg.click('button.cta');pg.wait_for_timeout(3000)
    res['sealed_shown']=pg.locator('.sealed').count();res['ls']=pg.evaluate("localStorage.getItem('firstlight:wish:2027')")
    pg.screenshot(path='shots/f-sealed.png')
    pg.click('.sealed .chip:first-child');pg.wait_for_timeout(300);res['clip']=pg.evaluate("navigator.clipboard.readText()");res['toast1']=pg.inner_text('.toast')
    # sound
    pg.click('.tools .chip[aria-pressed]');pg.wait_for_timeout(500);res['sound_pressed']=pg.get_attribute('.tools .chip[aria-pressed]','aria-pressed')
    # closing
    go(pg,99.8);res['closing_quote']=pg.inner_text('.card .q')
    pg.click('text=Share the experience');pg.wait_for_timeout(400);res['share_toast']=pg.inner_text('.toast');res['share_clip']=pg.evaluate("navigator.clipboard.readText()")[:120]
    pg.screenshot(path='shots/f-closing.png')
    pg.click('text=Restart the journey');pg.wait_for_timeout(3500);res['restart_scrollY']=pg.evaluate("scrollY")
    res['logs']=logs[:6];b.close()
print(json.dumps(res,indent=1))
