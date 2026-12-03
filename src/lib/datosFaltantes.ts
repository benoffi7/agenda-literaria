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
 *    — y por cada sede con dirección. Una feria (B-2230), siempre: una plaza es
 *    espacio público.
 *  - **Una foto**: las cinco de la Guía menos suscripciones, que no tienen lugar
 *    ni foto de frente. Las actividades no entran: el flyer es otra
 *    conversación.
 *  - **La zona (barrio o ciudad)** — B-2244: todo lo que el mapa mostraría.
 *    `/leer-cerca` agrupa por zona y **saca lo que no tiene** (`puntosDelMapa`,
 *    pedido del dueño del 2026-12-03), así que una ficha sin barrio ni ciudad
 *    desaparece del mapa aunque tenga el punto. Se pide a las mismas fichas que
 *    el mapa lista —con punto o sin él—: librerías, bibliotecas, lugares (la casa
 *    de alguien también sale, por su zona), emprendimientos con local y las sedes
 *    de una actividad presencial y próxima.
 *
 * Las suscripciones no aparecen: no tienen dirección ni galería.
 */
import type { ActividadConId, Sede, TimestampLike } from '@/types/actividad';
import type { BibliotecaConId } from '@/types/biblioteca';
import type { EmprendimientoConId } from '@/types/emprendimiento';
import type { FeriaConId } from '@/types/feria';
import type { LibreriaConId } from '@/types/libreria';
import type { LugarConId } from '@/types/lugar';

export const HUECOS = ['geo', 'zona', 'foto'] as const;
export type Hueco = (typeof HUECOS)[number];

/** Cómo se llama cada hueco en la pantalla. */
export const NOMBRE_DEL_HUECO: Record<Hueco, string> = {
  geo: 'Punto en el mapa',
  zona: 'Barrio o ciudad',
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
  | { seccion: 'feria'; ficha: FeriaConId; nombre: string; detalle: string; faltan: Hueco[] }
  | { seccion: 'actividad'; ficha: ActividadConId; nombre: string; detalle: string; faltan: Hueco[] };

export type SeccionConHuecos = FilaFaltante['seccion'];

export const NOMBRE_DE_LA_SECCION: Record<SeccionConHuecos, string> = {
  libreria: 'Librería',
  biblioteca: 'Biblioteca',
  lugar: 'Lugar',
  emprendimiento: 'Emprendimiento',
  feria: 'Feria de libros',
  actividad: 'Actividad',
};

export interface Leidas {
  librerias: readonly LibreriaConId[];
  bibliotecas: readonly BibliotecaConId[];
  lugares: readonly LugarConId[];
  emprendimientos: readonly EmprendimientoConId[];
  /** B-2230 — opcional: los que leían antes de las ferias no cambian. */
  ferias?: readonly FeriaConId[];
  actividades: readonly ActividadConId[];
}

const sinGeo = (geo: { lat: number; lng: number } | null | undefined): boolean =>
  !geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lng);

const sinZona = (barrio: string | null | undefined, ciudad: string | null | undefined): boolean =>
  !barrio?.trim() && !ciudad?.trim();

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
  const nombres = new Set<string>();
  for (const sede of sedesAlMapa(a, ahora)) {
    if (!sede.direccion?.trim()) continue;
    if (sinGeo(sede.geo)) nombres.add(nombreDeSede(sede));
  }
  return [...nombres];
};

/**
 * B-2244 — las sedes **sin barrio ni ciudad** de una actividad que va al mapa.
 * A diferencia del punto, no hace falta dirección: el mapa lista la sede igual,
 * agrupada por su zona, y sin zona la saca.
 */
export const sedesSinZona = (a: ActividadConId, ahora: number): string[] => {
  const nombres = new Set<string>();
  for (const sede of sedesAlMapa(a, ahora)) {
    if (sinZona(sede.barrio, sede.ciudad)) nombres.add(nombreDeSede(sede));
  }
  return [...nombres];
};

const nombreDeSede = (sede: Sede): string =>
  sede.nombre?.trim() || sede.direccion?.trim() || 'Sede sin nombre';

/** Las sedes que el mapa mostraría: publicada, con un encuentro por venir, no virtual. */
const sedesAlMapa = (a: ActividadConId, ahora: number): Sede[] => {
  if (a.estado !== 'publicado') return [];
  const proxima = (a.sesiones ?? []).some((s) => !s.cancelada && milis(s.fin) >= ahora);
  if (!proxima) return [];
  return (a.modalidades ?? [])
    .filter((m) => m.modalidad !== 'virtual')
    .map((m) => m.sede)
    .filter((sede): sede is Sede => !!sede);
};

/**
 * Las filas de la bandeja, en el orden en que se muestran: por sección y, dentro
 * de cada una, por nombre. Solo fichas **publicadas**: lo que espera decisión ya
 * tiene su bandeja, y completarle datos antes de saber si entra es trabajo que
 * puede tirarse.
 */
export const datosFaltantes = (l: Leidas, ahora = Date.now()): FilaFaltante[] => {
  const filas: FilaFaltante[] = [];
  const huecos = (geo: boolean, zona: boolean, foto: boolean): Hueco[] =>
    [geo ? 'geo' : null, zona ? 'zona' : null, foto ? 'foto' : null].filter(
      (h): h is Hueco => h !== null,
    );

  for (const f of l.librerias) {
    if (f.estado !== 'publicado') continue;
    const faltan = huecos(sinGeo(f.geo), sinZona(f.barrio, f.ciudad), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({ seccion: 'libreria', ficha: f, nombre: f.nombre, detalle: detalleDe(f.direccion, f.barrio), faltan });
  }
  for (const f of l.bibliotecas) {
    if (f.estado !== 'publicado') continue;
    const faltan = huecos(sinGeo(f.geo), sinZona(f.barrio, f.ciudad), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({ seccion: 'biblioteca', ficha: f, nombre: f.nombre, detalle: detalleDe(f.direccion, f.barrio), faltan });
  }
  for (const f of l.lugares) {
    if (f.estado !== 'publicado') continue;
    // La casa de alguien no va al mapa: sin dirección pública, el punto no se pide.
    // La zona sí: el mapa la lista igual, por su barrio o su ciudad.
    const faltan = huecos(
      f.direccionPublica === true && sinGeo(f.geo),
      sinZona(f.barrio, f.ciudad),
      sinFoto(f.imagenes),
    );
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
    // Sin local no hay punto que poner, ni el mapa lo lista: tampoco pide zona.
    const local = Boolean(f.direccion);
    const faltan = huecos(local && sinGeo(f.geo), local && sinZona(f.barrio, f.ciudad), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({
        seccion: 'emprendimiento',
        ficha: f,
        nombre: f.nombre,
        detalle: detalleDe(f.direccion, f.barrio),
        faltan,
      });
  }
  for (const f of l.ferias ?? []) {
    if (f.estado !== 'publicado') continue;
    // Una plaza es espacio público: el punto se pide siempre, y la zona también.
    const faltan = huecos(sinGeo(f.geo), sinZona(f.barrio, f.ciudad), sinFoto(f.imagenes));
    if (faltan.length)
      filas.push({ seccion: 'feria', ficha: f, nombre: f.nombre, detalle: detalleDe(f.direccion, f.barrio), faltan });
  }
  for (const a of l.actividades) {
    const sinPunto = sedesSinPunto(a, ahora);
    const sinBarrio = sedesSinZona(a, ahora);
    const faltan = huecos(sinPunto.length > 0, sinBarrio.length > 0, false);
    if (faltan.length)
      filas.push({
        seccion: 'actividad',
        ficha: a,
        nombre: a.titulo,
        detalle: [...new Set([...sinPunto, ...sinBarrio])].join(' · '),
        faltan,
      });
  }

  const orden: SeccionConHuecos[] = [
    'libreria',
    'biblioteca',
    'lugar',
    'emprendimiento',
    'feria',
    'actividad',
  ];
  return filas.sort(
    (x, y) =>
      orden.indexOf(x.seccion) - orden.indexOf(y.seccion) ||
      x.nombre.localeCompare(y.nombre, 'es'),
  );
};

/** Cuántas filas tiene cada hueco: lo que muestran los botones del filtro. */
export const cuentaPorHueco = (filas: readonly FilaFaltante[]): Record<Hueco, number> => {
  const cuenta: Record<Hueco, number> = { geo: 0, zona: 0, foto: 0 };
  for (const f of filas) for (const h of f.faltan) cuenta[h] += 1;
  return cuenta;
};
