import subprocess
from bird import bird
from kit import C
from PIL import Image, ImageDraw, ImageFont
ticket='<g transform="translate(150 -40) rotate(14)"><rect x="0" y="-22" width="74" height="46" rx="8" fill="#fff6ea"/><rect x="50" y="-22" width="24" height="46" fill="#e55a73"/></g>'
poses=[("Standing","rest","stand","calm",""),("Setting off","glide","none","open",ticket),("Waving","wave","stand","open",""),("Walking, excited","up","walk","open",""),("Resting","rest","none","calm","")]
g="".join(f'<g transform="translate({140+i*240} 230) scale(.62)">{bird(w,f,m,front=fr)}</g>' for i,(_,w,f,m,fr) in enumerate(poses))
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1240 360" width="1240" height="360">{g}</svg>'
open("/tmp/cs.svg","w").write(svg)
subprocess.run(["node","/home/claude/art/render.js","/tmp/cs.svg","/tmp/cs.png","2480"],check=True,capture_output=True)
DM="/root/.fonts/dmsans1.ttf"
def F(s,w): f=ImageFont.truetype(DM,s); f.set_variation_by_axes([w]); return f
S=Image.new("RGB",(2480,1500),(255,250,244)); d=ImageDraw.Draw(S)
d.text((90,70),"The One X Destiny bird",font=F(76,700),fill=(39,38,45))
d.text((90,170),"Made from the sweep in our logo. Same shape, face and colours in every drawing.",font=F(36,400),fill=(95,91,104))
im=Image.open("/tmp/cs.png").convert("RGBA"); S.paste(im,(0,240),im)
for i,(n,*_) in enumerate(poses): d.text((140*2+i*480-110,960),n,font=F(34,600),fill=(39,38,45))
sw=[("Body","#c42746"),("Wing","#9d1834"),("Tail stripe","#e55a73"),("Beak","#e8932a"),("Cheek","#ff9fb0"),("Eye","#27262d")]
for i,(n,h) in enumerate(sw):
    x=90+i*390; d.rounded_rectangle((x,1060,x+90,1150),radius=45,fill=h); d.text((x+110,1070),n,font=F(32,600),fill=(39,38,45)); d.text((x+110,1112),h,font=F(26,400),fill=(95,91,104))
rules=["Round and soft: no outlines, no gradients, no shading.","Eyes: a calm closed curve, or an open dot with one white glint when it's doing something.","Always a gold beak and a pink cheek; the tail always carries the rose stripe.","Use it for moments with feeling: confirmed, visa ready, welcome, page not found. Everything else gets an object, a traveller or a place."]
for i,r in enumerate(rules): d.text((90,1210+i*62),"·  "+r,font=F(32,400),fill=(70,68,77))
S.save("/mnt/project-files/oxd-email/previews/v5-bird-character-sheet.png",optimize=True)
