/**
 * **Las señales que manda un banner: se vio, se tocó** — B-2231, D-1279,
 * tajada 3. Del lado del navegador; el contador es
 * `functions/contador-de-vidriera.js`.
 *
 * ── Qué viaja ─────────────────────────────────────────────────────────────
 * `{"t":"v"|"c","b":"ban_<uuid>","s":"<lugar>"}` y nada más: ni la página, ni
 * la hora, ni un identificador de quien mira. Sin cookies. Va por un `fetch`
 * con `keepalive` a `/senal`, que es del mismo sitio (un rewrite de Hosting a la
 * Function): el link del banner es directo, sin redirección, y la señal no lo
 * demora.
 *
 * **Sin `Referer` ni credenciales** (B-2239): `sendBeacon` mandaba la URL entera
 * de la página —con la búsqueda `?q=`— y Cloud Run la loguea junto a la IP. El
 * `fetch` va con `referrerPolicy: 'no-referrer'` y `credentials: 'omit'`, y el
 * cuerpo es un string, o sea `text/plain`: un pedido simple, sin preflight. El
 * `mode` queda en el de siempre a propósito: con otro, el navegador manda
 * `Origin: null` y el contador lo rechazaría (igual acepta `Sec-Fetch-Site:
 * same-origin` como respaldo).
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

/**
 * Las opciones del `fetch` de la señal. Exportadas para que el test las fije:
 * cada una es una promesa de privacidad o de que la señal llegue.
 */
export const OPCIONES_DE_LA_SENAL = Object.freeze({
  method: 'POST',
  keepalive: true,
  referrerPolicy: 'no-referrer',
  credentials: 'omit',
} as const satisfies RequestInit);

/** Manda el cuerpo. `false` si no hay `fetch`; un error de red se traga. */
export const enviarSenal = (url: string, cuerpo: string): boolean => {
  if (typeof fetch !== 'function') return false;
  // Un string como cuerpo es `text/plain;charset=UTF-8`: un pedido simple.
  fetch(url, { ...OPCIONES_DE_LA_SENAL, body: cuerpo }).catch(() => {});
  return true;
};

export const mandarSenal = (
  t: TipoDeSenal,
  bannerId: string,
  slot: IdDeSlot,
  {
    pagina = typeof location !== 'undefined' ? location.pathname : '/',
    almacen = almacenDeLaSesion(),
    enviar = enviarSenal,
  }: {
    pagina?: string;
    almacen?: Almacen | null;
    enviar?: (url: string, cuerpo: string) => boolean;
  } = {},
): boolean => {
  if (!primeraVez(claveDeSenal(t, bannerId, pagina), almacen)) return false;
  return enviar(RUTA_DE_LA_SENAL, cuerpoDeSenal(t, bannerId, slot));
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
