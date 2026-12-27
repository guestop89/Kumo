# Pastèques, tranches, feuilles et lianes peintes par calcul (aucune photo).
from paint import *
def grid(w,h):
    y,x=np.mgrid[0:h,0:w].astype(np.float32); return x,y
def fbm(u,v,seed,oct=4,f=4.):
    g=np.random.default_rng(seed); o=0; a=.5
    for k in range(oct):
        n=g.random((64,64),np.float32); s=f*2**k
        o=o+a*cv2.remap(n,np.mod(u*s,63).astype(np.float32),np.mod(v*s,63).astype(np.float32),cv2.INTER_LINEAR); a*=.5
    return o/.9375
mix=lambda a,b,t:a*(1-t[...,None])+b*t[...,None]
aa=lambda d,s=1.2:np.clip(.5-d/s/2,0,1)      # bord net et lissé, d en pixels
def finish(c,a,r=3): 
    c=np.clip(c,0,1).astype(np.float32); c=kuwahara(c,r)*.7+c*.3; return np.dstack([np.clip(c,0,1),a]).astype(np.float32)
def melon(seed,rx=190,ry=170,tilt=.5,spin=0.,n=9):
    w,h=2*rx+12,2*ry+12; x,y=grid(w,h); X_,Y_=(x-w/2)/rx,(y-h/2)/ry; r=np.hypot(X_,Y_); z=np.sqrt(np.clip(1-r*r,0,1))
    ca,sa=np.cos(spin),np.sin(spin); px,py=X_*ca+Y_*sa,-X_*sa+Y_*ca; ct,st=np.cos(tilt),np.sin(tilt); py,pz=py*ct-z*st,py*st+z*ct
    ph=np.arctan2(px,pz); la=np.arcsin(np.clip(py,-1,1)); un,vn=(ph/np.pi+1)*2,(la/np.pi+.5)*2
    j=fbm(un*3,vn*4,seed)-.5; k=fbm(un*2,vn*9,seed+1,5,5)-.5
    s=np.cos(n*(ph+j*.34))+k*1.5; dark=step(s,-.12,.22); vein=step(np.abs(fbm(un*4,vn*5,seed+2,4,6)-.5),.035,.0)*.35
    c=mix(np.float32(hexc('#a9cf5f'))*np.ones((h,w,1),np.float32),hexc('#6fa83e'),np.clip(k*2+.5,0,1)); c=mix(c,hexc('#4d8a34'),vein); c=mix(c,hexc('#1c5a2b')+0*c,dark); c=mix(c,hexc('#0f3d22')+0*c,dark*step(k,.02,.3)*.7)
    L=np.clip(X_*-.42+Y_*-.62+z*.66,0,1); c=c*(.34+.92*L)[...,None]
    c=mix(c,hexc('#ffb27a')+0*c,step(r,.80,1.)*np.clip(X_*.8+.15-Y_*.2,0,1)*.42)
    sp=np.exp(-(((X_+.36)/.17)**2+((Y_+.5)/.10)**2)); c=mix(c,hexc('#f6ffe0')+0*c,np.clip(sp*.75+np.exp(-(((X_+.12)/.06)**2+((Y_+.62)/.045)**2))*.5,0,1))
    c=c*(1-.45*step(Y_,.45,1.))[...,None]; d=(r-1)*min(rx,ry); c=mix(c,hexc('#0b2a18')+0*c,step(d,-3.4,-.6)*.6)
    pole=np.exp(-((px/.07)**2+((py+1)/.012)**2)); return finish(c,aa(d+1))
def seeds_on(c,a,pts,seed):
    g=np.random.default_rng(seed); h,w=a.shape; x,y=grid(w,h)
    for sx,sy,an,s in pts:
        an+=g.normal(0,.25); dx,dy=x-sx,y-sy; u=dx*np.cos(an)+dy*np.sin(an); v=-dx*np.sin(an)+dy*np.cos(an); q=np.clip((u/s+1)/2,0,1); wd=s*.52*np.sqrt(np.clip(q*(1.25-q)*2.4,0,1))+.01
        d=np.maximum(np.abs(v)-wd,np.abs(u)-s); halo=aa(d-s*.35,3.5); c=mix(c,hexc('#a5121f')+0*c,halo*.45); m=aa(d); sd=mix(hexc('#2c1610')+0*c,hexc('#5b3322')+0*c,np.clip(.5-v/s,0,1)); c=mix(c,sd,m)
        c=mix(c,hexc('#ffe9d8')+0*c,np.exp(-(((u-s*.15)/(s*.28))**2+((v+s*.2)/(s*.10))**2))*m*.85)
    return c
def flesh(r,th,R,seed,edge):
    # r : distance au centre du fruit ; edge : distance signée au contour (px, négatif dedans)
    q=r/R; n=fbm(np.cos(th)*q*3+4,np.sin(th)*q*3+4,seed,5,5); q2=q+(n-.5)*.035
    c=ramp(np.clip(q2,0,1),[(0,'#f2404a'),(.35,'#e3263a'),(.68,'#ee3f4a'),(.80,'#ff7f7c'),(.865,'#ffd9c4'),(.905,'#f3f6cf'),(.935,'#b9d97a'),(.955,'#3f8a37'),(1,'#1a5228')])
    c=c*(1+(n-.5)*.36*(q<.82))[...,None]; ray=fbm(th*3+9,q*1.2,seed+3,3,7); return c*(1+(ray-.5)*.14*(q<.8))[...,None]
def half(seed,R=235,bite=()):
    T=20; w,h=2*R+24,R+T+34; x,y=grid(w,h); cx,cy=w/2,14.; dx,dy=x-cx,y-cy; r=np.hypot(dx,dy); th=np.arctan2(dy,dx)
    d=np.maximum(r-R,-dy)
    for bx,by,br in bite: d=np.maximum(d,br-np.hypot(x-cx-bx*R,y-cy-by*R)+3*np.sin(np.arctan2(y-cy-by*R,x-cx-bx*R)*9))
    r2=np.hypot(dx,(dy-T)); d2=np.maximum(r2-R,-dy+2); st=step(np.cos(th*17+fbm(th*2+5,r/R*2,seed+5)*4)+fbm(th*6+5,r/60,seed+6)-.5,-.1,.35)
    rind=mix(hexc('#9cc655')*np.ones((h,w,1),np.float32),hexc('#1c5a2b')+0*np.ones((h,w,3),np.float32),st)*(.95-.55*np.clip((r2-R*.5)/(R*.5),0,1)*np.clip(dy/R,0,1))[...,None]
    c=flesh(r,th,R,seed,d); g=np.random.default_rng(seed); P=[]
    for rr,k in [(.62,9),(.40,5)]:
        for i in range(k):
            t=np.pi*(i+.6+g.normal(0,.13))/(k+.2); s_=(cx+np.cos(t)*R*(rr+g.normal(0,.025)),cy+np.sin(t)*R*(rr+g.normal(0,.025)))
            if all(np.hypot(s_[0]-cx-bx*R,s_[1]-cy-by*R)>br+12 for bx,by,br in bite): P.append((*s_,t,10.5))
    f=aa(d); c=seeds_on(c,f,P,seed); lit=np.clip(1.10-.32*(dx/R*.5+.5)-.12*dy/R,0,1.2); c=c*lit[...,None]
    c=mix(c,hexc('#fff0e4')+0*c,step(dy,7,0)*.55*f); c=mix(c,hexc('#fff3ea')+0*c,np.exp(-(((dx+R*.45)/(R*.22))**2+((dy-R*.16)/9)**2))*.35)
    for bx,by,br in bite: k=np.hypot(x-cx-bx*R,y-cy-by*R)-br; c=mix(c,hexc('#ff9a94')+0*c,np.exp(-(k/5)**2)*.6); c=mix(c,hexc('#b0142a')+0*c,np.exp(-((k-13)/7)**2)*.3)
    for bx,by,br in bite: d2=np.maximum(d2,br-4-np.hypot(x-cx-bx*R,y-cy-by*R))
    a2=aa(d2); al=f+a2*(1-f); o=mix(rind,c,f); return finish(o,al,2)
def wedge(seed,R=300,A=.46,bite=False):
    w,h=int(2*R*np.sin(A))+50,R+52; x,y=grid(w,h); cx,cy=w/2-6,8.; dx,dy=x-cx,y-cy; r=np.hypot(dx,dy); th=np.arctan2(dx,dy)
    def sh(ox,oy):
        a_,b_=dx-ox,dy-oy; r_=np.hypot(a_,b_); t=np.arctan2(a_,b_); s=np.maximum((np.abs(t)-A)*np.maximum(r_,1),r_-R); return s,r_
    d,_=sh(0,0); d=d-0; d2,r2=sh(15,9)
    if bite:
        for bx,by,br in [(-26,8,38),(24,-2,36)]: k=np.hypot(dx-bx,dy-by); d=np.maximum(d,br-k); d2=np.maximum(d2,br-k-3)
    c=flesh(r,th+2,R,seed,d); g=np.random.default_rng(seed); P=[]
    for rr,k in [(.34,1),(.50,2),(.66,3)]:
        for i in range(k): t=A*.72*((i+.5)/k*2-1)+g.normal(0,.03); P.append((cx+np.sin(t)*R*rr,cy+np.cos(t)*R*(rr+g.normal(0,.02)),np.pi/2-t,12))
    f=aa(d); c=seeds_on(c,f,P,seed)*np.clip(1.08-.16*(dx/(R*.45)*.5+.5),0,1.2)[...,None]; c=mix(c,hexc('#fff0e4')+0*c,step(np.abs((th+A)*r),6,0)*.45*f)
    s=flesh(r2,th+4,R,seed+1,d2)*.62; al=f+aa(d2)*(1-f); return finish(mix(s,c,f),al,2)
def leaf(seed,R=120):
    w=h=2*R+20; x,y=grid(w,h); dx,dy=x-w/2,y-h*.5; r=np.hypot(dx,dy); t=np.arctan2(dx,-dy)
    lobes=[(0,1.,.62),(1.12,.92,.58),(-1.12,.92,.58),(2.15,.80,.55),(-2.15,.80,.55)]; rad=.60*np.ones_like(t)
    for c0,l,wd in lobes: q=np.abs(np.arctan2(np.sin(t-c0),np.cos(t-c0)))/wd; rad=np.maximum(rad,.60+(l-.60)*np.sqrt(np.clip(1-q**2,0,1)))
    rad=cv2.GaussianBlur(rad.astype(np.float32),(0,0),3)*(1-.5*np.exp(-((np.pi-np.abs(t))/.26)**2))*(1+.018*np.sin(t*24+seed)); d=r-rad*R*.96
    c=ramp(np.clip(fbm(dx/90+3,dy/90+3,seed)*.7+.3-dy/R*.25,0,1),[(0,'#1d5a2c'),(.5,'#3c8a3a'),(1,'#8cc254')])
    vein=np.zeros_like(r)
    for c0,l,wd in lobes:
        vx,vy=np.sin(c0),-np.cos(c0); u=dx*vx+dy*vy; v=np.abs(-dx*vy+dy*vx); vein=np.maximum(vein,np.exp(-(v/(2.6-1.6*np.clip(u/R,0,1)))**2)*(u>0)*(u<l*R*.93))
        for k in range(1,5):
            for sg in(-1,1):
                bu=l*R*.18*k; e=u-bu; vv=(-dx*vy+dy*vx)*sg; vein=np.maximum(vein,.55*np.exp(-((e-vv*.9)/1.7)**2)*(vv>0)*(vv<R*.2))
    c=mix(c,hexc('#cfe79a')+0*c,vein*.75); c=c*np.clip(1.08-(dx+dy)/R*.22,0,1.3)[...,None]; c=mix(c,hexc('#123f22')+0*c,step(d,-4,-.5)*.55); return finish(c,aa(d+1),2)
def line(dst,P0,w0,w1,cols=('#24602c','#6fae45'),k=3):
    # tige effilée : courbe passant par les points donnés
    P=np.array(P0,float); n=len(P); T=np.linspace(0,n-1,60*n); Q=[]
    for t in T:
        i=min(int(t),n-2); u=t-i; p0,p1,p2,p3=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,n-1)]; Q.append(.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u**3))
    h,w=dst.shape[:2]
    for col,sc,of in [('#0f3a1e',1.45,0),(cols[0],1.,0),(cols[1],.45,-.28)]:
        m=np.zeros((h*k,w*k),np.uint8)
        for j,q in enumerate(Q):
            wd=w0+(w1-w0)*j/len(Q); cv2.circle(m,(int((q[0]+of*wd*.6)*S*k*16),int((q[1]+of*wd)*S*k*16)),int(max(.25,wd*sc/2)*S*k*16),255,-1,cv2.LINE_AA,4)
        m=cv2.resize(m,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255; over(dst,np.dstack([hexc(col)[None,None]*m[...,None],m]).astype(np.float32))
def curl(x,y,r,turns=2.2,flip=1): return [(x+flip*r*(1-i/26)*np.sin(i/26*turns*6.28),y+r*.9-r*(1-i/26)*np.cos(i/26*turns*6.28)) for i in range(26)]
if __name__=='__main__':
    q=np.full((720,1500,3),40,np.float32)
    def put(s,x,y,k=.6):
        s=cv2.resize(s,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); h,w=s.shape[:2]; o=q[y:y+h,x:x+w]; s=s[:o.shape[0],:o.shape[1]]; o[:]=o*(1-s[...,3:])+s[...,:3]*s[...,3:]*255
    put(melon(1),10,10,.8); put(melon(5,210,160,.9,.5),340,10,.8); put(melon(8,170,170,-.3,-.4,8),700,10,.8); put(half(3),10,330,.9); put(half(9,235,[(.02,.0,52),(.42,-.04,46)]),480,330,.9); put(wedge(4),950,330,.9); put(wedge(6,300,.46,True),1220,330,.9); put(leaf(2),1010,20,.9); put(leaf(7),1250,20,.9)
    cv2.imwrite('out/pq.jpg',q.astype(np.uint8))
