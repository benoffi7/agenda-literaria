/**
 * **El foco no se pierde al subir ni al quitar el logo** — B-2242 (WCAG 2.4.3 y
 * 4.1.3), en `/guia/emprendimientos/sumar`.
 *
 * Antes el campo de archivo se desmontaba al subir y se volvía a montar al
 * quitar: quien usa teclado quedaba en el `body` las dos veces. Y «Subiendo…» /
 * «Subiste…» aparecían sin anunciarse, con el foco en otro lado.
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/enviar-propuesta', () => ({
  subirImagenDePropuesta: vi.fn(async () => 'propuestas/abc.png'),
}));

import { SumarEmprendimiento } from '@/components/publico/SumarEmprendimiento';

beforeAll(() => {
  // jsdom no trae `createObjectURL`; la miniatura local lo usa.
  URL.createObjectURL ??= () => 'blob:prueba';
  URL.revokeObjectURL ??= () => {};
});
afterEach(cleanup);

const dibujar = () =>
  render(
    <SumarEmprendimiento
      barriosOfrecidos={[{ slug: 'palermo', label: 'Palermo' }]}
      provinciasOfrecidas={[{ slug: 'caba', label: 'CABA' }]}
      ciudadesOfrecidas={[{ slug: 'caba', label: 'CABA' }]}
      rubrosOfrecidos={[{ slug: 'fanzines', label: 'Fanzines' }]}
    />,
  );

describe('el logo de un emprendimiento — B-2242', () => {
  it('al subir, el foco va a «Quitar» y se anuncia; al quitar, vuelve al mismo campo', async () => {
    dibujar();
    const campo = screen.getByLabelText('Logo') as HTMLInputElement;
    const archivo = new File(['x'], 'logo.png', { type: 'image/png' });
    await userEvent.upload(campo, archivo);

    const quitar = await screen.findByRole('button', { name: 'Quitar' });
    await waitFor(() => expect(document.activeElement).toBe(quitar));
    const vivo = document.querySelector('[aria-live="polite"]');
    expect(vivo?.textContent).toBe('Subiste «logo.png».');
    // El campo no se desmontó: está oculto, y es el mismo nodo.
    expect(campo.isConnected).toBe(true);
    expect(campo.hidden).toBe(true);

    await userEvent.click(quitar);
    await waitFor(() => expect(document.activeElement).toBe(campo));
    expect(campo.hidden).toBe(false);
    expect(campo.value).toBe('');
  });
});
