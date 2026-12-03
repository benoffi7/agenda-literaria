/**
 * **Los lugares del sitio donde puede salir un banner** — B-2231, D-1279.
 *
 * Es un catálogo **en código** y no una colección de Firestore, a propósito: un
 * lugar nuevo es un cambio de marcado (alguien tiene que poner la ranura en la
 * página), así que no hay nada que se pueda dar de alta desde el panel sin
 * commitear. Y tenerlo acá es lo que deja que un test decida, sobre el fuente,
 * **dónde no puede haber publicidad**: la Guía, el detalle de una actividad, los
 * formularios, `/apoyar` y el panel (`tests/publicidad-slots.test.ts`).
 *
 * ── Por qué esas exclusiones ──────────────────────────────────────────────
 * La regla del dueño es «nunca en un lugar donde compita con quien está
 * publicitado»: la publicidad de una librería no puede salir en la ficha de otra,
 * y una actividad puede organizarla o alojarla una librería. Los formularios y
 * `/apoyar` quedan afuera porque ahí la persona está haciendo algo para el sitio,
 * y el panel porque no lo ve el público.
 *
 * ── `activo` ──────────────────────────────────────────────────────────────
 * Los declarados con `activo: false` existen para que el panel los muestre como
 * «próximamente» y no se ofrezcan al cargar una creatividad: la ranura todavía no
 * está en esa página, y vender un lugar que no se dibuja es cobrar por nada.
 *
 * Este módulo es puro y no toca Firestore: lo importan el panel, el build y el
 * script del navegador.
 */

import { PREFIJO_ACTIVIDAD } from '@/lib/rutasPublicas';

export const IDS_DE_SLOT = [
  'home-listado',
  'hub-barrio',
  'hub-ciudad',
  'hub-tipo',
  'hub-gratis',
  'hub-online',
  'efemerides',
  'guia-portada',
  'leer-cerca',
] as const;

export type IdDeSlot = (typeof IDS_DE_SLOT)[number];

/** Por qué eje se puede recortar un slot. `null`: sale igual en toda la página. */
export type EjeDeSegmento = 'barrio' | 'ciudad' | null;

export interface Slot {
  id: IdDeSlot;
  /** Cómo lo nombra el panel. */
  nombre: string;
  /** Qué ve quien lo compra: dónde aparece y cuándo. */
  descripcion: string;
  /**
   * Las rutas públicas donde se dibuja, con `*` para un segmento de la URL. Es lo
   * que el test compara contra `RUTAS_SIN_PUBLICIDAD`.
   */
  rutas: readonly string[];
  segmento: EjeDeSegmento;
  /** `false`: declarado para después, todavía sin ranura en la página. */
  activo: boolean;
  /**
   * Qué pasa cuando no hay ningún banner vigente: la pieza propia «¿Tu espacio
   * acá?» o nada (el lugar colapsa).
   */
  vacio: 'propio' | 'colapsa';
  /**
   * `/leer-cerca` muestra las fichas de la Guía en un mapa: un anunciante que
   * tiene ficha competiría con las de al lado. El panel no deja combinarlos.
   */
  soloSinFichaEnLaGuia?: boolean;
}

export const SLOTS: readonly Slot[] = [
  {
    id: 'home-listado',
    nombre: 'Home, en el listado',
    descripcion:
      'Intercalado en el listado de la home, después de la sexta actividad. Si el resultado ' +
      'tiene menos de seis, no aparece.',
    rutas: ['/'],
    segmento: null,
    activo: true,
    vacio: 'propio',
  },
  {
    id: 'hub-barrio',
    nombre: 'Página de un barrio',
    descripcion:
      'En /barrio/…, después del listado. Se puede elegir en qué barrios; sin elegir, sale en ' +
      'todos.',
    rutas: ['/barrio/*'],
    segmento: 'barrio',
    activo: true,
    vacio: 'colapsa',
  },
  {
    id: 'hub-ciudad',
    nombre: 'Página de una ciudad',
    descripcion:
      'En /ciudad/…, después del listado. Se puede elegir en qué ciudades; sin elegir, sale en ' +
      'todas.',
    rutas: ['/ciudad/*'],
    segmento: 'ciudad',
    activo: true,
    vacio: 'colapsa',
  },
  {
    id: 'hub-tipo',
    nombre: 'Página de un tipo de actividad',
    descripcion: 'En /tipo/… (talleres, clubes de lectura…). Próximamente.',
    rutas: ['/tipo/*'],
    segmento: null,
    activo: false,
    vacio: 'colapsa',
  },
  {
    id: 'hub-gratis',
    nombre: 'Página de lo gratis',
    descripcion: 'En /gratis. Próximamente.',
    rutas: ['/gratis'],
    segmento: null,
    activo: false,
    vacio: 'colapsa',
  },
  {
    id: 'hub-online',
    nombre: 'Página de lo online',
    descripcion: 'En /online. Próximamente.',
    rutas: ['/online'],
    segmento: null,
    activo: false,
    vacio: 'colapsa',
  },
  {
    id: 'efemerides',
    nombre: 'Efemérides',
    descripcion: 'En /efemerides y en la página de cada efeméride. Próximamente.',
    rutas: ['/efemerides', '/efemerides/*'],
    segmento: null,
    activo: false,
    vacio: 'colapsa',
  },
  {
    id: 'guia-portada',
    nombre: 'Portada de Espacios',
    descripcion: 'En la portada de /guia, nunca en los directorios. Próximamente.',
    rutas: ['/guia'],
    segmento: null,
    activo: false,
    vacio: 'colapsa',
  },
  {
    id: 'leer-cerca',
    nombre: 'Leer cerca (el mapa)',
    descripcion:
      'En /leer-cerca. Solo para anunciantes que no tienen ficha en Espacios. Próximamente.',
    rutas: ['/leer-cerca'],
    segmento: null,
    activo: false,
    vacio: 'colapsa',
    soloSinFichaEnLaGuia: true,
  },
];

/**
 * Las rutas donde **nunca** sale un banner, como prefijos. Una ruta de slot que
 * empiece con cualquiera de éstas (o sea igual) es un error del catálogo.
 *
 * `/guia` está dos veces a propósito: la portada (`/guia` a secas) sí puede
 * llevar un slot, y lo que se prohíbe son los directorios y sus fichas
 * (`/guia/…`).
 */
export const RUTAS_SIN_PUBLICIDAD: readonly string[] = [
  '/guia/',
  `${PREFIJO_ACTIVIDAD}/`,
  '/sumar',
  '/proponer',
  '/apoyar',
  '/admin',
  '/organiza',
  '/contacto',
  '/suscribirse',
];

export const slotPorId = (id: string): Slot | undefined => SLOTS.find((s) => s.id === id);

export const SLOTS_ACTIVOS: readonly Slot[] = SLOTS.filter((s) => s.activo);

export const esIdDeSlot = (x: unknown): x is IdDeSlot =>
  typeof x === 'string' && (IDS_DE_SLOT as readonly string[]).includes(x);

/** ¿La ruta de un slot cae en una zona sin publicidad? */
export const rutaProhibida = (ruta: string): boolean =>
  RUTAS_SIN_PUBLICIDAD.some((p) =>
    p.endsWith('/') ? ruta.startsWith(p) : ruta === p || ruta.startsWith(`${p}/`),
  );

/**
 * La fila de la home después de la cual entra el banner. Con menos filas en el
 * resultado no aparece: un banner al final de una lista de tres se lee como la
 * cuarta actividad.
 */
export const FILA_DEL_BANNER_EN_LA_HOME = 6;
