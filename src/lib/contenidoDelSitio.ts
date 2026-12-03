/**
 * **SOLO build time** (§5.4) — el lector de Firestore del sitio público, y el
 * único (B-227).
 *
 * ── Por qué existe ────────────────────────────────────────────────────────
 * Del build salen **tres artefactos con una sola lectura** (§3 del diseño):
 * `/events.json`, el HTML de la home y una página de detalle por actividad. Los
 * tres necesitan exactamente lo mismo —las publicadas, proyectadas, más los cinco
 * documentos de `/opciones/*`— y cuando el `events.json` era el único consumidor
 * esa lectura vivía adentro de su endpoint.
 *
 * ── Dos queries y no una, desde B-110 ─────────────────────────────────────
 * El sitio lee **dos** estados: `publicado` para todo, y `cancelado` para generar
 * su página y nada más (§7.3 del diseño). Son dos queries con dos `==` y no un
 * `where('estado','in',[…])`, y la diferencia es la garantía: **un `in` convierte
 * el estado en una lista, y a una lista alguien le agrega un elemento**. Con dos
 * queries separadas la de las publicadas quedó intacta, y lo peor que puede hacer
 * un error en la nueva es no generar ninguna página de cancelada.
 *
 * Los resultados **no se mezclan**: `actividades` y `canceladas` son dos campos
 * distintos de `ContenidoDelSitio`, así que ninguna lista del sitio puede ver una
 * cancelada aunque se olvide de filtrarla — no la recibe.
 *
 * Copiarla dos veces más habría sido la clase de bug que este repo ya tiene
 * nombrada (B-72, B-88): **tres derivaciones de la misma regla**, donde la que se
 * olvida de actualizar el `where('estado','==','publicado')` publica los
 * borradores en el HTML mientras el JSON sigue limpio, y nada falla.
 *
 * ── La cláusula de credenciales vive acá, y es lo que el diseño pedía ─────
 * §3.2 del diseño lo dice con estas palabras: «las dos cláusulas las decide **el
 * lector de Firestore**, porque *seguir con lista vacía* es una respuesta que
 * solo puede dar él: es su valor de retorno». Con tres consumidores eso deja de
 * ser una preferencia — si cada uno decidiera, uno de los tres se olvidaría, y el
 * modo de falla es un `events.json` vacío publicado encima del sitio que sí tenía
 * datos, con el workflow en verde (D-123, B-189).
 *
 * Detrás sigue estando la red que ya estaba puesta: `adminApp()` tira sin
 * credenciales, así que un consumidor que se saltee este módulo se encuentra un
 * error claro en vez de leer cero documentos en silencio.
 *
 * ── El caché ──────────────────────────────────────────────────────────────
 * Se memoriza la promesa **solo si resuelve**. Sin caché el build hace tres
 * lecturas de la colección en vez de una; cacheando también el fallo, un test que
 * cambia el entorno entre dos llamadas vería la respuesta de la corrida anterior.
 */
import { adminBucket, adminDb, hayCredenciales } from '@/lib/firebase-admin';
import { construirIndice, type EntradaDeIndice, type Indice } from '@/lib/eventsJson';
import { detalleDeActividad, type DetallePublico } from '@/lib/detallePublico';
import { carteleraDeDetalles, type Afiche } from '@/lib/cartelera';
import { PREFIJO_MINIATURAS, urlDeMiniaturaSiExiste } from '@/lib/imagenes';
import {
  mapaDeEtiquetas,
  tonosDeTipo,
  type MapaDeEtiquetas,
  type TonosDeTipo,
} from '@/lib/listadoPublico';
import {
  esIndexable,
  exploracionDelSitio,
  hubsDelSitio,
  slugsConHub,
  slugsOfrecidos,
  type GrupoDeExploracion,
  type Hub,
} from '@/lib/hubsPublicos';
import {
  indiceDeOrganizadores,
  paginasDeOrganizador,
  slugsConPaginaDeOrganizador,
  type OrganizadorDelIndice,
  type PaginaDeOrganizador,
} from '@/lib/organizadorPublico';
import { mesesDelSitio, mesesEnlazables, type PaginaDeMes } from '@/lib/mesPublico';
import { pasadasDelSitio } from '@/lib/pasadasPublicas';
import { rutaDeBarrio, rutaDeCiudad, rutaDeMes } from '@/lib/rutasPublicas';
import { lastmodDelSitemap, rutasDelSitemap } from '@/lib/sitemap';
import { aIsoSeguro, toPublic, type ActividadPublica } from '@/lib/toPublic';
// B-831 — la proyección de cada ficha de la Guía es **por entidad** y no
// genérica (§5.2): una whitelist escrita a mano por colección, en
// `lib/<entidad>Publica.ts`. Lo que el build deriva de ellas vive en
// `lib/contenidoDeLaGuia.ts` (M-9); acá queda solo la lectura. La de lugares
// tiene algo que las otras no: la dirección sale o no sale según un flag del
// documento (`dondeQueSale`, § 6 del PRD 4).
import { libreriaPublica, type LibreriaPublica } from '@/lib/libreriaPublica';
import { suscripcionPublica, type SuscripcionPublica } from '@/lib/suscripcionPublica';
import { lugarPublico, type LugarPublico } from '@/lib/lugarPublico';
import {
  ESTADO_PUBLICO as ESTADO_PUBLICO_DE_FICHA,
  IDS_DE_DIRECTORIO,
  type IdDirectorio,
} from '@/lib/directorios';
import { esSlugDeFicha } from '@/lib/rutasPublicas';
import type { Libreria } from '@/types/libreria';
import { bibliotecaPublica, type BibliotecaPublica } from '@/lib/bibliotecaPublica';
import type { Biblioteca } from '@/types/biblioteca';
import { emprendimientoPublico, type EmprendimientoPublico } from '@/lib/emprendimientoPublico';
import type { Emprendimiento } from '@/types/emprendimiento';
import { conFichasPublicadas, feriaPublica, type FeriaPublica } from '@/lib/feriaPublica';
import type { Feria } from '@/types/feria';
// B-959 — las efemérides: su propia proyección whitelist, como cada directorio.
import {
  CAMPOS_DE_LA_PROYECCION_EFEMERIDE,
  construirIndiceDeEfemerides,
  efemeridePublica,
  sinSlugsRepetidos,
  type EfemeridePublica,
  type IndiceDeEfemerides,
} from '@/lib/efemeridePublica';
import { ESTADO_PUBLICO_EFEMERIDE, type Efemeride } from '@/types/efemeride';
import type { SuscripcionLiteraria } from '@/types/suscripcion-literaria';
import type { Lugar } from '@/types/lugar';
import { INFO_VERSION } from '@/lib/version';
import { CAMPOS_DE_LA_VIDRIERA, construirVidriera, type Vidriera } from '@/lib/publicidad/vidrieraPublica';
import type { RecorteDePagina } from '@/lib/publicidad/rotacion';
import type { IdDeSlot } from '@/lib/publicidad/slots';
import type { Campana } from '@/types/publicidad';
// B-1850 — el reloj del build se parsea con el mismo conversor que el sello de la
// home (B-602): un `generadoEn` ilegible no puede volverse un `Invalid Date`.
import { instanteDeIso } from '@/lib/sesiones';
// B-285 — la marca de «estuvo publicada alguna vez», y la pregunta escrita en un
// solo lugar. `marcadaComoPublicada` es la versión ESTRICTA (`=== true`): acá
// ausente significa «no lo sabemos» y lo que sigue es la inferencia de D-159, no
// un `false`. Con `estuvoPublicada` (el default del panel) una cancelada daría
// «nunca» y perdería su página — la regresión de B-110.
import { marcadaComoPublicada } from '@historial';
import {
  CAMPOS_TAXONOMIA,
  type Actividad,
  type CampoTaxonomia,
  type ValorOpcion,
} from '@/types/actividad';

/** El `where` del §5.3: solo lo publicado entra al sitio (§3.3 del diseño). */
const ESTADO_PUBLICO = 'publicado';

/**
 * El segundo estado que el build lee, y **solo para generar su página** (B-110).
 *
 * Ver `canceladas`. No entra a `actividades`, así que no llega al `events.json`,
 * ni al listado, ni a los chips, ni a la cartelera.
 */
const ESTADO_CANCELADO = 'cancelado';

/**
 * **Las fichas publicadas de cada directorio de la Guía, ya proyectadas** —
 * B-831 en adelante; derivado del registro desde B-2241. Una clave por
 * directorio (`librerias`, `lugares`…), con el tipo que devuelve su lectura.
 *
 * Viven al lado de las actividades y no mezcladas con ellas, y cada directorio
 * aparte de los otros: son queries distintas sobre colecciones distintas, así
 * que el listado de librerías no puede mostrar una suscripción aunque alguien
 * se olvide de filtrar — no la recibe. Y en lugares la separación hace algo
 * más: `LugarPublico` es el **único** tipo del que una dirección puede haber
 * sido quitada por un flag, así que tenerlo aparte impide que una lista de otra
 * cosa lo reciba y lo trate como un documento crudo.
 */
export type FichasDelSitio = {
  [D in IdDirectorio]: Awaited<ReturnType<(typeof LECTURAS_DE_DIRECTORIO)[D]>>;
};

export interface ContenidoDelSitio extends FichasDelSitio {
  /** **Las publicadas, y nada más.** Es lo que alimenta todas las listas. */
  actividades: ActividadPublica[];
  /**
   * `{ slug: AAAA-MM-DD }` de `updatedAt` de las **publicadas** — B-112, el
   * `lastmod` del sitemap.
   *
   * ── Por qué viaja al lado y no adentro de `toPublic` ──────────────────────
   * Mismo patrón que `canceladasEditadasEn`, y mismo motivo: `toPublic` no
   * proyecta `updatedAt` a propósito (ver su docblock en `toPublic.ts`) porque
   * una fecha de edición publicada en la proyección general convierte cada
   * corrección de un typo en «actualizado hoy», y ese no es el único consumidor
   * de `toPublic`. El lector es el único que ve el documento crudo, así que el
   * dato viaja acá y no en `ActividadPublica`.
   *
   * ── Por qué el día y no el instante ───────────────────────────────────────
   * Misma razón que `creadoEn` (D-138): con un solo admin, el instante exacto
   * de cada edición publicado en N entradas del sitemap es su agenda de
   * trabajo, no una fecha. `AAAA-MM-DD` es toda la precisión que un `lastmod`
   * necesita (protocolo de sitemaps, W3C Datetime) y la misma con la que ya
   * sale `creadoEn`.
   *
   * A diferencia de `canceladasEditadasEn`, este mapa **sí se emite** — como
   * `<lastmod>`, nunca como un campo de `events.json` ni del detalle. Ver
   * `lib/sitemap.ts` (`lastmodDelSitemap`).
   */
  publicadasEditadasEn: Record<string, string>;
  /**
   * Las **canceladas que estuvieron publicadas** — B-110, §7.3 del diseño.
   *
   * ── Por qué es un array aparte y no un flag adentro de `actividades` ──────
   * Porque la propiedad que hay que garantizar es «una cancelada no aparece en
   * ninguna lista», y con las dos mezcladas eso pasa a depender de que **cada**
   * consumidor se acuerde de filtrar: el índice, los chips, el listado, la
   * cartelera y lo que se agregue después. Es la clase de bug que este repo ya
   * tiene nombrada (B-72, B-88): N derivaciones de la misma regla, y la que se
   * olvida publica una cancelada en el listado sin que nada falle.
   *
   * Separadas, el olvido es imposible por construcción: `indiceDelSitio`,
   * `etiquetasDelListado` y `etiquetasDelDetalle` leen `actividades` y **no
   * pueden ver** las canceladas. El único que las une es `detallesDelSitio`, y
   * solo cuando se lo piden.
   */
  canceladas: ActividadPublica[];
  /**
   * `{ slug: ISO de updatedAt }` de las canceladas — **solo para el sitemap**
   * (B-109).
   *
   * ── Por qué viaja al lado y no adentro de la proyección ───────────────────
   * Porque `updatedAt` **no se publica** y este cambio no lo cambia: `toPublic`
   * lo deja afuera a propósito (una fecha de modificación publicada convierte
   * cada corrección de un typo en «actualizado hoy») y `docs/07-seguridad.md`
   * promete que no sale a ninguna salida. Lo que el sitemap necesita es la
   * ventana de 30 días del §7.3 —«30 días desde que se canceló»—, y esa fecha no
   * es un dato del modelo: `updatedAt` es la mejor aproximación disponible y
   * B-109 ya eligió pagar su error (una edición posterior corre el reloj hacia
   * adelante, o sea que la URL se queda un poco más: el lado inofensivo).
   *
   * Es el patrón exacto con el que B-110 resolvió `cancelada`: **lo decide el
   * lector**, que es el único que ve el documento crudo, y se pasa como argumento
   * en vez de agregarle un campo a la proyección. Así el `events.json` no puede
   * publicar una fecha de modificación por accidente.
   *
   * Y lo que hace que no agrande la superficie pública es que sigue siendo un
   * **predicado**: decide si la URL entra al sitemap, y no se emite en ninguna
   * parte con esta precisión — desde B-112 sí se emite un `<lastmod>`, pero con
   * la fecha recortada al día (ver `publicadasEditadasEn` más arriba) y no con
   * el ISO completo que guarda este mapa. `lastmodDelSitemap`
   * (`lib/sitemap.ts`) es quien hace ese recorte al usarlo.
   *
   * Es un mapa por slug y no un campo del array de `canceladas` para que el tipo
   * de aquél no cambie: `ActividadPublica` es la frontera de privacidad, y meterle
   * un campo que no se publica invita a que algún consumidor lo publique.
   */
  canceladasEditadasEn: Record<string, string>;
  opciones: Partial<Record<CampoTaxonomia, ValorOpcion[]>>;
  /**
   * **Las efemérides publicadas, ya proyectadas** — B-959.
   *
   * Mismo trato que las colecciones de la Guía: su propia query, su propio
   * campo, su propia proyección. No se mezclan con nada, así que ninguna lista
   * de actividades puede recibir una efeméride — y por eso tampoco puede llegar
   * al calendario, que ni siquiera lee de acá.
   */
  efemerides: EfemeridePublica[];
}

/**
 * Las actividades publicadas, proyectadas.
 *
 * La query lleva el `where('estado','==','publicado')` porque es lo que el §3.3
 * define que entra al sitio — y no por las reglas de Firestore: el Admin SDK las
 * saltea. Vale decirlo porque la trampa 7 del §13 habla del caso contrario.
 *
 * **Esta query no se tocó al cerrar B-110, y ése es el punto.** Las canceladas
 * entran por `canceladas()`, que es una segunda query con su propio `==`: leer
 * dos estados con un `where('estado','in',[...])` habría convertido este escalar
 * en una lista, y una lista es algo a lo que alguien le agrega un elemento. Con
 * dos `==` no hay lista que crecer, y un error en la query nueva solo puede
 * producir cero páginas de canceladas — nunca una página de un borrador.
 */
const publicadas = async (): Promise<{
  actividades: ActividadPublica[];
  editadasEn: Record<string, string>;
}> => {
  const snap = await adminDb()
    .collection('actividades')
    .where('estado', '==', ESTADO_PUBLICO)
    .get();

  const proyectadas = snap.docs.map((d) => {
    const a = d.data() as Actividad;
    /*
     * B-112 — la fecha de la última edición viaja **al lado** de la proyección,
     * ya recortada al día: es el `lastmod` del sitemap y no un campo de
     * `events.json`. Ver `ContenidoDelSitio.publicadasEditadasEn`.
     */
    return { publica: toPublic(a, d.id), editadaEn: aIsoSeguro(a.updatedAt).slice(0, 10) };
  });

  return {
    actividades: proyectadas.map((p) => p.publica),
    editadasEn: Object.fromEntries(
      // Sin slug no hay URL a la que ponerle un `lastmod`, y sin fecha no hay
      // nada que declarar: en los dos casos la entrada no existe, más honesto
      // que una clave vacía.
      proyectadas.filter((p) => p.publica.slug && p.editadaEn).map((p) => [p.publica.slug, p.editadaEn]),
    ),
  };
};

/**
 * ¿Esta actividad **estuvo publicada alguna vez**? — B-110, §7.3 del diseño.
 *
 * Es la condición que separa «se canceló algo que la gente tenía anotado» de «un
 * borrador que nació y murió sin ver la luz». Sin ella, poner una actividad en
 * `cancelado` la publicaría, que es exactamente lo que el §5.3 impide: *«Una
 * actividad que nace y muere en `cancelado` no genera nada. Nunca estuvo pública
 * y publicarla ahora sería filtrar un borrador.»*
 *
 * ── La heurística que el §7.3 propone está muerta, y hay que decirlo ───────
 * El diseño propone mirar si **alguna sesión tiene `calendarEventId`**, porque el
 * sync solo crea eventos de actividades publicadas. El razonamiento es correcto y
 * el dato no sobrevive: al pasar a `cancelado`, `syncCalendar` borra los N eventos
 * y **escribe `calendarEventId: null` de vuelta en cada sesión** (`reponerIds`, y
 * es lo que B-80 arregló). O sea que para cuando el build lee el documento, la
 * prueba de que estuvo publicada la borró el propio sync. Con esa heurística sola,
 * B-110 no habría generado ni una página en producción.
 *
 * ── Lo que sí sobrevive: el historial ─────────────────────────────────────
 * `guardarVersion` (§12) guarda el documento **anterior** a cada edición de
 * contenido en `/actividades/{id}/versiones/{version}`. Cancelar es una edición de
 * contenido, así que deja una versión cuyo `documento.estado` es `'publicado'` —
 * y una actividad que nunca lo estuvo no puede tener ninguna. Es el mismo
 * razonamiento del §7.3 sobre un rastro que no se borra solo.
 *
 * Lo que se paga, dicho:
 *
 * | | |
 * |---|---|
 * | una query por cancelada | son un puñado de documentos, y solo las canceladas la pagan. Las publicadas no leen nada nuevo |
 * | la retención de D-42 | 20 versiones por actividad. Editar una **cancelada** 20 veces empuja la versión publicada afuera y la página vuelve a dar 404. Falla cerrado, que es el lado correcto del error |
 * | el campo explícito sigue faltando | `publicadaAlgunaVez: boolean` es lo correcto y es una decisión del §11.1 del diseño — queda en **B-285** |
 *
 * **No se lee un solo campo de las versiones.** El `.select()` sin argumentos
 * devuelve documentos con id y nada más, y `limit(1)` corta en el primero: la
 * pregunta es de existencia. Importa porque una versión es el documento **entero**
 * de aquel momento —`difusion`, `online.url`, uids—, y nada de eso tiene por qué
 * entrar al proceso que genera el sitio.
 */
const estuvoPublicada = async (
  ref: FirebaseFirestore.DocumentReference,
  a: Actividad,
): Promise<boolean> => {
  /*
   * B-285 — el campo, primero: cuando el trigger ya lo escribió, la pregunta se
   * contesta sin leer nada. Las dos pruebas de abajo pasan a ser el **default de
   * lectura** de los documentos anteriores al campo (D-26), y se quedan: una
   * actividad ya cancelada no la vuelve a escribir nadie, así que el campo nunca
   * le va a llegar. Sacarlas les quitaría la página a todas ellas.
   */
  if (marcadaComoPublicada(a)) return true;

  // §7.3 tal cual, primero y sin costo: si el id sobrevivió —un sync que no llegó
  // a correr, un borrado que falló— alcanza y no hace falta ir al historial.
  if ((a.sesiones ?? []).some((s) => s.calendarEventId)) return true;

  const versiones = await ref
    .collection('versiones')
    .where('documento.estado', '==', ESTADO_PUBLICO)
    .limit(1)
    .select()
    .get();
  return !versiones.empty;
};

/**
 * Las canceladas **que estuvieron publicadas**, proyectadas — B-110.
 *
 * Su propia query con su propio `==`, deliberadamente separada de `publicadas()`:
 * ver el docblock de aquélla. Lo que devuelve no entra a `actividades`, así que no
 * puede aparecer en el `events.json`, en el listado, en los chips ni en la pared.
 *
 * ── Se publica el documento de HOY, no la última versión publicada ────────
 * `estuvoPublicada` contesta «¿estuvo publicada **alguna vez**?», y la página sale
 * del documento actual. El camino `publicado → borrador → (se edita) → cancelado`
 * genera entonces HTML con ediciones que nunca pasaron por `publicado`.
 *
 * Se acepta, y por una razón concreta: **la superficie es la misma**. Lo que sale
 * pasa por `toPublic` y por `detalleDeActividad` igual que cualquier otra página,
 * así que no puede publicar un campo que la frontera no permita — el barrido de
 * centinelas corre sobre la cancelada con la misma lista de permitidos. Lo que
 * puede quedar publicado es un *texto* más nuevo que el último que se publicó, que
 * es lo que el dueño escribió y no un dato ajeno. La alternativa —reconstruir la
 * página desde la última versión publicada— publicaría datos viejos a propósito y
 * duplicaría la proyección sobre un documento de otra forma.
 */
const canceladas = async (): Promise<{
  actividades: ActividadPublica[];
  editadasEn: Record<string, string>;
}> => {
  const snap = await adminDb()
    .collection('actividades')
    .where('estado', '==', ESTADO_CANCELADO)
    .get();

  const conPagina = await Promise.all(
    snap.docs.map(async (d) => {
      const a = d.data() as Actividad;
      if (!(await estuvoPublicada(d.ref, a))) return null;
      /*
       * B-109 — la fecha de la última edición viaja **al lado** de la proyección,
       * no adentro: es el predicado de la ventana de 30 días del sitemap y no un
       * campo público. Ver `ContenidoDelSitio.canceladasEditadasEn`.
       */
      return { publica: toPublic(a, d.id), editadaEn: aIsoSeguro(a.updatedAt) };
    }),
  );

  const vivas = conPagina.filter((c): c is NonNullable<typeof c> => c !== null);
  return {
    actividades: vivas.map((c) => c.publica),
    editadasEn: Object.fromEntries(
      vivas
        // Sin slug no hay URL que poner en el sitemap, y sin fecha no hay ventana
        // que medir: en los dos casos la entrada no existe, que es más honesto que
        // una clave vacía.
        .filter((c) => c.publica.slug && c.editadaEn)
        .map((c) => [c.publica.slug, c.editadaEn]),
    ),
  };
};

/**
 * Los campos que la query de librerías pide, que son **exactamente** los que
 * `libreriaPublica()` publica (`lib/libreriaPublica.ts`).
 *
 * Vive acá y no en el módulo de la proyección porque es una decisión de la
 * **lectura**, no de la whitelist; lo que no puede es separarse de ella, y eso lo
 * ata `tests/librerias.test.ts` comparando las dos listas.
 */
const CAMPOS_DE_LA_PROYECCION = [
  // B-982 — el horario se publica, así que el build tiene que bajarlo.
  'horarios',
  'slug',
  'nombre',
  'descripcion',
  'direccion',
  // B-967 — los tres de la geografía.
  'provincia',
  'barrio',
  'ciudad',
  'geo',
  'imagenes',
  'instagram',
  'whatsapp',
  'web',
  'mail',
  'searchText',
] as const;

/**
 * **La lectura de un directorio de la Guía, una sola vez** — B-2241.
 *
 * Hasta B-2241 eran cinco funciones casi iguales —`libreriasPublicadas` y sus
 * hermanas—, cada una con su `where`, su `.select()` y su descarte del slug
 * raro copiados. Ahora las cinco son una línea que llama a ésta con su
 * colección, su lista de campos y su proyección, y **las tres garantías viven
 * acá, escritas una vez**:
 *
 * - el `where('estado','==', ESTADO_PUBLICO)` en la query: es la **primera de
 *   las nueve cosas que se rompen en silencio** (`prd/05-inventario-de-archivos.md`
 *   § 6). Sin él se publica lo pendiente, con el `contactoDeQuienCargo` de quien
 *   la cargó adentro; y filtrar **después** de leer no es lo mismo: el documento
 *   entero pasaría por la memoria del runner de CI. El estado sale de
 *   `lib/directorios.ts`, no del literal;
 * - el `.select(...campos)`, su otra mitad (D-159): el `where` decide qué
 *   documentos se leen y esto qué campos de cada uno. La lista es de cada
 *   entidad y la ata su test contra su proyección;
 * - el descarte de la ficha cuyo slug no es un slug (`esSlugDeFicha`): la
 *   colección recibe altas anónimas, y un documento raro no puede apagar el
 *   build entero ni publicar una URL que `getStaticPaths` no genera.
 *
 * **La proyección sigue siendo por entidad** (`toPublic` no genérico, § 1.2 del
 * inventario): esto lee, la whitelist de cada una decide qué sale.
 */
const fichasPublicadas = async <P extends { slug: string }>(
  coleccion: IdDirectorio,
  campos: readonly string[],
  proyectar: (documento: unknown) => P,
): Promise<P[]> => {
  const snap = await adminDb()
    .collection(coleccion)
    .where('estado', '==', ESTADO_PUBLICO_DE_FICHA)
    .select(...campos)
    .get();

  return snap.docs.map((d) => proyectar(d.data())).filter((f) => esSlugDeFicha(f.slug));
};

/**
 * **Las librerías publicadas** — B-831, y **B-903 cerrado acá**.
 *
 * ── El `where` no es un filtro de presentación ────────────────────────────
 * Es la **primera de las nueve cosas que se rompen en silencio**
 * (`prd/05-inventario-de-archivos.md` § 6): sin él se publica lo pendiente, con
 * el `contactoDeQuienCargo` de quien la cargó adentro. Y filtrar **después** de
 * leer no es lo mismo aunque el resultado se vea igual: significa que el
 * documento entero —el dato personal de un tercero incluido— pasó por el proceso
 * de build, quedó en memoria del runner de CI y pudo caer en cualquier log o
 * volcado de error del camino. El `where` es lo que hace que **no se lea**.
 *
 * `ESTADO_PUBLICO` sale de `lib/directorios.ts` y no es el literal
 * `'publicado'`: ese módulo dejó escrito que la mitad que faltaba era justo ésta
 * —«le toca a la tajada que escriba la primera lectura traer la otra mitad: que
 * la query se escriba con esta constante y un caso que lo afirme»— y
 * `tests/librerias.test.ts` lo afirma leyendo este archivo.
 *
 * **Una query y un `==`**, no un `in`: es el mismo criterio con el que B-110 dejó
 * la de las actividades intacta. Un `in` convierte el estado en una lista, y a
 * una lista alguien le agrega un elemento.
 *
 * ── Y no se baja lo que no se va a publicar: `.select()` — D-159 ─────────
 * Lo pidió el `auditor-privacidad` sobre este mismo frente, y es la mitad que le
 * faltaba al párrafo de arriba para ser cierto: el `where` decide **qué
 * documentos** se leen, y `.select()` decide **qué campos de cada uno**. Sin él,
 * el `contactoDeQuienCargo`, el motivo del rechazo y el `storagePath` de cada
 * imagen entran igual a la memoria del proceso de build —o sea al runner de CI—
 * aunque la proyección los descarte tres líneas después.
 *
 * La lista es **exactamente la de `LibreriaPublica`**, y eso lo ata
 * `tests/librerias.test.ts`: un campo nuevo en la whitelist obliga a tocar las
 * dos mitades, que es lo que impide que la proyección publique un campo que la
 * query dejó de traer (saldría vacío, en silencio).
 *
 * El precedente es D-159, que usa `.select()` sobre `/versiones` justamente para
 * no traer ningún campo.
 *
 * ── La ficha sin slug usable se descarta y no tira el build ───────────────
 * `esSlugDeFicha` (`lib/rutasPublicas.ts`) existe por esto: el slug de una ficha
 * de directorio vive en una colección cuya alta va a poder pedir cualquiera, así
 * que no hay garantía de que haya pasado por `slugDeFicha`. Tirar dejaría que un
 * solo documento raro apague el sitio entero; interpolarlo publicaría una URL que
 * `getStaticPaths` no genera. Se descarta, que es lo que ya hacen los guardados
 * del navegador con un slug que no reconocen.
 */
const libreriasPublicadas = (): Promise<LibreriaPublica[]> =>
  fichasPublicadas('librerias', CAMPOS_DE_LA_PROYECCION, (d) => libreriaPublica(d as Libreria));

/**
 * Los campos que la query de suscripciones pide, que son **exactamente** los que
 * `suscripcionPublica()` publica (`lib/suscripcionPublica.ts`).
 *
 * Mismo criterio que `CAMPOS_DE_LA_PROYECCION`: es una decisión de la **lectura**
 * y no de la whitelist, y lo que no puede es separarse de ella —
 * `tests/suscripciones.test.ts` compara las dos listas—.
 *
 * **`precio` está acá con el nombre del documento**, y ahí hay una asimetría que
 * conviene tener escrita: en la proyección `precio` es la **frase** y en el
 * documento es el mapa `{ valor, cargadoEn }`. La lista es la misma porque
 * `.select()` pide **campos del documento** y el nombre coincide; si algún día la
 * frase se llamara distinto de su campo de origen, esta lista deja de poder
 * derivarse del tipo y hay que decirlo acá.
 */
const CAMPOS_DE_LA_PROYECCION_SUSCRIPCION = [
  'slug',
  'nombre',
  'descripcion',
  'imagenes',
  'ofrecidaPor',
  'periodicidad',
  'compromisoMinimo',
  'incluye',
  'incluyeOtro',
  'envio',
  'extras',
  'extrasOtro',
  'precio',
  'alcance',
  'linkDeSuscripcion',
  'instagram',
  'whatsapp',
  'mail',
  'searchText',
] as const;

/**
 * **Las suscripciones literarias publicadas** — B-832.
 *
 * Es la misma función que `libreriasPublicadas` con otra colección, y tiene el
 * mismo docblock por detrás: el `where` es la **primera de las nueve cosas que se
 * rompen en silencio** (`prd/05-inventario-de-archivos.md` § 6) y el `.select()`
 * es su otra mitad (D-159) — aquél decide qué documentos se leen, éste qué campos
 * de cada uno. Sin el segundo, el `contactoDeQuienCargo` de quien pidió el alta y
 * el motivo del rechazo entran igual a la memoria del runner de CI aunque la
 * proyección los descarte tres líneas después.
 *
 * `ESTADO_PUBLICO` sale de `lib/directorios.ts` y no del literal `'publicado'`:
 * es la misma constante que usa la lectura de librerías, y
 * `tests/suscripciones.test.ts` lo afirma leyendo este archivo.
 *
 * El descarte del slug raro (`esSlugDeFicha`) también: la colección va a poder
 * recibir altas de cualquiera, así que no hay garantía de que el slug haya pasado
 * por `slugDeFicha`, y un solo documento raro no puede apagar el build entero.
 */
const suscripcionesPublicadas = (): Promise<SuscripcionPublica[]> =>
  fichasPublicadas('suscripciones', CAMPOS_DE_LA_PROYECCION_SUSCRIPCION, (d) => suscripcionPublica(d as SuscripcionLiteraria));

/**
 * Los campos que la query de lugares pide.
 *
 * ⚠️ **Y acá la lista NO es «las claves de la proyección», que es lo que sí pasa
 * en las otras dos colecciones.** `LugarPublico` tiene dos claves que **no son
 * campos del documento**:
 *
 * - `donde`, que en el documento son cinco (`direccion`, `barrio`, `ciudad`,
 *   `geo` y `direccionPublica`) — están juntas en la proyección justamente
 *   porque el flag decide sobre las dos primeras (§ 6 del PRD 4);
 * - `costo`, que es **derivado** de `condicion` (`claseDeCosto`);
 * - `searchText`, que **también se deriva** —de siete campos que sí están— y por
 *   eso el documento **no se lee**: el del documento lo escribe el cliente, y
 *   copiarlo sería la puerta por la que la dirección se publicaría esquivando el
 *   flag (§ 6, el hallazgo del `auditor-privacidad`). Ver `searchTextDeLugar`.
 *
 * Con un `.select()` copiado de las claves de la proyección, el build pediría los
 * campos `donde` y `costo` —que no existen— y **no pediría la dirección ni el
 * flag**: la ficha saldría sin dirección para todos. La correspondencia está
 * declarada en `tests/lugares.test.ts` y comparada campo por campo, que es la
 * única forma de que esta asimetría no se convierta en un olvido.
 *
 * Lo que no cambia es el motivo del `.select()` (D-159): lo que no se pide no
 * entra a la memoria del runner de CI, y en esta colección eso incluye el
 * `contactoDeQuienCargo` y el motivo del rechazo.
 */
const CAMPOS_DE_LA_PROYECCION_LUGAR = [
  // B-982 — el horario se publica, así que el build tiene que bajarlo.
  'horarios',
  'slug',
  'nombre',
  'descripcion',
  'imagenes',
  'tipo',
  'direccion',
  // B-967 — los tres de la geografía. **Sin `provincia` acá**, `lugarPublico`
  // recibe el documento sin el campo, `provinciaDeSede` cae a su default y todo
  // lugar de afuera de CABA publica la provincia vacía: el dato que B-967 vino a
  // agregar, perdido en silencio. Lo cobró el `auditor-privacidad`.
  'provincia',
  'barrio',
  'ciudad',
  'geo',
  'direccionPublica',
  'capacidad',
  'capacidadNotas',
  'incluye',
  'incluyeOtro',
  'condicion',
  'precio',
  'condicionNotas',
  'instagram',
  'whatsapp',
  'mail',
  'web',
] as const;

/**
 * **Los lugares para eventos publicados** — B-833.
 *
 * La misma función que `libreriasPublicadas` y `suscripcionesPublicadas` con
 * otra colección, y con el mismo docblock detrás: el `where` es la **primera de
 * las nueve cosas que se rompen en silencio** y el `.select()` es su otra mitad
 * (D-159).
 *
 * `ESTADO_PUBLICO` sale de `lib/directorios.ts` y no del literal `'publicado'`;
 * `tests/lugares.test.ts` lo afirma leyendo este archivo. Y el descarte del slug
 * raro (`esSlugDeFicha`) también: la colección va a poder recibir altas de
 * cualquiera, así que no hay garantía de que el slug haya pasado por
 * `slugDeFicha`, y un solo documento raro no puede apagar el build entero.
 */
const lugaresPublicados = (): Promise<LugarPublico[]> =>
  fichasPublicadas('lugares', CAMPOS_DE_LA_PROYECCION_LUGAR, (d) => lugarPublico(d as Lugar));

/** Los cinco documentos de `/opciones/*`, en una sola ida (§4.1). */
/**
 * Los campos que la query de bibliotecas pide, que son **exactamente** los que
 * `bibliotecaPublica()` publica (`lib/bibliotecaPublica.ts`).
 *
 * Mismo criterio que `CAMPOS_DE_LA_PROYECCION`: es una decisión de la **lectura**
 * y no de la whitelist, y lo que no puede es separarse de ella —
 * `tests/bibliotecas.test.ts` compara las dos listas—.
 *
 * ⚠️ **Dos asimetrías con las claves de la proyección, y las dos son a
 * propósito**, igual que las de lugares:
 *
 * - **`asociarse` está con el nombre del documento.** En la proyección
 *   `asociarse.costo` es la **frase** («$3.000 por año · cargado el …») y en el
 *   documento es el mapa `{ valor, cargadoEn }`. La lista sirve igual porque
 *   `.select()` pide **campos del documento** y el nombre del campo de primer
 *   nivel coincide.
 * - **`searchText` NO se pide**, y ésa es la que importa: el del documento lo
 *   escribe el cliente —y este cliente puede ser un anónimo—, así que la
 *   proyección lo **deriva** de los valores ya proyectados en vez de copiarlo
 *   (ver `searchTextDeBiblioteca`). Pedirlo sería traer a la memoria del runner
 *   de CI un campo que no se usa.
 *
 * Lo que no cambia es el motivo del `.select()` (D-159): lo que no se pide no
 * entra a la memoria del proceso de build, y en esta colección eso incluye el
 * `contactoDeQuienCargo` y el motivo del rechazo.
 */
const CAMPOS_DE_LA_PROYECCION_BIBLIOTECA = [
  'slug',
  'nombre',
  'descripcion',
  'tipo',
  'direccion',
  'horarios',
  'horarioDeSala',
  'asociarse',
  'catalogo',
  'provincia',
  'barrio',
  'ciudad',
  'geo',
  'imagenes',
  'instagram',
  'whatsapp',
  'web',
  'mail',
] as const;

/**
 * **Las bibliotecas publicadas** — B-960.
 *
 * La misma función que `libreriasPublicadas` con otra colección, y con el mismo
 * docblock detrás: el `where` es la **primera de las nueve cosas que se rompen
 * en silencio** —sin él se publica lo pendiente, con el `contactoDeQuienCargo`
 * de quien la cargó adentro— y el `.select()` es su otra mitad (D-159).
 *
 * `ESTADO_PUBLICO` sale de `lib/directorios.ts` y no del literal `'publicado'`;
 * `tests/bibliotecas.test.ts` lo afirma leyendo este archivo. Y el descarte del
 * slug raro (`esSlugDeFicha`) también: la colección recibe altas anónimas, así
 * que no hay garantía de que el slug haya pasado por `slugDeFicha`, y un solo
 * documento raro no puede apagar el build entero.
 */
const bibliotecasPublicadas = (): Promise<BibliotecaPublica[]> =>
  fichasPublicadas('bibliotecas', CAMPOS_DE_LA_PROYECCION_BIBLIOTECA, (d) => bibliotecaPublica(d as Biblioteca));

/**
 * B-2229 — los campos que la proyección de un emprendimiento lee, y ninguno más:
 * `contactoDeQuienCargo` no viaja ni hasta el build.
 */
const CAMPOS_DE_LA_PROYECCION_EMPRENDIMIENTO = [
  'slug',
  'nombre',
  'descripcion',
  'rubros',
  'rubrosOtro',
  'direccion',
  'horarios',
  'provincia',
  'barrio',
  'ciudad',
  'geo',
  'imagenes',
  'instagram',
  'whatsapp',
  'web',
  'mail',
  'searchText',
] as const;

const emprendimientosPublicados = (): Promise<EmprendimientoPublico[]> =>
  fichasPublicadas('emprendimientos', CAMPOS_DE_LA_PROYECCION_EMPRENDIMIENTO, (d) => emprendimientoPublico(d as Emprendimiento));

/**
 * B-2230 — los campos que la proyección de una feria lee. `puestos` va entero
 * (los campos de cada puesto los elige `puestoPublico`, uno por uno): el
 * WhatsApp de un puesto sin la casilla marcada llega al proceso de build y no
 * sale de ahí. `.select()` no puede elegir subcampos de una lista.
 */
const CAMPOS_DE_LA_PROYECCION_FERIA = [
  'slug',
  'nombre',
  'descripcion',
  'direccion',
  'provincia',
  'barrio',
  'ciudad',
  'geo',
  'dias',
  'horario',
  'puestos',
  'imagenes',
] as const;

const feriasPublicadas = (): Promise<FeriaPublica[]> =>
  fichasPublicadas('ferias', CAMPOS_DE_LA_PROYECCION_FERIA, (d) => feriaPublica(d as Feria));

/**
 * **Las efemérides publicadas** — B-959.
 *
 * El `where` es el mismo de siempre —la primera de las nueve cosas que se
 * rompen en silencio: sin él se publica un borrador— y la constante sale del
 * modelo, no del literal. El `.select()` es su otra mitad (D-159): los uids de
 * `createdBy`/`updatedBy` no entran ni a la memoria del runner de CI.
 *
 * El descarte de lo que no se puede publicar (un slug raro, un día fuera de
 * rango escrito a mano en la consola) lo hace `efemeridePublica`, que devuelve
 * `null` en vez de tirar: un documento raro no apaga el build. Y un slug
 * repetido se resuelve acá, una vez, con `sinSlugsRepetidos`: así el índice, el
 * listado y las páginas no pueden discrepar sobre cuál quedó.
 */
const efemeridesPublicadas = async (): Promise<EfemeridePublica[]> => {
  const snap = await adminDb()
    .collection('efemerides')
    .where('estado', '==', ESTADO_PUBLICO_EFEMERIDE)
    .select(...CAMPOS_DE_LA_PROYECCION_EFEMERIDE)
    .get();

  return sinSlugsRepetidos(
    snap.docs
      .map((d) => efemeridePublica(d.data() as Efemeride))
      .filter((e): e is EfemeridePublica => e !== null),
  );
};

const opcionesDeTaxonomia = async (): Promise<Partial<Record<CampoTaxonomia, ValorOpcion[]>>> => {
  const refs = CAMPOS_TAXONOMIA.map((c) => adminDb().doc(`opciones/${c}`));
  const snaps = await adminDb().getAll(...refs);
  const porCampo: Partial<Record<CampoTaxonomia, ValorOpcion[]>> = {};
  snaps.forEach((snap, i) => {
    porCampo[CAMPOS_TAXONOMIA[i]!] = (snap.data()?.valores ?? []) as ValorOpcion[];
  });
  return porCampo;
};

/**
 * **La lectura de cada directorio, por id** — B-2241. `leer()` las recorre en
 * paralelo en vez de nombrarlas una por una; el `satisfies` hace que un
 * directorio del registro sin su lectura no compile.
 */
const LECTURAS_DE_DIRECTORIO = {
  librerias: libreriasPublicadas,
  suscripciones: suscripcionesPublicadas,
  lugares: lugaresPublicados,
  bibliotecas: bibliotecasPublicadas,
  emprendimientos: emprendimientosPublicados,
  ferias: feriasPublicadas,
} satisfies Record<IdDirectorio, () => Promise<readonly { slug: string }[]>>;

const leerDirectorios = async (): Promise<FichasDelSitio> => {
  const fichas = Object.fromEntries(
    await Promise.all(
      IDS_DE_DIRECTORIO.map(async (id) => [id, await LECTURAS_DE_DIRECTORIO[id]()] as const),
    ),
  ) as FichasDelSitio;
  /*
   * B-2230 — un puesto de feria enlaza a su ficha **solo si está publicada**:
   * se resuelve acá, una vez, contra las mismas listas que generan las páginas,
   * así el índice, el listado y la ficha de la feria dicen lo mismo.
   */
  const publicadas = {
    librerias: new Set(fichas.librerias.map((l) => l.slug)),
    emprendimientos: new Set(fichas.emprendimientos.map((e) => e.slug)),
  };
  return { ...fichas, ferias: fichas.ferias.map((f) => conFichasPublicadas(f, publicadas)) };
};

const leer = async (): Promise<ContenidoDelSitio> => {
  if (hayCredenciales()) {
    const [publicadasConPagina, canceladasConPagina, opciones, fichas, efemerides] =
      await Promise.all([
        publicadas(),
        canceladas(),
        opcionesDeTaxonomia(),
        leerDirectorios(),
        efemeridesPublicadas(),
      ]);
    return {
      actividades: publicadasConPagina.actividades,
      publicadasEditadasEn: publicadasConPagina.editadasEn,
      canceladas: canceladasConPagina.actividades,
      canceladasEditadasEn: canceladasConPagina.editadasEn,
      opciones,
      ...fichas,
      efemerides,
    };
  }

  /*
   * En CI un build sin credenciales tiene que **fallar**, y esa es la mitad
   * importante: leer cero actividades no falla solo, produce un sitio vacío, y el
   * deploy lo publica **encima del que sí tenía datos**. Sin error, sin log, con
   * el workflow en verde — y borrar el sitio de Google se recupera en semanas, no
   * en un rebuild. Es la familia del `EXIGIR_EMULADOR=1`: «verde» no puede
   * significar a la vez «los datos están» y «no había datos».
   */
  if (process.env.CI) {
    throw new Error(
      'Build sin credenciales en CI: un sitio vacío se publicaría encima del que ' +
        'tiene datos (B-189, D-123). Falta el secret FIREBASE_SERVICE_ACCOUNT.',
    );
  }

  // En local sigue con lista vacía y un aviso, para poder trabajar el CSS sin
  // levantar los emuladores. El camino recomendado del §10 igual es el emulador.
  console.warn(
    '[sitio] build sin credenciales: 0 actividades. ' +
      'Levantá el emulador (npm run emu) para ver datos.',
  );
  return {
    actividades: [],
    publicadasEditadasEn: {},
    canceladas: [],
    canceladasEditadasEn: {},
    opciones: {},
    ...(Object.fromEntries(IDS_DE_DIRECTORIO.map((id) => [id, []])) as unknown as FichasDelSitio),
    efemerides: [],
  };
};

let cache: Promise<ContenidoDelSitio> | null = null;

/**
 * **La audiencia del último mes cerrado**, para `/anunciar` — roadmap 3.3, B-771.
 *
 * La escribe `traerAnaliticaDelSitio` en `sistema/audiencia-del-mes`, un documento
 * aparte de la analítica del panel justamente porque esto va a una página pública.
 * Se **proyecta** igual: solo `mes`, `personas` y `vistas`, validados — si mañana
 * alguien le agrega un campo al documento, no sale solo.
 *
 * `null` sin credenciales, sin documento o con algo que no cierra: la página no
 * dice ningún número, que es lo que decía antes de que hubiera datos. Memoizada
 * como el resto: una lectura por build.
 */
export interface AudienciaDelMes {
  /** `AAAA-MM`. */
  mes: string;
  personas: number;
  vistas: number;
}

export const audienciaProyectada = (d: unknown): AudienciaDelMes | null => {
  const a = d as Partial<AudienciaDelMes> | null | undefined;
  if (!a || typeof a.mes !== 'string' || !/^\d{4}-\d{2}$/.test(a.mes)) return null;
  const personas = Number(a.personas);
  const vistas = Number(a.vistas);
  if (!Number.isInteger(personas) || personas <= 0 || !Number.isInteger(vistas) || vistas < 0) return null;
  return { mes: a.mes, personas, vistas };
};

let cacheAudiencia: Promise<AudienciaDelMes | null> | null = null;

export const audienciaDelSitio = (): Promise<AudienciaDelMes | null> =>
  (cacheAudiencia ??= hayCredenciales()
    ? adminDb()
        .doc('sistema/audiencia-del-mes')
        .get()
        .then((s) => audienciaProyectada(s.data()))
    : Promise.resolve(null));

/**
 * **`/vidriera.json`: los banners que pueden salir** — B-2231, D-1279.
 *
 * Una lectura aparte del contenido, como la audiencia: no la necesita ninguna
 * otra página y así `ContenidoDelSitio` no cambia de forma. Pide **solo las
 * activas** y **solo tres campos** (`CAMPOS_DE_LA_VIDRIERA`, el `.select()` de
 * D-159): ni el anunciante, ni el valor, ni los uids entran a la memoria del
 * runner. La proyección (`construirVidriera`) es la whitelist; el reloj es el del
 * build, el mismo de todo el sitio.
 *
 * Sin credenciales, vacía: el sitio sale sin banners y la home con la pieza
 * propia, que es lo que tiene que pasar si no hay campañas.
 */
let cacheVidriera: Promise<Vidriera> | null = null;

export const vidrieraDelSitio = (): Promise<Vidriera> =>
  (cacheVidriera ??= (async () => {
    const ahora = relojDelBuild(undefined, INFO_VERSION.generadoEn);
    if (!hayCredenciales()) return construirVidriera([], ahora);
    const snap = await adminDb()
      .collection('campanas')
      .where('estado', '==', 'activa')
      .select(...CAMPOS_DE_LA_VIDRIERA)
      .get();
    return construirVidriera(
      snap.docs.map((d) => d.data() as Pick<Campana, 'slug' | 'estado' | 'creatividades'>),
      ahora,
    );
  })());

/**
 * ¿Una ranura de hub tiene con qué llenarse? Si no hay ningún banner —vigente o
 * programado— para ese lugar y ese recorte, la página **no reserva el lugar**: el
 * hub vacío colapsa en el HTML y no en el navegador, sin salto.
 */
export const hayVidrieraPara = async (slot: IdDeSlot, recorte: RecorteDePagina): Promise<boolean> =>
  (await vidrieraDelSitio()).banners.some(
    (b) =>
      b.slots.includes(slot) &&
      (!recorte ||
        b.segmento[recorte.eje].length === 0 ||
        b.segmento[recorte.eje].includes(recorte.slug)),
  );

/** El contenido del sitio, leído una sola vez por build. */
export const contenidoDelSitio = (): Promise<ContenidoDelSitio> => {
  if (!cache) {
    cache = leer();
    // Un fallo no se cachea: si no, el segundo consumidor recibe el error del
    // primero incluso cuando el entorno cambió.
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
};

/** Para los tests, que cambian el entorno entre dos lecturas. */
export const olvidarContenido = (): void => {
  cache = null;
};

/**
 * Los paths de `miniaturas/` que existen de verdad en Storage — D-210
 * (B-320/B-321).
 *
 * ── Por qué existe ─────────────────────────────────────────────────────────
 * `urlDeMiniatura` (`src/lib/imagenes.ts`) deriva la URL de una miniatura **a
 * ciegas**, sin saber si el objeto está. Servirla como candidato de `srcset`
 * sin confirmar **rompe** la imagen si no existe —no degrada al original, que
 * es lo que la primera versión de B-320/B-321 daba por sentado y era falso—.
 * Esta es la confirmación: **una sola lectura de Storage por build**, igual
 * patrón que `contenidoDelSitio()` para Firestore, así que ningún consumidor
 * paga un pedido de red por imagen (lo que DEC-7d prohíbe) y no hace falta que
 * la Function escriba nada en el documento (lo que B-220 evitó a propósito).
 *
 * **Cuál es hoy la ventana de rotura, dicho con precisión.** `optimizarImagen`
 * está desplegada y el barrido corrió sobre el bucket entero el 2026-09-03
 * (`docs/08-operacion.md` § «Estado: desplegada y barrida»), así que lo que
 * está subido **sí** tiene miniatura: el `srcset` a ciegas ya no rompe *todo*.
 * Lo que queda abierto son los segundos entre que el panel sube el objeto y el
 * trigger termina —y cualquier corrida que falle o se saltee—, que es una
 * ventana chica pero permanente: cada imagen nueva la atraviesa. Un build que
 * caiga adentro publicaría ese afiche roto hasta el rebuild siguiente. Por eso
 * la confirmación no es «hasta que se despliegue la Function»: es el contrato
 * del campo.
 *
 * ── Por qué nunca tira, a diferencia de `contenidoDelSitio()` ──────────────
 * Un sitio sin actividades es un incidente (B-189): se publicaría vacío encima
 * de uno con datos. Un build sin `srcset` en la cartelera y la portada **no
 * es un incidente**: es exactamente el estado en el que estuvo el sitio hasta
 * B-320 — se sirve el original, que es más pesado y correcto. Así que
 * cualquier falla acá —sin credenciales, sin permiso de listado, el emulador
 * de Storage abajo— se degrada a «no hay miniaturas confirmadas» y se avisa
 * por `console.warn`, nunca se propaga.
 *
 * ── El bypass de `storage.rules`, y por qué no hace falta un paso de IAM ───
 * `adminBucket()` usa el Admin SDK: lo autoriza el IAM de la service account
 * del build, no `allow list: if esAdmin()` de `storage.rules` —esas reglas son
 * para el SDK de cliente—. Es el mismo bypass que `adminDb()` ya hace para
 * Firestore. Y el permiso **ya está**: `deploy-ci@` tiene
 * `roles/firebase.developAdmin` (`docs/02-infraestructura.md` § «Roles de
 * `deploy-ci@`»), que incluye `storage.objects.list`; verificado contra el
 * proyecto el 2026-09-03. No hay nada que otorgar antes de mergear esto.
 *
 * ── El emulador, y por qué la ausencia de su variable corta la lectura ─────
 * `hayCredenciales()` dice que sí con solo `FIRESTORE_EMULATOR_HOST`, pero el
 * cliente de `@google-cloud/storage` no mira esa variable: mira la suya. Un
 * build local contra el emulador, en una máquina con credenciales de GCP,
 * listaría **producción** y confirmaría paths de un bucket que no es el que el
 * build está leyendo. Se corta explícito, con aviso — es el mismo modo de
 * falla que D-210 encontró en `vitest.config.ts`.
 */
const leerMiniaturas = async (): Promise<ReadonlySet<string>> => {
  if (!hayCredenciales()) return new Set();
  if (process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
    console.warn(
      '[sitio] build contra el emulador de Firestore sin FIREBASE_STORAGE_EMULATOR_HOST: ' +
        'no se lista miniaturas/ (listaría el bucket de producción). Se sirve sin srcset.',
    );
    return new Set();
  }
  try {
    const [objetos] = await adminBucket().getFiles({ prefix: PREFIJO_MINIATURAS });
    return new Set(objetos.map((o) => o.name));
  } catch (e) {
    console.warn(
      '[sitio] no se pudo listar miniaturas/ en Storage: se sirve sin srcset ' +
        `de miniatura hasta que se confirme. ${String(e)}`,
    );
    return new Set();
  }
};

let cacheMiniaturas: Promise<ReadonlySet<string>> | null = null;

/** Las miniaturas confirmadas, leídas una sola vez por build. */
export const miniaturasConocidas = (): Promise<ReadonlySet<string>> => {
  if (!cacheMiniaturas) cacheMiniaturas = leerMiniaturas();
  return cacheMiniaturas;
};

/** Para los tests, que cambian el entorno entre dos lecturas. */
export const olvidarMiniaturas = (): void => {
  cacheMiniaturas = null;
};

/*
 * B-2214 — memoizado de verdad. Los comentarios de más de quince consumidores ya
 * decían «el `indiceDelSitio()` memoizado», y no lo estaba: cada uno rearmaba el
 * índice entero (519 actividades, con un `find` de organizador por cada una). Se
 * ata a la promesa del contenido y no a un flag propio, así `olvidarContenido()`
 * —lo que usan los tests al cambiar el entorno— también lo invalida.
 */
let indiceMemo: { de: Promise<ContenidoDelSitio>; indice: Promise<Indice> } | null = null;

/** El `events.json` completo (§4.4: las opciones viajan adentro). */
export const indiceDelSitio = (): Promise<Indice> => {
  const contenido = contenidoDelSitio();
  if (indiceMemo?.de === contenido) return indiceMemo.indice;
  const indice = contenido.then(({ actividades, opciones }) =>
    construirIndice({
      actividades,
      opciones,
      version: INFO_VERSION.version,
      generadoEn: INFO_VERSION.generadoEn,
    }),
  );
  indiceMemo = { de: contenido, indice };
  return indice;
};

/**
 * **El reloj del build, uno solo** — B-1850.
 *
 * Todas las salidas que deciden algo por fecha —qué ya pasó, qué mes tiene
 * página, qué hub se ofrece— lo deciden con **este** instante, que es el
 * `generadoEn` del índice. Hasta B-1850 la página de detalle y la cartelera usaban
 * `new Date()` y los hubs, los meses, `/pasadas` y el sitemap el `generadoEn`: son
 * dos relojes separados por lo que tarda el build, y en el borde el detalle podía
 * decidir que un hub ya no se ofrece mientras la página de ese hub se emitía
 * indexable (o al revés). La ventana era de segundos y se veía una vez cada tanto,
 * o sea nunca en un test.
 *
 * Tres casos, en orden:
 *
 * 1. **`ahora` es un `Date`**: gana, porque es lo que un test o un llamador
 *    pasan a propósito. Si no lo es —el `{ paginate, rss }` que Astro le pasa a un
 *    `getStaticPaths` aliasado (B-237)— se ignora.
 * 2. **El `generadoEn` del índice**, parseado con `instanteDeIso` y no con un
 *    `new Date()` pelado: con un string ilegible, eso da `Invalid Date` y el primer
 *    `Intl` que lo toque tira `RangeError` y tumba el build. Es B-602, que se
 *    arregló en la home con este mismo parser y seguía abierto en cuatro `caminos*`.
 * 3. **El respaldo**, un `new Date()` que se toma **una vez por build** y se
 *    reusa: si el `generadoEn` no sirve, todas las salidas siguen contestando con
 *    el mismo instante, que es lo que esta función existe para garantizar.
 */
let respaldoDelReloj: Date | null = null;

export const relojDelBuild = (ahora: unknown, generadoEn: string): Date => {
  if (ahora instanceof Date) return ahora;
  const delIndice = instanteDeIso(generadoEn);
  if (delIndice) return delIndice;
  respaldoDelReloj ??= new Date();
  return respaldoDelReloj;
};

/** Para los tests, que prueban el respaldo con dos relojes distintos. */
export const olvidarRespaldoDelReloj = (): void => {
  respaldoDelReloj = null;
};

/**
 * `{ campo: { slug: etiqueta } }` para el **listado** — las mismas etiquetas que
 * tiene la island.
 *
 * Sale del índice y no de una segunda lectura, o sea de las opciones **ya
 * filtradas por aprobación** (§4.3: el sitio no publica vocabulario sin
 * validar). Eso es lo correcto acá por un motivo puntual: el HTML de la home lo
 * imprime el build y lo re-renderiza la island con el mapa del `events.json`, así
 * que si los dos mapas no fueran el mismo, una tarjeta cambiaría de texto al
 * hidratar.
 */
export const etiquetasDelListado = async (): Promise<MapaDeEtiquetas> =>
  mapaDeEtiquetas((await indiceDelSitio()).opciones);

/**
 * `{ slug de tipo: matiz elegido }` — **uno solo para todo el build** (D-153).
 *
 * Lo usan la home y la página de detalle, y por eso está acá y no derivado en
 * cada una: el color de la categoría tiene que ser **el mismo** en la cajita que
 * abre la fila y en la cabecera del detalle, que es literalmente el arreglo de
 * B-273. Dos llamadas sueltas a `tonosDeTipo` sobre dos listas distintas serían
 * la clase de B-88 con las dos mitades a la vista.
 *
 * Sale del **índice**, o sea de las opciones ya filtradas por aprobación, y no de
 * `contenidoDelSitio()` crudo. Es la asimetría opuesta a la de
 * `etiquetasDelDetalle`, y a propósito: la **etiqueta** se resuelve sin filtrar
 * porque una actividad puede tener guardada una opción pendiente y su nombre hay
 * que mostrarlo (D-30), pero el **color** tiene que coincidir con el del listado,
 * que solo puede usar la lista filtrada —es la que viaja en el `events.json` y la
 * que la island vuelve a leer al hidratar—. Con la lista sin filtrar, un tipo
 * pendiente de aprobar pintaría un color en el listado y otro en el detalle:
 * exactamente el salto que este cambio saca.
 */
export const tonosDelSitio = async (): Promise<TonosDeTipo> =>
  tonosDeTipo((await indiceDelSitio()).opciones);

/**
 * `{ campo: { slug: etiqueta } }` para la **página de detalle** — sin filtrar.
 *
 * ── Por qué son dos mapas y no uno (D-30) ─────────────────────────────────
 * Lo encontró el `auditor-privacidad`: al derivar las etiquetas del índice, la
 * página de detalle resolvía con la lista **filtrada**, y eso invierte en
 * silencio una regla escrita en dos lugares —el docblock de `etiquetaDe` y
 * `docs/07-seguridad.md`—: *se filtra lo **elegible**, nunca la lista con la que
 * se **resuelve** un slug a su etiqueta*.
 *
 * El caso concreto que D-30 nombra: una actividad publicada puede tener guardada
 * legítimamente una opción todavía pendiente de aprobar (§4.3). Con el mapa
 * filtrado, su página muestra `desSlug` —«Con Beca Parcial»— en lugar de «Con
 * beca parcial», que es exactamente el síntoma que D-30 existe para evitar y que
 * el evento de Calendar **no** tiene, porque `cargarLabels` lee `/opciones/*`
 * entero.
 *
 * La asimetría con `etiquetasDelListado` es la decisión, y las dos mitades tienen
 * su motivo:
 *
 * | | Qué lista usa | Por qué |
 * |---|---|---|
 * | los **chips** del filtro y las tarjetas | filtrada | §4.3 — ofrecer un chip es publicar vocabulario sin validar; y el mapa tiene que ser idéntico al de la island para que la tarjeta no cambie al hidratar |
 * | la **página de detalle** | sin filtrar | D-30 — resolver no es ofrecer, y acá se resuelve un slug que la actividad ya tiene guardado. Es lo mismo que hace el evento de Calendar |
 *
 * No publica vocabulario de más: la página muestra **la etiqueta del slug que esa
 * actividad usa**, no una lista de opciones elegibles. Lo único que sale es un
 * texto que el evento público de esa misma actividad ya publica.
 */
export const etiquetasDelDetalle = async (): Promise<MapaDeEtiquetas> => {
  const { opciones } = await contenidoDelSitio();
  return mapaDeEtiquetas(
    Object.fromEntries(
      Object.entries(opciones).map(([campo, valores]) => [
        campo,
        (valores ?? []).map((v) => ({ slug: v.slug, label: v.label })),
      ]),
    ),
  );
};

// ─────────────────────────────────────────────────────────────────
// Las efemérides — B-959
// ─────────────────────────────────────────────────────────────────

/**
 * `/efemerides.json` — todas las publicadas, en el orden del año, con lo mínimo
 * para que el navegador elija **la de hoy** (§2.5). Cero lecturas nuevas: sale
 * del mismo `contenidoDelSitio()` memoizado.
 */
export const indiceDeEfemerides = async (): Promise<IndiceDeEfemerides> => {
  const { efemerides } = await contenidoDelSitio();
  return construirIndiceDeEfemerides(efemerides);
};

/**
 * Las efemérides publicadas ya proyectadas, para `/efemerides/` — el view-model
 * de la plantilla (D-140): recibe `EfemeridePublica`, nunca el documento.
 */
export const efemeridesDelSitio = async (): Promise<EfemeridePublica[]> =>
  (await contenidoDelSitio()).efemerides;

/**
 * Los `getStaticPaths` de `/efemerides/[slug]`. Los slugs ya vienen sin
 * repetir desde la lectura (`sinSlugsRepetidos`), así que hay una página por
 * efeméride y ninguna se pisa.
 */
export const caminosDeEfemeride = async (): Promise<
  { params: { slug: string }; props: { efemeride: EfemeridePublica; todas: EfemeridePublica[] } }[]
> => {
  const todas = await efemeridesDelSitio();
  return todas.map((efemeride) => ({ params: { slug: efemeride.slug }, props: { efemeride, todas } }));
};

/**
 * Los caminos de `/actividad/[slug]`, uno por actividad publicada.
 *
 * Vive acá y no adentro del `.astro` por una razón concreta: **un `.astro` no se
 * puede importar desde vitest**, así que un `getStaticPaths` escrito en la
 * plantilla es código sin ninguna forma de probarse. Acá lo cubre
 * `tests/sitio-publico.integracion.test.ts` contra el emulador, con el mismo par
 * publicada/borrador que ya usa el endpoint del índice: sin eso, borrar el
 * `where` generaría una página de detalle por cada borrador y la suite seguiría
 * en verde.
 *
 * `props` lleva **solo el view-model** (D-140): la plantilla no recibe la
 * actividad, así que no puede publicar nada que esta proyección no haya decidido.
 *
 * ── `ahora` es tolerante, y eso NO es paranoia (B-237) ────────────────────
 * La plantilla la envuelve (`getStaticPaths = () => caminosDeDetalle()`) en vez
 * de aliasarla, porque **Astro llama a `getStaticPaths` con un argumento
 * propio** —`{ paginate, rss }`— y con el alias ese objeto caía en este
 * parámetro, pisaba el default y el build moría con `ahora.getTime is not a
 * function`.
 *
 * No lo vio ningún test: los tests la llaman bien. Lo encontró el build de
 * verdad (`scripts/build-contra-emulador.mjs`), que es el §"Verificar contra el
 * sistema real" en acción. La guarda de acá es la segunda mitad: si mañana
 * alguien vuelve al alias —que es lo que uno escribe— el sitio se construye
 * igual, con el reloj del build, que es lo correcto.
 *
 * ── Y el reloj es el del índice, no `new Date()` (B-1850) ──────────────────
 * `yaPaso`, `mesesConPagina` y `tiposOfrecidos` se deciden con `relojDelBuild`,
 * el mismo instante con el que `caminosDeTipo` y `caminosDeMes` deciden si su
 * página está vacía. Con `new Date()`, en el borde, «Más talleres» o «Más en
 * septiembre» apuntaban a un hub o un mes que su propia página había decidido
 * con otro reloj.
 */
const detallesDelSitio = async (
  instante: Date,
  /**
   * ¿Se incluyen las canceladas? — B-110.
   *
   * **El default es `false`, y eso es la decisión.** Una cancelada existe solo
   * para quien tiene el link: no entra a ninguna lista (§7.3). Con el default al
   * revés, cada consumidor nuevo de esta función heredaría las canceladas sin
   * enterarse, que es exactamente cómo la pared de `/cartelera` terminaría
   * mostrando el afiche de algo que no se hace.
   *
   * Solo `caminosDeDetalle` lo pide, y lo pide escrito.
   */
  conCanceladas = false,
): Promise<DetallePublico[]> => {
  const { actividades, canceladas: conFranja } = await contenidoDelSitio();
  // Sin filtrar por aprobación: acá se **resuelve** el slug que la actividad ya
  // tiene guardado, no se ofrece un chip. Ver `etiquetasDelDetalle` (D-30).
  const etiquetas = await etiquetasDelDetalle();
  // El color sí sale de la lista filtrada, que es la del listado. Ver
  // `tonosDelSitio`: la etiqueta y el color no se resuelven con la misma lista, y
  // cada mitad tiene su motivo.
  const tonos = await tonosDelSitio();

  /*
   * **Qué páginas de mes existen, para el enlace «Más en septiembre»** — B-331,
   * cierra B-280.
   *
   * Se calcula **una vez para todo el build** y no por página: `mesesEnlazables`
   * recorre el índice entero, y hacerlo por actividad serían N recorridas para
   * obtener siempre la misma respuesta. Es la misma forma que `tonos` y
   * `etiquetas`, que ya viven acá por lo mismo.
   *
   * Y sale del **mismo** `indiceDelSitio()` memoizado que la home, el
   * `events.json`, las páginas de mes, el sitemap y `/pasadas`: cero lecturas
   * nuevas de Firestore (§2.4, §3 del diseño).
   */
  const indice = await indiceDelSitio();
  const mesesConPagina = Object.fromEntries(
    mesesEnlazables(indice.actividades, instante).map((m) => [m.clave, m.nombre]),
  );

  /*
   * **Qué tipos tienen hub, para el `BreadcrumbList`** — B-107.
   *
   * Mismo motivo que `mesesConPagina`: solo `hubsPublicos.ts` sabe si **alguna**
   * actividad publicada de un tipo entró al índice alguna vez, y esta función
   * recorre actividad por actividad, no puede preguntárselo a cada una. Una
   * cancelada no entra al índice (D-159), así que sin esto su miga de pan podría
   * apuntar a un `/tipo/{slug}` que no se generó.
   */
  const tiposConHub = new Set(slugsConHub('tipo', indice.actividades, indice.opciones));

  /*
   * **Y cuáles de esos se ofrecen, para «Más talleres»** — B-1800.
   *
   * No alcanza con `tiposConHub`: un hub de tipo se emite para siempre, también
   * cuando ya no le queda nada vigente, y en ese caso sale con `noindex` y es una
   * lista vacía. La miga puede apuntarle (ver `migasDeDetalle`); la invitación de
   * una pasada a «ver qué más hay», no. El corte es **el mismo** de la tira de la
   * home y del `/404` (`hubsOfrecidos`, D-88), con el mismo reloj que decide
   * `yaPaso` y `mesesConPagina` en esta función.
   */
  const tiposOfrecidos = new Set(
    slugsOfrecidos('tipo', indice.actividades, indice.opciones, instante),
  );

  /*
   * **Qué barrios y qué ciudades tienen hub, para el renglón «Dónde»** — B-951.
   *
   * Mismo motivo y mismo patrón que `tiposConHub`: `/barrio/{slug}` y
   * `/ciudad/{slug}` se emiten solo para los slugs **aprobados con alguna
   * actividad publicada**, y esta función recorre actividad por actividad — no
   * puede preguntárselo a cada una. Sin esto, la ficha de una actividad en un
   * barrio recién tipeado linkearía a una página que el build no generó, y sería
   * un 404 en la página que más tráfico recibe.
   *
   * Es el mismo criterio con el que la ficha de un lugar de la Guía decide su
   * `rutaDelBarrio` (`lib/contenidoDeLaGuia.ts`).
   */
  /*
   * Roadmap 1.5 (B-2172) — qué organizadores tienen página, para «Todo lo de…».
   * La misma función que emite `/organiza/*`, con la lista de la lectura del
   * build (no viaja en el índice): el detalle no puede enlazar una que no existe.
   */
  const organizadoresConPagina = await slugsDeOrganizadorConPagina();

  const zonasConHub: Record<string, Set<string>> = {
    barrio: new Set(slugsConHub('barrio', indice.actividades, indice.opciones)),
    ciudad: new Set(slugsConHub('ciudad', indice.actividades, indice.opciones)),
  };
  const rutaDeZona = (campo: 'barrio' | 'ciudad' | 'provincia', slug: string): string | null => {
    // `provincia` no tiene hub, y es una decisión escrita en `CLASES_DE_TAXONOMIA`.
    if (campo === 'provincia') return null;
    if (!zonasConHub[campo]?.has(slug)) return null;
    return campo === 'barrio' ? rutaDeBarrio(slug) : rutaDeCiudad(slug);
  };

  /*
   * La bandera viaja **pegada a cada actividad y desde su origen**, no se deduce
   * después con un `includes`: de qué query salió cada una es lo único que este
   * módulo sabe y el view-model no puede recalcular. Ver `DetallePublico.cancelada`.
   */
  const marcadas: [ActividadPublica, boolean][] = [
    ...actividades.map((a): [ActividadPublica, boolean] => [a, false]),
    ...(conCanceladas ? conFranja.map((a): [ActividadPublica, boolean] => [a, true]) : []),
  ];

  return (
    marcadas
      // Una actividad sin slug no puede tener URL. No debería pasar (el schema lo
      // exige), y si pasa es mejor una página menos que una ruta `/actividad/`.
      .filter(([a]) => a.slug)
      .map(([a, cancelada]) =>
        detalleDeActividad(
          a,
          etiquetas,
          instante,
          tonos,
          cancelada,
          mesesConPagina,
          tiposConHub.has(a.tipo),
          rutaDeZona,
          tiposOfrecidos.has(a.tipo),
          organizadoresConPagina,
        ),
      )
  );
};

/**
 * La segunda prop es `urlMiniaturaPortada: string | null` —**resuelta acá**— y
 * no el `Set` de miniaturas confirmadas. D-210 (B-320/B-321).
 *
 * ── Por qué resuelta, y esto lo encontró el `auditor-privacidad` ───────────
 * La primera versión pasaba el `Set` entero a cada página y dejaba que la
 * plantilla hiciera el `.has()`. Dos problemas, y el segundo es el que manda:
 *
 * 1. La plantilla dejaba de «solo acomodar» (D-140): recibía una estructura de
 *    infraestructura y derivaba con ella.
 * 2. **`getFiles({ prefix: 'miniaturas/' })` devuelve el prefijo entero**, y
 *    `miniaturas/` es plano y compartido: adentro están también las miniaturas
 *    de las actividades en **borrador**. O sea que la enumeración que
 *    `allow list: if esAdmin()` existe para negarle a un anónimo (trampa 13)
 *    entraba al scope de render de una página HTML indexada. Hoy no filtraba
 *    —solo se consultaba con `.has()`—, pero el próximo `map`, `size` o
 *    `<link rel=preload>` sí, **y los dos barridos que custodian estas props
 *    están ciegos al caso**: los dos serializan con `JSON.stringify`, y
 *    `JSON.stringify(new Set([...]))` es `{}`. Ningún centinela lo habría
 *    encontrado. Es el modo de falla de B-580 con otra causa: allá faltaban
 *    claves, acá el tipo se come el contenido.
 *
 * Resuelta acá, la prop es un `string | null` que los dos barridos **sí** ven,
 * y a la página llega una URL que ya era pública (la de su propia portada, con
 * otro path). Es además lo que la salida 7 ya hacía bien: el `Set` muere en
 * `carteleraDeDetalles` y `cartelera.astro` nunca lo ve.
 *
 * **Cuál es la portada: `imagenes[0]`**, el mismo índice que la plantilla usa
 * para pintarla. No es una segunda derivación de la regla: desde B-268
 * `detalleDeActividad` pone primera la marcada, y ese orden es la definición.
 *
 * Sigue siendo **una sola lectura de Storage por build** — el `Set` se pide una
 * vez y se consulta N veces acá adentro.
 */
export const caminosDeDetalle = async (
  ahora?: unknown,
): Promise<
  {
    params: { slug: string };
    props: { detalle: DetallePublico; urlMiniaturaPortada: string | null };
  }[]
> => {
  // B-1850 — el reloj del índice, el mismo que decide qué hub y qué mes se emiten.
  const instante = relojDelBuild(ahora, (await indiceDelSitio()).generadoEn);
  // B-110 — **el único consumidor que pide las canceladas**, y lo pide escrito:
  // una cancelada tiene página y no aparece en ninguna lista (§7.3).
  const [detalles, miniaturas] = await Promise.all([
    detallesDelSitio(instante, true),
    miniaturasConocidas(),
  ]);
  return detalles.map((detalle) => ({
    params: { slug: detalle.slug },
    props: {
      detalle,
      urlMiniaturaPortada: urlDeMiniaturaSiExiste(detalle.imagenes[0]?.url ?? null, miniaturas),
    },
  }));
};

/**
 * Los afiches de `/cartelera` — B-265.
 *
 * Sale del **mismo** `DetallePublico` que genera cada página de detalle, y no de
 * una proyección aparte: la pared muestra la misma imagen que la cabecera de la
 * actividad, y con dos derivaciones eso sería una coincidencia que se rompe sola
 * (la clase de B-88). La proyección a `Afiche` solo saca campos, así que no
 * puede publicar nada que `detallePublico.ts` no haya decidido publicar.
 *
 * `ahora` es tolerante por lo mismo que `caminosDeDetalle`: una plantilla que la
 * aliasee en vez de envolverla recibiría el `{ paginate, rss }` de Astro en el
 * primer parámetro (B-237). Y el default es `relojDelBuild` (B-1850): la pared y
 * las páginas de detalle salen del mismo `DetallePublico`, así que tienen que
 * decidir con el mismo instante que los hubs y los meses que enlazan.
 *
 * **No pide las canceladas** (B-110): la pared es una lista y una cancelada no
 * entra a ninguna. No hace falta que lo diga —el default de `detallesDelSitio` ya
 * es ése— y se deja implícito a propósito: pasarle `false` sugeriría que hay algo
 * que decidir acá, cuando la decisión es del §7.3 y vale para toda lista.
 *
 * Pasa `miniaturasConocidas()` a `carteleraDeDetalles` —D-210— así que
 * `Afiche.urlMiniatura` nunca sale de una URL sin confirmar.
 */
export const carteleraDelSitio = async (ahora?: unknown): Promise<Afiche[]> => {
  const instante = relojDelBuild(ahora, (await indiceDelSitio()).generadoEn);
  const [detalles, miniaturas] = await Promise.all([
    detallesDelSitio(instante),
    miniaturasConocidas(),
  ]);
  return carteleraDeDetalles(detalles, miniaturas);
};

/**
 * Todo lo que la página de un mes necesita, y **nada más** — el view-model de
 * `/agenda/[mes]` (B-113, D-140).
 *
 * ── Por qué la plantilla no se lee el índice ──────────────────────────────
 * La primera versión recibía `pagina` por props y además hacía
 * `const indice = await indiceDelSitio()` en el frontmatter, para sacar de ahí
 * las etiquetas, los matices y los otros meses. Se veía inocente y no filtraba
 * nada, pero dejaba **el índice entero en el alcance de la plantilla** —las
 * actividades publicadas con su `searchText` y su `creadoEn`—, o sea justo la
 * puerta de al lado que D-140 cerró para la página de detalle: la garantía
 * dejaba de darla el tipo y pasaba a darla un `grep` en un test. Lo encontró el
 * `auditor-privacidad`.
 *
 * Con esto, la plantilla importa **una sola función** y lo que recibe es lo que
 * acá se decidió darle, campo por campo. No puede publicar lo que no tiene.
 *
 * `otros` son los meses enlazables **menos el propio**, ya recortados a lo que la
 * navegación usa: la clave y el nombre. Mandar las `PaginaDeMes` enteras metería
 * en cada página las entradas de todos los demás meses, que es contenido que esa
 * página no muestra.
 */
export interface VistaDeMes {
  pagina: PaginaDeMes;
  etiquetas: MapaDeEtiquetas;
  tonos: TonosDeTipo;
  /** El reloj del build, en ISO. La plantilla lo reconstituye a `Date`. */
  generadoEn: string;
  /** Los otros meses que se pueden enlazar: solo la clave y el nombre. */
  otros: { clave: string; nombre: string }[];
}

/**
 * Los caminos de `/agenda/[mes]`, uno por mes que pasa el corte del §2.2 — B-113.
 *
 * **No agrega una lectura de Firestore.** Sale del mismo `indiceDelSitio()` que
 * ya usan la home y el `events.json`, que está memoizado: el §3 del diseño dice
 * «tres artefactos con una sola lectura», y las páginas de mes son un cuarto que
 * no cambia el número.
 *
 * ── El reloj es el del índice, y eso importa acá más que en otras páginas ──
 * `relojDelBuild` —el `generadoEn`— y no `new Date()`: cuáles meses se emiten y qué
 * entra en cada uno se decide con **el mismo instante** que decide qué muestra la
 * home y qué dice el `events.json`. Con dos relojes, un build que arranca a las
 * 23:59:58 del último día del mes puede emitir la página de septiembre como
 * vigente y la home ya en octubre — y eso se ve una vez cada treinta días, que es
 * exactamente la frecuencia con la que nadie lo reproduce.
 *
 * `ahora` es tolerante por lo mismo que `caminosDeDetalle`: Astro llama a
 * `getStaticPaths` con un argumento propio (`{ paginate, rss }`), y una plantilla
 * que aliasee esta función en vez de envolverla lo recibiría acá (B-237).
 */
export const caminosDeMes = async (
  ahora?: unknown,
): Promise<{ params: { mes: string }; props: { vista: VistaDeMes } }[]> => {
  const indice = await indiceDelSitio();
  const instante = relojDelBuild(ahora, indice.generadoEn);

  // Las mismas etiquetas y los mismos matices que la home: salen del índice, o
  // sea de las opciones ya filtradas por aprobación. Ver `etiquetasDelListado`.
  const etiquetas = mapaDeEtiquetas(indice.opciones);
  const tonos = tonosDeTipo(indice.opciones);
  const enlazables = mesesEnlazables(indice.actividades, instante).map((m) => ({
    clave: m.clave,
    nombre: m.nombre,
  }));

  return mesesDelSitio(indice.actividades, instante).map((pagina) => ({
    params: { mes: pagina.clave },
    props: {
      vista: {
        pagina,
        etiquetas,
        tonos,
        generadoEn: indice.generadoEn,
        // Una página vencida no linkea a otra vencida, y ninguna se linkea a sí
        // misma: mandar de un mes que pasó a otro que pasó es un callejón.
        otros: enlazables.filter((m) => m.clave !== pagina.clave),
      },
    },
  }));
};

/**
 * Las rutas del `sitemap.xml`, y desde B-112 el `lastmod` de cada actividad —
 * B-109.
 *
 * **No agrega una lectura de Firestore**: sale del mismo `indiceDelSitio()`
 * memoizado que la home, el `events.json` y las páginas de mes, más las
 * canceladas que ya trajo la segunda query de B-110. Es el quinto consumidor de
 * la misma lectura (§3 del diseño: «tres artefactos con una sola lectura», y ya
 * van cinco sin cambiar el número).
 *
 * ── Las cosas que este módulo aporta y `lib/sitemap.ts` no puede ─────────
 * 1. **el reloj**, que es el del índice y no `new Date()`: cuáles meses se
 *    emiten, qué actividad ya pasó y qué cancelada sigue siendo reciente se
 *    deciden con el **mismo** instante que decidió qué muestra la home. Con dos
 *    relojes, un build a caballo de la medianoche puede emitir una página que el
 *    sitemap no lista, y eso se ve una vez cada tanto — o sea nunca en un test;
 * 2. **el `updatedAt` de las canceladas y de las publicadas**, que solo el
 *    lector ve porque solo él toca el documento crudo (ver `canceladasEditadasEn`
 *    y `publicadasEditadasEn`) — la segunda es la que hace posible el `lastmod`;
 * 3. y que el endpoint reciba **rutas y un mapa de fechas, y nada más** (D-140):
 *    no ve el índice, así que no puede publicar un campo aunque quiera.
 */
export const sitemapDelSitio = async (
  ahora?: unknown,
): Promise<{ rutas: string[]; lastmod: Record<string, string> }> => {
  const indice = await indiceDelSitio();
  const {
    canceladas,
    canceladasEditadasEn,
    publicadasEditadasEn,
    opciones: opcionesCompletas,
    librerias,
    suscripciones,
    lugares,
    bibliotecas,
    emprendimientos,
    ferias,
    efemerides,
  } = await contenidoDelSitio();
  const instante = relojDelBuild(ahora, indice.generadoEn);

  const rutas = rutasDelSitemap({
    entradas: indice.actividades,
    // B-831 — las fichas del directorio. Salen de la misma lectura filtrada por
    // `where('estado','==','publicado')`, así que una pendiente no puede llegar
    // acá aunque alguien se olvide de filtrar en otro lado: no está en la lista.
    librerias: librerias.map((l) => ({ slug: l.slug })),
    // B-832 — las fichas del segundo directorio, por el mismo camino y con la
    // misma garantía: salen de la lectura filtrada, así que una pendiente no
    // puede llegar acá aunque alguien se olvide de filtrar en otro lado.
    suscripciones: suscripciones.map((s) => ({ slug: s.slug })),
    // B-833 — las fichas del tercer directorio, por el mismo camino y con la
    // misma garantía: salen de la lectura filtrada, así que un lugar pendiente no
    // puede llegar acá aunque alguien se olvide de filtrar en otro lado.
    lugares: lugares.map((l) => ({ slug: l.slug })),
    // B-960 — las fichas del cuarto directorio, por el mismo camino y con la
    // misma garantía. Entró después que las tres de arriba: el frente construyó
    // la sección y no tocó el sitemap, así que las fichas quedaron sin ofrecerle
    // al buscador hasta el pase de auditores.
    bibliotecas: bibliotecas.map((b) => ({ slug: b.slug })),
    // B-2229 — las fichas del quinto directorio, por el mismo camino filtrado.
    emprendimientos: emprendimientos.map((e) => ({ slug: e.slug })),
    // B-2230 — las fichas del sexto directorio, por el mismo camino filtrado.
    ferias: ferias.map((f) => ({ slug: f.slug })),
    // B-959 — las efemérides publicadas, por el mismo camino: salen de la lectura
    // filtrada, así que un borrador no puede llegar acá.
    efemerides: efemerides.map((e) => ({ slug: e.slug })),
    canceladas: canceladas.map((a) => ({
      slug: a.slug,
      editadaEn: canceladasEditadasEn[a.slug] ?? null,
    })),
    // B-108 — las opciones **del índice**, o sea las ya filtradas por aprobación:
    // ofrecerle al buscador la URL de un barrio que todavía es un typo sin
    // revisar es el error caro de esta salida.
    opciones: indice.opciones,
    // Roadmap 1.5 (B-2172) — la lista de organizadores **no** está en el índice
    // (es privada): sale de la lectura del build. `paginasDeOrganizador` filtra
    // por aprobación y el sitemap solo recibe rutas.
    organizadores: opcionesCompletas.organizador ?? [],
    ahora: instante,
  });

  /*
   * B-112 — **solo las publicadas**, y a propósito: `canceladasEditadasEn`
   * guarda el ISO completo porque lo necesita el predicado de la ventana de 30
   * días con precisión de instante, no de día; recortarlo acá para el `lastmod`
   * sería una segunda derivación de esa misma fecha con otra precisión, y las
   * canceladas ya tienen su propia razón para no aparecer (¿cuándo se canceló
   * no es cuándo se editó por última vez?, D-166 lo discute). Cuando eso se
   * decida, es una línea acá — no antes.
   */
  const lastmod = lastmodDelSitemap(rutas, publicadasEditadasEn);

  return { rutas, lastmod };
};

/**
 * Todo lo que `/pasadas` necesita, y **nada más** — el view-model del archivo
 * (B-109, D-140).
 *
 * La misma forma que `caminosDeMes`: la plantilla importa **una** función y
 * recibe lo que acá se decidió darle, campo por campo. No ve el índice, así que
 * no puede publicar el `searchText` ni el `creadoEn` de nadie por un `{}` de más
 * — que es la puerta que D-140 cerró para la página de detalle y que el
 * `auditor-privacidad` volvió a encontrar abierta en la primera versión de la
 * página de mes.
 *
 * **Cero lecturas nuevas de Firestore**: sale del mismo `indiceDelSitio()`
 * memoizado que la home, el `events.json`, las páginas de mes y el sitemap.
 *
 * El reloj es el del índice y no `new Date()`, por lo mismo que en `caminosDeMes`:
 * qué actividad «ya pasó» tiene que decidirse con el **mismo** instante que decidió
 * qué muestra la home. Con dos relojes, una actividad que termina mientras corre
 * el build puede quedar afuera de las dos páginas — y ésa es exactamente la
 * página huérfana que este archivo existe para que no exista.
 */
export interface VistaDePasadas {
  entradas: EntradaDeIndice[];
  etiquetas: MapaDeEtiquetas;
  tonos: TonosDeTipo;
  /** El reloj del build, en ISO. La plantilla lo reconstituye a `Date`. */
  generadoEn: string;
}

export const vistaDePasadas = async (ahora?: unknown): Promise<VistaDePasadas> => {
  const indice = await indiceDelSitio();
  const instante = relojDelBuild(ahora, indice.generadoEn);

  return {
    entradas: pasadasDelSitio(indice.actividades, instante),
    // Las mismas etiquetas y los mismos matices que la home y las páginas de mes:
    // salen del índice, o sea de las opciones ya filtradas por aprobación.
    etiquetas: mapaDeEtiquetas(indice.opciones),
    tonos: tonosDeTipo(indice.opciones),
    generadoEn: indice.generadoEn,
  };
};

// ─────────────────────────────────────────────────────────────────
// Los hubs — B-108
// ─────────────────────────────────────────────────────────────────

/**
 * Todo lo que la página de un hub necesita, y **nada más** — el view-model de
 * `/tipo/*`, `/barrio/*`, `/online` y `/gratis` (B-108, D-140).
 *
 * La misma forma que `caminosDeMes` y `vistaDePasadas`: la plantilla importa
 * **una** función y recibe lo que acá se decidió darle, campo por campo. No ve el
 * índice, así que no puede publicar el `searchText` ni el `creadoEn` de nadie por
 * un `{}` de más — que es la puerta que D-140 cerró para la página de detalle y
 * que el `auditor-privacidad` encontró abierta en la primera versión de la página
 * de mes.
 *
 * `exploracion` viene **armada y recortada**: los grupos de la tira «Explorá
 * por», sin la página actual y sin los grupos vacíos. Mandar los hubs enteros
 * metería en cada página las entradas de todos los demás hubs, que es contenido
 * que esa página no muestra — el mismo motivo por el que `caminosDeMes` recorta
 * `otros` a la clave y el nombre.
 */
export interface VistaDeHub {
  hub: Hub;
  etiquetas: MapaDeEtiquetas;
  tonos: TonosDeTipo;
  /** El reloj del build, en ISO. La plantilla lo reconstituye a `Date`. */
  generadoEn: string;
  /** Los grupos de la tira «Explorá por», ya sin esta página. */
  exploracion: GrupoDeExploracion[];
}

/**
 * Los hubs del build con todo lo que hace falta para armar sus vistas, **de una
 * sola pasada**.
 *
 * ── Por qué existe esta función intermedia ────────────────────────────────
 * Porque `caminosDeTipo`, `caminosDeBarrio`, `vistaDeHub('online')` y
 * `vistaDeHub('gratis')` necesitan **los mismos** cuatro insumos: los hubs
 * emitidos, los ofrecidos (que son los que se enlazan), las etiquetas y los
 * matices. Derivados en cada una serían cuatro derivaciones de la misma cosa, y
 * la que se olvide de filtrar por `esIndexable` enlaza hubs vacíos desde las
 * otras tres — sin que nada falle.
 *
 * **No agrega una lectura de Firestore.** Sale del mismo `indiceDelSitio()`
 * memoizado que la home, el `events.json`, las páginas de mes, el sitemap y
 * `/pasadas`: el §3 del diseño dice «tres artefactos con una sola lectura», y ya
 * van siete sin cambiar el número.
 *
 * El reloj es el del índice por lo mismo que en `caminosDeMes`: qué entra en cada
 * hub tiene que decidirse con el **mismo** instante que decidió qué muestra la
 * home. Con dos relojes, un build a caballo de una medianoche puede poner una
 * actividad en el hub y no en la home, y eso se ve una vez cada tanto — o sea
 * nunca en un test.
 */
const hubsConContexto = async (ahora?: unknown) => {
  const indice = await indiceDelSitio();
  const instante = relojDelBuild(ahora, indice.generadoEn);

  // Las mismas etiquetas y los mismos matices que la home y las páginas de mes:
  // salen del índice, o sea de las opciones ya filtradas por aprobación. Ver
  // `etiquetasDelListado`.
  const etiquetas = mapaDeEtiquetas(indice.opciones);
  const tonos = tonosDeTipo(indice.opciones);

  const todos = hubsDelSitio(indice.actividades, indice.opciones, etiquetas, instante);
  /*
   * Los que se enlazan son los **indexables**, o sea los mismos que entran al
   * sitemap. No es una coincidencia que sea la misma condición: enlazar una
   * página que le pedimos a Google no indexar es mandarle dos señales opuestas, y
   * enlazar un hub vacío es mandar a alguien a una lista sin nada.
   */
  const enlazables = todos.filter(esIndexable);
  const meses = mesesEnlazables(indice.actividades, instante).map((m) => ({
    clave: m.clave,
    nombre: m.nombre,
  }));

  return { indice, instante, etiquetas, tonos, todos, enlazables, meses };
};

/** La vista de un hub puntual, con su tira ya recortada. */
const vistaDelHub = (
  hub: Hub,
  ctx: Awaited<ReturnType<typeof hubsConContexto>>,
): VistaDeHub => ({
  hub,
  etiquetas: ctx.etiquetas,
  tonos: ctx.tonos,
  generadoEn: ctx.indice.generadoEn,
  exploracion: exploracionDelSitio(ctx.enlazables, ctx.meses, rutaDeMes, hub.ruta),
});

/**
 * Los caminos de `/tipo/[tipo]`, uno por tipo con actividad publicada — B-108.
 *
 * `ahora` es tolerante por lo mismo que `caminosDeDetalle` y `caminosDeMes`:
 * Astro llama a `getStaticPaths` con un argumento propio (`{ paginate, rss }`), y
 * una plantilla que aliasee esta función en vez de envolverla lo recibiría acá
 * (B-237). Con el alias, el build muere con `ahora.getTime is not a function` y
 * ningún test unitario lo ve.
 */
export const caminosDeTipo = async (
  ahora?: unknown,
): Promise<{ params: { tipo: string }; props: { vista: VistaDeHub } }[]> => {
  const ctx = await hubsConContexto(ahora);
  return ctx.todos
    .filter((h) => h.clase === 'tipo')
    .map((hub) => ({ params: { tipo: hub.slug }, props: { vista: vistaDelHub(hub, ctx) } }));
};

/** Los caminos de `/barrio/[barrio]`, uno por barrio con actividad publicada. */
export const caminosDeBarrio = async (
  ahora?: unknown,
): Promise<{ params: { barrio: string }; props: { vista: VistaDeHub } }[]> => {
  const ctx = await hubsConContexto(ahora);
  return ctx.todos
    .filter((h) => h.clase === 'barrio')
    .map((hub) => ({ params: { barrio: hub.slug }, props: { vista: vistaDelHub(hub, ctx) } }));
};

/**
 * Los caminos de `/ciudad/[ciudad]`, uno por ciudad con actividad publicada —
 * B-951.
 *
 * Calcada de `caminosDeBarrio`, que es lo que el ítem predijo que iba a ser
 * barato: `hubsPublicos.ts` decide qué se emite y `CuerpoDeHub.astro` es el
 * markup compartido, así que la quinta clase es una entrada en el primero, una
 * página, y el sitemap que ya se deriva solo.
 */
export const caminosDeCiudad = async (
  ahora?: unknown,
): Promise<{ params: { ciudad: string }; props: { vista: VistaDeHub } }[]> => {
  const ctx = await hubsConContexto(ahora);
  return ctx.todos
    .filter((h) => h.clase === 'ciudad')
    .map((hub) => ({ params: { ciudad: hub.slug }, props: { vista: vistaDelHub(hub, ctx) } }));
};

/**
 * La vista de uno de los dos hubs temáticos, que son páginas escritas y no
 * generadas — ver el encabezado de `hubsPublicos.ts`.
 */
export const vistaDeHubTematico = async (
  clase: 'online' | 'gratis',
  ahora?: unknown,
): Promise<VistaDeHub> => {
  const ctx = await hubsConContexto(ahora);
  const hub = ctx.todos.find((h) => h.clase === clase);
  /*
   * No puede faltar —`hubsDelSitio` los emite siempre— y se afirma igual: si
   * alguien los volviera condicionales, el build moriría acá con el motivo
   * escrito en vez de emitir una página sin contenido.
   */
  if (!hub) throw new Error(`El hub temático «${clase}» no se generó, y siempre debería.`);
  return vistaDelHub(hub, ctx);
};

/**
 * La vista de una página de organizador — roadmap 1.5, B-2172.
 *
 * La forma de `VistaDeHub` sin la tira: 267 organizadores no entran en «Explorá
 * por», y lo que enlaza estas páginas es el detalle de cada actividad.
 */
export interface VistaDeOrganizador {
  pagina: PaginaDeOrganizador;
  etiquetas: MapaDeEtiquetas;
  tonos: TonosDeTipo;
  /** El reloj del build, en ISO. La plantilla lo reconstituye a `Date`. */
  generadoEn: string;
}

/**
 * Los caminos de `/organiza/[slug]`: uno por organizador **aprobado** con alguna
 * actividad publicada, vigente o pasada.
 *
 * La lista de organizadores sale de la lectura del build (`contenidoDelSitio`) y
 * no del índice, que no la lleva (es privada). Todo lo demás —entradas, reloj,
 * etiquetas, matices— es lo mismo que usan los hubs, del mismo `indiceDelSitio()`
 * memoizado: cero lecturas nuevas. `ahora` tolerante por B-237.
 */
export const caminosDeOrganizador = async (
  ahora?: unknown,
): Promise<{ params: { slug: string }; props: { vista: VistaDeOrganizador } }[]> => {
  const indice = await indiceDelSitio();
  const { opciones, actividades } = await contenidoDelSitio();
  const instante = relojDelBuild(ahora, indice.generadoEn);
  const etiquetas = mapaDeEtiquetas(indice.opciones);
  const tonos = tonosDeTipo(indice.opciones);
  // `actividades` son las publicadas ya proyectadas por `toPublic`: de ahí salen
  // el Instagram y la web del organizador, los mismos que el detalle publica.
  return paginasDeOrganizador(indice.actividades, opciones.organizador ?? [], instante, actividades).map(
    (pagina) => ({
      params: { slug: pagina.slug },
      props: { vista: { pagina, etiquetas, tonos, generadoEn: indice.generadoEn } },
    }),
  );
};

/**
 * «Quién organiza» — el índice `/organiza/`. Las mismas páginas que
 * `caminosDeOrganizador` emite, resumidas a nombre, ruta y cuántas por venir.
 */
export const indiceDeOrganizadoresDelSitio = async (
  ahora?: unknown,
): Promise<OrganizadorDelIndice[]> => {
  const indice = await indiceDelSitio();
  const { opciones } = await contenidoDelSitio();
  const instante = relojDelBuild(ahora, indice.generadoEn);
  return indiceDeOrganizadores(
    paginasDeOrganizador(indice.actividades, opciones.organizador ?? [], instante),
  );
};

/**
 * Los slugs de organizador **con página**, para el link «Todo lo de…» del
 * detalle. Sale de la misma función que los caminos, así que el detalle no puede
 * enlazar una página que el build no emitió.
 */
export const slugsDeOrganizadorConPagina = async (): Promise<Set<string>> => {
  const indice = await indiceDelSitio();
  const { opciones } = await contenidoDelSitio();
  return new Set(slugsConPaginaDeOrganizador(indice.actividades, opciones.organizador ?? []));
};

/**
 * La tira «Explorá por» **de la home**, que es la única página que la muestra sin
 * ser un hub — B-108, §4.1.
 *
 * Sale de la misma función que la de los hubs, sin `rutaActual`: la home no es un
 * hub, así que no hay nada que sacar de la tira. Con dos derivaciones, la tira de
 * la home podría ofrecer un hub vacío que las de los hubs no ofrecen.
 */
export const exploracionDeLaHome = async (ahora?: unknown): Promise<GrupoDeExploracion[]> => {
  const ctx = await hubsConContexto(ahora);
  return exploracionDelSitio(ctx.enlazables, ctx.meses, rutaDeMes);
};
