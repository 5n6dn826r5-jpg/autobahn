/* Präsentation (Vorlage HO-Bestaetigung/Webseite/ansicht.js). Keine Auswertung von URL, Sitzung oder Nutzerdaten.
   Das Ergebnis der Prüfung kommt aus src/bestaetigung.js über HOBestaetigung.show(). */
(() => {
 'use strict';
 const strings = {
  de: {
   category:'Spielkonto',privacy:'Datenschutz',legal:'Impressum',locale:'EN',change:'Switch to English',
   checking:['E-Mail','prüfen','Wir prüfen deinen Bestätigungslink.'],
   confirmed:['E-Mail','bestätigt','Dein Spielkonto ist bereit. Du kannst dich jetzt im Spiel anmelden.','Zum Spiel','play'],
   signed:['E-Mail','bestätigt','Du bist angemeldet und kannst direkt losfahren.','Zum Spiel','play'],
   invalid:['Link','ungültig','Dieser Link ist ungültig, abgelaufen oder wurde schon verwendet. Wenn du deine E-Mail bereits bestätigt hast, kannst du dich im Spiel anmelden.','Zur Anmeldung','login'],
   problem:['Prüfung','unterbrochen','Wir konnten deine E-Mail-Adresse gerade nicht prüfen. Überprüfe deine Verbindung und öffne den Link aus der E-Mail erneut.','Zum Support','support']
  },
  en: {
   category:'Game account',privacy:'Privacy',legal:'Legal notice',locale:'DE',change:'Auf Deutsch umschalten',
   checking:['Checking','your link','We’re checking your confirmation link.'],
   confirmed:['Email','confirmed','Your account is ready. You can now sign in to the game.','Go to game','play'],
   signed:['Email','confirmed','You’re signed in and ready to race.','Go to game','play'],
   invalid:['Invalid','link','This link is invalid, has expired or has already been used. If you have already confirmed your email, you can sign in to the game.','Sign in','login'],
   problem:['Check','interrupted','We couldn’t verify your email address. Check your connection and open the link in your email again.','Get support','support']
  }
 };
 // Routen im Projekt: Website-Seiten unter highwayoverdose.com (live geprüft), Spieleinstieg auf demselben Ursprung wie
 // diese Seite (./ = …/autobahn/). Keine App-Links: in den Apps ist keiner eingerichtet.
 const site = 'https://highwayoverdose.com/';
 const paths = {
   de:{home:site+'index.html',support:site+'support.html',privacy:site+'datenschutz.html',legal:site+'impressum.html',login:site+'anmelden.html',play:'./'},
   en:{home:site+'index-en.html',support:site+'support-en.html',privacy:site+'datenschutz-en.html',legal:site+'impressum-en.html',login:site+'anmelden-en.html',play:'./'}
 };
 let language = document.documentElement.lang === 'en' ? 'en':'de', current = 'checking';
 const byId = id => document.getElementById(id);
 function show(next,lang=language){
   language = lang==='en'?'en':'de';
   const copy = strings[language], target = paths[language];
   current = Object.hasOwn(copy,next) && Array.isArray(copy[next]) ? next : 'invalid';
   const [first,second,body,button,route] = copy[current];
   document.documentElement.lang=language;
   document.title=first+' '+second+' · HIGHWAY OVERDOSE';
   byId('hero').dataset.state=current;
   for(const name of ['category','privacy','legal'])byId(name).textContent=copy[name];
   byId('locale').querySelector('span').textContent=copy.locale;
   byId('locale').setAttribute('aria-label',copy.change);
   byId('first').textContent=first;
   byId('second').textContent=second;
   byId('copy').textContent=body;
   const go=byId('go');
   go.hidden=!button;
   go.querySelector('span').textContent=button||'';
   go.dataset.nav=route||'home';
   document.querySelectorAll('a[data-nav]').forEach(a=>a.setAttribute('href',target[a.dataset.nav]));
 }
 byId('locale').addEventListener('click',()=>show(current,language==='de'?'en':'de'));
 window.HOBestaetigung=Object.freeze({show});
 show('checking');
})();
