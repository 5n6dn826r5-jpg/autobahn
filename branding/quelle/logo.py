"""HIGHWAY OVERDOSE – Logo-Generator.
Schrift (OFL) -> Konturen (mit Kerning aus HarfBuzz) -> eigene Bearbeitung (Drehzahlmesser-O, Schnitte) -> SVG-Pfade.
Aufruf: python3 logo.py  (schreibt konzepte/*.svg)
"""
import math, os
import uharfbuzz as hb
import pathops
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.abspath(__file__))
F = lambda n: os.path.join(HERE, 'fonts', n)
WHITE, RED, SILVER, BLACK = '#FFFFFF', '#FF2438', '#D9DDE3', '#090A0D'


def P():
    return pathops.Path()


def draw_into(path, tt, gname, m):
    """Glyphe mit Matrix m=(a,b,c,d,e,f) in path zeichnen (pathops)"""
    gs = tt.getGlyphSet()
    pen = TransformPen(path.getPen(), m)
    gs[gname].draw(pen)


def shape(fontfile, text, features=None):
    blob = hb.Blob.from_file_path(fontfile)
    face = hb.Face(blob)
    font = hb.Font(face)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, features or {"kern": True, "liga": False})
    return buf.glyph_infos, buf.glyph_positions, face.upem


def setline(fontfile, text, size, x0, base, tracking=0.0, kern_adj=None, skew=0.0):
    """Text als Konturen. size = Versalhöhe in Einheiten. Gibt (Liste je Buchstabe: (path, bbox)), Breite zurück.
    tracking in Anteil der Versalhöhe, kern_adj {index: Zusatz in Anteil}. skew in Grad (zusätzliche Neigung)."""
    tt = TTFont(fontfile)
    infos, poss, upem = shape(fontfile, text)
    cap = getattr(tt['OS/2'], 'sCapHeight', 0) or upem * 0.7
    s = size / cap
    order = tt.getGlyphOrder()
    k = math.tan(math.radians(skew))
    x = x0
    out = []
    for i, (inf, pos) in enumerate(zip(infos, poss)):
        g = order[inf.codepoint]
        p = P()
        # y nach unten (SVG): (x, y) -> (x0 + s*x + k*s*y, base - s*y)
        draw_into(p, tt, g, (s, 0, k * s, -s, x + pos.x_offset * s, base - pos.y_offset * s))
        out.append([p, text[i]])
        x += pos.x_advance * s + tracking * size + (kern_adj or {}).get(i, 0) * size
    width = x - x0 - tracking * size - (kern_adj or {}).get(len(text) - 1, 0) * size
    return out, width


def bounds(p):
    return p.bounds  # (xmin, ymin, xmax, ymax)


def d_of(p):
    pen = SVGPathPen(None, ntos=lambda v: ('%.2f' % v).rstrip('0').rstrip('.'))
    p.draw(pen)
    return pen.getCommands()


def op(a, b, kind):
    return pathops.op(a, b, {'u': pathops.PathOp.UNION, 'd': pathops.PathOp.DIFFERENCE, 'i': pathops.PathOp.INTERSECTION}[kind])


def union(paths):
    r = P()
    for p in paths:
        r = op(r, p, 'u')
    return r


def poly(pts):
    p = P()
    p.moveTo(*pts[0])
    for q in pts[1:]:
        p.lineTo(*q)
    p.close()
    return p


def rect(x, y, w, h):
    return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)])


def circle(cx, cy, r, n=48):
    # echter Kreis aus 4 Kubik-Bögen
    k = 0.5522847498 * r
    p = P()
    p.moveTo(cx + r, cy)
    p.cubicTo(cx + r, cy + k, cx + k, cy + r, cx, cy + r)
    p.cubicTo(cx - k, cy + r, cx - r, cy + k, cx - r, cy)
    p.cubicTo(cx - r, cy - k, cx - k, cy - r, cx, cy - r)
    p.cubicTo(cx + k, cy - r, cx + r, cy - k, cx + r, cy)
    p.close()
    return p


def shear(path, cx, cy, deg):
    """Neigung um (cx, cy): x += tan * (cy - y)"""
    k = math.tan(math.radians(deg))
    r = P()
    path.draw(TransformPen(r.getPen(), (1, 0, -k, 1, k * cy, 0)))
    return r


def wedge(cx, cy, a0, a1, R=1000):
    """Kreissektor von Winkel a0 bis a1 (Grad, mathematisch: 0 = rechts, gegen den Uhrzeiger; y nach oben gedacht)"""
    pts = [(cx, cy)]
    n = max(2, int(abs(a1 - a0) / 6) + 1)
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        pts.append((cx + R * math.cos(a), cy - R * math.sin(a)))
    return poly(pts)


def ray(path, cx, cy, a, slant, rmax):
    """vom Mittelpunkt in Richtung a (Grad, geneigt um slant): (Innenkante, Außenkante) des Rings"""
    k = math.tan(math.radians(slant))
    dx, dy = math.cos(math.radians(a)), -math.sin(math.radians(a))
    def pt(r):
        y = cy + dy * r
        return (cx + dx * r + k * (cy - y), y)
    step = rmax / 400
    r, r_in, r_out = 0.0, None, None
    while r < rmax:
        ink = path.contains(pt(r))
        if r_in is None and ink:
            r_in = r
        elif r_in is not None and not ink:
            r_out = r
            break
        r += step
    return r_in, r_out, pt


def tacho(o_path, *, slant=0.0, red_from=38, red_to=-12, sweep=(205, -12), ticks=9, notch=0.42, notch_w=0.035,
          needle=14, needle_w=0.075, hub=0.085, major=(0, 4, 8), needle_color=None):
    """Drehzahlmesser aus dem O der Schrift: Ring weiß, roter Drehzahlbereich als Teil des Rings,
    Skalenstriche als feine Aussparungen an der Innenkante, schlanker roter Zeiger nahe dem Maximum.
    Maße als Anteil der Höhe des O. Gibt (weiß, rot) zurück."""
    x0, y0, x1, y1 = bounds(o_path)
    H = y1 - y0
    cy = (y0 + y1) / 2
    k = math.tan(math.radians(slant))
    cx = (x0 + x1) / 2  # Mitte der geneigten Form liegt auf halber Höhe in der Mitte
    rmax = (x1 - x0)
    red_w = shear(wedge(cx, cy, red_to, red_from), cx, cy, slant)
    white = op(o_path, red_w, 'd')
    red = op(o_path, red_w, 'i')
    # Skalenstriche: Aussparungen von der Innenkante aus in den Ring
    a0, a1 = sweep
    for i in range(ticks):
        a = a0 + (a1 - a0) * i / (ticks - 1)
        r_in, r_out, pt = ray(o_path, cx, cy, a, slant, rmax)
        if r_in is None or r_out is None:
            continue
        depth = (r_out - r_in) * min(0.62, notch * (1.3 if i in major else 1))   # nie durch den ganzen Ring
        w = notch_w * H / 2
        dx, dy = math.cos(math.radians(a)), -math.sin(math.radians(a))
        nx, ny = -dy, dx
        ax, ay = pt(r_in - H * 0.03)
        bx, by = pt(r_in + depth)
        cut = poly([(ax + nx * w, ay + ny * w), (bx + nx * w, by + ny * w), (bx - nx * w, by - ny * w), (ax - nx * w, ay - ny * w)])
        white = op(white, cut, 'd')
        red = op(red, cut, 'd')
    if needle is None:
        return white, red
    # Zeiger: schlank, spitz, reicht bis an die Innenkante
    r_in, r_out, pt = ray(o_path, cx, cy, needle, slant, rmax)
    L = r_in * 0.96
    dx, dy = math.cos(math.radians(needle)), -math.sin(math.radians(needle))
    nx, ny = -dy, dx
    w0, w1 = needle_w * H / 2, needle_w * H * 0.08
    tail = 0.0
    pts = [(cx - dx * tail + nx * w0, cy - dy * tail + ny * w0), (cx + dx * L + nx * w1, cy + dy * L + ny * w1),
           (cx + dx * L - nx * w1, cy + dy * L - ny * w1), (cx - dx * tail - nx * w0, cy - dy * tail - ny * w0)]
    needle_p = shear(poly(pts), cx, cy, slant)
    if hub:
        needle_p = op(needle_p, shear(circle(cx, cy, hub * H / 2), cx, cy, slant), 'u')
    if needle_color == 'white':
        white = op(white, needle_p, 'u')
    else:
        red = op(red, needle_p, 'u')
    return white, red


def svg(w, h, layers, bg=None, pad=0):
    """layers: Liste (fill, path)"""
    vb = f'{-pad:.1f} {-pad:.1f} {w + 2 * pad:.1f} {h + 2 * pad:.1f}'
    body = ''.join(f'<path fill="{c}" d="{d_of(p)}"/>' for c, p in layers if len(list(p.segments)))
    bgr = f'<rect x="{-pad}" y="{-pad}" width="{w + 2 * pad}" height="{h + 2 * pad}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{w + 2 * pad:.0f}" height="{h + 2 * pad:.0f}">{bgr}{body}</svg>'


def normalize(layers):
    """alle Pfade so verschieben, dass die Gesamtbox bei 0,0 beginnt"""
    xs, ys = [], []
    for _, p in layers:
        if not len(list(p.segments)):
            continue
        b = bounds(p)
        xs += [b[0], b[2]]
        ys += [b[1], b[3]]
    x0, y0 = min(xs), min(ys)
    out = []
    for c, p in layers:
        q = P()
        p.draw(TransformPen(q.getPen(), (1, 0, 0, 1, -x0, -y0)))
        out.append((c, q))
    return out, max(xs) - x0, max(ys) - y0
