// Eigener Platz in der Punkteliste (Woche, Gesamt), auch wenn er hinter den geladenen Einträgen liegt.
import { rpc, publicProfile } from './online.js?v=20261224122606';
import { REGELN } from './save.js?v=20261224122606';
import { weekKey } from './missions.js?v=20261224122606';

let platz2 = null;      // null = noch nicht gefragt, false = Server noch ohne autobahn_rank2 (supabase-regeln.sql)
/**
 * kind: 'week' | 'all' · geladen: so viele Einträge stehen in der Liste, der eigene ist nicht dabei.
 * Ergebnis { rank, score, km } (rank null: weiter hinten, genauer Platz unbekannt) oder null (keine gewertete Runde)
 */
export async function eigenerPlatz(save, kind, geladen) {
  const p = save.profile, o = save.online || {};
  const platz = (rank, score, km) => ({ rank: rank > geladen ? rank : null, score, km });
  if (platz2 !== false) {
    try {
      const r = await rpc('autobahn_rank2', { p_player: p.pid, p_secret: p.token, p_mode: 'klassisch', p_rules: REGELN.klassisch });
      platz2 = true;
      if (r && r.ok) { const x = r[kind]; return x ? platz(x.rank, x.score, x.km) : null; }
    } catch (e) { if (e.status !== 404) throw e; platz2 = false; }
  }
  // Server ohne die Funktion: Gesamtrang aus dem eigenen Profil, für die Woche nur der gemeldete Wert ohne Platz
  if (kind === 'all') {
    const r = await publicProfile(save, p.driverId).catch(() => null);
    if (r && !r.error) return r.best > 0 ? platz(r.rank, r.best, r.best_km) : null;
    return o.best > 0 ? platz(0, o.best, null) : null;
  }
  return o.week === weekKey() && o.weekBest > 0 ? platz(0, o.weekBest, null) : null;
}
