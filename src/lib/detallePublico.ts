/**
 * La página de detalle — **la salida pública nueva** (B-227, §4.3 del diseño).
 *
 * ── Por qué esto existe en vez de leer la actividad desde el `.astro` ──────
 * Porque la frontera de privacidad tiene que ser **un tipo**, no la disciplina de
 * quien escribe la plantilla (D-140).
 *
 * `src/pages/actividad/[slug].astro` recibe un `DetallePublico` y **nada más**:
 * no tiene en mano ni el documento de Firestore ni la `ActividadPublica`, así que
 * no puede interpolar `online.url` ni `difusion` aunque quiera —no los tiene—. La
 * decisión de qué se muestra se toma acá, en un módulo puro, enumerando campo por
 * campo; la plantilla solo acomoda.
 *
 * Eso es además lo que hace que la salida sea **testeable**: un `.astro` no se
 * puede importar desde vitest, y el barrido de centinelas necesita un valor sobre
 * el cual afirmar. Con el view-model, `tests/barrido-de-salidas-publicas.test.ts`
 * barre esta salida igual que las otras, y `tests/pagina-de-detalle.test.ts`
 * verifica que la plantilla no lea nada más que estas props.
 *
 * ── Es la CUARTA proyección en serie sobre el mismo documento ──────────────
 * `toPublic` (qué puede ser público) → `entradaDeIndice` (qué necesita el
 * listado) → `opcionesPublicas` (las taxonomías) → **esto** (qué muestra el
 * detalle, que es *más* que el índice y *menos* que `toPublic`). Como el índice,
 * recorta una `ActividadPublica` y no una `Actividad`: no puede publicar algo que
 * la frontera ya descartó, porque no lo recibe.
 *
 * ── Las tres reglas que no se negocian ────────────────────────────────────
 * 1. **`online.url` no sale, ni con `urlPublica: true`** (D-139). Es más
 *    estricto que D-15, que lo permite en las salidas 1 y 2. Ver el docblock de
 *    `modalidadDeDetalle`.
 * 2. **Ningún `href` que no sea `http:`/`https:`** (`urlSegura`). El destino de
 *    inscripción, la web del organizador y la URL de un material son texto libre
 *    de un formulario, y un `javascript:` ahí es un XSS en una página pública.
 * 3. **Nada de `difusion`, `createdBy`/`updatedBy`, `storagePath` ni
 *    `calendarEventId`**: no llegan hasta acá, porque `toPublic` ya los dejó
 *    afuera y esto no ve el documento.
 */
// `resumenDe` vive en `eventsJson.ts` porque nació con el índice: se importa para
// que la tarjeta del listado y la `meta description` del detalle recorten igual.
import { nombreDeOrganizador } from '@/lib/organizador.mjs';
import { NOMBRE, colorDeTipo } from '@/lib/identidad';
import { piezasDeLugar, provinciaDeSede } from '@/lib/geografia.mjs';
import { admiteMonto, montoLegible } from '@/lib/arancel';
import { resumenDe } from '@/lib/eventsJson';
import { enlazarDescripcion, sinLinksDeReunion, type TrozoDeDescripcion } from '@/lib/descripcionEnlazada';
import {
  claveDeMes,
  fechaCompleta,
  fechaLarga,
  hora,
  isoConOffset,
  partesDeFecha,
  rangoCorto,
} from '@/lib/fechasPublicas';
import { pluralDeTipo } from '@/lib/hubsPublicos';
import { imagenesPublicables } from '@/lib/imagenes';
import { etiquetaDe, type MapaDeEtiquetas, type TonosDeTipo } from '@/lib/listadoPublico';
import { SLUG_PLATAFORMA_A_CONFIRMAR, modalidadResultante, plataformaDiceOnline } from '@/lib/modalidades';
import {
  DOMINIO,
  RUTA_AGENDA,
  rutaDelIcs,
  rutaDeOrganizador,
  rutaDeTipo,
  urlAbsoluta,
  urlDeDetalle,
} from '@/lib/rutasPublicas';
import { porComision } from '@/lib/comisiones';
import { instanteDeIso } from '@/lib/sesiones';
import { linkDeGoogleCalendar, linkParaCompartirPorWhatsApp, type EventoParaAgendar } from '@/lib/agendarEncuentro';
import type { ActividadPublica, ImagenPublica, ItemMaterialPublico } from '@/lib/toPublic';
import type { Modalidad, ViaInscripcion } from '@/types/actividad';
import {
  ETIQUETA_TIPO_MATERIAL,
  construirLinkMapa,
  construirUbicacion,
  desSlug,
  diaEnZona,
  etiquetaDeComision as etiquetaSaneada,
  HORARIO_A_CONFIRMAR,
  tituloDeEvento,
} from '@calendario';

import { handleInstagram, arrobaInstagram, enlaceInstagram, urlSegura } from '@/lib/enlaceSeguro';

/*
 * Los dos saneadores de `href` **se mudaron a `lib/enlaceSeguro.ts`** (B-830,
 * paso 7) y se reexportan desde acá para no tocar a ninguno de sus usos.
 *
 * El motivo de la mudanza: la bandeja de propuestas necesita el mismo saneo —un
 * `href` armado con texto de alguien sin login— y este módulo es el view-model
 * de la página de detalle pública, con media docena de dependencias que el panel
 * no tiene por qué arrastrar. La alternativa era una segunda copia del saneo, que
 * es la clase de B-88 en el peor archivo posible: dos versiones de «qué URL es
 * segura» divergen y una queda vieja.
 */
export { handleInstagram, arrobaInstagram, urlSegura };


// `enlaceInstagram` vive en `enlaceSeguro.ts` desde el 2026-10-06; se reexporta
// para no cambiarle el import a nadie.
export { enlaceInstagram };

// ─────────────────────────────────────────────────────────────────
// El view-model
// ─────────────────────────────────────────────────────────────────

export interface EncuentroDeDetalle {
  /** El uuid de la sesión (§3.1): es el ancla `#ses_…` de la fila. */
  id: string;
  /**
   * `1` … `N`, **numerado sobre todas las sesiones, canceladas incluidas** — y
   * desde B-181, **dentro de su comisión**: quien cursa los martes va a cuatro
   * encuentros, no a los dieciséis del ciclo entero. Es la misma regla que el
   * evento de Calendar (`numeroDeEncuentro`, D-520).
   */
  numero: number;
  /**
   * **De qué comisión es** — B-181, o `null` si el ciclo no tiene comisiones (o
   * si el `comisionId` de este encuentro no apunta a ninguna que exista).
   *
   * **Solo la etiqueta.** El id del grupo no viaja: es un dato interno del
   * documento y la página no lo necesita —los grupos ya vienen armados en
   * `comisiones`—, así que publicarlo sería una entrada más en la lista blanca del
   * §5.1 a cambio de nada. Lo cobró el `auditor-privacidad`.
   */
  comision: { etiqueta: string } | null;
  /**
   * **En qué fila de `modalidades` ocurre** — B-734, o `null` si no se sabe. Es
   * un id que el view-model ya lleva (`ModalidadDeDetalle.id`) y que la plantilla
   * no pinta: solo lo lee `datosEstructurados` para darle a cada `subEvent` su
   * `location`. Un id que no apunta a ninguna fila se lee como `null`.
   */
  filaId: string | null;
  inicioIso: string;
  finIso: string;
  fecha: string;
  /** `19:00`, o «Horario a confirmar por el organizador» (B-2175). */
  hora: string;
  /**
   * B-2175 — el organizador no dijo la hora. `inicioIso`/`finIso` son entonces
   * el día entero (00:00 a 23:59), un relleno que ninguna salida imprime: la
   * página dice la frase, el JSON-LD lleva solo la fecha y agendarlo es un
   * evento de día completo.
   */
  horarioAConfirmar: boolean;
  /**
   * Las tres piezas del **bloque de fecha** —día de la semana, número y mes— para
   * el rectángulo de tinta plena con el texto calado que abre cada encuentro
   * (B-260, D-146).
   *
   * Viaja armado y no se deriva en la plantilla por lo mismo que todo lo demás de
   * este view-model: un `.astro` no se puede importar desde vitest, así que un
   * `fecha.split(' ')` en el markup sería una derivación de la fecha **sin ningún
   * test que pudiera evaluarla** — y encima una segunda, porque la fila del
   * listado ya tiene la suya (`bloqueDeFecha`). Las dos salen de `partesDeFecha`,
   * que es la única que sabe formatear en la zona del proyecto (trampa 1).
   */
  bloque: { dia: string; diaSemana: string; mes: string };
  tema: string | null;
  lectura: string | null;
  cancelada: boolean;
  /**
   * B-98 — por qué se canceló, `null` si no se dijo (o si no está cancelado).
   * Es el mismo texto que abre el evento de Calendar: quien llega a la página
   * desde el calendario tiene que leer lo mismo.
   */
  motivoCancelacion: string | null;
  /** Ya terminó, según el reloj del build. */
  paso: boolean;
  /**
   * Es **el próximo**: el primero que no está cancelado ni pasó.
   *
   * Derivado, no un dato nuevo: la página lo necesita para marcar una fila de las
   * ocho, y la alternativa era que la plantilla lo recalculara con un
   * `findIndex` — dos derivaciones de la misma idea, que es justo lo que este
   * repo evita. En un ciclo empezado es la única fila que importa de la lista.
   */
  esProximo: boolean;
  /**
   * Roadmap 1.1 — «Agendar este encuentro»: el link a la plantilla de Google
   * Calendar y la ruta del `.ics` que genera el build. `null` si ya pasó o está
   * cancelado: agendar algo que no va a pasar es el error que el aviso de
   * cancelación existe para evitar. El `evento` viaja para el endpoint del `.ics`;
   * todo lo que lleva ya es público (ver `agendarEncuentro.ts`).
   */
  agendar: { google: string; ics: string; evento: EventoParaAgendar } | null;
}

/**
 * Una pieza del renglón «Dónde» — B-951.
 *
 * Viaja como lista de piezas y no como una cadena ya unida con `·` por dos
 * motivos, y el segundo es el del ítem: el separador es maquetación (es el mismo
 * criterio que `TarjetaDelPanel.donde`), y **cada pieza puede llevar su enlace**.
 * Con una cadena, la plantilla tendría que volver a partirla para saber qué
 * tramo linkear, que es la derivación de ida y vuelta que este módulo evita.
 */
export interface PiezaDeDonde {
  texto: string;
  /**
   * El hub de ese lugar, o `null`.
   *
   * `null` en el nombre de la sede y en lo online —no hay página de «Casa
   * Brandon»— y también cuando el hub **no se emitió**: `/barrio/{slug}` y
   * `/ciudad/{slug}` existen solo para los slugs aprobados con alguna actividad
   * publicada, así que linkear a ciegas publicaría un 404 en la página que más
   * tráfico recibe. Es el mismo criterio que `rutaDelBarrio` en la ficha de un
   * lugar de la Guía.
   */
  href: string | null;
}

export interface SedeDeDetalle {
  nombre: string;
  direccion: string;
  /** La etiqueta del barrio, resuelta. */
  barrio: string;
  /**
   * La etiqueta de la ciudad, **resuelta** — B-950. Era texto libre y se imprimía
   * tal cual; desde que es taxonomía hay que resolverla o la ficha diría
   * «mar-del-plata».
   */
  ciudad: string;
  /** La etiqueta de la provincia, resuelta. Vacía en un documento sin el campo. */
  provincia: string;
  indicaciones: string;
  /**
   * **El renglón de lugar en piezas, con sus enlaces** — B-951.
   *
   * Sale de `zonaDeSede`/`piezasDeLugar` (`lib/geografia.mjs`), o sea que trae la
   * regla de CABA ya aplicada: adentro de CABA es el barrio, afuera la ciudad y
   * la provincia. Se arma acá —donde todavía están los **slugs**— y no en
   * `dondeCorto`, que solo ve etiquetas ya resueltas y no podría construir una
   * URL.
   */
  zona: PiezaDeDonde[];
  /** El link a Google Maps, armado con `construirLinkMapa` (el del evento). */
  mapa: string | null;
}

export interface ModalidadDeDetalle {
  id: string;
  modalidad: Modalidad;
  etiqueta: string;
  sede: SedeDeDetalle | null;
  /** **Solo la plataforma.** El link de la reunión no llega hasta acá (D-139). */
  plataforma: string | null;
  /**
   * B-190 — la plataforma es «a confirmar»: todavía no se decidió por dónde es
   * el encuentro. No alcanza con mirar el label (`plataforma === 'A confirmar'`):
   * el label se puede renombrar sin que el slug cambie, y esta señal tiene que
   * sobrevivir a eso. La usan `dondeCorto` y el JSON-LD para no publicar una
   * plataforma inventada — la entrada la agrega el panel (`opciones-base.json`).
   */
  plataformaAConfirmar: boolean;
}

export interface MaterialDeDetalle {
  tipo: string;
  tipoEtiqueta: string;
  titulo: string;
  entrega: string;
  /** `null` en un item privado: sobreviven tipo y título, no la URL (§5.1). */
  url: string | null;
}

export interface AccionDeInscripcion {
  /** El verbo real de la vía: «Escribir por WhatsApp», «Mandar un mail»… */
  texto: string;
  href: string;
  /**
   * La vía, **para la analítica del sitio** (B-375) — nunca para el markup ni
   * para el `href`, que ya está armado. La plantilla la vuelca en un
   * `data-via` del botón: el clic manda esto y nunca el `destino` real (un
   * mail o un teléfono), que es exactamente la regla del §5.4 del diseño
   * («la vía, y no el destino»).
   */
  via: ViaInscripcion;
}

/**
 * El motivo por el que la página arranca con un aviso, si arranca con uno.
 *
 * Es un vocabulario cerrado y no un texto suelto para que la plantilla pueda
 * elegir la forma —el rojo del cancelado no es el gris del que ya pasó— sin
 * volver a decidir el fondo.
 */
export type TonoDeAviso = 'cancelado' | 'pasado' | 'cerrado' | 'completo';

export interface AvisoDeEstado {
  tono: TonoDeAviso;
  texto: string;
}

export interface DetallePublico {
  /**
   * Roadmap 1.1 — «Compartir por WhatsApp»: el título y la dirección de la página,
   * nada más. Ver `linkParaCompartirPorWhatsApp`.
   */
  compartirPorWhatsApp: string;
  /**
   * Roadmap 1.1 — el `agendar` del próximo encuentro, para la ficha: una
   * actividad de un solo encuentro sin tema no muestra la lista de encuentros, y
   * sin esto no tendría dónde agendarse. Derivado de `encuentros`, no un cálculo
   * aparte.
   */
  agendarProximo: EncuentroDeDetalle['agendar'];
  /**
   * **La actividad entera está cancelada** — B-110, §7.3 del diseño.
   *
   * No sale de `ActividadPublica`: `estado` no se proyecta, y no tiene por qué
   * hacerlo. Lo decide el **lector** (`contenidoDelSitio.ts`), que es el único
   * que ve el documento crudo y el único que sabe de cuál de sus dos queries
   * salió cada actividad — y lo pasa como argumento. Así `toPublic` no gana un
   * campo nuevo y el `events.json` no puede publicar un estado por accidente.
   *
   * Es distinto de que **todos los encuentros** estén cancelados (B-254), que es
   * un dato de las sesiones y ya estaba. Los dos terminan en la misma franja, con
   * textos distintos: «se cancelaron todos los encuentros» deja abierta la idea
   * de que la actividad existe y se reprograma; «esta actividad se canceló» no.
   *
   * Lo que este booleano cambia, y nada más: el texto de la franja, que no haya
   * CTA de inscripción, y `eventStatus: EventCancelled` en el JSON-LD. **Las
   * fechas quedan intactas** — quien mira necesita ver *qué* fecha se cayó, y
   * Google necesita el `startDate` original para poder tachar el resultado.
   */
  cancelada: boolean;
  slug: string;
  titulo: string;
  tipo: string;
  tipoEtiqueta: string;
  /**
   * ¿Existe `/tipo/{tipo}` para esta actividad? — B-107, el `BreadcrumbList`.
   *
   * **No siempre es cierto.** Un hub de tipo se emite si **alguna** actividad
   * publicada de ese tipo entró alguna vez al índice (`hubsPublicos.ts`), y una
   * cancelada **no** entra al índice (D-159) — así que una actividad cancelada
   * cuyo tipo nadie más usa puede no tener hub, y `/tipo/{tipo}` sería un 404. El
   * default es `false`, el lado que no publica un link roto: quien omita el
   * argumento pierde el segundo nivel de la miga, no un 404 desde una página
   * indexada.
   *
   * Lo decide el **lector** (`contenidoDelSitio.ts`), que ve el índice entero;
   * esta página sola no puede saber si algo más comparte su tipo.
   */
  tipoTieneHub: boolean;
  /**
   * El color de la categoría, **ya resuelto** — B-273 (D-153).
   *
   * Viene resuelto y no como matiz suelto porque la plantilla no puede
   * resolverlo: la derivación es `colorDeTipo(slug, elegido)` y el «elegido» vive
   * en `/opciones/tipo`, que la página de detalle no ve (D-140). Con el color
   * hecho, la cabecera del detalle y la cajita de cada fila del listado salen de
   * **la misma** función, que es lo que B-273 vino a arreglar: hasta acá el
   * detalle pintaba `bg-azul` fijo y la cajita saltaba de color al navegar.
   *
   * No publica nada nuevo: es una función del `tipo` —que ya sale en esta misma
   * página— y del matiz, que ya viaja en el `events.json` (`OpcionPublica.tono`).
   */
  tipoColor: string;
  /** Sin ningún link de reunión pegado (B-980, D-139): ver `sinLinksDeReunion`. */
  descripcion: string;
  /**
   * La misma descripción en trozos de texto y enlace, para que la plantilla
   * enlace las URLs **sin `set:html`** — B-980. Ver `descripcionEnlazada.ts`.
   */
  descripcionEnlazada: TrozoDeDescripcion[];
  resumen: string;

  imagenes: { url: string; epigrafe: string; ancho: number | null; alto: number | null }[];

  esCiclo: boolean;
  /** `Ciclo de 8 encuentros`, o `null` si no hay nada que decir. */
  rotuloCiclo: string | null;
  encuentros: EncuentroDeDetalle[];
  /**
   * **Los encuentros agrupados por comisión** — B-181. Vacío cuando el ciclo no
   * tiene comisiones, y ése es el caso de todas las actividades de hoy: la
   * plantilla pinta la lista plana de `encuentros` como siempre y no cambia nada.
   *
   * Con comisiones, esto es lo que la página muestra en vez de la lista plana —
   * dieciséis fechas de corrido se leen como un ciclo de dieciséis encuentros,
   * que es exactamente el malentendido que B-181 vino a arreglar—. `encuentros`
   * sigue viajando entero: lo consumen el JSON-LD, «la próxima fecha» y los
   * rótulos, que razonan sobre la actividad y no sobre una comisión.
   *
   * El orden es el de `comisiones` en el documento —el que armó el dueño— y no el
   * de la primera fecha: reordenarlo por fecha haría que la lista se reacomode
   * sola al cancelar un encuentro.
   */
  comisiones: { etiqueta: string; encuentros: EncuentroDeDetalle[] }[];
  /**
   * **Cuántas de esas son una opción de verdad** — B-181, o sea las que tienen
   * nombre. Cero cuando el ciclo no tiene comisiones.
   *
   * No es `comisiones.length`, y por eso viaja: esa lista puede traer el grupo sin
   * etiqueta —la bolsa de los `comisionId` que no resuelven, y la comisión que
   * todavía no tiene nombre—, y ninguno de los dos es un horario que alguien pueda
   * elegir.
   *
   * **Viaja calculada y no se deriva en la plantilla**, y eso lo cobró el
   * `auditor-privacidad`: la primera versión de este arreglo puso la cuenta en el
   * frontmatter del `.astro` para el `<h2>` y la bajada, mientras `rotuloCiclo` la
   * derivaba acá para el rótulo. Dos derivaciones de «este grupo es una opción de
   * verdad», en dos archivos, para tres frases públicas — la clase de B-88, y con
   * el peor modo de falla: el día que una de las dos agregue un `.trim()`, el
   * rótulo dice «2 opciones» y la bajada «se da en 3 horarios» en la misma
   * pantalla. Y ningún test la nombraba, porque vivía en un `.astro` (D-140).
   */
  opcionesConNombre: number;
  /**
   * La próxima fecha, o `null` si ya pasó todo.
   *
   * `fecha`, `desde` y `hasta` son las palabras que se pintan; `iso` es la misma
   * fecha ordenable — **B-265**, y va acá y no se recalcula afuera porque la
   * cartelera se ordena por «cuándo es la próxima» y esa pregunta ya la contestó
   * este módulo. Derivarla de nuevo del array de encuentros sería la clase de
   * B-88: dos respuestas a la misma pregunta que se separan cuando cambie la
   * regla de qué encuentro cuenta (los cancelados no, por ejemplo).
   *
   * No agrega nada público: `inicioIso` de cada encuentro ya sale en la página y
   * en el JSON-LD.
   */
  proxima: { fecha: string; desde: string; hasta: string; iso: string } | null;
  yaPaso: boolean;
  yaEmpezo: boolean;
  /**
   * ¿Vale la pena listar los encuentros aparte de la ficha?
   *
   * Con más de uno, siempre: es la lista del ciclo. Con **uno solo** depende de
   * si tiene algo que la ficha no dice —tema, lectura, o que esté cancelado—,
   * y ese caso apareció mirando el HTML de verdad: con la condición ingenua
   * (`> 1`), una charla de una sola fecha con su tema cargado **perdía el tema**,
   * que el evento de Calendar sí publica en el `summary`. Una página pública que
   * dice menos que el calendario del mismo encuentro está mal.
   */
  mostrarEncuentros: boolean;

  modalidades: ModalidadDeDetalle[];
  /**
   * Dónde, en piezas: «Casa Brandon · Boedo» o «Online por Meet» — B-951.
   *
   * Cada pieza puede llevar su enlace al hub del lugar. La plantilla las une con
   * `·` y pinta un `<a>` donde haya `href`.
   */
  donde: PiezaDeDonde[];
  /**
   * El link al mapa **en la ficha**, debajo de «Dónde»: la dirección como texto
   * («Manuel Ugarte 2439»), o «Ver en el mapa» si hay coordenadas y no dirección.
   * Lo pidió el dueño: la ficha es lo primero que se ve, y el link vivía solo
   * abajo, en «Cómo se cursa».
   *
   * **Solo con un único lugar.** Con dos sedes no se sabe a cuál lleva; cada una
   * conserva su «Ver en el mapa» en «Cómo se cursa». El `href` es el mismo
   * `sede.mapa` de allá, así que no hay un segundo armador de links.
   */
  mapaDeFicha: { texto: string; href: string } | null;

  /**
   * B-114 — `monto` es el número crudo y `precio` la frase ya armada. Los dos,
   * porque los dos consumidores son distintos: la página pinta `precio`
   * («Arancelado · $15.000») y el `offers` del JSON-LD necesita el número sin
   * formato, en `price`. Derivar uno del otro del lado del consumidor sería
   * parsear una cadena que este módulo ya tuvo entera (D-140).
   */
  arancel: {
    etiqueta: string;
    notas: string;
    esGratis: boolean;
    monto: number | null;
    precio: string;
  };

  /**
   * **Desde cuándo se declara vigente el `Offer`** — B-812, o `null` si no hay
   * fecha con la que decirlo.
   *
   * Sale de `creadoEn` (D-138), la fecha de alta ya recortada al día, y **se
   * llama por su uso y no por su origen**: lo que esta página publica no es la
   * fecha de alta de un documento, es desde cuándo esto se ofrece. Que el valor
   * coincida con las dos cosas es lo que hace barata la afirmación; que el campo
   * se llame así es lo que evita que mañana alguien lo pinte como «cargado el
   * …», que sería la agenda de trabajo del dueño en una página indexada.
   *
   * ── Por qué no es el dato honesto, y por qué se emite igual ───────────────
   * El dato honesto sería «desde cuándo se puede inscribir», y **ese campo no
   * existe**: `inscripcion` tiene `cierra` y no tiene «abre» (§3.1). Tenerlo es
   * un campo del modelo entero —formulario, schema, proyección y las dieciocho
   * salidas— y B-812 lo deja escrito como la opción cara. Lo que se emite en su
   * lugar **nunca dice que la oferta empezó más tarde de lo que empezó**: nada
   * se pudo ofrecer antes de existir, así que la fecha de alta es una cota
   * inferior y no una invención. Ésa es la diferencia con el `price: '0'` que la
   * regla 4 rechaza, donde el valor falso es justo el que una persona lee.
   *
   * ── Qué publica de nuevo: nada ───────────────────────────────────────────
   * El mismo día, con la misma precisión, ya sale en el `events.json` de esta
   * misma actividad (salida 1, D-138). Es el argumento de B-733 —«el mismo dato
   * en el mismo documento»— corrido una salida. **La hora no viaja**, que es lo
   * único que D-138 protege, y la página no lo pinta: el único consumidor es el
   * `validFrom` del `Offer`.
   *
   * `null` cuando `creadoEn` viene vacío —el sentinel de `serverTimestamp()`
   * todavía sin resolver—: sin fecha no se emite la clave, nunca un `''`.
   */
  ofertaDesde: string | null;

  inscripcion: {
    requiere: boolean;
    /** El canal, en texto. Sale **también** con el cupo completo (D-127). */
    destino: string;
    accion: AccionDeInscripcion | null;
    cupo: number | null;
    completo: boolean;
    /**
     * ¿Se emite el botón? — B-253.
     *
     * Es la misma clase de decisión que `aviso` y por eso vive en el mismo lugar:
     * son **tres condiciones** —hay a dónde ir, la actividad no pasó, la
     * inscripción no cerró— y la plantilla las encadenaba con `&&` en una `const`
     * suya. Con un solo consumidor eso pasaba; con dos —el botón del flujo y la
     * barra fija de móvil— es una regla de una salida pública duplicada por
     * referencia y que vitest no puede evaluar, porque un `.astro` no se importa.
     *
     * **El CTA se decide por fecha y no por `cierra`** (§7.1): una actividad sin
     * fecha de cierre queda abierta para siempre y mostraría «Anotate» en un taller
     * de hace un año. Lo señaló el `auditor-privacidad`.
     */
    mostrarAccion: boolean;
    /**
     * ¿Se muestra el canal («Para anotarte: …») cuando no hay botón? — B-110.
     *
     * Es la **otra mitad** de `mostrarAccion`, y estaba escrita en la plantilla
     * como `requiere && !accion`, que es la clase de regla que B-253 ya sacó de
     * ahí: un `.astro` no se importa desde vitest, así que un `&&` en el markup
     * es una decisión de una salida pública que nada puede evaluar.
     *
     * Lo que la trajo acá es la actividad cancelada: sin este campo, la página
     * decía «se canceló» arriba y «Para anotarte: taller@…» en la ficha.
     */
    mostrarCanal: boolean;
    /**
     * La fila «Inscripción» de la ficha, ya resuelta — B-110. Ver
     * `resumenDeInscripcion`.
     */
    resumen: string;
    /** «22 de septiembre de 2026», o `null` si no cierra. */
    cierra: string | null;
    /** Cerró, según el reloj del build. */
    cerrada: boolean;
  };

  /**
   * El texto **siempre**, el link **solo si se puede armar uno seguro**.
   *
   * Son dos campos y no uno porque perder el dato por un formato raro es peor
   * que no linkearlo: quien cargó «Casa Brandon / IG @casa.brandon» escribió algo
   * que una persona entiende y una URL no. El texto sale igual; el `href` solo
   * cuando `handleInstagram` / `urlSegura` dan algo válido.
   *
   * ── El texto del Instagram es **derivado**, no el crudo (B-1141) ──────────
   * `instagram` pasa por `arrobaInstagram`: sale `@casabrandon` y no
   * `casabrandon` ni —en las fichas cargadas antes del 2026-09-17, que tienen la
   * URL guardada porque B-928 no reescribió lo ya cargado—
   * `https://www.instagram.com/casabrandon/?igsh=…`. Lo que no se reconoce como
   * handle sigue saliendo tal cual, que es lo que este bloque decide y no
   * cambia. `web` **no** se toca: ahí el texto es el dominio que se escribió y
   * no hay una forma canónica que derivar.
   */
  organizador: {
    nombre: string;
    instagram: string;
    instagramUrl: string | null;
    web: string;
    webUrl: string | null;
    /**
     * Roadmap 1.5 (B-2172) — `/organiza/{slug}`, **solo si el build la emite**:
     * el link «Todo lo de…» no puede llevar a un 404. `null` en el resto.
     */
    ruta: string | null;
  };
  tallerista: {
    nombre: string;
    bio: string;
    instagram: string;
    instagramUrl: string | null;
  } | null;
  libro: { titulo: string; autor: string } | null;
  material: { tiene: boolean; items: MaterialDeDetalle[] };
  /** Las **etiquetas** de los temas. El slug no se muestra ni linkea a nada todavía. */
  tags: string[];
  /**
   * «Qué se llevan», **ya resuelto a etiquetas**: la página muestra «Merienda» y
   * no `merienda`, igual que `tags`. Vacío si no se declaró nada.
   */
  incluye: string[];

  /**
   * **Lo primero que la página dice, o `null` si no hay nada que avisar** — B-253.
   *
   * ── Por qué se decide acá y no en la plantilla ────────────────────────
   * Porque es una **prioridad**, no un formato: cuatro estados pueden valer a la
   * vez —se cancelaron todos los encuentros, ya pasó, la inscripción cerró, el
   * cupo está completo— y mostrar los cuatro apilados es la forma de que no se
   * lea ninguno. La plantilla que los encadene con `&&` toma esa decisión sin
   * quererlo y la toma distinto la próxima vez que alguien la edite.
   *
   * El orden es del más irreversible al menos: **no va a pasar** → **ya pasó** →
   * **no te podés anotar** → **no hay lugar, pero hay lista de espera**.
   *
   * ── Y el caso que estaba mal (B-254) ──────────────────────────────────
   * Una actividad con **todos** sus encuentros cancelados no tiene ninguno por
   * venir, así que `yaPaso` da `true` y la página decía «Esta actividad ya pasó».
   * Es falso y de la peor manera: quien pregunta «¿se hace?» se va creyendo que
   * llegó tarde a algo que no se hizo, y encima la fecha que está más abajo puede
   * ser del mes que viene. Se distingue con `encuentros.length > 0 &&
   * vivos.length === 0`, que es un dato que ya estaba en la mano.
   *
   * El **estado `cancelado` de la actividad entera** (§7.3 del diseño) es otra
   * cosa y todavía no llega: el lector solo trae `estado == 'publicado'`, así que
   * una actividad cancelada no tiene página. Eso es **B-110**, abierto desde antes
   * de este cambio — y hasta que se cierre, `ayudaDelSitio.ts` le promete a quien
   * lee el sitio algo que todavía no pasa («si se cancela la actividad entera, la
   * página no desaparece»).
   */
  aviso: AvisoDeEstado | null;

  /**
   * **«Más en septiembre»: la página de mes a la que esta actividad pertenece**,
   * o `null` si no hay ninguna que enlazar — B-331, cierra B-280.
   *
   * ── Por qué es una decisión y no una derivación de la fecha ───────────────
   * Porque la página de mes **puede no existir**. El §2.2 la genera solo para los
   * meses vigentes con 3 o más actividades, así que derivarla acá de
   * `proxima.iso` produciría un enlace a un 404 en cuanto el mes tenga dos. Y un
   * 404 desde una página que recibe tráfico de Google es peor que no tener el
   * enlace: `mesesEnlazables` (`lib/mesPublico.ts`) es quien sabe si esa página
   * existe, y no lo puede saber esta actividad sola — depende de **las otras**.
   *
   * Por eso llega como argumento, igual que `cancelada`: lo decide quien tiene el
   * índice entero a la vista, que es el lector (`contenidoDelSitio.ts`).
   *
   * ── Cuál mes, cuando hay dos ─────────────────────────────────────────────
   * El de la **próxima** fecha en pie. Un ciclo del 3 de septiembre al 22 de
   * octubre cae en las dos páginas de mes (§7.5) y mirado en septiembre enlaza
   * septiembre: es «qué más hay cuando voy a esto», no un índice de los meses que
   * el ciclo cruza. Sin ninguna fecha por venir no enlaza nada — el mes ya pasó,
   * su página no es enlazable, y la salida de una pasada es `/pasadas`.
   *
   * **No publica nada nuevo**: la clave del mes es una función de `inicioIso`, que
   * ya sale en esta página y en su JSON-LD, y el nombre del mes lo escribe
   * `nombreDeMes`.
   */
  mes: { clave: string; nombre: string } | null;
  /**
   * **La salida de una pasada hacia su tipo** — B-1794 (D-1091), el §7.1 del
   * diseño: en una actividad que ya pasó, «Ver otros talleres» va en lugar del
   * enlace al mes, que viene en `null` a propósito (ver `mes`). Sin esto el
   * `<nav>` «Seguir mirando» de una pasada terminaba con un solo enlace, «Ver
   * toda la agenda», y la página de una pasada es la que llega desde un link
   * viejo de Instagram: es donde más hace falta una salida específica.
   *
   * **Solo en una pasada, y solo si el hub se ofrece** (el `tipoOfrecido` de
   * `detalleDeActividad`, B-1800): con fechas por venir la salida específica es
   * el mes, y un `/tipo/{slug}` que el build no generó sería un 404 desde una
   * página indexada. Y **ofrecido, no solo emitido**: un hub de tipo sin nada
   * vigente se emite igual —con `noindex`— y es una lista vacía, que es lo peor
   * para mandar a quien llegó a una pasada buscando qué más hay. El corte es el
   * de la tira de la home y la del `/404` (`hubsOfrecidos`). La miga sigue con
   * `tipoTieneHub`: ver `migasDeDetalle`. El texto dice «Más …» y
   * no «Ver otros …» porque el plural no trae género: «otros presentaciones»,
   * «otros charlas».
   *
   * **No publica nada nuevo**: la ruta es la del segundo nivel del
   * `BreadcrumbList` (`migasDeDetalle`) y el plural es el `<h1>` de ese hub.
   */
  masDelTipo: { ruta: string; texto: string } | null;

  /** `<title>` y `meta description` (§5.1 del diseño). */
  meta: { titulo: string; descripcion: string };
}

/**
 * Cuándo llega el material, **en el idioma de la página**.
 *
 * No se importa de `@calendario`: ahí `ETIQUETA_ENTREGA` está en minúscula
 * porque cae a mitad de una frase entre paréntesis y **no se exporta a
 * propósito** —lo dice su docblock—. Acá encabeza una línea. Es la misma
 * distinción que ese archivo ya hizo con el panel: los sustantivos se comparten
 * (`ETIQUETA_TIPO_MATERIAL`, importado), la prosa no.
 */
const ETIQUETA_ENTREGA: Record<string, string> = {
  previo: 'se manda antes del encuentro',
  'al-inscribirse': 'se manda al inscribirte',
  'durante-el-mes': 'se manda durante el mes',
  'en-el-encuentro': 'se entrega en el encuentro',
};

const ETIQUETA_MODALIDAD: Record<Modalidad, string> = {
  presencial: 'Presencial',
  virtual: 'Virtual',
  hibrido: 'Presencial y virtual',
};

const ETIQUETA_VIA: Record<string, string> = {
  mail: 'Mandar un mail',
  whatsapp: 'Escribir por WhatsApp',
  dm: 'Escribir por Instagram',
  formulario: 'Anotarme en el formulario',
};

/**
 * El botón, con el verbo de la vía real (§4.3 del diseño).
 *
 * Cada vía arma su `href` a su manera y **ninguna confía en el texto tal cual**:
 *
 * - `mail` → `mailto:` con asunto precargado, y solo si el destino parece un mail.
 * - `whatsapp` → `wa.me` con los dígitos del teléfono y el mensaje precargado. Si
 *   no hay dígitos suficientes no se arma el link: mandar a `wa.me/` pelado es un
 *   botón que no hace nada.
 * - `dm` → el perfil, con el handle validado.
 * - `formulario` → la URL, pasada por `urlSegura`.
 *
 * Sin vía reconocida o sin destino usable **no hay botón**, y la página muestra
 * el canal como texto. Un botón que no lleva a ningún lado es peor que ninguno.
 */
export const accionDeInscripcion = (
  via: string | null,
  destino: string,
  titulo: string,
): AccionDeInscripcion | null => {
  const texto = ETIQUETA_VIA[via ?? ''] ?? null;
  const valor = destino.trim();
  if (!texto || !valor) return null;
  const mensaje = `Hola, quiero anotarme en ${titulo}`;

  if (via === 'mail') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) return null;
    return {
      texto,
      href: `mailto:${valor}?subject=${encodeURIComponent(`Inscripción: ${titulo}`)}`,
      via: 'mail',
    };
  }
  if (via === 'whatsapp') {
    const digitos = valor.replace(/\D/g, '');
    if (digitos.length < 8) return null;
    return {
      texto,
      href: `https://wa.me/${digitos}?text=${encodeURIComponent(mensaje)}`,
      via: 'whatsapp',
    };
  }
  if (via === 'dm') {
    const handle = handleInstagram(valor);
    return handle ? { texto, href: `https://instagram.com/${handle}`, via: 'dm' } : null;
  }
  // Llegar hasta acá con `texto` no nulo implica `via === 'formulario'`: es la
  // cuarta y última clave de `ETIQUETA_VIA`, y las otras tres ya volvieron
  // arriba. Mismo supuesto que ya tenía este `if`, solo que ahora hace falta
  // nombrarlo para poder devolver la vía.
  const url = urlSegura(valor);
  return url ? { texto, href: url, via: 'formulario' } : null;
};

/**
 * Una forma de cursar, con su lugar (B-224).
 *
 * **Acá se cae el link de la reunión, y es la decisión de D-139.** `toPublic`
 * emite `online.url` cuando el dueño tildó `urlPublica` (D-15, desvío consciente
 * del §5.2), y esta proyección **no lo copia**: sale la plataforma y nada más.
 *
 * El motivo es el mismo que D-129 dio para el índice, y vale más acá: la página
 * de detalle es la superficie que Google indexa y la que un bot cosecha primero.
 * Un link de reunión en un HTML público es zoombombing barato (trampa 5), y el
 * link se manda al inscribirse — que es para lo que está el botón de arriba. Si
 * el dueño quiere el link a la vista, el lugar donde eso se decide es el
 * formulario y la conversación que abre este comentario, no un `?.url` agregado
 * sin ruido.
 */
/**
 * Cómo se resuelve el enlace de una pieza del renglón «Dónde» — B-951.
 *
 * Es un parámetro y no un `import` por lo mismo que `mesesConPagina` y
 * `tipoTieneHub`: **qué hubs se emitieron** lo sabe `hubsPublicos.ts` mirando el
 * índice entero, y esta función ve una actividad por vez. El default devuelve
 * `null`, que es el lado del error que no publica un 404.
 */
export type RutaDeZona = (
  campo: 'barrio' | 'ciudad' | 'provincia',
  slug: string,
) => string | null;

const SIN_HUBS: RutaDeZona = () => null;

const modalidadDeDetalle = (
  m: ActividadPublica['modalidades'][number],
  etiquetas: MapaDeEtiquetas,
  rutaDeZona: RutaDeZona = SIN_HUBS,
): ModalidadDeDetalle => ({
  id: m.id,
  modalidad: m.modalidad,
  etiqueta: ETIQUETA_MODALIDAD[m.modalidad] ?? desSlug(m.modalidad),
  sede: m.sede
    ? {
        nombre: m.sede.nombre,
        direccion: m.sede.direccion,
        barrio: etiquetaDe(etiquetas, 'barrio', m.sede.barrio),
        // B-950 — resuelta. Antes se imprimía cruda porque era texto libre.
        ciudad: m.sede.ciudad ? etiquetaDe(etiquetas, 'ciudad', m.sede.ciudad) : '',
        provincia: provinciaDeSede(m.sede)
          ? etiquetaDe(etiquetas, 'provincia', provinciaDeSede(m.sede))
          : '',
        indicaciones: m.sede.indicaciones,
        zona: piezasDeLugar(m.sede).map(({ campo, slug }) => ({
          texto: etiquetaDe(etiquetas, campo, slug),
          href: rutaDeZona(campo, slug),
        })),
        /*
         * El **mismo** armador de link que usa el evento de Calendar, importado
         * y no copiado (D-20): si divergieran, el mapa del sitio y el del
         * calendario apuntarían a lugares distintos para la misma sede. Usa las
         * coordenadas si están y la dirección escapada si no.
         */
        mapa: construirLinkMapa({ sede: m.sede, modalidad: m.modalidad }, etiquetas),
      }
    : null,
  // Enumerado: `m.online` puede traer `url` (D-15) y acá se descarta (D-139).
  plataforma: m.online ? etiquetaDe(etiquetas, 'plataforma', m.online.plataforma) : null,
  // B-190 — se mira el slug, no el label: ver el docblock de la interfaz.
  plataformaAConfirmar: m.online?.plataforma === SLUG_PLATAFORMA_A_CONFIRMAR,
});

const itemDeDetalle = (i: ItemMaterialPublico): MaterialDeDetalle => ({
  tipo: i.tipo,
  tipoEtiqueta: ETIQUETA_TIPO_MATERIAL[i.tipo] ?? desSlug(i.tipo),
  titulo: i.titulo,
  entrega: ETIQUETA_ENTREGA[i.entrega] ?? desSlug(i.entrega),
  // Un item privado llega sin `url` desde `toPublic`; el `urlSegura` es la
  // segunda mitad, contra un `javascript:` tipeado en un item público.
  url: urlSegura(i.url),
});

/** El texto corto de dónde, para la ficha y el `<title>`. */
/**
 * El renglón «Dónde» de la ficha, en piezas — **B-951**.
 *
 * ── Qué cambió, y por qué el ítem lo puso en P1 ──────────────────────────
 * Decía `[nombre, barrio]`: **la ciudad quedaba afuera**, y era texto plano —ni
 * el barrio, que tiene hub propio desde B-108, era un enlace—. Las dos mitades
 * las pidió el dueño juntas: «mostrar la ciudad y que sea linkeable para ver más
 * de esa ciudad».
 *
 * Ahora sale de `sede.zona`, que trae la regla de CABA aplicada (adentro, el
 * barrio; afuera, la ciudad y la provincia) y el enlace de cada pieza ya
 * resuelto — `null` cuando ese hub no se emitió, que es lo que evita publicar un
 * 404 desde la página que más tráfico recibe.
 *
 * El nombre de la sede nunca lleva enlace: no hay página de «Casa Brandon».
 *
 * La deduplicación es **por texto de pieza** y no por la línea entera, que es lo
 * correcto ahora que son piezas: dos sedes en la misma ciudad dicen la ciudad una
 * vez, y antes habrían dicho «Casa Brandon · Boedo · Otra casa · Boedo».
 */
/** Ver `DetallePublico.mapaDeFicha`. */
export const mapaDeFicha = (
  modalidades: readonly ModalidadDeDetalle[],
): { texto: string; href: string } | null => {
  // Las sedes, **tengan mapa o no**: con dos lugares y solo uno con mapa, la
  // ficha diría los dos en «Dónde» y enlazaría uno solo (auditor-privacidad).
  const sedes = modalidades.map((m) => m.sede).filter((s) => s !== null);
  const distintas = new Set(sedes.map((s) => s.mapa ?? `${s.nombre}|${s.direccion}`));
  if (distintas.size !== 1) return null;
  const sede = sedes[0]!;
  if (!sede.mapa) return null;
  return { texto: sede.direccion?.trim() || 'Ver en el mapa', href: sede.mapa };
};

const dondeCorto = (modalidades: ModalidadDeDetalle[]): PiezaDeDonde[] => {
  const piezas: PiezaDeDonde[] = [];
  for (const m of modalidades) {
    if (m.sede) {
      if (m.sede.nombre) piezas.push({ texto: m.sede.nombre, href: null });
      piezas.push(...m.sede.zona);
      continue;
    }
    const texto = m.plataforma
      ? // B-190 — «Online por A confirmar» se lee como si «A confirmar» fuera el
        // nombre de una plataforma. Con el slug a la vista en vez del label, el
        // mismo texto sirve para publicar lo que se sabe de verdad: que la
        // plataforma todavía no está decidida.
        m.plataformaAConfirmar
        ? 'Online, plataforma a confirmar'
        : // B-2261 — «Online por On line» cuando la plataforma ya dice online.
          plataformaDiceOnline(m.plataforma)
          ? 'Online'
          : `Online por ${m.plataforma}`
      : m.etiqueta;
    if (texto) piezas.push({ texto, href: null });
  }
  const vistos = new Set<string>();
  const unicas = piezas.filter((p) => !vistos.has(p.texto) && vistos.add(p.texto));
  return unicas.length > 0 ? unicas : [{ texto: 'Lugar a confirmar', href: null }];
};

/**
 * **El dónde del `<title>`**: barrio o ciudad, y «online» — B-2216.
 *
 * Es `dondeCorto` **sin el nombre de la sede**. Google recorta el título a ~60
 * caracteres y la regla de `docs/12-sitio-publico.md` pone el barrio ahí porque es
 * lo que hace match con «taller de escritura villa crespo»; con la sede adelante,
 * en casi cualquier título real el barrio quedaba después del corte. La ficha y la
 * `meta description` siguen diciendo la sede.
 */
const dondeDelTitulo = (modalidades: ModalidadDeDetalle[]): string => {
  const zonas = [
    ...new Set(modalidades.flatMap((m) => (m.sede ? m.sede.zona.map((z) => z.texto) : [])).filter(Boolean)),
  ];
  const online = modalidades.some((m) => !m.sede);
  // «Taller online», «Taller en Palermo», «Taller en Palermo y online».
  if (zonas.length === 0) return online ? 'online' : '';
  return `en ${zonas.join(' · ')}${online ? ' y online' : ''}`;
};

/** La hora de fin del encuentro, para «19:00 a 21:00». */
const horaDeFin = (e: EncuentroDeDetalle): string => {
  if (e.horarioAConfirmar) return '';
  const fin = instanteDeIso(e.finIso);
  return fin ? hora(fin) : '';
};

/**
 * B-2175 — la fecha que va al JSON-LD. Sin horario, **solo el día**
 * (`2026-10-03`), que schema.org admite como `Date`: un `startDate` con las
 * 00:00 le diría a Google que la feria abre a medianoche.
 */
const inicioLd = (e: EncuentroDeDetalle): string =>
  e.horarioAConfirmar ? diaEnZona(e.inicioIso) : e.inicioIso;
const finLd = (e: EncuentroDeDetalle): string =>
  e.horarioAConfirmar ? diaEnZona(e.inicioIso) : e.finIso;

/**
 * `Ciclo de 8 encuentros · 3 sep – 22 oct`, o `null` si no hay nada que decir.
 *
 * §7.5 del diseño: con **una sola** sesión se confía en el flag `esCiclo` —el
 * dueño puede estar cargando el primer encuentro de un ciclo que sigue— pero se
 * escribe «1 encuentro» y no «Ciclo de 1 encuentro», que se lee como un error de
 * software. Y con `esCiclo: false` y tres sesiones se muestran las tres fechas
 * sin llamarlo ciclo: el flag manda para el vocabulario, los datos para las
 * fechas.
 */
const rotuloDeCiclo = (
  esCiclo: boolean,
  vivos: EncuentroDeDetalle[],
  /**
   * B-181 — cuántas opciones para sumarse hay. Con opciones, **el rótulo cambia
   * de sujeto**: «Ciclo de 16 encuentros» sería falso para todo el mundo, porque
   * nadie va a los dieciséis; cada persona va a los de su opción.
   */
  comisiones: { encuentros: EncuentroDeDetalle[] }[] = [],
): string | null => {
  if (vivos.length === 0) return null;

  const desde = instanteDeIso(vivos[0]!.inicioIso);
  const hasta = instanteDeIso(vivos[vivos.length - 1]!.inicioIso);
  const rango = desde && hasta ? ` · ${rangoCorto(desde, hasta)}` : '';

  if (comisiones.length > 0) {
    /*
     * Se dice «N encuentros» solo si **todas** las opciones tienen los mismos, y
     * se cuentan los vivos de cada una (los cancelados no van: acá el número es
     * «a cuántos vas», no la identidad de una fila).
     *
     * Cuando difieren no se elige un número —ni el máximo, ni el de la primera:
     * las dos serían una afirmación falsa para alguien— y el rótulo dice solo
     * cuántas opciones hay. El detalle está tres párrafos más abajo, en la lista.
     */
    const porOpcion = comisiones.map((c) => c.encuentros.filter((e) => !e.cancelada).length);
    const parejas = porOpcion.every((n) => n === porOpcion[0]) ? porOpcion[0]! : null;
    /*
     * **El singular no es cosmético: es alcanzable publicando normal.** Con una
     * sola comisión el schema publica sin chistar, y también con dos donde una
     * todavía no tiene fechas. «1 opciones para sumarse» en una página indexada lo
     * encontró el `auditor-privacidad`; el «cada una» ya tenía su singular.
     */
    const cuantas =
      comisiones.length === 1
        ? '1 opción para sumarse'
        : `${comisiones.length} opciones para sumarse`;
    /*
     * **«cada una» necesita que haya más de una, y que el número no sea cero.** Las
     * dos mitades las cobró la tercera pasada del `auditor-privacidad`, y las dos
     * son alcanzables publicando normal:
     *
     * - con **una** opción, «1 opción para sumarse · 8 encuentros cada una» — el
     *   «cada una» no tiene con qué comparar;
     * - con `parejas === 0`, «· 0 encuentros cada una». El corte temprano de arriba
     *   es `vivos.length === 0` y es **global**: una comisión con nombre y todos sus
     *   encuentros cancelados, más un encuentro vivo huérfano, llega hasta acá con
     *   cero. Y esa es la rama de la cancelada, que es página indexada (B-110).
     */
    const cada =
      parejas === null || parejas === 0 || comisiones.length === 1
        ? ''
        : parejas === 1
          ? ' · 1 encuentro cada una'
          : ` · ${parejas} encuentros cada una`;
    return `${cuantas}${cada}${rango}`;
  }

  if (vivos.length === 1) return '1 encuentro';
  const cabecera = `${esCiclo ? 'Ciclo de ' : ''}${vivos.length} encuentros`;
  return `${cabecera}${rango}`;
};

/**
 * La fila «Inscripción» de la ficha técnica, resuelta acá y no en el markup.
 *
 * Eran cuatro ramas encadenadas en la plantilla, y B-110 le agregó la quinta —la
 * actividad cancelada— que es la que muestra por qué no podían vivir ahí: con la
 * franja «Esta actividad se canceló» arriba, la ficha decía «Abierta hasta el 22
 * de septiembre». Son dos afirmaciones contradictorias en la misma pantalla, y la
 * que sobra no se puede sacar desde un `.astro` porque nada la evalúa.
 *
 * El orden es el mismo criterio que `avisoDeEstado`: del hecho más irreversible
 * al más chico.
 */
const resumenDeInscripcion = (
  cancelada: boolean,
  canal: { requiere: boolean; cerrada: boolean; cierra: string | null },
): string => {
  if (cancelada) return 'La actividad se canceló';
  if (!canal.requiere) return 'No hace falta anotarse';
  if (canal.cerrada) return canal.cierra ? `Cerró el ${canal.cierra}` : 'Cerró';
  return canal.cierra ? `Abierta hasta el ${canal.cierra}` : 'Abierta';
};

/**
 * El aviso de arriba, o `null`. Ver el docblock de `DetallePublico.aviso`.
 *
 * Es una función aparte y devuelve **uno** a propósito: la prioridad es la
 * decisión, y una función que devuelve una lista invita a que la plantilla elija
 * cuál mostrar, que es la decisión que se quería sacar de ahí.
 */
const avisoDeEstado = (
  cancelada: boolean,
  todoCancelado: boolean,
  yaPaso: boolean,
  hayEncuentros: boolean,
  inscripcion: { requiere: boolean; cerrada: boolean; cierra: string | null; completo: boolean },
): AvisoDeEstado | null => {
  /*
   * **B-110 — la actividad entera cancelada va primero de todo**, arriba incluso
   * del caso de B-254.
   *
   * Va primero porque una actividad cancelada puede además tener todos sus
   * encuentros cancelados, haber pasado, tener la inscripción cerrada y el cupo
   * completo: los cinco valen a la vez y solo uno se muestra. Y es el único que
   * contesta la pregunta con la que se entra a esta página desde un link de hace
   * tres semanas — ¿se hace o no se hace?
   */
  if (cancelada) {
    return {
      tono: 'cancelado',
      texto: 'Esta actividad se canceló. La página queda publicada para que se sepa.',
    };
  }
  if (todoCancelado) {
    return {
      tono: 'cancelado',
      texto: 'Se cancelaron todos los encuentros de esta actividad.',
    };
  }
  /*
   * `hayEncuentros` no es defensivo: una actividad publicada **sin ninguna
   * fecha** también deja `yaPaso` en `true`, y ahí «ya pasó» es tan falso como en
   * el caso cancelado. Sin encuentros no se afirma nada — la ficha ya dice «Sin
   * fechas por venir», que es lo único que se sabe.
   */
  if (yaPaso && hayEncuentros) {
    return {
      tono: 'pasado',
      texto: 'Esta actividad ya pasó. Muchas se repiten: seguí a quien la organiza.',
    };
  }
  if (inscripcion.requiere && inscripcion.cerrada) {
    return {
      tono: 'cerrado',
      texto: inscripcion.cierra
        ? `Las inscripciones cerraron el ${inscripcion.cierra}.`
        : 'Las inscripciones cerraron.',
    };
  }
  // D-127 — el cupo completo avisa, pero **no** cierra la puerta: el canal sigue
  // más abajo porque siempre hay lista de espera y las bajas existen.
  if (inscripcion.requiere && inscripcion.completo) {
    return {
      tono: 'completo',
      texto: 'Cupo completo. Se puede consultar por lista de espera.',
    };
  }
  return null;
};

/**
 * El view-model completo de una página de detalle.
 *
 * `ahora` es el reloj del **build**, y hay que saberlo: la página no lleva
 * JavaScript (§4.3 del diseño, presupuesto de 0 KB), así que «ya pasó» y «las
 * inscripciones cerraron» se congelan hasta el rebuild siguiente. Por eso la
 * página muestra siempre **la fecha** de cierre además del estado: una fecha no
 * puede envejecer mal.
 */
/**
 * Las imágenes de la página, **con la portada primero** — B-268.
 *
 * ── El bug que esto arregla ───────────────────────────────────────────────
 * Este mapeo tiraba el flag `portada` y dejaba el array en el orden en que se
 * cargaron las filas, y los dos consumidores toman `imagenes[0]`: la cabecera de
 * la página y la pared de `/cartelera`. Entonces quien cargaba una foto, después
 * el flyer, y marcaba el flyer como portada con el radio del panel —que es
 * exactamente para eso— seguía viendo la primera en las dos pantallas.
 *
 * No fallaba nada, y encima fallaba **coherente**: las dos páginas mostraban la
 * misma imagen equivocada, así que ni siquiera se notaba comparándolas. Lo
 * encontró el `auditor-trampas` cuando B-265 propagó el mismo `imagenes[0]` a una
 * salida nueva.
 *
 * ── Por qué se ordena acá y no en la plantilla ────────────────────────────
 * Porque «cuál es la portada» es una decisión del dominio y ya tiene una sola
 * respuesta escrita: `portadaDe` (`lib/imagenes.ts`), que es la que usan el panel
 * y la vista previa. Reordenar acá hace que **todo** consumidor del view-model
 * herede la respuesta correcta sin acordarse: la pared, la cabecera y el
 * `og:image` del día que exista. Filtrar en vez de ordenar sería peor — la
 * galería del detalle muestra el resto, y perderlas sería un cambio de producto
 * que nadie pidió.
 *
 * `conPortada` en el panel togglea el booleano y **no mueve la fila**, y eso está
 * bien: el orden del array es el orden en que se cargaron y es lo que la galería
 * respeta. Lo que no puede pasar es que ese orden decida cuál es la portada.
 */
const imagenesDeDetalle = (
  imagenes: readonly ImagenPublica[],
): { url: string; epigrafe: string; ancho: number | null; alto: number | null }[] => {
  /*
   * **El filtro es `imagenesPublicables` (`lib/imagenes.ts`) y no un `urlSegura`
   * escrito acá** — B-854. Es la misma pregunta que el panel hace con
   * `faltaElFlyer`, y hasta B-854 cada lado la contestaba con su propia línea:
   * acá `urlSegura`, allá «la url no está en blanco». Con una portada legacy
   * inválida el panel decía «tiene flyer» y esta lista salía vacía.
   *
   * El `!` es seguro por construcción: `imagenesPublicables` deja pasar
   * exactamente las filas para las que `urlSegura` no devuelve `null`. Lo que se
   * publica es el valor **saneado** y no el crudo, que es lo que ya hacía.
   */
  const saneadas = imagenesPublicables(imagenes).map((i) => ({
    url: urlSegura(i.url)!,
    epigrafe: i.epigrafe,
    ancho: i.ancho ?? null,
    alto: i.alto ?? null,
    portada: i.portada,
  }));

  /*
   * El índice de la portada **se busca después de filtrar**: si la marcada tiene
   * una URL que `urlSegura` rechaza, la portada pasa a ser la primera que sí
   * sirve, que es lo mismo que hace `portadaDe` con una lista sin ninguna
   * marcada. Buscarlo antes dejaría la página sin imagen habiendo otras válidas.
   */
  const n = saneadas.findIndex((i) => i.portada);
  const ordenadas = n > 0 ? [saneadas[n]!, ...saneadas.filter((_, i) => i !== n)] : saneadas;
  return ordenadas.map(({ portada: _portada, ...resto }) => resto);
};

/**
 * El mes que esta página puede enlazar, o `null` — B-331, cierra B-280.
 *
 * Dos condiciones, y las dos tienen que valer:
 *
 * 1. **hay una próxima fecha en pie.** Sin ella el mes ya pasó, y la página de un
 *    mes vencido no es enlazable (se emite con `noindex` solo para que su URL no
 *    devuelva 404, §2.2). La salida de una pasada es `/pasadas`, que el pie ya da.
 * 2. **ese mes tiene página**, o sea que pasó el corte de tres del §2.2. Es lo que
 *    `mesesConPagina` contesta, y por eso viene de afuera: depende de las otras
 *    actividades, no de ésta.
 *
 * El nombre sale del mapa y no de `nombreDeMes` acá: el que lo armó es
 * `mesesEnlazables`, y con dos derivaciones el enlace podría decir «Septiembre» y
 * la página «septiembre de 2026». Es la clase de B-88 en su versión más chica.
 */
const mesEnlazable = (
  siguiente: EncuentroDeDetalle | null,
  mesesConPagina: Readonly<Record<string, string>>,
): { clave: string; nombre: string } | null => {
  const inicio = instanteDeIso(siguiente?.inicioIso ?? null);
  if (!inicio) return null;
  const clave = claveDeMes(inicio);
  const nombre = mesesConPagina[clave];
  return nombre ? { clave, nombre } : null;
};

/**
 * El view-model de la página de detalle.
 *
 * `tonos` es el mismo mapa con el que el listado pinta su cajita —los matices
 * elegidos que viajan en el `events.json`—, y tiene que ser el mismo: es la
 * condición de que las dos pantallas muestren un color y no dos (B-273, D-153).
 * Es un parámetro obligatorio y no uno con default por eso mismo: un default
 * `{}` dejaría al detalle derivando del slug mientras el listado usa lo elegido,
 * o sea el bug de vuelta, en silencio y solo para los tipos pintados a mano.
 */
/** Roadmap 1.1 — las dos formas de agendar un encuentro. */
const agendarDe = (evento: EventoParaAgendar, ics: string) => ({
  google: linkDeGoogleCalendar(evento),
  ics,
  evento,
});

export const detalleDeActividad = (
  a: ActividadPublica,
  etiquetas: MapaDeEtiquetas,
  ahora: Date,
  /**
   * Los matices de cada tipo, ya resueltos — B-273.
   *
   * **Es obligatorio y no tiene default.** Un `{}` de cortesía habría reproducido
   * en silencio el bug que este parámetro vino a cerrar —la cajita del detalle
   * pintada de un color distinto que la del listado— y solo para los tipos con
   * matiz elegido a mano, que es el subconjunto que menos se prueba.
   */
  tonos: TonosDeTipo,
  /**
   * **La actividad está en `estado: 'cancelado'`** — B-110.
   *
   * Llega como argumento y no adentro de `a` porque `estado` **no se proyecta**:
   * `toPublic` no lo emite y no tiene por qué hacerlo. El único que lo sabe es el
   * lector, que ve el documento crudo y sabe de cuál de sus dos queries salió
   * cada actividad (`contenidoDelSitio.ts`).
   *
   * El default es `false` a propósito: la respuesta segura para quien lo omita es
   * «no está cancelada», que es lo que la página venía haciendo.
   */
  cancelada = false,
  /**
   * **Las páginas de mes que existen y se pueden enlazar**, como `{ clave: nombre }`
   * — B-331, cierra B-280. Ver `DetallePublico.mes`.
   *
   * Llega como argumento por lo mismo que `cancelada`: quién tiene página de mes
   * lo decide `mesesEnlazables` sobre el índice **entero**, y esta actividad sola
   * no puede saberlo — depende de cuántas otras caen en su mes.
   *
   * **El default es `{}`, o sea «no enlazar nada»**, y es el lado correcto del
   * error: quien omita el argumento pierde un enlace interno, no publica un 404
   * desde la página que más tráfico recibe.
   */
  mesesConPagina: Readonly<Record<string, string>> = {},
  /**
   * ¿Este tipo tiene hub? — B-107. Ver `DetallePublico.tipoTieneHub`.
   *
   * Mismo patrón que `mesesConPagina`: el default es `false`, el lado que no
   * publica un link que puede no existir.
   */
  tipoTieneHub = false,
  /**
   * **Cómo se enlaza cada lugar del renglón «Dónde»** — B-951. Ver `RutaDeZona`.
   *
   * Mismo patrón que `mesesConPagina` y `tipoTieneHub`, y mismo default seguro:
   * sin él no se enlaza nada, o sea que quien omita el argumento pierde un enlace
   * interno en vez de publicar un 404.
   */
  rutaDeZona: RutaDeZona = SIN_HUBS,
  /**
   * ¿El hub de este tipo **se ofrece**, o sea tiene algo vigente? — B-1800. Ver
   * `DetallePublico.masDelTipo`.
   *
   * No es `tipoTieneHub`: aquél dice que la URL responde, éste que vale la pena
   * mandar a alguien ahí. Lo decide el lector con `slugsOfrecidos`, el mismo
   * corte que la tira de la home. El default es `false` por lo mismo que los
   * demás: quien lo omita pierde un enlace, no manda a nadie a una lista vacía.
   */
  tipoOfrecido = false,
  /**
   * Roadmap 1.5 (B-2172) — los organizadores **con página**. Lo decide el lector
   * con `slugsConPaginaDeOrganizador`, la misma función que emite las páginas.
   * Default vacío, el mismo lado seguro que los demás: sin él no se enlaza nada.
   */
  organizadoresConPagina: ReadonlySet<string> = new Set(),
): DetallePublico => {
  const ordenadas = [...a.sesiones].sort((x, y) => x.inicio.localeCompare(y.inicio));

  /*
   * B-181 — el número se cuenta **dentro de la comisión**, así que hace falta
   * saber cuántas van antes de ésta en su propio grupo. Se lleva un contador por
   * comisión sobre la lista ya ordenada por fecha, que es equivalente a filtrar y
   * buscar el índice —lo que hace `numeroDeEncuentro` en `@calendario`— pero en
   * una sola pasada.
   *
   * **La clave del contador es la comisión que existe de verdad, no el
   * `comisionId` crudo**, y esa diferencia la cobró el `auditor-privacidad`: con
   * el crudo, un `comisionId` colgado se numeraba en un balde propio («Encuentro
   * 1») mientras `numeroDeEncuentro` de `@calendario` lo numeraba junto a los
   * demás huérfanos — el mismo encuentro con dos números, que es la clase de
   * B-88 y encima usando esa equivalencia como argumento. Resolviendo la
   * referencia primero, las dos cuentas agrupan igual: los huérfanos, juntos.
   */
  /*
   * **Se sanea acá, en el origen, y con la función de `@calendario`.**
   *
   * Dos pasadas del `auditor-privacidad` para llegar acá, y las dos lecciones
   * valen: primero el `.trim()` estaba en el armado del grupo, que cubre el
   * encabezado y la cuenta pero **no** `EncuentroDeDetalle.comision.etiqueta` —que
   * sale de este `Map` y es lo que alimenta el `subEvent.name`—; después, con el
   * trim acá, las dos **salidas** dejaron de coincidir, porque el evento de
   * Calendar deriva por su cuenta desde el documento crudo. La divergencia no se
   * había arreglado: se había mudado de adentro de la salida 6 a entre la 6 y la 2.
   *
   * `etiquetaDeComision` (en `@calendario`, importada acá como `etiquetaSaneada`)
   * es ahora la única derivación de «esta comisión tiene nombre» **del lado de las
   * salidas**, y los cinco consumidores la comparten (D-20, D-71). El schema tiene
   * la suya para pedir el nombre al publicar, que es una validación de entrada y
   * no una proyección; hoy coinciden en valor. Devuelve `null` cuando no
   * dice nada, y es null-safe: un documento editado a mano sin `etiqueta` hacía que
   * un `.trim()` a secas tirara un `TypeError` adentro de `getStaticPaths`, o sea
   * **el build entero**.
   */
  const etiquetaDeComision = new Map(
    (a.comisiones ?? []).map((c) => [c.id, etiquetaSaneada(c) ?? '']),
  );
  const claveDe = (comisionId: string | null): string =>
    comisionId && etiquetaDeComision.has(comisionId) ? comisionId : '';
  const contados = new Map<string, number>();
  const idsDeFila = new Set((a.modalidades ?? []).map((m) => m.id));
  /*
   * Roadmap 1.1 — el lugar del evento que se agenda: la misma función que el
   * calendario público, sobre la sede ya proyectada (el derivado «primera fila
   * con sede», igual que allá).
   */
  const ubicacion = construirUbicacion({ sede: a.sede, modalidad: a.modalidad }, etiquetas) ?? '';

  const enOrden: EncuentroDeDetalle[] = ordenadas.map((s) => {
    const inicio = instanteDeIso(s.inicio);
    const fin = instanteDeIso(s.fin) ?? inicio;
    const clave = claveDe(s.comisionId);
    const numero = (contados.get(clave) ?? 0) + 1;
    contados.set(clave, numero);
    const etiqueta = clave ? (etiquetaDeComision.get(clave) ?? '') : '';
    return {
      id: s.id,
      // Se numera sobre **todas**, canceladas incluidas: el número es la
      // identidad del encuentro dentro del ciclo, no un recuento en vivo de los
      // que siguen en pie. Es la misma regla que el evento de Calendar (D-95):
      // numerar sobre las no canceladas renombraba los otros siete eventos al
      // cancelar el tercero (B-84).
      numero,
      /*
       * B-181 — solo si la comisión existe de verdad: un `comisionId` colgado se
       * lee como «sin comisión», igual que en `comisionDe` de `@calendario`.
       *
       * **Viaja la etiqueta y no el id**, y eso lo cobró el `auditor-privacidad`:
       * el id es un dato interno del documento, la plantilla no lo usa —agrupa
       * con lo que ya viene agrupado— y una excepción del barrido para algo que
       * nunca se pinta es la clase de permiso que después habilita al campo
       * siguiente. El agrupado se resuelve **acá adentro**, donde el id todavía
       * está a mano.
       */
      comision: etiqueta ? { etiqueta } : null,
      filaId: s.modalidadId && idsDeFila.has(s.modalidadId) ? s.modalidadId : null,
      inicioIso: inicio ? isoConOffset(inicio) : '',
      finIso: fin ? isoConOffset(fin) : '',
      fecha: inicio ? fechaLarga(inicio) : '',
      hora: s.horarioAConfirmar ? HORARIO_A_CONFIRMAR : inicio ? hora(inicio) : '',
      horarioAConfirmar: s.horarioAConfirmar === true,
      bloque: inicio ? partesDeFecha(inicio) : { dia: '', diaSemana: '', mes: '' },
      tema: s.tema,
      lectura: s.lectura,
      cancelada: s.cancelada,
      // B-98 — ya viene saneado por `toPublic` (`motivoDeCancelacion`); la
      // condición es por si un día la proyección se arma por otro camino, y el
      // `?? null` por una proyección vieja (un fixture) que no traiga el campo.
      motivoCancelacion: s.cancelada ? s.motivoCancelacion ?? null : null,
      paso: Boolean(fin && fin.getTime() < ahora.getTime()),
      // Se resuelve en la segunda pasada: «el próximo» depende de todos.
      esProximo: false,
      agendar:
        // Ni el encuentro cancelado ni la actividad cancelada entera (B-110),
        // cuyos encuentros no vienen marcados uno por uno.
        inicio && fin && !s.cancelada && !cancelada && fin.getTime() >= ahora.getTime()
          ? agendarDe({
              uid: `${s.id}@${DOMINIO}`,
              // El mismo título que el evento del calendario público (D-520).
              titulo: tituloDeEvento(a.titulo, etiqueta || null, s.tema),
              inicioIso: inicio.toISOString(),
              finIso: fin.toISOString(),
              // B-2175 — sin horario, se agenda el día entero.
              ...(s.horarioAConfirmar ? { dia: diaEnZona(inicio) } : {}),
              ubicacion,
              url: urlDeDetalle(a.slug),
              // El reloj del build (B-1850), no el del momento en que corre el endpoint.
              generadoIso: ahora.toISOString(),
            }, rutaDelIcs(a.slug, s.id))
          : null,
    };
  });

  const vivos = enOrden.filter((e) => !e.cancelada);
  const proximos = vivos.filter((e) => !e.paso);
  const siguiente = proximos[0] ?? null;
  // Segunda pasada: marcar el próximo por su id. Comparar por id y no por
  // posición es la misma regla de siempre (§7.2, trampa 2): el índice del array
  // cambia al cancelar una fila y el uuid no.
  const encuentros: EncuentroDeDetalle[] = enOrden.map((e) => ({
    ...e,
    esProximo: e.id === siguiente?.id,
  }));

  const modalidades = a.modalidades.map((m) => modalidadDeDetalle(m, etiquetas, rutaDeZona));
  const cierra = instanteDeIso(a.inscripcion.cierraEn);

  const tipoEtiqueta = etiquetaDe(etiquetas, 'tipo', a.tipo);
  const donde = dondeCorto(modalidades);
  /*
   * El mismo renglón, aplanado, para el `<title>` y la `meta description` —
   * B-951. Los dos son **texto plano** por definición (una `<meta>` no lleva
   * markup), así que ahí no hay nada que enlazar; lo que sí tiene que pasar es
   * que digan exactamente lo mismo que la ficha, y por eso se derivan de la misma
   * lista en vez de volver a armarse.
   */
  const dondeTexto = donde.map((p) => p.texto).join(' · ');

  const canal = {
    requiere: a.inscripcion.requiere,
    destino: a.inscripcion.destino,
    accion: a.inscripcion.requiere
      ? accionDeInscripcion(a.inscripcion.via, a.inscripcion.destino, a.titulo)
      : null,
    cupo: a.inscripcion.cupo,
    completo: a.inscripcion.completo,
    cierra: cierra ? fechaCompleta(cierra) : null,
    cerrada: Boolean(cierra && cierra.getTime() <= ahora.getTime()),
  };

  // §7.3 del diseño con la corrección de B-254: sin ningún encuentro en pie la
  // actividad **no pasó**, se canceló. Los dos casos llegaban a `yaPaso: true`.
  /*
   * B-181 — los encuentros agrupados por comisión. El orden es el del documento y
   * los de cada una salen ya ordenados por fecha, porque `encuentros` lo está.
   *
   * Una comisión **sin ningún encuentro no se emite**: es una etiqueta a medio
   * cargar, y pintarla dejaría un título con nada abajo. **La que no tiene nombre
   * sí se emite**, y se pinta sin encabezado: ahí lo que falta es el título, no las
   * fechas, y esconderlas fue el hallazgo H1 de la segunda pasada del
   * `auditor-privacidad` (el comentario decía lo contrario veinte líneas arriba del
   * que lo explica, que es la instrucción para que alguien lo reponga).
   *
   * Se calcula acá arriba y no en el objeto de retorno porque lo usan dos cosas:
   * el campo `comisiones` y el rótulo del ciclo, que con opciones cambia de
   * sujeto.
   */
  const { grupos: agrupados, sinComision: huerfanos } = porComision(
    a.comisiones ?? [],
    ordenadas.map((s, i) => ({ comisionId: s.comisionId, encuentro: encuentros[i]! })),
  );
  const grupos = [
    /*
     * **Se filtra por «tiene encuentros» y NO por «tiene nombre»** — lo cobró el
     * `auditor-privacidad` en su segunda pasada, y era el mismo error que la bolsa
     * de huérfanos vino a arreglar, un paso más adentro: una comisión que **existe
     * pero todavía no tiene etiqueta** se llevaba sus fechas puestas. `porComision`
     * solo manda a `sinComision` lo que no resuelve, así que esas filas caían en su
     * grupo, el grupo se descartaba, y —si alguna otra comisión sí tenía nombre— la
     * plantilla entraba por la rama de grupos y esas fechas no se pintaban en
     * ningún lado. El JSON-LD las seguía emitiendo, así que Google veía un
     * `subEvent` que la página no mostraba.
     *
     * Y es alcanzable sin editar nada a mano: la regla que pide el nombre vive en
     * el nivel «publicar», así que una **cancelada** —que conserva su página
     * indexada por B-110— se guarda con una comisión recién agregada y sin nombre.
     *
     * El encabezado lo resuelve la plantilla con `c.etiqueta || null`, igual que
     * con la bolsa: sin nombre, el grupo se pinta sin título.
     */
    ...agrupados
      .filter((g) => g.sesiones.length > 0)
      .map((g) => ({
        /*
         * El saneado de verdad está **en el origen** (`etiquetaDeComision`, arriba):
         * ahí es donde nace la etiqueta que consumen los cuatro —esta, el
         * encabezado, la cuenta y el `subEvent.name`—. Éste queda como red para el
         * caso en que alguien agregue una fuente nueva a `porComision`, y es
         * inocuo: trimar dos veces no cambia nada.
         *
         * **Qué se está evitando:** el schema define «tiene nombre» como
         * `etiqueta.trim() !== ''` y este lado lo definía por truthiness, así que
         * difieren en exactamente un valor, `'   '`. Con la regla del nombre
         * viviendo en el nivel publicar, el estado que lo acepta es `cancelado` —
         * la rama con página indexada (B-110).
         *
         * **Y no llega por el panel:** `formADocumento` ya trima la etiqueta
         * (`limpiar`), así que esto es la red para un documento **editado a mano**
         * o para una versión vieja restaurada verbatim — la misma clase que la
         * defensa de `comisionDe` contra un `comisionId` colgado. La primera
         * versión de este comentario decía que el form se escribe crudo y era
         * falso para este campo; lo cobró el `auditor-privacidad`.
         */
        etiqueta: etiquetaSaneada(g.comision) ?? '',
        encuentros: g.sesiones.map((x) => x.encuentro),
      })),
    /*
     * **La bolsa de huérfanos, sin título** — lo cobró el `auditor-privacidad`, y
     * era el peor de los cinco hallazgos: con los grupos armados solo desde
     * `comisiones`, un encuentro cuyo `comisionId` no resuelve **desaparecía de la
     * página**. `lib/comisiones.ts` tiene esa bolsa justamente porque «perder una
     * fila en pantalla es el peor de los dos errores posibles», y el lado público
     * cometía ese error.
     *
     * No es un caso de consola nada más: las tres reglas de coherencia viven en el
     * nivel «publicar», así que una actividad **cancelada** —que conserva su
     * página por B-110— se puede guardar con encuentros huérfanos, y esa página es
     * exactamente donde la fecha tiene que seguir visible.
     *
     * Sin título a propósito: no hay ninguna etiqueta honesta para «ninguna de
     * las de arriba», y un encabezado inventado afirmaría un grupo que el
     * documento no tiene.
     */
    ...(huerfanos.length > 0 && agrupados.some((g) => g.sesiones.length > 0)
      ? [{ etiqueta: '', encuentros: huerfanos.map((x) => x.encuentro) }]
      : []),
    /*
     * La invariante que hace segura toda esta rama, y la fija un test: **la unión
     * de los grupos son todos los encuentros**. Si el día que alguien agregue un
     * filtro más acá una fila se cae de la página, ese test se pone rojo — es la
     * propiedad, no el caso.
     */
  ];

  /** Los grupos que son una opción de verdad: los que tienen nombre (B-181). */
  const conNombre = grupos.filter((g) => g.etiqueta);

  const todoCancelado = encuentros.length > 0 && vivos.length === 0;
  const yaPaso = proximos.length === 0;

  /*
   * B-980 — el link de la reunión pegado en la descripción sale de las tres
   * salidas del detalle que la leen: el cuerpo, la `meta description` y el
   * JSON-LD, que salen de `resumen`.
   */
  const linksDeReunion = [a.online, ...a.modalidades.map((m) => m.online)].flatMap((o) =>
    o?.url ? [o.url] : [],
  );
  const descripcion = sinLinksDeReunion(a.descripcion, linksDeReunion);

  const inscripcion = {
    ...canal,
    // B-110 — una actividad cancelada **no invita a anotarse**, ni con el botón
    // ni con el canal en texto. Es la segunda de las tres cosas que pide el §7.3.
    mostrarAccion: canal.accion !== null && !yaPaso && !canal.cerrada && !cancelada,
    mostrarCanal: canal.requiere && canal.accion === null && !cancelada,
    resumen: resumenDeInscripcion(cancelada, canal),
  };

  return {
    agendarProximo: encuentros.find((e) => e.esProximo)?.agendar ?? null,
    compartirPorWhatsApp: linkParaCompartirPorWhatsApp(a.titulo, urlDeDetalle(a.slug)),
    cancelada,
    slug: a.slug,
    titulo: a.titulo,
    tipo: a.tipo,
    tipoEtiqueta,
    tipoTieneHub,
    tipoColor: colorDeTipo(a.tipo, tonos[a.tipo]),
    descripcion,
    descripcionEnlazada: enlazarDescripcion(descripcion),
    resumen: resumenDe(descripcion),

    imagenes: imagenesDeDetalle(a.imagenes),

    esCiclo: a.esCiclo,
    /*
     * B-181 — al rótulo van **solo los grupos que son una opción de verdad**, o
     * sea los que tienen etiqueta. Lo cobró el `auditor-privacidad`: con la bolsa
     * de huérfanos adentro de la cuenta, dos comisiones más un encuentro colgado
     * publicaban «3 opciones para sumarse», que es una frase falsa producida por
     * el arreglo anterior.
     *
     * `conNombre` se calcula **una vez** y lo consumen las tres frases públicas:
     * este rótulo, el `<h2>` de la sección y la bajada (ver `opcionesConNombre`).
     */
    rotuloCiclo: rotuloDeCiclo(a.esCiclo, vivos, conNombre),
    opcionesConNombre: conNombre.length,
    encuentros,
    comisiones: grupos,
    proxima: siguiente
      ? {
          fecha: siguiente.fecha,
          desde: siguiente.hora,
          hasta: horaDeFin(siguiente),
          iso: siguiente.inicioIso,
        }
      : null,
    yaPaso,
    // §7.2 — «ya empezó, se puede entrar»: quedan encuentros y el primero quedó
    // atrás. Es lo que evita que la página diga «empieza el 3 de septiembre» en
    // octubre.
    yaEmpezo: proximos.length > 0 && proximos.length < vivos.length,
    mostrarEncuentros:
      encuentros.length > 1 ||
      encuentros.some((e) => e.tema || e.lectura || e.cancelada),

    modalidades,
    donde,
    mapaDeFicha: mapaDeFicha(modalidades),

    arancel: (() => {
      const etiqueta = etiquetaDe(etiquetas, 'arancel', a.arancel.tipo);
      /*
       * B-114 — el monto solo cuenta si el arancel lo admite. El schema ya lo
       * impide, pero un documento anterior a esa regla —o restaurado del
       * historial— puede traer las dos cosas, y la página no puede publicar
       * «Gratis · $8.000». Se ignora acá, en el view-model, que es el único lugar
       * que ve las dos mitades.
       */
      const monto = admiteMonto(a.arancel.tipo) ? (a.arancel.monto ?? null) : null;
      return {
        etiqueta,
        notas: a.arancel.notas,
        esGratis: a.arancel.tipo === 'gratis',
        monto,
        precio: monto != null && etiqueta ? `${etiqueta} · ${montoLegible(monto)}` : etiqueta,
      };
    })(),

    /*
     * B-812 — el `validFrom` del `Offer`. Ver `DetallePublico.ofertaDesde`: el
     * campo se llama por su uso y no por su origen. El `|| null` es lo que evita
     * publicar un `validFrom: ''` cuando `createdAt` todavía es el sentinel de
     * `serverTimestamp()` y `toPublic` devolvió la cadena vacía.
     */
    ofertaDesde: a.creadoEn || null,

    inscripcion,

    organizador: {
      // Roadmap 1.5 — la etiqueta de `/opciones/organizador` si la hay (renombrarla
      // cambia todas las páginas), y si no el nombre guardado.
      nombre: nombreDeOrganizador(a.organizador, (slug) => etiquetas.organizador?.[slug]),
      instagram: arrobaInstagram(a.organizador.instagram),
      instagramUrl: enlaceInstagram(a.organizador.instagram),
      web: a.organizador.web,
      webUrl: urlSegura(a.organizador.web),
      ruta:
        a.organizador.slug && organizadoresConPagina.has(a.organizador.slug)
          ? rutaDeOrganizador(a.organizador.slug)
          : null,
    },
    /*
     * **La condición es el nombre y no el objeto** — B-854.
     *
     * `formADocumento` ya escribe `tallerista: null` cuando no hay nombre («el
     * tallerista solo tiene sentido si tiene nombre», `lib/actividades.ts`) y el
     * tablero del catálogo cuenta con esa misma regla (`diceQuienLaDa`,
     * `lib/estadoDelCatalogo.ts`). Acá se miraba el objeto, así que un documento
     * **anterior** a esa regla —o editado fuera del panel— publicaba las dos
     * cosas: un `<h2>Quién lo da</h2>` con el nombre en blanco debajo, y un
     * `performer: { name: '' }` en el JSON-LD, que es el formato que las máquinas
     * creen. Es la misma pregunta contestada por dos funciones que nacieron para
     * cosas distintas — la clase de B-88.
     *
     * Se corrige acá y no en la línea del `performer` a propósito: éste es el
     * punto de paso obligado de la página (D-140), así que la plantilla deja de
     * poder pintar la sección vacía por el mismo cambio. Mismo criterio que
     * `libroPublico` en `toPublic.ts`, que ya descarta el libro sin título.
     */
    tallerista: a.tallerista?.nombre?.trim()
      ? {
          nombre: a.tallerista.nombre,
          bio: a.tallerista.bio,
          instagram: arrobaInstagram(a.tallerista.instagram),
          instagramUrl: enlaceInstagram(a.tallerista.instagram),
        }
      : null,
    /*
     * **La condición es el título y no el objeto** — B-891, la misma forma que el
     * tallerista de acá arriba. `libroPublico` ya descarta la cáscara antes de
     * llegar acá, pero este view-model es el punto de paso obligado de la página
     * (D-140) y no puede depender de que su entrada venga limpia: con el objeto
     * como condición, `{ titulo: '   ', autor: 'Bolaño' }` renderizaba «Se
     * presenta    , de Bolaño» en el HTML que Google indexa. Mismo predicado que
     * `formADocumento`, `bloqueLibro`, `construirDescripcion` y `libroPublico`.
     *
     * El autor de solo espacios es `''` por la misma pregunta, para que la
     * plantilla no cuelgue «, de    ». El texto no se trimea (B-885).
     */
    libro: a.libro?.titulo?.trim()
      ? { titulo: a.libro.titulo, autor: a.libro.autor?.trim() ? a.libro.autor : '' }
      : null,
    material: {
      tiene: a.material.tiene,
      items: a.material.items.map(itemDeDetalle),
    },
    tags: a.tags.map((t) => etiquetaDe(etiquetas, 'tag', t)),
    // Mismo criterio que `tags`: sale la **etiqueta** y no el slug. El eje se
    // llama `incluye-actividad` porque así se llama la taxonomía (§4.1), aunque
    // el campo del documento sea `incluye`.
    incluye: a.incluye.map((s) => etiquetaDe(etiquetas, 'incluye-actividad', s)),

    aviso: avisoDeEstado(cancelada, todoCancelado, yaPaso, encuentros.length > 0, inscripcion),

    mes: mesEnlazable(siguiente, mesesConPagina),
    masDelTipo:
      // Los dos, y no solo el segundo: ofrecido implica emitido por construcción
      // (`hubsOfrecidos` filtra `hubsDelSitio`), pero si un llamador los pasa
      // incoherentes, el lado del error es no enlazar un 404.
      yaPaso && tipoTieneHub && tipoOfrecido
        ? {
            ruta: rutaDeTipo(a.tipo),
            texto: `Más ${pluralDeTipo(a.tipo, tipoEtiqueta).toLowerCase()}`,
          }
        : null,

    meta: {
      // §5.1 del diseño — el título de la actividad **primero**: Google recorta a
      // ~60 caracteres y lo que importa es el nombre, no la marca. El barrio
      // entra porque es la palabra que hace match con «taller de escritura villa
      // crespo».
      // B-2216 — barrio o ciudad, y no la sede: ver `dondeDelTitulo`.
      titulo: `${a.titulo} · ${tipoEtiqueta} ${dondeDelTitulo(modalidades) || `en ${dondeTexto}`} — ${NOMBRE}`,
      // Con la descripción vacía cae al formato armado, que es más útil que una
      // frase trunca (§7.7).
      descripcion:
        resumenDe(descripcion) ||
        [tipoEtiqueta, siguiente?.fecha, dondeTexto, etiquetaDe(etiquetas, 'arancel', a.arancel.tipo)]
          .filter(Boolean)
          .join(' · '),
    },
  };
};

// ─────────────────────────────────────────────────────────────────
// Datos estructurados — `Event` de schema.org (§5.2 y §5.3 del diseño)
// ─────────────────────────────────────────────────────────────────

/**
 * El `@type` según el tipo de actividad. Un tipo nuevo de la taxonomía (§4) cae
 * al genérico `Event`, que siempre es válido: la alternativa —adivinar un subtipo
 * por el nombre— es marcar un dato que no sabemos.
 */
const TIPO_SCHEMA: Record<string, string> = {
  taller: 'EducationEvent',
  'club-lectura': 'EducationEvent',
  presentacion: 'LiteraryEvent',
  charla: 'LiteraryEvent',
  encuentro: 'LiteraryEvent',
};

const MODO_ASISTENCIA: Record<Modalidad, string> = {
  presencial: 'https://schema.org/OfflineEventAttendanceMode',
  virtual: 'https://schema.org/OnlineEventAttendanceMode',
  hibrido: 'https://schema.org/MixedEventAttendanceMode',
};

const PROGRAMADO = 'https://schema.org/EventScheduled';
const CANCELADO = 'https://schema.org/EventCancelled';

/**
 * Los `location`: un `Place` por sede y un `VirtualLocation` por plataforma.
 *
 * **El `url` del `VirtualLocation` es la canónica de la actividad** — §5.4 del
 * diseño, completado en B-109 (D-165). Google pide ahí la URL donde se consigue
 * el acceso, y esa es **esta página**: nunca `online.url`, ni con
 * `urlPublica: true` (D-139). El JSON-LD es lo primero que cosecha un bot, así
 * que el link de la reunión no llega ahí por ningún camino — la trampa 5.
 *
 * Hasta que el dominio existió el lugar salía sin `url`, porque una URL relativa
 * ahí no es válida y una absoluta inventada es peor que nada.
 */
const lugaresDe = (
  d: DetallePublico,
  filas: DetallePublico['modalidades'] = d.modalidades,
): Record<string, unknown>[] =>
  filas.flatMap((m) => {
    const salida: Record<string, unknown>[] = [];
    if (m.sede) {
      salida.push({
        '@type': 'Place',
        name: m.sede.nombre,
        address: {
          '@type': 'PostalAddress',
          streetAddress: m.sede.direccion,
          addressLocality: m.sede.ciudad,
          addressCountry: 'AR',
        },
      });
    }
    if (m.plataforma) {
      salida.push({
        '@type': 'VirtualLocation',
        /*
         * B-190 — sin `name` cuando la plataforma todavía no está confirmada:
         * no hay ninguna que nombrar, y `name: "A confirmar"` sería una
         * plataforma inventada en los datos estructurados que indexa Google —
         * justo lo que este bloque existe para evitar con el link de la
         * reunión (ver el docblock de `lugaresDe`). `VirtualLocation` no pide
         * `name`, así que omitirlo no rompe el resultado enriquecido.
         */
        ...(m.plataformaAConfirmar ? {} : { name: m.plataforma }),
        url: urlDeDetalle(d.slug),
      });
    }
    return salida;
  });

/**
 * El JSON-LD de la página, o `null` si no se puede emitir uno honesto.
 *
 * Las reglas del §5.3 del diseño, todas verificables y todas con su test:
 *
 * 1. **Las fechas llevan el offset de Buenos Aires** (`isoConOffset`), no `Z`. Un
 *    `19:00` publicado como `22:00Z` está bien, pero un consumidor que lo muestre
 *    sin convertir dice «22:00» y la gente llega tarde (trampa 1).
 * 2. **Un ciclo es un `EventSeries` con `subEvent`**, no N eventos sueltos: la
 *    traducción literal del §2.2. N eventos sueltos le dirían a Google que hay
 *    ocho actividades distintas compitiendo entre sí. Y **cada `subEvent` es un
 *    item completo**, no una cáscara con fechas: hereda de la actividad el
 *    lugar, la descripción y el organizador —el mismo hecho en otra fecha—,
 *    porque `location` es obligatorio en un `Event` (**B-721**). El `offers`,
 *    en cambio, se vuelve a decidir encuentro por encuentro, y con más de una
 *    forma de cursar el `location` es el de la fila del encuentro (**B-734**):
 *    ver la rama de la serie, al final de esta función.
 * 3. **Una sesión cancelada conserva su fecha** con `eventStatus:
 *    EventCancelled`. Google pide el `startDate` original: sin él no puede
 *    tacharlo en el resultado.
 * 4. **`offers` solo con precio real, y solo si todavía se puede conseguir.** Con
 *    `gratis` se emite `price: "0"`; con cualquier otro arancel **no se emite
 *    precio**, porque `arancel.tipo` es un slug y no un monto — un `0` en un
 *    taller arancelado es un dato falso publicado en un formato que las máquinas
 *    creen (**B-114** pide el campo de monto que falta). Y no se emite `offers`
 *    con la actividad cancelada, con la inscripción cerrada, **ni con la
 *    actividad ya pasada** (B-650): ver `ofrecible`, más abajo. Y lleva
 *    `validFrom` con la fecha de alta cuando la hay (**B-812**,
 *    `DetallePublico.ofertaDesde`): no es «desde cuándo se puede inscribir»
 *    —ese campo no existe— pero es una cota inferior y no una invención.
 * 5. **`performer` solo si hay tallerista.** No se inventa el organizador como
 *    performer. Y «hay tallerista» es **que tenga nombre**, no que el objeto
 *    exista (B-854): la condición vive en `detalleDeActividad`, así que ésta es
 *    la misma respuesta que da la página y la que cuenta el tablero del catálogo
 *    (`diceQuienLaDa`). Un `performer` con el `name` en blanco no es un
 *    resultado enriquecido, es un dato falso en un formato que las máquinas
 *    creen.
 * 6. **Nada de `aggregateRating`, `review`, ni `Offer` sin respaldo.** Marcar lo
 *    que la página no muestra es lo que hace que Google desconfíe del sitio
 *    entero.
 *
 * Y el caso del §7.7 que decide devolver `null`: **una actividad presencial sin
 * sede cargada no lleva JSON-LD**. `location` es obligatorio y un `Place`
 * inventado es peor que no tener datos estructurados.
 */
export const datosEstructurados = (d: DetallePublico): Record<string, unknown> | null => {
  const lugares = lugaresDe(d);
  if (lugares.length === 0) return null;

  const conFecha = d.encuentros.filter((e) => e.inicioIso);
  const vivos = conFecha.filter((e) => !e.cancelada);

  /*
   * **De qué encuentros salen las fechas de la serie** — B-110.
   *
   * Con la actividad cancelada se usan **todos** los que tienen fecha y no solo
   * los que están en pie, porque es justo el caso en el que Google necesita el
   * `startDate` original: un `eventStatus: EventCancelled` sin fecha no le dice
   * nada, y con la fecha puede tachar el resultado que ya tiene indexado. Es la
   * regla 3 de este docblock un nivel más arriba — de la sesión cancelada a la
   * actividad cancelada.
   *
   * Sin cancelar, sin un solo encuentro en pie no hay evento que anunciar: emitir
   * la serie entera cancelada sería marcar como agenda algo que no va a pasar.
   * Ése es el caso de B-254 y sigue devolviendo `null`.
   */
  const conFechas = d.cancelada ? conFecha : vivos;
  if (conFechas.length === 0) return null;

  const subtipo = TIPO_SCHEMA[d.tipo] ?? 'Event';
  /*
   * La modalidad de la actividad entera es `modalidadResultante` —la misma que
   * guarda el documento—, no una regla propia. Hasta B-2150 esto se la escribía
   * con un `every(...)`: daba lo mismo, pero era la clase de B-88.
   */
  const modo = MODO_ASISTENCIA[modalidadResultante(d.modalidades)];

  /**
   * ¿Esto todavía se puede conseguir? — la regla 4 del §5.3, entera.
   *
   * El diseño la escribe así: «`InStock` si la inscripción está abierta **y hay
   * sesiones por venir**». La segunda mitad no estaba (**B-650**), y era la que
   * más pesa: `inscripcion.cerrada` mira solo `cierra`, y una actividad **sin
   * fecha de cierre** —el caso normal— queda abierta para siempre. O sea que el
   * taller de enero seguía publicando `availability: InStock` en septiembre, en
   * el formato que Google lee como una afirmación.
   *
   * Es exactamente la trampa que el §7.1 ya nombraba para el CTA de la página
   * —«el CTA se decide por fecha, no por `inscripcion.abierta`»— un nivel más
   * abajo: el botón de la página ya se apagaba con `yaPaso` (`mostrarAccion`) y
   * el JSON-LD no. Las dos superficies dicen lo mismo ahora, y salen del mismo
   * campo del view-model.
   */
  const ofrecible = !d.cancelada && !d.yaPaso && !d.inscripcion.cerrada;

  const comun = {
    '@context': 'https://schema.org',
    name: d.titulo,
    description: d.resumen,
    /*
     * **La canónica del evento** — B-109 (D-165). Es lo que le dice a Google
     * cuál es la página de esta actividad, y sale de `urlDeDetalle`, la misma
     * función que arma el `href` del listado: el `url` del JSON-LD, el
     * `canonical` del `<head>` y la entrada del sitemap no pueden ser tres URLs
     * distintas de la misma página.
     */
    url: urlDeDetalle(d.slug),
    eventAttendanceMode: modo,
    // B-110 / §7.3 — es exactamente lo que Google pide para dejar de mostrarla
    // como vigente sin que la URL se caiga.
    eventStatus: d.cancelada ? CANCELADO : PROGRAMADO,
    location: lugares.length === 1 ? lugares[0] : lugares,
    organizer: {
      '@type': 'Organization',
      name: d.organizador.nombre,
      /*
       * **`webUrl` y no `web`**, o sea el saneado y no el crudo. Lo encontró el
       * `auditor-privacidad`: el HTML ya caía a texto plano cuando la web no era
       * una URL válida, pero acá se publicaba tal cual — y `schema.ts` valida
       * `organizador.web` como texto opcional, no como URL, así que es texto
       * libre de verdad. Un `javascript:…` o un «Casa Brandon / IG @…» salían al
       * `<script type="application/ld+json">`, que es lo primero que cosecha un
       * bot y lo lee una máquina que puede convertirlo en link.
       *
       * Es la regla 2 del docblock de este archivo aplicada a la superficie que
       * se había olvidado: **ningún `href` sin `urlSegura`, y el JSON-LD también
       * es un href.**
       */
      ...(d.organizador.webUrl ? { url: d.organizador.webUrl } : {}),
    },
    ...(d.tallerista ? { performer: { '@type': 'Person', name: d.tallerista.nombre } } : {}),
    ...(d.imagenes[0] ? { image: d.imagenes[0].url } : {}),
    /*
     * **`offers` solo si esto todavía se puede conseguir** — las tres puertas de
     * la regla 4, en una sola condición (`ofrecible`, arriba).
     *
     * Las tres dicen lo mismo con distinta cara: un `Offer` con
     * `availability: InStock` afirma que hoy se puede entrar. Marcar como
     * conseguible algo que no lo es es de lo que hace que Google desconfíe del
     * sitio entero (regla 6), y las tres formas de que sea falso son la actividad
     * cancelada (B-110), la inscripción cerrada, y **que ya haya pasado**
     * (B-650) — la que faltaba.
     *
     * El precio es la cuarta puerta y es la de B-114: **solo `gratis` emite
     * monto**. `arancel.tipo` es un slug de taxonomía y no un número, así que un
     * `price: '0'` en un taller arancelado es un dato falso publicado en un
     * formato que las máquinas creen. Para tener precio real hace falta un campo
     * de monto en el modelo, que es lo que B-114 sigue pidiendo.
     */
    ...(ofrecible
      ? {
          offers: {
            '@type': 'Offer',
            /*
             * **B-114 · el precio de verdad, que es lo que este ítem pedía.**
             * Antes solo se emitía `price: '0'` para `gratis` y nada más, porque
             * `arancel.tipo` es un slug y no un número: un `0` en un taller pago
             * es un dato falso en un formato que las máquinas creen.
             *
             * Ahora hay monto en el modelo, así que hay tres casos y no dos:
             * `gratis` → `0`; con monto cargado → el monto; **sin monto y no
             * gratis → sigue sin emitir precio**, que es la regla original y no
             * una excepción — es la mitad del circuito («a la gorra») y un
             * arancelado al que nadie le cargó el número.
             *
             * El número va **sin formato** (`'15000'`, no `'$15.000'`): el
             * consumidor es una máquina y `priceCurrency` ya dice la moneda.
             */
            ...(d.arancel.esGratis
              ? { price: '0', priceCurrency: 'ARS' }
              : d.arancel.monto != null
                ? { price: String(d.arancel.monto), priceCurrency: 'ARS' }
                : {}),
            /*
             * **`validFrom`, con la cota inferior y no con el dato que falta** —
             * B-812. Es el único de los nueve avisos del informe «Eventos» que era
             * código y no dato faltante (24 elementos, lectura del 2026-09-08): el
             * campo no se emitía nunca, y sin él Google trata la oferta como
             * válida desde siempre.
             *
             * Lo que va es `ofertaDesde` —la fecha de alta, ver su docblock—, que
             * no es «desde cuándo se puede inscribir» pero tampoco lo inventa:
             * nada se pudo ofrecer antes de existir. **Sin fecha no se emite la
             * clave**: un `validFrom: ''` es peor que el aviso, porque el aviso
             * dice que falta un dato y la cadena vacía dice que hay uno.
             */
            ...(d.ofertaDesde ? { validFrom: d.ofertaDesde } : {}),
            availability: 'https://schema.org/InStock',
            category: d.arancel.etiqueta,
            // §5.4 — dónde se consigue: **esta página**, nunca el canal de
            // inscripción crudo ni el link de la reunión (B-109, D-165).
            url: urlDeDetalle(d.slug),
          },
        }
      : {}),
  };

  /*
   * Una sola sesión no es una serie: `EventSeries` con un solo `subEvent` es
   * ruido para el consumidor.
   *
   * La cuenta es sobre **todos** los encuentros con fecha y no sobre los que
   * quedan en pie, y ahí hay un caso que se pierde fácil: un ciclo de dos con uno
   * cancelado tiene un solo encuentro vivo, pero el cancelado también tiene que
   * salir —con su fecha original y marcado— porque es lo que Google necesita
   * para tacharlo (regla 3). Contando los vivos, ese subevento desaparecía.
   */
  if (conFecha.length === 1) {
    return {
      ...comun,
      '@type': subtipo,
      startDate: inicioLd(conFechas[0]!),
      endDate: finLd(conFechas[0]!),
    };
  }

  /*
   * **Cada `subEvent` es un item completo, no una cáscara con fechas** — B-721.
   *
   * Un `subEvent` es *la misma actividad en otra fecha*: el mismo organizador,
   * la misma descripción, el mismo arancel y **los mismos lugares que la
   * actividad ofrece** (el caveat de esa última está abajo). Hasta acá llevaba
   * solo `name`, `startDate`, `endDate` y `eventStatus`, y eso tiene dos costos:
   *
   * 1. **`location` es obligatorio en un `Event`.** Un `subEvent` sin él es un
   *    item incompleto que hoy Google tolera —hereda del padre— pero que no
   *    tenemos por qué apoyar en esa tolerancia. Es el §7.7 un nivel más abajo:
   *    si una actividad sin sede no lleva JSON-LD, un encuentro sin lugar
   *    tampoco debería llevarlo a medias.
   * 2. Es lo que explica **tres de los nueve avisos de Search Console**
   *    (`description`, `organizer` y `offers`, 25 elementos cada uno): los 25 no
   *    son 25 páginas, son los `subEvent` de esta rama, que Search Console
   *    cuenta como items propios. La cuenta entera está en el análisis de B-721.
   *
   * **Y no se inventa nada**, que es la regla del §7: repetir un dato verdadero
   * en cada encuentro del ciclo no es afirmar nada nuevo. Lo hereda de `comun`
   * —una sola fuente, no una segunda lista de campos que se separe de la de
   * arriba (la clase de B-88)— salvo cuatro cosas:
   *
   * - **`@context`** no se repite en un item anidado: va una vez, en la raíz.
   * - **`name`** es el del encuentro, con su tema (regla 2).
   * - **`eventStatus`** es el del encuentro (regla 3).
   * - **`offers`** se vuelve a decidir por encuentro: la serie puede seguir
   *   abierta y este encuentro ya haber pasado o estar cancelado, y ahí un
   *   `availability: InStock` es la afirmación falsa que la regla 4 evita. Es
   *   B-650 —«el `Offer` se apaga por fecha»— aplicado a la fecha de cada
   *   encuentro y no solo a la última de la serie.
   *
   * El `url`, en cambio, **sí** se hereda tal cual: la página de la actividad es
   * la que describe cada uno de sus encuentros. El §5.3 del diseño lo dibuja con
   * el ancla de la fila (`…/actividad/x/#ses_9f2a`) y sería más preciso, pero eso
   * publicaría el `id` de la sesión en el JSON-LD —lo frena el barrido de
   * centinelas, y con razón: es una entrada nueva en la lista blanca del §5.1—.
   * Queda propuesto en **B-733**; el `url` de la página no es menos verdadero.
   *
   * **La invariante que hace segura esta herencia**, y la fija un test de clase
   * (`tests/detallePublico.test.ts`, «ningún `subEvent` publica una clave que la
   * raíz no publique»): `comun` se spreadea **entero** en la raíz de las dos
   * ramas, así que `keys(subEvent) ⊆ keys(raíz)` sin resto — nada puede
   * aparecer en un encuentro sin aparecer antes en la serie. El test compara
   * **claves** y no valores a propósito: el barrido de centinelas solo puede
   * plantar strings, así que un campo numérico o booleano agregado a `comun`
   * —un `maximumAttendeeCapacity`, digamos— se le escaparía, y esta rama lo
   * multiplicaría por N encuentros. Lo señaló el `auditor-privacidad`.
   *
   * **El caveat del `location` dejó de ser un caveat** — B-734, y es de
   * honestidad de datos y no de privacidad. Con **más de una fila de modalidad**
   * (B-224, «presencial los martes y por Meet los jueves») la raíz dice «la serie
   * ocurre en estos lugares», que es cierto, y cada encuentro pasaba a decir
   * «*esta* fecha ocurre en todos ellos», que nadie sabe: `modalidadDeDetalle` no
   * lleva el `inicio`/`fin` de la fila al view-model, así que el JSON-LD **no
   * puede** saber qué encuentro va con qué lugar. No era una fuga —el conjunto de
   * lugares ya es público y es el mismo— pero era una afirmación más fina que el
   * dato que la respalda, o sea la regla 6 al revés.
   *
   * **Ese recorte duró hasta que Search Console lo marcó inválido** (2026-10-13):
   * ahora cada encuentro lleva el lugar de su fila cuando se sabe, y los de la
   * serie cuando no — ver `lugarDelEncuentro`, abajo.
   *
   * **`eventAttendanceMode` se queda, y no es un olvido**: con filas mixtas dice
   * `Mixed`, o sea «esto se cursa de las dos formas», que es una propiedad de la
   * actividad —y un `subEvent` es la misma actividad en otra fecha—. El
   * `location` no: nombra lugares concretos, que es la afirmación fina. Si el
   * reparto de verdad llega, los dos se resuelven juntos.
   */
  /*
   * **¿Se puede atribuir un lugar a una fecha?** — B-734, ver el caveat de
   * arriba. La cuenta es de **filas** y no de lugares, y ésa es la parte que se
   * lee al revés: una fila híbrida produce dos lugares —un `Place` y un
   * `VirtualLocation`— y de esa fecha las dos cosas son ciertas a la vez, así que
   * ahí el `subEvent` conserva su `location`. Con dos **filas** hace falta saber
   * de cuál es cada encuentro, y eso lo resuelve `lugarDelEncuentro`, abajo.
   */
  const repartible = d.modalidades.length <= 1;

  /*
   * **El `location` de cada encuentro** — B-734, la segunda salida, hecha el
   * 2026-10-13 porque Search Console refutó la primera: el `subEvent` sin
   * `location` **no** lo tolera Google heredando del padre, lo marca inválido
   * («Falta el campo "location"») y lo saca del resultado enriquecido.
   *
   * Con una fila, la de siempre. Con varias, **la fila del encuentro** si
   * `filaDeEncuentro` la pudo decir —la ventana de cada fila se usa en
   * `toPublic` y no sale (D-130)—. Y si no la pudo decir, **los lugares de la
   * serie**: un array de `Place` se lee «en alguno de éstos», que es cierto, y
   * un item sin lugar es un item que Google descarta. Entre la afirmación un
   * poco gruesa y el item inválido, la gruesa.
   */
  const lugarDelEncuentro = (e: EncuentroDeDetalle): unknown => {
    if (repartible || !e.filaId) return location;
    const propios = lugaresDe(
      d,
      d.modalidades.filter((m) => m.id === e.filaId),
    );
    if (propios.length === 0) return location;
    return propios.length === 1 ? propios[0] : propios;
  };

  const {
    '@context': _contexto,
    name: _nombre,
    eventStatus: _estado,
    offers,
    location,
    ...deLaActividad
  } = comun;

  return {
    ...comun,
    '@type': 'EventSeries',
    // La serie arranca en la fecha original, aunque ya haya empezado: no se
    // reescribe la historia para que parezca que empieza ahora (§7.2).
    startDate: inicioLd(conFechas[0]!),
    endDate: finLd(conFechas[conFechas.length - 1]!),
    subEvent: conFecha
      .map((e) => {
        // Con la actividad cancelada lo están **todos** sus encuentros, aunque
        // ninguna sesión tenga su propio flag: un subevento de una actividad
        // cancelada no puede quedar en `EventScheduled`.
        const cancelado = d.cancelada || e.cancelada;
        return {
          ...deLaActividad,
          // B-734 — el lugar de su fila cuando se sabe, y si no los de la serie
          // (ver `lugarDelEncuentro`). Nunca sin `location`: Google lo exige.
          location: lugarDelEncuentro(e),
          '@type': subtipo,
          /*
           * B-181 — el mismo título que el evento de Calendar, y de la misma
           * función (`tituloDeEvento` de `@calendario`): con comisiones, dieciséis
           * `subEvent` con el nombre de la actividad repetido no le dicen a Google
           * —ni a quien lo lea en un resultado— cuál es cuál.
           */
          name: tituloDeEvento(d.titulo, e.comision?.etiqueta ?? null, e.tema),
          /*
           * **El ancla de su propia fila** — B-733, aprobado por el dueño el
           * 2026-09-07. El ejemplo del §5.3 del diseño lo dibuja así desde el
           * principio (`…/actividad/x/#ses_9f2a`) y el código nunca lo emitió:
           * con B-730 cada `subEvent` heredó el `url` de la página, que no es
           * menos verdadero pero es **el mismo link repetido N veces**.
           *
           * ── Publica el id de la sesión, y eso fue la decisión ─────────────
           * El barrido de centinelas lo frenó al intentarlo, con razón: agregar
           * un centinela a la lista blanca de esta salida es una decisión del
           * dueño y no de un frente. Lo aprobó con el argumento que ya estaba
           * escrito en el ítem — **el uuid ya es público en el HTML de esta misma
           * página**, porque es el ancla de la fila (`id={e.id}` en el `<li>`),
           * así que no hay fuga nueva: es el mismo dato en el mismo documento.
           *
           * ── Qué NO lleva ancla, y por qué ────────────────────────────────
           * El `url` del `Offer` y el del `VirtualLocation` **se quedan sin
           * ella**: el arancel y el acceso son de la actividad, no de una de sus
           * filas. Un ancla ahí afirmaría que el precio es de ese encuentro.
           */
          url: `${urlDeDetalle(d.slug)}#${e.id}`,
          startDate: inicioLd(e),
          endDate: finLd(e),
          eventStatus: cancelado ? CANCELADO : PROGRAMADO,
          ...(offers && !cancelado && !e.paso ? { offers } : {}),
        };
      }),
  };
};

// ─────────────────────────────────────────────────────────────────
// Datos estructurados — `BreadcrumbList` (§5.5 del diseño, B-107)
// ─────────────────────────────────────────────────────────────────

/**
 * La miga de pan del detalle: Agenda → {Tipo} → {título}, o Agenda → {título}
 * cuando el hub del tipo no existe (`tipoTieneHub`, ver el campo).
 *
 * **La miga mira si el hub existe, no si se ofrece — y es a propósito** (B-1800,
 * D-1115). «Más talleres» usa el corte más fino porque es una invitación: manda a
 * alguien a mirar, y mandarlo a una lista vacía es mentirle. La miga no invita,
 * **describe dónde está la página** en la jerarquía del sitio, y un hub con
 * `noindex` sigue siendo su padre: responde, dice honestamente que no hay nada
 * vigente y enlaza al resto (§4.4). Con el corte de ofrecidos, además, la miga de
 * una misma pasada cambiaría de dos a tres niveles según si algún otro taller está
 * vigente ese día — una jerarquía que se mueve sola entre builds, sobre una página
 * que no cambió.
 *
 * **Siempre se emite**, a diferencia de `datosEstructurados`: una actividad
 * presencial sin sede no tiene `Event` honesto que declarar, pero sigue
 * teniendo una posición en la navegación del sitio.
 *
 * El nombre del segundo nivel es el **plural** del tipo (`pluralDeTipo`,
 * `hubsPublicos.ts`) y no la etiqueta a secas: es literalmente el `<h1>` y el
 * `textoEnLaTira` de esa página («Talleres», no «Taller»), así que la miga
 * nombra la página a la que apunta con las mismas palabras que esa página usa
 * para nombrarse.
 */
export const migasDeDetalle = (d: DetallePublico): Record<string, unknown> => {
  const conTipo = d.tipoTieneHub
    ? [
        {
          '@type': 'ListItem',
          position: 2,
          name: pluralDeTipo(d.tipo, d.tipoEtiqueta),
          item: urlAbsoluta(rutaDeTipo(d.tipo)),
        },
      ]
    : [];

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: NOMBRE, item: urlAbsoluta(RUTA_AGENDA) },
      ...conTipo,
      {
        '@type': 'ListItem',
        position: conTipo.length + 2,
        name: d.titulo,
        item: urlDeDetalle(d.slug),
      },
    ],
  };
};
