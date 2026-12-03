/**
 * **`Campo` ata la ayuda y el error al control** — B-2242 (WCAG 1.3.1 y 3.3.1).
 *
 * Antes el control no sabía de su ayuda ni de su error: un lector de pantalla
 * los leía solo si la persona recorría el texto de alrededor, y el error era un
 * `role="alert"` por campo —cinco errores, cinco interrupciones pisándose—.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Campo } from '@/components/campos/Campo';

afterEach(cleanup);

describe('Campo — aria-describedby y aria-invalid', () => {
  it('la ayuda describe al control, y sin error no hay aria-invalid', () => {
    render(
      <Campo label="Nombre" htmlFor="nombre" ayuda="Como lo dice el cartel">
        <input id="nombre" />
      </Campo>,
    );
    const input = screen.getByLabelText('Nombre');
    expect(input.getAttribute('aria-describedby')).toBe('nombre-ayuda');
    expect(document.getElementById('nombre-ayuda')?.textContent).toBe('Como lo dice el cartel');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('con error, lo describe el error, queda inválido, y no hay un alert por campo', () => {
    const { rerender } = render(
      <Campo label="Nombre" htmlFor="nombre" ayuda="Ayuda" error="Falta el nombre">
        <input id="nombre" aria-describedby="otro" />
      </Campo>,
    );
    const input = screen.getByLabelText('Nombre');
    expect(input.getAttribute('aria-describedby')).toBe('otro nombre-error');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.queryByRole('alert')).toBeNull();

    // Al corregirlo vuelve la ayuda y se va el aria-invalid; lo propio queda.
    rerender(
      <Campo label="Nombre" htmlFor="nombre" ayuda="Ayuda">
        <input id="nombre" aria-describedby="otro" />
      </Campo>,
    );
    expect(input.getAttribute('aria-describedby')).toBe('otro nombre-ayuda');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('encuentra el control aunque no sea el hijo directo', () => {
    render(
      <Campo label="Web" htmlFor="web" error="No es una dirección">
        <div>
          <input id="web" />
          <button type="button">Probar</button>
        </div>
      </Campo>,
    );
    expect(screen.getByLabelText('Web').getAttribute('aria-describedby')).toBe('web-error');
  });

  it('un aria-invalid que el control trae por su cuenta no se lo saca', () => {
    render(
      <Campo label="Hora" htmlFor="hora">
        <input id="hora" aria-invalid="true" />
      </Campo>,
    );
    expect(screen.getByLabelText('Hora').getAttribute('aria-invalid')).toBe('true');
  });

  it('como grupo, lo describe el role=group', () => {
    render(
      <Campo label="Modalidad" htmlFor="modalidad" comoGrupo error="Elegí una">
        <button type="button">Presencial</button>
      </Campo>,
    );
    expect(screen.getByRole('group', { name: 'Modalidad' }).getAttribute('aria-describedby')).toBe(
      'modalidad-error',
    );
  });
});
