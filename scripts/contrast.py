import sys,json,io
from playwright.sync_api import sync_playwright
from PIL import Image
W,H=int(sys.argv[1]),int(sys.argv[2]);mobile=W<600
POS={0:['.hero h1','.hero .cd-n','.hero .cd-l','.hero .tz','.hero .hint','.hero .kick'],14:['.moments h2','.moments .sub','.moments .cd-l'],36:['.capsule h2','.cap-head .sub','.wish-form label','.wish-meta span','.prompts button'],
64:['.midnight .sub'],81:['.light .sub'],90:['[data-s=w1]'],99.8:['.close .tag','.close .sub','.card .q','.card .by','.credits summary'],}
if mobile: POS[36]=['.capsule h2','.wish-form label','.prompts button']
def lum(c):
    def f(v):v/=255;return v/12.92 if v<=.03928 else ((v+.055)/1.055)**2.4
    return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])
def ratio(a,b):
    la,lb=lum(a),lum(b);hi,lo=max(la,lb),min(la,lb);return (hi+.05)/(lo+.05)
import os
ONLY=os.environ.get('ONLY')
if ONLY: POS={float(ONLY):POS[float(ONLY)]}
rows=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=1,is_mobile=mobile,has_touch=mobile);pg=ctx.new_page()
    pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.evaluate("window.__fl.stage.setTier('mid')")
    for p,sels in POS.items():
        pre=max(0,p-4);pg.evaluate(f"window.scrollTo(0,({pre}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(2500)
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(4000)
        pg.evaluate("window.__fl.stage.stop();for(let i=0;i<14;i++)window.__fl.stage.step(.05);window.__fl.stage.render()")
        info=pg.evaluate("""(sels)=>sels.map(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return {s,x:r.x,y:r.y,w:r.width,h:r.height,color:cs.color,fs:parseFloat(cs.fontSize),fw:parseInt(cs.fontWeight),op:parseFloat(getComputedStyle(e.closest('.blk')||e).opacity),vis:getComputedStyle(e).visibility,bg:cs.backgroundColor}})""",sels)
        pg.add_style_tag(content='.fl-ui *,.nav *,.toast{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;filter:none!important}');pg.wait_for_timeout(300)
        img=Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
        pg.evaluate("document.querySelectorAll('style').forEach(e=>{if(e.textContent.includes('text-fill-color'))e.remove()})")
        for i in info:
            if not i or i['vis']=='hidden' or i['w']<2: rows.append((p,sels[info.index(i)] if i else '?','not visible'));continue
            c=[int(float(x)) for x in i['color'].replace('rgba(','').replace('rgb(','').replace(')','').split(',')[:3]]
            if i['color'].endswith(', 0)') or 'rgba' in i['color'] and i['color'].split(',')[-1].strip().startswith('0)'): c=[244,200,117]  # gradient text: use mid gold
            if i['bg'].startswith('rgb') and not i['bg'].endswith('0)'): continue
            box=(max(0,int(i['x'])),max(0,int(i['y'])),min(W,int(i['x']+i['w'])),min(H,int(i['y']+i['h'])))
            if box[2]<=box[0] or box[3]<=box[1]: continue
            px=list(img.crop(box).getdata());px.sort(key=lum);worst=px[int(len(px)*.92)] if c[0]+c[1]+c[2]>380 else px[int(len(px)*.08)];med=px[len(px)//2]
            large=i['fs']>=24 or (i['fs']>=18.66 and i['fw']>=700);need=3.0 if large else 4.5
            rows.append((p,i['s'],round(ratio(c,worst),2),round(ratio(c,med),2),need,'PASS' if ratio(c,worst)>=need else ('median-pass' if ratio(c,med)>=need else 'FAIL')))
    b.close()
for r in rows:print(r)
