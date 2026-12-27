# Détoure le chat de l'estampe « Shironeko » (Takahashi Hiroaki, domaine public) : src/shironeko.jpg
import cv2, numpy as np
i=cv2.imread('src/shironeko.jpg')[195:705,310:1180]
s=cv2.bilateralFilter(i,7,30,5).astype(np.float32)
bg=np.median(s[:60,:200].reshape(-1,3),0); d=np.linalg.norm(s-bg,axis=2)
dark=(d<46).astype(np.uint8); dark=cv2.copyMakeBorder(dark,1,1,1,1,cv2.BORDER_CONSTANT,value=1)
n,lab=cv2.connectedComponents(dark,connectivity=4); out=(lab==lab[0,0])[1:-1,1:-1]
m=(~out).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(m); m=(lab==1+np.argmax(st[1:,4])).astype(np.uint8)
m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3))); n,lab,st,_=cv2.connectedComponentsWithStats(m); m=(lab==1+np.argmax(st[1:,4])).astype(np.uint8)
inner=cv2.erode(m,np.ones((3,3)),iterations=2)
# couleur du bord reprise de l'intérieur : pas de liseré vert
c=i.copy(); f=cv2.inpaint(c,((m==0)|(inner==0)).astype(np.uint8)*255&(cv2.dilate(m,np.ones((9,9)))*255),4,cv2.INPAINT_TELEA)
c=np.where((inner==1)[...,None],i,f); keep=(i.sum(2)>420)|(m==0); c=np.where((keep&(m==1)&(inner==0))[...,None],i,c)
a=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.); a=np.clip((a-.45)/.45,0,1)
o=c.astype(np.float32); g=o.mean(2,keepdims=True); o=np.clip((o-g)*1.12+g,0,255); w=np.clip((o.min(2,keepdims=True)-120)/70,0,1)*np.clip((o[...,1:2]-190)/30,0,1)  # papier jauni ramené vers le blanc
g=o.mean(2,keepdims=True); o=np.clip((o*(1-.5*w)+(g*1.03)*.5*w)*1.06,0,255)
r=np.dstack([o,a*255]).astype(np.uint8); y,x=np.where(a>.02); r=r[y.min():y.max()+1,x.min():x.max()+1]; print(r.shape)
r=cv2.resize(r,None,fx=.82,fy=.82,interpolation=cv2.INTER_AREA); cv2.imwrite('out/cloudcat-chat.webp',r,[cv2.IMWRITE_WEBP_QUALITY,90]); print(r.shape)
b=np.full(r.shape[:2]+(3,),(60,40,30),np.float32); al=r[...,3:]/255.; cv2.imwrite('out/chat.jpg',b*(1-al)+r[...,:3]*al)
