/** B-379 — cuándo el panel le cree al documento del servidor, y el «hace N». */
import { describe, expect, it } from 'vitest';
import { HORAS_DE_VIGENCIA, haceCuanto, leerTableroGuardado } from '@/lib/tableroGuardado';
import { tableroDelCatalogo, VERSION_DEL_TABLERO } from '@/lib/tableroDelCatalogo';
import { ts } from './fixtures/tiempo';

const AHORA = new Date('2026-12-03T15:00:00Z');
const TABLERO = JSON.parse(JSON.stringify(tableroDelCatalogo([], AHORA)));
const hace = (min: number) => ts(new Date(AHORA.getTime() - min * 60_000).toISOString());
const doc = (extra: Record<string, unknown> = {}) => ({
  version: VERSION_DEL_TABLERO,
  calculadoEn: hace(10),
  calculadoSobre: null,
  tablero: TABLERO,
  ...extra,
});

describe('leerTableroGuardado', () => {
  it('un documento vigente se usa', () => {
    const g = leerTableroGuardado(doc(), AHORA);
    expect(g?.tablero).toEqual(TABLERO);
    expect(g?.pendiente).toBe(false);
  });
  it.each([
    ['nada', null],
    ['otra versión', doc({ version: VERSION_DEL_TABLERO + 1 })],
    ['sin tablero', doc({ tablero: null })],
    ['sin fecha', doc({ calculadoEn: null })],
    ['viejo', doc({ calculadoEn: hace(HORAS_DE_VIGENCIA * 60 + 1) })],
  ])('%s: null, y el panel calcula solo', (_, datos) => {
    expect(leerTableroGuardado(datos, AHORA)).toBeNull();
  });
  it('pendiente si hubo una marca después de la que se calculó', () => {
    expect(leerTableroGuardado(doc({ marcadoEn: hace(5) }), AHORA)?.pendiente).toBe(true);
    expect(
      leerTableroGuardado(doc({ marcadoEn: hace(30), calculadoSobre: hace(30) }), AHORA)?.pendiente,
    ).toBe(false);
  });
});

describe('haceCuanto', () => {
  const desde = (min: number) => new Date(AHORA.getTime() - min * 60_000);
  it.each([
    [0, 'hace menos de un minuto'],
    [-3, 'hace menos de un minuto'],
    [1, 'hace 1 minuto'],
    [12, 'hace 12 minutos'],
    [60, 'hace 1 hora'],
    [185, 'hace 3 horas'],
  ])('%i minutos → %s', (min, texto) => {
    expect(haceCuanto(desde(min), AHORA)).toBe(texto);
  });
});
