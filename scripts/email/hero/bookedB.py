from hero import *
t=open("/home/claude/art2/takeoff.svg").read()
a=t.index("<!-- boarding pass: depth then face -->"); b=t.index("<!-- hand, from the right -->")
pas=t[a:b].replace('fill="#f8dfae"','fill="#c42746"').replace("translate(262 250) rotate(-10)","translate(0 0) rotate(-9)").replace('<path d="M-160 -62 a16 16 0 0 1 16 -16 H-70 V78 H-144 a16 16 0 0 1 -16 -16Z" fill="#c42746"','<path d="M-160 -62 a16 16 0 0 1 16 -16 H-70 V78 H-144 a16 16 0 0 1 -16 -16Z" fill="#e0a43a"').replace('fill="#c42746"','fill="#c42746"')
L='stroke="#1d1c22" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"'
star=lambda x,y,s,c,d: f'<g transform="translate({x} {y}) scale({s})"><path d="M0 -40 L11 -13 L40 -12 L17 6 L25 34 L0 18 L-25 34 L-17 6 L-40 -12 L-11 -13Z" fill="{d}" {L} transform="translate(5 7)"/><path d="M0 -40 L11 -13 L40 -12 L17 6 L25 34 L0 18 L-25 34 L-17 6 L-40 -12 L-11 -13Z" fill="{c}" {L}/></g>'
scene=f'''<defs><style>.l{{stroke:#1d1c22;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}}</style></defs>
<circle cx="600" cy="600" r="260" fill="#b31e3c"/>
<path d="M330 760 C 300 560 520 470 560 560 C 590 630 470 650 480 560 C 490 470 700 380 900 420" stroke="#fff6ea" stroke-width="7" stroke-dasharray="1 22" stroke-linecap="round" fill="none"/>
<g transform="translate(600 640) scale(2.1)">{pas}</g>
<g transform="translate(960 410) rotate(-18) scale(2.2)">
 <path d="M-34 0 Q-34 -10 -20 -10 H24 Q38 -10 42 0 Q38 8 24 8 H-20 Q-34 8 -34 0Z" fill="#fffdf9" class="l"/>
 <path d="M-26 -9 L-36 -28 H-24 L-10 -9Z" fill="#e0a43a" class="l"/>
 <path d="M2 -1 L-12 26 H-1 L20 0Z" fill="#e0a43a" class="l"/>
 <circle cx="26" cy="-2" r="2.4" fill="#1d1c22"/><circle cx="16" cy="-2" r="2.4" fill="#1d1c22"/><circle cx="6" cy="-2" r="2.4" fill="#1d1c22"/>
</g>
{star(230,470,1.2,"#e0a43a","#b8822a")}{star(1010,700,0.8,"#f7c9d1","#d99aa8")}
'''
build("bookedB.png","#c42746","You're going",scene,ink=(255,246,234,255),logo_file="logo-light.png")
