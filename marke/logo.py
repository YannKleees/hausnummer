"""Draws the logos of Hausnummer with the letters of Geist as shapes."""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
F = instantiateVariableFont(TTFont("site/lib/geist-latin-wght-normal.woff2"), {"wght": 740}); G, C, U = F.getGlyphSet(), F.getBestCmap(), F["head"].unitsPerEm
def text(t, x, y, size, track=-.045):
    p = SVGPathPen(G, lambda v: f"{v:.1f}".rstrip("0").rstrip(".")); k = size / U
    for c in t: n = C[ord(c)]; G[n].draw(TransformPen(p, (k, 0, 0, -k, x, y))); x += G[n].width * k + track * size
    return p.getCommands(), x - track * size
def plate(x, y, w, h, col): g = w * .145; return f'<path fill="{col}" d="M{x} {y + g:.1f}L{x + w / 2} {y}L{x + w} {y + g:.1f}V{y + h}H{x}Z"/>'
def mark(x, y, w, a, b, t="Nr"): h = w * .95; s = w * .53; _, e = text(t, 0, 0, s); d, _ = text(t, x + (w - e) / 2, y + h * .80, s); return plate(x, y, w, h, a) + f'<path fill="{b}" d="{d}"/>'
INK, LAMP, PAPER = "#16181a", "#ffc21a", "#ffffff"
def save(n, w, h, body, bg=None): open(f"marke/project/assets/{n}.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">' + (f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else "") + body + "</svg>")
def word(a, b, c): d, e = text("Hausnummer", 250, 168, 176); return mark(20, 20, 196, a, b) + f'<path fill="{c}" d="{d}"/>', round(e + 24)
for n, a, b, c, bg in (("hausnummer-hell", LAMP, INK, INK, PAPER), ("hausnummer-gelb", INK, LAMP, INK, LAMP), ("hausnummer-nacht", LAMP, INK, PAPER, INK)): s, w = word(a, b, c); save(n, w, 226, s, bg)
save("schild", 236, 226, mark(20, 20, 196, LAMP, INK)); save("app-symbol", 512, 512, mark(106, 106, 300, INK, LAMP), LAMP)
for t in ("12", "90", "141"): save(f"schild-{t}", 236, 226, mark(20, 20, 196, LAMP, INK, t).replace('.53', '.53'))
