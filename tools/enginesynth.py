#!/usr/bin/env python3
"""Erzeugt für jedes Auto eine eigene, nahtlose Motorschleife (sounds/engine/<key>.wav).

Kein Fremdmaterial: alles wird hier aus der Motorisierung berechnet.
Modell: Zündimpulse (Zylinderzahl, Zündabstände, Bänke) -> Auspuff-Resonanzen,
dazu Verbrennungsrauschen, Ansaugbrummen, Turbo-Pfeifen bzw. Kompressor-Heulen.
Alles läuft im Frequenzbereich (zirkulär), damit die Schleife ohne Naht wiederholt.

Aufruf: python3 tools/enginesynth.py [key ...]   (ohne Argumente: alle)
"""
import sys, os, wave, zlib
import numpy as np

SR = 22050
LOOP_S = 1.5
OUT = os.path.join(os.path.dirname(__file__), '..', 'sounds', 'engine')

# Bauarten: Zündabstände in Grad Kurbelwelle (pro 720°) und Bank je Zündung
def even(cyl, banks=None):
    return [i * 720 / cyl for i in range(cyl)], banks or [0] * cyl

LAYOUT = {
    'i3': even(3), 'i4': even(4), 'i5': even(5), 'i6': even(6),
    'v6': even(6, [0, 1] * 3), 'f6': even(6, [0, 1] * 3),
    'v8x': even(8, [0, 1, 0, 1, 1, 0, 1, 0]),     # Crossplane: ungleich je Bank -> Blubbern
    'v8f': even(8, [0, 1] * 4),                   # Flatplane: gleichmäßig, kreischend
    'v10': even(10, [0, 1] * 5), 'v12': even(12, [0, 1] * 6),
    'w16': even(16, [0, 1, 2, 3] * 4),
}

# key: Bauart, Hubraum l, Nenndrehzahl, Aufladung (na/t/tt/sc/qt), Charakter
#   rough = Unruhe, rasp = Schärfe/Knistern, muff = Dämpfung 0..1, deep = Tieftonanteil, race = offener Auspuff
CARS = {
    'golf':      ('i3', 1.0, 6000, 't',  dict(rough=.10, rasp=.25, muff=.75, deep=.35)),
    'mx5':       ('i4', 1.6, 7200, 'na', dict(rough=.06, rasp=.45, muff=.55, deep=.30)),
    'multipla':  ('i4', 1.6, 6000, 'na', dict(rough=.12, rasp=.20, muff=.80, deep=.25)),
    'manta':     ('i4', 2.0, 6000, 'na', dict(rough=.14, rasp=.40, muff=.50, deep=.40)),
    'm3e30':     ('i4', 2.3, 7250, 'na', dict(rough=.08, rasp=.70, muff=.40, deep=.40)),
    'evo2':      ('i4', 2.5, 7700, 'na', dict(rough=.08, rasp=.65, muff=.45, deep=.40)),
    's15':       ('i4', 2.0, 7200, 't',  dict(rough=.08, rasp=.40, muff=.60, deep=.40)),
    'gryaris':   ('i3', 1.6, 7000, 't',  dict(rough=.10, rasp=.45, muff=.55, deep=.45)),
    'rs3':       ('i5', 2.5, 7000, 't',  dict(rough=.10, rasp=.60, muff=.45, deep=.55)),
    'quattro':   ('i5', 2.1, 6500, 't',  dict(rough=.14, rasp=.50, muff=.50, deep=.45)),
    'm3e46csl':  ('i6', 3.2, 8000, 'na', dict(rough=.05, rasp=.80, muff=.35, deep=.45)),
    'm1e26':     ('i6', 3.5, 7000, 'na', dict(rough=.08, rasp=.70, muff=.40, deep=.45)),
    'supra':     ('i6', 3.0, 6800, 'tt', dict(rough=.05, rasp=.45, muff=.55, deep=.50)),
    'r34':       ('i6', 2.6, 8000, 'tt', dict(rough=.05, rasp=.55, muff=.50, deep=.45)),
    'm4f82':     ('i6', 3.0, 7300, 'tt', dict(rough=.06, rasp=.50, muff=.55, deep=.50)),
    'm3':        ('i6', 3.0, 7200, 'tt', dict(rough=.06, rasp=.55, muff=.55, deep=.55)),
    'm2g87':     ('i6', 3.0, 7200, 'tt', dict(rough=.06, rasp=.55, muff=.55, deep=.55)),
    'gtr':       ('v6', 3.8, 7100, 'tt', dict(kern=1, rough=.06, rasp=.40, muff=.60, deep=.55)),
    'gt3rs':     ('f6', 4.0, 9000, 'na', dict(kern=1, rough=.04, rasp=.95, muff=.30, deep=.40)),
    'c63w204':   ('v8x', 6.2, 7200, 'na', dict(rough=.12, rasp=.65, muff=.35, deep=.95)),
    'slsblack':  ('v8x', 6.2, 8000, 'na', dict(kern=1, rough=.10, rasp=.75, muff=.30, deep=.90)),
    'c8':        ('v8x', 6.2, 6600, 'na', dict(rough=.12, rasp=.55, muff=.40, deep=1.0)),
    'hellcat':   ('v8x', 6.2, 6200, 'sc', dict(rough=.14, rasp=.55, muff=.40, deep=1.0)),
    'cls63':     ('v8x', 5.5, 6400, 'tt', dict(rough=.10, rasp=.50, muff=.50, deep=.90)),
    'gt63':      ('v8x', 4.0, 7000, 'tt', dict(rough=.10, rasp=.55, muff=.45, deep=.90)),
    'g63':       ('v8x', 4.0, 6500, 'tt', dict(rough=.12, rasp=.50, muff=.45, deep=.95)),
    'rs6':       ('v8x', 4.0, 6800, 'tt', dict(rough=.10, rasp=.50, muff=.50, deep=.85)),
    'rsq8':      ('v8x', 4.0, 6800, 'tt', dict(rough=.10, rasp=.45, muff=.55, deep=.85)),
    'urus':      ('v8x', 4.0, 6800, 'tt', dict(rough=.10, rasp=.55, muff=.45, deep=.85)),
    'm5f90':     ('v8x', 4.4, 7200, 'tt', dict(rough=.08, rasp=.45, muff=.55, deep=.80)),
    'panamera':  ('v8x', 4.0, 6800, 'tt', dict(rough=.08, rasp=.45, muff=.55, deep=.80)),
    'm3gtr':     ('v8x', 4.0, 9000, 'na', dict(rough=.10, rasp=1.0, muff=.10, deep=.80, race=1)),
    'jesko':     ('v8f', 5.0, 8500, 'tt', dict(kern=1, rough=.06, rasp=.75, muff=.35, deep=.60)),
    'f40':       ('v8f', 2.9, 7750, 'tt', dict(kern=1, rough=.10, rasp=.70, muff=.30, deep=.55)),
    'mcl750':    ('v8f', 4.0, 8500, 'tt', dict(kern=1, rough=.06, rasp=.60, muff=.45, deep=.55)),
    'sf90':      ('v8f', 4.0, 8000, 'tt', dict(kern=1, rough=.06, rasp=.60, muff=.45, deep=.55)),
    'e60':       ('v10', 5.0, 8250, 'na', dict(kern=1, rough=.05, rasp=.72, muff=.35, deep=.60)),
    'r8':        ('v10', 5.2, 8700, 'na', dict(kern=1, rough=.05, rasp=.90, muff=.30, deep=.60)),
    'carreragt': ('v10', 5.7, 8400, 'na', dict(kern=1, rough=.05, rasp=1.0, muff=.25, deep=.60)),
    'aventador': ('v12', 6.5, 8500, 'na', dict(kern=1, rough=.04, rasp=.90, muff=.30, deep=.65)),
    'f812':      ('v12', 6.5, 8900, 'na', dict(kern=1, rough=.03, rasp=1.0, muff=.25, deep=.60)),
    'revuelto':  ('v12', 6.5, 9500, 'na', dict(kern=1, rough=.03, rasp=.95, muff=.30, deep=.60)),
    'chiron':    ('w16', 8.0, 6700, 'qt', dict(kern=1, rough=.05, rasp=.35, muff=.60, deep=.95)),
}

TARGET_RMS = None  # wird aus sounds/engine.wav übernommen


def ref_rpm(redline):
    # Im Spiel läuft die Schleife mit Tempo 0,56 … 1,55: Mitte der Schleife = gut die Hälfte der Nenndrehzahl
    return redline * 0.55


def damped(f, decay_s, n, phase=0.0):
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t + phase) * np.exp(-t / decay_s)


def bandshape(freqs, lo=None, hi=None, order=2):
    g = np.ones_like(freqs)
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(freqs, 1)) ** (2 * order))
    if hi:
        g *= 1 / np.sqrt(1 + (freqs / hi) ** (2 * order))
    return g


def render(key):
    lay, disp, redline, boost, ch = CARS[key]
    rough, rasp, muff, deep = ch['rough'], ch['rasp'], ch['muff'], ch['deep']
    race = ch.get('race', 0)
    kern = ch.get('kern', 0)   # kerniger/tiefer: weniger Drehzahl, tiefere Resonanzen, mehr Bass und Unruhe
    deep = min(1.3, deep + 0.4 * kern); rough += 0.04 * kern
    angles, banks = LAYOUT[lay]
    cyl = len(angles)
    rng = np.random.default_rng(zlib.crc32(key.encode()))

    rpm = ref_rpm(redline) * (1 - 0.2 * kern)
    cycle = 120.0 / rpm                         # ein Arbeitsspiel = 2 Umdrehungen
    k = max(1, round(LOOP_S / cycle))
    N = int(round(k * cycle * SR))
    cycle = N / SR / k                          # exakt ganzzahlig in der Schleife
    rpm = 120.0 / cycle
    T = N / SR
    f = np.fft.rfftfreq(N, 1 / SR)

    nb = max(banks) + 1
    # feste Unterschiede je Zylinder (wie bei echten Motoren) + kleine Streuung je Zündung
    cyl_amp = 1 + rng.normal(0, 0.03 + rough * 0.25, cyl)
    bank_gain = [1.0, 0.82 - 0.12 * kern, 0.92, 0.75][:nb]

    # Zündimpulse je Bank als Spektrum (bandbegrenzt, exakt periodisch)
    P = [np.zeros(len(f), complex) for _ in range(nb)]
    env_t = np.zeros(N)
    for c in range(k):
        for i in range(cyl):
            jit = rng.normal(0, 0.004 + rough * 0.02) * (720 / cyl)
            ang = angles[i] + jit
            t = (c + ang / 720.0) * cycle
            a = cyl_amp[i] * (1 + rng.normal(0, 0.02 + rough * 0.35))
            P[banks[i]] += a * np.exp(-2j * np.pi * f * t)
            env_t[int(t * SR) % N] += a

    # Auspuff: Resonanzen hängen vom Hubraum/Rohrlänge ab (groß = tiefer)
    base = 95 * (6.5 / max(disp, 1.0)) ** 0.35 * (1 + 0.35 * (redline - 6500) / 3000)
    base *= 1 - 0.3 * kern
    irn = int(0.09 * SR)
    sig = np.zeros(len(f), complex)
    for b in range(nb):
        shift = 1 + 0.06 * b
        ir = (damped(base * shift, 0.018 + 0.02 * deep, irn) * (0.6 + deep)
              + damped(base * 2.37 * shift, 0.010, irn, 0.7) * 0.7
              + damped(base * 4.1 * shift, 0.006, irn, 1.3) * (0.25 + 0.6 * rasp)
              + damped(base * 7.3 * shift, 0.003, irn, 0.4) * (0.15 + 0.8 * rasp))
        # Knall der Zündung: sehr kurzer Rausch-Anteil -> Schärfe
        click = rng.normal(0, 1, irn) * np.exp(-np.arange(irn) / SR / (0.0012 + 0.0015 * rasp))
        ir = ir + click * (0.15 + 0.9 * rasp) * (1.6 if race else 1)
        H = np.fft.rfft(ir, N)
        sig += P[b] * H * bank_gain[b]

    # Dämpfung (Schalldämpfer); Turbos glätten die Pulse zusätzlich
    turbo = boost in ('t', 'tt', 'qt')
    hi = 900 + 6500 * (1 - muff) - (500 if turbo else 0)
    hi *= 1 - 0.25 * kern
    sig *= bandshape(f, lo=22, hi=hi, order=2)
    out = np.fft.irfft(sig, N)

    # Tieftonanteil: die Zündfrequenz selbst (Grollen)
    fire = rpm / 60 * cyl / 2
    low = np.fft.irfft(sum(P) * bandshape(f, lo=18, hi=fire * 1.6, order=3), N)
    out = out / (np.std(out) + 1e-9) + low / (np.std(low) + 1e-9) * (0.25 + 0.6 * deep)

    # Verbrennungs-/Mechanikrauschen, im Takt der Zündungen
    win = np.hanning(int(SR * cycle / cyl * 0.8) | 1)
    env = np.fft.irfft(np.fft.rfft(env_t) * np.fft.rfft(win, N), N)
    env = np.clip(env / (env.max() + 1e-9), 0, 1)
    nz = rng.normal(0, 1, N)
    nz = np.fft.irfft(np.fft.rfft(nz) * bandshape(f, lo=700, hi=2500 + 3500 * rasp), N)
    nz = nz / (np.std(nz) + 1e-9) * (0.25 + 0.75 * env)
    out += nz * (0.08 + 0.22 * rasp) * (1.5 if race else 1)

    def periodic(freq):  # Frequenz auf ganzzahlige Schwingungen pro Schleife runden -> keine Naht
        return round(freq * T) / T

    t = np.arange(N) / SR
    if turbo:
        # Pfeifen (bei 'qt' vier Lader, leicht verstimmt) + Luftrauschen
        n_t = 4 if boost == 'qt' else (2 if boost == 'tt' else 1)
        for j in range(n_t):
            wf = periodic((5200 + 900 * j + rng.uniform(-150, 150)) * (0.85 if boost == 'qt' else 1))
            out += np.sin(2 * np.pi * wf * t + j) * (0.035 / np.sqrt(n_t))
        air = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, N)) * bandshape(f, lo=1800, hi=4200, order=3), N)
        out += air / (np.std(air) + 1e-9) * (0.06 if boost == 'qt' else 0.045)
    if boost == 'sc':
        rot = rpm / 60
        for order, amp in ((38, 0.11), (76, 0.035), (19, 0.03)):
            out += np.sin(2 * np.pi * periodic(rot * order) * t) * amp

    out = np.fft.irfft(np.fft.rfft(out) * bandshape(f, lo=25, hi=9000, order=2), N)
    gain = 1.0 + 0.18 * deep + (0.2 if race else 0)
    out = out / np.sqrt(np.mean(out ** 2)) * TARGET_RMS * gain
    peak = np.max(np.abs(out))
    if peak > 0.95:  # weich begrenzen statt hart abschneiden
        out = np.tanh(out / 0.95 * 1.1) * 0.95 / np.tanh(1.1)
    return out, rpm, cycle


def write(path, x):
    d = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(d.tobytes())


def main():
    global TARGET_RMS
    src = os.path.join(os.path.dirname(__file__), '..', 'sounds', 'engine.wav')
    with wave.open(src) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
    TARGET_RMS = float(np.sqrt(np.mean(a ** 2)))
    os.makedirs(OUT, exist_ok=True)
    keys = sys.argv[1:] or list(CARS)
    for key in keys:
        x, rpm, cyc = render(key)
        write(os.path.join(OUT, f'{key}.wav'), x)
        print(f'{key:10s} {CARS[key][0]:4s} {rpm:6.0f} U/min  {len(x) / SR:.2f} s  peak {np.max(np.abs(x)):.2f}')


if __name__ == '__main__':
    main()
