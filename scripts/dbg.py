from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':800,'height':450});pg.goto('http://localhost:4173/');pg.wait_for_timeout(1500)
    print(pg.evaluate("""(()=>{const S=window.__stage;S.stop();S.fw.t=0;S.fw.burst(0,2.2,-5,'peony',5,0.2);for(let i=0;i<34;i++)S.step(0.05);
    const A=S.fw.points.geometry.attributes;const n=S.fw.per;let alive=0,mins=[1e9,1e9,1e9],maxs=[-1e9,-1e9,-1e9];
    const t=S.fw.mat.uniforms.uTime.value;
    for(let i=0;i<n;i++){const b=A.aBirth.array[i],m=A.aMisc.array[i*4+2],w=A.aMisc.array[i*4+3];const tt=t-b-m*0.03;if(tt>0&&tt<A.aLife.array[i])alive++;}
    return {t,per:n,alive,b0:A.aBirth.array[0],b20:A.aBirth.array[20],life20:A.aLife.array[20],pos20:[...A.position.array.slice(60,63)],vel20:[...A.aVel.array.slice(60,63)],misc20:[...A.aMisc.array.slice(80,84)],col:[...A.aColor.array.slice(60,63)],size:A.aSize.array[20],vis:S.fw.points.visible}})()"""))
    b.close()
