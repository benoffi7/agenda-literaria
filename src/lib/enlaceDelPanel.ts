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

export const VISTAS_CON_ENLACE = [
  'calendario',
  'reportes',
  'taxonomias',
  'estadisticas',
  'propuestas',
  'librerias',
  'suscripciones',
  'lugares',
  'bibliotecas',
  'emprendimientos',
  'efemerides',
  'boletin',
  'faltantes',
  'publicidad',
] as const;
export type VistaConEnlace = (typeof VISTAS_CON_ENLACE)[number];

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
