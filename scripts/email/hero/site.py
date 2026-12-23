from bird import *
ticket='<g transform="translate(150 -40) rotate(14)"><rect x="0" y="-22" width="74" height="46" rx="8" fill="#fff6ea"/><rect x="50" y="-22" width="24" height="46" fill="#e55a73"/><path d="M50 -22 v46" stroke="#c42746" stroke-width="3" stroke-dasharray="4 5"/><rect x="10" y="-8" width="30" height="6" rx="3" fill="#c42746" opacity=".5"/><rect x="10" y="4" width="20" height="6" rx="3" fill="#c42746" opacity=".35"/></g>'
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 460" width="640" height="460" role="img" aria-label="The One X Destiny bird flying off with a boarding pass">
<circle cx="330" cy="250" r="170" fill="#f3b94a"/>
<path d="M30 420 C 130 350 200 390 270 350" stroke="#e0a43a" stroke-width="6" stroke-dasharray="1 18" stroke-linecap="round" fill="none"/>
<g fill="#f3b94a"><path d="M540 110 l7 17 l17 7 l-17 7 l-7 17 l-7 -17 l-17 -7 l17 -7z"/><path d="M90 150 l5 12 l12 5 l-12 5 l-5 12 l-5 -12 l-12 -5 l12 -5z"/></g>
<g transform="translate(330 270) rotate(-14) scale(1.15)">{bird("glide","none","open",front=ticket)}</g>
</svg>'''
open("site/setting-off-bird.svg","w").write(svg)
