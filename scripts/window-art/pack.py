"""The wide cabin for computer screens: the same finish as pack.py, for the pictures that differ."""
from PIL import Image, ImageEnhance
import numpy as np, sys
D,O=sys.argv[1]+"/",sys.argv[2]+"/"; rng=np.random.default_rng(7)
def fbm(w,h,s,o=6,seed=1):
    r=np.random.default_rng(seed); t=np.zeros((h,w),np.float32); a=1; tot=0
    for i in range(o):
        gw,gh=max(2,int(w/s*2**i)),max(2,int(h/s*2**i)); g=Image.fromarray(r.random((gh+1,gw+1)).astype(np.float32),"F").resize((w,h),Image.BICUBIC); t+=np.asarray(g)*a; tot+=a; a*=.52
    return t/tot
def grain(im,a):
    x=np.asarray(im.convert("RGBA")).astype(np.float32); h,w=x.shape[:2]; d=np.asarray(Image.fromarray(rng.normal(0,1,(h//2,w//2)).astype(np.float32),"F").resize((w,h),Image.BICUBIC))
    n=((rng.normal(0,1,(h,w))*.6+d*.9)*a+(fbm(w,h,260,4,5)-.5)*a*4)[...,None]; x[...,:3]=np.clip(x[...,:3]+n,0,255); return Image.fromarray(x.astype(np.uint8),"RGBA")
def save(im,name,q): im.save(O+name+".webp",quality=q,method=6,alpha_quality=90); print(name,im.size)
def blur(im,sig):
    a=np.asarray(im).astype(np.float32); al=a[...,3:]/255; pre=np.concatenate([a[...,:3]*al,a[...,3:]],2); r=int(sig*3); k=np.exp(-np.arange(-r,r+1)**2/(2*sig**2)); k/=k.sum()
    for ax in (0,1): pre=np.apply_along_axis(lambda v: np.convolve(np.pad(v,r,mode="edge"),k,"valid"),ax,pre)
    m=np.maximum(pre[...,3:]/255,1e-3); return Image.fromarray(np.concatenate([np.clip(pre[...,:3]/m,0,255),pre[...,3:]],2).astype(np.uint8),"RGBA")
want=sys.argv[3].split(",")
if "wall" in want:
    lit=Image.open(D+"front-lit.png").convert("RGBA"); save(grain(Image.open(D+"front-dim.png").convert("RGBA"),2.6),"wide-wall-dim",82); save(grain(lit,2.6),"wide-wall-lit",82)
    s=lit.resize((lit.width//2,lit.height//2),Image.LANCZOS); save(blur(s,8.0),"wide-wall-soft",78)
if "sky" in want: k=Image.open(D+"sky.png").convert("RGB"); k=ImageEnhance.Contrast(ImageEnhance.Color(k).enhance(1.35)).enhance(1.08); save(grain(k,1.6).convert("RGB"),"wide-sky",80)
if "wing" in want: save(Image.open(D+"wing.png").convert("RGBA"),"wide-wing",84)
