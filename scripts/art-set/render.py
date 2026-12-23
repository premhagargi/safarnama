import sys, subprocess, importlib
from kit import svg
mods = [importlib.import_module(m) for m in ("objects","people","birds","places")]
names = sys.argv[1:]
from PIL import Image
for n in names:
    for m in mods:
        if hasattr(m, n):
            open(f"out/{n}.svg","w").write(svg(getattr(m,n)(), label=n))
            subprocess.run(["node","/home/claude/art/render.js",f"out/{n}.svg",f"out/{n}.png","800"],check=True,capture_output=True)
ims=[Image.open(f"out/{n}.png").convert("RGBA") for n in names]
W=400; cols=3; rows=(len(ims)+cols-1)//cols
sheet=Image.new("RGB",(W*cols,320*rows),"white")
for i,im in enumerate(ims): sheet.paste(im.resize((400,320)),( (i%cols)*W,(i//cols)*320),im.resize((400,320)))
sheet.save("/tmp/sheet.png")
