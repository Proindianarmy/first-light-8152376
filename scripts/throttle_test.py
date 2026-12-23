from playwright.sync_api import sync_playwright
import json
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1280,'height':720});pg=ctx.new_page()
    pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000)
    res['stage_external']=pg.evaluate("window.__fl.stage.external");res['stage_own_raf_running']=pg.evaluate("window.__fl.stage.running")
    cdp=ctx.new_cdp_session(pg);cdp.send('Network.enable');cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':200,'downloadThroughput':300*1024/8*8,'uploadThroughput':50*1024})
    pg.reload();pg.wait_for_selector('.fl[data-ready=true]',timeout=90000)
    res['loaded_after_reload']=pg.evaluate("window.__fl.stage.loaded")
    pg.evaluate("window.scrollTo(0,0.85*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(2500)
    res['indicator_while_loading']=pg.locator('.fl-loading').count();res['loaded_mid_load']=pg.evaluate("window.__fl.stage.loaded")
    pg.screenshot(path='shots/throttled-jump.png')
    pg.wait_for_function("window.__fl.stage.loaded.dawn",timeout=90000);pg.wait_for_timeout(1500)
    res['indicator_after']=pg.locator('.fl-loading').count()
    print(json.dumps(res,indent=1));b.close()
