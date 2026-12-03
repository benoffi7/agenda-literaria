/**
 * **La grilla de ocupación y el aviso de vencimiento** — B-2231, D-1279, tajada 5.
 */
import { describe, expect, it } from 'vitest';
import { finDelDia, inicioDelDia } from '@/lib/publicidad/modelo';
import { CAPACIDAD_POR_LUGAR, lunesDe, nivelDe, ocupacion, porVencer } from '@/lib/publicidad/ocupacion';
import type { CampanaConId, EstadoDeCampana } from '@/types/publicidad';

const campana = (
  estado: EstadoDeCampana,
  banners: { desde: string; hasta: string; slots?: string[]; pausada?: boolean }[],
): CampanaConId =>
  ({
    id: `c-${Math.random()}`,
    nombre: 'C',
    estado,
    creatividades: banners.map((b, i) => ({
      id: `ban_0000000${i}`,
      alt: `banner ${i}`,
      slots: b.slots ?? ['home-listado'],
      pausada: b.pausada ?? false,
      desde: inicioDelDia(b.desde)!,
      hasta: finDelDia(b.hasta)!,
    })),
  }) as unknown as CampanaConId;

// Jueves 10 de diciembre de 2026: la semana arranca el lunes 7.
const AHORA = new Date('2026-12-10T12:00:00-03:00');

describe('la grilla', () => {
  it('las semanas arrancan el lunes argentino', () => {
    expect(lunesDe('2026-12-10')).toBe('2026-12-07');
    expect(lunesDe('2026-12-07')).toBe('2026-12-07');
    expect(lunesDe('2026-12-13')).toBe('2026-12-07');
    const [s] = ocupacion([], AHORA);
    expect(s).toMatchObject({ desde: '2026-12-07', hasta: '2026-12-13' });
  });

  it('cuenta activos y reservados aparte, y no cuenta pausados ni otros estados', () => {
    const sem = ocupacion(
      [
        campana('activa', [{ desde: '2026-12-01', hasta: '2026-12-08' }]),
        campana('activa', [{ desde: '2026-12-01', hasta: '2026-12-31', pausada: true }]),
        campana('reservada', [{ desde: '2026-12-13', hasta: '2026-12-20' }]),
        campana('propuesta', [{ desde: '2026-12-01', hasta: '2026-12-31' }]),
        campana('activa', [{ desde: '2026-12-01', hasta: '2026-12-31', slots: ['hub-barrio'] }]),
      ],
      AHORA,
      3,
    );
    expect(sem[0]!.celdas['home-listado']).toEqual({ activos: 1, reservados: 1, nivel: 'parcial' });
    expect(sem[1]!.celdas['home-listado']).toEqual({ activos: 0, reservados: 1, nivel: 'parcial' });
    expect(sem[2]!.celdas['home-listado']).toEqual({ activos: 0, reservados: 0, nivel: 'libre' });
    expect(sem[0]!.celdas['hub-barrio'].activos).toBe(1);
  });

  it('lleno es la capacidad o más', () => {
    expect(nivelDe(0)).toBe('libre');
    expect(nivelDe(CAPACIDAD_POR_LUGAR - 1)).toBe('parcial');
    expect(nivelDe(CAPACIDAD_POR_LUGAR)).toBe('lleno');
  });
});

describe('el aviso de vencimiento', () => {
  it('solo los que están en el aire y vencen en 7 días', () => {
    const cs = [
      campana('activa', [
        { desde: '2026-12-01', hasta: '2026-12-15' },
        { desde: '2026-12-01', hasta: '2026-12-31' },
        { desde: '2026-12-01', hasta: '2026-12-09' },
      ]),
      campana('pausada', [{ desde: '2026-12-01', hasta: '2026-12-12' }]),
    ];
    expect(porVencer(cs, AHORA).map((x) => x.banner.hasta)).toHaveLength(1);
  });
});
