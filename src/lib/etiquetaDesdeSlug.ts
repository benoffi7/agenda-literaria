/**
 * **La etiqueta que se le puede adivinar a un slug** — B-2259.
 *
 * El formulario público de las guías no da de alta etiquetas (lo explica
 * `components/publico/CampoDeTaxonomia`): lo que se tipea en «Otro…» viaja
 * **slugueado** en la ficha, y la etiqueta la da de alta el admin al publicar.
 * Si nadie la tipeaba en el panel, no se daba de alta nunca, y el sitio mostraba
 * el slug: «lomas-del-mirador». Esto la reconstruye para que el panel la dé de
 * alta sola al guardar.
 *
 * Es una adivinanza y se sabe: los acentos no vuelven («moron» queda «Moron»).
 * Se corrige renombrándola en Taxonomías, y como el slug no cambia, la ficha no
 * se toca. Lo que sí garantiza: `slugify(etiquetaDesdeSlug(s)) === s`, así que
 * `upsertOpcion` cae en el mismo slug y no crea otro.
 */
const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'en']);

export const etiquetaDesdeSlug = (slug: string): string =>
  slug
    .split('-')
    .filter(Boolean)
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
