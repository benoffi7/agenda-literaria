/**
 * **La proyección pública de un emprendimiento** — B-2229. El molde es el de
 * `libreriaPublica.ts`, con los `rubros` como eje de filtro (como el `incluye`
 * de un lugar) y la dirección que puede faltar (sin local).
 *
 * ── Es una whitelist, y ahí está toda la seguridad de esto ────────────────
 * §5.2 del `CLAUDE.md`, y el recuadro del § 1.2 del inventario de los PRDs:
 *
 * > «`toPublic` por entidad, no genérico. La proyección es una **whitelist** y
 * > ahí está toda la seguridad de esto: un `pick` con la lista escrita a mano.
 * > Un `toPublic` genérico que proyecte "todo menos lo prohibido" invierte el
 * > default y el primer campo nuevo sale solo. **No hacerlo.**»
 *
 * Así que acá no hay un solo spread sobre el documento. Cada campo que sale está
 * escrito con su nombre, y el campo que mañana se agregue a `Emprendimiento` **no
 * sale** hasta que alguien venga a escribirlo acá. Ese es el default correcto.
 *
 * ── El campo que no sale nunca ────────────────────────────────────────────
 * `contactoDeQuienCargo` es el **segundo dato personal de un tercero** que el
 * proyecto guarda, después del `contacto` de una propuesta, y vive en el mismo
 * documento que los cuatro contactos **públicos** de el emprendimiento
 * (`instagram`, `whatsapp`, `web`, `mail`). Que convivan es exactamente la
 * condición donde una proyección por spread filtra un campo (§ 8 del PRD), y por
 * eso además de la whitelist hay un centinela. **Vive en
 * `tests/emprendimiento-publico.test.ts`, no en `tests/barrido-de-salidas-publicas.test.ts`**:
 * aquél recorre las rutas de una **actividad** (`RUTAS_CENTINELA`), que es otra
 * colección con otro fixture, y decirlo mal manda al que grepee «emprendimiento» en el
 * barrido canónico a concluir que no la cubre nadie. El fixture es
 * `tests/fixtures/centinelas-emprendimiento.ts` y el control negativo codificado es el
 * de B-212: se mete el spread y se exige que falle nombrando el campo.
 *
 * Tampoco salen `revision` (lleva el uid de quien revisó y el motivo del
 * descarte), `origen`, `estado`, `creadoEn` ni `publicadaAlgunaVez`: son el
 * ciclo de vida, no la ficha.
 *
 * ── Lo que se publica se publica **saneado** ──────────────────────────────
 * Los cuatro contactos terminan en un `href` de una página **indexada**, y las
 * URLs de las imágenes en un `src`. `firestore.rules` ya acota su forma, pero la
 * regla **no itera una lista** (B-842), así que las filas de `imagenes` llegan
 * sin validar fila por fila. Acá se pasa todo por los saneadores que el proyecto
 * ya tiene —`urlSegura`, `handleInstagram`— y lo que no pasa **se descarta**, que
 * es el criterio de `imagenesDeDetalle` y de `esSlugDeFicha`: nunca se emite algo
 * que no se pudo verificar.
 *
 * ── Puro, y por eso barrible ──────────────────────────────────────────────
 * Sin Firestore y sin navegador: lo importan el build (`contenidoDelSitio.ts`),
 * el endpoint del JSON, las dos páginas y los tests. La lectura —con su
 * `where('estado','==','publicado')`, que es la primera de las nueve cosas que se
 * rompen en silencio— vive en `contenidoDelSitio.ts`.
 */
import { urlSegura, handleInstagram } from '@/lib/enlaceSeguro';
import { geografiaNormalizada, piezasDeLugar } from '@/lib/geografia.mjs';
import { desSlug } from '@calendario';
import { imagenesDeFichaPublica } from '@/lib/imagenesDeFicha';
import { NOMBRE } from '@/lib/identidad';
import { normalize } from '@/lib/normalize';
import { slugify } from '@/lib/slugify';
import {
  RUTA_AGENDA,
  RUTA_GUIA,
  RUTA_EMPRENDIMIENTOS,
  rutaDeEmprendimiento,
  urlAbsoluta,
} from '@/lib/rutasPublicas';
import { NOMBRE_DE_LA_GUIA } from '@/lib/directorios';
import { opcionesPublicas, type OpcionPublica } from '@/lib/toPublic';
import {
  MAX_RUBROS_EMPRENDIMIENTO,
  MIN_WHATSAPP_EMPRENDIMIENTO,
  TOPE_WHATSAPP_EMPRENDIMIENTO,
  type Emprendimiento,
} from '@/types/emprendimiento';
import type { ValorOpcion } from '@/types/actividad';

/**
 * Una imagen de la ficha, **sin `storagePath`**.
 *
 * Es el mismo recorte que `ImagenPublica` de `toPublic.ts` le hace a la galería
 * de una actividad y por el mismo motivo: `storagePath` es el handle interno del
 * objeto en Storage, y publicarlo le da a cualquiera la ruta exacta de un bucket
 * cuyo `list` está cerrado a propósito (trampa 13).
 *
 * `id` tampoco sale: es el identificador de la fila en el editor del panel, y la
 * página no lo necesita para nada — la imagen se pinta por su URL.
 */
export interface ImagenDeEmprendimientoPublico {
  /** Ya saneada con `urlSegura`: lo que no era `http(s)` no llegó hasta acá. */
  url: string;
  epigrafe: string;
  ancho: number | null;
  alto: number | null;
}

/**
 * Lo que de un emprendimiento sale al sitio. **Whitelist: si no está acá, no sale.**
 *
 * Los cuatro contactos son `null` cuando el emprendimiento no los cargó **o cuando lo
 * cargado no se pudo sanear**, y las dos cosas se leen igual desde la página:
 * «no hay por dónde». Distinguirlas obligaría a publicar el valor crudo para que
 * el consumidor lo juzgue, que es justo lo que esta capa existe para evitar.
 */
export interface EmprendimientoPublico {
  /** El segmento de la URL. Inmutable después de publicar — trampa 10. */
  slug: string;
  nombre: string;
  /** `''` cuando no hay: un `<input>` vacío y un `null` significan lo mismo acá. */
  descripcion: string;
  /** Slugs de `/opciones/rubro-emprendimiento`, ya filtrados. `[]` si no se cargó. */
  rubros: string[];
  /** «Otro», texto libre. `''` si no hay. */
  rubrosOtro: string;
  /** `''` cuando **no tiene local**: vende online. */
  direccion: string;
  /**
   * El horario de atención, texto libre — B-982. `''` cuando no se cargó.
   *
   * **Es público a propósito y sin flag**, a diferencia de la dirección de un
   * lugar: cuándo abre un emprendimiento es exactamente lo que el directorio existe
   * para contestar, y no identifica a nadie.
   */
  horarios: string;
  /**
   * El **mismo slug** de `/opciones/provincia` que usan las actividades — B-967.
   * Primer nivel de la cascada; sin él la ficha no aparece bajo ningún filtro.
   */
  provincia: string;
  /** El **mismo slug** de `/opciones/barrio` que usan las actividades (§ 2 del PRD). */
  barrio: string;
  /** El **mismo slug** de `/opciones/ciudad` — B-967. Era texto libre. */
  ciudad: string;
  /**
   * Público sin discusión (§ 8 del PRD): es la ubicación de un **local
   * comercial**, no de una persona, y la sede de una actividad ya la publica.
   */
  geo: { lat: number; lng: number } | null;
  imagenes: ImagenDeEmprendimientoPublico[];
  /** Handle sin `@`, saneado con `handleInstagram`. */
  instagram: string | null;
  /** Solo dígitos: de acá sale un `wa.me/<digitos>`. */
  whatsapp: string | null;
  /** Con esquema `http(s)`, saneada con `urlSegura`. */
  web: string | null;
  mail: string | null;
  /**
   * El índice de búsqueda del §6, normalizado al escribir.
   *
   * Sale por lo mismo que el de una actividad: el listado filtra **en memoria**
   * (§2.5) y necesita contra qué comparar. No publica nada nuevo — se deriva de
   * nombre, descripción, dirección y los tres de la geografía, los seis de esta misma
   * lista— y eso es lo que lo hace inocuo, no el hecho de estar normalizado.
   */
  searchText: string;
}

/** `8–15 dígitos`, el mismo rango que la regla y el schema. */
const whatsappPublicable = (valor: string | null): string | null => {
  const digitos = (valor ?? '').replace(/\D/g, '');
  return digitos.length >= MIN_WHATSAPP_EMPRENDIMIENTO && digitos.length <= TOPE_WHATSAPP_EMPRENDIMIENTO
    ? digitos
    : null;
};

/** Lo mínimo para poner un `mailto:` sin publicar un link roto. */
const mailPublicable = (valor: string | null): string | null => {
  const mail = (valor ?? '').trim();
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(mail) ? mail : null;
};

/**
 * Las imágenes que se pueden publicar, **con la portada primera**.
 *
 * `imagenesPublicables` y no un `urlSegura` escrito acá: es la misma pregunta que
 * el panel hace con `faltaElFlyer` y que la página de detalle hace con
 * `imagenesDeDetalle`, y tres respuestas escritas a mano se separan sin que nada
 * falle (la clase de B-88, y es literalmente lo que B-854 cerró).
 *
 * La portada se busca **después** de filtrar, por lo mismo que allá: una portada
 * con la URL rota no puede dejar la ficha sin imagen habiendo otras sanas.
 *
 * B-907 — **una sola implementación para las cuatro guías**
 * (`lib/imagenesDeFicha.ts`), que además de la URL acota el tipo de `epigrafe`,
 * `ancho` y `alto`: la regla no puede mirar adentro de cada fila.
 */
const imagenesDeEmprendimiento = (l: Emprendimiento): ImagenDeEmprendimientoPublico[] => imagenesDeFichaPublica(l.imagenes);

/**
 * **El índice de búsqueda de un emprendimiento, derivado de los campos que sí se
 * publican** — §6, y el hallazgo del `auditor-privacidad` al abrir el `create`
 * anónimo (2026-09-15).
 *
 * ── Por qué no se copia el del documento ──────────────────────────────────
 * Porque `searchText` **se publica** —viaja en `/emprendimientos.json` para que el
 * listado filtre en memoria (§2.5)— y en el documento es un campo que **escribe
 * el cliente**. Hasta el 2026-09-15 eso era inocuo: el único escritor era
 * `formAEmprendimiento` corriendo en el panel. Con el `create` anónimo abierto, los
 * dos mil caracteres que la regla acota —`is string && size() <= 2000`, que es
 * todo lo que una regla puede decir de una cadena derivada— los elige cualquiera
 * con un `curl`, y salen **verbatim** al JSON el día que un admin publique la
 * ficha.
 *
 * **Y es el único campo publicado que la bandeja no muestra:**
 * `emprendimientoAFormulario` no lo mapea, porque no es un campo del formulario. O
 * sea que el admin revisa nombre, dirección y descripción, aprieta publicar, y
 * sale un campo que nadie leyó — justo el agujero de «nada sale sin que un admin
 * lo mire», que es la frase sobre la que se apoya el diseño entero de estas tres
 * colecciones.
 *
 * Con la derivación acá, el campo del documento deja de ser publicable: lo que
 * sale se arma con los valores **ya proyectados**. `formAEmprendimiento` importa esta
 * misma función para escribir el documento, así que sigue habiendo **una sola**
 * derivación (la clase de B-88) y el buscador del panel y el del sitio dicen lo
 * mismo.
 *
 * La decisión ya estaba tomada para `/lugares` —`searchTextDeLugar` la tiene
 * escrita desde su tajada, prediciendo este día con todas las letras— y las
 * otras dos quedaron con la versión vieja. Esto las empareja.
 */
export const searchTextDeEmprendimiento = (c: {
  nombre: string;
  descripcion: string;
  rubros: readonly string[];
  rubrosOtro: string;
  direccion: string;
  barrio: string;
  ciudad: string;
  /**
   * B-967 — la provincia también se busca («emprendimientos en Córdoba»), y va
   * **requerida y no opcional**: con el `?`, los dos llamadores del schema se
   * quedaron sin pasarla y el índice del documento decía algo distinto del
   * publicado — la clase de B-88 que este mismo docblock dice evitar. Sin el `?`,
   * TypeScript los habría puesto en rojo el mismo día. Lo cobró el
   * `auditor-privacidad`.
   */
  provincia: string;
}): string =>
  normalize(
    [
      c.nombre,
      c.descripcion,
      c.rubrosOtro,
      c.direccion,
      /*
       * **Los slugs entran de las dos formas, y eso arregla un bug vivo** — B-967.
       *
       * `barrio` siempre fue un slug, así que el índice decía `villa-crespo` y
       * quien escribía «villa crespo» **no encontraba nada**: el guion no coincide
       * con el espacio y la búsqueda es un `includes` sobre el texto normalizado.
       * Con `ciudad` pasando a slug serían dos campos con el mismo problema.
       *
       * Se indexan las dos formas —el slug y su des-slug— en vez de resolver la
       * etiqueta, porque acá **no hay opciones a mano**: esta función la llaman la
       * proyección y `formAEmprendimiento`, y ninguna de las dos las tiene. Indexar de
       * más no produce falsos negativos; resolver mal, sí.
       */
      ...[c.barrio, c.ciudad, c.provincia, ...c.rubros].flatMap((slug) =>
        slug ? [slug, desSlug(slug)] : [],
      ),
    ].join(' '),
  ).trim();

/**
 * Los rubros que se pueden publicar: slugs de vocabulario, sin repetidos y hasta
 * el tope. **La regla no itera la lista** (B-842), así que un `curl` puede mandar
 * ocho strings arbitrarios: lo que no es un slug se descarta acá, que es el mismo
 * criterio que `slugsPublicables` de un lugar.
 */
const rubrosPublicables = (valores: readonly unknown[] | undefined): string[] =>
  [
    ...new Set(
      (valores ?? []).filter(
        (v): v is string => typeof v === 'string' && v.length > 0 && slugify(v) === v,
      ),
    ),
  ].slice(0, MAX_RUBROS_EMPRENDIMIENTO);

/**
 * Documento → ficha pública. **Campo por campo, sin un solo spread.**
 *
 * No recibe el id del documento y eso es deliberado: la ficha se direcciona por
 * `slug` (trampa 10) y el id de Firestore no tiene ningún consumidor público.
 * `toPublic` sí lo lleva porque el `events.json` lo usa como clave de los
 * favoritos del navegador; acá no hay nada equivalente.
 */
export const emprendimientoPublico = (l: Emprendimiento): EmprendimientoPublico => ({
  slug: l.slug,
  nombre: l.nombre,
  descripcion: l.descripcion ?? '',
  rubros: rubrosPublicables(l.rubros),
  rubrosOtro: l.rubrosOtro ?? '',
  direccion: l.direccion ?? '',
  // Sin local, `direccion` es `null` y arrastra al horario: no se publica el
  // horario de un local que no existe.
  horarios: l.direccion ? (l.horarios ?? '') : '',
  /*
   * B-967 — **se deriva, no se copia**, igual que en `toPublic` (D-710): una
   * ficha anterior guarda la ciudad como se tipeó y sin provincia, y copiarla
   * verbatim publicaría un valor que no matchea ningún chip. `ALIAS_DE_CABA`
   * colapsa «Ciudad de Buenos Aires» a `caba` en vez de crear una segunda.
   */
  ...geografiaNormalizada(l),
  // Sin local no hay punto en el mapa, aunque el documento traiga uno colgado.
  geo: l.direccion && l.geo ? { lat: l.geo.lat, lng: l.geo.lng } : null,
  imagenes: imagenesDeEmprendimiento(l),
  instagram: handleInstagram(l.instagram),
  whatsapp: whatsappPublicable(l.whatsapp),
  web: urlSegura(l.web),
  mail: mailPublicable(l.mail),
  /*
   * ⚠️ **Derivado y NO copiado del documento** — ver `searchTextDeEmprendimiento`.
   * `l.searchText` es un campo que escribe el cliente, y desde el 2026-09-15 ese
   * cliente puede ser un anónimo.
   */
  searchText: searchTextDeEmprendimiento({
    nombre: l.nombre,
    descripcion: l.descripcion ?? '',
    rubros: rubrosPublicables(l.rubros),
    rubrosOtro: l.rubrosOtro ?? '',
    direccion: l.direccion ?? '',
    ...geografiaNormalizada(l),
  }),
});

/**
 * La `meta description` de la ficha de un emprendimiento.
 *
 * ── Por qué vive acá y no en la plantilla ────────────────────────────────
 * Lo pidió el `auditor-privacidad`, y el argumento es el de `descripcionDelMes`
 * (salida 8): una frase armada interpolando campos **dentro de un `.astro`** es
 * un productor de texto público que vitest no puede importar, así que no se
 * puede barrer. Hoy los cuatro campos que usa son públicos y no filtra nada; lo
 * que cambia es qué pasa mañana, cuando alguien sume un campo al view-model y
 * esta línea lo publique normalizado en el `<head>` sin que nada se ponga rojo.
 *
 * Acá es puro, y `tests/emprendimiento-publico.test.ts` la pasa por el mismo barrido de
 * centinelas que la proyección. La plantilla vuelve a «solo acomodar» (D-140).
 *
 * La descripción cargada gana cuando existe: la escribió quien conoce la
 * emprendimiento. El respaldo es la ficha mínima —qué es, dónde queda— y no una frase
 * de relleno: una `meta description` vacía la inventa Google con el primer
 * párrafo que encuentre.
 */
export const descripcionDeEmprendimiento = (f: FichaDeEmprendimiento): string =>
  f.descripcion ||
  `${f.nombre}: ${f.rubros.length ? `${f.rubros.join(', ').toLowerCase()}, ` : ''}emprendimiento literario de ` +
    `${[f.barrio, f.ciudad].filter(Boolean).join(', ')}.${f.direccion ? ` ${f.direccion}.` : ''}`;

/**
 * La `meta description` del listado.
 *
 * Vive al lado de la anterior por lo mismo, aunque ésta **no interpole ningún
 * campo de ninguna ficha**: son las dos frases de la misma salida, y separarlas
 * dejaría la mitad barrida y la mitad no — que es cómo se pierde de vista cuál de
 * las dos toca un dato.
 *
 * El número sí sale de los datos, y es lo único: cuántas emprendimientos hay no es de
 * nadie.
 */
export const descripcionDelDirectorio = (cuantas: number): string =>
  cuantas === 0
    ? 'Emprendimientos literarios: señaladores, ilustración, encuadernación y más cosas para lectores.'
    : `${cuantas} ${cuantas === 1 ? 'emprendimiento literario' : 'emprendimientos literarios'}: ` +
      'qué hacen, de dónde son y cómo comprarles.';

// ─────────────────────────────────────────────────────────────────
// El índice: `/emprendimientos.json`
// ─────────────────────────────────────────────────────────────────

/**
 * El artefacto que baja el listado — § 4 del PRD.
 *
 * **Propio y no adentro de `events.json`**, y el PRD lo argumenta: aquél lo baja
 * **toda** persona que abre la agenda, y sumarle un catálogo que el 90% no va a
 * mirar le cobra el peso a la mayoría. Es la misma lógica con la que el panel se
 * corta del bundle público (§9).
 *
 * `filtros` viaja adentro por lo mismo que las opciones viajan en el
 * `events.json` (§4.4): los chips se arman recorriéndolo, así que una etiqueta
 * renombrada aparece sola y nada queda hardcodeado en el island.
 */
export interface IndiceDeEmprendimientos {
  generadoEn: string;
  version: string;
  /** Solo los valores **con algún emprendimiento publicado detrás**: un chip vacío es ruido. */
  filtros: Record<EjeDeEmprendimiento, OpcionPublica[]>;
  emprendimientos: EmprendimientoPublico[];
}

/**
 * Los ejes de filtro de la guía, en el orden de la pantalla — B-970.
 *
 * Hasta acá el único era `barrio`, con la lista suelta en una clave `barrios`.
 * Eso dejaba **inencontrable por dónde queda a toda emprendimiento fuera de CABA**: la
 * cascada del formulario ya permitía cargar una en Rosario desde B-967, y
 * después no había ningún filtro que la trajera. El catálogo aceptaba fichas que
 * el buscador no sabía buscar.
 *
 * Son los dos niveles, en el mismo orden que el riel del listado de actividades:
 * `provincia` primero, y de lo que se elija ahí depende si abajo se ofrece
 * `barrio` (CABA) o `ciudad` (las otras 23). La regla es una sola y vive en
 * `muestraEjeDeGeografia` (`geografia.mjs`) — acá no se reescribe.
 *
 * La forma (`filtros: Record<eje, …>`) es la misma que la de la guía de lugares,
 * y ese es el punto: las dos guías se filtran igual, así que la próxima que
 * aparezca no tiene que elegir entre dos formas.
 */
export const EJES_DE_EMPRENDIMIENTO = ['provincia', 'barrio', 'ciudad', 'rubro-emprendimiento'] as const;
export type EjeDeEmprendimiento = (typeof EJES_DE_EMPRENDIMIENTO)[number];

/** De qué campo de la ficha sale cada eje. Un solo lugar: de él salen el recorte y los chips. */
const VALORES_DEL_EJE: Record<EjeDeEmprendimiento, (l: EmprendimientoPublico) => string[]> = {
  provincia: (l) => (l.provincia ? [l.provincia] : []),
  barrio: (l) => (l.barrio ? [l.barrio] : []),
  ciudad: (l) => (l.ciudad ? [l.ciudad] : []),
  // El eje se llama como el vocabulario de `/opciones/`, como `tipo-biblioteca`.
  'rubro-emprendimiento': (l) => l.rubros,
};

/**
 * Arma el índice.
 *
 * Los vocabularios se recortan a los valores que alguna ficha usa —y no la
 * taxonomía entera— porque `/opciones/*` la comparten las actividades: sin el
 * recorte, el filtro ofrecería cuarenta barrios de los que treinta y cinco no
 * tienen ningún emprendimiento, y cada uno de esos chips es una promesa de cero
 * resultados. Es el mismo criterio con el que un hub sin nada vigente no entra al
 * sitemap (B-108).
 *
 * El orden lo decide la taxonomía (`opcionesPublicas` respeta el de `/opciones`),
 * no este módulo: es el mismo orden que el desplegable del panel.
 */
export const construirIndiceDeEmprendimientos = ({
  emprendimientos,
  vocabularios,
  version,
  generadoEn,
}: {
  emprendimientos: readonly EmprendimientoPublico[];
  vocabularios: Partial<Record<EjeDeEmprendimiento, readonly ValorOpcion[]>>;
  version: string;
  generadoEn: string;
}): IndiceDeEmprendimientos => {
  const filtros = Object.fromEntries(
    EJES_DE_EMPRENDIMIENTO.map((eje) => {
      const usados = new Set(emprendimientos.flatMap((l) => VALORES_DEL_EJE[eje](l)));
      return [
        eje,
        opcionesPublicas([...(vocabularios[eje] ?? [])]).filter((v) => usados.has(v.slug)),
      ];
    }),
  ) as Record<EjeDeEmprendimiento, OpcionPublica[]>;

  return {
    generadoEn,
    version,
    filtros,
    emprendimientos: [...emprendimientos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
};

// ─────────────────────────────────────────────────────────────────
// La ficha: `/guia/emprendimientos/{slug}`
// ─────────────────────────────────────────────────────────────────

/**
 * Todo lo que la página de un emprendimiento necesita, y **nada más** — el
 * view-model de D-140.
 *
 * La plantilla `.astro` no ve el documento ni la proyección cruda: recibe esto,
 * con los `href` ya armados. Es la misma frontera que `DetallePublico` le pone a
 * `actividad/[slug].astro`, y lo que hace que la salida sea barrible desde un
 * test (un `.astro` no se importa desde vitest).
 */
export interface FichaDeEmprendimiento {
  slug: string;
  nombre: string;
  descripcion: string;
  /**
   * Las etiquetas de los rubros ya resueltas —la página no ve la taxonomía— y, al
   * final, el «Otro» tal como se escribió.
   */
  rubros: string[];
  /** `''` sin local. */
  direccion: string;
  /** B-982 — texto libre, `''` si no se cargó. No entra al JSON-LD: ver `TOPE_HORARIOS_EMPRENDIMIENTO`. */
  horarios: string;
  /** La etiqueta del barrio ya resuelta: la página no ve la taxonomía. */
  barrio: string;
  /**
   * A dónde lleva el barrio, o `null`.
   *
   * **Solo si el hub existe de verdad.** `/barrio/{slug}` lo emite el build para
   * los barrios que tienen alguna actividad (`hubsPublicos.ts`), así que linkear
   * a ciegas publicaría un 404 en cada ficha de un barrio sin actividades — que
   * son justo los que este directorio va a estrenar. Lo decide quien arma la
   * ficha, que es el único que sabe qué hubs se emitieron.
   */
  rutaDelBarrio: string | null;
  ciudad: string;
  /** B-967 — la etiqueta de la ciudad, y a dónde lleva si su hub existe. */
  rutaDeLaCiudad: string | null;
  /** B-967 — la etiqueta de la provincia. **No se enlaza**: no hay hub de provincia. */
  provincia: string;
  /**
   * **El renglón de lugar, en piezas y con la regla de CABA aplicada** — B-967.
   *
   * Es la misma forma que `DetallePublico.donde` (B-951) y sale de la misma
   * `piezasDeLugar`: adentro de CABA se dice el barrio y nada más —«Villa Crespo
   * · CABA» era decir la ciudad dos veces— y afuera la ciudad y la provincia.
   *
   * Los campos sueltos de arriba **siguen** porque tienen otros consumidores: la
   * `meta description` y el `PostalAddress` del JSON-LD, que no quieren un
   * renglón sino cada dato por su nombre.
   */
  zona: PiezaDeZona[];
  geo: { lat: number; lng: number } | null;
  imagenes: ImagenDeEmprendimientoPublico[];
  /** Los cuatro contactos, ya como destino. `null` es «no hay por dónde». */
  enlaces: {
    instagram: string | null;
    whatsapp: string | null;
    web: string | null;
    mail: string | null;
  };
  /** La ruta relativa, en la forma que contesta 200 (B-330). */
  ruta: string;
  /** La absoluta: el `url` del JSON-LD. La canónica y el OG los pone `Base.astro`. */
  url: string;
}

/**
 * Proyección → ficha. Acá se arman los `href` y se resuelve la etiqueta del
 * barrio; **no se agrega ningún campo del documento** que la proyección no haya
 * dejado pasar, que es lo que mantiene la whitelist en un solo lugar.
 */
/** Una pieza del renglón de lugar. `href` es `null` cuando ese hub no existe. */
export interface PiezaDeZona {
  texto: string;
  href: string | null;
}

export const fichaDeEmprendimiento = (
  l: EmprendimientoPublico,
  {
    etiquetaDeBarrio,
    rutaDelBarrio = null,
    etiquetaDeCiudad,
    rutaDeLaCiudad = null,
    etiquetaDeProvincia,
    etiquetasDeRubros = {},
  }: {
    etiquetaDeBarrio?: string;
    rutaDelBarrio?: string | null;
    etiquetaDeCiudad?: string;
    rutaDeLaCiudad?: string | null;
    etiquetaDeProvincia?: string;
    etiquetasDeRubros?: Readonly<Record<string, string>>;
  } = {},
): FichaDeEmprendimiento => ({
  slug: l.slug,
  nombre: l.nombre,
  descripcion: l.descripcion,
  rubros: [
    ...l.rubros.map((r) => etiquetasDeRubros[r] ?? r),
    ...(l.rubrosOtro ? [l.rubrosOtro] : []),
  ],
  direccion: l.direccion,
  horarios: l.horarios,
  barrio: etiquetaDeBarrio ?? l.barrio,
  rutaDelBarrio,
  // B-967 — las dos resueltas, con el mismo patrón que el barrio ya tenía.
  ciudad: etiquetaDeCiudad ?? l.ciudad,
  rutaDeLaCiudad,
  provincia: etiquetaDeProvincia ?? l.provincia,
  zona: piezasDeLugar(l).map(({ campo, slug }) => ({
    texto:
      campo === 'barrio'
        ? (etiquetaDeBarrio ?? slug)
        : campo === 'ciudad'
          ? (etiquetaDeCiudad ?? slug)
          : (etiquetaDeProvincia ?? slug),
    href: campo === 'barrio' ? rutaDelBarrio : campo === 'ciudad' ? rutaDeLaCiudad : null,
  })),
  geo: l.geo,
  imagenes: l.imagenes,
  enlaces: {
    instagram: l.instagram ? `https://instagram.com/${l.instagram}` : null,
    whatsapp: l.whatsapp ? `https://wa.me/${l.whatsapp}` : null,
    web: l.web,
    mail: l.mail ? `mailto:${l.mail}` : null,
  },
  ruta: rutaDeEmprendimiento(l.slug),
  url: urlAbsoluta(rutaDeEmprendimiento(l.slug)),
});

/**
 * `BookStore` — § 4 del PRD, y es donde está el SEO de este directorio.
 *
 * Una ficha sin marcado estructurado es una página más; con `BookStore` —subtipo
 * de `LocalBusiness`— entra al panel local de Google. Es lo que `detallePublico.ts`
 * ya hace con `Event`, con otro tipo.
 *
 * **Sin `openingHours`, y es una decisión del PRD**: no se piden horarios (§ 7),
 * y un `openingHours` inventado es peor que ninguno — Google lo muestra como un
 * hecho y quien va se encuentra el local cerrado.
 *
 * `sameAs` lleva solo los perfiles que existen, `image` solo las imágenes que
 * sobrevivieron al saneo y `geo` solo si está: una clave con `null` adentro es un
 * dato mal declarado, y el validador de Google lo trata como error en vez de como
 * ausencia.
 */
export const datosEstructuradosDeEmprendimiento = (f: FichaDeEmprendimiento): Record<string, unknown> => {
  const sameAs = [f.enlaces.instagram, f.enlaces.web].filter((u): u is string => u !== null);
  return {
    '@context': 'https://schema.org',
    // Con local, un comercio con dirección; sin local, una organización. `BookStore`
    // (el de las librerías) sería falso: no vende libros.
    '@type': f.direccion ? 'Store' : 'Organization',
    name: f.nombre,
    url: f.url,
    ...(f.descripcion ? { description: f.descripcion } : {}),
    address: {
      '@type': 'PostalAddress',
      ...(f.direccion ? { streetAddress: f.direccion } : {}),
      addressLocality: f.ciudad,
      // B-967 — la provincia, que es lo que distingue dos ciudades homónimas.
      // Se omite vacía: Google tolera que no esté, no que esté en blanco.
      ...(f.provincia ? { addressRegion: f.provincia } : {}),
      addressCountry: 'AR',
    },
    ...(f.geo
      ? { geo: { '@type': 'GeoCoordinates', latitude: f.geo.lat, longitude: f.geo.lng } }
      : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(f.imagenes.length > 0 ? { image: f.imagenes.map((i) => i.url) } : {}),
  };
};

/**
 * Las migas de la ficha: agenda → Guía → Emprendimientos → este emprendimiento.
 *
 * Misma forma que `migasDeDetalle`, con la diferencia de que acá los tres
 * ancestros **existen siempre** —no hay el condicional del hub de tipo—, así que
 * las posiciones son fijas.
 */
export const migasDeEmprendimiento = (f: FichaDeEmprendimiento): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: NOMBRE, item: urlAbsoluta(RUTA_AGENDA) },
    { '@type': 'ListItem', position: 2, name: NOMBRE_DE_LA_GUIA, item: urlAbsoluta(RUTA_GUIA) },
    { '@type': 'ListItem', position: 3, name: 'Emprendimientos', item: urlAbsoluta(RUTA_EMPRENDIMIENTOS) },
    { '@type': 'ListItem', position: 4, name: f.nombre, item: f.url },
  ],
});

/**
 * `CollectionPage` + `ItemList` para el listado, con la misma forma que
 * `coleccionSchema` le da a la home y a los hubs (§5.5 del diseño).
 *
 * No se reusa aquella función porque arma los `item` con `urlDeDetalle`, que es
 * la ruta de una **actividad**: pasarle emprendimientos publicaría `/actividad/{slug}`
 * para cada una, o sea un `ItemList` de URLs que dan 404. Es la misma razón por
 * la que la proyección no se generaliza.
 *
 * `null` con la lista vacía, igual que allá: un `ItemList` sin elementos no
 * ayuda a entender la página.
 */
export const coleccionDeEmprendimientos = (
  // Solo lo que el `ItemList` publica, como `coleccionDeSuscripciones`: el
  // listado le pasa sus fichas, que no son la proyección entera (B-2198).
  emprendimientos: readonly Pick<EmprendimientoPublico, 'slug' | 'nombre'>[],
): Record<string, unknown> | null => {
  if (emprendimientos.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Emprendimientos',
    url: urlAbsoluta(RUTA_EMPRENDIMIENTOS),
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: emprendimientos.map((l, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: urlAbsoluta(rutaDeEmprendimiento(l.slug)),
        name: l.nombre,
      })),
    },
  };
};
