import { useMemo } from 'react';
import { CAPACIDAD_POR_LUGAR, ocupacion, type NivelDeOcupacion } from '@/lib/publicidad/ocupacion';
import { SLOTS_ACTIVOS } from '@/lib/publicidad/slots';
import type { CampanaConId } from '@/types/publicidad';

/**
 * **La grilla de ocupación** — B-2231, D-1279, tajada 5. Ocho semanas por cada
 * lugar activo: libre, parcial o lleno, con lo reservado contado aparte.
 */

const ESTILO: Record<NivelDeOcupacion, string> = {
  libre: 'bg-emerald-50 text-emerald-900',
  parcial: 'bg-amber-50 text-amber-900',
  lleno: 'bg-rose-100 text-rose-900',
};

const TEXTO: Record<NivelDeOcupacion, string> = {
  libre: 'libre',
  parcial: 'parcial',
  lleno: 'lleno',
};

const corto = (dia: string) => {
  const [, m, d] = dia.split('-');
  return `${d}/${m}`;
};

export function OcupacionPublicidad({ campanas }: { campanas: CampanaConId[] }) {
  const semanas = useMemo(() => ocupacion(campanas, new Date()), [campanas]);
  return (
    <section className="flex flex-col gap-3">
      <p className="text-xs text-tinta/65">
        Cuántos banners se cruzan con cada semana en cada lugar. «Lleno» es {CAPACIDAD_POR_LUGAR} o
        más rotando juntos: se puede vender igual, pero cada uno sale menos. Lo reservado va entre
        paréntesis: está prometido y todavía no sale.
      </p>
      <div className="overflow-x-auto">
        {/* B-2242 — con `caption` y encabezados de fila: un lector de pantalla
            dice «semana del 01/12 al 07/12, Portada: libre · 0» en cada celda. */}
        <table className="w-full text-left text-xs">
          <caption className="sr-only">
            Ocupación de cada lugar de publicidad, por semana
          </caption>
          <thead>
            <tr className="text-tinta/70">
              <th scope="col" className="py-1 pr-2 font-medium">
                Semana
              </th>
              {SLOTS_ACTIVOS.map((s) => (
                <th key={s.id} scope="col" className="py-1 pr-2 font-medium">
                  {s.nombre}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {semanas.map((sem) => (
              <tr key={sem.desde} className="border-t border-borde">
                <th scope="row" className="py-1 pr-2 whitespace-nowrap font-normal">
                  {corto(sem.desde)} al {corto(sem.hasta)}
                </th>
                {SLOTS_ACTIVOS.map((s) => {
                  const c = sem.celdas[s.id];
                  return (
                    <td key={s.id} className="py-1 pr-2">
                      <span className={`inline-block rounded px-2 py-0.5 ${ESTILO[c.nivel]}`}>
                        {TEXTO[c.nivel]} · {c.activos}
                        {c.reservados > 0 && ` (+${c.reservados})`}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
