import { claseFilaApagada } from '@/components/campos/Campo';
import { useParaRevisar } from '@/components/admin/useParaRevisar';
import { filasParaRevisar, totalParaRevisar } from '@/lib/paraRevisar';
import type { TipoDeVista } from '@/lib/registroDeVistas';

/**
 * **La bandeja «Para revisar»** — B-2243. Una fila por cosa que espera una
 * decisión, con su número y el botón que lleva a resolverla. Las que están en
 * cero quedan abajo y apagadas: se ven, para que «nada pendiente» sea un dato y
 * no una ausencia.
 *
 * «Datos que faltan» va aparte y sin número: contarlo es leer todas las fichas
 * publicadas, y eso se hace al abrir esa pantalla (ver `useParaRevisar`).
 */
interface Props {
  irA: (tipo: TipoDeVista) => void;
}

export function RevisarPanel({ irA }: Props) {
  const conteo = useParaRevisar('revisar');
  const filas = filasParaRevisar(conteo);
  const total = totalParaRevisar(conteo);
  const ordenadas = [...filas.filter((f) => f.cuantas > 0), ...filas.filter((f) => f.cuantas === 0)];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-tinta/80" role="status">
        {total === 0
          ? 'No hay nada esperando una decisión.'
          : `${total} ${total === 1 ? 'cosa espera' : 'cosas esperan'} una decisión.`}
      </p>
      <ul className="flex flex-col gap-2">
        {ordenadas.map((f) => (
          <li
            key={f.destino}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-md border border-borde p-3 ${
              f.cuantas === 0 ? claseFilaApagada : 'bg-white'
            }`}
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-tinta">
                {f.titulo}
                {f.cuantas > 0 && (
                  <span className="ml-2 rounded-full bg-acento px-2 py-0.5 text-xs font-semibold text-white">
                    {f.cuantas}
                  </span>
                )}
              </p>
              <p className="text-xs text-tinta/70">{f.detalle(f.cuantas)}</p>
            </div>
            <button
              type="button"
              onClick={() => irA(f.destino)}
              className="min-h-touch shrink-0 rounded-md border border-borde bg-white px-3 text-sm hover:bg-black/5"
            >
              {f.cuantas > 0 ? 'Revisar' : 'Abrir'}
            </button>
          </li>
        ))}
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-borde p-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-tinta">Datos que faltan</p>
            <p className="text-xs text-tinta/70">
              Fichas publicadas sin punto en el mapa, sin barrio o ciudad, o sin foto. Se cuentan al abrir.
            </p>
          </div>
          <button
            type="button"
            onClick={() => irA('faltantes')}
            className="min-h-touch shrink-0 rounded-md border border-borde bg-white px-3 text-sm hover:bg-black/5"
          >
            Abrir
          </button>
        </li>
      </ul>
    </div>
  );
}
