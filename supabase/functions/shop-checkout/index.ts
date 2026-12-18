// HIGHWAY OVERDOSE Shop: shop-checkout (Logik in ../_shared/stripe.ts)
import { realDeps } from '../_shared/common.ts';
import { checkout } from '../_shared/stripe.ts';

Deno.serve((req) => checkout(req, realDeps()).catch((e) => {
  console.error(e);
  return new Response(JSON.stringify({ ok: false, err: 'server' }), { status: 500, headers: { 'content-type': 'application/json' } });
}));
