from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1280,'height':720});logs=[];pg.on('pageerror',lambda e:logs.append(str(e)));pg.on('console',lambda m:logs.append(m.text) if m.type in('error','warning') else None)
    reqs=[];pg.on('request',lambda r:reqs.append(r.url.split('/')[-1]))
    pg.goto('http://localhost:4173/');pg.wait_for_selector('.fl[data-ready=true]',timeout=90000)
    print('ready; dev hook present:',pg.evaluate("typeof window.__fl"))
    for p in [79,92]:
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))");pg.wait_for_timeout(6000);pg.screenshot(path=f'shots/p-{p}.png')
    print('imgs loaded:',[r for r in reqs if r.endswith('.webp')]);print('logs',logs[:5]);b.close()
