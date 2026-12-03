/**
 * **La grilla de ocupación de publicidad es una tabla de verdad** — B-2242 (WCAG
 * 1.3.1): `caption` y encabezados de fila, para que cada celda se lea con su
 * semana y su lugar.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OcupacionPublicidad } from '@/components/admin/publicidad/OcupacionPublicidad';

afterEach(cleanup);

describe('OcupacionPublicidad — B-2242', () => {
  it('tiene caption, y la semana es el encabezado de cada fila', () => {
    render(<OcupacionPublicidad campanas={[]} />);
    expect(screen.getByRole('table', { name: /Ocupación de cada lugar/ })).toBeTruthy();
    const filas = screen.getAllByRole('rowheader');
    expect(filas.length).toBeGreaterThan(0);
    expect(filas[0]!.textContent).toMatch(/\d{2}\/\d{2} al \d{2}\/\d{2}/);
    expect(screen.getAllByRole('columnheader')[0]!.textContent).toBe('Semana');
  });
});
