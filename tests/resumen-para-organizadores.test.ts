import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  resumenesParaOrganizadores,
  textoDelArchivo,
  vistasGuardadas,
} from '../scripts/resumen-para-organizadores.mjs';

/**
 * El resumen para organizadores — roadmap 3.9, B-2246. La mitad que decide quién
 * entra, qué cuenta y qué dice el borrador. La que lee la base se probó contra el
 * emulador (docs/08-operacion.md).
 */

const AHORA = new Date('2026-12-03T15:00:00Z');
const dia = (iso: string) => new Date(`${iso}T21:00:00Z`);
const ses = (iso: string, cancelada = false) => ({ inicio: dia(iso), cancelada });

const act = (
  slug: string,
  org: string,
  fechas: string[],
  extra: Record<string, unknown> = {},
) => ({
  estado: 'publicado',
  titulo: `Título ${slug}`,
  slug,
  organizador: { nombre: org, instagram: '@casa.prueba', web: 'https://ejemplo.org' },
  sesiones: fechas.map((f) => ses(f)),
  ...extra,
});

describe('resumenesParaOrganizadores', () => {
  const actividades = [
    act('a1', 'Casa Uno', ['2026-10-01', '2026-10-08', '2026-12-20']),
    act('a2', 'casa uno ', ['2026-11-02']),
    act('b1', 'Casa Dos', ['2026-09-10']),
    act('viejo', 'Casa Tres', ['2026-05-01']),
    act('borrador', 'Casa Tres', ['2026-10-01'], { estado: 'borrador' }),
    act('cancelada', 'Casa Cuatro', ['2026-10-01'], { sesiones: [ses('2026-10-01', true)] }),
    act('futura', 'Casa Dos', ['2027-01-15']),
    act('sin-org', '', ['2026-10-01']),
  ];

  it('junta las variantes de tipeo, cuenta solo lo publicado y no cancelado de la ventana', () => {
    const r = resumenesParaOrganizadores({ actividades, ahora: AHORA });
    expect(r.borradores.map((b) => [b.slug, b.actividades.length, b.encuentros, b.porVenir])).toEqual([
      ['casa-uno', 2, 3, 1],
      ['casa-dos', 1, 1, 1],
    ]);
    expect(r.sinOrganizador).toBe(1);
  });

  it('respeta el tope', () => {
    const r = resumenesParaOrganizadores({ actividades, ahora: AHORA, tope: 1 });
    expect(r.borradores).toHaveLength(1);
  });

  it('sin analítica guardada, el borrador no habla de vistas', () => {
    const r = resumenesParaOrganizadores({ actividades, ahora: AHORA });
    expect(r.hayVistas).toBe(false);
    for (const b of r.borradores) expect(b.texto).not.toMatch(/vista/);
  });

  it('con analítica, menciona solo la actividad que está en el top y con su número', () => {
    const analitica = {
      ga4: {
        estado: 'ok',
        ventana: { desde: '2026-11-03', hasta: '2026-11-30' },
        paginas: [
          { clave: '/', valor: 900 },
          { clave: '/actividad/a1/', valor: 120 },
          { clave: '/actividad/otra/', valor: 80 },
        ],
      },
    };
    const r = resumenesParaOrganizadores({ actividades, analitica, ahora: AHORA });
    const uno = r.borradores[0];
    expect(uno.texto).toMatch(/«Título a1» estuvo entre las diez páginas más vistas .* con 120 vistas/);
    expect(uno.texto).not.toMatch(/Título a2».*vistas/);
    // ga4.paginas es screenPageViews, no sesiones: son vistas, no visitas.
    expect(uno.texto).not.toMatch(/visitas/);
    expect(r.borradores[1].texto).not.toMatch(/vista/);
  });

  it('una mitad de GA4 en falla no aporta vistas', () => {
    expect(vistasGuardadas({ ga4: { estado: 'falla', motivo: 'x' } }).porSlug.size).toBe(0);
    expect(vistasGuardadas(null).porSlug.size).toBe(0);
  });

  it('enlaza la página del organizador solo si su opción está aprobada y con página', () => {
    const opcionesOrganizador = [
      { slug: 'casa-uno', label: 'Casa Uno', aprobada: true },
      { slug: 'casa-dos', label: 'Casa Dos', aprobada: false },
    ];
    const r = resumenesParaOrganizadores({ actividades, opcionesOrganizador, ahora: AHORA });
    expect(r.borradores[0].texto).toContain('https://agendaleh.ar/organiza/casa-uno/');
    expect(r.borradores[1].texto).not.toContain('/organiza/');
  });

  it('invita a proponer y deja el archivo con el contacto público de la ficha', () => {
    const r = resumenesParaOrganizadores({ actividades, ahora: AHORA });
    expect(r.borradores[0].texto).toContain('https://agendaleh.ar/proponer/');
    const archivo = textoDelArchivo(r);
    expect(archivo).toContain('Instagram @casa.prueba');
    expect(archivo).toContain('1. Casa Uno — 2 actividades, 3 encuentros');
  });

  it('un título con saltos de línea no escribe renglones falsos', () => {
    const r = resumenesParaOrganizadores({
      actividades: [act('x', 'Casa', ['2026-11-01'], { titulo: 'Uno\nAsunto: falso' })],
      ahora: AHORA,
    });
    expect(r.borradores[0].texto).not.toMatch(/^Asunto: falso/m);
  });
});

describe('la lectura de la base pide solo lo que usa', () => {
  it('la consulta pide exactamente estado, titulo, slug, organizador y sesiones', () => {
    const fuente = readFileSync('scripts/resumen-para-organizadores.mjs', 'utf8');
    const select = /\.select\(([^)]*)\)/.exec(fuente)?.[1] ?? '';
    expect(select.replace(/\s+/g, ' ').trim()).toBe(
      "'estado', 'titulo', 'slug', 'organizador', 'sesiones'",
    );
  });

  it('ningún centinela de lo privado llega al archivo, aunque se lo pasen (§5.1)', () => {
    const C = 'CENTINELA_PRIVADO';
    const a: Record<string, any> = {
      ...act('p', 'Casa', ['2026-11-01']),
      difusion: { arrobar: [`@${C}`], notas: C },
      online: { url: `https://zoom.us/${C}` },
      modalidades: [{ online: { url: C }, sede: { direccion: C } }],
      sede: { direccion: C },
      inscripcion: { destino: C },
      createdBy: C,
      updatedBy: C,
      descripcion: C,
    };
    a.sesiones = [{ ...a.sesiones[0], calendarEventId: C, motivoCancelacion: C, tema: C }];
    const archivo = textoDelArchivo(resumenesParaOrganizadores({ actividades: [a], ahora: AHORA }));
    expect(archivo).not.toContain(C);
  });

  it('si un nombre junta organizadores con contactos distintos, el encabezado lo avisa', () => {
    const otra = act('q', 'Casa', ['2026-11-02']);
    otra.organizador = { ...otra.organizador, instagram: '@otra.casa' };
    const archivo = textoDelArchivo(
      resumenesParaOrganizadores({ actividades: [act('p', 'Casa', ['2026-11-01']), otra], ahora: AHORA }),
    );
    expect(archivo).toMatch(/OJO: 3 contactos distintos/);
  });
});
