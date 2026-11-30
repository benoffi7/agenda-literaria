/**
 * **La proyección pública de un emprendimiento** — B-901, § 4 y § 8 del PRD 2.
 *
 * Tres cosas, y la primera es la que importa:
 *
 * 1. **El barrido de centinelas**, en las dos direcciones y con el control
 *    negativo codificado (la forma de B-212): ninguno de más —sería una fuga— y
 *    ninguno de menos —o se rompió la proyección, o la excepción sobra—. Y la
 *    fuga que este barrido existe para atrapar tiene nombre:
 *    `contactoDeQuienCargo`, el segundo dato personal de un tercero que guarda el
 *    proyecto, viviendo en el mismo documento que los cuatro contactos que sí son
 *    públicos.
 * 2. **La cobertura del fixture** contra `src/types/emprendimiento.ts`: un campo nuevo
 *    del modelo que no tenga centinela ni declaración deja esto en rojo, así que
 *    no puede entrar al barrido con un valor inocente.
 * 3. El saneo, el índice, la ficha y el JSON-LD.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  coleccionDeEmprendimientos,
  construirIndiceDeEmprendimientos,
  datosEstructuradosDeEmprendimiento,
  descripcionDeEmprendimiento,
  descripcionDelDirectorio,
  fichaDeEmprendimiento,
  emprendimientoPublico,
  migasDeEmprendimiento,
} from '@/lib/emprendimientoPublico';
import {
  CENTINELA_EMPRENDIMIENTO,
  RUTAS_EMPRENDIMIENTO,
  VALORES_NO_TEXTO_EMPRENDIMIENTO,
  emprendimientoCentinela,
  type RutaDeEmprendimiento,
} from './fixtures/centinelas-emprendimiento';
import {
  PERMITIDO_EN_LA_PROYECCION_DE_EMPRENDIMIENTOS as PERMITIDO_EN_LA_PROYECCION,
  PERMITIDO_EN_LA_FICHA_DE_EMPRENDIMIENTOS as PERMITIDO_EN_LA_FICHA,
  PERMITIDO_EN_EL_MARCADO_DE_EMPRENDIMIENTOS as PERMITIDO_EN_EL_MARCADO,
  type Excepcion as ExcepcionDeLaGuia,
} from './fixtures/canastas-de-la-guia';
import { NOMBRE } from '@/lib/identidad';
import type { Emprendimiento } from '@/types/emprendimiento';

const raiz = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

// ───────────────────────────────────────────────────────────────────────────
// Lo que SÍ sale, agrupado y con su motivo.
// La lista **es** el chequeo: una entrada sin justificación es una fuga
// aprobada por cansancio.
// ───────────────────────────────────────────────────────────────────────────

type Excepcion = ExcepcionDeLaGuia<RutaDeEmprendimiento>;

/*
 * Las listas viven en `tests/fixtures/canastas-de-la-guia.ts` desde B-1812: el
 * barrido de salidas públicas las compara con la canasta del gate del build, y
 * para eso tienen que poder importarse. El criterio sigue siendo el mismo y se
 * sigue escribiendo a mano, allá.
 */

/**
 * El barrido, en las dos direcciones.
 *
 * Vive acá y no en `tests/fixtures/barrido.ts` porque aquél recorre las rutas de
 * una **actividad** (`RUTAS_CENTINELA`), que es otra colección con otro fixture.
 * Lo que se copia es la mecánica —ocho líneas—; lo que no se copia es el
 * criterio, que es la lista de arriba y se escribe a mano.
 */
const barrerEmprendimiento = (salida: string, texto: string, grupos: readonly Excepcion[]): void => {
  const permitido = new Set(grupos.flatMap((g) => g.centinelas));
  const fugas: string[] = [];
  const faltantes: string[] = [];

  for (const ruta of RUTAS_EMPRENDIMIENTO) {
    const presente = texto.includes(CENTINELA_EMPRENDIMIENTO[ruta]);
    if (presente && !permitido.has(ruta)) fugas.push(`${ruta} → ${CENTINELA_EMPRENDIMIENTO[ruta]}`);
    if (!presente && permitido.has(ruta)) faltantes.push(`${ruta} → ${CENTINELA_EMPRENDIMIENTO[ruta]}`);
  }

  expect(
    fugas,
    `FUGA DE PRIVACIDAD en «${salida}»: se publicó contenido que el § 8 del PRD no permite. ` +
      `Centinelas que sobrevivieron sin estar en la lista de excepciones: ${fugas.join(' | ') || '(ninguno)'}`,
  ).toEqual([]);

  expect(
    faltantes,
    `«${salida}» dejó de publicar contenido que la lista de excepciones dice que sale. ` +
      `O se rompió la proyección, o la excepción sobra: ${faltantes.join(' | ') || '(ninguno)'}`,
  ).toEqual([]);
};

describe('barrido de la proyección de un emprendimiento (§5.2, whitelist)', () => {
  it('sobreviven exactamente los centinelas permitidos', () => {
    barrerEmprendimiento(
      'emprendimientoPublico',
      JSON.stringify(emprendimientoPublico(emprendimientoCentinela())),
      PERMITIDO_EN_LA_PROYECCION,
    );
  });

  it('y el `contactoDeQuienCargo` no está, dicho por su nombre', () => {
    /*
     * El barrido de arriba ya lo cubre, y este caso existe igual: es **el** campo
     * por el que esta colección necesita una whitelist, y un aserto que lo nombre
     * es lo que hace que un rojo se lea sin tener que reconstruir el razonamiento.
     *
     * MUTACIÓN PROBADA: agregar `contactoDeQuienCargo: l.contactoDeQuienCargo` a
     * `emprendimientoPublico` pone en rojo este caso **y** el barrido de arriba,
     * nombrando el centinela.
     */
    const salida = JSON.stringify(emprendimientoPublico(emprendimientoCentinela()));
    expect(salida).not.toContain(CENTINELA_EMPRENDIMIENTO['contactoDeQuienCargo.valor']);
    expect(salida).not.toContain('contactoDeQuienCargo');
  });

  it('tampoco la revisión ni el handle interno de Storage', () => {
    /*
     * `revision.porUid` es un uid, `revision.motivo` es por qué un admin descartó
     * una ficha —texto interno sobre un tercero— y `storagePath` es la ruta exacta
     * de un objeto en un bucket cuyo `list` está cerrado a propósito (trampa 13).
     *
     * MUTACIÓN PROBADA: dejar pasar `storagePath` en `imagenesDeEmprendimiento` pone en
     * rojo este caso y el barrido.
     */
    const salida = JSON.stringify(emprendimientoPublico(emprendimientoCentinela()));
    expect(salida).not.toContain(CENTINELA_EMPRENDIMIENTO['revision.porUid']);
    expect(salida).not.toContain(CENTINELA_EMPRENDIMIENTO['revision.motivo']);
    expect(salida).not.toContain(CENTINELA_EMPRENDIMIENTO['imagenes.storagePath']);
  });

  it('CONTROL NEGATIVO: con un spread, el barrido falla nombrando el campo', () => {
    /*
     * **La forma de B-212**, y acá no es opcional: sin este caso, el barrido de
     * arriba podría estar verde porque la mecánica no mira nada (un fixture mal
     * armado, una lista de rutas vacía) y nadie se enteraría.
     *
     * Lo que se simula es exactamente el error que el § 1.2 del inventario
     * prohíbe: proyectar con un spread en vez de con la whitelist. La salida
     * resultante lleva el contacto interno, y el barrido tiene que decirlo **por
     * su nombre**.
     */
    const conSpread = { ...emprendimientoCentinela(), ...emprendimientoPublico(emprendimientoCentinela()) };
    let fallo: unknown = null;
    try {
      barrerEmprendimiento('proyección con spread', JSON.stringify(conSpread), PERMITIDO_EN_LA_PROYECCION);
    } catch (e) {
      fallo = e;
    }
    expect(fallo, 'el barrido no detectó la fuga: entonces no verifica nada').not.toBeNull();
    expect(String(fallo)).toContain('contactoDeQuienCargo.valor');
    expect(String(fallo)).toContain('FUGA DE PRIVACIDAD');
  });

  it('CONTROL NEGATIVO: dejar de publicar algo permitido también falla, y no como fuga', () => {
    // La otra dirección. Sin ella, el barrido pasaría con una proyección vacía.
    const sinDireccion = { ...emprendimientoPublico(emprendimientoCentinela()), direccion: '' };
    let fallo: unknown = null;
    try {
      barrerEmprendimiento('proyección recortada', JSON.stringify(sinDireccion), PERMITIDO_EN_LA_PROYECCION);
    } catch (e) {
      fallo = e;
    }
    expect(fallo).not.toBeNull();
    expect(String(fallo)).toContain('dejó de publicar');
    expect(String(fallo)).toContain('direccion');
  });
});

describe('el fixture de centinelas no puede envejecer', () => {
  /**
   * Cada campo de `Emprendimiento` tiene que estar cubierto: o lleva centinela, o está
   * declarado en `VALORES_NO_TEXTO_EMPRENDIMIENTO` con el motivo.
   *
   * Se lee el **fuente** de `src/types/emprendimiento.ts` y no las claves del objeto,
   * por lo mismo que el barrido de la actividad: un campo opcional que el fixture
   * no setea no aparecería en `Object.keys`, que es justo el campo que se olvida.
   *
   * MUTACIÓN PROBADA: agregar `horarios: string | null;` a la interfaz `Emprendimiento`
   * deja este caso en rojo nombrando el campo.
   */
  it('cubre todos los campos de `Emprendimiento`', () => {
    const src = readFileSync(raiz('src/types/emprendimiento.ts'), 'utf8');
    const bloque = /export interface Emprendimiento \{\n([\s\S]*?)\n\}/.exec(src);
    expect(bloque, 'no se encontró `export interface Emprendimiento`').not.toBeNull();

    const campos = [...bloque![1]!.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]!);
    expect(campos.length, 'no se leyó ningún campo de la interfaz').toBeGreaterThan(10);

    const conCentinela = new Set(RUTAS_EMPRENDIMIENTO.map((r) => r.split('.')[0]!));
    const declarados = new Set(Object.keys(VALORES_NO_TEXTO_EMPRENDIMIENTO).map((k) => k.split('.')[0]!));

    const sinCubrir = campos.filter((c) => !conCentinela.has(c) && !declarados.has(c));
    expect(
      sinCubrir,
      'campos de `Emprendimiento` sin centinela ni declaración: el barrido no los mira, así que ' +
        `pueden publicarse sin que nada se ponga rojo: ${sinCubrir.join(', ')}`,
    ).toEqual([]);
  });

  it('ningún centinela es subcadena de otro: el barrido sería ambiguo', () => {
    const valores = RUTAS_EMPRENDIMIENTO.map((r) => CENTINELA_EMPRENDIMIENTO[r]);
    for (const a of valores) {
      const contenidos = valores.filter((b) => b !== a && b.includes(a));
      expect(contenidos, `«${a}» está adentro de otro centinela`).toEqual([]);
    }
  });
});

describe('lo que se publica sale saneado, no crudo', () => {
  const con = (over: Partial<Emprendimiento>): Emprendimiento => ({ ...emprendimientoCentinela(), ...over });

  it('una web que no es `http(s)` no sale, ni siquiera como texto', () => {
    /*
     * La regla ya exige `^https?://.*`, pero la regla **no itera listas** y el
     * documento pudo entrar antes de que existiera. Acá el default es descartar.
     *
     * MUTACIÓN PROBADA: cambiar `web: urlSegura(l.web)` por `web: l.web` deja
     * este caso en rojo con el `javascript:`.
     */
    expect(emprendimientoPublico(con({ web: 'javascript:alert(1)' })).web).toBeNull();
    expect(emprendimientoPublico(con({ web: 'data:text/html,hola' })).web).toBeNull();
    // Sin esquema se asume `https://`, que es lo que `urlSegura` ya decide para
    // los demás campos de texto libre: quien carga escribe «casabrandon.com».
    expect(emprendimientoPublico(con({ web: 'casabrandon.com' })).web).toBe('https://casabrandon.com/');
  });

  it('un Instagram con una barra adentro no sale: mandaría a otra cuenta', () => {
    expect(emprendimientoPublico(con({ instagram: 'cuenta/otra' })).instagram).toBeNull();
    expect(emprendimientoPublico(con({ instagram: '@casabrandon' })).instagram).toBe('casabrandon');
  });

  it('un WhatsApp que no son 8–15 dígitos no sale: de ahí sale un `wa.me`', () => {
    expect(emprendimientoPublico(con({ whatsapp: '123' })).whatsapp).toBeNull();
    expect(emprendimientoPublico(con({ whatsapp: '+54 9 11 8765-4321' })).whatsapp).toBe('5491187654321');
  });

  it('un mail que no parece un mail no sale: sería un `mailto:` roto', () => {
    expect(emprendimientoPublico(con({ mail: 'escribinos por instagram' })).mail).toBeNull();
  });

  it('una imagen con URL inválida se descarta y la portada pasa a ser la siguiente', () => {
    /*
     * El criterio de `imagenesDeDetalle` (B-854): el índice de la portada se busca
     * **después** de filtrar, para que una portada rota no deje la ficha sin
     * imagen habiendo otras sanas.
     *
     * MUTACIÓN PROBADA: buscar la portada antes de filtrar deja este caso en rojo
     * con la lista vacía.
     */
    const base = emprendimientoCentinela().imagenes[0]!;
    const publica = emprendimientoPublico(
      con({
        imagenes: [
          { ...base, id: 'img_rota', url: 'javascript:alert(1)', portada: true },
          { ...base, id: 'img_sana', url: 'https://ok.example/sana.jpg', portada: false },
        ],
      }),
    );
    expect(publica.imagenes.map((i) => i.url)).toEqual(['https://ok.example/sana.jpg']);
  });

  it('la portada va primera, aunque esté última en el documento', () => {
    const base = emprendimientoCentinela().imagenes[0]!;
    const publica = emprendimientoPublico(
      con({
        imagenes: [
          { ...base, id: 'img_a', url: 'https://ok.example/a.jpg', portada: false },
          { ...base, id: 'img_b', url: 'https://ok.example/b.jpg', portada: true },
        ],
      }),
    );
    expect(publica.imagenes[0]!.url).toBe('https://ok.example/b.jpg');
  });
});

describe('el índice de `/emprendimientos.json`', () => {
  const publica = (over: Partial<Emprendimiento>) =>
    emprendimientoPublico({ ...emprendimientoCentinela(), ...over });

  it('ordena por nombre y no por el orden de la query', () => {
    const indice = construirIndiceDeEmprendimientos({
      emprendimientos: [
        publica({ nombre: 'Zeta', slug: 'zeta' }),
        publica({ nombre: 'Alfa', slug: 'alfa' }),
      ],
      vocabularios: {},
      version: '1.0.0',
      generadoEn: '2026-09-11T00:00:00.000Z',
    });
    expect(indice.emprendimientos.map((l) => l.nombre)).toEqual(['Alfa', 'Zeta']);
  });

  it('los chips son solo los barrios que algún emprendimiento usa', () => {
    /*
     * `/opciones/barrio` la comparten las actividades, así que la taxonomía tiene
     * barrios sin ningún emprendimiento. Ofrecerlos como chip es prometer cero
     * resultados — el mismo criterio con el que un hub vacío no entra al sitemap.
     *
     * MUTACIÓN PROBADA: sacar el `.filter((b) => usados.has(b.slug))` deja este
     * caso en rojo con «almagro» en la lista.
     */
    const indice = construirIndiceDeEmprendimientos({
      emprendimientos: [publica({ barrio: 'palermo' })],
      vocabularios: {
        barrio: [
          { slug: 'palermo', label: 'Palermo', orden: 1, fijo: true, usos: 3 },
          { slug: 'almagro', label: 'Almagro', orden: 2, fijo: true, usos: 9 },
        ],
      },
      version: '1.0.0',
      generadoEn: '2026-09-11T00:00:00.000Z',
    });
    expect(indice.filtros.barrio.map((b) => b.slug)).toEqual(['palermo']);
  });

  /**
   * **B-970 — el caso que motivó el cambio.**
   *
   * Hasta acá el índice tenía un solo eje, `barrio`, así que un emprendimiento de Mar
   * del Plata no aparecía bajo **ningún** filtro de dónde queda: la cascada del
   * formulario la dejaba cargar desde B-967 y el buscador después no sabía
   * traerla. El catálogo aceptaba fichas que no se podían encontrar.
   *
   * MUTACIÓN PROBADA: volver `EJES_DE_EMPRENDIMIENTO` a `['barrio']` deja este caso en
   * rojo, porque `filtros.provincia` y `filtros.ciudad` dejan de existir.
   */
  it('un emprendimiento fuera de CABA tiene chips de provincia y de ciudad', () => {
    const indice = construirIndiceDeEmprendimientos({
      emprendimientos: [
        publica({ slug: 'mdp', provincia: 'buenos-aires', ciudad: 'mar-del-plata', barrio: '' }),
      ],
      vocabularios: {
        provincia: [
          { slug: 'buenos-aires', label: 'Buenos Aires', orden: 2, fijo: true, usos: 1 },
          { slug: 'caba', label: 'CABA', orden: 1, fijo: true, usos: 9 },
        ],
        ciudad: [
          { slug: 'mar-del-plata', label: 'Mar del Plata', orden: 1, fijo: false, usos: 1 },
          { slug: 'rosario', label: 'Rosario', orden: 2, fijo: false, usos: 4 },
        ],
      },
      version: '1.0.0',
      generadoEn: '2026-09-11T00:00:00.000Z',
    });

    expect(indice.filtros.provincia.map((v) => v.slug)).toEqual(['buenos-aires']);
    expect(indice.filtros.ciudad.map((v) => v.slug)).toEqual(['mar-del-plata']);
    /*
     * Y el recorte sigue valiendo en el eje nuevo: `caba` y `rosario` están en la
     * taxonomía y no tienen ninguna ficha detrás, así que no salen como chip.
     */
    expect(indice.filtros.provincia).toHaveLength(1);
    expect(indice.filtros.barrio).toEqual([]);
  });

  /**
   * **Los chips salen angostados por `opcionesPublicas`, y nada más lo dice.**
   *
   * El constructor recibe `ValorOpcion[]` **crudos**, que llevan `usos`,
   * `aprobada`, `aprobadaPorReuso` y —lo que importa— `huellaCreador`, que el
   * §5.1 no publica. Lo único que los recorta a `{slug, label}` es esa llamada.
   *
   * El barrido del índice de acá al lado corre con `vocabularios: {}`, así que
   * `filtros` sale con los arrays vacíos y **no toca ni un valor de opción**: el
   * barrido de centinelas no puede ver esta regla. Lo encontró el
   * `auditor-privacidad`, y B-970 ensanchó justo esa superficie —de 1 eje a 3 en
   * `/emprendimientos.json` y de 3 a 5 en `/lugares.json`—.
   *
   * MUTACIÓN PROBADA: sacar el `opcionesPublicas(...)` del constructor deja este
   * caso en rojo con la huella adentro del JSON.
   */
  it('la huella de quien creó la opción no viaja en los chips', () => {
    const indice = construirIndiceDeEmprendimientos({
      emprendimientos: [publica({ provincia: 'buenos-aires', ciudad: 'mar-del-plata', barrio: '' })],
      vocabularios: {
        provincia: [
          {
            slug: 'buenos-aires',
            label: 'Buenos Aires',
            orden: 1,
            fijo: true,
            usos: 7,
            aprobada: false,
            huellaCreador: 'huella-que-no-sale',
          },
        ],
      },
      version: '1.0.0',
      generadoEn: '2026-09-11T00:00:00.000Z',
    });

    expect(JSON.stringify(indice)).not.toContain('huella-que-no-sale');
    expect(Object.keys(indice.filtros.provincia[0]!).sort()).toEqual(['label', 'slug']);
  });

  it('y el índice entero pasa el mismo barrido que la proyección', () => {
    // El JSON es lo que baja **todo el mundo**: si la proyección está limpia y el
    // índice la envuelve, el archivo tiene que estarlo también.
    const indice = construirIndiceDeEmprendimientos({
      emprendimientos: [emprendimientoPublico(emprendimientoCentinela())],
      vocabularios: {},
      version: '1.0.0',
      generadoEn: '2026-09-11T00:00:00.000Z',
    });
    barrerEmprendimiento('/emprendimientos.json', JSON.stringify(indice), PERMITIDO_EN_LA_PROYECCION);
  });
});

describe('la ficha y su marcado estructurado', () => {
  const ficha = () =>
    fichaDeEmprendimiento(emprendimientoPublico(emprendimientoCentinela()), {
      etiquetaDeBarrio: 'Villa Crespo',
      rutaDelBarrio: '/barrio/villa-crespo/',
    });

  it('los cuatro contactos llegan como destino, no como texto crudo', () => {
    const f = ficha();
    expect(f.enlaces.whatsapp).toBe('https://wa.me/5491187654321');
    expect(f.enlaces.instagram).toBe('https://instagram.com/CENTINELA.instagram');
    expect(f.enlaces.mail).toBe('mailto:centinela.mail@example.com');
    expect(f.enlaces.web).toBe(CENTINELA_EMPRENDIMIENTO.web);
  });

  it('la ruta y la URL salen de `rutasPublicas`, con la barra final de B-330', () => {
    const f = ficha();
    expect(f.ruta).toBe('/guia/emprendimientos/centinela-slug/');
    expect(f.url).toBe('https://agendaleh.ar/guia/emprendimientos/centinela-slug/');
  });

  it('el hub del barrio solo se linkea si quien armó la ficha dijo que existe', () => {
    /*
     * `/barrio/{slug}` lo emite el build para los barrios con alguna **actividad**,
     * y este directorio va a estrenar barrios que no tienen ninguna. Linkear a
     * ciegas publicaría un 404 en cada una de esas fichas.
     *
     * MUTACIÓN PROBADA: poner `rutaDeBarrio(l.barrio)` como default en
     * `fichaDeEmprendimiento` deja este caso en rojo.
     */
    const sinHub = fichaDeEmprendimiento(emprendimientoPublico(emprendimientoCentinela()));
    expect(sinHub.rutaDelBarrio).toBeNull();
    // Y sin etiqueta resuelta cae al slug, que es lo que el documento tiene.
    expect(sinHub.barrio).toBe('centinela-barrio');
  });

  it('la ficha pasa su propio barrido: el view-model no agrega campos del documento', () => {
    /*
     * **Lista propia y no la de la proyección**, y la diferencia es el chequeo:
     * la ficha **no lleva `searchText`** —es el índice que filtra el listado, y la
     * página de un emprendimiento no filtra nada— y eso es una decisión que este caso
     * fija. Con la lista de la proyección, el día que alguien meta el `searchText`
     * en el view-model esto seguiría verde.
     *
     * Se arma **sin resolver el barrio** a propósito: con la etiqueta puesta, el
     * centinela del slug desaparece por el motivo equivocado y el caso dejaría de
     * verificar que el barrio sale.
     */
    barrerEmprendimiento('FichaDeEmprendimiento', JSON.stringify(fichaDeEmprendimiento(emprendimientoPublico(emprendimientoCentinela()))), PERMITIDO_EN_LA_FICHA);
  });

  it('el JSON-LD es un `Store` con dirección y sin `openingHours` — B-2229: no vende libros', () => {
    /*
     * `openingHours` **no va** y es una decisión del § 4 del PRD: no se piden
     * horarios (§ 7), y un horario inventado es peor que ninguno — Google lo
     * muestra como un hecho y quien va se encuentra el local cerrado.
     */
    const ld = datosEstructuradosDeEmprendimiento(ficha()) as Record<string, unknown>;
    expect(ld['@type']).toBe('Store');
    expect(ld).not.toHaveProperty('openingHours');
    expect(ld.address).toMatchObject({
      '@type': 'PostalAddress',
      streetAddress: CENTINELA_EMPRENDIMIENTO.direccion,
      addressCountry: 'AR',
    });
    expect(ld.geo).toMatchObject({ '@type': 'GeoCoordinates', latitude: -34.6, longitude: -58.43 });
    expect(ld.url).toBe('https://agendaleh.ar/guia/emprendimientos/centinela-slug/');
  });

  it('sin geo y sin imágenes, las claves no salen en `null`', () => {
    /*
     * Una clave con `null` adentro es un dato mal declarado: el validador de
     * Google lo trata como error, no como ausencia.
     *
     * MUTACIÓN PROBADA: emitir `geo: null` incondicionalmente deja este caso en rojo.
     */
    const pelada = fichaDeEmprendimiento(
      emprendimientoPublico({ ...emprendimientoCentinela(), geo: null, imagenes: [] }),
    );
    const ld = datosEstructuradosDeEmprendimiento(pelada);
    expect(ld).not.toHaveProperty('geo');
    expect(ld).not.toHaveProperty('image');
  });

  it('y el marcado tampoco filtra nada, con su propia lista', () => {
    /*
     * La tercera lista, y es la más corta de las tres: el JSON-LD es lo que lee
     * **una máquina** y lo que Google puede mostrar fuera del sitio, así que lo
     * que entra ahí se decide aparte. No lleva el WhatsApp ni el mail —`sameAs`
     * es para perfiles, no para canales de contacto—, no lleva el barrio ni el
     * epígrafe de cada foto, y no lleva `searchText`.
     */
    const sinResolver = fichaDeEmprendimiento(emprendimientoPublico(emprendimientoCentinela()));
    const texto = JSON.stringify([
      datosEstructuradosDeEmprendimiento(sinResolver),
      migasDeEmprendimiento(sinResolver),
      coleccionDeEmprendimientos([emprendimientoPublico(emprendimientoCentinela())]),
    ]);
    barrerEmprendimiento('JSON-LD de el emprendimiento', texto, PERMITIDO_EN_EL_MARCADO);
  });

  it('las migas van de la agenda a la ficha, pasando por la Guía', () => {
    const migas = migasDeEmprendimiento(ficha()) as { itemListElement: { name: string }[] };
    expect(migas.itemListElement.map((m) => m.name)).toEqual([
      NOMBRE,
      'Espacios',
      'Emprendimientos',
      CENTINELA_EMPRENDIMIENTO.nombre,
    ]);
  });

  it('la colección vacía no emite un `ItemList` sin elementos', () => {
    expect(coleccionDeEmprendimientos([])).toBeNull();
  });
});

describe('las dos frases del `<head>`, que son texto público — salida 21', () => {
  /*
   * **Están acá y no adentro de los `.astro` porque una frase interpolada en una
   * plantilla no se puede barrer**: vitest no importa `.astro`, así que el
   * productor quedaría fuera de toda red. Lo pidió el `auditor-privacidad`, con
   * el precedente de `descripcionDelMes` (salida 8): «hoy sale el título y el
   * peor caso está a un carácter».
   */
  const ficha = () => fichaDeEmprendimiento(emprendimientoPublico(emprendimientoCentinela()));

  it('la de la ficha usa la descripción cargada cuando hay', () => {
    expect(descripcionDeEmprendimiento(ficha())).toBe(CENTINELA_EMPRENDIMIENTO.descripcion);
  });

  it('y sin descripción arma la ficha mínima: qué es y dónde queda', () => {
    const pelada = fichaDeEmprendimiento(
      emprendimientoPublico({ ...emprendimientoCentinela(), descripcion: null }),
    );
    const frase = descripcionDeEmprendimiento(pelada);
    expect(frase).toContain(CENTINELA_EMPRENDIMIENTO.nombre);
    expect(frase).toContain(CENTINELA_EMPRENDIMIENTO.direccion);
    // Nunca vacía: una `meta description` en blanco la inventa Google con el
    // primer párrafo que encuentre.
    expect(frase.length).toBeGreaterThan(20);
  });

  it('ninguna de las dos publica un centinela que no esté permitido', () => {
    /*
     * El barrido, con la lista de la ficha **menos el slug**: la frase describe
     * el emprendimiento, no su URL.
     *
     * MUTACIÓN PROBADA: agregar `${f.slug}` o cualquier campo interno a
     * `descripcionDeEmprendimiento` deja este caso en rojo nombrando el centinela.
     */
    const sinDescripcion = fichaDeEmprendimiento(
      emprendimientoPublico({ ...emprendimientoCentinela(), descripcion: null }),
    );
    barrerEmprendimiento(
      'meta description de la ficha',
      `${descripcionDeEmprendimiento(ficha())} ${descripcionDeEmprendimiento(sinDescripcion)}`,
      [
        {
          nombre: 'la ficha mínima',
          centinelas: ['nombre', 'descripcion', 'rubros', 'direccion', 'barrio', 'ciudad'],
          porque:
            'la frase dice qué es el emprendimiento y dónde queda, que es lo que alguien lee en el ' +
            'resultado de Google antes de decidir si entra. Los cinco ya se publican en la ' +
            'página. **La provincia no entra y es una decisión**: la frase ya tiene la ciudad, ' +
            'y ~160 caracteres útiles son pocos para gastarlos en un dato que solo desambigua ' +
            'un homónimo. Está en el JSON-LD, que es donde Google la usa.',
        },
      ],
    );
  });

  it('la del listado no interpola ninguna ficha: solo cuántas hay', () => {
    /*
     * Cuántas emprendimientos hay no es de nadie. Lo que este caso fija es que la frase
     * **no crezca** hacia nombrar alguna: sería publicar el nombre de una ficha
     * en el `<head>` de una página que no es la suya.
     */
    barrerEmprendimiento('meta description del listado', descripcionDelDirectorio(40), []);
    expect(descripcionDelDirectorio(1)).toContain('1 emprendimiento ');
    expect(descripcionDelDirectorio(0)).not.toContain('0');
  });
});

/**
 * **El índice de búsqueda: derivado, no copiado** — 2026-09-15, el hallazgo del
 * `auditor-privacidad` al abrir el `create` anónimo de `/emprendimientos`.
 *
 * `searchText` **se publica** (viaja en `/emprendimientos.json` para que el listado
 * filtre en memoria, §2.5) y en el documento es un campo que **escribe el
 * cliente**. Mientras el único escritor fue el panel eso daba igual; con la
 * puerta abierta, la regla solo puede decir `is string && size() <= 2000` —una
 * regla no mira adentro de una cadena— así que dos mil caracteres elegidos por
 * cualquiera entraban al documento y salían verbatim al JSON.
 *
 * **Y por el peor campo posible:** es el único publicado que la bandeja no
 * muestra (`emprendimientoAFormulario` no lo mapea, porque no es un campo del
 * formulario). O sea que un admin revisaba nombre, dirección y descripción,
 * apretaba publicar, y salía algo que nadie leyó — el agujero exacto de «nada
 * sale sin que un admin lo mire».
 *
 * El fixture trae `centinela.searchtext` metido a mano en ese campo, que es lo
 * que hace que estos casos prueben algo.
 */
describe('el índice de búsqueda de un emprendimiento — §6', () => {
  it('el `searchText` del documento NO se publica', () => {
    /*
     * MUTACIÓN PROBADA: volver a `searchText: l.searchText ?? ''` en
     * `emprendimientoPublico` deja este caso en rojo.
     */
    const doc = emprendimientoCentinela();
    const publico = emprendimientoPublico(doc);
    expect(doc.searchText, 'el fixture dejó de traer el centinela: el caso no prueba nada').toBe(
      CENTINELA_EMPRENDIMIENTO.searchText,
    );
    expect(publico.searchText).not.toContain(CENTINELA_EMPRENDIMIENTO.searchText);
    expect(JSON.stringify(publico)).not.toContain(doc.searchText);
  });

  it('y el derivado trae lo que tiene que traer — el control positivo', () => {
    /*
     * Sin esto, el caso de arriba pasaría en verde con un `searchText` vacío, que
     * es el otro error: el listado dejaría de encontrar por texto y nadie se
     * enteraría hasta que alguien buscara.
     */
    const publico = emprendimientoPublico(emprendimientoCentinela());
    expect(publico.searchText.length).toBeGreaterThan(20);
    // Normalizado (§6): sin mayúsculas ni acentos.
    expect(publico.searchText).toBe(publico.searchText.toLowerCase());
    expect(publico.searchText).toContain('centinela.nombre');
    expect(publico.searchText).toContain('centinela.direccion');
    expect(publico.searchText).toContain('centinela-barrio');
  });

  it('la derivación es UNA sola: el documento y lo publicado se arman igual', () => {
    /*
     * La clase de B-88. Con dos derivaciones, el buscador del panel y el del
     * sitio dirían cosas distintas y nadie lo vería hasta que alguien buscara
     * algo que está en una y no en la otra.
     */
    const contenido = readFileSync(raiz('src/lib/emprendimiento-schema.ts'), 'utf8');
    expect(contenido, '`formAEmprendimiento` dejó de usar la derivación compartida').toContain(
      'searchTextDeEmprendimiento({',
    );
    expect(contenido).toContain(
      "import { searchTextDeEmprendimiento } from '@/lib/emprendimientoPublico';",
    );
  });
});

describe('sin local — B-2229', () => {
  /*
   * El caso nuevo de esta colección: `direccion: null` es «vende online». La
   * regla no deja guardar un horario o un punto sin dirección, pero la
   * proyección **no confía en la regla**: si el documento los trae colgados, no
   * se publican.
   *
   * MUTACIÓN PROBADA: volver `horarios` a `l.horarios ?? ''` en la proyección
   * deja el primer caso en rojo.
   */
  it('sin dirección no publica ni el horario ni el punto, aunque el documento los traiga', () => {
    const p = emprendimientoPublico({ ...emprendimientoCentinela(), direccion: null });
    expect(p.direccion).toBe('');
    expect(p.horarios).toBe('');
    expect(p.geo).toBeNull();
  });

  it('la ficha sin local es una `Organization` sin `streetAddress`', () => {
    const f = fichaDeEmprendimiento(
      emprendimientoPublico({ ...emprendimientoCentinela(), direccion: null }),
    );
    const ld = datosEstructuradosDeEmprendimiento(f) as Record<string, unknown>;
    expect(ld['@type']).toBe('Organization');
    expect(ld.address).not.toHaveProperty('streetAddress');
    expect(ld).not.toHaveProperty('geo');
  });
});
