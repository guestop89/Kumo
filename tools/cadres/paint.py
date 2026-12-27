# Peint les cadres de Kumo. Placer les photos listées dans credits.txt dans src/, puis lancer frames.py (OpenCV, numpy).
import cv2, numpy as np
S=2.4; W,H=int(404*S),int(250*S)
def load(n):
    return cv2.imread(f'src/{n}.jpg').astype(np.float32)/255
def step(x,a,b):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def kuwahara(img,r,q=9.):
    # peinture : chaque point prend la moyenne du quartier le plus uniforme autour de lui
    k=r+1; box=lambda m:cv2.blur(m,(k,k),borderType=cv2.BORDER_REFLECT)
    m=box(img); v=np.maximum(box(img*img)-m*m,0).sum(2)
    num=0;den=0;h=r//2+1
    for dx,dy in [(-h,-h),(h,-h),(-h,h),(h,h),(0,-h),(0,h),(-h,0),(h,0)]:
        M=np.float32([[1,0,dx],[0,1,dy]]); wh=(img.shape[1],img.shape[0])
        mm=cv2.warpAffine(m,M,wh,borderMode=cv2.BORDER_REFLECT); vv=cv2.warpAffine(v,M,wh,borderMode=cv2.BORDER_REFLECT)
        w=1/(1e-5+vv)**(q/4); num=num+mm*w[...,None]; den=den+w
    return (num/den[...,None]).astype(np.float32)
def hexc(h): return np.array([int(h[i:i+2],16) for i in (5,3,1)],np.float32)/255
def ramp(l,stops):
    xs=[s[0] for s in stops]; cs=np.array([hexc(s[1]) for s in stops])
    return np.dstack([np.interp(l,xs,cs[:,c]) for c in range(3)]).astype(np.float32)
def lum(i): return i@np.float32([.114,.587,.299])
def norm(l,a,lo=2,hi=98):
    p,q=np.percentile(l[a>.6],[lo,hi]); return np.clip((l-p)/(q-p),0,1)
def soften(l,n,k=.55):
    # aplats doux, comme des couches de gouache
    s=np.round(l*n)/n; t=l*(1-k)+cv2.GaussianBlur(s.astype(np.float32),(0,0),1.1)*k; return t
def cut(n,key,box,r=9):
    i=load(n); x0,y0,x1,y1=box; i=i[y0:y1,x0:x1]; a=key(i)
    n_,lab,st,_=cv2.connectedComponentsWithStats((a>.5).astype(np.uint8)); big=1+np.argmax(st[1:,4]); 
    keep=cv2.dilate((lab==big).astype(np.uint8),np.ones((5,5)))
    a=cv2.GaussianBlur(a*keep,(0,0),1.); p=kuwahara(cv2.GaussianBlur(i,(0,0),1.2),r); p=cv2.GaussianBlur(p,(0,0),1.6)*.72+cv2.GaussianBlur(i,(0,0),2.2)*.28
    h_,w_=a.shape; yy,xx=np.mgrid[0:h_,0:w_].astype(np.float32)
    # bords de la découpe fondus avec un bruit doux, jamais une ligne droite
    g=np.random.default_rng(3); nz=cv2.resize(g.random((9,13),np.float32),(w_,h_),interpolation=cv2.INTER_CUBIC)*.13
    f=step(xx/w_-nz,.0,.10)*step(1-xx/w_-nz,.0,.10)*step(1-yy/h_-nz,.02,.34); a=a*f
    return p,a
def cloud(n,key,box,stops,r=9,steps=9,lo=2):
    p,a=cut(n,key,box,r); l=norm(lum(p),a,lo); l=soften(l,steps)
    c=ramp(l,stops)*.86+p*.14
    # liseré de lumière sur l'arête supérieure
    up=np.clip(a-np.roll(cv2.GaussianBlur(a,(0,0),3),7,0),0,1); up[a.shape[0]*2//3:]=0; c=c+(hexc(stops[-1][1])-c)*np.clip(up*.9,0,.5)[...,None]
    return np.dstack([np.clip(c,0,1),a]).astype(np.float32)
def blank(): return np.zeros((H,W,4),np.float32)   # prémultiplié
def over(dst,src): dst[:]=src+dst*(1-src[...,3:]); return dst
def place(dst,spr,cx,cy,w,ang=0,flip=False,fade=None,op=1,sq=1):
    h0,w0=spr.shape[:2]; s=w*S/w0
    if s<.7: spr=cv2.resize(spr,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); h0,w0=spr.shape[:2]; s=1
    if flip: spr=spr[:,::-1]
    pm=spr.copy(); pm[...,:3]*=pm[...,3:]
    M=cv2.getRotationMatrix2D((w0/2,h0/2),ang,s); M[0,2]+=cx*S-w0/2; M[1,2]+=cy*S-h0/2
    if sq!=1: M[1]*=sq; M[1,2]+=cy*S*(1-sq)
    o=cv2.warpAffine(pm,M,(dst.shape[1],dst.shape[0]),flags=cv2.INTER_LINEAR)
    if fade is not None: o*=fade[...,None]
    return over(dst,np.clip(o*op,0,1))
Y,X=np.mgrid[0:H,0:W].astype(np.float32)/S
def glow(dst,cx,cy,rx,ry,col,op):
    d=np.sqrt(((X-cx)/rx)**2+((Y-cy)/ry)**2); a=np.clip(1-d,0,1)**2*op
    return over(dst,np.dstack([hexc(col)[None,None]*a[...,None],a]).astype(np.float32))
def stars(dst,seed,n,col,ymax,avoid=()):
    g=np.random.default_rng(seed); k=0
    while k<n:
        x,y=g.uniform(6,398),g.uniform(4,ymax)
        if any((x-a)**2+(y-b)**2<r*r for a,b,r in avoid): continue
        k+=1; r=g.choice([.5,.7,.9,1.3],p=[.4,.3,.2,.1]); d=np.hypot(X-x,Y-y)
        a=np.clip(np.exp(-(d/r)**2)+.35*np.exp(-(d/(r*3))**2),0,1)
        if r>1: a=np.maximum(a,np.clip(np.exp(-np.abs(X-x)/3-np.abs(Y-y)*2.2)+np.exp(-np.abs(Y-y)/3-np.abs(X-x)*2.2),0,1))
        over(dst,np.dstack([hexc(col)[None,None]*a[...,None],a]).astype(np.float32))
def save(c,n):
    a=c[...,3:]; o=np.where(a>1e-4,c[...,:3]/np.maximum(a,1e-4),0); o=np.dstack([o,a[...,0]])
    b=(np.clip(o,0,1)*255+.5).astype(np.uint8); cv2.imwrite(f'out/{n}.png',b); cv2.imwrite(f'out/{n}.webp',b,[cv2.IMWRITE_WEBP_QUALITY,88])
# détourages
warm=lambda i:step(i[...,2]-i[...,0],.06,.22)
def ckey(i): return np.maximum(step(i[...,2]-i[...,0],-.02,.16),step(lum(i),.55,.75))
BOX_C=(235,40,1350,700); BOX_B=(243,60,1284,520)
