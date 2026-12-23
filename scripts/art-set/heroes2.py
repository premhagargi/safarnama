import sys; sys.path.insert(0,"/home/claude/hero")
from hero import build
import objects, people
for fn, bg, text, out in [(objects.passport_slot,"#f4b6c2","Still needed for your trip","h-passport"),(objects.refund,"#e9d8c3","Part of your payment is coming back","h-refund"),(people.traveller_camera,"#a9d2da","How was your trip?","h-review")]:
    inner=fn()
    two = len(text) > 26
    build(f"out/{out}.png", bg, text, f'<g transform="translate(160 {290+ (88 if two else 0)}) scale(2.2)">{inner}</g>', H=1030 + (88 if two else 0))
print("ok")
