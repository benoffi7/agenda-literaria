/**
 * La galería de imágenes de una actividad (B-167, DEC-7).
 *
 * El modelo pasó de `imagenUrl: string | null` a una **lista**: una actividad
 * tiene el flyer, fotos del espacio y de ediciones anteriores, y B-107 necesita
 * exactamente una para Open Graph. De ahí `portada`, que es un flag explícito y
 * no "la primera": la que uno quiere que aparezca al compartir el link no siempre
 * es la primera que cargó.
 *
 * Todo lo de acá es **puro** y no toca Storage ni Firestore. La subida vive en su
 * propio módulo cargado lazy, por el corte del bundle (B-09/D-51).
 */
import { urlSegura } from '@/lib/enlaceSeguro';
import type { Imagen } from '@/types/actividad';

/**
 * Id de una fila de la galería. **Generado en el cliente al crear la fila, nunca
 * por índice del array** — es la trampa 2, la misma que costó el diff de
 * sesiones: borrar la segunda imagen renumera todo y cualquier cosa que compare
 * por posición cree que cambiaron todas.
 *
 * Mismo patrón y mismo fallback que `nuevaSesionId()`.
 */
export const nuevaImagenId = (): string => {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `img_${uuid}`;
};

/**
 * DEC-7b — cuántas por actividad. **El tope lo valida solo el schema, y ahora eso
 * es una decisión y no una promesa incumplida.**
 *
 * DEC-7b pide las dos defensas, schema y reglas, porque el cliente se puede
 * saltear. Con la subida ya implementada, `storage.rules` existe y valida el
 * **tamaño** y el **tipo** — pero no puede validar la **cantidad**: una regla de
 * Storage evalúa una operación sobre un objeto y no puede contar los objetos de un
 * prefijo ni leer la actividad que los va a referenciar. Así que el tope de 4 vive
 * solo acá, y el daño de saltearlo es una actividad con cinco imágenes que el panel
 * no deja guardar; no un objeto de 80 MB en el bucket, que es lo que las reglas sí
 * frenan.
 */
export const MAXIMO_IMAGENES = 4;

/**
 * B-2259 — **un emprendimiento lleva una sola imagen: su logo** (pedido del
 * dueño del 2026-12-07). Es la que se ve chica al lado del nombre en
 * `/guia/emprendimientos` y la portada de la ficha.
 */
export const MAXIMO_IMAGENES_EMPRENDIMIENTO = 1;

/**
 * DEC-7b — tamaño máximo de un archivo propio, en bytes.
 *
 * **El mismo número está en `storage.rules`**, y los ata
 * `tests/storage-reglas.integracion.test.ts` subiendo de verdad contra el
 * emulador: dos constantes que tienen que coincidir y nadie compara terminan
 * divergiendo.
 */
export const MAXIMO_BYTES = 3 * 1024 * 1024;

/**
 * `Cache-Control` con el que el panel sube una imagen propia — B-220, D-175.
 *
 * **Corto a propósito, y es la contracara de una decisión de la Function.** La
 * Function de DEC-7d escribe la imagen optimizada **encima del original** (es lo
 * que hace que no haga falta write-back al documento), así que el objeto que se
 * acaba de subir va a ser reemplazado en unos segundos. Marcarlo `immutable` en
 * esa ventana sería pedirle al CDN y al navegador que se queden **un año** con
 * los bytes que estamos por reemplazar — y un `immutable` es literal, no
 * optimista.
 *
 * Al terminar, la Function pone `CACHE_OPTIMIZADO` (un año, inmutable). Los dos
 * valores están atados por `tests/imagenes-function.test.ts`, que los lee de
 * este archivo y de `functions/imagenes.js`: dos constantes que tienen que
 * encajar y nadie compara terminan divergiendo (clase de B-88).
 *
 * **Modo de falla si la Function no está desplegada:** las imágenes se cachean
 * cinco minutos en vez de un año. Más egreso de GCS, no una imagen rota.
 */
export const CACHE_AL_SUBIR = 'public, max-age=300';

/**
 * El prefijo de las miniaturas que deriva la Function — B-220, D-175.
 *
 * Hermano de `imagenes/` y no anidado, por la trampa 13: ver el comentario de
 * `match /miniaturas/{archivo}` en `storage.rules`.
 */
export const PREFIJO_MINIATURAS = 'miniaturas/';

/**
 * Ancho de la miniatura que deriva la Function, en píxeles — B-220, B-320.
 *
 * **El mismo número está en `functions/imagenes.js`** (`ANCHO_MINIATURA`, que es
 * el que de verdad usa `sharp` para producir el archivo), y los ata
 * `tests/imagenes-function.test.ts` comparando los dos. Sin esa atadura son dos
 * literales que dicen lo mismo por casualidad: el consumidor (`srcset` de
 * `cartelera.astro`) le informa al navegador un ancho que nadie garantiza que
 * coincida con el del archivo real (clase de B-88, la encontró el
 * `auditor-trampas` auditando B-320).
 */
export const ANCHO_MINIATURA = 480;

/**
 * Lado máximo del original que produce la Function, en píxeles — B-220, B-321.
 *
 * **El mismo número está en `functions/imagenes.js`** (`LADO_MAXIMO`, el que
 * `sharp` usa para el `resize` del original), atado por
 * `tests/imagenes-function.test.ts` por el mismo motivo que `ANCHO_MINIATURA`.
 * Es el candidato **grande** del `srcset` de `srcsetDeMiniatura`: no describe
 * el ancho real de cada imagen —`withoutEnlargement` deja las más chicas sin
 * tocar— pero es el tope que sí es cierto para todas.
 */
export const LADO_MAXIMO = 1600;

/**
 * El `srcset` de dos candidatos —la miniatura de la Function y el original—
 * para un `<img>` que sirve una imagen propia. `undefined` si no hay
 * miniatura: una externa (DEC-7d) o una imagen que todavía no la tiene, en
 * cuyo caso el atributo tiene que salir **ausente y no vacío** — B-320, B-321.
 *
 * ⚠️ **`urlMiniatura` tiene que venir de `urlDeMiniaturaSiExiste`, nunca de
 * `urlDeMiniatura` a secas** (D-210). Esta función no vuelve a verificar nada:
 * confía en que si le pasan una URL, el objeto existe. Un candidato que no
 * existe no degrada al original —el navegador ya reemplazó el `src` al elegir
 * el candidato del `srcset`— así que el `undefined` de acá tiene que ser
 * sinónimo de «confirmado ausente», no de «no lo sabemos».
 *
 * ── Por qué es una función y no un template armado en cada plantilla ───────
 * Lo encontró el `auditor-privacidad` auditando B-320: `urlOriginal` sale del
 * documento tal cual lo guardó quien organiza —`imagenSchema` solo valida
 * `z.string().url()`, nada descarta una coma o un espacio— y una lista de
 * candidatos de `srcset` los usa como separador. Una URL guardada a mano con
 * una coma en la query partiría la lista, y el navegador leería el resto del
 * string como una URL relativa a **nuestro propio origen**. Componer acá, una
 * sola vez, permite blindarlo con un test por **valor** en vez de una
 * afirmación por regex sobre el markup de cada consumidor (hoy dos:
 * `cartelera.astro` y `[slug].astro`).
 *
 * `urlMiniatura` no necesita el mismo blindaje: es una URL que armamos
 * nosotros con `encodeURIComponent` (`urlDeMiniatura`), no texto libre.
 */
export const srcsetDeMiniatura = (
  urlMiniatura: string | null,
  urlOriginal: string,
): string | undefined => {
  if (!urlMiniatura || /[,\s]/.test(urlOriginal)) return undefined;
  return `${urlMiniatura} ${ANCHO_MINIATURA}w, ${urlOriginal} ${LADO_MAXIMO}w`;
};

/** La forma de un nombre de objeto de la galería: `imagenes/img_<uuid>.{jpg,png}`. */
const NOMBRE_DE_IMAGEN = /^imagenes\/(img_[A-Za-z0-9_-]+)\.(?:jpg|png)$/;

/**
 * La ruta de la miniatura de un original. `null` si el path no tiene la forma que
 * produce `rutaDeImagen`.
 *
 * **Siempre `.jpg`**, sea el original JPG o PNG: la miniatura la produce la
 * Function y el formato lo elige ella.
 *
 * Es la **misma derivación** que `rutaDeMiniatura` de `functions/imagenes.js`, y
 * están atadas por test: son un productor y un consumidor que derivan por
 * separado el mismo formato, que es la clase de B-88. La Function no se puede
 * importar desde acá (arrastraría `sharp` al árbol del panel), así que la
 * duplicación es inevitable y lo que se hace es fijarla.
 */
export const rutaDeMiniatura = (storagePath: string | null | undefined): string | null => {
  const m = NOMBRE_DE_IMAGEN.exec((storagePath ?? '').trim());
  return m ? `${PREFIJO_MINIATURAS}${m[1]}.jpg` : null;
};

/**
 * Descompone la URL pública del original en lo que hace falta para derivar la
 * de su miniatura, sin construirla todavía. Privada: la usan `urlDeMiniatura` y
 * `urlDeMiniaturaSiExiste`, que son las dos formas de terminar el trabajo.
 *
 * `ruta` es la que hay que buscar en el listado de Storage —`miniaturas/<id>.jpg`—
 * para saber si el objeto existe de verdad (B-320/B-321, D-210).
 */
const partesDeMiniatura = (
  url: string | null | undefined,
): { origen: string; prefijoObjeto: string; ruta: string } | null => {
  if (!url) return null;
  let partes: URL;
  try {
    partes = new URL(url);
  } catch {
    return null;
  }
  if (partes.hostname !== 'firebasestorage.googleapis.com') return null;
  // `/v0/b/<bucket>/o/<path encodeado>`. `pathname` conserva el `%2F`, así que el
  // path del objeto es el último segmento.
  const m = /^(\/v0\/b\/[^/]+\/o\/)(.+)$/.exec(partes.pathname);
  if (!m) return null;
  const ruta = rutaDeMiniatura(decodeURIComponent(m[2]!));
  if (!ruta) return null;
  return { origen: partes.origin, prefijoObjeto: m[1]!, ruta };
};

/**
 * La URL pública de la miniatura, derivada **a ciegas** de la del original.
 * `null` si la URL no es una imagen propia nuestra.
 *
 * ⚠️ **NO usar directamente para un `srcset` público — usar
 * `urlDeMiniaturaSiExiste`.** Esta función no sabe si el objeto existe (ver
 * abajo), y B-320/B-321 se publicaron una primera vez llamando a esta
 * directamente desde `cartelera.astro` y `[slug].astro`, apoyados en una
 * afirmación falsa: que un candidato de `srcset` que da 404 degrada al `src`.
 * **Rompe la imagen, no degrada**: una vez que el navegador elige un candidato
 * del `srcset`, esa URL reemplaza al `src` en el algoritmo de selección — el
 * `src` es el respaldo para un navegador que no soporta `srcset`, no para un
 * candidato que 404. La corrección completa está en **D-210**.
 *
 * **Cuándo puede pasar hoy.** `optimizarImagen` está desplegada y el barrido
 * corrió (`docs/08-operacion.md`), así que lo que ya está subido tiene su
 * miniatura. Lo que queda es la ventana entre la subida y el trigger, y
 * cualquier corrida que falle: chica, permanente, y atravesada por **cada**
 * imagen nueva. Un build que caiga adentro publica ese afiche roto hasta el
 * rebuild siguiente.
 *
 * Sigue existiendo porque hace falta la derivación pura: es lo que
 * `urlDeMiniaturaSiExiste` usa por dentro, y lo que comparan los tests de
 * paridad con `rutaDeMiniatura` de `functions/imagenes.js`.
 *
 * ── Por qué se puede derivar, que es lo que hace innecesario el write-back ──
 * La URL de descarga lleva el path del objeto URL-encodeado adentro (B-206 #1),
 * y el path de la miniatura es una función pura del path del original. Así que el
 * sitio puede pedir la miniatura **sin que nadie escriba nada en el documento**,
 * que era la mitad de B-220 que quedaba bloqueada.
 *
 * **El token se descarta a propósito.** La miniatura tiene el suyo y no lo
 * conocemos, pero no hace falta ninguno: lo que autoriza la lectura es
 * `allow get: if true`. Verificado contra producción el 2026-09-02 — el mismo
 * objeto responde 200 con su token, **sin token** y con un token inventado.
 *
 * ── Lo que esta función NO puede saber, y por qué importa ─────────────────
 * Si la miniatura **existe**. Devuelve la URL que le correspondería; una imagen
 * que el trigger todavía no procesó no la tiene, y hasta D-210 la respuesta a
 * eso era «el build no baja imágenes (DEC-7d)», que describe bien por qué esta
 * función no puede chequear la existencia — pero no decía qué hacer con esa
 * ignorancia. `urlDeMiniaturaSiExiste` es la respuesta: confirmar no es bajar,
 * es **listar** un prefijo una vez por build.
 */
export const urlDeMiniatura = (url: string | null | undefined): string | null => {
  const datos = partesDeMiniatura(url);
  return datos ? `${datos.origen}${datos.prefijoObjeto}${encodeURIComponent(datos.ruta)}?alt=media` : null;
};

/**
 * Como `urlDeMiniatura`, pero **solo si el objeto está confirmado** en
 * `miniaturasConocidas` — la que hay que usar para cualquier `srcset` público
 * (B-320/B-321, D-210).
 *
 * `miniaturasConocidas` es el resultado de **una sola** lectura de Storage por
 * build (`miniaturasConocidas()` en `src/lib/contenidoDelSitio.ts`, con
 * `bucket.getFiles({ prefix: 'miniaturas/' })`): no hay un pedido de red por
 * imagen —eso es lo que DEC-7d prohíbe— y no hace falta write-back de la
 * Function al documento, que es justo lo que B-220 evitó.
 *
 * Sin la miniatura confirmada, devuelve `null` — nunca la URL sin verificar: es
 * exactamente el caso que rompía la imagen antes de D-210.
 */
export const urlDeMiniaturaSiExiste = (
  url: string | null | undefined,
  miniaturasConocidas: ReadonlySet<string>,
): string | null => {
  const datos = partesDeMiniatura(url);
  if (!datos || !miniaturasConocidas.has(datos.ruta)) return null;
  return `${datos.origen}${datos.prefijoObjeto}${encodeURIComponent(datos.ruta)}?alt=media`;
};

/**
 * Los tipos que la galería sabe **mostrar**. **SVG no**: es un documento
 * ejecutable, y si algún día se sirve por un rewrite de Hosting pasa a ser mismo
 * origen que el panel.
 *
 * Ojo: lo que se puede **subir** es un subconjunto más chico —`TIPOS_SUBIBLES` en
 * `imagenes-archivo.ts`, hoy JPG y PNG—, porque subir implica poder sacarle los
 * metadatos y eso todavía no está resuelto para WebP ni AVIF. Una externa en esos
 * formatos se muestra igual: la sirve su origen y nosotros no la tocamos (DEC-7d).
 */
export const TIPOS_ACEPTADOS = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

/**
 * Una fila nueva de la galería, para una URL de afuera.
 *
 * `textoAlternativo` nace en `''` y no ausente (B-301): así la fila tiene la
 * misma forma que la que produce la subida y que la que devuelve el schema, y el
 * input del editor no tiene que distinguir «no lo escribió» de «no existe el
 * campo». Es la cadena vacía la que el nivel «publicar» rechaza en la portada.
 */
export const imagenExterna = (url: string, esPrimera: boolean): Imagen => ({
  id: nuevaImagenId(),
  url: url.trim(),
  epigrafe: '',
  textoAlternativo: '',
  origen: 'externa',
  portada: esPrimera,
});

/**
 * La portada de la lista, o `null` si no hay ninguna.
 *
 * Devuelve la **primera** marcada aunque hubiera dos: el schema garantiza que sea
 * una sola, y esta función se usa también sobre datos que todavía no pasaron por
 * el schema (el default de lectura de un documento viejo, la vista previa).
 */
export const portadaDe = (imagenes: readonly Imagen[] = []): Imagen | null =>
  imagenes.find((i) => i.portada) ?? imagenes[0] ?? null;

/**
 * Las imágenes que de verdad se van a poder publicar — B-854.
 *
 * **Es la mitad de `imagenesDeDetalle` (`lib/detallePublico.ts`) que decide
 * cuáles entran**, extraída acá para que el panel pueda hacer la misma pregunta
 * sin arrastrar el view-model público entero — mismo motivo por el que
 * `urlSegura` salió de ahí en B-830. La otra mitad —cuál de las que quedan es la
 * portada— sigue siendo `portadaDe`, y sigue corriendo **después** de este
 * filtro.
 *
 * Genérica en la fila porque la misma pregunta se hace sobre las tres formas de
 * una imagen: la `Imagen` del documento y del formulario, y la `ImagenPublica`
 * que recibe el detalle. Lo único que mira es `url`.
 */
export const imagenesPublicables = <T extends { url: string }>(
  imagenes: readonly T[] = [],
): T[] => imagenes.filter((i) => urlSegura(i.url) !== null);

/**
 * ¿A esta actividad le falta el flyer? — B-264, y el predicado corregido en
 * **B-854**.
 *
 * **Una sola derivación de la condición, usada por tres lados**: el aviso del
 * formulario, la marca del listado del panel y el tablero del catálogo (el aviso
 * `sin-flyer` y la cobertura «Con imagen», `lib/estadoDelCatalogo.ts`). Si cada
 * uno la escribiera por su cuenta, el panel diría «tiene flyer» y la cartelera
 * no lo mostraría, o al revés — que es la clase de B-88 con nombre y apellido.
 *
 * ── Por qué `urlSegura` y no «la url no está en blanco» (B-854) ───────────
 * Porque el cuarto lado no llama a esta función: **la pared de `/cartelera` y el
 * `image` del JSON-LD contestan la misma pregunta con otra**, y hasta B-854
 * contestaban distinto. Esos dos salen de `DetallePublico.imagenes`, que
 * `imagenesDeDetalle` arma pasando cada URL por `urlSegura` y **descartando** las
 * que no son `http:`/`https:`. O sea que la lista tenía tres respuestas escritas
 * a mano y una cuarta escrita por el consumidor — la clase de B-88 en su cara
 * menos visible: no una segunda lista de reglas, la misma pregunta contestada por
 * dos funciones que nacieron para cosas distintas.
 *
 * El caso que divergía es alcanzable y no avisa: **una portada con la URL no
 * vacía pero inválida**. `javascript:`, `data:`, `C:\fotos\flyer.jpg` o
 * «Ver el flyer en instagram» son valores posibles en un documento con el
 * `imagenUrl` legacy (D-125), que nunca pasó por `esUrl` ni por el esquema que
 * B-817 puso en `imagenes[].url`. Con el predicado viejo el panel decía «tiene
 * flyer», la cartelera no lo mostraba y Google no recibía `image`. Nadie se
 * entera.
 *
 * ── Y por qué «alguna publicable» y no «la portada es publicable» ─────────
 * Porque ése es el orden que usa la salida, y el orden importa: el docblock de
 * `imagenesDeDetalle` lo dice explícito —«el índice de la portada se busca
 * **después** de filtrar»— para que una portada rota no deje la página sin imagen
 * habiendo otras válidas. Preguntar acá por la portada primero volvería a abrir
 * la misma grieta, un caso más chico: portada rota + foto sana daría «sin flyer»
 * mientras la pared muestra la foto.
 *
 * La lista vacía y la fila con la URL en blanco siguen siendo «falta», como
 * siempre: `urlSegura` devuelve `null` para las dos.
 */
export const faltaElFlyer = (imagenes: readonly Imagen[] = []): boolean =>
  imagenesPublicables(imagenes).length === 0;

/**
 * Marca una imagen como portada y desmarca las demás.
 *
 * Es una sola operación y no dos porque "exactamente una portada" es un
 * invariante: dejarlo en manos de dos llamadas separadas es cómo aparecen los
 * estados con dos portadas o con ninguna.
 */
export const conPortada = (imagenes: readonly Imagen[], id: string): Imagen[] =>
  imagenes.map((i) => ({ ...i, portada: i.id === id }));

/**
 * Saca una fila y **reasigna la portada si era la que se fue**.
 *
 * Sin esto, borrar la portada deja una lista sin ninguna, y B-107 se queda sin
 * imagen para Open Graph sin que nada falle.
 */
export const sinImagen = (imagenes: readonly Imagen[], id: string): Imagen[] => {
  const quedan = imagenes.filter((i) => i.id !== id);
  if (quedan.length === 0 || quedan.some((i) => i.portada)) return quedan;
  return quedan.map((i, n) => ({ ...i, portada: n === 0 }));
};

/**
 * El default de lectura de los documentos que ya están en producción (D-125).
 *
 * Tienen `imagenUrl` y no tienen `imagenes`. **Se resuelve al leer, para siempre**,
 * y no con un script que escriba en producción: nada se pisa, no hay una ventana
 * en la que el panel y el sitio vean cosas distintas, y no hay que acordarse de
 * correr nada antes de deployar.
 *
 * **El id tiene que ser determinístico**, y esto no es un detalle: un uuid nuevo
 * en cada lectura hace que `huboCambioDeContenido` —el que decide si hay algo que
 * guardar y si se escribe una versión al historial— vea un cambio cada vez que se
 * abre el formulario. El centinela fijo dice además, a quien lo mire, que esa fila
 * viene de un documento anterior a la galería.
 */
export const ID_IMAGEN_MIGRADA = 'img_legacy';

export const imagenesDe = (doc: {
  imagenes?: Imagen[];
  imagenUrl?: string | null;
}): Imagen[] => {
  if (doc.imagenes) return doc.imagenes;
  if (!doc.imagenUrl) return [];
  return [
    {
      id: ID_IMAGEN_MIGRADA,
      url: doc.imagenUrl,
      epigrafe: '',
      // B-301 — vacío, como el epígrafe: el alternativo de un documento anterior
      // a la galería no existe, y el default de la salida pública sigue siendo el
      // título de la actividad (D-125, D-440). Constante y no derivado, por la
      // misma razón que el id: un default que variara marcaría el formulario como
      // sucio en cada apertura.
      textoAlternativo: '',
      origen: 'externa',
      portada: true,
    },
  ];
};
