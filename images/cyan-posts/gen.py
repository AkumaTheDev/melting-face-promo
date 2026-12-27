"""Solid cyan social images from real /mm screens. gen.py out_dir scale sizes [filter]; phones are drawn by ./still and kept in cut/"""
import os, sys, subprocess, hashlib, json, math
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont, ImageChops
CY=(34,228,255); INK=(5,8,6); TONE=(29,204,229); WH=(255,255,255); F='/root/.local/share/fonts/unbounded-900.woff2'; FF=lambda n:F if n in('normal','caps') else f'fonts/{n}.ttf'
LOGO=Image.frombytes('L',(1024,1024),open('tex.bin','rb').read(1024*1024))
POSE={'front':('0 0 0',5,.86),'L':('-24 7 9',5,.84),'R':('24 7 -9',5,.84),'lay':('-26 -46 22',3.2,.84),'layR':('26 -46 -22',3.2,.84),'yawL':('-40 3 3',4,.84),'yawR':('40 3 -3',4,.84),
 'up':('-14 26 7',2.8,.78),'upR':('14 26 -7',2.8,.78),'rl':('0 0 -13',5,.82),'rr':('0 0 13',5,.82),'dg':('-18 -22 38',4,.80),'dgR':('18 -22 -38',4,.80)}
def cut(scr,pose):
    p=f'cut/{scr}-{pose}.png'
    if not os.path.exists(p):
        a,D,z=POSE[pose]; n=2400; t=f'cut/{scr}-{pose}'
        env=dict(os.environ,SCENE=f'4 1 0 {z} {D};{a} 0 0 0 1',SHOTS=f'{scr}.rgb',SHH='2474',ALPHA=t+'.a')
        b=subprocess.run(['nice','./still','0',str(n),str(n),'176','tex.bin','22'],env=env,capture_output=True).stdout[:n*n*3]
        im=Image.frombytes('RGB',(n,n),b).convert('RGBA'); al=Image.frombytes('L',(n,n),open(t+'.a','rb').read()); os.remove(t+'.a'); im.putalpha(al); im.crop(al.getbbox()).save(p,compress_level=1)
    return p
class C:
    def __init__(s,W,H,font='normal',bg=CY,edge='tr'):
        s.font=font; s.W,s.H=W,H; s.S=min(W,H); s.im=Image.new('RGB',(W,H),bg); s.tall=H/W; k=W/H
        # the giant melting face runs off an edge, but BOTH EYES ALWAYS SHOW (they sit at x .26-.38 and .62-.75, y .10-.43 of the mark)
        x,y,z={'tr':(.755,.41*k,.88),'tl':(.245,.41*k,.88),'bl':(.245,1-.40*k,.88),'lm':(.18,.55,.62),'rm':(.82,.62,.62)}[edge]; s.face(x,y,z,TONE)
    def phone(s,scr,pose,x,y,h,dim=0):
        """centre x,y as parts of W,H; h = height as part of S"""
        i=Image.open(cut(scr,pose)); H=int(h*s.S); i=i.resize((max(1,int(i.width*H/i.height)),H),Image.LANCZOS); s.im.paste(i.convert('RGB'),(int(x*s.W-i.width/2),int(y*s.H-H/2)),i.getchannel('A'))
    def card(s,scr,box,x,y,w,rot=0,r=.045):
        i=Image.open(SRC[scr]).convert('RGB').resize((1200,2474)).crop(box); w=int(w*s.S); h=int(i.height*w/i.width); i=i.resize((w,h),Image.LANCZOS)
        m=Image.new('L',(w*2,h*2)); ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,h*2-1),int(r*w*2),fill=255); m=m.resize((w,h),Image.LANCZOS)
        if rot: i=i.convert('RGBA'); i.putalpha(m); i=i.rotate(rot,Image.BICUBIC,expand=True); m=i.getchannel('A'); i=i.convert('RGB')
        s.im.paste(i,(int(x*s.W-i.width/2),int(y*s.H-i.height/2)),m); return h/s.H
    def text(s,t,x,y,w,mx,col=INK,al='l',va='t',lead=1.05,rot=0,mh=9):
        """t: lines split by |, box width w (part of W), biggest size mx (part of S); x,y = the anchor"""
        L=(t if s.font in('normal','slab','russo','lilita','titan','shrik','archivo') else t.upper()).split('|'); fp=FF(s.font); mx*={'anton':1.45,'bangers':1.35,'lilita':1.2,'pixel':.8}.get(s.font,1); z=int(mx*s.S)
        while max(ImageFont.truetype(fp,z).getlength(l) for l in L)>w*s.W: z-=max(1,z//60)
        f=ImageFont.truetype(fp,z); cap=-f.getbbox('H',anchor='ls')[1]/z; lead=max(cap+.22,lead*(cap/.72 if s.font not in('normal','lilita','titan','shrik','archivo') else 1)); hh=int(z*(lead*(len(L)-1)+cap))
        if hh>mh*s.H and mh<9: q=mh*s.H/hh; z=max(8,int(z*q)); f=ImageFont.truetype(fp,z); hh=int(z*(lead*(len(L)-1)+cap))
        y0=y*s.H-{'t':0,'m':hh/2,'b':hh}[va]; lay=Image.new('L',s.im.size); d=ImageDraw.Draw(lay)
        for i,l in enumerate(L): d.text((x*s.W-{'l':0,'c':.5,'r':1}[al]*f.getlength(l),y0+z*cap+i*z*lead),l,font=f,fill=255,anchor='ls')
        if rot: lay=lay.rotate(rot,Image.BICUBIC,center=(x*s.W,y*s.H))
        s.im.paste(Image.new('RGB',s.im.size,col),(0,0),lay); return hh/s.H
    def brand(s,x,y,z=.055,col=INK,al='l',word=True):
        z=int(z*s.S); L=LOGO.resize((z,z),Image.LANCZOS); f=ImageFont.truetype(F,int(z*.46)); full=z*1.14+(f.getlength('MELTING FACE') if word else -z*.14); px=x*s.W-{'l':z*.1,'c':full/2,'r':full}[al]
        m=Image.new('L',s.im.size); m.paste(L,(int(px),int(y*s.H-z/2))); 
        if word: ImageDraw.Draw(m).text((px+z*1.14,y*s.H),'MELTING FACE',font=f,fill=255,anchor='lm')
        s.im.paste(Image.new('RGB',s.im.size,col),(0,0),m)
    def face(s,x,y,z,col,rot=0):
        z=int(z*s.S); L=LOGO.resize((z,z),Image.LANCZOS).rotate(rot,Image.BICUBIC); s.im.paste(Image.new('RGB',(z,z),col),(int(x*s.W-z/2),int(y*s.H-z/2)),L)
CROP={'mform':('mk-form',(48,150,1152,950)),'msupply':('mk-form',(48,945,1152,1250)),'mpair':('mk-pair',(48,480,1152,1585)),'mcap':('mk-form',(48,1450,1152,1625)),'mcurves':('mk-rocket',(48,575,1152,1205)),'mfee':('mk-fees',(48,1075,1152,1245)),'msnipe':('mk-fees',(48,1240,1152,1420)),'mwallets':('mk-fees',(48,1418,1152,1838)),'mopts':('mk-fees',(48,1075,1152,1838)),'mbuy':('mk-buy',(48,150,1152,1300)),'msum':('mk-buy',(48,860,1152,1110)),
 'pnl':('trader2',(24,905,1176,1615)),'holds':('holders',(30,150,1180,1225)),'lchart':('coin-launchy',(16,1010,1184,1550)),'cchart':('coin-cuit',(16,1010,1184,1550)),'schart':('coin-strk',(16,615,1184,1155)),'lstats':('coin-launchy',(30,715,1170,1000)),'sstats':('coin-strk',(30,275,1170,600)),'chart':('coin',(16,1060,1184,1612)),'stats':('coin',(38,1618,1162,1934)),'price':('coin',(38,718,1162,1048)),'banner':('coin',(36,276,1164,698)),'memes':('markets',(24,378,1176,1184)),'majors':('markets',(24,1188,1176,1766)),
 'swapbox':('swap',(72,306,1128,1174)),'whale1':('whales',(38,150,1162,672)),'whale2':('whales',(38,698,1162,1221)),'whale3':('whales',(38,1246,1162,1769)),'trades':('coin-lower',(30,194,1180,1040)),'news':('home-low',(36,1155,1168,2125)),'logins':('profile',(60,270,1140,1555)),'top3':('board',(50,310,1160,846)),'top6':('board',(50,310,1160,1380))}
SRCDIR='/tmp/claude-0/s/634631420928/scratchpad/cap2/shots/'; SRC={'coin':SRCDIR+'coin24.png','markets':SRCDIR+'markets24.png','swap':SRCDIR+'swap.png','whales':SRCDIR+'whales.png','board':SRCDIR+'board30.png'}
for f in sorted(os.listdir(SRCDIR)):
    if f.startswith('mk-'): SRC[f[:-4]]=SRCDIR+f   # the coin launcher, every step
    if f.startswith('x-') and f[2:-4] in json.load(open('use.json')): SRC[f[2:-4]]=SRCDIR+f
# ---- layouts: each works in square, 4:5 and 9:16
def side(c,s,t,p='L'):                                  # words beside a tilted phone (above it when tall)
    if c.tall>1.5: c.brand(.08,.075,.075); c.text(t,.08,.13,.84,.17); c.phone(s,p,.52,.66,1.12)
    else: c.brand(.075,.085); c.text(t,.075,.5,.42,.13,va='m'); c.phone(s,p,.76,.5,.92*min(1.12,c.tall**.6))
def sideR(c,s,t,p='R'):
    if c.tall>1.5: c.phone(s,p,.48,.36,1.12); c.text(t,.08,.90,.84,.17,va='b'); c.brand(.08,.94,.07)
    else: c.phone(s,p,.25,.5,.92*min(1.12,c.tall**.6)); c.text(t,.53,.5,.41,.13,va='m'); c.brand(.53,.915)
def rise(c,s,t):                                        # front phone coming up from the bottom edge
    h=c.text(t,.5,.075,.86,.15,al='c'); q=1.38 if c.tall<1.5 else 1.75; c.phone(s,'front',.5,.075+h+.055+q/2/c.tall,q); 
def drop(c,s,t):                                        # hanging from the top edge, words under it
    q=1.38 if c.tall<1.5 else 1.75; h=c.text(t,.5,.90,.86,.15,al='c',va='b'); c.phone(s,'front',.69,.90-h-.055-q/2/c.tall,q); c.brand(.5,.95,.045,al='c')
def macro(c,s,t,p='up'):                                # huge, running off the bottom and right edges, words above
    h=c.text(t,.07,.07,.86,.15,mh=.22); q=1.75*min(1.25,c.tall**.6); c.phone(s,p,.60,.07+h+.05+q/2/c.tall,q)
def lie(c,s,t,p='lay'):
    c.brand(.5,.07,.055,al='c'); c.text(t,.5,.125,.86,.15,al='c'); c.phone(s,p,.5,.68,.66 if c.tall<1.5 else .86)
def behind(c,s,t,p='rr'):                               # giant white words, the phone rising in front of the last one's foot
    h=c.text(t,.5,.06,.90,.34,al='c',col=WH,mh=.44,lead=1.0); n=len(t.split('|')); q=1.25*min(1.3,c.tall**.7); c.phone(s,p,.5,.06+h-.05/n+q/2/c.tall,q)
def duo(c,s,t):
    a,b=s; c.phone(b,'R',.70,.70 if c.tall<1.5 else .64,.98); c.phone(a,'L',.33,.74 if c.tall<1.5 else .70,.98); c.text(t,.5,.07,.88,.13,al='c')
def trio(c,s,t):
    q=.74 if c.tall<1.5 else .86; c.brand(.5,.065,.05,al='c'); c.text(t,.5,.11,.86,.14,al='c'); y=.64
    c.phone(s[0],'yawL',.18,y+.02,q*.92); c.phone(s[2],'yawR',.82,y+.02,q*.92); c.phone(s[1],'front',.5,y,q)
def cardy(c,s,t):                                       # one real piece of the app, big, on its own
    k,b=CROP[s]; a=(b[3]-b[1])/(b[2]-b[0]); w=min(.88,.56*c.tall/a); hh=a*w/c.tall; m=.59; c.card(k,b,.5,m,w); c.text(t,.06,m-hh/2-.045,.88,.15,va='b',mh=m-hh/2-.045-.06); c.brand(.06,min(.94,m+hh/2+.085),.055)
def tiltcard(c,s,t):
    k,b=CROP[s]; c.card(k,b,.53,.66,1.04,rot=8); c.text(t,.07,.075,.84,.16); c.brand(.93,.945,.045,al='r')
def tilt2(c,s,t):                                       # a tilted card that stays whole, nothing cut off
    k,b=CROP[s]; c.card(k,b,.5,.62,.86,rot=6); c.text(t,.07,.075,.84,.16); c.brand(.93,.93,.045,al='r')
def stack(c,s,t):                                       # three real cards stepped down the picture
    n=len(s); c.text(t,.07,.065,.86,.125,mh=.17)
    for i,x in enumerate(s): k,b=CROP[x]; c.card(k,b,(.42,.5,.58)[i],(.44,.64,.84)[i] if n==3 else (.48,.78)[i],.74,rot=0,r=.05)
def wall(c,s,t):                                        # a slanted wall of phones, words on the clear half
    h=.70; n=0
    for col in range(3):
        for row in range(4): c.phone(s[(col*2+row)%len(s)],'rr',.62+col*.36*1-row*.085,-.02+row*.74/c.tall+col*.085,h); n+=1
    c.text(t,.05,.5,.29,.10,va='m'); c.brand(.06,.93,.05,word=False)
def faceback(c,s,t,p='front'):                          # the melting face huge in white behind the phone
    h=c.text(t,.5,.945,.88,.075 if c.tall<1.2 else .10,al='c',va='b',mh=.07); q=min(.80*min(1.2,c.tall**.6),(.945-h-.05-.05)*c.tall); c.phone(s,p,.29,.945-h-.05-q/2/c.tall,q)
def corner(c,s,t,p='dg'):                               # phone cut by the corner
    h=c.text(t,.07,.93,.86,.15,va='b',mh=.20); q=1.08*min(1.2,c.tall**.6); c.phone(s,p,.42,.93-h-.05-q/2/c.tall,q); 
def two(c,s,t):                                         # card in front of a phone
    a,b=s; k,bx=CROP[b]; c.phone(a,'front',.72,.52,.94*min(1.15,c.tall**.6)); c.card(k,bx,.40,.66,.66,rot=0); c.text(t,.07,.08,.33,.12); c.brand(.07,.95,.045)
LAY={f.__name__:f for f in (side,sideR,rise,drop,macro,lie,behind,duo,trio,cardy,tiltcard,tilt2,stack,wall,faceback,corner,two)}
EDGE=dict(side='bl',sideR='tr',rise='tr',drop='lm',macro='tr',lie='tr',behind='tr',duo='tr',trio='tl',cardy='tr',tiltcard='tr',tilt2='tr',stack='tr',wall='lm',faceback='tr',corner='rm',two='tl')
SIZES={'square':(2160,2160),'portrait':(2160,2700),'story':(2160,3840)}
def job(a):
    n,(ft,l,s,t,*p),z,k,out=a; W,H=SIZES[z]; c=C(int(W*k),int(H*k),ft,edge=EDGE[l])
    try: LAY[l](c,s,t,*p)
    except Exception as e: return f'BROKE {n} {l} {s}: {e!r}'
    import re; slug=re.sub('[^a-z0-9]+','-',t.lower().replace("'",'')).strip('-')[:40]
    c.im.save(f'{out}/MeltingFace-cyan-{n+int(os.environ.get("N0",0)):03d}-{slug}-{W}x{H}.png',compress_level=4 if k==1 else 1)
if __name__=='__main__':
    out,k,zs=sys.argv[1],float(sys.argv[2]),sys.argv[3].split(','); D=json.load(open(os.environ.get('DES','designs.json'))); os.makedirs(out,exist_ok=True); os.makedirs('cut',exist_ok=True)
    ONLY=set(json.load(open(os.environ['ONLY']))) if 'ONLY' in os.environ else 0
    for s in SRC:
        r=s+'.rgb'
        if not os.path.exists(r): open(r,'wb').write(Image.open(SRC[s]).convert('RGB').resize((1200,2474)).tobytes())
    class Rec(C):
        def phone(s,scr,pose,*a,**k): need.add((scr,pose))
        def card(s,*a,**k): return 0
    need=set()
    for ft,l,s,t,*p in D:
        for z in zs: LAY[l](Rec(100,int(100*SIZES[z][1]/SIZES[z][0])),s,t,*p)
    for x in sorted(need): cut(*x)
    print(len(D),'designs',len(need),'phone poses',flush=True)
    with Pool(int(os.environ.get('J','4'))) as q:
        for r in q.imap_unordered(job,[(n+1,d,z,k,out) for n,d in enumerate(D) for z in zs if not ONLY or n+1 in ONLY]): r and print(r)
