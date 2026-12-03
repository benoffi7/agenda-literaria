/**
 * **El dominio se escribe una sola vez** — B-109, D-165.
 *
 * ── La clase de bug ──────────────────────────────────────────────────────
 * Tres salidas necesitan la URL absoluta del sitio: el `canonical` del `<head>`,
 * el Open Graph y el `sitemap.xml` (más el `url` del JSON-LD, que son cuatro).
 * Escrito a mano en cada una serían cuatro lugares donde puede quedar viejo, y
 * los cuatro modos de falla son silenciosos:
 *
 * | Copia vieja | Qué pasa |
 * |---|---|
 * | `canonical` | Google indexa el otro dominio, o ninguno |
 * | `og:url` | el link pegado en Instagram lleva a otra parte |
 * | `sitemap.xml` | se le ofrecen al buscador URLs que no responden |
 * | JSON-LD | el resultado enriquecido apunta a otro sitio |
 *
 * Ninguno se ve mirando la página. Es la clase de B-88 —un productor y un
 * consumidor derivando el mismo formato por separado— con cuatro consumidores.
 *
 * ── La red ───────────────────────────────────────────────────────────────
 * `SITIO` (`src/lib/rutasPublicas.ts`) es la única aparición del dominio en el
 * repo, y este archivo lo sostiene de las cuatro formas en que puede romperse:
 *
 * 1. la constante tiene la forma de un origen (https, sin barra, sin path);
 * 2. `astro.config.mjs` la **importa** en vez de copiarla;
 * 3. ningún otro archivo de `src/` escribe el dominio;
 * 4. la canónica que sale al HTML es **absoluta** y la arma el layout una vez.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { archivosDelRepo } from './fixtures/archivos-del-repo';
import {
  RUTA_AGENDA,
  RUTA_AYUDA,
  RUTA_CARTELERA,
  RUTA_CONTACTO,
  RUTA_GRATIS,
  RUTA_ONLINE,
  RUTA_PASADAS,
  RUTA_SUSCRIBIRSE,
  SITIO,
  rutaCanonica,
  rutaDeBarrio,
  rutaDeCiudad,
  rutaDeDetalle,
  rutaDeMes,
  rutaDeTipo,
  urlAbsoluta,
  urlDeDetalle,
  urlDeMes,
} from '@/lib/rutasPublicas';

const fuente = (rel: string): string => readFileSync(rel, 'utf8');

/**
 * El archivo **sin comentarios**, que es lo que se barre buscando el dominio.
 *
 * Un comentario no llega a ninguna salida: `src/pages/version.json.ts` trae el
 * `curl -s https://agendaleh.ar/version.json` que se copia a mano para chequear
 * qué está publicado, y `Base.astro` nombra el espejo de Firebase justamente para
 * explicar por qué la canónica tiene que ser absoluta. Barrer el texto crudo
 * fallaría contra su propia documentación, y la salida fácil sería dejar de
 * explicarlo — el mismo recorte que hace `tests/pagina-de-detalle.test.ts`.
 */
const sinComentarios = (src: string): string =>
  src.replace(/\/\*[\s\S]*?\*\/{1}/g, '').replace(/^\s*\/\/.*$/gm, '');

/** Los archivos de `src/`, que es donde no puede haber un dominio. */
const archivosDeSrc = (): string[] => archivosDelRepo('src');

describe('SITIO — la forma del origen', () => {
  it('es https y no lleva barra final ni path', () => {
    /*
     * La barra la pone `rutaCanonica`, que es la que sabe cuándo va. Con la
     * barra acá, toda URL saldría con `//` en el medio: los navegadores lo
     * toleran y Google lo cuenta como **otra** URL, así que el canonical y el
     * sitemap dejarían de coincidir con lo que la gente visita.
     */
    expect(SITIO).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    expect(SITIO.endsWith('/')).toBe(false);
  });

  it('no es el espejo de Firebase', () => {
    /*
     * `agenda-literaria.web.app` **va a seguir sirviendo el sitio para siempre**:
     * Firebase no lo apaga. Si el canónico fuera ése, el dominio propio quedaría
     * como el duplicado — al revés de la decisión del dueño (D-165).
     */
    expect(SITIO).not.toContain('web.app');
    expect(SITIO).not.toContain('firebaseapp.com');
  });
});

describe('rutaCanonica — la forma que contesta 200', () => {
  it('la raíz es `/`', () => {
    expect(rutaCanonica('/')).toBe('/');
    expect(rutaCanonica('')).toBe('/');
  });

  it('una página lleva barra final', () => {
    /*
     * Medido contra producción el 2026-09-02: Firebase responde `/cartelera`
     * con un **301** a `/cartelera/`. Una canónica que apunta a una redirección
     * es un aviso en Search Console, y una entrada de sitemap que apunta a una
     * redirección es una URL menos rastreada.
     *
     * MUTACIÓN PROBADA: devolver `sinBarraFinal` (o sea, canónica sin la barra)
     * pone en rojo estos casos y el del sitemap — y el HTML se ve igual.
     */
    expect(rutaCanonica('/pasadas')).toBe('/pasadas/');
    expect(rutaCanonica('/pasadas/')).toBe('/pasadas/');
    expect(rutaCanonica('/actividad/taller-de-cronica')).toBe('/actividad/taller-de-cronica/');
    expect(rutaCanonica('/agenda/2026-09')).toBe('/agenda/2026-09/');
  });

  it('un archivo NO lleva barra final', () => {
    // `/sitemap.xml/` es un 404. Los cuatro endpoints del sitio viven en la raíz.
    expect(rutaCanonica('/sitemap.xml')).toBe('/sitemap.xml');
    expect(rutaCanonica('/robots.txt')).toBe('/robots.txt');
    expect(rutaCanonica('/events.json')).toBe('/events.json');
    expect(rutaCanonica('/version.json')).toBe('/version.json');
  });

  it('pero una página de más de un segmento sí, aunque tenga un punto', () => {
    /*
     * **La regla es «un solo segmento con un punto», no «tiene un punto»**, y
     * este caso es el que lo fija. `slugify` no produce puntos, pero un documento
     * editado a mano en la consola de Firestore sí puede tener un `slug` con uno
     * —el mismo razonamiento por el que `esTonoElegible` valida lo que se lee— y
     * con la regla laxa esa página quedaría sin la barra, o sea con una canónica
     * que redirige.
     *
     * Lo encontró el barrido de centinelas, cuyo slug de prueba es literalmente
     * `CENTINELA.slug`.
     */
    expect(rutaCanonica('/actividad/taller.de.cronica')).toBe('/actividad/taller.de.cronica/');
  });

  it('descarta query y fragmento', () => {
    // La canónica es la URL limpia: `/?cuando=2026-09` y `/` son la misma página
    // (§6.2), y publicar la primera como canónica multiplicaría la home por cada
    // combinación de filtros.
    expect(rutaCanonica('/?cuando=2026-09&tipo=taller')).toBe('/');
    expect(rutaCanonica('/pasadas#listado')).toBe('/pasadas/');
  });

  it('una ruta sin barra inicial se normaliza', () => {
    expect(rutaCanonica('pasadas')).toBe('/pasadas/');
  });

  it('una URL absoluta corta el build en vez de duplicar el origen', () => {
    /*
     * Sin este `throw`, `urlAbsoluta('https://otro.com/x')` devuelve
     * `https://agendaleh.arhttps://otro.com/x`: una canónica malformada que no se
     * ve mirando la página y que publica el deploy siguiente. Un build que muere
     * con el motivo escrito es la respuesta correcta.
     */
    expect(() => rutaCanonica('https://agendaleh.ar/pasadas')).toThrow(/URL absoluta/);
    expect(() => rutaCanonica('mailto:hola@ejemplo.com')).toThrow(/URL absoluta/);
  });
});

describe('urlAbsoluta — de la que salen las cuatro salidas', () => {
  it('pega el origen y la ruta canónica', () => {
    expect(urlAbsoluta('/')).toBe(`${SITIO}/`);
    expect(urlAbsoluta(RUTA_PASADAS)).toBe(`${SITIO}/pasadas/`);
  });

  it('las URLs de actividad y de mes salen de las mismas rutas que los `href`', () => {
    /*
     * Es la propiedad que importa: la URL absoluta **no** es una segunda
     * derivación del path. Si `rutaDeDetalle` cambiara a `/taller/{slug}`, la
     * canónica, el sitemap y el JSON-LD lo siguen solos.
     */
    expect(urlDeDetalle('taller-de-cronica')).toBe(
      `${SITIO}${rutaCanonica(rutaDeDetalle('taller-de-cronica'))}`,
    );
    expect(urlDeMes('2026-09')).toBe(`${SITIO}${rutaCanonica(rutaDeMes('2026-09'))}`);
    expect(urlDeDetalle('taller-de-cronica')).toContain('/actividad/');
  });
});

describe('nadie más escribe el dominio', () => {
  const DUEÑO = 'src/lib/rutasPublicas.ts';

  /** El dominio sin el `https://`, que es lo que hay que buscar en el texto. */
  const HOST = SITIO.replace(/^https:\/\//, '');

  it('control positivo: el barrido ve archivos y el dueño está entre ellos', () => {
    // Sin esto, un `git ls-files` vacío haría pasar el caso de abajo sin haber
    // mirado nada.
    const archivos = archivosDeSrc();
    expect(archivos.length).toBeGreaterThan(20);
    expect(archivos).toContain(DUEÑO);
  });

  it('ningún archivo de `src/` tiene el dominio escrito, salvo el que lo define', () => {
    /*
     * MUTACIÓN PROBADA: escribir `href="https://agendaleh.ar/sitemap.xml"` en
     * `robots.txt.ts` en vez de derivarlo de `SITIO` pone este caso en rojo. Es
     * la mutación que pide B-109: «una URL absoluta escrita a mano en vez de
     * derivada».
     *
     * Se exceptúa **el que lo define**, y ninguno más por patrón: una excepción
     * por carpeta dejaría entrar la próxima copia sin que nadie la decida.
     */
    const conDominio = archivosDeSrc()
      .filter((f) => f !== DUEÑO)
      .filter((f) => sinComentarios(fuente(f)).includes(HOST));

    expect(
      conDominio,
      `estos archivos escriben «${HOST}» en vez de derivarlo de SITIO ` +
        '(`src/lib/rutasPublicas.ts`): el día que el dominio cambie, la copia que ' +
        'quede vieja publica una canónica a otro sitio y nada falla.',
    ).toEqual([]);
  });

  it('`astro.config.mjs` importa SITIO en vez de copiarlo', () => {
    /*
     * `site` es de donde Astro resuelve todo lo demás, así que es la copia más
     * cara. Y es la única que no puede atarse por tipos: la config es `.mjs` y no
     * la ve `tsc`.
     *
     * MUTACIÓN PROBADA: reemplazar `site: SITIO` por el literal
     * `site: 'https://agendaleh.ar'` deja el build idéntico y pone esto en rojo.
     */
    const config = fuente('astro.config.mjs');
    expect(config).toContain("import { SITIO } from './src/lib/rutasPublicas.ts'");
    expect(config).toMatch(/site:\s*SITIO,/);
    expect(config).not.toContain(HOST);
  });
});

describe('la canónica del HTML la pone el layout, una sola vez', () => {
  const base = fuente('src/layouts/Base.astro');

  it('sale de `urlAbsoluta` y del pathname, y es absoluta', () => {
    /*
     * MUTACIÓN PROBADA: `href={Astro.url.pathname}` —la canónica **relativa**—
     * deja la página idéntica en el navegador y pone esto en rojo. Es la segunda
     * mutación que pide B-109, y es la que importa más: una canónica relativa se
     * resuelve contra el host que la sirvió, así que en
     * `agenda-literaria.web.app` diría que la página buena es la del espejo.
     */
    expect(base).toContain('const canonical = urlAbsoluta(Astro.url.pathname);');
    expect(base).toContain('<link rel="canonical" href={canonical} />');
    // El `href` de la canónica no puede ser el pathname pelado.
    expect(base).not.toMatch(/rel="canonical"\s+href=\{Astro\.url/);
  });

  it('el `og:image` sale absoluto aunque la prop venga relativa', () => {
    /*
     * **Lo pidió el `auditor-privacidad`.** El docblock de la prop decía
     * «absoluta o nada» y nada lo verificaba: hoy llega la portada de la
     * actividad, que es absoluta, pero **B-291** —las cinco imágenes por tipo—
     * va a llegar como `/og/taller.png`. Un `og:image` relativo lo ignoran los
     * scrapers en silencio: no hay preview y no hay error.
     *
     * MUTACIÓN PROBADA: emitir `content={imagen}` —la prop cruda— deja la página
     * igual, el preview del flyer sigue andando, y pone esto en rojo, que es
     * cuándo hay que mirarlo: antes de B-291.
     *
     * **Se afirma la propiedad y no el nombre de la variable.** La primera
     * versión pedía `const imagenAbsoluta = imagen` literal, y se puso en rojo al
     * integrar B-295 —que le sumó el respaldo a la marca y renombró el cálculo—
     * sin que nada del comportamiento hubiera cambiado. Un test que se rompe con
     * un renombre no está verificando lo que dice verificar.
     */
    // Lo que se emite es un valor calculado, nunca la prop cruda.
    expect(base).not.toMatch(/property="og:image" content=\{imagen\}/);
    expect(base).toMatch(/property="og:image" content=\{\w+\}/);

    // Y ese cálculo distingue una URL externa de una ruta del sitio, pasando la
    // segunda por la misma función que arma la canónica. Se afirma el ternario
    // entero y no solo el predicado: lo que importa es que la rama «externa» se
    // emita tal cual y la otra pase por `urlAbsoluta`.
    expect(base).toMatch(/\.test\(paraOg\) \? paraOg : urlAbsoluta\(paraOg\);/);
    expect(base).toContain('urlAbsoluta(');

    /*
     * El predicado ancla en `^https?:` y las dos barras van como `\/{2}` — B-876.
     *
     * **La forma de escribirlas no es cosmética.** `\/\/` contiene el par `//`
     * literal, y `scripts/sin-comentarios.mjs` —que no lexea literales de
     * expresión regular, y dice en su docblock que no piensa hacerlo— lo lee como
     * comentario de línea y se come el resto de la línea. Mientras estuvo así,
     * `Base.astro` era el único de los 28 `.astro` de `src/` que no podía entrar
     * al control de clase de `tests/sin-comentarios.test.ts`.
     *
     * Se afirma la forma de hoy y **no** la ausencia del par: el docblock de
     * `Base.astro` escribe `\/\/` a propósito, para contar cuál era el problema,
     * y un `not.toContain` sobre el texto crudo prohibiría explicarlo. Quien
     * agarra la vuelta atrás de verdad es el control de clase, que mide el
     * **efecto** sobre el saneado y no cómo está deletreado.
     *
     * MUTACIÓN PROBADA: volver el predicado a `\/\/` pone en rojo este caso **y**
     * el control de clase de los `.astro`, que es el que agarra la familia entera
     * y no solo este archivo.
     */
    expect(base).toContain('/^https?:\\/{2}/i.test(paraOg)');

    // Con respaldo, así que siempre hay una imagen que ofrecer (B-295).
    expect(base).toContain("'/compartir.png'");
  });

  it('la barra final depende del host: `cleanUrls` y `trailingSlash` siguen sin tocarse', () => {
    /*
     * **La otra mitad del par, y la pidió el `auditor-privacidad`.**
     * `rutaCanonica` **predice** el comportamiento de Firebase —`/cartelera`
     * responde 301 a `/cartelera/`, medido contra producción el 2026-09-02— y
     * quien hace cierta esa predicción no es este repo: es la config del host más
     * el formato de salida de Astro.
     *
     * Con `"cleanUrls": true` en `firebase.json` —el cambio más natural del
     * mundo, «URLs más lindas»— la redirección se **invierte**: `/cartelera/`
     * pasa a redirigir a `/cartelera`, y entonces **toda** canónica y **todo**
     * `<loc>` del sitemap apuntan a un 301. En silencio: los tests de acá y de
     * `tests/sitemap.test.ts` afirman sobre la forma que producimos, no sobre la
     * que el host sirve. Lo mismo con `build.format: 'file'` en Astro, que emite
     * `cartelera.html` en vez de `cartelera/index.html`.
     *
     * Así que se afirma la ausencia de las tres, con el motivo: el día que
     * alguien las quiera tocar, este caso lo manda a cambiar `rutaCanonica` en el
     * mismo commit.
     */
    const hosting = fuente('firebase.json');
    expect(hosting).not.toContain('cleanUrls');
    expect(hosting).not.toContain('trailingSlash');
    // El `build` de Astro (dos espacios); el `vite.build` de B-2245 no toca el formato.
    expect(fuente('astro.config.mjs')).not.toMatch(/^ {2}build:/m);
    // Control positivo: se está leyendo el archivo que se cree.
    expect(hosting).toContain('"hosting"');
  });

  it('el Open Graph mínimo está, y su `og:url` es la misma canónica', () => {
    for (const propiedad of ['og:type', 'og:site_name', 'og:title', 'og:url', 'og:description']) {
      expect(base, `falta ${propiedad}`).toContain(`property="${propiedad}"`);
    }
    expect(base).toContain('<meta property="og:url" content={canonical} />');
    expect(base).toContain('name="twitter:card"');
  });

  it('ninguna página se arma su propia canónica ni su propio Open Graph', () => {
    /*
     * Dos canónicas en la misma página es una canónica indefinida, y una página
     * con su propio `og:` se desalinea del resto en el primer cambio. La única
     * que puede emitirlos es el layout.
     */
    const paginas = archivosDeSrc().filter((f) => f.startsWith('src/pages/') && f.endsWith('.astro'));
    expect(paginas.length).toBeGreaterThan(3);
    const propias = paginas.filter((f) => {
      const codigo = sinComentarios(fuente(f));
      return codigo.includes('rel="canonical"') || codigo.includes('property="og:');
    });
    expect(propias).toEqual([]);
  });
});

/**
 * **Una sola forma de la ruta, y es la que contesta 200** — B-330, cierra B-293.
 *
 * ── El bug, que era medible y no se veía ──────────────────────────────────
 * `rutaCanonica` agrega la barra final porque Firebase responde `/cartelera` con
 * un **301** a `/cartelera/` (medido contra producción el 2026-09-02). Hasta
 * B-330 eso valía solo para la canónica y el sitemap: los `href` del encabezado,
 * del pie y de cada fila del listado iban **sin** la barra y se comían un viaje
 * de ida y vuelta por click.
 *
 * No rompía nada y no se veía —el navegador sigue el 301 sin decir nada—, y eso
 * es justo lo que lo hacía crónico: dos textos para la misma página conviviendo
 * en el repo, uno para enlazar y otro para indexar.
 *
 * ── Lo que se afirma ──────────────────────────────────────────────────────
 * Las dos direcciones:
 *
 * 1. las constantes y los constructores de `rutasPublicas.ts` devuelven la forma
 *    canónica, o sea que no hay forma de *escribir* la variante que redirige;
 * 2. **ningún `.astro` ni `.tsx` del sitio escribe un `href` interno a mano**,
 *    que es por donde volvería a entrar.
 */
describe('los `href` internos van en la forma que contesta 200 — B-293', () => {
  it('las constantes de las páginas fijas ya vienen canonizadas', () => {
    /*
     * MUTACIÓN PROBADA: escribir `export const RUTA_CARTELERA = '/cartelera'`
     * —el literal sin barra, que es lo que uno escribe— pone este caso en rojo.
     * Salen de `rutaCanonica` justamente para que eso no se pueda escribir.
     */
    const fijas = [
      RUTA_AGENDA,
      RUTA_CARTELERA,
      RUTA_SUSCRIBIRSE,
      RUTA_AYUDA,
      RUTA_CONTACTO,
      RUTA_PASADAS,
      RUTA_ONLINE,
      RUTA_GRATIS,
    ];
    for (const r of fijas) {
      expect(r, `${r} no está en la forma canónica`).toBe(rutaCanonica(r));
      expect(r.endsWith('/'), `${r} tendría que terminar en barra`).toBe(true);
    }
    // Control positivo: se están mirando rutas de verdad y no ocho copias de `/`.
    expect(new Set(fijas).size).toBe(fijas.length);
  });

  it('los constructores de las páginas generadas también', () => {
    expect(rutaDeDetalle('taller-de-cronica')).toBe('/actividad/taller-de-cronica/');
    expect(rutaDeMes('2026-09')).toBe('/agenda/2026-09/');
    expect(rutaDeTipo('club-lectura')).toBe('/tipo/club-lectura/');
    expect(rutaDeBarrio('villa-crespo')).toBe('/barrio/villa-crespo/');
    // B-951 — la quinta clase. Hasta acá la única aserción sobre esta ruta era
    // `expect(hub.ruta).toBe(rutaDeCiudad(...))`, o sea la función comparada
    // contra sí misma; lo señaló el `auditor-privacidad`.
    expect(rutaDeCiudad('mar-del-plata')).toBe('/ciudad/mar-del-plata/');
  });

  it('ningún archivo de `src/` escribe un `href` interno a mano', () => {
    /*
     * El barrido busca las **cuatro formas** en que se escribe un destino
     * interno, y las cuatro tienen que estar:
     *
     * | Forma | Dónde aparece |
     * |---|---|
     * | `href="/…"` | un atributo de `.astro` |
     * | `href: '/…'` | una lista de enlaces: `ENLACES` del encabezado, `enlaces` de cada pregunta de la ayuda |
     * | `href: "/…"` | ídem, con la otra comilla |
     * | `href={'/…'}` | una prop de JSX con literal |
     *
     * **La segunda es la que faltaba, y no lo dijo una revisión: lo dijo la
     * mutación.** La primera versión de este caso miraba solo el atributo, así
     * que se probó la mutación que el comentario prometía —volver a poner
     * `href: '/cartelera'` en `ENLACES`— y **pasó en verde**: el bug vivía justo
     * en la forma que el regex no leía. Un test cuya mutación no falla no está
     * verificando lo que dice.
     *
     * Y por lo mismo el barrido es sobre **todo `src/`** y no sobre las
     * plantillas: los ocho literales de `ayudaDelSitio.ts` y
     * `contactoDelSitio.ts` se renderizan en dos páginas públicas y estaban
     * fuera del alcance que el ítem describía («los literales del markup»).
     *
     * Se permiten tres cosas, y **ninguna por lista de este test**: las tres las
     * decide `rutaCanonica`, porque lo que se compara es
     * `ruta === rutaCanonica(ruta)`.
     *
     * | Permitido | Por qué |
     * |---|---|
     * | `href="/"` | la raíz **es** la forma canónica: no hay barra que agregar |
     * | un ancla (`href="#…"`) | no es una ruta, y el regex no la toma |
     * | un archivo de la raíz (`/compartir.png`, `/marca.svg`) | una barra final lo convierte en 404 — la misma regla de `rutaCanonica` |
     *
     * MUTACIONES PROBADAS: `href: '/cartelera'` en `Encabezado.astro` y
     * `href: '/contacto'` en `ayudaDelSitio.ts` ponen este caso en rojo
     * nombrando el archivo y la ruta. Las dos con el barrido viejo pasaban.
     *
     * ── Lo que el barrido NO mira, y por qué — B-481 ───────────────────────
     * Un `<link>` de **recurso** no lleva la ruta de una página: lleva la de un
     * archivo, y un archivo con barra final es un 404. Hasta B-481 esto no se
     * notaba porque los tres que había (`/marca.svg`, `/compartir.png`) están en
     * la raíz, y para la raíz `rutaCanonica` ya devuelve el archivo tal cual. Al
     * autoalojar las tipografías aparecieron tres `href` a
     * `/fuentes/…​.woff2` —dos segmentos— y ahí sí: la única forma «canónica» de
     * un path de dos segmentos es con barra, así que el barrido los marcaba y
     * pedía exactamente lo que rompería el pedido.
     *
     * **No se toca `rutaCanonica`**, que tiene su propio caso decidido a
     * propósito: una página de más de un segmento lleva barra **aunque tenga un
     * punto**, porque un `slug` editado a mano en la consola puede tener uno y
     * ahí la página existe de verdad (ver el `it` de arriba). `rutaCanonica` no
     * puede distinguir un archivo de una página con punto; **este barrido sí**,
     * porque no mira una ruta suelta: mira la etiqueta donde está escrita.
     *
     * Así que se descartan los `<link>` cuyo `rel` es de recurso —`preload`,
     * `preconnect`, `dns-prefetch`, `prefetch`, `icon`, `apple-touch-icon`,
     * `mask-icon`, `stylesheet`, `manifest`—. **`canonical` no está en esa
     * lista**, y es lo que importa: ése sí es la URL de una página y tiene que
     * seguir pasando por acá.
     */
    const RELS_DE_RECURSO =
      /preload|preconnect|dns-prefetch|prefetch|icon|apple-touch-icon|mask-icon|stylesheet|manifest/i;
    /** El fuente sin los `<link>` de recurso: lo que queda son destinos de página. */
    const sinLinksDeRecurso = (codigo: string): string =>
      codigo.replace(/<link\b[^>]*>/gi, (etiqueta) => {
        const rel = /\brel=["']?([\w -]+)["']?/i.exec(etiqueta)?.[1] ?? '';
        return RELS_DE_RECURSO.test(rel) ? '' : etiqueta;
      });

    const FORMAS = [
      /href="(\/[^"]*)"/g,
      /href:\s*'(\/[^']*)'/g,
      /href:\s*"(\/[^"]*)"/g,
      /href=\{\s*'(\/[^']*)'\s*\}/g,
    ];

    // El que las define queda afuera, y ninguno más: una excepción por carpeta
    // dejaría entrar la próxima copia sin que nadie la decida.
    const DUEÑO_DE_LAS_RUTAS = 'src/lib/rutasPublicas.ts';
    const archivos = archivosDeSrc().filter((f) => f !== DUEÑO_DE_LAS_RUTAS);
    expect(archivos.length).toBeGreaterThan(20);

    const sinBarra: string[] = [];
    let vistos = 0;
    for (const f of archivos) {
      const codigo = sinLinksDeRecurso(sinComentarios(fuente(f)));
      for (const forma of FORMAS) {
        for (const m of codigo.matchAll(forma)) {
          vistos += 1;
          const ruta = m[1]!;
          if (ruta === rutaCanonica(ruta)) continue;
          sinBarra.push(`${f}: ${ruta}`);
        }
      }
    }

    /*
     * Control positivo, y acá no es ceremonia: es exactamente el modo de falla
     * que este caso ya tuvo. Si los cuatro regex dejaran de matchear —un
     * renombre, un cambio de formato— el barrido pasaría sin haber mirado un
     * solo `href`, que es lo que estuvo pasando con la mitad de las formas.
     */
    /*
     * ── El control positivo cambió de forma, y no de exigencia — B-481 ─────
     *
     * Este `expect` pedía **más de 5** `href` vistos. Al descartar los `<link>`
     * de recurso el número real bajó a **3** —los tres `href="/"` de
     * `pasadas.astro`, `cartelera.astro` y `agenda/[mes].astro`—, y el resto de
     * los destinos de página del sitio no son literales: salen de las
     * constantes de `rutasPublicas.ts`, que es exactamente lo que este caso
     * quiere lograr.
     *
     * O sea que **el umbral de 5 se sostenía contando los tres `<link>` de
     * icono**, que no son destinos de página y pasaban de casualidad por estar
     * en la raíz. Bajar el número a secas sería debilitar el control, así que se
     * reemplaza por uno que no depende de cuántos literales queden en el sitio:
     * un fuente **sintético** donde las cuatro formas están escritas y el
     * stripper de `<link>` tiene que dejar pasar el `canonical` y comerse el
     * `preload`. Si un regex se rompe, esto falla aunque `src/` no tenga ni un
     * literal.
     */
    const fixture = `
      <a href="/uno">x</a>
      <link rel="canonical" href="/dos" />
      <link rel="preload" as="font" href="/fuentes/tres.woff2" crossorigin />
      <link rel="icon" href="/cuatro.svg" />
      const enlaces = [{ href: '/cinco' }, { href: "/seis" }];
      <Algo href={'/siete'} />
    `;
    const vistosEnFixture: string[] = [];
    for (const forma of FORMAS) {
      for (const m of sinLinksDeRecurso(fixture).matchAll(forma)) vistosEnFixture.push(m[1]!);
    }
    expect(
      vistosEnFixture.sort(),
      'los regex del barrido dejaron de leer alguna de las cuatro formas, o el ' +
        'stripper de `<link>` se comió un `canonical`',
    ).toEqual(['/cinco', '/dos', '/seis', '/siete', '/uno']);

    expect(
      vistos,
      'el barrido no encontró ningún `href` interno en `src/`: los regex no matchean nada',
    ).toBeGreaterThanOrEqual(3);

    expect(
      sinBarra,
      'estos `href` no están en la forma que contesta 200, así que cada click ' +
        'paga un 301 (B-293). El destino sale de `rutasPublicas.ts`, no de un literal.',
    ).toEqual([]);
  });
});
