#!/usr/bin/env python3
"""Länderprofile XK AL MK PL IT FR BE ES CZ RS BA HR GR (data/plates/<ISO>.json) und verkürzte Länderliste.
Belegt (Wikipedia, Verordnungen): Maße, Formate, Buchstaben, Codes, Farben, Elemente. Nicht belegt: genaue mm-Lagen
der Elemente und Schriftnamen – dafür D-DIN (frei) und EU-Streifen 44 mm wie beim niederländischen Profil."""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = ROOT / 'data' / 'plates'
def save(iso, d): json.dump(d, open(P / f'{iso}.json', 'w'), ensure_ascii=False, indent=1)

WHITE, BLACK, EU = '#f7f7f3', '#111', '#0b3ea8'
BORDER = {"w": 1.1, "c": BLACK, "inset": 1.3, "r": 4}
def band(text, stars=True, side='l', w=44, items=None, bg=EU, c='#fff', h=104.8):
    it = items if items is not None else ([{"stars": 30, "y": 30}] if stars else []) + ([{"t": text, "y": 78 if stars else 55, "h": 19, "font": "din-b", "c": c, "maxW": w - 8}] if text else [])
    return {"side": side, "w": w, "x": 2.6, "y": 2.6, "h": h, "bg": bg, "items": it}
def plate(rows, bands=(), mm=(520, 110), bg=WHITE, fg=BLACK, border=BORDER, r=5, pad=10):
    return {"mm": list(mm), "r": r, "bg": bg, "fg": fg, "border": border, "bands": list(bands), "pad": pad, "rows": rows}
def row(parts, h=70, gap=14, font='din-b', y=None, mm_h=110):
    return {"y": y if y is not None else mm_h / 2, "h": h, "font": font, "gap": gap, "parts": parts}
def std(L, front=None):
    return {"rear": [{"id": "std", "n": f"{L['mm'][0]} × {L['mm'][1]}"}], "front": [{"id": "std", "n": f"{(front or L)['mm'][0]} × {(front or L)['mm'][1]}"}],
            "layouts": {"rear-std": L, "front-std": front or L}}
WIKI = 'https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_'
AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
minus = lambda s: ''.join(c for c in AZ if c not in s)

# ---------------- Kosovo: „01 234-AB“, Wappen zwischen Regionalcode und Ziffern, blaues Feld „RKS“ in Gold
xk_reg = [("01", "Prishtina"), ("02", "Mitrovica"), ("03", "Peja"), ("04", "Prizren"), ("05", "Ferizaj"), ("06", "Gjilan"), ("07", "Gjakova")]
xk_border = {"w": 4, "c": BLACK, "inset": 0, "r": 5}
xk = plate([row(["{reg}", {"gap": 6}, {"e": "img:assets/plates/emblems/xk.svg", "w": 26, "h": 34}, {"gap": 6}, "{serial}"], gap=10)],
           [band(None, items=[{"t": "RKS", "y": 55, "h": 16, "font": "din-b", "c": "#f2c200", "maxW": 34}], w=40, h=102, )], border=xk_border)
xk['bands'][0].update({"x": 4, "y": 4})
save('XK', {"iso": "XK", "vc": "RKS", "font": "din-b", "regionField": "reg",
    "src": [WIKI + 'Kosovo', 'Administrative Instruction (MI) No. 16/2016 on registration plates'],
    "notes": "520 × 110, weiß reflektierend, schwarzer Rahmen 4 mm, schwarze Schrift. Regionalcode, Wappen, drei Ziffern (ab 101), Strich, zwei Buchstaben A–Q.",
    "fields": [{"k": "reg", "type": "region", "label": "Region", "opts": [{"id": i, "n": f"{i} {n}", "w": 3 if i == '01' else 1} for i, n in xk_reg]},
               {"k": "serial", "type": "serial", "label": "Ziffern und Buchstaben", "letters": AZ[:17], "formats": [{"p": "999-XX", "w": 1}],
                "block": ["^0", "^100"], "msg": "Drei Ziffern (101–999) und zwei Buchstaben A–Q, z. B. 234-AB."}],
    "text": "{reg} {serial}", "example": {"reg": "01", "serial": "234AB"}, **std(xk)})

# ---------------- Albanien: „AB 123 CD“, links blaues Feld mit weißem Doppeladler und „AL“, rechts blaues Feld, Hologramm
al_l = band(None, items=[{"e": "img:assets/plates/emblems/al-eagle.svg", "y": 36, "w": 30, "h": 32}, {"t": "AL", "y": 80, "h": 19, "font": "din-b", "c": "#fff"}], h=106.8)
al_r = {**band(None, items=[], side='r', w=44, h=106.8)}
al = plate([row(["{serial.1}", {"e": "holo", "w": 11, "h": 11}, "{serial.2-3}"], gap=12, mm_h=112)], [al_l, al_r], mm=(520, 112))
save('AL', {"iso": "AL", "vc": "AL", "font": "din-b",
    "src": [WIKI + 'Albania', 'Vendim i Këshillit të Ministrave / DPSHTRR (Maße 520 × 112)'],
    "notes": "520 × 112 nach DPSHTRR. Kein Regionalcode. Buchstaben ohne O, Q, V, X, Y, W; Z am Anfang nur für Staatsfahrzeuge.",
    "fields": [{"k": "serial", "type": "serial", "label": "Kennzeichen", "letters": minus('OQVXYW'), "formats": [{"p": "XX 999 XX", "w": 1}],
                "block": ["^Z"], "msg": "Zwei Buchstaben, drei Ziffern, zwei Buchstaben, z. B. AB 123 CD (ohne O, Q, V, W, X, Y; nicht mit Z)."}],
    "text": "{serial}", "example": {"serial": "AA123BC"}, **std(al)})

# ---------------- Nordmazedonien: „SK 1234 AB“, rotes Feld mit gelben kyrillischen Buchstaben, blaues Feld „NMK“
mk_reg = "BE Berovo|BT Bitola|DB Debar|DE Delčevo|DH Demir Hisar|DK Demir Kapija|GE Gevgelija|GV Gostivar|KA Kavadarci|KI Kičevo|KO Kočani|KR Kratovo|KP Kriva Palanka|KS Kruševo|KU Kumanovo|MB Makedonski Brod|MK Makedonska Kamenica|NE Negotino|OH Ohrid|PE Pehčevo|PP Prilep|PS Probištip|RA Radoviš|RE Resen|SK Skopje|SN Sveti Nikole|SU Struga|SR Strumica|ST Štip|TE Tetovo|VA Valandovo|VE Veles|VI Vinica|VV Vevčani".split('|')
assert len(mk_reg) == 34
mk_border = {"w": 1.1, "c": BLACK, "inset": 1.3, "r": 11}
mk = plate([row(["{reg}", {"gap": 6}, {"e": "mkbox:{cyr}", "w": 26, "h": 44}, {"gap": 6}, "{serial}"], gap=10)], [band("NMK", stars=False, w=42)], border=mk_border, r=12)
mk['bands'][0]['r'] = [10, 0, 0, 10]
save('MK', {"iso": "MK", "vc": "NMK", "font": "din-b", "regionField": "reg",
    "src": [WIKI + 'North_Macedonia', 'Правилник за регистарски таблички (Pravilnik)'],
    "notes": "520 × 110, Rahmenlinie mit Eckradius 12. Rotes Feld: Regionalcode und die zwei Endbuchstaben in Kyrillisch. Buchstaben ohne Q, W, X, Y.",
    "fields": [{"k": "reg", "type": "region", "label": "Region", "search": True, "opts": [{"id": s[:2], "n": f"{s[:2]} {s[3:]}", "w": 4 if s[:2] == 'SK' else 1} for s in mk_reg]},
               {"k": "serial", "type": "serial", "label": "Ziffern und Buchstaben", "letters": minus('QWXY'), "formats": [{"p": "9999 XX", "w": 1}],
                "msg": "Vier Ziffern und zwei Buchstaben, z. B. 1234 AB (ohne Q, W, X, Y)."}],
    "text": "{reg} {serial}", "example": {"reg": "SK", "serial": "1234AB"}, **std(mk)})

# ---------------- Polen: Kreiscode + Serie, EU-Feld „PL“
pl_l = minus('BDIOZQ')
pl_f2 = [{"p": "99999", "w": 1}, {"p": "9999X", "w": 2}, {"p": "999XX", "w": 2}]
pl_f3 = [{"p": "X999", "w": 1}, {"p": "99XX", "w": 1}]
pl_opts, seen = [], set()
for ln in open(ROOT.parent / 'work' / 'plates' / 'pl.txt', encoding='utf-8') if (ROOT.parent / 'work' / 'plates' / 'pl.txt').exists() else []:
    c, n = ln.strip().split('|'); assert c not in seen, c; seen.add(c)
    pl_opts.append({"id": c, "n": f"{c} {n}", "formats": pl_f2 if len(c) == 2 else pl_f3, "w": 3 if c in ('WA', 'WI', 'KR', 'DW', 'PO', 'GD', 'EL') else 1})
if not pl_opts: pl_opts = json.load(open(P / 'PL.json'))['fields'][0]['opts']
assert len(pl_opts) >= 400, len(pl_opts)
pl = plate([row(["{reg} {serial}"], gap=16)], [band("PL")])
save('PL', {"iso": "PL", "vc": "PL", "font": "din-b", "regionField": "reg",
    "src": [WIKI + 'Poland', 'Rozporządzenie w sprawie rejestracji i oznakowania pojazdów'],
    "notes": "520 × 110. Zweibuchstabige Kreiscodes: 5 Ziffern, 4 Ziffern + Buchstabe oder 3 Ziffern + 2 Buchstaben; dreibuchstabige: Buchstabe + 3 Ziffern oder 2 Ziffern + 2 Buchstaben. Kein Q; B, D, I, O, Z nicht in der Serie.",
    "fields": [{"k": "reg", "type": "region", "label": "Kreis", "search": True, "opts": pl_opts},
               {"k": "serial", "type": "serial", "label": "Serie", "letters": pl_l, "formats": pl_f2 + pl_f3,
                "msg": "Serie passt nicht zum Kreiscode (2 Buchstaben: 12345, 1234A, 123AC; 3 Buchstaben: A123, 12AC)."}],
    "text": "{reg} {serial}", "example": {"reg": "WI", "serial": "12345"}, **std(pl)})

# ---------------- Italien: „AA 000 AA“, EU-Feld „I“ links, blaues Feld rechts (frei), vorne 360 × 110
it_letters = minus('IOQU')
it_r = band(None, items=[], side='r', w=44)
it = plate([row(["{serial}"], gap=14)], [band("I"), it_r])
it_front = plate([row(["{serial}"], gap=10, h=62)], [band("I", w=36), {**it_r, "w": 36}], mm=(360, 110), pad=6)
save('IT', {"iso": "IT", "vc": "I", "font": "din-b",
    "src": [WIKI + 'Italy', 'Codice della strada, Regolamento art. 260'],
    "notes": "Hinten 520 × 110, vorne 360 × 110. Rechtes Feld (Jahr/Provinz) ist freiwillig und bleibt leer. Buchstaben ohne I, O, Q, U.",
    "fields": [{"k": "serial", "type": "serial", "label": "Kennzeichen", "letters": it_letters, "formats": [{"p": "XX 999XX", "w": 1}],
                "msg": "Zwei Buchstaben, drei Ziffern, zwei Buchstaben, z. B. GH 123AB (ohne I, O, Q, U)."}],
    "text": "{serial}", "example": {"serial": "GH123AB"}, **std(it, it_front)})

# ---------------- Frankreich: „AA-123-AA“, EU-Feld „F“, rechts Departementsnummer
fr_dep = """01 Ain|02 Aisne|03 Allier|04 Alpes-de-Haute-Provence|05 Hautes-Alpes|06 Alpes-Maritimes|07 Ardèche|08 Ardennes|09 Ariège|10 Aube|11 Aude|12 Aveyron|13 Bouches-du-Rhône|14 Calvados|15 Cantal|16 Charente|17 Charente-Maritime|18 Cher|19 Corrèze|2A Corse-du-Sud|2B Haute-Corse|21 Côte-d'Or|22 Côtes-d'Armor|23 Creuse|24 Dordogne|25 Doubs|26 Drôme|27 Eure|28 Eure-et-Loir|29 Finistère|30 Gard|31 Haute-Garonne|32 Gers|33 Gironde|34 Hérault|35 Ille-et-Vilaine|36 Indre|37 Indre-et-Loire|38 Isère|39 Jura|40 Landes|41 Loir-et-Cher|42 Loire|43 Haute-Loire|44 Loire-Atlantique|45 Loiret|46 Lot|47 Lot-et-Garonne|48 Lozère|49 Maine-et-Loire|50 Manche|51 Marne|52 Haute-Marne|53 Mayenne|54 Meurthe-et-Moselle|55 Meuse|56 Morbihan|57 Moselle|58 Nièvre|59 Nord|60 Oise|61 Orne|62 Pas-de-Calais|63 Puy-de-Dôme|64 Pyrénées-Atlantiques|65 Hautes-Pyrénées|66 Pyrénées-Orientales|67 Bas-Rhin|68 Haut-Rhin|69 Rhône|70 Haute-Saône|71 Saône-et-Loire|72 Sarthe|73 Savoie|74 Haute-Savoie|75 Paris|76 Seine-Maritime|77 Seine-et-Marne|78 Yvelines|79 Deux-Sèvres|80 Somme|81 Tarn|82 Tarn-et-Garonne|83 Var|84 Vaucluse|85 Vendée|86 Vienne|87 Haute-Vienne|88 Vosges|89 Yonne|90 Territoire de Belfort|91 Essonne|92 Hauts-de-Seine|93 Seine-Saint-Denis|94 Val-de-Marne|95 Val-d'Oise|971 Guadeloupe|972 Martinique|973 Guyane|974 La Réunion|976 Mayotte""".split('|')
assert len(fr_dep) == 101, len(fr_dep)
fr_opts = [{"id": s.split(' ', 1)[0], "n": s, "w": 3 if s.startswith(('75', '13', '69', '59', '33')) else 1} for s in fr_dep]
fr_r = band(None, side='r', items=[{"t": "{dep}", "y": 78, "h": 17, "font": "din-b", "c": "#fff", "maxW": 38}])
fr = plate([row(["{serial}"], gap=10)], [band("F"), fr_r])
save('FR', {"iso": "FR", "vc": "F", "font": "din-b", "regionField": "dep",
    "src": [WIKI + 'France', 'Arrêté du 9 février 2009 (SIV)'],
    "notes": "520 × 110, Nummer landesweit (nicht an den Ort gebunden). Rechtes Feld: Departementsnummer frei wählbar, Regionslogo vereinfacht weggelassen. Buchstaben ohne I, O, U; SS und WW nicht vergeben.",
    "fields": [{"k": "dep", "type": "region", "label": "Département", "search": True, "opts": fr_opts},
               {"k": "serial", "type": "serial", "label": "Kennzeichen", "letters": minus('IOU'), "formats": [{"p": "XX-999-XX", "w": 1}],
                "block": ["^SS", "SS$", "^WW"], "msg": "Format AA-123-AA (ohne I, O, U; nicht SS, nicht WW am Anfang)."}],
    "text": "{serial}", "example": {"dep": "75", "serial": "AB123CD"}, **std(fr)})

# ---------------- Belgien: „1-ABC-123“, rubinrote Schrift (RAL 3003), EU-Feld „B“
RUBY = '#9b111e'
be = plate([row(["{serial}"], gap=10)], [band("B")], fg=RUBY, border={**BORDER, "c": RUBY})
save('BE', {"iso": "BE", "vc": "B", "font": "din-b",
    "src": [WIKI + 'Belgium', 'Koninklijk besluit 20 juli 2001 (DIV)'],
    "notes": "520 × 110, Schrift und Rand rubinrot (RAL 3003). Format Ziffer-drei Buchstaben-drei Ziffern.",
    "fields": [{"k": "serial", "type": "serial", "label": "Kennzeichen", "letters": AZ, "formats": [{"p": "1-XXX-999", "w": 1}],
                "msg": "Format 1-ABC-123: Ziffer 1–9, drei Buchstaben, drei Ziffern."}],
    "text": "{serial}", "example": {"serial": "2ABC123"}, **std(be)})

# ---------------- Spanien: „1234 BCD“, 500 × 110, EU-Feld „E“, nur Konsonanten
es = plate([row(["{serial}"], gap=16)], [band("E")], mm=(500, 110))
save('ES', {"iso": "ES", "vc": "E", "font": "din-b",
    "src": [WIKI + 'Spain', 'Real Decreto 2822/1998 (Reglamento General de Vehículos), Anexo XVIII'],
    "notes": "500 × 110, landesweite Nummer: vier Ziffern und drei Konsonanten (B C D F G H J K L M N P R S T V W X Y Z).",
    "fields": [{"k": "serial", "type": "serial", "label": "Matrícula", "letters": "BCDFGHJKLMNPRSTVWXYZ", "formats": [{"p": "9999 XXX", "w": 1}],
                "msg": "Vier Ziffern und drei Konsonanten, z. B. 1234 BCD (keine Vokale, kein Q, kein Ñ)."}],
    "text": "{serial}", "example": {"serial": "1234BCD"}, **std(es)})

# ---------------- Tschechien: „1A2 3456“, Buchstabe an zweiter Stelle = Region, EU-Feld „CZ“
cz_reg = "A Praha|B Jihomoravský kraj|C Jihočeský kraj|E Pardubický kraj|H Královéhradecký kraj|J Kraj Vysočina|K Karlovarský kraj|L Liberecký kraj|M Olomoucký kraj|P Plzeňský kraj|S Středočeský kraj|T Moravskoslezský kraj|U Ústecký kraj|Z Zlínský kraj".split('|')
cz = plate([row(["{a}{kraj}{serial}"], gap=16)], [band("CZ")])
save('CZ', {"iso": "CZ", "vc": "CZ", "font": "din-b", "regionField": "kraj",
    "src": [WIKI + 'the_Czech_Republic', 'Vyhláška č. 343/2014 Sb.'],
    "notes": "520 × 110. Zweites Zeichen = Kraj-Buchstabe, dann Ziffer oder Buchstabe, Leerzeichen, vier Ziffern.",
    "fields": [{"k": "kraj", "type": "region", "label": "Kraj", "opts": [{"id": s[0], "n": f"{s[0]} {s[2:]}", "w": 3 if s[0] == 'A' else 1} for s in cz_reg]},
               {"k": "a", "type": "num", "label": "Erste Ziffer", "min": 1, "max": 1},
               {"k": "serial", "type": "serial", "label": "Rest", "formats": [{"p": "9 9999", "w": 1}],
                "msg": "Nach dem Kraj-Buchstaben: eine Ziffer, dann vier Ziffern (z. B. 1A2 3456)."}],
    "text": "{a}{kraj}{serial}", "example": {"kraj": "A", "a": "1", "serial": "23456"}, **std(cz)})

# ---------------- Serbien: „BG 123-AB“, blaues Feld „SRB“, Kreuzschild mit kyrillischem Code
rs_raw = "AL АЛ Aleksinac|AR АР Aranđelovac|AC АЦ Aleksandrovac|BB ББ Bajina Bašta|BG БГ Beograd|BO БО Bor|BP БП Bačka Palanka|BT БТ Bačka Topola|BĆ БЋ Bogatić|BU БУ Bujanovac|BČ БЧ Bečej|VA ВА Valjevo|VB ВБ Vrnjačka Banja|VL ВЛ Vlasotince|VP ВП Velika Plana|VR ВР Vranje|VS ВС Vrbas|VŠ ВШ Vršac|GM ГМ Gornji Milanovac|DE ДЕ Despotovac|ZA ЗА Zaječar|ZR ЗР Zrenjanin|IN ИН Inđija|IC ИЦ Ivanjica|JA ЈА Jagodina|KA КА Kanjiža|KC КЦ Koceljeva|KV КВ Kraljevo|KG КГ Kragujevac|KŽ КЖ Knjaževac|KI КИ Kikinda|KL КЛ Kladovo|KO КО Kovin|KU КУ Kula|KŠ КШ Kruševac|LB ЛБ Lebane|LE ЛЕ Leskovac|LO ЛО Loznica|LU ЛУ Lučani|NV НВ Nova Varoš|NG НГ Negotin|NI НИ Niš|NP НП Novi Pazar|NS НС Novi Sad|PA ПА Pančevo|PB ПБ Priboj|PŽ ПЖ Požega|PI ПИ Pirot|PK ПК Prokuplje|PN ПН Paraćin|PO ПО Požarevac|PP ПП Prijepolje|PT ПТ Petrovac|RA РА Raška|RU РУ Ruma|SA СА Senta|SM СМ Sremska Mitrovica|SV СВ Svilajnac|SD СД Smederevo|SJ СЈ Sjenica|SO СО Sombor|SP СП Smederevska Palanka|ST СТ Stara Pazova|SU СУ Subotica|SC СЦ Surdulica|TO ТО Topola|TS ТС Trstenik|TT ТТ Tutin|ĆU ЋУ Ćuprija|UB УБ Ub|UE УЕ Užice|ČA ЧА Čačak|ŠA ША Šabac|ŠI ШИ Šid".split('|')
assert len(rs_raw) == 74, len(rs_raw)
rs_opts = [{"id": s.split(' ')[0], "cy": s.split(' ')[1], "n": f"{s.split(' ')[0]} {s.split(' ', 2)[2]}", "w": 4 if s.startswith(('BG', 'NS', 'NI', 'KG')) else 1} for s in rs_raw]
rs = plate([row(["{reg}", {"gap": 6}, {"e": "rsshield:{reg.cy}", "w": 24, "h": 52}, {"gap": 6}, "{serial}"], gap=10)], [band("SRB", stars=False, w=42)])
save('RS', {"iso": "RS", "vc": "SRB", "font": "din-b", "regionField": "reg",
    "src": [WIKI + 'Serbia', 'Pravilnik o registraciji motornih i priključnih vozila'],
    "notes": "520 × 110 (Infobox; im Text 520,5 × 112,9). Zwischen Ortscode und Ziffern das Serbische Kreuz im Schild, darunter der Ortscode in Kyrillisch. Seit 2017 keine Ć Č Š Ž Đ W Y in der Serie.",
    "fields": [{"k": "reg", "type": "region", "label": "Ort", "search": True, "opts": rs_opts},
               {"k": "serial", "type": "serial", "label": "Ziffern und Buchstaben", "letters": minus('WY'), "formats": [{"p": "999-XX", "w": 2}, {"p": "9999-XX", "w": 1}],
                "msg": "Drei oder vier Ziffern, Strich, zwei Buchstaben, z. B. 123-AB."}],
    "text": "{reg} {serial}", "example": {"reg": "BG", "serial": "123AB"}, **std(rs)})

# ---------------- Bosnien und Herzegowina: „A12-B-345“, nur A E O J K M T, kein Feld
ba = plate([row(["{serial}"], gap=10)], [])
save('BA', {"iso": "BA", "vc": "BIH", "font": "din-b",
    "src": [WIKI + 'Bosnia_and_Herzegovina'],
    "notes": "520 × 110, ohne Länderfeld, ohne Ortsbezug. Nur Buchstaben, die im Lateinischen und Kyrillischen gleich aussehen: A E O J K M T.",
    "fields": [{"k": "serial", "type": "serial", "label": "Kennzeichen", "letters": "AEOJKMT", "formats": [{"p": "X99-X-999", "w": 1}],
                "msg": "Format A12-B-345 mit den Buchstaben A, E, O, J, K, M, T."}],
    "text": "{serial}", "example": {"serial": "A12K345"}, **std(ba)})

# ---------------- Kroatien: „ZG 000-A“ bis „ZG 0000-AA“, Wappen zwischen Stadtcode und Ziffern
hr_raw = "BJ Bjelovar|BM Beli Manastir|ČK Čakovec|DA Daruvar|DE Delnice|DJ Đakovo|DU Dubrovnik|GS Gospić|IM Imotski|KA Karlovac|KC Koprivnica|KR Krapina|KT Kutina|KŽ Križevci|MA Makarska|NA Našice|NG Nova Gradiška|OG Ogulin|OS Osijek|PU Pula|PŽ Požega|RI Rijeka|SB Slavonski Brod|SK Sisak|SL Slatina|ST Split|ŠI Šibenik|VK Vinkovci|VT Virovitica|VU Vukovar|VŽ Varaždin|ZD Zadar|ZG Zagreb|ŽU Županja".split('|')
assert len(hr_raw) == 34
hr = plate([row(["{reg}", {"gap": 6}, {"e": "img:assets/plates/emblems/hr.svg", "w": 22, "h": 38}, {"gap": 6}, "{serial}"], gap=10)], [])
save('HR', {"iso": "HR", "vc": "HR", "font": "din-b", "regionField": "reg",
    "src": [WIKI + 'Croatia', 'Pravilnik o registraciji i označavanju vozila'],
    "notes": "520 × 110. Kroatisches Wappen zwischen Stadtcode und Ziffern. Q, W, X, Y werden nicht verwendet.",
    "fields": [{"k": "reg", "type": "region", "label": "Stadt", "search": True, "opts": [{"id": s.split(' ')[0], "n": s, "w": 4 if s.startswith(('ZG', 'ST', 'RI', 'OS')) else 1} for s in hr_raw]},
               {"k": "serial", "type": "serial", "label": "Ziffern und Buchstaben", "letters": minus('QWXY'),
                "formats": [{"p": "999-X", "w": 1}, {"p": "999-XX", "w": 2}, {"p": "9999-X", "w": 1}, {"p": "9999-XX", "w": 2}],
                "msg": "Drei oder vier Ziffern, Strich, ein oder zwei Buchstaben, z. B. 123-AB."}],
    "text": "{reg} {serial}", "example": {"reg": "ZG", "serial": "1234AB"}, **std(hr)})

# ---------------- Griechenland: „ABC-1234“, EU-Feld „GR“, nur Buchstaben mit lateinischem Gegenstück
gr = plate([row(["{serial}"], gap=10)], [band("GR")])
save('GR', {"iso": "GR", "vc": "GR", "font": "din-b",
    "src": [WIKI + 'Greece'],
    "notes": "520 × 110. Nur Α Β Ε Ζ Η Ι Κ Μ Ν Ο Ρ Τ Υ Χ (gleich aussehend wie A B E Z H I K M N O P T Y X). Präfix je Bezirk hier nicht unterschieden.",
    "fields": [{"k": "serial", "type": "serial", "label": "Kennzeichen", "letters": "ABEZHIKMNOPTYX", "formats": [{"p": "XXX-9999", "w": 1}],
                "msg": "Drei Buchstaben (A B E Z H I K M N O P T Y X), Strich, vier Ziffern."}],
    "text": "{serial}", "example": {"serial": "IKA1234"}, **std(gr)})

# ---------------- Länderliste auf 20 Länder kürzen
KEEP = 'DE AT CH LI NL TR GB XK AL MK PL IT FR BE ES CZ RS BA HR GR'.split()
idx = json.load(open(P / 'index.json'))
idx['countries'] = [c for c in idx['countries'] if c['iso'] in KEEP]
for c in idx['countries']:
    c['profile'] = True; c['done'] = True; c.pop('note', None); c.pop('uses', None)
    c['st'] = {k: True for k in c['st']}
idx['first'] = [i for i in idx['first'] if i in KEEP]
assert len(idx['countries']) == 20, len(idx['countries'])
json.dump(idx, open(P / 'index.json', 'w'), ensure_ascii=False, indent=1)
print('ok', len(idx['countries']))
