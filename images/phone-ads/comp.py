import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
F='/root/.local/share/fonts/unbounded-900.woff2'; INK=(4,18,26); W0=2160
tex=open('tex.bin','rb').read(1024*1024); LOGO=Image.frombytes('L',(1024,1024),tex)
def fit(lines,w,mx):
    s=mx
    while max(ImageFont.truetype(F,s).getlength(l) for l in lines)>w: s-=2
    return ImageFont.truetype(F,s),s
def comp(name,lines,x,y,w,mx,col,brand,align='l',lead=1.04,behind=False,glow=None):
    im=Image.open(f'so-{name}.png').convert('RGB'); W,H=im.size; k=W/W0
    f,s=fit(lines,w*W,int(mx*k)); m=Image.new('L',im.size); d=ImageDraw.Draw(m)
    for i,l in enumerate(lines):
        tx={'l':x*W,'c':x*W-f.getlength(l)/2}[align]; d.text((tx,y*H+i*s*lead),l,font=f,fill=255,anchor='ls')
    if brand:
        bx,by,bc,sz=brand; sz=int(sz*k); b=ImageFont.truetype(F,int(sz*.44)); L=LOGO.resize((sz,sz),Image.LANCZOS); tw=b.getlength('MELTING FACE'); full=sz*1.12+tw
        px=int(bx*W-(full/2 if align=='c' else sz*.1)); bm=Image.new('L',im.size); bm.paste(L,(px,int(by*H-sz/2))); ImageDraw.Draw(bm).text((px+sz*1.12,by*H),'MELTING FACE',font=b,fill=255,anchor='lm'); im.paste(Image.new('RGB',im.size,bc),(0,0),bm)
    a=Image.frombytes('L',im.size,open(f'so-{name}.a','rb').read()) if behind else None
    if a: m=ImageChops.multiply(m,ImageChops.invert(a))
    if glow:
        g=m.filter(ImageFilter.GaussianBlur(26*k)).point(lambda v:int(v*glow)); g=ImageChops.multiply(g,ImageChops.invert(a)) if a else g; im.paste(Image.new('RGB',im.size,col),(0,0),g)
    im.paste(Image.new('RGB',im.size,col),(0,0),m); im.save(f'soc-{name}.png'); return im
