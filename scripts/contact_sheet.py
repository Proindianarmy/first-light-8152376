"""Tile screenshots for one viewport into a sheet.  python3 scripts/contact_sheet.py <tagA[,tagB]> <WxH> <out.png> [scale] [positions]
Two tags => stacked rows (before on top, after below) with labels."""
import sys, glob, os
from PIL import Image, ImageDraw
tags = sys.argv[1].split(','); vp = sys.argv[2]; out = sys.argv[3]; sc = float(sys.argv[4]) if len(sys.argv) > 4 else 0.4
want = sys.argv[5].split(',') if len(sys.argv) > 5 else None
def pos_of(f): return os.path.basename(f)[len(vp) + 1:-4]
rows = []
for t in tags:
    import re
    fs = sorted([f for f in glob.glob(f'shots/{t}/{vp}-*.png') if re.fullmatch(r'\d+(_\d+)?', pos_of(f))], key=lambda f: float(pos_of(f).replace('_', '.')))
    if want: fs = [f for f in fs if float(pos_of(f).replace('_', '.')) in [float(x) for x in want]]
    rows.append((t, fs))
w, h = Image.open(rows[0][1][0]).size; tw, th = int(w * sc), int(h * sc); n = max(len(r[1]) for r in rows); lab = 16
cols = min(n, 9); per = (n + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, len(rows) * per * (th + lab)), (20, 20, 20)); d = ImageDraw.Draw(sheet)
for ri, (t, fs) in enumerate(rows):
    for i, f in enumerate(fs):
        r, c = divmod(i, cols); y = (ri * per + r) * (th + lab)
        sheet.paste(Image.open(f).convert('RGB').resize((tw, th), Image.LANCZOS), (c * tw, y + lab)); d.text((c * tw + 3, y + 2), f'{t} @{pos_of(f).replace("_",".")}', fill=(244, 200, 117))
sheet.save(out)
print(sheet.size)
