/**
 * Validación y armado de una feria de libros — B-2230. Es el schema de un
 * emprendimiento (`emprendimiento-schema.ts`) sin formulario público, con el
 * horario de dos temporadas y **la lista de puestos**. Lógica pura: sin
 * Firestore ni navegador.
 *
 * **No es la defensa.** La defensa es `firestore.rules` (`formaDeFeria()`), que
 * además solo deja escribir a un admin. Los dos dicen los mismos números,
 * importados de `types/feria.ts` y atados por `tests/ferias.test.ts`.
 *
 * **Los puestos sí se validan acá uno por uno**, y es el único lugar que lo
 * hace del lado de la escritura: la regla no itera listas (B-842) y solo acota
 * cuántos hay. Del lado de la lectura los vuelve a filtrar la proyección.
 */
import { z } from '@/lib/zod';
import { ESTADO_INICIAL, type EstadoDirectorio, slugDeFicha } from '@/lib/directorios';
import { handleInstagram } from '@/lib/enlaceSeguro';
import { esProvincia, geografiaNormalizada } from '@/lib/geografia.mjs';
import { imagenSchema } from '@/lib/imagen-schema';
import { MAXIMO_IMAGENES } from '@/lib/imagenes';
import { searchTextDeFeria } from '@/lib/feriaPublica';
import { RE_ID_PUESTO } from '@/lib/puestos';
import {
  CIUDAD_POR_DEFECTO,
  DIRECTORIOS_DE_PUESTO,
  MAX_PUESTOS_FERIA,
  MIN_DIRECCION_FERIA,
  MIN_NOMBRE_FERIA,
  MIN_WHATSAPP_PUESTO,
  PROVINCIA_POR_DEFECTO,
  TEMPORADAS_FERIA,
  TOPE_ATIENDE_PUESTO,
  TOPE_BARRIO_FERIA,
  TOPE_CIUDAD_FERIA,
  TOPE_DESCRIPCION_FERIA,
  TOPE_DIAS_FERIA,
  TOPE_DIRECCION_FERIA,
  TOPE_HORARIO_FERIA,
  TOPE_HORARIO_PUESTO,
  TOPE_NOMBRE_FERIA,
  TOPE_NOMBRE_PUESTO,
  TOPE_PROVINCIA_FERIA,
  TOPE_SLUG_FERIA,
  TOPE_WHATSAPP_PUESTO,
  type DirectorioDePuesto,
  type Feria,
  type FeriaForm,
  type Puesto,
  type PuestoForm,
} from '@/types/feria';

const texto = z.string().trim();
const opcional = texto.default('');

/** El alfabeto de un slug: el mismo que produce `slugify` y exige la regla. */
export const RE_SLUG = '^[a-z0-9]+(-[a-z0-9]+)*$';
export const RE_BARRIO = RE_SLUG;

/** `+54 9 11 2222-3333` → `5491122223333`. */
export const soloDigitos = (valor: string): string => valor.replace(/\D/g, '');

/** La dirección web de la ficha: la tipeada si la hay, si no la del nombre. */
export const slugDeFeria = (f: { nombre: string; slug: string }): string =>
  f.slug.trim() ? f.slug.trim() : slugDeFicha(f.nombre);

/**
 * `'librerias:casa-brandon'` → `{ directorio, slug }`, o `null`. El formulario
 * guarda el enlace a una ficha como un solo texto porque sale de un `<select>`.
 */
export const fichaDeValor = (
  valor: string,
): { directorio: DirectorioDePuesto; slug: string } | null => {
  const [directorio, slug] = valor.split(':');
  return directorio &&
    slug &&
    (DIRECTORIOS_DE_PUESTO as readonly string[]).includes(directorio) &&
    new RegExp(RE_SLUG).test(slug)
    ? { directorio: directorio as DirectorioDePuesto, slug }
    : null;
};

/** La inversa de `fichaDeValor`. */
export const valorDeFicha = (ficha: Puesto['ficha']): string =>
  ficha ? `${ficha.directorio}:${ficha.slug}` : '';

const puestoSchema = z.object({
  /* Trampa 2: el id lo genera el cliente al crear la fila (`nuevoPuestoId`). */
  // Y con el mismo patrón que la proyección (`RE_ID_PUESTO`): un id que el
  // schema aceptara y la proyección no, guardaría un puesto que nunca sale.
  id: z
    .string()
    .regex(/^pst_/, 'Falta el identificador del puesto: recargá la página')
    .regex(RE_ID_PUESTO, 'El identificador del puesto no es válido: recargá la página'),
  nombre: texto
    .min(1, '¿Cómo se llama el puesto?')
    .max(TOPE_NOMBRE_PUESTO, 'El nombre tiene que ser más corto'),
  instagram: opcional,
  horario: texto.max(TOPE_HORARIO_PUESTO, 'Quedó muy largo').default(''),
  atiende: texto.max(TOPE_ATIENDE_PUESTO, 'Quedó muy largo').default(''),
  whatsapp: opcional,
  whatsappPublico: z.boolean().default(false),
  ficha: opcional,
});

const base = z.object({
  nombre: texto
    .min(MIN_NOMBRE_FERIA, '¿Cómo se llama la feria?')
    .max(TOPE_NOMBRE_FERIA, 'El nombre tiene que ser más corto'),
  slug: texto.max(TOPE_SLUG_FERIA, 'La dirección web quedó muy larga').default(''),
  descripcion: texto.max(TOPE_DESCRIPCION_FERIA, 'Quedó muy largo, resumilo').default(''),
  imagenes: z.array(imagenSchema).default([]),
  direccion: texto
    .min(MIN_DIRECCION_FERIA, '¿Dónde queda la feria?')
    .max(TOPE_DIRECCION_FERIA, 'La ubicación quedó muy larga'),
  provincia: texto
    .min(1, 'Elegí la provincia')
    .max(TOPE_PROVINCIA_FERIA, 'Quedó muy largo')
    .refine(esProvincia, 'Esa no es una provincia argentina'),
  barrio: texto.max(TOPE_BARRIO_FERIA, 'Quedó muy largo').default(''),
  ciudad: texto.max(TOPE_CIUDAD_FERIA, 'Quedó muy largo').default(CIUDAD_POR_DEFECTO),
  geo: z.object({ lat: opcional, lng: opcional }).default({ lat: '', lng: '' }),
  dias: texto.max(TOPE_DIAS_FERIA, 'Quedó muy largo').default(''),
  horario: z.object({
    otonoInvierno: texto.max(TOPE_HORARIO_FERIA, 'Quedó muy largo').default(''),
    primaveraVerano: texto.max(TOPE_HORARIO_FERIA, 'Quedó muy largo').default(''),
  }),
  puestos: z.array(puestoSchema).default([]),
});

export const feriaFormSchema = base.superRefine((v, ctx) => {
  const falta = (path: (string | number)[], message: string): void => {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
  };

  const slug = slugDeFeria(v);
  if (!slug) {
    falta(['slug'], 'Escribí la dirección web: el nombre no produce ninguna');
  } else if (!new RegExp(RE_SLUG).test(slug)) {
    falta(['slug'], 'La dirección web va en minúsculas, números y guiones');
  }

  if (v.barrio && !new RegExp(RE_BARRIO).test(v.barrio)) {
    falta(['barrio'], 'Elegí el barrio de la lista');
  }

  const { lat, lng } = v.geo;
  if (Boolean(lat) !== Boolean(lng)) {
    falta(['geo', lat ? 'lng' : 'lat'], 'Cargá la latitud y la longitud, o ninguna');
  } else if (lat && lng) {
    const nLat = Number(lat);
    const nLng = Number(lng);
    if (!Number.isFinite(nLat) || nLat < -90 || nLat > 90) falta(['geo', 'lat'], 'Latitud fuera de rango');
    if (!Number.isFinite(nLng) || nLng < -180 || nLng > 180) falta(['geo', 'lng'], 'Longitud fuera de rango');
  }

  if (v.imagenes.length > MAXIMO_IMAGENES) {
    falta(['imagenes'], `Hasta ${MAXIMO_IMAGENES} imágenes por feria`);
  }
  if (v.imagenes.length > 0 && v.imagenes.filter((i) => i.portada).length !== 1) {
    falta(['imagenes'], 'Elegí una sola imagen como portada');
  }

  /*
   * Los puestos: el tope de la lista (el mismo de la regla), los ids sin
   * repetir —dos filas con el mismo id es la trampa 2— y cada contacto que
   * termina en un `href`.
   */
  if (v.puestos.length > MAX_PUESTOS_FERIA) {
    falta(['puestos'], `Hasta ${MAX_PUESTOS_FERIA} puestos por feria`);
  }
  const ids = new Set<string>();
  v.puestos.forEach((p, i) => {
    if (ids.has(p.id)) falta(['puestos', i, 'id'], 'Hay dos puestos con el mismo identificador');
    ids.add(p.id);
    if (p.instagram && !handleInstagram(p.instagram)) {
      falta(['puestos', i, 'instagram'], 'Poné el usuario de Instagram o pegá el link del perfil');
    }
    if (p.whatsapp) {
      const digitos = soloDigitos(p.whatsapp).length;
      if (digitos < MIN_WHATSAPP_PUESTO || digitos > TOPE_WHATSAPP_PUESTO) {
        falta(['puestos', i, 'whatsapp'], 'Poné el número con código de país, por ejemplo 5491122223333');
      }
    }
    if (p.ficha && !fichaDeValor(p.ficha)) {
      falta(['puestos', i, 'ficha'], 'Elegí la ficha de la lista');
    }
  });
});

export type FeriaFormValues = z.input<typeof feriaFormSchema>;

export const feriaVacia = (): FeriaForm => ({
  nombre: '',
  slug: '',
  descripcion: '',
  imagenes: [],
  direccion: '',
  provincia: PROVINCIA_POR_DEFECTO,
  barrio: '',
  ciudad: CIUDAD_POR_DEFECTO,
  geo: { lat: '', lng: '' },
  dias: '',
  horario: { otonoInvierno: '', primaveraVerano: '' },
  puestos: [],
});

/**
 * Un puesto del formulario → el del documento. Las claves se **enumeran**: un
 * campo que el formulario no conoce no puede viajar al documento.
 */
export const formAPuesto = (p: PuestoForm): Puesto => {
  const oNull = (s: string): string | null => (s.trim() ? s.trim() : null);
  const digitos = soloDigitos(p.whatsapp);
  return {
    id: p.id,
    nombre: p.nombre.trim(),
    instagram: handleInstagram(p.instagram),
    horario: oNull(p.horario),
    atiende: oNull(p.atiende),
    whatsapp: digitos ? digitos : null,
    // Sin número no hay nada que publicar: la casilla se guarda apagada.
    whatsappPublico: digitos ? p.whatsappPublico : false,
    ficha: fichaDeValor(p.ficha),
  };
};

/**
 * Form → documento, sin `creadoEn` (lo pone la capa que escribe con
 * `serverTimestamp()`, porque la regla pide `request.time`).
 *
 * `estado` es lo que el panel pide: `pendiente` (sin publicar, que es lo que
 * hace de borrador) o `publicado`. Lo que lo autoriza es la regla, que solo
 * deja escribir a un admin.
 */
export const formAFeria = (
  f: FeriaForm,
  estado: EstadoDirectorio = ESTADO_INICIAL,
): Omit<Feria, 'creadoEn'> => {
  const oNull = (s: string): string | null => (s.trim() ? s.trim() : null);
  const lat = Number(f.geo.lat);
  const lng = Number(f.geo.lng);
  const hayGeo =
    f.geo.lat.trim() !== '' && f.geo.lng.trim() !== '' && Number.isFinite(lat) && Number.isFinite(lng);
  const nombre = f.nombre.trim();
  const descripcion = oNull(f.descripcion);
  const direccion = f.direccion.trim();
  const { provincia, barrio, ciudad: ciudadNormalizada } = geografiaNormalizada({
    provincia: f.provincia.trim(),
    barrio: f.barrio.trim(),
    ciudad: f.ciudad.trim(),
  });
  const ciudad = ciudadNormalizada || CIUDAD_POR_DEFECTO;
  const puestos = f.puestos.map(formAPuesto);

  return {
    nombre,
    slug: slugDeFeria(f),
    descripcion,
    imagenes: f.imagenes.map((i) => ({
      id: i.id,
      url: i.url.trim(),
      epigrafe: i.epigrafe ?? '',
      ...(i.textoAlternativo === undefined ? {} : { textoAlternativo: i.textoAlternativo }),
      origen: i.origen,
      ...(i.storagePath === undefined ? {} : { storagePath: i.storagePath }),
      ...(i.ancho === undefined ? {} : { ancho: i.ancho }),
      ...(i.alto === undefined ? {} : { alto: i.alto }),
      portada: i.portada,
    })),
    direccion,
    provincia,
    barrio,
    ciudad,
    geo: hayGeo ? { lat, lng } : null,
    dias: oNull(f.dias),
    horario: Object.fromEntries(
      TEMPORADAS_FERIA.map((t) => [t, oNull(f.horario[t])]),
    ) as Feria['horario'],
    puestos,
    estado,
    origen: 'panel',
    searchText: searchTextDeFeria({
      nombre,
      descripcion: descripcion ?? '',
      direccion,
      provincia,
      barrio,
      ciudad,
      puestos,
    }),
    revision: { porUid: null, en: null, motivo: null },
  };
};
