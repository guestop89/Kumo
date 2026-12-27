from paint import *
fire=[(0,'#1a0a12'),(.22,'#4a1622'),(.45,'#a5341f'),(.68,'#ee7a2a'),(.86,'#ffc262'),(1,'#fff0bd')]
ember=[(0,'#12080f'),(.3,'#35131f'),(.6,'#7a2620'),(.85,'#d65f26'),(1,'#ffb458')]
viol=[(0,'#2a1f6b'),(.25,'#5a3fc0'),(.5,'#9a74ee'),(.75,'#dba6ff'),(1,'#fff0ff')]
deep=[(0,'#171245'),(.35,'#38298f'),(.65,'#6e54d6'),(.88,'#a79bff'),(1,'#e3e6ff')]
milk=[(0,'#8f94dd'),(.25,'#b9b4f2'),(.5,'#e3cdf7'),(.72,'#ffe1ec'),(1,'#ffffff')]
rose=[(0,'#8a78d0'),(.35,'#c79be6'),(.65,'#ffb9d6'),(1,'#fff0f4')]
bank=lambda y0,y1:(1-step(Y,y0-14,y1-14))*step(np.minimum(X,404-X)-8*step(Y,84,112),2,16)
side=lambda:np.maximum(1-step(Y,112,150),(1-step(Y,140,238))*np.maximum(1-step(X,30,52),step(X,352,374)))
def bankset(A,B,front,gap=0):
    f=np.maximum(1-step(Y,112,146),(1-step(Y,160,214))*np.maximum(1-step(X,24,50),step(X,354,380)))
    L=[(A,12,186,70,1),(A,393,182,70,0),(B,20,162,84,0),(B,385,160,84,1),(A,12,138,96,0),(A,393,136,96,1),
       (B,60,116,136,0),(B,346,116,138,1),(A,108,120,140,1),(A,296,121,144,0),(B,158,122,128,1),(B,250,123,124,0),(A,204,125+gap,126,0),(B,26,112,98,0),(B,380,112,98,1),(A,62,130,104,0),(A,344,131,104,1)]
    # contour extérieur arrondi, bosselé comme un nuage
    e=np.minimum(X,404-X); bump=7+4.5*np.sin(Y/6.3+X/90)+2.5*np.sin(Y/2.9+1.3)+3*step(np.abs(Y-112),14,30)
    f=f*step(e,bump-1.6,bump+3.2)
    for spr,cx,cy,w,fl in L: place(front,spr,cx,cy,w,0,bool(fl),f)
def badge(n,fn):
    import paint as P
    old=(P.W,P.H,P.X,P.Y,P.S); P.S=3.;P.W=P.H=360; P.Y,P.X=np.mgrid[0:360,0:360].astype(np.float32)/3
    d=np.zeros((360,360,4),np.float32); fn(d,np.hypot(P.X-60,P.Y-60),P.X,P.Y); P.save(d,n); P.W,P.H,P.X,P.Y,P.S=old
def lay(d,col,a): over(d,np.dstack([col*a[...,None],a]).astype(np.float32))
if __name__=='__main__':
    # ---------- Éclipse
    A=cloud('cumulus',warm,BOX_C,fire,r=9); B=cloud('cb',ckey,BOX_B,fire,r=9); D=cloud('cumulus',warm,BOX_C,ember,r=11)
    b=blank(); glow(b,262,66,150,96,'#ff5a1e',.75); glow(b,262,66,90,84,'#ffb04a',.7)
    place(b,D,96,86,230,0,False,bank(110,165)); place(b,D,340,98,170,0,True,bank(110,165))
    e=load('eclipse')[60:740,460:1140]; e=kuwahara(e,5); l=np.clip(lum(e)*1.55,0,1)**.62
    yy,xx=np.mgrid[0:680,0:680]; d=np.hypot(xx-338,yy-331); disk=1-step(d,150,153)
    l*=1-step(d,250,335); c=ramp(l,[(0,'#c2280c'),(.35,'#ff6a1c'),(.7,'#ffc65c'),(1,'#fffbe0')])
    a=np.maximum(np.clip(l*1.25,0,1),disk); ring=np.exp(-((d-153)/5.)**2); c=c*(1-disk[...,None])+hexc('#0b0409')*disk[...,None]
    c=np.clip(c+ring[...,None]*hexc('#fff3c4')*.95*(1-disk[...,None]*.6),0,1); a=np.maximum(a,ring)
    place(b,np.dstack([c,a]).astype(np.float32),262,62,196)
    x,y=290.,29.; r=np.hypot(X-x,Y-y); f=np.clip(np.exp(-(r/5)**2)+.55*np.exp(-r/9)+np.exp(-np.abs(X-x)/13-np.abs(Y-y)*1.3)+np.exp(-np.abs(Y-y)/13-np.abs(X-x)*1.3),0,1)
    over(b,np.dstack([hexc('#fff8e0')[None,None]*f[...,None],f]).astype(np.float32)); b*=step(np.minimum(Y,np.minimum(X,404-X)),0,16)[...,None]; save(b,'eclipse-back')
    f=blank(); bankset(A,B,f); save(f,'eclipse-front')
    ecl=np.dstack([c,np.where(d<150,0,np.clip(l*1.25,0,1))]).astype(np.float32)
    def ra(q,r,X,Y):
        lay(q,hexc('#ff6a1c')[None,None],np.exp(-((r-48)/9.)**2)*.55*(r>44)); place(q,ecl,60.7,62.8,680*48.5/153)
        lay(q,hexc('#fff3c4')[None,None],np.exp(-((r-47.5)/1.7)**2))
        x,y=X-94,Y-26; z=np.hypot(x,y); lay(q,hexc('#fffbe8')[None,None],np.clip(np.exp(-(z/2.6)**2)+np.exp(-np.abs(x)/6-np.abs(y)*1.1)+np.exp(-np.abs(y)/6-np.abs(x)*1.1),0,1))
    def rf(q,r,X,Y): ra(q,r,X,Y); q*=(1-step(r,50,60))[...,None]
    badge('eclipse-avatar',rf)
    # ---------- Nébuleuse
    A=cloud('cumulus',warm,BOX_C,viol); B=cloud('cb',ckey,BOX_B,viol); D=cloud('cumulus',warm,BOX_C,deep,r=11)
    b=blank(); glow(b,130,80,170,90,'#7a4dff',.7); glow(b,320,80,120,80,'#ff7ad0',.5); stars(b,4,46,'#ffffff',104)
    s=load('saturn')[100:700,90:1430]; p=kuwahara(kuwahara(s,7),5); l=lum(p)
    yy,xx=np.mgrid[0:600,0:1340]; body=1-step(np.hypot((xx-681)/277.,(yy-301)/259.),.985,1.0)
    a=np.maximum(body,step(l,.10,.2)); a[(xx<60)&(yy>520)]=0
    g=soften(np.clip(l/.82,0,1),12); shade=np.clip(1.12-.75*step(-(xx-681)/277.*.75+(yy-301)/259.*.35,-.1,1.),0,1)
    ball=ramp(np.clip(g*shade+.06,0,1),[(0,'#1d1657'),(.3,'#5140b8'),(.55,'#8f86f2'),(.78,'#e2b2ee'),(1,'#fff1d8')]); rg=ramp(g,[(0,'#2b2170'),(.35,'#8b6fe0'),(.6,'#ffc4e4'),(.8,'#fff3e6'),(1,'#ffffff')])
    inring=((yy>222)&(yy<292)&(np.abs((xx-681)/650.)<1)&(yy<290-10*((xx-681)/277.)**2)&(yy>228+6*((xx-681)/277.)**2))
    m=np.where(((body>.5)&~inring)[...,None],ball,rg); SAT=np.dstack([m,a]).astype(np.float32); place(b,SAT,128,60,236,17)
    j=load('jupiter')[20:770,505:1255]; p=cv2.GaussianBlur(kuwahara(j,7),(0,0),1.5); yy,xx=np.mgrid[0:750,0:750]; d=np.hypot(xx-378,yy-374)
    a=1-step(d,362,366); sh=np.clip(1.08-.85*step((xx-378)/366.*.8+(yy-374)/366.*.45,-.2,.95),0,1); l=np.clip(lum(p)/np.clip(cv2.GaussianBlur(lum(p),(0,0),60)/.42,.35,1.4)/.8,0,1)*sh; t=step(xx,380,560); l=l*(1-t)+t*np.clip(.34-.3*step(xx,430,740),0,1); hue=np.clip((p[...,2]-p[...,0])*2.6,0,1)*(1-step(xx,380,540))
    c=ramp(l,[(0,'#1c1450'),(.3,'#4a43b4'),(.6,'#6fb4f0'),(.85,'#c9f2ff'),(1,'#ffffff')]); c=c*(1-hue[...,None]*.6)+ramp(l,[(0,'#2a124e'),(.5,'#d863b8'),(1,'#ffd0ec')])*hue[...,None]*.6
    place(b,np.dstack([c,a]).astype(np.float32),322,52,62,-16); place(b,D,60,104,170,0,False,bank(112,170)); place(b,D,330,112,160,0,True,bank(112,170)); save(b,'nebula-back')
    f=blank(); bankset(A,B,f); stars(f,9,10,'#ffffff',104,[(202,200,110),(128,60,62),(322,52,42)]); save(f,'nebula-front')
    sat=SAT
    def rn(q,r,X,Y):
        t=np.clip((X+Y)/120,0,1); col=ramp(t,[(0.2,'#8df3ff'),(.5,'#ffb4e6'),(.8,'#8d6bff')])
        lay(q,col,np.exp(-((r-48)/6.)**2)*.45*(r>44)); lay(q,col,np.exp(-((r-47.5)/2.)**2)); place(q,A,20,97,46); place(q,B,40,106,44); place(q,sat,96,24,52,17)
    badge('nebula-avatar',rn)
    # ---------- Chat de nuage
    A=cloud('cumulus',warm,BOX_C,milk); B=cloud('cb',ckey,BOX_B,milk); D=cloud('cumulus',warm,BOX_C,rose,r=11)
    b=blank(); glow(b,202,80,190,90,'#ffb3dc',.6); stars(b,12,26,'#fff6d8',100,[(202,60,75)])
    place(b,D,80,96,210,0,False,bank(112,170)); place(b,D,326,98,200,0,True,bank(112,170))
    i=load('cat')[70:720,700:1355]; h,w=i.shape[:2]
    P=np.array([[104,52],[106,34],[126,28],[150,34],[186,64],[222,106],[256,132],[300,124],[350,122],[424,130],[456,104],[500,58],[544,36],[572,34],[588,52],[590,84],[580,134],[566,190],[566,236],[578,300],[588,370],[600,440],[600,560],[580,650],[130,650],[118,540],[106,440],[104,360],[106,290],[122,250],[116,206],[108,130]],np.int32)
    m=np.zeros((h,w),np.uint8); cv2.fillPoly(m,[P],255,cv2.LINE_AA); a=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),2.5); a=step(a,.35,.75)
    lift=np.clip(i*(1+1.7*step(np.mgrid[0:h,0:w][1],330,590)[...,None]),0,1)**.62
    p=cv2.GaussianBlur(kuwahara(lift,6),(0,0),1.3); l=np.clip((lum(p)-.06)/.74,0,1)**.8
    c=ramp(l,[(0,'#5b4a9c'),(.25,'#9a86d6'),(.48,'#d9bdf0'),(.7,'#ffe0ea'),(1,'#fffdfb')])
    pink=step(p[...,2]-p[...,0],.16,.4)*step(l,.35,.6); c=c*(1-.45*pink[...,None])+hexc('#ff9fc4')*.45*pink[...,None]
    np.save('cat_dbg.npy',c)
    yy,xx=np.mgrid[0:h,0:w]
    for ex,ey in [(243,333),(445,335)]:
        r=np.hypot((xx-ex)/40.,(yy-ey)/35.); k=(1-step(r,.92,1.02))[...,None]; q=np.clip((yy-ey+35)/70.,0,1)
        iris=ramp(q,[(0,'#2b4fb8'),(.5,'#4fa9f2'),(1,'#b8f4ff')]); pup=(1-step(np.hypot((xx-ex)/15.,(yy-ey)/25.),.85,1.05))[...,None]; iris=iris*(1-pup)+hexc('#1b1440')*pup
        for hx,hy,hr in [(-13,-13,9),(12,12,4.5)]: hh=(1-step(np.hypot(xx-ex-hx,yy-ey-hy),hr-1.5,hr+1))[...,None]; iris=iris*(1-hh)+hh
        rim=np.exp(-((r-1.02)/.1)**2)[...,None]; c=c*(1-k)+iris*k; c=c*(1-rim*.85)+hexc('#3a2b78')*rim*.85
    cat=np.dstack([np.clip(c,0,1),a]).astype(np.float32); place(b,cat,202,86,178); save(b,'cloudcat-back')
    f=blank(); bankset(A,B,f,6); save(f,'cloudcat-front')
    def rc(q,r,X,Y):
        e=np.zeros_like(q); place(e,cat,60,62,112); e*=((r>44)&(Y<44))[...,None]; over(q,e)
        col=ramp(np.clip(Y/120,0,1),[(0,'#ffffff'),(.6,'#ffd3e6'),(1,'#b9b4f2')]); lay(q,col,np.exp(-((r-47.5)/2.6)**2)); place(q,A,22,97,46); place(q,B,41,106,44)
    badge('cloudcat-avatar',rc)
    # aperçu
    rows=[]
    for n,ed,bg in [('eclipse',(40,90,220),(30,18,70)),('nebula',(230,120,160),(110,40,60)),('cloudcat',(230,200,240),(150,90,120))]:
        q=np.full((H,W,3),(26,22,22),np.float32)
        def put(s):
            z=cv2.imread(f'out/{n}-{s}.png',-1).astype(np.float32); al=z[...,3:]/255; q[:]=q*(1-al)+z[...,:3]*al
        put('back'); cv2.rectangle(q,(int(28*S),int(110*S)),(int(376*S),H),ed,-1); cv2.rectangle(q,(int(31*S),int(113*S)),(int(373*S),H),bg,-1); put('front'); cv2.circle(q,(300,470),105,(60,60,60),-1); z=cv2.resize(cv2.imread(f'out/{n}-avatar.png',-1),(264,264),interpolation=cv2.INTER_AREA).astype(np.float32); o=q[338:602,168:432]; z=z[:o.shape[0]]; o[:]=o*(1-z[...,3:]/255)+z[...,:3]*z[...,3:]/255; rows.append(q)
    cv2.imwrite('out/preview.jpg',np.vstack(rows))
