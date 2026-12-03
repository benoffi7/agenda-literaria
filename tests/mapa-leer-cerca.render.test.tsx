/**
 * **El mapa de Leer cerca para quien no lo ve** — B-2242 (WCAG 1.1.1, 4.1.3).
 *
 * El mapa en sí es Leaflet y en jsdom no carga; lo que se prueba es lo que lo
 * rodea: que la región tenga nombre y diga que la lista de abajo tiene lo mismo,
 * y que filtrar anuncie el resultado sin volver a mostrar el conteo que el dueño
 * sacó. El movimiento reducido y los controles en español viven en la llamada a
 * Leaflet y se miran en el navegador.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('leaflet', () => {
  throw new Error('sin Leaflet en jsdom');
});

import { MapaLeerCerca } from '@/components/publico/MapaLeerCerca';
import type { PuntoDelMapa } from '@/lib/mapaPublico';

afterEach(cleanup);

const punto = (over: Partial<PuntoDelMapa>): PuntoDelMapa => ({
  id: 'libreria:una',
  tipo: 'libreria',
  nombre: 'Una librería',
  href: '/guia/librerias/una/',
  detalle: 'Av. Siempreviva 742',
  zona: 'palermo',
  zonaLabel: 'Palermo',
  zonaEsBarrio: true,
  geo: { lat: -34.58, lng: -58.42 },
  ...over,
});

const PUNTOS = [
  punto({}),
  punto({
    id: 'biblioteca:otra',
    tipo: 'biblioteca',
    nombre: 'Otra biblioteca',
    zona: 'caballito',
    zonaLabel: 'Caballito',
    geo: null,
  }),
];

describe('MapaLeerCerca — B-2242', () => {
  it('la región tiene nombre y dice que la lista tiene lo mismo', () => {
    render(<MapaLeerCerca puntos={PUNTOS} />);
    const region = screen.getByRole('region', { name: 'Mapa de Leer cerca' });
    const id = region.getAttribute('aria-describedby');
    expect(document.getElementById(id!)?.textContent).toMatch(
      /Los puntos del mapa están también en la lista de abajo/,
    );
  });

  it('filtrar anuncia cuántos quedan, sin un conteo visible', () => {
    render(<MapaLeerCerca puntos={PUNTOS} />);
    const vivo = document.querySelector('[aria-live="polite"]')!;
    expect(vivo.className).toContain('sr-only');
    expect(vivo.textContent).toBe('2 lugares en la lista, 1 en el mapa.');
    fireEvent.click(screen.getByRole('button', { name: /Bibliotecas/ }));
    expect(vivo.textContent).toBe('1 lugar en la lista, 1 en el mapa.');
  });
});
