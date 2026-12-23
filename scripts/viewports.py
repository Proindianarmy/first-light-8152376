import sys,json
from playwright.sync_api import sync_playwright
vps=[tuple(map(int,v.split('x'))) for v in sys.argv[1].split(',')]
POS=[0,14,36,64,81,89,99.8]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for W,H in vps:
        mob=W<821;ctx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=1,is_mobile=W<600,has_touch=W<600);pg=ctx.new_page()
        pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000);pg.evaluate("window.__fl.stage.setTier('low')")
        issues=[];first=True
        for p in POS:
            pre=max(0,p-5)
            pg.evaluate(f"window.scrollTo(0,({pre}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(1800)
            pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(2600)
            r=pg.evaluate("""()=>{const out=[];const W=innerWidth,H=innerHeight;
              if(document.documentElement.scrollWidth>W)out.push('h-overflow '+document.documentElement.scrollWidth);
              document.querySelectorAll('.blk').forEach(b=>{if(getComputedStyle(b).visibility==='hidden'||parseFloat(getComputedStyle(b).opacity)<.9)return;
                 b.querySelectorAll('h1,h2,p,button,textarea,.cd,.card,.wish-form,.env').forEach(e=>{const r=e.getBoundingClientRect();if(r.width<2||getComputedStyle(e).visibility==='hidden'||getComputedStyle(e).opacity==='0')return;
                   if(r.left<-1||r.right>W+1)out.push('x-clip '+(e.className||e.tagName)+' '+Math.round(r.left)+'..'+Math.round(r.right));
                   if(r.bottom>H+2&&!b.classList.contains('close'))out.push('y-clip '+(e.className||e.tagName)+' bottom '+Math.round(r.bottom));
                   if(r.top<60&&r.height>0&&!b.classList.contains('hero')&&r.top<44)out.push('under-nav '+(e.className||e.tagName)+' top '+Math.round(r.top))});
                 if(b.classList.contains('close')&&b.scrollHeight>b.clientHeight+2)out.push('close-block scrolls internally '+b.scrollHeight+'>'+b.clientHeight)});
              return out}""")
            if r: issues.append((p,r))
            if p in (36,99.8): pg.screenshot(path=f'shots/vp-{W}x{H}-{str(p).replace(".","_")}.png')
        print(f'{W}x{H}',json.dumps(issues) if issues else 'OK',flush=True);ctx.close()
    b.close()
