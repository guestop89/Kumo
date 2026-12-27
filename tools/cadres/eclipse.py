# Cadre Éclipse : vraies photos, à peine retouchées (détourage et lumière). Photos dans src/ : voir credits.txt.
from paint import *
import paint as P
from frames import warm,ckey,BOX_C,BOX_B
from pasteques import fbm
SX,SY,RD=202.,60.,34.
def photo_cloud(n,key,box,sat=1.):
    i=load(n); x0,y0,x1,y1=box; i=i[y0:y1,x0:x1]; a=key(i); _,lab,st,_=cv2.connectedComponentsWithStats((a>.5).astype(np.uint8)); k=cv2.dilate((lab==1+np.argmax(st[1:,4])).astype(np.uint8),np.ones((9,9)))
    core=a*k; a=cv2.GaussianBlur(core,(0,0),1.6); h,w=a.shape; y,x=np.mgrid[0:h,0:w].astype(np.float32); nz=(fbm(x/w*1.6,y/h*1.6,5)-.5)*.34
    a=a*step(x/w-nz*.7,-.02,.15)*step(1-x/w-nz*.7,-.02,.15)*step(1-y/h-nz*.7,.0,.26)
    m=cv2.erode((core>.9).astype(np.float32),np.ones((5,5))); f=cv2.GaussianBlur(i*m[...,None],(0,0),6)/np.maximum(cv2.GaussianBlur(m,(0,0),6),1e-3)[...,None]; i=np.where(m[...,None]>.5,i,np.clip(f,0,1))   # pas de bleu du ciel sur les bords
    g=lum(i)[...,None]; return np.dstack([np.clip(g+(i-g)*sat,0,1),a]).astype(np.float32)
CL={'A':photo_cloud('cumulus',warm,BOX_C,.74),'B':photo_cloud('cb',ckey,BOX_B,.95)}
def clouds(dst,items,fade,sx=SX,sy=SY,dark=.22,reach=112.):
    D=np.hypot(P.X-sx,P.Y-sy); L=np.exp(-(D/reach)**1.7)[...,None]
    for k,cx,cy,w,fl in items:
        t=np.zeros_like(dst); place(t,CL[k],cx,cy,w,0,bool(fl)); A=np.clip(t[...,3:],1e-4,1); c=t[...,:3]/A
        tone=np.float32([.62,.80,1.04]) if k=='B' else np.float32([.80,.90,1.06]); c=np.clip(c*tone,0,1)**(1.55-.5*L)*(dark+(1.06-dark)*L)      # contre-jour : clair près du soleil, sombre au loin
        c=c+np.float32([.012,.008,.03])*(1-L); q=t[...,3]*fade; over(dst,np.dstack([np.clip(c,0,1)*q[...,None],q]).astype(np.float32))
def eclipse_photo():
    # la photo telle quelle : on retire seulement le bleu du ciel pour la poser sur la carte
    i=load('eclipse2026'); R0=140.; w,h,cx,cy=281,274,763.5,415.; i=cv2.warpAffine(i,np.float32([[2*R0/w,0,372-cx*2*R0/w],[0,2*R0/h,372-cy*2*R0/h]]),(744,744),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    yy,xx=np.mgrid[0:744,0:744].astype(np.float32); r=np.hypot(xx-372,yy-372); sky=np.median(i[(r>355)&(r<372)],0); d=np.clip(i-sky,0,1); a=np.clip(d.max(2)/.66,0,1)**1.18
    c=np.clip(sky+(i-sky)/np.maximum(a,.02)[...,None],0,1); a=a*(1-step(r,270,370)); disk=1-step(r,138.2,140.4); c=c*(1-disk[...,None])+np.float32([.020,.012,.014])*disk[...,None]; a=np.maximum(a,disk)
    lb=(np.exp(-np.clip(r-140,0,999)/16)*(r>139.5))[...,None]*(1-disk[...,None]); c=np.clip(c*np.float32([.80,.95,1.06])*(1+.42*lb)+.10*lb,0,1); return np.dstack([c,a]).astype(np.float32),r
E_,ER=eclipse_photo()
if __name__=='__main__':
    b=blank(); glow(b,SX,SY,190,98,'#5a2410',.55); glow(b,SX,SY,96,74,'#c8783a',.34)
    place(b,E_,SX,SY,744/140*RD)
    clouds(b,[('A',62,92,196,0),('A',346,95,184,1)],1-step(Y,112,150))
    b*=(step(np.minimum(Y,np.minimum(X,404-X)),0,12)*(1-step(Y,140,165)))[...,None]; save(b,'eclipse-back')
    f=blank(); e=np.minimum(X,404-X)+(fbm(X/60+2,Y/60+2,8)-.5)*16; edge=step(e,1,17)
    side=np.maximum(1-step(X,14,58),step(X,346,390)); fd=np.maximum(1-step(Y,120,150),(1-step(Y,146,228))*side)*edge
    clouds(f,[('A',16,196,120,0),('A',390,190,120,1),('B',14,158,150,0),('B',392,156,150,1),('A',58,132,150,1),('A',350,133,150,0),('B',92,124,246,0),('B',318,126,246,1),('B',232,134,150,1),('A',196,139,168,0),('B',262,142,130,0)],fd); save(f,'eclipse-front')
    old=(P.W,P.H,P.X,P.Y,P.S); P.S=3.; N=480; P.Y,P.X=np.mgrid[0:N,0:N].astype(np.float32)/3; q=np.zeros((N,N,4),np.float32); R=np.hypot(P.X-80,P.Y-92)
    # couronne resserrée vers le disque sans la couper : les rayons gardent leur vraie forme et s'éteignent d'eux-mêmes
    RA=44.; u=np.clip(R/RA-1,-1,3); rs=140.5*(1+np.where(u>0,u*1.35+u*u*1.55,u)); t=np.arctan2(P.Y-92,P.X-80); pm=E_.copy(); pm[...,:3]*=pm[...,3:]
    q=cv2.remap(pm,(372+np.cos(t)*rs).astype(np.float32),(372+np.sin(t)*rs).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    q*=(step(R,42.9,44.6)*(1-step(R,66,79))*(.86+.14*np.exp(-np.clip(u,0,9)/.3)))[...,None]
    sh=.62*np.exp(-(np.clip(R-44,0,99)/17.)**1.7)*step(R,42.9,44.6); n_=np.dstack([hexc('#140a12')[None,None]*sh[...,None],sh]).astype(np.float32); over(n_,q); q=n_; P.save(q,'eclipse-avatar'); P.W,P.H,P.X,P.Y,P.S=old
    q=np.full((H,W,3),(26,20,20),np.float32)
    def put(s):
        z=cv2.imread(f'out/eclipse-{s}.png',-1).astype(np.float32); al=z[...,3:]/255; q[:]=q*(1-al)+z[...,:3]*al
    put('back'); cv2.rectangle(q,(int(28*S),int(110*S)),(int(376*S),H),(60,90,150),-1); cv2.rectangle(q,(int(31*S),int(113*S)),(int(373*S),H),(24,14,60),-1); put('front')
    w=np.full((400,W,3),(24,14,60),np.float32); z=cv2.resize(cv2.imread('out/eclipse-avatar.png',-1),(400,400),interpolation=cv2.INTER_AREA).astype(np.float32); cv2.circle(w,(200,230),108,(120,90,190),-1); o=w[:400,:400]; o[:]=o*(1-z[...,3:]/255)+z[...,:3]*z[...,3:]/255
    cv2.imwrite('out/ep.jpg',np.vstack([q,w]).astype(np.uint8))
