import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { sinComentarios } from '../scripts/sin-comentarios.mjs';
import { CAMPOS_PUBLICOS_POR_DIRECTORIO } from '../functions/directorios.js';
import { ESTADOS_DIRECTORIO } from '@/lib/directorios';
import {
  RE_SLUG,
  feriaFormSchema,
  feriaVacia,
  fichaDeValor,
  formAFeria,
  formAPuesto,
} from '@/lib/feria-schema';
import { feriaPublica } from '@/lib/feriaPublica';
import { duplicarPuesto, nuevoPuestoId, puestoVacio, RE_ID_PUESTO } from '@/lib/puestos';
import {
  MAX_IMAGENES_FERIA,
  MAX_PUESTOS_FERIA,
  MIN_DIRECCION_FERIA,
  MIN_NOMBRE_FERIA,
  TOPE_BARRIO_FERIA,
  TOPE_CIUDAD_FERIA,
  TOPE_DESCRIPCION_FERIA,
  TOPE_DIAS_FERIA,
  TOPE_DIRECCION_FERIA,
  TOPE_HORARIO_FERIA,
  TOPE_MOTIVO_FERIA,
  TOPE_NOMBRE_FERIA,
  TOPE_PROVINCIA_FERIA,
  TOPE_SEARCH_TEXT_FERIA,
  TOPE_SLUG_FERIA,
  type FeriaForm,
} from '@/types/feria';
import { feriaCentinela } from './fixtures/centinelas-feria';

/**
 * **Ferias de libros: la regla, el schema y el armado** — B-2230.
 *
 * Los topes se dicen en dos runtimes (`types/feria.ts` y `firestore.rules`) y
 * tienen que ser el mismo número: este archivo lee la regla y compara (la clase
 * de B-88, como `tests/emprendimientos.test.ts`).
 */
const raiz = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const REGLAS = readFileSync(raiz('firestore.rules'), 'utf8');

/** El bloque de `/ferias`, del banner de sección al de la siguiente, sin comentarios. */
const bloqueDeFerias = (): string => {
  const anclaje = REGLAS.indexOf('FERIAS — B-2230');
  const i = anclaje === -1 ? -1 : REGLAS.lastIndexOf('/*', anclaje);
  const siguiente = REGLAS.indexOf('══', REGLAS.indexOf('\n', anclaje));
  const j = siguiente === -1 ? -1 : REGLAS.lastIndexOf('/*', siguiente);
  if (i === -1 || j <= i) throw new Error('no se encontró el bloque de /ferias en firestore.rules');
  return sinComentarios(REGLAS.slice(i, j));
};

const cotasDeLaRegla = (): [string, string, number][] =>
  [...bloqueDeFerias().matchAll(/([\w.'()[\], ]+)\.size\(\) (<=|>=) (\d+)/g)].map((m) => [
    m[1]!.trim(),
    m[2]!,
    Number(m[3]!),
  ]);

const form = (over: Partial<FeriaForm> = {}): FeriaForm => ({
  ...feriaVacia(),
  nombre: 'Feria de Parque Centenario',
  direccion: 'Franklin y Leopoldo Marechal',
  barrio: 'caballito',
  dias: 'Todos los días',
  horario: { otonoInvierno: 'De 10 a 18', primaveraVerano: 'De 10 a 20' },
  puestos: [
    {
      ...puestoVacio(),
      nombre: 'Libros de Marta',
      atiende: 'Marta',
      whatsapp: '+54 9 11 2222-3333',
      instagram: '@librosdemarta',
    },
  ],
  ...over,
});

const rutas = (r: ReturnType<typeof feriaFormSchema.safeParse>): string[] =>
  r.success ? [] : r.error.issues.map((i) => i.path.join('.'));

describe('la regla de /ferias — B-2230', () => {
  it('el bloque existe y tiene contenido', () => {
    const bloque = bloqueDeFerias();
    expect(bloque).toContain('function formaDeFeria()');
    expect(bloque).toContain('match /ferias/{id}');
  });

  it('todas las cotas de la regla salen de una constante del modelo', () => {
    const esperadas: [string, string, number][] = [
      ['h.otonoInvierno', '<=', TOPE_HORARIO_FERIA],
      ['h.primaveraVerano', '<=', TOPE_HORARIO_FERIA],
      ['d.nombre', '>=', MIN_NOMBRE_FERIA],
      ['d.nombre', '<=', TOPE_NOMBRE_FERIA],
      ['d.slug', '<=', TOPE_SLUG_FERIA],
      ['d.descripcion', '<=', TOPE_DESCRIPCION_FERIA],
      ['d.imagenes', '<=', MAX_IMAGENES_FERIA],
      ['d.direccion', '>=', MIN_DIRECCION_FERIA],
      ['d.direccion', '<=', TOPE_DIRECCION_FERIA],
      ['d.barrio', '<=', TOPE_BARRIO_FERIA],
      ['d.ciudad', '<=', TOPE_CIUDAD_FERIA],
      ['d.provincia', '<=', TOPE_PROVINCIA_FERIA],
      ['d.dias', '<=', TOPE_DIAS_FERIA],
      // B-842 — la regla acota la lista, no cada puesto.
      ['d.puestos', '<=', MAX_PUESTOS_FERIA],
      ['d.searchText', '<=', TOPE_SEARCH_TEXT_FERIA],
      ["d.revision.get('motivo', '')", '<=', TOPE_MOTIVO_FERIA],
    ];
    expect(cotasDeLaRegla().sort()).toEqual(esperadas.sort());
  });

  it('el `hasOnly`/`hasAll` enumera exactamente los campos del documento', () => {
    const bloque = bloqueDeFerias();
    const delDocumento = [...Object.keys(formAFeria(form())), 'creadoEn'].sort();
    const desde = bloque.indexOf('let obligatorios = [');
    const obligatorios = bloque
      .slice(desde, bloque.indexOf('];', desde))
      .match(/'[a-zA-Z]+'/g)!
      .map((s) => s.replaceAll("'", ''))
      .sort();
    expect(obligatorios).toEqual(delDocumento);
    expect(bloque).toContain("hasOnly(obligatorios.concat(['publicadaAlgunaVez']))");
  });

  it('el slug es el mismo alfabeto que el schema', () => {
    expect(bloqueDeFerias()).toContain(`'${RE_SLUG}'`);
  });

  it('solo escribe un admin: no hay `create` anónimo ni formulario público', () => {
    const bloque = bloqueDeFerias();
    const valida = bloque.slice(bloque.indexOf('function feriaValida()'));
    expect(valida.slice(0, valida.indexOf('}'))).toContain('esAdmin()');
    expect(bloque).toContain('allow create: if feriaValida();');
    expect(bloque).toContain('allow update: if esAdmin() && feriaActualizable();');
    expect(bloque).toContain('allow get: if esAdmin();');
    expect(bloque).toContain('allow list: if esAdmin();');
    expect(bloque).toContain("d.origen == 'panel'");
  });

  it('los estados son los del motor compartido', () => {
    expect(bloqueDeFerias()).toContain(`[${ESTADOS_DIRECTORIO.map((e) => `'${e}'`).join(', ')}]`);
  });
});

describe('el schema y el armado del documento', () => {
  it('una feria completa pasa', () => {
    expect(rutas(feriaFormSchema.safeParse(form()))).toEqual([]);
  });

  it('el nombre y la ubicación son obligatorios', () => {
    expect(rutas(feriaFormSchema.safeParse(form({ nombre: '', direccion: '' })))).toEqual(
      expect.arrayContaining(['nombre', 'direccion']),
    );
  });

  it('cada puesto necesita nombre y un id `pst_` (trampa 2)', () => {
    const r = feriaFormSchema.safeParse(
      form({ puestos: [{ ...puestoVacio(), nombre: '' }, { ...puestoVacio(), id: '3', nombre: 'X' }] }),
    );
    expect(rutas(r)).toEqual(expect.arrayContaining(['puestos.0.nombre', 'puestos.1.id']));
  });

  it('un id que el schema acepta también lo publica la proyección (clase de B-88)', () => {
    expect(rutas(feriaFormSchema.safeParse(form({ puestos: [{ ...puestoVacio(), id: 'pst_x', nombre: 'X' }] })))).toContain(
      'puestos.0.id',
    );
    const p = { ...puestoVacio(), nombre: 'X' };
    expect(feriaFormSchema.safeParse(form({ puestos: [p] })).success).toBe(true);
    expect(feriaPublica({ ...feriaCentinela(), puestos: [formAPuesto(p)] }).puestos).toHaveLength(1);
  });

  it('dos puestos con el mismo id no pasan', () => {
    const p = { ...puestoVacio(), nombre: 'X' };
    expect(rutas(feriaFormSchema.safeParse(form({ puestos: [p, { ...p }] })))).toContain('puestos.1.id');
  });

  it('el WhatsApp de un puesto tiene que ser un número con código de país', () => {
    const r = feriaFormSchema.safeParse(
      form({ puestos: [{ ...puestoVacio(), nombre: 'X', whatsapp: '123' }] }),
    );
    expect(rutas(r)).toContain('puestos.0.whatsapp');
  });

  it('el puesto nace con el WhatsApp oculto, y sin número la casilla se guarda apagada', () => {
    expect(puestoVacio().whatsappPublico).toBe(false);
    expect(formAPuesto({ ...puestoVacio(), nombre: 'X', whatsappPublico: true }).whatsappPublico).toBe(
      false,
    );
  });

  it('el armado normaliza los contactos y guarda la ficha enlazada como objeto', () => {
    const p = formAPuesto({
      ...puestoVacio(),
      nombre: ' Libros de Marta ',
      instagram: '@librosdemarta',
      whatsapp: '+54 9 11 2222-3333',
      whatsappPublico: true,
      ficha: 'librerias:casa-brandon',
    });
    expect(p).toMatchObject({
      nombre: 'Libros de Marta',
      instagram: 'librosdemarta',
      whatsapp: '5491122223333',
      whatsappPublico: true,
      ficha: { directorio: 'librerias', slug: 'casa-brandon' },
    });
    expect(fichaDeValor('otra:cosa')).toBeNull();
  });

  it('`formAFeria` deja el documento como la regla lo va a exigir', () => {
    const d = formAFeria(form(), 'publicado');
    expect(d.origen).toBe('panel');
    expect(d.estado).toBe('publicado');
    expect(d.revision).toEqual({ porUid: null, en: null, motivo: null });
    expect(d.geo).toBeNull();
    expect(d.provincia).toBe('caba');
    expect(d.searchText).toContain('libros de marta');
    expect(d.searchText).not.toContain('marta 5491');
  });

  it('el id del puesto se genera en el cliente y duplicar da uno nuevo', () => {
    const a = nuevoPuestoId();
    expect(a).toMatch(RE_ID_PUESTO);
    const p = { ...puestoVacio(), nombre: 'X' };
    expect(duplicarPuesto(p).id).not.toBe(p.id);
  });

  it('duplicar un puesto no copia la casilla del WhatsApp ni los datos de la persona (B-819, D-1295)', () => {
    const p = { ...puestoVacio(), nombre: 'X', atiende: 'Marta', whatsapp: '5491122223333', whatsappPublico: true };
    expect(duplicarPuesto(p)).toMatchObject({ nombre: 'X', atiende: '', whatsapp: '', whatsappPublico: false });
  });
});

describe('la lectura del build y el rebuild leen lo mismo que la proyección', () => {
  it('el `.select()` de la lectura trae exactamente los campos que la proyección lee', () => {
    const src = sinComentarios(readFileSync(raiz('src/lib/contenidoDelSitio.ts'), 'utf8'));
    const desde = src.indexOf('const CAMPOS_DE_LA_PROYECCION_FERIA = [');
    const campos = src
      .slice(desde, src.indexOf('] as const;', desde))
      .match(/'[a-zA-Z]+'/g)!
      .map((s) => s.replaceAll("'", ''))
      .sort();
    // Lo que publica la proyección, menos lo derivado (`searchText`).
    const publicados = Object.keys(feriaPublica(feriaCentinela()))
      .filter((c) => c !== 'searchText')
      .sort();
    expect(campos).toEqual(publicados);
  });

  it('el rebuild compara los mismos campos, más el estado', () => {
    const publicados = Object.keys(feriaPublica(feriaCentinela())).filter((c) => c !== 'searchText');
    expect([...CAMPOS_PUBLICOS_POR_DIRECTORIO.ferias].sort()).toEqual(['estado', ...publicados].sort());
  });
});
