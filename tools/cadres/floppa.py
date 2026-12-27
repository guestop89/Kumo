# Photos à placer dans src/ : voir dist/assets/cadres/credits.txt.
# Cadre Floppa : photo « Gregory and watermelon » (Prozhony, CC BY-SA 4.0) détourée puis peinte. src/floppa.jpg
from paint import *
import paint as P
from pasteques import melon,half,wedge,leaf,line,curl
from frames import cloud,warm,ckey,BOX_C,BOX_B,bank,bankset,badge,lay
OX,OY=235,40
I=cv2.imread('src/floppa.jpg')[OY:720,OX:1215]
pts=lambda l:np.array([[x-OX,y-OY] for x,y in l],np.int32)
BODY=pts([(256,277),(330,280),(400,290),(470,302),(540,292),(600,290),(638,292),(660,272),(690,255),(728,234),(722,215),(716,150),(712,98),(738,90),(770,125),(800,165),(818,192),(845,193),(880,194),(930,203),(960,180),(1000,152),(1046,128),(1050,150),(1035,185),(1015,220),(997,235),(998,252),(982,265),(985,310),(980,350),(968,385),(940,420),(928,440),(938,470),(942,510),(942,550),(955,578),(978,595),(975,620),(955,655),(925,672),(880,676),(830,674),(803,668),(790,680),(740,684),(680,682),(625,682),(600,695),(520,697),(430,692),(370,690),(320,685),(256,672)])
MELON=pts([(989,560),(992,510),(1010,475),(1040,450),(1080,441),(1125,447),(1160,470),(1183,510),(1187,550),(1178,592),(1155,625),(1120,645),(1080,649),(1040,640),(1010,618),(995,590)])
def matte(poly,band=9):
    m=np.zeros(I.shape[:2],np.uint8); cv2.fillPoly(m,[poly],1); k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*band+1,2*band+1))
    g=np.full(m.shape,cv2.GC_BGD,np.uint8); g[cv2.dilate(m,k)>0]=cv2.GC_PR_BGD; g[m>0]=cv2.GC_PR_FGD; g[cv2.erode(m,k)>0]=cv2.GC_FGD
    cv2.grabCut(I,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    f=((g==1)|(g==3)).astype(np.uint8); s=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)); f=((f+m+(cv2.GaussianBlur(m.astype(np.float32),(0,0),4)>.5))>=2).astype(np.uint8)
    f=cv2.morphologyEx(cv2.morphologyEx(f,cv2.MORPH_OPEN,s),cv2.MORPH_CLOSE,s); f=cv2.erode(f,np.ones((3,3)))
    return step(cv2.GaussianBlur(f.astype(np.float32),(0,0),1.6),.3,.75)
def painted(a,r,face=None):
    i=I.astype(np.float32)/255; p=cv2.GaussianBlur(kuwahara(kuwahara(cv2.GaussianBlur(i,(0,0),1.2),r+3),r),(0,0),1.1); d=i-cv2.GaussianBlur(i,(0,0),2.2)
    k=.12
    if face:   # le regard garde ses détails, le pelage reste en touches de peinture
        yy,xx=np.mgrid[0:i.shape[0],0:i.shape[1]]; k=np.zeros(i.shape[:2],np.float32)+.12
        for x,y,rx,ry,v in face: k=np.maximum(k,v*np.exp(-(((xx-x+OX)/rx)**2+((yy-y+OY)/ry)**2)**2))
        k=k[...,None]; p=p*(1-k*.8)+(cv2.GaussianBlur(kuwahara(i,3),(0,0),.7))*k*.8
    p=p+d*k; l=lum(p)[...,None]; p=l+(p-l)*1.2; p=np.clip(p*1.16,0,1)**.86
    p=p*np.float32([.97,1.,1.03])*(1-0)
    e=np.clip(a-cv2.GaussianBlur(np.roll(a,(4,2),(0,1)),(0,0),2.4),0,1)[...,None]; p=p+(np.float32([.78,.92,1.])-p)*np.clip(e*1.1,0,.55)   # lumière de bord
    q=np.clip(a-cv2.GaussianBlur(np.roll(a,(-3,-1),(0,1)),(0,0),2),0,1)[...,None]; return np.clip(p*(1-q*.45),0,1)
def tuft(img,base,tip,n,width,seed,curl):
    # pinceau noir au bout de l'oreille : mèches effilées, dessinées en 4x
    g=np.random.default_rng(seed); K=4; h,w=img.shape[:2]; m=np.zeros((h*K,w*K),np.uint8); b=np.array(base,float); t=np.array(tip,float)
    ax=t-b; no=np.array([-ax[1],ax[0]])/np.hypot(*ax)
    for k in range(n):
        s=(k/(n-1)-.5)*2; L=g.uniform(.62,1.05); p0=b+no*s*width*.55-ax*.10; p2=b+ax*L+no*(s*width*1.15+curl*L*L)+g.normal(0,2,2); p1=b+ax*L*.5+no*(s*width*.8-curl*.35)
        for u in np.linspace(0,1,60):
            q=(1-u)**2*p0+2*u*(1-u)*p1+u*u*p2; cv2.circle(m,tuple(int(v*K*16) for v in q),int(max(.35,(1-u)**.7*1.5)*K*16),255,-1,cv2.LINE_AA,4)
    m=cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255; c=np.dstack([hexc('#1b1518')[None,None]*np.ones((h,w,1),np.float32),m])
    o=img.copy(); A=m[...,None]; al=o[...,3:]; na=A+al*(1-A); o[...,:3]=np.where(na>1e-4,(c[...,:3]*A+o[...,:3]*al*(1-A))/np.maximum(na,1e-4),0); o[...,3:]=na; return o
a=matte(BODY)
# la photo coupe l'arrière du corps : on l'arrondit en croupe
yy_,xx_=np.mgrid[0:I.shape[0],0:I.shape[1]].astype(np.float32); X0,RX=190.,166.
up=np.hypot((xx_-X0)/RX,(yy_-425)/178.); dn=np.hypot((xx_-X0)/RX,(yy_-505)/150.); mid=np.abs(xx_-X0)/RX
rd=np.where(yy_<425,up,np.where(yy_>505,dn,mid)); a*=np.where(xx_<X0,1-step(rd,.985,1.0),1)
FL=np.dstack([painted(a,6,[(808,272,40,28,.95),(934,287,38,28,.95),(870,370,42,34,.8),(860,405,75,30,.6)]),a]).astype(np.float32)
EAR0=FL.copy()
FL=tuft(FL,(724-OX,94-OY),(640-OX,84-OY),26,9,2,-20); FL=tuft(FL,(1046-OX,136-OY),(1128-OX,150-OY),26,9,5,18)
ma=matte(MELON,5); ME=np.dstack([painted(ma,4),ma]).astype(np.float32)[380:630,740:965]
if __name__=='__main__':
    M=[melon(1),melon(5,200,160,.9,.5),melon(8,170,170,-.3,-.4,8),melon(12,180,168,1.1,-.7),melon(15,185,165,.2,.9)]; H1,H2,H3=half(3),half(9,235,[(.02,.0,52),(.42,-.04,46)]),half(21); W1,W2=wedge(4),wedge(6,300,.46,True); LF=[leaf(2),leaf(7),leaf(11)]
    def drop(d,items,op=.42,dy=3.2,bl=3.):
        # chaque objet pose une ombre douce sur ceux qui sont derrière
        for it in items:
            t=blank(); place(t,*it); m=cv2.GaussianBlur(np.roll(t[...,3],int(dy*S),0),(0,0),bl*S)*op; over(d,np.dstack([hexc('#0c1a12')[None,None]*m[...,None],m]).astype(np.float32)); over(d,t)
    b=blank(); glow(b,204,66,196,94,'#ff9a6a',.62)
    line(b,[(8,96),(26,66),(52,46),(84,44),(112,58)],2.6,1.); line(b,[(398,96),(380,64),(350,46),(322,48),(300,62)],2.6,1.); line(b,curl(116,52,7),1.1,.5); line(b,curl(292,54,7,2.2,-1),1.1,.5)
    drop(b,[(LF[0],24,64,38,28),(LF[1],70,42,34,-14),(LF[2],382,62,38,-30),(LF[0],336,42,34,18,True),(M[1],50,88,84,-6),(M[0],350,88,80,8),(M[2],98,102,48,0),(M[3],306,104,50,10),(LF[2],100,64,24,40)]); save(b,'cloudcat-back')
    f=blank()
    for sd in (0,1):
        X0=lambda v:v if sd==0 else 404-v
        line(f,[(X0(20),128),(X0(13),152),(X0(23),176),(X0(12),200),(X0(19),222),(X0(15),236)],2.8,.8); line(f,curl(X0(19),160,6,2.2,-1 if sd else 1),1.,.45); line(f,curl(X0(17),208,5,2.2,1 if sd else -1),.9,.4)
        drop(f,[(LF[sd],X0(15),160,26,(38 if sd==0 else -38)),(LF[1-sd],X0(23),190,24,(-52 if sd==0 else 52)),(M[2+sd],X0(14),181,21,0,bool(sd)),(LF[2],X0(13),212,19,(30 if sd==0 else -30)),(M[4],X0(19),227,13,0,bool(sd))],.35,2.,2.)
    drop(f,[(FL,200,56,162)],.5)
    drop(f,[(M[3],126,122,46,0),(M[0],217,123,45,-8),(M[2],322,120,47,14),(H3,171,120,64,-5),(W1,250,121,38,6),(H1,285,121,60,7,True),(H1,66,114,70,5),(M[4],26,121,46,8),(W2,99,123,36,-12),(H2,353,115,68,-6),(M[1],378,124,43,-10),(LF[1],143,107,20,-30),(LF[0],303,107,21,35),(LF[2],41,130,20,140),(LF[0],372,134,20,-150),(LF[1],232,136,17,170),(LF[2],234,109,19,12)])
    save(f,'cloudcat-front')
    # anneau de fourrure avec les oreilles du caracal
    ear=EAR0[88-OY:246-OY,700-OX:826-OX].copy(); m=np.zeros(ear.shape[:2],np.uint8); cv2.fillPoly(m,[np.array([[10,8],[40,0],[72,36],[104,76],[120,106],[104,124],[72,144],[40,152],[24,140],[18,100]],np.int32)],1); ear[...,3]*=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.5)
    pad=np.zeros((ear.shape[0]+90,ear.shape[1]+120,4),np.float32); pad[86:86+ear.shape[0],74:74+ear.shape[1]]=ear; pad=tuft(pad,(74+22,86+10),(74-22,86-58),30,11,4,-24)
    def fur(q,r,X,Y,seed,rad,n,ln,cols,top=None):
        g=np.random.default_rng(seed); K=3; n0=q.shape[0]; lay_=np.zeros((n0*K,n0*K,4),np.uint8)
        for k in range(n):
            t=g.uniform(0,2*np.pi); 
            if top and not top(t): continue
            R=rad+g.normal(0,1.); L=ln*g.uniform(.6,1.25); lean=g.normal(.55,.2); c=cols[g.integers(len(cols))]; col=tuple(int(v*255) for v in hexc(c))+(255,)
            p0=np.array([80+np.cos(t)*R,92+np.sin(t)*R]); d=np.array([np.cos(t+lean),np.sin(t+lean)]); no=np.array([-d[1],d[0]]); w=g.uniform(.45,.8)
            poly=np.array([p0-no*w,p0+d*L*.55-no*w*.6,p0+d*L,p0+d*L*.55+no*w*.6,p0+no*w])*3*K; cv2.fillPoly(lay_,[np.round(poly*16).astype(np.int32)],col,cv2.LINE_AA,4)
        z=cv2.resize(lay_,(n0,n0),interpolation=cv2.INTER_AREA).astype(np.float32)/255; over(q,z)
    def ra(q,r,X,Y):
        place(q,pad,25,4,60,-12); place(q,pad,95,4,60,12,True)
        tan=['#8a5a34','#a87042','#c48a54','#d6a26a']; light=['#d9ab76','#e8c598','#f3dcb8','#c89560']; cream=['#f6e6cc','#fff6e6','#ecd2ab']
        lay(q,hexc('#b07b4a')[None,None]*np.ones_like(r)[...,None],(1-step(np.abs(r-47),3,4)))
        fur(q,r,X,Y,1,48.2,1700,5.8,tan); fur(q,r,X,Y,2,46.6,1700,4.8,light); fur(q,r,X,Y,3,44.8,1300,3.6,cream)
        q*=step(r,42.6,43.8)[...,None]
        t=np.zeros_like(q); place(t,LF[0],15,84,22,-60); place(t,LF[2],42,108,20,160); place(t,W1,24,98,29,-24); m=cv2.GaussianBlur(np.roll(t[...,3],5,0),(0,0),4)*.4; over(q,np.dstack([hexc('#1a120c')[None,None]*m[...,None],m]).astype(np.float32)); over(q,t)
    old=(P.W,P.H,P.X,P.Y,P.S); P.S=3.; N=480; P.Y,P.X=np.mgrid[0:N,0:N].astype(np.float32)/3; q=np.zeros((N,N,4),np.float32)
    pl=place
    def place(d,sp,cx,cy,*k): return pl(d,sp,cx+20,cy+32,*k)
    ra(q,np.hypot(P.X-80,P.Y-92),P.X,P.Y); P.save(q,'cloudcat-avatar'); P.W,P.H,P.X,P.Y,P.S=old; place=pl
    n='cloudcat'; q=np.full((H,W,3),(34,24,20),np.float32)
    def put(s):
        z=cv2.imread(f'out/{n}-{s}.png',-1).astype(np.float32); al=z[...,3:]/255; q[:]=q*(1-al)+z[...,:3]*al
    put('back'); cv2.rectangle(q,(int(28*S),int(110*S)),(int(376*S),H),(120,170,235),-1); cv2.rectangle(q,(int(31*S),int(113*S)),(int(373*S),H),(110,70,60),-1); put('front')
    w=np.full((400,W,3),(110,70,60),np.float32); z=cv2.imread('out/cloudcat-avatar.png',-1).astype(np.float32); z=cv2.resize(z,(400,400),interpolation=cv2.INTER_AREA); cv2.circle(w,(200,230),108,(230,170,120),-1); o=w[0:400,0:400]; o[:]=o*(1-z[...,3:]/255)+z[...,:3]*z[...,3:]/255
    t=np.dstack([FL[...,:3]*FL[...,3:]+(1-FL[...,3:])*.2]*1)*255; t=cv2.resize(t,(540,int(540*t.shape[0]/t.shape[1])))[:400]; w[:t.shape[0],420:420+min(540,W-420)]=t[:,:W-420]
    cv2.imwrite('out/fp.jpg',np.vstack([q,w]).astype(np.uint8))
