/**
 * Las pestañas del panel — B-2242: el patrón completo de WAI-ARIA APG en un solo
 * componente, el que usan Publicidad y Espacios.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Pestanias } from '@/components/admin/Pestanias';

afterEach(cleanup);

const PESTANIAS = [
  ['campanas', 'Campañas'],
  ['ocupacion', 'Ocupación'],
  ['reportes', 'Reportes'],
] as const;

function Prueba() {
  const [actual, setActual] = useState<(typeof PESTANIAS)[number][0]>('campanas');
  return (
    <Pestanias etiqueta="Publicidad" pestanias={PESTANIAS} actual={actual} irA={setActual}>
      <p>contenido de {actual}</p>
    </Pestanias>
  );
}

describe('Pestanias', () => {
  it('solo la activa entra con Tab, y el panel la nombra', () => {
    render(<Prueba />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    const panel = screen.getByRole('tabpanel');
    expect(tabs[0]!.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs[0]!.id);
    expect(screen.getByRole('tablist').getAttribute('aria-label')).toBe('Publicidad');
  });

  it('las flechas, Inicio y Fin mueven el foco y activan', () => {
    render(<Prueba />);
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Campañas' }), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Ocupación' }));
    expect(screen.getByRole('tabpanel').textContent).toBe('contenido de ocupacion');
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Reportes' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Campañas' }));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Reportes' }));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(
      screen.getByRole('tab', { name: 'Campañas' }).id,
    );
  });
});
