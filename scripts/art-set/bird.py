# The One X Destiny bird: a plump dove drawn from the logo's sweep. Soft, round,
# no outlines. Drawn around (0,0); head at the right, tail sweeping up-left.
BEAK="#e8932a"; CR="#c42746"; CRD="#9d1834"; RO="#e55a73"; CREAM="#fff6ea"; INK="#27262d"; BLUSH="#ff9fb0"
BODY="M104 -64 C86 -124 0 -128 -22 -74 C-38 -40 -96 -54 -176 -104 C-162 -22 -118 46 -60 82 C-14 110 74 104 104 46 C122 10 120 -30 104 -64Z"
TAILSTRIPE="M-168 -94 C-132 -52 -96 -34 -52 -30 C-58 -18 -64 -10 -72 -4 C-112 -14 -146 -46 -168 -94Z"
def wing(kind):
    if kind=="up":   return f'<path d="M-10 -20 C-30 -96 4 -150 64 -176 C54 -120 52 -66 30 -14 C18 8 -2 6 -10 -20Z" fill="{CRD}"/>'
    if kind=="glide": return f'<path d="M30 -34 C40 -96 10 -160 -56 -206 C-70 -196 -84 -184 -76 -168 C-92 -156 -94 -138 -82 -126 C-96 -110 -88 -88 -66 -80 C-40 -70 -20 -60 -6 -40 C8 -20 26 -14 30 -34Z" fill="{CRD}"/>'
    if kind=="hold": return f'<path d="M-40 -12 C-2 -40 52 -26 62 10 C66 34 46 46 20 44 C-14 42 -46 24 -40 -12Z" fill="{CRD}"/>'
    if kind=="none": return ""
    if kind=="wave": return f'<path transform="translate(-58 6) rotate(-8)" d="M6 -24 C10 -80 48 -128 104 -150 C110 -136 104 -124 112 -112 C100 -104 100 -90 104 -80 C76 -60 50 -24 30 -4 C16 8 2 2 6 -24Z" fill="{CRD}"/>'
    return f'<path d="M-46 -14 C-6 -42 56 -26 62 10 C64 36 30 52 -12 46 C-44 40 -74 26 -96 6 C-78 -2 -62 -6 -46 -14Z" fill="{CRD}"/>'
def feet(kind):
    if kind=="walk": return f'<path d="M-6 96 l-16 26 m0 0 h-16 M34 94 l10 26 m0 0 h16" stroke="{CRD}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
    if kind=="none": return ""
    if kind=="wave": return f'<path transform="translate(-58 6) rotate(-8)" d="M6 -24 C10 -80 48 -128 104 -150 C110 -136 104 -124 112 -112 C100 -104 100 -90 104 -80 C76 -60 50 -24 30 -4 C16 8 2 2 6 -24Z" fill="{CRD}"/>'
    return f'<path d="M0 98 v24 m0 0 h-14 M34 94 v28 m0 0 h14" stroke="{CRD}" stroke-width="9" stroke-linecap="round" fill="none"/>'
def face(mood="calm"):
    eye = f'<path d="M58 -66 Q70 -54 82 -66" stroke="{INK}" stroke-width="7" stroke-linecap="round" fill="none"/>' if mood!="open" else f'<circle cx="70" cy="-62" r="7.5" fill="{INK}"/><circle cx="72.5" cy="-64.5" r="2.4" fill="{CREAM}"/>'
    return eye+f'<circle cx="86" cy="-32" r="12" fill="{BLUSH}" opacity=".85"/><path d="M112 -60 L150 -46 Q155 -42 150 -38 L112 -26Z" fill="{BEAK}"/>'
def bird(w="rest", f="stand", mood="calm", flip=False, front="", back=""):
    t=' transform="scale(-1 1)"' if flip else ""
    far = f'<path d="M-10 -60 C-14 -120 -54 -180 -124 -214 C-136 -204 -148 -190 -140 -176 C-156 -162 -154 -142 -140 -134 C-150 -116 -132 -96 -106 -90 C-70 -86 -40 -76 -10 -60Z" fill="#7d1429"/>' if w=="glide" else ""
    return f'<g{t}>{back}{far}{feet(f)}<path d="{BODY}" fill="{CR}"/><path d="{TAILSTRIPE}" fill="{RO}"/>{wing(w)}{face(mood)}{front}</g>'
