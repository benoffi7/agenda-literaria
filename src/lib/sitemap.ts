/**
 * `sitemap.xml` y `robots.txt` — B-109, §5.6 del diseño.
 *
 * ── Por qué a mano y no con `@astrojs/sitemap` ────────────────────────────
 * Porque las reglas de qué entra son **nuestras** y no se expresan en la
 * configuración de un integrador:
 *
 * | Regla | Dónde vive |
 * |---|---|
 * | 90 días para las pasadas, contados desde la última fecha | `DIAS_DE_PASADA` |
 * | 30 días para las canceladas, contados desde la última edición | `DIAS_DE_CANCELADA` |
 * | solo meses con 3 o más actividades, y solo los que no vencieron | `mesesEnlazables` (`lib/mesPublico.ts`) |
 * | ni `/admin`, ni los endpoints de datos | `RUTAS_FIJAS`, que es una lista y no un barrido |
 *
 * Y una razón más de fondo: el integrador arma el sitemap **de lo que hay en
 * `dist/`**, y lo que hay en `dist/` incluye la página de la actividad de hace
 * dos años, la del mes vencido y la de la cancelada de marzo. Las tres tienen que
 * existir y **ninguna** tiene que estar en el sitemap. Son dos preguntas
 * distintas —«¿esta URL responde?» y «¿le pido a Google que la rastree?»— y
 * confundirlas es lo que llena el índice de páginas muertas.
 *
 * ── `lastmod`, desde B-112 — y solo para las actividades ──────────────────
 * `<lastmod>` sale de `updatedAt`, que **no está en la proyección pública**
 * (§11.2 #3 del diseño). La alternativa que se descartó era estampar la fecha
 * del build en todas las entradas, y eso es peor que no poner nada: le enseña a
 * Google que nuestras fechas mienten —cada rebuild por una coma en una actividad
 * diría que las 40 cambiaron— y a partir de ahí deja de mirarlas.
 *
 * Lo que sí se agregó es la fecha real de edición, **recortada al día**
 * (`AAAA-MM-DD`), que es la precisión con la que ya sale `creadoEn` y por el
 * mismo motivo (D-138): con un solo admin, el instante exacto de cada edición
 * publicado en N entradas es su agenda de trabajo, no una fecha. `lastmodDelSitemap`
 * la arma a partir de `ContenidoDelSitio.publicadasEditadasEn`, que el lector
 * (`contenidoDelSitio.ts`) computa **al lado** de la proyección — el mismo patrón
 * que `canceladasEditadasEn` (B-109), y no un campo nuevo de `toPublic` ni de
 * `events.json`.
 *
 * **Solo las actividades llevan `lastmod`.** Los hubs, los meses, `/pasadas` y
 * el resto de `RUTAS_FIJAS` no tienen una fecha de «última edición» que valga la
 * pena declarar — son subconjuntos derivados que cambian con cada actividad que
 * entra o sale, no documentos con su propia fecha. Para esas rutas el sitemap
 * sigue yendo sin `lastmod`, y sigue siendo mejor que inventarle una.
 *
 * ── Cero lecturas nuevas de Firestore ─────────────────────────────────────
 * Este módulo es **puro**: recibe las entradas del índice, la lista de canceladas
 * y `ahora`, y devuelve rutas. La lectura la hizo `contenidoDelSitio()`, que está
 * memoizada — el sitemap es el quinto consumidor de la misma lectura (§3 del
 * diseño).
 *
 * ── Es una salida pública (la 9) ──────────────────────────────────────────
 * Y de las más chicas del repo: lo único que publica son **rutas y, desde
 * B-112, la fecha de edición de cada actividad recortada al día**. Ni un título,
 * ni una descripción — ver `docs/07-seguridad.md`. Lo que sí decide es *qué
 * páginas se le ofrecen al buscador*, y ahí el error caro es al revés del
 * habitual: no filtrar de más, sino ofrecer la URL de algo que no tendría que
 * estar en Google.
 */
import type { EntradaDeIndice } from '@/lib/eventsJson';
import { directoriosDisponibles, formulariosDeLaGuia } from '@/lib/directorios';
import { estadoDe } from '@/lib/listadoPublico';
import { CLASES_DE_TAXONOMIA, hubsOfrecidos } from '@/lib/hubsPublicos';
import { mesesEnlazables } from '@/lib/mesPublico';
import { paginasDeOrganizador } from '@/lib/organizadorPublico';
import type { ValorOpcion } from '@/types/actividad';
import {
  RUTA_AGENDA,
  RUTA_ANUNCIAR,
  RUTA_ORGANIZADORES,
  RUTA_APOYAR,
  RUTA_AYUDA,
  RUTA_CARTELERA,
  RUTA_LEER_CERCA,
  RUTA_CONTACTO,
  RUTA_EFEMERIDES,
  RUTA_GRATIS,
  RUTA_GUIA,
  RUTA_ONLINE,
  RUTA_PROPONER,
  RUTA_PASADAS,
  RUTA_SUSCRIBIRSE,
  rutaDeDetalle,
  rutaDeLibreria,
  rutaDeLugar,
  rutaDeBiblioteca,
  rutaDeEmprendimiento,
  rutaDeFeria,
  rutaDeEfemeride,
  rutaDeMes,
  rutaDeSuscripcion,
  urlAbsoluta,
} from '@/lib/rutasPublicas';
import { instanteDeIso } from '@/lib/sesiones';

const UN_DIA = 24 * 60 * 60 * 1000;

/**
 * Cuánto vive en el sitemap una actividad que ya pasó, desde su última fecha.
 *
 * §7.1 del diseño: **la página no se borra nunca** —está linkeada de Instagram,
 * de un mail y de un grupo de WhatsApp (trampa 10)— y sigue apareciendo en
 * `/pasadas` para siempre. Lo único que se acaba a los 90 días es la entrada del
 * sitemap: pasado ese plazo, pedirle a Google que la rastree de nuevo es gastar
 * rastreo en algo que ya no cambia.
 */
export const DIAS_DE_PASADA = 90;

/**
 * Cuánto vive en el sitemap una cancelada, desde su última edición.
 *
 * §7.3: la página **tampoco se borra** —existe para quien tiene el link y para
 * que Google pueda tachar el resultado que ya indexó (`EventCancelled`)—, y lo
 * que sale a los 30 días es la entrada del sitemap. Es menos que los 90 de una
 * pasada porque una pasada sigue siendo la mejor respuesta a quien busca ese
 * taller por su nombre, y una cancelada no: no pasó nada que contar.
 */
export const DIAS_DE_CANCELADA = 30;

/**
 * Una cancelada, como el sitemap la necesita — B-109.
 *
 * ── `editadaEn` y el problema que resuelve ────────────────────────────────
 * El §7.3 dice «30 días **desde que se canceló**», y *cuándo se canceló* no es un
 * dato del modelo (igual que «estuvo publicada alguna vez», B-285). De las tres
 * fechas disponibles, el ítem B-109 ya eligió: **`updatedAt`**, con su error
 * dicho —cualquier corrección posterior corre el reloj hacia adelante, o sea que
 * la URL se queda un poco más de tiempo en el sitemap, que es el lado inofensivo
 * del error— y sin ir al historial, que costaría una lectura por cancelada.
 *
 * ── Y `updatedAt` no está en la proyección, así que no pasa por ella ──────
 * `toPublic` no lo proyecta a propósito (ver su docblock: publicar una fecha de
 * modificación convierte cada corrección de un typo en «actualizado hoy»), y
 * B-109 **no lo agrega**. El que ve el documento crudo es el lector
 * (`contenidoDelSitio.ts`), que es también el único que sabe de cuál de sus dos
 * queries salió cada actividad — el mismo patrón con el que B-110 resolvió
 * `cancelada`: el dato viaja **al lado** de la proyección, no adentro.
 *
 * Lo que hace que esto no agrande la superficie pública es que la fecha es un
 * **predicado y no un dato de salida**: decide si la URL entra al sitemap y no se
 * emite en ninguna parte. El sitemap no lleva `lastmod` (ver el encabezado), así
 * que `updatedAt` sigue sin salir a ninguna salida — que es lo que promete
 * `docs/07-seguridad.md`.
 */
export interface CanceladaDelSitemap {
  slug: string;
  /** El ISO de `updatedAt`, o `null` si el documento no lo tiene. */
  editadaEn: string | null;
}

/**
 * Las páginas escritas a mano que entran al sitemap.
 *
 * **Es una lista y no un barrido de `src/pages/`**, y esa es la decisión: qué
 * páginas se le ofrecen al buscador se decide una por una. Un barrido metería
 * `/admin` el día que alguien le saque el `noIndex`, y metería sola cualquier
 * página nueva —incluida una que no se quiera indexar— sin que nadie lo piense.
 *
 * `tests/sitemap.test.ts` la ata en las dos direcciones: cada ruta de acá tiene
 * que resolver a una página que existe (si no, se le ofrece un 404 al buscador) y
 * cada página estática del sitio tiene que estar acá **o** en la lista de
 * excepciones con su motivo.
 */
export const RUTAS_FIJAS: readonly string[] = [
  RUTA_AGENDA,
  RUTA_CARTELERA,
  // B-2232 — el mapa. Es una sección del sitio, como la cartelera.
  RUTA_LEER_CERCA,
  RUTA_PASADAS,
  /*
   * Los dos hubs temáticos entran acá y no por `hubsOfrecidos` — B-108. Son
   * **secciones del sitio** y no valores de una taxonomía: «lo que se hace a
   * distancia» y «lo que no se paga» siempre quieren decir algo en una agenda
   * literaria, así que su vacío es un estado pasajero de los datos, igual que el
   * de `/pasadas` el día que se lanzó o el de `/cartelera` sin ningún flyer, que
   * están en esta lista y pueden estar vacías.
   *
   * Los de `/tipo/*` y `/barrio/*` son al revés: un `/barrio/x` sin nada vigente
   * es una página sobre un lugar donde no hay nada, y puede haber decenas. Ésos
   * entran solo si tienen algo (`hubsOfrecidos`) y si no, salen con `noindex`.
   * El razonamiento completo está en `lib/hubsPublicos.ts`.
   */
  RUTA_ONLINE,
  RUTA_GRATIS,
  /*
   * **`/guia` entra desde el día uno, aunque sus tres directorios no existan
   * todavía** — B-835, tajada 2 paso 13. Es la decisión que más se puede
   * discutir de este archivo, así que queda escrita:
   *
   * Lo que la página muestra hoy son tres filas que dicen qué va a haber en cada
   * una y cuál está en camino. **Eso no es una página vacía**, que es lo que el
   * criterio de los hubs (B-108) y de `/mis-favoritos` (B-848) deja afuera: una
   * página vacía es la que no tiene nada que decir y compite con las que sí. Esta
   * contesta una pregunta —«¿esta agenda tiene algo más que actividades?»— y la
   * contesta igual de bien el día que las tres filas linkeen.
   *
   * Y es estable: su contenido no depende de los datos, como `/suscribirse`,
   * `/ayuda`, `/contacto` y `/apoyar`, que están en esta misma lista.
   *
   * El criterio es el mismo con el que `/proponer` estuvo **afuera** hasta el
   * 2026-09-11: una página que no se promete es la que rebota. Aquélla rebotaba
   * —el formulario no podía recibir nada— y ahora recibe, así que entró (B-896).
   * Ésta nunca rebotó: no promete ningún camino que no exista, dice cuál todavía
   * no está.
   *
   * Las rutas de los tres directorios entran abajo, y **derivadas**: ver el
   * comentario de `...directoriosDisponibles()`.
   */
  RUTA_GUIA,
  /*
   * `/proponer` entra al sitemap desde el 2026-09-11 — **B-896, paso 3**.
   *
   * **Quiere ser encontrada**: el §8 del PRD 1 dice que un organizador la busca en
   * Google, y es la única página del sitio cuyo lector llega con algo para dar en
   * vez de algo para buscar. Estuvo afuera toda la tajada 1 porque el formulario
   * no podía recibir nada de nadie sin el claim `admin`, y ofrecer una página que
   * rebota es prometer lo que no se cumple (lo que B-780 costó como P0).
   *
   * Lo que la destrabó **no** fue exigir App Check en Storage —sigue sin
   * resolverse, es B-872— sino sacar la subida de la foto de `storage.rules` y
   * meterla en una callable atestada. El `create` de `/propuestas` ya podía abrirse
   * porque Firestore está `ENFORCED` desde el 2026-09-10.
   */
  RUTA_PROPONER,
  RUTA_SUSCRIBIRSE,
  RUTA_AYUDA,
  RUTA_CONTACTO,
  /*
   * La sección comercial entra al sitemap **igual que `/contacto`** — B-770.
   * Quiere ser encontrada, y por otra búsqueda que las actividades: quien tiene
   * un café literario no busca «taller de escritura en Villa Crespo». Es también
   * la razón por la que no lleva `noindex`: es la única página del sitio cuyo
   * lector no es quien busca una actividad.
   */
  RUTA_ANUNCIAR,
  /*
   * `/apoyar` entra al sitemap **sin `noindex`** — B-780. Es la página que
   * contesta «¿quién hace esto y cómo se sostiene?», que es lo primero que se
   * pregunta quien llega a un sitio que no conoce, y esconderla del buscador
   * para que no parezca que pedimos plata sería esconder justamente la página
   * donde está escrito que no hace falta pagar nada.
   *
   * Y es estable: su contenido no depende de los datos, así que no puede quedar
   * vacía como un hub de barrio (§4.3 de `hubsPublicos.ts`) — el mismo caso que
   * `/suscribirse`, `/ayuda` y `/contacto`, que están arriba.
   */
  RUTA_APOYAR,
  /*
   * **Los directorios de la Guía que ya existen, derivados y no escritos** —
   * B-834/B-835, tajada 2.
   *
   * Es la única excepción al «es una lista y no un barrido» de arriba, y la
   * excepción está acotada a propósito: no barre `src/pages/`, lee **tres filas
   * declaradas a mano** en `lib/directorios.ts`, donde cada una dice si su
   * sección existe. O sea que la decisión sigue siendo una por una; lo que se
   * evita es tomarla **dos veces**.
   *
   * Y ahí está el motivo. El mismo booleano decide dos cosas que tienen que
   * moverse juntas: que la fila de `/guia` deje de decir «en camino» y linkee, y
   * que la URL entre al sitemap. Escritas por separado, la tajada que publique
   * `/guia/librerias` va a hacer la primera —se ve— y puede olvidarse de la
   * segunda, que no se ve: la sección existe, se navega, y Google no la conoce.
   * Es la séptima de las nueve cosas que se rompen en silencio del inventario,
   * con la ventaja de que acá se puede cerrar en vez de vigilar.
   *
   * Lo que sigue vigilado —y con control negativo codificado, porque hoy la
   * lista real está vacía— es la otra mitad: que una fila marcada disponible
   * tenga de verdad su página en disco (`tests/directorios.test.ts`). Sin eso,
   * derivar convertiría un olvido en una entrada de sitemap que contesta 404.
   */
  ...directoriosDisponibles().map((d) => d.ruta),
  /*
   * **Y su formulario público, por la misma puerta** — 2026-09-15.
   *
   * `/guia/<x>/sumar` **quiere ser encontrada**, con el mismo argumento con el
   * que entró `/proponer` (§ 8 del PRD 1): quien tiene una librería que no
   * figura la busca en Google, no la encuentra navegando un directorio de otras.
   *
   * Y entra **derivada de la misma fila** que el listado, no como una constante
   * más en esta lista, porque el error posible es asimétrico: olvidarse del
   * listado se ve —es la sección—, olvidarse del formulario no se ve desde
   * ninguna pantalla. Con las dos colgando de `disponible`, no se puede publicar
   * una sección y dejar su formulario invisible para el buscador.
   *
   * Las tres rebotarían si el `create` anónimo estuviera cerrado, que es el
   * motivo por el que `/proponer` estuvo afuera toda la tajada 1. No lo está:
   * se abrió el 2026-09-15 y cada colección tiene su control positivo contra el
   * emulador.
   */
  ...formulariosDeLaGuia().map((d) => d.rutaSumar),
];

/** ¿Esta fecha está dentro de la ventana de `dias` contada desde `ahora`? */
const dentroDeVentana = (fecha: Date | null, ahora: Date, dias: number): boolean =>
  fecha !== null && ahora.getTime() - fecha.getTime() <= dias * UN_DIA;

/**
 * Las rutas de las actividades **publicadas** que entran al sitemap.
 *
 * La que todavía tiene fechas por venir entra siempre. La que ya pasó entra
 * mientras su última fecha esté dentro de los 90 días.
 *
 * **Sin ninguna fecha usable entra igual**, y es a propósito: una actividad con
 * todos sus encuentros cancelados (B-254) no tiene `hasta`, así que no hay reloj
 * contra el que medirla. Su página existe y está publicada; excluirla sería
 * decidir que es vieja sin ningún dato que lo diga. Es el mismo criterio del
 * error inofensivo que eligió `editadaEn`: ante la duda, la URL se queda.
 */
const rutasDePublicadas = (entradas: readonly EntradaDeIndice[], ahora: Date): string[] =>
  entradas
    .filter((e) => e.slug)
    .filter((e) => {
      const { paso, hasta } = estadoDe(e, ahora);
      if (!paso) return true;
      if (hasta === null) return true;
      return dentroDeVentana(hasta, ahora, DIAS_DE_PASADA);
    })
    .map((e) => rutaDeDetalle(e.slug));

/**
 * Las rutas de las **canceladas** que entran al sitemap: las editadas en los
 * últimos 30 días.
 *
 * Sin `editadaEn` **no entra**, y acá el default es al revés que en las
 * publicadas: una cancelada está en el sitemap solo mientras la cancelación sea
 * noticia, y sin fecha no se puede afirmar que lo sea. La página sigue
 * respondiendo igual — es lo único que se le prometió a quien tiene el link.
 */
const rutasDeCanceladas = (canceladas: readonly CanceladaDelSitemap[], ahora: Date): string[] =>
  canceladas
    .filter((c) => c.slug)
    .filter((c) => dentroDeVentana(instanteDeIso(c.editadaEn), ahora, DIAS_DE_CANCELADA))
    .map((c) => rutaDeDetalle(c.slug));

export interface EntradaDelSitio {
  entradas: readonly EntradaDeIndice[];
  canceladas: readonly CanceladaDelSitemap[];
  /**
   * Las fichas de los directorios de la Guía — B-831.
   *
   * **Una lista de slugs y no de rutas**, para que quien la arme no pueda
   * escribir el prefijo a mano: la ruta la produce `rutaDeLibreria`
   * (`rutasPublicas.ts`), igual que el `href` del listado y que el `url` del
   * JSON-LD. Tres textos distintos para la misma página es lo que B-330 cerró.
   *
   * Opcional y con default vacío, como `opciones`: un llamador que prueba otra
   * regla no tiene que armarlas, y el lado inofensivo del error es «ninguna
   * ficha en el sitemap», nunca «una ficha de más».
   *
   * **No tienen ventana de tiempo**, al revés que las actividades: una librería
   * no «pasa». Sale del sitemap cuando deja de estar publicada, que es cuando el
   * build deja de leerla — y ahí su página tampoco existe.
   */
  librerias?: readonly { slug: string }[];
  /**
   * Las fichas del segundo directorio — B-832. Mismo trato y mismo motivo que
   * `librerias`: una lista de slugs, opcional, y la ruta la produce
   * `rutaDeSuscripcion`.
   *
   * **Son dos campos y no uno genérico** (`fichas: { directorio, slug }[]`), y es
   * deliberado: con uno genérico, quien arme la lista elige el prefijo, que es
   * justo lo que B-330 sacó de las manos de los llamadores. Acá el tipo obliga a
   * usar el constructor correcto, y el cuarto directorio agrega su campo igual
   * que éste — tres líneas visibles en el diff.
   */
  suscripciones?: readonly { slug: string }[];
  /**
   * Las fichas del tercer directorio — B-833. Mismo trato y mismo motivo que
   * `librerias` y `suscripciones`: una lista de slugs, opcional, y la ruta la
   * produce `rutaDeLugar`.
   *
   * El argumento de arriba se ve completo acá: son **campos separados y no uno
   * genérico** (`fichas: { directorio, slug }[]`) porque con uno genérico quien
   * arma la lista elige el prefijo, que es justo lo que B-330 sacó de las manos
   * de los llamadores.
   */
  lugares?: readonly { slug: string }[];
  /**
   * Las fichas del cuarto directorio — B-960. Mismo trato y mismo motivo que las
   * tres de arriba: una lista de slugs, opcional, y la ruta la produce
   * `rutaDeBiblioteca`.
   *
   * **Entró tarde**: B-960 construyó la sección entera y no tocó este archivo, así
   * que el listado `/guia/bibliotecas/` entraba —lo deriva `directoriosDisponibles`—
   * y las fichas no. No es una fuga; es la dirección contraria, páginas indexables
   * que no se le ofrecían al buscador. Lo cobró el `auditor-privacidad`, y no lo
   * agarró ningún test porque `tests/sitemap.test.ts` excluye a propósito las
   * rutas dinámicas del chequeo de cobertura.
   */
  bibliotecas?: readonly { slug: string }[];
  /** B-2229 — las fichas de emprendimientos publicados. */
  emprendimientos?: readonly { slug: string }[];
  /** B-2230 — las fichas de ferias publicadas. */
  ferias?: readonly { slug: string }[];
  /** B-959 — las efemérides publicadas. Con ninguna, `/efemerides/` no se ofrece. */
  efemerides?: readonly { slug: string }[];
  /**
   * Las opciones de taxonomía del índice, **para los hubs** — B-108.
   *
   * Las necesita `hubsOfrecidos` por dos motivos: para saber qué slugs existen y
   * en qué orden, y porque son las opciones **ya filtradas por aprobación** —
   * ofrecerle a Google la URL de un barrio que todavía es un typo sin revisar es
   * exactamente el error caro de esta salida (§4.3, y el argumento con el que el
   * §2.3 dejó afuera los hubs de tema).
   *
   * Es opcional para que un llamador que no le importan los hubs —un test de otra
   * regla— no tenga que armarlas, y el default es «ninguna», o sea ningún hub de
   * taxonomía en el sitemap. El lado inofensivo del error.
   */
  opciones?: Readonly<Record<string, readonly { slug: string }[]>>;
  /**
   * Roadmap 1.5 (B-2172) — `/opciones/organizador` **completa**, para las
   * páginas de organizador. No viaja en el índice (es privada), así que no puede
   * salir de `opciones`; la lee el build con el Admin SDK. El filtro por
   * aprobación lo hace `paginasDeOrganizador`, igual que el de los hubs. Mismo
   * default inofensivo: ninguna.
   */
  organizadores?: readonly ValorOpcion[];
  ahora: Date;
}

/**
 * Todas las rutas del sitemap, en orden: las páginas fijas, los meses, las
 * actividades.
 *
 * El orden no le importa a ningún buscador y sí a quien lo abre para revisarlo:
 * primero lo que no cambia, después lo que se genera.
 *
 * **Los meses salen de `mesesEnlazables` y no de `mesesDelSitio`**: la segunda
 * incluye la del mes vencido, que se emite una última vez con `noindex`
 * justamente para que su URL no se rompa (§2.2). Ofrecerla en el sitemap y
 * pedirle a la vez que no la indexe es mandarle dos señales opuestas a Google.
 *
 * Sin duplicados: una actividad no puede estar dos veces —no puede ser publicada
 * y cancelada a la vez—, pero la garantía se afirma acá en vez de suponerse,
 * porque las dos listas vienen de dos queries distintas.
 */
export const rutasDelSitemap = ({
  entradas,
  canceladas,
  opciones = {},
  librerias = [],
  suscripciones = [],
  lugares = [],
  bibliotecas = [],
  emprendimientos = [],
  ferias = [],
  efemerides = [],
  organizadores = [],
  ahora,
}: EntradaDelSitio): string[] => [
  ...new Set([
    ...RUTAS_FIJAS,
    /*
     * **Los hubs de taxonomía: los que tienen algo vigente** — B-108. Los dos
     * temáticos ya están en `RUTAS_FIJAS`, así que acá entran los de
     * `CLASES_DE_TAXONOMIA`; el `Set` de afuera cubriría el solapamiento igual.
     *
     * **Por la lista y no por nombre** (B-2171): hasta el 2026-09-28 el filtro
     * decía `tipo || barrio`, y cuando B-951 sumó `/ciudad/*` las ciudades se
     * emitieron indexables y nunca entraron al sitemap. Nombrar las clases a mano
     * es lo que dejaba a la tercera afuera sin que nada fallara.
     *
     * Sale de `hubsOfrecidos` y **no** de `hubsDelSitio`, que es la misma
     * distinción que `mesesEnlazables` contra `mesesDelSitio` una línea más
     * abajo: el build emite un hub vacío para que su URL no devuelva 404 (§4.4) y
     * lo emite con `noindex`. Ofrecerlo en el sitemap y pedirle a la vez que no
     * lo indexe es mandarle dos señales opuestas a Google.
     *
     * `etiquetas` va en `{}` a propósito: acá solo se necesitan las **rutas**, y
     * la ruta no depende de la etiqueta —depende del slug, que es lo único que no
     * se renombra (§2.1)—. Pasarle el mapa real armaría los títulos de ochenta
     * hubs para tirarlos.
     */
    ...hubsOfrecidos(entradas, opciones, {}, ahora)
      .filter((h) => (CLASES_DE_TAXONOMIA as readonly string[]).includes(h.clase))
      .map((h) => h.ruta),
    ...mesesEnlazables(entradas, ahora).map((m) => rutaDeMes(m.clave)),
    // Roadmap 1.5 (B-2172) — las páginas de organizador con algo por venir: el
    // mismo par sitemap ⇔ sin `noindex` que los hubs. Las que solo tienen pasado
    // se emiten con `noindex` y no se ofrecen.
    ...(() => {
      const indexables = paginasDeOrganizador(entradas, organizadores, ahora).filter(
        (p) => p.indexable,
      );
      // «Quién organiza» (`/organiza/`) entra si hay al menos una página que se
      // ofrece: un índice de páginas que no se indexan sería una lista de noindex.
      return indexables.length > 0
        ? [RUTA_ORGANIZADORES, ...indexables.map((p) => p.ruta)]
        : [];
    })(),
    ...rutasDePublicadas(entradas, ahora),
    ...rutasDeCanceladas(canceladas, ahora),
    /*
     * **Las fichas de librería** — B-831. El listado ya entró arriba por
     * `directoriosDisponibles()`; esto es la otra mitad, y es la que el §6 #7 del
     * inventario señala: las páginas existen y Google no las ve.
     *
     * Sin filtro de fecha y sin `esSlugDeFicha` acá: las dos preguntas ya las
     * contestó quien leyó la colección (`libreriasPublicadas`, con su `where` y su
     * descarte del slug raro). Repetirlas sería la clase de B-88 — dos lugares
     * decidiendo qué ficha existe, y el que se desalinee publica una URL que
     * `getStaticPaths` no generó.
     */
    ...librerias.filter((l) => l.slug).map((l) => rutaDeLibreria(l.slug)),
    // **Las fichas de suscripción** — B-832, exactamente lo mismo una colección
    // más abajo. El listado `/guia/suscripciones/` entra arriba por
    // `directoriosDisponibles()` en cuanto la fila deja de decir «en camino».
    ...suscripciones.filter((s) => s.slug).map((s) => rutaDeSuscripcion(s.slug)),
    // **Las fichas de lugar** — B-833, exactamente lo mismo una colección más
    // abajo. El listado `/guia/lugares/` entra arriba por
    // `directoriosDisponibles()` en cuanto la fila deja de decir «en camino».
    ...lugares.filter((l) => l.slug).map((l) => rutaDeLugar(l.slug)),
    // Ídem para el cuarto — B-960. El listado `/guia/bibliotecas/` entra arriba
    // por `directoriosDisponibles`; acá van las fichas.
    ...bibliotecas.filter((b) => b.slug).map((b) => rutaDeBiblioteca(b.slug)),
    ...emprendimientos.filter((e) => e.slug).map((e) => rutaDeEmprendimiento(e.slug)),
    ...ferias.filter((f) => f.slug).map((f) => rutaDeFeria(f.slug)),
    /*
     * B-959 — las efemérides: el listado **solo si hay alguna** (una página que
     * dice «todavía no hay ninguna» no es algo que ofrecerle a un buscador) y
     * una URL por efeméride publicada. Viven fuera de `RUTAS_FIJAS` justamente
     * por esa condición.
     */
    ...(efemerides.some((e) => e.slug) ? [RUTA_EFEMERIDES] : []),
    ...efemerides.filter((e) => e.slug).map((e) => rutaDeEfemeride(e.slug)),
  ]),
];

/**
 * `{ ruta: AAAA-MM-DD }` — el `<lastmod>` de cada página de detalle que tiene
 * una fecha de edición conocida. B-112.
 *
 * ── Por qué recibe las rutas ya armadas, y no las arma de nuevo ───────────
 * `rutas` es el resultado de `rutasDelSitemap`: si una actividad no está ahí
 * —cancelada fuera de la ventana de 30 días, o publicada sin `slug`— tampoco
 * puede tener `lastmod`. Recalcular esa selección acá sería una segunda
 * derivación de la misma regla (B-72, B-88): la que se desalinee publicaría un
 * `<lastmod>` sobre una URL que el sitemap no ofrece, o al revés.
 *
 * ── Solo actividades ───────────────────────────────────────────────────────
 * `actualizadasEn` es `{ slug: AAAA-MM-DD }` de **todas** las actividades con
 * fecha conocida —publicadas y canceladas—, y acá se filtra contra las rutas
 * que sí están en el sitemap. Un hub, un mes o `/pasadas` no tiene slug, así que
 * nunca hace match: siguen sin `lastmod`, tal cual dice el encabezado del
 * archivo.
 */
export const lastmodDelSitemap = (
  rutas: readonly string[],
  actualizadasEn: Readonly<Record<string, string>>,
): Record<string, string> => {
  const ofrecidas = new Set(rutas);
  const resultado: Record<string, string> = {};
  for (const [slug, dia] of Object.entries(actualizadasEn)) {
    if (!dia || !slug) continue;
    const ruta = rutaDeDetalle(slug);
    /*
     * `.slice(0, 10)` **acá también**, y no solo en `contenidoDelSitio.ts`
     * (D-138, `publicadasEditadasEn`): es la segunda mitad del mismo criterio
     * que ya usa `creadoEn` — el instante exacto de una edición es la agenda
     * de trabajo de un admin con un universo de uno. Un solo punto de recorte
     * confía en que nadie más llame a esta función con un ISO completo; dos
     * puntos hacen que ese llamador futuro no pueda filtrar la hora aunque se
     * olvide.
     */
    if (ofrecidas.has(ruta)) resultado[ruta] = dia.slice(0, 10);
  }
  return resultado;
};

/**
 * Los cinco caracteres que hay que escapar en un XML.
 *
 * Hoy no puede hacer falta —una ruta se arma con un slug, y `slugify` deja
 * `[a-z0-9-]`— y va igual, por lo mismo que `esTonoElegible` valida lo que lee de
 * Firestore: un documento editado a mano en la consola puede tener un `slug` con
 * un `&`, y un `&` sin escapar **rompe el XML entero**, no una línea. Un sitemap
 * que no parsea es un sitemap que Google descarta completo, y eso no se ve
 * mirando el sitio.
 */
const escaparXml = (texto: string): string =>
  texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/**
 * El XML del sitemap, con las URLs **absolutas**.
 *
 * El protocolo de sitemaps las exige absolutas, y salen de `urlAbsoluta`: el
 * mismo origen y la misma barra final que la canónica de cada página. Si el
 * sitemap nombrara `/cartelera` y la canónica `/cartelera/`, Google recibiría dos
 * URLs para la misma página y el sitemap le apuntaría a la que redirige.
 *
 * `lastmod` es **opcional y por ruta** — B-112. El default es `{}`, o sea
 * ningún `<lastmod>` en ninguna URL: es el lado que ya probó `tests/sitemap.test.ts`
 * («no lleva `lastmod`, y es una decisión»), y sigue siendo cierto para quien
 * llame a esta función sin el segundo argumento. Sin `<changefreq>` ni
 * `<priority>`: Google los ignora desde hace años.
 */
export const xmlDelSitemap = (
  rutas: readonly string[],
  lastmod: Readonly<Record<string, string>> = {},
): string => {
  const urls = rutas
    .map((r) => {
      const dia = lastmod[r];
      const linea = dia ? `\n    <lastmod>${escaparXml(dia)}</lastmod>` : '';
      return `  <url>\n    <loc>${escaparXml(urlAbsoluta(r))}</loc>${linea}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
};

/**
 * Lo que `/admin` tiene bloqueado, y por qué es un prefijo.
 *
 * `Disallow: /admin` es un **prefijo**, así que cubre `/admin`, `/admin/` y
 * cualquier ruta de la SPA que cuelgue de ahí (§9). No hay otra ruta del sitio
 * que empiece con esas letras, así que no hay nada que se bloquee sin querer.
 */
export const RUTA_BLOQUEADA = '/admin';

/**
 * El `robots.txt`.
 *
 * ── Las dos mitades de `/admin`, que no son la misma ──────────────────────
 * El panel ya sale con `<meta name="robots" content="noindex, nofollow">`
 * (`admin.astro`), y esto es la otra mitad. **No son redundantes y no dicen lo
 * mismo:**
 *
 * | Mitad | Qué consigue |
 * |---|---|
 * | `Disallow` acá | que ningún rastreo entre al panel: no se gasta rastreo ni se piden 40 archivos de un bundle que no le sirve a nadie |
 * | `noindex` en la página | que si alguien la enlaza igual, no se indexe |
 *
 * Y hay una trampa que conviene tener escrita: **un `Disallow` impide leer el
 * `noindex`**. Google puede indexar una URL bloqueada por `robots.txt` si alguien
 * la enlaza —la lista como «indexada aunque bloqueada», sin contenido— porque
 * nunca llegó a leer la etiqueta que le pedía no hacerlo. Se acepta a conciencia:
 * `/admin` no está enlazada desde ninguna página pública, no tiene contenido que
 * mostrar sin sesión, y lo que se gana —que un rastreador no baje el bundle del
 * panel— vale más que el caso hipotético. Si algún día apareciera en Search
 * Console como indexada, la respuesta es **sacar este `Disallow`** y dejar solo el
 * `noindex`, no agregar nada.
 *
 * ── Qué NO se bloquea ─────────────────────────────────────────────────────
 * `/events.json` y `/version.json` quedan abiertos. Bloquearlos no esconde nada
 * —son públicos y se sirven igual, y el primero es la base de la búsqueda del
 * §2.5— y una línea de `robots.txt` que no protege nada es una línea que hay que
 * mantener. Lo mismo con `/_astro/`: bloquear los assets impide que Google
 * renderice las páginas y ahí sí se pierde algo real.
 */
export const textoDeRobots = (): string =>
  [
    'User-agent: *',
    `Disallow: ${RUTA_BLOQUEADA}`,
    '',
    `Sitemap: ${urlAbsoluta('/sitemap.xml')}`,
    '',
  ].join('\n');
