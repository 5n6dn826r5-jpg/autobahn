// Spielstand übertragen (z. B. vom Browser in die Android-App): Code auf dem alten Gerät erstellen, auf dem neuen eingeben.
// Verschlüsselt mit dem Code (PBKDF2 + AES-GCM) – der Server sieht nur Kauderwelsch und einen Hash des Codes.
// Danach ist das neue Gerät dasselbe Online-Profil (gleiche Fahrer-ID, Bestenliste, Freunde).
import { rpc } from './online.js?v=20261217184526';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const normCode = (v) => String(v || '').toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 10);   // ohne I, O, 0, 1 (verwechselbar)
export const fmtCode = (v) => normCode(v).replace(/(.{5})(?=.)/, '$1-');

async function keyFor(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('highway-overdose-transfer-v1'), iterations: 120000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const idFor = async (code) => hex(await crypto.subtle.digest('SHA-256', enc.encode('ho-transfer:' + code)));

/** alter Gerät: Code erstellen (30 Minuten gültig, einmalig) */
export async function createTransfer(save) {
  const p = save.profile;
  if (!p.pid || !p.token) return { ok: false, msg: 'Dafür braucht es ein Online-Profil (Name im Profil angelegt).' };
  const r = crypto.getRandomValues(new Uint8Array(10));
  const code = [...r].map((x) => ABC[x % ABC.length]).join('');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(code), enc.encode(JSON.stringify(save))));
  const data = b64(new Uint8Array([...iv, ...ct]));
  try {
    const ok = await rpc('autobahn_transfer_put', { p_player: p.pid, p_secret: p.token, p_id: await idFor(code), p_data: data });
    if (ok !== true) return { ok: false, msg: 'Der Spielstand ist zu groß oder der Server lehnt ab.' };
  } catch (e) {
    return { ok: false, msg: e && e.status === 404 ? 'Server noch nicht eingerichtet (supabase-transfer.sql ausführen).' : 'Gerade keine Verbindung.' };
  }
  return { ok: true, code: fmtCode(code) };
}

/** neues Gerät: Code einlösen → Spielstand (noch nicht gespeichert) */
export async function fetchTransfer(input) {
  const code = normCode(input);
  if (code.length !== 10) return { ok: false, msg: 'Der Code hat 10 Zeichen.' };
  let data;
  try { data = await rpc('autobahn_transfer_get', { p_id: await idFor(code) }); } catch (e) {
    return { ok: false, msg: e && e.status === 404 ? 'Server noch nicht eingerichtet.' : 'Gerade keine Verbindung.' };
  }
  if (!data) return { ok: false, msg: 'Code falsch, abgelaufen oder schon benutzt.' };
  try {
    const raw = unb64(data);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, await keyFor(code), raw.slice(12));
    const s = JSON.parse(new TextDecoder().decode(pt));
    if (!s || typeof s !== 'object' || !s.profile || !s.cars) throw new Error('kein Spielstand');
    return { ok: true, save: s };
  } catch { return { ok: false, msg: 'Der Spielstand ließ sich nicht entschlüsseln.' }; }
}
