/**
 * Los agentes y skills de `.claude/` — B-139, cierra B-120.
 *
 * Clase de bug: **una definición que no carga y nadie se entera.** Un `": "`
 * dentro de un valor de YAML sin comillas hace inválido el frontmatter, y
 * entonces el archivo entero se ignora **sin ningún error visible**: el auditor
 * no corre, nadie lo nota, y el cambio se cierra creyendo que se auditó. Ya
 * pasó en este repo con las tres descripciones a la vez.
 *
 * El chequeo era, hasta ahora, "acordate de parsearlo a mano con Ruby". Esto lo
 * hace el CI.
 *
 * No se usa una librería de YAML a propósito: no hay ninguna instalada y el
 * frontmatter de estos archivos es plano (`clave: valor` de una línea). Lo que
 * se verifica es exactamente el modo de falla conocido, no el YAML completo.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { declaracionDeLaFicha } from '../scripts/auditores-que-corresponden.mjs';
import { archivosDelRepo } from './fixtures/archivos-del-repo';

const raiz = new URL('..', import.meta.url);
const fuente = (relativo: string) =>
  readFileSync(fileURLToPath(new URL(relativo, raiz)), 'utf8');

/**
 * Las definiciones de `.claude/` **versionadas y sin versionar** — B-826.
 *
 * Antes era solo `git ls-files`, y eso dejaba un agujero justo donde más importa:
 * una definición **nueva** es untracked hasta el `git add`, o sea que su
 * frontmatter no lo validaba nada en el único momento en que nunca fue validado.
 * Lo cobró el skill `/audit` de D-560: su `description` tenía un `": "` sin
 * comillas —YAML inválido, que hace que Claude Code **ignore el skill entero y sin
 * error visible**, la trampa 11— y la suite dio verde tres veces antes del commit.
 * Lo agarró el gate de pre-push, o sea después de commitear.
 *
 * B-964 mudó la mecánica (`--others --exclude-standard` + lo versionado,
 * deduplicado y ordenado) a `archivosDelRepo`, compartida ahora con el resto
 * de los barridos de este repo.
 */
const definiciones = (): string[] => archivosDelRepo('.claude');


const AGENTES = definiciones().filter((f) => /^\.claude\/agents\/[^/]+\.md$/.test(f));
const SKILLS = definiciones().filter((f) => /^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(f));

type Frontmatter = { claves: Record<string, string>; errores: string[] };

/**
 * Frontmatter del archivo, con los errores que lo harían inválido.
 *
 * Lo que se mira es lo que rompe de verdad: los delimitadores, y un valor sin
 * comillas que contenga `: ` (para YAML eso es un mapa anidado mal formado).
 */
const frontmatter = (src: string): Frontmatter => {
  const errores: string[] = [];
  const claves: Record<string, string> = {};

  if (!src.startsWith('---\n')) {
    errores.push('no arranca con el delimitador `---`');
    return { claves, errores };
  }
  const cierre = src.indexOf('\n---\n', 3);
  if (cierre === -1) {
    errores.push('el frontmatter no se cierra con `---`');
    return { claves, errores };
  }

  for (const linea of src.slice(4, cierre + 1).split('\n')) {
    if (!linea.trim()) continue;
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(linea);
    if (!m) {
      errores.push(`línea que no es \`clave: valor\`: ${JSON.stringify(linea)}`);
      continue;
    }
    const [, clave, valor] = m as unknown as [string, string, string];
    const entrecomillado = /^['"]/.test(valor.trim());
    if (!entrecomillado && valor.includes(': ')) {
      // EL modo de falla. Sin comillas, el `": "` convierte el valor en un mapa
      // y el archivo entero deja de cargar.
      errores.push(`\`${clave}\` tiene un ": " sin comillas — el YAML es inválido`);
    }
    claves[clave] = valor.trim();
  }

  return { claves, errores };
};

describe('las definiciones de .claude/ cargan de verdad — B-139', () => {
  it('hay agentes y skills, y el descubrimiento los ve', () => {
    // Si esto queda en cero, todo lo de abajo pasaría sin mirar nada.
    expect(AGENTES.length).toBeGreaterThanOrEqual(3);
    expect(SKILLS.length).toBeGreaterThanOrEqual(4);
  });

  it('todos los frontmatter son válidos', () => {
    const malos: string[] = [];
    for (const archivo of [...AGENTES, ...SKILLS]) {
      const { errores } = frontmatter(fuente(archivo));
      for (const e of errores) malos.push(`${archivo}: ${e}`);
    }
    expect(malos).toEqual([]);
  });

  it('el `name` coincide con el nombre del archivo (agentes) o de la carpeta (skills)', () => {
    const desalineados: string[] = [];
    for (const archivo of AGENTES) {
      const esperado = archivo.replace(/^.*\/{1}/, '').replace(/\.md$/, '');
      const { claves } = frontmatter(fuente(archivo));
      if (claves.name !== esperado) desalineados.push(`${archivo}: name=${claves.name}`);
    }
    for (const archivo of SKILLS) {
      const esperado = archivo.split('/')[2];
      const { claves } = frontmatter(fuente(archivo));
      if (claves.name !== esperado) desalineados.push(`${archivo}: name=${claves.name}`);
    }
    expect(desalineados).toEqual([]);
  });

  it('cada definición tiene `description`, que es lo que Claude lee para elegirla', () => {
    const sinDescripcion = [...AGENTES, ...SKILLS].filter(
      (a) => (frontmatter(fuente(a)).claves.description ?? '').length < 40,
    );
    expect(sinDescripcion).toEqual([]);
  });

  it('un skill suelto no se carga, así que no hay ninguno', () => {
    // `.claude/skills/<name>.md` (sin carpeta) es ignorado por Claude Code.
    expect(definiciones().filter((f) => /^\.claude\/skills\/[^/]+\.md$/.test(f))).toEqual([]);
  });

  it('los auditores son de solo lectura: sin Write ni Edit en `tools`', () => {
    const conEscritura: string[] = [];
    for (const archivo of AGENTES) {
      const { claves } = frontmatter(fuente(archivo));
      const tools = (claves.tools ?? '').split(',').map((t) => t.trim());
      // Sin `tools` hereda TODAS las herramientas, incluida Write: para un
      // agente que "reporta y no arregla" eso es la allowlist vacía al revés.
      if (tools.filter(Boolean).length === 0) conEscritura.push(`${archivo}: sin allowlist`);
      if (tools.includes('Write') || tools.includes('Edit')) {
        conEscritura.push(`${archivo}: puede escribir`);
      }
    }
    expect(conEscritura).toEqual([]);
  });
});

describe('docs/13-agentes.md dice lo que hay — cierra B-120', () => {
  const doc = fuente('docs/13-agentes.md');

  it('nombra todos los agentes y skills que existen', () => {
    // Entre backticks y no como substring: `automatizar` aparece en la prosa
    // ("qué se decidió no automatizar") y eso no es nombrar al skill.
    const nombres = [...AGENTES, ...SKILLS].map((a) => frontmatter(fuente(a)).claves.name!);
    expect(nombres.filter((n) => !doc.includes(`\`${n}\``))).toEqual([]);
  });

  it('no nombra agentes ni skills que ya no existen', () => {
    // El drift al revés: la doc promete un auditor que alguien borró.
    const existentes = new Set(
      [...AGENTES, ...SKILLS].map((a) => frontmatter(fuente(a)).claves.name!),
    );
    const prometidos = [...doc.matchAll(/`(auditor-[a-z-]+)`/g)].map((m) => m[1]!);
    expect([...new Set(prometidos)].filter((n) => !existentes.has(n))).toEqual([]);
  });
});

/**
 * La cuenta de salidas públicas, atada entre sus tres lugares — B-216.
 *
 * `src/lib/textoRedes.ts` (B-95) fue una salida pública desde que existió, y la
 * ficha del `auditor-privacidad` listaba **cuatro**. Ningún test podía fallar: el
 * módulo está bien cubierto por los suyos. Lo que estaba roto era la cadena de
 * invocación — el `description` del agente no nombraba el archivo, así que un
 * cambio que interpolara un campo nuevo en el posteo no lo despertaba, y si
 * alguien lo corría igual, el índice que usa para orientarse no incluía la salida
 * que debía mirar.
 *
 * Es la clase de B-88 aplicada a dos documentos: un productor y un consumidor que
 * derivan la misma lista por separado. Así que se ata acá, y de las tres formas
 * en que puede divergir:
 *
 * 1. las dos tablas tienen que enumerar las mismas salidas,
 * 2. cada archivo productor tiene que estar nombrado en el `description` (que es
 *    lo que decide si el agente se invoca solo),
 * 3. y el archivo productor tiene que existir.
 *
 * Lo que este test NO puede ver: que una salida **nueva** entre a las tablas. Eso
 * sigue siendo criterio, y es el punto 7 de "Cómo auditás" del propio agente.
 */
describe('la cuenta de salidas públicas no puede divergir — B-216', () => {
  const FICHA = '.claude/agents/auditor-privacidad.md';
  const SEGURIDAD = 'docs/07-seguridad.md';
  const SKILL_CAMPO_NUEVO = '.claude/skills/campo-nuevo/SKILL.md';

  /**
   * Las filas numeradas de la primera tabla del documento, con el archivo
   * productor de la última columna con contenido. Se corta en la primera línea
   * que no es fila: así una segunda tabla numerada más abajo no se mezcla.
   */
  const salidas = (
    relativo: string,
  ): { n: string; archivo: string; archivos: string[]; funciones: string[] }[] => {
    const filas: { n: string; archivo: string; archivos: string[]; funciones: string[] }[] = [];
    let empezo = false;
    for (const linea of fuente(relativo).split('\n')) {
      /*
       * El `\s*` inicial es por el skill `campo-nuevo`, donde la tabla va sangrada
       * adentro de un ítem de lista. En los otros dos archivos no cambia nada.
       *
       * **`\d+` y no `\d`** — B-109. Con un solo dígito, la fila `| 10 |` no
       * matcheaba y el barrido **cortaba ahí** (el `break` de abajo): las tres
       * tablas seguían coincidiendo entre sí porque las tres se cortaban en la
       * 9, así que la salida 10 quedaba sin atar y nada lo decía. Es el mismo
       * modo de falla que este describe existe para cerrar —un índice que
       * envejece en silencio— escondido en el parseo.
       */
      const m = /^\s*\|\s*(\d+)\s*\|(.+)$/.exec(linea);
      if (!m) {
        if (empezo) break;
        continue;
      }
      empezo = true;
      const celdas = m[2]!.split('|').map((c) => c.trim());
      const enBackticks = celdas.flatMap((c) => [...c.matchAll(/`([^`]+)`/g)].map((x) => x[1]!));
      // La celda del productor es la primera que nombra un archivo del repo.
      const archivo = enBackticks.find((x) => /^(?:src|functions)\//.test(x));
      /*
       * **Y todos los archivos de esa celda, no solo el primero — B-1161, B-1182.**
       * Hasta el 2026-09-23 este barrido tomaba el primer archivo como «el
       * productor». La fila 2 nombra tres (`calendario.js`, `handle-instagram.js`,
       * `geografia.js`) y la 5 dos: un archivo agregado a la celda y no al
       * `description` pasaba en verde, y un diff que tocara solo ése no despertaba
       * la auditoría. Es exactamente el agujero que las dos filas vinieron a tapar.
       * Al cerrarlo aparecieron **trece** archivos en celdas de productor que el
       * `description` no nombraba.
       *
       * MUTACIÓN PROBADA: sacar `functions/geografia.js` del `description` —el
       * tercer archivo de la fila 2— pasaba en verde con el barrido viejo y ahora
       * da rojo nombrando la salida.
       */
      const celdaProductor = celdas.find((c) => /`(?:src|functions)[/]/.test(c)) ?? '';
      const archivos = [
        ...new Set(
          [...celdaProductor.matchAll(/`((?:src|functions)\/[^`\s]+\.(?:m?[jt]sx?|astro|json))`/g)].map(
            (x) => x[1]!,
          ),
        ),
      ];
      /*
       * Y **las funciones que esa fila nombra**, que es la parte que la primera
       * versión de este chequeo no miraba — ver el `it` de abajo.
       */
      const funciones = enBackticks.filter((x) => /^[a-z][A-Za-z0-9]*$/.test(x));
      filas.push({ n: m[1]!, archivo: archivo ?? '(ninguno)', archivos, funciones });
    }
    return filas;
  };

  it('el barrido encuentra las dos tablas', () => {
    // Control positivo: si el parseo se rompiera, las comparaciones de abajo
    // pasarían comparando dos listas vacías entre sí. Desde M-8 las dos tablas
    // son la de `07-seguridad.md` y la del skill: la ficha la lee de 07.
    expect(salidas(SEGURIDAD).length).toBeGreaterThanOrEqual(4);
    expect(salidas(SKILL_CAMPO_NUEVO).length).toBeGreaterThanOrEqual(4);
    expect(salidas(SEGURIDAD).every((s) => s.archivo !== '(ninguno)')).toBe(true);
    expect(salidas(SEGURIDAD).some((s) => s.funciones.length > 0)).toBe(true);
  });

  /**
   * Las filas de la primera tabla contadas **con otra implementación**: desde la
   * primera línea que arranca con `| <número>` y mientras las líneas sigan siendo
   * de tabla. Existe para comparar contra el parseo de arriba: si el regex de
   * aquél deja de reconocer una fila, el loop **corta** y la lista sale más
   * corta, sin fallar.
   */
  const filasCrudas = (relativo: string): number => {
    const lineas = fuente(relativo).split('\n');
    const primera = lineas.findIndex((l) => /^\s*\|\s*\d/.test(l));
    if (primera === -1) return 0;
    let n = 0;
    for (let i = primera; i < lineas.length && /^\s*\|/.test(lineas[i] ?? ''); i++) n++;
    return n;
  };

  /**
   * La cuenta escrita en palabras, que es cómo la nombra la prosa. Vive en el
   * `describe` porque la usan dos casos: el de la prosa de cada archivo con
   * tabla propia, y el de `13-agentes.md`, que no tiene tabla y se mide contra
   * la de la ficha.
   */
  /*
   * Hasta 18 desde B-772, que numeró las seis páginas de texto. El ítem había
   * anticipado que este mapa era parte del cambio atómico —«más agregar
   * `trece`…`diecisiete` al `PALABRAS`, que hoy corta en 12 y **falla** en cuanto
   * una tabla pase de doce filas»— y así fue: se puso en rojo con «no hay palabra
   * para 18 salidas» antes que cualquier otra cosa.
   *
   * Llega hasta 20 y no hasta 18 a propósito: dos de colchón para que la próxima
   * fila no vuelva a frenar el cambio por el diccionario. Más allá de eso, que
   * frene está bien — una tabla de veinte filas es una señal por sí misma.
   */
  const PALABRAS: Record<number, string> = {
    5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho',
    9: 'nueve', 10: 'diez', 11: 'once', 12: 'doce',
    13: 'trece', 14: 'catorce', 15: 'quince', 16: 'dieciséis',
    17: 'diecisiete', 18: 'dieciocho', 19: 'diecinueve', 20: 'veinte',
    // B-901 — la tabla pasó a 21 con el directorio de librerías (el JSON + el
    // listado, y la ficha con su JSON-LD). El colchón que B-772 se había dejado
    // llegaba hasta 20 y se consumió entero: se agregan dos más, con la misma
    // lógica —que la próxima fila no vuelva a frenar el cambio por el
    // diccionario— y con el mismo límite escrito, que sigue valiendo: más allá de
    // esto, que frene está bien.
    21: 'veintiuna', 22: 'veintidós',
    // B-832 — la tabla pasó a 23 con el directorio de suscripciones literarias
    // (el JSON + el listado, y la ficha con su `Product`). El colchón de B-901
    // se consumió otra vez, así que se agrega uno más con la misma lógica.
    23: 'veintitrés', 24: 'veinticuatro',
    // B-833 — la tabla pasó a 25 con el directorio de lugares para eventos (el
    // JSON + el listado, y la ficha con su `Place`). El colchón de B-832 se
    // consumió otra vez, así que se agrega uno más con la misma lógica. Con la
    // Guía completa, la próxima fila ya no va a ser un directorio.
    25: 'veinticinco', 26: 'veintiséis',
    /*
     * B-960 — la tabla pasó a **28** con el directorio de bibliotecas: el JSON +
     * el listado, la ficha con su `Library`, y —por primera vez en un
     * directorio— **el formulario público numerado aparte**, porque es HTML
     * indexado que puede alcanzar Firebase y eso es una promesa distinta de la
     * de proyectar un documento.
     *
     * El colchón de B-833 se consumió otra vez. Y la nota de aquella tanda
     * («con la Guía completa, la próxima fila ya no va a ser un directorio»)
     * **resultó falsa**: la Guía tenía cuatro secciones y no tres. Se agrega uno
     * más con la misma lógica y sin volver a predecir cuál será la próxima.
     *
     * Y el 30 lo consumió B-897, que no es una salida nueva sino una vieja que
     * faltaba contar: `/guia` existía desde B-835 sin fila.
     */
    27: 'veintisiete', 28: 'veintiocho', 29: 'veintinueve', 30: 'treinta',
    /*
     * B-959 — la tabla pasó a **32** con las efemérides: el índice que baja la
     * home (con el renglón que lo lee) y la sección con la página de cada una.
     * Son las dos primeras salidas que no proyectan ni una actividad ni una
     * ficha de la Guía. Se agregan con colchón, como siempre.
     */
    31: 'treinta y una', 32: 'treinta y dos', 33: 'treinta y tres', 34: 'treinta y cuatro', 35: 'treinta y cinco', 36: 'treinta y seis',
    // B-2230 — las ferias de libros, la 37; con un colchón más.
    37: 'treinta y siete', 38: 'treinta y ocho',
  };

  /**
   * ¿El texto dice «N salidas» con esta palabra? Una sola implementación para
   * los dos casos que miden la prosa, y con **negritas opcionales alrededor del
   * número** — B-1941. El skill `campo-nuevo` escribía «Resolvé las **treinta**
   * salidas», y el regex exacto `palabra salidas` no la veía: los `**` quedan
   * entre el número y la palabra, así que la cuenta vieja sobrevivió en negrita
   * hasta que alguien la leyó a mano.
   *
   * Los asteriscos de adelante no necesitan nada: entre un `*` y una letra hay
   * frontera de palabra, así que la `\\b` de B-772 —«dieciocho» no contiene un
   * «ocho» suelto— sigue en su lugar y acepta las dos formas.
   */
  /*
   * El `(?<!y )` es la misma clase de B-772 con la cuenta en 35: «treinta y
   * cinco salidas» **contiene** «cinco salidas» con frontera de palabra, y el
   * chequeo acusaba al encabezado correcto. Una palabra que viene después de
   * «y » es la cola de un compuesto, no un número suelto.
   */
  const diceNSalidas = (texto: string, palabra: string): boolean =>
    new RegExp(`(?<!y )\\b${palabra}(?:\\*\\*)? salidas`, 'i').test(texto);

  it('el parseo no se come ninguna fila de la tabla', () => {
    /*
     * **El control que faltaba, y lo pidió B-109.** El parseo corta en la primera
     * línea que no reconoce (para no mezclar una segunda tabla numerada más
     * abajo), así que una fila que el regex no entiende **no falla: acorta la
     * lista**. Con `(\d)` en vez de `(\d+)`, la fila `| 10 |` no matcheaba y las
     * tres tablas seguían coincidiendo entre sí, cortadas todas en la 9 — la
     * salida 10 sin atar y ningún test en rojo. La numeración consecutiva
     * tampoco lo veía: 1..9 es consecutivo.
     *
     * Contar las filas con otra implementación sí lo ve, y ve cualquier fila que
     * el parseo deje de reconocer, no solo los dos dígitos.
     *
     * MUTACIÓN PROBADA: volver a `(\d)` pone este caso en rojo en los dos
     * archivos.
     */
    for (const archivo of [SEGURIDAD, SKILL_CAMPO_NUEVO]) {
      expect(
        salidas(archivo).length,
        `la tabla de ${archivo} tiene filas que el parseo no reconoce: el barrido cortó antes`,
      ).toBe(filasCrudas(archivo));
    }
  });

  it('la prosa de la ficha no nombra otro número de salidas que su propia tabla', () => {
    /*
     * **Lo encontró el `auditor-privacidad` sobre B-109, auditándose a sí mismo.**
     * Las tres tablas pasaron a diez filas y el test de arriba lo sostiene, pero
     * el **cuerpo** del contrato seguía diciendo «las ocho salidas», «son seis hoy
     * y una séptima cambia el mapa» y «tabla de campos tocados × las ocho
     * salidas» — que es el formato del reporte, o sea que el agente iba a resolver
     * menos celdas de las que hay. Ningún test barría la prosa, así que la
     * contradicción vivía en el mismo archivo que la tabla.
     *
     * Es la regla de B-244 aplicada a medias: si el índice envejece, el auditor
     * audita de menos.
     *
     * Lo que se afirma es la propiedad, no el número: **ninguna frase del archivo
     * puede decir «N salidas» con un N distinto al de su tabla**. Se exceptúan las
     * menciones a un subconjunto explicado (las «seis primeras celdas», que son
     * las salidas que reciben campos), porque ahí el número no habla del total.
     *
     * MUTACIÓN PROBADA: volver a poner «las ocho salidas» en cualquiera de los dos
     * archivos pone este caso en rojo nombrando la frase.
     *
     * **Y barre también el skill `campo-nuevo`** — B-1941. Tiene tabla propia (el
     * caso de arriba ya la contaba) pero su prosa quedaba afuera, y ahí vivía
     * «Resolvé las **treinta** salidas» con la tabla en treinta y dos. MUTACIÓN
     * PROBADA: volver a poner esa frase, en negrita, pone este caso en rojo.
     */
    /*
     * **Se miran los números de cinco para arriba**, y esa es la única concesión
     * que este chequeo hace: «las dos salidas» es una frase legítima y frecuente
     * en `07-seguridad.md` —el `events.json` y el evento de Calendar son un par
     * del que se habla todo el tiempo— igual que «las dos salidas borran de
     * verdad» o «contaba cuatro salidas y hay más». De cinco para arriba, en
     * cambio, no hay subconjunto del que se hable: un número así solo puede estar
     * hablando del total.
     */
    for (const archivo of [FICHA, SEGURIDAD, SKILL_CAMPO_NUEVO]) {
      // La ficha no tiene tabla propia desde M-8: su prosa se mide contra la de 07.
      const cuantas = salidas(archivo === FICHA ? SEGURIDAD : archivo).length;
      const correcta = PALABRAS[cuantas];
      expect(correcta, `no hay palabra para ${cuantas} salidas`).toBeDefined();

      const texto = fuente(archivo);
      const equivocadas = Object.entries(PALABRAS)
        .filter(([n]) => Number(n) !== cuantas)
        .map(([, palabra]) => palabra)
        /*
         * **`\\b` adelante, y hace falta de verdad desde B-772.** «dieciocho
         * salidas» **contiene** «ocho salidas», así que sin la frontera de
         * palabra este chequeo se acusaba a sí mismo: con la tabla en 18 filas
         * reportaba «dice ocho salidas» leyendo su propio encabezado correcto.
         *
         * Es un falso positivo que solo aparece cuando la cuenta cruza a los
         * «dieci-», o sea que estuvo latente desde el primer día y lo despertó el
         * crecimiento. Lo mismo le pasaría a «nueve» dentro de «diecinueve».
         */
        .filter((palabra) => diceNSalidas(texto, palabra));

      expect(
        equivocadas,
        `${archivo} dice «${equivocadas.join(', ')} salidas» y su tabla tiene ${cuantas} filas: ` +
          'el índice y la prosa del mismo archivo se contradicen, y el agente audita de menos',
      ).toEqual([]);
    }
  });

  it('ningún documento cita una «salida pública N» que no exista — B-782', () => {
    /*
     * **El drift que este lazo no podía ver.** `docs/12-sitio-publico.md` llamaba
     * a `/404` «la salida pública 13» cuando las tres tablas atadas tienen **doce**
     * filas y ninguna nombra a `/404`. No era un error de conteo: era la clase de
     * páginas que **no se numeran** —texto escrito a mano, sin ningún documento
     * proyectado— citada como si tuviera fila. Y eso importa porque **lo que decide
     * si el `auditor-privacidad` mira un archivo es que alguna tabla lo nombre**:
     * un número inventado hace creer que algo está cubierto cuando no lo está.
     *
     * Los casos de arriba atan la ficha, `07-seguridad.md`, el skill y
     * `13-agentes.md` **entre sí**, así que los cuatro pueden estar de acuerdo y un
     * quinto documento igual citar un número que no existe. Este barre **todos**
     * los `.md` versionados del repo contra la cantidad real de filas.
     *
     * MUTACIÓN PROBADA, las dos direcciones: escribir «El `/404` es la salida
     * pública 13 del sitio» en `docs/12-sitio-publico.md` deja este caso en rojo
     * nombrando el archivo y la cita; y las tres frases que hoy **cuentan** que
     * `docs/12` la llamaba así siguen en verde, porque el marcador está en la
     * misma oración.
     */
    const cuantas = salidas(SEGURIDAD).length;
    /*
     * `definiciones()` lista solo `.claude`, así que los `docs/` se piden aparte —
     * y son la mitad que importa: el drift original vivía en
     * `docs/12-sitio-publico.md`. `BACKLOG.md` y `CHANGELOG.md` quedan afuera a
     * propósito: son registros históricos, y ahí una cita a un número que ya no
     * existe **es** el registro.
     */
    const md = [
      ...definiciones().filter((f) => /\.md$/.test(f)),
      ...archivosDelRepo('docs').filter(
        (f) => /\.md$/.test(f) && !/^docs\/(BACKLOG|CHANGELOG)\.md$/.test(f),
      ),
    ];

    /*
     * **La única excepción, y es corta a propósito:** una cita que dice que el
     * número está mal *es* la documentación del arreglo. Los tres documentos
     * cuentan que `docs/12` llamaba a `/404` «la salida pública 13», y eso hay que
     * poder escribirlo — si no, la corrección de B-780 no se puede narrar y la
     * próxima persona vuelve a numerarla.
     *
     * Lo que la excepción NO permite es la cita usada como **referencia**, que es
     * la que hace creer que algo está cubierto. Se exige el marcador en la misma
     * oración, no en el párrafo.
     */
    const MARCADO_COMO_ERROR = /mal contada|no existe|llamaba|era esta clase|inventad/i;

    const citas: string[] = [];
    for (const archivo of md) {
      const texto = fuente(archivo);
      for (const patron of [/salidas? p[úu]blicas? (\d+)/gi, /\bsalida (\d+)\b/gi]) {
        for (const m of texto.matchAll(patron)) {
          if (Number(m[1]) <= cuantas) continue;
          // La oración: hasta el punto anterior y el siguiente.
          const desde = Math.max(0, texto.lastIndexOf('.', m.index) + 1);
          const hasta = texto.indexOf('.', m.index + m[0].length);
          const oracion = texto.slice(desde, hasta === -1 ? undefined : hasta);
          if (MARCADO_COMO_ERROR.test(oracion)) continue;
          citas.push(`${archivo}: «${m[0]}»`);
        }
      }
    }

    expect(
      citas,
      `hay ${cuantas} salidas numeradas y estos documentos citan una que no existe. ` +
        'Si la intención era numerar una página de texto, son cinco filas en tres ' +
        'archivos más el `PALABRAS` de este test, no un número suelto (B-772, B-654)',
    ).toEqual([]);
  });

  it('y `docs/13-agentes.md` tampoco, medido contra la tabla de 07 — B-124', () => {
    /*
     * **El cuarto lugar donde vive la cuenta, y el único que estaba afuera del
     * lazo.** `docs/13-agentes.md` decía «diez salidas públicas» en **cuatro**
     * frases mientras la ficha del agente, `07-seguridad.md` y el skill
     * `campo-nuevo` ya estaban en doce. Los otros tres se atan entre sí y
     * quedaban los tres en verde, así que el drift sobrevivió justo en el
     * documento que alguien lee para entender qué hacen los auditores y cuándo
     * corren — el que decide si se invoca al agente **a mano**.
     *
     * Es la misma clase que el `it` de arriba (un índice que envejece en
     * silencio) con una diferencia que obliga a un caso propio: este archivo
     * **no tiene tabla de salidas**, es prosa *sobre* la de la ficha. Así que la
     * referencia es la tabla de la ficha, no una suya.
     *
     * MUTACIÓN PROBADA: volver a poner «diez salidas» en cualquiera de las
     * cuatro frases pone este caso en rojo nombrando la palabra.
     */
    const AGENTES_DOC = 'docs/13-agentes.md';
    const cuantas = salidas(SEGURIDAD).length;
    expect(PALABRAS[cuantas], `no hay palabra para ${cuantas} salidas`).toBeDefined();

    const texto = fuente(AGENTES_DOC);
    // Control positivo: si el documento dejara de hablar de «N salidas», este
    // caso pasaría sin mirar nada. Tiene que decirlo con el número correcto.
    expect(
      diceNSalidas(texto, PALABRAS[cuantas]!),
      `${AGENTES_DOC} no dice «${PALABRAS[cuantas]} salidas» en ninguna parte: o cambió la ` +
        'redacción, o quedó sin declarar la cuenta y este chequeo dejó de medir algo',
    ).toBe(true);

    const equivocadas = Object.entries(PALABRAS)
      .filter(([n]) => Number(n) !== cuantas)
      .map(([, palabra]) => palabra)
      /*
         * **`\\b` adelante, y hace falta de verdad desde B-772.** «dieciocho
         * salidas» **contiene** «ocho salidas», así que sin la frontera de
         * palabra este chequeo se acusaba a sí mismo: con la tabla en 18 filas
         * reportaba «dice ocho salidas» leyendo su propio encabezado correcto.
         *
         * Es un falso positivo que solo aparece cuando la cuenta cruza a los
         * «dieci-», o sea que estuvo latente desde el primer día y lo despertó el
         * crecimiento. Lo mismo le pasaría a «nueve» dentro de «diecinueve».
         */
        .filter((palabra) => diceNSalidas(texto, palabra));

    expect(
      equivocadas,
      `${AGENTES_DOC} dice «${equivocadas.join(', ')} salidas» y la tabla de 07 tiene ` +
        `${cuantas} filas: quien lea el documento para saber qué auditar va a resolver menos ` +
        'celdas de las que hay',
    ).toEqual([]);
  });

  it('cada fila de la tabla tiene las columnas de su encabezado — B-1942', () => {
    /*
     * **La fila 30 de la ficha tenía tres columnas y las demás cuatro.** Le
     * faltaba la de «Test que la fija», así que el agente no tenía dónde mirar
     * qué red cubre `/guia`. Nada lo decía: el parseo de arriba toma la celda
     * del productor por contenido, no por posición, y una fila corta se lee
     * igual. Markdown tampoco se queja — la celda que falta se pinta vacía.
     *
     * Se mide en `07-seguridad.md` y en el skill. `07-seguridad.md` entró con
     * **B-1950**: su encabezado declaraba tres columnas y veintidós filas traían
     * cuatro —la de tests, sin título—, y las filas 1 a 10 no la tenían. Ahora
     * las treinta y dos tienen «Test que la fija». La ficha salió de este caso
     * con **M-8**: ya no copia la tabla, la lee de 07.
     *
     * **Las celdas se cortan en el `|` sin escapar**, que es como las corta
     * GitHub: un `|` adentro de backticks corta la celda igual, así que el que
     * va en el texto se escribe `\|` (la fila 6 de `07-seguridad.md` tenía un
     * `string | null` que partía la celda en dos).
     *
     * MUTACIÓN PROBADA: sacarle a la fila 3 de `07-seguridad.md` su celda de
     * tests pone este caso en rojo nombrando la fila.
     */
    const celdas = (linea: string): number =>
      linea.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).length;
    for (const archivo of [SEGURIDAD, SKILL_CAMPO_NUEVO]) {
      const lineas = fuente(archivo).split('\n');
      const encabezado = lineas.findIndex((l) => /^\s*\|\s*#\s*\|/.test(l));
      expect(encabezado, `${archivo} no tiene el encabezado «| # |» de la tabla`).toBeGreaterThan(-1);
      const esperadas = celdas(lineas[encabezado]!);
      const cortas: string[] = [];
      for (let i = encabezado + 2; i < lineas.length && /^\s*\|/.test(lineas[i] ?? ''); i++) {
        const n = celdas(lineas[i]!);
        if (n !== esperadas) cortas.push(`fila «${/^\s*\|\s*(\d+)/.exec(lineas[i]!)?.[1] ?? i}» con ${n}`);
      }
      expect(
        cortas,
        `${archivo}: el encabezado tiene ${esperadas} columnas y estas filas no`,
      ).toEqual([]);
    }
  });

  it('la numeración va de 1 a N sin saltos, o sea que el barrido no cortó antes', () => {
    /*
     * **El control que faltaba, y lo pidió B-109.** El parseo corta en la primera
     * línea que no es fila (para no mezclar una segunda tabla numerada de más
     * abajo), así que una fila que el regex no reconoce **no falla: acorta la
     * lista**. Con `(\d)` en vez de `(\d+)`, la fila `| 10 |` no matcheaba y las
     * tres tablas seguían coincidiendo entre sí, cortadas todas en la 9 — la
     * salida 10 sin atar y ningún test en rojo.
     *
     * Exigir la secuencia completa lo cierra para cualquier fila que el parseo no
     * entienda, no solo para los dos dígitos.
     */
    for (const archivo of [SEGURIDAD, SKILL_CAMPO_NUEVO]) {
      const numeros = salidas(archivo).map((s) => s.n);
      expect(
        numeros,
        `la tabla de ${archivo} se parseó con saltos: el barrido cortó antes de la última fila`,
      ).toEqual(numeros.map((_, i) => String(i + 1)));
    }
  });

  it('la ficha no volvió a copiar la tabla de salidas — M-8', () => {
    /*
     * **La tabla vivía dos veces, y ya había divergido.** La ficha tenía su
     * copia (43 KB, ~10.800 tokens por corrida del auditor, que es el de
     * `opus`) y `07-seguridad.md` la suya; los casos de este describe las
     * ataban entre sí fila por fila, y la de 07 había quedado sin la columna
     * de tests en nueve filas (B-1950). Desde M-8 la ficha **lee** la de 07.
     *
     * Este caso impide que la copia vuelva: una fila numerada en la ficha
     * significa que alguien la pegó de nuevo, y las dos empiezan a divergir el
     * mismo día. Lo que sí vive en la ficha es la lista de rutas que la
     * despiertan, que el `it` de abajo ata a esta tabla.
     */
    expect(filasCrudas(FICHA), 'la ficha tiene otra vez una tabla numerada').toBe(0);
    expect(fuente(FICHA)).toContain('docs/07-seguridad.md');
  });

  it('el número de salida que se atribuye cada barrido es el de su propia fila — B-600', () => {
    /*
     * **Lo pidió el `auditor-privacidad` sobre B-600, y es el agujero que dejó
     * pasar el error que él encontró.** El `describe` de cada salida en
     * `tests/salidas/` (M-12) se **titula** con su número
     * («§5, salida 9») y ese número no estaba atado a nada: los tres `it` de
     * arriba comparan las tres tablas **entre sí**, así que doce filas
     * coincidentes y un barrido rotulado con el número equivocado es verde.
     *
     * Pasó de verdad: el barrido del tríptico de la home nació rotulado «salida
     * 12», que en las tres tablas es la **analítica del sitio público**. Nada
     * fallaba, y quien grepeara `salida 12` para saber qué cubre el barrido de
     * GA4 encontraba el tríptico.
     *
     * Lo que se afirma es lo más simple que lo detecta: **el título del `describe`
     * y la fila que dice cubrir tienen que hablar de lo mismo** — al menos una
     * palabra propia del título aparece en el texto de esa fila. Las palabras
     * genéricas del vocabulario del índice quedan fuera de la cuenta, si no
     * cualquier fila matchearía con cualquier título.
     *
     * MUTACIÓN PROBADA: volver a rotular el `describe` del tríptico como «salida
     * 12» pone este caso en rojo nombrando el título y la fila.
     */
    // Desde M-12 (PRD 6) cada barrido es su archivo en `tests/salidas/`; el de la
    // ruta vieja es el índice, y no lleva `describe` de salidas.
    const BARRIDO = 'tests/salidas/';
    const fuenteDelBarrido = archivosDelRepo(BARRIDO)
      .filter((f) => f.endsWith('.test.ts'))
      .map((f) => fuente(f))
      .join('\n');

    /** El texto crudo de la fila `n` de la tabla de `07-seguridad.md`. */
    const filaCruda = (n: number): string => {
      const linea = fuente(SEGURIDAD)
        .split('\n')
        .find((l) => new RegExp(`^\\s*\\|\\s*${n}\\s*\\|`).test(l));
      return linea ?? '';
    };

    /** Sin acentos y en minúsculas: «página» y «pagina» son la misma palabra. */
    const plano = (t: string): string =>
      t
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    /*
     * El vocabulario compartido del índice. Están fuera porque aparecen en casi
     * todas las filas y en casi todos los títulos: con ellas adentro, el chequeo
     * pasaría siempre.
     */
    const GENERICAS = new Set([
      'barrido',
       'salida',
      'salidas',
      'productor',
      'diseno',
      'publico',
      'publica',
      'publicas',
      'centinelas',
      'centinela',
      'indice',
      'listado',
      'pagina',
      'paginas',
      'proyeccion',
      'formas',
      'cursar',
      'evento',
      'eventos',
      'datos',
      'texto',
      // Y las palabras de enlace, que con el umbral en tres letras entran solas.
      'del',
      'los',
      'las',
      'que',
      'hay',
      'por',
      'con',
      'dos',
      'una',
      'uno',
      'sus',
      'para',
    ]);

    const titulos = [...fuenteDelBarrido.matchAll(/describe\('([^']*salida (\d+)[^']*)'/g)].map(
      (m) => ({ titulo: m[1]!, n: Number(m[2]!) }),
    );

    // Control positivo: si el regex dejara de encontrar los títulos, la lista de
    // desalineados saldría vacía sin haber mirado nada.
    expect(titulos.length, `no se parsearon los títulos de ${BARRIDO}`).toBeGreaterThanOrEqual(5);

    const desalineados: string[] = [];
    for (const { titulo, n } of titulos) {
      const fila = plano(filaCruda(n));
      expect(fila, `la tabla de ${SEGURIDAD} no tiene una fila ${n}`).not.toBe('');

      /*
       * **Tres letras y no cinco**: «mes» es la palabra que identifica a la
       * salida 8 y con el umbral más alto ese título se quedaba sin ninguna
       * palabra propia, o sea sin chequeo. El costo es que hay que descartar las
       * palabras de enlace, que están en la lista de arriba.
       */
      const propias = [...plano(titulo).matchAll(/[a-z]{3,}/g)]
        .map((m) => m[0]!)
        .filter((w) => !GENERICAS.has(w));
      if (!propias.some((w) => fila.includes(w))) {
        desalineados.push(`«${titulo}» → la fila ${n} no habla de ${propias.join('/') || '(nada)'}`);
      }
    }

    expect(
      desalineados,
      'un barrido se atribuye un número de salida que en el índice es otra cosa. ' +
        'O el rótulo está mal, o falta la fila: las dos formas dejan el índice ' +
        'apuntando a la salida equivocada, y ningún otro chequeo lo ve.',
    ).toEqual([]);
  });

  it('y el skill `campo-nuevo` enumera las mismas — B-265', () => {
    /*
     * **Son tres lugares y este chequeo ataba dos.** Lo encontró el
     * `auditor-privacidad` sobre B-265: la tabla de `07-seguridad.md` y la ficha
     * del agente pasaron a siete salidas, y `.claude/skills/campo-nuevo/SKILL.md`
     * —que es **el** lugar donde alguien decide si un campo nuevo es público—
     * se quedó en seis. El skill tiene escrito «si agregás una salida, se agrega
     * acá en el mismo cambio», y eso es exactamente lo que un test tiene que
     * sostener en vez de pedirlo.
     *
     * Es la repetición de B-244, cuando la lista decía cuatro y faltaban el
     * posteo y la página indexada. La diferencia es el modo de falla: acá no se
     * filtra nada hoy, se rompe **el mecanismo que impide filtrar mañana** —el
     * campo nuevo se decide contra seis celdas y nadie decide la séptima.
     *
     * Se comparan los **números** y no los archivos: el skill nombra un solo
     * productor por fila a propósito (es un checklist, no un índice), así que
     * exigir la misma celda de archivo lo obligaría a repetir los cuatro de la
     * salida 1.
     *
     * MUTACIÓN PROBADA: sacar la fila 7 de la tabla del skill deja los otros dos
     * `it` de este describe en verde y este en rojo.
     */
    const SKILL = SKILL_CAMPO_NUEVO;
    const numeros = (rel: string) => salidas(rel).map((s) => s.n);
    expect(numeros(SKILL).length, 'no se parseó la tabla del skill').toBeGreaterThanOrEqual(4);
    expect(
      numeros(SKILL),
      'el skill `campo-nuevo` no enumera las mismas salidas que 07-seguridad.md: quien ' +
        'agregue un campo va a decidir una celda de menos, y el default de no decidir es ' +
        'publicar (§5.1)',
    ).toEqual(numeros(SEGURIDAD));
  });

  it('los disparadores de la ficha nombran todos los archivos productores', () => {
    // Es el punto que hace que el agente corresponda. Sin esto, la tabla puede
    // estar perfecta y `/audit` no lanzarlo nunca. Desde la decisión B del PRD 6
    // las rutas viven en el bloque del cuerpo y no en el `description`; lo que
    // se lee es lo mismo que lee `auditores-que-corresponden.mjs`.
    const declaracion = declaracionDeLaFicha(fuente(FICHA));
    const sinNombrar = salidas(SEGURIDAD)
      .flatMap((s) => s.archivos.map((archivo) => `salida ${s.n}: ${archivo}`))
      .filter((x) => !declaracion.includes(x.split(': ')[1]!));
    expect(sinNombrar, 'productores ausentes de «Los archivos que te despiertan»').toEqual([]);
    // Control positivo de la mitad nueva: la fila 2 nombra más de un archivo, y
    // si el barrido volviera a quedarse con el primero esto lo diría.
    expect(salidas(SEGURIDAD).find((s) => s.n === '2')!.archivos.length).toBeGreaterThan(1);
  });

  /**
   * Las rutas de la sección «Las puertas» de la ficha — B-819.
   *
   * Se derivan de la **tabla**, que es donde está escrito por qué cada una es una
   * puerta. Si la lista viviera solo en los disparadores, no habría dónde leer el
   * motivo; si viviera solo en la tabla, no dispararía nada. Los dos asertos de
   * abajo las atan.
   */
  const puertas = (ficha: string): string[] => {
    const src = fuente(ficha);
    const desde = src.indexOf('## Las puertas');
    if (desde === -1) return [];
    const hasta = src.indexOf('\n## ', desde + 4);
    const seccion = src.slice(desde, hasta === -1 ? undefined : hasta);
    /*
     * Solo las **filas de la tabla**, no la prosa de la sección. La prosa nombra a
     * propósito una puerta que queda **afuera** de la lista
     * (`formulario/autoguardado.ts`, con el argumento a favor y en contra escrito),
     * y un barrido de la sección entera la exigiría en el `description` — o sea
     * exigiría lo contrario de lo que la ficha decide. Lo cobró este mismo caso al
     * escribirlo.
     */
    return seccion
      .split('\n')
      .filter((l) => l.startsWith('| `'))
      .flatMap((l) => [...l.matchAll(/`((?:src|functions)\/[\w/.-]+)`/g)].map((m) => m[1]!));
  };

  it('los disparadores nombran también las puertas, no solo las productoras', () => {
    /*
     * **El agujero que este caso cierra.** El aserto de arriba deriva de la tabla
     * de salidas, así que solo cubre **productoras**. `src/lib/historial.ts` no
     * produce ninguna salida —es una puerta: escribe el documento y de ahí sale por
     * una productora que está bien— y los **dos últimos P1 de privacidad vivieron
     * ahí** (B-818 y B-819), con el disparo por nombre sin despertarse nunca.
     *
     * Se agregó al `description`, y sin este caso ese agregado no lo sostenía nada:
     * el día que alguien lo saque, ningún test se pone rojo. O sea el mismo modo de
     * falla que el agregado vino a cerrar, un nivel más arriba.
     */
    const nombradas = puertas(FICHA);
    // Control positivo: si el barrido de la sección dejara de encontrar rutas, el
    // `filter` de abajo pasaría contra una lista vacía.
    expect(nombradas.length, 'no se encontró la tabla de puertas en la ficha').toBeGreaterThanOrEqual(4);

    const declaracion = declaracionDeLaFicha(fuente(FICHA));
    const sinNombrar = nombradas.filter((p) => !declaracion.includes(p));
    expect(sinNombrar, 'puertas ausentes de los disparadores: no van a disparar nada').toEqual([]);
  });

  it('y todas las puertas que nombra existen', () => {
    const inexistentes = puertas(FICHA).filter(
      (p) => !existsSync(fileURLToPath(new URL(p, raiz))),
    );
    expect(inexistentes, 'la ficha nombra puertas que no existen').toEqual([]);
  });

  it('todos los archivos productores existen', () => {
    // `definiciones()` de arriba lista solo `.claude/`, así que acá se mira el
    // disco: los productores viven en `src/` y en `functions/`.
    const inexistentes = salidas(SEGURIDAD)
      .flatMap((s) => s.archivos)
      .filter((archivo) => !existsSync(fileURLToPath(new URL(archivo, raiz))));
    expect(inexistentes).toEqual([]);
  });

  /**
   * Los pares `archivo — función` de las celdas de productor — B-2030.
   *
   * El caso de arriba ata el **archivo** al disco; nada ataba la **función** al
   * archivo. Cuando M-9 partió `contenidoDelSitio.ts` y los doce
   * `indiceDeLibrerias`/`vistaDeLibrerias`/`caminosDeLibreria` y hermanas se
   * volvieron `indiceDeDirectorio(id)` y compañía en `contenidoDeLaGuia.ts`, las
   * filas 20 a 27 siguieron nombrando los viejos durante toda la tanda con todo en
   * verde: el archivo existía, así que el barrido no tenía de qué quejarse. Y el
   * `auditor-privacidad` lee esa celda para saber **qué** mirar.
   *
   * Solo se lee la forma de lista que la tabla usa para decir productores:
   * `` `archivo` — `a` (…), `b` y `c` `` — con los paréntesis salteados y la
   * lista cortada en el primer separador que no sea `,`, `y` o `+`. La prosa de
   * la celda nombra campos (`contactoDeQuienCargo`, `openingHours`) que no son
   * funciones, y un barrido de todos los backticks los exigiría como exports.
   *
   * «Definida» y no «exportada» a secas: `libreriasPublicadas` y hermanas son
   * `const` internas de `contenidoDelSitio.ts` y la fila las nombra a propósito,
   * porque ahí vive el `where` y el `.select()`. Un nombre que ya no existe en el
   * archivo falla igual, que es el modo de falla.
   *
   * MUTACIÓN PROBADA: volver a escribir `indiceDeLibrerias` en la fila 20 pone
   * este caso en rojo nombrando la salida, el archivo y la función.
   */
  const productoresNombrados = (): { n: string; archivo: string; funcion: string }[] => {
    const pares: { n: string; archivo: string; funcion: string }[] = [];
    let empezo = false;
    for (const linea of fuente(SEGURIDAD).split('\n')) {
      const m = /^\s*\|\s*(\d+)\s*\|(.+)$/.exec(linea);
      if (!m) {
        if (empezo) break;
        continue;
      }
      empezo = true;
      const celda = m[2]!.split(/(?<!\\)\|/).map((c) => c.trim()).find((c) => /`(?:src|functions)[/]/.test(c)) ?? '';
      const cabeza = /\*{0,2}`((?:src|functions)\/[^`\s]+\.(?:m?[jt]sx?|astro))`\*{0,2}\s+—\s+/g;
      for (const c of celda.matchAll(cabeza)) {
        let resto = celda.slice(c.index! + c[0].length);
        for (;;) {
          resto = resto.replace(/^\*{2}/, '');
          const item = /^`([A-Za-z_$][\w$]*)(?:\(\))?`/.exec(resto);
          if (!item) break;
          pares.push({ n: m[1]!, archivo: c[1]!, funcion: item[1]! });
          resto = resto.slice(item[0].length).replace(/^\*{2}/, '');
          // El paréntesis que sigue es comentario de la fila: se saltea entero,
          // sin contar los paréntesis que van adentro de un backtick.
          const abre = /^\s*\(/.exec(resto);
          if (abre) {
            let hondo = 0;
            let enCodigo = false;
            let i = abre[0].length - 1;
            for (; i < resto.length; i++) {
              const ch = resto[i];
              if (ch === '`') enCodigo = !enCodigo;
              else if (!enCodigo && ch === '(') hondo++;
              else if (!enCodigo && ch === ')' && --hondo === 0) break;
            }
            resto = resto.slice(i + 1).replace(/^\*{2}/, '');
          }
          const sep = /^\s*(?:,|y|\+)\s+/.exec(resto);
          if (!sep) break;
          resto = resto.slice(sep[0].length);
        }
      }
    }
    return pares;
  };

  it('cada función de una celda de productor está definida en el archivo que la nombra', () => {
    const pares = productoresNombrados();
    // Control positivo: la fila 20 dice `libreriaPublica` de `libreriaPublica.ts`,
    // y la 21, `caminosDeDirectorio` de `contenidoDeLaGuia.ts`.
    expect(pares).toContainEqual({ n: '20', archivo: 'src/lib/libreriaPublica.ts', funcion: 'libreriaPublica' });
    expect(pares.length).toBeGreaterThanOrEqual(40);
    const definida = (archivo: string, nombre: string): boolean => {
      const src = fuente(archivo);
      return (
        new RegExp(
          String.raw`(?:^|\n)\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|interface|type|enum)\s+${nombre}\b`,
        ).test(src) || new RegExp(String.raw`export\s*\{[^}]*\b${nombre}\b[^}]*\}`).test(src)
      );
    };
    const huerfanas = pares
      .filter((p) => !definida(p.archivo, p.funcion))
      .map((p) => `salida ${p.n}: ${p.archivo} — ${p.funcion}`);
    expect(
      huerfanas,
      'la tabla de 07-seguridad.md nombra funciones que su archivo no define: el auditor va a buscar lo que no existe',
    ).toEqual([]);
  });

  it('y también los tests que la tabla nombra — B-260', () => {
    /*
     * **La otra columna, que no se miraba.** El chequeo de arriba verifica los
     * productores (`src/`, `functions/`) y dejaba pasar los **tests**: B-260
     * renombró `tests/tarjeta-del-listado.test.ts` a
     * `tests/listado-del-sitio.test.ts` y dejó **ocho** referencias muertas
     * repartidas entre `docs/` y `.claude/` — el índice apuntando a un archivo que
     * no existe.
     *
     * No se perdió cobertura: el test nuevo conserva la garantía. Se perdió **el
     * índice**, que es exactamente el modo de falla que este archivo existe para
     * frenar — quien busque «quién verifica esto» encuentra un archivo que no está
     * y concluye que no lo verifica nadie. Lo encontró el `auditor-privacidad`.
     *
     * MUTACIÓN PROBADA: volver a poner `tests/tarjeta-del-listado.test.ts` en la
     * ficha hace fallar este caso.
     */
    // La ficha entera y las filas de la tabla de 07, que desde M-8 es la que
    // tiene la columna de tests. El resto de 07 queda afuera: su prosa cuenta
    // renombres viejos, y ahí nombrar un test que ya no existe es el registro.
    const filasDe07 = fuente(SEGURIDAD)
      .split('\n')
      .filter((l) => /^\s*\|\s*\d+\s*\|/.test(l))
      .join('\n');
    const nombrados = [...`${fuente(FICHA)}\n${filasDe07}`.matchAll(/`(tests\/[\w.-]+\.ts)`/g)].map(
      (m) => m[1]!,
    );
    // Control positivo: la ficha nombra tests de verdad, y si el regex dejara de
    // encontrarlos la lista de inexistentes saldría vacía sin haber mirado nada.
    expect(nombrados.length).toBeGreaterThan(5);

    const inexistentes = [...new Set(nombrados)].filter(
      (t) => !existsSync(fileURLToPath(new URL(t, raiz))),
    );
    expect(
      inexistentes,
      'la ficha nombra tests que no existen: el índice apunta a un archivo ' +
        'borrado o renombrado, y quien lo consulte va a concluir que esa salida ' +
        'no la verifica nadie.',
    ).toEqual([]);
  });
});

/**
 * Cada auditor etiqueta sus hallazgos como `medido` o `leído` — B-1162.
 *
 * **La regla es de redacción y la red solo ve que esté escrita.** Lo que no se
 * puede verificar acá es que un reporte la cumpla: eso lo lee quien prioriza.
 * Lo que sí se puede, y es lo que se rompe callado, es que un auditor **no la
 * tenga**: un cuarto `auditor-*.md` que nace copiando una ficha vieja, o una
 * reescritura de «Qué devolvés» que se come la sección. Por eso se recorren las
 * fichas que hay en disco y no una lista a mano — la lista a mano es la que se
 * queda con tres el día que haya cuatro.
 *
 * Se pide lo que hace a la regla: las dos etiquetas con nombre, y la
 * consecuencia —que un `leído` no sale con la prioridad del efecto—, porque sin
 * ella la etiqueta sería decorativa.
 *
 * MUTACIÓN PROBADA: borrar la sección `### Medido o leído` de
 * `auditor-trampas.md`, o sacarle la frase «no sale con la», pone este caso en
 * rojo nombrando esa ficha.
 */
describe('cada auditor dice si un hallazgo es medido o leído — B-1162', () => {
  const AUDITORES_EN_DISCO = AGENTES.filter((f) => /\/auditor-[^/]+\.md$/.test(f));

  it('hay auditores que mirar (si esto da 0, cambió dónde viven)', () => {
    expect(AUDITORES_EN_DISCO.length).toBeGreaterThanOrEqual(3);
  });

  it('las fichas tienen la sección, las dos etiquetas y la consecuencia', () => {
    const sinRegla = AUDITORES_EN_DISCO.filter((f) => {
      const src = fuente(f);
      const desde = src.indexOf('### Medido o leído (B-1162)');
      if (desde === -1) return true;
      const seccion = src.slice(desde);
      const etiquetas = seccion.includes('**`medido`**') && seccion.includes('**`leído`**');
      const consecuencia = /no\s+sale\s+con\s+la\s+(severidad|prioridad)\s+que\s+afirma\s+el\s+efecto/.test(
        seccion,
      );
      return !(etiquetas && consecuencia);
    });
    expect(
      sinRegla,
      'estas fichas no tienen la regla de B-1162: un hallazgo que afirma que algo ' +
        'se ve tiene que decir si se reprodujo o si se dedujo leyendo',
    ).toEqual([]);
  });
});

/**
 * `/audit` junta los hallazgos con la columna medido/leído, y uno `leído` no
 * frena por sí solo — B-1710, sobre D-1045.
 *
 * Los auditores etiquetan cada hallazgo (el `describe` de arriba), pero quien
 * decide qué frena es el skill: si la tabla que arma no tiene la columna, la
 * etiqueta se pierde justo en el paso donde se usa, y un P0 deducido leyendo
 * frena igual que uno reproducido. Se pide lo que hace a la regla: la columna en
 * el encabezado de la tabla, y la frase que dice que un `leído` no frena.
 *
 * MUTACIÓN PROBADA: sacar `| Base ` del encabezado de la tabla del §4 del skill,
 * o la frase «no frena por sí solo» del §5, pone este caso en rojo.
 */
describe('/audit junta con la columna medido/leído y un leído no frena solo — B-1710', () => {
  const SKILL = '.claude/skills/audit/SKILL.md';

  it('la tabla de hallazgos tiene la columna `Base`', () => {
    const src = fuente(SKILL);
    const encabezados = src.split('\n').filter((l) => /^\|\s*Severidad\s*\|/.test(l));
    expect(encabezados.length, 'el skill ya no tiene la tabla del §4').toBeGreaterThan(0);
    expect(
      encabezados.every((l) => /\|\s*Base\s*\|/.test(l)),
      'la tabla del §4 de /audit perdió la columna medido/leído de D-1045',
    ).toBe(true);
  });

  it('dice que un hallazgo `leído` no frena por sí solo, y cómo se sube a `medido`', () => {
    const src = fuente(SKILL);
    const desde = src.indexOf('## 5 · Decidir');
    expect(desde, 'el skill ya no tiene el §5').toBeGreaterThan(-1);
    const decidir = src.slice(desde);
    expect(decidir).toMatch(/hallazgo\s+`leído`\s+no\s+frena\s+por\s+sí\s+solo/);
    expect(decidir).toMatch(/pasa\s+a\s+`medido`/);
  });
});
