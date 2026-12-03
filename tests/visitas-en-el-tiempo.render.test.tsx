/**
 * «Las visitas en el tiempo» — el gráfico de líneas de B-2236, renderizado.
 *
 * Lo que se cuida acá es el cableado: que los filtros cambien lo que se suma, que
 * una agrupación que el período no admite quede deshabilitada, y que la tabla
 * tenga los números para quien no ve el gráfico. Las cuentas están cubiertas
 * puras en `tests/serie-del-sitio.test.ts`.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { VisitasEnElTiempo } from '@/components/admin/estadisticas/VisitasEnElTiempo';
import { leerSerieDelSitio } from '@/lib/serieDelSitio';

afterEach(cleanup);

/** El gráfico: un `group` con `aria-roledescription`, no un `img` — B-2242. */
const grafico = (): HTMLElement =>
  screen.getByRole('group', { name: /en total/ });

const serie = leerSerieDelSitio({
  hasta: '2026-12-02',
  dias: [
    { dia: '2026-09-03', visitas: 100, vistas: 300, nuevos: 90 },
    { dia: '2026-11-30', visitas: 7, vistas: 20, nuevos: 2 },
    { dia: '2026-12-01', visitas: 3, vistas: 9, nuevos: 1 },
  ],
});

describe('VisitasEnElTiempo', () => {
  it('sin serie dice que todavía no hay, sin dibujar un gráfico en cero', () => {
    render(<VisitasEnElTiempo serie={null} />);
    expect(screen.getByText(/Todavía no hay serie de visitas por día/)).toBeTruthy();
    expect(screen.queryByRole('group', { name: /en total/ })).toBeNull();
  });

  it('arranca en 30 días por día, y el período cambia el total', () => {
    render(<VisitasEnElTiempo serie={serie} />);
    expect(grafico().getAttribute('aria-label')).toMatch(
      /Visitas por día.*: 10 en total/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Todo el histórico' }));
    expect(grafico().getAttribute('aria-label')).toMatch(/110 en total/);
    fireEvent.click(screen.getByRole('button', { name: 'Páginas vistas' }));
    expect(grafico().getAttribute('aria-label')).toMatch(
      /Páginas vistas.*329 en total/,
    );
  });

  it('por mes en 7 días no se ofrece', () => {
    render(<VisitasEnElTiempo serie={serie} />);
    fireEvent.click(screen.getByRole('button', { name: 'Últimos 7 días' }));
    expect((screen.getByRole('button', { name: 'Por mes' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByRole('button', { name: 'Por día' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it('la tabla trae un renglón por punto, el más nuevo primero', () => {
    render(<VisitasEnElTiempo serie={serie} />);
    fireEvent.click(screen.getByRole('button', { name: 'Todo el histórico' }));
    fireEvent.click(screen.getByRole('button', { name: 'Por mes' }));
    const filas = screen.getAllByRole('row').slice(1);
    expect(filas).toHaveLength(4);
    expect(filas[0]!.textContent).toMatch(/Diciembre de 2026.*3/);
  });

  it('con las flechas anuncia el punto, afuera del gráfico — B-2242', () => {
    render(<VisitasEnElTiempo serie={serie} />);
    const g = grafico();
    expect(g.getAttribute('aria-roledescription')).toBe('gráfico');
    // Un `img` es una hoja: un anuncio adentro no se oye. Tiene que no estar.
    expect(g.querySelector('[role="status"], [aria-live]')).toBeNull();
    fireEvent.keyDown(g, { key: 'End' });
    const vivo = document.querySelector('[aria-live="polite"]');
    expect(vivo?.textContent).toMatch(/visitas$/);
    expect(g.contains(vivo)).toBe(false);
  });
});
