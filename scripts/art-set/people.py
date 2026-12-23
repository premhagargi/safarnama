from kit import *
def person(skin, skind, hair, top, bottom, shoe=C["ink"], pose="wave", extra_back="", extra_front="", bun=False, longhair=False):
    arm=lambda d,c: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>'
    hand=lambda x,y: f'<circle cx="{x}" cy="{y}" r="12" fill="{skin}"/>'
    if pose=="wave":
        la=arm("M-30 -84 Q-52 -40 -46 -4",top)+hand(-46,2); ra=arm("M30 -84 Q64 -110 66 -150",top)+hand(66,-158)
    elif pose=="camera":
        la=arm("M-30 -84 Q-46 -110 -20 -124",top); ra=arm("M30 -84 Q46 -110 20 -124",top)
    elif pose=="phone":
        la=arm("M-30 -84 Q-52 -40 -46 -4",top)+hand(-46,2); ra=arm("M30 -84 Q56 -110 30 -136",top)+hand(28,-140)
    else:
        la=arm("M-30 -84 Q-52 -40 -46 -4",top)+hand(-46,2); ra=arm("M30 -84 Q52 -40 46 -4",top)+hand(46,2)
    hairback = f'<path d="M-42 -168 C-52 -120 -46 -92 -30 -88 L30 -88 C46 -92 52 -120 42 -168Z" fill="{hair}"/>' if longhair else ""
    bunsvg = f'<circle cx="0" cy="-214" r="18" fill="{hair}"/>' if bun else ""
    return f'''{extra_back}
 <path d="M-26 40 L-30 108 h22 L0 46 L8 108 h22 L26 40Z" fill="{bottom}"/>
 <rect x="-36" y="100" width="32" height="14" rx="7" fill="{shoe}"/><rect x="4" y="100" width="32" height="14" rx="7" fill="{shoe}"/>
 {hairback}
 <path d="M-40 -70 C-40 -94 -24 -100 0 -100 C24 -100 40 -94 40 -70 L36 48 H-36Z" fill="{top}"/>
 <rect x="-9" y="-122" width="18" height="26" rx="9" fill="{skind}"/>
 {bunsvg}
 <circle cx="0" cy="-160" r="40" fill="{skin}"/>
 <path d="M-42 -162 C-46 -204 -16 -210 2 -208 C28 -206 46 -192 42 -162 C26 -170 12 -184 6 -196 C-6 -178 -24 -168 -42 -162Z" fill="{hair}"/>
 <path d="M-16 -158 q5 5 10 0 M6 -158 q5 5 10 0" stroke="{C["ink"]}" stroke-width="4" stroke-linecap="round" fill="none"/>
 <path d="M-8 -142 q8 7 16 0" stroke="{C["ink"]}" stroke-width="4" stroke-linecap="round" fill="none"/>
 <circle cx="-22" cy="-146" r="6" fill="{C["ro"]}" opacity=".45"/><circle cx="22" cy="-146" r="6" fill="{C["ro"]}" opacity=".45"/>
 {la}{ra}{extra_front}'''
def traveller_wave():
    pack=f'<rect x="-50" y="-86" width="100" height="110" rx="26" fill="{C["am"]}"/>'
    return blob(C["sageL"]) + f'<g transform="translate(200 214) scale(.74)">{person(C["sk2"],C["sk2d"],C["hair"],C["cr"],C["fo"],pose="wave",extra_back=pack,bun=True)}</g>' + spark(310,70,11,C["am"]) + spark(96,96,8,C["cr"])
def traveller_camera():
    cam=f'<g transform="translate(0 -128)"><rect x="-34" y="-20" width="68" height="44" rx="10" fill="{C["ink"]}"/><circle r="15" fill="{C["inkS"]}"/><circle r="8" fill="{C["sky"]}"/><rect x="14" y="-28" width="14" height="10" rx="3" fill="{C["ink"]}"/></g>'
    return blob(C["sky"]) + f'<g transform="translate(200 214) scale(.74)">{person(C["sk3"],C["sk3d"],"#6b3a24",C["sage"],C["inkS"],pose="camera",extra_front=cam,longhair=True)}</g>' + spark(318,76,10,C["gold"])
def traveller_phone():
    head=f'<path d="M-38 -166 a38 38 0 0 1 76 0" fill="none" stroke="{C["ink"]}" stroke-width="7"/><rect x="-46" y="-172" width="14" height="26" rx="7" fill="{C["ink"]}"/><rect x="32" y="-172" width="14" height="26" rx="7" fill="{C["ink"]}"/><path d="M-39 -150 q4 30 30 32" fill="none" stroke="{C["ink"]}" stroke-width="4"/><circle cx="-8" cy="-118" r="5" fill="{C["ink"]}"/>'
    return blob(C["bl"]) + f'<g transform="translate(200 214) scale(.74)">{person(C["sk1"],C["sk1d"],C["hair"],C["gold"],C["fo"],pose="still",extra_front=head)}</g>' + spark(308,84,10,C["cr"])
