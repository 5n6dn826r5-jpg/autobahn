// Wortfilter für Spielernamen und Wunschkennzeichen (Apple-Regel 1.2: Filter für anstößige Inhalte).
// Erkennt auch Schreibweisen mit Zahlen statt Buchstaben (z. B. „4rsch“) und Trennzeichen. Bewusst knapp gehalten:
// Lieber ein paar Namen zu viel ablehnen als Beleidigungen öffentlich zeigen. Ergänzen: einfach Wortstämme anhängen.
const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', '$': 's', '€': 'e', '!': 'i' };
// Wortstämme (kleingeschrieben, ohne Umlaute: ä→ae usw.). Treffer auch mitten im Namen.
const STEMS = [
  // Deutsch
  'arsch', 'fotze', 'fick', 'hure', 'nutte', 'wichs', 'schlampe', 'missgeburt', 'spast', 'mongo', 'behindi', 'schwuchtel', 'kanake', 'neger',
  'hurensohn', 'hurens', 'penner', 'vergewalt', 'pimmel', 'muschi', 'titten', 'kinderf', 'pedo', 'paedo', 'nazi', 'hitler', 'heilhitler', 'siegheil',
  'judensau', 'zigeuner', 'kanacke', 'vollidiot', 'scheiss',
  // Englisch
  'fuck', 'shit', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'rapist', 'retard', 'pussy', 'cock', 'porn', 'kkk',
  // Türkisch
  'orospu', 'sikerim', 'sikim', 'yarrak', 'gavat', 'ibne', 'kahpe', 'pezevenk',
];
// nur als ganzes Wort bzw. ganzer Name (sonst zu viele falsche Treffer)
const WHOLE = ['sex', 'anal', 'pic', 'amk', 'dick', 'nsu', 'ss', 'sa', 'hj', 'kz', 'ns', 'ah', 'hh', 'isis', 'ficken'];
// Zahlencodes rechter Szene (nur in Verbindung mit passenden Buchstaben auffällig, z. B. „AH 18“, „HH 88“)
const CODES = [/\b(ah|hh|ss|sa)\s*-?\s*(18|88|1488|28)\b/i, /\b1488\b/, /\b(14|88)\s*(88|14)\b/];

const base = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const leet = (s) => s.replace(/[0-9@$€!]/g, (c) => LEET[c] || c);
const squash = (s) => s.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');

/** true, wenn der Text anstößig wirkt */
export function offensive(text) {
  const b = base(text);
  if (CODES.some((re) => re.test(b))) return true;
  const words = leet(b).split(/[^a-z]+/).filter(Boolean);
  if (words.some((w) => WHOLE.includes(w))) return true;
  const flat = squash(leet(b));
  const stems = STEMS.map(squash);
  return stems.some((s) => s.length >= 3 && flat.includes(s));
}
