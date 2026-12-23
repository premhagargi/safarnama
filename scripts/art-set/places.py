from kit import *
def frame_clip(i): return f'<clipPath id="c{i}"><path d="M200 34 C300 34 336 70 336 160 C336 250 300 286 200 286 C100 286 64 250 64 160 C64 70 100 34 200 34Z"/></clipPath>'
def place(i, inner): return f'<defs>{frame_clip(i)}</defs><g clip-path="url(#c{i})">{inner}</g>'
def beach():
    return place(1, f'''<rect x="0" y="0" width="400" height="320" fill="{C["sky"]}"/>
<circle cx="258" cy="112" r="36" fill="{C["gold"]}"/>{cloud(130,96,0.8,C["white"])}
<path d="M0 190 H400 V320 H0Z" fill="#6fb3bd"/>
<path d="M0 196 C60 186 120 204 200 194 S340 186 400 196" fill="none" stroke="{C["white"]}" stroke-width="5" opacity=".6"/>
<path d="M0 250 C80 226 160 236 220 252 C280 268 340 246 400 236 V320 H0Z" fill="#f6dfb6"/>
<path d="M120 252 C116 200 120 150 134 120" fill="none" stroke="{C["sk2"]}" stroke-width="10" stroke-linecap="round"/>
<g transform="translate(134 118)" fill="{C["fo2"]}"><path d="M0 0 C-30 -20 -60 -10 -70 10 C-40 -2 -20 0 0 0Z"/><path d="M0 0 C20 -30 54 -30 70 -10 C40 -14 20 -8 0 0Z"/><path d="M0 0 C-10 -34 -36 -46 -54 -40 C-30 -26 -14 -12 0 0Z"/><path d="M0 0 C30 -10 60 4 66 28 C40 10 20 4 0 0Z"/></g>
<g transform="translate(270 262)"><path d="M-40 0 a40 40 0 0 1 80 0Z" fill="{C["cr"]}"/><path d="M-14 0 a14 40 0 0 1 28 0Z" fill="{C["white"]}"/><path d="M0 0 v28" stroke="{C["ink"]}" stroke-width="4"/></g>''')
def desert():
    return place(2, f'''<rect width="400" height="320" fill="#fbe6bd"/>
<circle cx="200" cy="128" r="54" fill="{C["am"]}"/>
<path d="M0 210 C80 160 160 170 230 200 C300 170 360 176 400 196 V320 H0Z" fill="#e8b96a"/>
<path d="M0 250 C100 214 200 224 290 250 C340 236 380 236 400 244 V320 H0Z" fill="#d99a4a"/>
<g transform="translate(96 240)"><path d="M0 0 C-4 -40 2 -76 14 -100" fill="none" stroke="#9a6a3a" stroke-width="10" stroke-linecap="round"/>
<g transform="translate(14 -100)" fill="{C["fo2"]}"><path d="M0 0 C-26 -16 -52 -8 -60 8 C-36 -2 -18 0 0 0Z"/><path d="M0 0 C18 -26 46 -26 60 -8 C34 -12 18 -6 0 0Z"/><path d="M0 0 C-8 -28 -30 -40 -46 -34 C-26 -22 -12 -10 0 0Z"/><path d="M0 0 C26 -8 52 4 56 24 C34 8 18 4 0 0Z"/><path d="M0 0 C-22 4 -40 20 -40 38 C-24 20 -12 10 0 0Z"/></g>
<g fill="{C["am"]}"><circle cx="8" cy="-92" r="5"/><circle cx="18" cy="-90" r="5"/><circle cx="12" cy="-84" r="5"/></g></g>
<g transform="translate(140 246) scale(.92)" fill="#a8642a">
 <path d="M-46 2 C-50 -14 -40 -26 -26 -26 C-16 -58 22 -58 34 -22 C40 -26 44 -36 46 -48 C48 -58 56 -62 64 -60 L74 -56 C80 -54 80 -48 74 -46 L66 -46 C64 -30 60 -12 48 0 C30 8 -30 8 -46 2Z"/>
 <rect x="-38" y="0" width="7" height="30" rx="3.5"/><rect x="-24" y="2" width="7" height="28" rx="3.5"/><rect x="24" y="2" width="7" height="28" rx="3.5"/><rect x="38" y="0" width="7" height="30" rx="3.5"/>
 <path d="M-46 -6 C-54 -2 -56 6 -52 12" fill="none" stroke="#a8642a" stroke-width="4" stroke-linecap="round"/>
</g>
<g transform="translate(300 236)" fill="{C["cr"]}"><rect x="-44" y="-40" width="88" height="44"/><path d="M-16 -40 a16 16 0 0 1 32 0Z"/><rect x="-50" y="-58" width="16" height="62"/><rect x="34" y="-58" width="16" height="62"/><path d="M-50 -58 l8 -10 l8 10Z M34 -58 l8 -10 l8 10Z"/><path d="M-8 4 v-18 a8 8 0 0 1 16 0 v18Z" fill="#d99a4a"/></g>''')
def mountains():
    return place(3, f'''<rect width="400" height="320" fill="#dcecf0"/>
<circle cx="290" cy="96" r="28" fill="{C["gold"]}"/>
<path d="M40 240 L150 90 L230 200 L280 140 L380 250Z" fill="#8fb0c4"/>
<path d="M150 90 L178 128 L160 122 L148 136 L132 116Z" fill="{C["white"]}"/><path d="M280 140 L300 166 L286 162 L276 172 L264 160Z" fill="{C["white"]}"/>
<path d="M0 250 C80 210 160 226 230 240 C300 222 360 224 400 236 V320 H0Z" fill="{C["sage"]}"/>
<path d="M0 280 C100 256 220 262 400 276 V320 H0Z" fill="{C["fo2"]}"/>
<g fill="{C["fo"]}"><path d="M84 262 l14 -40 l14 40Z"/><path d="M104 266 l12 -30 l12 30Z"/><path d="M300 270 l14 -38 l14 38Z"/></g>''')
def city():
    return place(4, f'''<rect width="400" height="320" fill="{C["bl"]}"/>
<circle cx="120" cy="100" r="30" fill="{C["gold"]}"/>
<g fill="{C["ro"]}"><rect x="70" y="160" width="50" height="140"/><rect x="250" y="130" width="46" height="170"/></g>
<g fill="{C["cr"]}"><rect x="118" y="120" width="58" height="180"/><path d="M200 300 V136 a24 24 0 0 1 48 0 V300Z"/><path d="M224 112 v-30" stroke="{C["cr"]}" stroke-width="6"/><rect x="290" y="176" width="54" height="124"/></g>
<g fill="{C["bl"]}" opacity=".9"><rect x="132" y="140" width="10" height="14" rx="2"/><rect x="152" y="140" width="10" height="14" rx="2"/><rect x="132" y="170" width="10" height="14" rx="2"/><rect x="152" y="170" width="10" height="14" rx="2"/><rect x="304" y="196" width="10" height="14" rx="2"/><rect x="322" y="196" width="10" height="14" rx="2"/></g>
<path d="M0 270 H400 V320 H0Z" fill="{C["crd"]}"/>''')
