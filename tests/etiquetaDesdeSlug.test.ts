import { describe, expect, it } from 'vitest';
import { etiquetaDesdeSlug } from '@/lib/etiquetaDesdeSlug';
import { slugify } from '@/lib/slugify';

/** B-2259 — la etiqueta adivinada de lo que llegó slugueado del formulario público. */
describe('etiquetaDesdeSlug', () => {
  it('arma una etiqueta legible, con los conectores en minúscula', () => {
    expect(etiquetaDesdeSlug('lomas-del-mirador')).toBe('Lomas del Mirador');
    expect(etiquetaDesdeSlug('buenos-aires')).toBe('Buenos Aires');
    expect(etiquetaDesdeSlug('villa-de-los-patricios')).toBe('Villa de los Patricios');
    expect(etiquetaDesdeSlug('la-plata')).toBe('La Plata');
  });

  it('vuelve al mismo slug, así upsertOpcion no crea otro', () => {
    for (const s of ['lomas-del-mirador', 'la-plata', 'san-isidro', 'villa-urquiza', '9-de-julio']) {
      expect(slugify(etiquetaDesdeSlug(s))).toBe(s);
    }
  });
});
