import { instanteDeTimestamp } from '@/lib/sesiones';
import { VERSION_DEL_TABLERO, type TableroDelCatalogo } from '@/lib/tableroDelCatalogo';

/**
 * Cómo el panel interpreta `sistema/estado-del-catalogo` — B-379, D-1298.
 *
 * Puro, como `resumenDelSitio.ts`: la lectura de Firestore vive en
 * `tableroDelServidor.ts`, y lo que hay que testear —cuándo el documento sirve y
 * cuándo no— vive acá.
 *
 * **El panel no depende del documento.** Si no existe (la Function todavía no
 * corrió después del deploy), es de otra versión, viene sin tablero (no entraba
 * en un documento) o es más viejo que `HORAS_DE_VIGENCIA`, esto devuelve `null`
 * y el panel calcula en el navegador como antes de B-379.
 */

/**
 * La Function recalcula cada vez que cambia el día en Buenos Aires, así que un
 * documento sano nunca pasa de ~24,5 horas. Dos de margen para un reintento; más
 * viejo que esto, la corrida programada está fallando y el panel no le cree.
 */
export const HORAS_DE_VIGENCIA = 26;

const MS_POR_MINUTO = 60 * 1000;

export interface TableroGuardado {
  tablero: TableroDelCatalogo;
  calculadoEn: Date;
  /** Hubo una edición después del cálculo: el próximo llega en ≤ 30 minutos. */
  pendiente: boolean;
}

export const leerTableroGuardado = (datos: unknown, ahora: Date): TableroGuardado | null => {
  if (!datos || typeof datos !== 'object') return null;
  const d = datos as Record<string, unknown>;
  if (d.version !== VERSION_DEL_TABLERO) return null;
  const tablero = d.tablero as TableroDelCatalogo | null | undefined;
  if (!tablero || typeof tablero !== 'object' || !tablero.estado) return null;
  const calculadoEn = instanteDeTimestamp(d.calculadoEn);
  if (!calculadoEn) return null;
  const edad = ahora.getTime() - calculadoEn.getTime();
  if (edad > HORAS_DE_VIGENCIA * 60 * MS_POR_MINUTO) return null;
  const marcadoEn = instanteDeTimestamp(d.marcadoEn);
  const calculadoSobre = instanteDeTimestamp(d.calculadoSobre);
  const pendiente =
    !!marcadoEn && (!calculadoSobre || marcadoEn.getTime() > calculadoSobre.getTime());
  return { tablero, calculadoEn, pendiente };
};

/** «hace 12 minutos», «hace 3 horas». Un reloj del navegador adelantado no da negativo. */
export const haceCuanto = (desde: Date, ahora: Date): string => {
  const minutos = Math.max(0, Math.floor((ahora.getTime() - desde.getTime()) / MS_POR_MINUTO));
  if (minutos < 1) return 'hace menos de un minuto';
  if (minutos < 60) return minutos === 1 ? 'hace 1 minuto' : `hace ${minutos} minutos`;
  const horas = Math.floor(minutos / 60);
  return horas === 1 ? 'hace 1 hora' : `hace ${horas} horas`;
};
