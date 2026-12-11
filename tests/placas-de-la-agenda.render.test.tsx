import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlacasDeLaAgendaPanel } from '@/components/admin/PlacasDeLaAgendaPanel';
import { construirIndice } from '@/lib/eventsJson';
import { toPublic } from '@/lib/toPublic';
import { actividadDePrueba } from './fixtures/indice';

/**
 * La pantalla de las placas de la agenda — B-2260. Lo que el test de la parte
 * pura no ve: que elegir un día pinte sus fichas, que cada ficha abra su página
 * en otra pestaña, y que marcarla arme una placa y el copy.
 */

const INDICE = construirIndice({
  actividades: [
    toPublic(actividadDePrueba({ id: 'a1', slug: 'club-del-sabado', titulo: 'Club del sábado', fechas: ['2026-12-12T21:00:00Z'] }), 'a1'),
    toPublic(actividadDePrueba({ id: 'a2', slug: 'taller-del-domingo', titulo: 'Taller del domingo', fechas: ['2026-12-13T21:00:00Z'] }), 'a2'),
  ],
  opciones: {},
  version: '1.11.0+abc1234',
  generadoEn: '2026-12-01T00:00:00.000Z',
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T14:00:00Z'));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(INDICE))));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('PlacasDeLaAgendaPanel', () => {
  it('elegir un día muestra sus fichas, que abren la actividad en otra pestaña', async () => {
    render(<PlacasDeLaAgendaPanel />);
    fireEvent.click(await screen.findByRole('button', { name: /sábado 12 de diciembre \(1\)/ }));

    const enlace = screen.getByRole('link', { name: /Club del sábado/ });
    expect(enlace.getAttribute('href')).toBe('/actividad/club-del-sabado/');
    expect(enlace.getAttribute('target')).toBe('_blank');
    expect(screen.queryByText('Taller del domingo')).toBeNull();
  });

  it('marcar una ficha arma la placa y el copy', async () => {
    render(<PlacasDeLaAgendaPanel />);
    fireEvent.click(await screen.findByRole('button', { name: /sábado 12 de diciembre/ }));
    expect(screen.queryByLabelText('El copy para redes')).toBeNull();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Va en las placas' }));

    expect(screen.getByLabelText(/Placa 1: Club del sábado/)).toBeTruthy();
    const copy = screen.getByLabelText<HTMLTextAreaElement>('El copy para redes');
    expect(copy.value).toContain('Agenda literaria del sábado 12');
    expect(copy.value).toContain('Club del sábado');
  });
});
