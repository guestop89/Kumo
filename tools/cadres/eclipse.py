# Cadre Éclipse : nuages et éclipse peints, éclairés depuis le soleil. Photos dans src/ : voir credits.txt.
from paint import *
import paint as P
from frames import warm,ckey,BOX_C,BOX_B
from pasteques import fbm
SX,SY,RD=202.,58.,36.
def cut2(n,key,box):
    i=load(n); x0,y0,x1,y1=box; i=i[y0:y1,x0:x1]; a=key(i); m=(a>.5).astype(np.uint8); _,lab,st,_=cv2.connectedComponentsWithStats(m); k=cv2.dilate((lab==1+np.argmax(st[1:,4])).astype(np.uint8),np.ones((5,5)))
    a=cv2.GaussianBlur(a*k,(0,0),1.1); h,w=a.shape; y,x=np.mgrid[0:h,0:w].astype(np.float32); nz=(fbm(x/w*2,y/h*2,5)-.5)*.22
    a=a*step(x/w-nz,.0,.14)*step(1-x/w-nz,.0,.14)*step(1-y/h-nz,.02,.40)
    p=kuwahara(cv2.GaussianBlur(i,(0,0),1.),6)*.45+cv2.GaussianBlur(i,(0,0),1.5)*.55; l=lum(p); d=l-cv2.GaussianBlur(l,(0,0),26); l=norm(l,a,2,99); l=np.clip(l+d*1.5,0,1)
    return l.astype(np.float32),a.astype(np.float32)
CL={'A':cut2('cumulus',warm,BOX_C),'B':cut2('cb',ckey,BOX_B)}
DARK=[(0,'#070305'),(.3,'#170a0c'),(.6,'#34171a'),(.85,'#5e2b24'),(1,'#7a3524')]
GOLD=[(0,'#240807'),(.25,'#64190c'),(.5,'#b8420f'),(.72,'#ee7d1c'),(.9,'#ffb544'),(1,'#ffe09a')]
def clouds(dst,items,sx=SX,sy=SY,reach=104.,fade=None,gain=1.):
    X,Y=P.X,P.Y; D=np.hypot(X-sx,(Y-sy)*1.05)+1e-3; ux,uy=(sx-X)/D,(sy-Y)/D; L=np.clip(np.exp(-(D/reach)**1.9)*1.12,0,1)*gain; gy,gx=np.mgrid[0:dst.shape[0],0:dst.shape[1]].astype(np.float32)
    for k,cx,cy,w,fl,an in items:
        l,a=CL[k]; t=np.zeros_like(dst); place(t,np.dstack([l,l,l,a]),cx,cy,w,an,bool(fl)); A=t[...,3]; l=np.where(A>1e-3,t[...,0]/np.maximum(A,1e-3),0)
        if fade is not None: A=A*fade
        n=2.2*P.S; toward=cv2.remap(t[...,3],gx+ux.astype(np.float32)*n,gy+uy.astype(np.float32)*n,cv2.INTER_LINEAR); rim=np.clip(A-toward,0,1)
        n*=2.8; toward=cv2.remap(cv2.GaussianBlur(t[...,3],(0,0),3),gx+ux.astype(np.float32)*n,gy+uy.astype(np.float32)*n,cv2.INTER_LINEAR); wide=np.clip(A-toward,0,1)
        Lq=np.clip(L*(.62+.6*l)+wide*L*.6,0,1)[...,None]; c=ramp(l*.95,DARK)*(1-Lq)+ramp(np.clip(l*.8+L*.22+wide*L*.45,0,1),GOLD)*Lq
        rr=np.clip(rim*(.22+1.5*L),0,1)[...,None]; c=c*(1-rr)+hexc('#ffd98a')*rr
        m=cv2.GaussianBlur(np.roll(A,int(2.2*P.S),0),(0,0),3.2*P.S)*.5; over(dst,np.dstack([hexc('#070203')[None,None]*m[...,None],m]).astype(np.float32)); over(dst,np.dstack([c*A[...,None],A]).astype(np.float32))
def add(dst,col,a): over(dst,np.dstack([col*a[...,None],a]).astype(np.float32))
def corona():
    # photo de l'éclipse du 12 août 2026 (Luc Viatour) : fond bleu retiré, filaments renforcés, dorés
    i=load('eclipse2026'); g=(i[:,:,1]*255).astype(np.uint8); m=((g<16)).astype(np.uint8); m[:,:480]=0; m[:,1040:]=0
    _,lab,st,ce=cv2.connectedComponentsWithStats(m); k=1+np.argmax(st[1:,4]); x,y,w,h=st[k][:4]; cx,cy=x+w/2,y+h/2; print('disque',cx,cy,w,h)
    R0=140.; M=np.float32([[R0*2/w,0,372-cx*R0*2/w],[0,R0*2/h,372-cy*R0*2/h]]); i=cv2.warpAffine(i,M,(744,744),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    yy,xx=np.mgrid[0:744,0:744].astype(np.float32); r=np.hypot(xx-372,yy-372); l=lum(i); bg=.085+.0*r; v=np.clip((l-bg-.035)/.70,0,1)
    # filtre radial (comme pour les photos scientifiques de couronne) : chaque cercle ramené à sa moyenne et à son contraste
    ri=np.clip(r,0,520).astype(int); cnt=np.bincount(ri.ravel(),minlength=521)+1e-3; me=np.bincount(ri.ravel(),l.ravel(),521)/cnt; sd=np.sqrt(np.maximum(np.bincount(ri.ravel(),(l**2).ravel(),521)/cnt-me**2,0))
    sm=lambda z:np.convolve(np.pad(z,6,mode='edge'),np.ones(13)/13,'valid'); me,sd=sm(me),sm(sd)+.006; n=((l-me[ri])/sd[ri]).astype(np.float32); n=np.clip(n+(n-cv2.GaussianBlur(n,(0,0),5))*1.1,-2,2.6)
    q0=np.clip((r-R0)/R0,0,3); v=np.clip(np.exp(-q0/.62)*np.clip(.40+.30*n,0,1.3)+np.exp(-q0/.10)*.34,0,1).astype(np.float32)
    out=r>R0-1; q=np.clip((r-R0)/R0,0,3); a=np.clip(v*1.7,0,1)*(1-step(r,250,368))*out
    heat=np.clip(v*1.12+.08*np.exp(-q/.06),0,1); c=ramp(heat,[(0,'#8a1606'),(.2,'#c8380c'),(.42,'#f47b1c'),(.64,'#ffb443'),(.84,'#ffe098'),(1,'#fffbea')])
    c=c*.86+np.clip(i*1.5,0,1)*np.float32([.55,.85,1.05])*.2
    p=np.clip((i[...,2]-i[...,1]*1.5)*3.2,0,1)*(r<R0+26)*out; p=cv2.GaussianBlur(p,(0,0),1.1); c=c*(1-p[...,None])+hexc('#ff3d4e')*p[...,None]; a=np.maximum(a,np.clip(p*1.2,0,1)); a=np.maximum(a,np.exp(-q/.028)*out)
    return np.dstack([np.clip(c,0,1),a]).astype(np.float32)
COR=corona()
def sun(dst,cx,cy,rd,ext=1.,hollow=False):
    X,Y=P.X,P.Y; r=np.hypot(X-cx,Y-cy); w=744/140*rd; place(dst,COR,cx,cy,w)
    if not hollow:
        n=fbm(X/34+3,Y/34+3,35); q=np.clip(r/rd,0,1); base=ramp(np.clip((n-.42)*.42+.42*q**7,0,1),[(0,'#040203'),(.5,'#1c0a0c'),(1,'#6a2a12')]); add(dst,base,aa_(r-rd))
    add(dst,hexc('#fff6d6')[None,None],np.exp(-((r-rd-.25)/.62)**2)*.85); add(dst,hexc('#ffb648')[None,None],np.exp(-((r-rd)/2.6)**2)*.38*(r>rd-3))
aa_=lambda d:np.clip(.5-d*P.S/2,0,1)
def flare(dst,x,y,s,op=1.):
    X,Y=P.X-x,P.Y-y; z=np.hypot(X,Y); f=np.exp(-(z/(2.6*s))**2)+.5*np.exp(-z/(5.5*s))+.95*np.exp(-np.abs(X)/(11*s)-np.abs(Y)*1.25/s)+.95*np.exp(-np.abs(Y)/(11*s)-np.abs(X)*1.25/s)
    a45=np.exp(-np.abs(X+Y)/(7*s)-np.abs(X-Y)*1.5/s)+np.exp(-np.abs(X-Y)/(7*s)-np.abs(X+Y)*1.5/s); add(dst,hexc('#fffbea')[None,None],np.clip((f+.35*a45)*op,0,1))
def sparks(dst,seed,n,box,hole=None):
    g=np.random.default_rng(seed); x0,y0,x1,y1=box
    for i in range(n):
        x,y=g.uniform(x0,x1),g.uniform(y0,y1)
        if hole and np.hypot(x-hole[0],y-hole[1])<hole[2]: continue
        s=g.choice([.35,.5,.8],p=[.5,.35,.15]); an=g.normal(-1.3,.5); dx,dy=P.X-x,P.Y-y; u=dx*np.cos(an)+dy*np.sin(an); v=-dx*np.sin(an)+dy*np.cos(an)
        add(dst,hexc('#ffd48a')[None,None],np.exp(-(v/s)**2-(u/(s*2.6))**2)); add(dst,hexc('#ff6a1c')[None,None],np.exp(-(np.hypot(u*.6,v)/(s*3.4))**2)*.35)
if __name__=='__main__':
    b=blank(); glow(b,SX,SY+8,200,104,'#8c1608',.75); glow(b,SX,SY,120,92,'#ff5a14',.6)
    t=np.arctan2(Y-SY,X-SX)/np.pi+1; r=np.hypot(X-SX,Y-SY); ray=step(fbm(t*9,r*0+2,41,4,5),.46,.78)*np.exp(-r/70)*(r>RD)*.34; add(b,hexc('#ffb45a')[None,None],ray)
    clouds(b,[('A',50,84,150,0,0),('A',352,86,146,1,0),('B',112,86,96,0,0),('B',296,88,92,1,0)],reach=92)
    sun(b,SX,SY,RD); flare(b,SX+25.5,SY-25.5,1.); sparks(b,6,34,(70,14,334,96),(SX,SY,RD+4))
    b*=(step(np.minimum(Y,np.minimum(X,404-X)),0,11)*(1-step(Y,150,176)))[...,None]; save(b,'eclipse-back')
    f=blank(); e=np.minimum(X,404-X); bump=5+4*np.sin(Y/6.3+X/90)+2.5*np.sin(Y/2.9+1.3)+3*step(np.abs(Y-112),14,30); edge=step(e,bump-1.6,bump+4)
    fd=np.maximum(1-step(Y,116,150),(1-step(Y,150,232))*np.maximum(1-step(X,22,52),step(X,352,382)))*edge
    clouds(f,[('A',14,208,58,1,0),('A',392,204,58,0,0),('B',20,184,74,0,0),('B',385,180,74,1,0),('A',12,162,84,0,0),('A',393,160,84,1,0)],fade=fd,reach=130)
    clouds(f,[('B',36,116,132,0,0),('B',370,117,132,1,0),('A',92,114,146,1,0),('A',314,116,140,0,0),('B',146,116,112,0,0),('B',258,117,112,1,0),('A',202,121,126,0,0),('B',98,128,104,1,0),('B',308,129,104,0,0),('B',176,130,84,1,0),('B',232,131,84,0,0),('A',26,132,92,0,0),('A',380,132,92,1,0)],fade=fd)
    # voile de brume dorée devant le bas du disque
    v=step(fbm(X/70+2,Y/26+3,51,5,4),.42,.8)*np.exp(-((Y-92)/9)**2)*np.exp(-((X-SX)/70)**2)*.5; add(f,hexc('#ffb562')[None,None],v); sparks(f,9,20,(40,84,364,128)); save(f,'eclipse-front')
    old=(P.W,P.H,P.X,P.Y,P.S); P.S=3.; N=480; P.Y,P.X=np.mgrid[0:N,0:N].astype(np.float32)/3; q=np.zeros((N,N,4),np.float32)
    sun(q,80,92,46.,1.,True); R=np.hypot(P.X-80,P.Y-92); q*=(step(R,43,44.4)*(1-step(R,54,76)))[...,None]
    clouds(q,[('A',44,124,50,0,0),('B',66,137,50,0,0),('B',40,136,38,1,0)],80,92,60.,gain=.95); flare(q,80+32.6,92-32.6,.75); sparks(q,3,20,(24,36,136,134),(80,92,48)); P.save(q,'eclipse-avatar'); P.W,P.H,P.X,P.Y,P.S=old
    q=np.full((H,W,3),(26,20,20),np.float32)
    def put(s):
        z=cv2.imread(f'out/eclipse-{s}.png',-1).astype(np.float32); al=z[...,3:]/255; q[:]=q*(1-al)+z[...,:3]*al
    put('back'); cv2.rectangle(q,(int(28*S),int(110*S)),(int(376*S),H),(40,90,200),-1); cv2.rectangle(q,(int(31*S),int(113*S)),(int(373*S),H),(24,14,70),-1); put('front')
    w=np.full((400,W,3),(24,14,60),np.float32); z=cv2.resize(cv2.imread('out/eclipse-avatar.png',-1),(400,400),interpolation=cv2.INTER_AREA).astype(np.float32); cv2.circle(w,(200,230),108,(120,90,190),-1); o=w[:400,:400]; o[:]=o*(1-z[...,3:]/255)+z[...,:3]*z[...,3:]/255
    cv2.imwrite('out/ep.jpg',np.vstack([q,w]).astype(np.uint8))
