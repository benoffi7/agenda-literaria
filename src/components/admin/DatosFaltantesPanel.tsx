import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firestore-client';
import { textoDeFallo } from '@/lib/fallosDelPanel';
import {
  HUECOS,
  NOMBRE_DEL_HUECO,
  NOMBRE_DE_LA_SECCION,
  cuentaPorHueco,
  datosFaltantes,
  type FilaFaltante,
  type Hueco,
  type Leidas,
} from '@/lib/datosFaltantes';
import { useEstadoRecordado } from '@/components/admin/useEstadoRecordado';

/**
 * **«Datos que faltan»** — B-2233, pedido del dueño del 2026-11-30.
 *
 * Lista las fichas **publicadas** a las que les falta el punto en el mapa, el
 * barrio o la ciudad (B-2244) o la foto, y lleva al formulario de cada una
 * para completarlo. La decisión de qué cuenta como hueco es de `lib/datosFaltantes.ts`; acá se lee y se pinta.
 *
 * ── Una lectura al abrir, no una suscripción ──────────────────────────────
 * Es una lista de trabajo que se recorre de a una: al volver de completar una
 * ficha la pantalla se monta de nuevo y relee. Una suscripción a seis
 * colecciones mantendría abiertas seis escuchas para nada mientras se edita.
 */
interface Props {
  onAbrir: (fila: FilaFaltante) => void;
}

const publicadas = async <T,>(coleccion: string): Promise<T[]> => {
  const snap = await getDocs(query(collection(db(), coleccion), where('estado', '==', 'publicado')));
  return snap.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T);
};

export function DatosFaltantesPanel({ onAbrir }: Props) {
  const [leidas, setLeidas] = useState<Leidas | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  // B-2253 — recordado: abrir una ficha desmonta la pantalla, y volvía a «geo».
  const [hueco, setHueco] = useEstadoRecordado<Hueco>('faltantes/hueco', 'geo');

  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const [librerias, bibliotecas, lugares, emprendimientos, ferias, actividades] = await Promise.all([
          publicadas<Leidas['librerias'][number]>('librerias'),
          publicadas<Leidas['bibliotecas'][number]>('bibliotecas'),
          publicadas<Leidas['lugares'][number]>('lugares'),
          publicadas<Leidas['emprendimientos'][number]>('emprendimientos'),
          publicadas<NonNullable<Leidas['ferias']>[number]>('ferias'),
          publicadas<Leidas['actividades'][number]>('actividades'),
        ]);
        if (vivo) setLeidas({ librerias, bibliotecas, lugares, emprendimientos, ferias, actividades });
      } catch (e: unknown) {
        if (vivo) setFallo(textoDeFallo(e, { respaldo: 'No se pudieron leer las fichas' }));
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const filas = useMemo(() => (leidas ? datosFaltantes(leidas) : []), [leidas]);
  const cuenta = useMemo(() => cuentaPorHueco(filas), [filas]);
  const visibles = filas.filter((f) => f.faltan.includes(hueco));

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-[65ch] text-sm text-tinta/75">
        Las fichas publicadas a las que les falta algo. Tocá una para completarla: al guardar
        volvés acá.
        {hueco === 'geo' &&
          ' El punto se copia de Google Maps (clic derecho sobre el lugar → las coordenadas). Las actividades cuentan solo si son presenciales y tienen encuentros por venir.'}
        {hueco === 'zona' &&
          ' Sin barrio (en CABA) o ciudad, la ficha no aparece en el mapa «Leer cerca»: la lista se agrupa por zona. Las actividades cuentan solo si son presenciales y tienen encuentros por venir.'}
      </p>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Qué dato falta">
        {HUECOS.map((h) => (
          <button
            key={h}
            type="button"
            aria-pressed={hueco === h}
            onClick={() => setHueco(h)}
            className={`min-h-touch rounded-md border px-3 text-sm ${
              hueco === h ? 'border-tinta bg-tinta text-papel' : 'border-tinta/20 hover:bg-black/5'
            }`}
          >
            {NOMBRE_DEL_HUECO[h]} {leidas ? `(${cuenta[h]})` : ''}
          </button>
        ))}
      </div>

      {/* B-2242 — cambiar de filtro se anuncia: la lista cambia lejos del botón. */}
      <p className="sr-only" aria-live="polite">
        {leidas
          ? `${NOMBRE_DEL_HUECO[hueco]}: ${visibles.length} ${visibles.length === 1 ? 'ficha' : 'fichas'}.`
          : ''}
      </p>

      {fallo && (
        <p className="text-sm text-red-800" role="alert">
          {fallo}
        </p>
      )}
      {!leidas && !fallo && <p className="text-sm text-tinta/65">Leyendo las fichas…</p>}
      {leidas && visibles.length === 0 && (
        <p className="text-sm text-tinta/65">No falta ninguno. 🎉</p>
      )}

      {visibles.length > 0 && (
        <ul className="grid border-t border-tinta/10 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((f) => (
            <li key={`${f.seccion}-${f.ficha.id}`} className="border-b border-tinta/10">
              <button
                type="button"
                onClick={() => onAbrir(f)}
                className="min-h-touch flex w-full flex-col items-start gap-0.5 px-2 py-2 text-left hover:bg-black/5"
              >
                <span className="text-xs uppercase tracking-wide text-tinta/65">
                  {NOMBRE_DE_LA_SECCION[f.seccion]}
                </span>
                <span className="font-medium">{f.nombre}</span>
                {f.detalle && <span className="text-sm text-tinta/70">{f.detalle}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
