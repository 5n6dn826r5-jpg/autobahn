#!/usr/bin/env python3
"""Länderprofile Türkei, Österreich, Großbritannien (data/plates/TR|AT|GB.json). Quellen stehen im Profil."""
import json, re, pathlib
P = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'plates'
def save(iso, d): json.dump(d, open(P / f'{iso}.json', 'w'), ensure_ascii=False, indent=1)

# ---------------- Türkei
prov = "Adana Adıyaman Afyonkarahisar Ağrı Amasya Ankara Antalya Artvin Aydın Balıkesir Bilecik Bingöl Bitlis Bolu Burdur Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Edirne Elazığ Erzincan Erzurum Eskişehir Gaziantep Giresun Gümüşhane Hakkâri Hatay Isparta Mersin İstanbul İzmir Kars Kastamonu Kayseri Kırklareli Kırşehir Kocaeli Konya Kütahya Malatya Manisa Kahramanmaraş Mardin Muğla Muş Nevşehir Niğde Ordu Rize Sakarya Samsun Siirt Sinop Sivas Tekirdağ Tokat Trabzon Tunceli Şanlıurfa Uşak Van Yozgat Zonguldak Aksaray Bayburt Karaman Kırıkkale Batman Şırnak Bartın Ardahan Iğdır Yalova Karabük Kilis Osmaniye Düzce".split()
assert len(prov) == 81
tr_opts = [{"id": f"{i+1:02d}", "n": n, "w": (6 if n in ('İstanbul', 'Ankara', 'İzmir') else 1)} for i, n in enumerate(prov)]
tr = {"mm": [520, 110], "r": 5, "bg": "#f7f7f3", "fg": "#111", "border": {"w": 1.2, "c": "#111", "inset": 1.4, "r": 4},
      "bands": [{"side": "l", "w": 40, "x": 2.6, "y": 2.6, "h": 104.8, "bg": "#0b3ea8", "items": [{"t": "TR", "y": 72, "h": 20, "font": "din-b", "c": "#fff"}]}], "pad": 10,
      "rows": [{"y": 55, "h": 70, "font": "din-b", "gap": 16, "parts": ["{il} {serial}"]}]}
save('TR', {
    "iso": "TR", "vc": "TR", "font": "din-b", "regionField": "il",
    "src": ["https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Turkey", "Karayolları Trafik Yönetmeliği (Provinzcodes 01–81)"],
    "notes": "520 × 110, blauer TR-Streifen ohne EU-Sterne. Schrift nicht benannt: D-DIN Bold als Annäherung. Buchstaben ohne Ç Ğ İ Ö Ş Ü Q W X; nach dem Provinzcode höchstens 6 Zeichen.",
    "fields": [{"k": "il", "type": "region", "label": "Provinz", "opts": tr_opts, "search": True},
               {"k": "serial", "type": "serial", "label": "Buchstaben und Zahlen", "letters": "ABCDEFGHIJKLMNOPRSTUVYZ",
                "formats": [{"p": "X 9999", "w": 2}, {"p": "X 99999", "w": 1}, {"p": "XX 999", "w": 3}, {"p": "XX 9999", "w": 4}, {"p": "XXX 99", "w": 2}, {"p": "XXX 999", "w": 3}],
                "msg": "Nach der Provinz: 1 Buchstabe + 4–5 Ziffern, 2 Buchstaben + 3–4 Ziffern oder 3 Buchstaben + 2–3 Ziffern."}],
    "text": "{il} {serial}", "example": {"il": "34", "serial": "ABC123"},
    "rear": [{"id": "std", "n": "520 × 110"}], "front": [{"id": "std", "n": "520 × 110"}],
    "layouts": {"rear-std": tr, "front-std": tr}})

# ---------------- Österreich
at_raw = """AM|Amstetten|N BA|Bad Aussee|ST BL|Bruck an der Leitha|N BM|Bruck-Mürzzuschlag|ST BN|Baden|N BR|Braunau am Inn|O BZ|Bludenz|V DL|Deutschlandsberg|ST DO|Dornbirn|V E|Eisenstadt|B EF|Eferding|O EU|Eisenstadt-Umgebung|B FE|Feldkirchen|K FK|Feldkirch|V FR|Freistadt|O G|Graz|ST GB|Gröbming|ST GD|Gmünd|N GF|Gänserndorf|N GM|Gmunden|O GR|Grieskirchen|O GS|Güssing|B GU|Graz-Umgebung|ST HA|Hallein|S HE|Hermagor|K HF|Hartberg-Fürstenfeld|ST HL|Hollabrunn|N HO|Horn|N I|Innsbruck|T IL|Innsbruck-Land|T IM|Imst|T JE|Jennersdorf|B JO|St. Johann im Pongau|S K|Klagenfurt am Wörthersee|K KB|Kitzbühel|T KG|Klosterneuburg|N KI|Kirchdorf an der Krems|O KL|Klagenfurt-Land|K KO|Korneuburg|N KR|Krems-Land|N KS|Krems an der Donau|N KU|Kufstein|T L|Linz|O LA|Landeck|T LB|Leibnitz|ST LE|Leoben (Stadt)|ST LF|Lilienfeld|N LI|Liezen|ST LL|Linz-Land|O LN|Leoben (Bezirk)|ST LZ|Lienz|T MA|Mattersburg|B MD|Mödling|N ME|Melk|N MI|Mistelbach|N MT|Murtal|ST MU|Murau|ST ND|Neusiedl am See|B NK|Neunkirchen|N OP|Oberpullendorf|B OW|Oberwart|B P|St. Pölten|N PE|Perg|O PL|St. Pölten-Land|N RE|Reutte|T RI|Ried im Innkreis|O RO|Rohrbach|O S|Salzburg|S SB|Scheibbs|N SD|Schärding|O SE|Steyr-Land|O SL|Salzburg-Umgebung|S SO|Südoststeiermark|ST SP|Spittal an der Drau|K SR|Steyr|O SV|St. Veit an der Glan|K SW|Schwechat|N SZ|Schwaz|T TA|Tamsweg|S TU|Tulln|N VB|Vöcklabruck|O VI|Villach|K VK|Völkermarkt|K VL|Villach-Land|K VO|Voitsberg|ST W|Wien|W WB|Wiener Neustadt-Land|N WE|Wels|O WL|Wels-Land|O WN|Wiener Neustadt|N WO|Wolfsberg|K WT|Waidhofen an der Thaya|N WY|Waidhofen an der Ybbs|N WZ|Weiz|ST ZE|Zell am See|S ZT|Zwettl|N B|Bregenz|V"""
CAP = {'W', 'G', 'L', 'S', 'I', 'K', 'P', 'E', 'B'}
at_opts = []
for c, n, st in re.findall(r'([A-Z]{1,2})\|([^|]+?)\|(ST|[NOSTKVWB])(?=\s|$)', at_raw):
    o = {"id": c, "n": n, "st": st, "e": f"at:{st}"}
    if c in CAP: o["cap"] = True
    if c == 'W': o["w"] = 8
    at_opts.append(o)
assert len(at_opts) >= 90, len(at_opts)
at_opts.sort(key=lambda o: o['id'])
at_band = {"side": "l", "w": 40, "x": 0, "y": 0, "h": 120, "bg": "#0b3ea8", "r": [4, 0, 0, 4], "items": [{"stars": 27, "y": 36}, {"t": "A", "y": 86, "h": 20, "font": "din-b", "c": "#fff"}]}
at_rear = {"mm": [520, 120], "r": 5, "bg": "#f7f7f3", "fg": "#111", "stripes": [{"c": "#e1001a", "y": 0, "h": 8}, {"c": "#e1001a", "y": 112, "h": 8}],
           "bands": [at_band], "pad": 10, "border": {"w": 0.8, "c": "#111", "inset": 0.6, "r": 4.4},
           "rows": [{"y": 60, "h": 67, "font": "din", "gap": 12, "parts": ["{bezirk}", {"gap": 4}, {"e": "{bezirk.e}", "w": 30, "h": 46}, {"gap": 4}, "{serial}"]}]}
at_tall = {"mm": [300, 200], "r": 5, "bg": "#f7f7f3", "fg": "#111", "stripes": [{"c": "#e1001a", "y": 0, "h": 8}, {"c": "#e1001a", "y": 192, "h": 8}],
           "bands": [{**at_band, "h": 100, "y": 8, "r": [0, 0, 0, 0]}], "border": {"w": 0.8, "c": "#111", "inset": 0.6, "r": 4.4},
           "rows": [{"y": 58, "h": 67, "font": "din", "x0": 52, "x1": 290, "gap": 10, "parts": ["{bezirk}", {"e": "{bezirk.e}", "w": 30, "h": 46}]},
                    {"y": 146, "h": 67, "font": "din", "x0": 12, "x1": 288, "gap": 12, "parts": ["{serial}"]}]}
save('AT', {
    "iso": "AT", "vc": "A", "font": "din", "regionField": "bezirk",
    "src": ["https://de.wikipedia.org/wiki/Kfz-Kennzeichen_(Österreich)", "https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Austria", "Kraftfahrgesetz-Durchführungsverordnung (KDV) 1967"],
    "notes": "520 × 120 bzw. 300 × 200, Schrifthöhe 67 mm, rot-weiß-rote Randstreifen (Streifenhöhe 8 mm geschätzt). Landeswappen stark vereinfacht mit Landesname. Schrift: D-DIN als Annäherung. Behördenkürzel (BH, BP, FV, JW, Landesregierungen) nicht wählbar. Kürzel B = Bregenz (die Quelle nennt B auch für die Burgenländische Landesregierung).",
    "fields": [{"k": "bezirk", "type": "region", "label": "Bezirk", "opts": at_opts, "search": True},
               {"k": "kind", "type": "choice", "label": "Art", "opts": [{"id": "normal", "n": "Normalkennzeichen", "w": 4}, {"id": "wunsch", "n": "Wunschkennzeichen", "w": 1}]},
               {"k": "serial", "type": "text", "label": "Zahlen und Buchstaben", "letters": "ABCDEFGHIJKLMNOPRSTUVWXYZ0123456789", "min": 3, "max": 6}],
    "text": "{bezirk} {serial}", "example": {"bezirk": "W", "kind": "normal", "serial": "12345A"},
    "rear": [{"id": "std", "n": "Einzeilig 520 × 120"}, {"id": "tall", "n": "Zweizeilig 300 × 200"}], "front": [{"id": "std", "n": "Einzeilig 520 × 120"}],
    "layouts": {"rear-std": at_rear, "front-std": at_rear, "rear-tall": at_tall}})

# ---------------- Großbritannien
area = 'ABCDEFGHKLMNOPRSTVWY'
gb_tag = [{"id": a + b, "n": a + b} for a in area for b in 'ABCDEFGHJKLMNOPRSTUVWXY']
gb_band = {"side": "l", "w": 50, "x": 2, "y": 2, "h": 107, "bg": "#00247d", "r": [3, 0, 0, 3],
           "items": [{"e": "flag:gb", "y": 34, "w": 38, "h": 28}, {"t": "UK", "y": 80, "h": 22, "font": "din-b", "c": "#fff"}]}
def gb(bg, band=False):
    L = {"mm": [520, 111], "r": 4, "bg": bg, "fg": "#111", "pad": 11, "rows": [{"y": 55.5, "h": 79, "font": "din-b", "gap": 33, "track": 5, "parts": ["{tag}{age} {rand}"]}]}
    if band: L["bands"] = [gb_band]
    return L
gb_tall = {"mm": [285, 203], "r": 4, "bg": "#f7d117", "fg": "#111",
           "rows": [{"y": 55, "h": 79, "font": "din-b", "track": 5, "parts": ["{tag}{age}"]}, {"y": 148, "h": 79, "font": "din-b", "track": 5, "parts": ["{rand}"]}]}
save('GB', {
    "iso": "GB", "vc": "UK", "font": "din-b",
    "src": ["https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_the_United_Kingdom", "The Road Vehicles (Display of Registration Marks) Regulations 2001"],
    "notes": "Vorn weiß, hinten gelb, Zeichenhöhe 79 mm, Gruppenabstand 33 mm. Die vorgeschriebene Schrift (Charles Wright 2001) ist nicht frei: D-DIN Bold als Annäherung. Ortskennung: erster Buchstabe nach DVLA-Gebieten (ohne I, Q, Z), zweiter ohne I, Q, Z (nicht jede Kombination ist tatsächlich vergeben). Nordirland-Format noch offen.",
    "fields": [{"k": "tag", "type": "choice", "label": "Ortskennung", "opts": gb_tag, "search": True},
               {"k": "age", "type": "text", "label": "Altersangabe", "letters": "0123456789", "min": 2, "max": 2},
               {"k": "rand", "type": "text", "label": "Zufallsbuchstaben", "letters": "ABCDEFGHJKLMNOPRSTUVWXYZ", "min": 3, "max": 3}],
    "text": "{tag}{age} {rand}", "example": {"tag": "AB", "age": "26", "rand": "CDE"},
    "rear": [{"id": "std", "n": "520 × 111"}, {"id": "uk", "n": "520 × 111 mit UK-Feld"}, {"id": "tall", "n": "285 × 203 zweizeilig"}],
    "front": [{"id": "std", "n": "520 × 111"}, {"id": "uk", "n": "520 × 111 mit UK-Feld"}],
    "layouts": {"front-std": gb('#f7f7f5'), "front-uk": gb('#f7f7f5', True), "rear-std": gb('#f7d117'), "rear-uk": gb('#f7d117', True), "rear-tall": gb_tall}})
print('TR, AT, GB geschrieben')
