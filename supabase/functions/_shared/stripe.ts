// Website-Käufe über Stripe Checkout. Testmodus = Schlüssel beginnt mit sk_test_ (Stripe-Sandbox, kein echtes Geld).
import { Deps, json, rpc, userOf, corsHeaders, hmacHex, safeEqual } from './common.ts';

const WAIVER = {
  de: 'Ich stimme zu, dass die Diamanten sofort meinem Spielkonto gutgeschrieben werden, und weiß, dass ich dadurch mein Widerrufsrecht verliere.',
  en: 'I agree that the diamonds are added to my game account immediately and understand that I thereby lose my right of withdrawal.',
};

/** POST { item, lang, amount_cents } → { url, order } – legt die Bestellung an und öffnet Stripe Checkout.
 *  amount_cents = Betrag in Cent, den der Käufer auf der Seite gesehen und bestätigt hat. Hat sich der Preis geändert, kommt
 *  409 { err: 'changed', amount_cents } zurück: neuen Betrag anzeigen und erneut bestätigen lassen. Ohne Angabe (ältere Website)
 *  gilt der Katalogpreis wie bisher. Abgerechnet wird in jedem Fall nur der Betrag aus der Datenbank. */
export async function checkout(req: Request, d: Deps): Promise<Response> {
  const cors = corsHeaders(req, d);
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, err: 'method' }, 405, cors);
  const user = await userOf(req, d);
  if (!user) return json({ ok: false, err: 'auth' }, 401, cors);
  const key = d.env('STRIPE_SECRET_KEY');
  if (!key) return json({ ok: false, err: 'stripe_missing' }, 503, cors);
  const test = /^(sk|rk)_test_/.test(key);
  let body: any = {};
  try { body = await req.json(); } catch { /* leer */ }
  const lang = body.lang === 'en' ? 'en' : 'de';
  const seen = body.amount_cents ?? null;
  if (seen !== null && !(Number.isInteger(seen) && seen > 0 && seen < 1_000_000)) return json({ ok: false, err: 'input' }, 400, cors);
  const o = await rpc(d, 'autobahn_order_create_web', [user.id, String(body.item ?? ''), test, seen]);
  if (!o.ok) return json(o, 409, cors);
  const site = (d.env('SHOP_SITE_URL') ?? 'https://highwayoverdose.com').replace(/\/$/, '');
  const page = lang === 'en' ? 'shop-en.html' : 'shop.html';
  const f = new URLSearchParams({
    mode: 'payment',
    client_reference_id: user.id,
    success_url: `${site}/${page}?bestellung=${o.order}`,
    cancel_url: `${site}/${page}?bestellung=${o.order}&abbruch=1`,
    locale: lang,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(o.amount_cents),
    'line_items[0][price_data][product_data][name]': `HIGHWAY OVERDOSE – ${o.name}: ${o.diamonds} ${lang === 'en' ? 'diamonds' : 'Diamanten'}`,
    'metadata[order]': o.order,
    'metadata[user]': user.id,
    'payment_intent_data[metadata][order]': o.order,
    'custom_text[submit][message]': WAIVER[lang],
  });
  if (user.email) f.set('customer_email', user.email);
  const r = await d.fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': o.order },
    body: f,
  });
  const s = await r.json().catch(() => ({}));
  if (!r.ok || !s.url) {
    await rpc(d, 'autobahn_order_reverse', ['stripe', null, 'Checkout nicht gestartet', o.order]);
    return json({ ok: false, err: 'stripe' }, 502, cors);
  }
  await rpc(d, 'autobahn_order_set_ref', [o.order, s.id]);
  return json({ ok: true, url: s.url, order: o.order, test }, 200, cors);
}

/** Stripe-Signatur prüfen (Header Stripe-Signature: t=…,v1=…). Toleranz 5 Minuten. */
export async function verifyStripe(body: string, header: string | null, secret: string, nowSec: number): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = header.split(',').map((p) => p.split('='));
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(t) || !sigs.length || Math.abs(nowSec - t) > 300) return false;
  const want = await hmacHex(secret, `${t}.${body}`);
  return sigs.some((s) => safeEqual(s, want));
}

/** Webhook: nur signierte Ereignisse mit bezahltem Status schreiben Diamanten gut. Eine Erfolgsseite allein tut das nie. */
export async function webhook(req: Request, d: Deps): Promise<Response> {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const body = await req.text();
  const ok = await verifyStripe(body, req.headers.get('stripe-signature'), d.env('STRIPE_WEBHOOK_SECRET') ?? '', Math.floor(d.now() / 1000));
  if (!ok) return json({ ok: false, err: 'signature' }, 400);
  const ev = JSON.parse(body);
  const o = ev.data?.object ?? {};
  const test = ev.livemode === false;
  let r: any = { ok: true, ignored: ev.type };
  switch (ev.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      if (o.payment_status !== 'paid') { r = { ok: true, pending: true }; break; }   // z. B. Überweisung: bleibt „wird geprüft“
      r = await rpc(d, 'autobahn_order_paid_stripe', [o.metadata?.order, o.payment_intent, o.id, o.amount_total, o.currency, test]);
      break;
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired':
      if (o.metadata?.order) r = await rpc(d, 'autobahn_order_reverse', ['stripe', null, ev.type, o.metadata.order]);
      break;
    case 'charge.refunded':
      // nur vollständige Erstattung bucht die Diamanten zurück; Teilerstattungen werden von Hand entschieden (Stripe-Dashboard)
      r = o.refunded ? await rpc(d, 'autobahn_order_reverse', ['stripe', o.payment_intent, 'Rückerstattung', null]) : { ok: true, partial: true };
      // eigene Bestellung, aber die Zahlung ist noch nicht gebucht (Meldungen kommen nicht immer der Reihe nach): Stripe soll es erneut senden
      if (!r.ok && r.err === 'unknown' && o.metadata?.order) return json(r, 409);
      break;
    case 'charge.dispute.created':
      r = await rpc(d, 'autobahn_order_reverse', ['stripe', o.payment_intent, 'Rückbuchung (Zahlungsanfechtung)', null]);
      break;
  }
  // bezahlt, aber nicht gebucht (Betrag, Modus oder Bestellung passt nicht): im Funktionsprotokoll sichtbar machen, ohne persönliche Daten
  if (r && r.ok === false) console.error('Stripe-Ereignis nicht gebucht:', ev.type, r.err, o.metadata?.order ?? o.id);
  return json(r);
}
