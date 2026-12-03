/**
 * B-2233 — qué cuenta como «dato que falta». La regla de fondo: solo lo que se
 * mostraría si estuviera. Un hueco que la proyección pública descartaría igual
 * no se pide.
 */
import { describe, expect, it } from 'vitest';
import { cuentaPorHueco, datosFaltantes, HUECOS, NOMBRE_DEL_HUECO, sedesSinPunto, sedesSinZona } from '@/lib/datosFaltantes';
import { puntosDelMapa } from '@/lib/mapaPublico';
import type { Leidas } from '@/lib/datosFaltantes';

const AHORA = Date.parse('2026-12-03T12:00:00Z');
const ts = (iso: string) => ({ toMillis: () => Date.parse(iso) }) as never;
const GEO = { lat: -34.6, lng: -58.4 };
const FOTO = [{ id: 'img_1' }] as never[];

const vacias = (): Leidas => ({
  librerias: [],
  bibliotecas: [],
  lugares: [],
  emprendimientos: [],
  actividades: [],
});

const ficha = (over: Record<string, unknown>) =>
  ({ id: 'x', nombre: 'Ficha', estado: 'publicado', direccion: 'Calle 1', barrio: 'palermo', geo: null, imagenes: [], ...over }) as never;

const actividad = (over: Record<string, unknown>) =>
  ({
    id: 'a',
    titulo: 'Taller',
    estado: 'publicado',
    sesiones: [{ id: 's', inicio: ts('2026-12-10T20:00:00Z'), fin: ts('2026-12-10T22:00:00Z'), cancelada: false }],
    modalidades: [
      { id: 'm', modalidad: 'presencial', sede: { nombre: 'La Sede', direccion: 'Calle 2', barrio: 'palermo', ciudad: '', geo: null } },
    ],
    ...over,
  }) as never;

describe('datosFaltantes — B-2233', () => {
  it('una librería publicada sin punto ni foto aparece con los dos huecos', () => {
    const filas = datosFaltantes({ ...vacias(), librerias: [ficha({})] }, AHORA);
    expect(filas).toHaveLength(1);
    expect(filas[0].faltan).toEqual(['geo', 'foto']);
    expect(filas[0].detalle).toBe('Calle 1 · palermo');
  });

  it('lo completo no aparece, y lo que no está publicado tampoco', () => {
    const filas = datosFaltantes(
      {
        ...vacias(),
        librerias: [ficha({ geo: GEO, imagenes: FOTO })],
        bibliotecas: [ficha({ estado: 'pendiente' })],
      },
      AHORA,
    );
    expect(filas).toEqual([]);
  });

  it('un lugar sin dirección pública no pide punto: la casa de alguien no va al mapa', () => {
    const casa = datosFaltantes({ ...vacias(), lugares: [ficha({ direccionPublica: false, imagenes: FOTO })] }, AHORA);
    expect(casa).toEqual([]);
    const publico = datosFaltantes({ ...vacias(), lugares: [ficha({ direccionPublica: true, imagenes: FOTO })] }, AHORA);
    expect(publico[0].faltan).toEqual(['geo']);
  });

  it('una feria publicada sin punto lo pide siempre — B-2230', () => {
    const filas = datosFaltantes({ ...vacias(), ferias: [ficha({ imagenes: FOTO })] }, AHORA);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ seccion: 'feria', faltan: ['geo'] });
    expect(datosFaltantes({ ...vacias(), ferias: [ficha({ estado: 'pendiente' })] }, AHORA)).toEqual([]);
  });

  it('un emprendimiento sin local no pide punto', () => {
    const filas = datosFaltantes(
      { ...vacias(), emprendimientos: [ficha({ direccion: null, imagenes: FOTO })] },
      AHORA,
    );
    expect(filas).toEqual([]);
  });

  it('una actividad presencial y próxima con sede sin punto aparece, nombrando la sede', () => {
    const filas = datosFaltantes({ ...vacias(), actividades: [actividad({})] }, AHORA);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ seccion: 'actividad', nombre: 'Taller', detalle: 'La Sede', faltan: ['geo'] });
  });

  it('pero no si ya pasó, es virtual, está cancelada o la sede ya tiene punto', () => {
    const pasada = actividad({
      sesiones: [{ id: 's', inicio: ts('2026-11-01T20:00:00Z'), fin: ts('2026-11-01T22:00:00Z'), cancelada: false }],
    });
    const virtual = actividad({ modalidades: [{ id: 'm', modalidad: 'virtual', sede: null }] });
    const cancelada = actividad({
      sesiones: [{ id: 's', inicio: ts('2026-12-10T20:00:00Z'), fin: ts('2026-12-10T22:00:00Z'), cancelada: true }],
    });
    const conPunto = actividad({
      modalidades: [{ id: 'm', modalidad: 'presencial', sede: { nombre: 'S', direccion: 'C', barrio: 'palermo', geo: GEO } }],
    });
    for (const a of [pasada, virtual, cancelada, conPunto]) {
      expect(sedesSinPunto(a, AHORA)).toEqual([]);
    }
  });

  it('ordena por sección y nombre, y cuenta por hueco', () => {
    const filas = datosFaltantes(
      {
        ...vacias(),
        actividades: [actividad({})],
        librerias: [ficha({ id: 'b', nombre: 'Zeta' }), ficha({ id: 'a', nombre: 'Alfa', geo: GEO })],
      },
      AHORA,
    );
    expect(filas.map((f) => f.nombre)).toEqual(['Alfa', 'Zeta', 'Taller']);
    expect(cuentaPorHueco(filas)).toEqual({ geo: 2, zona: 0, foto: 2 });
  });

  describe('la zona (barrio o ciudad) — B-2244', () => {
    it('es un hueco con nombre propio en la pantalla', () => {
      expect(HUECOS).toContain('zona');
      expect(NOMBRE_DEL_HUECO.zona).toBe('Barrio o ciudad');
    });

    it('una librería con punto y sin barrio ni ciudad aparece, y con ciudad sola no', () => {
      const sinZona = ficha({ geo: GEO, imagenes: FOTO, barrio: '', ciudad: '' });
      expect(datosFaltantes({ ...vacias(), librerias: [sinZona] }, AHORA)[0]?.faltan).toEqual(['zona']);
      const conCiudad = ficha({ geo: GEO, imagenes: FOTO, barrio: '', ciudad: 'la-plata' });
      expect(datosFaltantes({ ...vacias(), librerias: [conCiudad] }, AHORA)).toEqual([]);
    });

    it('la casa de alguien la pide igual (el mapa la lista por zona); un emprendimiento sin local no', () => {
      const casa = ficha({ direccionPublica: false, imagenes: FOTO, barrio: '', ciudad: '' });
      expect(datosFaltantes({ ...vacias(), lugares: [casa] }, AHORA)[0]?.faltan).toEqual(['zona']);
      const online = ficha({ direccion: null, imagenes: FOTO, barrio: '', ciudad: '' });
      expect(datosFaltantes({ ...vacias(), emprendimientos: [online] }, AHORA)).toEqual([]);
    });

    it('una actividad próxima nombra la sede sin zona, aunque no tenga dirección', () => {
      const a = actividad({
        modalidades: [
          { id: 'm', modalidad: 'presencial', sede: { nombre: 'Sin barrio', direccion: '', barrio: '', ciudad: '', geo: null } },
        ],
      });
      expect(sedesSinZona(a, AHORA)).toEqual(['Sin barrio']);
      expect(datosFaltantes({ ...vacias(), actividades: [a] }, AHORA)[0]).toMatchObject({
        detalle: 'Sin barrio',
        faltan: ['zona'],
      });
    });

    /*
     * El hueco existe por lo que hace el mapa, así que se ata al mapa: la ficha
     * que `puntosDelMapa` saca por no tener zona es la que esta bandeja pide.
     * Si un día el mapa deja de filtrar por zona, este caso avisa que el hueco
     * sobra.
     */
    it('lo que el mapa saca por falta de zona es lo que la bandeja pide', () => {
      const libreria = { slug: 'l', nombre: 'L', direccion: 'Calle 1', barrio: '', ciudad: '', geo: GEO };
      const puntos = puntosDelMapa({
        librerias: [libreria],
        bibliotecas: [],
        lugares: [],
        emprendimientos: [],
        actividades: [],
        etiquetas: {},
      } as never);
      expect(puntos).toEqual([]);
      const filas = datosFaltantes({ ...vacias(), librerias: [ficha({ ...libreria, imagenes: FOTO })] }, AHORA);
      expect(filas[0]?.faltan).toEqual(['zona']);
    });
  });
});
