import { tiposDeVistaQue, type TipoDeVista } from '@/lib/registroDeVistas';
/**
 * **Un link por sección del panel** — pedido del dueño (2026-12-03): «quiero
 * compartir lo de estadísticas sin hacer captura y decirle "entrá en
 * estadísticas"».
 *
 * El panel no tiene router de URL: la pantalla abierta es un estado de React
 * (`vista` en `AdminApp`). Esto la refleja en el **hash** —`/admin#estadisticas`,
 * `/admin#estadisticas/sitio-publico`— y la lee de vuelta al entrar. Hash y no
 * ruta porque Hosting sirve `/admin` como una sola página: un `/admin/estadisticas`
 * pediría un rewrite nuevo, y el hash no viaja al servidor.
 *
 * ── Solo las pantallas que se abren sin nada adentro ─────────────────────
 * Un formulario necesita su documento (`{ tipo: 'editar', actividad }`), y poner
 * un id en el link sería abrir otra discusión (qué pasa si no existe, si es de
 * otra cuenta). Las que entran acá son las que el listado abre con un botón. El
 * permiso lo sigue decidiendo `puedeVer`: un link a una pantalla que el rol no ve
 * abre el listado, igual que antes.
 *
 * Es puro: lo prueba `tests/enlace-del-panel.test.ts`.
 */

/** B-2241 — las que el registro marca con `enlace`: un directorio nuevo tiene su link solo. */
export const VISTAS_CON_ENLACE: readonly TipoDeVista[] = tiposDeVistaQue((v) => v.enlace);
export type VistaConEnlace = TipoDeVista;

const esVistaConEnlace = (t: string): t is VistaConEnlace =>
  (VISTAS_CON_ENLACE as readonly string[]).includes(t);

/** `'#estadisticas/sitio-publico'` → `{ tipo: 'estadisticas', sub: 'sitio-publico' }`. */
export const vistaDelHash = (hash: string): { tipo: VistaConEnlace; sub: string } | null => {
  const [tipo = '', sub = ''] = hash.replace(/^#/, '').split('/');
  return esVistaConEnlace(tipo) ? { tipo, sub } : null;
};

/**
 * El hash que corresponde a una pantalla. `''` para el listado (la portada del
 * panel no lleva nada) y `null` para un formulario: ahí no se toca el hash.
 */
export const hashDeVista = (tipo: string, sub = ''): string | null => {
  if (tipo === 'lista') return '';
  if (!esVistaConEnlace(tipo)) return null;
  return sub ? `#${tipo}/${sub}` : `#${tipo}`;
};

/**
 * Escribe el hash **sin** agregar una entrada al historial: el «atrás» del
 * navegador sigue sacando del panel, como antes. Sin `window` (tests) no hace
 * nada.
 */
export const escribirHash = (hash: string): void => {
  const w = globalThis.window;
  if (!w) return;
  if (w.location.hash === hash || (hash === '' && !w.location.hash)) return;
  w.history.replaceState(null, '', `${w.location.pathname}${w.location.search}${hash}`);
};

/*
 * **El link a una actividad** — pedido del dueño (2026-12-05): «en el
 * calendario, cuando hacés click en una actividad, que sea en una pestaña
 * nueva». Una pestaña nueva arranca el panel de cero, así que la actividad
 * viaja en el link: `/admin#actividad/<id>`, y con el día del calendario desde
 * el que se abrió, `/admin#actividad/<id>/2026-12-09` — es a donde lleva
 * «Volver» en esa pestaña.
 *
 * Las dos dudas que el comentario de arriba dejaba abiertas se resuelven así:
 * si el documento no existe, o la cuenta no lo puede leer (las reglas de
 * Firestore deciden, D-128/D-690), el panel abre el listado y borra el hash.
 * El permiso de **editar** lo sigue decidiendo el formulario (`esSoloLectura`).
 *
 * `actividad` no es una pantalla del registro, así que no choca con
 * `vistaDelHash`, que para este hash devuelve `null`.
 */
const PREFIJO_ACTIVIDAD = '#actividad/';
const ES_DIA = /^\d{4}-\d{2}-\d{2}$/;

/** `('abc123', '2026-12-09')` → `'#actividad/abc123/2026-12-09'`. */
export const hashDeActividad = (id: string, dia?: string | null): string =>
  `${PREFIJO_ACTIVIDAD}${encodeURIComponent(id)}${dia && ES_DIA.test(dia) ? `/${dia}` : ''}`;

/** `'#actividad/abc123/2026-12-09'` → `{ id: 'abc123', dia: '2026-12-09' }`; otro hash, `null`. */
export const actividadDelHash = (hash: string): { id: string; dia: string | null } | null => {
  if (!hash.startsWith(PREFIJO_ACTIVIDAD)) return null;
  const [crudo = '', dia, ...sobra] = hash.slice(PREFIJO_ACTIVIDAD.length).split('/');
  if (!crudo || sobra.length > 0 || (dia !== undefined && !ES_DIA.test(dia))) return null;
  try {
    const id = decodeURIComponent(crudo);
    return id ? { id, dia: dia ?? null } : null;
  } catch {
    return null;
  }
};
