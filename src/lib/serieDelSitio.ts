/**
 * La serie diaria de visitas del sitio, **leída y agrupada para el gráfico** —
 * B-2236. La escribe `functions/analitica-trigger.js` en
 * `sistema/analitica-serie` (una fila por día, acumulativa, desde el primer día
 * medido); acá se interpreta.
 *
 * **Puro y sin Firestore**, por el mismo corte que `resumenDelSitio.ts`: todo lo
 * que decide qué número va en qué punto del gráfico —rellenar los días sin
 * visitas, cortar el rango, agrupar por semana o por mes, marcar el tramo
 * incompleto— está acá y tiene su test. El componente solo dibuja.
 *
 * Las fechas son **claves de calendario** (`AAAA-MM-DD`) y la aritmética se hace
 * en `Date.UTC`, que es exacta para días: la serie ya viene en la zona del
 * proyecto (la de la propiedad de GA4), así que acá no se convierte ninguna hora.
 */
import { MESES } from '@/lib/meses';

/** Las tres métricas que se pueden sumar, y por eso agrupar (ver la Function). */
export type MetricaDeSerie = 'visitas' | 'vistas' | 'nuevos';

export const METRICAS_DE_SERIE: readonly {
  clave: MetricaDeSerie;
  nombre: string;
  detalle: string;
}[] = [
  {
    clave: 'visitas',
    nombre: 'Visitas',
    detalle: 'sesiones: cada vez que alguien entra al sitio',
  },
  {
    clave: 'vistas',
    nombre: 'Páginas vistas',
    detalle: 'cada página que se abre',
  },
  {
    clave: 'nuevos',
    nombre: 'Gente nueva',
    detalle: 'personas que entran por primera vez',
  },
];

export type Granularidad = 'dia' | 'semana' | 'mes';

export const GRANULARIDADES: readonly {
  clave: Granularidad;
  nombre: string;
}[] = [
  { clave: 'dia', nombre: 'Por día' },
  { clave: 'semana', nombre: 'Por semana' },
  { clave: 'mes', nombre: 'Por mes' },
];

export type RangoDeSerie = '7d' | '30d' | '90d' | '12m' | 'todo';

export const RANGOS: readonly { clave: RangoDeSerie; nombre: string }[] = [
  { clave: '7d', nombre: 'Últimos 7 días' },
  { clave: '30d', nombre: 'Últimos 30 días' },
  { clave: '90d', nombre: 'Últimos 90 días' },
  { clave: '12m', nombre: 'Últimos 12 meses' },
  { clave: 'todo', nombre: 'Todo el histórico' },
];

export interface DiaDeSerie {
  dia: string;
  visitas: number;
  vistas: number;
  nuevos: number;
}

export interface SerieDelSitio {
  /** El primer día con datos. */
  desde: string;
  /** El último día **medido** (pedido a GA4), aunque haya dado cero. */
  hasta: string;
  generadoEn: string | null;
  /** Solo los días con filas; los demás son cero (GA4 no devuelve ceros). */
  dias: DiaDeSerie[];
}

export interface PuntoDeSerie {
  /** El primer día del tramo: la clave estable del punto. */
  clave: string;
  desde: string;
  hasta: string;
  /** Lo que se escribe debajo del eje: «3/11», «sem. 3/11», «nov 2026». */
  etiqueta: string;
  /** Lo que dice el tooltip y la tabla: «lunes 3 de noviembre de 2026». */
  titulo: string;
  valor: number;
  /** El tramo no está entero dentro del rango medido (una semana o un mes a medias). */
  parcial: boolean;
}

const RE_DIA = /^\d{4}-\d{2}-\d{2}$/;

const enteroNoNegativo = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;

/**
 * El documento de Firestore → la serie, o `null` si no hay nada que dibujar.
 *
 * Defensivo como `leerResumenDelSitio`: lo escribió un deploy que puede ser
 * anterior o posterior a este, así que un día mal formado se descarta en vez de
 * romper el gráfico.
 */
export const leerSerieDelSitio = (doc: unknown): SerieDelSitio | null => {
  if (!doc || typeof doc !== 'object') return null;
  const d = doc as Record<string, unknown>;
  const crudos = Array.isArray(d.dias) ? d.dias : [];
  const dias: DiaDeSerie[] = [];
  for (const c of crudos) {
    if (!c || typeof c !== 'object') continue;
    const f = c as Record<string, unknown>;
    if (typeof f.dia !== 'string' || !RE_DIA.test(f.dia)) continue;
    const visitas = enteroNoNegativo(f.visitas);
    const vistas = enteroNoNegativo(f.vistas);
    const nuevos = enteroNoNegativo(f.nuevos);
    if (visitas === null || vistas === null || nuevos === null) continue;
    dias.push({ dia: f.dia, visitas, vistas, nuevos });
  }
  dias.sort((a, b) => a.dia.localeCompare(b.dia));
  if (dias.length === 0) return null;
  const ultimo = dias.at(-1)!.dia;
  const hasta =
    typeof d.hasta === 'string' && RE_DIA.test(d.hasta) && d.hasta >= ultimo ? d.hasta : ultimo;
  return {
    desde: dias[0]!.dia,
    hasta,
    generadoEn: typeof d.generadoEn === 'string' ? d.generadoEn : null,
    dias,
  };
};

// ─────────────────────────────────────────────────────────────────
// Aritmética de calendario
// ─────────────────────────────────────────────────────────────────

const aUtc = (clave: string): number => {
  const [a, m, d] = clave.split('-').map(Number);
  return Date.UTC(a!, m! - 1, d!);
};

const deUtc = (t: number): string => {
  const f = new Date(t);
  return `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, '0')}-${String(
    f.getUTCDate(),
  ).padStart(2, '0')}`;
};

export const sumarDias = (clave: string, dias: number): string =>
  deUtc(aUtc(clave) + dias * 86_400_000);

/** El lunes de la semana de `clave` (semana de lunes a domingo, como el resto del panel). */
export const lunesDe = (clave: string): string => {
  const dow = new Date(aUtc(clave)).getUTCDay(); // 0 = domingo
  return sumarDias(clave, -((dow + 6) % 7));
};

const primeroDelMes = (clave: string): string => `${clave.slice(0, 7)}-01`;

const ultimoDelMes = (clave: string): string => {
  const [a, m] = clave.split('-').map(Number);
  return deUtc(Date.UTC(a!, m!, 0));
};

/** El primer día del mes que está `n` meses antes del de `clave`. */
const mesesAntes = (clave: string, n: number): string => {
  const [a, m] = clave.split('-').map(Number);
  const t = Date.UTC(a!, m! - 1 - n, 1);
  return deUtc(t);
};

// Los nombres salen de `meses.ts`, la única lista (tests/meses.test.ts); la
// abreviatura es un formateo sobre ella.
const MESES_LARGOS = MESES;
const MESES_CORTOS = MESES.map((m) => m.slice(0, 3));
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const corta = (clave: string): string => `${Number(clave.slice(8))}/${Number(clave.slice(5, 7))}`;

/** «3 de noviembre de 2026». */
export const fechaLarga = (clave: string): string =>
  `${Number(clave.slice(8))} de ${MESES_LARGOS[Number(clave.slice(5, 7)) - 1]} de ${clave.slice(0, 4)}`;

// ─────────────────────────────────────────────────────────────────
// Rango y agrupación
// ─────────────────────────────────────────────────────────────────

/**
 * El primer y el último día que muestra un rango. Termina siempre en el último
 * día medido (`serie.hasta`) y **nunca empieza antes del primer día con datos**:
 * dibujar ceros antes de que el sitio midiera sería afirmar que no entró nadie.
 *
 * «12 meses» son los doce meses calendario que terminan en el del último día
 * medido (el último, a medias), para que agrupado por mes salgan doce puntos.
 */
export const limitesDelRango = (
  serie: Pick<SerieDelSitio, 'desde' | 'hasta'>,
  rango: RangoDeSerie,
): { desde: string; hasta: string } => {
  const { hasta } = serie;
  const inicio = {
    '7d': () => sumarDias(hasta, -6),
    '30d': () => sumarDias(hasta, -29),
    '90d': () => sumarDias(hasta, -89),
    '12m': () => mesesAntes(hasta, 11),
    todo: () => serie.desde,
  }[rango]();
  return { desde: inicio < serie.desde ? serie.desde : inicio, hasta };
};

/**
 * Los puntos del gráfico: cada tramo (día, semana o mes) con la suma de la
 * métrica **dentro del rango**. Los días sin fila valen cero —GA4 no devuelve
 * los días sin visitas—, así que un día vacío baja la línea en vez de
 * desaparecer.
 *
 * Una semana o un mes que el rango corta (o que todavía no terminó) se marca
 * `parcial`: su suma es de menos días, y el gráfico lo tiene que decir para que
 * una caída al final no se lea como una caída de verdad.
 */
export const puntosDeLaSerie = (
  serie: SerieDelSitio,
  {
    rango,
    granularidad,
    metrica,
  }: {
    rango: RangoDeSerie;
    granularidad: Granularidad;
    metrica: MetricaDeSerie;
  },
): PuntoDeSerie[] => {
  const { desde, hasta } = limitesDelRango(serie, rango);
  if (desde > hasta) return [];
  const porDia = new Map(serie.dias.map((d) => [d.dia, d[metrica]]));

  const tramoDe = (dia: string): { clave: string; fin: string } => {
    if (granularidad === 'semana') {
      const l = lunesDe(dia);
      return { clave: l, fin: sumarDias(l, 6) };
    }
    if (granularidad === 'mes') return { clave: primeroDelMes(dia), fin: ultimoDelMes(dia) };
    return { clave: dia, fin: dia };
  };

  const puntos: PuntoDeSerie[] = [];
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) {
    const t = tramoDe(dia);
    let p = puntos.at(-1);
    if (!p || p.clave !== t.clave) {
      p = {
        clave: t.clave,
        desde: dia,
        hasta: dia,
        etiqueta: '',
        titulo: '',
        valor: 0,
        parcial: t.clave < desde || t.fin > hasta,
      };
      puntos.push(p);
    }
    p.hasta = dia;
    p.valor += porDia.get(dia) ?? 0;
  }

  for (const p of puntos) {
    if (granularidad === 'dia') {
      p.etiqueta = corta(p.desde);
      p.titulo = `${DIAS[new Date(aUtc(p.desde)).getUTCDay()]} ${fechaLarga(p.desde)}`;
    } else if (granularidad === 'semana') {
      p.etiqueta = corta(p.clave);
      p.titulo = `Semana del ${corta(p.desde)} al ${corta(p.hasta)} de ${p.hasta.slice(0, 4)}${
        p.parcial ? ' (semana incompleta)' : ''
      }`;
    } else {
      const mes = Number(p.clave.slice(5, 7)) - 1;
      p.etiqueta = `${MESES_CORTOS[mes]} ${p.clave.slice(2, 4)}`;
      p.titulo = `${MESES_LARGOS[mes]![0]!.toUpperCase()}${MESES_LARGOS[mes]!.slice(1)} de ${p.clave.slice(
        0,
        4,
      )}${p.parcial ? ` (del ${corta(p.desde)} al ${corta(p.hasta)})` : ''}`;
    }
  }
  return puntos;
};

/**
 * Las marcas del eje vertical: cero y tres más, en números redondos (1, 2, 5 ×
 * 10ⁿ). El tope es la primera marca que cubre el máximo, así la línea nunca toca
 * el techo sin que haya un número que diga cuánto es.
 */
export const marcasDelEje = (maximo: number): number[] => {
  if (maximo <= 0) return [0, 1];
  const pasoCrudo = maximo / 3;
  const potencia = 10 ** Math.floor(Math.log10(pasoCrudo));
  const paso = [1, 2, 5, 10].map((m) => m * potencia).find((p) => p >= pasoCrudo) ?? 10 * potencia;
  const pasoEntero = Math.max(1, Math.round(paso));
  const marcas: number[] = [];
  for (let v = 0; v < maximo + pasoEntero; v += pasoEntero) {
    marcas.push(v);
    if (v >= maximo) break;
  }
  return marcas;
};

/** Qué granularidades tienen sentido para un rango: por mes en 7 días es un solo punto. */
export const granularidadesDelRango = (rango: RangoDeSerie): Granularidad[] =>
  rango === '7d' ? ['dia'] : rango === '30d' ? ['dia', 'semana'] : ['dia', 'semana', 'mes'];
