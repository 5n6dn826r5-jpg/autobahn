// HIGHWAY OVERDOSE Shop: shop-stripe-webhook (Logik in ../_shared/stripe.ts)
import { realDeps } from '../_shared/common.ts';
import { webhook } from '../_shared/stripe.ts';

Deno.serve((req) => webhook(req, realDeps()).catch((e) => {
  console.error(e);
  return new Response(JSON.stringify({ ok: false, err: 'server' }), { status: 500, headers: { 'content-type': 'application/json' } });
}));
