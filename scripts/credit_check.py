"""Music attribution line: hidden until the final scene, never overlaps controls, legible, links correct.
python3 scripts/credit_check.py <tag> <WxH,...> [wish]    (dev server on :5173)"""
import sys, json, os
from playwright.sync_api import sync_playwright
from PIL import Image
tag = sys.argv[1]; vps = [tuple(map(int, v.split('x'))) for v in sys.argv[2].split(',')]; WISH = len(sys.argv) > 3
os.makedirs(f'shots/{tag}', exist_ok=True)
LONG = ('I want to finish what I started, call the people I love more often, and wake up unhurried. ' * 3)[:140]
EXACT = 'Music: Unfolding Mirrors by Shane Ivers - https://www.silvermansound.com'
Q = """()=>{const c=document.querySelector('.music-credit'),cs=getComputedStyle(c),r=c.getBoundingClientRect(),W=innerWidth,H=innerHeight;
const boxes=Array.from(document.querySelectorAll('.blk.close .year,.blk.close .tag,.blk.close .sub,.blk.close .card,.blk.close .chip,.blk.close summary,.nav *')).filter(e=>{const s=getComputedStyle(e);return s.visibility!=='hidden'&&e.getBoundingClientRect().width>2}).map(e=>[(e.className&&e.className.baseVal===undefined?e.className:e.tagName).toString().split(' ')[0]||e.tagName,e.getBoundingClientRect()]);
const hit=[];for(const [n,b] of boxes){if(r.left<b.right-1&&b.left<r.right-1&&r.top<b.bottom-1&&b.top<r.bottom-1&&!n.startsWith('brand')&&n!=='ticks')hit.push([n,Math.round(b.top),Math.round(b.bottom)])}
const links=Array.from(c.querySelectorAll('a')).map(a=>({t:a.textContent,h:a.href,tgt:a.target,rel:a.rel,r:(b=>[Math.round(b.width),Math.round(b.height)])(a.getBoundingClientRect())}));
return {vis:cs.visibility,op:+parseFloat(cs.opacity).toFixed(2),text:c.textContent,rect:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)],W,H,fs:parseFloat(cs.fontSize),lines:Math.round(r.height/parseFloat(cs.lineHeight)),overlaps:hit,links,end:document.querySelector('.fl').dataset.end}}"""
def lum(c):
    f = lambda v: (v / 255 / 12.92) if v / 255 <= .03928 else (((v / 255) + .055) / 1.055) ** 2.4
    return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2])
ok_all = []
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    for W, H in vps:
        ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, is_mobile=W < 821, has_touch=W < 821); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:5173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000); pg.evaluate("window.__fl.stage.setTier('" + os.environ.get('FL_TIER', 'mid') + "');window.__fl.stage.q.dpr=1;window.__fl.stage.applyQuality()")
        go = lambda p, w=2500: (pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"), pg.wait_for_timeout(w))
        go(60); pre = pg.evaluate(Q)
        pg.keyboard.press('Tab'); pg.evaluate("document.activeElement&&document.activeElement.blur()")
        tabs = []
        for _ in range(12):
            pg.keyboard.press('Tab'); tabs.append(pg.evaluate("document.activeElement&&document.activeElement.closest('.music-credit')?document.activeElement.textContent:null"))
        pg.evaluate("document.activeElement&&document.activeElement.blur()")
        if WISH:
            go(31); go(36); pg.fill('#wish-input', LONG); pg.click('button.cta'); pg.wait_for_selector('.sealed', state='attached', timeout=30000); pg.wait_for_timeout(1200)
        go(94, 1500); go(99.8, 1500)
        for _ in range(60):
            q = pg.evaluate(Q)
            if q['end'] == '1' and q['op'] > .98: break
            pg.wait_for_timeout(1000)
        pg.add_style_tag(content='.music-credit{visibility:hidden!important}'); pg.wait_for_timeout(400); pg.screenshot(path=f'shots/{tag}/{W}x{H}-nocredit.png'); 
        pg.add_style_tag(content='.music-credit{visibility:visible!important;opacity:1!important}'); pg.wait_for_timeout(400); pg.screenshot(path=f'shots/{tag}/{W}x{H}-credit{"-wish" if WISH else ""}.png')
        l, t, r, bt = q['rect']; im = Image.open(f'shots/{tag}/{W}x{H}-nocredit.png').convert('RGB')
        px = [im.getpixel((x, y)) for x in range(max(0, l), min(W, r), 3) for y in range(max(0, t), min(H, bt), 2)]
        txt = (243, 231, 213); cr = []
        for p in px:
            e = tuple(.78 * txt[i] + .22 * p[i] for i in range(3)); a, c2 = max(lum(e), lum(p)), min(lum(e), lum(p)); cr.append((a + .05) / (c2 + .05))
        cr.sort(); worst, med = cr[0], cr[len(cr) // 2]
        hiding_ok = pre['vis'] == 'hidden' and pre['op'] < .05 and not any(tabs) and pre['end'] == '0'
        pos_ok = l >= 0 and r <= W and bt <= H and t >= 0
        res = dict(vp=f'{W}x{H}', before_end=dict(visibility=pre['vis'], opacity=pre['op'], tabbable=any(tabs)), at_end=dict(visibility=q['vis'], opacity=q['op'], rect=q['rect'], lines=q['lines'], fontPx=q['fs']),
                   overlaps=q['overlaps'], contrast=dict(worst=round(worst, 2), median=round(med, 2)), text_ok=EXACT in q['text'], links=[(x['t'], x['h'], x['tgt'], x['rel']) for x in q['links']], errors=errs[:2])
        ok = hiding_ok and pos_ok and q['vis'] == 'visible' and not q['overlaps'] and q['fs'] >= 11.19 and EXACT in q['text'] and worst >= 3 and len(q['links']) == 2 and all(x['tgt'] == '_blank' and 'noopener' in x['rel'] for x in q['links']) and not errs
        why = [n for n, c in [('hidden-before-end', hiding_ok), ('inside-viewport', pos_ok), ('visible-at-end', q['vis'] == 'visible'), ('no-overlap', not q['overlaps']), ('font>=11.2', q['fs'] >= 11.19), ('exact-text', EXACT in q['text']), ('contrast>=3', worst >= 3), ('2-links', len(q['links']) == 2), ('safe-links', all(x['tgt'] == '_blank' and 'noopener' in x['rel'] for x in q['links'])), ('no-errors', not errs)] if not c]
        res['failed_checks'] = why
        ok_all.append(ok); print(('PASS ' if ok else 'FAIL ') + json.dumps(res), flush=True); ctx.close()
    b.close()
print('SUMMARY', sum(ok_all), '/', len(ok_all)); sys.exit(0 if all(ok_all) else 1)
