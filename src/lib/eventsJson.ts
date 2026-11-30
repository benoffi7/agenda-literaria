import { nombreDeOrganizador } from '@/lib/organizador.mjs';
import { modalidadesQueOfrece } from '@/lib/modalidades';
import { claveDeMes, mesDesplazado } from '@/lib/fechasPublicas';
import { opcionesPublicas, type ActividadPublica, type OpcionPublica } from '@/lib/toPublic';
import type { CampoTaxonomia, ValorOpcion } from '@/types/actividad';

/**
 * `/events.json` — el índice que el listado filtra en memoria (§2.5) — B-106.
 *
 * ── Dos filtros en serie, no uno ──────────────────────────────────────────
 * `toPublic` decide **qué puede ser público** (§5). Esto decide **qué necesita el
 * listado**, que es menos. Son dos preguntas distintas y se contestan en dos
 * lugares a propósito (§3.1 del diseño): la primera es de privacidad y la segunda
 * de peso y de superficie.
 *
 * Lo que el índice **no** lleva, y sí está en `toPublic`: `descripcion`,
 * `sede.direccion`, `sede.geo`, `sede.indicaciones`, `inscripcion.destino`,
 * `material`, `sesiones[].tema`, `sesiones[].lectura`, `tallerista.bio` y las
 * **filas** de `modalidades` con su sede (el índice lleva solo sus valores, para
 * el filtro — B-224). Nada
 * de eso se usa para filtrar ni para pintar una tarjeta, y todo vive en el HTML
 * de la página de detalle, que es donde hace falta.
 *
 * Las dos ventajas, en este orden:
 *
 * 1. **Menos superficie scrapeable.** `inscripcion.destino` es un mail o un
 *    WhatsApp, y el §5.1 ya advierte que queda expuesto a bots. Sacarlo del JSON
 *    no lo esconde —está en el HTML del detalle— pero deja de **servirlo en lote,
 *    en un solo GET**. La diferencia entre scrapear un archivo y crawlear N
 *    páginas es la que decide si alguien lo hace.
 * 2. **Peso.** El campo caro es `descripcion`, y `searchText` ya lo contiene
 *    normalizado (§6): mandar los dos es mandar la descripción dos veces.
 *
 * ── Y es la TERCERA proyección de la misma decisión ───────────────────────
 * Ya hay `toPublic` (salida 1) y `opcionesPublicas` (§4.4). Ésta se apoya en la
 * primera en vez de leer el documento: **recorta una `ActividadPublica`, no una
 * `Actividad`.** Es lo que hace que no pueda publicar algo que la frontera de
 * privacidad ya descartó — un `Actividad` de entrada la habría dejado decidir de
 * nuevo sobre `difusion` y `createdBy`, y esa decisión ya está tomada.
 *
 * El barrido de centinelas la cubre como salida propia
 * (`tests/barrido-de-salidas-publicas.test.ts`).
 */

/** Una sesión en el índice: solo lo que el listado necesita para ordenar y filtrar. */
export interface SesionDeIndice {
  inicio: string;
  fin: string;
  cancelada: boolean;
  /**
   * B-2175 — solo presente, y en `true`, cuando el encuentro tiene el horario a
   * confirmar: la tarjeta tiene que decirlo en vez de «00:00». Ausente es «tiene
   * horario», así el índice no engorda con un `false` por cada encuentro.
   */
  horarioAConfirmar?: true;
}

/** La sede en el índice: sin dirección, sin indicaciones y sin coordenadas. */
export interface SedeDeIndice {
  nombre: string;
  /**
   * **B-950 — el eje `provincia` del riel sale de acá, y sin este campo la mitad
   * no-CABA de la cascada está muerta.**
   *
   * `valoresDe(e, 'provincia')` (`lib/listadoPublico.ts`) resuelve con
   * `provinciaDeSede`, que sin el campo cae al respaldo «¿la ciudad es CABA?». O
   * sea que el único chip de provincia que podía existir era `caba`, una
   * actividad de Mar del Plata aportaba `[]`, y como `ejesVisibles` abre el eje
   * `ciudad` solo cuando hay una provincia no-CABA elegida, **el filtro de ciudad
   * del sitio era inalcanzable salvo escribiendo `?ciudad=…` a mano**.
   *
   * Lo encontró el `auditor-privacidad` sobre B-950, y es el modo de falla de la
   * clase B-88 en su forma más cara: el índice es lo que seis salidas usan —la
   * tarjeta, el tríptico, la página de mes, `/pasadas`, los hubs y el riel— y
   * `piezasDeLugar` se probaba contra la forma de `ActividadPublica`, que **sí**
   * la lleva. Las dos formas del mismo dato, y el test miraba la que andaba.
   */
  provincia: string;
  barrio: string;
  ciudad: string;
}

/**
 * Los slugs de lugar de **todas** las filas de una actividad, sin repetir y en el
 * orden en que aparecen — B-966. Ver `EntradaDeIndice.zonas`.
 */
export interface ZonasDeIndice {
  provincia: string[];
  barrio: string[];
  ciudad: string[];
}

export interface EntradaDeIndice {
  id: string;
  slug: string;
  titulo: string;
  tipo: string;
  /** Los primeros ~160 caracteres de `descripcion`, cortados en palabra. */
  resumen: string;
  /** La resultante: la unión de las formas de cursar. Es lo que la tarjeta dice. */
  modalidad: string;
  /**
   * **Todas** las modalidades que la actividad ofrece, para el filtro (B-224).
   *
   * No es la lista de formas de cursar: son sus valores, sin repetir y sin sede
   * ni fechas. Es lo único que el filtro necesita, y es lo que hace que una
   * actividad presencial-y-virtual aparezca bajo los tres chips en vez de solo
   * bajo «Presencial y virtual» — las tres cosas son ciertas de ella, y con el
   * escalar solo el sitio la escondería de los dos filtros que la describen mejor.
   * Es el mismo criterio que el filtro del panel.
   *
   * Las **sedes** de cada fila y las fechas de la ventana **no** entran —la
   * primera es del detalle y las segundas no salen a ninguna salida todavía—
   * **menos los tres slugs de lugar, que viajan en `zonas` desde B-966**. El
   * nombre de la sede, la dirección, las indicaciones y las coordenadas de las
   * filas que no son la principal siguen sin entrar; lo que se sirve en lote es
   * la geografía, que es taxonomía y es lo que el riel filtra.
   */
  modalidades: string[];
  sede: SedeDeIndice | null;
  /**
   * **Toda la geografía de la actividad, para los filtros** — B-966.
   *
   * `sede` es la **derivada**, «la primera fila que tenga una» (D-130), y eso
   * alcanza para lo que la tarjeta **muestra** —un renglón dice un lugar— pero no
   * para lo que el riel **filtra**: una actividad presencial en dos ciudades se
   * filtraba por una sola y desaparecía del filtro de la otra.
   *
   * No lo introdujo B-950: `barrio` tenía exactamente este agujero desde B-224.
   * Lo que cambió es que pasaron a ser tres ejes con el mismo problema, y que
   * «la misma cursada en dos sedes» es justo el caso que las modalidades
   * múltiples vinieron a habilitar.
   *
   * **Es el precedente de `modalidades[]`, dos campos más arriba**: el escalar
   * escondía la actividad de los dos filtros que la describen mejor, así que el
   * índice lleva además la lista. Acá es lo mismo con el lugar.
   *
   * **Una clave y no tres**, a propósito: el `events.json` lo baja **toda**
   * persona que abre la agenda, y tres claves de primer nivel por actividad
   * pesan más que una con tres listas adentro. Los valores se repiten muchísimo
   * entre actividades, así que comprime casi a nada.
   */
  zonas: ZonasDeIndice;
  /** Solo el slug del arancel: las notas («2 cuotas») son del detalle. */
  /*
   * B-114 — el índice lleva **el monto además del tipo** porque la tarjeta del
   * listado lo dice. Sigue sin llevar `notas`: eso es texto libre («2 cuotas»,
   * «incluye material») que la tarjeta no muestra, y el índice recorta más que
   * `toPublic` a propósito.
   */
  arancel: { tipo: string; monto: number | null };
  /**
   * **Strings, no objetos**: el Instagram y la bio son del detalle. Desde el
   * roadmap 1.5 es el nombre **resuelto** contra `/opciones/organizador`.
   */
  organizador: string;
  /** Roadmap 1.5 — la clave de `/organiza/{slug}`; `''` sin organizador. */
  organizadorSlug: string;
  /**
   * El nombre, o `null` si no hay tallerista — y «no hay tallerista» es **que no
   * tenga nombre**, no que falte el objeto (B-861).
   *
   * Esta línea lo colapsa con `a.tallerista?.nombre ?? null` y **no repite el
   * predicado**: `toPublic` ya devuelve `null` para la cáscara `{ nombre: '', … }`,
   * así que el índice lo hereda. Antes de B-861 esa cáscara llegaba hasta acá y
   * salía como `''` — un tallerista que existe y se llama «».
   */
  tallerista: string | null;
  tags: string[];
  destacado: boolean;
  /**
   * El ISO de cuándo se cargó — D-138. Es la clave del orden «Recién agregadas»
   * del listado, que es lo único que la usa: la tarjeta no muestra esta fecha.
   */
  creadoEn: string;
  esCiclo: boolean;
  /** Solo la plataforma, para el filtro de modalidad. */
  online: { plataforma: string } | null;
  sesiones: SesionDeIndice[];
  inscripcion: {
    requiere: boolean;
    cupo: number | null;
    /**
     * **El ISO del cierre, no un booleano** — B-111.
     *
     * `toPublic` emite `abierta`, que se calcula **en el build** y desde ahí
     * miente hasta el rebuild siguiente: una inscripción que cerró a la
     * medianoche sigue diciendo «abierta» todo el día. Mandando la fecha, el
     * listado lo decide con el reloj de quien mira.
     */
    cierraEn: string | null;
    completo: boolean;
  };
  searchText: string;
}

/**
 * Un encuentro en el índice plano — B-99. Es una re-indexación de dato que ya es
 * público (la sesión ya viaja dentro de su actividad): solo el slug de la
 * actividad, el id de la sesión y su inicio. **Nada nuevo se expone**; lo que se
 * gana es contestar «¿qué hay hoy / mañana / este finde?» sin aplanar los ciclos
 * en el navegador en cada filtrado.
 */
export interface EncuentroDeIndice {
  /** La actividad a la que pertenece — para ir a buscar su tarjeta en `actividades`. */
  slug: string;
  /** El id de la sesión (uuid del cliente, trampa 2). Identifica el encuentro. */
  sesionId: string;
  /** ISO del inicio. El índice va ordenado ascendente por este campo. */
  inicio: string;
  /**
   * B-2175 — igual que en `SesionDeIndice`: solo cuando es `true`. El tríptico y
   * el correo lo necesitan para no escribir «00:00», y para no darlo por pasado
   * a la mañana del mismo día (el `inicio` es la medianoche).
   */
  horarioAConfirmar?: true;
}

export interface Indice {
  generadoEn: string;
  /** La misma que estampa `scripts/version.mjs`: de qué build salió este archivo. */
  version: string;
  opciones: Record<string, OpcionPublica[]>;
  actividades: EntradaDeIndice[];
  /**
   * Índice **plano** de encuentros próximos (no cancelados, desde el build hacia
   * adelante), ordenado por fecha — B-99. Deriva de `actividades[].sesiones`, no
   * agrega dato: mismo criterio que el listado (el build emite, el cliente filtra
   * por su reloj), pero por encuentro en vez de por actividad.
   */
  encuentros: EncuentroDeIndice[];
}

/**
 * El eje plano de encuentros de B-99, derivado de las actividades ya proyectadas.
 * Puro y exportado para el barrido de `tests/barrido-de-salidas-publicas.test.ts`
 * y el test de forma. Emite solo encuentros **no cancelados** cuyo `inicio` es
 * `>= generadoEn` (los pasados no sirven a «lo que viene» y solo engordarían el
 * archivo). Los ISO son UTC, así que el `>=` y el orden son comparación de string.
 */
export const encuentrosDelIndice = (
  actividades: readonly ActividadPublica[],
  generadoEn: string,
): EncuentroDeIndice[] =>
  actividades
    .flatMap((a) =>
      a.sesiones
        // B-2175 — sin horario, el encuentro sigue en pie hasta que termina el
        // día: se mide por el `fin` (las 23:59), no por la medianoche del inicio.
        .filter((s) => !s.cancelada && (s.horarioAConfirmar ? s.fin : s.inicio) >= generadoEn)
        .map((s) => ({
          slug: a.slug,
          sesionId: s.id,
          inicio: s.inicio,
          ...(s.horarioAConfirmar ? { horarioAConfirmar: true as const } : {}),
        })),
    )
    .sort((x, y) => x.inicio.localeCompare(y.inicio));

/** Largo del resumen. 160 es el corte útil como `meta description` (§5.1). */
/**
 * Las taxonomías cuyo **vocabulario** no viaja en el `events.json` — B-830,
 * D-580.
 *
 * §4.4 dice que las opciones viajan en el archivo «y la web arma los chips de
 * filtro recorriendo `opciones.*`». Ese es el contrato, y define quién las lee:
 * la island. `incluye-actividad` **no es eje de filtro** (D-580), así que no hay
 * chip que armar y su vocabulario viajaría sin que nada lo lea — la primera
 * taxonomía del repo en esa situación.
 *
 * Sin este filtro, el archivo gana una clave con los siete slugs y etiquetas
 * base **más todo «Otro» que alguien tipee**, que desde B-131 nace `aprobada` y
 * sale en el rebuild siguiente sin pasar por moderación. Y una etiqueta se tipea
 * al guardar, también con la actividad en **borrador**: sería texto sobre algo no
 * publicado, en la salida más barata de cosechar (D-129). Lo encontró el
 * `auditor-privacidad` sobre B-830: el campo no entra al índice y su vocabulario
 * sí, por el otro camino, así que la fila de D-580 era cierta del campo y falsa
 * del archivo.
 *
 * **La página de detalle no se entera**, y por eso el filtro es gratis: resuelve
 * las etiquetas en el build, contra `contenidoDelSitio()` directo, no contra el
 * índice (§2.4).
 *
 * Es una lista y no un `!== 'incluye-actividad'` para que la séptima taxonomía
 * obligue a decidir en vez de entrar sola: `tests/barrido-de-salidas-publicas.test.ts`
 * la ata contra `CAMPOS_TAXONOMIA`.
 */
export const TAXONOMIAS_FUERA_DEL_INDICE: readonly CampoTaxonomia[] = [
  'incluye-actividad',
  /*
   * **El organizador** — roadmap 1.5. Su lista incluye los de borradores sin
   * publicar, y un organizador suele ser una persona: el índice no la lleva.
   * Cada entrada ya trae su organizador resuelto (nombre y slug), que es todo lo
   * que el listado y las páginas necesitan.
   */
  'organizador',
  /*
   * **Los seis de las suscripciones literarias** — B-832. Es el mismo argumento
   * un paso más lejos: aquélla no viaja porque no es eje de filtro **de la
   * agenda**; éstas tampoco lo son, y además no describen una actividad. Sus
   * chips los arma `/suscripciones.json`, que baja solo quien abre
   * `/guia/suscripciones` — que es todo el motivo por el que ese índice es un
   * archivo propio y no una clave más de `events.json` (§ 5 del PRD 3).
   *
   * Meterlas acá no es prolijidad: el `events.json` lo baja **toda** persona que
   * abre la agenda, y seis vocabularios sin consumidor son peso para todos más
   * la superficie de D-129 —texto tipeado en «Otro», que nace aprobado y sale en
   * el rebuild siguiente— multiplicada por seis.
   */
  'periodicidad',
  'tipo-oferente',
  'perfil-editorial',
  'incluye-suscripcion',
  'extras-suscripcion',
  'alcance-envio',
  /*
   * **Los tres de los lugares para eventos** — B-833, y el mismo argumento una
   * colección más: no son ejes de filtro **de la agenda** y no describen una
   * actividad. Sus chips los arma `/lugares.json`, que baja solo quien abre
   * `/guia/lugares` — que es todo el motivo por el que ese índice es un archivo
   * propio y no una clave más de `events.json`.
   */
  'tipo-lugar',
  'incluye-lugar',
  'condicion-de-uso',
  /*
   * **La de las bibliotecas** — B-960, y el mismo argumento una colección más:
   * no es eje de filtro **de la agenda** y no describe una actividad. Sus chips
   * los arma `/bibliotecas.json`, que baja solo quien abre `/guia/bibliotecas`.
   */
  'tipo-biblioteca',
  // B-2229 — el rubro de un emprendimiento: sus chips los arma `/emprendimientos.json`.
  'rubro-emprendimiento',
];

export const LARGO_RESUMEN = 160;

/**
 * Los primeros `LARGO_RESUMEN` caracteres, **cortados en límite de palabra**.
 *
 * Se calcula en el build y no es un campo nuevo del modelo (§3.1): pedirle un
 * resumen a mano a quien carga es un campo más en un formulario de treinta, y lo
 * que se escribiría es la primera oración de la descripción.
 *
 * Cortar por caracteres a secas parte la última palabra al medio, y eso se lee
 * como un error de software en la tarjeta y en el resultado de Google.
 */
export const resumenDe = (descripcion: string): string => {
  const limpia = descripcion.replace(/\s+/g, ' ').trim();
  if (limpia.length <= LARGO_RESUMEN) return limpia;

  const recorte = limpia.slice(0, LARGO_RESUMEN + 1);
  const ultimoEspacio = recorte.lastIndexOf(' ');
  // Sin espacios en 161 caracteres (una URL pegada, por ejemplo) se corta duro:
  // es preferible a devolver la cadena entera y romper el largo prometido.
  const cuerpo = ultimoEspacio > 0 ? recorte.slice(0, ultimoEspacio) : limpia.slice(0, LARGO_RESUMEN);
  return `${cuerpo.replace(/[.,;:—-]$/, '')}…`;
};

/*
 * B-2191 — el índice ya **no lleva imagen**. Llevaba `imagenUrl` (la portada,
 * saneada por B-860 con las mismas funciones que el detalle) y no tenía lector:
 * D-146 sacó las imágenes del listado, y el `og:image` y la cartelera salen del
 * detalle. Eran 94 KB del archivo que la home baja en cada visita. Si un consumidor
 * nuevo la necesita, que vuelva por `imagenesPublicables` + `portadaDe` +
 * `urlSegura`, que es la respuesta única a «cuál es la imagen».
 */

/**
 * Las sesiones, **ordenadas por inicio**.
 *
 * El array del documento no garantiza orden: el formulario permite agregar filas
 * en cualquier orden y el botón de «generar N encuentros» las agrega al final.
 * Ordenar es del build —una vez— y no de cada consumidor: si lo hiciera cada
 * consumidor, el que se olvide muestra «Encuentro 3» antes que «Encuentro 1» y
 * nada falla.
 */
const sesionesDeIndice = (a: ActividadPublica): SesionDeIndice[] =>
  [...a.sesiones]
    .map((s) => ({
      inicio: s.inicio,
      fin: s.fin,
      cancelada: s.cancelada,
      ...(s.horarioAConfirmar ? { horarioAConfirmar: true as const } : {}),
    }))
    .sort((x, y) => x.inicio.localeCompare(y.inicio));

/**
 * Los slugs de lugar de **todas** las sedes de la actividad — B-966.
 *
 * Se deriva de `modalidades[]` y no de la `sede` derivada, que es todo el punto.
 * Las filas sin sede (virtuales) no aportan nada, y los vacíos no entran: un `''`
 * en la lista haría que `pasaEje` matcheara contra un filtro vacío.
 *
 * Los valores ya vienen normalizados de `sedePublica`, así que acá no se vuelve a
 * slugificar — si se hiciera, sería una segunda derivación de lo mismo, que es la
 * clase de B-88 que este cambio justamente vino a cerrar en el índice.
 */
const zonasDe = (a: ActividadPublica): ZonasDeIndice => {
  const filas = a.modalidades.map((m) => m.sede).filter((sede) => sede !== null);
  /*
   * **El default de lectura de un documento sin la lista de modalidades** (D-26).
   * `toPublic` hace `a.modalidades ?? []`, así que un documento anterior a B-224
   * llega acá con la lista vacía y su `sede` derivada puesta: sin este `?? `, la
   * actividad dejaría de aparecer bajo **cualquier** filtro de lugar, que es
   * justo la regresión que este cambio vino a evitar en la otra dirección.
   *
   * Es el mismo patrón, con el mismo motivo, que `geografiaDeTodasLasSedes` en
   * `filtrosActividades.ts` (el lado del panel).
   */
  const sedes = filas.length > 0 ? filas : a.sede ? [a.sede] : [];
  const unicos = (saca: (s: NonNullable<ActividadPublica['modalidades'][number]['sede']>) => string) => [
    ...new Set(sedes.map(saca).filter(Boolean)),
  ];
  return {
    provincia: unicos((s) => s.provincia),
    barrio: unicos((s) => s.barrio),
    ciudad: unicos((s) => s.ciudad),
  };
};

/** Una `ActividadPublica` recortada a lo que el listado necesita. */
export const entradaDeIndice = (
  a: ActividadPublica,
  /**
   * Roadmap 1.5 — la etiqueta de un organizador en `/opciones/organizador`. La
   * lista no viaja al índice (`TAXONOMIAS_FUERA_DEL_INDICE`), así que el nombre se
   * resuelve acá, al armarlo. Sin resolver, sale el nombre guardado.
   */
  etiquetaDeOrganizador: (slug: string) => string | null | undefined = () => null,
): EntradaDeIndice => ({
  id: a.id,
  slug: a.slug,
  titulo: a.titulo,
  tipo: a.tipo,
  resumen: resumenDe(a.descripcion),
  modalidad: a.modalidad,
  // Los valores, no las filas: el filtro no necesita la sede de cada una.
  modalidades: modalidadesQueOfrece(a.modalidades),
  sede: a.sede
    ? {
        nombre: a.sede.nombre,
        // Ya viene normalizada de `sedePublica`: acá solo se copia.
        provincia: a.sede.provincia,
        barrio: a.sede.barrio,
        ciudad: a.sede.ciudad,
      }
    : null,
  zonas: zonasDe(a),
  arancel: { tipo: a.arancel.tipo, monto: a.arancel.monto ?? null },
  organizador: nombreDeOrganizador(a.organizador, etiquetaDeOrganizador),
  organizadorSlug: a.organizador.slug,
  tallerista: a.tallerista?.nombre ?? null,
  tags: a.tags,
  destacado: a.destacado,
  creadoEn: a.creadoEn,
  esCiclo: a.esCiclo,
  online: a.online ? { plataforma: a.online.plataforma } : null,
  sesiones: sesionesDeIndice(a),
  inscripcion: {
    requiere: a.inscripcion.requiere,
    cupo: a.inscripcion.cupo,
    cierraEn: a.inscripcion.cierraEn,
    completo: a.inscripcion.completo,
  },
  searchText: a.searchText,
});

/**
 * El archivo entero.
 *
 * Las opciones viajan **en el mismo archivo** (§4.4) para que los chips de filtro
 * no tengan nada cableado: al agregar una etiqueta aparece sola en los filtros.
 * Por eso el rebuild se dispara también cuando cambia `/opciones/*` (§8, trampa 8).
 */
export const construirIndice = ({
  actividades,
  opciones,
  version,
  generadoEn,
}: {
  actividades: readonly ActividadPublica[];
  opciones: Partial<Record<CampoTaxonomia, ValorOpcion[]>>;
  version: string;
  generadoEn: string;
}): Indice => ({
  generadoEn,
  version,
  opciones: Object.fromEntries(
    Object.entries(opciones)
      .filter(([campo]) => !TAXONOMIAS_FUERA_DEL_INDICE.includes(campo as CampoTaxonomia))
      .map(([campo, valores]) => [campo, opcionesPublicas(valores ?? [])]),
  ),
  actividades: actividades.map((a) =>
    entradaDeIndice(a, (slug) => (opciones.organizador ?? []).find((o) => o.slug === slug)?.label),
  ),
  encuentros: encuentrosDelIndice(actividades, generadoEn),
});

// ─────────────────────────────────────────────────────────────────
// El índice partido: lo vigente y lo pasado — B-2191, D-1276
// ─────────────────────────────────────────────────────────────────

/** El archivo con lo que terminó antes del mes pasado. Lo leen `/pasadas` y los favoritos. */
export const RUTA_INDICE_PASADO = '/pasadas.json';

/**
 * El mes desde el que una actividad sigue en `/events.json`: **el mes pasado**,
 * en hora argentina, contado desde el `generadoEn` del build. Decisión del dueño
 * del 2026-10-19: el filtro «Cuándo» de la home ofrece desde el mes pasado; lo
 * anterior se busca en «Lo que ya pasó».
 */
export const mesDeCorte = (generadoEn: string): string => {
  const d = new Date(generadoEn);
  // Sin fecha legible (el build local sin credenciales) no se parte nada: `''` es
  // menor que cualquier clave de mes, así que todo queda vigente, como antes.
  if (Number.isNaN(d.getTime())) return '';
  return mesDesplazado(claveDeMes(d), -1);
};

/**
 * ¿La entrada sigue en el índice de la home? Sí si **alguna** fecha de alguna
 * sesión —inicio o fin, cancelada o no— cae en el mes de corte o después, o si no
 * tiene fechas. Mirar todas y no solo la última hace que un ciclo con un encuentro
 * en el mes de corte quede entero en la home, que es donde el filtro lo busca.
 */
export const esVigente = (e: EntradaDeIndice, corte: string): boolean => {
  const fechas = e.sesiones.flatMap((s) => [s.inicio, s.fin]).filter(Boolean);
  if (fechas.length === 0) return true;
  return fechas.some((iso) => {
    const d = new Date(iso);
    return !Number.isNaN(d.getTime()) && claveDeMes(d) >= corte;
  });
};

/**
 * **El índice en dos archivos** — B-2191, D-1276.
 *
 * `/events.json` llevaba todo el histórico: con 519 actividades, 382 ya
 * terminadas, y la home lo baja en cada visita. Ahora `vigente` va a
 * `/events.json` —la home sigue haciendo **un solo pedido**, §2.5— y `pasado` a
 * `/pasadas.json`. Los dos tienen la misma forma y las mismas opciones, para que
 * quien necesite todo (`/pasadas`, los favoritos, la frescura) los una con
 * `unirIndices` sin saber cómo se partió.
 *
 * El eje de encuentros (B-99) va solo en el vigente: es lo que alimenta «¿Qué hay
 * ahora?», y lo pasado no tiene nada que decirle.
 */
export const separarIndice = (indice: Indice): { vigente: Indice; pasado: Indice } => {
  const corte = mesDeCorte(indice.generadoEn);
  const vigentes = indice.actividades.filter((e) => esVigente(e, corte));
  const pasadas = indice.actividades.filter((e) => !esVigente(e, corte));
  return {
    vigente: { ...indice, actividades: vigentes },
    pasado: { ...indice, actividades: pasadas, encuentros: [] },
  };
};

/**
 * Los dos archivos, juntos otra vez. Si uno no llegó (`null`), se usa el otro: un
 * `/pasadas.json` caído no puede dejar sin nada a quien solo buscaba algo de ahora.
 */
export const unirIndices = (vigente: Indice | null, pasado: Indice | null): Indice | null => {
  if (!vigente) return pasado;
  if (!pasado) return vigente;
  return { ...vigente, actividades: [...vigente.actividades, ...pasado.actividades] };
};
