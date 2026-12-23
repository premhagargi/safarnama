"""
Draws the fixed email headlines as pictures in DM Sans Bold (SIL Open Font
License), because Gmail on the web shows only its own fonts. Crimson reads on a white card and on a darkened one, so the picture
needs no edge. The same words go in the alt text, styled, so a blocked picture still
reads as the headline.

Run: python3 scripts/email/headlines.py /path/to/DMSans-variable.ttf
Writes public/email/h/<slug>.png and src/lib/email-headlines.ts.
"""
import json, re, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HEADLINES = [
    "You're going", "Your visa is ready", "Your verification code", "One thing to fix",
    "Your travel documents", "Still needed for your trip", "Three days to go",
    "Your booking is cancelled", "Part of your payment is coming back", "How was your trip?",
    "We have your request", "This request is now closed", "Your membership is confirmed",
]
SCALE = 2          # drawn at twice the size it shows, for sharp phones
SIZE = 32          # shown size in px
MAX_W = 520        # shown width the text may take
TRACK = -0.022     # letter spacing, in em
INK = (212, 57, 92, 255)  # #d4395c, a lighter crimson: 4.6:1 on white, 3.6:1 on a darkened card

font_path = sys.argv[1]
font = ImageFont.truetype(font_path, SIZE * SCALE)
try:
    font.set_variation_by_axes([720])
except Exception:
    pass

def width(text):
    return sum(font.getlength(c) for c in text) + TRACK * SIZE * SCALE * (len(text) - 1)

def wrap(text):
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if width(trial) <= MAX_W * SCALE or not cur:
            cur = trial
        else:
            lines.append(cur); cur = w
    lines.append(cur)
    return lines

def render(text):
    text = text.replace("'", "\u2019")
    lines = wrap(text)
    lh = round(SIZE * 1.14 * SCALE)
    pad = 6 * SCALE
    w = round(max(width(l) for l in lines)) + 2 * pad
    h = lh * len(lines) + 2 * pad + round(SIZE * 0.14 * SCALE)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    asc = font.getmetrics()[0]
    for i, line in enumerate(lines):
        x = pad
        y = pad + i * lh + (lh - SIZE * SCALE) // 2 - (asc - SIZE * SCALE * 0.95)
        for c in line:
            d.text((x, y), c, font=font, fill=INK)
            x += font.getlength(c) + TRACK * SIZE * SCALE
    # Trim to the letters so the picture lines up with the text margin below.
    box = im.getbbox()
    im = im.crop((box[0], 0, box[2] + SCALE, h))
    return im, len(lines)

entries = {}
for text in HEADLINES:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    img, n = render(text)
    img.save(f"public/email/h/{slug}.png", optimize=True)
    entries[text] = {"file": f"{slug}.png", "width": round(img.width / SCALE), "height": round(img.height / SCALE)}

with open("src/lib/email-headlines.ts", "w") as f:
    f.write("// Written by scripts/email/headlines.py. Do not edit by hand.\n")
    f.write("export const EMAIL_HEADLINES: Record<string, { file: string; width: number; height: number }> = ")
    f.write(json.dumps(entries, indent=2))
    f.write(";\n")
print(len(entries), "headlines")
