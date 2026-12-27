"""Solid cyan graphics, no phones and no screenshots: black cards and simple shapes, like MeltingFace-memecoin-curves.png.
graphic.py out_dir scale sizes [numbers]"""
import sys,os,re,math
from concurrent.futures import ProcessPoolExecutor
from PIL import Image,ImageDraw,ImageFont,ImageFilter
CY=(34,228,255);INK=(5,8,6);TONE=(29,204,229);WH=(255,255,255);GR=(190,198,196);DK=(24,34,36)
F9='/root/.local/share/fonts/unbounded-900.woff2';F7='/root/projects/melting-face-promo/images/nft-ads/unbounded-700.woff2'
LOGO=Image.frombytes('L',(1024,1024),open('tex.bin','rb').read(1024*1024))
AA=2
class G:                                       # every measure is a part of the width; s.h = height (1 or 1.25)
    def __init__(s,W,H,edge='tr'):
        s.W,s.H,s.h=W,H,H/W; s.im=Image.new('RGB',(W,H),CY); x,y={'tr':(.765,.37),'tl':(.235,.37),'br':(.765,s.h-.30),'bl':(.235,s.h-.30)}[edge]; s.face(x,y,.80,TONE)
    def face(s,x,y,z,col):
        n=int(z*s.W); s.im.paste(col,(int(x*s.W-n/2),int(y*s.W-n/2)),LOGO.resize((n,n),Image.LANCZOS))
    def draw(s,fn,col,box=None):               # smooth shape: fn(draw, k) on a double-size mask
        k=s.W*AA; m=Image.new('L',(s.W*AA,s.H*AA)); fn(ImageDraw.Draw(m),k); s.im.paste(col,(0,0),m.resize(s.im.size,Image.LANCZOS))
    def rr(s,x,y,w,h,r,col,shadow=False):
        if shadow:
            m=Image.new('L',(s.W//4,s.H//4)); q=s.W/4; ImageDraw.Draw(m).rounded_rectangle((x*q,(y+.018)*q,(x+w)*q,(y+h+.018)*q),r*q,fill=95); m=m.filter(ImageFilter.GaussianBlur(.022*q)).resize(s.im.size,Image.BILINEAR); s.im.paste((8,110,130),(0,0),m)
        s.draw(lambda d,k:d.rounded_rectangle((x*k,y*k,(x+w)*k,(y+h)*k),r*k,fill=255),col)
    def card(s,x,y,w,h,col=INK): s.rr(x,y,w,h,min(.036,w*.13),col,True)
    def dot(s,x,y,r,col): s.draw(lambda d,k:d.ellipse(((x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k),fill=255),col)
    def poly(s,pts,col): s.draw(lambda d,k:d.polygon([(a*k,b*k) for a,b in pts],fill=255),col)
    def line(s,pts,w,col):
        def f(d,k):
            d.line([(a*k,b*k) for a,b in pts],fill=255,width=int(w*k),joint='curve')
            for a,b in (pts[0],pts[-1]): d.ellipse(((a-w/2)*k,(b-w/2)*k,(a+w/2)*k,(b+w/2)*k),fill=255)
        s.draw(f,col)
    def arc(s,x,y,r,w,a,b,col): s.draw(lambda d,k:d.arc(((x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k),a,b,fill=255,width=int(w*k)),col)
    def t(s,txt,x,y,z,col=INK,al='l',w=None,f=F9,va='t',lead=1.32,sp=0):
        """caps text; z = letter height, shrinks to fit w; returns the height it took"""
        L=txt.split('|'); n=z*s.W/.70; wd=lambda ft,l:(sum(ft.getlength(c) for c in l) if sp else ft.getlength(l))+sp*n*max(0,len(l)-1)
        while w and max(wd(ImageFont.truetype(f,n),l) for l in L)>w*s.W: n*=.985
        ft=ImageFont.truetype(f,n); cap=-ft.getbbox('H',anchor='ls')[1]; st=cap*lead; tot=st*(len(L)-1)+cap; y0=y*s.W-{'t':0,'m':tot/2,'b':tot}[va]; d=ImageDraw.Draw(s.im)
        for i,l in enumerate(L):
            px=x*s.W-{'l':0,'c':.5,'r':1}[al]*wd(ft,l); py=y0+cap+i*st
            if sp:
                for c in l: d.text((px,py),c,font=ft,fill=col,anchor='ls'); px+=ft.getlength(c)+sp*n
            else: d.text((px,py),l,font=ft,fill=col,anchor='ls')
        return tot/s.W
    def head(s,txt,z=.072,w=.82): return .092+s.t(txt,.09,.092,z,w=w,lead=1.34)
    def foot(s,txt=None):
        y=s.h-.095
        n=int(.052*s.W); s.im.paste(INK,(int(.085*s.W),int(y*s.W-n/2)),LOGO.resize((n,n),Image.LANCZOS)); s.t('MELTING FACE',.146,y,.0155,va='m')
        if txt: s.t(txt,.91,y,.0138,al='r',w=.47,f=F7,va='m',sp=.08)
    def pill(s,x,y,w,h,txt,on=False,z=None):
        s.rr(x,y,w,h,h/2,CY if on else DK); s.t(txt,x+w/2,y+h/2,z or h*.28,INK if on else WH,'c',w*.82,va='m')
    def area(s,top): y=top+.065; return y,s.h-.165-y          # the free space for cards
# ---------------------------------------------------------------- the pictures; every number is the app's own
def supply(g):
    y,h=g.area(g.head('YOU SET|THE SUPPLY')); g.card(.09,y,.82,h); L=['1M','100M','1B','10B','1T']; w=.128
    for i,l in enumerate(L):
        x=.125+i*.153; b=y+h-.105; q=(h-.20)*(.18+.82*i/4); g.rr(x,b-q,w,q,.012,CY); g.t(l,x+w/2,y+h-.062,.022,WH,'c',w,va='m')
    g.foot('OR TYPE ANY AMOUNT')
def pair(g):
    y,h=g.area(g.head('PAIR IT WITH|ANY COIN')); c=y+h/2; r=min(.235,h/2); g.dot(.09+r,c,r,INK); g.dot(.91-r,c,r,WH)
    X=[(a,b) for a,b in [(0,0)]]; m1=Image.new('L',g.im.size); m2=m1.copy(); q=g.W
    for m,x in ((m1,.09+r),(m2,.91-r)): ImageDraw.Draw(m).ellipse(((x-r)*q,(c-r)*q,(x+r)*q,(c+r)*q),fill=255)
    from PIL import ImageChops; g.im.paste(CY,(0,0),ImageChops.multiply(m1,m2))
    g.t('YOUR|COIN',.09+r*.86,c,.034,WH,'c',r*1.25,va='m'); g.t('ANY|COIN',.91-r*.86,c,.034,INK,'c',r*1.25,va='m'); g.foot('STRK, ETH, USDC, SCHIZODIO')
def start(g):
    y,h=g.area(g.head('PICK YOUR|STARTING CAP')); 
    for i,l in enumerate(['$3K','$5K','$10K','$25K']):
        w=.19; x=.09+i*.21; q=h*(.40+.20*i); g.card(x,y+h-q,w,q,INK); g.t(l,x+w/2,y+h-q+.06,.034,CY,'c',w*.74); 
    g.foot('YOUR MARKET CAP AT LAUNCH')
def fee(g):
    y,h=g.area(g.head('SET YOUR|TRADING FEE')); g.card(.09,y,.82,h); L=[.3,1,2,3,5,10]
    for i,v in enumerate(L):
        w=.103; x=.125+i*.129; b=y+h-.105; q=max(.012,(h-.20)*v/10); g.rr(x,b-q,w,q,min(.012,q/2),CY); g.t(f'{v:g}%',x+w/2,y+h-.062,.019,WH,'c',w,va='m')
    g.foot('YOU CHOOSE, FROM 0.3% TO 10%')
def snipe(g):
    y,h=g.area(g.head('ANTI-SNIPE|BUILT IN'))
    for i,(a,b) in enumerate([('1.5%','MAX PER BUY'),('15 MIN','FROM LAUNCH')]):
        x=.09+i*.42; w=.40; g.card(x,y,w,h); cx,cy,r=x+w/2,y+h*.38,min(.105,h*.24)
        if i==0:
            g.arc(cx,cy,r,.016,0,360,CY); g.dot(cx,cy,.026,CY)
            for k in range(4): a1=math.pi/2*k; g.line([(cx+math.cos(a1)*r*.62,cy+math.sin(a1)*r*.62),(cx+math.cos(a1)*r*1.28,cy+math.sin(a1)*r*1.28)],.014,CY)
        else: g.dot(cx,cy,r*1.1,DK); g.draw(lambda d,k:d.pieslice(((cx-r*1.1)*k,(cy-r*1.1)*k,(cx+r*1.1)*k,(cy+r*1.1)*k),-90,0,fill=255),CY)
        g.t(a,cx,y+h*.74,.036,WH,'c',w*.76,va='m'); g.t(b,cx,y+h*.87,.014,GR,'c',w*.76,F7,'m')
    g.foot('SWITCH IT ON OR OFF')
def split(g):
    y,h=g.area(g.head('SPLIT YOUR|FEES')); g.card(.09,y,.82,h); r=min(h*.40,.24); cx,cy=.13+r+.01,y+h/2
    for i in range(10): g.draw(lambda d,k,i=i:d.pieslice(((cx-r)*k,(cy-r)*k,(cx+r)*k,(cy+r)*k),-90+i*36+2,-90+i*36+34,fill=255),CY if i%2==0 else WH)
    g.dot(cx,cy,r*.50,INK); g.t('10',cx,cy,.048,WH,'c',r*.72,va='m'); x=cx+r+.05; g.t('UP TO|TEN|WALLETS',x,cy,.034,WH,w=.87-x,va='m',lead=1.5); g.foot('ANY WALLETS, ANY SPLIT')
def steps(g):
    y,h=g.area(g.head('LAUNCH A COIN|IN THREE STEPS')); 
    for i,l in enumerate(['NAME IT','PAIR IT','LAUNCH IT']):
        q=(h-.04)/3; yy=y+i*(q+.02); g.card(.09,yy,.82,q); r=q*.31; g.dot(.09+.035+r+.01,yy+q/2,r,CY); g.t(str(i+1),.09+.045+r,yy+q/2,r*.85,INK,'c',va='m'); g.t(l,.09+.09+2*r,yy+q/2,.042,WH,w=.82-.14-2*r,va='m')
    g.foot('ON STARKNET')
def free(g):
    y,h=g.area(g.head('SCHIZODIO HOLDERS|LAUNCH FREE',.06)); g.card(.09,y,.82,h); g.t('0',.5,y+h*.43,h*.46,CY,'c',.6,va='m'); g.t('STRK TO CREATE YOUR COIN',.5,y+h*.85,.02,WH,'c',.70,va='m'); g.foot('HOLD ONE SCHIZODIO NFT')
def first(g):
    y,h=g.area(g.head('BE YOUR|FIRST BUYER')); g.card(.09,y,.82,h); c=y+h*.42; g.dot(.245,c,.092,CY); g.t('YOU',.245,c,.028,INK,'c',.14,va='m')
    for i in range(4): r=.046-.005*i; g.dot(.425+i*.118,c,r,(70,84,87))
    g.t('BUY AT THE STARTING PRICE,|BEFORE ANYONE ELSE',.5,y+h*.82,.018,WH,'c',.70,va='m',lead=1.75); g.foot('OPTIONAL, AT LAUNCH')
def locked(g):
    y,h=g.area(g.head('LIQUIDITY|LOCKED FOREVER')); g.card(.09,y,.82,h); cx=.29; u=min(h*.8,.40); b=y+h/2+u*.42; g.arc(cx,b-u*.56,u*.20,u*.075,180,360,CY); 
    for q in(-1,1): g.line([(cx+q*u*.1625,b-u*.57),(cx+q*u*.1625,b-u*.42)],u*.075,CY)
    g.rr(cx-u*.31,b-u*.48,u*.62,u*.48,u*.08,CY); g.dot(cx,b-u*.27,u*.055,INK); g.line([(cx,b-u*.27),(cx,b-u*.14)],u*.045,INK); g.t('NOBODY|CAN|PULL IT',.50,y+h/2,.042,WH,w=.36,va='m',lead=1.5); g.foot('IN EKUBO FROM THE FIRST BLOCK')
def rules(g):
    top=.09; h=g.h-.165-top; g.card(.09,top,.82,h); g.t('YOUR|COIN.|YOUR|RULES.',.14,top+h/2,.15,WH,w=.72,va='m',lead=1.30); g.foot('THE MELTING FACE LAUNCHER')
def buysell(g):
    y,h=g.area(g.head('TRADE STARKNET|MEMECOINS',.062))
    for i,(l,bg,fg) in enumerate([('BUY',INK,CY),('SELL',WH,INK)]):
        x=.09+i*.42; w=.40; g.card(x,y,w,h,bg); cx,cy,u=x+w/2,y+h*.38,min(.17,h*.36); q=-1 if i==0 else 1
        g.poly([(cx,cy+q*u*.62),(cx-u*.62,cy-q*u*.02),(cx-u*.24,cy-q*u*.02),(cx-u*.24,cy-q*u*.60),(cx+u*.24,cy-q*u*.60),(cx+u*.24,cy-q*u*.02),(cx+u*.62,cy-q*u*.02)],fg); g.t(l,cx,y+h*.82,.046,WH if i==0 else INK,'c',w*.74,va='m')
    g.foot('IN YOUR BROWSER')
def swap(g):
    y,h=g.area(g.head('ANY COIN|TO ANY COIN')); q=(h-.03)/2
    for i,l in enumerate(['YOU PAY','YOU GET']):
        yy=y+i*(q+.03); g.card(.09,yy,.82,q,INK if i==0 else WH); g.t(l,.14,yy+q/2,.040,WH if i==0 else INK,w=.42,va='m'); g.dot(.80,yy+q/2,min(.055,q*.32),CY if i==0 else INK)
    c=y+h/2; g.dot(.5,c,.062,CY); g.dot(.5,c,.050,INK); g.line([(.5,c-.022),(.5,c+.020)],.010,CY); g.line([(.482,c+.004),(.5,c+.022),(.518,c+.004)],.010,CY); g.foot('SWAP ON STARKNET')
def podium(g):
    y,h=g.area(g.head('CLIMB THE|LEADERBOARD'))
    for i,(n,q) in enumerate([('2',.72),('1',1),('3',.52)]):
        w=.26; x=.09+i*.28; b=h*q; g.card(x,y+h-b,w,b,CY if 0 else INK); g.t(n,x+w/2,y+h-b+min(.12,b*.42),.085 if i==1 else .062,CY if i==1 else WH,'c',va='m')
    g.foot('TOP TRADERS: 24H, 7D, 30D')
def whale(g):
    y,h=g.area(g.head('WHALE|ALERTS')); g.card(.09,y,.82,h); r=min(h*.40,.215); g.dot(.86-r,y+h/2,r,CY); g.t('WHALE',.86-r,y+h/2,.034,INK,'c',r*1.5,va='m')
    import random; R=random.Random(4); P=[]
    while len(P)<16:
        a,b,z=R.uniform(.14,.80-2*r),R.uniform(y+.05,y+h-.05),R.uniform(.007,.017)
        if all(math.hypot(a-p,b-q)>z+s+.012 for p,q,s in P): P.append((a,b,z)); g.dot(a,b,z,WH)
    g.foot('SEE BIG TRANSFERS AS THEY LAND')
def follow(g):
    y,h=g.area(g.head('FOLLOW|ANY TRADER')); g.card(.09,y,.82,h); c=y+h/2; u=min(h*.36,.2)
    P=[(.5+math.cos(a)*u*1.65,c+math.sin(a)*u) for a in [math.pi*2*k/6+.52 for k in range(6)]]
    for p in P: g.line([(.5,c),p],.007,(70,84,87))
    for i,p in enumerate(P): g.dot(*p,.030,WH)
    g.dot(.5,c,.078,CY); g.t('YOU',.5,c,.025,INK,'c',.12,va='m'); g.foot('THEIR TRADES IN YOUR FEED')
def thesis(g):
    y,h=g.area(g.head('SAY WHY|YOU BOUGHT')); q=h-.06; g.card(.09,y,.82,q); g.poly([(.17,y+q-.01),(.30,y+q-.01),(.17,y+h)],INK)
    for i,w in enumerate((.68,.60,.40)): g.rr(.155,y+q*(.22+.23*i),w,min(.036,q*.12),.018,CY if i<2 else WH)
    g.foot('POST A THESIS ON ANY COIN')
def pnl(g):
    y,h=g.area(g.head('KNOW|YOUR PNL'))
    for i,l in enumerate(['24H','7D','30D']):
        w=.26; x=.09+i*.28; g.card(x,y,w,h); H=[[.25,.4,.3,.55],[.2,.45,.38,.7],[.3,.5,.75,1]][i]; b=y+h*.68; m=h*.50
        for k,v in enumerate(H): g.rr(x+.032+k*.050,b-m*v,.042,m*v,.007,CY)
        g.t(l,x+w/2,y+h*.84,.034,WH,'c',w*.7,va='m')
    g.foot('SAVE IT OR SHARE IT AS A CARD')
def login(g):
    y,h=g.area(g.head('NINE WAYS|TO LOG IN')); L='GOOGLE DISCORD CARTRIDGE READY BRAMBLE BRAAVOS XVERSE OKX KEPLR'.split(); q=(h-.04)/3
    for i,l in enumerate(L): x=.09+(i%3)*.28; yy=y+(i//3)*(q+.02); on=i in(0,4,8); g.card(x,yy,.26,q,INK if not on else WH); g.t(l,x+.13,yy+q/2,.021,CY if not on else INK,'c',.20,va='m')
    g.foot('YOUR WALLET, YOUR COINS')
def app(g):
    y,h=g.area(g.head('ALL OF IT|IN ONE APP')); L=['LAUNCH','SWAP','MARKETS','TOP TRADERS','WHALE ALERTS','LIVE FEED']; q=(h-.04)/3
    for i,l in enumerate(L): x=.09+(i%2)*.42; yy=y+(i//2)*(q+.02); on=i in(0,3,4); g.card(x,yy,.40,q,INK if on else WH); g.t(l,x+.035,yy+q/2,.028,CY if on else INK,w=.33,va='m')
    g.foot('MADE FOR STARKNET')
def holders(g):
    y,h=g.area(g.head('SEE WHO|HOLDS IT')); g.card(.09,y,.82,h); n=6; q=(h-.08)/n
    for i in range(n): w=.62*(.72**i); yy=y+.04+i*q; g.t(str(i+1),.15,yy+q/2,.020,WH,'c',va='m'); g.rr(.19,yy+q*.18,w,q*.64,min(.014,q*.3),CY)
    g.foot('TOP HOLDERS ON EVERY COIN')
def big(a,z=.2):
    def f(g):
        top=.09; h=g.h-.165-top; g.t(a,.09,top+h/2,z,INK,w=.82,va='m',lead=1.32); g.foot()
    return f
def fees(g):
    y,h=g.area(g.head('LAUNCH IT.|EARN THE FEES.',.062)); q=(h-.05)/2
    g.card(.09,y,.82,q); g.t('EVERY TRADE',.5,y+q/2,.046,WH,'c',.68,va='m'); g.card(.09,y+q+.05,.82,q,WH); g.t('PAYS YOUR WALLET',.5,y+q*1.5+.05,.04,INK,'c',.68,va='m'); c=y+q+.025; g.dot(.5,c,.050,CY); g.line([(.5,c-.022),(.5,c+.020)],.010,INK); g.line([(.482,c+.004),(.5,c+.022),(.518,c+.004)],.010,INK); g.foot('SHARE OF THE TRADING FEE')
ALL=[('launch-three-steps',steps,'tr'),('supply',supply,'tr'),('pair-any-coin',pair,'tr'),('starting-cap',start,'tl'),('trading-fee',fee,'tr'),('anti-snipe',snipe,'tr'),('split-fees',split,'tr'),('earn-the-fees',fees,'tr'),('locked-forever',locked,'tr'),('first-buyer',first,'tr'),('holders-launch-free',free,'tr'),('your-coin-your-rules',rules,'br'),
 ('trade-memecoins',buysell,'tr'),('any-coin-to-any-coin',swap,'tr'),('leaderboard',podium,'tr'),('whale-alerts',whale,'tr'),('follow-traders',follow,'tr'),('thesis',thesis,'tr'),('pnl',pnl,'tr'),('nine-ways-in',login,'tr'),('one-app',app,'tr'),('see-who-holds',holders,'tr'),('make-the-meme',big('MAKE|THE|MEME'),'br'),('melt-the-market',big('LAUNCH|TRADE|MELT'),'br')]
SZ={'square':(2160,2160),'portrait':(2160,2700)}
def job(a):
    i,z,k,o=a; n,f,e=ALL[i]; W,H=SZ[z]; g=G(int(W*k),int(H*k),e)
    try: f(g)
    except Exception as x: return f'BROKE {n} {x!r}'
    g.im.save(f'{o}/MeltingFace-graphic-{i+1:02d}-{n}-{W}x{H}.png',compress_level=6)
if __name__=='__main__':
    o,k,zs=sys.argv[1],float(sys.argv[2]),sys.argv[3].split(','); os.makedirs(o,exist_ok=True); pick=[int(x)-1 for x in sys.argv[4].split(',')] if len(sys.argv)>4 else range(len(ALL))
    with ProcessPoolExecutor(3) as q:
        for r in q.map(job,[(i,z,k,o) for i in pick for z in zs]): r and print(r)
