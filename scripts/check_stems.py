#!/usr/bin/env python3
"""Validate soundtrack stems before shipping them.  python3 scripts/check_stems.py [dir=public/audio]
Checks public/audio/manifest.json and the stem files against what src/lib/soundtrack.ts expects. Needs ffprobe/ffmpeg on PATH.
Exit code 1 if anything FAILs (WARNs are advisory). Creates nothing and never touches the project."""
import json, os, re, subprocess, sys, struct
D = sys.argv[1] if len(sys.argv) > 1 else 'public/audio'
MAX_BYTES = 12 * 1024 * 1024; TOL = 0.05; STEMS = ['ambient', 'piano', 'strings']
res = {'FAIL': 0, 'WARN': 0}
def say(level, msg):
    if level in res: res[level] += 1
    print(f'{level:4} {msg}')
def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path], capture_output=True, text=True)
    if r.returncode: return None
    j = json.loads(r.stdout); a = next((s for s in j['streams'] if s.get('codec_type') == 'audio'), None)
    if not a: return None
    return dict(codec=a['codec_name'], sr=int(a['sample_rate']), ch=int(a['channels']), dur=float(j['format'].get('duration') or a.get('duration') or 0), kbps=int(float(j['format'].get('bit_rate') or 0) / 1000))
def edge_samples(path, which, n=0.04):
    """first/last ~40 ms as float32 mono (for a loop-seam click heuristic)"""
    pre = ['-ss', '0', '-t', str(n)] if which == 'head' else ['-sseof', str(-n)]
    r = subprocess.run(['ffmpeg', '-v', 'error', *pre, '-i', path, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], capture_output=True)
    b = r.stdout; return list(struct.unpack(f'{len(b)//4}f', b[:len(b)//4*4])) if b else []
mpath = os.path.join(D, 'manifest.json')
if not os.path.isfile(mpath): say('FAIL', f'{mpath} not found (without it the site correctly uses its procedural drone; nothing is wrong, nothing is shipped)'); sys.exit(1)
try: m = json.load(open(mpath))
except Exception as e: say('FAIL', f'manifest.json is not valid JSON: {e}'); sys.exit(1)
if not isinstance(m.get('stems'), dict): say('FAIL', '"stems" object missing'); sys.exit(1)
if 'chimeHz' in m and not (isinstance(m['chimeHz'], (int, float)) and 80 < m['chimeHz'] < 4000): say('FAIL', 'chimeHz must be a number between 80 and 4000')
info = {}
for s in STEMS:
    files = m['stems'].get(s)
    if files is None: say('WARN', f'stem "{s}" not listed (a partial set plays; the arrangement expects all three)'); continue
    if not isinstance(files, list) or not files: say('FAIL', f'stem "{s}": must be a non-empty list of filenames'); continue
    exts = []
    for f in files:
        p = os.path.join(D, str(f))
        if not re.fullmatch(r'[\w.-]+', str(f)): say('FAIL', f'{s}: filename "{f}" must match [A-Za-z0-9_.-]+ (no paths or spaces)'); continue
        if not os.path.isfile(p): say('FAIL', f'{s}: {f} is listed but missing'); continue
        sz = os.path.getsize(p); pr = probe(p)
        if sz > MAX_BYTES: say('FAIL', f'{s}: {f} is {sz/1048576:.1f} MB; the engine skips files over 12 MB')
        if not pr: say('FAIL', f'{s}: {f} could not be read as audio'); continue
        exts.append(f.rsplit('.', 1)[-1].lower()); info.setdefault(s, []).append((f, pr))
        mb = pr['dur'] * 48000 * pr['ch'] * 4 / 1048576
        say('OK', f"{s}: {f}  {pr['codec']} {pr['sr']} Hz {pr['ch']}ch {pr['dur']:.3f}s {pr['kbps']} kbps  file {sz/1048576:.1f} MB  decoded ≈ {mb:.0f} MB")
        if pr['dur'] > 130: say('WARN', f'{s}: {f} is {pr["dur"]:.0f}s long; keep stems ≲ 90–120 s (decoded audio lives in memory on phones)')
        if pr['sr'] not in (44100, 48000): say('WARN', f"{s}: {f} sample rate {pr['sr']} Hz (44.1/48 kHz recommended)")
    if exts and 'm4a' not in exts and 'aac' not in exts and 'mp3' not in exts: say('WARN', f'{s}: no m4a/mp3 listed — iOS Safari may not play Ogg/Opus-only stems')
# equal length across stems AND across the formats of one stem
durs = [(f, pr['dur']) for s in info for f, pr in info[s]]
if len(durs) > 1:
    lo, hi = min(d for _, d in durs), max(d for _, d in durs)
    if hi - lo > TOL: say('FAIL', f'lengths differ by {hi-lo:.3f}s (> {TOL}s): ' + ', '.join(f'{f}={d:.3f}' for f, d in durs))
    elif hi - lo > 0.01: say('WARN', f'lengths differ by {1000*(hi-lo):.0f} ms; the engine loops all to the shortest, but sample-exact exports are best')
    else: say('OK', f'all stems/formats are the same length within {1000*(hi-lo):.1f} ms')
# loop seam heuristic: a hard jump between the last and first samples clicks every loop
for s in info:
    f, pr = info[s][0]; p = os.path.join(D, f); a, b = edge_samples(p, 'tail'), edge_samples(p, 'head')
    if a and b:
        peak = max(max(abs(x) for x in a + b), 1e-6); jump = abs(a[-1] - b[0]) / peak; st = max(abs(x - y) for x, y in zip(a[-8:], a[-7:])) / peak
        if jump > 0.5 and jump > 4 * st: say('WARN', f'{s}: possible click at the loop point (last→first sample jump {jump:.0%} of peak); check the loop crossfade/seam')
        else: say('OK', f'{s}: loop seam looks smooth' + (' (lossy file: encoder padding can hide or create seams; always audition the loop in Chrome and iOS Safari)' if pr['codec'] in ('aac', 'mp3', 'opus', 'vorbis') else ''))
print(f"\n{res['FAIL']} FAIL, {res['WARN']} WARN"); sys.exit(1 if res['FAIL'] else 0)
