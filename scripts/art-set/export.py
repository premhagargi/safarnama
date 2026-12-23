import subprocess, os, importlib
from kit import svg
from PIL import Image, ImageDraw, ImageFont
OUT="/mnt/project-files/oxd-art"; os.makedirs(OUT+"/svg",exist_ok=True); os.makedirs(OUT+"/png",exist_ok=True)
mods=[importlib.import_module(m) for m in ("objects","people","birds","places")]
ITEMS=[
 ("bird_welcome","Welcome","Sign-up done page, membership email","bird"),
 ("bird_lost","Lost with a map","Page not found","bird"),
 ("passport_slot","Passport waiting","Passport reminder email","object"),
 ("docs_received","Pages in, ticked","Documents received: email and page","object"),
 ("sent_back","Part to fix","Passport or visa sent back email","object"),
 ("before_fly","Window seat","Before-you-fly email","object"),
 ("refund","Money coming back","Refund email","object"),
 ("cancelled","Map folded away","Cancellation email and page","object"),
 ("key","Key","Sign-in code email","object"),
 ("chat","Two bubbles","Support reply email","object"),
 ("traveller_phone","On the line","Support ticket sent page","traveller"),
 ("envelope","Letter on its way","Newsletter joined page","object"),
 ("traveller_camera","Holding the moment","Review request email","traveller"),
 ("traveller_wave","Back home, waving","Review thanks page","traveller"),
 ("empty_suitcase","Blank tag","No trips yet","object"),
 ("postcard","Blank postcard","No saved trips","object"),
 ("binoculars","Looking further","No search results","object"),
 ("offline","Broken trail","Offline","object"),
 ("beach","Beach","Newsletter, Thailand and Vietnam","place"),
 ("desert","Desert","Newsletter, Dubai and Jaisalmer","place"),
 ("mountains","Mountains","Newsletter, Spiti and Meghalaya","place"),
 ("city","City","Newsletter, Singapore and Malaysia","place"),
 ("bird_celebrate","Celebrating","Spare: social posts, stickers","bird"),
 ("bird_sleeping","Resting","Spare: stickers, quiet days","bird"),
]
def fn(n):
    for m in mods:
        if hasattr(m,n): return getattr(m,n)
for n,*_ in ITEMS:
    open(f"{OUT}/svg/{n}.svg","w").write(svg(fn(n)(),label=n.replace("_"," ")))
    subprocess.run(["node","/home/claude/art/render.js",f"{OUT}/svg/{n}.svg",f"{OUT}/png/{n}.png","1600"],check=True,capture_output=True)
DM="/root/.fonts/dmsans1.ttf"
def F(sz,w):
    f=ImageFont.truetype(DM,sz); f.set_variation_by_axes([w]); return f
cols=4; cw=520; ch=520; pad=60
rows=(len(ITEMS)+cols-1)//cols
sheet=Image.new("RGB",(cols*cw+2*pad, rows*ch+2*pad+150),(255,250,244))
d=ImageDraw.Draw(sheet)
d.text((pad,pad-10),"One X Destiny drawings: chosen by use case",font=F(52,700),fill=(39,38,45))
d.text((pad,pad+62),"Soft, round, flat, no outlines. The bird for moments with feeling; objects, travellers and places for the rest.",font=F(26,400),fill=(95,91,104))
tag={"bird":(196,39,70),"object":(31,58,46),"traveller":(214,138,30),"place":(80,140,160)}
for i,(n,name,where,kind) in enumerate(ITEMS):
    x=pad+(i%cols)*cw; y=pad+150+(i//cols)*ch
    im=Image.open(f"{OUT}/png/{n}.png").convert("RGBA").resize((460,368),Image.LANCZOS)
    sheet.paste(im,(x+20,y),im)
    d.text((x+24,y+376),name,font=F(30,700),fill=(39,38,45))
    d.text((x+24,y+416),where,font=F(23,400),fill=(95,91,104))
    d.rounded_rectangle((x+24,y+452,x+24+16*len(kind)+28,y+484),radius=16,fill=tag[kind])
    d.text((x+38,y+455),kind,font=F(20,600),fill=(255,255,255))
sheet.save("/mnt/project-files/oxd-email/previews/v5-set-overview.png",optimize=True)
print(sheet.size)
