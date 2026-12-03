/**
 * **Todo script que escribe con `--aplicar` exige `--produccion` para apuntar
 * afuera del emulador** — B-630.
 *
 * ── Por qué es un test y no una convención escrita ────────────────────────
 * La regla existía —`docs/05-patrones.md` § «Idempotencia en los scripts»: los
 * scripts tienen guardas de entorno en las dos direcciones— y **nada la
 * verificaba**. El `auditor-trampas` la había encontrado faltando una vez
 * (`limpiar-imagenes-huerfanas.mjs` no la tenía, comparado contra
 * `seed-emulador.mjs` y `preparar-produccion.mjs`), o sea que ya se olvidó una
 * vez y el modo de falla es el peor posible: **el script corre y borra**.
 *
 * El olvido no es hipotético ni raro. Es exactamente el momento en que alguien
 * quiere probar el barrido «antes de confiar en la Function real» —lo que el §10
 * del `CLAUDE.md` pide hacer— y se olvida de exportar el host del emulador. Sin
 * la guarda, ese olvido apunta a producción y borra sin papelera.
 *
 * ── Se verifica la clase y no los scripts de hoy ──────────────────────────
 * La lista sale de `scripts/`: **todo** `.mjs` que acepte `--aplicar` tiene que
 * traer la guarda. Así el próximo entra al chequeo sin que nadie lo agregue, que
 * es el único orden en que esto sirve — y se comprobó al escribirlo: el barrido
 * encontró un tercero que nadie había mirado (`optimizar-imagenes.mjs`) y que no
 * la tenía.
 *
 * Es un chequeo **sobre el fuente**, y eso tiene un límite que conviene escribir:
 * verifica que la guarda **esté**, no que funcione. Que funciona se verificó a
 * mano contra el emulador al escribir cada script (el ida y vuelta está en
 * `docs/08-operacion.md`); lo que este test impide es que desaparezca.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { sinComentarios } from '../scripts/sin-comentarios.mjs';

const raiz = (rel: string): string => `${process.cwd()}/${rel}`;

const scripts = (): string[] =>
  readdirSync(raiz('scripts'))
    .filter((f) => f.endsWith('.mjs'))
    .map((f) => `scripts/${f}`);

/**
 * Los que **escriben**: aceptan `--aplicar`.
 *
 * «Escriben» y no «borran», y la diferencia la trajo un hallazgo: el barrido
 * encontró un tercero, `optimizar-imagenes.mjs`, que no borra —**reescribe todos
 * los objetos del bucket**— y no tenía la guarda. No es más benigno: un
 * `--aplicar` con el host del emulador sin exportar pasa el pipeline entero por
 * las imágenes de producción, y con el `sharp` de la máquina de quien lo corre y
 * no el de la Function. Así que el criterio de este archivo es el flag, no el
 * verbo.
 */
const losQueEscriben = (): { rel: string; src: string }[] =>
  scripts()
    .map((rel) => ({ rel, src: readFileSync(raiz(rel), 'utf8') }))
    .filter(({ src }) => src.includes("includes('--aplicar')"));

describe('las guardas de los scripts que escriben — B-630', () => {
  it('hay scripts que escriben, y son los que se esperan', () => {
    /*
     * Control positivo: si el detector dejara de encontrarlos —porque alguien
     * cambió cómo se lee el flag— los casos de abajo pasarían sin verificar nada,
     * que es la forma en que un barrido miente.
     *
     * Se afirma el conjunto y no solo la cantidad: un script nuevo que escriba
     * pone esto en rojo, y eso es a propósito. Es el momento de mirar si tiene la
     * guarda, no un mes después.
     *
     * Y **así apareció el tercero**: `optimizar-imagenes.mjs` estaba en la lista y
     * no en las expectativas, y al mirarlo no tenía la guarda. Es la primera cosa
     * que este chequeo encontró, antes de existir del todo.
     */
    expect(losQueEscriben().map((s) => s.rel).sort()).toEqual([
      // B-838 — la retención de propuestas rechazadas. Entró por esta puerta,
      // que es para lo que está: apareció acá en rojo el día que se escribió, y
      // ahí se miró si traía la guarda.
      'scripts/borrar-propuestas-vencidas.mjs',
      // B-2168 — los contactos cargados en el campo equivocado. Trae la guarda
      // de los dos flags; no toca Calendar, pero escribe en producción igual.
      'scripts/corregir-contactos-mal-cargados.mjs',
      // B-2224 — la importación de las efemérides del relevamiento. Solo crea
      // (no pisa ni borra), pero crea 296 documentos que el sitio publica.
      'scripts/importar-efemerides.mjs',
      'scripts/limpiar-imagenes-huerfanas.mjs',
      'scripts/limpiar-versiones-huerfanas.mjs',
      'scripts/optimizar-imagenes.mjs',
      /*
       * B-976 — la reubicación de los barrios que eran provincias. Entró por esta
       * puerta como todos: apareció acá en rojo el día que se escribió.
       *
       * Es el que **más** dispara de la lista: reescribe 58 actividades, o sea una
       * versión del §12 cada una **y** los eventos de Calendar de todas sus
       * sesiones (`modalidades` y `sede` están en la guarda del §7.1). La guarda
       * de los dos flags le corresponde entera y con margen.
       */
      /*
       * B-2185 — el `searchText` sin los links de reunión, para lo guardado
       * antes del arreglo. Escribe solo ese campo: ni versión ni Calendar.
       */
      'scripts/recalcular-search-text.mjs',
      'scripts/reubicar-barrios.mjs',
      /*
       * B-919 / D-690 — el backfill de `ciudades`. Entró por esta puerta como
       * los otros dos: apareció acá en rojo el día que se escribió. Escribe en
       * **cada actividad del catálogo** que no tenga el campo al día, así que la
       * guarda de los dos flags le corresponde entera.
       */
      'scripts/sembrar-ciudades.mjs',
      /*
       * B-2230 — las ocho ferias de libros del GCBA. Solo crea (no pisa ni
       * borra), pero crea fichas publicadas y puede sumar barrios a la lista:
       * la guarda de los dos flags le corresponde igual.
       */
      'scripts/sembrar-ferias.mjs',
      // B-950 — el backfill de la geografía de las sedes.
      'scripts/sembrar-geografia.mjs',
      // B-888 / D-660 — el sembrado del índice de slugs. Entró por esta puerta
      // igual que el de retención: apareció acá en rojo el día que se escribió.
      // Escribe siempre y además **borra** con `--reparar`, así que la guarda de
      // los dos flags le corresponde entera.
      'scripts/sembrar-slugs.mjs',
      // B-2178 — junta los organizadores que son la misma casa. Reescribe el
      // `organizador` de unas 60 actividades, con versión del §12 y un update de
      // Calendar por sesión en las publicadas (el nombre va en la descripción).
      'scripts/unir-organizadores.mjs',
      /*
       * B-975 — el vocabulario de lugar que las actividades ya usan. Entró por
       * esta puerta como todos los anteriores: apareció acá en rojo el día que se
       * escribió, y ahí se miró si traía la guarda.
       *
       * Es el que **menos** escribe de la lista —tres documentos de `/opciones/*`,
       * ninguna actividad, así que ni versiones del §12 ni llamadas a Calendar— y
       * la guarda le corresponde igual: lo que escribe es un vocabulario que el
       * sitio publica en el `events.json` (§4.4), y equivocarse de base lo mete
       * en producción.
       */
      'scripts/vocabulario-desde-actividades.mjs',
    ]);
  });

  it('cada uno aborta si `--aplicar` apunta afuera del emulador sin `--produccion`', () => {
    /*
     * Las tres piezas que hacen a la guarda, y las tres tienen que estar:
     * detectar el emulador por su variable de entorno, pedir el `--produccion`
     * explícito, y **cortar** (`process.exit`) en vez de seguir con un aviso.
     *
     * MUTACIÓN PROBADA: sacarle el `process.exit(1)` a cualquiera de los dos deja
     * este caso en rojo nombrando el archivo.
     */
    for (const { rel, src } of losQueEscriben()) {
      expect(src, `${rel}: no detecta el emulador por variable de entorno`).toMatch(
        /process\.env\.(FIRESTORE|FIREBASE_STORAGE)_EMULATOR_HOST/,
      );
      expect(src, `${rel}: no pide el --produccion explícito`).toContain("includes('--produccion')");
      // El corte, y con código distinto de 0: un script que avisa y sigue
      // escribiendo es peor que uno sin guarda, porque parece cuidado.
      expect(src, `${rel}: no corta con process.exit(1)`).toContain('process.exit(1)');
    }
  });

  /**
   * **La guarda propia del barrido de retención: los dos destinos tienen que ser
   * el mismo** — lo trajo el `auditor-privacidad`.
   *
   * Es el único script que borra en Firestore **y** en Storage, así que puede
   * apuntar a dos lados a la vez. La primera versión miraba una sola mezcla
   * (Firestore en el emulador, Storage en producción) y dejaba pasar la de al
   * lado, que es peor: con Firestore en producción y Storage en el emulador, el
   * `delete({ ignoreNotFound: true })` no encuentra nada y **no falla**, así que
   * el orden «objeto primero» no protege — se borra el documento real y la foto
   * del tercero sobrevive sin referencia, con el informe diciendo que la borró.
   *
   * Por eso la guarda es de **coherencia y no de dirección**, y `--produccion` no
   * la levanta: ese flag confirma el destino, no autoriza dos.
   *
   * MUTACIÓN PROBADA: volviendo a la condición vieja
   * (`enEmulador && !storageEnEmulador && !confirmaProduccion`), este caso se
   * pone rojo.
   */
  it('el barrido que borra en los dos lados exige que los dos apunten al mismo', () => {
    const src = readFileSync(raiz('scripts/borrar-propuestas-vencidas.mjs'), 'utf8');
    expect(src).toContain('enEmulador !== storageEnEmulador');
    // Y la guarda no cuelga de `--produccion`: si lo hiciera, el flag que
    // confirma el destino estaría autorizando dos destinos distintos.
    const guarda = sinComentarios(src).slice(
      sinComentarios(src).indexOf('enEmulador !== storageEnEmulador'),
    );
    expect(guarda.slice(0, guarda.indexOf(')'))).not.toContain('confirmaProduccion');
  });

  it('y el default de cada uno es NO escribir', () => {
    /*
     * La otra mitad de la decisión, y la que hace usable a la primera: sin
     * `--aplicar` el script informa. Si el default fuera escribir, la guarda de
     * arriba sería lo único entre un `node scripts/…` distraído y la pérdida de
     * datos.
     *
     * Se busca la frase que imprimen, que es la que ve quien los corre.
     */
    for (const { rel, src } of losQueEscriben()) {
      // «no borra» o «no escribe», que es lo que imprime cada uno según lo que
      // haga. Lo que se exige es que el modo por defecto **se anuncie**.
      expect(src, `${rel}: no anuncia que el default no escribe`).toMatch(
        /informar \(no (borra|escribe)\)/,
      );
    }
  });

  it('los dos barridos no reimplementan la decisión: la importan de `functions/`', () => {
    /*
     * **La propiedad que hace que el script en seco valga algo.** Si el script
     * tuviera su propia copia de «qué borrar», mostraría un plan que la Function
     * no ejecuta — y mirarlo antes de confiar en la Function real no probaría
     * nada. Es la razón por la que las dos mitades puras viven en `functions/` y
     * reciben el `db`/los objetos por parámetro.
     *
     * Aplica a **los dos barridos** y no a los tres: `optimizar-imagenes.mjs` no
     * espeja ninguna decisión programada —pasa por el pipeline las imágenes que
     * ya estaban en el bucket antes de que la Function existiera, o sea que su
     * trabajo es justamente el que ninguna Function va a hacer— así que no hay
     * decisión que importar. La lista está acá y no en un `filter` para que el
     * día que eso cambie haya que venir a decidirlo.
     */
    const ESPEJAN_UNA_FUNCTION = [
      'scripts/borrar-propuestas-vencidas.mjs',
      'scripts/limpiar-imagenes-huerfanas.mjs',
      'scripts/limpiar-versiones-huerfanas.mjs',
    ];
    for (const { rel, src } of losQueEscriben().filter((s) => ESPEJAN_UNA_FUNCTION.includes(s.rel))) {
      expect(src, `${rel}: no importa la decisión de functions/`).toMatch(
        /from '\.\.\/functions\/(limpieza-(imagenes|versiones)|retencion)\.js'/,
      );
      expect(src, `${rel}: parece tener su propia decisión`).not.toMatch(
        /const (decidirLimpieza|decidirPurga) =/,
      );
    }
    // Control: la lista no puede quedarse corta en silencio.
    expect(ESPEJAN_UNA_FUNCTION.every((r) => losQueEscriben().some((s) => s.rel === r))).toBe(true);
  });
});

describe('todo script que puede tocar producción dice contra qué está apuntando — B-810', () => {
  /**
   * **La doc lo afirmaba y uno de los siete no lo hacía.**
   * `docs/08-operacion.md` dice que estos scripts «anuncian el objetivo (EMULADOR
   * o PRODUCCIÓN) antes de escribir», y `set-admin-claim.mjs` era el que no —
   * justamente el que le da permiso de escritura a una cuenta real.
   *
   * Lo encontró el dueño de la forma más cara: corrió `npm run admin:claim` —que
   * apunta al **emulador**— contra una cuenta de producción, y lo único que vio
   * fue el `USER_NOT_FOUND` crudo del SDK con veinte líneas de stack, que **no
   * dice contra qué proyecto miró**.
   *
   * Los dos comandos existen precisamente para que nadie le dé admin a una cuenta
   * real creyendo estar en local (`08-operacion.md`), y sin el anuncio esa
   * separación no se puede verificar desde afuera.
   *
   * Es de clase: cualquier script nuevo que decida entre emulador y producción
   * entra solo.
   */
  /**
   * Los que **eligen** objetivo, y no los que exigen uno.
   *
   * El detector es `enEmulador`, que es la variable con la que los siete lo
   * deciden. **Buscar la variable de entorno era demasiado ancho**, y el primer
   * intento lo demostró: agarraba `build-contra-emulador.mjs`,
   * `seed-emulador.mjs` y `preparar-produccion.mjs`, que **no deciden nada** —
   * corren contra un solo lado y se niegan a arrancar si no está—. Un script que
   * no puede equivocarse de objetivo no tiene nada que anunciar, y pedirle el
   * anuncio sería ruido que se aprende a ignorar (B-180).
   */
  const DECIDEN_OBJETIVO = (): { rel: string; src: string }[] =>
    scripts()
      .map((rel) => ({ rel, src: readFileSync(raiz(rel), 'utf8') }))
      .filter(({ src }) => /\benEmulador\b/.test(src));

  it('hay scripts que eligen objetivo, y son los que se esperan', () => {
    // Control positivo: sin esto, un cambio en cómo se lee el entorno dejaría el
    // caso de abajo iterando sobre una lista vacía y pasando en verde.
    const rels = DECIDEN_OBJETIVO().map(({ rel }) => rel);
    expect(rels.length, 'ningún script decide entre emulador y producción').toBeGreaterThan(5);
    // El que trajo el ítem tiene que estar en la lista, si no el caso de abajo no
    // lo está mirando.
    expect(rels).toContain('scripts/set-admin-claim.mjs');
  });

  it('cada uno nombra EMULADOR y PRODUCCIÓN antes de escribir', () => {
    /*
     * **Se mira el código y no los comentarios**, y eso lo cobró la mutación: la
     * primera versión de este caso buscaba las dos palabras en el archivo entero
     * y **pasaba con el anuncio borrado**, porque el docblock que explica el
     * arreglo las nombra. Un chequeo que da verde con el bug puesto es peor que
     * no tenerlo — es la misma lección que B-799 dejó para el hook.
     *
     * `sinComentarios` es el mismo saneador que usa la huella de auditoría
     * (B-794), importado en vez de copiado.
     *
     * MUTACIÓN PROBADA: sacar el `console.log` del objetivo de
     * `scripts/set-admin-claim.mjs` deja este caso en rojo nombrando el archivo.
     */
    /*
     * **Y se pide el `console.log` del rótulo, no las palabras sueltas** — la
     * mutación lo cobró por segunda vez: con el anuncio borrado el archivo
     * seguía teniendo «EMULADOR» y «PRODUCCIÓN» en el **código** del mensaje de
     * error, así que el chequeo pasaba igual. Lo que se exige es la forma que los
     * siete comparten: un `console.log` con un rótulo (`Objetivo:` o
     * `Firestore:`) y los dos valores posibles al lado.
     */
    const mudos = DECIDEN_OBJETIVO().filter(({ src }) => {
      const codigo = sinComentarios(src);
      const anuncio = /console\.log\([^;]*(?:Objetivo|Firestore):[^;]*(?:EMULADOR|PRODUCCIÓN)/.test(
        codigo,
      );
      return !(anuncio && codigo.includes('EMULADOR') && codigo.includes('PRODUCCIÓN'));
    });
    expect(
      mudos.map(({ rel }) => rel),
      'no dicen contra qué apuntan: quien se equivoca de comando no tiene ninguna señal',
    ).toEqual([]);
  });

  it('y el claim explica el `user-not-found` en vez de tirar el error crudo', () => {
    /*
     * Las dos causas reales, en el orden en que conviene revisarlas: el comando
     * equivocado (`admin:claim` vs `admin:claim:prod`) y **la cuenta que todavía
     * no existe** — con Google el usuario nace en el primer login, que es el orden
     * al revés del intuitivo y la mitad que más se olvida.
     */
    const src = readFileSync(raiz('scripts/set-admin-claim.mjs'), 'utf8');
    expect(src).toContain("'auth/user-not-found'");
    expect(src, 'no nombra el otro comando').toContain('admin:claim:prod');
    expect(src, 'no nombra el primer login').toMatch(/PRIMER LOGIN|primer login/);
  });
});

describe('el gate de pre-push cuenta bien sus pasos — D-560', () => {
  /*
   * **Un contador hardcodeado contra una lista que cambia.** El helper `paso()`
   * de `verificar-todo.sh` imprime `[n/TOTAL]` con el TOTAL escrito a mano, y los
   * pasos son las llamadas a `paso`. Sacar uno —lo que hizo D-560 con el séptimo,
   * el que exigía los auditores— deja el total viejo, y el gate termina diciendo
   * «[6/7] pasaron» con seis pasos de seis. Es cosmético, pero es la clase de
   * mentira que este repo persigue en la doc: un número que afirma algo que ya no
   * es cierto, y que nadie va a mirar de nuevo.
   *
   * Pasó tal cual: el `[6/7]` sobrevivió al borrado del paso 7 y se vio recién en
   * la salida del push.
   */
  const gate = (): string => readFileSync(raiz('scripts/verificar-todo.sh'), 'utf8');

  it('el total que imprime es la cantidad de pasos que corre', () => {
    const src = gate();

    const total = /\[%d\/(\d+)\]/.exec(src)?.[1];
    expect(total, 'no se encontró el contador `[%d/N]` en el helper `paso()`').toBeDefined();

    /*
     * Se cuentan las **invocaciones**, salteando la definición del helper. Sobre
     * el fuente sin comentarios, porque un `paso 'algo'` nombrado dentro de un
     * docblock explicativo no es un paso que corra — es justo lo que
     * `sin-comentarios.mjs` está para distinguir.
     */
    const invocaciones = [...sinComentarios(src).matchAll(/(?:^|;|\s)paso '/g)].length;

    // Control positivo: si el regex dejara de encontrar las invocaciones, la
    // comparación de abajo pasaría contra un cero y no verificaría nada.
    expect(invocaciones).toBeGreaterThanOrEqual(5);
    expect(Number(total), `el helper dice /${total} y hay ${invocaciones} pasos`).toBe(
      invocaciones,
    );
  });

  it('y no volvió a exigir los auditores, que es lo que se sacó', () => {
    // La otra mitad de D-560, del lado del script. `red-de-contencion.test.ts`
    // lo afirma también; acá vale porque este archivo es el que mira los scripts,
    // y el que alguien va a leer si toca `verificar-todo.sh`.
    expect(gate()).not.toContain('hook-auditores');
  });
});

/**
 * **Todo el código que se deploya como Function parsea** — B-887.
 *
 * ── Por qué esto existe, y por qué no existía ─────────────────────────────
 * El 2026-09-11 se pushó `functions/frescura-trigger.js` con un `import` metido
 * **adentro** de un bloque `import { … }` multilínea. La suite completa pasó
 * —4.373 casos—, `tsc --noEmit` salió limpio, y **los seis pasos del gate de
 * pre-push dieron verde**. El deploy murió con `SyntaxError: Unexpected reserved
 * word` y el sitio se quedó sin Functions nuevas.
 *
 * El motivo de la ceguera es estructural y no un descuido: **nadie importa los
 * triggers.** Los módulos puros (`retencion.js`, `rebuild.js`, `frescura.js`) sí
 * los importan los tests, así que un error de sintaxis ahí se ve en el acto;
 * pero el archivo del trigger es el pegamento —lo carga solo el runtime de Cloud
 * Functions— y lo que el repo hace con él es **leerlo como texto**
 * (`clases-de-bug.test.ts` recorre su cuerpo con expresiones regulares). Un
 * `readFileSync` no parsea nada: un archivo roto se lee igual de bien que uno
 * sano.
 *
 * O sea que el corte puro/pegamento de B-77 —que es lo que hace testeable a este
 * proyecto— dejó justo del lado no testeado a los archivos que ningún test toca,
 * y el primer lector real es el deploy.
 *
 * ── Por qué acá y no en el gate ───────────────────────────────────────────
 * Porque un test corre en los dos workflows, en el gate de pre-push y en la
 * máquina de quien escribe, y el gate solo en los dos últimos. Y porque el
 * arreglo tiene que llegar **antes** de empujar, no después de que el deploy
 * falle: el costo de este bug no fue el error, fue enterarse quince minutos
 * tarde y con el sitio a medio publicar.
 */
describe('todo el código que se deploya parsea — B-887', () => {
  const archivos = readdirSync(new URL('../functions/', import.meta.url))
    .filter((f) => f.endsWith('.js'))
    .sort();

  it('hay archivos que mirar, y están todos', () => {
    // El control positivo: si el filtro deja de encontrarlos, el `for` de abajo
    // pasa sin haber parseado nada — la cobertura falsa que este repo persigue.
    expect(archivos.length, 'el barrido dejó de encontrar los archivos').toBeGreaterThan(10);
    expect(archivos).toContain('frescura-trigger.js');
    expect(archivos).toContain('index.js');
  });

  it.each(archivos)('%s parsea como módulo de JavaScript', (archivo) => {
    const ruta = fileURLToPath(new URL(`../functions/${archivo}`, import.meta.url));
    // `node --check` es el mismo parser que va a leer el archivo en el runtime,
    // y por eso se usa éste y no un regex: la pregunta es literalmente «¿esto lo
    // puede cargar Node?».
    expect(() => execFileSync(process.execPath, ['--check', ruta], { stdio: 'pipe' })).not.toThrow();
  });
});

/**
 * **El emulador de CI tiene que correr en el MISMO proyecto que los tests** —
 * B-894.
 *
 * ── Lo que costó, medido ──────────────────────────────────────────────────
 * `push-main.yml` levantaba el emulador con `--project agenda-literaria` y
 * `vitest.config.ts` inyecta `PUBLIC_FIREBASE_PROJECT_ID` con el id derivado del
 * checkout (`agenda-literaria-<huella>`, B-219). Con el desajuste, el emulador de
 * Auth busca la cuenta en **su** proyecto y no la encuentra, así que el ID token
 * sale **sin los claims de `setCustomUserClaims`** y sin el `email` /
 * `email_verified` del registro.
 *
 * El modo de falla es el peor de los dos posibles: **todo lo que la regla NIEGA
 * sigue dando verde** —un token sin claims tiene que ser rechazado, y lo es— y
 * **se cae únicamente lo que OTORGA**. O sea que el desajuste no rompe la suite
 * al azar: rompe exactamente los controles positivos, que son los que este repo
 * agrega justamente para que una regla no pase por «funciona» solo negando.
 *
 * Se vio el 2026-09-11: 23 tests de B-888 en rojo en CI y los 4541 en verde en la
 * máquina de al lado, porque ahí el emulador se levanta con el id derivado. Los
 * archivos viejos no lo notaron porque pasan los claims **también** en
 * `createCustomToken(uid, claims)`, que viajan dentro del token y no dependen del
 * registro — una diferencia de estilo que venía tapando el desajuste.
 *
 * ── Por qué se verifica el texto del workflow ─────────────────────────────
 * Porque no hay dónde más: el workflow no se puede ejecutar desde un test, y un
 * `--project` cableado a mano vuelve a entrar sin que nada se ponga rojo. Se
 * exige que **derive** el id y no que sea igual a un literal: el valor cambia con
 * el path del checkout, así que compararlo contra una constante sería un test que
 * solo pasa en una máquina.
 */
describe('el emulador de CI corre en el proyecto de los tests — B-894', () => {
  const workflow = readFileSync(
    fileURLToPath(new URL('../.github/workflows/push-main.yml', import.meta.url)),
    'utf8',
  );
  const gate = readFileSync(
    fileURLToPath(new URL('../scripts/verificar-todo.sh', import.meta.url)),
    'utf8',
  );
  const paquete = readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8');

  it('el paso de tests levanta el emulador', () => {
    // El control positivo: si el paso se renombra o se va, los asertos de abajo
    // pasarían sobre un archivo que ya no arranca ningún emulador.
    expect(workflow, 'el workflow dejó de levantar el emulador').toContain('emulators:exec');
  });

  it('y el `--project` sale de `scripts/project-id-emulador.mjs`, no de un literal', () => {
    /*
     * **Solo la invocación del emulador**, no el workflow entero: los jobs de
     * deploy usan `--project agenda-literaria` de verdad —ése es el proyecto
     * real— y un barrido sobre todo el archivo los leería como el error que este
     * test busca. La invocación son las dos líneas del `\` de continuación.
     */
    const invocacion = /emulators:exec[^\n]*\n[^\n]*/.exec(workflow)?.[0] ?? '';
    expect(
      invocacion,
      'el --project del emulador no deriva del checkout: los claims no van a llegar al token',
    ).toMatch(/--project "\$\(node scripts\/project-id-emulador\.mjs\)"/);
    expect(invocacion, 'la invocación no se pudo aislar').toContain('npm test');
    expect(
      /--project\s+agenda-literaria['\s]/.test(invocacion),
      'quedó el projectId cableado a mano',
    ).toBe(false);
  });
  /*
   * **Y el gate de pre-push tenía el mismo literal**, dos líneas debajo de donde
   * ya calculaba el valor bueno. Se descubrió porque el gate frenó el push del
   * arreglo del workflow: corría la suite con el desajuste y la veía roja.
   *
   * Los dos caminos se verifican juntos porque son el mismo bug con dos dueños, y
   * arreglar uno solo deja al otro dando el diagnóstico equivocado.
   */
  it('y el gate de pre-push tampoco lo cablea', () => {
    const invocacion = /emulators:exec[^\n]*\n[^\n]*/.exec(gate)?.[0] ?? '';
    expect(invocacion, 'la invocación del gate no se pudo aislar').toContain('npm test');
    expect(
      /--project\s+agenda-literaria['\s]/.test(invocacion),
      'el gate quedó con el projectId cableado a mano',
    ).toBe(false);
    expect(invocacion, 'el gate no usa el id que acaba de derivar').toContain(
      '--project "$PROJECT_ID_EMU"',
    );
  });
  /*
   * **Y `npm run emu` es la cuarta instancia, y la que más se usa.** Sin
   * `--project`, `firebase` toma el `default` de `.firebaserc` —el proyecto real,
   * `agenda-literaria`— mientras los tests usan el derivado. O sea que el camino
   * normal de trabajo —`npm run emu` en una terminal, `npx vitest run` en otra—
   * reproduce el bug entero, y encima el gate de pre-push detecta ese emulador
   * ya arriba (`EMU_ARRIBA`) y corre la suite contra él.
   *
   * Se verifica que el script **pase** un `--project` derivado: dejarlo sin la
   * bandera es justamente la forma en que el bug entró, así que «no menciona
   * agenda-literaria» no alcanza como aserto.
   */
  it('y `npm run emu` arranca en el proyecto de este checkout', () => {
    const emu = JSON.parse(paquete).scripts?.emu ?? '';
    expect(emu, 'el script `emu` desapareció').toContain('emulators:start');
    expect(emu, '`npm run emu` levanta el emulador en el proyecto de `.firebaserc`').toContain(
      '--project "$(node scripts/project-id-emulador.mjs)"',
    );
  });
});
