/**
 * **La proyección pública de una feria de libros** — B-2230. El molde es el de
 * `emprendimientoPublico.ts`, con dos piezas propias: **los puestos**, que se
 * proyectan uno por uno, y **el horario de dos temporadas**.
 *
 * ── Es una whitelist, y ahí está toda la seguridad de esto ────────────────
 * §5.2 del `CLAUDE.md`: no hay un solo spread sobre el documento ni sobre un
 * puesto. Cada campo que sale está escrito con su nombre, y el que mañana se
 * agregue a `Feria` o a `Puesto` **no sale** hasta que alguien lo escriba acá.
 *
 * ── Lo que no sale nunca ──────────────────────────────────────────────────
 * **El WhatsApp de un puesto sin la casilla marcada** (`whatsappPublico`). Lo
 * carga el equipo sobre el número de otra persona, así que sin la casilla no se
 * sabe si esa persona quiere que se publique (B-2230, la misma lógica que la
 * casa de B-833). Con la casilla sale como link `wa.me` (§5.1). Lo afirma un
 * centinela en `tests/feria-publica.test.ts`, con el fixture
 * `tests/fixtures/centinelas-feria.ts`.
 *
 * **Quién atiende sí sale**, como el nombre de un tallerista: es su rol en la
 * feria y el dueño lo pidió como dato del puesto. La página lo dice como
 * «Atiende: …» (D-1295, `docs/07-seguridad.md`).
 *
 * ── Las reglas no iteran listas (B-842) ───────────────────────────────────
 * `firestore.rules` acota **cuántos** puestos hay, pero no puede mirar cada
 * uno. Por eso esta proyección **filtra cada elemento**: un puesto sin el id
 * `pst_`, sin nombre o con un campo que no es texto se descarta, y cada texto
 * se recorta a su tope. Un documento raro no puede publicar basura ni tirar el
 * build.
 *
 * Es puro: lo importan el build y la island del listado.
 */
import { handleInstagram } from '@/lib/enlaceSeguro';
import { geografiaNormalizada, piezasDeLugar } from '@/lib/geografia.mjs';
import { desSlug } from '@calendario';
import { imagenesDeFichaPublica, type ImagenDeFichaPublica } from '@/lib/imagenesDeFicha';
import { NOMBRE } from '@/lib/identidad';
import { normalize } from '@/lib/normalize';
import { RE_ID_PUESTO } from '@/lib/puestos';
import { temporadaVigente } from '@/lib/temporadaDeFeria';
import {
  RUTA_AGENDA,
  RUTA_FERIAS,
  RUTA_GUIA,
  esSlugDeFicha,
  rutaDeEmprendimiento,
  rutaDeFeria,
  rutaDeLibreria,
  urlAbsoluta,
} from '@/lib/rutasPublicas';
import { NOMBRE_DE_LA_GUIA } from '@/lib/directorios';
import { opcionesPublicas, type OpcionPublica } from '@/lib/toPublic';
import {
  DIRECTORIOS_DE_PUESTO,
  MAX_PUESTOS_FERIA,
  MIN_WHATSAPP_PUESTO,
  TEMPORADAS_FERIA,
  TOPE_ATIENDE_PUESTO,
  TOPE_DIAS_FERIA,
  TOPE_HORARIO_FERIA,
  TOPE_HORARIO_PUESTO,
  TOPE_NOMBRE_PUESTO,
  TOPE_SEARCH_TEXT_FERIA,
  TOPE_WHATSAPP_PUESTO,
  type DirectorioDePuesto,
  type Feria,
  type TemporadaFeria,
} from '@/types/feria';
import type { ValorOpcion } from '@/types/actividad';

export type ImagenDeFeriaPublica = ImagenDeFichaPublica;

/** Un puesto, tal como sale al JSON y a la página. */
export interface PuestoPublico {
  id: string;
  nombre: string;
  /** Handle sin `@`, saneado con `handleInstagram`. */
  instagram: string | null;
  /** `''` si no se cargó. */
  horario: string;
  /** El nombre de quien atiende, o `''`. Público a propósito (D-1295). */
  atiende: string;
  /** Solo dígitos y **solo si se marcó la casilla**: de acá sale un `wa.me`. */
  whatsapp: string | null;
  /** La ficha de la Guía a la que enlaza. El build la deja solo si está publicada. */
  ficha: { directorio: DirectorioDePuesto; slug: string } | null;
}

export interface FeriaPublica {
  slug: string;
  nombre: string;
  descripcion: string;
  direccion: string;
  provincia: string;
  barrio: string;
  ciudad: string;
  /** Una plaza es espacio público: el punto sale siempre que esté cargado. */
  geo: { lat: number; lng: number } | null;
  /** Los días que abre, o `''`. */
  dias: string;
  /** El horario de cada temporada, `''` si no se cargó. */
  horario: Record<TemporadaFeria, string>;
  imagenes: ImagenDeFeriaPublica[];
  puestos: PuestoPublico[];
  /** Derivado de lo ya proyectado — nunca copiado del documento. */
  searchText: string;
}

/** Un texto que sale, recortado a su tope; `''` si no es texto. */
const textoPublico = (v: unknown, tope: number): string =>
  typeof v === 'string' ? v.trim().slice(0, tope) : '';

const whatsappPublicable = (valor: unknown): string | null => {
  const digitos = (typeof valor === 'string' ? valor : '').replace(/\D/g, '');
  return digitos.length >= MIN_WHATSAPP_PUESTO && digitos.length <= TOPE_WHATSAPP_PUESTO
    ? digitos
    : null;
};

const fichaDePuesto = (v: unknown): PuestoPublico['ficha'] => {
  if (!v || typeof v !== 'object') return null;
  const { directorio, slug } = v as { directorio?: unknown; slug?: unknown };
  return typeof directorio === 'string' &&
    (DIRECTORIOS_DE_PUESTO as readonly string[]).includes(directorio) &&
    typeof slug === 'string' &&
    esSlugDeFicha(slug)
    ? { directorio: directorio as DirectorioDePuesto, slug }
    : null;
};

/**
 * Un puesto del documento → lo que se publica, o `null` si no tiene la forma.
 *
 * **El WhatsApp sale solo con `whatsappPublico === true`**, comparado con
 * `=== true` y no por verdad: un `'si'` escrito a mano en la consola no lo
 * publica.
 */
export const puestoPublico = (p: unknown): PuestoPublico | null => {
  if (!p || typeof p !== 'object') return null;
  const crudo = p as Record<string, unknown>;
  const id = typeof crudo.id === 'string' ? crudo.id : '';
  const nombre = textoPublico(crudo.nombre, TOPE_NOMBRE_PUESTO);
  if (!RE_ID_PUESTO.test(id) || !nombre) return null;
  return {
    id,
    nombre,
    instagram: handleInstagram(typeof crudo.instagram === 'string' ? crudo.instagram : null),
    horario: textoPublico(crudo.horario, TOPE_HORARIO_PUESTO),
    atiende: textoPublico(crudo.atiende, TOPE_ATIENDE_PUESTO),
    whatsapp: crudo.whatsappPublico === true ? whatsappPublicable(crudo.whatsapp) : null,
    ficha: fichaDePuesto(crudo.ficha),
  };
};

/** Los puestos que se pueden publicar: con forma, sin ids repetidos y hasta el tope. */
export const puestosPublicos = (puestos: unknown): PuestoPublico[] => {
  if (!Array.isArray(puestos)) return [];
  const vistos = new Set<string>();
  const salen: PuestoPublico[] = [];
  for (const p of puestos) {
    const publico = puestoPublico(p);
    if (!publico || vistos.has(publico.id)) continue;
    vistos.add(publico.id);
    salen.push(publico);
    if (salen.length === MAX_PUESTOS_FERIA) break;
  }
  return salen;
};

/**
 * El índice de búsqueda: el nombre de la feria, su ubicación, su zona y **los
 * nombres de los puestos**, que es lo que alguien busca («¿en qué feria está tal
 * puesto?»). Quién atiende **no entra**: que un nombre propio sea buscable en el
 * índice es más de lo que hace falta para mostrarlo en la ficha.
 *
 * Lo llaman el armado del documento y la proyección, cada uno con sus valores:
 * la misma función para que el buscador del panel y el del sitio digan lo mismo
 * (clase de B-88).
 */
export const searchTextDeFeria = (c: {
  nombre: string;
  descripcion: string;
  direccion: string;
  barrio: string;
  ciudad: string;
  provincia: string;
  puestos: readonly { nombre: string }[];
}): string =>
  normalize(
    [
      c.nombre,
      c.descripcion,
      c.direccion,
      ...c.puestos.map((p) => p.nombre),
      ...[c.barrio, c.ciudad, c.provincia].flatMap((slug) => (slug ? [slug, desSlug(slug)] : [])),
    ].join(' '),
  ).trim().slice(0, TOPE_SEARCH_TEXT_FERIA);

export const feriaPublica = (f: Feria): FeriaPublica => {
  const geografia = geografiaNormalizada(f);
  const puestos = puestosPublicos(f.puestos);
  const horario = (f.horario ?? {}) as Partial<Record<TemporadaFeria, unknown>>;
  return {
    slug: f.slug,
    nombre: f.nombre,
    descripcion: f.descripcion ?? '',
    direccion: f.direccion ?? '',
    ...geografia,
    geo: f.geo ? { lat: f.geo.lat, lng: f.geo.lng } : null,
    dias: textoPublico(f.dias, TOPE_DIAS_FERIA),
    horario: {
      otonoInvierno: textoPublico(horario.otonoInvierno, TOPE_HORARIO_FERIA),
      primaveraVerano: textoPublico(horario.primaveraVerano, TOPE_HORARIO_FERIA),
    },
    imagenes: imagenesDeFichaPublica(f.imagenes),
    puestos,
    searchText: searchTextDeFeria({
      nombre: f.nombre,
      descripcion: f.descripcion ?? '',
      direccion: f.direccion ?? '',
      ...geografia,
      puestos,
    }),
  };
};

/**
 * **Los enlaces de los puestos, solo a fichas publicadas** — lo mismo que
 * `ofrecidaPor` de una suscripción. El slug de una ficha que no está publicada
 * (o que se bajó) no sale: sería un link a un 404 y, peor, el nombre de una
 * ficha que todavía espera decisión. Lo aplica el lector del build una vez, así
 * que el índice, el listado y las fichas ven lo mismo.
 */
export const conFichasPublicadas = (
  feria: FeriaPublica,
  publicadas: Readonly<Record<DirectorioDePuesto, ReadonlySet<string>>>,
): FeriaPublica => ({
  ...feria,
  puestos: feria.puestos.map((p) =>
    p.ficha && publicadas[p.ficha.directorio].has(p.ficha.slug) ? p : { ...p, ficha: null },
  ),
});

// ─────────────────────────────────────────────────────────────────
// Las temporadas — trampa 1
// ─────────────────────────────────────────────────────────────────

/** Cómo se lee cada temporada en la página. */
export const TITULO_DE_TEMPORADA: Record<TemporadaFeria, string> = {
  otonoInvierno: 'Otoño e invierno',
  primaveraVerano: 'Primavera y verano',
};

/** Desde cuándo hasta cuándo va cada una (D-1295). */
export const RANGO_DE_TEMPORADA: Record<TemporadaFeria, string> = {
  otonoInvierno: 'del 21 de marzo al 20 de septiembre',
  primaveraVerano: 'del 21 de septiembre al 20 de marzo',
};

/** La regla de la temporada vive en un módulo sin dependencias (ver ahí). */
export { temporadaVigente };

// ─────────────────────────────────────────────────────────────────
// El índice `/ferias.json`
// ─────────────────────────────────────────────────────────────────

export interface IndiceDeFerias {
  generadoEn: string;
  version: string;
  filtros: Record<EjeDeFeria, OpcionPublica[]>;
  ferias: FeriaPublica[];
}

/** Sin taxonomía propia: los ejes son los de la geografía. */
export const EJES_DE_FERIA = ['provincia', 'barrio', 'ciudad'] as const;
export type EjeDeFeria = (typeof EJES_DE_FERIA)[number];

export const construirIndiceDeFerias = ({
  ferias,
  vocabularios,
  version,
  generadoEn,
}: {
  ferias: readonly FeriaPublica[];
  vocabularios: Partial<Record<EjeDeFeria, readonly ValorOpcion[]>>;
  version: string;
  generadoEn: string;
}): IndiceDeFerias => {
  const filtros = Object.fromEntries(
    EJES_DE_FERIA.map((eje) => {
      const usados = new Set(ferias.map((f) => f[eje]).filter(Boolean));
      return [
        eje,
        opcionesPublicas([...(vocabularios[eje] ?? [])]).filter((v) => usados.has(v.slug)),
      ];
    }),
  ) as Record<EjeDeFeria, OpcionPublica[]>;
  return {
    generadoEn,
    version,
    filtros,
    ferias: [...ferias]
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((f) => ({ ...f, puestos: f.puestos.map(puestoDelIndice) })),
  };
};

/**
 * **El puesto, recortado para el índice** — D-129 corrido a esta salida. El
 * listado usa de cada puesto solo su existencia (la cantidad) y su nombre (en el
 * `searchText`); quién atiende y el WhatsApp quedan para la ficha HTML, de a
 * una feria. Servidos en lote, en un solo JSON, serían baratos de cosechar.
 */
export const puestoDelIndice = (p: PuestoPublico): PuestoPublico => ({
  id: p.id,
  nombre: p.nombre,
  instagram: null,
  horario: '',
  atiende: '',
  whatsapp: null,
  ficha: p.ficha,
});

// ─────────────────────────────────────────────────────────────────
// El view-model de la página (D-140)
// ─────────────────────────────────────────────────────────────────

export interface PiezaDeZona {
  texto: string;
  href: string | null;
}

/** Un puesto, listo para pintar: textos y `href` ya resueltos. */
export interface FichaDePuesto {
  id: string;
  nombre: string;
  horario: string;
  /** `''` si no se cargó. La página lo dice «Atiende: …». */
  atiende: string;
  enlaces: { instagram: string | null; whatsapp: string | null };
  /** El enlace a su ficha de la Guía, si la tiene y está publicada. */
  ficha: { texto: string; href: string } | null;
}

export interface HorarioDeTemporada {
  temporada: TemporadaFeria;
  titulo: string;
  rango: string;
  horario: string;
}

export interface FichaDeFeria {
  slug: string;
  nombre: string;
  descripcion: string;
  direccion: string;
  barrio: string;
  ciudad: string;
  provincia: string;
  zona: PiezaDeZona[];
  geo: { lat: number; lng: number } | null;
  /** Abre la ubicación en Google Maps: por el punto si está, si no por la dirección. */
  mapa: string;
  dias: string;
  /** Las dos temporadas con horario cargado, en el orden del año. */
  temporadas: HorarioDeTemporada[];
  /** La que corresponde a la fecha del build; el navegador la vuelve a calcular. */
  vigente: TemporadaFeria;
  imagenes: ImagenDeFeriaPublica[];
  puestos: FichaDePuesto[];
  ruta: string;
  url: string;
}

const RUTA_DE_FICHA: Record<DirectorioDePuesto, (slug: string) => string> = {
  librerias: rutaDeLibreria,
  emprendimientos: rutaDeEmprendimiento,
};

const TEXTO_DE_FICHA: Record<DirectorioDePuesto, string> = {
  librerias: 'Su ficha de librería',
  emprendimientos: 'Su ficha de emprendimiento',
};

export const fichaDePuestoPublico = (p: PuestoPublico): FichaDePuesto => ({
  id: p.id,
  nombre: p.nombre,
  horario: p.horario,
  atiende: p.atiende,
  enlaces: {
    instagram: p.instagram ? `https://instagram.com/${p.instagram}` : null,
    whatsapp: p.whatsapp ? `https://wa.me/${p.whatsapp}` : null,
  },
  ficha: p.ficha
    ? { texto: TEXTO_DE_FICHA[p.ficha.directorio], href: RUTA_DE_FICHA[p.ficha.directorio](p.ficha.slug) }
    : null,
});

export const fichaDeFeria = (
  f: FeriaPublica,
  {
    etiquetaDeBarrio,
    rutaDelBarrio = null,
    etiquetaDeCiudad,
    rutaDeLaCiudad = null,
    etiquetaDeProvincia,
    ahora = new Date(),
  }: {
    etiquetaDeBarrio?: string;
    rutaDelBarrio?: string | null;
    etiquetaDeCiudad?: string;
    rutaDeLaCiudad?: string | null;
    etiquetaDeProvincia?: string;
    ahora?: Date;
  } = {},
): FichaDeFeria => {
  const barrio = etiquetaDeBarrio ?? f.barrio;
  const ciudad = etiquetaDeCiudad ?? f.ciudad;
  const lugar = [f.direccion, barrio, ciudad].filter(Boolean).join(', ');
  return {
    slug: f.slug,
    nombre: f.nombre,
    descripcion: f.descripcion,
    direccion: f.direccion,
    barrio,
    ciudad,
    provincia: etiquetaDeProvincia ?? f.provincia,
    zona: piezasDeLugar(f).map(({ campo, slug }) => ({
      texto:
        campo === 'barrio'
          ? (etiquetaDeBarrio ?? slug)
          : campo === 'ciudad'
            ? (etiquetaDeCiudad ?? slug)
            : (etiquetaDeProvincia ?? slug),
      href: campo === 'barrio' ? rutaDelBarrio : campo === 'ciudad' ? rutaDeLaCiudad : null,
    })),
    geo: f.geo,
    mapa: f.geo
      ? `https://www.google.com/maps/search/?api=1&query=${f.geo.lat},${f.geo.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`,
    dias: f.dias,
    temporadas: TEMPORADAS_FERIA.filter((t) => f.horario[t]).map((t) => ({
      temporada: t,
      titulo: TITULO_DE_TEMPORADA[t],
      rango: RANGO_DE_TEMPORADA[t],
      horario: f.horario[t],
    })),
    vigente: temporadaVigente(ahora),
    imagenes: f.imagenes,
    puestos: f.puestos.map(fichaDePuestoPublico),
    ruta: rutaDeFeria(f.slug),
    url: urlAbsoluta(rutaDeFeria(f.slug)),
  };
};

/** La `meta description` de la ficha. Sale de acá para que se pueda barrer. */
export const descripcionDeFeria = (f: FichaDeFeria): string =>
  f.descripcion ||
  `${f.nombre}: feria de libros en ${[f.barrio, f.ciudad].filter(Boolean).join(', ')}` +
    `${f.direccion ? `, ${f.direccion}` : ''}.` +
    `${f.dias ? ` Abre ${f.dias.charAt(0).toLowerCase()}${f.dias.slice(1)}.` : ''}` +
    `${f.puestos.length > 0 ? ` ${f.puestos.length} ${f.puestos.length === 1 ? 'puesto' : 'puestos'}.` : ''}`;

export const descripcionDelDirectorio = (cuantas: number): string =>
  cuantas === 0
    ? 'Ferias de libros: los paseos permanentes de plazas y parques, con sus puestos.'
    : `${cuantas} ${cuantas === 1 ? 'feria de libros' : 'ferias de libros'}: ` +
      'dónde quedan, qué días abren y qué puestos tienen.';

/**
 * El JSON-LD de la ficha: un `Place` con la dirección y el punto, y los puestos
 * como `containsPlace`. **Sin `openingHours`**: el horario es texto libre y por
 * temporada, y un formato inventado es peor que ninguno (B-982). De cada puesto
 * va solo el nombre y el enlace a su ficha; quién atiende y el WhatsApp no.
 */
export const datosEstructuradosDeFeria = (f: FichaDeFeria): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'Place',
  name: f.nombre,
  url: f.url,
  ...(f.descripcion ? { description: f.descripcion } : {}),
  address: {
    '@type': 'PostalAddress',
    ...(f.direccion ? { streetAddress: f.direccion } : {}),
    addressLocality: f.ciudad,
    ...(f.provincia ? { addressRegion: f.provincia } : {}),
    addressCountry: 'AR',
  },
  ...(f.geo
    ? { geo: { '@type': 'GeoCoordinates', latitude: f.geo.lat, longitude: f.geo.lng } }
    : {}),
  ...(f.imagenes.length > 0 ? { image: f.imagenes.map((i) => i.url) } : {}),
  ...(f.puestos.length > 0
    ? {
        containsPlace: f.puestos.map((p) => ({
          '@type': 'Store',
          name: p.nombre,
          ...(p.ficha ? { url: urlAbsoluta(p.ficha.href) } : {}),
        })),
      }
    : {}),
});

export const migasDeFeria = (f: FichaDeFeria): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: NOMBRE, item: urlAbsoluta(RUTA_AGENDA) },
    { '@type': 'ListItem', position: 2, name: NOMBRE_DE_LA_GUIA, item: urlAbsoluta(RUTA_GUIA) },
    { '@type': 'ListItem', position: 3, name: 'Ferias de libros', item: urlAbsoluta(RUTA_FERIAS) },
    { '@type': 'ListItem', position: 4, name: f.nombre, item: f.url },
  ],
});

export const coleccionDeFerias = (
  ferias: readonly Pick<FeriaPublica, 'slug' | 'nombre'>[],
): Record<string, unknown> | null => {
  if (ferias.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Ferias de libros',
    url: urlAbsoluta(RUTA_FERIAS),
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: ferias.map((f, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: urlAbsoluta(rutaDeFeria(f.slug)),
        name: f.nombre,
      })),
    },
  };
};
