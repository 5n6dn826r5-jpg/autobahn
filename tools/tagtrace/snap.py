"""Magnetischer Stift: jeder handgesetzte Punkt rückt höchstens r Einheiten auf die Strichmitte im Foto; Breite = gemessene Strichdicke."""
import sys, importlib, numpy as np, cv2, pprint
def mask_of(photo, W, H, dark=True, thr=None, chan=None):
    ph = cv2.resize(cv2.imread(photo), (W, H))
    if chan is not None:
        g = chan(ph)
    else:
        g = cv2.cvtColor(ph, cv2.COLOR_BGR2GRAY); g = cv2.createCLAHE(3.0, (8, 8)).apply(g)
        if not dark: g = 255 - g
    if thr is None:
        thr, _ = cv2.threshold(cv2.GaussianBlur(g, (5, 5), 0), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    m = (cv2.GaussianBlur(g, (3, 3), 0) < thr).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return m
def snap(S, m, r=9, wmin=5, keep_w=False):
    dt = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    H, W = m.shape
    out = []
    for s in S:
        if s.get('fix'): out.append(s); continue   # von Hand festgelegt, nicht einrasten
        pts = []
        for (x, y, w) in s['pts']:
            xi, yi = int(round(x)), int(round(y))
            best, bx, by = -1, x, y
            for yy in range(max(0, yi - r), min(H, yi + r + 1)):
                for xx in range(max(0, xi - r), min(W, xi + r + 1)):
                    d2 = (xx - x) ** 2 + (yy - y) ** 2
                    if d2 > r * r: continue
                    v = dt[yy, xx] - 0.04 * d2 ** 0.5
                    if v > best: best, bx, by = v, xx, yy
            nw = w if keep_w or dt[by, bx] <= 0 else min(1.5 * w, max(0.75 * w, wmin, round(2 * dt[by, bx], 1)))   # Messung nur in Grenzen der Handbreite
            pts.append((int(bx), int(by), float(nw if dt[by, bx] > 0 else w)))
        out.append({**s, 'pts': pts})
    return out
if __name__ == '__main__':
    mod = importlib.import_module(sys.argv[1]); photo = sys.argv[2]
    m = mask_of(photo, mod.W, mod.H)
    cv2.imwrite(sys.argv[1] + '_mask.png', m * 255)
    S = snap(mod.S, m, r=int(sys.argv[3]) if len(sys.argv) > 3 else 9, keep_w=getattr(mod, 'KEEP_W', False))
    with open(sys.argv[1] + '_fit.py', 'w') as f:
        f.write(f'W, H = {mod.W}, {mod.H}\nS = ' + pprint.pformat(S, width=200) + '\n')
