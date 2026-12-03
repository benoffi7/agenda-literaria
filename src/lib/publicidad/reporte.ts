/**
 * **El reporte de un anunciante** — B-2231, D-1279, tajada 4.
 *
 * Puro: recibe las métricas del rango (`/publicidadMetricas`, que escribe solo el
 * contador) y las campañas del anunciante, y arma las filas por campaña, banner y
 * lugar con impresiones, clics y CTR, más el total y el CSV. La lectura está en
 * `datos.ts` (`leerMetricas`); la pantalla, en `ReportePublicidad.tsx`.
 *
 * **Los números son mínimos estimados** y el reporte lo dice siempre
 * (`ACLARACION_DEL_REPORTE`): lo que frena un bloqueador, lo que el navegador no
 * llega a mandar y lo que se pierde en memoria si una instancia se apaga quedan
 * afuera. Ningún número se corrige para arriba.
 *
 * **Y los clics nunca pasan a las vistas** (B-2239): por banner, lugar y día, los
 * clics se acotan a las impresiones. Un clic sin vista es una señal mandada a mano
 * —el contador no puede exigir la impresión previa sin identificar a nadie—, así
 * que lo que sobra no se cuenta y el día queda marcado en `diasAnomalos` para que
 * el panel lo muestre. Un CTR de más del 100 % no llega al anunciante.
 */
import { slotPorId, type IdDeSlot } from '@/lib/publicidad/slots';
import type { CampanaConId, MetricaDeBanner } from '@/types/publicidad';

export const ACLARACION_DEL_REPORTE =
  'Son mínimos estimados: el sitio cuenta sin cookies y sin datos de quien mira, y lo que ' +
  'frena un bloqueador de anuncios no llega a contarse. Una vista es el banner a la vista ' +
  'al menos a la mitad durante un segundo, una vez por página; un clic, uno por página.';

export interface FilaDeReporte {
  campana: string;
  bannerId: string;
  /** Lo que se lee en la imagen: es como el anunciante reconoce su banner. */
  banner: string;
  slot: IdDeSlot;
  lugar: string;
  impresiones: number;
  clicks: number;
  /** Clics sobre impresiones, de 0 a 1. `null` sin impresiones. */
  ctr: number | null;
}

export interface Reporte {
  filas: FilaDeReporte[];
  total: { impresiones: number; clicks: number; ctr: number | null };
  /** Por día, para ver la serie: `AAAA-MM-DD → {impresiones, clicks}`. */
  porDia: { dia: string; impresiones: number; clicks: number }[];
  /**
   * Los días en que algún banner tuvo más clics que vistas en un lugar, con
   * cuántos clics se descartaron (B-2239). Vacío lo normal.
   */
  diasAnomalos: { dia: string; clicksDescartados: number }[];
}

export const ctr = (impresiones: number, clicks: number): number | null =>
  impresiones > 0 ? clicks / impresiones : null;

const enRango = (dia: string, desde: string, hasta: string) => dia >= desde && dia <= hasta;

export const armarReporte = (
  metricas: readonly MetricaDeBanner[],
  campanas: readonly CampanaConId[],
  desde: string,
  hasta: string,
): Reporte => {
  const deLasCampanas = new Set(campanas.map((c) => c.id));
  const nombreDe = new Map(campanas.map((c) => [c.id, c.nombre]));
  const altDe = new Map(campanas.flatMap((c) => c.creatividades.map((k) => [k.id, k.alt] as const)));
  const filas = new Map<string, FilaDeReporte>();
  const dias = new Map<string, { impresiones: number; clicks: number }>();
  const anomalos = new Map<string, number>();

  for (const m of metricas) {
    if (!deLasCampanas.has(m.campanaId) || !enRango(m.dia, desde, hasta)) continue;
    const slots = new Set([...Object.keys(m.impresiones ?? {}), ...Object.keys(m.clicks ?? {})]);
    for (const s of slots) {
      const slot = s as IdDeSlot;
      const i = Number(m.impresiones?.[slot] ?? 0) || 0;
      const crudos = Number(m.clicks?.[slot] ?? 0) || 0;
      // La cota: por banner, lugar y día, nunca más clics que vistas.
      const c = Math.min(crudos, i);
      if (crudos > c) anomalos.set(m.dia, (anomalos.get(m.dia) ?? 0) + (crudos - c));
      const clave = `${m.campanaId}|${m.bannerId}|${slot}`;
      const fila = filas.get(clave) ?? {
        campana: nombreDe.get(m.campanaId) ?? m.campanaId,
        bannerId: m.bannerId,
        banner: altDe.get(m.bannerId) ?? 'Banner borrado',
        slot,
        lugar: slotPorId(slot)?.nombre ?? slot,
        impresiones: 0,
        clicks: 0,
        ctr: null,
      };
      fila.impresiones += i;
      fila.clicks += c;
      filas.set(clave, fila);
      const d = dias.get(m.dia) ?? { impresiones: 0, clicks: 0 };
      d.impresiones += i;
      d.clicks += c;
      dias.set(m.dia, d);
    }
  }

  const lista = [...filas.values()]
    .map((f) => ({ ...f, ctr: ctr(f.impresiones, f.clicks) }))
    .sort(
      (a, b) =>
        a.campana.localeCompare(b.campana, 'es') ||
        a.banner.localeCompare(b.banner, 'es') ||
        a.lugar.localeCompare(b.lugar, 'es'),
    );
  const impresiones = lista.reduce((s, f) => s + f.impresiones, 0);
  const clicks = lista.reduce((s, f) => s + f.clicks, 0);
  return {
    filas: lista,
    total: { impresiones, clicks, ctr: ctr(impresiones, clicks) },
    porDia: [...dias.entries()]
      .map(([dia, v]) => ({ dia, ...v }))
      .sort((a, b) => a.dia.localeCompare(b.dia)),
    diasAnomalos: [...anomalos.entries()]
      .map(([dia, clicksDescartados]) => ({ dia, clicksDescartados }))
      .sort((a, b) => a.dia.localeCompare(b.dia)),
  };
};

/** El aviso de los días anómalos, en una línea; `null` si no hubo. */
export const avisoDeDiasAnomalos = (r: Reporte): string | null => {
  if (r.diasAnomalos.length === 0) return null;
  const n = r.diasAnomalos.reduce((s, d) => s + d.clicksDescartados, 0);
  const dias = r.diasAnomalos.map((d) => d.dia.split('-').reverse().join('/')).join(', ');
  return (
    `${n === 1 ? 'Un clic' : `${n} clics`} sin vista que los respalde no se ` +
    `${n === 1 ? 'contó' : 'contaron'} (${dias}): un banner no puede tocarse más veces de las que se vio.`
  );
};

export const textoDeCtr = (x: number | null): string =>
  x == null ? '—' : `${(x * 100).toLocaleString('es-AR', { maximumFractionDigits: 2 })} %`;

/** Una celda de CSV: comillas si hace falta, y nunca una fórmula (`=`, `+`, `-`, `@`). */
export const celdaCsv = (v: string | number): string => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  // `\r` también: un retorno de carro suelto parte la fila en Excel (B-2245).
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * El CSV del reporte, con `;` (lo que abre bien una planilla en español) y la
 * aclaración de «mínimos estimados» en la primera línea: viaja con el archivo.
 */
export const csvDelReporte = (r: Reporte, anunciante: string, desde: string, hasta: string): string => {
  const lineas = [
    [`Reporte de ${anunciante}, del ${desde} al ${hasta}`],
    [ACLARACION_DEL_REPORTE],
    [],
    ['Campaña', 'Banner', 'Lugar', 'Vistas', 'Clics', 'CTR'],
    ...r.filas.map((f) => [f.campana, f.banner, f.lugar, f.impresiones, f.clicks, textoDeCtr(f.ctr)]),
    ['Total', '', '', r.total.impresiones, r.total.clicks, textoDeCtr(r.total.ctr)],
  ];
  return `${lineas.map((l) => l.map(celdaCsv).join(';')).join('\n')}\n`;
};
