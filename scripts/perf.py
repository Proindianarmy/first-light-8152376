from playwright.sync_api import sync_playwright
import json
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info'])
    pg=b.new_page(viewport={'width':1280,'height':720});pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000)
    pg.evaluate("window.__fl.stage.setTier('high');window.__fl.stage.q.dpr=1;window.__fl.stage.applyQuality()")
    for p in [0,36,64,90]:
        pg.evaluate(f"window.scrollTo(0,({max(0,p-4)}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(1500)
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(3500)
        r=pg.evaluate("""(()=>{const S=window.__fl.stage;S.stop();for(let i=0;i<20;i++)S.step(.016);const t0=performance.now();for(let i=0;i<200;i++)S.step(.016);const step=(performance.now()-t0)/200;
          S.render();const i=S.renderer.info;const m=performance.memory;return {step_ms:+step.toFixed(3),calls:i.render.calls,tris:i.render.triangles,points:i.render.points,geometries:i.memory.geometries,textures:i.memory.textures,tex_MB_est:+S.textureMB().toFixed(1),heap_MB:m?Math.round(m.usedJSHeapSize/1048576):null}})()""")
        res[f'p{p}']=r;pg.evaluate("window.__fl.stage.start()")
    res['note']='step_ms = JS cost of one frame update (no GPU work). Software WebGL; not a GPU measurement.'
    # allocation check: heap growth over 600 steps
    g=pg.evaluate("""(()=>{const S=window.__fl.stage;S.stop();const a=performance.memory.usedJSHeapSize;for(let i=0;i<600;i++)S.step(.016);const d=performance.memory.usedJSHeapSize-a;return Math.round(d/1024)})()""");res['heap_growth_KB_over_600_steps']=g
    print(json.dumps(res,indent=1));b.close()
