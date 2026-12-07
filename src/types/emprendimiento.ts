/**
 * Emprendimientos — `/emprendimientos/{id}`. **B-2229**, el quinto directorio de
 * la Guía: gente que hace cosas para lectores —señaladores, tote bags,
 * ilustración, encuadernación—, el «merch literario».
 *
 * **La colección no lleva `/guia/`.** El documento vive en `/emprendimientos/{id}`
 * y la página se sirve en `/guia/emprendimientos/{slug}`, como las otras cuatro.
 *
 * ── Es el molde de librerías, con dos diferencias ────────────────────────
 * El ciclo de vida entero es el de `src/lib/directorios.ts` (B-834) y los campos
 * son los de una librería (`types/libreria.ts`). Las dos cosas que cambian, las
 * dos decididas por el dueño el 2026-11-30:
 *
 * 1. **`rubros`**, una taxonomía del §4 (`/opciones/rubro-emprendimiento`): «los
 *    tipos de merch que estén normalizados y vamos agregando». **De selección
 *    múltiple** (decisión del dueño, 2026-11-30): quien hace señaladores suele
 *    hacer también stickers. Es el mismo trato que `incluye` de un lugar.
 * 2. **El local es opcional.** Un emprendimiento puede vender solo por Instagram.
 *    `direccion: null` es «no tiene local», y entonces `horarios` y `geo` también
 *    son `null`: un horario o un punto en el mapa colgados de un local que no
 *    existe contradicen al dato de al lado. Lo exigen el schema y la regla.
 *
 * **La geografía se pide igual, tenga local o no**: es «de dónde es» y es lo que
 * lo deja aparecer en el hub de su barrio o su ciudad. Sin local no sale como
 * punto en el mapa (B-2232), pero sí en su barrio.
 *
 * **Las editoriales no van acá** (decisión del dueño, 2026-11-30).
 *
 * Nombres en español, como el resto del modelo (§14).
 */
import { SLUG_CABA } from '@/lib/geografia.mjs';
import type { Imagen, TimestampLike } from '@/types/actividad';
import type { EstadoDirectorio } from '@/lib/directorios';

/**
 * Por dónde escribirle a **quien cargó la ficha**. Mismo vocabulario que el de
 * una librería.
 *
 * **Ojo con la homonimia:** un emprendimiento tiene **dos clases de contacto en
 * el mismo documento** y no tienen el mismo destino. `instagram` / `whatsapp` /
 * `web` / `mail` son **públicos y ése es el punto**; esto es
 * `contactoDeQuienCargo`, que es **interno** como `difusion` (§5.1) y no sale a
 * ninguna salida pública.
 */
export const VIAS_CONTACTO_EMPRENDIMIENTO = ['mail', 'whatsapp', 'instagram'] as const;
export type ViaContactoEmprendimiento = (typeof VIAS_CONTACTO_EMPRENDIMIENTO)[number];

/** De dónde entró la ficha. Un admin también la puede cargar a mano. */
export const ORIGENES_EMPRENDIMIENTO = ['formulario-publico', 'panel'] as const;
export type OrigenEmprendimiento = (typeof ORIGENES_EMPRENDIMIENTO)[number];

/** La ciudad por defecto del formulario, **como slug** — igual que en librerías (B-967). */
export const CIUDAD_POR_DEFECTO = SLUG_CABA;
/** La provincia por defecto, del mismo lado que la ciudad. */
export const PROVINCIA_POR_DEFECTO = SLUG_CABA;

/*
 * ── Los topes ─────────────────────────────────────────────────────────────
 *
 * **Cada uno está dicho en tres lugares y tiene que ser el mismo número**: acá,
 * en `src/lib/emprendimiento-schema.ts` y en `firestore.rules`. Del otro lado
 * del formulario público hay un anónimo, así que el tope de la **regla** es el
 * único que no se puede saltear. Lo ata `tests/emprendimientos.test.ts`, que lee
 * las reglas y compara.
 */

/** El nombre del emprendimiento, que es de dónde sale el slug. */
export const MIN_NOMBRE_EMPRENDIMIENTO = 2;
export const TOPE_NOMBRE_EMPRENDIMIENTO = 80;
/** «Qué hace, qué lo hace distinto». Opcional. */
export const TOPE_DESCRIPCION_EMPRENDIMIENTO = 1000;
/**
 * **El horario del local, texto libre** — la misma decisión que B-982 le dio a
 * las otras fichas, y la misma consecuencia: **no se emite en el JSON-LD**,
 * porque `schema.org/openingHours` quiere un formato fijo y un texto libre no
 * valida. Solo existe si hay local.
 */
export const TOPE_HORARIOS_EMPRENDIMIENTO = 200;
/** La dirección del local, texto libre: «Thames 1762». */
export const MIN_DIRECCION_EMPRENDIMIENTO = 4;
export const TOPE_DIRECCION_EMPRENDIMIENTO = 160;
/** La dirección web de la ficha. Más largo que el nombre, por el desempate. */
export const TOPE_SLUG_EMPRENDIMIENTO = 120;
/** Slugs de taxonomía: `/opciones/barrio`, `/opciones/provincia`, `/opciones/ciudad`. */
export const TOPE_BARRIO_EMPRENDIMIENTO = 80;
export const TOPE_PROVINCIA_EMPRENDIMIENTO = 80;
export const TOPE_CIUDAD_EMPRENDIMIENTO = 80;
/** Cuántos rubros entran. La regla acota la lista, no cada elemento (B-842). */
export const MAX_RUBROS_EMPRENDIMIENTO = 8;
/**
 * «Otro», el texto libre que acompaña a `rubros` — lo que no está en la lista.
 * Mismo patrón y mismo tope que el `incluyeOtro` de un lugar.
 */
export const TOPE_RUBROS_OTRO_EMPRENDIMIENTO = 200;
/** El handle de Instagram, **sin la arroba**. El largo real de un handle. */
export const TOPE_INSTAGRAM_EMPRENDIMIENTO = 30;
/** El WhatsApp, **solo dígitos y con código de país**: `5491122223333`. */
export const MIN_WHATSAPP_EMPRENDIMIENTO = 8;
export const TOPE_WHATSAPP_EMPRENDIMIENTO = 15;
/** La web o la tienda online. */
export const TOPE_WEB_EMPRENDIMIENTO = 500;
export const TOPE_MAIL_EMPRENDIMIENTO = 200;
/** El valor del contacto interno: un mail, un teléfono o un handle. */
export const MIN_CONTACTO_EMPRENDIMIENTO = 3;
export const TOPE_CONTACTO_EMPRENDIMIENTO = 200;
/** Por qué se descartó, que escribe un admin y no sale nunca. */
export const TOPE_MOTIVO_EMPRENDIMIENTO = 500;
/** El piso de un mail: `a@b.c` ya son cinco. */
export const MIN_MAIL_EMPRENDIMIENTO = 3;
/** El `searchText` normalizado (§6). Lo deriva el armado; ningún humano lo escribe. */
export const TOPE_SEARCH_TEXT_EMPRENDIMIENTO = 2000;
/**
 * Cuántas imágenes entran: **una, el logo** (B-2259). Vive en `src/lib/imagenes.ts`
 * al lado del techo de una actividad, y la regla de Firestore dice el mismo número.
 */
export { MAXIMO_IMAGENES_EMPRENDIMIENTO as MAX_IMAGENES_EMPRENDIMIENTO } from '@/lib/imagenes';

/**
 * Un emprendimiento del directorio.
 *
 * El ciclo de vida (`estado`, `origen`, `revision`, `creadoEn`, `searchText`) es
 * el de `CAMPOS_DE_MAQUINA_FICHA` de `src/lib/directorios.ts`: **no lo tipea
 * nadie**, y el `estado` inicial lo fuerza `firestore.rules`, no el cliente.
 */
export interface Emprendimiento {
  nombre: string;
  /**
   * Único e **inmutable después de publicar** — trampa 10. La mitad que lo
   * congela del lado del panel es `slugBloqueado` (`lib/directorios.ts`); la que
   * lo congela de verdad está en `firestore.rules`.
   */
  slug: string;
  descripcion: string | null;
  /** Reusa `Imagen` de `types/actividad.ts` — D-125. Exactamente una `portada`. */
  imagenes: Imagen[];
  /**
   * Slugs de `/opciones/rubro-emprendimiento` — señaladores, ilustración,
   * encuadernación, tote bags… **Varios**: es de selección múltiple.
   *
   * **Puede ir vacío**, por lo mismo que el `tipo` de una biblioteca: exigirlo
   * dejaría inguardable la ficha que llega de afuera con lo que la persona sabía.
   */
  rubros: string[];
  /**
   * «Otro»: lo que hace y no está en la lista, en texto libre, o `null`. Pedido
   * del dueño: «una o varias opciones de la lista + otro». Se publica pegado a
   * los rubros; no es un chip de filtro. El admin lo puede pasar a la lista
   * agregándolo como rubro desde el panel.
   */
  rubrosOtro: string | null;
  /** La dirección del local, o **`null` si no tiene local** (vende online). */
  direccion: string | null;
  /** Texto libre, o `null`. **Siempre `null` sin local.** */
  horarios: string | null;
  /** Slug de `/opciones/provincia` — el mismo vocabulario que una actividad. */
  provincia: string;
  /** Slug de `/opciones/barrio`. **Se pide solo en CABA**, igual que en una sede. */
  barrio: string;
  /** Slug de `/opciones/ciudad`. */
  ciudad: string;
  /** Opcional, lo pone el admin. **Siempre `null` sin local.** */
  geo: { lat: number; lng: number } | null;

  // ── los cuatro contactos PÚBLICOS, y ése es el punto ─────────────────────
  /** Handle sin `@`. */
  instagram: string | null;
  /**
   * ⚠️ **Se publica.** El §5.1 del `CLAUDE.md` advierte que un WhatsApp personal
   * publicado queda expuesto a bots. Un emprendimiento suele ser una persona, así
   * que el formulario público lo dice arriba del input y con esas palabras:
   * «este número se publica en el sitio».
   */
  whatsapp: string | null;
  /** La web o la tienda online. */
  web: string | null;
  mail: string | null;

  // ── interno, no sale nunca ───────────────────────────────────────────────
  /**
   * Cómo repreguntarle a **quien cargó la ficha**. Interno como `difusion`
   * (§5.1), con su fila en `docs/07-seguridad.md` y su centinela en el barrido
   * de **esta** colección (`tests/emprendimiento-publico.test.ts`, con el
   * fixture `tests/fixtures/centinelas-emprendimiento.ts`).
   */
  contactoDeQuienCargo: { via: ViaContactoEmprendimiento; valor: string } | null;
  /**
   * **El logo que mandaron con el formulario público**, todavía sin usar — pedido
   * del dueño del 2026-11-30. Interno: vive en `propuestas/`, que solo lee un
   * admin, y la proyección no lo lleva.
   *
   * Sube por la misma callable que el flyer de `/proponer`
   * (`subirFlyerDePropuesta`, App Check + saneado en el servidor), y desde el
   * panel se pasa a la ficha —solo al abrirla si no tiene imagen, o con «Usar como logo» (B-2259)—, y eso lo vuelve `null`. El
   * objeto que nadie nombra lo borra el barrido de `retencion-flyers` — y una
   * ficha que lo nombra lo protege (`fichasQueNombran`).
   *
   * Opcional en el tipo porque las fichas anteriores y las del panel no lo traen.
   */
  logoPropuesto?: { storagePath: string } | null;

  // ── el ciclo de vida, que es el de `lib/directorios.ts` ──────────────────
  /** Lo fuerza la regla en `'pendiente'` al crearse. */
  estado: EstadoDirectorio;
  origen: OrigenEmprendimiento;
  /** Normalizado con `normalize` (§6). Lo deriva `formAEmprendimiento`. */
  searchText: string;
  /** `request.time`: el cliente no puede antedatar su ficha. */
  creadoEn: TimestampLike;
  /** Quién lo revisó y por qué lo descartó, si lo descartó. Interno. */
  revision: {
    porUid: string | null;
    en: TimestampLike | null;
    motivo: string | null;
  };
  /**
   * ¿Estuvo publicado **alguna vez**? — la marca que cierra la puerta de atrás
   * de la trampa 10. Ausente ⇒ se contesta con el estado actual. La escribe el
   * servidor (`functions/directorios-trigger.js`) y nunca la apaga.
   */
  publicadaAlgunaVez?: boolean;
}

export interface EmprendimientoConId extends Emprendimiento {
  id: string;
}

/**
 * Lo que se llena en el formulario — el mismo formulario con dos
 * configuraciones (panel y público), no dos formularios.
 *
 * Todo string y nada `null`: un `<input>` no tiene `null`. `formAEmprendimiento`
 * traduce el `''` a `null` al armar el documento.
 */
export interface EmprendimientoForm {
  nombre: string;
  /** `''` ⇒ lo deriva `slugDeFicha(nombre)` al armar el documento. */
  slug: string;
  descripcion: string;
  imagenes: Imagen[];
  rubros: string[];
  rubrosOtro: string;
  /**
   * ¿Tiene local a la calle? `false` ⇒ `direccion`, `horarios` y `geo` se
   * guardan en `null` aunque el formulario tenga algo tipeado de antes.
   */
  tieneLocal: boolean;
  direccion: string;
  horarios: string;
  provincia: string;
  barrio: string;
  ciudad: string;
  /** Los dos `''` ⇒ `geo: null`. Se tipean como texto porque salen de un input. */
  geo: { lat: string; lng: string };
  instagram: string;
  whatsapp: string;
  web: string;
  mail: string;
  contactoDeQuienCargo: { via: ViaContactoEmprendimiento; valor: string };
}

/**
 * **Adónde escribe un emprendimiento que ya está en la guía** — pedido del dueño
 * (2026-11-30): «Dudas, modificaciones o si querés agregar más info y/o
 * productos, envianos un mail a agendaleh@gmail.com, asunto: emprendedores».
 * Lo muestran `/guia/emprendimientos/sumar` y el «gracias» del formulario.
 */
export const MAIL_EMPRENDEDORES = 'agendaleh@gmail.com';
export const ASUNTO_EMPRENDEDORES = 'Emprendedores';
export const MAIL_EMPRENDEDORES_HREF = `mailto:${MAIL_EMPRENDEDORES}?subject=${encodeURIComponent(ASUNTO_EMPRENDEDORES)}`;
