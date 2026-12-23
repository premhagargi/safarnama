from kit import *
from bird import bird
B = lambda t, *a, **k: f'<g transform="{t}">{bird(*a, **k)}</g>'
def bird_welcome():
    return blob(C["bl"]) + B("translate(206 178) scale(.78)", "wave", "stand", "open") + spark(96,84,11,C["cr"]) + spark(318,240,8,C["am"]) + dot(330,96,6,C["ro"])
def bird_lost():
    m = (f'<g transform="translate(86 6) rotate(8)"><path d="M-56 -40 l38 -8 l38 8 l38 -8 v78 l-38 8 l-38 -8 l-38 8Z" fill="{C["white"]}"/>'
         f'<path d="M-18 -48 v78 l38 8 v-78Z" fill="{C["cream"]}"/>'
         f'<path d="M-44 12 C-30 -10 -6 20 8 0 C20 -16 36 -6 40 -24" fill="none" stroke="{C["ro"]}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>'
         f'<circle cx="44" cy="-26" r="5" fill="{C["cr"]}"/></g>')
    hold = f'<path d="M-6 -10 C20 -20 52 -6 60 14 C50 30 24 32 0 22 C-16 14 -18 -4 -6 -10Z" fill="{C["crd"]}"/>'
    return blob(C["sky"]) + B("translate(190 182) rotate(-6) scale(.76)", "none", "stand", "open", front=m+hold) + \
        f'<path d="M300 70 q16 -22 30 -6 q10 14 -8 24 q-10 6 -8 18" fill="none" stroke="{C["skyD"]}" stroke-width="8" stroke-linecap="round"/><circle cx="314" cy="122" r="6" fill="{C["skyD"]}"/>'
def bird_sleeping():
    z = lambda x,y,s: f'<path transform="translate({x} {y}) scale({s})" d="M-10 -10 h20 l-20 20 h20" fill="none" stroke="{C["skyD"]}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
    return blob(C["sand"]) + f'<ellipse cx="200" cy="258" rx="120" ry="16" fill="{C["sandD"]}"/>' + B("translate(196 196) scale(.72)", "rest", "none", "calm") + z(310,96,1.1) + z(338,64,0.8) + z(356,40,0.6)
def bird_celebrate():
    conf = "".join(f'<rect x="{x}" y="{y}" width="12" height="20" rx="4" fill="{c}" transform="rotate({r} {x} {y})"/>' for x,y,c,r in [(80,80,C["gold"],20),(120,46,C["sage"],-30),(300,60,C["ro"],40),(330,120,C["am"],-20),(70,170,C["ro"],-40),(340,200,C["sage"],30),(250,36,C["gold"],10)])
    up2 = f'<path d="M-30 -40 C-60 -96 -50 -150 -10 -180 C0 -130 8 -86 10 -40Z" fill="#7d1429"/>'
    return blob("#fbe6bd") + conf + B("translate(206 196) scale(.74)", "up", "walk", "open", back=up2)
