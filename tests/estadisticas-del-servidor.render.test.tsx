/**
 * B-379, D-1297 — el tablero con y sin el documento que calcula la Function.
 *
 * Con documento vigente: **una lectura** —no se lee la colección—, dice
 * «Calculado hace N minutos», y un aviso abre su actividad leyéndola por id. Sin
 * documento, viejo o de otra versión: lo de siempre, calculado en el navegador.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/tableroDelServidor', () => ({
  leerTableroDelServidor: vi.fn(async () => null),
}));
vi.mock('@/lib/actividades', () => ({
  listarActividades: vi.fn(async () => []),
  leerActividad: vi.fn(async () => null),
}));
vi.mock('@/lib/analytics', () => ({
  medirFuncion: vi.fn(),
}));
vi.mock('@/components/admin/useOpciones', () => ({
  useLabelsTaxonomia: () => ({}),
  useOpciones: () => ({ valores: [], cargando: false }),
}));
vi.mock('@/lib/analiticaDelSitio', () => ({
  leerAnaliticaDelSitio: vi.fn(async () => leerResumenDelSitio(null)),
  leerSerieDeVisitas: vi.fn(async () => null),
}));

import { EstadisticasPanel } from '@/components/admin/EstadisticasPanel';
import { leerActividad, listarActividades } from '@/lib/actividades';
import { leerResumenDelSitio } from '@/lib/resumenDelSitio';
import { tableroDelCatalogo, VERSION_DEL_TABLERO } from '@/lib/tableroDelCatalogo';
import { leerTableroDelServidor } from '@/lib/tableroDelServidor';
import type { ActividadConId } from '@/types/actividad';
import { ts } from './fixtures/tiempo';

afterEach(() => cleanup());
beforeEach(() => {
  vi.mocked(listarActividades).mockClear();
  vi.mocked(leerActividad).mockClear();
});

/** Una publicada por venir sin etiquetas ni flyer: dispara avisos. */
const ACTIVIDAD = {
  id: 'a1',
  slug: 'taller-uno',
  titulo: 'Taller uno',
  tipo: 'taller',
  estado: 'publicado',
  esCiclo: false,
  modalidad: 'virtual',
  modalidades: [{ id: 'm1', modalidad: 'virtual', inicio: null, fin: null, sede: null, online: null }],
  sesiones: [
    {
      id: 'ses_1',
      inicio: ts('2099-01-01T22:00:00Z'),
      fin: ts('2099-01-02T00:00:00Z'),
      tema: null,
      lectura: null,
      cancelada: false,
      calendarEventId: null,
    },
  ],
  tags: [],
  imagenes: [],
  descripcion: 'corta',
  arancel: { tipo: 'gratis', notas: '' },
  inscripcion: { requiere: false, via: null, destino: '', cupo: null, cierra: null },
  material: { tiene: false, items: [] },
  updatedAt: ts('2026-12-01T00:00:00Z'),
} as unknown as ActividadConId;

const documento = (calculadoEn: Date, extra: Record<string, unknown> = {}) => ({
  version: VERSION_DEL_TABLERO,
  calculadoEn: ts(calculadoEn.toISOString()),
  calculadoSobre: null,
  tablero: JSON.parse(JSON.stringify(tableroDelCatalogo([ACTIVIDAD], new Date()))),
  ...extra,
});

const montar = async (onEditar = vi.fn()) => {
  render(<EstadisticasPanel onEditar={onEditar} />);
  await screen.findByRole('tablist');
  return onEditar;
};

describe('B-379 — con el documento del servidor', () => {
  it('no lee la colección y dice de cuándo es', async () => {
    vi.mocked(leerTableroDelServidor).mockResolvedValueOnce(
      documento(new Date(Date.now() - 12 * 60_000)),
    );
    await montar();
    expect(listarActividades).not.toHaveBeenCalled();
    expect(screen.getByText(/Calculado hace 12 minutos\./)).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Recalcular ahora' })).not.toBeNull();
  });

  it('avisa si hubo cambios después del cálculo', async () => {
    vi.mocked(leerTableroDelServidor).mockResolvedValueOnce(
      documento(new Date(Date.now() - 5 * 60_000), { marcadoEn: ts(new Date().toISOString()) }),
    );
    await montar();
    expect(screen.getByText(/Hubo cambios después/)).not.toBeNull();
  });

  it('un aviso abre su actividad leyéndola por id', async () => {
    vi.mocked(leerTableroDelServidor).mockResolvedValueOnce(documento(new Date()));
    vi.mocked(leerActividad).mockResolvedValueOnce(ACTIVIDAD);
    const onEditar = await montar();
    await userEvent.click(screen.getAllByRole('button', { name: 'Taller uno' })[0]);
    expect(leerActividad).toHaveBeenCalledWith('a1');
    expect(onEditar).toHaveBeenCalledWith(ACTIVIDAD);
  });

  it('«Recalcular ahora» lee la colección y calcula en el navegador', async () => {
    vi.mocked(leerTableroDelServidor).mockResolvedValueOnce(documento(new Date()));
    vi.mocked(listarActividades).mockResolvedValueOnce([ACTIVIDAD]);
    await montar();
    await userEvent.click(screen.getByRole('button', { name: 'Recalcular ahora' }));
    expect(listarActividades).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Calculado ahora, en este navegador/)).not.toBeNull();
  });
});

describe('B-379 — sin documento usable, como antes', () => {
  it.each([
    ['no existe', null],
    ['es viejo', documento(new Date(Date.now() - 30 * 3600_000))],
    ['es de otra versión', documento(new Date(), { version: VERSION_DEL_TABLERO + 1 })],
    ['no entraba (sin tablero)', documento(new Date(), { tablero: null })],
  ])('%s: calcula en el navegador', async (_, datos) => {
    vi.mocked(leerTableroDelServidor).mockResolvedValueOnce(datos);
    vi.mocked(listarActividades).mockResolvedValueOnce([ACTIVIDAD]);
    const onEditar = await montar();
    expect(listarActividades).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Calculado ahora, en este navegador/)).not.toBeNull();
    // Y el aviso abre desde la memoria, sin otra lectura.
    await userEvent.click(screen.getAllByRole('button', { name: 'Taller uno' })[0]);
    expect(leerActividad).not.toHaveBeenCalled();
    expect(onEditar).toHaveBeenCalledWith(ACTIVIDAD);
  });
});
