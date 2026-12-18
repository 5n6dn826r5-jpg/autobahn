// Gemeinsame Teile der Shop-Funktionen (Supabase Edge Functions, Deno).
// Geheimnisse kommen nur aus den Function-Secrets (siehe supabase/functions/.env.example), nie aus dem Repository.
import postgres from 'npm:postgres@3.4.5';

export type User = { id: string; email?: string };
export type Deps = {
  sql: ReturnType<typeof postgres>;
  getUser: (token: string) => Promise<User | null>;
  fetch: typeof fetch;
  env: (k: string) => string | undefined;
  now: () => number;                       // Millisekunden
};

let shared: Deps | null = null;
export function realDeps(): Deps {
  if (shared) return shared;
  const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
  shared = {
    sql,
    fetch: (...a) => fetch(...a),
    env: (k) => Deno.env.get(k),
    now: () => Date.now(),
    getUser: async (token) => {
      const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${token}`, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
      });
      if (!r.ok) return null;
      const u = await r.json();
      return u && u.id ? { id: u.id, email: u.email } : null;
    },
  };
  return shared;
}

const DEFAULT_ORIGINS = ['https://highwayoverdose.com', 'https://www.highwayoverdose.com', 'https://5n6dn826r5-jpg.github.io',
  'capacitor://localhost', 'https://localhost'];
export function corsHeaders(req: Request, d: Deps): Record<string, string> {
  const allowed = (d.env('SHOP_ALLOWED_ORIGINS') ?? DEFAULT_ORIGINS.join(',')).split(',').map((s) => s.trim());
  const o = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': allowed.includes(o) ? o : allowed[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

/** SQL-Funktion aufrufen und ihr jsonb-Ergebnis zurückgeben */
export async function rpc(d: Deps, fn: string, args: unknown[]): Promise<any> {
  if (!/^autobahn_[a-z_]+$/.test(fn)) throw new Error('fn');
  const ph = args.map((_, i) => `$${i + 1}`).join(', ');
  const rows = await d.sql.unsafe(`select public.${fn}(${ph}) as r`, args as any[]);
  return rows[0].r;
}

/** angemeldetes Spielkonto aus dem Authorization-Header */
export async function userOf(req: Request, d: Deps): Promise<User | null> {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  if (!m) return null;
  try { return await d.getUser(m[1]); } catch { return null; }
}

// ---------------------------------------------------------------- kleine Krypto-Helfer
export const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const b64urlText = (s: string) => b64url(new TextEncoder().encode(s));
export function b64urlDecode(s: string): Uint8Array {
  const t = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
}
/** Nutzlast eines JWS lesen. Nur für Daten verwenden, die direkt per TLS vom Anbieter abgerufen wurden. */
export function jwsPayload(jws: string): any {
  const p = jws.split('.');
  if (p.length !== 3) throw new Error('jws');
  return JSON.parse(new TextDecoder().decode(b64urlDecode(p[1])));
}
export function pemToDer(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  return new Uint8Array(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)));
}
/** JWT signieren (ES256 für Apple, RS256 für Google), Schlüssel als PKCS#8-PEM */
export async function signJwt(header: Record<string, unknown>, payload: Record<string, unknown>, pem: string): Promise<string> {
  const alg = header.alg as string;
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(pem),
    alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const data = `${b64urlText(JSON.stringify(header))}.${b64urlText(JSON.stringify(payload))}`;
  const sig = await crypto.subtle.sign(alg === 'ES256' ? { name: 'ECDSA', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5' },
    key, new TextEncoder().encode(data));
  return `${data}.${b64url(new Uint8Array(sig))}`;
}
export async function hmacHex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)));
  return [...s].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
