from hero import *
from bird import *
# confirmed: the bird glides off with a boarding pass in its beak
ticket='<g transform="translate(150 -40) rotate(14)"><rect x="0" y="-22" width="74" height="46" rx="8" fill="#fff6ea"/><rect x="50" y="-22" width="24" height="46" rx="0" fill="#e55a73"/><path d="M50 -22 v46" stroke="#c42746" stroke-width="3" stroke-dasharray="4 5"/><rect x="10" y="-8" width="30" height="6" rx="3" fill="#c42746" opacity=".5"/><rect x="10" y="4" width="20" height="6" rx="3" fill="#c42746" opacity=".35"/></g>'
scene=f'''
<circle cx="600" cy="610" r="250" fill="SUN"/>
<path d="M40 800 C 190 700 300 760 400 700" stroke="#fff6ea" stroke-width="7" stroke-dasharray="1 22" stroke-linecap="round" fill="none"/>
<g fill="#fff6ea"><path d="M960 760 a30 30 0 0 1 56 -8 a24 24 0 0 1 40 22 h-104 a18 18 0 0 1 8 -14z"/><path d="M170 470 a22 22 0 0 1 42 -6 a18 18 0 0 1 30 16 h-78 a14 14 0 0 1 6 -10z"/></g>
<g fill="#fff6ea"><path d="M1010 600 l8 20 l20 8 l-20 8 l-8 20 l-8 -20 l-20 -8 l20 -8z"/><path d="M250 360 l6 14 l14 6 l-14 6 l-6 14 l-6 -14 l-14 -6 l14 -6z"/></g>
<g transform="translate(630 630) rotate(-14) scale(1.8)">{bird("glide","none","open",front=ticket)}</g>
'''
build("booked.png","#f3b94a","You're going",scene)
