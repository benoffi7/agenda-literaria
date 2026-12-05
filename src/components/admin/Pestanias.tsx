import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

/**
 * **Pestañas del panel con el patrón completo de WAI-ARIA APG** — B-2242.
 *
 * Nace de `PestaniasDeEspacios` (B-2243) para que Publicidad no tenga que copiarlo:
 * `tablist`, `tab` con `aria-selected` y `aria-controls`, foco itinerante (solo la
 * activa entra con Tab), flechas, Inicio y Fin con activación automática, y un
 * único `tabpanel` etiquetado por la pestaña activa. Una copia por pantalla es
 * cómo Publicidad terminó con `role="tab"` sin nada de lo demás.
 *
 * Es genérico sobre el id: cada pantalla pasa sus pestañas como `[id, texto]`.
 */
interface Props<T extends string> {
  /** Lo que el lector de pantalla dice del grupo de pestañas. */
  etiqueta: string;
  pestanias: readonly (readonly [T, string])[];
  actual: T;
  irA: (id: T) => void;
  children: ReactNode;
  /**
   * B-2252 — sin la fila de pestañas, pero con el mismo árbol: el contenido no
   * se remonta al esconderlas. Lo usa Espacios con el formulario de una ficha
   * abierto, para que la bandeja de abajo siga montada.
   */
  oculta?: boolean;
}

export function Pestanias<T extends string>({
  etiqueta,
  pestanias,
  actual,
  irA,
  children,
  oculta = false,
}: Props<T>) {
  const idBase = useId();
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const idTab = (id: T) => `${idBase}-tab-${id}`;
  const idPanel = `${idBase}-panel`;

  const alTecla = (i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = pestanias.length;
    let siguiente: number | null = null;
    if (e.key === 'ArrowRight') siguiente = (i + 1) % n;
    else if (e.key === 'ArrowLeft') siguiente = (i - 1 + n) % n;
    else if (e.key === 'Home') siguiente = 0;
    else if (e.key === 'End') siguiente = n - 1;
    if (siguiente === null) return;
    e.preventDefault();
    irA(pestanias[siguiente]![0]);
    botones.current[siguiente]?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        hidden={oculta}
        role="tablist"
        aria-label={etiqueta}
        className="flex gap-1 overflow-x-auto border-b border-borde"
      >
        {pestanias.map(([id, texto], i) => {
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
              {texto}
            </button>
          );
        })}
      </div>
      <div
        role={oculta ? undefined : 'tabpanel'}
        id={idPanel}
        aria-labelledby={oculta ? undefined : idTab(actual)}
      >
        {children}
      </div>
    </div>
  );
}
