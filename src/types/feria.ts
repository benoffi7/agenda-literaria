/**
 * Ferias de libros — `/ferias/{id}`. **B-2230**, el sexto directorio de la
 * Guía: los **paseos de libros permanentes** de una plaza o un parque —Plaza
 * Italia (la «Plazoleta Santa Fe»), Parque Rivadavia, Parque Centenario—, con
 * sus puestos fijos.
 *
 * **No es un evento con fecha.** La Feria del Libro es eventual y se carga como
 * actividad; esto es un lugar con días y horarios, como una librería.
 *
 * ── Lo que cambia respecto de los otros cinco directorios ────────────────
 * 1. **La carga el equipo, y solo el equipo** (decidido con el dueño el
 *    2026-11-30). No hay `/guia/ferias/sumar`, ni bandeja de propuestas, ni
 *    `create` anónimo en la regla: `origen` es siempre `'panel'` y no hay
 *    `contactoDeQuienCargo`. Nace publicada o sin publicar, que es lo que hace
 *    de borrador (B-983).
 * 2. **El horario tiene dos temporadas**, otoño-invierno y primavera-verano. El
 *    sitio muestra el que corresponde a la fecha (`temporadaVigente`, en hora
 *    argentina — trampa 1).
 * 3. **Los puestos van embebidos**, como las sesiones de una actividad (§2.2):
 *    son de esa feria y se editan con ella. Cada uno con su `id` `pst_<uuid>`
 *    generado al crear la fila, **nunca por índice** (trampa 2).
 *
 * **Una plaza es espacio público**: su punto en el mapa sale siempre (B-2232).
 *
 * Nombres en español, como el resto del modelo (§14).
 */
import { SLUG_CABA } from '@/lib/geografia.mjs';
import type { Imagen, TimestampLike } from '@/types/actividad';
import type { EstadoDirectorio } from '@/lib/directorios';

/** De dónde entró la ficha: **solo el panel** (no hay formulario público). */
export const ORIGENES_FERIA = ['panel'] as const;
export type OrigenFeria = (typeof ORIGENES_FERIA)[number];

/** La ciudad y la provincia por defecto del formulario, como slug: las ocho del GCBA son CABA. */
export const CIUDAD_POR_DEFECTO = SLUG_CABA;
export const PROVINCIA_POR_DEFECTO = SLUG_CABA;

/**
 * Las dos temporadas del horario. El orden es el del año a partir de marzo.
 *
 * **Otoño-invierno va del 21 de marzo al 20 de septiembre** y primavera-verano
 * el resto (D-1295): son las fechas de los equinoccios que usa la Ciudad.
 */
export const TEMPORADAS_FERIA = ['otonoInvierno', 'primaveraVerano'] as const;
export type TemporadaFeria = (typeof TEMPORADAS_FERIA)[number];

/** Los directorios a los que se puede enlazar un puesto: los que venden. */
export const DIRECTORIOS_DE_PUESTO = ['librerias', 'emprendimientos'] as const;
export type DirectorioDePuesto = (typeof DIRECTORIOS_DE_PUESTO)[number];

/*
 * ── Los topes ─────────────────────────────────────────────────────────────
 *
 * Los de la feria se dicen en tres lugares y tienen que ser el mismo número:
 * acá, en `src/lib/feria-schema.ts` y en `firestore.rules`. Lo ata
 * `tests/ferias.test.ts`, que lee las reglas y compara.
 *
 * **Los de cada puesto no están en la regla**, y es a propósito: las reglas no
 * iteran listas (B-842). La regla acota **cuántos** puestos hay; cada elemento
 * lo valida el schema al guardar y lo vuelve a filtrar la proyección pública
 * (`feriaPublica.ts`), que descarta el puesto que no tenga la forma.
 */
export const MIN_NOMBRE_FERIA = 2;
export const TOPE_NOMBRE_FERIA = 80;
export const TOPE_DESCRIPCION_FERIA = 1000;
/** La ubicación, texto libre: «Av. Santa Fe entre Uriarte y Thames». */
export const MIN_DIRECCION_FERIA = 4;
export const TOPE_DIRECCION_FERIA = 160;
export const TOPE_SLUG_FERIA = 120;
export const TOPE_BARRIO_FERIA = 80;
export const TOPE_PROVINCIA_FERIA = 80;
export const TOPE_CIUDAD_FERIA = 80;
/** Los días que abre, texto libre: «Todos los días», «De lunes a sábado». */
export const TOPE_DIAS_FERIA = 120;
/** El horario de cada temporada, texto libre: «De 10 a 18». */
export const TOPE_HORARIO_FERIA = 120;
/**
 * Cuántos puestos entran. Parque Rivadavia, el más grande, anda por los
 * cincuenta: cien deja margen sin que el documento se acerque al megabyte.
 */
export const MAX_PUESTOS_FERIA = 100;
export const TOPE_MOTIVO_FERIA = 500;
export const TOPE_SEARCH_TEXT_FERIA = 4000;
export { MAXIMO_IMAGENES as MAX_IMAGENES_FERIA } from '@/lib/imagenes';

/** Los del puesto: los aplican el schema y la proyección, no la regla (ver arriba). */
export const TOPE_NOMBRE_PUESTO = 80;
export const TOPE_HORARIO_PUESTO = 120;
export const TOPE_ATIENDE_PUESTO = 80;
export const TOPE_INSTAGRAM_PUESTO = 30;
export const MIN_WHATSAPP_PUESTO = 8;
export const TOPE_WHATSAPP_PUESTO = 15;

/**
 * Un puesto de la feria.
 *
 * **Quién atiende y el WhatsApp son datos de una persona**, y los carga el
 * equipo, no ella (B-2230). Por eso:
 * - `atiende` **sale público**, como el nombre de un tallerista: es su rol en la
 *   feria. El sitio lo dice como «Atiende: …».
 * - `whatsapp` **no sale** salvo que `whatsappPublico` esté en `true` —una
 *   casilla, apagada por defecto, que dice «es del puesto y se puede
 *   publicar»—, y entonces sale como link `wa.me` y nunca como número suelto
 *   (§5.1).
 */
export interface Puesto {
  /** `pst_<uuid>` — generado en el cliente al crear la fila, NUNCA por índice (trampa 2). */
  id: string;
  nombre: string;
  /** Handle sin `@`. */
  instagram: string | null;
  /** Texto libre, o `null`: «Sábados y domingos». */
  horario: string | null;
  /** El nombre de quien atiende el puesto, o `null`. **Público.** */
  atiende: string | null;
  /** Solo dígitos, con código de país. **Interno salvo `whatsappPublico`.** */
  whatsapp: string | null;
  /** ¿El WhatsApp es del puesto y se puede publicar? Apagado por defecto. */
  whatsappPublico: boolean;
  /**
   * El puesto **es** una librería o un emprendimiento de la Guía: se enlaza a
   * su ficha en vez de repetir los datos. Se guarda el **slug**, que se congela
   * al publicar (trampa 10); el build lo enlaza solo si esa ficha está
   * publicada, igual que `ofrecidaPor` de una suscripción.
   */
  ficha: { directorio: DirectorioDePuesto; slug: string } | null;
}

/** El horario de las dos temporadas; cada uno puede faltar. */
export type HorarioDeFeria = Record<TemporadaFeria, string | null>;

/**
 * Una feria de libros.
 *
 * El ciclo de vida (`estado`, `origen`, `revision`, `creadoEn`, `searchText`)
 * es el de `CAMPOS_DE_MAQUINA_FICHA` de `src/lib/directorios.ts`.
 */
export interface Feria {
  nombre: string;
  /** Único e **inmutable después de publicar** — trampa 10. */
  slug: string;
  descripcion: string | null;
  /** Reusa `Imagen` — D-125. Exactamente una `portada` si hay alguna. */
  imagenes: Imagen[];
  /** La ubicación en la plaza o el parque: «Av. Santa Fe entre Uriarte y Thames». */
  direccion: string;
  provincia: string;
  /** Slug de `/opciones/barrio`. Se pide solo en CABA (D-710). */
  barrio: string;
  ciudad: string;
  /** El punto en el mapa. Una plaza es espacio público: sale siempre. */
  geo: { lat: number; lng: number } | null;
  /** Los días que abre, texto libre. */
  dias: string | null;
  /** El horario de cada temporada. */
  horario: HorarioDeFeria;
  /** Los puestos, embebidos como las sesiones de una actividad (§2.2). */
  puestos: Puesto[];

  // ── el ciclo de vida, que es el de `lib/directorios.ts` ──────────────────
  estado: EstadoDirectorio;
  origen: OrigenFeria;
  /** Normalizado con `normalize` (§6). Lo deriva `formAFeria`. */
  searchText: string;
  creadoEn: TimestampLike;
  revision: {
    porUid: string | null;
    en: TimestampLike | null;
    motivo: string | null;
  };
  /** ¿Estuvo publicada alguna vez? La escribe `functions/directorios-trigger.js`. */
  publicadaAlgunaVez?: boolean;
}

export interface FeriaConId extends Feria {
  id: string;
}

/** Un puesto en el formulario: todo string, sin `null`. */
export interface PuestoForm {
  id: string;
  nombre: string;
  instagram: string;
  horario: string;
  atiende: string;
  whatsapp: string;
  whatsappPublico: boolean;
  /** `''` es «no está en la Guía». Si no, `'<directorio>:<slug>'`. */
  ficha: string;
}

/** Lo que se llena en el formulario del panel. */
export interface FeriaForm {
  nombre: string;
  slug: string;
  descripcion: string;
  imagenes: Imagen[];
  direccion: string;
  provincia: string;
  barrio: string;
  ciudad: string;
  geo: { lat: string; lng: string };
  dias: string;
  horario: Record<TemporadaFeria, string>;
  puestos: PuestoForm[];
}
