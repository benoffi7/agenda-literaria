import { z } from '@/lib/zod';

import { admiteMonto } from '@/lib/arancel';
import { MAXIMO_IMAGENES } from '@/lib/imagenes';
import { imagenSchema, MENSAJE_ID_IMAGEN } from '@/lib/imagen-schema';
import { filaPideOnline, filaPideSede } from '@/lib/modalidades';
import { esCopiaSinRevisar } from '@/lib/duplicar';
import { deDatetimeLocal } from '@/lib/sesiones';
import { esProvincia } from '@/lib/geografia.mjs';
import {
  ENTREGAS_MATERIAL,
  ESTADOS,
  MODALIDADES,
  TIPOS_MATERIAL,
  VIAS_INSCRIPCION,
} from '@/types/actividad';

/**
 * Validación del formulario de admin (§11), en **dos niveles sobre el mismo
 * schema** (B-183).
 *
 * - **Borrador** — lo mínimo para que el documento exista, se pueda encontrar
 *   después en el listado y sea legible: título, slug, y que cada encuentro que
 *   esté cargado tenga su id de cliente (trampa 2) y fechas convertibles a
 *   `Timestamp` (trampa 1). Nada más. Un borrador es, por definición, lo que
 *   todavía no está completo: es la mitad de la razón por la que el estado
 *   existe.
 * - **Publicar** — todo lo que se exigía antes, que es lo que evita que el sitio
 *   público y el evento de Calendar salgan a medias.
 *
 * **Dos niveles, no dos schemas.** El patrón ya estaba en este archivo aplicado
 * a una regla sola —el slug `-copia`, que solo se bloquea al publicar (trampa
 * 10)—: ahora lo comparten todas las reglas de completitud. Los `superRefine` no
 * cambiaron de contenido, cambiaron de condición. Dos schemas paralelos, en
 * cambio, se desincronizan en el primer campo nuevo, y el que se olvida es
 * siempre el de publicar.
 *
 * **Por qué la línea es `estado === 'publicado'`** y no "borrador vs. el resto":
 * publicado es exactamente lo que sale al sitio y a Calendar. §7.3 borra los
 * eventos de todo lo que no está publicado, y el listado público filtra por ese
 * mismo estado, así que nada de lo que no está publicado puede publicar algo
 * incompleto — **salvo `cancelado`, y esa excepción costó un P1** (B-181, cuarta
 * pasada del `auditor-privacidad`): una cancelada que estuvo publicada **conserva
 * su página** y su entrada de sitemap (B-110, §7.3), así que sí puede publicar
 * algo. `pendiente` y `cancelado` se guardan con el nivel corto a propósito —el
 * bloqueo de **completitud** llega cuando se intenta publicar, que es cuando
 * importa— pero una regla que existe para que **un dato no salga** no va en ese
 * nivel: va con `tienePagina` (ver más abajo), que es la línea de «esto tiene
 * página». **B-817 aplicó esa premisa al bloque entero, regla por regla**: la
 * clasificación quedó escrita arriba del nivel «publicar», y de los veintidós
 * rechazos que había ahí se mudó uno solo.
 *
 * Lo que el modelo necesita para no corromperse **sigue siendo obligatorio en
 * los dos niveles**: los ids de sesión, las fechas y el formato del slug. Eso no
 * es "completar el formulario", es que el documento sea legible.
 */

const texto = z.string().trim();
const opcional = texto.default('');

/** ¿Este guardado sale al público? Es la línea que separa los dos niveles. */
const publicando = (estado: string): boolean => estado === 'publicado';

/**
 * ¿Este estado **tiene página en el sitio**? — B-181, y lo cobró el
 * `auditor-privacidad` como P1.
 *
 * No es lo mismo que `publicando`, y la diferencia es exactamente el agujero que
 * encontró: una actividad **cancelada** conserva su página si estuvo publicada
 * alguna vez (B-110, §7.3), y entra al sitemap hasta 30 días después de su última
 * edición. Pero el bloque de completitud entero arranca con
 * `if (!publicando(v.estado)) return`, así que **un guardado a `cancelado` se
 * saltea todas las reglas de publicar** — incluidas las que existen para que algo
 * no se publique.
 *
 * Para la mayoría de esas reglas está bien: son de completitud, y a una cancelada
 * no hay que pedirle que esté completa. Para las que impiden **publicar un dato
 * que no puede salir**, no: el camino es corto y verosímil —publicar, después
 * cancelar y editar la etiqueta para avisar por dónde sigue— y el destino es un
 * HTML indexado.
 *
 * Se usa **solo** para esas reglas, una por una y con su motivo. No es un tercer
 * nivel de validación.
 */
export const tienePagina = (estado: string): boolean =>
  estado === 'publicado' || estado === 'cancelado';

/**
 * ¿Este texto lleva una dirección de reunión? — B-181.
 *
 * **Mira el host y no el esquema**, y eso lo cobró el `auditor-privacidad`: la
 * primera versión buscaba `https?://` y dejaba pasar `meet.google.com/abc-defg`,
 * `zoom.us/j/8412345678?pwd=aB3` y `//meet.google.com/abc`, que son direcciones
 * perfectamente utilizables. Lo que no puede publicarse es **la dirección**, no el
 * `https://`: el `?pwd=` es el dato caro y viaja igual sin esquema.
 *
 * La lista es de hosts conocidos y no un patrón de dominio genérico, a propósito:
 * un `/([a-z0-9-]+\.)+[a-z]{2,}/` rechazaría «Sábados 11.30 hs» y «Comisión A.M.»,
 * y una etiqueta que no se puede guardar por tener un punto es peor que el riesgo
 * que evita. Si mañana aparece una plataforma nueva se agrega acá — y el esquema
 * suelto sigue bloqueado igual, que es la red de lo que la lista no conoce.
 *
 * ── Sin grupo de borde, y eso lo cobró la tercera pasada ───────────────────
 * La primera versión exigía que el host viniera después de inicio, espacio, `(`,
 * `/` o `@`. O sea que `Virtual:meet.google.com/abc-defg` pasaba —los dos puntos
 * sin espacio son la forma más natural de tipear ese campo— y también
 * `«meet.google.com/abc»`, `[meet.google.com/abc]` y `Martes-meet.google.com/abc`.
 * El `?pwd=`, que es el dato caro, viajaba igual.
 *
 * Peor: **los cinco casos del `it.each` de rechazo caían todos donde el borde se
 * cumplía**, así que el test verde no decía nada de las otras posiciones — el test
 * estaba formado como la implementación. Sacar el borde no cuesta ningún falso
 * positivo (ninguna etiqueta legítima contiene «zoom.us» o «meet.google» como
 * subcadena) y cierra todas las variantes de puntuación de una vez.
 *
 * **Tampoco se mira `//` suelto**, que sí era un falso positivo real: «Martes //
 * Jueves 19 h» es un separador tipográfico plausible en un cartel, y lo rechazaba
 * con un mensaje que no explicaba nada. Un `//meet.google.com/abc` lo agarra la
 * lista de hosts igual, que es donde vive la decisión.
 */
const HOSTS_DE_REUNION =
  /(meet\.google|zoom\.us|teams\.microsoft|teams\.live|meet\.jit\.si|whereby\.com|discord\.gg|gotomeet)/i;

/**
 * Los rechazos del schema que existen **para que un dato no salga**, y no por
 * completitud — B-818, y lo cobró el `auditor-privacidad` sobre la guarda nueva.
 *
 * La distinción no era necesaria mientras el schema era una puerta sola: rechazar
 * es rechazar. La necesita `issuesDeRestauracion` (`@/lib/historial`), que compara
 * los rechazos de antes y de después de una restauración y **enmascara los que ya
 * estaban** — lo correcto para la completitud (si no, una actividad ya incompleta
 * queda con la pantalla de recuperación tapiada) y **incorrecto para éstos**: el
 * mismo rechazo, sobre una restauración que **le abre al dato un destino que hoy
 * no tiene**, es una fuga nueva. El caso medido: una **cancelada** cuya etiqueta ya
 * lleva un link tiene este rechazo en la línea de base —`tienePagina` ya es true—,
 * así que restaurar `estado: 'publicado'` no lo contaba como nuevo; y publicar sí
 * mueve el dato, porque una cancelada no tiene eventos de Calendar (§7.3) y una
 * publicada sí: el link pasa a salir en el `summary` del evento **público**, donde
 * no estaba.
 *
 * **Lo que la excepción NO mira es el valor**, y conviene que esté dicho porque es
 * lo que se va a querer suponer: el enmascaramiento compara `path|message`, así
 * que el **mismo** rechazo con otro valor en el mismo path cuenta como «ya
 * estaba». Para `comisiones[].etiqueta` no filtra, porque `comisionesRestaurables`
 * rechaza aparte cualquier versión que traiga un link.
 *
 * **Y con B-817 entró la primera regla que no tiene guarda puntual detrás** —el
 * esquema de la URL de una imagen—, así que la decisión que ese ítem dejó anotada
 * se toma acá: **entra igual, y lo que queda abierto es angosto a propósito**. Lo
 * único que quedaría enmascarado es cambiar un `javascript:` por otro `javascript:`
 * **en la misma fila** de una actividad cuyo destino no crece — y ahí el dato ya
 * está en esa página, así que la restauración no lo mueve a ningún lado nuevo.
 * Cuando el destino sí crece —publicar una cancelada, descancelar un encuentro—
 * `cambiaElDestino` hace que bloquee aunque estuviera en la línea de base, que es
 * el caso que importa. Y una fila **nueva** no se enmascara nunca: el `path` lleva
 * el índice.
 *
 * Se comparan por mensaje —y por eso el mensaje es una constante y no un literal
 * suelto— porque el `path` de un rechazo lleva el índice del array y cambia con
 * él. Es una lista y no un flag en cada regla porque el default tiene que ser
 * «completitud».
 *
 * **Y no queda colgada de la memoria:** `tests/schema.test.ts` deriva del
 * comportamiento el conjunto de reglas que solo corren con página —los mensajes
 * que aparecen en `cancelado` y no en `borrador`— y exige que estén todos acá. La
 * regla de privacidad que se agregue mañana entra al barrido sola, que es lo que
 * este archivo no tenía y el `auditor-privacidad` cobró: el docblock decidía que
 * «la que la escriba decide en una línea» y nada se lo preguntaba.
 */
export const MENSAJES_DE_PRIVACIDAD = {
  etiquetaConLink:
    'Acá va solo el nombre de la opción («Martes 19 h»): el link se publica en la página',
  // B-817 — el esquema de la URL de una imagen. El mensaje no cambió al mudarse
  // de nivel: es el mismo que ve quien publica desde el 2026-08-31.
  urlDeImagenSinHttps: 'La dirección tiene que empezar con https://',
  // B-98 — el motivo de un encuentro cancelado sale arriba del evento público.
  motivoConLink:
    'Acá va solo el motivo («se pasa al jueves 12»): el link de la reunión se envía a quienes se inscriban',
  // B-2169 — el tema sale a la página, al título del evento público y al .ics.
  temaConLink:
    'Acá va solo el tema («Cap. 1-4»): el link de la reunión se envía a quienes se inscriban',
  // B-2182 — la lectura sale a la página, al evento público y al texto para redes.
  lecturaConLink:
    'Acá va solo qué se lee («Cap. 1-4»): el link al texto va en «Material», que decide si es público',
} as const;

/** Los mensajes de arriba, para preguntar si un rechazo es de esta clase. */
export const ES_RECHAZO_DE_PRIVACIDAD: readonly string[] = Object.values(MENSAJES_DE_PRIVACIDAD);

export const llevaLinkDeReunion = (texto: string): boolean =>
  /https?:\/{2}/i.test(texto) || HOSTS_DE_REUNION.test(texto);

/** Una URL válida, para las validaciones que solo corren al publicar. */
const esUrl = (valor: string): boolean => z.string().url().safeParse(valor).success;

/**
 * B-200 — ¿esta fecha se puede convertir? Vacío cuenta como válida: acá se usa
 * en campos que ya tienen su propio `.min(1)` (un encuentro) o que son
 * opcionales (una ventana de modalidad, el cierre de inscripción), así que la
 * ausencia la cubre otra regla o no hace falta cubrirla.
 *
 * **El mismo parser que usa `formADocumento`** (`deDatetimeLocal`, importado y
 * no copiado — D-20, B-72/B-75): antes solo `formADocumento` sabía distinguir
 * una fecha corrupta de una válida, y se enteraba tarde, tirando
 * `Fecha inválida: "…"` en medio del guardado. Con el mismo chequeo acá, el
 * schema rechaza antes de llegar ahí y lo hace con un mensaje en el campo, no
 * con un `{estado:'error'}` genérico.
 */
const fechaValida = (valor: string): boolean => !valor || deDatetimeLocal(valor) !== null;

/**
 * Los esquemas con los que puede empezar la URL de una imagen: `https`, y
 * `http` **solo contra localhost**, que es el emulador de Storage. Ver el `if`
 * que lo usa, más abajo, para el razonamiento completo.
 */
const ESQUEMA_PERMITIDO = /^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/)/i;

/**
 * Los mensajes de los cinco ids de cliente (trampa 2), en un solo lugar porque
 * **cada uno lo usan dos reglas** — B-816.
 *
 * La fila valida el **prefijo** y la lista valida que no haya **dos iguales**, y
 * las dos son la misma falla vista de dos lados: el id no salió de su fábrica.
 * Con el literal repetido, el día que alguien renombre `nuevaSesionId()` corrige
 * uno de los dos y el otro queda mintiendo.
 */
const MENSAJES_DE_ID = {
  sesion: 'El id de sesión debe venir de nuevaSesionId()',
  imagen: MENSAJE_ID_IMAGEN,
  modalidad: 'El id de modalidad debe venir de nuevaModalidadId()',
  material: 'El id de material debe venir de nuevaItemMaterialId()',
  comision: 'El id de opción debe venir de nuevaComisionId()',
} as const;

/**
 * Una fila de la galería (B-167). Vive en `imagen-schema.ts` desde B-906 —ahí
 * está el porqué— y se reexporta acá para quien ya lo buscaba en este módulo.
 */
export { imagenSchema };

/** B-2221 — lo más que puede durar un encuentro antes de que se lo tome por un error de tipeo. */
export const DURACION_MAXIMA_DE_ENCUENTRO_MS = 7 * 24 * 60 * 60 * 1000;

const sesionSchema = z
  .object({
    id: z.string().regex(/^ses_/, MENSAJES_DE_ID.sesion),
    // Las fechas se exigen en los dos niveles: `formADocumento` las convierte a
    // `Timestamp` y una cadena vacía tira `Fecha inválida` en el guardado
    // (trampa 1). Un encuentro nuevo nace con fecha y hora puestas
    // (`sesionVacia`), así que esto solo salta si se vació el campo a mano.
    inicio: texto.min(1, 'Falta la fecha de inicio'),
    fin: texto.min(1, 'Falta la fecha de fin'),
    tema: opcional,
    lectura: opcional,
    cancelada: z.boolean().default(false),
    /*
     * B-98 — por qué se canceló. Libre y opcional: «cancelado» sin motivo sigue
     * siendo un anuncio válido. El tope es el de una línea que se lee arriba de
     * la descripción de un evento, no el de un texto.
     */
    motivoCancelacion: texto.max(200, 'El motivo va en una línea: hasta 200 caracteres').default(''),
    calendarEventId: z.string().nullable().default(null),
    /*
     * B-181 — de qué comisión es este encuentro. `null` es «el ciclo no tiene
     * comisiones», el caso de todas las actividades anteriores al campo.
     *
     * Acá solo se valida la **forma**; que el id **exista** en `comisiones` es
     * integridad referencial entre dos campos hermanos y va en el `superRefine`
     * de la actividad, que es el único nivel que ve los dos.
     */
    comisionId: z.string().nullable().default(null),
    /*
     * B-2175 — «horario a confirmar por el organizador». No afloja la forma de
     * las fechas: con la casilla, el formulario pone el día entero (00:00 a
     * 23:59), así que inicio y fin siguen siendo dos `datetime-local` válidos y
     * en orden. Lo único que cambia es qué se pide: el día, sin horas.
     */
    horarioAConfirmar: z.boolean().default(false),
  })
  /*
   * B-200 — antes esto era un `.refine` sin más: `new Date(s.fin) >
   * new Date(s.inicio)`. Con una fecha corrupta ("no es viernes" en vez de un
   * `datetime-local`), la comparación entre un `Date` inválido y uno válido da
   * `NaN`, y cualquier comparación contra `NaN` es `false` — así que ESE caso sí
   * quedaba cubierto, aunque con el mensaje equivocado ("tiene que terminar
   * después de empezar" en vez de "fecha inválida"). El agujero real estaba en
   * los campos que comparten esta forma pero con las dos fechas OPCIONALES
   * (`modalidadFilaSchema`, más abajo): ahí el corto circuito `!m.inicio ||
   * !m.fin || …` dejaba pasar una fecha corrupta cuando la otra estaba vacía, y
   * recién `formADocumento` la agarraba tirando `Fecha inválida: "…"`.
   *
   * El `superRefine` no es por ese caso —acá las dos son obligatorias, no hay
   * corto circuito que abrir— sino para separar el mensaje: una fecha corrupta
   * y un orden invertido son dos problemas distintos, y agruparlos bajo "tiene
   * que terminar después de empezar" es confuso cuando lo que pasó es que se
   * tipeó cualquier cosa.
   */
  .superRefine((s, ctx) => {
    const inicioValida = fechaValida(s.inicio);
    const finValida = fechaValida(s.fin);
    if (!inicioValida) {
      ctx.addIssue({ code: 'custom', path: ['inicio'], message: 'Fecha de inicio inválida' });
    }
    if (!finValida) {
      ctx.addIssue({ code: 'custom', path: ['fin'], message: 'Fecha de fin inválida' });
    }
    if (inicioValida && finValida && !(new Date(s.fin) > new Date(s.inicio))) {
      ctx.addIssue({
        code: 'custom',
        path: ['fin'],
        message: 'El encuentro tiene que terminar después de empezar',
      });
    }
    /*
     * B-2221 — un encuentro de más de una semana es casi seguro un año mal
     * tipeado. El 2026-10-19 había uno publicado con fin el 25/09/**4050**: en el
     * calendario público era un evento de dos mil años, y en el índice no pasaba
     * nunca a «Lo que ya pasó». Una feria de dos o tres días entra de sobra.
     */
    if (
      inicioValida &&
      finValida &&
      new Date(s.fin).getTime() - new Date(s.inicio).getTime() > DURACION_MAXIMA_DE_ENCUENTRO_MS
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['fin'],
        message: 'El encuentro dura más de una semana: revisá la fecha de fin (¿el año?)',
      });
    }
  });

const sedeSchema = z.object({
  nombre: texto,
  direccion: texto,
  /*
   * B-950 — los tres de la geografía son `opcional` y no `texto`, igual que
   * antes. Que la provincia esté elegida es **completitud**, no forma: un
   * borrador a medio cargar tiene que poder guardarse, y lo que se exige al
   * publicar va abajo, en el `superRefine`, junto al nombre y la dirección.
   */
  /*
   * B-972 — sigue siendo `opcional` (un borrador a medio cargar se guarda), pero
   * **si hay algo, tiene que ser una provincia**. El `|| !v` deja pasar el vacío:
   * lo que se valida acá es la forma del dato, no que esté completo — eso es del
   * `superRefine` de abajo, y confundirlos volvería inguardable el borrador.
   *
   * El barrio y la ciudad no tienen equivalente: son vocabulario abierto y no
   * hay padrón contra el cual medirlos. La provincia sí, y son 24.
   */
  provincia: opcional.refine((v) => !v || esProvincia(v), 'Esa no es una provincia argentina'),
  barrio: opcional,
  ciudad: opcional,
  indicaciones: opcional,
  // El rango se valida también acá y no solo al pegar el link: una latitud de
  // 200 no existe, y un lat/lng invertido manda el evento al otro lado del
  // mundo. Va en los dos niveles: no es completitud, es un dato roto. El aviso
  // de "esto cae lejos de Argentina" es del formulario, porque no bloquea
  // (lib/coordenadas.ts).
  geo: z
    .object({
      lat: z.number().min(-90, 'Latitud fuera de rango').max(90, 'Latitud fuera de rango'),
      lng: z.number().min(-180, 'Longitud fuera de rango').max(180, 'Longitud fuera de rango'),
    })
    .nullable()
    .default(null),
});

const onlineSchema = z.object({
  plataforma: opcional,
  url: opcional,
  // Por defecto el link NO se publica (§5.1, trampa 5).
  urlPublica: z.boolean().default(false),
});

/**
 * Una comisión del ciclo (B-181): «Martes 19 h», «Sábados 11 h».
 *
 * Sigue el molde de `sesionSchema` y `modalidadFilaSchema`: el id de cliente va
 * en **los dos niveles** —es la trampa 2 y lo que haría ilegible el documento—,
 * y que la etiqueta esté escrita es **completitud**, así que se exige al publicar
 * (abajo, en el `superRefine`). Una opción a medio crear no puede bloquear el
 * guardado de un borrador: nace vacía cuando se aprieta «agregar».
 */
const comisionSchema = z.object({
  id: z.string().regex(/^com_/, MENSAJES_DE_ID.comision),
  etiqueta: opcional,
});

/**
 * Una fila de modalidad (B-224): una forma de cursar, con su lugar y su ventana.
 *
 * Sigue el molde de `sesionSchema`: las reglas de forma —el id de cliente y que
 * la ventana no esté al revés— van en **los dos niveles**, porque son las que
 * harían ilegible el documento, no las que lo harían incompleto. Que la sede esté
 * completa, en cambio, es completitud y va solo al publicar (abajo).
 *
 * Las dos fechas son opcionales: es lo que pidió el dueño, y `''` es lo que
 * reporta un `<input type="datetime-local">` vacío. Por eso no hay `.min(1)`, a
 * diferencia de las de un encuentro.
 */
const modalidadFilaSchema = z
  .object({
    id: z.string().regex(/^mod_/, MENSAJES_DE_ID.modalidad),
    modalidad: z.enum(MODALIDADES),
    inicio: opcional,
    fin: opcional,
    sede: sedeSchema.nullable().default(null),
    online: onlineSchema.nullable().default(null),
  })
  /*
   * B-200 — el agujero real. Con `!m.inicio || !m.fin || …`, una ventana con
   * **una sola** punta cargada (la otra es opcional y queda `''`) corta en el
   * primer `||` y nunca llega a comparar fechas — así que un `m.inicio`
   * corrupto con `m.fin` vacío pasaba esto sin que nada lo viera, y recién
   * `formADocumento` (línea 77 de `actividades.ts`) tiraba `Fecha inválida:
   * "…"` al convertir. El corto circuito seguía siendo necesario —las dos son
   * opcionales, y comparar contra una vacía no tiene sentido— pero tenía que
   * dejar pasar solo lo que de verdad está vacío, no lo que está corrupto.
   */
  .superRefine((m, ctx) => {
    const inicioValida = fechaValida(m.inicio);
    const finValida = fechaValida(m.fin);
    if (!inicioValida) {
      ctx.addIssue({ code: 'custom', path: ['inicio'], message: 'Fecha de inicio inválida' });
    }
    if (!finValida) {
      ctx.addIssue({ code: 'custom', path: ['fin'], message: 'Fecha de fin inválida' });
    }
    if (m.inicio && m.fin && inicioValida && finValida && !(new Date(m.fin) > new Date(m.inicio))) {
      ctx.addIssue({
        code: 'custom',
        path: ['fin'],
        message: 'La modalidad tiene que terminar después de empezar',
      });
    }
  });

const itemMaterialSchema = z.object({
  // B-342 — trampa 2: el id se genera en el cliente, nunca por índice.
  id: z.string().regex(/^mat_/, MENSAJES_DE_ID.material),
  tipo: z.enum(TIPOS_MATERIAL),
  // El título del material se exige al publicar: en el evento, un ítem sin
  // título sale como una línea vacía. A medio cargar puede estar en blanco.
  titulo: opcional,
  url: opcional,
  entrega: z.enum(ENTREGAS_MATERIAL),
  publico: z.boolean().default(false),
});

export const actividadFormSchema = z
  .object({
    // El `tipo` es slug de taxonomía (§4), así que no se cierra a un enum fijo.
    tipo: opcional,
    // El título va en los dos niveles: es lo que hace que el borrador se pueda
    // encontrar en el listado, y de él sale el slug.
    titulo: texto.min(1, 'El título es obligatorio'),
    slug: texto
      .min(1, 'El slug es obligatorio')
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Solo minúsculas, números y guiones'),
    descripcion: opcional,
    // Las URLs se validan al publicar (abajo): a medio escribir, "https://ins" no
    // es una URL y no tiene por qué frenar un borrador.
    imagenes: z.array(imagenSchema).default([]),

    organizador: z.object({
      nombre: opcional,
      instagram: opcional,
      web: opcional,
    }),
    tallerista: z
      .object({ nombre: opcional, bio: opcional, instagram: opcional })
      .nullable()
      .default(null),
    /**
     * DEC-1 — el libro presentado. **No se exige para publicar**, igual que el
     * bloque de autor invitado del §11 con el que aparece y desaparece: una
     * presentación puede publicarse sin el dato cargado, y bloquear el publicado
     * por un campo nuevo dejaría inguardables las presentaciones que ya existen.
     *
     * Va sin `.nullable()`: en el formulario es siempre un objeto de dos textos
     * (`libroVacio()`), y el `null` del documento lo produce `formADocumento`.
     */
    libro: z
      .object({ titulo: opcional, autor: opcional })
      .default({ titulo: '', autor: '' }),

    esCiclo: z.boolean().default(false),
    sesiones: z.array(sesionSchema),

    /**
     * B-181 — las comisiones del ciclo. Vacío es «no hay comisiones», el caso de
     * todas las actividades de hoy (D-26).
     */
    comisiones: z.array(comisionSchema).default([]),

    /**
     * B-224 — las formas de cursar, con su sede o su bloque online adentro.
     *
     * `modalidad`, `sede` y `online` **no están en el formulario**: son campos
     * derivados de esta lista que escribe `formADocumento`, igual que
     * `searchText`. Validarlos acá sería validar dos veces el mismo dato, y la
     * copia se desincroniza.
     */
    modalidades: z.array(modalidadFilaSchema).default([]),

    inscripcion: z.object({
      requiere: z.boolean().default(false),
      via: z.enum(VIAS_INSCRIPCION).nullable().default(null),
      destino: opcional,
      cupo: z.number().int().positive().nullable().default(null),
      cierra: opcional,
      /**
       * B-97 — «se llenó». Va en los dos niveles con default `false` y **sin
       * ninguna regla en `superRefine`**: no es completitud, es un estado que
       * cambia después de publicar. Un borrador puede estar completo, y una
       * actividad completa se sigue pudiendo publicar y editar.
       */
      completo: z.boolean().default(false),
    }),

    arancel: z.object({
      tipo: opcional,
      notas: opcional,
      /*
       * B-114 — entero positivo o `null`. **Sin decimales**: los centavos no
       * existen en este dominio, y un `$15.000,50` en un cartel es un error de
       * carga. La regla de «solo donde tiene sentido» está en el `superRefine`
       * de abajo, porque depende de otro campo.
       */
      monto: z.number().int().positive().nullable().default(null),
    }),

    material: z.object({
      tiene: z.boolean().default(false),
      items: z.array(itemMaterialSchema).default([]),
    }),

    difusion: z.object({
      arrobar: z.array(texto).default([]),
      notas: opcional,
      // B-2176 — las dos casillas «No arrobar…»: sin regla, solo la forma.
      noArrobarOrganizador: z.boolean().default(false),
      noArrobarTallerista: z.boolean().default(false),
    }),

    estado: z.enum(ESTADOS),
    tags: z.array(texto).default([]),
    // Slugs de `/opciones/incluye-actividad` (§4). Mismo tratamiento que `tags`:
    // sin tope de cantidad —el vocabulario base son siete y el «Otro» lo escribe
    // un admin— y sin obligatoriedad: una actividad puede no incluir nada.
    incluye: z.array(texto).default([]),
    destacado: z.boolean().default(false),
  })
  /*
   * ── Reglas que NO son de completitud ──────────────────────────────
   * Todo lo de acá abajo usa `faltaSiempre`, o sea que **no** está gateado por
   * `publicando`: son las reglas que hacen **ilegible o contradictorio** el
   * documento —y por eso corren también sobre un borrador— más **dos que no son de
   * completitud ni de coherencia**: la etiqueta de una opción y el esquema de la
   * URL de una imagen, que existen para que un dato **no salga** y por eso se
   * acotan con `tienePagina` (corren en `publicado` y en `cancelado`, no en
   * borrador; van juntas en el sub-bloque del final, y el porqué de que sean esas
   * dos y no más está arriba del nivel «publicar» — B-817).
   *
   * O sea que el criterio del bloque no es «corre siempre»: es «no es
   * completitud». El nivel «publicar» —la completitud del §11— es el
   * `superRefine` siguiente, el que abre con `if (!publicando(v.estado)) return`.
   *
   * **El encabezado de acá decía «todo lo de acá abajo corre solo si el guardado
   * es a `publicado`», y era del bloque de al lado.** Lo cobró el
   * `auditor-privacidad`, y no como prolijidad: quien lea eso pegado a la regla
   * que usa `tienePagina` va a concluir que ese helper es redundante y
   * «simplificarlo» a `publicando`, que es exactamente el P1 que la vuelta
   * anterior cerró.
   */
  .superRefine((v, ctx) => {
    const faltaSiempre = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });

    /*
     * ── B-816 · dos filas de la misma lista no pueden compartir id ─────────
     * Lo marcó el `auditor-privacidad` cerrando B-181. El schema validaba el
     * **prefijo** de los cinco ids y nada más, así que dos filas con el mismo id
     * eran un documento perfectamente válido — y el id es la llave con la que
     * **todo** resuelve por fila.
     *
     * Qué pasa con dos iguales, que es peor que un dato raro: con dos comisiones
     * del mismo id, `comisionDe` (un `.find`, o sea la primera) y el `Map` de
     * etiquetas (donde gana la última) resuelven **etiquetas distintas para el
     * mismo encuentro** — el evento de Calendar dice «Martes» y la página
     * «Jueves». Es la clase de B-88, dos derivaciones del mismo dato que se
     * separan. Con dos sesiones del mismo id, el diff del §7.2 pierde una porque
     * su `Map` se queda con la última, y la página escribe dos `<li id="ses_…">`
     * repetidos: HTML inválido y dos anclas que llevan al mismo lugar.
     *
     * Va en **los dos niveles**, como el prefijo y por el mismo motivo: no es un
     * formulario incompleto, es un documento ilegible.
     *
     * **El mensaje es el mismo que el del prefijo, a propósito.** Desde la UI no
     * hay forma de producir esto —los cinco ids salen de `crypto.randomUUID()`—,
     * así que se llega editando a mano en la consola o por un bug en una fábrica
     * de ids, que es justo lo que la trampa 2 vigila: misma causa que el prefijo
     * y mismo remedio. «Hay dos filas con el mismo id» no le dice nada a quien
     * carga actividades; «el id debe venir de `nuevaSesionId()`» nombra lo que
     * está roto y de dónde tenía que haber salido.
     */
    const idsRepetidos = (
      filas: readonly { id: string }[],
      campo: readonly (string | number)[],
      mensaje: string,
    ) => {
      const vistos = new Set<string>();
      filas.forEach((fila, i) => {
        // El rechazo cae en la fila **repetida** y no en la lista: es el mismo
        // path que el del prefijo (`sesiones.1.id`), así que el editor de filas
        // lo pinta donde ya sabe pintarlo.
        if (vistos.has(fila.id)) faltaSiempre([...campo, i, 'id'], mensaje);
        else vistos.add(fila.id);
      });
    };

    idsRepetidos(v.sesiones, ['sesiones'], MENSAJES_DE_ID.sesion);
    idsRepetidos(v.imagenes, ['imagenes'], MENSAJES_DE_ID.imagen);
    idsRepetidos(v.modalidades, ['modalidades'], MENSAJES_DE_ID.modalidad);
    idsRepetidos(v.material.items, ['material', 'items'], MENSAJES_DE_ID.material);
    idsRepetidos(v.comisiones, ['comisiones'], MENSAJES_DE_ID.comision);

    // Las dos de la galería que van en los DOS niveles (D-120): harían ilegible
    // el documento, no incompleto.
    if (v.imagenes.length > MAXIMO_IMAGENES) {
      faltaSiempre(['imagenes'], `Hasta ${MAXIMO_IMAGENES} imágenes por actividad`);
    }
    // Exactamente una portada, o ninguna si la lista está vacía. Dos portadas
    // hacen que B-107 emita una imagen distinta según el orden de lectura.
    const portadas = v.imagenes.filter((i) => i.portada).length;
    if (v.imagenes.length > 0 && portadas !== 1) {
      faltaSiempre(['imagenes'], 'Elegí una sola imagen como portada');
    }

    /*
     * B-200 — el cierre de inscripción es opcional y no tenía ninguna guarda de
     * forma: `opcional` acepta cualquier string no vacío. Va en los dos
     * niveles, como las de la galería de arriba: una fecha corrupta haría
     * ilegible el documento (`formADocumento` la convierte con `aTimestamp` sin
     * chequear), no lo dejaría incompleto.
     */
    if (v.inscripcion.cierra && !fechaValida(v.inscripcion.cierra)) {
      faltaSiempre(['inscripcion', 'cierra'], 'Fecha de cierre inválida');
    }

    /*
     * B-114 — **un arancel que no se paga no lleva monto**, y va en los DOS
     * niveles como las de arriba: no es completitud, es una **contradicción**. Un
     * borrador con «Gratis · $8.000» no está incompleto, dice dos cosas que no
     * pueden ser ciertas a la vez, y el día que se publique el número ya está
     * escrito.
     *
     * Va en el schema y no solo en el formulario porque el formulario no es la
     * única puerta: el documento también entra por «Duplicar» y por «Restaurar»
     * del historial. Publicado, sale al `offers` del JSON-LD, o sea a un formato
     * que las máquinas creen.
     *
     * El mensaje dice qué hacer con el número que ya está escrito, no solo que
     * está mal: borrarlo o cambiar el tipo de arancel.
     */
    if (v.arancel.monto != null && !admiteMonto(v.arancel.tipo)) {
      faltaSiempre(
        ['arancel', 'monto'],
        'Un arancel que no se paga no lleva monto: borralo o cambiá el tipo de arancel',
      );
    }

    /*
     * B-181 — **la etiqueta de una opción no puede llevar la dirección de una
     * reunión**, y esta regla vive acá y no con las otras tres suyas por un
     * motivo: las otras tres son de completitud y coherencia, y esta existe para
     * que un dato **no salga**.
     *
     * El argumento es de probabilidad y no de forma: la etiqueta es texto libre
     * como el `tema`, pero su contenido natural es «cómo se cursa este grupo» —el
     * propio ejemplo del campo incluye «Turno virtual»— y el bloque «Otras
     * opciones» del evento invita a describir la modalidad de cada uno. Es el
     * campo del modelo con más chances de recibir el link de la reunión, y su
     * destino incluye el `<h3>` de una página indexada, donde D-139 dice que ese
     * link no va **nunca**, con flag o sin flag.
     *
     * **Corre en `publicado` y en `cancelado`, y eso lo cobró el
     * `auditor-privacidad` como P1** (ver `tienePagina`): la cancelada conserva
     * su página y entra al sitemap, y el camino es corto —publicar, cancelar, y
     * editar la etiqueta para avisar por dónde sigue—. En **borrador** no molesta
     * a propósito: un link pegado a medio escribir no tiene por qué trabar el
     * guardado, y de un borrador no sale nada.
     */
    /*
     * ── Las reglas que corren con `tienePagina` ────────────────────────────
     * O sea en `publicado` y en `cancelado`, y no en borrador. Son las dos que
     * existen para que un dato **no salga**; el criterio con el que se eligieron
     * —y por qué las otras quince del nivel «publicar» se quedaron ahí— está
     * escrito arriba de ese bloque (B-817).
     */
    if (tienePagina(v.estado)) {
      v.comisiones.forEach((o, i) => {
        if (llevaLinkDeReunion(o.etiqueta)) {
          faltaSiempre(['comisiones', i, 'etiqueta'], MENSAJES_DE_PRIVACIDAD.etiquetaConLink);
        }
      });

      /*
       * B-98 — **el motivo de la cancelación no puede llevar la dirección de una
       * reunión**, por el mismo argumento de probabilidad que la etiqueta de
       * arriba: su contenido natural es «qué pasa en su lugar», y «seguimos por
       * Zoom» es una de las respuestas más comunes. Su destino es la primera
       * línea del evento del calendario **público** —la que el recordatorio por
       * mail muestra— y la página indexada: trampa 5, sin flag que lo habilite.
       *
       * Solo se mira el motivo de un encuentro **cancelado**, que es el único que
       * sale (`motivoDeCancelacion` de `@calendario`, y `formADocumento` guarda
       * `null` en el resto). Un motivo que quedó en el formulario de una fila
       * descancelada no sale a ningún lado y no tiene por qué trabar el guardado.
       */
      v.sesiones.forEach((ses, i) => {
        if (ses.cancelada && llevaLinkDeReunion(ses.motivoCancelacion)) {
          faltaSiempre(['sesiones', i, 'motivoCancelacion'], MENSAJES_DE_PRIVACIDAD.motivoConLink);
        }
        /*
         * B-2169 — **el tema tampoco**, y en todos los encuentros: sale a la
         * página, al título y a la descripción del evento público —el
         * saneador de Calendar solo corre sobre la descripción de la actividad,
         * no sobre la línea «Tema: …»—, al texto para redes, al JSON-LD y al
         * título del `.ics` que se baja, que no se actualiza nunca. La regla va acá, en el origen, y no en cada salida: sanear una
         * sola haría que deriven por separado (la clase de B-88).
         */
        if (llevaLinkDeReunion(ses.tema)) {
          faltaSiempre(['sesiones', i, 'tema'], MENSAJES_DE_PRIVACIDAD.temaConLink);
        }
        /*
         * B-2182 — **y la lectura**, por lo mismo y por algo más: lo natural ahí
         * es pegar el link al texto, y un PDF de Drive en la lectura publica lo
         * que `material.items[].publico: false` esconde. Por eso se rechaza
         * cualquier link y no solo el de una reunión (`llevaLinkDeReunion` ya lo
         * hace): el link al texto tiene su lugar en «Material».
         */
        if (llevaLinkDeReunion(ses.lectura)) {
          faltaSiempre(['sesiones', i, 'lectura'], MENSAJES_DE_PRIVACIDAD.lecturaConLink);
        }
      });

      /*
       * B-817 — **el esquema de la URL de una imagen**, mudado desde el nivel
       * «publicar». Es el mismo agujero que la etiqueta de acá arriba, en el
       * campo de al lado y encontrado el mismo día: el bloque de publicar arranca
       * con `if (!publicando(v.estado)) return`, así que un guardado a
       * `cancelado` lo salteaba entero — y la cancelada conserva su página
       * (B-110, §7.3), que pinta **todas** sus imágenes en un `<img src>` desde
       * B-296 y la portada en `og:image` (B-107). El camino es el mismo que costó
       * el P1 de B-181: publicar normal, pasar a `cancelado`, y en esa misma
       * edición pisar la URL con un `data:` o un `javascript:`.
       *
       * `z.string().url()` acepta todo lo que `new URL()` parsee, o sea también
       * `data:` y `javascript:`, así que **la que protege es ésta y no `esUrl`**.
       * Y un `http://` pasa la validación y después lo bloquea el contenido mixto
       * en una página `https`: imagen rota en el sitio, sin que nada avise.
       *
       * La excepción de `localhost` es el emulador de Storage, que sirve por
       * `http://127.0.0.1:9199/…`: sin ella, una imagen propia subida en
       * desarrollo no se puede publicar ni siquiera para probar el flujo, que es
       * justo lo que el §10 pide hacer contra emuladores. Lo que la excepción
       * habilita en producción es una URL a `localhost`, o sea una imagen rota en
       * la propia vista previa del panel — no un `data:` ni un `javascript:`, que
       * siguen bloqueados por este mismo `if`.
       *
       * En **borrador** sigue sin molestar, como antes y por el mismo motivo que
       * la etiqueta: una URL a medio pegar no tiene por qué trabar el guardado, y
       * de un borrador no sale nada.
       */
      v.imagenes.forEach((img, n) => {
        // La URL **vacía** no entra: no es un dato que no puede salir, es un dato
        // que no está, y ya lo rechaza el `.min(1)` de la fila en los dos niveles.
        // Sin esta mitad, una fila a medio cargar en una cancelada juntaría los dos
        // rechazos en el mismo path y el formulario —que los guarda en un mapa por
        // path— mostraría el de acá en vez de «Falta la dirección de la imagen».
        if (img.url && !ESQUEMA_PERMITIDO.test(img.url)) {
          faltaSiempre(['imagenes', String(n), 'url'], MENSAJES_DE_PRIVACIDAD.urlDeImagenSinHttps);
        }
      });
    }
  })
  // ── Nivel «publicar» ──────────────────────────────────────────────
  // Todo lo de acá abajo corre **solo** si el guardado es a `publicado`. Es la
  // completitud del §11: lo que evita que el sitio o el evento salgan a medias.
  //
  // OJO al agregar una regla acá: si existe para que un **dato no salga** y no
  // para que el formulario esté completo, este bloque es el lugar equivocado —
  // una actividad `cancelado` conserva su página (B-110) y se saltea todo esto.
  // Ver `tienePagina`.
  //
  // ── B-817 · el bloque se revisó regla por regla, y se mudó una ─────
  // La pregunta, la del ítem: **¿esta regla existe para que un dato no salga, o
  // para que el formulario esté completo?** El resultado queda escrito acá para
  // que la próxima vez no haya que rehacer la pasada, y porque la clasificación
  // es lo que hace que la regla que se agregue mañana caiga en el lado correcto.
  //
  // - **Se mudó** (arriba, con `tienePagina`): el esquema de `imagenes[].url`.
  //   `javascript:` y `data:` son un **valor que no puede salir**, y la página de
  //   una cancelada los pinta igual en `<img src>` y en `og:image`.
  // - **Se queda `esUrl` sobre esa misma URL**, aunque sea la línea de al lado y
  //   el mismo campo: lo que rechaza es una dirección que no se resuelve —una
  //   imagen rota, no una fuga—. La prueba de que no es ésta la que protege es
  //   que `javascript:alert(1)` la pasa: es una URL válida para `new URL()`.
  // - **Se quedan las quince de campo vacío**: `tipo`, `titulo` corto,
  //   `descripcion`, `organizador.nombre`, `arancel.tipo`, «al menos un
  //   encuentro», «al menos una modalidad», la sede y la plataforma por fila, el
  //   canal y el destino de inscripción, el material sin ítems, el título de cada
  //   ítem y el nombre de cada opción. Un campo vacío **no publica nada**: lo que
  //   sale de menos es la página, y eso ya pasó cuando se publicó. A una
  //   cancelada no hay que pedirle que esté completa — es la mitad del motivo por
  //   el que el nivel corto existe (B-183).
  // - **Se quedan las tres de coherencia** (cuatro rechazos): el ciclo con un solo
  //   encuentro, dos opciones con el mismo nombre, y la integridad referencial
  //   `sesiones ⇄ comisiones` en sus dos sentidos. Hacen la página **confusa**, no
  //   filtran nada. Si alguna vez se decidiera que un borrador tampoco puede
  //   contradecirse, su lugar sería el bloque de arriba **sin** `tienePagina`
  //   (como el monto de B-114); moverlas hoy cambiaría qué borradores se pueden
  //   guardar, que es más de lo que este ítem pide y no es lo que arregla.
  // - **Se queda el slug `-copia`** (trampa 10), que es la que más parece
  //   candidata porque el slug **es** una URL pública. Pero lo que la trampa evita
  //   es que el slug **quede congelado** con `-copia`, y congelarlo es lo que hace
  //   publicar: el campo se bloquea con `estuvoPublicada`. Un `cancelado` que
  //   nunca se publicó no tiene página ni slug congelado, y uno que sí se publicó
  //   ya pasó por esta regla.
  .superRefine((v, ctx) => {
    if (!publicando(v.estado)) return;

    const falta = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });

    if (!v.tipo) falta(['tipo'], 'Elegí el tipo de actividad');
    // El mínimo de 3 es de siempre: un título de dos letras publicado es un
    // error de tipeo con URL propia.
    if (v.titulo.length < 3) falta(['titulo'], 'El título es muy corto para publicar');
    if (v.descripcion.length < 10) falta(['descripcion'], 'Escribí una descripción');
    if (!v.organizador.nombre) falta(['organizador', 'nombre'], 'Falta el organizador');
    if (!v.arancel.tipo) falta(['arancel', 'tipo'], 'Elegí el arancel');
    // El **esquema** de esta misma URL se mira arriba, con `tienePagina` (B-817).
    // Acá queda la otra mitad: que la dirección se pueda resolver. Publicando,
    // una URL que no es ninguna de las dos cosas —`no-es-una-url`— junta los dos
    // rechazos en el mismo path, y está bien que los junte: son dos problemas
    // distintos («esto no es una dirección» y «esta dirección no puede salir») y
    // el formulario los guarda en un mapa por path, así que muestra uno.
    v.imagenes.forEach((img, n) => {
      if (!esUrl(img.url)) falta(['imagenes', String(n), 'url'], 'URL inválida');
    });

    /*
     * ── El texto alternativo de la portada **dejó de ser obligatorio** ─────
     * Lo pidió el dueño el 2026-09-07: «sacame lo de la descripcion obligatoria
     * de la imagen». Revierte el bloqueo que B-301 / D-440 había puesto el
     * 2026-09-03 — el campo **sigue existiendo** y se sigue mostrando en la fila
     * de la portada, lo que se saca es que impida publicar.
     *
     * Lo que decía el `superRefine` que había acá, para que la decisión se lea
     * contra su original: pedía `textoAlternativo` en la portada al publicar,
     * usando `portadaDe` para saber cuál es —«y sí, esto bloquea el publicado de
     * lo que ya está publicado», que era el punto de la decisión del dueño de
     * entonces—.
     *
     * ── Qué se pierde, dicho una vez y sin dramatizar ─────────────────────
     * Sin el campo, la página sigue armando el `alt` con «Imagen de {título}»
     * (D-26), así que **no hay imágenes sin `alt`**: hay un `alt` genérico. Lo
     * que se pierde es lo que el título no dice y el flyer sí —la fecha, el
     * precio, la sede, que en un flyer viajan como texto **dentro** de la
     * imagen—: quien usa un lector de pantalla oye el título y no eso.
     *
     * ── Y por qué el argumento del dueño es bueno ─────────────────────────
     * Es el mismo que DEC-7a (D-125) había escrito y que D-440 aceptó a medias:
     * **un campo obligatorio en un panel de una persona produce «foto»**. Un
     * alternativo escrito de compromiso para poder publicar es peor que el título
     * descriptivo que ya se arma solo, porque suena a descripción y no lo es. Con
     * el campo opcional, el que se escriba va a ser el que alguien quiso escribir.
     *
     * Queda pendiente lo que D-440 ya dejaba pendiente y no cambia con esto: que
     * `detallePublico.ts` proyecte el campo y la plantilla lo use cuando está.
     * Hoy viaja en `toPublic` y no llega a ninguna salida.
     */

    if (v.sesiones.length === 0) falta(['sesiones'], 'Cargá al menos un encuentro');

    // B-224 — sin al menos una modalidad no se sabe si la actividad es
    // presencial ni qué bloques pedirle. Se exige solo al publicar, como los
    // encuentros: un borrador puede estar a medio armar.
    if (v.modalidades.length === 0) falta(['modalidades'], 'Elegí al menos una modalidad');

    /*
     * §11 — la sede se pide en presencial e híbrido, y la plataforma en virtual
     * e híbrido. Desde B-224 es **por fila**: cada forma de cursar tiene su
     * lugar, así que una actividad presencial en una sede y virtual por Meet
     * necesita las dos cosas completas y no una sola.
     *
     * La condición es la misma que decide si el bloque se **muestra**
     * (`filaPideSede` / `filaPideOnline`, las que usa el editor): si se
     * separaran, el schema exigiría un campo que no está en pantalla.
     *
     * El `path` lleva el índice de la fila para que el error caiga al lado del
     * control correcto, como en `sesiones.N.fin`.
     */
    v.modalidades.forEach((m, i) => {
      if (filaPideSede(m.modalidad)) {
        if (!m.sede?.nombre) {
          falta(['modalidades', i, 'sede', 'nombre'], 'Una modalidad presencial necesita sede');
        }
        if (!m.sede?.direccion) {
          falta(['modalidades', i, 'sede', 'direccion'], 'Falta la dirección');
        }
        /*
         * B-950 — la provincia es **completitud** y se exige al publicar, igual
         * que el nombre y la dirección. No es una prolijidad: es el primer nivel
         * de la cascada, así que sin ella la actividad no aparece bajo ningún
         * filtro de lugar del sitio. Una presencial que no se puede encontrar por
         * dónde queda está tan incompleta como una sin dirección.
         *
         * **La subdivisión NO se exige, y es a propósito.** El barrio de una
         * sede de CABA y la ciudad de una de afuera son lo deseable, pero
         * `/opciones/barrio` y `/opciones/ciudad` arrancan vacías y las llena
         * quien carga: exigirlas convertiría cada localidad nueva en un paso
         * obligatorio antes de poder publicar. Con la provincia alcanza para que
         * la actividad exista en la cascada.
         */
        if (!m.sede?.provincia) {
          falta(['modalidades', i, 'sede', 'provincia'], 'Elegí la provincia');
        }
      }
      if (filaPideOnline(m.modalidad) && !m.online?.plataforma) {
        falta(['modalidades', i, 'online', 'plataforma'], 'Elegí la plataforma');
      }
    });

    if (v.inscripcion.requiere && !v.inscripcion.via) {
      falta(['inscripcion', 'via'], '¿Por dónde se inscriben?');
    }
    if (v.inscripcion.requiere && !v.inscripcion.destino) {
      falta(['inscripcion', 'destino'], 'Falta el mail, teléfono, handle o URL de inscripción');
    }

    if (v.material.tiene && v.material.items.length === 0) {
      falta(['material', 'items'], 'Agregá al menos un material o destildá la casilla');
    }
    v.material.items.forEach((item, i) => {
      if (!item.titulo) falta(['material', 'items', i, 'titulo'], 'El material necesita un título');
    });

    // Un ciclo con un solo encuentro casi siempre es un olvido (§2.2).
    if (v.esCiclo && v.sesiones.length < 2) {
      falta(['sesiones'], 'Un ciclo tiene más de un encuentro');
    }

    /*
     * ── B-181 · las opciones para sumarse ──────────────────────────────────
     *
     * Tres reglas, y las tres son de **coherencia entre `opciones` y
     * `sesiones`**, no de completitud de un campo suelto. Por eso van juntas y
     * acá: es el único nivel del schema que ve los dos arrays.
     */

    // 1 · La etiqueta es lo único que se lee de una opción. Sin ella, el título
    //     del evento diría «Club de Saer — » y el desplegable del formulario
    //     mostraría una fila en blanco imposible de elegir a conciencia.
    v.comisiones.forEach((o, i) => {
      if (!o.etiqueta.trim()) {
        falta(['comisiones', i, 'etiqueta'], 'Ponele nombre a la opción («Martes 19 h»)');
      }
    });

    /*
     * 2 · Dos opciones con la misma etiqueta no se pueden distinguir en ninguna
     *     salida: el título del evento, el desplegable del panel y la página
     *     pública muestran el texto, no el id. Y no es un `slugify` (§4.2): esto
     *     no es una taxonomía que se reuse entre actividades —cada club arma sus
     *     horarios—, así que no hay nada que curar ni que deduplicar globalmente.
     *     Se comparan normalizadas para que «Martes 19 h» y «martes 19 h » no
     *     pasen como dos.
     */
    const vistas = new Map<string, number>();
    v.comisiones.forEach((o, i) => {
      const clave = o.etiqueta.trim().toLowerCase();
      if (!clave) return;
      if (vistas.has(clave)) {
        falta(['comisiones', i, 'etiqueta'], 'Ya hay otra opción con este nombre');
      } else {
        vistas.set(clave, i);
      }
    });

    /*
     * 3 · Integridad referencial, **en los dos sentidos**:
     *
     *  - un `comisionId` tiene que existir en `opciones` — si no, el encuentro
     *    queda colgado: el panel no sabe en qué grupo mostrarlo y
     *    `numeroDeEncuentro` lo cuenta contra un conjunto que no es el suyo;
     *  - **si hay opciones, todo encuentro pertenece a una**. Un ciclo mitad con
     *    opciones y mitad sin ellas multiplica dos dimensiones y la lista deja de
     *    ser legible, que es justo lo que el ítem pedía arreglar. Encuentros
     *    comunes a todas las opciones serían una decisión nueva, no un descuido
     *    que el schema deba tolerar.
     *
     * `functions/calendario.js` igual se defiende de las dos cosas y no pierde el
     * evento (`comisionDe` devuelve `null`): esto es el nivel que impide que el
     * documento nazca así, no el que lo aguanta.
     */
    const ids = new Set(v.comisiones.map((o) => o.id));
    v.sesiones.forEach((s, i) => {
      if (s.comisionId && !ids.has(s.comisionId)) {
        falta(['sesiones', i, 'comisionId'], 'Este encuentro apunta a una opción que ya no existe');
      }
      if (ids.size > 0 && !s.comisionId) {
        falta(['sesiones', i, 'comisionId'], 'Elegí de qué opción es este encuentro');
      }
    });

    // Trampa 10 — el slug queda inmutable al publicar, así que una URL
    // `…-copia` publicada por descuido no se arregla nunca más sin perder el
    // SEO de esa página. Se bloquea al publicar, no al guardar borrador: la
    // copia nace como borrador con ese slug a propósito.
    //
    // B-91 — mira el par título+slug y no el slug solo: adivinar la marca desde
    // el texto del slug bloqueaba «Taller de copia», que es un título legítimo.
    // El porqué completo, en `esCopiaSinRevisar`.
    if (esCopiaSinRevisar(v)) {
      falta(['slug'], 'Antes de publicar, cambiá el slug: quedaría fijo con «-copia» en la URL');
    }
  });

export type ActividadFormValues = z.input<typeof actividadFormSchema>;

/** Un rechazo del schema, en la forma en que el formulario lo muestra. */
export interface IssueDeSchema {
  path: readonly (string | number)[];
  message: string;
}

/**
 * Qué le falta a este formulario **para publicar**, sin intentar guardarlo.
 *
 * Es lo que evita que los dos niveles de B-183 se conviertan en una trampa: si
 * el borrador valida con menos, quien carga tiene que poder ver desde el
 * principio lo que le va a faltar al final. Acá es aviso; bloquea recién cuando
 * el estado es `publicado`, y entonces lo devuelve el mismo `safeParse` del
 * guardado.
 */
export const faltaParaPublicar = (form: unknown): IssueDeSchema[] => {
  const r = actividadFormSchema.safeParse(
    typeof form === 'object' && form !== null ? { ...form, estado: 'publicado' } : form,
  );
  return r.success
    ? []
    : r.error.issues.map((i) => ({
        // Desde zod 4 `path` puede traer símbolos; el schema no los usa.
        path: i.path.filter((p): p is string | number => typeof p !== 'symbol'),
        message: i.message,
      }));
};
