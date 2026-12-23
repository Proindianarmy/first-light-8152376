import sys,io,json
from playwright.sync_api import sync_playwright
from PIL import Image,ImageStat
mode=sys.argv[1];W,H=(960,540) if mode=='mouse' else (390,844)
res={}
def P(k,v):
    res[k]=v;print(k,v,flush=True)
def lum(pg,box):
    im=Image.open(io.BytesIO(pg.screenshot())).convert('L').crop(box);return round(ImageStat.Stat(im).mean[0],1)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':W,'height':H},has_touch=(mode=='touch'),is_mobile=(mode=='touch'),device_scale_factor=1);pg=ctx.new_page()
    logs=[];pg.on('pageerror',lambda e:logs.append(str(e)))
    pg.goto('http://localhost:4173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=90000)
    go=lambda p,w:(pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"),pg.wait_for_timeout(w))
    go(56,3000);go(66,6000)
    sky=(0,int(H*.1),W,int(H*.5));x,y=int(W*.5),int(H*.2)
    P('hint_before',pg.inner_text('#sky-hint'));P('lum_before',lum(pg,sky));pg.screenshot(path=f'shots/sky-{mode}-before.png')
    if mode=='mouse': pg.mouse.move(x,y);pg.mouse.click(x,y)
    else: pg.touchscreen.tap(x,y)
    pg.wait_for_timeout(1200);P('lum_mid_fade',lum(pg,sky))
    pg.wait_for_function("document.getElementById('sky-hint').textContent.includes('clear.')",timeout=20000)
    pg.wait_for_timeout(9000);P('hint_after',pg.inner_text('#sky-hint'));P('lum_after',lum(pg,sky));pg.screenshot(path=f'shots/sky-{mode}-after.png')
    # a second tap must not launch anything; sky must stay clean
    if mode=='mouse': pg.mouse.click(int(W*.3),int(H*.25))
    else: pg.touchscreen.tap(int(W*.3),int(H*.25))
    pg.wait_for_timeout(4000);P('lum_after_second_tap',lum(pg,sky))
    P('button_after',pg.inner_text('.sky-actions button'))
    # separate launch control relights
    pg.click('.sky-actions button');pg.wait_for_timeout(6000);P('lum_relit',lum(pg,sky));P('hint_relit',pg.inner_text('#sky-hint'));pg.screenshot(path=f'shots/sky-{mode}-relit.png')
    P('console_errors',logs[:3]);b.close()
print(json.dumps(res,indent=1))
