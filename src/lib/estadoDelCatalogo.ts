import { admiteMonto } from '@/lib/arancel';
import { urlSegura } from '@/lib/enlaceSeguro';
import { tieneFuturo } from '@/lib/filtrosActividades';
import { geografiaQueNoCierra } from '@/lib/geografia.mjs';
import { faltaElFlyer, imagenesDe } from '@/lib/imagenes';
import { modalidadesQueOfrece } from '@/lib/modalidades';
import { organizadorDeRelleno } from '@/lib/organizadorDeRelleno';
import { instanteDeTimestamp } from '@/lib/sesiones';
import { ESTADOS, MODALIDADES } from '@/types/actividad';
import type { Actividad, ActividadConId, Estado, Modalidad } from '@/types/actividad';

/**
 * El estado del catálogo: lo que se sabe **sin medir a nadie** — B-370, D-860.
 *
 * Es el primer tramo de [`docs/16-analitica-del-sitio.md`](../../docs/16-analitica-del-sitio.md),
 * y el único que se podía construir sin una decisión del dueño. El pedido era un
 * tablero de estadísticas del sitio; el hecho que lo reordena es que **el sitio
 * público no mide nada**, así que no hay visitas que mostrar. Lo que sí hay es el
 * catálogo, y agrupado contesta tres de las diez preguntas del documento —qué se
 * ofrece, qué de eso no se puede usar, y qué está incompleto— que son justo las
 * que se convierten en trabajo del día siguiente.
 *
 * **Puro y con el reloj como parámetro**, como `filtrosActividades.ts` y
 * `functions/rebuild.js`: un test no puede depender de qué día es hoy, y todo lo
 * de acá depende de la hora (qué ya pasó, qué inscripción cerró, qué quedó
 * esperando).
 *
 * **No hay ninguna derivación nueva de «¿ya pasó?».** `tieneFuturo` viene de
 * `filtrosActividades.ts`, que a su vez delega en `proximaVentana` de
 * `sesiones.ts`, que es la misma aritmética que usa el sitio público. Si esto la
 * escribiera por su cuenta, el tablero podría decir «ya pasó» de una actividad
 * que el listado sigue mostrando arriba y nada fallaría — la clase de bug de
 * B-88, con la agravante de que el tablero existe justamente para que el dueño
 * le crea.
 *
 * **Las etiquetas no se resuelven acá.** Los repartos devuelven **slugs**; la
 * etiqueta sale de `/opciones/*` y la resuelve quien pinta (§4.1). Es lo mismo
 * que hace `opcionesPresentes` y por el mismo motivo: renombrar un label no
 * puede obligar a tocar este módulo.
 */

// ── Los umbrales, con su motivo ────────────────────────────────────

/**
 * Piso de largo de la descripción de una actividad publicada.
 *
 * **No es `LARGO_RESUMEN` de `eventsJson.ts` y no se importa de ahí**, aunque
 * los dos números hablen de la misma descripción: aquél es un **corte** —hasta
 * dónde se recorta para la `meta description`— y éste es un **piso**. Que el
 * corte útil pase de 160 a 180 no dice nada sobre cuándo una descripción es
 * demasiado corta, así que atarlos sería acoplar dos decisiones que no se mueven
 * juntas.
 *
 * 80 es la mitad de ese corte: por debajo, la descripción entera entra en el
 * resultado de Google y aun así sobra lugar, o sea que el resultado sale flaco
 * justo en la página por la que el proyecto existe (§2.3 del `CLAUDE.md`).
 */
export const MINIMO_DESCRIPCION = 80;

/** Cuántos días sin tocarse convierten un borrador en trabajo abandonado. */
export const DIAS_ESPERANDO = 30;

/** La ventana de «lo que se viene» del tablero. */
export const DIAS_PROXIMOS = 30;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

// ── Los avisos ─────────────────────────────────────────────────────

/**
 * Las fricciones detectables **sin medir a ningún visitante** (§4 del documento).
 *
 * El orden de esta lista es el orden en que se muestran, y es por **gravedad**,
 * no por cantidad: arriba está lo que le hace perder algo a alguien de afuera
 * (escribir y que no le contesten), abajo lo que nos hace perder algo a nosotros
 * (trabajo hecho que no rinde).
 *
 * **No hay un aviso de «ya pasó» (D-273, sacaba lo que D-270 había reencuadrado).**
 * Se probó —primero como fricción, después reformulado a «Terminaron y pasaron
 * al archivo»— y no servía: listaba **toda** actividad publicada sin fecha
 * futura, o sea el archivo entero, que sólo crece. Para la mayoría (las
 * actividades únicas) no hay ninguna acción, y el único caso accionable —un
 * ciclo que vuelve y necesita fechas nuevas— no se puede distinguir del resto
 * con los datos que hay. El archivo ya vive en `/pasadas`; el tablero no lo
 * re-lista como pendiente. La cobertura «cuántas publicadas tienen fecha
 * futura» (un número acotado, no una lista) sí queda: dice lo mismo sin crecer.
 */
export const CLASES_DE_AVISO = [
  'inscripcion-cerrada',
  'lugar-que-no-cierra',
  'organizador-que-no-es',
  'sin-flyer',
  'sin-etiquetas',
  'descripcion-corta',
  'web-que-no-enlaza',
  'esperando',
] as const;
export type ClaseDeAviso = (typeof CLASES_DE_AVISO)[number];

/** Una actividad señalada por un aviso. Lo mínimo para nombrarla y abrirla. */
export interface ActividadSenalada {
  id: string;
  titulo: string;
}

export interface Aviso {
  clase: ClaseDeAviso;
  /** Qué pasa, en el idioma de quien organiza. */
  titulo: string;
  /** Qué cuesta que pase. Es la mitad que hace que el aviso se atienda. */
  porque: string;
  actividades: ActividadSenalada[];
}

/**
 * El texto de cada aviso. Vive acá y no en el componente por lo mismo que
 * `ETIQUETA_ESTADO`: es parte de qué significa el aviso, y si lo escribe la
 * pantalla, un aviso nuevo puede quedar sin explicación y nada falla.
 */
const TEXTO: Record<ClaseDeAviso, { titulo: string; porque: string }> = {
  'inscripcion-cerrada': {
    titulo: 'Publicadas con la inscripción ya cerrada y encuentros por venir',
    porque:
      'El sitio las sigue ofreciendo. Alguien va a escribir y no va a poder entrar.',
  },
  /**
   * Roadmap 5.3 — la regla es `geografiaQueNoCierra` (`geografia.mjs`), sobre
   * **cada** fila de «Dónde» y no sobre la sede derivada: una actividad con una
   * fila bien y otra cruzada publica mal la segunda. Solo las que tienen fecha por
   * venir, porque el dueño decidió que lo pasado no se corrige (B-1124).
   *
   * **Va segundo** por el criterio de la lista —lo que le hace perder algo a
   * alguien de afuera—: el daño principal no es que no se encuentre filtrando
   * (eso es `sin-etiquetas`, más abajo), es que alguien vaya a otro lugar.
   */
  /**
   * Lo que enseñó B-2178: «A conf», «Buscando», una cuenta de Instagram, el barrio
   * o la ciudad cargados como organizador. La regla es `organizadorDeRelleno`. Va
   * después del lugar: es una página pública mal y una línea «Organiza» que no
   * dice quién, pero no manda a nadie a otro lugar.
   */
  'organizador-que-no-es': {
    titulo: 'Publicadas con un organizador que no es un organizador',
    porque:
      'Dice «A conf», «Buscando», una cuenta de Instagram o el barrio en vez de quién organiza. ' +
      'La ficha no dice quién la hace, y el organizador sale con página propia en el sitio. ' +
      'Corregilo en «Quién».',
  },
  'lugar-que-no-cierra': {
    titulo: 'Publicadas con un lugar que no cierra',
    porque:
      'El barrio, la ciudad y la provincia se contradicen (un barrio porteño en otra ciudad, ' +
      'una provincia como barrio): el sitio muestra un lugar equivocado, y alguien puede ir ' +
      'adonde no es. Tampoco aparece al filtrar por el lugar de verdad.',
  },
  'sin-flyer': {
    titulo: 'Publicadas sin imagen',
    porque:
      'No aparecen en la cartelera, y el link compartido sale con la imagen genérica del sitio.',
  },
  'sin-etiquetas': {
    titulo: 'Publicadas sin etiquetas',
    porque: 'Están en el sitio pero no se encuentran filtrando por etiqueta.',
  },
  'descripcion-corta': {
    titulo: 'Publicadas con una descripción muy corta',
    porque:
      `Menos de ${MINIMO_DESCRIPCION} caracteres: el resultado en Google queda flaco y ` +
      'es lo que decide el clic.',
  },
  /**
   * B-813 — el único de los cuatro avisos de Google que **sí** es un defecto
   * nuestro, y el motivo de que sea el único está en el docblock de `enGoogle`.
   *
   * No es «al organizador le falta la web»: es que **hay una cargada y no
   * sirve**. Alguien la escribió, y las tres salidas la tiran sin decir nada —
   * la página de detalle cae a texto plano, el JSON-LD no emite `organizer.url`
   * y el texto para redes tampoco la enlaza—. `organizador.web` es texto libre
   * de verdad (`schema.ts` lo valida como texto opcional, no como URL), así que
   * nada lo frena en la carga.
   */
  'web-que-no-enlaza': {
    titulo: 'Publicadas con una web del organizador que no enlaza',
    porque:
      'Está cargada pero no es una dirección: el sitio la muestra como texto y ' +
      'Google no la recibe. Suele ser una cuenta de Instagram o un mail pegado por error, o un espacio de más.',
  },
  esperando: {
    titulo: `Sin publicar y sin tocarse hace más de ${DIAS_ESPERANDO} días`,
    porque: 'Es trabajo ya hecho que no está rindiendo. Publicalo o descartalo.',
  },
};

// ── El resultado ───────────────────────────────────────────────────

/** Una tajada de un reparto: el slug y cuántas actividades lo tienen. */
export interface Tajada {
  valor: string;
  cantidad: number;
}

export interface EstadoDelCatalogo {
  total: number;
  /** En el orden de `ESTADOS`, no por cantidad: los estados tienen orden propio. */
  porEstado: Tajada[];
  /** Por cantidad y después alfabético: son taxonomías, no tienen orden natural. */
  porTipo: Tajada[];
  porArancel: Tajada[];
  /**
   * B-702 — dónde se concentra la programación presencial.
   *
   * Sale de **todas** las filas de «Dónde» (`modalidades[].sede.barrio`) y no de
   * `sede.barrio`, que es el derivado «la primera fila que tenga sede»: elegir
   * por posición del array es la trampa 2 con otra cara, y una actividad que se
   * dicta en Almagro los martes y en Boedo los jueves está en los dos barrios.
   *
   * **Cada actividad cuenta una sola vez por barrio** aunque tenga dos filas
   * ahí, así que la cantidad de una tajada es «cuántas actividades hay en este
   * barrio» y no «cuántas filas». Pero una actividad **puede** estar en dos, así
   * que —igual que `porModalidad`— estas cantidades pueden sumar más que
   * `total`, y quien pinta tiene que decir sobre qué todo está repartiendo
   * (D-401).
   *
   * Las virtuales no aparecen: no tienen barrio, y meterlas como «sin barrio»
   * mezclaría dos preguntas (dónde se dicta lo presencial / cuánto es virtual,
   * que ya contesta `porModalidad`).
   */
  porBarrio: Tajada[];
  /**
   * En el orden de `MODALIDADES`. Cada actividad cuenta en **cada** forma que
   * ofrece (B-224), así que estas cantidades pueden sumar más que `total`.
   */
  porModalidad: Tajada[];
  ciclos: number;
  sueltas: number;
  encuentros: {
    total: number;
    porVenir: number;
    enLosProximosDias: number;
  };
  publicadas: {
    /** Las publicadas **vigentes** (con algo por venir): la base del tablero. */
    total: number;
    /** Todas las publicadas, pasadas incluidas. Solo para la cifra de contexto. */
    historicas: number;
    conFuturo: number;
    conFlyer: number;
    conEtiquetas: number;
    conDescripcionSuficiente: number;
    /**
     * B-703 — las tres proporciones de inscripción, sobre las publicadas.
     *
     * **No son un reparto y por eso no tienen torta** (D-401): son tres
     * preguntas de sí/no independientes —¿pide inscripción?, ¿declara cupo?,
     * ¿está llena?— y no las partes de un todo. Una torta sobre ellas sumaría
     * tres porcentajes que se solapan (una actividad puede estar en las tres) y
     * dibujaría más de una vuelta.
     *
     * `conCupo` y `completas` se cuentan **sobre las que piden inscripción**,
     * no sobre todas las publicadas: un cupo en una actividad de entrada libre
     * no significa nada, y el denominador equivocado es lo que convierte una
     * proporción en una mentira.
     */
    conInscripcion: number;
    conCupo: number;
    completas: number;
    /**
     * B-813 — cuánto del catálogo publica un **resultado enriquecido** en Google.
     *
     * ── Qué son estos tres números ────────────────────────────────────
     * Google muestra un evento con foto, con quién lo da y con precio; sin esos
     * campos muestra un link. El informe «Eventos» del 2026-09-08 avisaba por
     * cuatro (`performer` 65, `image` 49, `url` del organizador 24, `price` 20)
     * y los cuatro son **el dato que falta, no el campo**: `datosEstructurados`
     * los emite cuando están cargados (B-731). O sea que la pregunta no era del
     * markup sino de la carga, y este tablero es donde vive.
     *
     * ── Por qué son proporciones y no cuatro avisos ───────────────────
     * Es **D-273 otra vez**, el precedente escrito tres docblocks más arriba: un
     * aviso que lista 65 de 68 publicadas no es una lista de pendientes, es el
     * catálogo con otro nombre, y para casi ninguna de sus entradas hay algo que
     * hacer. Una obra de teatro leída en voz alta no tiene tallerista, la mitad
     * de los organizadores del circuito no tiene web, y **una actividad
     * arancelada sin monto es legítima** («a convenir», «según el cupo»): el
     * modelo dejó `arancel.monto` opcional a propósito (B-114) y que Google
     * avise no lo convierte en un error nuestro.
     *
     * Por eso van con `Proporcion` y no con `Cobertura` en la pantalla —la
     * distinción que ya existía: «12 de 20 piden inscripción» no tiene una
     * acción pendiente detrás, «8 de 20 sin imagen» sí— y por eso **no se
     * volvió obligatorio ningún campo**: cuatro obligatorios más en un
     * formulario de treinta y pico se llenan con «foto» y quedan peor que
     * vacíos, que es lo que D-440 ya decidió con el texto alternativo.
     *
     * El único que **sí** es un defecto —una web cargada que no enlaza— salió de
     * acá y es un aviso propio (`web-que-no-enlaza`).
     *
     * ── La cuarta, `image`, no está acá y no es un olvido ─────────────
     * Ya es la cobertura «Con imagen» de arriba y el aviso `sin-flyer`. Repetirla
     * sería una segunda derivación de la misma pregunta, que es justo lo que
     * B-813 pedía evitar.
     *
     * **Y desde B-854 esa frase es cierta y no una intención**: `faltaElFlyer`
     * —la función detrás de las dos— pasaba la URL por `.trim()` mientras el
     * `image` del JSON-LD la pasa por `urlSegura`, así que una portada legacy con
     * un valor no vacío pero inválido se contaba acá como «Con imagen» y no salía
     * a Google. Hoy las dos filtran con `urlSegura`, que es la misma función que
     * ya sostiene la fila de al lado (`conWebDelOrganizador`).
     *
     * ── Y por eso no hay una segunda lista de reglas ──────────────────
     * Cada número usa **la misma función que decide el JSON-LD**, no una copia:
     * `urlSegura` es la que produce `organizer.url`, `admiteMonto` es la que el
     * schema, el formulario y la descripción del evento ya comparten (B-114), y
     * el nombre del tallerista es la condición de `formADocumento` — y desde
     * B-854, también la de `detalleDeActividad`, que es la que de verdad decide
     * si el `performer` sale. Es la clase de B-88 evitada donde de verdad muerde:
     * si mañana el JSON-LD cambia de criterio, el tablero cambia con él.
     */
    enGoogle: {
      /** Con tallerista o invitado: lo que se publica como `performer`. */
      conQuienLaDa: number;
      /** Con una web del organizador que `urlSegura` acepta. */
      conWebDelOrganizador: number;
      /**
       * Denominador propio, como `conInscripcion`: solo las que **pueden**
       * llevar monto. Gratis y a la gorra no lo admiten (el schema las rechaza),
       * así que contarlas como «sin precio» sería el denominador equivocado que
       * convierte una proporción en una mentira.
       */
      admitenMonto: number;
      conMonto: number;
    };
  };
  /** Solo los que tienen al menos una actividad, en el orden de `CLASES_DE_AVISO`. */
  avisos: Aviso[];
}

// ── Los cálculos ───────────────────────────────────────────────────

const senalar = (a: ActividadConId): ActividadSenalada => ({ id: a.id, titulo: a.titulo });

/** Alfabético por título, para que el mismo catálogo dé siempre la misma lista. */
const porTitulo = (a: ActividadSenalada, b: ActividadSenalada): number =>
  a.titulo.localeCompare(b.titulo, 'es');

/**
 * Reparto por un valor único, ordenado por cantidad y desempatado alfabético.
 *
 * El desempate no es cosmético: sin él, dos tipos con la misma cantidad se
 * ordenan por el orden de llegada de `listarActividades()`, que no está
 * garantizado — así que el tablero se reordenaría solo entre dos recargas. Es la
 * misma razón por la que `opcionesPresentes` no deja que el orden salga de los
 * datos.
 */
const repartir = (valores: string[]): Tajada[] => {
  const cuenta = new Map<string, number>();
  for (const v of valores) {
    if (!v) continue;
    cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  }
  return [...cuenta.entries()]
    .map(([valor, cantidad]) => ({ valor, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad || a.valor.localeCompare(b.valor, 'es'));
};

/** Reparto sobre un vocabulario fijo: el orden es el del vocabulario. */
const repartirFijo = <T extends string>(valores: T[], vocabulario: readonly T[]): Tajada[] => {
  const cuenta = new Map<string, number>();
  for (const v of valores) cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  return vocabulario
    .map((valor) => ({ valor, cantidad: cuenta.get(valor) ?? 0 }))
    .filter((t) => t.cantidad > 0);
};

const descripcionCorta = (a: ActividadConId): boolean =>
  (a.descripcion ?? '').trim().length < MINIMO_DESCRIPCION;

/**
 * ¿La inscripción de esta actividad ya cerró?
 *
 * **`inscripcion.completo` no entra acá a propósito.** Que una actividad esté
 * llena y siga mostrando el canal de inscripción es el comportamiento que B-97
 * decidió, y con motivo escrito: «siempre hay lista de espera y las bajas
 * existen — esconder el canal convierte una baja en un lugar que se pierde». O
 * sea que no es una fricción, y meterlo acá convertiría una decisión tomada en un
 * aviso a resolver.
 */
const inscripcionCerrada = (a: ActividadConId, ahora: Date): boolean => {
  if (!a.inscripcion?.requiere) return false;
  const cierra = instanteDeTimestamp(a.inscripcion.cierra);
  return cierra !== null && cierra.getTime() < ahora.getTime();
};

/**
 * ¿Esta actividad dice quién la da? — B-813, lo que sale como `performer`.
 *
 * La condición es **el nombre**, no el objeto: `formADocumento` ya escribe
 * `tallerista: null` cuando no hay nombre («el tallerista solo tiene sentido si
 * tiene nombre», `actividades.ts`), así que mirar el objeto contaría de más
 * cualquier documento anterior a esa regla.
 *
 * **Y el `performer` se decidía mirando el objeto** hasta B-854, o sea que este
 * número estaba bien y la salida estaba mal: un documento con la cáscara vacía no
 * se contaba acá y publicaba `performer: { name: '' }` igual. Hoy
 * `detalleDeActividad` mira el nombre, así que las dos dicen lo mismo.
 *
 * **Exportadas desde B-813, las cuatro de acá abajo** (ésta, `webCargada`,
 * `webEnlazable` y `publicaPrecio`): la barra de guardar del formulario hace la
 * misma pregunta por una sola actividad (`lib/formulario/enGoogle.ts`) y la
 * contesta con estas funciones, no con una copia (D-88). Por eso reciben solo el
 * campo que miran y no la actividad entera: el formulario no es un documento.
 */
export const diceQuienLaDa = (a: Pick<Actividad, 'tallerista'>): boolean =>
  (a.tallerista?.nombre ?? '').trim() !== '';

/** Hay algo escrito en la web del organizador, sirva o no. */
export const webCargada = (a: Pick<Actividad, 'organizador'>): boolean =>
  (a.organizador?.web ?? '').trim() !== '';

/**
 * ¿La web del organizador se puede enlazar? — con `urlSegura`, que es **la misma
 * función** que produce el `organizer.url` del JSON-LD y el `href` de la página.
 * Un tercer criterio acá y el tablero diría «tiene web» de algo que el sitio
 * muestra como texto plano.
 */
export const webEnlazable = (a: Pick<Actividad, 'organizador'>): boolean =>
  urlSegura(a.organizador?.web) !== null;

/**
 * ¿Esta actividad publica un precio? — la regla del `Offer`, entera.
 *
 * `gratis` emite `price: '0'` sin monto cargado; el resto necesita el número. Es
 * la condición de `datosEstructurados` dicha con los mismos dos datos.
 */
export const publicaPrecio = (a: Pick<Actividad, 'arancel'>): boolean =>
  a.arancel?.tipo === 'gratis' || a.arancel?.monto != null;

/**
 * Los barrios en los que se dicta una actividad, **sin repetir** — B-702.
 *
 * Es el hermano de `modalidadesQueOfrece` un campo más abajo, y por el mismo
 * motivo: la lista real de lugares es `modalidades[]`, no el `sede` derivado. El
 * `Set` es lo que hace que dos filas en Almagro cuenten una vez.
 *
 * Se cae a `sede` solo si no hay ninguna fila, que es la forma de los documentos
 * anteriores a B-224 — el mismo respaldo que usa `porModalidad`.
 */
/** Las sedes de todas las filas de «Dónde», o la derivada si el documento es anterior a B-224. */
const sedesDe = (a: ActividadConId) => {
  const filas = a.modalidades ?? [];
  return filas.length > 0 ? filas.map((f) => f.sede) : [a.sede];
};

const barriosQueOfrece = (a: ActividadConId): string[] => {
  const barrios = sedesDe(a)
    .map((sede) => (sede?.barrio ?? '').trim())
    .filter((barrio) => barrio !== '');
  return [...new Set(barrios)];
};

/** Los encuentros que de verdad pueden pasar: ni cancelados, ni de una cancelada. */
const encuentrosVivos = (actividades: ActividadConId[]): [Date, Date][][] =>
  actividades
    .filter((a) => a.estado !== 'cancelado')
    .map((a) =>
      (a.sesiones ?? [])
        .filter((s) => !s.cancelada)
        .map((s) => ({ inicio: instanteDeTimestamp(s.inicio), fin: instanteDeTimestamp(s.fin) }))
        .filter((v): v is { inicio: Date | null; fin: Date } => v.fin !== null)
        .map((v) => [v.inicio ?? v.fin, v.fin] as [Date, Date]),
    );

/**
 * El estado del catálogo, agrupado desde la misma lista que el listado del panel
 * ya tiene en memoria: **cero lecturas de Firestore de más**.
 */
export const estadoDelCatalogo = (
  actividades: ActividadConId[],
  ahora: Date,
): EstadoDelCatalogo => {
  /*
   * **Solo lo actual o futuro** — decisión del dueño (2026-12-03): «en el estado
   * del catálogo y todo lo que falta siempre tienen que ser eventos actuales o
   * futuros; lo que pasó ya no sirve arreglarlo». Extiende a todo el tablero lo
   * que B-1124 había decidido para tres avisos. Una actividad sin ningún
   * encuentro cargado (un borrador a medio hacer) cuenta como vigente: todavía
   * no pasó nada.
   */
  const vigente = (a: ActividadConId) => tieneFuturo(a, ahora) || (a.sesiones ?? []).length === 0;
  const todasLasPublicadas = actividades.filter((a) => a.estado === 'publicado');
  actividades = actividades.filter(vigente);
  const publicadas = actividades.filter((a) => a.estado === 'publicado');
  /** B-703 — el subconjunto sobre el que `conCupo` y `completas` significan algo. */
  const conInscripcion = publicadas.filter((a) => a.inscripcion?.requiere === true);
  /** B-813 — el subconjunto sobre el que «tiene precio» significa algo. */
  const admitenMonto = publicadas.filter((a) => admiteMonto(a.arancel?.tipo ?? ''));
  const ventanas = encuentrosVivos(actividades).flat();
  const limite = ahora.getTime() + DIAS_PROXIMOS * MS_POR_DIA;
  const viejo = ahora.getTime() - DIAS_ESPERANDO * MS_POR_DIA;

  const candidatos: Record<ClaseDeAviso, ActividadConId[]> = {
    // El peor de los seis: el sitio ofrece algo a lo que no se puede entrar.
    'inscripcion-cerrada': publicadas.filter((a) => inscripcionCerrada(a, ahora)),
    'lugar-que-no-cierra': publicadas.filter((a) =>
      sedesDe(a).some((s) => geografiaQueNoCierra(s) !== null),
    ),
    'organizador-que-no-es': publicadas.filter(
      (a) =>
        organizadorDeRelleno(
          a.organizador?.nombre,
          sedesDe(a).flatMap((s) => [s?.barrio ?? '', s?.ciudad ?? '']).filter(Boolean),
        ) !== null,
    ),
    'sin-flyer': publicadas.filter((a) => faltaElFlyer(imagenesDe(a))),
    'sin-etiquetas': publicadas.filter((a) => (a.tags ?? []).length === 0),
    'descripcion-corta': publicadas.filter(descripcionCorta),
    // B-813 — cargada **y** rota. Sin la primera mitad esto listaría a los
    // organizadores que simplemente no tienen web, que no es un defecto.
    'web-que-no-enlaza': publicadas.filter((a) => webCargada(a) && !webEnlazable(a)),
    esperando: actividades.filter(
      (a) =>
        (a.estado === 'borrador' || a.estado === 'pendiente') &&
        (instanteDeTimestamp(a.updatedAt)?.getTime() ?? Number.POSITIVE_INFINITY) < viejo,
    ),
  };

  return {
    total: actividades.length,
    porEstado: repartirFijo(
      actividades.map((a) => a.estado),
      ESTADOS as readonly Estado[],
    ),
    porTipo: repartir(actividades.map((a) => a.tipo)),
    porArancel: repartir(actividades.map((a) => a.arancel?.tipo ?? '')),
    // B-702 — una fila por barrio ofrecido, sin repetir dentro de la misma
    // actividad. Como `porModalidad`, puede sumar más que `total`.
    porBarrio: repartir(actividades.flatMap(barriosQueOfrece)),
    // B-224 — cada actividad cuenta en **cada forma que ofrece**, con la misma
    // regla que el desplegable del listado (`modalidadesQueOfrece`): una con una
    // fila presencial y otra virtual cuenta en las tres. Contar solo la
    // resultante mentiría acá — «2 híbridas» no dice cuántas se pueden hacer
    // desde casa. La consecuencia, que la pantalla tiene que decir: estas
    // cantidades **suman más que el total**.
    porModalidad: repartirFijo(
      actividades.flatMap((a) =>
        modalidadesQueOfrece(a.modalidades ?? [{ modalidad: a.modalidad }]),
      ),
      MODALIDADES as readonly Modalidad[],
    ),
    ciclos: actividades.filter((a) => a.esCiclo).length,
    sueltas: actividades.filter((a) => !a.esCiclo).length,
    encuentros: {
      total: ventanas.length,
      porVenir: ventanas.filter(([, fin]) => fin.getTime() >= ahora.getTime()).length,
      enLosProximosDias: ventanas.filter(
        ([inicio, fin]) =>
          fin.getTime() >= ahora.getTime() && inicio.getTime() <= limite,
      ).length,
    },
    publicadas: {
      total: publicadas.length,
      // Las publicadas de siempre, para la cifra de contexto: el resto del
      // tablero ya no las cuenta.
      historicas: todasLasPublicadas.length,
      conFuturo: publicadas.filter((a) => tieneFuturo(a, ahora)).length,
      conFlyer: publicadas.filter((a) => !faltaElFlyer(imagenesDe(a))).length,
      conEtiquetas: publicadas.filter((a) => (a.tags ?? []).length > 0).length,
      conDescripcionSuficiente: publicadas.filter((a) => !descripcionCorta(a)).length,
      // B-703 — el denominador de las dos últimas es `conInscripcion`, no
      // `publicadas`: un cupo en una actividad de entrada libre no dice nada.
      conInscripcion: conInscripcion.length,
      conCupo: conInscripcion.filter((a) => (a.inscripcion?.cupo ?? 0) > 0).length,
      completas: conInscripcion.filter((a) => a.inscripcion?.completo === true).length,
      // B-813 — tres proporciones, no tres avisos: ver el docblock de `enGoogle`.
      enGoogle: {
        conQuienLaDa: publicadas.filter(diceQuienLaDa).length,
        conWebDelOrganizador: publicadas.filter(webEnlazable).length,
        admitenMonto: admitenMonto.length,
        // Sobre `admitenMonto` y no sobre `publicadas`, y con la regla completa
        // del `Offer`: adentro de ese subconjunto `gratis` no existe, así que
        // esto es «tiene el número», dicho con la única derivación que hay.
        conMonto: admitenMonto.filter(publicaPrecio).length,
      },
    },
    avisos: CLASES_DE_AVISO.filter((clase) => candidatos[clase].length > 0).map((clase) => ({
      clase,
      titulo: TEXTO[clase].titulo,
      porque: TEXTO[clase].porque,
      actividades: candidatos[clase].map(senalar).sort(porTitulo),
    })),
  };
};

/**
 * Porcentaje entero para el ancho de una barra. `0` cuando no hay total, en vez
 * de `NaN`: un catálogo vacío tiene que dibujar barras de cero y no romper la
 * pantalla.
 */
export const porcentaje = (parte: number, total: number): number =>
  total > 0 ? Math.round((parte / total) * 100) : 0;
