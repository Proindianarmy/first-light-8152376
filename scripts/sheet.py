import sys
from PIL import Image
tag,out=sys.argv[1],sys.argv[2];ps=sys.argv[3].split(',');cols=int(sys.argv[4]) if len(sys.argv)>4 else 2
ims=[Image.open(f'shots/s-{tag}-{(p if '.' in p else p+'.0').replace('.','_')}.png') for p in ps];w,h=ims[0].size;s=min(1.0,640/w);tw,th=int(w*s),int(h*s)
rows=(len(ims)+cols-1)//cols;c=Image.new('RGB',(tw*cols,th*rows))
for i,im in enumerate(ims):c.paste(im.resize((tw,th)),((i%cols)*tw,(i//cols)*th))
c.save(out)
