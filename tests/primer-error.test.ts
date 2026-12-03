import { describe, expect, it } from 'vitest';
import { textoDeFaltantes } from '@/components/publico/primerError';

/** **Los formularios públicos nombran lo que falta** — B-2243. */
describe('textoDeFaltantes', () => {
  it('nombra los campos, sin el asterisco de obligatorio y sin repetir', () => {
    expect(textoDeFaltantes(['¿Cómo se llama?*', 'Barrio', 'Barrio', 'Tu contacto'])).toBe(
      'Falta completar o corregir: ¿Cómo se llama?, Barrio y Tu contacto. Te llevamos al primero.',
    );
    expect(textoDeFaltantes(['Mail'])).toBe(
      'Falta completar o corregir: Mail. Te llevamos al primero.',
    );
  });

  it('sin rótulos, no promete «abajo»: dice que están marcados', () => {
    expect(textoDeFaltantes([])).toBe('Faltan algunas cosas. Están marcadas en rojo.');
  });
});
