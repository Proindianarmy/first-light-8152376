from playwright.sync_api import sync_playwright
import json
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000)
    pg.evaluate("window.__fl.stage.setTier('high')")
    pg.evaluate("window.scrollTo(0,0.31*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(2500)
    pg.evaluate("window.scrollTo(0,0.36*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(3500)
    res['geometry']=pg.evaluate("""(()=>{const g=window.__fl.stage.hourglass.group;let tris=0,meshes=0,pts=0;g.traverse(o=>{if(o.isMesh){meshes++;const ge=o.geometry;tris+=(ge.index?ge.index.count:ge.attributes.position.count)/3}if(o.isPoints)pts+=o.geometry.drawRange.count>1e9?o.geometry.attributes.position.count:o.geometry.drawRange.count});return {meshes,tris:Math.round(tris),sand_points:pts,lights_in_group:g.children.filter(c=>c.isLight).length}})()""")
    res['sand_param_at_36pct']=pg.evaluate("window.__params?window.__params.sand:null")
    # manual interaction: drag rotates, scroll-driven sand still wired
    r0=pg.evaluate("window.__fl.stage.hourglass.group.rotation.y")
    pg.mouse.move(640,360);pg.mouse.down();pg.mouse.move(760,362,steps=6);pg.mouse.up();pg.wait_for_timeout(600)
    res['drag_rotation_delta']=round(pg.evaluate("window.__fl.stage.hourglass.group.rotation.y")-r0,3)
    t=pg.evaluate("""(()=>{const S=window.__fl.stage;S.stop();for(let i=0;i<20;i++)S.step(.016);const t0=performance.now();for(let i=0;i<200;i++)S.step(.016);return (performance.now()-t0)/200})()""");res['step_ms']=round(t,3)
    # sand drains with scroll: compare grains count in bottom region at two scroll positions via uniform
    out=[]
    for p in (30,40,47):
        pg.evaluate("window.__fl.stage.start()");pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(3500)
        out.append((p,round(pg.evaluate("window.__fl.stage.hourglass.sandMat.uniforms.uSand.value"),2)))
    res['uSand_vs_scroll']=out
    print(json.dumps(res,indent=1));b.close()
