import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DIRECTORIOS,
  FICHAS_DE_DIRECTORIO,
  IDS_DE_DIRECTORIO,
} from '@/lib/directorios';
import { COLECCIONES_DE_DIRECTORIO } from '../functions/directorios.js';
import { COLECCIONES_DE_FICHAS } from '../scripts/resumen-de-la-bandeja.mjs';
import { FUNCIONES } from '@/lib/analytics-eventos';
import { COLECCIONES_DE_FICHA } from '@/types/publicidad';
import { sinComentarios } from './fixtures/clases-de-bug';

/**
 * **Un registro de directorios, y lo que no lo puede importar** — B-2241.
 *
 * `DIRECTORIOS` (`src/lib/directorios.ts`) es la única lista de los
 * directorios de la Guía: de ahí salen `IdDirectorio`, las pantallas del
 * panel, el menú, la analítica y la publicidad. Pero hay archivos que **no
 * pueden importarlo** —`functions/` no importa de `src/` (D-20), `firebase.json`
 * es JSON y los scripts `.mjs` corren sin TypeScript— y en esos la lista sigue
 * escrita a mano. Este test las compara contra el registro: un directorio
 * nuevo que se olvide de alguno queda en rojo nombrando el archivo.
 */
const raiz = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const fuente = (rel: string) => readFileSync(raiz(rel), 'utf8');

const ordenados = (xs: readonly string[]) => [...xs].sort();

describe('el registro de directorios es la fuente — B-2241', () => {
  it('control positivo: son cinco, cada uno con su pantalla de ficha', () => {
    expect(IDS_DE_DIRECTORIO.length).toBeGreaterThanOrEqual(5);
    expect(FICHAS_DE_DIRECTORIO).toHaveLength(IDS_DE_DIRECTORIO.length);
    expect(new Set(FICHAS_DE_DIRECTORIO).size).toBe(FICHAS_DE_DIRECTORIO.length);
  });

  it('la analítica tiene `<id>-abrir` y `<ficha>-guardar` de cada uno', () => {
    for (const d of DIRECTORIOS) {
      expect(FUNCIONES).toContain(`${d.id}-abrir`);
      expect(FUNCIONES).toContain(`${d.ficha}-guardar`);
    }
  });

  it('un anunciante se puede atar a cualquiera de ellos', () => {
    expect(ordenados(COLECCIONES_DE_FICHA)).toEqual(ordenados(IDS_DE_DIRECTORIO));
  });
});

describe('lo que no puede importar el registro dice lo mismo — B-2241', () => {
  it('`functions/directorios.js`: los campos que deciden el rebuild', () => {
    expect(ordenados(COLECCIONES_DE_DIRECTORIO)).toEqual(ordenados(IDS_DE_DIRECTORIO));
  });

  it('`functions/directorios-trigger.js` e `index.js`: un trigger de rebuild por directorio', () => {
    const trigger = sinComentarios(fuente('functions/directorios-trigger.js'));
    const index = sinComentarios(fuente('functions/index.js'));
    for (const id of IDS_DE_DIRECTORIO) {
      expect(trigger, `falta el trigger de «${id}»`).toContain(`document: '${id}/{id}'`);
      const nombre = `rebuildPor${id.charAt(0).toUpperCase()}${id.slice(1)}`;
      expect(index, `falta exportar ${nombre}`).toContain(
        `export { ${nombre} } from './directorios-trigger.js';`,
      );
    }
  });

  it('`firebase.json`: el índice `/<id>.json` de cada uno sin cache', () => {
    const config = JSON.parse(fuente('firebase.json')) as {
      hosting: { headers: { source: string; headers: { key: string; value: string }[] }[] };
    };
    const sinCache = config.hosting.headers
      .filter((h) => h.headers.some((x) => x.key === 'Cache-Control' && x.value === 'no-cache'))
      .map((h) => h.source);
    for (const id of IDS_DE_DIRECTORIO) {
      expect(sinCache, `falta la cabecera de /${id}.json en firebase.json`).toContain(`/${id}.json`);
    }
  });

  it('`scripts/resumen-de-la-bandeja.mjs`: la bandeja cuenta todos', () => {
    expect(ordenados(COLECCIONES_DE_FICHAS.map((c) => c.coleccion))).toEqual(
      ordenados(IDS_DE_DIRECTORIO),
    );
  });
});

describe('la lectura, el índice y el buscador son uno solo para todos — B-2241', () => {
  it('cada directorio se lee con la lectura genérica de `contenidoDelSitio.ts`', () => {
    const contenido = sinComentarios(fuente('src/lib/contenidoDelSitio.ts'));
    for (const id of IDS_DE_DIRECTORIO) {
      expect(contenido, `«${id}» no se lee con fichasPublicadas`).toContain(
        `fichasPublicadas('${id}',`,
      );
    }
    // Y la lectura genérica tiene las tres garantías, escritas una vez.
    const desde = contenido.indexOf('const fichasPublicadas =');
    const lectura = contenido.slice(desde, contenido.indexOf('};', desde));
    expect(lectura).toContain(".where('estado', '==', ESTADO_PUBLICO_DE_FICHA)");
    expect(lectura).toContain('.select(...campos)');
    expect(lectura).toContain('esSlugDeFicha(f.slug)');
  });

  it('el índice `/<id>.json` sale de una sola página que recorre el registro', () => {
    const pagina = sinComentarios(fuente('src/pages/[directorio].json.ts'));
    expect(pagina).toContain('IDS_DE_DIRECTORIO.map');
  });

  it('el buscador de cada listado es el genérico, apuntado a su índice', () => {
    for (const id of IDS_DE_DIRECTORIO) {
      const listado = fuente(`src/pages/guia/${id}/index.astro`);
      const isla = /from '@\/components\/publico\/(BuscadorDe\w+)'/.exec(listado);
      expect(isla, `el listado de «${id}» no monta un buscador`).not.toBeNull();
      const buscador = fuente(`src/components/publico/${isla![1]}.tsx`);
      expect(buscador).toContain('<BuscadorDeDirectorio');
      expect(buscador).toContain(`rutaDelIndice: '/${id}.json'`);
    }
  });
});
