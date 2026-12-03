import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { directorioPorId, type IdDirectorio } from '@/lib/directorios';
import { PESTANIAS_DE_ESPACIOS } from '@/lib/registroDeVistas';

/**
 * **Espacios: una pantalla con una pestaña por directorio** — B-2243.
 *
 * Cada pestaña sigue siendo **su propia pantalla del router** (`librerias`,
 * `lugares`…), así que los links por hash (`/admin#lugares`) siguen abriendo
 * cada una, y el formulario de una ficha sigue siendo su propia vista con el
 * aviso de salida (B-35). Lo que cambia es que se ven juntas: el menú dice
 * «Espacios» una vez y adentro se pasa de una a otra.
 *
 * El patrón es el completo de WAI-ARIA APG, como `EstadisticasPanel`: `tablist`,
 * `tab` con `aria-selected` y `aria-controls`, foco itinerante (solo la activa
 * entra con Tab) y flechas, Inicio y Fin con activación automática. Las
 * pestañas salen de `DIRECTORIOS`: un directorio nuevo aparece solo.
 */
interface Props {
  actual: IdDirectorio;
  irA: (id: IdDirectorio) => void;
  children: ReactNode;
}

export function PestaniasDeEspacios({ actual, irA, children }: Props) {
  const idBase = useId();
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const idTab = (id: IdDirectorio) => `${idBase}-tab-${id}`;
  const idPanel = `${idBase}-panel`;

  const alTecla = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = PESTANIAS_DE_ESPACIOS.length;
    let siguiente: number | null = null;
    if (e.key === 'ArrowRight') siguiente = (i + 1) % n;
    else if (e.key === 'ArrowLeft') siguiente = (i - 1 + n) % n;
    else if (e.key === 'Home') siguiente = 0;
    else if (e.key === 'End') siguiente = n - 1;
    if (siguiente === null) return;
    e.preventDefault();
    irA(PESTANIAS_DE_ESPACIOS[siguiente]!);
    botones.current[siguiente]?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Secciones de Espacios"
        className="flex gap-1 overflow-x-auto border-b border-borde"
      >
        {PESTANIAS_DE_ESPACIOS.map((id, i) => {
          const activa = id === actual;
          return (
            <button
              key={id}
              ref={(el) => {
                botones.current[i] = el;
              }}
              type="button"
              role="tab"
              id={idTab(id)}
              aria-selected={activa}
              aria-controls={idPanel}
              tabIndex={activa ? 0 : -1}
              onClick={() => irA(id)}
              onKeyDown={alTecla(i)}
              className={`-mb-px min-h-touch shrink-0 border-b-2 px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-acento ${
                activa
                  ? 'border-acento text-tinta'
                  : 'border-transparent text-tinta/65 hover:border-borde hover:text-tinta'
              }`}
            >
              {directorioPorId(id)?.tituloCorto}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={idPanel} aria-labelledby={idTab(actual)}>
        {children}
      </div>
    </div>
  );
}
