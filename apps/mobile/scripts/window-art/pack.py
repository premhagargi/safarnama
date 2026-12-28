"""Rendered layers to the app's pictures: crops, a blurred frame for when it's too close to focus on, glass, haze and light."""
from PIL import ImageEnhance, Image, ImageFilter, ImageDraw, ImageChops
import numpy as np, os
import sys
D=sys.argv[1]+"/"; O=os.path.join(os.path.dirname(__file__),"../../assets/window/"); os.makedirs(O,exist_ok=True)
U=420; rng=np.random.default_rng(7)
def grain(im,a):
    x=np.asarray(im.convert("RGBA")).astype(np.float32); h,w=x.shape[:2]
    # Moulded plastic: a fine speckle, slightly larger dimples, and wear that isn't even
    d=np.asarray(Image.fromarray(rng.normal(0,1,(h//2,w//2)).astype(np.float32),"F").resize((w,h),Image.BICUBIC)); n=((rng.normal(0,1,(h,w))*.6+d*.9)*a+(fbm(w,h,260,4,5)-.5)*a*4)[...,None]; x[...,:3]=np.clip(x[...,:3]+n,0,255); return Image.fromarray(x.astype(np.uint8),"RGBA")
def save(im,name,q=82): im.save(O+name+".webp",quality=q,method=6,alpha_quality=90); print(name,im.size,os.path.getsize(O+name+".webp")//1024,"KB")
def crop(im,w,h): a,b=im.size; w,h=int(w*U),int(h*U); return im.crop(((a-w)//2,(b-h)//2,(a+w)//2,(b+h)//2))
def fbm(w,h,s,o=6,seed=1):
    r=np.random.default_rng(seed); t=np.zeros((h,w),np.float32); a=1; tot=0
    for i in range(o):
        gw,gh=max(2,int(w/s*2**i)),max(2,int(h/s*2**i)); g=Image.fromarray(r.random((gh+1,gw+1)).astype(np.float32),"F").resize((w,h),Image.BICUBIC); t+=np.asarray(g)*a; tot+=a; a*=.52
    return t/tot
def sm(x,a,b): k=np.clip((x-a)/(b-a),0,1); return k*k*(3-2*k)
sky=Image.open(D+"sky.png").convert("RGB"); sky=ImageEnhance.Contrast(ImageEnhance.Color(sky).enhance(1.35)).enhance(1.08); save(grain(sky,1.6).convert("RGB"),"sky",80)
save(Image.open(D+"wing.png").convert("RGBA"),"wing",84)
dim=Image.open(D+"front-dim.png").convert("RGBA"); lit=Image.open(D+"front-lit.png").convert("RGBA")
save(grain(dim,3.6),"wall-dim",88); save(grain(lit,3.6),"wall-lit",88)
# Out of focus: soft, and the lens splits its edges slightly into red and blue.
s=lit.resize((lit.width//3,lit.height//3),Image.LANCZOS); a=np.asarray(s).astype(np.float32); al=a[...,3:]/255; pre=np.concatenate([a[...,:3]*al,a[...,3:]],2)
k=np.exp(-np.arange(-27,28)**2/(2*9.0**2)); k/=k.sum()
def blur(c):
    for ax in (0,1): c=np.apply_along_axis(lambda v: np.convolve(np.pad(v,27,mode="edge"),k,"valid"),ax,c)
    return Image.fromarray(c.astype(np.float32),"F")
chans=[blur(pre[...,i]) for i in range(4)]
def zoom(im,k): w,h=im.size; return im.transform((w,h),Image.AFFINE,(1/k,0,w/2*(1-1/k),0,1/k,h/2*(1-1/k)),Image.BICUBIC)
r,g,b,A=zoom(chans[0],0.985),chans[1],zoom(chans[2],1.015),chans[3]; An=np.asarray(A); M=np.maximum(An/255,1e-3)
out=np.stack([np.clip(np.asarray(c)/M,0,255) for c in (r,g,b)]+[An],2).astype(np.uint8); save(Image.fromarray(out,"RGBA"),"wall-soft",80)
for n in ("dim","lit"): save(crop(Image.open(D+f"reveal-{n}.png").convert("RGBA"),1.5,1.9),f"reveal-{n}",82)
save(crop(Image.open(D+"shade.png").convert("RGBA"),1.1,1.6),"shade",82)
# Glass: two broad reflections, dust and hairline scratches
W,H=int(1.0*U),int(1.42*U); y,x=np.mgrid[0:H,0:W].astype(np.float32); u=(x/W*1.0+y/H*0.62); band=sm(u,.34,.40)*(1-sm(u,.56,.60))*.17+sm(u,.655,.67)*(1-sm(u,.70,.715))*.11
band*=.65+.7*fbm(W,H,300,4,3); al=band*255; sc=Image.new("L",(W*2,H*2),0); d=ImageDraw.Draw(sc)
for _ in range(34):
    cx,cy=rng.random()*W*2,rng.random()*H*2; an=rng.normal(.5,.5); L=rng.uniform(14,90); d.line((cx,cy,cx+L*np.cos(an),cy+L*np.sin(an)),fill=int(rng.uniform(20,70)),width=1)
for _ in range(150): cx,cy=rng.random()*W*2,rng.random()*H*2; q=rng.uniform(.6,1.8); d.ellipse((cx-q,cy-q,cx+q,cy+q),fill=int(rng.uniform(25,95)))
al=np.maximum(al,np.asarray(sc.resize((W,H),Image.LANCZOS)).astype(np.float32)); gl=np.zeros((H,W,4),np.uint8); gl[...,:3]=(255,250,242); gl[...,3]=np.clip(al,0,255); save(Image.fromarray(gl,"RGBA"),"glass",80)
# A wisp of cloud that goes by close
W,H=520,960; y,x=np.mgrid[0:H,0:W].astype(np.float32); n=fbm(W,H,230,7,11); lo=sm(y/H,.36,.80); al=sm(n+lo*.34,.60,.86)*(1-sm(y/H,.9,1.0)*.0); lit2=np.clip(.5+(n-np.roll(n,14,0))*5,0,1); c0=np.array([176,196,222]);c1=np.array([255,246,234]); rgb=c0+(c1-c0)*lit2[...,None]
save(Image.fromarray(np.dstack([rgb,al*235]).astype(np.uint8),"RGBA").filter(ImageFilter.GaussianBlur(1.6)),"wisp",76)
# Light: strong in the middle, falls off softly. Dithered so it never bands.
S=420; y,x=np.mgrid[0:S,0:S].astype(np.float32); r=np.hypot(x-S/2,y-S/2)/(S/2); a=np.clip(1-r,0,1)**1.7; a=a*255+rng.uniform(-.8,.8,a.shape); c=np.zeros((S,S,4),np.uint8); c[...,:3]=(np.array([255,232,200])+(np.array([255,252,246])-np.array([255,232,200]))*np.clip(1-r*1.4,0,1)[...,None]); c[...,3]=np.clip(a,0,255); save(Image.fromarray(c,"RGBA"),"glow",84)
