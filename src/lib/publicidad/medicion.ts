/**
 * **Las señales que manda un banner: se vio, se tocó** — B-2231, D-1279,
 * tajada 3. Del lado del navegador; el contador es
 * `functions/contador-de-vidriera.js`.
 *
 * ── Qué viaja ─────────────────────────────────────────────────────────────
 * `{"t":"v"|"c","b":"ban_<uuid>","s":"<lugar>"}` y nada más: ni la página, ni
 * la hora, ni un identificador de quien mira. Sin cookies. Va por
 * `navigator.sendBeacon` a `/senal`, que es del mismo sitio (un rewrite de
 * Hosting a la Function): el link del banner es directo, sin redirección, y el
 * beacon no lo demora.
 *
 * ── No pasa por el consentimiento — D-1280, B-2238 ─────────────────────────
 * Cuenta también a quien rechazó Google Analytics: no deja cookie ni
 * identificador. El aviso de cookies lo dice, y
 * `tests/promesas-sobre-datos.test.ts` prohíbe prometer «ninguna medición»
 * mientras esta función mande sin mirar el consentimiento.
 *
 * ── Cuándo es una impresión ───────────────────────────────────────────────
 * Cuando **la mitad del banner estuvo a la vista durante un segundo seguido**
 * (`IntersectionObserver` con umbral 0,5). Un banner pintado debajo del pliegue
 * que nadie scrolleó no cuenta: es lo que hace honesto el número.
 *
 * ── Una por banner y por página ───────────────────────────────────────────
 * La marca va en `sessionStorage` con la ruta de la página: volver a la home en
 * la misma pestaña no suma otra vista del mismo banner, ni un doble clic suma
 * dos clics. Sin almacén usable (modo privado estricto), se recuerda en memoria
 * por la vida de la página. Es la única marca que deja, y se borra sola al
 * cerrar la pestaña.
 */
import type { IdDeSlot } from '@/lib/publicidad/slots';

/** La ruta del contador. Neutra, como `/vidriera.json`. */
export const RUTA_DE_LA_SENAL = '/senal';

export type TipoDeSenal = 'v' | 'c';

/** El cuerpo, con las tres claves que el contador acepta y ninguna más. */
export const cuerpoDeSenal = (t: TipoDeSenal, bannerId: string, slot: IdDeSlot): string =>
  JSON.stringify({ t, b: bannerId, s: slot });

export const claveDeSenal = (t: TipoDeSenal, bannerId: string, pagina: string): string =>
  `vidriera:${t}:${bannerId}:${pagina}`;

/** Lo mínimo de un almacén: `sessionStorage` o un doble del test. */
export interface Almacen {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const enMemoria = new Set<string>();

/** `sessionStorage` si se puede usar; si no, `null` y se recuerda en memoria. */
export const almacenDeLaSesion = (): Almacen | null => {
  try {
    const s = window.sessionStorage;
    const prueba = 'vidriera:prueba';
    s.setItem(prueba, '1');
    s.removeItem(prueba);
    return s;
  } catch {
    return null;
  }
};

/**
 * ¿Hay que mandar esta señal? Marca y contesta en el mismo paso: la segunda
 * llamada con la misma clave dice que no. Es lo que hace que un beacon
 * repetido no sume dos veces.
 */
export const primeraVez = (clave: string, almacen: Almacen | null): boolean => {
  try {
    if (almacen) {
      if (almacen.getItem(clave)) return false;
      almacen.setItem(clave, '1');
      return true;
    }
  } catch {
    // Un almacén que tira a mitad de camino cae a la memoria.
  }
  if (enMemoria.has(clave)) return false;
  enMemoria.add(clave);
  return true;
};

/** Para los tests. */
export const olvidarSenales = (): void => enMemoria.clear();

export const mandarSenal = (
  t: TipoDeSenal,
  bannerId: string,
  slot: IdDeSlot,
  {
    pagina = typeof location !== 'undefined' ? location.pathname : '/',
    almacen = almacenDeLaSesion(),
    beacon = (url: string, datos: Blob) =>
      typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
        ? navigator.sendBeacon(url, datos)
        : false,
  }: {
    pagina?: string;
    almacen?: Almacen | null;
    beacon?: (url: string, datos: Blob) => boolean;
  } = {},
): boolean => {
  if (!primeraVez(claveDeSenal(t, bannerId, pagina), almacen)) return false;
  // `text/plain`: un `application/json` en un beacon pide preflight y algunos
  // navegadores lo descartan en silencio.
  return beacon(RUTA_DE_LA_SENAL, new Blob([cuerpoDeSenal(t, bannerId, slot)], { type: 'text/plain' }));
};

/** La mitad del banner, durante un segundo. */
export const UMBRAL_VISIBLE = 0.5;
export const TIEMPO_VISIBLE_MS = 1000;

/**
 * Llama a `alVerse` una vez, cuando el elemento estuvo la mitad a la vista
 * durante un segundo seguido. Devuelve con qué dejar de mirar.
 */
export const observarVista = (el: Element, alVerse: () => void): (() => void) => {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  let reloj: ReturnType<typeof setTimeout> | null = null;
  const io = new IntersectionObserver(
    (entradas) => {
      const visible = entradas.some((e) => e.intersectionRatio >= UMBRAL_VISIBLE);
      if (visible && reloj === null) {
        reloj = setTimeout(() => {
          io.disconnect();
          alVerse();
        }, TIEMPO_VISIBLE_MS);
      } else if (!visible && reloj !== null) {
        clearTimeout(reloj);
        reloj = null;
      }
    },
    { threshold: [0, UMBRAL_VISIBLE, 1] },
  );
  io.observe(el);
  return () => {
    if (reloj !== null) clearTimeout(reloj);
    io.disconnect();
  };
};
