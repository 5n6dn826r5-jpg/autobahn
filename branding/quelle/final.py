"""HIGHWAY OVERDOSE – finales Logo (Konzept A, Motorsport) mit allen Varianten, Symbol und App-Icons.
Bearbeitbare Quelle: Werte unten ändern und neu ausführen (python3 final.py <zielordner>).
Schrift: Archivo Expanded Black Italic / SemiBold Italic (SIL Open Font License 1.1), in Pfade umgewandelt und verändert
(eigenes Drehzahlmesser-O). Ausgabe: SVG-Pfade ohne Schrift- oder Bildeinbettung.
"""
import sys, os, math, subprocess, json
from logo import *

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out/branding'
for d in ['logo', 'symbol', 'app-icon', 'konzepte', 'png']:
    os.makedirs(f'{OUT}/{d}', exist_ok=True)
AB = F('Archivo-ExpandedBlackItalic.ttf'); AS = F('Archivo-ExpandedSemiBoldItalic.ttf')

SLANT = 13            # Neigung der Schrift (Grad) – wiederkehrender Winkel in der Oberfläche
TACHO = dict(red_from=32, red_to=-12, sweep=(204, -12), ticks=8, notch=0.3, notch_w=0.036, needle=14, needle_w=0.085, hub=0.13, major=(0, 7))
TACHO_SMALL = dict(red_from=32, red_to=-12, sweep=(204, -12), ticks=0, needle=14, needle_w=0.14, hub=0.18)   # ohne Striche für 16–48 px

over, wO = setline(AB, 'OVERDOSE', 100, 0, 200)
o = over[0][0]
white_o, red_o = tacho(o, slant=SLANT, **TACHO)
ws_o, rs_o = tacho(o, slant=SLANT, **{**TACHO_SMALL, 'ticks': 2})
rest = union([p for p, _ in over[1:]])
ob = bounds(union([o, rest]))
k = math.tan(math.radians(SLANT))


def place(path, dx, dy):
    q = P(); path.draw(TransformPen(q.getPen(), (1, 0, 0, 1, dx, dy))); return q


def highway(size, track):
    hw, _ = setline(AS, 'HIGHWAY', size, 0, 0, tracking=track)
    return union([p for p, _ in hw])


# zweizeilig: HIGHWAY links an der Neigung von OVERDOSE ausgerichtet
hw = highway(34, 0.55)
hb_ = bounds(hw)
hw_st = place(hw, ob[0] + k * (ob[3] - ob[1]) * 0.98 - hb_[0], ob[1] - 20 - hb_[3])
# einzeilig: HIGHWAY gleiche Versalhöhe, halbfett, davor
hw1 = highway(100, 0.06)
h1 = bounds(hw1)
gap = 46
shift = h1[2] - h1[0] + gap
hw_line = place(hw1, ob[0] - h1[0], 200 - 0 - 0)   # Grundlinie 200 wie OVERDOSE
over_line = [place(p, shift, 0) for p in (white_o, red_o, rest)]


def variants(name, parts, pad):
    """parts: dict silver=…, white=…, red=…  ->  dunkel (weiß/silber/rot), hell (schwarz/anthrazit/rot), einfarbig weiß/schwarz"""
    sets = {
        'dunkel': [(SILVER, parts['silver']), (WHITE, parts['white']), (RED, parts['red'])],
        'hell': [('#3A3F48', parts['silver']), (BLACK, parts['white']), (RED, parts['red'])],
        'weiss': [(WHITE, parts['silver']), (WHITE, parts['white']), (WHITE, parts['red'])],
        'schwarz': [(BLACK, parts['silver']), (BLACK, parts['white']), (BLACK, parts['red'])],
    }
    files = {}
    for v, layers in sets.items():
        L, w, h = normalize(layers)
        f = f'{OUT}/logo/{name}-{v}.svg'
        open(f, 'w').write(svg(w, h, L, pad=pad))
        files[v] = (f, w + 2 * pad, h + 2 * pad)
    return files


stacked = variants('highway-overdose-zweizeilig', dict(silver=hw_st, white=union([white_o, rest]), red=red_o), pad=0)
horiz = variants('highway-overdose-einzeilig', dict(silver=hw_line, white=union([over_line[0], over_line[2]]), red=over_line[1]), pad=0)

# Symbol (Drehzahlmesser-O) allein: farbig, einfarbig, klein
def sym(name, w_p, r_p, colors):
    L, w, h = normalize([(colors[0], w_p), (colors[1], r_p)])
    open(f'{OUT}/symbol/{name}.svg', 'w').write(svg(w, h, L))
    return L, w, h
sym('symbol-farbig', white_o, red_o, (WHITE, RED))
sym('symbol-hell', white_o, red_o, (BLACK, RED))
sym('symbol-weiss', white_o, red_o, (WHITE, WHITE))
sym('symbol-schwarz', white_o, red_o, (BLACK, BLACK))
sym('symbol-klein', ws_o, rs_o, (WHITE, RED))


def icon_svg(scale, small=False, bg=True):
    """quadratisches App-Icon 1024: dunkler Grund (bis zum Rand, Ecken macht das System), Symbol mittig, Anteil scale der Breite"""
    w_p, r_p = (ws_o, rs_o) if small else (white_o, red_o)
    L, w, h = normalize([(WHITE, w_p), (RED, r_p)])
    s = 1024 * scale / w
    tx, ty = (1024 - w * s) / 2, (1024 - h * s) / 2 + 1024 * 0.012   # optisch minimal tiefer (Kursive wirkt oben schwerer)
    body = ''.join(f'<path fill="{c}" d="{d_of(p)}"/>' for c, p in L)
    back = ('<defs><radialGradient id="g" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#1C1F25"/><stop offset="1" stop-color="#090A0D"/></radialGradient></defs>'
            '<rect width="1024" height="1024" fill="url(#g)"/>') if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{back}<g transform="translate({tx:.2f} {ty:.2f}) scale({s:.5f})">{body}</g></svg>'


open(f'{OUT}/app-icon/app-icon.svg', 'w').write(icon_svg(0.74))                 # iOS / Android / PWA „any“: Symbol in der sicheren Mitte (824 von 1024)
open(f'{OUT}/app-icon/app-icon-maskable.svg', 'w').write(icon_svg(0.6))         # Android maskable: im 80-%-Kreis
open(f'{OUT}/app-icon/app-icon-klein.svg', 'w').write(icon_svg(0.86, small=True))  # 16–48 px: ohne Skalenstriche, größer


def png(svgfile, out, w=None, h=None):
    args = ['rsvg-convert']
    if w: args += ['-w', str(w)]
    if h: args += ['-h', str(h)]
    subprocess.run(args + [svgfile, '-o', out], check=True)

# Logo-PNGs: transparent, normal und hochauflösend (≥ 4096 px breit)
for name, files in [('zweizeilig', stacked), ('einzeilig', horiz)]:
    for v, (f, w, h) in files.items():
        base = os.path.basename(f)[:-4]
        png(f, f'{OUT}/png/{base}-1200.png', w=1200)
    png(files['dunkel'][0], f'{OUT}/png/highway-overdose-{name}-dunkel-4096.png', w=4096)
# Icons in allen Größen
for s in [1024, 512, 192, 180, 152, 144, 96]:
    png(f'{OUT}/app-icon/app-icon.svg', f'{OUT}/app-icon/icon-{s}.png', w=s)
for s in [48, 32, 16]:
    png(f'{OUT}/app-icon/app-icon-klein.svg', f'{OUT}/app-icon/icon-{s}.png', w=s)
png(f'{OUT}/app-icon/app-icon-maskable.svg', f'{OUT}/app-icon/icon-maskable-512.png', w=512)
png(f'{OUT}/app-icon/app-icon-maskable.svg', f'{OUT}/app-icon/icon-maskable-192.png', w=192)
print(json.dumps({k: [round(v[1]), round(v[2])] for k, v in stacked.items()}))


# ---------- Dateien fürs Spiel ----------
os.makedirs(f'{OUT}/spiel', exist_ok=True)
import shutil
shutil.copy(stacked['dunkel'][0], f'{OUT}/spiel/logo.svg')
# Ladebild: Logo ohne Zeiger + Zeiger als eigene Gruppe (dreht sich mit dem Ladefortschritt)
w_nz, r_nz = tacho(o, slant=SLANT, **{**TACHO, 'needle': None})
layers = [(SILVER, hw_st), (WHITE, union([w_nz, rest])), (RED, r_nz)]
xs = []; ys = []
for _, p_ in layers:
    b = bounds(p_); xs += [b[0], b[2]]; ys += [b[1], b[3]]
X0, Y0 = min(xs), min(ys); W, Hh = max(xs) - X0, max(ys) - Y0
L2, _, _ = normalize(layers)
ox0, oy0, ox1, oy1 = bounds(o)
cx, cy = (ox0 + ox1) / 2 - X0, (oy0 + oy1) / 2 - Y0
H = oy1 - oy0
rmin = min(ray(o, (ox0 + ox1) / 2, (oy0 + oy1) / 2, a, SLANT, ox1 - ox0)[0] for a in range(-12, 205, 8))
Ln = rmin * 0.94
w0, w1 = TACHO['needle_w'] * H / 2, TACHO['needle_w'] * H * 0.08
needle = union([poly([(0, -w0), (Ln, -w1), (Ln, w1), (0, w0)]), circle(0, 0, TACHO['hub'] * H / 2)])
body = ''.join(f'<path fill="{c}" d="{d_of(p_)}"/>' for c, p_ in L2)
loader = (f'<svg id="ldlogo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.1f} {Hh:.1f}" role="img" aria-label="HIGHWAY OVERDOSE">{body}'
          f'<g transform="translate({cx:.2f} {cy:.2f}) skewX({-SLANT})"><g id="ldneedle"><path fill="{RED}" d="{d_of(needle)}"/></g></g></svg>')
open(f'{OUT}/spiel/loader.svg', 'w').write(loader)
print('loader', len(loader), 'needle_from', TACHO['sweep'][0], 'to', TACHO['needle'])
