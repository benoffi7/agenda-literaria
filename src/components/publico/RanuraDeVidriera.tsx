import { memo, useLayoutEffect, useRef } from 'react';
import { montarRanura } from '@/lib/publicidad/ranura';
import type { IdDeSlot } from '@/lib/publicidad/slots';

/**
 * **La ranura del banner adentro del listado de la home** — B-2231, D-1279.
 *
 * La isla le presta un `<li>` vacío al motor vanilla (`lib/publicidad/ranura.ts`)
 * y no vuelve a tocarlo: React no reconcilia hijos que no creó, así que lo que el
 * motor pinta adentro sobrevive a cada refiltrado mientras la fila siga en su
 * lugar. `useLayoutEffect` y no `useEffect`: el lugar se reserva antes de pintar,
 * y el listado no salta cuando llega el banner.
 *
 * `memo`: el `Buscador` re-renderiza con cada tecla, y la ranura no depende de
 * nada de eso.
 */
export const RanuraDeVidriera = memo(function RanuraDeVidriera({ slot }: { slot: IdDeSlot }) {
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    return el ? montarRanura(el) : undefined;
  }, []);
  return <li ref={ref} data-vidriera={slot} className="list-none py-6" />;
});
