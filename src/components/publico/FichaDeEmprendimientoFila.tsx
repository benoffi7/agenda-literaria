import { claseBloque, claseEnlace, claseRotulo } from '@/components/sitio/estilos';
import type { FichaDeEmprendimiento } from '@/lib/emprendimientoPublico';

/**
 * Un emprendimiento en el listado de `/guia/emprendimientos` — B-831.
 *
 * ── Por qué es un componente de React y no markup en el `.astro` ──────────
 * Por lo mismo que `FilaDeActividad`: **la misma fila la pinta el build y la
 * pinta la island** después de hidratar con `/emprendimientos.json`. Con dos markups,
 * la lista cambia de aspecto al cargar el JSON —el parpadeo que el §6.3 evita— y
 * cualquier corrección hay que hacerla dos veces (la clase de B-88).
 *
 * ── El logo, chico, al lado del nombre — B-2259 ──────────────────────────
 * Hasta el 2026-12-07 el listado no tenía imágenes, como el de la agenda. El
 * dueño pidió ver el logo de cada emprendimiento: es la única imagen que lleva
 * (`MAXIMO_IMAGENES_EMPRENDIMIENTO`) y en un directorio de marcas chicas es lo que
 * se reconoce. Va a 56 px, `loading="lazy"` y con `width`/`height` para no mover
 * la página al cargar; `alt=""` porque el nombre está al lado y leerlo dos veces
 * no suma. Sin logo, la fila queda como antes.
 *
 * Es puro: recibe la ficha ya armada por `emprendimientoPublico.ts` y no deriva nada
 * del documento. No importa nada de `components/admin/`, que es lo que
 * `tests/bundle-panel.test.ts` verifica de todo lo que llega a una página pública.
 */
export function FichaDeEmprendimientoFila({ ficha }: { ficha: FichaDeEmprendimiento }) {
  return (
    <li className={`flex min-w-0 flex-col p-5 sm:p-6 ${claseBloque}`}>
      {/*
        B-967 — el mismo renglón que la ficha, con la regla de CABA. Acá **sin
        enlaces**: la fila entera ya lleva al detalle, y un `<a>` adentro de otro
        sería un ancla anidada — el mismo criterio que la cartelera.
      */}
      <p className={claseRotulo}>
        {[...ficha.zona.map((p) => p.texto), ficha.rubros.join(', ')].filter(Boolean).join(' · ')}
      </p>

      <div className="mt-1 flex items-center gap-3">
        {ficha.imagenes[0] && (
          <img
            src={ficha.imagenes[0].url}
            alt=""
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
            className="h-14 w-14 shrink-0 border border-borde bg-white object-contain"
          />
        )}
        <h2 className="headline-sm min-w-0 text-tinta">
          <a className={claseEnlace} href={ficha.ruta}>
            {ficha.nombre}
          </a>
        </h2>
      </div>

      <p className="body-sm mt-1 text-super">{ficha.direccion || 'Vende online'}</p>

      {ficha.descripcion && (
        <p className="body-md mt-3 max-w-[65ch] text-super">{ficha.descripcion}</p>
      )}
    </li>
  );
}
