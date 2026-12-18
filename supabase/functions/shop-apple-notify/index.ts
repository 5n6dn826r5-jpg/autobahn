// HIGHWAY OVERDOSE Shop: shop-apple-notify (Logik in ../_shared/stores.ts)
import { realDeps } from '../_shared/common.ts';
import { appleNotify } from '../_shared/stores.ts';

Deno.serve((req) => appleNotify(req, realDeps()).catch((e) => {
  console.error(e);
  return new Response(JSON.stringify({ ok: false, err: 'server' }), { status: 500, headers: { 'content-type': 'application/json' } });
}));
