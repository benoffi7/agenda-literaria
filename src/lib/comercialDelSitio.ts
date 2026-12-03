/**
 * El contenido de `/anunciar` — la sección comercial del sitio (B-770).
 *
 * ── Qué se ofrece, y qué NO se ofrece ─────────────────────────────────────
 * Se ofrece **espacio en el sitio** a cafés, librerías y espacios culturales, y
 * la acción es **un mail**. **Desde B-2231 (D-1279) ese espacio existe y se
 * dice cuál es**: un banner propio —imagen y link— en lugares fijos del sitio
 * (`QUE_SE_OFRECE`), con fechas. Lo que la página afirma de él es lo que hace el
 * código: sin red de anuncios ni píxeles de terceros (las piezas solo pueden
 * venir del bucket del proyecto). Y con un informe de vistas y toques, que cuenta
 * el contador propio (`functions/contador-de-vidriera.js`): sin cookies, sin
 * guardar nada de quien mira, y con números **mínimos**.
 *
 * No hay formulario —el sitio es estático y no hay nada que reciba uno—, no hay alta de cuenta y **no hay planes ni precios**: eso
 * último es una instrucción del dueño y no un olvido. Una tabla de «Básico / Pro
 * / Premium» en una página pública le saca la negociación de las manos a quien
 * tiene que negociar, y encima habría que inventar los tres nombres y los tres
 * números.
 *
 * ── Por qué el texto vive acá y no en el `.astro` ─────────────────────────
 * Por lo mismo que `ayudaDelSitio.ts`, `contactoDelSitio.ts` y `suscripcion.ts`:
 * porque **lo que hay que verificar es el texto**, y esta página tiene una
 * propiedad que ninguna otra del sitio necesita —**no puede afirmar un número de
 * audiencia**— que solo se puede afirmar sobre datos.
 *
 * El sitio empezó a medir el 2026-09-03 (B-372, B-373), y la tentación de la
 * página comercial es exactamente la de escribir «miles de lectores» porque suena
 * mejor que la verdad. **Desde B-771 hay un número, y sale de un dato**: la
 * audiencia del último mes cerrado, armada por `bloqueDeAudiencia` (abajo). Lo
 * escrito a mano sigue sin poder afirmar ninguno. Eso sería inventar, que es lo que este repo lleva media docena de
 * decisiones evitando (D-138, D-159, D-272: mejor un dato ausente que uno que
 * miente). `tests/comercial-del-sitio.test.ts` barre el texto buscando cifras de
 * audiencia y palabras de volumen, así que la próxima versión de esta página no
 * las puede meter sin que algo se ponga en rojo.
 *
 * ── La dirección no se escribe acá ────────────────────────────────────────
 * El `mailto:` sale de `enlaces.ts` (`urlDeContactoComercial`), que es el único
 * lugar donde vive la casilla del proyecto (B-228). Ver ahí por qué esto **no**
 * es un tercer `MOTIVO_DE_CONTACTO`.
 *
 * ── Tono ──────────────────────────────────────────────────────────────────
 * El de `/ayuda`: directo, concreto, en segunda persona. Sin jerga de marketing
 * —ni «potenciá tu marca» ni «sinergia» ni «audiencia calificada»—, que además de
 * sonar a otro sitio es lo que se escribe cuando no se tiene nada concreto que
 * decir. Acá hay cosas concretas que decir, y son verificables.
 */
import { ASUNTO_COMERCIAL, urlDeContactoComercial } from '@/lib/enlaces';
import { RUTA_CONTACTO, RUTA_SUMAR_LUGAR } from '@/lib/rutasPublicas';
import { nombreDeMes } from '@/lib/meses';
import { SLOTS_ACTIVOS, type IdDeSlot } from '@/lib/publicidad/slots';

/**
 * Un bloque de la página: un título corto y uno o dos párrafos.
 *
 * `id` es el ancla de la sección (`/anunciar#publico`) y **no se renombra**:
 * puede estar linkeado desde un mail.
 */
export interface BloqueComercial {
  id: string;
  titulo: string;
  texto: string;
}

/** La acción de la página: el mail, con el asunto ya puesto. */
export interface AccionComercial {
  /** Lo que dice el botón. */
  etiqueta: string;
  /** El asunto con el que llega el mail. Se muestra para que se sepa. */
  asunto: string;
  /** El `mailto:` armado. Nunca se escribe a mano. */
  href: string;
}

// ───────────────────────────────────────────────────────────────────────────
// El título y la descripción
// ───────────────────────────────────────────────────────────────────────────

/**
 * El nombre de la página, y **la única copia**: es el `<h1>` y es la primera
 * mitad del `<title>` (la segunda la pone `NOMBRE`, que por regla del repo no se
 * escribe literal en ninguna plantilla — D-141).
 */
export const TITULO_COMERCIAL = 'Anunciar en la agenda';

/**
 * La `meta description`, y **vive acá por el hallazgo del `auditor-privacidad`**.
 *
 * Estaba escrita en el marcado, y ahí quedaba fuera de `TEXTOS()` en el test: o
 * sea que el string **más leído** de esta salida —es el que Google muestra en el
 * resultado— era el único texto sin barrer. «Leída por miles de personas» en la
 * `meta description` habría salido en verde, que es exactamente el modo de falla
 * que este módulo existe para cerrar.
 */
export const DESCRIPCION_COMERCIAL =
  'Espacio para cafés, librerías y espacios culturales en una agenda que leen personas ' +
  'buscando talleres, clubes de lectura y presentaciones en Argentina.';

// ───────────────────────────────────────────────────────────────────────────
// La entrada
// ───────────────────────────────────────────────────────────────────────────

/**
 * Lo primero que se lee, y lo único que la página necesita que se entienda: **el
 * público de esta agenda y el de un café literario son el mismo**.
 *
 * Es el argumento entero y no necesita un número para pararse — lo que sí
 * necesita es no exagerarlo, así que dice qué busca esa gente y no cuánta es.
 */
export const ENTRADA_COMERCIAL =
  'A esta agenda entra gente que está buscando un taller de escritura, un club de lectura o una ' +
  'presentación, en una ciudad concreta y para las próximas semanas. Si tenés un café, una ' +
  'librería o un espacio cultural, es la misma gente que se sienta en tus mesas.';

// ───────────────────────────────────────────────────────────────────────────
// Por qué acá
// ───────────────────────────────────────────────────────────────────────────

/**
 * **Qué se ofrece** — B-2231, D-1279. Lo que existe desde que la publicidad tiene
 * lugar en el sitio, dicho como lo hace el código y sin un solo número que el
 * código no tenga:
 *
 *  - **los lugares** son los del catálogo (`lib/publicidad/slots.ts`) que están
 *    activos, y **la lista se deriva de ahí** (B-2244): escrita a mano decía
 *    «la home y las páginas de cada barrio y ciudad» cuando ya había siete
 *    lugares más. Se nombra la regla
 *    de dónde **no** sale —las fichas de Espacios y el detalle de una
 *    actividad—, porque es lo primero que pregunta una librería: si va a quedar
 *    pegada a la de enfrente;
 *  - **el informe** sale del contador propio, que anota la vista y el toque y
 *    no **guarda** nada de quien mira (la IP y el navegador se leen en memoria
 *    para el tope y los bots, y se olvidan; B-2239), y dice números
 *    **mínimos**, porque lo que frena un bloqueador queda afuera. Prometer
 *    «exactos» sería afirmar algo que la medición no puede sostener;
 *  - **sin red de anuncios ni píxeles**: es lo que el código hace (no hay un
 *    script de terceros para esto), así que se puede afirmar.
 */
/**
 * **Cómo se nombra cada lugar en `/anunciar`** — B-2244. Un `Record` sobre
 * todos los ids y no solo los activos: un lugar nuevo en el catálogo no compila
 * hasta que alguien escriba cómo se le dice a un anunciante, y el día que se
 * activa entra solo a la página. El nombre del panel (`Slot.nombre`) no sirve:
 * está escrito para quien carga, no para quien compra.
 */
export const LUGAR_PARA_ANUNCIANTES: Readonly<Record<IdDeSlot, string>> = {
  'home-listado': 'el listado de la portada',
  'hub-barrio': 'las páginas de cada barrio',
  'hub-ciudad': 'las páginas de cada ciudad',
  'hub-tipo': 'las de cada tipo de actividad (talleres, clubes de lectura…)',
  'hub-gratis': 'la de lo gratis',
  'hub-online': 'la de lo online',
  efemerides: 'las efemérides',
  'guia-portada': 'la portada de Espacios',
  'leer-cerca': 'el mapa «Leer cerca», si no tenés ficha en Espacios',
};

/** «a, b y c». */
const enumerar = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;

/** El párrafo de «Dónde sale», armado con los lugares activos del catálogo. */
export const textoDeLugares = (activos: readonly { id: IdDeSlot; segmento: unknown }[]): string => {
  const nombrar = (xs: readonly { id: IdDeSlot }[]) =>
    enumerar(xs.map((s) => LUGAR_PARA_ANUNCIANTES[s.id]));
  const recortables = activos.filter((s) => s.segmento);
  return (
    `En ${nombrar(activos)}.` +
    (recortables.length
      ? ` En ${nombrar(recortables)} se puede elegir llegarle solo a la gente de tu zona.`
      : '') +
    ' Nunca en la ficha de otra librería ni en la página de una actividad.'
  );
};

export const QUE_SE_OFRECE: BloqueComercial[] = [
  {
    id: 'banner',
    titulo: 'Un banner propio, con tu link',
    texto:
      'Una imagen con un link a tu sitio o a tu perfil, en dos formatos: uno apaisado para la ' +
      'computadora y otro para el teléfono. Sin animaciones ni ventanas que se abren solas: se ' +
      've como una pieza más de la página. El link puede llevar una marca para que veas en tu propia ' +
      'analítica las visitas que te llegaron desde acá, si querés.',
  },
  {
    id: 'lugares',
    titulo: 'Dónde sale',
    texto: textoDeLugares(SLOTS_ACTIVOS),
  },
  {
    id: 'fechas',
    titulo: 'Con fechas',
    texto:
      'Arranca y termina el día que acordemos, y se puede pausar. Puede ser una venta o un canje: ' +
      'un descuento para quienes leen la agenda, un espacio para una presentación.',
  },
  {
    id: 'informe',
    titulo: 'Con un informe',
    texto:
      'Te mandamos cuántas veces se vio y cuántas se tocó, día por día. Lo cuenta un contador ' +
      'nuestro, que de quien mira anota eso y nada más: ni una red de anuncios ni un píxel de ' +
      'terceros. Son números mínimos, porque lo que frena un bloqueador queda afuera.',
  },
];

/**
 * Los cuatro argumentos, y **los cuatro son verificables hoy**: cualquiera puede
 * abrir el sitio, mirar el `sitemap.xml` o ver una página de actividad y
 * comprobarlos. Ninguno afirma un tamaño de audiencia, porque todavía no hay con
 * qué.
 *
 * ── Dos frases que hubo que corregir, y conviene que quede escrito ────────
 * Las encontró el `auditor-privacidad`, y las dos son la misma clase que el
 * número inventado: una afirmación linda que el propio sitio desmiente.
 *
 * **1 · «no tiene un solo script de un tercero» era falso.** Las tipografías se
 * sirven desde `fonts.googleapis.com` (es **B-481**, anotado a propósito) y
 * `gtag.js` se carga —con consentimiento— desde `googletagmanager.com` (B-372).
 * Que ninguno de los dos viaje en el HTML del build lo hace fácil de creer
 * mirando el `dist/`, y no lo vuelve cierto: peor, **el mismo `index.html` trae
 * el banner que dice que usamos Google Analytics**. Un anunciante que abre las
 * herramientas del navegador lo ve en diez segundos.
 *
 * **2 · «no hace remarketing» afirmaba un ajuste de consola que este repo no
 * controla.** B-480 apagó cuatro cosas de Enhanced Measurement, pero la
 * personalización de anuncios y Google Signals son settings de propiedad que
 * nadie verificó (queda anotado como B-773). Así que la frase decía lo que sí
 * garantiza el código y lo que sí depende de nosotros: no había un anuncio, ni
 * una red, ni un píxel, no armamos perfiles ni vendemos datos, y la medición
 * era una sola y con consentimiento.
 *
 * **Desde B-2231 hay anuncios, propios** —el banner de `QUE_SE_OFRECE`—, con las
 * piezas servidas desde el bucket del proyecto. Lo que sigue siendo cierto, y es lo que se afirma: **ni
 * una red de anuncios ni un píxel de terceros**.
 *
 * El criterio es el mismo de los números: la versión honesta vende un poco menos
 * y no se puede desmentir.
 */
export const POR_QUE_ACA: BloqueComercial[] = [
  {
    id: 'publico',
    titulo: 'El público es el mismo, no parecido',
    texto:
      'Quien entra acá ya salió a buscar algo para leer, escribir o escuchar: no hay que ' +
      'convencerlo de que le interesan los libros. Un café con una mesa larga, una librería que ' +
      'presta el fondo del local o un espacio con sillas y micrófono le sirven el mismo día.',
  },
  {
    id: 'buscador',
    titulo: 'Se llega buscando, no pasando',
    texto:
      'El sitio está hecho para que se lo encuentre en el buscador: cada actividad tiene su ' +
      'propia página, con su fecha y su dirección, y las que están vigentes se le ofrecen a ' +
      'Google con los datos escritos para que los entienda. No es una historia que dura un día.',
  },
  {
    id: 'circuito',
    titulo: 'Es de acá, y está cargado a mano',
    texto:
      'Solo hay actividades literarias en Argentina, cargadas y revisadas una por una. No es un ' +
      'directorio automático que junta todo lo que encuentra, y por eso quien lo usa vuelve.',
  },
];

/**
 * **«Cuánta gente lo ve»**, el cuarto motivo — roadmap 3.3, B-771.
 *
 * Es el único número de audiencia de la página, y **sale de un dato**: la
 * audiencia del último mes cerrado que guarda la analítica diaria
 * (`audienciaDelSitio`). Sin dato no hay bloque, y la página dice lo mismo que
 * antes: nada de tamaños. Por eso el chequeo de `tests/comercial-del-sitio.test.ts`
 * sigue prohibiendo cifras en los textos escritos a mano: la única cifra posible
 * es ésta, y la arma esta función con el número en la mano.
 *
 * Tres cosas que la frase dice a propósito:
 *
 *  - **el mes**, porque un número en una página estática tiene que decir de cuándo
 *    es (el riesgo que el roadmap le anotó a 3.3);
 *  - **«al menos»**, porque GA4 solo cuenta a quien acepta la medición en el
 *    banner (el panel, que mide sin preguntar, queda afuera por el filtro de
 *    `pedidoDelMes`). GA4 cuenta **navegadores**, no personas —quien entra del
 *    teléfono y de la compu suma dos—, y por eso la palabra es «visitantes»; el
 *    «al menos» se sostiene porque lo que el consentimiento deja afuera pesa
 *    bastante más que ese doble conteo;
 *  - que **se actualiza cada mes**, para que quien la lea sepa que no es un número
 *    de lanzamiento congelado.
 */
export const bloqueDeAudiencia = (
  audiencia: { mes: string; personas: number; vistas: number } | null,
): BloqueComercial | null => {
  if (!audiencia || audiencia.personas <= 0) return null;
  const [anio, mes] = audiencia.mes.split('-');
  const nombre = nombreDeMes(mes ?? '');
  if (!nombre || !anio) return null;
  const n = (x: number) => x.toLocaleString('es-AR');
  return {
    id: 'audiencia',
    titulo: 'Cuánta gente lo ve',
    texto:
      `En ${nombre} de ${anio} entraron a la agenda al menos ${n(audiencia.personas)} visitantes, ` +
      `que miraron ${n(audiencia.vistas)} páginas. Contamos solo a quienes aceptan la medición, ` +
      'así que la cifra real es más alta. Se actualiza cada mes.',
  };
};

// ───────────────────────────────────────────────────────────────────────────
// Cómo sigue
// ───────────────────────────────────────────────────────────────────────────

/**
 * Qué conviene contar en el mail.
 *
 * Es lo propio de esta página, igual que la lista de `/contacto`: sin estas
 * cuatro cosas la respuesta es una repregunta, y ese ida y vuelta es donde se
 * pierde una conversación que empezó con ganas.
 */
export const QUE_CONTARNOS: string[] = [
  'Qué espacio tenés y dónde: el nombre, la dirección y qué se hace ahí.',
  'Qué te gustaría que se vea: el lugar, algo que estés organizando, o las dos cosas.',
  'Si hay una fecha o un momento que te importe: una apertura, un ciclo que arranca.',
  'Cómo te conviene que te contestemos, y en qué horario te encontramos.',
];

/** El mail. El asunto y la dirección salen del contrato de enlaces, siempre. */
export const ACCION_COMERCIAL: AccionComercial = {
  etiqueta: 'Escribirnos sobre publicidad',
  asunto: ASUNTO_COMERCIAL,
  href: urlDeContactoComercial(),
};

/** Qué pasa después de mandarlo. Corto, y sin prometer un plazo. */
export const DESPUES_DEL_MAIL: string[] = [
  'Lo lee una persona, no un sistema: no vas a recibir un acuse automático y puede demorar unos ' +
    'días.',
  'No usamos tu dirección para nada más que responderte.',
];

/**
 * **Lo primero que la página dice, y es para no cobrar por lo que es gratis.**
 *
 * La mitad de los espacios que van a leer esto **organizan** actividades
 * literarias, y publicarlas en la agenda no cuesta nada ni lo va a costar: se
 * piden por `/contacto`, con la lista de qué conviene contar que ya está escrita
 * ahí. Sin esta línea, esta página convierte un pedido gratuito en una consulta
 * comercial, que es la clase de confusión que sale caro aclarar después.
 */
export const ANTES_DE_ESCRIBIRNOS: { href: string; texto: string } = {
  href: RUTA_CONTACTO,
  texto: 'Si lo que organizás son actividades literarias, publicarlas en la agenda no cuesta nada',
};

/**
 * **El recíproco de `/guia/lugares`, que es el criterio 11 del PRD 4** —
 * B-915, 2026-09-15.
 *
 * `/guia/lugares` linkea a esta página desde su tajada («si lo que buscás es
 * espacio publicitario, eso es anunciar»); el camino de vuelta **no se escribió**
 * porque su destino natural era `/guia/lugares/sumar`, que no existía. Linkear
 * mientras tanto al listado le habría dicho a quien quiere sumar su lugar «mirá
 * los lugares de otros», que no es la acción.
 *
 * Va aparte de `ANTES_DE_ESCRIBIRNOS` y no como una segunda oración suya, aunque
 * los dos digan «esto es gratis», porque son **dos públicos distintos**: aquél
 * es para quien organiza actividades y llegó a la página equivocada; éste es
 * para quien tiene un espacio —el público que el § 2 del PRD dice que esta página
 * y `/guia/lugares` comparten— y que puede querer las dos cosas: estar en la
 * guía gratis **y** anunciar. Fundirlos haría que una excluyera a la otra.
 */
export const TAMBIEN_EN_LA_GUIA: { href: string; texto: string } = {
  href: RUTA_SUMAR_LUGAR,
  texto: 'Y si tenés un espacio donde se puedan hacer actividades, sumalo a la guía de lugares',
};
