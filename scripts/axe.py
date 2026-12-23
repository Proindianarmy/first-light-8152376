from playwright.sync_api import sync_playwright
import json
axe=open('node_modules/axe-core/axe.min.js').read()
out={}
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});pg.goto('http://localhost:5173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=60000)
    pg.evaluate("window.__fl.stage.setTier('low')");pg.add_script_tag(content=axe)
    for p in [64]:
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(3500)
        r=pg.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}).then(r=>({v:r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,sel:v.nodes.slice(0,2).map(n=>n.target.join(' '))})),inc:r.incomplete.map(v=>v.id),pass:r.passes.length}))")
        out[str(p)]=r
    print(json.dumps(out,indent=1));b.close()
