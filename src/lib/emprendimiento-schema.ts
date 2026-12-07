/**
 * Validación y armado de un emprendimiento — B-2229. Es el schema de una
 * librería (`libreria-schema.ts`) con dos cosas más: los `rubros`, una lista de
 * slugs de taxonomía como el `incluye` de un lugar, y **el local opcional**
 * (`tieneLocal`). Lógica pura: sin Firestore ni navegador.
 *
 * **No es la defensa.** El formulario público de `/guia/emprendimientos/sumar`
 * lo completa alguien sin login, así que todo lo de acá se saltea con un `curl`:
 * la defensa es `firestore.rules` (`emprendimientoValido()`). Los dos dicen los
 * mismos números, importados de `types/emprendimiento.ts` y atados por
 * `tests/emprendimientos.test.ts`.
 *
 * `emprendimientoFormSchema` es el del panel; `emprendimientoPublicoFormSchema`
 * le agrega **una** regla: quien carga desde afuera tiene que dejar por dónde
 * repreguntarle.
 */
import { z } from '@/lib/zod';
import { ESTADO_INICIAL, type EstadoDirectorio, slugDeFicha } from '@/lib/directorios';
import { handleInstagram, urlSegura } from '@/lib/enlaceSeguro';
import { esProvincia, geografiaNormalizada } from '@/lib/geografia.mjs';
import { imagenSchema } from '@/lib/imagen-schema';
import { MAXIMO_IMAGENES_EMPRENDIMIENTO } from '@/lib/imagenes';
import { searchTextDeEmprendimiento } from '@/lib/emprendimientoPublico';
import {
  CIUDAD_POR_DEFECTO,
  PROVINCIA_POR_DEFECTO,
  MIN_CONTACTO_EMPRENDIMIENTO,
  MIN_DIRECCION_EMPRENDIMIENTO,
  MIN_NOMBRE_EMPRENDIMIENTO,
  MIN_WHATSAPP_EMPRENDIMIENTO,
  TOPE_BARRIO_EMPRENDIMIENTO,
  TOPE_PROVINCIA_EMPRENDIMIENTO,
  TOPE_CIUDAD_EMPRENDIMIENTO,
  TOPE_CONTACTO_EMPRENDIMIENTO,
  TOPE_DESCRIPCION_EMPRENDIMIENTO,
  TOPE_DIRECCION_EMPRENDIMIENTO,
  TOPE_HORARIOS_EMPRENDIMIENTO,
  TOPE_MAIL_EMPRENDIMIENTO,
  TOPE_NOMBRE_EMPRENDIMIENTO,
  TOPE_INSTAGRAM_EMPRENDIMIENTO,
  MAX_RUBROS_EMPRENDIMIENTO,
  TOPE_RUBROS_OTRO_EMPRENDIMIENTO,
  TOPE_SLUG_EMPRENDIMIENTO,
  TOPE_WEB_EMPRENDIMIENTO,
  TOPE_WHATSAPP_EMPRENDIMIENTO,
  VIAS_CONTACTO_EMPRENDIMIENTO,
} from '@/types/emprendimiento';
import type { Emprendimiento, EmprendimientoForm } from '@/types/emprendimiento';

const texto = z.string().trim();
const opcional = texto.default('');

/**
 * El alfabeto de un slug, **el mismo que produce `slugify`** y el mismo que
 * exige el `matches` de `firestore.rules`.
 *
 * Se exporta porque `tests/emprendimientos.test.ts` compara esta fuente con la de la
 * regla: dos definiciones de «qué es un slug» se separan sin que nada falle
 * (clase de B-88), y acá el precio de que se separen es una dirección web que el
 * panel acepta y Firestore rechaza — o peor, al revés.
 */
export const RE_SLUG = '^[a-z0-9]+(-[a-z0-9]+)*$';
/** Los barrios y el rubro son slugs de taxonomía (§4.2), del mismo `slugify`. */
export const RE_BARRIO = RE_SLUG;
export const RE_RUBRO = RE_SLUG;
/** El WhatsApp se guarda **solo con dígitos**: de él sale un `wa.me/<digitos>`. */
export const RE_WHATSAPP = `^[0-9]{${MIN_WHATSAPP_EMPRENDIMIENTO},${TOPE_WHATSAPP_EMPRENDIMIENTO}}$`;
/** El alfabeto real de un handle de Instagram, el de `handleInstagram`. */
export const RE_INSTAGRAM = `^[A-Za-z0-9._]{1,${TOPE_INSTAGRAM_EMPRENDIMIENTO}}$`;

/** `+54 9 11 2222-3333` → `5491122223333`. Lo que se publica es esto. */
export const soloDigitos = (valor: string): string => valor.replace(/\D/g, '');

/** ¿Esto parece un mail? Mismo criterio que zod, en una función para reusarlo. */
export const pareceMail = (valor: string): boolean =>
  z.string().email().safeParse(valor.trim()).success;

/**
 * La dirección web de la ficha: **la tipeada tal cual si la hay**, si no la
 * derivada del nombre con `slugDeFicha`.
 *
 * `slugDeFicha` y no un regex propio para el derivado, por lo mismo que
 * `directorios.ts` dice de él: es el `slugify` de las taxonomías y de las
 * actividades, y dos versiones de «cómo se hace un slug» se separan sin que nada
 * falle.
 *
 * **Lo tipeado NO se slugifica, y es una decisión.** Pasarlo por `slugify`
 * también sería más cómodo —nunca da un valor inválido— y tendría dos costos que
 * no valen la pena: reescribe en silencio lo que alguien escribió a mano para un
 * valor que **queda congelado al publicar** (trampa 10), y dejaría la rama de
 * formato del `superRefine` sin poder fallar nunca, que es la clase de cláusula
 * muerta que este repo persigue. El campo existe para el desempate del § 8 del
 * PRD (`-palermo` en vez de `-2`): si se tipeó mal, se avisa.
 *
 * **Puede dar `''`**, y ése es el otro caso que el `superRefine` agarra: un
 * nombre de puros signos no produce ninguna dirección, y devolver algo inventado
 * publicaría una URL que nadie escribió.
 */
export const slugDeEmprendimiento = (f: { nombre: string; slug: string }): string =>
  f.slug.trim() ? f.slug.trim() : slugDeFicha(f.nombre);

const base = z.object({
  nombre: texto
    .min(MIN_NOMBRE_EMPRENDIMIENTO, '¿Cómo se llama el emprendimiento?')
    .max(TOPE_NOMBRE_EMPRENDIMIENTO, 'El nombre tiene que ser más corto'),
  // El slug va acá sin formato: el formulario público **no lo muestra** y llega
  // vacío, así que un `.regex()` en el campo haría inguardable el camino
  // normal. La forma se valida en el `superRefine`, sobre el slug ya derivado.
  slug: texto.max(TOPE_SLUG_EMPRENDIMIENTO, 'La dirección web quedó muy larga').default(''),
  descripcion: texto.max(TOPE_DESCRIPCION_EMPRENDIMIENTO, 'Quedó muy largo, resumilo').default(''),
  imagenes: z.array(imagenSchema).default([]),
  /*
   * Slugs de `/opciones/rubro-emprendimiento`, de selección múltiple. **Puede ir
   * vacío**, como el `tipo` de una biblioteca: exigirlo dejaría inguardable la
   * ficha que llega de afuera.
   */
  rubros: z.array(texto).default([]),
  /* «Otro»: lo que no está en la lista, en una línea. */
  rubrosOtro: texto.max(TOPE_RUBROS_OTRO_EMPRENDIMIENTO, 'Quedó muy largo').default(''),
  /*
   * ¿Tiene local? La dirección se exige **solo si lo tiene**: un emprendimiento
   * que vende por Instagram no tiene dónde ir. El `min` va en el `superRefine`
   * por eso, y no acá.
   */
  tieneLocal: z.boolean().default(false),
  direccion: texto.max(TOPE_DIRECCION_EMPRENDIMIENTO, 'La dirección quedó muy larga').default(''),
  /* Opcional y texto libre, como en las otras fichas (B-982). Solo con local. */
  horarios: texto.max(TOPE_HORARIOS_EMPRENDIMIENTO, 'Quedó muy largo, resumilo').default(''),
  /*
   * La cascada, igual que en una sede (B-967, D-710): la **provincia** se exige
   * y **que sea** una provincia (B-972); la subdivisión no. Se pide tenga local
   * o no: es «de dónde es».
   */
  provincia: texto
    .min(1, 'Elegí la provincia')
    .max(TOPE_PROVINCIA_EMPRENDIMIENTO, 'Quedó muy largo')
    .refine(esProvincia, 'Esa no es una provincia argentina'),
  barrio: texto.max(TOPE_BARRIO_EMPRENDIMIENTO, 'Quedó muy largo').default(''),
  ciudad: texto.max(TOPE_CIUDAD_EMPRENDIMIENTO, 'Quedó muy largo').default(CIUDAD_POR_DEFECTO),
  // Los dos como texto: salen de un `<input>`, y un `''` es «no lo cargué».
  geo: z.object({ lat: opcional, lng: opcional }).default({ lat: '', lng: '' }),
  instagram: opcional,
  whatsapp: opcional,
  web: texto.max(TOPE_WEB_EMPRENDIMIENTO, 'La dirección quedó muy larga').default(''),
  mail: texto.max(TOPE_MAIL_EMPRENDIMIENTO, 'Quedó muy largo').default(''),
  contactoDeQuienCargo: z.object({
    via: z.enum(VIAS_CONTACTO_EMPRENDIMIENTO),
    valor: texto.max(TOPE_CONTACTO_EMPRENDIMIENTO, 'Quedó muy largo').default(''),
  }),
});

/**
 * El formulario de **admin** (§ 5 del PRD): todos los campos, y el contacto de
 * quien cargó es opcional porque del lado del panel lo carga el propio admin.
 */
export const emprendimientoFormSchema = base.superRefine((v, ctx) => {
  const falta = (path: (string | number)[], message: string): void => {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
  };

  /*
   * Trampa 10 — el slug **es** la URL pública. Que la ficha tenga una dirección
   * web legible es un requisito del documento, no del formulario: sin esto, una
   * emprendimiento llamada «※» se guarda con `slug: ''` y su página no existe.
   */
  const slug = slugDeEmprendimiento(v);
  if (!slug) {
    falta(['slug'], 'Escribí la dirección web: el nombre no produce ninguna');
  } else if (!new RegExp(RE_SLUG).test(slug)) {
    // El derivado no puede pasarse de largo —el nombre está capado en 80 y el
    // tope del slug es 120—, así que acá no hay una tercera rama: la que frena
    // el largo es el `.max()` del campo, sobre el slug **tipeado**, que es el
    // único que puede llegar largo. Una cláusula que no puede fallar es peor
    // que ninguna.
    falta(['slug'], 'La dirección web va en minúsculas, números y guiones');
  }

  // El barrio es un slug de `/opciones/barrio` — **el mismo que usan las
  // actividades** (§ 2 del PRD). Un barrio con mayúsculas o espacios no resuelve
  // su etiqueta y el hub de barrio no lo encuentra.
  if (v.barrio && !new RegExp(RE_BARRIO).test(v.barrio)) {
    falta(['barrio'], 'Elegí el barrio de la lista');
  }
  if (v.rubros.some((r) => !new RegExp(RE_RUBRO).test(r))) {
    falta(['rubros'], 'Elegí los rubros de la lista');
  }
  if (v.rubros.length > MAX_RUBROS_EMPRENDIMIENTO) {
    falta(['rubros'], `Hasta ${MAX_RUBROS_EMPRENDIMIENTO} rubros`);
  }

  /*
   * El local: con local, la dirección es obligatoria. Sin local, lo que haya
   * tipeado en dirección, horarios o coordenadas **no se valida**: no se va a
   * guardar (`formAEmprendimiento` lo pone en `null`), así que frenar el envío
   * por un dato que se descarta sería pedirle a alguien que borre algo que no
   * importa.
   */
  if (v.tieneLocal && v.direccion.length < MIN_DIRECCION_EMPRENDIMIENTO) {
    falta(['direccion'], '¿Dónde queda el local?');
  }

  /*
   * Los tres contactos públicos que terminan en un `href`. Se validan acá y no
   * solo al pintarlos, por lo mismo que `sedeSchema` valida el rango de `geo`:
   * un dato roto que se guarda es un link roto en una página indexada, y el
   * saneador de la ficha lo único que puede hacer entonces es **no** mostrarlo.
   *
   * Las tres funciones son las que el proyecto ya usa (`handleInstagram`,
   * `urlSegura`, el `email` de zod), no regex propios.
   */
  if (v.instagram && !handleInstagram(v.instagram)) {
    falta(['instagram'], 'Poné el usuario de Instagram o pegá el link de su perfil');
  }
  if (v.whatsapp) {
    const digitos = soloDigitos(v.whatsapp);
    if (digitos.length < MIN_WHATSAPP_EMPRENDIMIENTO || digitos.length > TOPE_WHATSAPP_EMPRENDIMIENTO) {
      falta(['whatsapp'], 'Poné el número con código de país, por ejemplo 5491122223333');
    }
  }
  if (v.web && !urlSegura(v.web)) {
    falta(['web'], 'Esa dirección no es válida');
  }
  if (v.mail && !pareceMail(v.mail)) {
    falta(['mail'], 'Ese mail no parece válido');
  }

  /*
   * `geo` — los dos o ninguno, y dentro del rango. Mismo criterio que
   * `sedeSchema` (`lib/schema.ts`): una latitud de 200 no existe, y un lat/lng
   * invertido manda la ficha al otro lado del mundo. Va en el nivel de siempre
   * porque no es completitud, es un dato roto.
   */
  const { lat, lng } = v.tieneLocal ? v.geo : { lat: '', lng: '' };
  if (Boolean(lat) !== Boolean(lng)) {
    falta(['geo', lat ? 'lng' : 'lat'], 'Cargá la latitud y la longitud, o ninguna');
  } else if (lat && lng) {
    const nLat = Number(lat);
    const nLng = Number(lng);
    if (!Number.isFinite(nLat) || nLat < -90 || nLat > 90) {
      falta(['geo', 'lat'], 'Latitud fuera de rango');
    }
    if (!Number.isFinite(nLng) || nLng < -180 || nLng > 180) {
      falta(['geo', 'lng'], 'Longitud fuera de rango');
    }
  }

  /*
   * La galería: **una sola imagen, el logo** (B-2259, antes el techo de una
   * actividad) y **exactamente una portada**, que es la que va a Open
   * Graph y a la tarjeta. Cero imágenes es válido —una ficha sin foto se publica
   * igual—; dos portadas no, porque entonces «cuál es la imagen» la contesta el
   * orden del array.
   */
  // B-2259 — una sola: el logo.
  if (v.imagenes.length > MAXIMO_IMAGENES_EMPRENDIMIENTO) {
    falta(['imagenes'], 'Un emprendimiento lleva una sola imagen, su logo: quitá las demás');
  }
  const portadas = v.imagenes.filter((i) => i.portada).length;
  if (v.imagenes.length > 0 && portadas !== 1) {
    falta(['imagenes'], 'Elegí una sola imagen como portada');
  }
  if (v.contactoDeQuienCargo.valor && v.contactoDeQuienCargo.valor.length < MIN_CONTACTO_EMPRENDIMIENTO) {
    falta(['contactoDeQuienCargo', 'valor'], 'Quedó muy corto');
  }
});

/**
 * El formulario **público** de `/guia/emprendimientos/sumar`: el mismo, con una regla
 * más.
 *
 * Quien carga desde afuera **no vuelve a entrar** (`prd/README.md` § 7), así que
 * si la ficha llega incompleta o dudosa no hay forma de repreguntar y la única
 * salida es descartarla. Por eso el contacto interno es obligatorio de este lado
 * y opcional del otro — es exactamente la diferencia entre las dos
 * configuraciones, y es una regla, no un tipo aparte.
 */
export const emprendimientoPublicoFormSchema = emprendimientoFormSchema.superRefine((v, ctx) => {
  if (!v.contactoDeQuienCargo.valor.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['contactoDeQuienCargo', 'valor'],
      message: '¿Cómo te escribimos si hay que preguntarte algo?',
    });
  }
});

export type EmprendimientoFormValues = z.input<typeof emprendimientoFormSchema>;

export const emprendimientoVacio = (): EmprendimientoForm => ({
  nombre: '',
  slug: '',
  descripcion: '',
  imagenes: [],
  rubros: [],
  rubrosOtro: '',
  tieneLocal: false,
  direccion: '',
  horarios: '',
  provincia: PROVINCIA_POR_DEFECTO,
  barrio: '',
  ciudad: CIUDAD_POR_DEFECTO,
  geo: { lat: '', lng: '' },
  instagram: '',
  whatsapp: '',
  web: '',
  mail: '',
  contactoDeQuienCargo: { via: 'mail', valor: '' },
});

/**
 * Form → documento, **sin los campos que pone la regla**: `creadoEn` es
 * `request.time`, y el `estado` y la `revision` los fuerza la propia regla, así
 * que la capa que escribe agrega el primero y éstos salen de acá con el valor
 * que la regla va a exigir igual.
 *
 * `''` → `null` en todo lo opcional, por el mismo criterio que `formAPropuesta`:
 * la ausencia se representa **una sola vez**, y así la regla puede exigir
 * `== null` en lugar de aceptar dos formas de vacío.
 *
 * Y los cuatro contactos públicos se guardan **normalizados** —el handle sin
 * arroba, el teléfono sin signos, la web con esquema—: lo que se guarda es lo
 * que la ficha va a publicar, no lo que se tipeó. Si se guardara crudo, cada
 * consumidor tendría que volver a normalizarlo y serían cuatro derivaciones de
 * la misma idea (la clase de B-88).
 */
export const formAEmprendimiento = (
  f: EmprendimientoForm,
  origen: Emprendimiento['origen'] = 'formulario-publico',
  /**
   * **Con qué estado nace** — B-983.
   *
   * `pendiente` es el default y lo único que la regla acepta del formulario
   * público. Desde el panel se puede pedir `publicado`, y ahí no hay tercero que
   * revisar: quien carga es el revisor. Lo reportó el dueño — «no se sube
   * automáticamente, lo tengo que validar después de cargar».
   *
   * **Este parámetro no es lo que lo autoriza.** Lo autoriza `firestore.rules`,
   * que exige `origen == 'panel' && esAdmin()` para aceptar `publicado`; acá es
   * solo lo que el formulario pide. Un valor en un módulo de TypeScript no le
   * impide nada a nadie, que es lo mismo que dice el docblock de
   * `ESTADO_INICIAL`.
   */
  estado: EstadoDirectorio = ESTADO_INICIAL,
): Omit<Emprendimiento, 'creadoEn'> => {
  const oNull = (s: string): string | null => (s.trim() ? s.trim() : null);
  const digitos = soloDigitos(f.whatsapp);
  const lat = Number(f.geo.lat);
  const lng = Number(f.geo.lng);
  const hayGeo =
    f.geo.lat.trim() !== '' &&
    f.geo.lng.trim() !== '' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng);
  const nombre = f.nombre.trim();
  const descripcion = oNull(f.descripcion);
  const rubros = [...new Set(f.rubros.map((r) => r.trim()).filter(Boolean))];
  /* Sin local, los tres datos del local se guardan en `null` (ver el tipo). */
  const direccion = f.tieneLocal ? f.direccion.trim() || null : null;
  /*
   * B-967 — la geografía se normaliza antes de escribir, con la **misma**
   * función que una actividad: colapsa los alias de CABA al slug canónico, así
   * que una ficha guardada cuando `CIUDAD_POR_DEFECTO` era «Ciudad de Buenos
   * Aires» no crea una segunda CABA en la taxonomía.
   */
  const { provincia, barrio, ciudad: ciudadNormalizada } = geografiaNormalizada({
    provincia: f.provincia.trim(),
    barrio: f.barrio.trim(),
    ciudad: f.ciudad.trim(),
  });
  const ciudad = ciudadNormalizada || CIUDAD_POR_DEFECTO;

  return {
    nombre,
    slug: slugDeEmprendimiento(f),
    descripcion,
    provincia,
    // Las claves se **enumeran** en vez de spreadear la fila, por lo mismo que
    // `formADocumento` con las imágenes de una actividad (B-206 #2): así un
    // campo que escriba el servidor no puede viajar de vuelta por el formulario.
    imagenes: f.imagenes.map((i) => ({
      id: i.id,
      url: i.url.trim(),
      // `epigrafe` con su default de lectura, y `textoAlternativo` solo si
      // está: los dos son opcionales desde D-125/B-301, y un `undefined`
      // explícito no es lo mismo que una clave ausente — el SDK de Firestore
      // rechaza el documento entero al verlo.
      epigrafe: i.epigrafe ?? '',
      ...(i.textoAlternativo === undefined ? {} : { textoAlternativo: i.textoAlternativo }),
      origen: i.origen,
      ...(i.storagePath === undefined ? {} : { storagePath: i.storagePath }),
      ...(i.ancho === undefined ? {} : { ancho: i.ancho }),
      ...(i.alto === undefined ? {} : { alto: i.alto }),
      portada: i.portada,
    })),
    rubros,
    rubrosOtro: oNull(f.rubrosOtro),
    direccion,
    horarios: direccion ? oNull(f.horarios) : null,
    barrio,
    ciudad,
    geo: direccion && hayGeo ? { lat, lng } : null,
    instagram: handleInstagram(f.instagram),
    whatsapp: digitos ? digitos : null,
    web: urlSegura(f.web),
    mail: oNull(f.mail),
    contactoDeQuienCargo: f.contactoDeQuienCargo.valor.trim()
      ? { via: f.contactoDeQuienCargo.via, valor: f.contactoDeQuienCargo.valor.trim() }
      : null,
    estado,
    origen,
    /*
     * §6 — el índice de búsqueda, normalizado al escribir para que «Crónica»
     * matchee «cronica». El barrio entra por su **slug**, que es lo mismo que
     * hace el `searchText` de una actividad con `sede.barrio`: dos criterios
     * distintos para el mismo índice serían dos derivaciones de la misma idea.
     */
    /*
     * ⚠️ **La derivación vive en la proyección, no acá** — ver el docblock de
     * `searchTextDeEmprendimiento`. Esto escribe el documento; lo que **se publica** lo
     * deriva la proyección de los valores ya proyectados, así que el campo del
     * documento no puede salir tal cual aunque un anónimo lo mande armado. Que
     * las dos mitades llamen a la **misma** función es lo que hace que el
     * buscador del panel y el del sitio digan lo mismo (clase de B-88).
     */
    searchText: searchTextDeEmprendimiento({
      nombre,
      descripcion: descripcion ?? '',
      rubros,
      rubrosOtro: f.rubrosOtro.trim(),
      direccion: direccion ?? '',
      provincia,
      barrio,
      ciudad,
    }),
    revision: { porUid: null, en: null, motivo: null },
  };
};
