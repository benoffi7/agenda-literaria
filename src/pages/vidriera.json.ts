import type { APIRoute } from 'astro';
import { vidrieraDelSitio } from '@/lib/contenidoDelSitio';

/**
 * `/vidriera.json` — los banners que pueden salir, vigentes y programados a 30
 * días (B-2231, D-1279; salida 36 de `docs/07-seguridad.md`). Lo arma
 * `construirVidriera` (`lib/publicidad/vidrieraPublica.ts`), que es la
 * whitelist; acá solo se serializa. `no-cache` (también en `firebase.json`):
 * pausar un banner tiene que verse en el próximo build, no cuando venza la caché.
 */
export const prerender = true;

export const GET: APIRoute = async () =>
  new Response(`${JSON.stringify(await vidrieraDelSitio())}\n`, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-cache',
    },
  });
