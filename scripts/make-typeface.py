# Converts digits from Cormorant Garamond (fontsource woff) into a three.js typeface JSON for TextGeometry.
import json,sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
src=sys.argv[1];out=sys.argv[2];chars=sys.argv[3]
f=TTFont(src);gs=f.getGlyphSet();cmap=f.getBestCmap();upm=f['head'].unitsPerEm
glyphs={}
for ch in sorted(set(chars)):
    name=cmap[ord(ch)];name=name+'.lf' if name+'.lf' in gs else name;pen=DecomposingRecordingPen(gs);gs[name].draw(pen)
    o=[];
    def r(v):return int(round(v))
    for op,args in pen.value:
        if op=='moveTo':o+=['m',r(args[0][0]),r(args[0][1])]
        elif op=='lineTo':o+=['l',r(args[0][0]),r(args[0][1])]
        elif op=='qCurveTo':
            # expand implied on-curve points
            pts=list(args)
            offs=pts[:-1];end=pts[-1]
            for i,c in enumerate(offs):
                if i<len(offs)-1:
                    n=offs[i+1];e=((c[0]+n[0])/2,(c[1]+n[1])/2)
                else:e=end
                o+=['q',r(e[0]),r(e[1]),r(c[0]),r(c[1])]
        elif op=='curveTo':
            (c1,c2,e)=args;o+=['b',r(e[0]),r(e[1]),r(c1[0]),r(c1[1]),r(c2[0]),r(c2[1])]
        elif op in('closePath','endPath'):pass
    glyphs[ch]={'ha':gs[name].width,'x_min':0,'x_max':gs[name].width,'o':' '.join(map(str,o))}
json.dump({'glyphs':glyphs,'familyName':'CG','ascender':f['hhea'].ascent,'descender':f['hhea'].descent,'underlinePosition':-100,'underlineThickness':50,'boundingBox':{'yMin':-300,'xMin':0,'yMax':1000,'xMax':1000},'resolution':upm,'original_font_information':{}},open(out,'w'))
print('ok',upm,{k:len(v['o']) for k,v in glyphs.items()})
