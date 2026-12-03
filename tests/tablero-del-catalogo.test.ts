/**
 * B-379, D-1298 — el tablero «Estado del catálogo» calculado en el servidor.
 *
 * Cuatro promesas:
 *
 *  1. **La Function corre el mismo cálculo que el panel.** El bundle commiteado
 *     en `functions/` es exactamente lo que sale de empaquetar
 *     `src/lib/tableroDelCatalogo.ts` hoy; y para un mismo catálogo —con
 *     `Timestamp` del Admin SDK de un lado y el doble del cliente del otro— los
 *     dos dan lo mismo.
 *  2. **La guarda anti-loop** (trampa 3): la marca cuelga de `pideRebuild`, y el
 *     write-back de `calendarEventId` no la dispara.
 *  3. **El debounce y la carrera de B-85**: una corrida sin marca nueva lee un
 *     documento y se va; una con marca recalcula y guarda sobre qué marca
 *     calculó.
 *  4. **El techo de 1 MiB**: si no entra, no se guarda el tablero.
 */
import { readFileSync } from 'node:fs';
import { Timestamp } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { empaquetarTablero, SALIDA } from '../scripts/generar-tablero.mjs';
import { tableroDelCatalogo, VERSION_DEL_TABLERO } from '@/lib/tableroDelCatalogo';
import {
  BYTES_MAXIMOS,
  DOC_ESTADO_DEL_CATALOGO,
  debeRecalcular,
  documentoDelTablero,
  marcarEstadoDelCatalogo,
  recalcularEstadoDelCatalogo,
} from '../functions/estado-del-catalogo.js';
import * as delServidor from '../functions/tablero-del-catalogo.generado.js';
import { pideRebuild } from '../functions/derivados.js';
import type { ActividadConId } from '@/types/actividad';
import { ts } from './fixtures/tiempo';

const AHORA = new Date('2026-12-03T15:00:00Z');

type Fecha = (iso: string) => unknown;

/** Un catálogo chico pero que ejercita los avisos, los repartos y el ritmo. */
const catalogo = (fecha: Fecha) => {
  const sesion = (id: string, iso: string) => ({
    id,
    inicio: fecha(iso),
    fin: fecha(new Date(new Date(iso).getTime() + 2 * 3600_000).toISOString()),
    tema: null,
    lectura: null,
    cancelada: false,
    calendarEventId: null,
  });
  const base = {
    tipo: 'taller',
    estado: 'publicado',
    esCiclo: false,
    modalidad: 'presencial',
    modalidades: [
      {
        id: 'mod_1',
        modalidad: 'presencial',
        inicio: null,
        fin: null,
        sede: { nombre: 'Casa Brandon', barrio: 'villa-crespo', provincia: 'caba', ciudad: 'caba' },
        online: null,
      },
    ],
    sede: null,
    online: null,
    tags: ['escritura'],
    imagenes: [],
    descripcion: 'corta',
    arancel: { tipo: 'a-la-gorra', notas: '' },
    inscripcion: { requiere: true, via: 'mail', destino: 'x@y.z', cupo: null, cierra: fecha('2026-12-01T00:00:00Z') },
    material: { tiene: false, items: [] },
    difusion: { arrobar: [], notas: '' },
    organizador: { nombre: 'Org', instagram: '', web: 'no es una url' },
    tallerista: null,
    updatedAt: fecha('2026-10-01T00:00:00Z'),
    createdAt: fecha('2026-10-01T00:00:00Z'),
  };
  return [
    { ...base, id: 'a1', slug: 'taller-uno', titulo: 'Taller uno', sesiones: [sesion('ses_1', '2026-12-10T22:00:00Z')] },
    {
      ...base,
      id: 'a2',
      slug: 'club-dos',
      titulo: 'Club dos',
      tipo: 'club-lectura',
      esCiclo: true,
      sesiones: [sesion('ses_2', '2026-12-05T21:00:00Z'), sesion('ses_3', '2026-12-12T21:00:00Z')],
    },
    { ...base, id: 'a3', slug: 'borrador', titulo: 'Borrador viejo', estado: 'borrador', sesiones: [sesion('ses_4', '2027-01-10T22:00:00Z')] },
    { ...base, id: 'a4', slug: 'ya-paso', titulo: 'Ya pasó', sesiones: [sesion('ses_5', '2026-01-10T22:00:00Z')] },
  ] as unknown as ActividadConId[];
};

const comoGuardado = (x: unknown) => JSON.parse(JSON.stringify(x));

describe('B-379 — una sola implementación del cálculo', () => {
  it('el bundle de functions/ está al día con src/lib/tableroDelCatalogo.ts', async () => {
    const commiteado = readFileSync(new URL(`../${SALIDA}`, import.meta.url), 'utf8');
    expect(
      commiteado === (await empaquetarTablero()),
      'el bundle está viejo: corré `npm run generar:tablero` y commiteá el resultado',
    ).toBe(true);
  });

  it('el servidor (Timestamp del Admin SDK) da lo mismo que el cliente para el mismo catálogo', () => {
    const cliente = tableroDelCatalogo(catalogo(ts), AHORA);
    const servidor = delServidor.tableroDelCatalogo(
      catalogo((iso) => Timestamp.fromDate(new Date(iso))),
      AHORA,
    );
    expect(comoGuardado(servidor)).toEqual(comoGuardado(cliente));
    // Y no es el caso vacío: hay avisos con ids y títulos para abrir.
    expect(cliente.estado.total).toBeGreaterThan(0);
    expect(cliente.estado.avisos.length).toBeGreaterThan(0);
    expect(cliente.ritmo.porVenir).toBeGreaterThan(0);
  });

  it('las listas de avisos llevan solo id y título: nada privado al documento', () => {
    const { documento } = documentoDelTablero(catalogo(ts), AHORA.getTime(), null);
    for (const aviso of documento!.tablero.estado.avisos) {
      for (const a of aviso.actividades) expect(Object.keys(a).sort()).toEqual(['id', 'titulo']);
    }
    const texto = JSON.stringify(documento);
    expect(texto).not.toContain('x@y.z');
    expect(texto).not.toContain('difusion');
  });
});

describe('B-379 — la forma del documento está atada a su versión', () => {
  /*
   * Un panel solo usa un documento de su `VERSION_DEL_TABLERO`. Si la forma
   * cambia y la versión no sube, un panel nuevo dibujaría un documento viejo
   * (hasta 24 horas) con campos que faltan. Este snapshot obliga a decidir: al
   * cambiar la forma, se sube la versión y se actualiza la lista acá.
   */
  const claves = (x: unknown, prefijo = ''): string[] =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.entries(x).flatMap(([k, v]) => [`${prefijo}${k}`, ...claves(v, `${prefijo}${k}.`)])
      : [];

  it('versión 1', () => {
    expect(VERSION_DEL_TABLERO).toBe(1);
    const forma = claves(comoGuardado(tableroDelCatalogo(catalogo(ts), AHORA))).filter(
      (k) => !k.startsWith('ritmo.porFranja.'),
    );
    expect(forma.sort()).toMatchInlineSnapshot(`
      [
        "estado",
        "estado.avisos",
        "estado.ciclos",
        "estado.encuentros",
        "estado.encuentros.enLosProximosDias",
        "estado.encuentros.porVenir",
        "estado.encuentros.total",
        "estado.porArancel",
        "estado.porBarrio",
        "estado.porEstado",
        "estado.porModalidad",
        "estado.porTipo",
        "estado.publicadas",
        "estado.publicadas.completas",
        "estado.publicadas.conCupo",
        "estado.publicadas.conDescripcionSuficiente",
        "estado.publicadas.conEtiquetas",
        "estado.publicadas.conFlyer",
        "estado.publicadas.conFuturo",
        "estado.publicadas.conInscripcion",
        "estado.publicadas.enGoogle",
        "estado.publicadas.enGoogle.admitenMonto",
        "estado.publicadas.enGoogle.conMonto",
        "estado.publicadas.enGoogle.conQuienLaDa",
        "estado.publicadas.enGoogle.conWebDelOrganizador",
        "estado.publicadas.historicas",
        "estado.publicadas.total",
        "estado.sueltas",
        "estado.total",
        "ritmo",
        "ritmo.mapa",
        "ritmo.mapa.diasVacios",
        "ritmo.mapa.maximo",
        "ritmo.mapa.semanas",
        "ritmo.mapa.total",
        "ritmo.porDia",
        "ritmo.porFranja",
        "ritmo.porVenir",
        "ritmo.semanasVacias",
        "sedes",
        "sedes.conSede",
        "sedes.enSedeRepetida",
        "sedes.repetidas",
        "titulos",
      ]
    `);
  });
});

describe('B-379 — la guarda anti-loop (trampa 3)', () => {
  it('el write-back de calendarEventId no pide recálculo', () => {
    const [antes] = catalogo(ts) as unknown as Record<string, any>[];
    const despues = {
      ...antes,
      sesiones: antes.sesiones.map((s: object) => ({ ...s, calendarEventId: 'evt_1' })),
    };
    expect(pideRebuild(antes, despues)).toBe(false);
    expect(pideRebuild(antes, { ...antes, titulo: 'Otro' })).toBe(true);
  });

  it('syncCalendar marca el tablero adentro del mismo `if (pideRebuild(...))`', () => {
    const fuente = readFileSync(new URL('../functions/calendario-trigger.js', import.meta.url), 'utf8');
    const desde = fuente.indexOf('if (pideRebuild(antes, despues)) {');
    expect(desde).toBeGreaterThan(-1);
    const marca = fuente.indexOf('marcarEstadoDelCatalogo(db)', desde);
    const cierre = fuente.indexOf('\n    }\n', desde);
    expect(marca).toBeGreaterThan(desde);
    expect(marca).toBeLessThan(cierre);
  });

  it('la marca escribe solo `marcadoEn`, con merge', async () => {
    const set = vi.fn(async () => undefined);
    const db = { doc: vi.fn(() => ({ set })) };
    await marcarEstadoDelCatalogo(db, { esperas: [] });
    expect(db.doc).toHaveBeenCalledWith(DOC_ESTADO_DEL_CATALOGO);
    const [datos, opciones] = set.mock.calls[0] as unknown as [Record<string, unknown>, unknown];
    expect(Object.keys(datos)).toEqual(['marcadoEn']);
    expect(opciones).toEqual({ merge: true });
  });
});

describe('B-379 — cuándo se recalcula', () => {
  const t = (iso: string) => Timestamp.fromDate(new Date(iso));
  const ahora = new Date('2026-12-03T15:00:00Z').getTime();
  const base = { version: 1, calculadoEn: t('2026-12-03T14:00:00Z'), calculadoSobre: t('2026-12-03T13:00:00Z') };

  it('sin documento, o de otra versión: sí', () => {
    expect(debeRecalcular(null, ahora)).toBe(true);
    expect(debeRecalcular({ ...base, version: 0 }, ahora)).toBe(true);
  });
  it('sin marca nueva y el mismo día: no', () => {
    expect(debeRecalcular({ ...base, marcadoEn: t('2026-12-03T13:00:00Z') }, ahora)).toBe(false);
  });
  it('con una marca posterior a la del cálculo: sí', () => {
    expect(debeRecalcular({ ...base, marcadoEn: t('2026-12-03T14:30:00Z') }, ahora)).toBe(true);
  });
  it('si la última vez no entraba, una marca no alcanza: solo el cambio de día', () => {
    const grande = { ...base, tablero: null, marcadoEn: t('2026-12-03T14:30:00Z') };
    expect(debeRecalcular(grande, ahora)).toBe(false);
    expect(debeRecalcular(grande, new Date('2026-12-04T04:00:00Z').getTime())).toBe(true);
  });
  it('cambió el día en Buenos Aires (no en UTC): sí', () => {
    // 02:00Z del 4 es 23:00 del 3 en Buenos Aires: mismo día, no recalcula.
    const calc = { ...base, calculadoEn: t('2026-12-03T16:00:00Z') };
    expect(debeRecalcular(calc, new Date('2026-12-04T02:00:00Z').getTime())).toBe(false);
    expect(debeRecalcular(calc, new Date('2026-12-04T03:30:00Z').getTime())).toBe(true);
  });
});

/** Un `db` de mentira con lo justo: un documento y una colección. */
const dbFalso = (guardado: Record<string, unknown> | null, actividades: ActividadConId[]) => {
  const set = vi.fn(async () => undefined);
  const get = vi.fn(async () => ({
    docs: actividades.map(({ id, ...datos }) => ({ id, data: () => datos })),
  }));
  const db = {
    doc: () => ({
      get: async () => ({ exists: !!guardado, data: () => guardado }),
      set,
    }),
    collection: vi.fn(() => ({ get })),
  };
  return { db, set, get };
};

describe('B-379 — el paso de la corrida programada', () => {
  const ahora = AHORA.getTime();
  const t = (iso: string) => Timestamp.fromDate(new Date(iso));

  it('al día: no lee la colección', async () => {
    const { db, get, set } = dbFalso(
      { version: 1, calculadoEn: t('2026-12-03T14:00:00Z'), calculadoSobre: null },
      catalogo(ts),
    );
    expect((await recalcularEstadoDelCatalogo(db, ahora)).hecho).toBe('al-dia');
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it('con marca: recalcula, guarda sobre qué marca, y reemplaza el tablero entero', async () => {
    const marca = t('2026-12-03T14:30:00Z');
    const { db, set } = dbFalso(
      { version: 1, calculadoEn: t('2026-12-03T14:00:00Z'), calculadoSobre: null, marcadoEn: marca },
      catalogo((iso) => t(iso)),
    );
    const r = await recalcularEstadoDelCatalogo(db, ahora);
    expect(r.hecho).toBe('recalculado');
    const [datos, opciones] = set.mock.calls[0] as unknown as [Record<string, any>, { mergeFields: string[] }];
    expect(datos.calculadoSobre).toBe(marca);
    // `mergeFields` y no `merge`: un merge profundo dejaría claves viejas del
    // tablero anterior, y no toca `marcadoEn` (la carrera de B-85).
    expect(opciones.mergeFields).toContain('tablero');
    expect(opciones.mergeFields).not.toContain('marcadoEn');
    expect(datos.tablero.estado.total).toBe(tableroDelCatalogo(catalogo(ts), AHORA).estado.total);
  });

  it('si no entra en un documento, no guarda el tablero', () => {
    const muchos = Array.from({ length: 1 }, () => catalogo(ts)[0]).map((a) => ({
      ...a,
      titulo: 'x'.repeat(BYTES_MAXIMOS),
    })) as ActividadConId[];
    const { documento, bytes } = documentoDelTablero(muchos, ahora, null);
    expect(documento).toBeNull();
    expect(bytes).toBeGreaterThan(BYTES_MAXIMOS);
  });
});
