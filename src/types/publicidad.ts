/**
 * **La publicidad del sitio: anunciantes, campañas y sus banners** — B-2231,
 * D-1279.
 *
 * Tres colecciones, las tres **solo del admin** (reglas `esAdmin()`; el
 * publicador no ve ni la pantalla):
 *
 * | Colección | Qué guarda |
 * |---|---|
 * | `/anunciantes/{id}` | quién compra o canjea: nombre, rubro, contacto interno |
 * | `/campanas/{id}` | el acuerdo —modalidad, valor, estado— con sus banners embebidos |
 * | `/publicidadMetricas/{AAAA-MM-DD}_{bannerId}` | impresiones y clics por día; la escribe solo la Function |
 *
 * **Las creatividades van embebidas en la campaña** por lo mismo que las
 * sesiones en una actividad (§2.2): son de esa campaña, se editan con ella, y
 * pausar la campaña entera tiene que ser una sola escritura. Cada una tiene su
 * `id` generado en el cliente (`ban_<uuid>`, trampa 2): es la clave de sus
 * métricas, así que un id por índice mezclaría los números de dos banners al
 * borrar uno.
 *
 * **Nada de esto sale al sitio tal cual.** El build proyecta `/vidriera.json`
 * por whitelist (`lib/publicidad/vidrieraPublica.ts`): ni el anunciante, ni el
 * valor, ni la modalidad, ni el contacto, ni `storagePath`, ni uids.
 */
import { IDS_DE_DIRECTORIO, type IdDirectorio } from '@/lib/directorios';
import type { IdDeSlot } from '@/lib/publicidad/slots';

/** Un `Timestamp` de Firestore o un `Date`: el panel lee uno y escribe el otro. */
export type Instante = Date | { toDate(): Date };

export const MODALIDADES_DE_CAMPANA = ['venta', 'canje', 'cortesia'] as const;
export type ModalidadDeCampana = (typeof MODALIDADES_DE_CAMPANA)[number];

/**
 * El ciclo de una campaña. **Solo `activa` sale al aire**; `reservada` ocupa
 * lugar en la grilla de ocupación pero todavía no se dibuja.
 */
export const ESTADOS_DE_CAMPANA = [
  'propuesta',
  'reservada',
  'activa',
  'pausada',
  'terminada',
  'cancelada',
] as const;
export type EstadoDeCampana = (typeof ESTADOS_DE_CAMPANA)[number];

/**
 * Las colecciones de la Guía a las que un anunciante puede estar atado: todas
 * las del registro de directorios (B-2241), y no una lista escrita a mano.
 */
export const COLECCIONES_DE_FICHA: readonly IdDirectorio[] = IDS_DE_DIRECTORIO;
export type ColeccionDeFicha = IdDirectorio;

export interface FichaDeGuia {
  coleccion: ColeccionDeFicha;
  id: string;
}

export interface Anunciante {
  nombre: string;
  rubro: string;
  /** Mail, teléfono o lo que sirva para hablarle. **Interno**: nunca sale. */
  contacto: string;
  notas: string;
  /**
   * La ficha que tiene en Espacios, si tiene. Es lo que decide si puede salir en
   * `/leer-cerca` (`soloSinFichaEnLaGuia`): ahí competiría con las fichas vecinas.
   */
  fichaGuia: FichaDeGuia | null;
  createdAt: Instante;
  updatedAt: Instante;
  createdBy: string;
  updatedBy: string;
}

export type AnuncianteConId = Anunciante & { id: string };

/** Una de las dos piezas de un banner. */
export interface PiezaDeBanner {
  url: string;
  storagePath: string;
  ancho: number;
  alto: number;
}

/** El recorte por barrio o ciudad, en slugs. Vacío: sale en todos. */
export interface SegmentoDeBanner {
  barrio: string[];
  ciudad: string[];
}

export interface Creatividad {
  /** `ban_<uuid>`, del cliente, nunca por índice (trampa 2). */
  id: string;
  slots: IdDeSlot[];
  segmento: SegmentoDeBanner;
  /** El comienzo del primer día, en hora argentina (trampa 1). */
  desde: Instante;
  /** El final del último día (23:59:59.999), en hora argentina. */
  hasta: Instante;
  /** 1 a 10: cuántas veces más que otro sale en la rotación. */
  peso: number;
  pausada: boolean;
  /** La apaisada, `MEDIDA_ANCHA` (4:1). */
  ancha: PiezaDeBanner | null;
  /** La compacta, `MEDIDA_COMPACTA` (4:3). */
  compacta: PiezaDeBanner | null;
  /** A dónde lleva. Solo `https:`. */
  link: string;
  /** Qué se lee en la imagen. Obligatorio. */
  alt: string;
  /** `true`: al link se le suma la UTM del sitio (`conUtm`). */
  utm: boolean;
}

export interface ValorDeCampana {
  /** Lo que se cobra, en ARS, en una venta. */
  montoArs: number | null;
  /** Lo que vale lo canjeado, en ARS, como referencia. */
  referenciaArs: number | null;
  /** Qué da el anunciante a cambio en un canje (un descuento, un espacio…). */
  contraprestacion: string;
  /** Si lo acordado ya se cumplió (se cobró, se recibió el canje). */
  cumplida: boolean;
}

export interface Campana {
  nombre: string;
  /**
   * El nombre en slug, para `utm_campaign`. Se acuña al crearla y no cambia
   * aunque se renombre la campaña: las visitas ya medidas con el viejo quedarían
   * partidas en dos en la analítica del anunciante.
   */
  slug: string;
  anuncianteId: string;
  modalidad: ModalidadDeCampana;
  valor: ValorDeCampana;
  estado: EstadoDeCampana;
  notas: string;
  creatividades: Creatividad[];
  createdAt: Instante;
  updatedAt: Instante;
  createdBy: string;
  updatedBy: string;
}

export type CampanaConId = Campana & { id: string };

// ── Los formularios ────────────────────────────────────────────────────────

export interface AnuncianteForm {
  nombre: string;
  rubro: string;
  contacto: string;
  notas: string;
  fichaColeccion: ColeccionDeFicha | '';
  fichaId: string;
}

export interface CreatividadForm {
  id: string;
  slots: IdDeSlot[];
  segmentoBarrio: string[];
  segmentoCiudad: string[];
  /** `AAAA-MM-DD`, el día argentino. */
  desde: string;
  hasta: string;
  peso: number;
  pausada: boolean;
  ancha: PiezaDeBanner | null;
  compacta: PiezaDeBanner | null;
  link: string;
  alt: string;
  utm: boolean;
}

export interface CampanaForm {
  nombre: string;
  anuncianteId: string;
  modalidad: ModalidadDeCampana;
  /** Texto, como lo tipea la persona; se convierte al guardar. */
  montoArs: string;
  referenciaArs: string;
  contraprestacion: string;
  cumplida: boolean;
  estado: EstadoDeCampana;
  notas: string;
  creatividades: CreatividadForm[];
}

/** Lo que la Function acumula por día y por banner. */
export interface MetricaDeBanner {
  dia: string;
  bannerId: string;
  campanaId: string;
  impresiones: Partial<Record<IdDeSlot, number>>;
  clicks: Partial<Record<IdDeSlot, number>>;
}
