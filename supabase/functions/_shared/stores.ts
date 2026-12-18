// App-Store- und Google-Play-Käufe: Der Server fragt jeden Kauf direkt beim Store nach (TLS) und schreibt erst dann gut.
import { Deps, json, rpc, userOf, corsHeaders, jwsPayload, signJwt, safeEqual } from './common.ts';

// ---------------------------------------------------------------- Apple (App Store Server API)
const APPLE_HOSTS = { prod: 'https://api.storekit.itunes.apple.com', sandbox: 'https://api.storekit-sandbox.itunes.apple.com' };

async function appleToken(d: Deps): Promise<string> {
  const now = Math.floor(d.now() / 1000);
  return signJwt({ alg: 'ES256', kid: d.env('APPLE_IAP_KEY_ID'), typ: 'JWT' },
    { iss: d.env('APPLE_IAP_ISSUER_ID'), iat: now, exp: now + 600, aud: 'appstoreconnect-v1', bid: d.env('APPLE_BUNDLE_ID') },
    d.env('APPLE_IAP_PRIVATE_KEY') ?? '');
}
/** Transaktion bei Apple holen: erst Produktion, bei 404 Sandbox (so empfiehlt es Apple). */
export async function appleTransaction(d: Deps, id: string): Promise<any | null> {
  const token = await appleToken(d);
  for (const base of [APPLE_HOSTS.prod, APPLE_HOSTS.sandbox]) {
    const r = await d.fetch(`${base}/inApps/v1/transactions/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 404) continue;
    if (!r.ok) throw new Error(`apple ${r.status}`);
    const { signedTransactionInfo } = await r.json();
    return jwsPayload(signedTransactionInfo);      // direkt von Apple per TLS abgerufen
  }
  return null;
}

/** POST { transactionId } – Kauf aus StoreKit prüfen und gutschreiben */
export async function apple(req: Request, d: Deps): Promise<Response> {
  const cors = corsHeaders(req, d);
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const user = await userOf(req, d);
  if (!user) return json({ ok: false, err: 'auth' }, 401, cors);
  if (!d.env('APPLE_IAP_PRIVATE_KEY')) return json({ ok: false, err: 'apple_missing' }, 503, cors);
  const body = await req.json().catch(() => ({}));
  const id = String(body.transactionId ?? '');
  if (!/^[0-9]{1,30}$/.test(id)) return json({ ok: false, err: 'input' }, 400, cors);
  const t = await appleTransaction(d, id);
  if (!t) return json({ ok: false, err: 'unknown' }, 404, cors);
  if (t.bundleId !== d.env('APPLE_BUNDLE_ID') || t.type !== 'Consumable') return json({ ok: false, err: 'product' }, 400, cors);
  if (t.revocationDate) return json({ ok: false, err: 'revoked' }, 409, cors);
  // Beim Kauf setzt das Spiel appAccountToken = Konto-ID: so kann niemand fremde Käufe einlösen
  if (!t.appAccountToken || t.appAccountToken.toLowerCase() !== user.id.toLowerCase()) return json({ ok: false, err: 'account' }, 403, cors);
  const test = t.environment !== 'Production';
  const r = await rpc(d, 'autobahn_order_paid_store', [user.id, 'apple', t.productId, String(t.transactionId), test, String(t.originalTransactionId ?? '')]);
  return json(r, r.ok ? 200 : 409, cors);
}

/** App Store Server Notifications V2: bei Erstattung (REFUND, REVOKE) Diamanten zurückbuchen.
 *  Der Inhalt der Meldung wird nicht blind geglaubt: die Transaktion wird erneut bei Apple abgefragt. */
export async function appleNotify(req: Request, d: Deps): Promise<Response> {
  const body = await req.json().catch(() => ({}));
  let n: any;
  try { n = jwsPayload(String(body.signedPayload ?? '')); } catch { return json({ ok: false }, 400); }
  if (!['REFUND', 'REVOKE'].includes(n.notificationType)) return json({ ok: true, ignored: n.notificationType });
  const tx = jwsPayload(n.data?.signedTransactionInfo ?? '..');
  const t = await appleTransaction(d, String(tx.transactionId));
  if (!t || !t.revocationDate) return json({ ok: true, ignored: 'not_revoked' });
  return json(await rpc(d, 'autobahn_order_reverse', ['apple', String(t.transactionId), 'Erstattung App Store', null]));
}

// ---------------------------------------------------------------- Google Play (Android Publisher API)
async function googleAccess(d: Deps): Promise<string> {
  const sa = JSON.parse(d.env('GOOGLE_SERVICE_ACCOUNT') ?? '{}');
  const now = Math.floor(d.now() / 1000);
  const jwt = await signJwt({ alg: 'RS256', typ: 'JWT' }, {
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: sa.token_uri, iat: now, exp: now + 600,
  }, sa.private_key);
  const r = await d.fetch(sa.token_uri, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  if (!r.ok) throw new Error(`google token ${r.status}`);
  return (await r.json()).access_token;
}
const gpUrl = (d: Deps, product: string, token: string) =>
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${d.env('GOOGLE_PACKAGE_NAME')}/purchases/products/${encodeURIComponent(product)}/tokens/${encodeURIComponent(token)}`;

/** POST { productId, purchaseToken } – Kauf aus Google Play Billing prüfen, gutschreiben, verbrauchen */
export async function google(req: Request, d: Deps): Promise<Response> {
  const cors = corsHeaders(req, d);
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const user = await userOf(req, d);
  if (!user) return json({ ok: false, err: 'auth' }, 401, cors);
  if (!d.env('GOOGLE_SERVICE_ACCOUNT')) return json({ ok: false, err: 'google_missing' }, 503, cors);
  const body = await req.json().catch(() => ({}));
  const product = String(body.productId ?? ''), token = String(body.purchaseToken ?? '');
  if (!/^[a-z0-9_.]{1,100}$/.test(product) || token.length < 10 || token.length > 4000) return json({ ok: false, err: 'input' }, 400, cors);
  const access = await googleAccess(d);
  const r = await d.fetch(gpUrl(d, product, token), { headers: { Authorization: `Bearer ${access}` } });
  if (!r.ok) return json({ ok: false, err: 'unknown' }, 404, cors);
  const p = await r.json();
  if (p.purchaseState !== 0) return json({ ok: false, err: p.purchaseState === 2 ? 'pending' : 'state', pending: p.purchaseState === 2 }, 409, cors);
  // Beim Kauf setzt das Spiel obfuscatedAccountId = Konto-ID
  if (!p.obfuscatedExternalAccountId || p.obfuscatedExternalAccountId !== user.id) return json({ ok: false, err: 'account' }, 403, cors);
  const test = p.purchaseType === 0;              // 0 = Testkauf (Lizenztester)
  const tx = String(p.orderId || `token:${token.slice(0, 120)}`);
  const res = await rpc(d, 'autobahn_order_paid_store', [user.id, 'google', product, tx, test, token.slice(0, 500)]);
  if (res.ok && p.consumptionState === 0) {
    // verbrauchen, damit das Paket erneut gekauft werden kann (bei Fehler versucht es das Spiel beim nächsten Start erneut)
    await d.fetch(`${gpUrl(d, product, token)}:consume`, { method: 'POST', headers: { Authorization: `Bearer ${access}` } }).catch(() => {});
  }
  return json(res, res.ok ? 200 : 409, cors);
}

/** Echtzeit-Benachrichtigungen (Pub/Sub-Push): erstattete Käufe zurückbuchen.
 *  Die Push-Adresse enthält ein geheimes Token (?token=…), das nur in Pub/Sub und den Function-Secrets steht. */
export async function googleNotify(req: Request, d: Deps): Promise<Response> {
  const want = d.env('GOOGLE_PUSH_TOKEN') ?? '';
  const got = new URL(req.url).searchParams.get('token') ?? '';
  if (!want || !safeEqual(want, got)) return json({ ok: false }, 403);
  const body = await req.json().catch(() => ({}));
  let msg: any = {};
  try { msg = JSON.parse(atob(body.message?.data ?? '')); } catch { return json({ ok: true, ignored: 'data' }); }
  const v = msg.voidedPurchaseNotification;
  if (!v?.orderId) return json({ ok: true, ignored: 'type' });
  return json(await rpc(d, 'autobahn_order_reverse', ['google', String(v.orderId), 'Erstattung Google Play', null]));
}
