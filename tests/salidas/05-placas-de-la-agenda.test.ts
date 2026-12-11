/**
 * Salida 5: las placas de la agenda y su copy (B-2260, D-1301).
 *
 * Un barrido de salidas públicas, partido de
 * `tests/barrido-de-salidas-publicas.test.ts` (PRD 6, M-12). Sale del
 * `events.json` publicado como el posteo semanal (D-801): el link de la reunión,
 * la dirección y el destino de la inscripción **no están en la mano** del
 * módulo. Esto lo fija para el día que alguien cambie la entrada por algo más
 * ancho «para tener la dirección».
 */
import { describe, expect, it } from 'vitest';
import { construirIndice } from '@/lib/eventsJson';
import { copyDeLaAgenda, fichasDeLosDias, placasDe } from '@/lib/placasDeLaAgenda';
import { toPublic } from '@/lib/toPublic';
import { LABELS_CENTINELA, actividadCentinela } from '../fixtures/centinelas';
import { barrer, type Excepcion } from '../fixtures/barrido';

// La primera sesión centinela es el 3 de septiembre de 2026, 19:00 en Buenos Aires.
const AHORA = new Date('2026-09-03T14:00:00Z');
const DIA = '2026-09-03';

const fichas = () => {
  const indice = construirIndice({
    actividades: [toPublic(actividadCentinela(), 'act_placas')],
    opciones: {},
    version: '1.11.0+abc1234',
    generadoEn: '2026-09-03T12:00:00.000Z',
  });
  const f = fichasDeLosDias(indice, [DIA], AHORA, LABELS_CENTINELA);
  // Control positivo: sin una ficha, el barrido correría sobre la nada.
  expect(f.length, 'el día elegido quedó sin ficha').toBeGreaterThan(0);
  return f;
};

const PERMITIDO_EN_EL_COPY: readonly Excepcion[] = [
  { nombre: 'el título', centinelas: ['titulo'], porque: 'es lo que cada renglón anuncia.' },
  {
    nombre: 'el lugar y el arancel, vía `tarjetaPublica`',
    centinelas: ['sede.nombre', 'labels.barrio', 'labels.ciudad', 'labels.provincia', 'labels.arancel'],
    porque:
      'la misma línea del listado y del correo (`lugarDeTarjeta`, `arancelDeTarjeta`): sin ' +
      'dirección ni notas del arancel, que el índice no lleva.',
  },
  {
    nombre: 'el nombre del organizador',
    centinelas: ['organizador.nombre'],
    porque:
      '«Organiza …», el nombre que la página de detalle ya publica. Sin arroba: los handles no ' +
      'están en el índice (D-1301).',
  },
];

describe('barrido de las placas de la agenda y su copy (§5, salida 5, B-2260)', () => {
  it('el copy y las placas de la agenda solo llevan lo que el índice publica: ni el link de la reunión, ni la dirección, ni el destino (§5.1, trampa 5, D-801)', () => {
    const f = fichas();
    barrer('copy de las placas de la agenda', copyDeLaAgenda(f).texto, PERMITIDO_EN_EL_COPY);
    // La placa es una imagen que se comparte sola: lleva el día, el mes y el título, nada más.
    barrer('filas de las placas de la agenda', JSON.stringify(placasDe(f)), [PERMITIDO_EN_EL_COPY[0]!]);
  });

  it('el barrido detecta la fuga si alguien mete la entrada entera en la fila', () => {
    const f = fichas().map((x) => ({ ...x, titulo: `${x.titulo} ${JSON.stringify(actividadCentinela())}` }));
    let mensaje = '';
    try {
      barrer('placas (mutación: el documento entero en el título)', JSON.stringify(placasDe(f)), [PERMITIDO_EN_EL_COPY[0]!]);
    } catch (e) {
      mensaje = e instanceof Error ? e.message : String(e);
    }
    expect(mensaje).toContain('FUGA');
  });
});
