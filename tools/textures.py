# Authors the 12 tiling surface textures from scratch: colour, and normal + height. No third-party images.
import numpy as np, cv2
from scipy.spatial import cKDTree
N=1024; R=np.random.default_rng(11); yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
f=np.fft.fftfreq(N)*N; K=np.hypot(*np.meshgrid(f,f)).astype(np.float32); K[0,0]=1; FX,FY=np.meshgrid(f,f)
def nz(p,lo=1,hi=1e9,ax=1,ay=1,s=None):
    r=np.random.default_rng(s) if s is not None else R
    k=np.hypot(FX*ax,FY*ay);k[0,0]=1
    x=np.fft.ifft2(np.fft.fft2(r.standard_normal((N,N)))*k**-p*((k>=lo)&(k<=hi))).real; return ((x-x.mean())/x.std()).astype(np.float32)
def u(x,a=.0,b=1.): lo,hi=np.percentile(x,[.5,99.5]); return a+(b-a)*np.clip((x-lo)/(hi-lo),0,1)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def bl(x,s): 
    p=int(s*4)+2; y=cv2.copyMakeBorder(x.astype(np.float32),p,p,p,p,cv2.BORDER_WRAP); return cv2.GaussianBlur(y,(0,0),s)[p:-p,p:-p]
def cells(n,warp=0,seed=0):
    r=np.random.default_rng(seed);p=r.random((n,2))*N;t=cKDTree(p,boxsize=N);X=(xx+warp*nz(2,3,60,s=seed+1))%N;Y=(yy+warp*nz(2,3,60,s=seed+2))%N
    d,i=t.query(np.stack([X,Y],-1).reshape(-1,2),2);d=d.reshape(N,N,2);return d[...,0],d[...,1],i[:,0].reshape(N,N)
def crack(n,w,warp=7,seed=0,keep=.5):
    a,b,_=cells(n,warp,seed); m=ss(-.2,.9,nz(1.8,2,40,s=seed+9)+(keep-.5)*3); return np.exp(-((b-a)/w)**2)*m
def scr(n,seed,L=(40,400),ang=None,w=1,wrap=True):
    r=np.random.default_rng(seed);im=np.zeros((N*2,N*2),np.float32)
    for _ in range(n):
        x,y=r.random(2)*N+N/2;a=(ang if ang is not None else r.random()*np.pi)+r.normal()*.15;l=r.uniform(*L)/2;c=r.uniform(-.004,.004)
        pts=[];
        for t in np.linspace(-1,1,14): pts.append([x+np.cos(a+c*t*l*.3)*t*l,y+np.sin(a+c*t*l*.3)*t*l])
        cv2.polylines(im,[(np.array(pts)*16).astype(np.int32)],False,float(r.uniform(.25,1)),w,cv2.LINE_AA,4)
    o=im[:N,:N]+im[N:,:N]+im[:N,N:]+im[N:,N:]; return np.clip(o,0,1)
def dots(n,rmin,rmax,seed,soft=1.):
    r=np.random.default_rng(seed);im=np.zeros((N,N),np.float32)
    for x,y,q,v in zip(r.random(n)*N,r.random(n)*N,rmin+(rmax-rmin)*r.random(n)**3,r.uniform(.4,1,n)):
        for ox in(-N,0,N):
            for oy in(-N,0,N):
                if -q<x+ox<N+q and -q<y+oy<N+q: cv2.ellipse(im,((x+ox,y+oy),(q*2,q*2*r.uniform(.55,1)),r.uniform(0,180)),float(v),-1,cv2.LINE_AA)
    return bl(im,soft)
out=[]
def put(name,col,h,depth):
    # col: relative colour around 1.0 ; h: height 0..1 ; depth: bump strength in pixels
    h=np.clip(h,0,1).astype(np.float32); g=h*depth
    dx=(np.roll(g,-1,1)-np.roll(g,1,1))*.5; dy=(np.roll(g,-1,0)-np.roll(g,1,0))*.5
    n=np.stack([-dx,-dy,np.ones_like(dx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    # cavity: crevices darker, edges lighter
    cav=np.clip((h-bl(h,6))*1.6+(h-bl(h,22))*.9,-.45,.35)
    c=np.clip(col*(1+cav[...,None]),0,2)
    A=np.clip(c*127.5,0,255).astype(np.uint8); B=np.clip(np.stack([n[...,0]*127.5+127.5,n[...,1]*127.5+127.5,h*255],-1),0,255).astype(np.uint8)
    out.append((name,A,B)); print(name,A.mean((0,1)).round(0),flush=True)
g1=lambda v:np.repeat(v[...,None],3,-1)
def tint(v,t,c): return v*(1-t[...,None])+np.array(c,np.float32)*t[...,None]
# 0 painted plaster: roller stipple, trowel waves, hairlines, grime dots
st=u(nz(.6,40,260));wv=u(nz(2,2,14));hc=crack(16,1.7,14,1,.55);pit=dots(500,1,5,3)
h=.62+.16*(st-.5)+.22*(wv-.5)-.5*hc-.35*pit; c=g1(.97+.10*(wv-.5)+.10*(st-.5)); c=tint(c,.75*bl(hc,1.2),[.34,.30,.27]);c=tint(c,.55*pit,[.45,.40,.36]);c=tint(c,.35*ss(.55,.95,u(nz(1.7,3,60))),[.72,.64,.54]);put('plaster',c,h,9)
# 1 carpet: tufted loops in rows, tile seams every half metre, lint
P=64;row=np.floor(yy/(N/128));ox=(row%2)*4;px=((xx+ox)%8)/8-.5;py=(yy%8)/8-.5;cid=(np.floor((xx+ox)/8)%128+row*131).astype(int);j=np.random.default_rng(5).random(128*131+400)[cid%(128*131)]
lp=np.clip(1-(px**2*3.4+py**2*3.4)*(1+.6*j),0,1)**.8;seam=np.exp(-(np.minimum(xx%512,512-xx%512)/2.2)**2)+np.exp(-(np.minimum(yy%512,512-yy%512)/2.2)**2);sd=((xx//512+yy//512)%2)
h=.25+.62*lp*(.7+.3*j)+.08*nz(.4,100)-.45*np.clip(seam,0,1);wr=u(nz(1.8,2,30));c=g1((.80+.38*j)*(.66+.5*lp))*np.array([1.02,1,.97]);c=c*(.95+.08*sd)[...,None];c=tint(c,.35*ss(.5,.95,wr),[.62,.55,.47]);lint=scr(420,8,(6,40));c=tint(c,.55*lint,[1.5,1.45,1.35]);put('carpet',c,h+.12*lint,7)
# 2 concrete: board marks, aggregate, pits, cracks
ag=dots(5200,1.5,9,12,.7);pit=dots(900,1.5,11,13,.9);cr=crack(9,3.2,22,20,.7);cr2=crack(60,1.5,9,21,.35);md=u(nz(1.5,2,120));fn=nz(.35,60)
h=.6+.22*(md-.5)+.07*fn+.10*ag-.55*pit-.75*cr-.4*cr2;c=g1(.86+.34*md+.05*fn+.12*(ag-.3));c=tint(c,.8*np.clip(cr+cr2*.7,0,1),[.26,.24,.22]);c=tint(c,.5*pit,[.42,.40,.37]);c=tint(c,.3*ss(.6,.95,u(nz(1.9,2,30))),[.62,.50,.38]);put('concrete',c,h,14)
# 3 painted metal: dents, scratches down to steel, chipped edges
sc=np.maximum(scr(260,31,(30,500)),scr(500,32,(8,60)));ch=ss(.62,.68,u(nz(1.3,5,200)))*ss(.5,.7,u(nz(1.8,2,20)));dn=u(nz(2.2,3,16))
h=.6+.3*(dn-.5)+.02*nz(.3,80)-.18*sc-.22*ch;c=g1(.96+.08*nz(1.6,2,40)*.3);c=tint(c,.6*sc,[1.75,1.7,1.6]);c=tint(c,.9*ch,[.62,.36,.22]);put('metal',c,h,10)
# 4 rust: flaking layers and runs
fl=np.floor(u(nz(1.55,3,300))*5)/5;fg=u(nz(.8,20));rn=u(nz(1.4,3,200,1,.12))
h=.3+.5*fl+.2*fg;c=np.stack([1.15+.5*(fl-.4)+.3*(fg-.5),.84+.55*(fl-.4)+.2*(fg-.5),.66+.5*(fl-.4)],-1);c=c*(.7+.5*rn)[...,None];c=tint(c,.45*ss(.62,.9,u(nz(1.7,2,60))),[.45,.32,.28]);put('rust',c,h,11)
# 5 brick: 4 x 13 running bond, chipped arrises, soft mortar
ny,nx=14,4;bh,bw=N/ny,N/nx;wx=xx+3*nz(1.8,4,60,s=50);wy=yy+2.5*nz(1.8,4,60,s=51);r_=np.floor((wy%N)/bh);bx=((wx+(r_%2)*bw/2)%N);ci=np.floor(bx/bw)+r_*nx;fx=bx%bw;fy=(wy%N)%bh;e=np.minimum(np.minimum(fx,bw-fx),np.minimum(fy,bh-fy));e=e+3*nz(1.2,20,200)
br=ss(5,12,e);rr=np.random.default_rng(52).random(400)[ci.astype(int)%400];rr2=np.random.default_rng(53).random(400)[ci.astype(int)%400];fg=nz(.7,20)
chip=ss(.66,.7,u(nz(1.4,5,120)))*br;h=.22+.05*fg*(1-br)+br*(.55+.12*(rr-.5))+.05*fg-.28*chip;c=np.stack([.78+.6*rr,.76+.5*rr*rr2+.12,.74+.45*rr2],-1)*(1+.10*fg)[...,None];c=tint(c,1-br,[1.05,1.45,1.6]);c=tint(c,.5*chip,[1.35,1.2,1.1]);c=tint(c,.45*ss(.55,.95,u(nz(1.8,2,20))),[.42,.40,.42]);put('brick',c,h,18)
# 6 tile: 4 x 4, crazed glaze, missing corners
T=N/4;tx,ty=xx%T,yy%T;e=np.minimum(np.minimum(tx,T-tx),np.minimum(ty,T-ty));ti=(xx//T+yy//T*4).astype(int);rt=np.random.default_rng(61).random(16)[ti];g=ss(3,9,e);cz=crack(420,.9,4,62,.2)*g;big=crack(7,2.4,14,63,.75)
sp=ss(.0,.14,u(nz(1.6,3,60))-.86+.25*(1-ss(0,40,e)));h=.3+.5*g+.08*(rt-.5)-.12*cz-.6*big*g-.5*sp;c=g1(.96+.16*(rt-.5)+.03*nz(1.5,3,60));c=tint(c,1-g,[.34,.32,.30]);c=tint(c,.5*cz,[.5,.46,.42]);c=tint(c,.85*big,[.25,.23,.21]);c=tint(c,.9*sp,[.55,.50,.46]);put('tile',c,h,12)
# 7 laminate desk: fine grain, mug rings, knife scratches
gr=u(nz(1.1,4,300,1,.05));sc=scr(170,71,(30,420));ring=np.zeros((N,N),np.float32);q=np.random.default_rng(72)
for _ in range(9): cv2.circle(ring,tuple(int(v) for v in q.random(2)*(N-160)+80),int(q.uniform(38,52)),float(q.uniform(.4,1)),3,cv2.LINE_AA)
ring=bl(ring,1.2)*ss(.3,.7,u(nz(1.6,3,60)));h=.6+.05*(gr-.5)-.2*sc;c=g1(.95+.10*(gr-.5));c=tint(c,.4*sc,[.5,.44,.38]);c=tint(c,.6*ring,[.52,.38,.26]);c=tint(c,.5*ss(.6,.95,u(nz(1.7,2,60))),[.68,.60,.50]);put('laminate',c,h,5)
# 8 woven fabric
w=8.;a_=np.abs(np.sin(np.pi*xx/w));b_=np.abs(np.sin(np.pi*yy/w));ov=((xx//w+yy//w)%2);h=.25+.6*np.where(ov>0,a_**.6*(.55+.45*b_),b_**.6*(.55+.45*a_))+.03*nz(.4,60);fz=scr(900,81,(5,24));c=g1(.62+.55*h+.05*nz(1.6,3,80));c=tint(c,.25*fz,[1.5,1.5,1.5]);c=tint(c,.4*ss(.55,.95,u(nz(1.7,2,40))),[.8,.72,.6]);put('fabric',c,h,6)
# 9 cardboard / paper / wood board fibre
fb=u(nz(1.0,3,400,1,.07));co=.5+.5*np.sin(xx/N*2*np.pi*96);tr=ss(.70,.73,u(nz(1.5,3,90)));cr=scr(16,91,(300,900));h=.5+.10*(co-.5)*(1-tr)+.16*(fb-.5)-.22*tr-.3*cr;c=g1(.88+.26*fb+.05*co);c=tint(c,.6*tr,[1.25,1.2,1.12]);c=tint(c,.4*cr,[.6,.55,.5]);c=tint(c,.45*ss(.55,.95,u(nz(1.7,2,40))),[.55,.46,.38]);put('card',c,h,7)
# 10 ash, gravel and rubble dust
d1,d2,i1=cells(2600,3,101);rk=np.random.default_rng(102).random(2600)[i1];st=ss(1,9,d2-d1)*(rk>.45);h=.3+.55*st*(.4+.6*rk)*np.clip(1-d1/26,0.2,1)+.05*nz(.6,20);c=g1(.7+.6*rk*st+.12*nz(1.2,3,200)*.4);c=tint(c,1-st,[.62,.55,.48]);put('gravel',c,h,16)
# 11 heavy cloth and webbing for kit: ripstop grid with folds
fo=u(nz(2.1,3,20));gd=np.maximum(np.exp(-(((xx%32)-16)/1.6)**2),np.exp(-(((yy%32)-16)/1.6)**2));tw=.5+.5*np.sin((xx+yy)*np.pi/4);h=.3+.45*fo+.12*gd+.08*tw;c=g1(.80+.3*fo+.08*gd+.05*tw);put('cloth',c,h,10)
import sys
for sz,tag in((1024,'hi'),(512,'lo')):
    for k,nm,q in((1,'col',90),(2,'nor',92)):
        for part in(0,1):
            im=np.concatenate([o[k] if sz==1024 else cv2.resize(o[k],(sz,sz),interpolation=cv2.INTER_AREA) for o in out[part*6:part*6+6]],0)
            cv2.imwrite(f'../public/tex_{nm}{part}_{tag}.webp',cv2.cvtColor(im,cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
sh=np.concatenate([np.concatenate([cv2.resize(o[1],(320,320)) for o in out[i:i+6]],1) for i in(0,6)]+[np.concatenate([cv2.resize(o[2],(320,320)) for o in out[i:i+6]],1) for i in(0,6)],0)
cv2.imwrite('/home/claude/concept/shots/tex.jpg',cv2.cvtColor(sh,cv2.COLOR_RGB2BGR))
