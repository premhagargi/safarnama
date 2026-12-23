# Shared palette and shapes for the One X Destiny drawing set: soft, round, flat, no outlines.
C = dict(cr="#c42746", crd="#9d1834", crdd="#7d1429", ro="#e55a73", bl="#f7c9d1", gold="#f3b94a", am="#e0a43a",
         beak="#e8932a", sage="#9cc3a5", sageL="#cfe3d3", fo="#1f3a2e", fo2="#2f5a45", cream="#fff6ea", sand="#f2e6d7",
         sandD="#e6d4bf", ink="#27262d", inkS="#46444d", white="#fffdf9", sky="#bfe0e6", skyD="#8cc3cc",
         sk1="#c98463", sk1d="#a86b4f", sk2="#8d5a3b", sk2d="#6e4329", sk3="#e2b48f", sk3d="#c8946c", hair="#27262d")
def blob(color, cx=200, cy=160, r=118, wob=(1.0, 0.92)):
    # a soft, slightly uneven round backdrop
    a, b = wob
    return (f'<path d="M{cx} {cy-r*b} C{cx+r*0.62*a} {cy-r*b} {cx+r*a} {cy-r*0.55*b} {cx+r*a} {cy} '
            f'C{cx+r*a} {cy+r*0.62*b} {cx+r*0.58*a} {cy+r*b} {cx} {cy+r*b} C{cx-r*0.6*a} {cy+r*b} {cx-r*a} {cy+r*0.6*b} {cx-r*a} {cy} '
            f'C{cx-r*a} {cy-r*0.6*b} {cx-r*0.6*a} {cy-r*b} {cx} {cy-r*b}Z" fill="{color}"/>')
def spark(x, y, r, c):
    k = r * 0.22
    return f'<path d="M{x} {y-r} Q{x+k} {y-k} {x+r} {y} Q{x+k} {y+k} {x} {y+r} Q{x-k} {y+k} {x-r} {y} Q{x-k} {y-k} {x} {y-r}Z" fill="{c}"/>'
def dot(x, y, r, c): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'
def cloud(x, y, s, c):
    return f'<path transform="translate({x} {y}) scale({s})" d="M-40 10 a18 18 0 0 1 8 -30 a26 26 0 0 1 48 -6 a20 20 0 0 1 30 26 a10 10 0 0 1 -2 10 Z" fill="{c}"/>'
def svg(inner, w=400, h=320, label=""):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">{inner}</svg>'
