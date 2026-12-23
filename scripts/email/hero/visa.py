from hero import *
from bird import *
passport='''<g transform="translate(-4 4) rotate(-8)">
 <rect x="-52" y="-74" width="104" height="140" rx="12" fill="#1f3a2e"/>
 <circle cx="0" cy="-14" r="26" fill="none" stroke="#e0a43a" stroke-width="5"/>
 <ellipse cx="0" cy="-14" rx="11" ry="26" fill="none" stroke="#e0a43a" stroke-width="4"/>
 <path d="M-26 -14 h52" stroke="#e0a43a" stroke-width="4"/>
 <rect x="-28" y="30" width="56" height="8" rx="4" fill="#e0a43a"/>
</g>'''
hold=f'<path d="M-86 -8 C-96 -40 -70 -58 -44 -50 C-24 -44 -22 -20 -36 -6 C-50 8 -78 12 -86 -8Z" fill="{CRD}"/>'
scene=f'''
<circle cx="600" cy="620" r="250" fill="SUN"/>
<g transform="translate(860 440) rotate(10)"><circle r="62" fill="#fff6ea"/><path d="M-26 2 l18 18 l36 -40" stroke="#1f3a2e" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>
<g fill="#fff6ea"><path d="M250 470 l8 20 l20 8 l-20 8 l-8 20 l-8 -20 l-20 -8 l20 -8z"/><path d="M990 640 l6 14 l14 6 l-14 6 l-6 14 l-6 -14 l-14 -6 l14 -6z"/><path d="M180 640 a22 22 0 0 1 42 -6 a18 18 0 0 1 30 16 h-78 a14 14 0 0 1 6 -10z"/></g>
<g transform="translate(590 630) scale(1.75)">{bird("none","stand","open",front=passport+hold)}</g>
'''
build("visa.png","#9cc3a5","Your visa is ready",scene)
