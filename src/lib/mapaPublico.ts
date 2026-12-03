/**
 * **«Leer cerca»: los puntos del mapa** — B-2232, pedido del dueño del 2026-11-30.
 *
 * Decide qué va al mapa con lo que **ya es público**: recibe las proyecciones de
 * cada directorio (`LibreriaPublica`, `BibliotecaPublica`, `LugarPublico`,
 * `EmprendimientoPublico`) y las `ActividadPublica`, nunca un documento. Así no
 * puede publicar nada que la frontera de privacidad ya descartó — la dirección y
 * el punto de un lugar que es una casa no llegan hasta acá (`dondeQueSale` de
 * `lugarPublico.ts` los deja en blanco).
 *
 * ── Por barrio, y con punto exacto cuando lo hay ──────────────────────────
 * Lo decidió el dueño: el 2026-11-30 casi ninguna ficha tenía `geo`, así que un
 * mapa solo de puntos saldría vacío. Cada punto lleva su **zona** —el barrio, o
 * la ciudad fuera de CABA— y el `geo` cuando existe. La página pinta en el mapa
 * los que tienen punto y lista **todos** agrupados por zona.
 *
 * ── Qué entra ─────────────────────────────────────────────────────────────
 *  - Librerías, bibliotecas, lugares y emprendimientos **con local**. Las
 *    suscripciones no: no tienen dirección.
 *  - Actividades **presenciales con algún encuentro por venir**, una vez por
 *    sede. Las virtuales no tienen lugar. Lleva `hasta` (el último encuentro) para
 *    que el navegador saque las que vencieron entre un build y el siguiente.
 */
import type { ActividadPublica } from '@/lib/toPublic';
import type { BibliotecaPublica } from '@/lib/bibliotecaPublica';
import type { EmprendimientoPublico } from '@/lib/emprendimientoPublico';
import type { FeriaPublica } from '@/lib/feriaPublica';
import type { LibreriaPublica } from '@/lib/libreriaPublica';
import type { LugarPublico } from '@/lib/lugarPublico';
import type { MapaDeEtiquetas } from '@/lib/listadoPublico';
import {
  rutaDeBiblioteca,
  rutaDeDetalle,
  rutaDeEmprendimiento,
  rutaDeFeria,
  rutaDeLibreria,
  rutaDeLugar,
} from '@/lib/rutasPublicas';

export const TIPOS_DE_PUNTO = [
  'libreria',
  'feria',
  'biblioteca',
  'emprendimiento',
  'lugar',
  'actividad',
] as const;
export type TipoDePunto = (typeof TIPOS_DE_PUNTO)[number];

/** El nombre de cada tipo en los filtros, en plural. */
export const NOMBRE_DEL_TIPO: Record<TipoDePunto, string> = {
  libreria: 'Librerías',
  feria: 'Ferias de libros',
  biblioteca: 'Bibliotecas',
  emprendimiento: 'Emprendimientos',
  lugar: 'Lugares',
  actividad: 'Actividades',
};

/** Y en singular, para el rótulo de cada fila. */
export const NOMBRE_DEL_TIPO_UNO: Record<TipoDePunto, string> = {
  libreria: 'Librería',
  feria: 'Feria de libros',
  biblioteca: 'Biblioteca',
  emprendimiento: 'Emprendimiento',
  lugar: 'Lugar',
  actividad: 'Actividad',
};

export interface PuntoDelMapa {
  /** Único en la lista: tipo, slug y —en una actividad— la sede. */
  id: string;
  tipo: TipoDePunto;
  nombre: string;
  /** La ficha o el detalle, dentro del sitio. */
  href: string;
  /** Una línea: la dirección, o la sede y la fecha del próximo encuentro. */
  detalle: string;
  /** Slug de la zona (barrio, o ciudad fuera de CABA). `''` si no tiene. */
  zona: string;
  /** Cómo se llama esa zona. */
  zonaLabel: string;
  /** ¿La zona es un barrio de CABA (y no una ciudad)? Lo usa la búsqueda de la zona en el mapa. */
  zonaEsBarrio: boolean;
  geo: { lat: number; lng: number } | null;
  /** Solo actividades: el fin del último encuentro, ISO. */
  hasta?: string;
}

export interface EntradaDelMapa {
  librerias: readonly LibreriaPublica[];
  bibliotecas: readonly BibliotecaPublica[];
  lugares: readonly LugarPublico[];
  emprendimientos: readonly EmprendimientoPublico[];
  /** B-2230 — opcional para que los consumidores anteriores no cambien. */
  ferias?: readonly FeriaPublica[];
  actividades: readonly ActividadPublica[];
  etiquetas: MapaDeEtiquetas;
  ahora?: number;
}

const geoValida = (
  g: { lat: number; lng: number } | null | undefined,
): { lat: number; lng: number } | null =>
  g && Number.isFinite(g.lat) && Number.isFinite(g.lng) ? { lat: g.lat, lng: g.lng } : null;

const ZONA = 'America/Argentina/Buenos_Aires';
const fechaCorta = (iso: string): string =>
  new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: ZONA }).format(
    new Date(iso),
  );

export const puntosDelMapa = ({
  librerias,
  bibliotecas,
  lugares,
  emprendimientos,
  ferias = [],
  actividades,
  etiquetas,
  ahora = Date.now(),
}: EntradaDelMapa): PuntoDelMapa[] => {
  const zonaDe = (barrio: string, ciudad: string) => {
    if (barrio)
      return { zona: barrio, zonaLabel: etiquetas.barrio?.[barrio] ?? barrio, zonaEsBarrio: true };
    if (ciudad)
      return { zona: ciudad, zonaLabel: etiquetas.ciudad?.[ciudad] ?? ciudad, zonaEsBarrio: false };
    return { zona: '', zonaLabel: '', zonaEsBarrio: false };
  };
  const puntos: PuntoDelMapa[] = [];

  for (const l of librerias) {
    puntos.push({
      id: `libreria:${l.slug}`,
      tipo: 'libreria',
      nombre: l.nombre,
      href: rutaDeLibreria(l.slug),
      detalle: l.direccion,
      ...zonaDe(l.barrio, l.ciudad),
      geo: geoValida(l.geo),
    });
  }
  /*
   * B-2230 — una feria es una plaza o un parque: espacio público, así que su
   * punto sale siempre que esté cargado. Los puestos no son puntos: están en la
   * ficha de la feria.
   */
  for (const f of ferias) {
    puntos.push({
      id: `feria:${f.slug}`,
      tipo: 'feria',
      nombre: f.nombre,
      href: rutaDeFeria(f.slug),
      detalle: f.direccion,
      ...zonaDe(f.barrio, f.ciudad),
      geo: geoValida(f.geo),
    });
  }
  for (const b of bibliotecas) {
    puntos.push({
      id: `biblioteca:${b.slug}`,
      tipo: 'biblioteca',
      nombre: b.nombre,
      href: rutaDeBiblioteca(b.slug),
      detalle: b.direccion,
      ...zonaDe(b.barrio, b.ciudad),
      geo: geoValida(b.geo),
    });
  }
  for (const e of emprendimientos) {
    // Sin local no hay lugar que mostrar: vende online.
    if (!e.direccion) continue;
    puntos.push({
      id: `emprendimiento:${e.slug}`,
      tipo: 'emprendimiento',
      nombre: e.nombre,
      href: rutaDeEmprendimiento(e.slug),
      detalle: e.direccion,
      ...zonaDe(e.barrio, e.ciudad),
      geo: geoValida(e.geo),
    });
  }
  for (const l of lugares) {
    // La dirección y el punto ya vienen en blanco si el lugar es una casa: sale
    // solo por su zona, que es lo que la ficha pública también dice.
    puntos.push({
      id: `lugar:${l.slug}`,
      tipo: 'lugar',
      nombre: l.nombre,
      href: rutaDeLugar(l.slug),
      detalle: l.donde.direccion,
      ...zonaDe(l.donde.barrio, l.donde.ciudad),
      geo: geoValida(l.donde.geo),
    });
  }
  for (const a of actividades) {
    const vigentes = (a.sesiones ?? []).filter(
      (s) => !s.cancelada && Date.parse(s.fin) >= ahora,
    );
    if (vigentes.length === 0) continue;
    const proxima = vigentes.reduce((x, y) => (Date.parse(y.inicio) < Date.parse(x.inicio) ? y : x));
    const hasta = vigentes.reduce((x, y) => (Date.parse(y.fin) > Date.parse(x.fin) ? y : x)).fin;
    const vistas = new Set<string>();
    for (const m of a.modalidades ?? []) {
      if (m.modalidad === 'virtual' || !m.sede) continue;
      const sede = m.sede;
      const clave = `${sede.nombre}|${sede.direccion}`;
      if (vistas.has(clave)) continue;
      vistas.add(clave);
      puntos.push({
        id: `actividad:${a.slug}:${vistas.size}`,
        tipo: 'actividad',
        nombre: a.titulo,
        href: rutaDeDetalle(a.slug),
        detalle: [sede.nombre, `próximo: ${fechaCorta(proxima.inicio)}`].filter(Boolean).join(' · '),
        ...zonaDe(sede.barrio, sede.ciudad),
        geo: geoValida(sede.geo),
        hasta,
      });
    }
  }

  /*
   * **Sin zona no entra** — pedido del dueño (2026-12-03): la lista se agrupa por
   * barrio, y un «Sin barrio» al final se leía como un error del sitio.
   */
  return puntos.filter((p) => p.zona).sort(
    (x, y) =>
      x.zonaLabel.localeCompare(y.zonaLabel, 'es') ||
      TIPOS_DE_PUNTO.indexOf(x.tipo) - TIPOS_DE_PUNTO.indexOf(y.tipo) ||
      x.nombre.localeCompare(y.nombre, 'es'),
  );
};

/** Las zonas que tienen algún punto, para el desplegable, ordenadas por nombre. */
export const zonasDelMapa = (
  puntos: readonly PuntoDelMapa[],
): { slug: string; label: string; esBarrio: boolean }[] => {
  const zonas = new Map<string, { label: string; esBarrio: boolean }>();
  for (const p of puntos) if (p.zona) zonas.set(p.zona, { label: p.zonaLabel, esBarrio: p.zonaEsBarrio });
  return [...zonas]
    .map(([slug, z]) => ({ slug, ...z }))
    .sort((x, y) => x.label.localeCompare(y.label, 'es'));
};

/**
 * Qué se le pregunta a OpenStreetMap para ubicar una zona en el mapa (pedido del
 * dueño, 2026-12-03: «cuando cambiás el barrio debería moverse hasta ahí»). Los
 * barrios van con «Ciudad Autónoma de Buenos Aires»: hay un Palermo y un Belgrano
 * en otras provincias.
 */
export const consultaDeZona = (z: { label: string; esBarrio: boolean }): string =>
  z.esBarrio ? `${z.label}, Ciudad Autónoma de Buenos Aires, Argentina` : `${z.label}, Argentina`;

/** Lo que muestra el mapa con los filtros puestos. Lo usan el navegador y los tests. */
export const filtrarPuntos = (
  puntos: readonly PuntoDelMapa[],
  { tipos, zona, ahora = Date.now() }: { tipos: ReadonlySet<TipoDePunto>; zona: string; ahora?: number },
): PuntoDelMapa[] =>
  puntos.filter(
    (p) =>
      tipos.has(p.tipo) &&
      (!zona || p.zona === zona) &&
      (!p.hasta || Date.parse(p.hasta) >= ahora),
  );
