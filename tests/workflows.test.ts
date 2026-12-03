import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocument } from 'yaml';
import { describe, expect, it } from 'vitest';
import { fuenteDelModulo } from './fixtures/functions';
import { sinComentarios } from '../scripts/sin-comentarios.mjs';

/**
 * Los workflows de Actions, como archivos YAML — **trampa 11** del `CLAUDE.md`
 * §13, y B-188.
 *
 * **Por qué existe este test** (B-188). `deploy.yml` tenía esta línea:
 *
 * ```yaml
 * run: echo "Motivo: ${{ github.event.client_payload.motivo || '…' }}"
 * ```
 *
 * Un `: ` adentro de un escalar sin comillas hace que YAML lea un mapa anidado,
 * así que **el archivo entero quedaba inválido**. Y la forma en que eso falla es
 * lo que lo hace peligroso: GitHub no puede leer el `on:`, así que el workflow
 * queda registrado **sin ningún trigger** — el `repository_dispatch` que le manda
 * `dispararRebuild` no dispara nada, la Function no se entera (para ella el POST
 * salió 204), y lo único visible es una corrida fallida sin jobs en cada push.
 * Estuvo así desde el primer día y nadie lo vio.
 *
 * No hay forma de que el resto de la suite lo detecte: el YAML roto no rompe
 * ningún import, ningún tipo y ningún test. El único lugar donde se nota es
 * GitHub, o sea después de pushear.
 *
 * Por eso el chequeo es **por clase y no por línea**: no verifica que esa línea
 * esté con `run: |`, verifica que todos los workflows parseen y que cada uno
 * tenga los triggers de los que depende. Una línea nueva con el mismo problema,
 * en cualquier workflow, cae acá.
 *
 * **El que atrapa esta clase es «parsea sin errores», y no «tiene name y al menos
 * un trigger».** Se comprobó reintroduciendo el bug: el parser de `yaml` se
 * recupera del error y devuelve un objeto usable, así que `name` y `on` seguían
 * ahí; GitHub, en cambio, abandona el archivo. O sea que **acá hay que mirar
 * `doc.errors` y no el resultado**, porque un parser tolerante da la respuesta
 * equivocada sobre un archivo que en GitHub no funciona.
 */
const DIR = '.github/workflows';

/**
 * El YAML sin sus comentarios. Los docblocks de estos workflows **citan** los
 * comandos que explican —«va antes del Build», «es `npm run build`»— y un aserto
 * de orden que los cuente mediría la prosa y no los pasos (D-124).
 */
const sinComentariosDeYaml = (s: string): string =>
  s
    .split('\n')
    .filter((l) => !/^\s*#/.test(l))
    .join('\n');

const archivos = readdirSync(DIR).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));

/** El YAML de un workflow, parseado como lo haría GitHub: estricto y sin claves repetidas. */
const parsear = (archivo: string) =>
  parseDocument(readFileSync(join(DIR, archivo), 'utf8'), { uniqueKeys: true, strict: true });

describe('los workflows son YAML válido', () => {
  it('hay workflows que verificar', () => {
    expect(archivos.length).toBeGreaterThan(0);
  });

  it.each(archivos)('%s parsea sin errores', (archivo) => {
    const doc = parsear(archivo);
    // El mensaje del parser dice línea y columna: se muestra tal cual, que es
    // lo único que hace accionable el fallo.
    expect(doc.errors.map((e) => e.message)).toEqual([]);
  });

  it.each(archivos)('%s tiene name y al menos un trigger', (archivo) => {
    const wf = parsear(archivo).toJS() as { name?: string; on?: Record<string, unknown> };
    // Sin `name`, GitHub muestra el path — que es exactamente el síntoma de que
    // no pudo parsear el archivo.
    expect(wf.name, 'falta `name:`').toBeTruthy();
    // Un workflow sin triggers no corre nunca y no avisa: es el modo de falla de
    // B-188.
    expect(Object.keys(wf.on ?? {}), 'no tiene ningún trigger').not.toHaveLength(0);
  });
});

describe('los triggers de los que depende el §8', () => {
  it('deploy.yml escucha el mismo event_type que manda la Function', () => {
    const wf = parsear('deploy.yml').toJS() as {
      on: { repository_dispatch?: { types?: string[] } };
    };
    // El otro lado de este acuerdo está en `functions/github.js`
    // (`cuerpoDeDispatch`, desde B-77 — antes en `index.js`): `event_type:
    // 'rebuild'`. Si alguno de los dos cambia y el otro no, el lazo del §8 se
    // corta sin ningún error.
    const enviado = fuenteDelModulo('github.js').match(/event_type:\s*'([^']+)'/)?.[1];
    expect(enviado, 'no se encontró el event_type en functions/github.js').toBeTruthy();
    expect(wf.on.repository_dispatch?.types).toContain(enviado);
  });

  it('push-main.yml se dispara con un push a main', () => {
    const wf = parsear('push-main.yml').toJS() as {
      on: { push?: { branches?: string[] } };
    };
    expect(wf.on.push?.branches).toContain('main');
  });
});

/** Todos los `steps[].run` de todos los jobs de un workflow, con su nombre. */
const pasosConScript = (archivo: string): { nombre: string; run: string }[] => {
  const wf = parsear(archivo).toJS() as {
    jobs?: Record<string, { steps?: { name?: string; run?: string; uses?: string }[] }>;
  };
  return Object.entries(wf.jobs ?? {}).flatMap(([job, def]) =>
    (def.steps ?? [])
      .filter((s) => typeof s.run === 'string')
      .map((s) => ({ nombre: `${archivo} · ${job} · ${s.name ?? s.uses ?? 'sin nombre'}`, run: s.run! })),
  );
};

describe('los tags: uno por push, y la cadena no se arma a mano (B-88)', () => {
  const yml = readFileSync(join(DIR, 'push-main.yml'), 'utf8');
  /** El job de los tags, aislado: lo que sigue son afirmaciones sobre sus pasos. */
  const etiquetar = yml.slice(yml.indexOf('  etiquetar:'));

  it('hay un tag del deploy en cada push, y no solo cuando cambia `package.json`', () => {
    /*
     * Pedido del dueño el 2026-09-07: «cada push que hacemos tiene que generar un
     * tag y version». Antes acá se creaba un tag **solo** cuando `version` del
     * `package.json` cambiaba.
     *
     * Lo que se verifica es que existan **los dos**: el del deploy (uno por push,
     * con el SHA adentro) y el de la versión (cuando la mueve una persona). Un
     * chequeo de «hay un `git tag`» pasaría con el comportamiento viejo.
     */
    expect(etiquetar).toContain('git tag "$DEPLOY"');
    expect(etiquetar).toContain('git push origin "$DEPLOY"');
    expect(etiquetar).toMatch(/git tag -a "\$BASE"/);
    expect(etiquetar).toContain('git push origin "$BASE"');
  });

  it('la cadena del tag la compone `scripts/version.mjs` y no el YAML', () => {
    /*
     * **La clase de B-88, y acá el modo de falla es mudo.** El tag del deploy tiene
     * que ser *exactamente* la cadena que el panel muestra y que un reporte de bug
     * copia (`1.9.0+a1b2c3d`): si el YAML la armara a mano —un `echo
     * "v$VERSION+$(git rev-parse --short HEAD)"`— el día que `componerVersion`
     * cambie de formato el tag y el panel dirían cosas distintas, y `git show` de
     * lo que reporta una persona no encontraría nada.
     *
     * `version.mjs` es «el único lugar donde se arma una cadena de versión» (D-98),
     * y esto lo hace cumplir del lado del workflow.
     *
     * MUTACIÓN PROBADA: reemplazar la línea del `node -e` por un armado con
     * `git rev-parse --short HEAD` deja este caso en rojo.
     */
    expect(etiquetar, 'el tag del deploy no sale de version.mjs').toContain(
      'scripts/version.mjs',
    );
    expect(etiquetar).toContain('infoVersion().version');
    // Y no se arma con git a mano en ese job.
    expect(etiquetar, 'la versión del tag se compone en el YAML').not.toMatch(
      /VERSION=.*rev-parse/,
    );
  });

  it('un árbol sucio no llega a ser un tag', () => {
    // La misma guarda que el job del build: una versión sellada como «-sucio» o
    // «sin-git» no identifica ningún commit, así que como tag es basura.
    expect(etiquetar).toMatch(/\*-sucio\*\|\*sin-git\*/);
  });

  it('y un re-run del mismo commit no falla por el tag que ya existe', () => {
    // `git push` de un tag existente sale con error, y el job entero quedaría
    // rojo por algo que ya está bien.
    expect(etiquetar).toMatch(/rev-parse -q --verify "refs\/tags\/\$DEPLOY"/);
  });
});

describe('los scripts de los workflows no interpolan datos ajenos — §5.4', () => {
  /**
   * **Por qué es un chequeo de seguridad y no de estilo** (B-195). `${{ … }}`
   * dentro de un `run:` se pega en el texto del script **antes** de que exista la
   * shell, así que un valor con comillas o `$(…)` ejecuta lo que quiera. Cuando el
   * valor sale de Firestore —el `motivo` del rebuild— es texto que no controlamos,
   * y el job que lo imprime es el mismo que más abajo recibe
   * `FIREBASE_SERVICE_ACCOUNT`: la única key del proyecto.
   *
   * Por `env:` el valor llega como variable de entorno y la shell no lo
   * reinterpreta. La regla es esa, y vale para cualquier contexto que traiga datos
   * de afuera: `github.event.*`, `inputs.*` y `client_payload`.
   */
  const CONTEXTOS_AJENOS = /\$\{\{[^}]*\b(github\.event|inputs|client_payload)\b/;

  it.each(archivos)('%s no interpola contexto de evento en el cuerpo de un run', (archivo) => {
    const culpables = pasosConScript(archivo)
      .filter((p) => CONTEXTOS_AJENOS.test(p.run))
      .map((p) => p.nombre);
    expect(culpables, 'pasalo por `env:` en vez de interpolarlo en el script').toEqual([]);
  });
});

describe('el gate de la trampa 4 no está copiado en YAML — §5.4', () => {
  /**
   * `scripts/verificar-bundle.sh` existe porque **dos** workflows lo necesitan, y
   * su cabecera dice por qué no se duplica: "duplicar en YAML era garantizar que
   * una de las dos copias se quedara vieja". Pasó exactamente eso — la copia de
   * `deploy.yml` se quedó sin la guarda final, la que exige que `dist/` tenga al
   * menos un `.js`, así que un build vacío pasaba el gate habiendo verificado
   * nada (B-195, y es el build que B-189 describe).
   *
   * El chequeo es por clase: cualquier workflow que buildee tiene que llamar al
   * script, no reimplementar el `grep`.
   */
  const PATRON_COPIADO = /grep[^\n]*(firebase-admin|private_key|BEGIN PRIVATE KEY)/;

  it.each(archivos)('%s no reimplementa el grep del bundle', (archivo) => {
    const culpables = pasosConScript(archivo)
      .filter((p) => PATRON_COPIADO.test(p.run))
      .map((p) => p.nombre);
    expect(culpables, 'llamá a ./scripts/verificar-bundle.sh').toEqual([]);
  });

  it.each(archivos)('%s corre el script si buildea', (archivo) => {
    const pasos = pasosConScript(archivo);
    const buildea = pasos.some((p) => /npm run build|astro build/.test(p.run));
    if (!buildea) return;
    const verifica = pasos.some((p) => /verificar-bundle\.sh/.test(p.run));
    expect(verifica, 'buildea pero no verifica que la credencial no se filtró').toBe(true);
  });
});

/**
 * **Ningún test puede depender de un `dist/` construido — B-873.**
 *
 * `tests/sin-comentarios-en-el-html.test.ts` (B-261) y
 * `tests/terceros-antes-del-consentimiento.test.ts` (D-254) leían el `dist/` del
 * repo y se salteaban si no estaba, **y los dos afirmaban en su docblock que en
 * CI el build siempre corre, así que ahí no se saltea nunca**. Era falso en los
 * dos workflows, y estuvo escrito durante meses: el docblock que prometía la
 * cobertura es justamente lo que hizo que nadie fuera a comprobarla.
 *
 * Los dos barridos se mudaron a `scripts/verificar-bundle.sh`, que es el paso
 * post-build. Lo que queda es impedir que la forma vuelva, y por eso el chequeo
 * está acá y no en aquellos archivos: **el hecho que lo habilita es del
 * pipeline**, no de un test. Son dos casos y se leen juntos —el primero mide el
 * hecho, el segundo prohíbe la consecuencia—; y el tercer eslabón, que el gate
 * se corra de verdad, ya lo sostiene el caso «%s corre el script si buildea» de
 * arriba.
 */
describe('ningún test depende de un `dist/` — B-873', () => {
  const PASO_TEST = /\bnpm test\b|\bnpx vitest\b/;
  const PASO_BUILD = /npm run build|astro build/;

  it('en ningún job de ningún workflow el build corre antes que los tests', () => {
    /*
     * **El hecho, medido y no leído.** Es exactamente la afirmación que los dos
     * docblocks tenían al revés, así que se computa del YAML en vez de escribirse
     * en prosa: si mañana alguien reordena los pasos, esto cambia solo.
     *
     * Y si el cambio es deliberado —alguien decide buildear en el job de tests—
     * este caso se pone en rojo a propósito: es el momento de releer B-873 y
     * decidir si los barridos vuelven a ser tests o no. Lo que no puede pasar es
     * que la premisa cambie sin que nadie lo note, que es lo que ya pasó.
     */
    const conBuildAntes: string[] = [];
    for (const archivo of archivos) {
      const wf = parsear(archivo).toJS() as {
        jobs?: Record<string, { steps?: { name?: string; run?: string }[] }>;
      };
      for (const [job, def] of Object.entries(wf.jobs ?? {})) {
        const pasos = (def.steps ?? []).map((s) => s.run ?? '');
        const test = pasos.findIndex((r) => PASO_TEST.test(r));
        const build = pasos.findIndex((r) => PASO_BUILD.test(r));
        if (test >= 0 && build >= 0 && build < test) {
          conBuildAntes.push(`${archivo} · ${job}`);
        }
      }
    }
    expect(
      conBuildAntes,
      'un job buildea antes de correr los tests: la premisa de B-873 cambió, releelo',
    ).toEqual([]);

    // Y el control positivo: que el detector encuentre los pasos de verdad. Sin
    // esto, un cambio de nombre del script dejaría el barrido en cero y el caso
    // pasaría sin mirar nada — la misma forma de mentir que trajo B-873 acá.
    const jobs = archivos.flatMap((archivo) => {
      const wf = parsear(archivo).toJS() as {
        jobs?: Record<string, { steps?: { name?: string; run?: string }[] }>;
      };
      return Object.entries(wf.jobs ?? {}).map(([job, def]) => ({
        nombre: `${archivo} · ${job}`,
        pasos: (def.steps ?? []).map((s) => s.run ?? ''),
      }));
    });
    expect(
      jobs.filter((j) => j.pasos.some((r) => PASO_TEST.test(r))).map((j) => j.nombre).sort(),
      'no se encontró ningún job que corra los tests',
    ).toEqual(['deploy.yml · deploy', 'push-main.yml · verificar']);
    expect(
      jobs.filter((j) => j.pasos.some((r) => PASO_BUILD.test(r))).map((j) => j.nombre).sort(),
      'no se encontró ningún job que buildee',
    ).toEqual(['deploy.yml · deploy', 'push-main.yml · hosting']);
  });

  it('y por eso ningún archivo de `tests/` lee `dist/`', () => {
    /*
     * La consecuencia del caso de arriba, hecha aserto: si `dist/` no existe en
     * ninguna corrida de la suite, un test que lo lea o miente o se saltea. El
     * lugar de esos chequeos es `scripts/verificar-bundle.sh`, después del build.
     *
     * Se mira el fuente **sin comentarios** (`sinComentarios`): los docblocks de
     * este repo hablan mucho de `dist/` y castigar la explicación empujaría a
     * borrarla. Y solo se cuentan las rutas entrecomilladas (`'dist'`,
     * `"dist/404.html"`), que es la forma en que este repo las escribe — un path
     * armado con un template literal se escaparía, y queda anotado como el límite
     * del chequeo.
     */
    /*
     * **Vacía desde B-880, y ésa es la noticia.** Tenía las dos que B-873 dejó
     * fuera de su alcance —`ahoraPublico` y `no-encontrado`—, y las dos se
     * pagaron: sus chequeos son hoy las secciones 4.1 y 4.2 de
     * `scripts/verificar-bundle.sh`. Salir de acá **no fue opcional**: el
     * segundo aserto de este caso pone en rojo una deuda que ya no existe, o sea
     * que la lista no puede quedar contando protección que nadie tiene.
     *
     * Que siga existiendo vacía en vez de borrada es el punto, igual que la
     * lista de hosts permitidos del gate: agregar una deuda es escribirla acá
     * con el motivo, y eso se lee en una review. Un `dist/` leído de paso, no.
     */
    const CON_DEUDA: Record<string, string> = {};
    const RUTA_A_DIST = /(['"])dist(\/[^'"]*)?\1/;

    const culpables = readdirSync('tests')
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => `tests/${f}`)
      .filter((rel) => RUTA_A_DIST.test(sinComentarios(readFileSync(rel, 'utf8'))));

    expect(
      culpables.filter((c) => !(c in CON_DEUDA)).sort(),
      'un test lee `dist/`, que no existe cuando la suite corre: el chequeo va en ' +
        'scripts/verificar-bundle.sh, que es el paso de después del build (B-873)',
    ).toEqual([]);

    // Y en la otra dirección: una deuda que ya se pagó tiene que salir de la
    // lista. Si no, la lista crece sola y deja de decir nada.
    expect(
      Object.keys(CON_DEUDA).filter((c) => !culpables.includes(c)).sort(),
      'esta deuda ya no existe: sacala de CON_DEUDA',
    ).toEqual([]);
  });
});

/**
 * **Que el fallo de un workflow llegue a una persona — B-883.**
 *
 * El 2026-09-11 «Build y deploy del sitio» falló **quince** corridas seguidas y
 * nadie se enteró. El dueño cargó ocho actividades, las publicó, y se dio cuenta
 * de que no aparecían **mirando el sitio**.
 *
 * **Por qué no llegó el aviso, verificado contra la API y no supuesto.** La
 * sospecha era que un `repository_dispatch` lo dispara un token y GitHub no
 * tiene a quién avisarle. Es falsa: el `actor` y el `triggering_actor` de las
 * quince corridas es `benoffi7`, tipo `User` — un PAT actúa como su dueño. Lo
 * que sí pasa son tres cosas que se suman:
 *
 *  1. GitHub avisa **solo a quien disparó la corrida** («you'll receive a
 *     notification when any workflow runs that you've triggered have
 *     completed»). No hay watchers ni lista de destinatarios: es de a uno, y el
 *     repo no elige cuál.
 *  2. Ese uno es quien posee el PAT que usa `dispararRebuild` (§8), así que el
 *     aviso de que el sitio no se publica está atado a un secreto de
 *     infraestructura: se rota el PAT y el aviso cambia de dueño sin que nadie
 *     lo decida.
 *  3. Llega como `ci_activity` a la bandeja **web**; el mail de Actions es un
 *     opt-in por cuenta que el repo no puede ver ni configurar.
 *
 * Y aun llegando, el texto es «workflow run failed». De ahí nadie deduce que lo
 * que cargó ayer no está publicado.
 *
 * **Por qué el chequeo es por clase y no sobre `deploy.yml`.** Lo que hace que
 * un fallo se pierda no es este workflow: es **no tener a nadie mirando cuando
 * falla**. `push-main.yml` lo dispara un push, o sea que hay alguien que acaba
 * de pushear y está esperando; `deploy.yml` lo dispara una Cloud Function a las
 * 2 de la mañana. Por eso la propiedad que se afirma es «un workflow disparado
 * por una máquina tiene que avisar», y un `schedule` que se agregue mañana cae
 * acá solo — que es exactamente donde volvería a aparecer este bug.
 */
/**
 * **Los dos caminos que publican el sitio miran producción — B-1139.**
 *
 * El sitio se publica por dos lados: el `push` a `main` y el rebuild automático
 * del §8, que dispara una Function cada vez que hay cambios pendientes. El
 * chequeo de taxonomías (B-973) vivía **solo en el primero**.
 *
 * Lo que eso costó, medido y no supuesto: el 2026-09-17 entró
 * `tipo-biblioteca`, nadie la sembró en producción, el deploy por `push` se puso
 * rojo — y el sitio se siguió publicando **un día entero** por el otro camino,
 * con el desplegable en blanco. O sea que el único chequeo del pipeline que
 * puede ver un vocabulario faltante no cubría el camino que más publica, y que
 * además es el desatendido: al del `push` al menos lo mira quien acaba de
 * pushear.
 *
 * **Por qué un test y no «acordarse»:** son dos archivos que hacen lo mismo y
 * nadie los lee juntos. Un paso que existe en uno y falta en el otro no rompe
 * nada — publica igual, en verde.
 */
describe('todo camino que publica el sitio mira producción — B-1139', () => {
  const CHEQUEO = 'scripts/taxonomias-en-produccion.mjs';

  /** Los workflows que terminan publicando: los que deployan a Hosting. */
  const publican = archivos.filter((a) =>
    readFileSync(join(DIR, a), 'utf8').includes('FirebaseExtended/action-hosting-deploy'),
  );

  it('el control positivo: hay más de un camino que publica', () => {
    /*
     * Sin esto, un rename del action o un tercer camino dejaría el barrido en
     * cero y el caso de abajo pasaría sin mirar nada (B-873). Y si algún día hay
     * un tercero, este número cambia y hay que venir a pensarlo — que es
     * exactamente lo que no pasó cuando nació el segundo.
     */
    expect(publican.sort()).toEqual(['deploy.yml', 'push-main.yml']);
  });

  it.each(['deploy.yml', 'push-main.yml'])('%s corre el chequeo de producción', (archivo) => {
    const yml = readFileSync(join(DIR, archivo), 'utf8');
    expect(yml, `${archivo} publica sin mirar producción`).toContain(CHEQUEO);
  });

  it.each(['deploy.yml', 'push-main.yml'])('%s lo corre ANTES del build', (archivo) => {
    /*
     * El orden es la mitad del chequeo: el build **no falla** ante un
     * vocabulario faltante —`contenidoDelSitio.ts` lee
     * `snap.data()?.valores ?? []`— así que después del build ya estarían
     * armados los chips vacíos, y el único efecto sería tardar más en decirlo.
     */
    const yml = sinComentariosDeYaml(readFileSync(join(DIR, archivo), 'utf8'));
    const chequeo = yml.indexOf(CHEQUEO);
    const build = yml.indexOf('npm run build');
    expect(chequeo, `${archivo}: no se encontró el chequeo`).toBeGreaterThan(-1);
    expect(build, `${archivo}: no se encontró el build`).toBeGreaterThan(-1);
    expect(chequeo, `${archivo}: el chequeo corre después del build`).toBeLessThan(build);
  });
});

describe('un workflow que nadie está mirando avisa cuando falla — B-883', () => {
  type Paso = {
    name?: string;
    /** La action que usa el paso, si usa una. B-1140 la acota a una lista. */
    uses?: string;
    run?: string;
    env?: Record<string, string>;
    'continue-on-error'?: boolean;
  };
  type Job = {
    /** De qué job cuelga. Vacío en los que arrancan solos. */
    needs?: string[];
    if?: string;
    permissions?: Record<string, string>;
    'continue-on-error'?: boolean;
    steps?: Paso[];
  };

  /**
   * El fuente del script sin sus comentarios. Mismo motivo que el
   * `sinComentarios` de B-873 más arriba: los comentarios de estos scripts
   * explican **por qué** no se usa `::error::`, y castigar la explicación
   * empujaría a borrarla.
   */
  const sinComentariosDeShell = (s: string) =>
    s
      .split('\n')
      .filter((l) => !/^\s*#/.test(l))
      .join('\n');

  const jobsDe = (archivo: string): [string, Job][] =>
    Object.entries((parsear(archivo).toJS() as { jobs?: Record<string, Job> }).jobs ?? {});

  /** Los triggers que **no** tienen una persona esperando el resultado. */
  const SIN_HUMANO = ['repository_dispatch', 'schedule'];
  const loDisparaUnaMaquina = (archivo: string) => {
    const wf = parsear(archivo).toJS() as { on?: Record<string, unknown> };
    return Object.keys(wf.on ?? {}).some((t) => SIN_HUMANO.includes(t));
  };

  /**
   * Un job de aviso se reconoce por **la casilla a la que escribe**, no por el
   * nombre — B-1140. Hasta el 2026-09-18 se reconocía por `issues: write`, que
   * era lo mismo con el mecanismo anterior: lo único que el job necesita para
   * poder avisar, y lo único que no se puede renombrar sin romperlo. Con el
   * aviso por mail ese lugar lo ocupa el secret del destino.
   */
  const avisos = (archivo: string) =>
    jobsDe(archivo).filter(
      ([, j]) =>
        (j.steps ?? []).some((p) => 'MAIL_AVISOS_DESTINO' in (p.env ?? {})) &&
        /*
         * **Y que cuelgue del deploy**, que es lo que separa un aviso
         * automático de la prueba a mano — B-1140.
         *
         * Todo lo de este bloque (el `continue-on-error`, el `exit 0`, la
         * prohibición del `::error::`) existe porque un aviso **no puede agregar
         * su propio rojo** a la corrida que venía a avisar de otra cosa: el
         * segundo rojo se lee último y tapa al primero (punto 3 de B-883).
         *
         * El job `probar-aviso` es lo contrario: no cuelga de nadie, **es** la
         * corrida, y tiene que ponerse rojo si el mail no sale. Un verde que no
         * manda nada sería la prueba mintiendo, que es justo lo que viene a
         * descartar. Por eso se lo mide por `needs` y no por los secrets: lo que
         * distingue a los dos no es a quién le escriben, es de qué cuelgan.
         */
        (j.needs ?? []).length > 0,
    );

  /** Los scripts de los jobs de aviso cuyo `if:` cumple la condición. */
  const guion = (archivo: string, cuando: RegExp) =>
    avisos(archivo)
      .filter(([, j]) => cuando.test(j.if ?? ''))
      .flatMap(([, j]) => (j.steps ?? []).map((p) => p.run ?? ''))
      .join('\n');

  it('el detector encuentra los workflows y los jobs de verdad', () => {
    /*
     * Control positivo, por lo mismo que el de B-873: si mañana cambia el
     * nombre del permiso o el trigger, el barrido de abajo se quedaría en cero
     * y pasaría sin mirar nada. Estas dos listas son lo que lo impide.
     */
    // Roadmap 2.1 — `resumen-diario.yml` corre por `schedule`, así que también es
    // un workflow que nadie mira, con su propio aviso de falla.
    expect(archivos.filter(loDisparaUnaMaquina).sort(), 'no se encontró ningún workflow sin humano detrás')
      .toEqual(['deploy.yml', 'resumen-diario.yml']);
    expect(
      archivos.flatMap((a) => avisos(a).map(([n]) => `${a} · ${n}`)).sort(),
      'no se encontró ningún job que pueda dejar el aviso',
    ).toEqual(['deploy.yml · avisar', 'deploy.yml · avisar-recuperado', 'resumen-diario.yml · avisar']);
  });

  it.each(archivos)('%s: si lo dispara una máquina, avisa cuando falla', (archivo) => {
    if (!loDisparaUnaMaquina(archivo)) return;
    const alFallar = avisos(archivo).filter(([, j]) => /failure\(\)/.test(j.if ?? ''));
    expect(
      alFallar.map(([n]) => n),
      'este workflow no tiene a nadie mirando: si falla, el fallo se pierde (B-883)',
    ).not.toHaveLength(0);
  });

  it('el aviso no puede agregar su propio rojo a la corrida', () => {
    /*
     * El punto 3 de B-883. Un `if: failure()` que falla a su vez deja la corrida
     * con **dos** rojos, y el segundo —el del aviso— es el que se lee último y
     * tapa al primero. Peor todavía del lado del cierre: ahí el job corre cuando
     * la corrida salió **bien**, así que un fallo suyo pintaría de rojo un deploy
     * que sí publicó.
     *
     * Son tres cinturones y se exigen los tres, porque tapan cosas distintas: el
     * `continue-on-error` del job cubre que el runner no arranque, el del paso
     * cubre el `run` entero, y el `exit 0` final cubre el último comando de la
     * cadena. El `::error::` queda prohibido por la misma razón que el rojo: es
     * una anotación que compite con la del fallo real.
     *
     * MUTACIÓN PROBADA: sacarle `continue-on-error` al job `cerrar-aviso` deja
     * este caso en rojo.
     */
    for (const archivo of archivos) {
      for (const [nombre, job] of avisos(archivo)) {
        const donde = `${archivo} · ${nombre}`;
        expect(job['continue-on-error'], `${donde}: el job puede poner la corrida en rojo`).toBe(
          true,
        );
        for (const paso of job.steps ?? []) {
          if (typeof paso.run !== 'string') continue;
          expect(paso['continue-on-error'], `${donde}: el paso puede poner el job en rojo`).toBe(
            true,
          );
          expect(paso.run, `${donde}: el script no termina en \`exit 0\``).toMatch(/\bexit 0\s*$/);
          expect(
            sinComentariosDeShell(paso.run),
            `${donde}: un \`::error::\` del aviso tapa al fallo real`,
          ).not.toContain('::error::');
        }
      }
    }
  });

  it('y el botón de prueba, al revés: ése SÍ se pone rojo si el mail no sale', () => {
    /*
     * **B-1140.** Es la contracara de todo lo de arriba y por eso va acá al
     * lado: si el job que prueba el aviso terminara en verde cuando el mail no
     * sale, la prueba mentiría — y una prueba que miente es peor que no
     * probar, porque deja la sensación de que está verificado.
     *
     * Se afirma lo que lo hace fallar: mira lo que dijo el script (que nunca
     * devuelve error, a propósito) y sale con `exit 1` si no mandó nada.
     *
     * MUTACIÓN PROBADA: cambiar el `exit 1` por `exit 0` deja este caso en rojo.
     */
    const jobs = jobsDe('deploy.yml');
    const prueba = jobs.find(([n]) => n === 'probar-aviso');
    expect(prueba, 'no existe el job que prueba el aviso').toBeDefined();

    const [, job] = prueba!;
    expect(job['continue-on-error'], 'la prueba no puede tragarse su propio fallo').not.toBe(true);
    expect((job.needs ?? []).length, 'la prueba no cuelga del deploy: es la corrida').toBe(0);

    const guion = (job.steps ?? []).map((p) => p.run ?? '').join('\n');
    expect(guion, 'la prueba no mira si el mail salió').toContain('aviso mandado');
    expect(guion, 'la prueba no falla cuando el mail no sale').toContain('exit 1');
  });

  it('y no tiene la key del proyecto en la mano — §5.4', () => {
    /*
     * El motivo por el que el aviso es un job aparte y no un paso más del
     * deploy: para escribir un issue no hace falta `FIREBASE_SERVICE_ACCOUNT`, y
     * el job que sí la necesita no tiene por qué poder escribir issues. Separados,
     * ninguno de los dos hereda el permiso del otro.
     */
    for (const archivo of archivos) {
      for (const [nombre, job] of avisos(archivo)) {
        const texto = (job.steps ?? [])
          .flatMap((p) => [p.run ?? '', ...Object.values(p.env ?? {})])
          .join('\n');
        expect(texto, `${archivo} · ${nombre}: el job del aviso recibe la key`).not.toMatch(
          /FIREBASE_SERVICE_ACCOUNT/,
        );
      }
    }
  });

  it('el mail sale por SMTP, desde un script, y sin actions de terceros', () => {
    /*
     * **B-1140 — el aviso pasó de un issue a un mail**, decisión del dueño: «si
     * algo falla necesitamos saber», y el issue hay que ir a mirarlo.
     *
     * Las tres piezas que se afirman, porque cada una se puede deshacer sola:
     *
     *  - **el envío vive en `scripts/mail-de-aviso.sh`**, una sola vez para los
     *    dos jobs. Dos bloques de `curl` en el YAML serían dos copias del mismo
     *    envío (D-88), y —lo que más importa— un script se puede **correr a
     *    mano**, que es lo único que convierte un aviso escrito en uno probado;
     *  - **es `curl` al SMTP y no una action de terceros**: una action acá
     *    recibiría las credenciales del correo, y esa es superficie que un aviso
     *    no necesita. La única permitida es `actions/checkout`, que es oficial y
     *    va en un paso propio sin ningún secret del correo;
     *  - **la casilla y la contraseña son secrets**, nunca literales. El repo es
     *    público: un mail escrito en el YAML lo agarraría
     *    `sin-datos-personales.test.ts`, y una contraseña ahí es una fuga.
     *
     * MUTACIÓN PROBADA: reemplazar la llamada al script por `uses:
     * dawidd6/action-send-mail` deja este caso en rojo por los dos primeros
     * asertos.
     */
    const alFallar = guion('deploy.yml', /failure\(\)/);
    expect(alFallar, 'el aviso no pasa por el script de envío').toContain(
      'scripts/mail-de-aviso.sh',
    );

    const envio = readFileSync('scripts/mail-de-aviso.sh', 'utf8');
    expect(envio, 'el script de envío no manda por SMTP').toMatch(/curl[\s\S]*smtps:\/\//);
    expect(envio, 'la casilla no puede estar escrita en el repo').not.toMatch(/@gmail\.com/);

    // B-2197 — fijada por SHA (v4.4.0).
    const ACTIONS_PERMITIDAS = ['actions/checkout@11d5960a326750d5838078e36cf38b85af677262'];
    for (const [nombre, job] of avisos('deploy.yml')) {
      for (const paso of job.steps ?? []) {
        const donde = `deploy.yml · ${nombre}`;
        if (paso.uses) {
          expect(ACTIONS_PERMITIDAS, `${donde}: action de terceros en el aviso`).toContain(
            paso.uses,
          );
          // Y la action no ve las credenciales del correo: van en el paso que
          // corre el script, no en el del checkout.
          expect(Object.keys(paso.env ?? {}), `${donde}: la action recibe secrets`).toEqual([]);
        }
        for (const [clave, valor] of Object.entries(paso.env ?? {})) {
          if (!clave.startsWith('MAIL_')) continue;
          expect(valor, `${donde}: ${clave} no sale de un secret`).toMatch(
            /^\$\{\{\s*secrets\./,
          );
        }
      }
    }
  });

  it('y avisa cuando vuelve a publicar, solo si venía roto', () => {
    /*
     * **Lo que el mail perdió respecto del issue, repuesto a mano.** El issue se
     * cerraba con la corrida verde, así que «hay uno abierto» significaba «ahora
     * mismo el sitio está atrasado». Un mail no se cierra: sin este job, el
     * último que queda en la casilla dice que está roto aunque ya no lo esté.
     *
     * **Y solo si la corrida anterior fue roja**, que es lo que lo hace un aviso
     * y no ruido: sin esa condición llegaría un mail por cada rebuild, o sea uno
     * cada vez que alguien toca una actividad — y un aviso que se aprende a
     * ignorar no avisa, que es el mismo argumento por el que el issue se reusaba.
     *
     * MUTACIÓN PROBADA: cambiar el `if: success()` del job por `if: failure()`
     * deja este caso en rojo.
     */
    const alPublicar = guion('deploy.yml', /^success\(\)$/);
    expect(alPublicar, 'no hay ningún job que avise cuando vuelve a publicar').not.toBe('');
    expect(alPublicar, 'el aviso de recuperación no pasa por el script de envío').toContain(
      'scripts/mail-de-aviso.sh',
    );
    expect(
      alPublicar,
      'manda el mail siempre: llegaría uno por cada rebuild, y se aprende a ignorarlo',
    ).toContain('failure');
  });

  it('el aviso dice que el sitio quedó atrasado, no solo que un paso falló', () => {
    /*
     * El punto 2 de B-883, y es el que hace que el aviso sirva. Alguien que lee
     * «Tests: failure» no deduce «las ocho actividades que cargué no están
     * publicadas»: son dos hechos distintos y el segundo es el que importa.
     *
     * Tres datos, y ninguno se puede sacar sin romper esto: **qué** se rompió
     * (el paso, para no tener que abrir el log), **desde cuándo** el sitio está
     * viejo (la última corrida verde) y **qué significa** para quien carga.
     *
     * MUTACIÓN PROBADA: borrar la fila «Última publicación buena» del cuerpo del
     * issue deja este caso en rojo.
     */
    const alFallar = guion('deploy.yml', /failure\(\)/);
    expect(alFallar, 'el aviso no dice desde cuándo el sitio está atrasado').toContain(
      'Ultima publicacion correcta',
    );
    expect(alFallar, 'el aviso no dice qué significa para quien carga actividades').toContain(
      'no esta publicado',
    );
    expect(alFallar, 'el aviso no dice qué paso se rompió').toContain('Paso que se rompio');
  });

  it('y no publica el motivo del rebuild, que es texto de Firestore — §5', () => {
    /*
     * El `motivo` del `client_payload` sale de Firestore, así que es texto que no
     * controlamos, y un issue de un repo **público** es más visible que el log:
     * puede traer markdown, un link, o el título de un borrador que todavía no
     * es público. Es la misma regla que `reportes.js` aplica a lo que manda a un
     * issue, y acá ni siquiera hace falta: la pregunta que el aviso contesta no
     * es «qué edición disparó esta corrida» sino «desde cuándo el sitio está
     * atrasado», y eso sale de la última corrida verde, no de datos de nadie.
     */
    for (const [nombre, job] of avisos('deploy.yml')) {
      const texto = (job.steps ?? [])
        .flatMap((p) => [p.run ?? '', ...Object.values(p.env ?? {})])
        .join('\n');
      expect(texto, `deploy.yml · ${nombre}: el aviso toca el motivo del rebuild`).not.toMatch(
        /client_payload|\bMOTIVO\b/,
      );
    }
  });
});

describe('el rebuild por contenido publica el código que ya está publicado — B-2187', () => {
  type Paso = { name?: string; id?: string; run?: string; uses?: string; with?: Record<string, unknown>; env?: Record<string, string> };
  const pasos = (): Paso[] => {
    const wf = parsear('deploy.yml').toJS() as { jobs: { deploy: { steps: Paso[] } } };
    return wf.jobs.deploy.steps;
  };

  it('después del checkout se para en el commit publicado, antes de instalar o construir nada', () => {
    // Mutación probada: borrar el paso `commit` lo pone rojo.
    const lista = pasos();
    const checkout = lista.findIndex((p) => p.uses?.startsWith('actions/checkout'));
    const commit = lista.findIndex((p) => p.id === 'commit');
    const instalar = lista.findIndex((p) => p.run?.includes('npm ci'));
    expect(checkout).toBeGreaterThanOrEqual(0);
    expect(commit).toBeGreaterThan(checkout);
    expect(instalar).toBeGreaterThan(commit);
    // Sin historial no hay commit anterior al que volver.
    expect(lista[checkout]!.with?.['fetch-depth']).toBe(0);
    const run = lista[commit]!.run!;
    expect(run).toContain('./scripts/commit-base-deploy.sh');
    expect(run).toContain("git describe --tags --match 'v*+*'");
    expect(run).toContain('git checkout');
    // Falla cerrada: sin saber qué está publicado, no se publica.
    expect(run).toMatch(/if \[ -z "\$ANTES" \][\s\S]*exit 1/);
  });

  it('la suite se saltea mirando el commit que se construye, no la punta de main', () => {
    const suite = pasos().find((p) => p.id === 'suite')!;
    expect(suite.env?.SHA).toBe('${{ steps.commit.outputs.sha }}');
  });
});

describe('las Actions de terceros van fijadas por SHA — B-2197', () => {
  it('todo `uses:` apunta a un commit de 40 hex, no a un tag que se puede mover', () => {
    /*
     * Un tag (`@v0`, `@v4`) lo puede mover quien controla el repo de la Action,
     * y `action-hosting-deploy` recibe `FIREBASE_SERVICE_ACCOUNT`, que lee todo
     * Firestore y despliega (D-132). Fijado por SHA, el código que corre es el que
     * se revisó. El comentario de al lado dice qué versión es, para actualizarla.
     * Mutación probada: volver a `@v4` en un `uses:` pone esto rojo.
     */
    const sinFijar = readdirSync('.github/workflows')
      .filter((f) => f.endsWith('.yml'))
      .flatMap((f) =>
        readFileSync(join('.github/workflows', f), 'utf8')
          .split('\n')
          .filter((l) => /^\s*(-\s+)?uses:\s/.test(l))
          .filter((l) => !/uses:\s+[\w.-]+\/[\w.-]+@[0-9a-f]{40}\s+#\s+v\d/.test(l))
          .map((l) => `${f}: ${l.trim()}`),
      );
    expect(sinFijar).toEqual([]);
  });
});

describe('los .astro pasan por un chequeo de tipos — B-2198', () => {
  it('push-main corre `astro check` en el job de tests, después de `tsc`', () => {
    // `tsc --noEmit` no lee `.astro`; sin esto 48 archivos quedaban sin revisar.
    // Mutación probada: sacar el paso pone esto rojo.
    const wf = parsear('push-main.yml').toJS() as {
      jobs: Record<string, { name?: string; steps?: { run?: string }[] }>;
    };
    const job = Object.values(wf.jobs).find((j) => j.name === 'Tests y typecheck')!;
    const runs = (job.steps ?? []).map((s) => s.run ?? '');
    const tsc = runs.findIndex((r) => r.includes('tsc --noEmit'));
    const astro = runs.findIndex((r) => r.includes('astro check'));
    expect(tsc).toBeGreaterThanOrEqual(0);
    expect(astro).toBeGreaterThan(tsc);
  });

  it('push-main chequea los tipos del JS de functions/ en el job de tests', () => {
    // El `tsc --noEmit` de la raíz no chequea el JS de `functions/`: va con su propio
    // tsconfig con checkJs. Mutación probada: sacar el paso pone esto rojo.
    const wf = parsear('push-main.yml').toJS() as {
      jobs: Record<string, { name?: string; steps?: { run?: string }[] }>;
    };
    const job = Object.values(wf.jobs).find((j) => j.name === 'Tests y typecheck')!;
    const runs = (job.steps ?? []).map((s) => s.run ?? '');
    expect(runs.some((r) => /\btsc -p functions\/tsconfig\.json\b/.test(r))).toBe(true);
  });
});

describe('el chequeo de tipos de functions/ tiene sus dependencias — B-2198', () => {
  it('el job instala functions/ antes de correr su tsc', () => {
    // Sin el `npm ci` en functions/, el tsc no encuentra ningún módulo: dos
    // deploys salieron rojos el 2026-10-19 y en local no se veía. Mutación
    // probada: sacar el paso pone esto rojo.
    const wf = parsear('push-main.yml').toJS() as {
      jobs: Record<string, { name?: string; steps?: { run?: string; 'working-directory'?: string }[] }>;
    };
    const pasos = Object.values(wf.jobs).find((j) => j.name === 'Tests y typecheck')!.steps ?? [];
    const instala = pasos.findIndex((p) => p.run === 'npm ci' && p['working-directory'] === 'functions');
    const chequea = pasos.findIndex((p) => (p.run ?? '').includes('tsc -p functions/tsconfig.json'));
    expect(instala).toBeGreaterThanOrEqual(0);
    expect(chequea).toBeGreaterThan(instala);
  });
});

describe('el deploy no deja `/senal` apuntando a nada — B-2239', () => {
  type JobHumo = { needs?: string[]; if?: string; steps?: { run?: string }[] };
  const jobs = (parsear('push-main.yml').toJS() as { jobs: Record<string, JobHumo> }).jobs;

  it('un job de humo corre después de Hosting y de Functions, y llama al script', () => {
    const humo = jobs['humo-senal'];
    expect(humo, 'falta el job de humo de /senal').toBeDefined();
    expect([...(humo!.needs ?? [])].sort()).toEqual(['functions', 'hosting']);
    // `always()`: si uno de los dos se saltea, el humo igual corre tras el otro.
    expect(humo!.if).toMatch(/always\(\)/);
    expect(humo!.if).toMatch(/needs\.hosting\.result == 'success'/);
    expect(humo!.if).toMatch(/needs\.functions\.result == 'success'/);
    expect((humo!.steps ?? []).map((p) => p.run ?? '').join('\n')).toMatch(/scripts\/humo-de-la-senal\.sh/);
  });

  it('el script exige que conteste el contador (400/403/405), y nada más lo da por bueno', () => {
    const script = readFileSync('scripts/humo-de-la-senal.sh', 'utf8');
    expect(script).toMatch(/\n\s*400\|403\|405\)/);
    // Un cuerpo que nunca cuenta: el humo no suma vistas.
    expect(script).toMatch(/--data '\{\}'/);
    expect(script.trimEnd()).toMatch(/exit 1$/);
  });
});
