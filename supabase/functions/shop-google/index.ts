// HIGHWAY OVERDOSE Shop: shop-google (Logik in ../_shared/stores.ts)
import { realDeps } from '../_shared/common.ts';
import { google } from '../_shared/stores.ts';

Deno.serve((req) => google(req, realDeps()).catch((e) => {
  console.error(e);
  return new Response(JSON.stringify({ ok: false, err: 'server' }), { status: 500, headers: { 'content-type': 'application/json' } });
}));
