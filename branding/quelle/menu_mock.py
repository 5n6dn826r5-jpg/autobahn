# Handy-Hauptmenü je Konzept als HTML (390×844), mit echter Spielszene im Hintergrund
import base64, sys
scene = base64.b64encode(open('scene.jpg', 'rb').read()).decode()
F = 'file:///home/claude/work/ho/fonts/'
fonts = f"""
@font-face {{ font-family: BC; font-weight: 700; font-style: italic; src: url({F}barlowcondensed_BarlowCondensed-BoldItalic.ttf); }}
@font-face {{ font-family: BC; font-weight: 600; font-style: italic; src: url({F}barlowcondensed_BarlowCondensed-SemiBoldItalic.ttf); }}
@font-face {{ font-family: BCu; font-weight: 700; src: url(file:///home/claude/autobahn/fonts/barlow-condensed-latin-700-normal.woff2); }}
@font-face {{ font-family: Mi; src: url({F}michroma_Michroma-Regular.ttf); }}
@font-face {{ font-family: AX; src: url({F}Archivo-ExpandedBlackItalic.ttf); }}
@font-face {{ font-family: AXs; src: url({F}Archivo-ExpandedSemiBoldItalic.ttf); }}
"""
ICONS = ['<path d="M4 11l8-6 8 6v8H4z"/><path d="M9 19v-5h6v5"/>', '<path d="M6 8h12l-1 11H7z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
         '<path d="M6 5h12v14H6z"/><path d="M9 10l2 2 4-4M9 15h6"/>', '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M12 13v4M8 20h8"/>',
         '<circle cx="12" cy="9" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>']
LBL = ['Garage', 'Shop', 'Aufgaben', 'Bestenliste', 'Profil']
def nav(cls):
    return '<nav class="nav">' + ''.join(f'<button class="{"on" if i == 0 else ""}"><svg viewBox="0 0 24 24">{ic}</svg><span>{l}</span></button>' for i, (ic, l) in enumerate(zip(ICONS, LBL))) + '</nav>'
def page(name, css, logo_w):
    logo = open(f'konzepte/{name}.svg').read()
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{fonts}
* {{ box-sizing: border-box; margin: 0; }} body {{ width: 390px; height: 844px; overflow: hidden; background: #090A0D url(data:image/jpeg;base64,{scene}) center/cover; font-family: BC; color: #fff; position: relative; }}
.scrim {{ position: absolute; left: 0; right: 0; top: 0; height: 330px; background: linear-gradient(rgba(9,10,13,.82), rgba(9,10,13,.55) 55%, rgba(9,10,13,0)); }}
.logo {{ position: absolute; top: 62px; left: 50%; transform: translateX(-50%); width: {logo_w}px; }} .logo svg {{ width: 100%; height: auto; display: block; }}
.hint {{ position: absolute; bottom: 118px; left: 0; right: 0; text-align: center; font-weight: 700; font-size: 17px; letter-spacing: .04em; text-shadow: 0 1px 4px rgba(0,0,0,.6); }}
nav.nav {{ position: absolute; left: 10px; right: 10px; bottom: 16px; display: grid; grid-template-columns: repeat(5, 1fr); }}
nav.nav svg {{ width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linejoin: round; stroke-linecap: round; }}
{css}</style></head><body><div class="scrim"></div><div class="logo">{logo}</div>
<div class="plates"><div class="plate"><span class="k">Rekord</span><span class="v">128.450</span></div><div class="plate"><span class="v"><i class="coin"></i>12.840</span></div></div>
<div class="modes"><button class="on">Klassisch</button><button>Geisterfahrer</button></div>
<div class="hint">Ziehen zum Losfahren</div>{nav('')}</body></html>"""

A = """
.plates { position: absolute; top: 178px; left: 0; right: 0; display: flex; justify-content: center; gap: 8px; }
.plate { background: rgba(23,25,30,.92); padding: 7px 14px 6px; display: flex; gap: 8px; align-items: baseline; clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%); }
.k { font-weight: 600; font-size: 13px; letter-spacing: .1em; text-transform: uppercase; color: #D9DDE3; font-style: italic; }
.v { font-weight: 700; font-size: 20px; font-style: italic; font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: 6px; }
.coin { width: 14px; height: 14px; border-radius: 50%; background: #F5B700; box-shadow: inset 0 0 0 2px #C98F00; display: inline-block; }
.modes { position: absolute; top: 224px; left: 50%; transform: translateX(-50%); width: 300px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.modes button { height: 40px; border: 0; font-family: BC; font-weight: 700; font-style: italic; font-size: 16px; letter-spacing: .06em; text-transform: uppercase; color: #D9DDE3; background: rgba(23,25,30,.9); clip-path: polygon(12px 0, 100% 0, calc(100% - 12px) 100%, 0 100%); }
.modes button.on { background: #fff; color: #090A0D; box-shadow: inset 0 -3px 0 #FF2438; }
nav.nav { background: rgba(23,25,30,.94); padding: 6px 4px; clip-path: polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%); }
nav.nav button { background: none; border: 0; color: #D9DDE3; display: flex; flex-direction: column; align-items: center; gap: 3px; font-family: BC; font-weight: 600; font-style: italic; font-size: 12px; padding: 6px 0 7px; position: relative; }
nav.nav button.on { color: #fff; } nav.nav button.on::after { content: ''; position: absolute; bottom: 0; left: 26%; right: 26%; height: 3px; background: #FF2438; transform: skewX(-24deg); }
"""
B = """
body { font-family: BCu; }
.plates { position: absolute; top: 174px; left: 0; right: 0; display: flex; justify-content: center; gap: 22px; }
.plate { display: flex; gap: 8px; align-items: baseline; text-shadow: 0 1px 4px rgba(0,0,0,.5); }
.k { font-family: Mi; font-size: 9px; letter-spacing: .22em; text-transform: uppercase; color: #D9DDE3; }
.v { font-family: Mi; font-size: 15px; display: inline-flex; align-items: center; gap: 6px; }
.coin { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid #F5B700; display: inline-block; }
.modes { position: absolute; top: 216px; left: 50%; transform: translateX(-50%); width: 280px; display: grid; grid-template-columns: 1fr 1fr; border: 1px solid rgba(217,221,227,.5); border-radius: 3px; background: rgba(9,10,13,.55); }
.modes button { height: 38px; border: 0; background: none; font-family: Mi; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; color: #D9DDE3; }
.modes button.on { color: #fff; box-shadow: inset 0 -2px 0 #FF2438; }
.hint { font-family: Mi; font-size: 11px; letter-spacing: .2em; text-transform: uppercase; }
nav.nav { background: rgba(9,10,13,.72); border-top: 1px solid rgba(217,221,227,.25); padding: 8px 4px 6px; border-radius: 4px; }
nav.nav button { background: none; border: 0; color: rgba(217,221,227,.75); display: flex; flex-direction: column; align-items: center; gap: 5px; font-family: Mi; font-size: 7.5px; letter-spacing: .08em; text-transform: uppercase; }
nav.nav button.on { color: #fff; } nav.nav button.on svg { stroke: #FF2438; }
"""
C = """
body { font-family: BC; }
.plates { position: absolute; top: 172px; left: 0; right: 0; display: flex; justify-content: center; gap: 10px; }
.plate { background: #090A0D; padding: 6px 16px 5px; display: flex; gap: 8px; align-items: baseline; transform: skewX(-16deg); border-left: 4px solid #FF2438; }
.plate > * { transform: skewX(16deg); }
.k { font-family: AXs; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: #D9DDE3; }
.v { font-family: AX; font-size: 17px; display: inline-flex; align-items: center; gap: 6px; }
.coin { width: 13px; height: 13px; border-radius: 50%; background: #F5B700; display: inline-block; }
.modes { position: absolute; top: 222px; left: 50%; transform: translateX(-50%); width: 310px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.modes button { height: 42px; border: 0; font-family: AX; font-size: 13px; letter-spacing: .04em; text-transform: uppercase; color: #fff; background: rgba(9,10,13,.85); transform: skewX(-16deg); }
.modes button.on { background: #FF2438; }
.hint { font-family: AXs; font-size: 14px; letter-spacing: .08em; text-transform: uppercase; }
nav.nav { gap: 6px; }
nav.nav button { background: #090A0D; border: 0; color: #D9DDE3; display: flex; flex-direction: column; align-items: center; gap: 3px; font-family: AXs; font-size: 8px; letter-spacing: .04em; text-transform: uppercase; padding: 8px 0 7px; transform: skewX(-12deg); }
nav.nav button > * { transform: skewX(12deg); }
nav.nav button.on { background: #FF2438; color: #fff; }
"""
for name, css, w in [('A_motorsport', A, 300), ('B_minimal', B, 300), ('C_highspeed', C, 310)]:
    open(f'menues/{name}.html', 'w').write(page(name, css, w))
