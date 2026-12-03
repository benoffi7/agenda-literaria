import { useEffect, useState } from 'react';
import { observarCampanas } from '@/lib/publicidad/datos';
import { porVencer } from '@/lib/publicidad/ocupacion';

/**
 * **Cuántos banners vencen en la semana** — B-2231, D-1279, tajada 5. El badge
 * del botón «Publicidad», con la forma del de propuestas: diferido (toca
 * Firestore) y mudo si falla. Solo lo monta un admin (`puedeVer`), y la regla
 * de `/campanas` es la que de verdad lo cierra.
 */
export function PublicidadBadge() {
  const [n, setN] = useState(0);

  useEffect(
    () =>
      observarCampanas(
        (cs) => setN(porVencer(cs, new Date()).length),
        () => setN(0),
      ),
    [],
  );

  if (n === 0) return null;

  return (
    <span
      className="ml-1 rounded-full bg-amber-800 px-1.5 py-0.5 text-[10px] font-semibold text-white"
      aria-label={`${n} ${n === 1 ? 'banner vence' : 'banners vencen'} en los próximos 7 días`}
    >
      {n}
    </span>
  );
}
