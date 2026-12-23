import sys, json; sys.path.insert(0,"/home/claude/hero")
from hero import build
import objects, people, birds
from PIL import Image
D="/home/claude/safarnama/public/email/hero"
SET=[ # headline, drawing, colour block, file
 ("Your travel documents", objects.passport_slot, "#f4b6c2", "h-documents"),
 ("Still needed for your trip", objects.passport_slot, "#f4b6c2", "h-still-needed"),
 ("One thing to fix", objects.sent_back, "#f4b6c2", "h-fix"),
 ("Three days to go", objects.before_fly, "#f8d9a0", "h-three-days"),
 ("Part of your payment is coming back", objects.refund, "#e9d8c3", "h-refund"),
 ("Your booking is cancelled", objects.cancelled, "#e9d8c3", "h-cancelled"),
 ("Your verification code", objects.key, "#f2e6d7", "h-code"),
 ("We have your request", objects.chat, "#f4b6c2", "h-request"),
 ("This request is now closed", people.traveller_phone, "#f4b6c2", "h-request-closed"),
 ("How was your trip?", people.traveller_camera, "#a9d2da", "h-review"),
 ("Your membership is confirmed", birds.bird_welcome, "#f3b94a", "h-membership"),
]
out={}
for text, fn, bg, name in SET:
    two = len(text) > 26
    build(f"out/{name}.png", bg, text, f'<g transform="translate(160 {290+(88 if two else 0)}) scale(2.2)">{fn()}</g>', H=1030+(88 if two else 0))
    Image.open(f"out/{name}.png").convert("RGBA").quantize(colors=128,method=Image.FASTOCTREE,dither=Image.NONE).save(f"{D}/{name}.png",optimize=True)
    out[text]={"file":f"{name}.png","bg":bg}
json.dump(out,open("heroes3.json","w"),indent=1)
print(len(out))
