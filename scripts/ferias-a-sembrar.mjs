/**
 * **Qué ferias de `datos/ferias-gcba.json` se escriben, y con qué forma** —
 * B-2230. La mitad pura de `sembrar-ferias.mjs`: sin Firestore, para que el test
 * la pueda mirar sin hablar con ninguna base (el corte de
 * `efemerides-a-importar.mjs`).
 *
 * El archivo son las ocho ferias de la página de la Ciudad
 * (<https://buenosaires.gob.ar/gcaba_historico/ferias-de-libros>, leída el
 * 2026-11-30). Todas en CABA, así que llevan barrio y no ciudad (D-710). Sin
 * coordenadas (se pegan desde Google Maps, D-46) y sin puestos: los suma el
 * equipo desde el panel.
 *
 * `documentoDeFeria` arma **el mismo documento que `formAFeria`** del panel
 * (`src/lib/feria-schema.ts`), y eso lo ata `tests/ferias-a-sembrar.test.ts`
 * comparando los dos: el Admin SDK no pasa por las reglas, así que lo único que
 * garantiza la forma es esa comparación.
 */
import { normalize } from '../functions/busqueda.js';
import { desSlug } from '../functions/calendario.js';
import { SLUG_CABA } from '../functions/geografia.js';

/** Con qué estado nacen: publicadas, porque los datos son los de la Ciudad. */
export const ESTADO_DE_LA_SIEMBRA = 'publicado';

/** Lo mismo que `searchTextDeFeria`, sin puestos (las sembradas no tienen). */
const searchText = (e) =>
  normalize(
    [
      e.nombre,
      e.descripcion,
      e.direccion,
      ...[e.barrio, SLUG_CABA, SLUG_CABA].flatMap((slug) => (slug ? [slug, desSlug(slug)] : [])),
    ].join(' '),
  )
    .trim()
    .slice(0, 4000);

const oNull = (s) => (s && s.trim() ? s.trim() : null);

/** Una entrada del archivo → el documento, sin `creadoEn` (lo pone el script). */
export const documentoDeFeria = (e) => ({
  nombre: e.nombre.trim(),
  slug: e.slug,
  descripcion: oNull(e.descripcion),
  imagenes: [],
  direccion: e.direccion.trim(),
  provincia: SLUG_CABA,
  barrio: e.barrio,
  ciudad: SLUG_CABA,
  geo: null,
  dias: oNull(e.dias),
  horario: {
    otonoInvierno: oNull(e.horario.otonoInvierno),
    primaveraVerano: oNull(e.horario.primaveraVerano),
  },
  puestos: [],
  estado: ESTADO_DE_LA_SIEMBRA,
  origen: 'panel',
  searchText: searchText({ ...e, descripcion: e.descripcion ?? '' }),
  revision: { porUid: null, en: null, motivo: null },
});

/**
 * El reparto: las que se escriben y las que ya están (por slug). **Idempotente**:
 * una feria cuyo slug ya está en la base no se toca, así que correrlo dos veces
 * no duplica nada ni pisa lo que el equipo haya editado.
 *
 * @param {Array<{slug: string}>} entradas
 * @param {Iterable<string>} slugsExistentes
 */
export const aSembrar = (entradas, slugsExistentes) => {
  const enLaBase = new Set(slugsExistentes);
  return {
    nuevas: entradas.filter((e) => !enLaBase.has(e.slug)),
    yaEstan: entradas.filter((e) => enLaBase.has(e.slug)),
  };
};

/**
 * Los barrios que la taxonomía no tiene todavía, con su etiqueta. Sin esto la
 * ficha mostraría el slug crudo («san-nicolas») hasta que alguien lo cargue.
 *
 * @param {Array<{barrio: string, barrioLabel: string}>} entradas
 * @param {Array<{slug: string}>} valores  los de `/opciones/barrio`
 */
export const barriosQueFaltan = (entradas, valores) => {
  const hay = new Set(valores.map((v) => v.slug));
  const faltan = new Map();
  for (const e of entradas) if (!hay.has(e.barrio)) faltan.set(e.barrio, e.barrioLabel);
  return [...faltan].map(([slug, label]) => ({ slug, label }));
};
