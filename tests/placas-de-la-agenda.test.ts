import { describe, expect, it } from 'vitest';
import { construirIndice, type Indice } from '@/lib/eventsJson';
import { mapaDeEtiquetas } from '@/lib/listadoPublico';
import {
  FILAS_POR_PLACA,
  LIMITE_DEL_COPY,
  copyDeLaAgenda,
  cuandoDelCopy,
  diasParaElegir,
  fichasDeLosDias,
  horarioDe,
  placasDe,
  presetDe,
  PRESETS_DE_COLOR,
  COLORES_POR_DEFECTO,
} from '@/lib/placasDeLaAgenda';
import { DOMINIO } from '@/lib/rutasPublicas';
import { toPublic } from '@/lib/toPublic';
import { actividadDePrueba, type OpcionesDeEntrada } from './fixtures/indice';

/**
 * Las placas de la agenda — B-2260. Salen del `events.json` publicado, como el
 * correo (D-801): cuatro actividades por placa y el copy del posteo.
 */

const ETIQUETAS = mapaDeEtiquetas({});
const indice = (actividades: readonly OpcionesDeEntrada[]): Indice =>
  construirIndice({
    actividades: actividades.map((o, i) => toPublic(actividadDePrueba(o), o.id ?? `act_${i}`)),
    opciones: {},
    version: '1.11.0+abc1234',
    generadoEn: '2026-12-01T00:00:00.000Z',
  });
// Jueves 10 de diciembre, 11 de la mañana en Buenos Aires.
const AHORA = new Date('2026-12-10T14:00:00Z');
const act = (i: number, iso: string, over: OpcionesDeEntrada = {}): OpcionesDeEntrada => ({
  id: `act_${i}`,
  slug: `actividad-${i}`,
  titulo: `Actividad ${i}`,
  fechas: [iso],
  ...over,
});

describe('los días y las fichas', () => {
  it('ofrece los días desde hoy con cuántos encuentros tiene cada uno', () => {
    const dias = diasParaElegir(
      indice([act(1, '2026-12-12T21:00:00Z'), act(2, '2026-12-12T23:00:00Z'), act(3, '2026-12-13T21:00:00Z')]),
      AHORA,
    );
    expect(dias[0]!.clave).toBe('2026-12-10');
    expect(dias.find((d) => d.clave === '2026-12-12')).toMatchObject({ cantidad: 2, rotulo: 'sábado 12 de diciembre' });
    expect(dias.find((d) => d.clave === '2026-12-13')!.cantidad).toBe(1);
  });

  it('las fichas son solo de los días elegidos, en orden de hora, con la página de cada una', () => {
    const fichas = fichasDeLosDias(
      indice([
        act(1, '2026-12-12T23:00:00Z', { organizador: 'La Libre' }),
        act(2, '2026-12-12T14:00:00Z'),
        act(3, '2026-12-13T21:00:00Z'),
      ]),
      ['2026-12-12'],
      AHORA,
      ETIQUETAS,
    );
    expect(fichas.map((f) => f.titulo)).toEqual(['Actividad 2', 'Actividad 1']);
    // 20 a 22 en Buenos Aires: el fixture dura dos horas.
    expect(fichas[1]).toMatchObject({ horario: '20 a 22', organizador: 'La Libre', ruta: '/actividad/actividad-1/' });
  });

  it('un encuentro a las 22 de Buenos Aires (01:00Z del día siguiente) cae en el día de Buenos Aires', () => {
    const fichas = fichasDeLosDias(indice([act(1, '2026-12-13T01:00:00Z')]), ['2026-12-12'], AHORA, ETIQUETAS);
    expect(fichas.map((f) => f.dia)).toEqual(['2026-12-12']);
  });

  it('un organizador que no es un nombre («--») no se imprime', () => {
    const [f] = fichasDeLosDias(indice([act(1, '2026-12-12T23:00:00Z', { organizador: '--' })]), ['2026-12-12'], AHORA, ETIQUETAS);
    expect(f!.organizador).toBe('');
  });

  it('el horario: media hora, a confirmar, y lo que termina otro día', () => {
    const inicio = new Date('2026-12-12T21:30:00Z');
    expect(horarioDe(inicio, new Date('2026-12-12T22:30:00Z'), false)).toBe('18:30 a 19:30');
    expect(horarioDe(inicio, null, true)).toBe('Horario a confirmar');
    expect(horarioDe(inicio, new Date('2026-12-15T23:00:00Z'), false)).toBe('Desde las 18:30');
  });
});

describe('las placas', () => {
  it('parte las elegidas de a cuatro, con el día y el mes', () => {
    const fichas = fichasDeLosDias(
      indice(Array.from({ length: 9 }, (_, i) => act(i, `2026-12-12T${String(12 + i).padStart(2, '0')}:00:00Z`))),
      ['2026-12-12'],
      AHORA,
      ETIQUETAS,
    );
    const placas = placasDe(fichas);
    expect(placas.map((p) => p.length)).toEqual([FILAS_POR_PLACA, FILAS_POR_PLACA, 1]);
    expect(placas[0]![0]).toEqual({ dia: '12', mes: 'Dic', titulo: 'Actividad 0' });
  });
});

describe('el copy', () => {
  it('dice el día, cada actividad con su horario, la agenda y los hashtags', () => {
    const fichas = fichasDeLosDias(
      indice([act(1, '2026-12-12T21:00:00Z', { tipo: 'club-lectura', organizador: 'La Libre' })]),
      ['2026-12-12'],
      AHORA,
      ETIQUETAS,
    );
    const { texto, faltan } = copyDeLaAgenda(fichas);
    expect(faltan).toBe(0);
    expect(texto.startsWith('📚 Agenda literaria del sábado 12 📚')).toBe(true);
    expect(texto).toContain('📚 Actividad 1\n🕕 18 a 20');
    expect(texto).toContain('Organiza La Libre');
    expect(texto).toContain(DOMINIO);
    expect(texto.trim().split('\n').pop()).toContain('#clubdelectura');
  });

  it('sin horario no pone reloj', () => {
    const fichas = fichasDeLosDias(indice([act(1, '2026-12-12T21:00:00Z')]), ['2026-12-12'], AHORA, ETIQUETAS);
    const { texto } = copyDeLaAgenda([{ ...fichas[0]!, horario: 'Horario a confirmar' }]);
    expect(texto).toContain('\nHorario a confirmar');
  });

  it('nombra los días elegidos', () => {
    expect(cuandoDelCopy(['2026-12-12'])).toBe('del sábado 12');
    expect(cuandoDelCopy(['2026-12-13', '2026-12-12'])).toBe('del sábado 12 y el domingo 13');
    expect(cuandoDelCopy(['2026-12-12', '2026-12-13', '2026-12-14'])).toBe('del sábado 12 al lunes 14');
  });

  it('con varios días, pone un renglón por día', () => {
    const fichas = fichasDeLosDias(
      indice([act(1, '2026-12-12T21:00:00Z'), act(2, '2026-12-14T21:00:00Z')]),
      ['2026-12-12', '2026-12-14'],
      AHORA,
      ETIQUETAS,
    );
    const { texto } = copyDeLaAgenda(fichas);
    expect(texto.indexOf('🗓️ SÁBADO 12/12')).toBeLessThan(texto.indexOf('Actividad 1'));
    expect(texto.indexOf('🗓️ LUNES 14/12')).toBeLessThan(texto.indexOf('Actividad 2'));
  });

  it('si no entra, saca los organizadores y después corta y lo dice', () => {
    const larga = (i: number) =>
      act(i, `2026-12-12T${String(12 + (i % 10)).padStart(2, '0')}:00:00Z`, {
        titulo: `Un título bastante largo, el número ${i}, para llenar el posteo`,
        organizador: `Organizadora número ${i}`,
      });
    // Pocas: entran sin los organizadores.
    const medianas = fichasDeLosDias(indice(Array.from({ length: 14 }, (_, i) => larga(i))), ['2026-12-12'], AHORA, ETIQUETAS);
    const sinOrganizadores = copyDeLaAgenda(medianas);
    expect(sinOrganizadores.texto.length).toBeLessThanOrEqual(LIMITE_DEL_COPY);

    // Muchas: no entran ni así, y lo dice.
    const muchas = fichasDeLosDias(indice(Array.from({ length: 40 }, (_, i) => larga(i))), ['2026-12-12'], AHORA, ETIQUETAS);
    const cortado = copyDeLaAgenda(muchas);
    expect(cortado.texto.length).toBeLessThanOrEqual(LIMITE_DEL_COPY);
    expect(cortado.faltan).toBeGreaterThan(0);
    expect(cortado.texto).toContain(`…y ${cortado.faltan} más en ${DOMINIO}`);
    expect(cortado.texto).not.toContain('Organiza ');
    expect(cortado.texto).toContain('#agendaliteraria');
  });

  it('sin nada elegido, no hay copy', () => {
    expect(copyDeLaAgenda([]).texto).toBe('');
  });
});

// Contraste WCAG entre dos colores `#rrggbb`.
const luminancia = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contraste = (a: string, b: string): number => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
};

describe('las combinaciones de colores (B-2262)', () => {
  it('la primera es la plantilla del dueño, y se reconoce', () => {
    expect(presetDe(COLORES_POR_DEFECTO)).toBe(PRESETS_DE_COLOR[0]!.id);
    expect(presetDe({ ...COLORES_POR_DEFECTO, ribetes: '#000000' })).toBeNull();
  });

  it('en todas, el título blanco se lee sobre el color de arriba y los ribetes se distinguen del fondo', () => {
    for (const p of PRESETS_DE_COLOR) {
      expect(contraste('#ffffff', p.fondoArriba), `${p.nombre}: título`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(p.ribetes, p.fondoArriba), `${p.nombre}: ribetes arriba`).toBeGreaterThanOrEqual(1.5);
    }
    expect(new Set(PRESETS_DE_COLOR.map((p) => p.id)).size).toBe(PRESETS_DE_COLOR.length);
  });
});
