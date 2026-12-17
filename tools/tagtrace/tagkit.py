"""Handnachzeichnung: Mittellinie (Punkte mit Strichbreite) -> glatte, gefüllte Vektorform (SVG-Pfad)."""
import math, json, numpy as np

def cr(pts, n=14):
    """Catmull-Rom durch alle Punkte (x, y, w)"""
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = map(np.array, (P[i-1], P[i], P[i+1], P[i+2]))
        for k in range(n):
            t = k / n
            out.append(0.5 * ((2*p1) + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t*t + (-p0+3*p1-3*p2+p3)*t**3))
    out.append(np.array(pts[-1], float))
    return np.array(out)

def outline(pts):
    c = cr(pts)
    xy, w = c[:, :2], np.maximum(c[:, 2], 0.6)
    d = np.gradient(xy, axis=0); d /= (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1)
    L = xy + nrm * (w[:, None] / 2); R = xy - nrm * (w[:, None] / 2)
    def cap(center, r, a0):
        return [center + r * np.array([math.cos(a0 + math.pi * k / 8), math.sin(a0 + math.pi * k / 8)]) for k in range(1, 8)]
    a_end = math.atan2(nrm[-1, 1], nrm[-1, 0]); a_st = math.atan2(-nrm[0, 1], -nrm[0, 0])
    poly = list(L) + cap(xy[-1], w[-1] / 2, a_end + math.pi) [::-1] if False else list(L)
    # Kappe am Ende: von L[-1] nach R[-1] im Halbkreis um den Endpunkt (Richtung vorwärts)
    ang = math.atan2(d[-1, 1], d[-1, 0])
    poly += [xy[-1] + w[-1] / 2 * np.array([math.cos(ang + math.pi/2 - math.pi * k / 8), math.sin(ang + math.pi/2 - math.pi * k / 8)]) for k in range(1, 8)]
    poly += list(R[::-1])
    ang0 = math.atan2(d[0, 1], d[0, 0])
    poly += [xy[0] + w[0] / 2 * np.array([math.cos(ang0 - math.pi/2 - math.pi * k / 8), math.sin(ang0 - math.pi/2 - math.pi * k / 8)]) for k in range(1, 8)]
    return poly

def path_d(pts):
    poly = outline(pts)
    return 'M' + ' L'.join(f'{p[0]:.1f} {p[1]:.1f}' for p in poly) + ' Z'

def svg(strokes, W, H, bg=None, opacity=1, force=None):
    body = ''.join(f'<path d="{path_d(s["pts"])}" fill="{force or s.get("c", "#111")}" fill-opacity="{opacity}"/>' for s in strokes)
    rect = f'<rect width="{W}" height="{H}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{rect}{body}</svg>'
