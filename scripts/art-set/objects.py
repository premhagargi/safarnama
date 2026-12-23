from kit import *
def passport_slot():
    return blob(C["bl"]) + f'''
<g transform="translate(200 168) rotate(-6)">
 <rect x="-118" y="-86" width="236" height="168" rx="18" fill="{C["crd"]}"/>
 <rect x="-112" y="-92" width="112" height="168" rx="14" fill="{C["cr"]}"/>
 <circle cx="-56" cy="-26" r="26" fill="none" stroke="{C["gold"]}" stroke-width="6"/>
 <path d="M-82 -26 h52 M-56 -52 c-14 16 -14 36 0 52 c14 -16 14 -36 0 -52" fill="none" stroke="{C["gold"]}" stroke-width="5"/>
 <rect x="-84" y="22" width="56" height="9" rx="4.5" fill="{C["gold"]}"/>
 <rect x="0" y="-92" width="112" height="168" rx="14" fill="{C["cream"]}"/>
 <rect x="16" y="-72" width="48" height="60" rx="10" fill="none" stroke="{C["ro"]}" stroke-width="4" stroke-dasharray="7 7"/>
 <path d="M40 -52 v20 M30 -42 h20" stroke="{C["ro"]}" stroke-width="5" stroke-linecap="round"/>
 <rect x="16" y="6" width="80" height="8" rx="4" fill="{C["sandD"]}"/><rect x="16" y="24" width="60" height="8" rx="4" fill="{C["sandD"]}"/><rect x="16" y="42" width="70" height="8" rx="4" fill="{C["sandD"]}"/>
</g>
{spark(318,70,12,C["cr"])}{spark(80,92,9,C["gold"])}{dot(330,246,6,C["ro"])}'''
def docs_received():
    return blob(C["sageL"]) + f'''
<g transform="translate(196 176)">
 <path d="M-120 -56 a14 14 0 0 1 14 -14 h62 l18 18 h126 a14 14 0 0 1 14 14 v118 a14 14 0 0 1 -14 14 h-206 a14 14 0 0 1 -14 -14Z" fill="{C["am"]}"/>
 <g transform="rotate(-8)"><rect x="-86" y="-108" width="132" height="150" rx="12" fill="{C["white"]}"/><rect x="-66" y="-86" width="70" height="9" rx="4.5" fill="{C["sandD"]}"/><rect x="-66" y="-66" width="92" height="9" rx="4.5" fill="{C["sandD"]}"/></g>
 <g transform="rotate(7)"><rect x="-40" y="-112" width="132" height="150" rx="12" fill="{C["cream"]}"/><rect x="-20" y="-90" width="60" height="9" rx="4.5" fill="{C["sandD"]}"/><rect x="-20" y="-70" width="88" height="9" rx="4.5" fill="{C["sandD"]}"/><rect x="-20" y="-50" width="72" height="9" rx="4.5" fill="{C["sandD"]}"/></g>
 <path d="M-128 -18 a12 12 0 0 1 12 -12 h236 a12 12 0 0 1 12 12 l-10 92 a14 14 0 0 1 -14 12 h-212 a14 14 0 0 1 -14 -12Z" fill="{C["gold"]}"/>
 <circle cx="106" cy="-86" r="34" fill="{C["fo2"]}"/><path d="M90 -86 l11 11 l22 -24" fill="none" stroke="{C["white"]}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
</g>
{spark(84,74,10,C["fo2"])}{dot(326,258,6,C["am"])}'''
def before_fly():
    return blob("#fbe6bd") + f'''
<g transform="translate(150 152)">
 <rect x="-78" y="-112" width="156" height="204" rx="64" fill="{C["sand"]}"/>
 <rect x="-60" y="-94" width="120" height="168" rx="52" fill="{C["sky"]}"/>
 <circle cx="22" cy="-44" r="22" fill="{C["gold"]}"/>
 {cloud(-18,20,0.9,C["white"])}{cloud(34,-6,0.55,C["white"])}
 <path d="M-60 40 h120 v6 a52 52 0 0 1 -52 28 h-16 a52 52 0 0 1 -52 -28Z" fill="{C["skyD"]}"/>
</g>
<g transform="translate(272 196) rotate(4)">
 <path d="M-22 -86 v-20 a10 10 0 0 1 10 -10 h24 a10 10 0 0 1 10 10 v20" fill="none" stroke="{C["crdd"]}" stroke-width="9" stroke-linecap="round"/>
 <rect x="-56" y="-86" width="112" height="150" rx="20" fill="{C["cr"]}"/>
 <rect x="-28" y="-86" width="10" height="150" fill="{C["crd"]}"/><rect x="18" y="-86" width="10" height="150" fill="{C["crd"]}"/>
 <circle cx="-2" cy="-30" r="16" fill="{C["gold"]}"/><rect x="10" y="10" width="36" height="22" rx="6" fill="{C["sage"]}" transform="rotate(10 28 21)"/>
 <circle cx="-34" cy="72" r="9" fill="{C["ink"]}"/><circle cx="34" cy="72" r="9" fill="{C["ink"]}"/>
</g>
{spark(336,74,11,C["am"])}'''
def refund():
    return blob(C["sand"]) + f'''
<g transform="translate(196 170)">
 
 <rect x="-118" y="-62" width="190" height="122" rx="18" fill="{C["fo"]}" transform="rotate(-6)"/>
 <rect x="-118" y="-36" width="190" height="22" fill="{C["fo2"]}" transform="rotate(-6)"/>
 <rect x="-96" y="22" width="56" height="12" rx="6" fill="{C["sage"]}" transform="rotate(-6)"/>
 <g transform="translate(98 -66)"><circle r="40" fill="{C["am"]}"/><circle r="40" fill="{C["gold"]}" transform="translate(-4 -4)"/><circle r="26" fill="none" stroke="{C["am"]}" stroke-width="5" transform="translate(-4 -4)"/></g>
 <path d="M136 -40 C150 10 128 48 84 60" fill="none" stroke="{C["sage"]}" stroke-width="11" stroke-linecap="round"/>
 <path d="M96 40 L76 62 L102 74" fill="none" stroke="{C["sage"]}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
</g>'''
def cancelled():
    return blob(C["sand"], wob=(1.04, 0.88)) + f'''
<g transform="translate(200 182)">
 <ellipse cx="0" cy="66" rx="140" ry="14" fill="{C["sandD"]}"/>
 <path d="M-124 -30 l86 -18 l88 18 l86 -18 v104 l-86 18 l-88 -18 l-86 18Z" fill="{C["sandD"]}"/>
 <path d="M-130 -38 l86 -18 l88 18 l86 -18 v104 l-86 18 l-88 -18 l-86 18Z" fill="#d6e8da"/>
 <path d="M-44 -56 v104 l88 18 v-104Z" fill="{C["sageL"]}"/>
 <path d="M-118 40 C-80 30 -60 60 -44 44 V-6 C-70 10 -96 -10 -118 6Z" fill="{C["sage"]}" opacity=".7"/>
 <path d="M-112 10 C-80 -20 -40 30 0 4 C30 -14 60 20 104 -6" fill="none" stroke="{C["cr"]}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 14"/>
 <circle cx="-96" cy="-6" r="10" fill="{C["cr"]}"/><circle cx="96" cy="-14" r="10" fill="{C["fo2"]}"/>
</g>'''
def key():
    return blob(C["cream"]) + f'''
<g transform="translate(200 160) rotate(-28)">
 <circle cx="-62" cy="0" r="48" fill="{C["gold"]}"/><circle cx="-62" cy="0" r="18" fill="{C["cream"]}"/>
 <rect x="-20" y="-12" width="130" height="24" rx="12" fill="{C["gold"]}"/>
 <rect x="62" y="6" width="18" height="30" rx="6" fill="{C["gold"]}"/><rect x="88" y="6" width="16" height="22" rx="6" fill="{C["gold"]}"/>
 <circle cx="-62" cy="0" r="48" fill="none" stroke="{C["am"]}" stroke-width="0"/>
</g>
{spark(300,92,12,C["am"])}{spark(110,232,8,C["ro"])}'''
def chat():
    return blob(C["bl"]) + f'''
<g transform="translate(200 160)">
 <path d="M-130 -76 a22 22 0 0 1 22 -22 h132 a22 22 0 0 1 22 22 v62 a22 22 0 0 1 -22 22 h-96 l-30 26 v-26 h-6 a22 22 0 0 1 -22 -22Z" fill="#fbe9da"/>
 <rect x="-106" y="-66" width="104" height="10" rx="5" fill="{C["ro"]}" opacity=".45"/><rect x="-106" y="-44" width="74" height="10" rx="5" fill="{C["ro"]}" opacity=".45"/>
 <path d="M130 10 a22 22 0 0 0 -22 -22 h-120 a22 22 0 0 0 -22 22 v52 a22 22 0 0 0 22 22 h84 l30 24 v-24 h6 a22 22 0 0 0 22 -22Z" fill="{C["cr"]}"/>
 <circle cx="16" cy="36" r="9" fill="{C["white"]}"/><circle cx="46" cy="36" r="9" fill="{C["white"]}"/><circle cx="76" cy="36" r="9" fill="{C["white"]}"/>
</g>
{spark(334,70,11,C["cr"])}{dot(72,250,6,C["ro"])}'''
def envelope():
    return blob(C["sageL"]) + f'''
<path d="M70 250 C 110 200 150 230 170 190" fill="none" stroke="{C["fo2"]}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 16"/>
<g transform="translate(222 150) rotate(-12)">
 <rect x="-96" y="-62" width="192" height="128" rx="16" fill="{C["white"]}"/>
 <path d="M-96 -50 L0 18 L96 -50" fill="none" stroke="{C["sandD"]}" stroke-width="8" stroke-linejoin="round"/>
 <path d="M-90 -58 L0 8 L90 -58Z" fill="{C["cream"]}"/>
 <circle cx="0" cy="8" r="18" fill="{C["cr"]}"/>
</g>
{spark(330,88,12,C["gold"])}{spark(86,96,8,C["fo2"])}'''
def empty_suitcase():
    return blob(C["sand"]) + f'''
<g transform="translate(196 172) rotate(-4)">
 <path d="M-26 -96 v-22 a12 12 0 0 1 12 -12 h28 a12 12 0 0 1 12 12 v22" fill="none" stroke="{C["crdd"]}" stroke-width="10" stroke-linecap="round"/>
 <rect x="-78" y="-96" width="156" height="190" rx="26" fill="{C["cr"]}"/>
 <rect x="-40" y="-96" width="12" height="190" fill="{C["crd"]}"/><rect x="28" y="-96" width="12" height="190" fill="{C["crd"]}"/>
 <circle cx="-46" cy="102" r="11" fill="{C["ink"]}"/><circle cx="46" cy="102" r="11" fill="{C["ink"]}"/>
 <path d="M14 -118 C40 -110 64 -86 82 -60" fill="none" stroke="{C["am"]}" stroke-width="4"/>
 <g transform="translate(96 -40) rotate(18)"><path d="M-22 -30 h34 l14 14 v46 h-48Z" fill="#fbe9da" stroke="{C["am"]}" stroke-width="3" stroke-linejoin="round"/><circle cx="-2" cy="-16" r="5" fill="{C["sand"]}"/><rect x="-14" y="2" width="30" height="6" rx="3" fill="{C["sandD"]}" opacity=".6"/></g>
</g>
{spark(92,74,10,C["am"])}{dot(312,250,6,C["ro"])}'''
def postcard():
    return blob(C["bl"]) + f'''
<g transform="translate(200 166) rotate(-7)">
 <rect x="-124" y="-78" width="260" height="172" rx="14" fill="{C["ro"]}"/>
 <rect x="-130" y="-86" width="260" height="172" rx="14" fill="#fbe9da" stroke="{C["ro"]}" stroke-width="4"/>
 <path d="M8 -64 v128" stroke="{C["sandD"]}" stroke-width="4"/>
 <rect x="76" y="-68" width="38" height="46" rx="6" fill="{C["bl"]}" stroke="{C["cr"]}" stroke-width="4" stroke-dasharray="6 6"/>
 <rect x="30" y="6" width="84" height="7" rx="3.5" fill="{C["sandD"]}"/><rect x="30" y="26" width="84" height="7" rx="3.5" fill="{C["sandD"]}"/><rect x="30" y="46" width="60" height="7" rx="3.5" fill="{C["sandD"]}"/>
 <path d="M-58 -2 c-26 -26 -60 0 -34 28 l34 30 l34 -30 c26 -28 -8 -54 -34 -28Z" fill="none" stroke="{C["cr"]}" stroke-width="6" stroke-dasharray="2 10" stroke-linecap="round"/>
</g>
{spark(80,84,9,C["cr"])}'''
def binoculars():
    return blob(C["sky"]) + f'''
<g transform="translate(200 172)">
 <rect x="-82" y="-86" width="56" height="70" rx="20" fill="{C["fo2"]}"/><rect x="26" y="-86" width="56" height="70" rx="20" fill="{C["fo2"]}"/>
 <rect x="-26" y="-60" width="52" height="34" rx="10" fill="{C["fo"]}"/>
 <circle cx="-54" cy="34" r="56" fill="{C["fo"]}"/><circle cx="54" cy="34" r="56" fill="{C["fo"]}"/>
 <circle cx="-54" cy="34" r="38" fill="{C["skyD"]}"/><circle cx="54" cy="34" r="38" fill="{C["skyD"]}"/>
 <path d="M-74 18 a26 26 0 0 1 20 -12" stroke="{C["white"]}" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M34 18 a26 26 0 0 1 20 -12" stroke="{C["white"]}" stroke-width="8" stroke-linecap="round" fill="none"/>
</g>
{spark(330,80,10,C["gold"])}'''
def offline():
    return blob(C["sand"]) + f'''
<path d="M110 210 C 130 196 146 206 160 196" fill="none" stroke="{C["cr"]}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 14"/>
<g transform="translate(92 220) rotate(-24)"><path d="M-22 0 L22 -14 L8 14 Z" fill="{C["cr"]}"/><path d="M8 14 L4 0 L22 -14Z" fill="{C["crd"]}"/></g>
{cloud(238,186,1.6,C["skyD"])}{cloud(224,176,1.1,C["sky"])}
<path d="M316 214 l12 12 m0 -12 l-12 12" stroke="{C["ro"]}" stroke-width="7" stroke-linecap="round"/>'''
def sent_back():
    return blob(C["bl"]) + f'''
<g transform="translate(196 166) rotate(-4)">
 <rect x="-88" y="-110" width="192" height="236" rx="16" fill="{C["ro"]}"/>
 <rect x="-96" y="-118" width="192" height="236" rx="16" fill="{C["white"]}"/>
 <rect x="-72" y="-94" width="62" height="76" rx="10" fill="{C["sand"]}"/>
 <rect x="4" y="-92" width="70" height="9" rx="4.5" fill="{C["sandD"]}"/><rect x="4" y="-70" width="56" height="9" rx="4.5" fill="{C["sandD"]}"/>
 <rect x="-72" y="6" width="146" height="9" rx="4.5" fill="{C["sandD"]}"/>
 <rect x="-84" y="30" width="168" height="40" rx="12" fill="none" stroke="{C["ro"]}" stroke-width="5"/>
 <rect x="-72" y="44" width="110" height="9" rx="4.5" fill="{C["ro"]}" opacity=".55"/>
 <rect x="-72" y="88" width="120" height="9" rx="4.5" fill="{C["sandD"]}"/>
</g>
<g transform="translate(306 214)"><circle r="30" fill="{C["cr"]}"/><path d="M0 -14 v16" stroke="{C["white"]}" stroke-width="7" stroke-linecap="round"/><circle cy="13" r="4.5" fill="{C["white"]}"/></g>'''
