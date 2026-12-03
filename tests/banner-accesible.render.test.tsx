/**
 * **El banner para quien no lo ve** — B-2242 (WCAG 1.3.1 y 3.2.5).
 *
 * El espacio es una región `complementary` con nombre —sin rótulo visible: lo
 * decidió el dueño en B-2231— y el enlace avisa que abre otra pestaña.
 */
import { getByRole } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { nodoDeBanner, nodoPropio } from '@/lib/publicidad/ranura';
import type { BannerPublico } from '@/lib/publicidad/rotacion';

const pieza = (ancho: number, alto: number) => ({
  src: 'https://firebasestorage.googleapis.com/x.jpg',
  ancho,
  alto,
});

const BANNER = {
  id: 'ban_1',
  slots: ['home'],
  segmento: { barrio: [], ciudad: [] },
  desde: '2026-12-01T03:00:00.000Z',
  hasta: '2026-12-31T03:00:00.000Z',
  peso: 1,
  enlaces: { home: 'https://ejemplo.com/' },
  alt: 'Editorial Ejemplo: novedades de diciembre',
  ancha: pieza(2400, 600),
  compacta: pieza(1200, 900),
} as unknown as BannerPublico;

describe('el banner — B-2242', () => {
  it('es una región con nombre, sin texto visible que diga «Publicidad»', () => {
    const nodo = nodoDeBanner(BANNER, 'home' as never);
    document.body.replaceChildren(nodo);
    expect(nodo.getAttribute('role')).toBe('complementary');
    expect(nodo.getAttribute('aria-label')).toBe('Espacio publicitario');
    expect(nodo.textContent).not.toMatch(/Publicidad/);
  });

  it('el enlace dice que abre otra pestaña', () => {
    const nodo = nodoDeBanner(BANNER, 'home' as never);
    document.body.replaceChildren(nodo);
    const a = getByRole(nodo, 'link');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.textContent).toMatch(/se abre en una pestaña nueva/);
    expect(a.querySelector('.sr-only')).not.toBeNull();
  });

  it('el espacio propio también tiene nombre', () => {
    const nodo = nodoPropio();
    expect(nodo.getAttribute('role')).toBe('complementary');
    expect(nodo.getAttribute('aria-label')).toBe('Espacio publicitario');
  });
});
