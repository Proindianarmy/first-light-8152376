"""Single-track mode tests (Chromium, dev server on :5173).  python3 scripts/track_test.py <D|E|F>
 D: SYNTHETIC 30 s tone MP3 (a fixture for the engine, not music), served with HTTP Range support
 E: the ACTUAL public/audio/unfolding-mirrors.mp3 served by the dev server
 F: file missing (404) -> procedural drone fallback
Headless Chromium has no ears: these tests prove engine behaviour, not how the music sounds."""
import sys, re, json, subprocess, os
from playwright.sync_api import sync_playwright
SC = sys.argv[1]
if SC == 'D':
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=220:sample_rate=44100:duration=200', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', '/tmp/track_fixture.mp3'], check=True)
    DATA = open('/tmp/track_fixture.mp3', 'rb').read()
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
tgt = lambda p: 0.6 + 0.4 * ss(0.1, 0.95, p)
results = []
def check(name, ok, detail=''):
    results.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''), flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, is_mobile=True, has_touch=True); pg = ctx.new_page()
    errs = []; mp3reqs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('request', lambda r: mp3reqs.append(r.headers.get('range', 'norange')) if r.url.endswith('unfolding-mirrors.mp3') else None)
    def route(r):
        if SC == 'F': return r.fulfill(status=404, body='nope')
        rng = r.request.headers.get('range')
        if rng:
            m = re.match(r'bytes=(\d+)-(\d*)', rng); s = int(m[1]); e = min(int(m[2]) if m[2] else len(DATA) - 1, len(DATA) - 1)
            return r.fulfill(status=206, headers={'Content-Type': 'audio/mpeg', 'Content-Range': f'bytes {s}-{e}/{len(DATA)}', 'Accept-Ranges': 'bytes'}, body=DATA[s:e + 1])
        r.fulfill(status=200, headers={'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes'}, body=DATA)
    if SC in 'DF': pg.route('**/audio/unfolding-mirrors.mp3', route)
    pg.goto('http://localhost:5173/'); pg.wait_for_selector('.fl[data-ready=true]', timeout=90000); pg.evaluate("window.__fl.stage.setTier('low')")
    D = lambda: pg.evaluate("window.__fl.fx.debug()")
    def until(fn, secs, step=250):
        for _ in range(int(secs * 1000 / step)):
            v = fn()
            if v: return v
            pg.wait_for_timeout(step)
        return None
    def jump(p, wait=3200):
        pg.evaluate(f"window.scrollTo(0,({p}/100)*(document.documentElement.scrollHeight-innerHeight))"); pg.wait_for_timeout(wait)
    pressed = lambda: pg.evaluate("document.querySelector('.chip.snd').getAttribute('aria-pressed')")
    d0 = D(); check('OFF by default: no AudioContext, music file NOT requested', d0['ctx'] == 'none' and not mp3reqs and pressed() == 'false', f"ctx={d0['ctx']} reqs={mp3reqs}")
    jump(20, 1500); check('scrolling (no tap yet) still requests nothing', not mp3reqs and D()['ctx'] == 'none')
    pg.click('.chip.snd')
    if SC == 'F':
        ok = until(lambda: (D()['tp'] or {}).get('status') == 'error', 12); d = D()
        check('F: missing file -> error state, procedural drone stays', bool(ok) and d['padLive'] and d['ctx'] == 'running', json.dumps(d['tp']))
        jump(60, 2500); check('F: drone still follows scroll; master ~0.5', D()['padGain'] > .3 and abs(D()['master'] - .5) < .06, f"pad={D()['padGain']} master={D()['master']}")
        errs = [e for e in errs if 'status of 404' not in e]
    else:
        ok = until(lambda: (D()['tp'] or {}).get('status') == 'playing', 25); d = D(); t = d['tp'] or {}
        check('plays after the tap (streamed <audio>, no decode)', bool(ok) and d['ctx'] == 'running' and pressed() == 'true', json.dumps(t))
        el = "window.__fl.fx.tp.el"
        check('element is preload="none"; src only set after the tap', pg.evaluate(f"{el}.preload") == 'none' and bool(mp3reqs) and (D()['tp']['src'] or '').endswith('unfolding-mirrors.mp3'), f"requests={mp3reqs[:3]}")
        if SC == 'E': check('actual MP3 duration is 440.8 s (7:21)', abs((t.get('dur') or 0) - 440.79) < 0.3, f"dur={t.get('dur')}")
        pg.evaluate(f"window.__seeks=[];{el}.addEventListener('seeking',()=>window.__seeks.push(+{el}.currentTime.toFixed(1)))")
        ok = until(lambda: D()['padGain'] < .02, 8); check('procedural drone handed over to the music', bool(ok), f"padGain={D()['padGain']}")
        t0 = D()['tp']['t']; w0 = pg.evaluate("performance.now()"); pg.wait_for_timeout(4000); t1 = D()['tp']['t']; w1 = pg.evaluate("performance.now()")
        check('plays in real time (clock advances ~1 s per s)', 0.7 < (t1 - t0) / ((w1 - w0) / 1000) < 1.3, f"{t1-t0:.2f}s of audio in {(w1-w0)/1000:.2f}s")
        samples = []
        for lab, p in [('night', 5), ('hourglass', 40), ('first light', 80), ('new beginning', 96), ('back to midnight', 60), ('back to night', 3)]:
            jump(p); d = D()['tp']; samples.append(d['t']); e = tgt(p / 100)
            check(f'scroll gain at {p}% ({lab}) follows 0.6-1.0 curve', abs(d['gain'] - e) < .07, f"gain={d['gain']} expected={e:.3f}")
        check('scrolling forwards AND backwards never seeked or restarted the music', pg.evaluate("window.__seeks.length") == 0 and all(b2 >= a2 for a2, b2 in zip(samples, samples[1:])), f"seeks={pg.evaluate('window.__seeks')} positions={samples}")
        # mute / unmute keeps position
        pos = D()['tp']['t']; pg.click('.chip.snd'); ok = until(lambda: D()['master'] < .02, 3); check('mute fades master to 0', bool(ok))
        ok = until(lambda: pg.evaluate(f"{el}.paused") and D()['ctx'] == 'suspended', 5); check('mute PAUSES the music and suspends audio (no silent run-on)', bool(ok), json.dumps({'paused': pg.evaluate(f'{el}.paused'), 'ctx': D()['ctx']}))
        pg.wait_for_timeout(2500); held = D()['tp']['t']; check('position is held while muted', abs(held - pos) < 2.0, f"{pos:.1f}->{held:.1f}")
        pg.click('.chip.snd'); ok = until(lambda: D()['tp']['status'] == 'playing' and D()['master'] > .45, 8); after = D()['tp']['t']
        check('unmute resumes the SAME music from where it paused', bool(ok) and held - 0.5 <= after <= held + 6, f"held={held:.1f} after={after:.1f}")
        check('mute/unmute did not seek', pg.evaluate("window.__seeks.length") == 0)
        # hidden tab
        pg.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
        ok = until(lambda: pg.evaluate(f"{el}.paused") and D()['ctx'] == 'suspended' and D()['master'] < .02, 4); check('hidden tab fades out, pauses the music, suspends audio', bool(ok))
        hp = D()['tp']['t']
        pg.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true});Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
        ok = until(lambda: D()['tp']['status'] == 'playing' and D()['ctx'] == 'running' and D()['master'] > .45, 8); check('returning to the tab resumes the same music', bool(ok) and D()['tp']['t'] >= hp - 0.5, f"{hp:.1f}->{D()['tp']['t']:.1f}")
        # natural end: play once, then silence (drone must not come back)
        dur = D()['tp']['dur']; pg.evaluate(f"{el}.currentTime={dur}-2.5"); ok = until(lambda: D()['tp']['status'] == 'ended', 12)
        d = D(); check('plays ONCE: reaches its natural end and stops (no loop)', bool(ok) and pg.evaluate(f"{el}.ended") and not pg.evaluate(f"!{el}.paused && {el}.currentTime<{dur}-1"), json.dumps(d['tp']))
        pg.wait_for_timeout(1500); d = D(); check('after the ending: silence, drone does not return, effects still available', not d['padLive'] and d['padGain'] < .02 and d['ctx'] == 'running' and pressed() == 'true')
        pg.evaluate("window.__fl.fx.chime();window.__fl.fx.boom()")
        # restart through the real button
        jump(99.8, 1500); ok = until(lambda: pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.blk.close')).opacity)") > .9, 60)
        check('closing scene reached', bool(ok))
        pg.click('.blk.close button:has-text("Restart the journey")'); ok = until(lambda: D()['tp']['status'] == 'playing' and D()['tp']['t'] < 8, 12); d = D()['tp']
        check('"Restart the journey" restarts the music from the beginning', bool(ok), json.dumps(d))
        ok = until(lambda: D()['tp']['gain'] < .62 and D()['tp']['target'] < .65, 25); check('and the scroll gain returns to the quiet night level', bool(ok), json.dumps(D()['tp']))
    check('no page errors / console errors', not errs, str(errs[:3]))
    print(f'SUMMARY {SC}: {sum(results)}/{len(results)} passed'); b.close(); sys.exit(0 if all(results) else 1)
