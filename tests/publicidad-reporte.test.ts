/**
 * **El reporte de un anunciante** — B-2231, D-1279, tajada 4.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ACLARACION_DEL_REPORTE,
  armarReporte,
  avisoDeDiasAnomalos,
  celdaCsv,
  csvDelReporte,
  ctr,
  textoDeCtr,
} from '@/lib/publicidad/reporte';
import type { CampanaConId, MetricaDeBanner } from '@/types/publicidad';

const campana = (id: string, nombre: string, banners: [string, string][]): CampanaConId =>
  ({
    id,
    nombre,
    creatividades: banners.map(([bid, alt]) => ({ id: bid, alt })),
  }) as unknown as CampanaConId;

const m = (
  dia: string,
  bannerId: string,
  campanaId: string,
  impresiones: Record<string, number>,
  clicks: Record<string, number> = {},
): MetricaDeBanner => ({ dia, bannerId, campanaId, impresiones, clicks });

const CAMPANAS = [campana('c1', 'Navidad', [['ban_aaaaaaaa', 'Diez por ciento']])];

describe('armarReporte', () => {
  it('suma por banner y por lugar dentro del rango, y calcula el CTR', () => {
    const r = armarReporte(
      [
        m('2026-12-01', 'ban_aaaaaaaa', 'c1', { 'home-listado': 100 }, { 'home-listado': 3 }),
        m('2026-12-02', 'ban_aaaaaaaa', 'c1', { 'home-listado': 50, 'hub-barrio': 20 }, { 'hub-barrio': 1 }),
        // Fuera del rango y de otra campaña: no entran.
        m('2026-11-30', 'ban_aaaaaaaa', 'c1', { 'home-listado': 999 }),
        m('2026-12-01', 'ban_zzzzzzzz', 'c9', { 'home-listado': 999 }),
      ],
      CAMPANAS,
      '2026-12-01',
      '2026-12-31',
    );
    expect(r.total).toEqual({ impresiones: 170, clicks: 4, ctr: 4 / 170 });
    const home = r.filas.find((f) => f.slot === 'home-listado')!;
    expect(home).toMatchObject({ impresiones: 150, clicks: 3, banner: 'Diez por ciento', campana: 'Navidad' });
    expect(home.ctr).toBeCloseTo(0.02);
    expect(r.porDia.map((d) => d.dia)).toEqual(['2026-12-01', '2026-12-02']);
  });

  it('sin vistas el CTR no es un número', () => {
    expect(ctr(0, 0)).toBeNull();
    expect(textoDeCtr(null)).toBe('—');
    expect(textoDeCtr(0.0234)).toBe('2,34 %');
  });
});

describe('el CSV', () => {
  it('dice «mínimos estimados» arriba, usa ; y no deja pasar una fórmula', () => {
    const r = armarReporte(
      [m('2026-12-01', 'ban_aaaaaaaa', 'c1', { 'home-listado': 10 }, { 'home-listado': 1 })],
      [campana('c1', '=HYPERLINK("x")', [['ban_aaaaaaaa', 'Alt; con punto y coma']])],
      '2026-12-01',
      '2026-12-31',
    );
    const csv = csvDelReporte(r, 'Librería', '2026-12-01', '2026-12-31');
    const lineas = csv.trim().split('\n');
    expect(lineas[1]).toContain('mínimos estimados');
    expect(ACLARACION_DEL_REPORTE).toContain('mínimos estimados');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"Alt; con punto y coma"');
    expect(lineas.at(-1)).toBe('Total;;;10;1;10 %');
    expect(celdaCsv('+1')).toBe("'+1");
  });
});

describe('la lectura', () => {
  it('la consulta del reporte tiene su índice compuesto', () => {
    const indices = JSON.parse(
      readFileSync(fileURLToPath(new URL('../firestore.indexes.json', import.meta.url)), 'utf8'),
    );
    const de = indices.indexes.find((i: { collectionGroup: string }) => i.collectionGroup === 'publicidadMetricas');
    expect(de.fields.map((f: { fieldPath: string }) => f.fieldPath)).toEqual(['campanaId', 'dia']);
  });
});

describe('los clics nunca pasan a las vistas — B-2239', () => {
  it('por banner, lugar y día, los clics se acotan a las vistas y el día queda marcado', () => {
    const r = armarReporte(
      [
        // Inflado a mano: 50 clics sobre 10 vistas en la home.
        m('2026-12-01', 'ban_aaaaaaaa', 'c1', { 'home-listado': 10 }, { 'home-listado': 50 }),
        // Un clic sin ninguna vista en un lugar.
        m('2026-12-02', 'ban_aaaaaaaa', 'c1', { 'home-listado': 5 }, { 'hub-barrio': 1, 'home-listado': 2 }),
        // Un día normal.
        m('2026-12-03', 'ban_aaaaaaaa', 'c1', { 'home-listado': 100 }, { 'home-listado': 4 }),
      ],
      CAMPANAS,
      '2026-12-01',
      '2026-12-31',
    );
    for (const f of r.filas) expect(f.clicks).toBeLessThanOrEqual(f.impresiones);
    expect(r.total.clicks).toBe(10 + 2 + 4);
    expect(r.total.ctr).toBeLessThanOrEqual(1);
    expect(r.diasAnomalos).toEqual([
      { dia: '2026-12-01', clicksDescartados: 40 },
      { dia: '2026-12-02', clicksDescartados: 1 },
    ]);
    expect(avisoDeDiasAnomalos(r)).toMatch(/41 clics.*01\/12\/2026, 02\/12\/2026/);
  });

  it('la cota es por día: los clics de un día no se apoyan en las vistas de otro', () => {
    const r = armarReporte(
      [
        m('2026-12-01', 'ban_aaaaaaaa', 'c1', { 'home-listado': 100 }),
        m('2026-12-02', 'ban_aaaaaaaa', 'c1', {}, { 'home-listado': 3 }),
      ],
      CAMPANAS,
      '2026-12-01',
      '2026-12-31',
    );
    expect(r.total.clicks).toBe(0);
    expect(r.diasAnomalos).toEqual([{ dia: '2026-12-02', clicksDescartados: 3 }]);
  });

  it('sin anomalías no hay aviso', () => {
    const r = armarReporte(
      [m('2026-12-01', 'ban_aaaaaaaa', 'c1', { 'home-listado': 10 }, { 'home-listado': 1 })],
      CAMPANAS,
      '2026-12-01',
      '2026-12-31',
    );
    expect(r.diasAnomalos).toEqual([]);
    expect(avisoDeDiasAnomalos(r)).toBeNull();
  });
});

describe('el CSV cita el retorno de carro — B-2245', () => {
  it('una celda con \\r va entre comillas', () => {
    expect(celdaCsv('linea uno\rlinea dos')).toBe('"linea uno\rlinea dos"');
    expect(celdaCsv('linea uno\r\nlinea dos')).toBe('"linea uno\r\nlinea dos"');
  });
});
