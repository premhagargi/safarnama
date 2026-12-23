# Plain colour-block heroes for emails that have no drawing yet: logo + headline.
import json
from PIL import Image, ImageDraw, ImageFont
from hero import build, headline, DM
PLAIN = {
  "Your verification code": ("code", "#f2e6d7"),
  "One thing to fix": ("fix", "#f7c9d1"),
  "Your travel documents": ("documents", "#f7c9d1"),
  "Still needed for your trip": ("still-needed", "#f7c9d1"),
  "Three days to go": ("three-days", "#f8dfae"),
  "Your booking is cancelled": ("cancelled", "#f2e6d7"),
  "Part of your payment is coming back": ("refund", "#f2e6d7"),
  "How was your trip?": ("review", "#9cc3a5"),
  "We have your request": ("request", "#f2e6d7"),
  "This request is now closed": ("request-closed", "#f2e6d7"),
  "Your membership is confirmed": ("membership", "#f3b94a"),
}
def lines(text):
    d = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
    end = headline(d, text, 0, 80, (0, 0, 0, 0))
    return round(end / 88)
out = {}
for text, (slug, bg) in PLAIN.items():
    n = lines(text.replace("'", "\u2019"))
    H = 360 + 88 * (n - 1)
    build(f"plain-{slug}.png", bg, text, "", H=H, curve=50)
    out[text] = {"file": f"plain-{slug}.png", "bg": bg}
json.dump(out, open("plain.json", "w"), indent=1)
print(len(out))
