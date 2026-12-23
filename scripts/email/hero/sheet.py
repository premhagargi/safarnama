from bird import *
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 420" width="1200" height="420">
<rect width="1200" height="420" fill="#f3b94a"/>
<g transform="translate(230 230)">{bird("rest","stand")}</g>
<g transform="translate(610 240)">{bird("up","walk","open")}</g>
<g transform="translate(990 240)">{bird("wave","none")}</g>
</svg>'''
open("sheet.svg","w").write(svg)
