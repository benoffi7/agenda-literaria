/**
 * La serie diaria de visitas — B-2236. Las dos mitades puras: la de la Function
 * (`functions/analitica.js`, que arma el pedido a GA4, interpreta la respuesta y
 * une con lo guardado) y la del panel (`src/lib/serieDelSitio.ts`, que corta el
 * rango y agrupa por día, semana o mes para el gráfico).
 */
import { describe, expect, it } from 'vitest';
import {
  DIMENSIONES_PERMITIDAS,
  INICIO_DE_LA_SERIE,
  RUTA_DEL_PANEL,
  documentoDeSerie,
  pedidoSerieDiaria,
  serieDiaria,
  unirSerie,
} from '../functions/analitica.js';
import {
  granularidadesDelRango,
  leerSerieDelSitio,
  limitesDelRango,
  lunesDe,
  marcasDelEje,
  puntosDeLaSerie,
  type SerieDelSitio,
} from '@/lib/serieDelSitio';

const fila = (fecha: string, visitas: number, vistas: number, nuevos: number) => ({
  dimensionValues: [{ value: fecha }],
  metricValues: [{ value: String(visitas) }, { value: String(vistas) }, { value: String(nuevos) }],
});

describe('el pedido de la serie a GA4', () => {
  const p = pedidoSerieDiaria(new Date('2026-12-03T10:00:00-03:00'));

  it('pide todo el histórico hasta el último día medido, una fila por día', () => {
    // Todo el histórico en cada corrida: es el backfill y es lo que corrige los
    // días que GA4 todavía estaba completando.
    expect(p.dateRanges).toEqual([{ startDate: INICIO_DE_LA_SERIE, endDate: '2026-12-02' }]);
    expect(p.dimensions).toEqual([{ name: 'date' }]);
    expect(p.orderBys).toEqual([{ dimension: { dimensionName: 'date' } }]);
  });

  it('solo dimensiones de la lista blanca, y solo métricas que se pueden sumar', () => {
    for (const d of p.dimensions) expect(DIMENSIONES_PERMITIDAS).toContain(d.name);
    // `activeUsers` NO: sumar personas de dos días cuenta dos veces a la misma.
    expect(p.metrics.map((m: { name: string }) => m.name)).toEqual([
      'sessions',
      'screenPageViews',
      'newUsers',
    ]);
  });

  it('no cuenta el panel como visita al sitio (B-801)', () => {
    expect(p.dimensionFilter).toEqual({
      notExpression: {
        filter: {
          fieldName: 'pagePath',
          stringFilter: { matchType: 'BEGINS_WITH', value: RUTA_DEL_PANEL },
        },
      },
    });
  });
});

describe('serieDiaria y unirSerie — acumulativa', () => {
  it('convierte las filas de GA4 (strings) en enteros, ordenadas, y descarta fechas raras', () => {
    const s = serieDiaria({
      rows: [fila('20260905', 3, 7, 1), fila('20260903', 10, 25, 9), fila('basura', 1, 1, 1)],
    });
    expect(s).toEqual([
      { dia: '2026-09-03', visitas: 10, vistas: 25, nuevos: 9 },
      { dia: '2026-09-05', visitas: 3, vistas: 7, nuevos: 1 },
    ]);
    expect(serieDiaria(undefined)).toEqual([]);
  });

  it('lo de hoy pisa lo guardado del mismo día; lo guardado que hoy no vino se queda', () => {
    const guardada = [
      { dia: '2026-09-03', visitas: 10, vistas: 25, nuevos: 9 },
      { dia: '2026-09-04', visitas: 5, vistas: 5, nuevos: 5 },
      { dia: 'roto', visitas: 1 },
    ];
    const nueva = [{ dia: '2026-09-04', visitas: 6, vistas: 8, nuevos: 5 }];
    expect(unirSerie(guardada, nueva)).toEqual([
      { dia: '2026-09-03', visitas: 10, vistas: 25, nuevos: 9 },
      { dia: '2026-09-04', visitas: 6, vistas: 8, nuevos: 5 },
    ]);
    expect(unirSerie(undefined, nueva)).toEqual(nueva);
  });

  it('el documento lleva solo agregados por día, y `hasta` aparte del último día con filas', () => {
    const dias = [{ dia: '2026-09-03', visitas: 1, vistas: 2, nuevos: 1 }];
    const d = documentoDeSerie({ dias, hasta: '2026-12-02', generadoEn: 'x' });
    expect(Object.keys(d).sort()).toEqual([
      'desde',
      'dias',
      'generadoEn',
      'hasta',
      'version',
      'zona',
    ]);
    expect(d.desde).toBe('2026-09-03');
    expect(d.hasta).toBe('2026-12-02');
    expect(Object.keys(d.dias[0]!).sort()).toEqual(['dia', 'nuevos', 'visitas', 'vistas']);
  });
});

const serie = (dias: [string, number][], hasta: string): SerieDelSitio =>
  leerSerieDelSitio({
    hasta,
    dias: dias.map(([dia, visitas]) => ({
      dia,
      visitas,
      vistas: visitas * 2,
      nuevos: 0,
    })),
  })!;

describe('leerSerieDelSitio', () => {
  it('sin documento o sin días válidos no hay serie', () => {
    expect(leerSerieDelSitio(null)).toBeNull();
    expect(
      leerSerieDelSitio({
        dias: [{ dia: 'x', visitas: 1, vistas: 1, nuevos: 1 }],
      }),
    ).toBeNull();
  });

  it('descarta números negativos o ausentes, y `hasta` nunca queda antes del último día', () => {
    const s = leerSerieDelSitio({
      hasta: '2026-01-01',
      dias: [
        { dia: '2026-09-04', visitas: 2, vistas: 3, nuevos: 1 },
        { dia: '2026-09-05', visitas: -1, vistas: 3, nuevos: 1 },
        { dia: '2026-09-06', vistas: 3, nuevos: 1 },
      ],
    })!;
    expect(s.dias.map((d) => d.dia)).toEqual(['2026-09-04']);
    expect(s.hasta).toBe('2026-09-04');
  });
});

describe('puntosDeLaSerie — rango y agrupación', () => {
  const s = serie(
    [
      ['2026-09-03', 10],
      ['2026-09-07', 4],
      ['2026-11-30', 7],
      ['2026-12-01', 3],
    ],
    '2026-12-02',
  );

  it('por día: rellena con cero los días que GA4 no devolvió', () => {
    const p = puntosDeLaSerie(s, {
      rango: '7d',
      granularidad: 'dia',
      metrica: 'visitas',
    });
    expect(p.map((x) => x.clave)).toEqual([
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(p.map((x) => x.valor)).toEqual([0, 0, 0, 0, 7, 3, 0]);
    expect(p.every((x) => !x.parcial)).toBe(true);
  });

  it('nunca empieza antes del primer día medido: no inventa ceros previos', () => {
    expect(limitesDelRango(s, '12m')).toEqual({
      desde: '2026-09-03',
      hasta: '2026-12-02',
    });
    expect(limitesDelRango(s, 'todo')).toEqual({
      desde: '2026-09-03',
      hasta: '2026-12-02',
    });
    const p = puntosDeLaSerie(s, {
      rango: 'todo',
      granularidad: 'dia',
      metrica: 'visitas',
    });
    expect(p[0]!.clave).toBe('2026-09-03');
    expect(p.reduce((a, x) => a + x.valor, 0)).toBe(24);
  });

  it('por semana: de lunes a domingo, y la cortada se marca parcial', () => {
    expect(lunesDe('2026-09-03')).toBe('2026-08-31'); // jueves → lunes 31/8
    expect(lunesDe('2026-09-07')).toBe('2026-09-07'); // ya es lunes
    const p = puntosDeLaSerie(s, {
      rango: 'todo',
      granularidad: 'semana',
      metrica: 'visitas',
    });
    expect(p[0]).toMatchObject({
      clave: '2026-08-31',
      desde: '2026-09-03',
      hasta: '2026-09-06',
      valor: 10,
      parcial: true,
    });
    expect(p[1]).toMatchObject({
      clave: '2026-09-07',
      valor: 4,
      parcial: false,
    });
    // La última (lunes 30/11) todavía no terminó.
    expect(p.at(-1)).toMatchObject({
      clave: '2026-11-30',
      valor: 10,
      parcial: true,
    });
  });

  it('por mes: suma la métrica elegida, y el mes en curso es parcial', () => {
    const p = puntosDeLaSerie(s, {
      rango: 'todo',
      granularidad: 'mes',
      metrica: 'vistas',
    });
    expect(p.map((x) => [x.clave, x.valor, x.parcial])).toEqual([
      ['2026-09-01', 28, true],
      ['2026-10-01', 0, false],
      ['2026-11-01', 14, false],
      ['2026-12-01', 6, true],
    ]);
    expect(p[1]!.etiqueta).toBe('oct 26');
  });

  it('la suma no depende de la agrupación', () => {
    const suma = (g: 'dia' | 'semana' | 'mes') =>
      puntosDeLaSerie(s, {
        rango: '90d',
        granularidad: g,
        metrica: 'visitas',
      }).reduce((a, x) => a + x.valor, 0);
    expect(suma('semana')).toBe(suma('dia'));
    expect(suma('mes')).toBe(suma('dia'));
  });
});

describe('marcasDelEje y granularidades', () => {
  it('marcas redondas que cubren el máximo', () => {
    expect(marcasDelEje(0)).toEqual([0, 1]);
    expect(marcasDelEje(7)).toEqual([0, 5, 10]);
    expect(marcasDelEje(130)).toEqual([0, 50, 100, 150]);
    expect(marcasDelEje(1234).at(-1)!).toBeGreaterThanOrEqual(1234);
  });

  it('por mes en 7 días sería un punto: no se ofrece', () => {
    expect(granularidadesDelRango('7d')).toEqual(['dia']);
    expect(granularidadesDelRango('todo')).toEqual(['dia', 'semana', 'mes']);
  });
});
