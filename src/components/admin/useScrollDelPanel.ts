import { useEffect, useLayoutEffect, useRef } from 'react';
import { tieneFormulario } from '@/lib/salida-del-panel';

/**
 * **Volver a una lista larga y caer donde estabas** — B-2255.
 *
 * El panel cambia de pantalla sin cambiar de página, así que el navegador no
 * restaura el scroll como lo haría con el «atrás»: abrir la tarjeta 30 del
 * listado y cancelar dejaba arriba de todo, y además el foco al título (B-2242)
 * llevaba ahí.
 *
 * Cómo:
 *  - un `scroll` pasivo anota la posición de la pantalla abierta, si no es un
 *    formulario. La pantalla abierta se actualiza en un **layout effect**, antes
 *    de que el navegador recorte el scroll al achicarse la página: ese recorte
 *    queda anotado a la pantalla nueva, no a la que se deja;
 *  - al volver **de un formulario** a una pantalla con posición anotada, se la
 *    restaura. Con reintentos durante unos segundos, porque la lista se pinta
 *    cuando termina de leer y antes de eso la página no es tan alta; y se
 *    abandona apenas la persona toca la rueda, la pantalla o una tecla;
 *  - devuelve si la vista que se acaba de abrir se está restaurando, para que
 *    el foco al título vaya con `preventScroll` y no deshaga lo de arriba.
 *
 * Es estado de una sola pestaña y no se persiste, como `useEstadoRecordado`.
 */
export function useScrollDelPanel(tipo: string): { restaurando: { current: boolean } } {
  const posiciones = useRef(new Map<string, number>());
  const actual = useRef<string | null>(null);
  const restaurando = useRef(false);

  useLayoutEffect(() => {
    const anterior = actual.current;
    actual.current = tipo;
    const y = posiciones.current.get(tipo) ?? 0;
    restaurando.current =
      anterior !== null && tieneFormulario(anterior) && !tieneFormulario(tipo) && y > 0;
    if (!restaurando.current || typeof window === 'undefined') return;

    let intentos = 0;
    const parar = () => {
      clearInterval(t);
      for (const ev of ['wheel', 'touchstart', 'keydown'] as const)
        window.removeEventListener(ev, parar);
    };
    const t = setInterval(() => {
      window.scrollTo(0, y);
      if (Math.abs(window.scrollY - y) < 2 || ++intentos >= 30) parar();
    }, 100);
    window.scrollTo(0, y);
    for (const ev of ['wheel', 'touchstart', 'keydown'] as const)
      window.addEventListener(ev, parar, { passive: true });
    return parar;
  }, [tipo]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const anotar = () => {
      const t = actual.current;
      if (t && !tieneFormulario(t)) posiciones.current.set(t, window.scrollY);
    };
    window.addEventListener('scroll', anotar, { passive: true });
    return () => window.removeEventListener('scroll', anotar);
  }, []);

  return { restaurando };
}
