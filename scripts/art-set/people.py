from kit import *
# Travellers: waist-up, soft and round like the bird. Big head, generous body,
# one clear gesture. The body is clipped to the backdrop so it ends softly.
def bust(i, bg, skin, skind, hair, top, topd, face_extra="", hair_svg=None, arms="", props_back="", props_front="", lean=0, inner=""):
    clip = f'<clipPath id="b{i}"><path d="M200 42 C292 42 318 88 318 160 C318 236 290 272 200 272 C110 272 82 236 82 160 C82 88 108 42 200 42Z"/></clipPath>'
    hair_svg = hair_svg or f'<path d="M150 112 C146 62 182 46 206 48 C238 50 256 70 254 108 C238 96 222 84 214 70 C202 92 176 104 150 112Z" fill="{hair}"/>'
    return f'''<defs>{clip}</defs>
<path d="M200 42 C292 42 318 88 318 160 C318 236 290 272 200 272 C110 272 82 236 82 160 C82 88 108 42 200 42Z" fill="{bg}"/>
<g clip-path="url(#b{i})"><g transform="rotate({lean} 200 260)">
 {props_back}
 <path d="M108 300 C108 222 140 196 200 196 C260 196 292 222 292 300Z" fill="{top}"/>
 <path d="M178 196 C184 214 216 214 222 196Z" fill="{topd}"/>
 <rect x="186" y="164" width="28" height="40" rx="14" fill="{skind}"/>
 {inner}
</g></g>
<g transform="rotate({lean} 200 260)">
 <circle cx="202" cy="118" r="56" fill="{skin}"/>
 {hair_svg}
 <path d="M178 124 q6 6 12 0 M212 124 q6 6 12 0" stroke="{C["ink"]}" stroke-width="4.5" stroke-linecap="round" fill="none"/>
 <path d="M192 146 q10 9 20 0" stroke="{C["ink"]}" stroke-width="4.5" stroke-linecap="round" fill="none"/>
 <circle cx="170" cy="140" r="8" fill="{C["ro"]}" opacity=".45"/><circle cx="234" cy="140" r="8" fill="{C["ro"]}" opacity=".45"/>
 {face_extra}
 {arms}{props_front}
</g>'''
def arm(d, c, w=30): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def hand(x, y, c, r=15): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
def traveller_wave():
    bun = f'<circle cx="206" cy="54" r="20" fill="{C["hair"]}"/>'
    straps = f'<path d="M140 210 C150 240 150 270 146 300 M260 210 C250 240 250 270 254 300" stroke="{C["am"]}" stroke-width="12" fill="none"/>'
    arms = arm("M272 220 C300 200 312 160 308 118", C["cr"]) + hand(308,104,C["sk2"])
    hair = bun + f'<path d="M148 112 C144 66 178 50 204 52 C236 54 258 74 256 110 C240 98 224 86 214 74 C200 96 174 106 148 112Z" fill="{C["hair"]}"/>'
    return bust(1, C["sageL"], C["sk2"], C["sk2d"], C["hair"], C["cr"], C["crd"], hair_svg=hair, arms=arms, props_back=straps, lean=-4) + spark(96,82,11,C["am"]) + spark(330,226,8,C["cr"])
def traveller_camera():
    hair = f'<path d="M144 116 C136 60 176 42 206 44 C242 46 264 70 260 118 C262 160 256 196 246 210 C244 170 238 130 230 100 C210 104 180 100 160 90 C154 110 152 150 156 206 C144 190 140 150 144 116Z" fill="#6b3a24"/>'
    cam = f'''<g transform="translate(206 232) rotate(-6)">
     <rect x="-58" y="-34" width="116" height="74" rx="18" fill="{C["ink"]}"/><rect x="-30" y="-46" width="40" height="16" rx="6" fill="{C["ink"]}"/>
     <circle r="26" fill="{C["inkS"]}"/><circle r="15" fill="{C["sky"]}"/><circle cx="-5" cy="-5" r="5" fill="{C["white"]}"/>
     <circle cx="40" cy="-18" r="6" fill="{C["ro"]}"/></g>'''
    sleeves = arm("M130 300 C126 262 140 240 160 236", C["sage"]) + arm("M272 300 C276 262 262 240 246 236", C["sage"])
    hands = hand(156,236,C["sk3"]) + hand(252,238,C["sk3"])
    return bust(2, C["sky"], C["sk3"], C["sk3d"], "#6b3a24", C["sage"], "#86b391", hair_svg=hair, props_front=cam+hands, lean=3, inner=sleeves) + spark(326,80,11,C["gold"]) + spark(84,214,8,C["white"])
def traveller_phone():
    hs = f'''<path d="M144 112 a58 58 0 0 1 116 0" fill="none" stroke="{C["ink"]}" stroke-width="9"/>
     <rect x="134" y="104" width="22" height="40" rx="11" fill="{C["ink"]}"/><rect x="248" y="104" width="22" height="40" rx="11" fill="{C["ink"]}"/>
     <path d="M146 140 C148 168 168 178 190 176" fill="none" stroke="{C["ink"]}" stroke-width="6" stroke-linecap="round"/><circle cx="192" cy="176" r="8" fill="{C["ink"]}"/>'''
    hair = f'<path d="M150 108 C148 70 176 54 204 54 C232 54 256 70 254 106 C240 92 226 86 204 86 C182 86 164 94 150 108Z" fill="{C["hair"]}"/>'
    left = arm("M120 300 C116 270 124 250 136 244", C["gold"])
    arms = arm("M276 252 C296 232 300 206 292 188", C["gold"]) + hand(292,176,C["sk1"])
    thumb = f'<rect x="284" y="150" width="14" height="26" rx="7" fill="{C["sk1"]}"/>'
    return bust(3, C["bl"], C["sk1"], C["sk1d"], C["hair"], C["gold"], C["am"], hair_svg=hair, face_extra=hs, arms=thumb+arms, inner=left) + spark(96,92,10,C["cr"]) + dot(328,232,6,C["ro"])
