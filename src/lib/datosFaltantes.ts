/**
 * **Qué ficha publicada no tiene qué dato** — B-2233, pedido del dueño del
 * 2026-11-30, para que el mapa (B-2232) se llene.
 *
 * Es la decisión pura: recibe los documentos ya leídos y devuelve las filas de
 * la bandeja. La lectura vive en `DatosFaltantesPanel`, que es lo que la deja
 * probarse sin emuladores.
 *
 * ── Qué cuenta como «falta» ───────────────────────────────────────────────
 * Solo lo que **se mostraría** si estuviera: un hueco que la proyección pública
 * descartaría igual no es un hueco, es trabajo tirado.
 *
 *  - **El punto en el mapa (`geo`)**: librerías y bibliotecas siempre; un lugar
 *    solo si publica la dirección (`direccionPublica`, la casa de alguien no va
 *    al mapa, § 6 del PRD 4); un emprendimiento solo si tiene local; y una
 *    actividad solo si es **presencial y próxima** — lo que el mapa va a mostrar
 *    — y por cada sede con dirección.
 *  - **Una foto**: las cinco de la Guía menos suscripciones, que no tienen lugar
 *    ni foto de frente. Las actividades no entran: el flyer es otra
 *    conversación.
 *
 * Las suscripciones no aparecen: no tienen dirección ni galería.
 */
import type { ActividadConId, TimestampLike } from '@/types/actividad';
import type { BibliotecaConId } from '@/types/biblioteca';
import type { EmprendimientoConId } from '@/types/emprendimiento';
import type { LibreriaConId } from '@/types/libreria';
import type { LugarConId } from '@/types/lugar';

export const HUECOS = ['geo', 'foto'] as const;
export type Hueco = (typeof HUECOS)[number];

/** Cómo se llama cada hueco en la pantalla. */
export const NOMBRE_DEL_HUECO: Record<Hueco, string> = {
  geo: 'Punto en el mapa',
  foto: 'Foto',
};

export type FilaFaltante =
  | { seccion: 'libreria'; ficha: LibreriaConId; nombre: string; detalle: string; faltan: Hueco[] }
  | { seccion: 'biblioteca'; ficha: BibliotecaConId; nombre: string; detalle: string; faltan: Hueco[] }
  | { seccion: 'lugar'; ficha: LugarConId; nombre: string; detalle: string; faltan: Hueco[] }
  | {
      seccion: 'emprendimiento';
      ficha: EmprendimientoConId;
      nombre: string;
      detalle: string;
      faltan: Hueco[];
    }
  | { seccion: 'actividad'; ficha: ActividadConId; nombre: string; detalle: string; faltan: Hueco[] };

export type SeccionConHuecos = FilaFaltante['seccion'];

export const NOMBRE_DE_LA_SECCION: Record<SeccionConHuecos, string> = {
  libreria: 'Librería',
  biblioteca: 'Biblioteca',
  lugar: 'Lugar',
  emprendimiento: 'Emprendimiento',
  actividad: 'Actividad',
};

export interface Leidas {
  librerias: readonly LibreriaConId[];
  bibliotecas: readonly BibliotecaConId[];
  lugares: readonly LugarConId[];
  emprendimientos: readonly EmprendimientoConId[];
  actividades: readonly ActividadConId[];
}

const sinGeo = (geo: { lat: number; lng: number } | null | undefined): boolean =>
  !geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lng);

const sinFoto = (imagenes: readonly unknown[] | null | undefined): boolean =>
  !imagenes || imagenes.length === 0;

const milis = (t: TimestampLike | null | undefined): number =>
  t && typeof t.toMillis === 'function' ? t.toMillis() : Number.NaN;

/** La dirección corta que ayuda a reconocer la ficha en la lista. */
const detalleDe = (direccion: string | null | undefined, barrio: string | null | undefined) =>
  [direccion?.trim(), barrio?.trim()].filter(Boolean).join(' · ');

/**
 * Las sedes **con dirección y sin punto** de una actividad publicada, presencial
 * y con algún encuentro por venir. Vacío si la actividad no va al mapa.
 */
export const sedesSinPunto = (a: ActividadConId, ahora: number): string[] => {
  if (a.estado !== 'publicado') return [];
  const proxima = (a.sesiones ?? []).some((s) => !s.cancelada && milis(s.fin) >= ahora);
  if (!proxima) return [];
  const nombres = new Set<string>();
  for (const m of a.modalidades ?? []) {
    if (m.modalidad === 'virtual') continue;
    const sede = m.sede;
    if (!sede || !sede.direccion?.trim()) continue;
    if (sinGeo(sede.geo)) nombres.add(sede.nombre?.trim() || sede.direccion.trim());
  }
  return [...nombres];
};

/**
 * Las filas de la bandeja, en el orden en que se muestran: por sección y, dentro
 * de cada una, por nombre. Solo fichas **publicadas**: lo que espera decisión ya
 * tiene su bandeja, y completarle datos antes de saber si entra es trabajo que
 * puede tirarse.
 */
export const datosFaltantes = (l: Leidas, ahora = Date.now()): FilaFaltante[] => {
  const filas: FilaFaltante[] = [];
  const huecos = (geo: boolean, foto: boolean): Hueco[] =>
    [geo ? 'geo' : null, foto ? 'foto' : null].filter((h): h is Hueco => h !== null);

  for (const f of l.librerias) {
    if (f.estado !== 'publicado') continue;
    const faltan = huecos(sinGeo(f.geo), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({ seccion: 'libreria', ficha: f, nombre: f.nombre, detalle: detalleDe(f.direccion, f.barrio), faltan });
  }
  for (const f of l.bibliotecas) {
    if (f.estado !== 'publicado') continue;
    const faltan = huecos(sinGeo(f.geo), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({ seccion: 'biblioteca', ficha: f, nombre: f.nombre, detalle: detalleDe(f.direccion, f.barrio), faltan });
  }
  for (const f of l.lugares) {
    if (f.estado !== 'publicado') continue;
    // La casa de alguien no va al mapa: sin dirección pública, el punto no se pide.
    const faltan = huecos(f.direccionPublica === true && sinGeo(f.geo), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({
        seccion: 'lugar',
        ficha: f,
        nombre: f.nombre,
        detalle: detalleDe(f.direccionPublica === true ? f.direccion : null, f.barrio),
        faltan,
      });
  }
  for (const f of l.emprendimientos) {
    if (f.estado !== 'publicado') continue;
    // Sin local no hay punto que poner.
    const faltan = huecos(Boolean(f.direccion) && sinGeo(f.geo), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({
        seccion: 'emprendimiento',
        ficha: f,
        nombre: f.nombre,
        detalle: detalleDe(f.direccion, f.barrio),
        faltan,
      });
  }
  for (const a of l.actividades) {
    const sedes = sedesSinPunto(a, ahora);
    if (sedes.length)
      filas.push({ seccion: 'actividad', ficha: a, nombre: a.titulo, detalle: sedes.join(' · '), faltan: ['geo'] });
  }

  const orden: SeccionConHuecos[] = ['libreria', 'biblioteca', 'lugar', 'emprendimiento', 'actividad'];
  return filas.sort(
    (x, y) =>
      orden.indexOf(x.seccion) - orden.indexOf(y.seccion) ||
      x.nombre.localeCompare(y.nombre, 'es'),
  );
};

/** Cuántas filas tiene cada hueco: lo que muestran los botones del filtro. */
export const cuentaPorHueco = (filas: readonly FilaFaltante[]): Record<Hueco, number> => {
  const cuenta: Record<Hueco, number> = { geo: 0, foto: 0 };
  for (const f of filas) for (const h of f.faltan) cuenta[h] += 1;
  return cuenta;
};
