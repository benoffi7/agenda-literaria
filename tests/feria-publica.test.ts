import { describe, expect, it } from 'vitest';
import {
  conFichasPublicadas,
  construirIndiceDeFerias,
  datosEstructuradosDeFeria,
  descripcionDeFeria,
  feriaPublica,
  fichaDeFeria,
  migasDeFeria,
  puestoPublico,
  puestosPublicos,
  temporadaVigente,
} from '@/lib/feriaPublica';
import { MAX_PUESTOS_FERIA } from '@/types/feria';
import {
  ID_PUESTO_OCULTO,
  ID_PUESTO_PUBLICO,
  PRIVADOS_DE_FERIA,
  PUBLICOS_DE_FERIA,
  feriaCentinela,
} from './fixtures/centinelas-feria';

/**
 * **La proyección pública de una feria** — B-2230, salida 37 de
 * `docs/07-seguridad.md`.
 *
 * El barrido arma **todas** las salidas de la feria —el registro de
 * `/ferias.json`, el índice, la ficha, su `meta description`, el JSON-LD y las
 * migas— con el fixture de centinelas y exige que ninguno de los privados
 * aparezca en ninguna, y que los públicos sí (sin el control positivo, una
 * proyección que no publicara nada pasaría en verde).
 */
const publicadas = { librerias: new Set(['centinela-libreria']), emprendimientos: new Set<string>() };

const salidas = (): Record<string, string> => {
  const publica = conFichasPublicadas(feriaPublica(feriaCentinela()), publicadas);
  const ficha = fichaDeFeria(publica, { ahora: new Date('2026-12-03T12:00:00-03:00') });
  const indice = construirIndiceDeFerias({
    ferias: [publica],
    vocabularios: {},
    version: 'v',
    generadoEn: 'g',
  });
  return {
    registro: JSON.stringify(publica),
    indice: JSON.stringify(indice),
    ficha: JSON.stringify(ficha),
    descripcion: descripcionDeFeria(ficha),
    jsonLd: JSON.stringify(datosEstructuradosDeFeria(ficha)),
    migas: JSON.stringify(migasDeFeria(ficha)),
  };
};

describe('lo privado de una feria no sale a ninguna salida — B-2230', () => {
  it('control positivo: lo público sí sale', () => {
    const { registro, ficha } = salidas();
    for (const valor of Object.values(PUBLICOS_DE_FERIA)) {
      expect(registro + ficha, `falta «${valor}»`).toContain(valor);
    }
  });

  it('ninguno de los centinelas privados aparece en ninguna salida', () => {
    for (const [salida, texto] of Object.entries(salidas())) {
      for (const [campo, valor] of Object.entries(PRIVADOS_DE_FERIA)) {
        expect(texto, `«${campo}» se escapó a ${salida}`).not.toContain(valor);
      }
    }
  });

  it('el WhatsApp sin la casilla no sale; con la casilla sale como `wa.me`', () => {
    const publica = feriaPublica(feriaCentinela());
    const oculto = publica.puestos.find((p) => p.id === ID_PUESTO_OCULTO)!;
    const visible = publica.puestos.find((p) => p.id === ID_PUESTO_PUBLICO)!;
    expect(oculto.whatsapp).toBeNull();
    expect(visible.whatsapp).toBe(PUBLICOS_DE_FERIA.whatsappPublico);
    const ficha = fichaDeFeria(publica);
    expect(ficha.puestos.find((p) => p.id === ID_PUESTO_PUBLICO)!.enlaces.whatsapp).toBe(
      `https://wa.me/${PUBLICOS_DE_FERIA.whatsappPublico}`,
    );
    expect(ficha.puestos.find((p) => p.id === ID_PUESTO_OCULTO)!.enlaces.whatsapp).toBeNull();
  });

  it('la casilla se compara con `=== true`: un texto escrito a mano no publica el número', () => {
    const p = puestoPublico({
      id: 'pst_12345678',
      nombre: 'X',
      whatsapp: '5491100002222',
      whatsappPublico: 'si',
    });
    expect(p?.whatsapp).toBeNull();
  });

  it('el JSON-LD de los puestos lleva el nombre y el enlace, ni quién atiende ni el WhatsApp', () => {
    const { jsonLd } = salidas();
    expect(jsonLd).toContain(PUBLICOS_DE_FERIA['puesto.nombre']);
    expect(jsonLd).not.toContain(PUBLICOS_DE_FERIA['puesto.atiende']);
    expect(jsonLd).not.toContain(PUBLICOS_DE_FERIA.whatsappPublico);
  });

  it('quién atiende no entra al índice de búsqueda', () => {
    const { searchText } = feriaPublica(feriaCentinela());
    // Control positivo: el nombre del puesto sí entra.
    expect(searchText).toContain(PUBLICOS_DE_FERIA['puesto.nombre'].toLowerCase());
    expect(searchText).not.toContain(PUBLICOS_DE_FERIA['puesto.atiende'].toLowerCase());
  });
});

describe('el índice y la meta description — auditor-privacidad sobre B-2230', () => {
  it('el índice /ferias.json no lleva quién atiende ni el WhatsApp de un puesto (D-129, D-1295)', () => {
    const { indice } = salidas();
    expect(indice).toContain(PUBLICOS_DE_FERIA['puesto.nombre']);
    expect(indice).not.toContain(PUBLICOS_DE_FERIA['puesto.atiende']);
    expect(indice).not.toContain(PUBLICOS_DE_FERIA.whatsappPublico);
    expect(indice).not.toContain(PUBLICOS_DE_FERIA['puesto.horario']);
  });

  it('la meta description sin descripción no lleva ningún centinela privado ni quién atiende', () => {
    const doc = { ...feriaCentinela(), descripcion: null };
    const texto = descripcionDeFeria(fichaDeFeria(feriaPublica(doc)));
    expect(texto).toContain(PUBLICOS_DE_FERIA.direccion);
    for (const valor of [...Object.values(PRIVADOS_DE_FERIA), PUBLICOS_DE_FERIA['puesto.atiende'], PUBLICOS_DE_FERIA.whatsappPublico]) {
      expect(texto).not.toContain(valor);
    }
  });
});

describe('los puestos se filtran uno por uno — las reglas no iteran listas (B-842)', () => {
  it('descarta el puesto sin id `pst_`, sin nombre o que no es un objeto', () => {
    expect(
      puestosPublicos([
        { id: 'ses_12345678', nombre: 'Con id ajeno' },
        { id: 'pst_12345678', nombre: '   ' },
        'texto',
        null,
        { id: 'pst_abcdefgh', nombre: 'Bueno' },
      ]).map((p) => p.nombre),
    ).toEqual(['Bueno']);
  });

  it('descarta los ids repetidos (trampa 2) y corta en el tope', () => {
    const muchos = Array.from({ length: MAX_PUESTOS_FERIA + 5 }, (_, i) => ({
      id: `pst_${String(i).padStart(8, '0')}`,
      nombre: `Puesto ${i}`,
    }));
    expect(puestosPublicos(muchos)).toHaveLength(MAX_PUESTOS_FERIA);
    expect(
      puestosPublicos([
        { id: 'pst_12345678', nombre: 'Uno' },
        { id: 'pst_12345678', nombre: 'Otro' },
      ]),
    ).toHaveLength(1);
  });

  it('una lista que no es lista no tira el build', () => {
    expect(puestosPublicos({ a: 1 })).toEqual([]);
    expect(puestosPublicos(undefined)).toEqual([]);
  });

  it('la ficha enlazada sale solo si esa ficha está publicada', () => {
    const publica = feriaPublica(feriaCentinela());
    const conEnlace = conFichasPublicadas(publica, publicadas);
    const sinEnlace = conFichasPublicadas(publica, {
      librerias: new Set(),
      emprendimientos: new Set(),
    });
    const id = ID_PUESTO_PUBLICO;
    expect(conEnlace.puestos.find((p) => p.id === id)!.ficha).toEqual({
      directorio: 'librerias',
      slug: 'centinela-libreria',
    });
    expect(sinEnlace.puestos.find((p) => p.id === id)!.ficha).toBeNull();
    expect(JSON.stringify(sinEnlace)).not.toContain('centinela-libreria');
    expect(fichaDeFeria(conEnlace).puestos.find((p) => p.id === id)!.ficha?.href).toBe(
      '/guia/librerias/centinela-libreria/',
    );
  });
});

describe('la temporada vigente, en hora argentina — trampa 1', () => {
  it('otoño-invierno va del 21 de marzo al 20 de septiembre, inclusive', () => {
    expect(temporadaVigente(new Date('2026-03-20T12:00:00-03:00'))).toBe('primaveraVerano');
    expect(temporadaVigente(new Date('2026-03-21T00:00:00-03:00'))).toBe('otonoInvierno');
    expect(temporadaVigente(new Date('2026-07-09T12:00:00-03:00'))).toBe('otonoInvierno');
    expect(temporadaVigente(new Date('2026-09-20T23:59:00-03:00'))).toBe('otonoInvierno');
    expect(temporadaVigente(new Date('2026-09-21T00:00:00-03:00'))).toBe('primaveraVerano');
    expect(temporadaVigente(new Date('2026-12-25T12:00:00-03:00'))).toBe('primaveraVerano');
  });

  it('la noche del 20 de septiembre en UTC ya es el 21, y acá todavía no', () => {
    // 2026-09-21T01:00Z es el 20 a las 22 en Buenos Aires.
    expect(temporadaVigente(new Date('2026-09-21T01:00:00Z'))).toBe('otonoInvierno');
  });

  it('la ficha lleva las dos temporadas cargadas y marca la vigente', () => {
    const ficha = fichaDeFeria(feriaPublica(feriaCentinela()), {
      ahora: new Date('2026-06-01T12:00:00-03:00'),
    });
    expect(ficha.temporadas.map((t) => t.temporada)).toEqual(['otonoInvierno', 'primaveraVerano']);
    expect(ficha.vigente).toBe('otonoInvierno');
  });

  it('una temporada sin horario no se imprime', () => {
    const doc = feriaCentinela();
    doc.horario = { otonoInvierno: 'De 10 a 18', primaveraVerano: null };
    expect(fichaDeFeria(feriaPublica(doc)).temporadas.map((t) => t.temporada)).toEqual([
      'otonoInvierno',
    ]);
  });
});
