"""Erzeugt src/tags.js (Path2D-Pfade) und design/tags/*.svg aus den Handnachzeichnungen."""
import importlib, json, numpy as np, sys
import tagkit
VARS = [('classic', 'classic_fit'), ('bogen', 'bogen_fit'), ('pink', 'pink_fit'), ('neon', 'neon_fit')] + ([('bauzaun', 'bz_fit')] if 'bauzaun' in sys.argv else [])
def outline(pts):
    old = tagkit.cr
    tagkit.cr = lambda p, n=8: old(p, 8)
    try: return tagkit.outline(pts)
    finally: tagkit.cr = old
out = {}
for key, mod in VARS:
    m = importlib.import_module(mod)
    polys = [(s.get('c', '#111317'), np.array(outline(s['pts']))) for s in m.S]
    allp = np.vstack([p for _, p in polys]); x0, y0 = allp.min(0); x1, y1 = allp.max(0)
    pad = 0.03 * max(x1 - x0, y1 - y0); x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
    strokes = []
    for c, p in polys:
        q = p - [x0, y0]
        strokes.append([c if c != '#111' else '#111317', 'M' + 'L'.join(f'{a:.1f} {b:.1f}' for a, b in q) + 'Z'])
    out[key] = {'w': round(x1 - x0, 1), 'h': round(y1 - y0, 1), 's': strokes}
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x1-x0:.1f} {y1-y0:.1f}">' + ''.join(f'<path d="{d}" fill="{c}"/>' for c, d in strokes) + '</svg>'
    open(f'/home/claude/autobahn/design/tags/HAYAT_{key}.svg', 'w').write(svg)
js = ('// HAYAT-Tags: Merts eigene Graffiti-Tags, von Hand als Vektor nachgezeichnet (Quelle: design/tags/, tools/tagtrace/).\n'
      '// Je Variante: Breite/Höhe der Zeichenfläche und gefüllte Strichformen als SVG-Pfade (für Path2D).\n'
      'export const TAGS = ' + json.dumps(out, separators=(',', ':')) + ';\n')
open('/home/claude/autobahn/src/tags.js', 'w').write(js)
print({k: (v['w'], v['h'], len(v['s'])) for k, v in out.items()}, len(js) // 1024, 'KB')
