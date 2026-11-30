import { filaPideOnline, filaPideSede, modalidadResultante } from '@/lib/modalidades';
import { colapsarIndices } from '@/lib/rutaCampo';
import { slugify } from '@/lib/slugify';
// B-930 — puro, sin SDK: es un store de módulo con el estado de App Check.
import { navegadorSinVerificar } from '@/lib/verificacionDelNavegador';
// B-166 — el valor de "sin versión estampada" sale de su productor.
import { VERSION_DESCONOCIDA } from '@/lib/version';
import {
  CAMPOS_TAXONOMIA,
  ESTADOS,
  MODALIDADES,
  type ActividadForm,
} from '@/types/actividad';

/**
 * Taxonomía de eventos de analítica del panel, y la **proyección** que decide
 * qué sale de acá.
 *
 * Es el mismo criterio del §5.1 y de `toPublic.ts`: no se manda el objeto, se
 * manda una proyección deliberada. Acá es más estricto todavía, porque el
 * destino es un tercero (GA4) y no un JSON que el dueño controla:
 *
 * **Ningún parámetro puede llevar texto libre.** Cada parámetro declarado tiene
 * un sanitizador que lo reduce a un entero, un booleano, un valor de un
 * vocabulario cerrado, o una ruta de campo del schema. Un parámetro no
 * declarado se descarta; un string que no está en su vocabulario se reemplaza
 * por `'otro'`. Por construcción, entonces, un título, una descripción, un mail
 * de inscripción, un link de Zoom, un handle o un uid no tienen forma de
 * llegar al payload — no depende de que cada `medir()` se acuerde de filtrar.
 *
 * Este módulo es puro (§05-patrones: "al agregar lógica, preguntarse si
 * necesita red"). El transporte y la carga diferida del SDK viven en
 * `analytics.ts`.
 *
 * La referencia de la taxonomía, evento por evento, está en
 * `docs/09-analitica.md`. **Los nombres son estables**: renombrar un evento
 * corta la serie histórica en GA4, así que se agregan, no se renombran.
 */

// ── Vocabularios cerrados ──────────────────────────────────────────

/** Valor de reemplazo cuando un string no está en su vocabulario. */
export const FUERA_DE_VOCABULARIO = 'otro';

/**
 * «El build no estampó ninguna versión» — B-166.
 *
 * `VERSION_APP` vale `'desconocida'` cuando no hay versión estampada (dev
 * server, tests), y hasta acá el sanitizador lo mandaba como `'otro'`: **el
 * mismo valor que usa para "el formato no lo reconozco"**. Después de B-88 el
 * segundo caso no debería ocurrir nunca, así que un `version: otro` con volumen
 * es una alarma —el productor estrenó una forma que el consumidor no acepta— y
 * se confundía con el ruido de dev.
 *
 * Son dos hechos distintos y ahora tienen dos valores distintos. No es una
 * fuga ni un bug de código: es un bug de **datos**, y el costo de tenerlo es
 * que la única alarma que este parámetro puede dar es inútil.
 *
 * Se importa de `@/lib/version` y no se copia el literal: que el consumidor
 * derive por su cuenta un valor del productor es la clase de B-88, y este
 * archivo ya es el que la vigila.
 */
export const SIN_VERSION_ESTAMPADA = VERSION_DESCONOCIDA;

export const DISPOSITIVOS = ['mobile', 'tablet', 'escritorio'] as const;

/** Buckets de ancho de viewport. El detalle exacto no aporta y es una huella. */
export const ANCHOS = ['xs', 'sm', 'md', 'lg'] as const;

/**
 * Con qué contenido se abrió el formulario. `'propuesta'` entra con B-830: una
 * carga que sale de la bandeja **no es una copia** —no hereda un slug ni fechas
 * corridas, hereda lo que escribió un tercero— y mezclarla con `duplicar`
 * arruinaría las dos preguntas a la vez.
 */
export const MODOS = ['nueva', 'editar', 'duplicar', 'propuesta'] as const;
export type ModoFormulario = (typeof MODOS)[number];

/** Qué botón disparó el guardado. */
export const ACCIONES = ['borrador', 'submit'] as const;

/**
 * Los dos vocabularios que la analítica **no** define: los toma del modelo
 * (`@/types/actividad`) en vez de copiarlos (B-75).
 *
 * El modo de falla de la copia era el del D-60 una góndola más allá: un quinto
 * `estado` o una cuarta `modalidad` en el modelo dejaba a la analítica
 * reportándolo como `'otro'` **en silencio**, justo el dato con el que se
 * contestan las preguntas de `docs/09-analitica.md`. Acá no hay lista que
 * mantener: son el mismo objeto, y un test lo fija por identidad.
 *
 * El argumento de bundle del D-60 no aplica: `@/types/actividad` tiene fan-out
 * 0 —son interfaces y arrays de literales, sin un solo import— así que zod
 * sigue entrando solo por `@/lib/schema`, que este módulo no toca. Medido en el
 * build: la carga inicial de `/admin` no se movió ni un byte.
 *
 * Los alias existen porque el nombre dice para qué se usa acá: `estado` es el
 * **destino** de un guardado, no cualquier estado.
 */
export const ESTADOS_DESTINO = ESTADOS;

export const MODALIDADES_MEDIBLES = MODALIDADES;

/**
 * Motivos de un guardado fallido, clasificados. El mensaje crudo NO se manda:
 * `actividades.ts` tira `Fecha inválida: "<lo que escribió la persona>"`, así
 * que el texto del error es contenido del formulario.
 */
export const MOTIVOS_FALLO = [
  'slug-tomado',
  'permisos',
  'sin-sesion',
  'red',
  // B-930 — `unavailable` con el navegador sin token de App Check: no es la red.
  'verificacion',
  'fecha-invalida',
  // B-921 — un publicador con ciudad intentó guardar una sede fuera de la suya.
  // Lo frena el panel antes de escribir; la etiqueta no dice qué ciudad.
  'fuera-de-ciudad',
  'desconocido',
] as const;
export type MotivoFallo = (typeof MOTIVOS_FALLO)[number];

/** Códigos de error del SDK de Firestore/Auth. Cerrado a propósito. */
export const CODIGOS_FIREBASE = [
  'cancelled',
  'unknown',
  'invalid-argument',
  'deadline-exceeded',
  'not-found',
  'already-exists',
  'permission-denied',
  'resource-exhausted',
  'failed-precondition',
  'aborted',
  'out-of-range',
  'unimplemented',
  'internal',
  'unavailable',
  'data-loss',
  'unauthenticated',
] as const;

/**
 * Funciones del panel cuyo uso real se quiere medir. Enum cerrado y no un
 * evento por función: diez eventos bien elegidos se analizan, cincuenta
 * sueltos no.
 */
export const FUNCIONES = [
  'encuentro-agregar',
  'encuentro-duplicar',
  'encuentro-borrar',
  'encuentros-ordenar',
  'encuentros-generar',
  /**
   * B-224 — las formas de cursar. Contestan la pregunta que abre el campo: si
   * nadie agrega nunca una segunda modalidad, la lista fue de más y el
   * formulario se complicó a cambio de nada.
   */
  'modalidad-agregar',
  'modalidad-duplicar',
  'modalidad-borrar',
  /**
   * B-181 — las opciones para sumarse a un ciclo. Contestan lo mismo que las
   * modalidades: el campo nació de **un** reporte de **un** club, y si nadie
   * agrega nunca una opción, el desplegable de cada encuentro es una casilla más
   * en un formulario que ya tiene treinta.
   *
   * No hay `comision-duplicar`: duplicar una opción no significa nada (el nombre
   * tiene que ser distinto, lo exige el schema), y por eso el editor no lo ofrece.
   */
  'comision-agregar',
  'comision-borrar',
  'taxonomia-otro',
  'taxonomia-nueva',
  'taxonomia-reusada',
  'taxonomia-sugerencia',
  'seccion-abrir',
  'seccion-cerrar',
  'actividad-duplicar',
  /**
   * B-199 — cuántas casillas se destildaron al duplicar, como entero.
   *
   * Contesta la pregunta por la que el modal existe: **si nadie destilda nunca, el
   * modal es un peaje** y hay que volver al click directo. Sin esto, la única señal
   * sería que alguien se queje. Entero, sin texto libre (§9).
   */
  'duplicar-desmarcar',
  /**
   * B-186 — correr un encuentro con los botones, en días (con signo).
   *
   * **Toda la hipótesis del arreglo es que esto reemplaza al almanaque**, que se
   * cierra solo y no es nuestro para arreglar. Sin este evento no hay forma de
   * saber si se usa, y el ítem quedaría cerrado por fe.
   */
  'encuentro-correr',
  /**
   * B-58 — tildar «Cancelado» en una fila del editor de encuentros. El `valor`
   * es 1 al prender y 0 al apagar, como en `actividad-cupo-completo`.
   *
   * **Estaba sin medir a propósito y el motivo caducó**: el `onChange` es inline
   * en el JSX y medirlo pedía reacomodar el markup de un componente que otros
   * frentes estaban tocando. Ya no hay frentes en paralelo.
   *
   * **Y no es un evento por completitud.** Es el dato que falta para decidir
   * **B-162**, que está trabado desde agosto: si el rótulo de un encuentro
   * cancelado de un ciclo publicado tiene que actualizarse en el calendario
   * depende de cuántas veces pasa, y hoy nadie lo sabe. Un ciclo que se cancela
   * una vez al año no justifica reescribir N eventos de Calendar; uno que se
   * cancela cada dos semanas sí. La cancelación es además el único de los cinco
   * estados de una sesión que **borra un evento del calendario público** (§7.3),
   * o sea el que más se nota afuera.
   */
  'encuentro-cancelar',
  /**
   * B-2175 — tildar «Horario a confirmar por el organizador» en una fila. `1` al
   * prender, `0` al apagar, como `encuentro-cancelar`. Contesta cuánto se carga
   * sin horario: si es mucho, vale buscar a la cuenta que no los publica.
   */
  'encuentro-horario-a-confirmar',
  // B-97 — prender o apagar «se llenó» desde el menú del listado. La pregunta
  // que contesta es si la función se usa: si nadie la toca, el cartel de cupo
  // completo no existe en la práctica y el sitio sigue mintiendo el cupo.
  'actividad-cupo-completo',
  // Pegar un link de Google Maps para las coordenadas de la sede. Tiene varios
  // modos de fallo y saber cuál pesa más decide el arreglo: si casi todos pegan
  // un link corto, lo que hay que hacer es resolverlos, no explicar mejor.
  'coordenadas-pegar',
  'coordenadas-fallo',
  /**
   * B-167 (segunda tajada) — una imagen propia subida.
   *
   * Contesta si la mitad cara de DEC-7c se usa: si nadie sube nunca y todos
   * pegan URLs, la Function de optimización (DEC-7d, la tajada que falta) no
   * vale lo que cuesta.
   */
  'imagen-subida',
  /**
   * Ídem, rechazada, con `detalle` en un enum cerrado: `tamano`, `tipo` o `red`.
   *
   * **Es el único termómetro del tope de 3 MB de DEC-7b.** Si casi todos los
   * rechazos son por tamaño, el número está mal elegido y lo que hay que hacer
   * es recomprimir del lado de la Function, no explicar mejor. Nunca viaja el
   * nombre del archivo ni el tamaño real: eso es contenido (§9).
   */
  'imagen-rechazada',
  /**
   * B-324 — una foto subida que traía marca de rotación del teléfono. El `valor`
   * es el número de `Orientation` (2 a 8; el 1 no emite, porque es «derecha»).
   *
   * **Es el dato que decide si el aviso alcanza o hay que rotar de verdad.** El
   * dueño eligió avisar en vez de rotar, y esa elección se puede revisar con
   * números: si de cien fotos subidas ninguna trae la marca, el aviso es un
   * cartel que nadie ve; si trae la mitad, rotar deja de ser opcional. Sin este
   * evento, esa revisión sería una impresión.
   *
   * Y el valor importa además por otra cosa: **las orientaciones 2, 4, 5 y 7
   * llevan espejado** y son las que hacen que rotar en la Function sea más
   * delicado que multiplicar por 90 (ver B-324). Saber cuáles aparecen de verdad
   * decide si alcanza con cubrir las cuatro simples.
   */
  'imagen-rotada',
  /**
   * B-370 / D-860 — se abrió «Estado del catálogo», con cuántas actividades
   * tenía el catálogo en ese momento como `valor`.
   *
   * Contesta la única pregunta que decide si vale construir la otra mitad de
   * `docs/16-analitica-del-sitio.md`: **¿alguien abre el tablero?** Si nadie lo
   * abre, la Function que lee la Data API de GA4 (B-374) no vale lo que cuesta,
   * y el tablero del catálogo se retira en vez de crecer.
   *
   * Un entero y nada más: ni un título, ni un slug, ni el nombre de un aviso
   * (§9). Lo que se está midiendo es el uso del panel, no el catálogo — el
   * catálogo se mira en la pantalla.
   */
  'estadisticas-abrir',
  /**
   * B-830 — la bandeja de propuestas, y las tres son el termómetro de si
   * `/proponer` sirve para algo.
   *
   * **`propuestas-abrir` mide el único riesgo que el PRD acepta sin
   * mitigación** (§9): «si nadie la mira, las propuestas mueren ahí y es peor
   * que el mail, porque el mail al menos molesta en la casilla». El `valor` es
   * cuántas estaban esperando decisión al abrir — un entero, como en
   * `estadisticas-abrir`, y por lo mismo: lo que se mide es el uso del panel.
   *
   * Las otras dos contestan la otra mitad, que es el contra del §9: una
   * propuesta incompleta y optimista cuesta más de revisar que un mail bien
   * escrito. Si de cien que llegan se convierten tres, el formulario público
   * está haciendo perder tiempo y hay que pedirle más o cerrarlo. Sin estos
   * dos eventos esa revisión sería una impresión.
   *
   * Ni una ni otra llevan `detalle`: el título, el contacto y el motivo del
   * rechazo son contenido, y encima contenido de un tercero sin login (§9).
   */
  'propuestas-abrir',
  'propuesta-convertida',
  'propuesta-rechazada',
  /**
   * B-901 — la Guía, primera entidad: `/guia/librerias`.
   *
   * **`librerias-abrir` es el mismo termómetro que `propuestas-abrir`**, aplicado
   * al riesgo que el § 10 del PRD 2 nombra como el contra de esta sección: «un
   * directorio de librerías vacío es peor que no tenerlo», y eso no lo arregla el
   * código —se arregla cargando treinta librerías, que es trabajo del dueño—. El
   * `valor` es cuántas estaban esperando decisión al abrir: si la pantalla no se
   * abre nunca, la sección no se va a llenar sola y la fila de `/guia` va a
   * decepcionar.
   *
   * `libreria-guardar` contesta la otra mitad: cuántas se cargan de verdad por la
   * tercera puerta del § 1 —el formulario del panel— que hoy es la única abierta,
   * porque el `create` público sigue cerrado por B-872. Si esto no se mueve, lo
   * que falta no es el formulario público: es el contenido.
   *
   * Ninguno de los dos lleva `detalle`: el nombre, la dirección y el contacto son
   * contenido, y el último es de un tercero (§9).
   */
  'librerias-abrir',
  'libreria-guardar',
  /**
   * B-832 — la Guía, segunda entidad: `/guia/suscripciones`.
   *
   * El mismo par que el de librerías y por el mismo motivo: el riesgo que este
   * tipo de pantalla acepta es que **nadie la mire**, y el § 10 del PRD 3 lo
   * nombra como el contra de esta sección —«es el directorio con menos oferta y
   * más trabajo»—. `suscripciones-abrir` lleva cuántas esperaban decisión al
   * abrir; `suscripcion-guardar` cuenta las que se cargan de verdad por la
   * tercera puerta, que hoy es la única abierta.
   *
   * Ninguno lleva `detalle`: el nombre, **el precio** y el contacto son
   * contenido, y el último es de un tercero (§9). El precio además no sale a
   * ninguna salida como número (DEC-12), así que mandarlo a GA4 sería abrirle
   * una puerta lateral.
   */
  'suscripciones-abrir',
  'suscripcion-guardar',
  /**
   * B-833 — la Guía, tercera entidad: `/guia/lugares`.
   *
   * El mismo par que los otros dos y por el mismo motivo: el riesgo que este tipo
   * de pantalla acepta es que **nadie la mire**. `lugares-abrir` lleva cuántos
   * esperaban decisión al abrir; `lugar-guardar` cuenta los que se cargan de
   * verdad por la tercera puerta, que hoy es la única abierta.
   *
   * Ninguno lleva `detalle`, y acá esa ausencia es más fuerte que en los otros
   * dos: el nombre, **la dirección**, el precio y el contacto son contenido, y la
   * dirección puede ser la de la casa de una persona (§ 6 del PRD 4). Mandarla a
   * GA4 sería publicarla en un tercero justo después de haber decidido no
   * publicarla en el sitio.
   */
  'lugares-abrir',
  'lugar-guardar',
  /*
   * B-960 — la Guía, cuarta entidad: `/guia/bibliotecas`.
   *
   * El mismo par que los otros tres y por el mismo motivo: el riesgo que este
   * tipo de pantalla acepta es que **nadie la mire**. `bibliotecas-abrir` lleva
   * cuántas esperaban decisión al abrir; `biblioteca-guardar` cuenta las que se
   * cargan de verdad.
   *
   * Ninguno lleva `detalle`, y acá hay un motivo propio además del de siempre:
   * **el costo de asociarse no se mide**. Es un `DatoConFecha` cuya regla 2
   * (`datoConFecha.ts`, D-570) dice que no entra a ningún filtro ni a ningún
   * orden justamente porque no es comparable entre fichas; mandarlo a GA4 —donde
   * lo único que se puede hacer con un número es agregarlo y compararlo— sería
   * deshacer esa decisión en la salida que más la amplifica.
   */
  'bibliotecas-abrir',
  'biblioteca-guardar',
  /*
   * B-2229 — la Guía, quinta entidad: `/guia/emprendimientos`. El mismo par que
   * los otros cuatro, sin `detalle`.
   */
  'emprendimientos-abrir',
  'emprendimiento-guardar',
  /*
   * B-959 — las efemérides. El mismo par que las pantallas de la Guía, por el
   * mismo riesgo: que la sección exista y nadie la cargue. `efemerides-abrir`
   * lleva cuántas hay **publicadas** al abrir (acá no hay bandeja: el número que
   * dice si la sección está viva es ése); `efemeride-guardar`, las que se
   * guardan de verdad. Sin `detalle`: el título es contenido.
   */
  'efemerides-abrir',
  'efemeride-guardar',
] as const;
export type Funcion = (typeof FUNCIONES)[number];

/**
 * Secciones del formulario, por el slug de su título (§11).
 *
 * `Seccion` reporta el slug de su propio título, así que una sección nueva se
 * mide sola en cuanto existe — pero cae en `'otro'` hasta que su slug entre en
 * esta lista. Si aparece una sección y su uso se ve como `detalle: otro`, lo
 * que falta es una línea acá.
 */
export const SECCIONES = [
  'que-es',
  'encuentros',
  'donde',
  'quien',
  'arancel-e-inscripcion',
  'material',
  'opcional',
  'difusion',
  // La vista previa del evento es la pregunta "¿alguien la abre antes de
  // publicar?": si nadie la despliega, la función no sirvió.
  'vista-previa',
  'vista-previa-del-evento',
] as const;

/**
 * Campos con taxonomía autogestionada (§4). Importado del modelo, no copiado
 * (B-75): un sexto campo con taxonomía se mide solo, sin caer en `'otro'`.
 */
export const CAMPOS_TAXONOMIA_MEDIBLES = CAMPOS_TAXONOMIA;

/**
 * Modos de fallo al pegar un link de Google Maps en las coordenadas de la sede.
 * Son etiquetas de la causa, no el mensaje ni el link pegado.
 */
export const FALLOS_COORDENADAS = [
  'coord-link-corto',
  'coord-sin-coordenadas',
  'coord-coma-decimal',
  'coord-formato',
] as const;

/**
 * Por qué se rechazó una imagen propia al subirla (B-167). Son etiquetas de la
 * causa, **nunca** el nombre del archivo ni su tamaño real — eso es contenido, y
 * el mensaje que ve la persona sí los dice pero no viaja.
 *
 * Vive acá y no en `subir-imagen.ts` por la lección de B-88: el productor y el
 * consumidor del vocabulario tienen que ser el mismo. Declarados por separado, el
 * sanitizador de `detalle` los reemplaza por `otro` y los tres rechazos llegan a
 * GA4 indistinguibles — con el agravante de que **falla en silencio**, porque un
 * `otro` de más no rompe nada.
 *
 * `permiso` (sesión vencida o reglas) y `servidor` (cuota, error del backend) se
 * separaron de `red` (B-590): eran todos `red` y el «fijate la conexión» que se
 * le mostraba a la persona era falso para los dos primeros. Distinguirlos acá le
 * da al dueño el motivo real de un «da error subir imágenes» sin abrir el issue.
 */
/*
 * `carga` se agregó con el reporte del 2026-09-07 y es de otra clase que los
 * cinco de arriba: no es que el archivo no sirva ni que Storage haya dicho no —
 * es que **el código de la subida no llegó al navegador**. Pasa cuando una
 * pestaña quedó abierta desde antes de un deploy: el chunk diferido tiene el hash
 * del build en el nombre y ya no existe.
 *
 * Vale la pena medirlo aparte justamente porque **el arreglo es distinto**: no hay
 * nada que corregir en la imagen, hay que recargar. Si aparece seguido, lo que hay
 * que revisar es la política de actualización del panel y no las imágenes.
 */
export const MOTIVOS_IMAGEN = [
  'tamano',
  'tipo',
  'metadatos',
  'red',
  'permiso',
  'servidor',
  'carga',
] as const;
export type MotivoImagen = (typeof MOTIVOS_IMAGEN)[number];

/** Vocabulario del parámetro `detalle`. */
export const DETALLES = [
  ...SECCIONES,
  ...CAMPOS_TAXONOMIA_MEDIBLES,
  ...FALLOS_COORDENADAS,
  ...MOTIVOS_IMAGEN,
] as const;

/**
 * Grupos de campos del formulario, para ubicar dónde quedó una carga
 * abandonada sin mandar nada de lo que se escribió.
 */
export const GRUPOS = [
  'que-es',
  'encuentros',
  'donde',
  'quien',
  'arancel',
  'inscripcion',
  'material',
] as const;
export type Grupo = (typeof GRUPOS)[number];

// ── Rutas de campo validables, derivadas del schema ────────────────

/**
 * El vocabulario de `campo` se **deriva** del schema de zod en vez de
 * mantenerse a mano. Es el criterio de D-07: una lista de campos escrita al
 * lado del schema se desactualiza en silencio, y acá el silencio significaría
 * que un campo nuevo que falla validación se reporta como `'otro'` justo
 * cuando alguien está buscando por qué la gente se traba en él.
 *
 * Los índices de array se colapsan a `N` (`sesiones.3.fin` → `sesiones.N.fin`):
 * lo que importa es qué campo falla, no en qué fila.
 */
/**
 * Rutas de campo que el schema puede reportar como inválidas.
 *
 * Es una constante y no una derivación del schema en runtime, aunque derivarla
 * sería más elegante. El motivo es de bundle: importar `@/lib/schema` acá
 * arrastra zod, y como `AdminApp` importa el transporte de analítica de forma
 * estática, zod terminaba en el chunk inicial del panel — 68 kB que el corte de
 * B-09 justamente había sacado de ahí.
 *
 * La garantía que se buscaba —que esta lista no pueda quedar desactualizada en
 * silencio— no se pierde: se mueve al test. `tests/analytics-campos.test.ts`
 * deriva el vocabulario del schema de zod y falla si difiere de esta lista, con
 * el detalle de qué sobra y qué falta. Misma protección, sin costo en runtime.
 */
export const CAMPOS_VALIDABLES: ReadonlySet<string> = new Set([
  'arancel',
  // B-114 — `arancel.monto` es una ruta que el schema puede rechazar («un
  // arancel que no se paga no lleva monto»), así que el vocabulario la tiene que
  // reconocer. Lo que viaja es **la ruta**, nunca el número.
  'arancel.monto',
  'arancel.notas',
  'arancel.tipo',
  'descripcion',
  'destacado',
  'difusion',
  'difusion.arrobar',
  'difusion.arrobar.N',
  'difusion.notas',
  'esCiclo',
  'estado',
  // B-167 — la galería es una lista, así que sus rutas van colapsadas
  // (`rutaCampo.ts`). Son **nombres de campo**, no contenido: ninguna URL ni
  // ningún epígrafe sale a la analítica (§7 de 07-seguridad.md).
  'imagenes',
  'imagenes.N',
  'imagenes.N.alto',
  'imagenes.N.ancho',
  'imagenes.N.epigrafe',
  'imagenes.N.id',
  'imagenes.N.origen',
  'imagenes.N.portada',
  'imagenes.N.storagePath',
  // B-301 — el **nombre** del campo, no el texto: el alternativo de la portada es
  // texto libre y no sale a la analítica, igual que el epígrafe y la URL.
  'imagenes.N.textoAlternativo',
  'imagenes.N.url',
  'inscripcion',
  'inscripcion.cierra',
  // B-97 — es el **nombre** del campo, no su valor: un booleano no es contenido
  // ni siquiera cuando viaja como ruta.
  'inscripcion.completo',
  'inscripcion.cupo',
  'inscripcion.destino',
  'inscripcion.requiere',
  'inscripcion.via',
  // DEC-1 — el libro presentado. Son **nombres de campo** y no contenido: acá
  // viaja `libro.titulo` como ruta que falló la validación, nunca el título.
  'libro',
  'libro.autor',
  'libro.titulo',
  'material',
  'material.items',
  'material.items.N',
  'material.items.N.entrega',
  // B-342 — el id de cliente, como 'imagenes.N.id' y 'sesiones.N.id'.
  'material.items.N.id',
  'material.items.N.publico',
  'material.items.N.tipo',
  'material.items.N.titulo',
  'material.items.N.url',
  'material.tiene',
  // B-224 — `sede` y `online` viven adentro de cada fila, así que sus rutas van
  // colapsadas (`rutaCampo.ts`). Son **nombres de campo**, no contenido: ninguna
  // dirección ni ningún link de reunión sale a la analítica (§7 de
  // 07-seguridad.md). `modalidad` ya no está: no es un campo del formulario.
  'modalidades',
  'modalidades.N',
  'modalidades.N.fin',
  'modalidades.N.id',
  'modalidades.N.inicio',
  'modalidades.N.modalidad',
  'modalidades.N.online',
  'modalidades.N.online.plataforma',
  'modalidades.N.online.url',
  'modalidades.N.online.urlPublica',
  'modalidades.N.sede',
  'modalidades.N.sede.barrio',
  'modalidades.N.sede.ciudad',
  'modalidades.N.sede.direccion',
  'modalidades.N.sede.geo',
  'modalidades.N.sede.geo.lat',
  'modalidades.N.sede.geo.lng',
  'modalidades.N.sede.indicaciones',
  'modalidades.N.sede.nombre',
  'modalidades.N.sede.provincia',
  'comisiones',
  'comisiones.N',
  'comisiones.N.etiqueta',
  'comisiones.N.id',
  'organizador',
  'organizador.instagram',
  'organizador.nombre',
  'organizador.web',
  'sesiones',
  'sesiones.N',
  'sesiones.N.calendarEventId',
  'sesiones.N.cancelada',
  'sesiones.N.comisionId',
  'sesiones.N.horarioAConfirmar',
  'sesiones.N.fin',
  'sesiones.N.id',
  'sesiones.N.inicio',
  'sesiones.N.lectura',
  // B-98 — la ruta, no el texto: el motivo nunca sale a la analítica.
  'sesiones.N.motivoCancelacion',
  'sesiones.N.tema',
  'slug',
  'incluye',
  'incluye.N',
  'tags',
  'tags.N',
  'tallerista',
  'tallerista.bio',
  'tallerista.instagram',
  'tallerista.nombre',
  'tipo',
  'titulo',
]);

/**
 * Ruta de campo → ruta normalizada, o `'otro'` si no es una ruta del schema.
 * Este es el único parámetro que no viene de un enum literal, y por eso pasa
 * igual por un whitelist: la ruta la arma zod, pero nadie garantiza que un
 * `medir()` futuro no le pase otra cosa.
 */
export const normalizarCampo = (valor: unknown): string => {
  if (typeof valor !== 'string' && !Array.isArray(valor)) return FUERA_DE_VOCABULARIO;
  const crudo = Array.isArray(valor) ? valor.join('.') : valor;
  const ruta = colapsarIndices(crudo);
  return CAMPOS_VALIDABLES.has(ruta) ? ruta : FUERA_DE_VOCABULARIO;
};

// ── Sanitizadores ──────────────────────────────────────────────────

type Sanitizador =
  /**
   * Un entero recortado a `[min, max]`. `min` es **opcional y su default es 0**
   * (B-797): los enteros de este vocabulario cuentan cosas —encuentros,
   * segundos, intentos— y contar no da negativo, así que el piso en cero es el
   * correcto para todos menos uno.
   *
   * La excepción es `encuentro-correr`, que manda **días con signo**: el editor
   * ofrece `−1 sem`, `−1 día`, `+1 día` y `+1 sem`, y con el piso en cero los dos
   * hacia atrás llegaban **los dos como `0`** — no se distinguían entre sí ni de
   * un salto de cero días. Lo encontró el `auditor-privacidad` contra una
   * afirmación falsa de la doc.
   */
  | { tipo: 'entero'; max: number; min?: number }
  | { tipo: 'version' }
  | { tipo: 'booleano' }
  | { tipo: 'enum'; valores: readonly string[] }
  | { tipo: 'campo' }
  | { tipo: 'lista'; valores: readonly string[] }
  | { tipo: 'lista-campos' };

/** Tope de GA4 para el valor de un parámetro de texto. */
const MAX_TEXTO = 100;

/** Recorta una lista ya unida sin dejar un token partido a la mitad. */
const recortarLista = (unida: string): string => {
  if (unida.length <= MAX_TEXTO) return unida;
  const corte = unida.lastIndexOf(',', MAX_TEXTO);
  return corte > 0 ? unida.slice(0, corte) : unida.slice(0, MAX_TEXTO);
};

const unir = (valores: string[]): string =>
  recortarLista([...new Set(valores)].sort().join(','));

/**
 * Las tres formas que estampa el build: `1.0.1+5e2cb50`,
 * `1.0.1+5e2cb50-sucio.20260821-2124` y `1.0.1+sin-git.20260821-2124`.
 *
 * Sin la versión, un pico de errores de validación no se puede atribuir a un
 * deploy; con un formato abierto, el campo sería una puerta para texto libre.
 * El formato se verifica, no se confía: semver de tres números y, como máximo,
 * **un** sufijo que arranca alfanumérico y sigue con `[0-9A-Za-z.-]` hasta 40
 * caracteres. No entra un espacio, ni un acento, ni `@ : / ?`, así que un
 * título, un mail, un handle o un link no tienen forma de pasar por acá.
 *
 * **El productor del formato es `scripts/version.mjs`; este es su consumidor**
 * (B-88, D-98). No se importa: ese script corre en Node —`child_process`,
 * `fs`— y traerlo al bundle es el mismo problema que el D-60 tiene con zod.
 * Así que la lista no se copia: los dos lados los ata un test.
 * `tests/version.test.ts` recorre `versionesPosibles()` —el dominio completo de
 * entradas que puede tener un build— y verifica que cada salida sobreviva
 * **entera** a este sanitizador, más la versión que el árbol de trabajo estampa
 * ahora mismo. Una forma nueva inventada del lado del build rompe ese test en
 * vez de viajar como `'otro'` en silencio, que es lo que pasaba hasta B-88.
 *
 * El sufijo tolera un guion porque el build lo produce (`-sucio.`, `sin-git.`),
 * no porque el vocabulario se haya abierto: sigue siendo cerrado y verificado,
 * y lo que no matchea viaja como `'otro'`.
 */
export const FORMATO_VERSION =
  /^\d{1,3}\.\d{1,3}\.\d{1,3}(?:[-+][0-9A-Za-z][0-9A-Za-z.-]{0,39})?$/;

const sanitizar = (san: Sanitizador, valor: unknown): string | number | undefined => {
  switch (san.tipo) {
    case 'version':
      // B-166 — «no hay versión estampada» es un valor del vocabulario, no un
      // formato que no se reconoce. Va primero porque `'desconocida'` no matchea
      // `FORMATO_VERSION` y caería en la bolsa de `'otro'`.
      if (valor === SIN_VERSION_ESTAMPADA) return SIN_VERSION_ESTAMPADA;
      return typeof valor === 'string' && FORMATO_VERSION.test(valor)
        ? valor
        : FUERA_DE_VOCABULARIO;
    case 'entero': {
      const n = Number(valor);
      if (!Number.isFinite(n)) return undefined;
      // `min ?? 0` y no `min || 0`: un `min: 0` explícito tiene que valer igual
      // que el default, y `||` no distingue el cero del ausente.
      return Math.min(Math.max(Math.round(n), san.min ?? 0), san.max);
    }
    case 'booleano':
      return valor ? 1 : 0;
    case 'enum':
      return typeof valor === 'string' && san.valores.includes(valor)
        ? valor
        : FUERA_DE_VOCABULARIO;
    case 'campo':
      return normalizarCampo(valor);
    case 'lista': {
      if (!Array.isArray(valor)) return '';
      const limpios = valor.filter(
        (v): v is string => typeof v === 'string' && san.valores.includes(v),
      );
      return unir(limpios);
    }
    case 'lista-campos': {
      if (!Array.isArray(valor)) return '';
      const limpios = valor
        .map(normalizarCampo)
        .filter((c) => c !== FUERA_DE_VOCABULARIO);
      return unir(limpios);
    }
  }
};

// ── Especificación de los eventos ──────────────────────────────────

type Especificacion = Record<string, Sanitizador>;

/**
 * Contexto que va en todos los eventos: mobile vs escritorio (y qué tan
 * angosto), más la versión desplegada para poder atribuir un pico a un deploy.
 */
const COMUNES = {
  dispositivo: { tipo: 'enum', valores: DISPOSITIVOS },
  ancho: { tipo: 'enum', valores: ANCHOS },
  version: { tipo: 'version' },
} satisfies Especificacion;

const MODO = { tipo: 'enum', valores: MODOS } as const satisfies Sanitizador;

/**
 * La taxonomía. Ocho eventos: cada uno responde una pregunta concreta sobre
 * fricción, y ninguno lleva contenido. La documentación de cada uno está en
 * `docs/09-analitica.md`.
 */
export const EVENTOS = {
  /** ¿Cuántas sesiones de panel hay, y desde qué tipo de pantalla? */
  panel_abierto: { ...COMUNES },

  /** ¿Cuántas cargas se empiezan, y de qué modo? Es el denominador del embudo. */
  formulario_abierto: { ...COMUNES, modo: MODO },

  /** ¿Dónde se abandona una carga? `faltantes` dice qué grupos quedaron vacíos. */
  formulario_abandonado: {
    ...COMUNES,
    modo: MODO,
    segundos: { tipo: 'entero', max: 7200 },
    avance: { tipo: 'entero', max: GRUPOS.length },
    faltantes: { tipo: 'lista', valores: GRUPOS },
    encuentros: { tipo: 'entero', max: 200 },
    intentos_validacion: { tipo: 'entero', max: 50 },
    // ¿Había trabajo sin guardar, o se abrió el formulario y se salió?
    sucio: { tipo: 'booleano' },
  },

  /** ¿Cuántas veces rebota la validación, y con qué combinación de campos? */
  validacion_fallida: {
    ...COMUNES,
    modo: MODO,
    accion: { tipo: 'enum', valores: ACCIONES },
    cantidad: { tipo: 'entero', max: 100 },
    campos: { tipo: 'lista-campos' },
    intento: { tipo: 'entero', max: 50 },
  },

  /** ¿Qué campo falla y con qué frecuencia? Uno por campo, para poder rankear. */
  campo_invalido: {
    ...COMUNES,
    modo: MODO,
    campo: { tipo: 'campo' },
    intento: { tipo: 'entero', max: 50 },
  },

  /** ¿Cuánto tarda una carga completa, y qué forma tenía la actividad? */
  guardado_ok: {
    ...COMUNES,
    modo: MODO,
    accion: { tipo: 'enum', valores: ACCIONES },
    estado: { tipo: 'enum', valores: ESTADOS_DESTINO },
    segundos: { tipo: 'entero', max: 7200 },
    intentos_validacion: { tipo: 'entero', max: 50 },
    encuentros: { tipo: 'entero', max: 200 },
    modalidad: { tipo: 'enum', valores: MODALIDADES_MEDIBLES },
    // B-224 — cuántas formas de cursar tiene. Entero, no texto.
    modalidades: { tipo: 'entero', max: 20 },
    es_ciclo: { tipo: 'booleano' },
    material_items: { tipo: 'entero', max: 100 },
    /*
     * B-264 — cuántas imágenes tiene la actividad al guardarse. Un **entero**,
     * como `tags` y `material_items`, y nunca la URL ni el nombre del archivo
     * (§9).
     *
     * Es la única forma de contestar la pregunta que abrió el cambio: «¿qué
     * proporción de lo que se publica lleva flyer?». Se cruza con `estado`, que
     * este mismo evento ya manda: `guardado_ok` con `estado = publicado` y
     * `imagenes > 0` sobre el total de `guardado_ok` con `estado = publicado`.
     * Sin esto, mover el campo de sección es un cambio del que nunca vamos a
     * saber si funcionó.
     */
    imagenes: { tipo: 'entero', max: 20 },
    tags: { tipo: 'entero', max: 100 },
    incluye: { tipo: 'entero', max: 100 },
    requiere_inscripcion: { tipo: 'booleano' },
    tiene_tallerista: { tipo: 'booleano' },
    // DEC-1 — si el libro presentado se cargó o no. Booleano y nada más: el
    // título es texto libre y no hay sanitizador de texto libre (§9).
    tiene_libro: { tipo: 'booleano' },
    // B-97 — si la actividad estaba marcada como completa al guardar. Booleano y
    // nada más: no hay cuántos lugares quedan, porque no hay contador (§3.1).
    cupo_completo: { tipo: 'booleano' },
    url_publica: { tipo: 'booleano' },
  },

  /** ¿Cuántos guardados fallan y por qué? Motivo clasificado, nunca el mensaje. */
  guardado_fallido: {
    ...COMUNES,
    modo: MODO,
    accion: { tipo: 'enum', valores: ACCIONES },
    motivo: { tipo: 'enum', valores: MOTIVOS_FALLO },
    codigo: { tipo: 'enum', valores: CODIGOS_FIREBASE },
  },

  /** ¿Qué funciones del panel se usan de verdad? */
  funcion_usada: {
    ...COMUNES,
    funcion: { tipo: 'enum', valores: FUNCIONES },
    detalle: { tipo: 'enum', valores: DETALLES },
    /*
     * B-797 — el piso baja a −366 **solo acá**, y es por `encuentro-correr`: es
     * la única función que manda un valor con signo (días, y los saltos hacia
     * atrás son negativos). Los otros veintitrés cuentan cosas y su piso natural
     * es cero, pero el sanitizador es **uno por parámetro y no por función**, así
     * que abrir el piso lo abre para todas.
     *
     * Se acepta, y el motivo es que el techo es lo que acota de verdad: un
     * `valor` inventado sigue estando encerrado en `[−366, 1000]`, que es un
     * entero chico y sin contenido. Y −366 y no `-Infinity`: un año de días para
     * atrás es el salto más grande que el editor puede producir con clics, así
     * que cualquier cosa más allá es un error y se recorta.
     */
    valor: { tipo: 'entero', max: 1000, min: -366 },
  },
} satisfies Record<string, Especificacion>;

export type NombreEvento = keyof typeof EVENTOS;

export const NOMBRES_EVENTOS = Object.keys(EVENTOS) as NombreEvento[];

export interface EventoMedido {
  nombre: string;
  params: Record<string, string | number>;
}

/**
 * Arma el payload de un evento a partir de valores crudos.
 *
 * Whitelist en las dos direcciones: un nombre de evento no declarado devuelve
 * `null` (no se manda nada), y un parámetro no declarado en ese evento se
 * descarta. Lo que queda pasa por su sanitizador.
 */
export const construirEvento = (
  nombre: string,
  crudos: Record<string, unknown> = {},
): EventoMedido | null => {
  const spec = (EVENTOS as Record<string, Especificacion>)[nombre];
  if (!spec) return null;
  const params: Record<string, string | number> = {};
  for (const [param, san] of Object.entries(spec)) {
    if (crudos[param] === undefined || crudos[param] === null) continue;
    const valor = sanitizar(san, crudos[param]);
    if (valor !== undefined) params[param] = valor;
  }
  return { nombre, params };
};

// ── Derivaciones sin contenido ─────────────────────────────────────

/**
 * ¿Se mide en este entorno? Tres portones, y los tres tienen que abrir:
 *
 * 1. Estamos en un navegador (el build de Astro corre en Node).
 * 2. **No** están los emuladores: con `PUBLIC_USE_EMULATORS=true` las pruebas
 *    de desarrollo contaminarían los datos de producción.
 * 3. Hay un `measurementId` configurado.
 *
 * Está acá, puro y con los tres argumentos explícitos, para poder testear las
 * combinaciones sin tocar `import.meta.env`.
 */
export const debeMedir = (entorno: {
  navegador: boolean;
  emuladores: boolean;
  measurementId?: string;
}): boolean =>
  entorno.navegador && !entorno.emuladores && Boolean(entorno.measurementId?.trim());

export const bucketDeAncho = (ancho: number): (typeof ANCHOS)[number] => {
  if (ancho < 400) return 'xs';
  if (ancho < 768) return 'sm';
  if (ancho < 1024) return 'md';
  return 'lg';
};

/**
 * Mobile / tablet / escritorio por ancho y por grosor del puntero. No se lee el
 * user agent: el ancho y `pointer: coarse` son lo que de verdad explica los
 * problemas de la barra fija y del zoom de iOS, y no identifican el aparato.
 */
export const dispositivoDe = (
  ancho: number,
  punteroGrueso: boolean,
): (typeof DISPOSITIVOS)[number] => {
  if (ancho < 768) return 'mobile';
  if (punteroGrueso && ancho < 1200) return 'tablet';
  return 'escritorio';
};

/** Título de sección → slug del vocabulario, o `'otro'`. */
export const seccionASlug = (titulo: string): string => {
  const slug = slugify(titulo);
  return (SECCIONES as readonly string[]).includes(slug) ? slug : FUERA_DE_VOCABULARIO;
};

/**
 * Clasifica un fallo de guardado en un motivo del vocabulario.
 *
 * Nunca devuelve el mensaje del error: `formADocumento` tira
 * `Fecha inválida: "<lo que se escribió>"`, y las reglas de Firestore pueden
 * traer el path del documento. El mensaje solo se mira para reconocer patrones
 * propios; lo que sale es la etiqueta.
 */
export const clasificarFalloGuardado = (
  error: unknown,
  /*
   * B-930 — **`unavailable` significaba dos cosas.** Con App Check exigido en
   * Firestore, un navegador que no consigue token no recibe un rechazo: el SDK
   * acumula fallos de canal y se declara offline, así que el error es el mismo
   * `unavailable` que el de un wifi caído. Lo que los separa no está en el
   * error sino en si el token llegó, y eso lo sabe `verificacionDelNavegador.ts`
   * desde el arranque del panel.
   *
   * **Por defecto lee el store, y es a propósito**: así el cartel
   * (`textoDeFallo`) y la métrica (`useMedicionFormulario`) no pueden
   * separarse —los dos llaman acá sin pasar nada—, que es la clase de B-88 que
   * `fallosDelPanel.ts` ya cuida. El parámetro existe para los tests. Fuera del
   * panel el store vale `no-aplica` y nada cambia.
   */
  contexto: { navegadorSinVerificar: boolean } = {
    navegadorSinVerificar: navegadorSinVerificar(),
  },
): { motivo: MotivoFallo; codigo?: string } => {
  if (typeof error === 'string' && (MOTIVOS_FALLO as readonly string[]).includes(error)) {
    return { motivo: error as MotivoFallo };
  }
  const codigoCrudo =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code).replace(/^[a-z]+\//, '')
      : undefined;
  const codigo = (CODIGOS_FIREBASE as readonly string[]).includes(codigoCrudo ?? '')
    ? codigoCrudo
    : undefined;
  const mensaje = error instanceof Error ? error.message : '';

  if (codigo === 'permission-denied') return { motivo: 'permisos', codigo };
  if (codigo === 'unauthenticated') return { motivo: 'sin-sesion', codigo };
  if (codigo === 'unavailable' || codigo === 'deadline-exceeded') {
    return { motivo: contexto.navegadorSinVerificar ? 'verificacion' : 'red', codigo };
  }
  if (/^Fecha inválida/.test(mensaje)) return { motivo: 'fecha-invalida' };
  return codigo ? { motivo: 'desconocido', codigo } : { motivo: 'desconocido' };
};

const tieneTexto = (s: string | null | undefined): boolean => Boolean(s && s.trim());

/**
 * Qué grupos del formulario están completos y cuáles no, **sin mirar qué se
 * escribió**: solo si hay algo. Es lo que permite decir "las cargas
 * abandonadas se caen en Encuentros" sin mandar una sola letra del contenido.
 *
 * Los criterios son los mismos condicionales del §11 que valida el schema.
 */
export const avanceDelFormulario = (
  form: ActividadForm,
): { completos: Grupo[]; faltantes: Grupo[] } => {
  const listo: Record<Grupo, boolean> = {
    'que-es': tieneTexto(form.tipo) && tieneTexto(form.titulo) && tieneTexto(form.descripcion),
    encuentros:
      form.sesiones.length > 0 &&
      form.sesiones.every((s) => tieneTexto(s.inicio) && tieneTexto(s.fin)),
    // B-224 — «Dónde» está completo cuando **cada** forma de cursar tiene su
    // lugar: con una sola fila es la condición de siempre, y con dos no alcanza
    // con que la primera esté llena. Los criterios son los mismos condicionales
    // del §11 que valida el schema, fila por fila.
    donde:
      form.modalidades.length > 0 &&
      form.modalidades.every(
        (m) =>
          (!filaPideSede(m.modalidad) ||
            (tieneTexto(m.sede?.nombre) && tieneTexto(m.sede?.direccion))) &&
          (!filaPideOnline(m.modalidad) || tieneTexto(m.online?.plataforma)),
      ),
    quien: tieneTexto(form.organizador?.nombre),
    arancel: tieneTexto(form.arancel?.tipo),
    inscripcion:
      !form.inscripcion.requiere ||
      (tieneTexto(form.inscripcion.via) && tieneTexto(form.inscripcion.destino)),
    material: !form.material.tiene || form.material.items.length > 0,
  };

  return {
    completos: GRUPOS.filter((g) => listo[g]),
    faltantes: GRUPOS.filter((g) => !listo[g]),
  };
};

/** La forma de la actividad guardada: contadores y booleanos, nada de texto. */
export const formaDelFormulario = (form: ActividadForm): Record<string, unknown> => ({
  estado: form.estado,
  encuentros: form.sesiones.length,
  // B-224 — la modalidad resultante, que es el mismo escalar que se guarda en el
  // documento y el que ya se venía midiendo: la serie histórica no se corta.
  modalidad: modalidadResultante(form.modalidades),
  // Y cuántas formas de cursar tiene, como **entero**. Es la pregunta que abre el
  // campo: si nadie carga más de una, la lista fue de más. Un contador, nunca
  // texto (§9).
  modalidades: form.modalidades.length,
  es_ciclo: form.esCiclo,
  material_items: form.material.tiene ? form.material.items.length : 0,
  // B-264 — cuántas imágenes, nunca cuáles.
  imagenes: form.imagenes.length,
  tags: form.tags.length,
  // B-830 — **cuántas cosas se declaran, nunca cuáles.** Es la pregunta que abre
  // el campo —«¿alguien lo usa?»— y con un entero alcanza. Los slugs no van
  // aunque sean vocabulario cerrado: el «Otro» del §4 los hace texto que alguien
  // tipeó, y para eso ya está `taxonomia-nueva` con el nombre del campo.
  incluye: form.incluye.length,
  requiere_inscripcion: form.inscripcion.requiere,
  tiene_tallerista: tieneTexto(form.tallerista?.nombre),
  // DEC-1 — se completó o no. Nunca el título de la obra.
  tiene_libro: tieneTexto(form.libro?.titulo),
  // B-97 — «se llenó», tal como estaba en el momento del guardado.
  cupo_completo: form.inscripcion.completo,
  // B-224 — con N filas, alcanza con que **alguna** publique su link para que
  // la respuesta sea sí: mirar solo la primera diría «no» con un link público.
  url_publica: form.modalidades.some((m) => m.online?.urlPublica && tieneTexto(m.online?.url)),
});
