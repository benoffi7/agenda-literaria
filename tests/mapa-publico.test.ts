/**
 * B-2232 — qué va al mapa «Leer cerca». Solo lo que ya es público, por zona, y
 * con punto cuando lo hay.
 */
import { describe, expect, it } from 'vitest';
import { consultaDeZona, filtrarPuntos, puntosDelMapa, zonasDelMapa, TIPOS_DE_PUNTO } from '@/lib/mapaPublico';
import type { EntradaDelMapa } from '@/lib/mapaPublico';

const AHORA = Date.parse('2026-12-03T12:00:00Z');
const GEO = { lat: -34.6, lng: -58.4 };

const entrada = (over: Partial<EntradaDelMapa> = {}): EntradaDelMapa => ({
  librerias: [],
  bibliotecas: [],
  lugares: [],
  emprendimientos: [],
  actividades: [],
  etiquetas: { barrio: { palermo: 'Palermo' }, ciudad: { rosario: 'Rosario' } },
  ahora: AHORA,
  ...over,
});

const ficha = (over: Record<string, unknown> = {}) =>
  ({ slug: 'f', nombre: 'Ficha', direccion: 'Calle 1', barrio: 'palermo', ciudad: 'caba', geo: null, ...over }) as never;

const actividad = (over: Record<string, unknown> = {}) =>
  ({
    slug: 'taller',
    titulo: 'Taller',
    sesiones: [
      { id: 's1', inicio: '2026-12-10T20:00:00Z', fin: '2026-12-10T22:00:00Z', cancelada: false },
      { id: 's2', inicio: '2026-12-17T20:00:00Z', fin: '2026-12-17T22:00:00Z', cancelada: false },
    ],
    modalidades: [
      { id: 'm', modalidad: 'presencial', sede: { nombre: 'La Sede', direccion: 'C 2', barrio: 'palermo', ciudad: 'caba', geo: GEO }, online: null },
    ],
    ...over,
  }) as never;

describe('puntosDelMapa — B-2232', () => {
  it('una librería entra con su zona y su punto; sin punto entra igual, solo por la zona', () => {
    const [con, sin] = puntosDelMapa(
      entrada({ librerias: [ficha({ slug: 'a', nombre: 'Alfa', geo: GEO }), ficha({ slug: 'b', nombre: 'Beta' })] }),
    );
    expect(con).toMatchObject({ tipo: 'libreria', zonaLabel: 'Palermo', geo: GEO, href: '/guia/librerias/a/' });
    expect(sin).toMatchObject({ nombre: 'Beta', geo: null });
  });

  it('fuera de CABA la zona es la ciudad', () => {
    const [p] = puntosDelMapa(entrada({ bibliotecas: [ficha({ barrio: '', ciudad: 'rosario' })] }));
    expect(p.zonaLabel).toBe('Rosario');
  });

  it('una feria de libros entra siempre, con su ficha — B-2230: una plaza es espacio público', () => {
    const [p] = puntosDelMapa(entrada({ ferias: [ficha({ slug: 'plaza-italia', nombre: 'Plaza Italia', geo: GEO })] }));
    expect(p).toMatchObject({ tipo: 'feria', href: '/guia/ferias/plaza-italia/', geo: GEO, zonaLabel: 'Palermo' });
  });

  it('un emprendimiento sin local no entra', () => {
    expect(puntosDelMapa(entrada({ emprendimientos: [ficha({ direccion: null })] }))).toEqual([]);
  });

  it('un lugar usa `donde`, que ya viene sin dirección ni punto si es una casa', () => {
    const lugar = { slug: 'casa', nombre: 'Casa', donde: { direccion: '', barrio: 'palermo', ciudad: 'caba', provincia: 'caba', geo: null } } as never;
    const [p] = puntosDelMapa(entrada({ lugares: [lugar] }));
    expect(p).toMatchObject({ tipo: 'lugar', detalle: '', geo: null, zonaLabel: 'Palermo' });
  });

  it('una actividad presencial próxima entra una vez por sede, con su próximo encuentro y hasta cuándo', () => {
    const [p] = puntosDelMapa(entrada({ actividades: [actividad()] }));
    expect(p).toMatchObject({ tipo: 'actividad', href: '/actividad/taller/', geo: GEO, hasta: '2026-12-17T22:00:00Z' });
    expect(p.detalle).toContain('La Sede');
    expect(p.detalle).toContain('próximo: 10 dic');
  });

  it('pero no si ya pasó, está cancelada o es virtual', () => {
    const pasada = actividad({ sesiones: [{ id: 's', inicio: '2026-11-01T20:00:00Z', fin: '2026-11-01T22:00:00Z', cancelada: false }] });
    const cancelada = actividad({ sesiones: [{ id: 's', inicio: '2026-12-10T20:00:00Z', fin: '2026-12-10T22:00:00Z', cancelada: true }] });
    const virtual = actividad({ modalidades: [{ id: 'm', modalidad: 'virtual', sede: null, online: { plataforma: 'zoom' } }] });
    expect(puntosDelMapa(entrada({ actividades: [pasada, cancelada, virtual] }))).toEqual([]);
  });
});

describe('filtrarPuntos y zonasDelMapa', () => {
  const puntos = puntosDelMapa(
    entrada({
      librerias: [ficha({ slug: 'a' })],
      bibliotecas: [ficha({ slug: 'b', barrio: '', ciudad: 'rosario' })],
      actividades: [actividad()],
    }),
  );

  it('filtra por tipo y por zona', () => {
    const todos = new Set(TIPOS_DE_PUNTO);
    expect(filtrarPuntos(puntos, { tipos: todos, zona: '', ahora: AHORA })).toHaveLength(3);
    expect(filtrarPuntos(puntos, { tipos: new Set(['libreria'] as const), zona: '', ahora: AHORA })).toHaveLength(1);
    expect(filtrarPuntos(puntos, { tipos: todos, zona: 'rosario', ahora: AHORA })).toHaveLength(1);
  });

  it('saca la actividad que venció entre un build y el siguiente', () => {
    const despues = Date.parse('2026-12-20T00:00:00Z');
    expect(filtrarPuntos(puntos, { tipos: new Set(TIPOS_DE_PUNTO), zona: '', ahora: despues })).toHaveLength(2);
  });

  it('las zonas salen ordenadas y sin repetir', () => {
    expect(zonasDelMapa(puntos)).toEqual([
      { slug: 'palermo', label: 'Palermo', esBarrio: true },
      { slug: 'rosario', label: 'Rosario', esBarrio: false },
    ]);
  });
});

describe('lo que no tiene barrio ni ciudad no entra (pedido del dueño, 2026-12-03)', () => {
  it('una ficha sin zona queda afuera', () => {
    const entradaSinZona = {
      librerias: [{ slug: 'x', nombre: 'X', direccion: 'C', barrio: '', ciudad: '', geo: null }],
      bibliotecas: [], lugares: [], emprendimientos: [], actividades: [],
      etiquetas: {}, ahora: Date.parse('2026-12-03T12:00:00Z'),
    } as never;
    expect(puntosDelMapa(entradaSinZona)).toEqual([]);
  });
});

describe('consultaDeZona — cómo se ubica una zona en el mapa', () => {
  it('un barrio se busca dentro de CABA, una ciudad en el país', () => {
    expect(consultaDeZona({ label: 'Palermo', esBarrio: true })).toBe('Palermo, Ciudad Autónoma de Buenos Aires, Argentina');
    expect(consultaDeZona({ label: 'Rosario', esBarrio: false })).toBe('Rosario, Argentina');
  });
});
