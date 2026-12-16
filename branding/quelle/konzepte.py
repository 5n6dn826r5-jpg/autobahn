import os, math, json
from logo import *

os.makedirs('konzepte', exist_ok=True)
AB = F('Archivo-ExpandedBlackItalic.ttf'); AS = F('Archivo-ExpandedSemiBoldItalic.ttf'); MI = F('michroma_Michroma-Regular.ttf')

def lockup(name, over_font, over_skew, hw_font, hw_size, hw_track, hw_skew, tach_kw, slant, hw_color, over_color=WHITE,
           extra=None, over_track=0.0, over_kern=None, hw_gap=24, hw_align='left'):
    letters, wO = setline(over_font, 'OVERDOSE', 100, 0, 200, tracking=over_track, kern_adj=over_kern, skew=over_skew)
    o = letters[0][0]
    white_o, red_o = tacho(o, slant=slant, **tach_kw)
    rest = union([p for p, _ in letters[1:]])
    hw, wH = setline(hw_font, 'HIGHWAY', hw_size, 0, 0, tracking=hw_track, skew=hw_skew)
    hwp = union([p for p, _ in hw])
    # HIGHWAY über OVERDOSE: links bündig an der Neigung (Oberkante des O), Abstand hw_gap
    ob = bounds(union([white_o, red_o, rest]))
    hb_ = bounds(hwp)
    top = ob[1]
    k = math.tan(math.radians(slant))
    if hw_align == 'left':
        dx = ob[0] + k * (ob[3] - ob[1]) * 0.98 - hb_[0]
    else:
        dx = (ob[0] + ob[2]) / 2 + k * (ob[3] - ob[1]) * 0.5 - (hb_[0] + hb_[2]) / 2
    dy = top - hw_gap - hb_[3]
    moved = P(); hwp.draw(TransformPen(moved.getPen(), (1, 0, 0, 1, dx, dy)))
    layers = [(hw_color, moved), (over_color, union([white_o, rest])), (RED, red_o)]
    if extra:
        layers = extra(layers, dict(o=o, ob=ob, hw=bounds(moved), slant=slant))
    layers, w, h = normalize(layers)
    open(f'konzepte/{name}.svg', 'w').write(svg(w, h, layers, pad=0))
    open(f'konzepte/{name}_dunkel.svg', 'w').write(svg(w, h, layers, bg=BLACK, pad=40))
    # Symbol allein
    sym, sw, sh = normalize([(over_color, white_o), (RED, red_o)])
    open(f'konzepte/{name}_symbol.svg', 'w').write(svg(sw, sh, sym, pad=0))
    return w, h

# A – Motorsport: breite, kräftige Kursive, Weiß und Rot, Drehzahlmesser im O mit kleiner Aussparung unten
lockup('A_motorsport', AB, 0, AS, 34, 0.55, 0, dict(red_from=32, red_to=-12, sweep=(206, -12), ticks=8, notch=0.26, notch_w=0.032, needle=14, needle_w=0.08, hub=0.1, major=(0, 7)), slant=13, hw_color=SILVER, hw_gap=20)

# B – Premium Minimal: geometrisch, leicht geneigt, nur der Zeiger rot
lockup('B_minimal', MI, 6, MI, 26, 0.95, 6, dict(red_from=0.0, red_to=0.0, sweep=(210, -30), ticks=7, notch=0.5, notch_w=0.03, needle=18, needle_w=0.045, hub=0.06, major=(0, 6)), slant=6, hw_color=SILVER, over_track=0.06, hw_gap=26)

# C – High Speed: stärker geneigt, Tempo-Schnitte durch die Buchstaben, rote Tempostriche vor HIGHWAY
def speed(layers, info):
    (hc, hwp), (wc, body), (rc, red) = layers
    ob = info['ob']; H = ob[3] - ob[1]; k = math.tan(math.radians(info['slant']))
    cuts = []
    for (y, x0f, x1f, hgt) in [(0.30, 0.18, 1.02, 0.045), (0.71, -0.02, 0.62, 0.045)]:
        yy = ob[1] + H * y
        x0 = ob[0] + (ob[2] - ob[0]) * x0f + k * (ob[3] - yy); x1 = ob[0] + (ob[2] - ob[0]) * x1f + k * (ob[3] - yy)
        cuts.append(poly([(x0, yy), (x1, yy), (x1 - k * H * hgt, yy + H * hgt), (x0 - k * H * hgt, yy + H * hgt)]))
    cut = union(cuts)
    body = op(body, cut, 'd'); red = op(red, cut, 'd')
    hb_ = info['hw']; hh = hb_[3] - hb_[1]
    bars = union([poly([(hb_[0] - 18 - i * 15 - L, hb_[1] + hh * (0.15 + 0.27 * i)), (hb_[0] - 18 - i * 15, hb_[1] + hh * (0.15 + 0.27 * i)),
                        (hb_[0] - 18 - i * 15 - k * hh * 0.16, hb_[1] + hh * (0.31 + 0.27 * i)), (hb_[0] - 18 - i * 15 - L - k * hh * 0.16, hb_[1] + hh * (0.31 + 0.27 * i))])
                  for i, L in enumerate([44, 30, 18])])
    return [(hc, hwp), (wc, body), (rc, op(red, bars, 'u'))]

lockup('C_highspeed', AB, 9, AB, 30, 0.38, 9, dict(red_from=44, red_to=-10, sweep=(205, -10), ticks=6, notch=0.3, notch_w=0.04, needle=20, needle_w=0.095, hub=0.11, major=(0, 5)), slant=22, hw_color=WHITE, extra=speed, hw_gap=18)
print('ok')
