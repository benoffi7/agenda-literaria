import { useParaRevisar } from '@/components/admin/useParaRevisar';
import { totalParaRevisar } from '@/lib/paraRevisar';

/**
 * **El número de «Para revisar»** — B-2243. Uno solo, con todo lo que espera
 * una decisión sumado (`totalParaRevisar`). Reemplaza a los tres números
 * sueltos que tenían «Propuestas», «Opciones» y «Publicidad» en la fila vieja
 * de botones, y suma lo que no tenía ninguno: las fichas de Espacios que
 * llegan del sitio.
 *
 * `refrescar` es la pantalla abierta: al volver de decidir algo, se recuenta.
 */
export function ParaRevisarBadge({ refrescar }: { refrescar?: unknown }) {
  const total = totalParaRevisar(useParaRevisar(refrescar));
  if (total === 0) return null;
  return (
    <span
      className="ml-1 rounded-full bg-acento px-1.5 py-0.5 text-[10px] font-semibold text-white"
      aria-label={`${total} ${total === 1 ? 'cosa' : 'cosas'} para revisar`}
    >
      {total}
    </span>
  );
}
