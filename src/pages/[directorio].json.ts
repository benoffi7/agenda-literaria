import type { APIRoute, GetStaticPaths } from 'astro';
import { indiceDeDirectorio } from '@/lib/contenidoDeLaGuia';
import { IDS_DE_DIRECTORIO, esIdDirectorio } from '@/lib/directorios';

/**
 * `/<directorio>.json` — el índice que el listado de cada directorio de la Guía
 * filtra en memoria: `/librerias.json`, `/lugares.json`… B-831, § 4 del PRD 2.
 *
 * **Una sola página para todos desde B-2241**: hasta ahí eran cinco archivos
 * iguales salvo por el id. `getStaticPaths` recorre el registro
 * (`IDS_DE_DIRECTORIO`), así que un directorio nuevo tiene su índice sin tocar
 * este archivo. Las rutas fijas (`events.json`, `version.json`) ganan sobre
 * ésta, que es dinámica, y de todos modos ésta solo genera ids de directorio.
 *
 * ── Por qué es un archivo propio y no una parte de `events.json` ──────────
 * Porque `events.json` lo baja **toda** persona que abre la agenda, y sumarle un
 * catálogo que el 90% no va a mirar le cobra el peso a la mayoría. Es la misma
 * lógica con la que el panel se corta del bundle público (§9).
 *
 * ── La URL no lleva `/guia/` ─────────────────────────────────────────────
 * `/guia/` es una decisión de navegación y de SEO, y esto **no es una página
 * navegable**: es un artefacto, como `/events.json` y `/version.json`. Decidido
 * el 2026-09-08 (`docs/prd/README.md`).
 *
 * ── La lectura no vive acá ───────────────────────────────────────────────
 * **Qué documentos se leen** lo decide el lector (`contenidoDelSitio.ts`, con su
 * `where('estado','==','publicado')` y la cláusula de credenciales de D-123),
 * **qué sale de cada uno** lo decide la proyección de cada entidad (una
 * whitelist), y acá solo se serializa.
 *
 * ── La cabecera de cache vive en `firebase.json` ─────────────────────────
 * En un sitio estático la de esta `Response` solo vale en el dev server. La de
 * producción es la de `firebase.json` (`no-cache`), que es lo que impide que el
 * índice quede más viejo que el HTML que lo acompaña (B-37).
 * `tests/registro-de-directorios.test.ts` exige una por directorio.
 */
export const prerender = true;

export const getStaticPaths = (() =>
  IDS_DE_DIRECTORIO.map((directorio) => ({ params: { directorio } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const id = params.directorio ?? '';
  if (!esIdDirectorio(id)) return new Response('No existe', { status: 404 });
  const indice = await indiceDeDirectorio(id);

  return new Response(`${JSON.stringify(indice, null, 2)}\n`, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-cache',
    },
  });
};
