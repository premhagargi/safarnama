"""Builds an email hero: one picture holding the colour block, logo, headline and
the bird, with a curved bottom that is see-through so the card shows below."""
import subprocess, sys, json
from PIL import Image, ImageDraw, ImageFont
from bird import *
W=1200
DM="/root/.fonts/dmsans1.ttf"
def mix(h,t):
    c=[int(h[i:i+2],16) for i in (1,3,5)]; return "#%02x%02x%02x"%tuple(round(x+(255-x)*t) for x in c)
def headline(draw, text, y, size, color, maxw=980):
    f=ImageFont.truetype(DM,size); f.set_variation_by_axes([720])
    track=-0.025*size
    def wd(s): return sum(f.getlength(c) for c in s)+track*(len(s)-1)
    words=text.split(); lines=[]; cur=""
    for w_ in words:
        t=(cur+" "+w_).strip()
        if wd(t)<=maxw or not cur: cur=t
        else: lines.append(cur); cur=w_
    lines.append(cur)
    for i,l in enumerate(lines):
        x=(W-wd(l))/2
        for ch in l:
            draw.text((x,y+i*size*1.1),ch,font=f,fill=color); x+=f.getlength(ch)+track
    return y+len(lines)*size*1.1
def build(out, bg, text, scene, H=1000, curve=80, ink=(39,38,45,255), logo_file="logo-dark.png"):
    sun=mix(bg,0.42)
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<path d="M0 0 H{W} V{H-curve-10} C{W*0.75} {H+4} {W*0.25} {H+4} 0 {H-curve-10}Z" fill="{bg}"/>
<g transform="translate(0 40)">{scene.replace("SUN",sun).replace("BG",bg)}</g>
</svg>'''
    open("/tmp/_hero.svg","w").write(svg)
    subprocess.run(["node","/home/claude/art/render.js","/tmp/_hero.svg","/tmp/_hero.png",str(W)],check=True,capture_output=True)
    im=Image.open("/tmp/_hero.png").convert("RGBA")
    logo=Image.open("/home/claude/safarnama/public/brand/"+logo_file).convert("RGBA"); logo=logo.crop(logo.getbbox())
    lw=250; logo=logo.resize((lw,round(logo.height*lw/logo.width)),Image.LANCZOS)
    im.alpha_composite(logo,((W-lw)//2,58))
    d=ImageDraw.Draw(im)
    headline(d,text.replace("'","\u2019"),170,80,ink)
    im.save(out,optimize=True)
