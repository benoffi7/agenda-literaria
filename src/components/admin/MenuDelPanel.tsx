import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  GRUPOS_DEL_MENU,
  REGISTRO_DE_VISTAS,
  grupoDeLaVista,
  tiposDeVistaQue,
  type GrupoDelMenu,
  type TipoDeVista,
} from '@/lib/registroDeVistas';
import { puedeVer, type RolDelPanel } from '@/lib/rolDelPanel';

/**
 * **El menú del panel, en todas las pantallas** — B-2243 (revisión de UX del
 * 2026-12-03). Hasta acá el menú existía solo en el listado: ~15 botones grises
 * sin orden, que desaparecían al entrar a cualquier otra pantalla.
 *
 * Seis grupos, de `GRUPOS_DEL_MENU` (`lib/registroDeVistas.ts`), con lo que cada
 * rol puede ver (`puedeVer`): el publicador ve Agenda y Cuenta. Un grupo de una
 * sola pantalla («Para revisar», «Espacios», «Estadísticas») es un botón que va
 * directo; los demás abren una lista. En la PC es una fila; en el celular la
 * misma fila se parte en dos renglones y las listas se abren debajo.
 *
 * **Toda navegación pasa por `irA`**, que el chasis envuelve en `salirDe`: con el
 * menú visible adentro de un formulario, tocar «Calendario» sin guardar avisa
 * igual que «Volver» (B-35).
 *
 * Es estático en el chunk del login: solo importa módulos puros. Los números
 * (lo que espera en «Para revisar») llegan por `badges`, diferidos.
 */
interface Props {
  rol: RolDelPanel;
  /** La pantalla abierta: marca su grupo. */
  actual: TipoDeVista;
  irA: (tipo: TipoDeVista) => void;
  /** El número de una entrada, si tiene. Son componentes diferidos (`diferidas.tsx`). */
  badges: Partial<Record<TipoDeVista, ReactNode>>;
  /** Lo que va en «Cuenta» además de sus pantallas: las preferencias, la versión, salir. */
  cuenta: ReactNode;
  /** Lo que queda siempre a la vista, a la derecha: «+ Nueva actividad» y «Ayuda». */
  aLaMano: ReactNode;
}

const claseGrupo =
  'min-h-touch flex shrink-0 items-center gap-1 rounded-md px-3 text-sm ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-acento';

export function MenuDelPanel({ rol, actual, irA, badges, cuenta, aLaMano }: Props) {
  const [abierto, setAbierto] = useState<GrupoDelMenu | null>(null);
  const raiz = useRef<HTMLElement>(null);
  const idBase = useId();
  const grupoActual = grupoDeLaVista(actual);

  // Cerrar al tocar afuera o con Escape: una lista abierta tapa la pantalla.
  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierto(null);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(null);
    };
    document.addEventListener('mousedown', afuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', afuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  const ir = (tipo: TipoDeVista) => {
    setAbierto(null);
    irA(tipo);
  };

  return (
    <nav
      ref={raiz}
      aria-label="Secciones del panel"
      className="relative flex flex-wrap items-center gap-1 border-b border-borde pb-2"
    >
      {GRUPOS_DEL_MENU.map((g) => {
        // Las pantallas del grupo que este rol ve, en el orden del registro.
        const entradas = tiposDeVistaQue((v) => v.menu?.grupo === g.id).filter((t) =>
          puedeVer(rol, t),
        );
        const conCuenta = g.id === 'cuenta';
        if (entradas.length === 0 && !conCuenta) return null;
        const marcado = grupoActual === g.id;
        // Marcado con regla y peso, no solo con color (`aria-current` lo dice a quien escucha).
        const clase = `${claseGrupo} border-b-2 ${
          marcado
            ? 'border-acento font-semibold text-tinta'
            : 'border-transparent text-tinta/80 hover:bg-black/5'
        }`;

        // Un grupo directo va a su primera pantalla sin abrir nada.
        if (g.directo && entradas[0]) {
          const destino = entradas[0];
          return (
            <button
              key={g.id}
              type="button"
              aria-current={marcado ? 'page' : undefined}
              onClick={() => ir(destino)}
              className={clase}
            >
              {g.titulo}
              {badges[destino]}
            </button>
          );
        }

        const idLista = `${idBase}-${g.id}`;
        const estaAbierto = abierto === g.id;
        return (
          <div key={g.id} className="relative">
            <button
              type="button"
              aria-expanded={estaAbierto}
              aria-controls={idLista}
              onClick={() => setAbierto(estaAbierto ? null : g.id)}
              className={clase}
            >
              {g.titulo}
              <span aria-hidden="true" className="text-xs">
                ▾
              </span>
            </button>
            {estaAbierto && (
              <div
                id={idLista}
                className="absolute left-0 top-full z-30 mt-1 flex min-w-56 flex-col gap-1 rounded-md border border-borde bg-white p-2 shadow-lg"
              >
                {entradas.map((t) => {
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-current={actual === t ? 'page' : undefined}
                      onClick={() => ir(t)}
                      className={`flex min-h-touch items-center rounded-sm px-3 text-left text-sm hover:bg-black/5 ${
                        actual === t ? 'font-semibold text-acento' : 'text-tinta'
                      }`}
                    >
                      {REGISTRO_DE_VISTAS[t].menu?.etiqueta}
                      {badges[t]}
                    </button>
                  );
                })}
                {conCuenta && (
                  <div className="mt-1 flex flex-col gap-2 border-t border-borde pt-2">{cuenta}</div>
                )}
              </div>
            )}
          </div>
        );
      })}
      <div className="ml-auto flex flex-wrap items-center gap-2">{aLaMano}</div>
    </nav>
  );
}
