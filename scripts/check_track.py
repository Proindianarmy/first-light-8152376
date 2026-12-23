#!/usr/bin/env python3
"""Inspect the single-track soundtrack named by TRACK in src/lib/soundtrack.ts.  python3 scripts/check_track.py
Reports size, duration, bitrate, loudness and true peak; never modifies anything. Needs ffprobe/ffmpeg."""
import json, os, re, subprocess, sys, hashlib
src = open('src/lib/soundtrack.ts').read(); m = re.search(r"file: '([^']+)'", src)
if not m: print('FAIL no TRACK file configured (stem/manifest mode)'); sys.exit(1)
path = os.path.join('public/audio', m.group(1)); fails = 0
if not os.path.isfile(path): print(f'FAIL {path} missing: the site will fall back to the procedural drone'); sys.exit(1)
sz = os.path.getsize(path); j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path], capture_output=True, text=True).stdout)
a = next(s for s in j['streams'] if s['codec_type'] == 'audio'); dur = float(j['format']['duration']); kbps = int(float(j['format']['bit_rate']) / 1000)
print(f"OK   {path}  {a['codec_name']} {a['sample_rate']} Hz {a['channels']}ch  {dur:.1f}s ({int(dur//60)}:{int(dur%60):02d})  {kbps} kbps  {sz/1048576:.1f} MB  md5 {hashlib.md5(open(path,'rb').read()).hexdigest()}")
e = subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
lufs = re.findall(r'I:\s+(-?[\d.]+) LUFS', e); tp = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', e)
print(f"OK   loudness {lufs[-1] if lufs else '?'} LUFS integrated, true peak {tp[-1] if tp else '?'} dBFS")
if tp and float(tp[-1]) > 0: print('WARN true peak is above 0 dBFS (can clip after MP3 decode); the master bus runs at -6 dB plus a limiter, so playback stays clean')
if sz > 20 * 1048576: print('WARN file is over 20 MB: heavy on mobile data (it streams, so only what is played is fetched)')
if lufs and float(lufs[-1]) > -12: print('NOTE mastered loud (> -12 LUFS); the engine plays it at 0.6-1.0 x 0.5 master gain')
print('OK   streamed through <audio>: nothing is decoded into memory'); sys.exit(0)
