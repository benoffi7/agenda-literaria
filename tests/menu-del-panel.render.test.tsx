/**
 * **El menú del panel, renderizado** — B-2243.
 *
 * Seis grupos, filtrados por rol: el publicador ve Agenda y Cuenta y nada que
 * las reglas le cierren. Un grupo de una sola pantalla va directo; los demás
 * abren una lista. Las pestañas de Espacios siguen el patrón completo de
 * WAI-ARIA (como `EstadisticasPanel`).
 *
 * Vive en `.render.test.tsx` porque `vitest.config.ts` monta jsdom solo para ese
 * patrón.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MenuDelPanel } from '@/components/admin/MenuDelPanel';
import { PestaniasDeEspacios } from '@/components/admin/PestaniasDeEspacios';
import { DIRECTORIOS } from '@/lib/directorios';
import { PESTANIAS_DE_ESPACIOS } from '@/lib/registroDeVistas';

afterEach(cleanup);

const montar = (rol: 'admin' | 'publicador', actual = 'lista' as const) => {
  const irA = vi.fn();
  render(
    <MenuDelPanel
      rol={rol}
      actual={actual}
      irA={irA}
      badges={{}}
      cuenta={<button type="button">Salir</button>}
      aLaMano={<button type="button">+ Nueva actividad</button>}
    />,
  );
  return irA;
};

describe('el menú del panel — B-2243', () => {
  it('es la navegación del panel, con nombre', () => {
    montar('admin');
    expect(screen.getByRole('navigation', { name: 'Secciones del panel' })).toBeTruthy();
  });

  it('el admin ve los seis grupos', () => {
    montar('admin');
    const nav = screen.getByRole('navigation');
    for (const g of ['Para revisar', 'Agenda', 'Espacios', 'Difusión', 'Estadísticas', 'Cuenta']) {
      expect(within(nav).getByRole('button', { name: new RegExp(g) }), g).toBeTruthy();
    }
  });

  it('el publicador ve solo Agenda y Cuenta, y «+ Nueva actividad»', () => {
    montar('publicador');
    const nav = screen.getByRole('navigation');
    expect(within(nav).getByRole('button', { name: /Agenda/ })).toBeTruthy();
    expect(within(nav).getByRole('button', { name: /Cuenta/ })).toBeTruthy();
    expect(within(nav).getByRole('button', { name: '+ Nueva actividad' })).toBeTruthy();
    for (const g of ['Para revisar', 'Espacios', 'Difusión', 'Estadísticas']) {
      expect(within(nav).queryByRole('button', { name: new RegExp(g) }), g).toBeNull();
    }
  });

  it('un grupo directo navega; uno con lista la abre y navega desde ahí', async () => {
    const irA = montar('admin');
    await userEvent.click(screen.getByRole('button', { name: /Espacios/ }));
    expect(irA).toHaveBeenCalledWith(DIRECTORIOS[0]!.id);

    const agenda = screen.getByRole('button', { name: /Agenda/ });
    expect(agenda.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(agenda);
    expect(agenda.getAttribute('aria-expanded')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: 'Calendario' }));
    expect(irA).toHaveBeenCalledWith('calendario');
    // Y se cierra al elegir.
    expect(screen.queryByRole('button', { name: 'Calendario' })).toBeNull();
  });

  it('el publicador no tiene «Opciones» ni «Reportar algo» en Cuenta', async () => {
    montar('publicador');
    await userEvent.click(screen.getByRole('button', { name: /Cuenta/ }));
    expect(screen.queryByRole('button', { name: /Opciones/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reportar algo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Salir' })).toBeTruthy();
  });

  it('marca el grupo de la pantalla abierta, también desde un formulario', () => {
    montar('admin', 'lista');
    expect(screen.getByRole('button', { name: /Agenda/ }).className).toContain('border-acento');
  });
});

describe('las pestañas de Espacios — B-2243, patrón de B-2242', () => {
  it('una por directorio, con el patrón completo y flechas', async () => {
    const irA = vi.fn();
    render(
      <PestaniasDeEspacios actual={PESTANIAS_DE_ESPACIOS[0]!} irA={irA}>
        <p>bandeja</p>
      </PestaniasDeEspacios>,
    );
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(DIRECTORIOS.length);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(tabs[0]!.tabIndex).toBe(0);
    expect(tabs[1]!.tabIndex).toBe(-1);
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(tabs[0]!.id);
    tabs[0]!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(irA).toHaveBeenCalledWith(PESTANIAS_DE_ESPACIOS[1]);
    await userEvent.keyboard('{End}');
    expect(irA).toHaveBeenLastCalledWith(PESTANIAS_DE_ESPACIOS[PESTANIAS_DE_ESPACIOS.length - 1]);
  });
});
