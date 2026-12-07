/**
 * El emprendimiento, del lado puro — B-831, PRD 2.
 *
 * Acá vive lo que se puede probar sin emuladores: el schema de zod, el armado
 * del documento, y **las ataduras con `firestore.rules`**, que son las que
 * importan más.
 *
 * ── Por qué las ataduras son el corazón de este archivo ───────────────────
 * El formulario de `/guia/emprendimientos/sumar` lo va a completar un anónimo, así que
 * el schema de zod **no es la defensa**: se saltea con un `curl`. La defensa es
 * la regla. Los dos dicen los mismos números y los mismos vocabularios, y un
 * documento que pase por el schema y no por la regla **no se guarda** — con el
 * formulario diciendo que sí. Es la clase de B-88 en el peor lugar posible.
 *
 * `firestore.rules` es un runtime aparte y no puede importar TypeScript, así que
 * el único modo de atarlo es un test que lea el archivo y compare. Es el patrón
 * de `TOPE_TITULO_REPORTE` (B-364), el mismo que aplica `tests/propuestas.test.ts`.
 *
 * ── Y una atadura más, que `/propuestas` no necesitaba ────────────────────
 * El **ciclo de vida** de esta colección no es propio: es el de
 * `src/lib/directorios.ts` (B-834, el motor compartido). Los tres estados y el
 * grafo de transiciones están escritos allá **y** en la regla, así que son dos
 * derivaciones de la misma idea y se pueden separar sin que nada falle. Los
 * casos del final las comparan.
 *
 * Las reglas contra el emulador —qué rechaza cada cláusula, verificado por
 * mutación— están en `tests/emprendimientos.integracion.test.ts`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { sinComentarios } from '../scripts/sin-comentarios.mjs';
import {
  ESTADOS_DIRECTORIO,
  ESTADO_INICIAL,
  ESTADO_PUBLICO,
  TRANSICIONES,
} from '@/lib/directorios';
import {
  RE_INSTAGRAM,
  RE_SLUG,
  RE_WHATSAPP,
  formAEmprendimiento,
  emprendimientoFormSchema,
  emprendimientoPublicoFormSchema,
  emprendimientoVacio,
  slugDeEmprendimiento,
  soloDigitos,
} from '@/lib/emprendimiento-schema';
import {
  CIUDAD_POR_DEFECTO,
  MAX_IMAGENES_EMPRENDIMIENTO,
  MIN_CONTACTO_EMPRENDIMIENTO,
  MIN_DIRECCION_EMPRENDIMIENTO,
  MIN_MAIL_EMPRENDIMIENTO,
  MIN_NOMBRE_EMPRENDIMIENTO,
  ORIGENES_EMPRENDIMIENTO,
  TOPE_BARRIO_EMPRENDIMIENTO,
  MAX_RUBROS_EMPRENDIMIENTO,
  TOPE_RUBROS_OTRO_EMPRENDIMIENTO,
  TOPE_PROVINCIA_EMPRENDIMIENTO,
  TOPE_CIUDAD_EMPRENDIMIENTO,
  TOPE_CONTACTO_EMPRENDIMIENTO,
  TOPE_DESCRIPCION_EMPRENDIMIENTO,
  TOPE_HORARIOS_EMPRENDIMIENTO,
  TOPE_DIRECCION_EMPRENDIMIENTO,
  TOPE_MAIL_EMPRENDIMIENTO,
  TOPE_MOTIVO_EMPRENDIMIENTO,
  TOPE_NOMBRE_EMPRENDIMIENTO,
  TOPE_SEARCH_TEXT_EMPRENDIMIENTO,
  TOPE_SLUG_EMPRENDIMIENTO,
  TOPE_WEB_EMPRENDIMIENTO,
  VIAS_CONTACTO_EMPRENDIMIENTO,
} from '@/types/emprendimiento';
import type { EmprendimientoForm } from '@/types/emprendimiento';

/** Un archivo del repo, desde la raíz. */
const raiz = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

const REGLAS = readFileSync(raiz('firestore.rules'), 'utf8');

/**
 * El bloque de `/emprendimientos` entero: sus helpers, `formaDeEmprendimiento()`,
 * `emprendimientoValido()`, `emprendimientoActualizable()` y el `match`.
 *
 * **El ancla es el comentario de sección y no el nombre del primer helper**, por
 * lo que el `auditor-trampas` señaló en `tests/propuestas.test.ts`: con el nombre
 * de una función, un helper nuevo agregado **antes** de ésa —agrupar por tema,
 * ordenar alfabéticamente— quedaba afuera del recorte y de todo lo que este
 * archivo verifica, sin que nada lo dijera.
 *
 * **El bloque se lee SIN comentarios**, porque los docblocks de la regla citan
 * cláusulas para explicarlas y un barrido que los lea se agarra a sí mismo.
 */
const bloqueDeEmprendimientos = (): string => {
  const anclaje = REGLAS.indexOf('EMPRENDIMIENTOS — B-2229');
  // El `/*` que abre el comentario de sección, **no** el texto del comentario:
  // recortar desde el medio de un bloque `/* … */` deja a `sinComentarios` sin
  // la apertura y se come el código que sigue.
  const i = anclaje === -1 ? -1 : REGLAS.lastIndexOf('/*', anclaje);
  /*
   * **El final es la sección siguiente, no el catch-all**, y esto no es
   * previsión: es lo que `bloqueDePropuestas` no tenía y que este mismo cambio
   * puso en rojo. `/emprendimientos` es el primero de **tres** directorios, así que el
   * día que entre `/suscripciones` (B-832) este recorte se llevaría su bloque
   * puesto y compararía cotas ajenas.
   */
  const finDelBanner = REGLAS.indexOf('\n', anclaje);
  const siguienteSeccion = REGLAS.indexOf('══', finDelBanner);
  const catchAll = REGLAS.indexOf('match /{document=**}');
  const j =
    siguienteSeccion !== -1 && siguienteSeccion < catchAll
      ? REGLAS.lastIndexOf('/*', siguienteSeccion)
      : catchAll;
  if (i === -1 || j === -1 || j <= i) {
    throw new Error('no se encontró el bloque de /emprendimientos en firestore.rules');
  }
  return sinComentarios(REGLAS.slice(i, j));
};

/** Todas las cotas de tamaño del bloque, sacadas del archivo: `[campo, op, n]`. */
const cotasDeLaRegla = (): [campo: string, op: string, n: number][] =>
  [...bloqueDeEmprendimientos().matchAll(/([\w.'()[\], ]+)\.size\(\) (<=|>=) (\d+)/g)].map((m) => [
    m[1]!.trim(),
    m[2]!,
    Number(m[3]!),
  ]);

const form = (over: Partial<EmprendimientoForm> = {}): EmprendimientoForm => ({
  ...emprendimientoVacio(),
  nombre: 'Emprendimiento Del Otro Lado',
  descripcion: 'Señaladores ilustrados a mano.',
  rubros: ['senaladores', 'stickers'],
  tieneLocal: true,
  direccion: 'Thames 1762',
  barrio: 'villa-crespo',
  instagram: '@delotrolado',
  whatsapp: '+54 9 11 2222-3333',
  web: 'delotrolado.test',
  mail: 'hola@delotrolado.test',
  contactoDeQuienCargo: { via: 'mail', valor: 'quien.cargo@delotrolado.test' },
  ...over,
});

const valida = (over: Partial<EmprendimientoForm> = {}) => emprendimientoFormSchema.safeParse(form(over));
const rutas = (r: ReturnType<typeof valida>): string[] =>
  r.success ? [] : r.error.issues.map((i) => i.path.join('.'));

describe('los topes se dicen en dos runtimes y son el mismo número (B-364, clase de B-88)', () => {
  it('el bloque de la regla existe y tiene contenido', () => {
    // Control positivo: si el recorte fallara, los casos de abajo compararían
    // contra una cadena vacía y `toContain` sería falso para todo — o peor,
    // pasarían si alguien los escribiera al revés.
    const bloque = bloqueDeEmprendimientos();
    expect(bloque.length).toBeGreaterThan(1000);
    expect(bloque).toContain('function formaDeEmprendimiento()');
    expect(bloque).toContain('match /emprendimientos/{id}');
  });

  /**
   * **La comparación es exhaustiva, no una muestra.** Cada cota de la regla está
   * acá con la constante que le corresponde, y el aserto compara las **dos
   * listas completas**: una cota nueva en `firestore.rules` que nadie agregue acá
   * pone el test en rojo, que es lo contrario de lo que pasaba cuando la lista
   * era una muestra de ocho sobre veinticuatro (el hallazgo del
   * `auditor-trampas` en `/propuestas`).
   */
  it('todas las cotas de la regla salen de una constante del modelo', () => {
    const esperadas: [string, string, number][] = [
      ["c.get('valor', '')", '>=', MIN_CONTACTO_EMPRENDIMIENTO],
      ["c.get('valor', '')", '<=', TOPE_CONTACTO_EMPRENDIMIENTO],
      ['d.nombre', '>=', MIN_NOMBRE_EMPRENDIMIENTO],
      ['d.nombre', '<=', TOPE_NOMBRE_EMPRENDIMIENTO],
      ['d.slug', '<=', TOPE_SLUG_EMPRENDIMIENTO],
      ['d.descripcion', '<=', TOPE_DESCRIPCION_EMPRENDIMIENTO],
      // B-982 — el horario de atención, texto libre.
      ['d.horarios', '<=', TOPE_HORARIOS_EMPRENDIMIENTO],
      ['d.imagenes', '<=', MAX_IMAGENES_EMPRENDIMIENTO],
      ['d.direccion', '>=', MIN_DIRECCION_EMPRENDIMIENTO],
      ['d.direccion', '<=', TOPE_DIRECCION_EMPRENDIMIENTO],
      ['d.barrio', '<=', TOPE_BARRIO_EMPRENDIMIENTO],
      // B-2229 — los rubros: la regla acota la lista, no cada elemento (B-842).
      ['d.rubros', '<=', MAX_RUBROS_EMPRENDIMIENTO],
      ['d.rubrosOtro', '<=', TOPE_RUBROS_OTRO_EMPRENDIMIENTO],
      /*
       * B-967 — `d.ciudad` **perdió su `>= 1`**: pasó a ser slug de taxonomía y
       * ganó el `matches`, cuyo `+` ya exige un carácter, que es la misma poda
       * que el resto de la regla ya tenía. Y admite `''` porque la cascada pide
       * **una** de las dos según la provincia.
       */
      ['d.ciudad', '<=', TOPE_CIUDAD_EMPRENDIMIENTO],
      ['d.provincia', '<=', TOPE_PROVINCIA_EMPRENDIMIENTO],
      ['d.web', '<=', TOPE_WEB_EMPRENDIMIENTO],
      ['d.mail', '>=', MIN_MAIL_EMPRENDIMIENTO],
      ['d.mail', '<=', TOPE_MAIL_EMPRENDIMIENTO],
      ['d.searchText', '<=', TOPE_SEARCH_TEXT_EMPRENDIMIENTO],
      ["d.revision.get('motivo', '')", '<=', TOPE_MOTIVO_EMPRENDIMIENTO],
    ];
    expect(cotasDeLaRegla().sort()).toEqual(esperadas.sort());
  });

  /**
   * **Los tres patrones, comparados por su fuente y no por su efecto.**
   *
   * El schema los exporta como cadena justamente para esto: si acá se comparara
   * «un slug con mayúsculas lo rechazan los dos», la comparación seguiría en
   * verde el día que uno de los dos acepte algo que el otro no.
   */
  it('los tres `matches` de la regla son los mismos patrones que el schema', () => {
    const bloque = bloqueDeEmprendimientos();
    expect(bloque, 'el alfabeto del slug').toContain(`'${RE_SLUG}'`);
    expect(bloque, 'el handle de Instagram').toContain(`'${RE_INSTAGRAM}'`);
    expect(bloque, 'los dígitos del WhatsApp').toContain(`'${RE_WHATSAPP}'`);
    /*
     * Y los tres de la geografía, que son el mismo alfabeto de slug — B-967.
     * **Cuatro apariciones** contando la del `slug` de la URL: con `toContain`
     * sola, borrar el `matches` de la ciudad no habría movido nada.
     */
    expect(bloque.split(`'${RE_SLUG}'`)).toHaveLength(5);
  });

  it('la web tiene que traer esquema http(s), y eso está en la regla y no solo en el saneador', () => {
    // `javascript:` en un `href` de una página indexada. Sin esta cláusula la
    // defensa la pone el consumidor y no el dato.
    expect(bloqueDeEmprendimientos()).toContain("'^https?://.*'");
  });

  /**
   * **Los campos del documento salen de `formAEmprendimiento`, no de una lista a
   * mano.** Un campo nuevo del modelo entra al barrido solo, que es lo que hace
   * que este aserto no envejezca.
   */
  it('el `hasOnly`/`hasAll` de la regla enumera exactamente los campos del documento', () => {
    const bloque = bloqueDeEmprendimientos();
    const delDocumento = [...Object.keys(formAEmprendimiento(form(), 'panel')), 'creadoEn'].sort();
    const obligatorios = bloque
      .slice(bloque.indexOf('let obligatorios = ['), bloque.indexOf('];', bloque.indexOf('let obligatorios = [')))
      .match(/'[a-zA-Z]+'/g)!
      .map((s) => s.replaceAll("'", ''))
      .sort();
    expect(obligatorios).toEqual(delDocumento);
    // Y el opcional va en `hasOnly` y **no** en `hasAll`: lo escribe un trigger
    // con el Admin SDK, así que hoy está ausente en todos los documentos.
    // `logoPropuesto` tampoco: solo lo trae la ficha que llegó de afuera con logo.
    expect(obligatorios).not.toContain('publicadaAlgunaVez');
    expect(obligatorios).not.toContain('logoPropuesto');
    expect(bloque).toContain("hasOnly(obligatorios.concat(['publicadaAlgunaVez', 'logoPropuesto']))");
    expect(bloque).toContain('hasAll(obligatorios)');
  });
});

describe('el ciclo de vida de la regla es el del motor compartido (B-834)', () => {
  it('los tres estados y los dos orígenes son los mismos vocabularios', () => {
    const bloque = bloqueDeEmprendimientos();
    expect(ESTADOS_DIRECTORIO).toEqual(['pendiente', 'publicado', 'rechazado']);
    expect(bloque).toContain(`[${ESTADOS_DIRECTORIO.map((e) => `'${e}'`).join(', ')}]`);
    /*
     * `origen` **no** tiene un `in [...]` en la regla, y eso es una decisión que
     * la mutación forzó: era letra muerta. Su vocabulario lo fuerza la cláusula
     * de coherencia del `create` —que exige uno de los dos valores exactos según
     * quién escriba— y la inmutabilidad del `update`. Así que lo que se ata es
     * eso: los dos valores tienen que estar nombrados ahí.
     */
    for (const origen of ORIGENES_EMPRENDIMIENTO) {
      expect(bloque, `el origen ${origen}`).toContain(`d.origen == '${origen}'`);
    }
    expect(bloque).toContain(`[${VIAS_CONTACTO_EMPRENDIMIENTO.map((v) => `'${v}'`).join(', ')}]`);
  });

  it('el estado inicial que la regla fuerza es el del motor', () => {
    expect(bloqueDeEmprendimientos()).toContain(`d.estado == '${ESTADO_INICIAL}'`);
  });

  /**
   * **La única arista que le falta al grafo, derivada y no escrita a mano.**
   *
   * Si mañana `TRANSICIONES` prohibiera otra cosa, la regla se quedaría
   * defendiendo una sola arista y este caso lo dice. Y si el grafo se completara
   * —o sea si `rechazado → publicado` se permitiera—, también: la cláusula de la
   * regla quedaría de más, que es la otra dirección del mismo error.
   */
  it('la regla defiende exactamente la arista que `TRANSICIONES` no tiene', () => {
    const faltantes = ESTADOS_DIRECTORIO.flatMap((desde) =>
      ESTADOS_DIRECTORIO.filter(
        (hasta) => desde !== hasta && !TRANSICIONES[desde].includes(hasta),
      ).map((hasta) => [desde, hasta]),
    );
    expect(faltantes).toEqual([['rechazado', 'publicado']]);
    expect(bloqueDeEmprendimientos()).toContain(
      "previo.get('estado', '') != 'rechazado' || d.estado != 'publicado'",
    );
  });
});

describe('el schema — lo que se le avisa a quien completa antes de mandar', () => {
  it('un emprendimiento completa pasa', () => {
    // Control positivo: sin esto, «el schema rechaza X» podría querer decir que
    // rechaza todo.
    expect(valida().success).toBe(true);
  });

  it('el nombre es obligatorio; la dirección, solo con local, y las dos tienen su piso', () => {
    expect(rutas(valida({ nombre: 'x' }))).toContain('nombre');
    expect(rutas(valida({ nombre: 'x'.repeat(TOPE_NOMBRE_EMPRENDIMIENTO + 1) }))).toContain('nombre');
    expect(rutas(valida({ direccion: 'abc' }))).toContain('direccion');
    expect(rutas(valida({ direccion: '' }))).toContain('direccion');
    expect(rutas(valida({ direccion: 'x'.repeat(TOPE_DIRECCION_EMPRENDIMIENTO + 1) }))).toContain(
      'direccion',
    );
    // B-2229 — sin local, la dirección no se pide: vende online.
    expect(valida({ tieneLocal: false, direccion: '' }).success).toBe(true);
  });

  it('los rubros son slugs de `/opciones/rubro-emprendimiento`, varios o ninguno — B-2229', () => {
    expect(rutas(valida({ rubros: ['Tote Bags'] }))).toContain('rubros');
    expect(valida({ rubros: ['tote-bags', 'stickers'] }).success).toBe(true);
    expect(valida({ rubros: [] }).success).toBe(true);
    const demasiados = Array.from({ length: MAX_RUBROS_EMPRENDIMIENTO + 1 }, (_, i) => `r${i}`);
    expect(rutas(valida({ rubros: demasiados }))).toContain('rubros');
  });

  it('un nombre que no produce ninguna dirección web se avisa en el slug — trampa 10', () => {
    // Un emprendimiento llamada «※» se guardaría con `slug: ''` y su página no
    // existiría. `slugDeFicha` devuelve vacío a propósito en vez de inventar una.
    expect(slugDeEmprendimiento({ nombre: '※ ※', slug: '' })).toBe('');
    expect(rutas(valida({ nombre: '※ ※' }))).toContain('slug');
  });

  it('un slug tipeado a mano tiene que ser un slug', () => {
    expect(rutas(valida({ slug: 'Del Otro Lado' }))).toContain('slug');
    expect(valida({ slug: 'del-otro-lado-palermo' }).success).toBe(true);
    expect(rutas(valida({ slug: 'x'.repeat(TOPE_SLUG_EMPRENDIMIENTO + 1) }))).toContain('slug');
  });

  it('el barrio es un slug de `/opciones/barrio`, el mismo que usan las actividades', () => {
    expect(rutas(valida({ barrio: 'Villa Crespo' }))).toContain('barrio');
    expect(valida({ barrio: 'villa-crespo' }).success).toBe(true);
  });

  /**
   * **B-967 — el barrio dejó de ser obligatorio y la provincia pasó a serlo.**
   *
   * La cascada pide **una** de las dos según la provincia: en CABA el barrio y
   * afuera la ciudad. Con el `min(1)` que el barrio tenía, un emprendimiento de Mar
   * del Plata era inguardable.
   */
  it('el barrio puede ir vacío, la provincia no', () => {
    expect(valida({ barrio: '' }).success).toBe(true);
    expect(rutas(valida({ provincia: '' }))).toContain('provincia');
    expect(valida({ provincia: 'buenos-aires' }).success).toBe(true);
  });

  it('los tres contactos que terminan en un `href` se validan con los saneadores del proyecto', () => {
    expect(rutas(valida({ instagram: 'delotrolado/otra' }))).toContain('instagram');
    expect(rutas(valida({ whatsapp: '1122' }))).toContain('whatsapp');
    expect(rutas(valida({ web: 'javascript:alert(1)' }))).toContain('web');
    expect(rutas(valida({ mail: 'no-es-un-mail' }))).toContain('mail');
    // Y las formas que la gente escribe de verdad sí pasan, que es la mitad que
    // hace que la validación no sea un muro.
    expect(valida({ instagram: 'https://instagram.com/delotrolado' }).success).toBe(true);
    expect(valida({ whatsapp: '+54 9 11 2222-3333' }).success).toBe(true);
    expect(valida({ web: 'delotrolado.test' }).success).toBe(true);
  });

  it('la geo va completa y dentro de rango, o no va', () => {
    expect(rutas(valida({ geo: { lat: '-34.6', lng: '' } }))).toContain('geo.lng');
    expect(rutas(valida({ geo: { lat: '200', lng: '-58.4' } }))).toContain('geo.lat');
    expect(rutas(valida({ geo: { lat: '-34.6', lng: '200' } }))).toContain('geo.lng');
    expect(valida({ geo: { lat: '-34.6', lng: '-58.4' } }).success).toBe(true);
    expect(valida({ geo: { lat: '', lng: '' } }).success).toBe(true);
  });

  it('la galería lleva exactamente una portada, y hasta el tope de imágenes', () => {
    const imagen = (i: number, portada: boolean) => ({
      id: `img_${i}`,
      url: `https://x.test/${i}.jpg`,
      epigrafe: '',
      origen: 'externa' as const,
      portada,
    });
    expect(rutas(valida({ imagenes: [imagen(0, false)] }))).toContain('imagenes');
    expect(rutas(valida({ imagenes: [imagen(0, true), imagen(1, true)] }))).toContain('imagenes');
    expect(
      rutas(
        valida({
          imagenes: Array.from({ length: MAX_IMAGENES_EMPRENDIMIENTO + 1 }, (_, i) => imagen(i, i === 0)),
        }),
      ),
    ).toContain('imagenes');
    // B-2259 — una sola imagen, el logo: dos ya no entran.
    expect(rutas(valida({ imagenes: [imagen(0, true), imagen(1, false)] }))).toContain('imagenes');
    expect(valida({ imagenes: [imagen(0, true)] }).success).toBe(true);
    // Cero imágenes es válido: una ficha sin foto se publica igual.
    expect(valida({ imagenes: [] }).success).toBe(true);
  });

  /**
   * **La única diferencia entre las dos configuraciones del mismo formulario**
   * (§ 5 del PRD): quien carga desde afuera **no vuelve a entrar**, así que si la
   * ficha llega dudosa no hay forma de repreguntar.
   */
  it('el contacto de quien carga es obligatorio solo en el formulario público', () => {
    const sinContacto = form({ contactoDeQuienCargo: { via: 'mail', valor: '' } });
    expect(emprendimientoFormSchema.safeParse(sinContacto).success).toBe(true);
    const publico = emprendimientoPublicoFormSchema.safeParse(sinContacto);
    expect(publico.success).toBe(false);
    expect(rutas(publico as ReturnType<typeof valida>)).toContain('contactoDeQuienCargo.valor');
    // Y con contacto, el público pasa: si no, «obligatorio» podría querer decir
    // que ese formulario no acepta nada.
    expect(emprendimientoPublicoFormSchema.safeParse(form()).success).toBe(true);
  });

  it('un contacto demasiado corto no pasa ni en el del panel', () => {
    expect(rutas(valida({ contactoDeQuienCargo: { via: 'mail', valor: 'a' } }))).toContain(
      'contactoDeQuienCargo.valor',
    );
    expect(
      valida({ contactoDeQuienCargo: { via: 'mail', valor: 'x'.repeat(MIN_CONTACTO_EMPRENDIMIENTO) } })
        .success,
    ).toBe(true);
  });
});

describe('el armado del documento — lo que se guarda es lo que se va a publicar', () => {
  it('normaliza los cuatro contactos públicos, que es de donde salen los links', () => {
    const d = formAEmprendimiento(form(), 'panel');
    expect(d.instagram).toBe('delotrolado');
    expect(d.whatsapp).toBe('5491122223333');
    expect(d.web).toBe('https://delotrolado.test/');
    expect(d.mail).toBe('hola@delotrolado.test');
    expect(soloDigitos('+54 9 11 2222-3333')).toBe('5491122223333');
  });

  it('`\'\'` se guarda como `null`, una sola forma de vacío', () => {
    // Es lo que le permite a la regla exigir `== null` en vez de aceptar dos
    // representaciones de lo mismo.
    const d = formAEmprendimiento(
      form({
        descripcion: '',
        instagram: '',
        whatsapp: '',
        web: '',
        mail: '',
        contactoDeQuienCargo: { via: 'mail', valor: '' },
      }),
      'panel',
    );
    expect(d.descripcion).toBeNull();
    expect(d.instagram).toBeNull();
    expect(d.whatsapp).toBeNull();
    expect(d.web).toBeNull();
    expect(d.mail).toBeNull();
    expect(d.contactoDeQuienCargo).toBeNull();
    expect(d.geo).toBeNull();
  });

  it('el estado y la revisión nacen como la regla los va a exigir', () => {
    const d = formAEmprendimiento(form(), 'formulario-publico');
    expect(d.estado).toBe(ESTADO_INICIAL);
    expect(d.origen).toBe('formulario-publico');
    expect(d.revision).toEqual({ porUid: null, en: null, motivo: null });
  });

  it('el `searchText` va normalizado (§6) y trae el barrio', () => {
    const d = formAEmprendimiento(form(), 'panel');
    expect(d.searchText).toContain('emprendimiento del otro lado');
    expect(d.searchText).toContain('villa-crespo');
    // Sin acentos: es lo que hace que «Emprendimiento» matchee «emprendimiento».
    expect(d.searchText).not.toMatch(/[áéíóúÁÉÍÓÚ]/);
    expect(d.searchText.length).toBeLessThanOrEqual(TOPE_SEARCH_TEXT_EMPRENDIMIENTO);
  });

  it('la ciudad trae su default', () => {
    expect(formAEmprendimiento(form({ ciudad: '' }), 'panel').ciudad).toBe(CIUDAD_POR_DEFECTO);
    expect(emprendimientoVacio().ciudad).toBe(CIUDAD_POR_DEFECTO);
  });

  /**
   * **`contactoDeQuienCargo` es el campo que no puede salir**, y la primera
   * defensa es que el armado no lo confunda con los cuatro públicos: viven en el
   * mismo documento, que es justo la condición donde una proyección por spread
   * filtra un campo (§ 8 del PRD).
   */
  it('el contacto interno no se mezcla con los públicos', () => {
    const d = formAEmprendimiento(
      form({
        mail: 'hola@emprendimiento.test',
        contactoDeQuienCargo: { via: 'instagram', valor: 'quien.cargo' },
      }),
      'formulario-publico',
    );
    expect(d.mail).toBe('hola@emprendimiento.test');
    expect(d.contactoDeQuienCargo).toEqual({ via: 'instagram', valor: 'quien.cargo' });
  });

  it('las claves de cada imagen se enumeran, no se spreadean', () => {
    // B-206 #2: así un campo que escriba el servidor no puede viajar de vuelta
    // por el formulario, que es como `calendarEventId` se pisaba.
    const d = formAEmprendimiento(
      form({
        imagenes: [
          {
            id: 'img_1',
            url: 'https://x.test/1.jpg',
            epigrafe: '',
            origen: 'propia',
            portada: true,
            storagePath: 'imagenes/img_1.jpg',
            // @ts-expect-error — un campo que el servidor podría agregar mañana
            optimizada: true,
          },
        ],
      }),
      'panel',
    );
    expect(d.imagenes[0]).not.toHaveProperty('optimizada');
    expect(d.imagenes[0]!.storagePath).toBe('imagenes/img_1.jpg');
  });
});

/**
 * **B-903 — la lectura del build filtra en la query, no en memoria.**
 *
 * Era deuda declarada: `lib/directorios.ts` dejó escrito que lo único fijado
 * hasta la tajada anterior era el predicado en memoria, «y por ahora es deuda
 * declarada y no una garantía: todavía no existe ninguna lectura de directorio
 * que atar». La primera existe, así que acá está la otra mitad.
 *
 * ── Por qué no es lo mismo filtrar después ────────────────────────────────
 * El resultado se ve igual y la diferencia es toda: filtrar después de leer
 * significa que el documento **entero** —con el `contactoDeQuienCargo` de quien
 * pidió el alta, con el motivo del rechazo, con el `storagePath` de cada
 * imagen— pasó por el proceso de build, quedó en memoria del runner de CI y pudo
 * caer en cualquier log o volcado de error del camino. Es la **primera de las
 * nueve cosas que se rompen en silencio** del inventario, y la trampa 7 del §13
 * dada vuelta.
 *
 * Se lee el fuente porque es lo único que no se puede desincronizar: la lectura
 * de verdad se prueba contra el emulador
 * (`tests/sitio-publico.integracion.test.ts` para su hermana de actividades), y
 * eso confirma **qué** devuelve, no **cómo** lo pidió.
 */
describe('la lectura del build no lee lo que no va a publicar — B-903', () => {
  const CONTENIDO = readFileSync(raiz('src/lib/contenidoDelSitio.ts'), 'utf8');

  it('control positivo: el archivo tiene la lectura de emprendimientos', () => {
    // Sin esto, los asertos de abajo pasarían por omisión el día que la función
    // se renombre o se mueva de archivo.
    expect(CONTENIDO).toContain('const emprendimientosPublicados =');
    // B-2241 — la lectura es la genérica de los directorios, con su colección y sus campos.
    expect(CONTENIDO).toContain("fichasPublicadas('emprendimientos', CAMPOS_DE_LA_PROYECCION_EMPRENDIMIENTO,");
  });

  it('la query lleva el `where`, y el estado sale de `ESTADO_PUBLICO` del motor', () => {
    /*
     * El literal `'publicado'` escrito acá sería una segunda definición de «qué
     * sale al sitio», y la que se desalinee publicaría lo pendiente (la clase de
     * B-88). Sale de `lib/directorios.ts`, importado con alias para no chocar con
     * el de las actividades.
     *
     * MUTACIÓN PROBADA: reemplazar el `.where(...)` por un
     * `.filter((d) => d.data().estado === ESTADO_PUBLICO_DE_FICHA)` sobre el
     * snapshot completo deja este caso en rojo.
     */
    const cuerpo = sinComentarios(CONTENIDO);
    const desde = cuerpo.indexOf('const fichasPublicadas =');
    const lectura = cuerpo.slice(desde, cuerpo.indexOf('};', desde));
    expect(lectura, 'la lectura de emprendimientos no filtra en la query').toContain(
      ".where('estado', '==', ESTADO_PUBLICO_DE_FICHA)",
    );
    expect(ESTADO_PUBLICO).toBe('publicado');
    expect(
      cuerpo,
      'el estado se escribió como literal en vez de salir del motor compartido',
    ).toContain("ESTADO_PUBLICO as ESTADO_PUBLICO_DE_FICHA");
  });

  it('y no baja los campos que no va a publicar — `.select()`, D-159', () => {
    /*
     * **La otra mitad del `where`**, y la pidió el `auditor-privacidad`: aquél
     * decide qué **documentos** se leen, éste qué **campos** de cada uno. Sin él,
     * el `contactoDeQuienCargo`, el motivo del rechazo y el `storagePath` de cada
     * imagen entran igual a la memoria del runner de CI, que es exactamente el
     * daño que el docblock de la función describe como motivo del `where`.
     *
     * La lista tiene que ser **la de `EmprendimientoPublico`**: un campo que la
     * proyección publique y la query no traiga saldría vacío, en silencio.
     *
     * MUTACIÓN PROBADA: sacar `'barrio'` del `.select()` deja este caso en rojo
     * nombrando el campo (y el efecto real sería una ficha publicada sin barrio).
     */
    const cuerpo = sinComentarios(CONTENIDO);
    const bloque = /const CAMPOS_DE_LA_PROYECCION_EMPRENDIMIENTO = \[([\s\S]*?)\] as const;/.exec(cuerpo);
    expect(bloque, 'no se encontró `CAMPOS_DE_LA_PROYECCION_EMPRENDIMIENTO`').not.toBeNull();
    const pedidos = [...bloque![1]!.matchAll(/'([^']+)'/g)].map((m) => m[1]!);

    expect(cuerpo, 'la query no usa `.select()`').toContain(
      '.select(...campos)',
    );

    // La whitelist se lee del fuente de la proyección, no de un objeto: así el
    // cruce es contra lo que está escrito y no contra lo que un fixture setea.
    const proyeccion = readFileSync(raiz('src/lib/emprendimientoPublico.ts'), 'utf8');
    const interfaz = /export interface EmprendimientoPublico \{\n([\s\S]*?)\n\}/.exec(proyeccion);
    expect(interfaz, 'no se encontró `EmprendimientoPublico`').not.toBeNull();
    const publicados = [...interfaz![1]!.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]!);

    expect(publicados.length, 'no se leyó ningún campo de la proyección').toBeGreaterThan(10);
    expect(
      [...pedidos].sort(),
      'la query y la proyección dejaron de decir lo mismo: o se baja un campo de más ' +
        '(que entra al runner de CI sin publicarse) o falta uno que la ficha va a mostrar vacío',
    ).toEqual([...publicados].sort());
  });

  it('y la ficha con un slug que no es un slug se descarta en vez de tirar el build', () => {
    /*
     * El slug de una ficha de directorio vive en una colección cuya alta va a
     * poder pedir cualquiera, así que no hay garantía de que haya pasado por
     * `slugDeFicha`. Tirar dejaría que un documento raro apague el sitio entero.
     *
     * MUTACIÓN PROBADA: sacar el `.filter((l) => esSlugDeFicha(f.slug))` deja
     * este caso en rojo.
     */
    expect(sinComentarios(CONTENIDO)).toContain('esSlugDeFicha(f.slug)');
  });

  it('el rebuild de la Function cubre esta colección — trampa 8', () => {
    /*
     * La sexta de las nueve: sin el trigger se publica una ficha desde el panel y
     * el sitio estático **no la muestra nunca**, hasta que alguien edite cualquier
     * actividad por otro motivo. Nada falla.
     *
     * MUTACIÓN PROBADA: sacar el `export { rebuildPorEmprendimientos }` de
     * `functions/index.js` deja este caso en rojo — y **comentarlo** también
     * (B-916): `sinComentarios` barre el fuente antes de buscar la cadena.
     */
    const index = sinComentarios(readFileSync(raiz('functions/index.js'), 'utf8'));
    expect(index).toContain("export { rebuildPorEmprendimientos } from './directorios-trigger.js';");
    const trigger = sinComentarios(readFileSync(raiz('functions/directorios-trigger.js'), 'utf8'));
    expect(trigger).toContain("document: 'emprendimientos/{id}'");
    expect(trigger).toContain('marcarRebuild(');
  });
});

/**
 * **La puerta anónima de `/emprendimientos`, del lado que no necesita emuladores** —
 * D-700, 2026-09-15.
 *
 * El control positivo de la puerta y sus negaciones viven en
 * `tests/emprendimientos.integracion.test.ts`, que es donde se pueden afirmar de verdad.
 * Esto es la mitad que **siempre corre**: que la regla diga lo que la ayuda del
 * panel y las tres páginas `/sumar` prometen. Sin esto, la promesa «la ficha que
 * llega de afuera nace sin fotos» solo la sostiene un archivo que se saltea sin
 * emuladores, y `tests/ayuda.test.ts` no deja atar un aviso a uno de ésos
 * justamente por eso.
 */
describe('el `create` público de /emprendimientos — D-700', () => {
  it('está abierto: el `create` ya no exige `esAdmin()`', () => {
    expect(REGLAS).toContain('allow create: if emprendimientoValido();');
    expect(REGLAS, 'la puerta volvió a cerrarse y la doc sigue diciendo que está abierta')
      .not.toContain('allow create: if esAdmin() && emprendimientoValido();');
  });

  it('y la ficha que llega de afuera nace sin fotos', () => {
    /*
     * MUTACIÓN PROBADA: borrar la cláusula deja este caso en rojo — y del lado
     * del emulador, el caso «ni traer fotos» de
     * `tests/emprendimientos.integracion.test.ts`.
     *
     * Con la rama del `origen`, que es lo que impide leerla como «nadie puede
     * cargar fotos»: el editor de galería del panel sigue funcionando igual.
     */
    expect(REGLAS).toContain("&& (d.origen == 'panel' || d.imagenes.size() == 0)");
  });

  it('pero leer, editar y borrar siguen siendo de un admin: mandar no es ver', () => {
    // Lo que separa un buzón de una bandeja, y lo que hace que abrir el `create`
    // no abra el directorio entero con los contactos internos adentro.
    expect(REGLAS).toContain('allow get: if esAdmin();');
    expect(REGLAS).toContain('allow list: if esAdmin();');
  });
});
