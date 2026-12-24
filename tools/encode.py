# Packs the bake for the page: day = sun + sky + lamps under "last light", fx = fire / flicker / sun visibility, dir = main light direction
import numpy as np
from PIL import Image
SZ=2048
d=np.fromfile('bake.bin',np.float32).reshape(-1,12)
sun=np.array([7.2,4.1,2.0]);sky=np.array([.60,.78,.94])*2.1;lamp=np.array([1.15,1.05,.95])
day=np.maximum(0,d[:,0:3]*sun+d[:,3:6]*lamp+d[:,6:7]*sky).astype(np.float32)
fx=np.stack([d[:,7],d[:,8],d[:,1]*0],1).clip(0)
L=np.linalg.norm(d[:,9:12],axis=1,keepdims=True)
tot=4.8*(d[:,:3]@[.3,.59,.11])+1.05*(d[:,3:6]@[.3,.59,.11])+1.6*d[:,6]+d[:,7]+1.2*d[:,8]
dr=d[:,9:12]/np.maximum(L,1e-6)*np.clip(L[:,0]/np.maximum(tot,1e-6),0,1)[:,None]
rng=np.random.default_rng(1)
e=lambda a,m:np.clip(np.sqrt(np.clip(a/m,0,1))*255+rng.random(a.shape,dtype=np.float32),0,255).astype(np.uint8)
day8,fx8,dir8=e(day,9.),e(fx,5.),np.clip(dr*127.5+127.5+rng.random(dr.shape)-.5,0,255).astype(np.uint8)
n0=SZ*SZ
for n,a,q in (('day',day8,93),('fx',fx8,88),('dir',dir8,90)): Image.fromarray(a[:n0].reshape(SZ,SZ,3)).save(f'../public/lm_{n}.webp',quality=q,method=4)
V=len(d)-n0;W=1024;rows=-(-V//W);o=[]
for a in (day8,fx8,dir8): b=np.zeros((rows*W,3),np.uint8);b[:V]=a[n0:];o.append(b.reshape(rows,W,3))
Image.fromarray(np.concatenate(o,0)).save('../public/vtx.png')
print('rows',rows,'p99.9',np.percentile(day[::9],99.9,axis=0).round(2),'mean',day.mean(0).round(3),'dirness',np.linalg.norm(dr[::9],axis=1).mean().round(2))
