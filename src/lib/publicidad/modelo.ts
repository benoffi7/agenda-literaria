/**
 * **Las reglas de la publicidad, sin red** — B-2231, D-1279.
 *
 * Todo lo que el panel decide sobre una campaña y sus banners vive acá, puro y
 * con tests: el id de cada creatividad, la conversión de días a instantes, la
 * validación, el estado que se muestra en la lista y la UTM del link. La lectura
 * y escritura de Firestore está en `lib/publicidad/datos.ts`; la proyección
 * pública, en `lib/publicidad/vidrieraPublica.ts`.
 */
import { MEDIDA_ANCHA, MEDIDA_COMPACTA } from '@/lib/bannerDeCiudad';
import { urlSegura } from '@/lib/enlaceSeguro';
import { OFFSET_ARGENTINA, enHoraArgentina } from '@/lib/sesiones';
import { slugify } from '@/lib/slugify';
import { SLOTS, esIdDeSlot, slotPorId, type IdDeSlot } from '@/lib/publicidad/slots';
import type {
  Anunciante,
  AnuncianteForm,
  Campana,
  CampanaForm,
  Creatividad,
  CreatividadForm,
  EstadoDeCampana,
  Instante,
  PiezaDeBanner,
} from '@/types/publicidad';

// ───────────────────────────────────────────────────────────────────────────
// Ids, días e instantes
// ───────────────────────────────────────────────────────────────────────────

/** `ban_<uuid>` — del cliente, al crear la fila; nunca por índice (trampa 2). */
export const nuevaCreatividadId = (): string => {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `ban_${uuid}`;
};

export { PATRON_ID_DE_BANNER } from '@/lib/publicidad/rotacion';

export const aDate = (x: Instante | null | undefined): Date | null => {
  if (!x) return null;
  if (x instanceof Date) return Number.isNaN(x.getTime()) ? null : x;
  if (typeof (x as { toDate?: unknown }).toDate === 'function') return (x as { toDate(): Date }).toDate();
  return null;
};

const esClaveDeDia = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s);

/**
 * El primer instante del día argentino `AAAA-MM-DD` — trampa 1. Un `new
 * Date('2026-12-01')` es la medianoche **UTC**, o sea el 30 de noviembre a las
 * 21 h acá: el banner arrancaría tres horas antes.
 */
export const inicioDelDia = (clave: string): Date | null =>
  esClaveDeDia(clave) ? new Date(`${clave}T00:00:00.000${OFFSET_ARGENTINA}`) : null;

/** El último instante del día argentino `AAAA-MM-DD`: el banner vence a la medianoche de acá. */
export const finDelDia = (clave: string): Date | null =>
  esClaveDeDia(clave) ? new Date(`${clave}T23:59:59.999${OFFSET_ARGENTINA}`) : null;

/** El día argentino de un instante, como `AAAA-MM-DD`. */
export const diaArgentino = (d: Date): string => {
  const a = enHoraArgentina(d);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${a.getUTCFullYear()}-${pad(a.getUTCMonth() + 1)}-${pad(a.getUTCDate())}`;
};

/** `AAAA-MM-DD` más `n` días. */
export const sumarDias = (clave: string, n: number): string => {
  const [a, m, d] = clave.split('-').map(Number);
  const x = new Date(Date.UTC(a!, m! - 1, d! + n, 12));
  return x.toISOString().slice(0, 10);
};

// ───────────────────────────────────────────────────────────────────────────
// Las piezas
// ───────────────────────────────────────────────────────────────────────────

/**
 * Cuánto se tolera que la relación del archivo se aparte de la pedida. Un 2 %
 * deja pasar un 2400×590 exportado a mano y frena un 16:9 subido por error, que
 * en la franja 4:1 se vería deformado o recortado.
 */
export const TOLERANCIA_DE_PROPORCION = 0.02;

export const MEDIDA_DE_PIEZA = { ancha: MEDIDA_ANCHA, compacta: MEDIDA_COMPACTA } as const;
export type TipoDePieza = keyof typeof MEDIDA_DE_PIEZA;

/** `null` si la relación sirve; si no, el motivo escrito para quien carga. */
export const motivoDeProporcion = (
  pieza: { ancho?: number; alto?: number },
  tipo: TipoDePieza,
): string | null => {
  const medida = MEDIDA_DE_PIEZA[tipo];
  if (!pieza.ancho || !pieza.alto) return 'No se pudo leer la medida de la imagen.';
  const pedida = medida.ancho / medida.alto;
  const real = pieza.ancho / pieza.alto;
  if (Math.abs(real - pedida) / pedida <= TOLERANCIA_DE_PROPORCION) return null;
  return (
    `La imagen mide ${pieza.ancho}×${pieza.alto} y tiene que tener la forma de ` +
    `${medida.ancho}×${medida.alto}. Exportala de nuevo con esa medida.`
  );
};

// ───────────────────────────────────────────────────────────────────────────
// El estado que se muestra
// ───────────────────────────────────────────────────────────────────────────

/** Cuántos días antes del vencimiento se avisa. */
export const DIAS_DE_AVISO = 7;

export type EstadoDeBanner =
  | 'fuera-de-aire'
  | 'pausada'
  | 'programada'
  | 'vigente'
  | 'vence-pronto'
  | 'vencida';

export const TEXTO_ESTADO_DE_BANNER: Record<EstadoDeBanner, string> = {
  'fuera-de-aire': 'campaña sin activar',
  pausada: 'pausado',
  programada: 'programado',
  vigente: 'en el aire',
  'vence-pronto': 'vence pronto',
  vencida: 'vencido',
};

/**
 * El estado de un banner **ahora**, que es lo que la lista muestra. No se guarda:
 * guardado, «vigente» quedaría mintiendo desde la medianoche del vencimiento hasta
 * que alguien edite la campaña.
 */
export const estadoDeBanner = (
  c: Pick<Creatividad, 'desde' | 'hasta' | 'pausada'>,
  estadoCampana: EstadoDeCampana,
  ahora: Date,
): EstadoDeBanner => {
  const desde = aDate(c.desde);
  const hasta = aDate(c.hasta);
  if (hasta && hasta.getTime() < ahora.getTime()) return 'vencida';
  if (estadoCampana === 'pausada' || c.pausada) return 'pausada';
  if (estadoCampana !== 'activa') return 'fuera-de-aire';
  if (desde && desde.getTime() > ahora.getTime()) return 'programada';
  if (hasta && hasta.getTime() - ahora.getTime() <= DIAS_DE_AVISO * 86_400_000) return 'vence-pronto';
  return 'vigente';
};

/** ¿Este banner se dibuja ahora? La misma pregunta que se hace el navegador. */
export const estaAlAire = (e: EstadoDeBanner): boolean => e === 'vigente' || e === 'vence-pronto';

// ───────────────────────────────────────────────────────────────────────────
// El link
// ───────────────────────────────────────────────────────────────────────────

/** `utm_source` del sitio: el nombre corto, constante. */
export const UTM_SOURCE = 'agendaleh';

/**
 * El link con la UTM del sitio — `utm_source=agendaleh&utm_medium=banner&
 * utm_campaign=<campaña>&utm_content=<slot>`. Es lo que le permite al anunciante
 * ver en su propia analítica cuántas visitas le mandó el banner, que es el número
 * que más le importa y el único que no depende de la nuestra.
 *
 * Si el link ya trae alguna `utm_*`, **no se pisa**: la puso el anunciante y es
 * suya. Un link que no es `https:` no sale (`null`).
 */
export const conUtm = (link: string, campana: string, slot: IdDeSlot): string | null => {
  const seguro = urlSegura(link);
  if (!seguro) return null;
  const url = new URL(seguro);
  if (url.protocol !== 'https:') return null;
  const yaTiene = [...url.searchParams.keys()].some((k) => k.startsWith('utm_'));
  if (!yaTiene) {
    url.searchParams.set('utm_source', UTM_SOURCE);
    url.searchParams.set('utm_medium', 'banner');
    url.searchParams.set('utm_campaign', campana);
    url.searchParams.set('utm_content', slot);
  }
  return url.toString();
};

// ───────────────────────────────────────────────────────────────────────────
// Los formularios
// ───────────────────────────────────────────────────────────────────────────

export const anuncianteVacio = (): AnuncianteForm => ({
  nombre: '',
  rubro: '',
  contacto: '',
  notas: '',
  fichaColeccion: '',
  fichaId: '',
});

export const anuncianteAForm = (a: Anunciante): AnuncianteForm => ({
  nombre: a.nombre ?? '',
  rubro: a.rubro ?? '',
  contacto: a.contacto ?? '',
  notas: a.notas ?? '',
  fichaColeccion: a.fichaGuia?.coleccion ?? '',
  fichaId: a.fichaGuia?.id ?? '',
});

export const TOPES = {
  nombre: 120,
  rubro: 80,
  contacto: 300,
  notas: 2000,
  alt: 200,
  link: 500,
  contraprestacion: 500,
  creatividades: 24,
  segmento: 40,
} as const;

export const erroresDeAnunciante = (f: AnuncianteForm): Partial<Record<keyof AnuncianteForm, string>> => {
  const e: Partial<Record<keyof AnuncianteForm, string>> = {};
  if (f.nombre.trim().length < 2) e.nombre = 'Poné el nombre del anunciante.';
  if (f.nombre.trim().length > TOPES.nombre) e.nombre = `Hasta ${TOPES.nombre} caracteres.`;
  if (f.rubro.trim().length > TOPES.rubro) e.rubro = `Hasta ${TOPES.rubro} caracteres.`;
  if (f.contacto.trim().length > TOPES.contacto) e.contacto = `Hasta ${TOPES.contacto} caracteres.`;
  if (f.notas.trim().length > TOPES.notas) e.notas = `Hasta ${TOPES.notas} caracteres.`;
  if (f.fichaColeccion && !f.fichaId.trim()) e.fichaId = 'Elegí la ficha.';
  return e;
};

/** Los campos del documento que salen del formulario (sin firmas). */
export const formAAnunciante = (
  f: AnuncianteForm,
): Omit<Anunciante, 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'> => ({
  nombre: f.nombre.trim(),
  rubro: f.rubro.trim(),
  contacto: f.contacto.trim(),
  notas: f.notas.trim(),
  fichaGuia:
    f.fichaColeccion && f.fichaId.trim()
      ? { coleccion: f.fichaColeccion, id: f.fichaId.trim() }
      : null,
});

export const creatividadVacia = (hoy: string): CreatividadForm => ({
  id: nuevaCreatividadId(),
  slots: [],
  segmentoBarrio: [],
  segmentoCiudad: [],
  desde: hoy,
  hasta: sumarDias(hoy, 29),
  peso: 5,
  pausada: false,
  ancha: null,
  compacta: null,
  link: '',
  alt: '',
  utm: true,
});

export const campanaVacia = (): CampanaForm => ({
  nombre: '',
  anuncianteId: '',
  modalidad: 'venta',
  montoArs: '',
  referenciaArs: '',
  contraprestacion: '',
  cumplida: false,
  estado: 'propuesta',
  notas: '',
  creatividades: [],
});

const textoDeMonto = (n: number | null): string => (n == null ? '' : String(n));

export const campanaAForm = (c: Campana): CampanaForm => ({
  nombre: c.nombre ?? '',
  anuncianteId: c.anuncianteId ?? '',
  modalidad: c.modalidad ?? 'venta',
  montoArs: textoDeMonto(c.valor?.montoArs ?? null),
  referenciaArs: textoDeMonto(c.valor?.referenciaArs ?? null),
  contraprestacion: c.valor?.contraprestacion ?? '',
  cumplida: c.valor?.cumplida ?? false,
  estado: c.estado ?? 'propuesta',
  notas: c.notas ?? '',
  creatividades: (c.creatividades ?? []).map((k) => ({
    id: k.id,
    slots: (k.slots ?? []).filter(esIdDeSlot),
    segmentoBarrio: k.segmento?.barrio ?? [],
    segmentoCiudad: k.segmento?.ciudad ?? [],
    desde: aDate(k.desde) ? diaArgentino(aDate(k.desde)!) : '',
    hasta: aDate(k.hasta) ? diaArgentino(aDate(k.hasta)!) : '',
    peso: k.peso ?? 5,
    pausada: k.pausada ?? false,
    ancha: k.ancha ?? null,
    compacta: k.compacta ?? null,
    link: k.link ?? '',
    alt: k.alt ?? '',
    utm: k.utm ?? true,
  })),
});

/** `'12.500'` o `'12500,50'` → número, o `null` si está vacío o no se entiende. */
export const montoDeTexto = (s: string): number | null => {
  const limpio = s.trim().replace(/\$/g, '').replace(/\./g, '').replace(',', '.');
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

export type ErroresDeCreatividad = Partial<Record<keyof CreatividadForm, string>>;

export interface ErroresDeCampana {
  campos: Partial<Record<keyof CampanaForm, string>>;
  creatividades: Record<string, ErroresDeCreatividad>;
}

export const sinErrores = (e: ErroresDeCampana): boolean =>
  Object.keys(e.campos).length === 0 &&
  Object.values(e.creatividades).every((c) => Object.keys(c).length === 0);

/**
 * Lo que falta o no cierra. `anunciante` es el elegido, para la única regla que
 * cruza los dos documentos: **`/leer-cerca` no se le ofrece a quien tiene ficha
 * en Espacios** (D-1279).
 */
export const erroresDeCampana = (
  f: CampanaForm,
  anunciante: Pick<Anunciante, 'fichaGuia'> | null,
): ErroresDeCampana => {
  const campos: ErroresDeCampana['campos'] = {};
  const creatividades: ErroresDeCampana['creatividades'] = {};

  if (f.nombre.trim().length < 2) campos.nombre = 'Poné un nombre para reconocer la campaña.';
  if (f.nombre.trim().length > TOPES.nombre) campos.nombre = `Hasta ${TOPES.nombre} caracteres.`;
  if (!f.anuncianteId) campos.anuncianteId = 'Elegí el anunciante.';
  if (f.montoArs.trim() && montoDeTexto(f.montoArs) == null) campos.montoArs = 'Un número en pesos.';
  if (f.referenciaArs.trim() && montoDeTexto(f.referenciaArs) == null)
    campos.referenciaArs = 'Un número en pesos.';
  if (f.modalidad === 'canje' && !f.contraprestacion.trim())
    campos.contraprestacion = 'Contá qué se recibe a cambio.';
  if (f.contraprestacion.length > TOPES.contraprestacion)
    campos.contraprestacion = `Hasta ${TOPES.contraprestacion} caracteres.`;
  if (f.notas.length > TOPES.notas) campos.notas = `Hasta ${TOPES.notas} caracteres.`;
  if (f.creatividades.length > TOPES.creatividades)
    campos.creatividades = `Hasta ${TOPES.creatividades} banners por campaña.`;
  if (f.estado === 'activa' && f.creatividades.length === 0)
    campos.estado = 'Para activarla hace falta al menos un banner.';

  for (const c of f.creatividades) {
    const e: ErroresDeCreatividad = {};
    if (c.slots.length === 0) e.slots = 'Elegí al menos un lugar.';
    for (const s of c.slots) {
      const slot = slotPorId(s);
      if (!slot || !slot.activo) e.slots = `«${slot?.nombre ?? s}» todavía no está disponible.`;
      else if (slot.soloSinFichaEnLaGuia && anunciante?.fichaGuia)
        e.slots = `«${slot.nombre}» no se ofrece a quien tiene ficha en Espacios.`;
    }
    if (c.segmentoBarrio.length > TOPES.segmento || c.segmentoCiudad.length > TOPES.segmento)
      e.slots = `Hasta ${TOPES.segmento} barrios o ciudades.`;
    const desde = inicioDelDia(c.desde);
    const hasta = finDelDia(c.hasta);
    if (!desde) e.desde = 'Elegí desde qué día.';
    if (!hasta) e.hasta = 'Elegí hasta qué día.';
    if (desde && hasta && hasta.getTime() < desde.getTime())
      e.hasta = 'Termina antes de empezar.';
    if (!Number.isInteger(c.peso) || c.peso < 1 || c.peso > 10) e.peso = 'Del 1 al 10.';
    if (!c.ancha) e.ancha = 'Falta la imagen apaisada.';
    else {
      const m = motivoDeProporcion(c.ancha, 'ancha');
      if (m) e.ancha = m;
    }
    if (!c.compacta) e.compacta = 'Falta la imagen para teléfono.';
    else {
      const m = motivoDeProporcion(c.compacta, 'compacta');
      if (m) e.compacta = m;
    }
    const link = urlSegura(c.link);
    if (!link || !link.startsWith('https://')) e.link = 'Un link que empiece con https://.';
    else if (c.link.length > TOPES.link) e.link = `Hasta ${TOPES.link} caracteres.`;
    if (c.alt.trim().length < 5)
      e.alt = 'Escribí qué se lee en la imagen: lo usa quien no la ve.';
    else if (c.alt.length > TOPES.alt) e.alt = `Hasta ${TOPES.alt} caracteres.`;
    creatividades[c.id] = e;
  }

  return { campos, creatividades };
};

const sinRepetidos = (xs: string[]): string[] =>
  [...new Set(xs.map((x) => slugify(x)).filter(Boolean))];

export const formACreatividad = (c: CreatividadForm): Creatividad => ({
  id: c.id,
  slots: [...new Set(c.slots)].filter(esIdDeSlot),
  segmento: { barrio: sinRepetidos(c.segmentoBarrio), ciudad: sinRepetidos(c.segmentoCiudad) },
  desde: inicioDelDia(c.desde)!,
  hasta: finDelDia(c.hasta)!,
  peso: c.peso,
  pausada: c.pausada,
  ancha: c.ancha,
  compacta: c.compacta,
  link: (urlSegura(c.link) ?? c.link).trim(),
  alt: c.alt.trim(),
  utm: c.utm,
});

/**
 * Los campos del documento que salen del formulario. **Sin `slug`**: se acuña
 * una sola vez, al crear (`slugDeCampana`), y la edición no lo manda.
 */
export const formACampana = (
  f: CampanaForm,
): Omit<Campana, 'slug' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'> => ({
  nombre: f.nombre.trim(),
  anuncianteId: f.anuncianteId,
  modalidad: f.modalidad,
  valor: {
    montoArs: montoDeTexto(f.montoArs),
    referenciaArs: montoDeTexto(f.referenciaArs),
    contraprestacion: f.contraprestacion.trim(),
    cumplida: f.cumplida,
  },
  estado: f.estado,
  notas: f.notas.trim(),
  creatividades: f.creatividades.map(formACreatividad),
});

/**
 * El slug de `utm_campaign`, acuñado al crear: **neutro**, `camp-<8 al azar>`, y
 * **no** derivado del nombre. El nombre es interno («Café X, canje 50 %
 * diciembre») y el slug sale en cada link del banner; derivarlo lo publicaba
 * slugificado (lo encontró el `auditor-privacidad`). El panel lo muestra, para
 * que el anunciante sepa qué buscar en su analítica.
 */
export const slugDeCampana = (): string => {
  const azar =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return `camp-${azar.slice(0, 8).toLowerCase()}`;
};

/** Una pieza que vino de la subida, recortada a lo que guarda la creatividad. */
export const piezaDeSubida = (imagen: {
  url: string;
  storagePath?: string;
  ancho?: number;
  alto?: number;
}): PiezaDeBanner => ({
  url: imagen.url,
  storagePath: imagen.storagePath ?? '',
  ancho: imagen.ancho ?? 0,
  alto: imagen.alto ?? 0,
});

/** Los slots que el panel ofrece al cargar un banner, según el anunciante. */
export const slotsOfrecibles = (anunciante: Pick<Anunciante, 'fichaGuia'> | null) =>
  SLOTS.filter((s) => s.activo && !(s.soloSinFichaEnLaGuia && anunciante?.fichaGuia));
