import { useMemo, useState } from 'react';
import { Campo, claseBotonPrimario, claseBotonSecundario, claseInput } from '@/components/campos/Campo';
import { textoDeFallo } from '@/lib/fallosDelPanel';
import { diaArgentino, sumarDias } from '@/lib/publicidad/modelo';
import { leerMetricas } from '@/lib/publicidad/datos';
import {
  ACLARACION_DEL_REPORTE,
  avisoDeDiasAnomalos,
  armarReporte,
  csvDelReporte,
  textoDeCtr,
  type Reporte,
} from '@/lib/publicidad/reporte';
import type { AnuncianteConId, CampanaConId } from '@/types/publicidad';

/**
 * **El reporte de un anunciante, en el panel** — B-2231, D-1279, tajada 4.
 *
 * Se elige el anunciante y el rango; se lee `/publicidadMetricas` de sus
 * campañas (una lectura por pedido, no una suscripción) y se arma con
 * `armarReporte`. Sale como tabla, como CSV y **para imprimir**: la hoja de
 * impresión esconde todo el panel menos el reporte (`data-reporte-imprimible`),
 * así «Imprimir → Guardar como PDF» da el documento que se le manda al
 * anunciante.
 */

const ESTILO_DE_IMPRESION = `
@media print {
  body * { visibility: hidden !important; }
  [data-reporte-imprimible], [data-reporte-imprimible] * { visibility: visible !important; }
  [data-reporte-imprimible] { position: absolute; inset: 0 auto auto 0; width: 100%; }
  [data-no-imprimir] { display: none !important; }
}`;

const numero = (n: number) => n.toLocaleString('es-AR');

export function ReportePublicidad({
  anunciantes,
  campanas,
}: {
  anunciantes: AnuncianteConId[];
  campanas: CampanaConId[];
}) {
  const hoy = diaArgentino(new Date());
  const [anuncianteId, setAnuncianteId] = useState('');
  const [desde, setDesde] = useState(sumarDias(hoy, -29));
  const [hasta, setHasta] = useState(hoy);
  const [reporte, setReporte] = useState<Reporte | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const anunciante = anunciantes.find((a) => a.id === anuncianteId) ?? null;
  const suyas = useMemo(
    () => campanas.filter((c) => c.anuncianteId === anuncianteId),
    [campanas, anuncianteId],
  );

  const pedir = async () => {
    if (!anunciante || desde > hasta) return;
    setLeyendo(true);
    setFallo(null);
    try {
      const metricas = await leerMetricas(
        suyas.map((c) => c.id),
        desde,
        hasta,
      );
      setReporte(armarReporte(metricas, suyas, desde, hasta));
    } catch (e) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudieron leer los números' }));
    } finally {
      setLeyendo(false);
    }
  };

  const bajarCsv = () => {
    if (!reporte || !anunciante) return;
    const blob = new Blob([`﻿${csvDelReporte(reporte, anunciante.nombre, desde, hasta)}`], {
      type: 'text/csv;charset=utf-8',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `reporte-${anunciante.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${desde}-${hasta}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section className="flex flex-col gap-4">
      <style>{ESTILO_DE_IMPRESION}</style>
      <div data-no-imprimir className="grid gap-3 sm:grid-cols-4 sm:items-end">
        <Campo label="Anunciante" htmlFor="rep-anunciante">
          <select id="rep-anunciante" className={claseInput} value={anuncianteId}
            onChange={(e) => { setAnuncianteId(e.target.value); setReporte(null); }}>
            <option value="">Elegí…</option>
            {anunciantes.map((a) => (
              <option key={a.id} value={a.id}>{a.nombre}</option>
            ))}
          </select>
        </Campo>
        <Campo label="Desde" htmlFor="rep-desde">
          <input id="rep-desde" type="date" className={claseInput} value={desde}
            onChange={(e) => setDesde(e.target.value)} />
        </Campo>
        <Campo label="Hasta" htmlFor="rep-hasta">
          <input id="rep-hasta" type="date" className={claseInput} value={hasta}
            onChange={(e) => setHasta(e.target.value)} />
        </Campo>
        <button type="button" disabled={!anunciante || leyendo || desde > hasta}
          onClick={() => void pedir()} className={claseBotonPrimario}>
          {leyendo ? 'Leyendo…' : 'Ver el reporte'}
        </button>
      </div>

      {fallo && (
        <p role="alert" className="rounded-md border border-acento/30 bg-acento/5 px-3 py-2 text-sm text-acento">
          {fallo}
        </p>
      )}

      {reporte && anunciante && (
        <div data-reporte-imprimible className="flex flex-col gap-3 bg-white">
          <div>
            <h3 className="font-serif text-lg font-semibold">{anunciante.nombre}</h3>
            <p className="text-sm text-tinta/70">
              Del {desde.split('-').reverse().join('/')} al {hasta.split('-').reverse().join('/')}
            </p>
          </div>
          <p className="text-xs text-tinta/70">{ACLARACION_DEL_REPORTE}</p>
          {avisoDeDiasAnomalos(reporte) && (
            <p role="note" data-no-imprimir className="rounded-md border border-borde bg-crema px-3 py-2 text-xs text-tinta">
              {avisoDeDiasAnomalos(reporte)}
            </p>
          )}

          <dl className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                ['Vistas', numero(reporte.total.impresiones)],
                ['Clics', numero(reporte.total.clicks)],
                ['CTR', textoDeCtr(reporte.total.ctr)],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded-md border border-borde px-2 py-3">
                <dt className="text-xs text-tinta/70">{k}</dt>
                <dd className="font-serif text-xl font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          {reporte.filas.length === 0 ? (
            <p className="rounded-md border border-dashed border-borde px-3 py-6 text-center text-sm text-tinta/70">
              Sin vistas ni clics en ese rango.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-borde text-xs text-tinta/70">
                    <th className="py-1 pr-2 font-medium">Campaña</th>
                    <th className="py-1 pr-2 font-medium">Banner</th>
                    <th className="py-1 pr-2 font-medium">Lugar</th>
                    <th className="py-1 pr-2 text-right font-medium">Vistas</th>
                    <th className="py-1 pr-2 text-right font-medium">Clics</th>
                    <th className="py-1 text-right font-medium">CTR</th>
                  </tr>
                </thead>
                <tbody>
                  {reporte.filas.map((f) => (
                    <tr key={`${f.bannerId}-${f.slot}`} className="border-b border-borde/60">
                      <td className="py-1 pr-2">{f.campana}</td>
                      <td className="py-1 pr-2">{f.banner}</td>
                      <td className="py-1 pr-2">{f.lugar}</td>
                      <td className="py-1 pr-2 text-right">{numero(f.impresiones)}</td>
                      <td className="py-1 pr-2 text-right">{numero(f.clicks)}</td>
                      <td className="py-1 text-right">{textoDeCtr(f.ctr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div data-no-imprimir className="flex flex-wrap gap-2">
            <button type="button" onClick={bajarCsv} className={claseBotonSecundario}>
              Bajar CSV
            </button>
            <button type="button" onClick={() => window.print()} className={claseBotonSecundario}>
              Imprimir o guardar como PDF
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
