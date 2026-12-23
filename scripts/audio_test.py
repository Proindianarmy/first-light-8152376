"""Audio engine tests (Chromium, dev server on :5173). Uses SYNTHETIC test fixtures generated here (never shipped; not music).
python3 scripts/audio_test.py <A|B|C>
 A: no manifest (today's reality) -> procedural drone fallback      B: three equal-length stems -> mix / no restart / mute / hidden
 C: one valid stem + one corrupt + one missing -> partial playback"""
import sys, json, math, struct, wave, io
from playwright.sync_api import sync_playwright
SC = sys.argv[1]
def wav(freq, secs=10, sr=22050):
    b = io.BytesIO(); w = wave.open(b, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes(b''.join(struct.pack('<h', int(9000 * math.sin(2 * math.pi * freq * i / sr))) for i in range(int(secs * sr)))); w.close(); return b.getvalue()
FIX = {'ambient.wav': wav(110), 'piano.wav': wav(440), 'strings.wav': wav(660)}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
TRIM = {'ambient': .62, 'piano': .5, 'strings': .45}
def mix(p): return {'ambient': (.55 + .10 * ss(.22, .30, p) + .15 * ss(.50, .58, p) + .20 * ss(.84, .90, p)) * TRIM['ambient'],
                    'piano': (.55 * ss(.24, .34, p) + .15 * ss(.50, .58, p) + .10 * ss(.84, .90, p)) * TRIM['piano'],
                    'strings': (.55 * ss(.72, .82, p) + .35 * ss(.84, .92, p)) * TRIM['strings']}
results = []
def check(name, ok, detail=''):
    results.append(ok); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''), flush=True)

INIT = """window.__ab={start:0,stop:0};const S=AudioBufferSourceNode.prototype.start,T=AudioBufferSourceNode.prototype.stop;
AudioBufferSourceNode.prototype.start=function(...a){if(this.buffer&&this.buffer.duration>5)window.__ab.start++;return S.apply(this,a)};
AudioBufferSourceNode.prototype.stop=function(...a){if(this.buffer&&this.buffer.duration>5)window.__ab.stop++;return T.apply(this,a)};"""
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, is_mobile=True, has_touch=True); pg = ctx.new_page()
    pg.add_init_script(INIT); errs = []; reqs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('request', lambda r: reqs.append(r.url.split('/audio/')[-1]) if '/audio/' in r.url else None)
    if SC in 'BC':
        man = {'stems': {'ambient': ['ambient.wav'], 'piano': ['piano.wav'], 'strings': ['strings.wav']}, 'chimeHz': 660}
        def route(r):
            n = r.request.url.split('/audio/')[-1].split('?')[0]
            if n == 'manifest.json': return r.fulfill(status=200, content_type='application/json', body=json.dumps(man))
            if SC == 'B' and n in FIX: return r.fulfill(status=200, content_type='audio/wav', body=FIX[n])
            if SC == 'C':
                if n == 'ambient.wav': return r.fulfill(status=200, content_type='audio/wav', body=FIX[n])
                if n == 'piano.wav': return r.fulfill(status=200, content_type='audio/wav', body=b'this is not audio' * 50)
                return r.fulfill(status=404, body='nope')
            r.continue_()
        pg.route('**/audio/**', route)
    pg.goto('http://localhost:5173/' + ('?stems' if SC in 'ABC' else '')); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000); pg.evaluate("window.__fl.stage.setTier('low')")
    D = lambda: pg.evaluate("window.__fl.fx.debug()")
    def until(fn, secs, step=250):
        for _ in range(int(secs * 1000 / step)):
            v = fn()
            if v: return v
            pg.wait_for_timeout(step)
        return None
    def jump(p, wait=3500):
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"); pg.wait_for_timeout(wait)
    pressed = lambda: pg.evaluate("document.querySelector('.chip.snd').getAttribute('aria-pressed')")
    # ---- common: off by default, nothing fetched, no AudioContext until the visitor presses Sound
    d0 = D(); check('sound OFF by default: no AudioContext, no audio requests', d0['ctx'] == 'none' and not reqs and pressed() == 'false', f"ctx={d0['ctx']} reqs={reqs}")
    pg.click('.chip.snd')
    if SC == 'A':
        ok = until(lambda: (D()['track'] or {}).get('status') == 'none', 10); d = D()
        check('A: no manifest -> status none, procedural drone stays', bool(ok) and d['padLive'] and d['ctx'] == 'running', json.dumps(d))
        jump(60, 2500); d = D(); check('A: drone responds to scroll progress, master ~0.5', d['padGain'] > 0.3 and abs(d['master'] - .5) < .06, f"pad={d['padGain']} master={d['master']}")
        check('A: only the manifest was requested (1 lookup, no guessed filenames)', reqs == ['manifest.json'], str(reqs))
        pg.evaluate("window.__fl.fx.chime(); window.__fl.fx.boom()"); pg.wait_for_timeout(300)
        pg.click('.chip.snd'); ok = until(lambda: D()['master'] < .02, 3); check('A: mute fades master to 0', bool(ok), f"master={D()['master']}")
        ok = until(lambda: D()['ctx'] == 'suspended', 4); check('A: context suspended after mute (no idle processing)', bool(ok), D()['ctx'])
        pg.click('.chip.snd'); ok = until(lambda: D()['ctx'] == 'running' and D()['master'] > .45, 4); check('A: unmute resumes and fades in', bool(ok), json.dumps(D()))
    if SC == 'B':
        ok = until(lambda: (D()['track'] or {}).get('status') == 'ready', 20); d = D(); t = d['track'] or {}
        check('B: three stems decoded and started together', bool(ok) and t.get('starts') == 3 and abs(t.get('loopEnd', 0) - 10) < .05, json.dumps(t))
        check('B: Sound button pressed, context running', pressed() == 'true' and d['ctx'] == 'running')
        ok = until(lambda: D()['padGain'] < .02, 8); check('B: procedural drone faded out once stems took over', bool(ok), f"padGain={D()['padGain']}")
        t_prev = D()['time']
        def mixcheck(label, p):
            jump(p); d = D(); g = d['track']['gains']; e = mix(p / 100); bad = {k: (g[k], round(e[k], 3)) for k in g if abs(g[k] - e[k]) > .06}
            check(f'B: mix at {p}% matches the arrangement ({label})', not bad, f"gains={g} expected={ {k: round(v, 3) for k, v in e.items()} }")
        for lab, p in [('night: ambient only', 5), ('hourglass: piano enters', 40), ('midnight: fuller', 60), ('first light: strings enter', 80), ('new beginning: fullest', 95)]: mixcheck(lab, p)
        for lab, p in [('backwards -> midnight', 60), ('backwards -> night', 3)]: mixcheck(lab, p)
        g = D()['track']['gains']; check('B: scrolling back removed strings and piano (natural reverse layering)', g['strings'] < .03 and g['piano'] < .03, str(g))
        ab = pg.evaluate("window.__ab"); d = D()
        check('B: scrolling forwards AND backwards never restarted or stopped a stem', ab['start'] == 3 and ab['stop'] == 0, json.dumps(ab))
        check('B: shared clock kept running (monotonic)', d['time'] > t_prev, f"{t_prev:.1f}->{d['time']:.1f}")
        check('B: chime frequency taken from manifest', (d['track'] or {}).get('chimeHz') == 660)
        pg.evaluate("window.__fl.fx.chime(); window.__fl.fx.boom()"); pg.wait_for_timeout(300)
        # mute, change position while muted, unmute
        pg.click('.chip.snd'); ok = until(lambda: D()['master'] < .02, 3); check('B: mute fades master to 0', bool(ok), f"master={D()['master']}")
        ok = until(lambda: D()['ctx'] == 'suspended', 4); check('B: context suspended while muted', bool(ok), D()['ctx'])
        jump(85, 1500); pg.click('.chip.snd')
        ok = until(lambda: D()['ctx'] == 'running' and D()['master'] > .45, 5); check('B: unmute resumes + fades in', bool(ok), json.dumps({k: D()[k] for k in ('ctx', 'master')}))
        pg.wait_for_timeout(3500); g = D()['track']['gains']; e = mix(.85); bad = {k: (g[k], round(e[k], 3)) for k in g if abs(g[k] - e[k]) > .06}
        check('B: mix caught up to the scroll position changed while muted (85%)', not bad, f"gains={g}")
        ab = pg.evaluate("window.__ab"); check('B: mute/unmute resumed the SAME playback (no re-start)', ab['start'] == 3 and ab['stop'] == 0, json.dumps(ab))
        # hidden tab
        pg.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
        ok = until(lambda: D()['master'] < .02 and D()['ctx'] == 'suspended', 4); check('B: hidden tab fades out and suspends audio', bool(ok), json.dumps({k: D()[k] for k in ('ctx', 'master')}))
        pg.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true});Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
        ok = until(lambda: D()['ctx'] == 'running' and D()['master'] > .45, 6); check('B: returning to the tab resumes (sound still wanted)', bool(ok), json.dumps({k: D()[k] for k in ('ctx', 'master')}))
        # hidden while sound is OFF must not wake audio
        pg.click('.chip.snd'); until(lambda: D()['ctx'] == 'suspended', 4)
        pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(1200); check('B: visibility events while muted leave audio suspended', D()['ctx'] == 'suspended' and D()['master'] < .02)
        check('B: decoded memory estimate reported', (D()['track'] or {}).get('decodedMB', 0) > 0, f"{D()['track'].get('decodedMB')} MB for 3 x 10 s mono 22.05 kHz fixtures")
    if SC == 'C':
        ok = until(lambda: (D()['track'] or {}).get('status') == 'ready', 20); d = D(); t = d['track'] or {}
        check('C: partial set plays (1 valid stem; corrupt + missing ignored gracefully)', bool(ok) and t.get('starts') == 1 and list(t.get('gains', {})) == ['ambient'], json.dumps(t))
        ok = until(lambda: D()['padGain'] < .02, 8); check('C: drone handed over to the stem that did load', bool(ok))
    if SC == 'C': errs = [e for e in errs if 'status of 404' not in e]  # the 404 is the deliberately-missing stem
    check('no page errors / console errors', not errs, str(errs[:3]))
    print(f'SUMMARY {SC}: {sum(results)}/{len(results)} passed'); b.close(); sys.exit(0 if all(results) else 1)
