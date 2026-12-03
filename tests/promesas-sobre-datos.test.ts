/**
 * **Ninguna página del sitio promete algo que el sitio desmiente** — sobre los
 * datos del visitante (B-781) y sobre la plata (B-851).
 *
 * ── De dónde sale este archivo ─────────────────────────────────────────────
 * `/apoyar` decía «no se guarda quién entró». Era **falso**: en la misma pantalla
 * está el banner de `AvisoDeCookies` diciendo que el sitio usa Google Analytics,
 * y con el consentimiento aceptado sale un `page_view` con su client-id (la
 * salida 12 del §5 de `docs/07-seguridad.md`). Lo encontró el
 * `auditor-privacidad`, se corrigió, y quedó un caso en
 * `tests/apoyo-del-sitio.test.ts` que prohíbe volver — **pero solo en esa
 * página**.
 *
 * Este archivo es el barrido general, y existe porque el caso de `/apoyar` mostró
 * que la afirmación **puede nacer falsa**, no solo envejecer. Son páginas
 * indexadas, escritas a mano, que hablan de tratamiento de datos: la única cosa
 * del sitio cuyo valor entero es que se le crea.
 *
 * ── Qué barre, y por qué la lista no está escrita a mano ───────────────────
 * Los archivos salen de **globs**, no de una lista: todo `src/lib/*DelSitio.ts`,
 * todas las páginas de `src/pages/` y los componentes de `src/components/sitio/`.
 * Una lista escrita a mano deja afuera la página que se escriba mañana, que es
 * exactamente el modo de falla que B-781 describe (`/apoyar` nació con la frase
 * falsa: el barrido tiene que agarrar a la página nueva sin que nadie lo agregue).
 *
 * `src/lib/ayuda.ts` **no** entra, y no es un olvido: es la ayuda del **panel de
 * admin**, no del sitio público. Ahí «la dirección no se guarda ni se publica» es
 * una afirmación sobre el formulario, verdadera, y no una promesa a un visitante.
 *
 * ── La regla, dicha en una línea ───────────────────────────────────────────
 * Una negación sobre medición o datos del visitante es un hallazgo **salvo que la
 * misma frase la condicione** («solo si lo aceptás», «hasta que elijas») **o la
 * acote** («para anotarte», «tu dirección»). Las dos escapatorias están acá abajo
 * con su motivo, y las dos se verifican en los dos sentidos: que el detector
 * agarre una frase falsa, y que no agarre una verdadera.
 *
 * ── El segundo eje: las promesas sobre plata — B-851 ───────────────────────
 * El archivo barre **dos familias** y se sigue llamando `promesas-sobre-datos`
 * porque así lo nombran B-781 y todo lo que lo cita; la clase, en cambio, es una
 * sola: **una afirmación pública que el propio sitio desmiente, en HTML
 * indexado**. La segunda familia salió de B-785, y de que este barrido no la vio:
 * la ayuda decía «no tiene publicidad y va a seguir así» mientras `/anunciar`
 * **vende espacio del sitio**, dos ítems más allá en el mismo encabezado. Las
 * fórmulas de arriba son sobre medición, así que la frase pasó en verde — y el
 * caso quedó resuelto en `tests/ayuda-del-sitio.test.ts`, o sea en **una sola
 * página**, que es exactamente lo que B-781 dijo que no alcanzaba.
 *
 * Lo que hace distinta a esta familia es que **su premisa se deriva**: la promesa
 * es imposible solo mientras el sitio venda espacio. El día que deje de venderlo,
 * `elSitioVendeEspacio()` da `false`, el barrido deja de exigirla y la frase
 * vuelve a ser escribible — sin que nadie tenga que acordarse de venir a borrar
 * un test que empezó a mentir.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mandarSenal, olvidarSenales } from '@/lib/publicidad/medicion';

const raiz = (rel: string): string => fileURLToPath(new URL(`../${rel}`, import.meta.url));

/**
 * El fuente **sin comentarios**. Los docblocks de estos archivos explican
 * justamente lo que los asertos prohíben —el de `comercialDelSitio.ts` cita «ni
 * un píxel» para razonar sobre él, el de `apoyoDelSitio.ts` cita la frase falsa
 * original— así que mirarlos con comentarios da falsos positivos. Mismo helper
 * que `tests/apoyo-del-sitio.test.ts`.
 */
const sinComentarios = (src: string): string =>
  src.replace(/\/\*[\s\S]*?\*\/{1}/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

/**
 * Un `.tsx` reducido a lo que **se lee**: el texto entre `>` y `<` de los
 * children de JSX, y todo literal de string o template — sin la sintaxis que
 * los rodea (nombres de etiqueta, `className=`, llaves, identificadores).
 *
 * ── Por qué hace falta, y por qué no es una lista de atributos a borrar ────
 * Un componente no es una página: la misma frase que en un `.astro` es prosa
 * corrida, en un `.tsx` vive rodeada de JSX — `<p className="body-md mt-4
 * text-super"> Todavía no guardaste nada. …`. Sin este paso, `className=…`
 * queda pegado a la frase real y la ventana de contexto de abajo mira código,
 * no lo que alguien lee (B-925).
 *
 * **No se descartan los valores de los atributos, solo el envoltorio.** Un
 * `ayuda="Lo usamos solo para escribirte si falta un dato. No sale al
 * sitio."` es prosa de verdad —la ayuda de un campo, visible en pantalla— y
 * borrar el atributo entero se la comería en silencio: exactamente el modo de
 * falla que este archivo existe para no tener (B-873, «da falsa cobertura»).
 * Por eso la regla no es «por nombre de atributo» —una lista de nombres se
 * desactualiza sola— sino «todo literal de string, esté donde esté»: la regla
 * general en vez de la lista de casos.
 *
 * Motivo por el que la segunda mitad de la alternancia no filtra `className`
 * de otras: no hay forma de saber, mirando solo el literal, si es una clase o
 * una frase — así que las dos entran, y son las fórmulas de abajo las que
 * deciden si hay algo que decir de lo que quedó.
 */
const textoLegibleDeJsx = (src: string): string => {
  const piezas: string[] = [];
  const patron =
    />([^<>{}]*)<|'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  for (const m of src.matchAll(patron)) {
    const texto = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? '').trim();
    if (texto) piezas.push(texto);
  }
  return piezas.join(' ');
};

/**
 * El fuente como **prosa corrida**.
 *
 * `esJsx` se pasa **solo** para un `.tsx`: un `.ts` no tiene JSX y su prosa ya
 * es legible tal cual (`apoyoDelSitio.ts`, `ayudaDelSitio.ts`…); pasarlo
 * igual no rompería nada —un `.ts` no tiene `>texto<` para encontrar—, pero
 * mentiría sobre qué archivo lo necesita.
 *
 * Los dos reemplazos del medio son lo que hace que esto funcione sobre código
 * **sin JSX**: el texto de esas páginas vive en literales **concatenados**
 * —`'…no cobra y ' + 'no guardamos…'`— y una frase partida en dos literales no
 * se puede leer con un regex de frase. Pegando la concatenación, la oración
 * vuelve a ser una oración, y la ventana de contexto de abajo puede buscarle
 * la condición.
 *
 * Con JSX no hacen nada, y a propósito: `textoLegibleDeJsx` ya extrae cada
 * literal **sin comillas** y los pega con un espacio —el mismo efecto, un
 * paso antes—, así que para cuando estos dos `replace` corren ya no queda
 * ninguna comilla que unir. Quedan igual en el pipeline en vez de un `if`
 * aparte: no hacen daño y evitan dos caminos que hacer lo mismo.
 */
const prosaDe = (src: string, esJsx = false): string => {
  const limpio = sinComentarios(src);
  const base = esJsx ? textoLegibleDeJsx(limpio) : limpio;
  return base
    .replace(/'\s*\+\s*'/g, '')
    .replace(/`\s*\+\s*`/g, '')
    .replace(/\s+/g, ' ');
};

/**
 * Toda página de `src/pages`, **a cualquier profundidad**.
 *
 * ── Por qué es recursivo desde el 2026-09-15 ──────────────────────────────
 * Era un `flatMap` de **dos niveles**: para cada directorio de `src/pages` leía
 * sus `.astro` y paraba ahí. Con `/guia/librerias/sumar.astro` y sus dos
 * hermanas, `src/pages/guia/` devuelve **directorios** y los descartaba: las
 * tres páginas con más promesas sobre datos personales de todo el sitio —«tu
 * contacto no se publica», «se borra a los 30 días», «la dirección exacta no se
 * publica»— quedaban fuera del barrido que existe exactamente para esa clase.
 *
 * Lo encontró el `auditor-privacidad`. Las promesas eran ciertas; lo que no
 * había era red, que es lo que este archivo aporta — y lo aporta porque
 * `/apoyar` **nació** con una frase falsa (B-780).
 */
const paginasDeSrc = (dir = 'src/pages'): string[] =>
  readdirSync(raiz(dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory()
      ? paginasDeSrc(`${dir}/${d.name}`)
      : d.name.endsWith('.astro')
        ? [`${dir}/${d.name}`]
        : [],
  );

/**
 * Los archivos barridos, por glob y no a mano.
 *
 * ── `src/components/publico/*.tsx` entró — B-925 ──────────────────────────
 * El `auditor-privacidad` lo había propuesto: los tres formularios repiten en
 * el componente los mismos carteles que su página («la dirección exacta no se
 * publica»), y hasta ahora esa repetición no tenía red — una promesa que
 * existiera **solo** en el componente (y no en la página que sí se barre)
 * podía colarse sin que nada la mirara.
 *
 * No entró en el primer intento por dos falsos positivos, y ninguno era una
 * promesa: «Todavía no guardaste nada» (`MisGuardados.tsx`, la lista vacía) y
 * «si no cobran o preferís no ponerlo» (`SumarLugar.tsx`, sobre lo que cobra
 * el lugar). Lo que arreglaba el hallazgo no era el glob: eran los detectores,
 * afinados para prosa de página y ciegos al sujeto de la frase. Se resolvió
 * en dos pasos, cada uno su propio commit:
 *
 * 1. `prosaDe()` sabe leer JSX (`esJsx`): un `.tsx` se reduce al texto entre
 *    `>` y `<` y a los literales de string, sin `className=…` ni el resto del
 *    envoltorio — la frase que queda es la que se lee.
 * 2. Los dos detectores que disparaban se acotaron al **sujeto**: «no
 *    guardaste» es segunda persona (la acción de quien lee) y no «no
 *    guardamos»; «cobran» es tercera del plural (un tercero) y no «nosotros».
 *
 * Con los dos cambios, el glob extendido no encuentra los dos falsos
 * positivos — la suite completa de este archivo lo verifica cada vez que
 * corre — y no se aflojó ningún detector con una excepción por archivo.
 *
 * **Verificado por mutación (regla del repo, B-873):** se metió a propósito
 * «No guardamos tu dirección exacta.» en `SumarLugar.tsx` — una promesa
 * falsa, porque el formulario sí manda `direccion` a Firestore aunque no se
 * publique — y `npx vitest run tests/promesas-sobre-datos.test.ts` se puso en
 * rojo, señalando el archivo, la fórmula (`no se guarda / no guardamos / no
 * se mide`) y la frase exacta. Se sacó después de confirmarlo. Sin este
 * commit el hallazgo no existía: el barrido no llegaba al archivo.
 */
const archivosBarridos = (): string[] => {
  const libs = readdirSync(raiz('src/lib'))
    .filter((f) => /DelSitio\.ts$/.test(f))
    .map((f) => `src/lib/${f}`);
  const componentesSitio = readdirSync(raiz('src/components/sitio'))
    .filter((f) => f.endsWith('.astro'))
    .map((f) => `src/components/sitio/${f}`);
  const componentesPublico = readdirSync(raiz('src/components/publico'))
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => `src/components/publico/${f}`);
  return [...libs, ...paginasDeSrc(), ...componentesSitio, ...componentesPublico];
};

/**
 * Un archivo barrido, ya leído y ya vuelto prosa.
 *
 * Existe para que un detector pueda barrer **un texto** y no solo un archivo del
 * repo: las dos frases de B-785 —la que hubo que corregir y la corrección— son
 * historia y no viven en ninguna salida, así que se pasan como texto con el
 * nombre de dónde salieron, que es lo que después aparece en el mensaje de error.
 */
interface Fuente {
  archivo: string;
  prosa: string;
}

const deArchivos = (archivos: readonly string[]): Fuente[] =>
  archivos.map((archivo) => ({
    archivo,
    prosa: prosaDe(readFileSync(raiz(archivo), 'utf8'), archivo.endsWith('.tsx')),
  }));

const deTexto = (archivo: string, texto: string): Fuente => ({ archivo, prosa: prosaDe(texto) });

/**
 * Las formas de negar que se mide o se guarda algo del visitante.
 *
 * Son **fórmulas**, no una lista de frases prohibidas: lo que se detecta es el
 * verbo de la negación, y la decisión de si está bien o mal la toma la ventana de
 * contexto. Así una frase nueva que diga lo mismo con otras palabras cae en el
 * mismo patrón.
 */
const NEGACIONES: readonly { nombre: string; patron: RegExp }[] = [
  {
    nombre: 'no se guarda / no guardamos / no se mide',
    /*
     * **Acotada al sujeto — B-925.** «No guardaste nada» es la acción de
     * quien lee (segunda persona, pretérito: guard-**aste**) y no una
     * promesa del sitio; «no guardamos» y «no se guarda» sí lo son. Las dos
     * comparten el mismo prefijo —«guarda»— así que un `\w*` abierto después
     * del verbo capturaba las dos por igual. El `(?!ste\b)` es la exclusión
     * mínima: bloquea el pretérito de segunda persona de los verbos en
     * `-ar` de esta lista (guard**aste**, almacen**aste**, registr**aste**,
     * rastre**aste**) sin tocar la primera persona del plural ni la forma
     * impersonal, que siguen entrando por el mismo `\w*`.
     */
    patron:
      /no (se |te )?(guarda|guardamos|almacena|almacenamos|registra|registramos|mide|medimos|rastrea|rastreamos|sigue|seguimos)(?!ste\b)\w*/gi,
  },
  {
    nombre: 'sin analítica / sin seguimiento / sin cookies',
    patron: /sin (anal[íi]tica|seguimiento|rastreo|cookies|m[eé]tricas|medici[óo]n)/gi,
  },
  {
    nombre: 'no usamos cookies / no hay analítica',
    patron: /no (usamos|hay|tenemos) (cookies|anal[íi]tica|seguimiento|rastreo|medici[óo]n)/gi,
  },
  { nombre: 'nadie te sigue', patron: /nadie te (sigue|rastrea|mira|ve)\w*/gi },
  {
    /*
     * **La estrenó el correo de B-847, y la señaló el `auditor-privacidad`.**
     * Hasta que el sitio público pidió un dato no había ninguna frase de esta
     * forma, así que la fórmula no existía: las cuatro de arriba hablan de
     * *guardar* y *medir*, y «no te pedimos» dice lo mismo un paso antes. Es la
     * puerta por la que una página nueva puede prometer en absoluto («acá no se
     * pide nada») sin que nada la mire.
     *
     * La escapatoria es la de siempre y no una excepción: nombrar de qué habla.
     * «Tu dirección y nada más, no pedimos ninguna otra cosa» pasa por el
     * alcance «tu dirección», que es lo que la vuelve verdadera.
     */
    nombre: 'no pedimos / no se pide',
    /*
     * **Primera persona o impersonal, nunca la tercera**, y hace falta: la
     * ayuda dice «algunas **no piden** inscripción», que habla de las
     * actividades y no de nosotros. Un `piden` suelto lo agarraba, y un barrido
     * que se pone rojo por una frase ajena al tema se afloja (B-180).
     */
    patron: /no (te )?(pedimos|solicitamos)\w*|no se (pide|piden|solicita|solicitan)\b/gi,
  },
];

/**
 * Lo que vuelve verdadera a una negación: **la condición del consentimiento**.
 *
 * Es la forma que el banner ya usa («No se instala ninguna medición **hasta que
 * elijas**») y la que `/apoyar` tuvo que adoptar.
 *
 * **Ojo con lo que una condición NO arregla — B-848.** El banner decía «no se
 * instala **nada** hasta que elijas», condicionado y todo, y dejó de ser cierto
 * el día que existieron los favoritos: quien apretó «Rechazar» y después guardó
 * una actividad tiene algo escrito en su navegador. La condición cubre *cuándo*;
 * no cubre que el **objeto** de la negación sea el mundo entero. Eso lo mira el
 * caso «una negación cuyo objeto es "nada"» de más abajo. No es una escapatoria del test: es la única
 * manera de decir la verdad sobre esto, porque el sitio no mide hasta que alguien
 * acepta y sí mide después.
 */
const CONDICIONES =
  /solo si|s[oó]lo si|si (lo |la )?acept|hasta que (elijas|acept|digas)|con (tu |su )?consentimiento|sin (tu |su )?consentimiento|mientras no acept|si no acept|si acept/i;

/**
 * Lo que también vuelve verdadera a una negación: **el alcance explícito**.
 *
 * «No te pedimos ni guardamos datos **para anotarte**» es cierto sin condición
 * ninguna —esta agenda no toma inscripciones— y «no usamos **tu dirección** para
 * nada más que responderte» también. La diferencia con la frase que `/apoyar`
 * tuvo que corregir es que aquélla negaba en absoluto («no se guarda quién
 * entró») y éstas nombran de qué hablan.
 *
 * La lista es corta a propósito. Cada entrada es una promesa que alguien tiene
 * que poder desmentir mirando el código, y agregarle una es agregar una promesa.
 */
const ALCANCES =
  /para anotarte|para inscribirte|de inscripci[óo]n|tu direcci[óo]n|tu mail|tu correo|datos personales para|en ning[úu]n lado/i;

/** ±160 caracteres alrededor del match: la frase y sus vecinas inmediatas. */
const ventana = (prosa: string, indice: number, largo: number): string =>
  prosa.slice(Math.max(0, indice - 160), indice + largo + 160);

interface Hallazgo {
  archivo: string;
  formula: string;
  frase: string;
}

const barrerPromesas = (archivos: readonly string[]): Hallazgo[] =>
  barrerFuentes(deArchivos(archivos));

/**
 * El mismo barrido sobre **texto**, para poder ejercitar una fórmula con la
 * frase que existe para dispararla sin tener que versionar un archivo por
 * fórmula. Es lo que `barrerPlata` ya hacía; esta familia lo ganó con B-847,
 * cuando entraron dos fórmulas nuevas y no había dónde probarlas.
 */
const barrerFuentes = (fuentes: readonly Fuente[]): Hallazgo[] => {
  const hallazgos: Hallazgo[] = [];
  for (const { archivo, prosa } of fuentes) {
    for (const { nombre, patron } of NEGACIONES) {
      // `matchAll` sobre una copia: el `lastIndex` de un regex global es estado.
      for (const m of prosa.matchAll(new RegExp(patron.source, patron.flags))) {
        const contexto = ventana(prosa, m.index, m[0].length);
        if (CONDICIONES.test(contexto) || ALCANCES.test(contexto)) continue;
        hallazgos.push({ archivo, formula: nombre, frase: contexto.trim() });
      }
    }
  }
  return hallazgos;
};

// ───────────────────────────────────────────────────────────────────────────
// Familia 2 — las promesas sobre plata (B-851)
// ───────────────────────────────────────────────────────────────────────────

/**
 * **La premisa de toda esta familia, derivada y no afirmada a mano.**
 *
 * Ninguna de las promesas de abajo es falsa por sí sola: son falsas **porque el
 * sitio vende espacio**. Así que la premisa se lee del código que la hace cierta
 * —`comercialDelSitio.ts` ofreciendo publicidad, y `/anunciar` existiendo como
 * página— y no de una constante puesta acá.
 *
 * La diferencia importa el día que el sitio deje de vender espacio: el barrido se
 * apaga solo y la promesa vuelve a ser escribible, en vez de quedar un test
 * exigiendo callar algo que ya es verdad. Se lee la **prosa** y no el fuente
 * entero a propósito: el docblock de ese módulo razona largo sobre publicidad, y
 * lo que decide acá es lo que la página **dice**, no lo que su comentario cuenta.
 */
const elSitioVendeEspacio = (): boolean =>
  /publicidad/i.test(prosaDe(readFileSync(raiz('src/lib/comercialDelSitio.ts'), 'utf8'))) &&
  existsSync(raiz('src/pages/anunciar.astro'));

interface FormulaDePlata {
  nombre: string;
  patron: RegExp;
  /**
   * Si **nombrar el alcance** la puede volver verdadera.
   *
   * «Publicar es gratis y va a seguir siendo gratis» dice qué es gratis y es
   * cierto; «no tiene publicidad» no tiene alcance que la salve, porque no habla
   * de lo que se le cobra a quien lee sino de lo que el sitio hace, y el sitio
   * vende espacio.
   *
   * Sin esta distinción el barrido se perdería justamente la frase de B-785: venía
   * con un alcance legítimo pegado —«es gratis, no tiene publicidad y va a seguir
   * así»— y el alcance, que rescataba a la mitad verdadera, le habría dado paso
   * también a la falsa.
   */
  acotable: boolean;
}

/**
 * Las formas de prometer que acá no hay plata de por medio.
 *
 * Mismo criterio que `NEGACIONES`: son **fórmulas** y no una lista de frases
 * prohibidas. Las tres primeras hablan de lo que el sitio **hace** —vender
 * espacio— y las dos últimas de lo que **cuesta usarlo**; por eso solo las dos
 * últimas se pueden acotar.
 */
const PROMESAS_SOBRE_PLATA: readonly FormulaDePlata[] = [
  {
    nombre: 'no tiene publicidad / no hay anuncios',
    patron:
      /no (tiene|hay|va a haber|vas a ver|tenemos|vamos a tener)\w* (ning[úu]n[ao]?s? )?(publicidad|anuncios?|avisos? publicitarios?|pauta|banners?)/gi,
    acotable: false,
  },
  {
    nombre: 'sin publicidad / libre de anuncios',
    patron: /(sin|libre de) (publicidad|anuncios|pauta|banners)/gi,
    acotable: false,
  },
  {
    nombre: 'no vendemos espacio / no se vende nada',
    patron: /no (se |te )?(vende|vendemos|alquila|alquilamos)\w* (nada|espacio|lugar|publicidad)/gi,
    acotable: false,
  },
  {
    nombre: 'nunca vamos a cobrar / no se cobra',
    /*
     * **Acotada al sujeto — B-925.** «Si no cobran» sobre lo que cobra un
     * lugar (tercero, plural: `SumarLugar.tsx`) no es «nunca vamos a
     * cobrar» sobre el sitio. Gramaticalmente «cobran» es siempre tercera
     * persona del plural —nunca «nosotros»—, así que no hace falta una
     * ventana de contexto para distinguirlas: alcanza con no matchearla. Se
     * saca `cobran` de la lista y `van a` del auxiliar —el mismo motivo,
     * tercera del plural— y queda `cobra` bare (impersonal: «esta agenda no
     * cobra», la frase real de `/ayuda`), `cobramos` (primera del plural) y
     * `cobrar` (infinitivo, para «no vamos/va a cobrar»).
     */
    patron: /(nunca|jam[áa]s|no) (te |se |le )?(vamos a |va a )?(cobrar|cobra(?!n\b)|cobramos)\w*/gi,
    acotable: true,
  },
  {
    nombre: 'siempre va a ser gratis',
    patron:
      /((siempre|nunca) [^.]{0,24}gratis|va(n)? a seguir siendo gratis|gratis para siempre|gratis y va a seguir)/gi,
    acotable: true,
  },
];

/**
 * Lo que vuelve verdadera a una promesa sobre plata: **nombrar la excepción**.
 *
 * Es lo que hizo la respuesta de `/ayuda` al corregirse. No dice «no hay
 * publicidad»: dice que entrar y publicar son gratis y que **un espacio sí puede
 * pagar para que se lo vea**. Una frase que nombra a `/anunciar` no lo esconde, y
 * es la única forma de hablar del tema sin mentir.
 */
const CONDICIONES_PLATA =
  /s[íi] (puede|pueden|pod[ée]s) pagar|pagar para que se lo vea|salvo|excepto|el espacio que se (vende|paga)/i;

/**
 * Lo que también la vuelve verdadera: **decir qué es lo gratis**.
 *
 * Entrar es gratis, publicar una actividad es gratis, la agenda es gratis para
 * quien la usa, y anotarse a una actividad no pasa por acá. Las cuatro son ciertas
 * y las cuatro nombran de qué hablan; lo que no se puede escribir es la promesa
 * sin sujeto («nunca vamos a cobrar»), que abarca también lo que sí se cobra.
 *
 * La lista es corta a propósito, igual que `ALCANCES`: cada entrada es una promesa
 * que alguien tiene que poder desmentir mirando el código, y agregarle una es
 * agregar una promesa.
 */
const ALCANCES_PLATA =
  /entrar es gratis|publicar\w* (una actividad )?(es gratis|no cuesta|tampoco)|la agenda es gratis|esta agenda no|no toma inscripciones|para anotarte/i;

const barrerPlata = (fuentes: readonly Fuente[]): Hallazgo[] => {
  // La premisa. Sin espacio vendido no hay promesa imposible, y el barrido no
  // tiene nada que exigirle a nadie.
  if (!elSitioVendeEspacio()) return [];

  const hallazgos: Hallazgo[] = [];
  for (const { archivo, prosa } of fuentes) {
    for (const { nombre, patron, acotable } of PROMESAS_SOBRE_PLATA) {
      // `matchAll` sobre una copia: el `lastIndex` de un regex global es estado.
      for (const m of prosa.matchAll(new RegExp(patron.source, patron.flags))) {
        const contexto = ventana(prosa, m.index, m[0].length);
        if (CONDICIONES_PLATA.test(contexto)) continue;
        if (acotable && ALCANCES_PLATA.test(contexto)) continue;
        hallazgos.push({ archivo, formula: nombre, frase: contexto.trim() });
      }
    }
  }
  return hallazgos;
};

describe('el barrido mira archivos de verdad — control positivo', () => {
  it('los globs encuentran las cuatro páginas de texto y el banner', () => {
    /*
     * Sin esto, un glob que no matchea nada deja el test en verde **sin barrer
     * nada**, que es la forma en que un barrido pasa sin verificar. Se nombran las
     * cinco piezas que B-781 identificó, y son un **subconjunto**: el glob trae
     * más, y eso es el punto.
     */
    const archivos = archivosBarridos();
    for (const esperado of [
      'src/lib/apoyoDelSitio.ts',
      'src/lib/ayudaDelSitio.ts',
      'src/lib/contactoDelSitio.ts',
      'src/lib/comercialDelSitio.ts',
      'src/components/sitio/AvisoDeCookies.astro',
    ]) {
      expect(archivos, `el glob no trajo ${esperado}`).toContain(esperado);
    }
    // Y las páginas, que es donde vivían el título y la meta de `/apoyar` cuando
    // estaban exentas del barrido de su propio módulo.
    expect(archivos).toContain('src/pages/apoyar.astro');
    expect(archivos).toContain('src/pages/ayuda.astro');
  });

  it('y desde B-925 llega a `src/components/publico/*.tsx`, donde vivían los dos falsos positivos', () => {
    /*
     * Los dos componentes concretos que motivaron el ítem: si el glob dejara
     * de traerlos, este caso lo dice antes de que alguien note que el barrido
     * de más abajo quedó mirando menos de lo que cree.
     */
    const archivos = archivosBarridos();
    expect(archivos).toContain('src/components/publico/MisGuardados.tsx');
    expect(archivos).toContain('src/components/publico/SumarLugar.tsx');
  });

  it('y llega a CUALQUIER profundidad de `src/pages`, no a dos niveles', () => {
    /*
     * **El hallazgo del `auditor-privacidad` del 2026-09-15.** El glob era un
     * `flatMap` de dos niveles, así que `src/pages/guia/` devolvía directorios y
     * los descartaba: las tres páginas con más promesas sobre el dato personal de
     * un tercero de todo el sitio —«tu contacto no se publica», «se borra a los
     * 30 días», «la dirección exacta no se publica»— quedaban afuera del barrido
     * que existe exactamente para esa clase. Las frases eran ciertas; lo que no
     * había era red.
     *
     * MUTACIÓN PROBADA: volver al `flatMap` de dos niveles deja este caso en rojo
     * nombrando las tres.
     */
    const archivos = archivosBarridos();
    for (const seccion of ['librerias', 'suscripciones', 'lugares']) {
      expect(archivos, `el glob no llega a /guia/${seccion}/sumar`).toContain(
        `src/pages/guia/${seccion}/sumar.astro`,
      );
    }
  });

  it('la ayuda del panel NO entra, y es una decisión y no un olvido', () => {
    /*
     * `src/lib/ayuda.ts` dice «la dirección se queda en pantalla pero no se guarda
     * ni se publica», que es una afirmación **sobre el formulario del panel** y es
     * verdadera. No es una promesa a un visitante de un sitio indexado, que es la
     * clase que este archivo cuida. Si algún día la ayuda del panel se publica,
     * este caso se pone en rojo y hay que redecidirlo.
     */
    expect(archivosBarridos()).not.toContain('src/lib/ayuda.ts');
    expect(readFileSync(raiz('src/lib/ayuda.ts'), 'utf8')).toContain('no se guarda ni se publica');
  });

  it('la prosa pega los literales concatenados: una frase partida se lee entera', () => {
    /*
     * La pieza que hace que esto funcione sobre código. Sin el pegado, «no cobra y
     * ' + 'no guardamos» son dos strings y la ventana de contexto nunca alcanza la
     * condición que está en el literal de al lado.
     */
    const partida = "const x = 'No guardamos nada ' +\n  'salvo si lo aceptás.';";
    expect(prosaDe(partida)).toContain('No guardamos nada salvo si lo aceptás.');
  });

  it('con esJsx, la prosa de un .tsx es lo que se lee y no el JSX que lo rodea — B-925', () => {
    /*
     * El caso real que motivó el cambio: `className=…` pegado a la frase real
     * dejaba una ventana de contexto que era código, no prosa. Con `esJsx`,
     * `<p className="body-md mt-4 text-super">` desaparece del todo y la
     * frase queda como la leería alguien.
     */
    const jsx = `
      export function X() {
        return (
          <p className="body-md mt-4 text-super">
            Todavía no guardaste nada.
          </p>
        );
      }
    `;
    const prosa = prosaDe(jsx, true);
    expect(prosa).toContain('Todavía no guardaste nada.');
    // Lo que desaparece es el nombre del atributo y el `=` — no el valor:
    // ver el caso de `ayuda` más abajo.
    expect(prosa).not.toContain('className=');
    expect(prosa).not.toContain('<p');
    expect(prosa).not.toContain('export function');

    /*
     * Y lo que NO se descarta: un valor de atributo es un literal de string
     * como cualquier otro, y puede ser prosa real (la `ayuda` de un campo).
     * Borrarlo por ser atributo se comería una promesa entera en silencio —
     * exactamente el modo de falla que este archivo persigue (B-873). La regla
     * no distingue por nombre de atributo, así que `className` entra también
     * —no hay forma de saber, mirando solo el literal, si es una clase o una
     * frase—, y son las fórmulas de más abajo las que deciden si hay algo que
     * decir de lo que quedó.
     */
    const conAyuda = `<input ayuda="No sale al sitio." className="x" />`;
    const prosaAyuda = prosaDe(conAyuda, true);
    expect(prosaAyuda).toContain('No sale al sitio.');
    expect(prosaAyuda).not.toContain('ayuda=');
  });
});

describe('ninguna página promete sobre datos algo que el sitio contradice — B-781', () => {
  it('el barrido no encuentra una sola negación absoluta', () => {
    /*
     * **El caso que este archivo existe para tener.** Si falla, el mensaje dice
     * qué archivo, qué fórmula y la frase: las tres cosas que hacen falta para
     * decidir si la frase se acota, se condiciona o se saca.
     *
     * Y ojo con el arreglo fácil: **agregar la frase a `ALCANCES` no es
     * arreglarla**. Cada entrada de esa lista es una promesa que alguien tiene que
     * poder desmentir mirando el código.
     *
     * MUTACIÓN PROBADA con la frase que este barrido encontró de verdad:
     * `/ayuda` decía «esta agenda no toma inscripciones, no cobra y **no guarda
     * tus datos**», que es la misma clase que la de `/apoyar` —negación absoluta,
     * página indexada— y era la única del sitio. Reponerla deja este caso en rojo
     * nombrando el archivo, la fórmula y la frase. Se corrigió acotándola: «no te
     * pedimos ni guardamos datos **para anotarte**», que es lo que la respuesta
     * quería decir y ahora es verdad literal.
     */
    const hallazgos = barrerPromesas(archivosBarridos());
    expect(
      hallazgos.map((h) => `${h.archivo} · ${h.formula} · «${h.frase}»`),
      'el sitio mide con consentimiento (salida 12). Condicionalo, acotalo, o no lo digas.',
    ).toEqual([]);
  });

  it('DETECTOR: la frase que /apoyar tuvo que corregir se agarra', () => {
    /*
     * El control negativo, con la frase histórica de verdad. Sin esto, un regex
     * roto dejaría el caso de arriba en verde para siempre — y este archivo es
     * justamente el que se escribió porque una frase falsa pasó desapercibida.
     */
    const hallazgos = barrerPromesas(['tests/fixtures/promesa-falsa.ts']);
    expect(hallazgos.length, 'el detector no agarró «no se guarda quién entró»').toBe(1);
    expect(hallazgos[0]!.formula).toContain('no se guarda');
  });

  it('DETECTOR: las dos fórmulas que estrenó el correo disparan, y la acotada no — B-847', () => {
    /*
     * Una fórmula que ningún caso dispara se puede achicar entera sin que nada
     * se ponga en rojo, y a éstas no las ejercita el texto publicado —hoy nadie
     * promete eso, que es justamente lo que el barrido cuida—. Es el mismo
     * criterio con el que la familia de la plata tiene una fuente por fórmula.
     *
     * La tercera es la forma **acotada** y tiene que pasar: es el texto que hoy
     * está al lado del campo del correo, y lo que la rescata no es una
     * excepción sino nombrar de qué habla («tu dirección»).
     */
    expect(
      barrerFuentes([
        deTexto('la promesa de no pedir, sin sujeto', 'Para leer la agenda no te pedimos nada.'),
        deTexto('la misma, en impersonal', 'Acá no se pide ningún dato para entrar.'),
      ]).map((h) => `${h.archivo} · ${h.formula}`),
      'una fórmula dejó de disparar sobre la frase que existe para dispararla',
    ).toEqual([
      'la promesa de no pedir, sin sujeto · no pedimos / no se pide',
      'la misma, en impersonal · no pedimos / no se pide',
    ]);

    expect(
      barrerFuentes([
        deTexto(
          'la forma acotada, que es la que está publicada',
          'Tu dirección de mail. Nada más que eso: no pedimos tu nombre ni ninguna otra cosa.',
        ),
      ]),
      'el barrido se pasó de rosca: la frase nombra de qué habla',
    ).toEqual([]);
  });

  it('DETECTOR: y no agarra la forma condicionada ni la acotada', () => {
    /*
     * La otra dirección, que es la que evita que este archivo se vuelva un
     * impuesto: el banner («No se instala nada hasta que elijas») y la respuesta
     * de `/ayuda` («no te pedimos ni guardamos datos para anotarte») son
     * verdaderas y tienen que pasar.
     */
    expect(barrerPromesas(['tests/fixtures/promesa-condicionada.ts'])).toEqual([]);
  });

  it('DETECTOR: «no guardaste» es la acción de quien lee, no una promesa — B-925', () => {
    /*
     * La clase, no la instancia: no es solo `MisGuardados.tsx`, es *cualquier*
     * pretérito de segunda persona de estos verbos. Las tres primeras son la
     * acción de quien lee y no tienen que disparar nunca; la cuarta es la
     * misma frase con el sujeto que sí importa, y tiene que seguir disparando
     * — si dejara de hacerlo, la exclusión se pasó de rosca.
     */
    expect(
      barrerFuentes([
        deTexto('la lista vacía de guardados', 'Todavía no guardaste nada.'),
        deTexto('otro verbo de la lista, misma persona', 'No almacenaste ningún dato acá.'),
        deTexto('tercer verbo', 'No registraste tu actividad en esta sesión.'),
        deTexto('control: la misma clase de frase, sujeto correcto', 'No guardamos nada de lo que mirás.'),
      ]).map((h) => `${h.archivo} · ${h.formula}`),
    ).toEqual(['control: la misma clase de frase, sujeto correcto · no se guarda / no guardamos / no se mide']);
  });
});

describe('una negación cuyo objeto es «nada» no se salva con una condición — B-848', () => {
  /*
   * **La clase que el barrido de arriba no puede ver, y por qué es una clase.**
   * Aquél pregunta *cuándo* vale la negación —«hasta que elijas», «si aceptás»—
   * y con eso alcanzaba mientras el sitio no escribiera nada en el dispositivo
   * sin permiso. Desde B-848 sí escribe: los favoritos y las búsquedas guardadas
   * son almacenamiento **que la persona pidió**, funcional y exento del banner,
   * pero escrito igual y también cuando apretó «Rechazar».
   *
   * O sea que «no se instala **nada** hasta que elijas» pasaba el barrido —tiene
   * su condición— y era falsa. Lo que falla no es el *cuándo*: es que el
   * **objeto** de la negación sea el mundo entero. Una frase así envejece sola
   * en cuanto el sitio gana una función, sin que nadie la toque.
   *
   * La red es angosta a propósito: solo los verbos de «poner algo en el
   * dispositivo o mandarlo afuera» seguidos de «nada». Se salva nombrando de qué
   * habla —«ninguna medición», «ninguna cookie»—, que es lo que hace verdadera a
   * la frase y no una excepción del test.
   */
  /*
   * **`queda` y el `se` opcional entraron con B-847.** «Acá no queda nada tuyo»
   * es exactamente la misma frase que «no se instala nada» con otro verbo, y la
   * primera versión del texto del correo la tenía; el regex no la veía porque
   * pedía el `se` y no conocía ese verbo. Lo señaló el `auditor-privacidad`.
   */
  const OBJETO_ABSOLUTO =
    /no (se )?(instala|guarda|manda|env[íi]a|escribe|comparte|queda)\w*\s+nada\b/gi;

  it('ninguna página del sitio niega en absoluto sobre el dispositivo', () => {
    /*
     * MUTACIÓN PROBADA: volver a poner «No se instala nada hasta que elijas» en
     * `AvisoDeCookies.astro` pone este caso en rojo — y el barrido de negaciones
     * de arriba lo deja pasar, que es exactamente el agujero que este caso vino
     * a tapar.
     */
    const hallazgos: string[] = [];
    for (const { archivo, prosa } of deArchivos(archivosBarridos())) {
      for (const m of prosa.matchAll(OBJETO_ABSOLUTO)) {
        hallazgos.push(`${archivo}: «${ventana(prosa, m.index, m[0].length).trim()}»`);
      }
    }
    expect(
      hallazgos,
      'el objeto de la negación es el mundo entero: nombrá de qué habla —«ninguna ' +
        'medición», «ninguna cookie»—. Una condición dice *cuándo* vale, no *sobre qué*, ' +
        'y esa frase envejece sola en cuanto el sitio gana una función (B-848)',
    ).toEqual([]);
  });

  it('DETECTOR: la frase vieja del banner se agarra, y la corregida no', () => {
    // Sin esto, un regex que dejó de matchear nada haría pasar el caso de arriba
    // sin haber mirado.
    const vieja = 'Usamos Google Analytics. No se instala nada hasta que elijas.';
    const nueva = 'Usamos Google Analytics. No se instala ninguna medición hasta que elijas.';
    expect([...vieja.matchAll(OBJETO_ABSOLUTO)]).toHaveLength(1);
    expect([...nueva.matchAll(OBJETO_ABSOLUTO)]).toHaveLength(0);
  });
});

describe('el contador de los banners mide sin consentimiento, y ninguna página lo niega — B-2238', () => {
  /*
   * **La premisa se deriva del comportamiento, no se afirma a mano** — el mismo
   * criterio que `elSitioVendeEspacio()`. El aviso de cookies decía «no se
   * instala ninguna medición hasta que elijas» mientras `mandarSenal` mandaba la
   * vista y el clic de cada banner también a quien había apretado «Rechazar».
   * D-1280 deja al contador exento del consentimiento (sin cookies, sin
   * identificador, sin IP guardada); lo que no puede quedar es una página que
   * prometa lo contrario.
   *
   * Si el día de mañana el contador pasa a esperar el consentimiento,
   * `elContadorMideSinConsentimiento()` da `false` y la promesa vuelve a ser
   * escribible sin que nadie tenga que venir a borrar este caso.
   */
  const elContadorMideSinConsentimiento = (): boolean => {
    olvidarSenales();
    const enviadas: string[] = [];
    // Quien rechazó: el consentimiento guardado dice «rechazado».
    const previo = (globalThis as { localStorage?: unknown }).localStorage;
    const almacen = new Map<string, string>([['agenda:consentimiento-analitica', 'rechazado']]);
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => almacen.get(k) ?? null,
      setItem: (k: string, v: string) => void almacen.set(k, v),
      removeItem: (k: string) => void almacen.delete(k),
    };
    try {
      mandarSenal('v', 'ban_00000000-0000-4000-8000-000000000000', 'home-listado', {
        pagina: '/prueba-b-2238',
        almacen: null,
        enviar: (url) => {
          enviadas.push(url);
          return true;
        },
      });
    } finally {
      (globalThis as { localStorage?: unknown }).localStorage = previo;
      olvidarSenales();
    }
    return enviadas.length > 0;
  };

  /*
   * Las formas de prometer que no hay medición sin elegir. Angostas a propósito:
   * «ninguna medición», «no se mide nada», «lo único que se mide». El barrido
   * general de B-781 no las ve, porque vienen con su condición («hasta que
   * elijas») y la condición dice *cuándo*, no *qué* — es la misma lección que
   * B-848.
   */
  const PROMESA_DE_NO_MEDIR =
    /ninguna medici[óo]n|no se mide nada|no medimos nada|lo [úu]nico que (se mide|medimos)/gi;

  it('la premisa: una señal de banner sale aunque el consentimiento diga «rechazado»', () => {
    expect(
      elContadorMideSinConsentimiento(),
      'si el contador pasó a esperar el consentimiento, el caso de abajo sobra: borralo con su motivo (D-1280)',
    ).toBe(true);
  });

  it('ninguna página promete «ninguna medición» mientras el contador mida sin consentimiento', () => {
    /*
     * MUTACIÓN PROBADA: volver a poner «No se instala ninguna medición hasta que
     * elijas» en `AvisoDeCookies.astro` pone este caso en rojo, y el barrido
     * general lo deja pasar por la condición.
     */
    if (!elContadorMideSinConsentimiento()) return;
    const hallazgos: string[] = [];
    for (const { archivo, prosa } of deArchivos(archivosBarridos())) {
      for (const m of prosa.matchAll(PROMESA_DE_NO_MEDIR)) {
        hallazgos.push(`${archivo}: «${ventana(prosa, m.index, m[0].length).trim()}»`);
      }
    }
    expect(
      hallazgos,
      'el contador de los banners mide sin consentimiento (D-1280): nombrá lo que espera la ' +
        'elección —Google Analytics— y decí qué cuenta el contador',
    ).toEqual([]);
  });

  it('y el aviso de cookies dice qué cuentan los banners', () => {
    const aviso = prosaDe(readFileSync(raiz('src/components/sitio/AvisoDeCookies.astro'), 'utf8'));
    expect(aviso).toMatch(/banners cuentan vistas y clics/i);
    expect(aviso).toMatch(/No se instala Google Analytics hasta que elijas/);
    // «ni datos tuyos» no: el registro de pedidos de Cloud Run anota la IP aunque
    // el código no la guarde. Se afirma lo que guardamos nosotros.
    expect(aviso).not.toMatch(/ni datos tuyos/i);
    expect(aviso).toMatch(/se guarda solo el total/);
  });

  it('DETECTOR: agarra la frase vieja del aviso y deja pasar la nueva', () => {
    const vieja = 'No se instala ninguna medición hasta que elijas, y se puede cambiar después.';
    const nueva =
      'No se instala Google Analytics hasta que elijas, y se puede cambiar después. Los banners ' +
      'cuentan vistas y clics sin cookies, y de eso se guarda solo el total por banner y por día.';
    expect([...vieja.matchAll(PROMESA_DE_NO_MEDIR)]).toHaveLength(1);
    expect([...nueva.matchAll(PROMESA_DE_NO_MEDIR)]).toHaveLength(0);
  });
});

describe('ninguna página promete sobre plata algo que el sitio desmiente — B-851', () => {
  it('la premisa se deriva de /anunciar, y hoy el sitio sí vende espacio', () => {
    /*
     * **El caso que sostiene a los otros tres.** Si esto se pone en rojo hay
     * exactamente dos motivos, y son opuestos:
     *
     * 1. El sitio dejó de vender espacio. Entonces la familia entera sobra:
     *    `barrerPlata` ya devuelve vacío solo, y lo que corresponde es **borrarla
     *    con su motivo escrito**, no dejarla apagada.
     * 2. La derivación se rompió —`/anunciar` se renombró, el texto dejó de decir
     *    «publicidad»— y el sitio sigue vendiendo espacio. Entonces el barrido se
     *    apagó en silencio, que es el modo de falla que este caso existe para que
     *    no pase, y hay que arreglar la derivación.
     *
     * El aserto no puede distinguirlos; el mensaje manda a mirar cuál es.
     */
    expect(
      elSitioVendeEspacio(),
      'si /anunciar dejó de vender espacio, borrá esta familia; si no, la derivación se rompió',
    ).toBe(true);
  });

  it('el barrido no encuentra una sola promesa sobre plata sin acotar', () => {
    /*
     * El gemelo del caso de B-781, sobre el otro eje. El mensaje dice archivo,
     * fórmula y frase, que es lo que hace falta para elegir entre las tres
     * salidas: nombrar la excepción, decir qué es lo gratis, o no prometerlo.
     *
     * Y ojo con el arreglo fácil, que acá es todavía más tentador que en la
     * familia de datos: **agregar la frase a `ALCANCES_PLATA` no es arreglarla**.
     *
     * MUTACIÓN PROBADA: sacarle la escapatoria del alcance a `barrerPlata`
     * (`acotable && ALCANCES_PLATA`) deja este caso en rojo nombrando las tres
     * frases acotadas que hoy están publicadas —dos de `/apoyar` y una de
     * `/ayuda`—, o sea que esto barre texto vivo y no aire. Que la frase de B-785
     * caiga cuando vuelve a aparecer se prueba abajo, sobre la frase misma.
     */
    const hallazgos = barrerPlata(deArchivos(archivosBarridos()));
    expect(
      hallazgos.map((h) => `${h.archivo} · ${h.formula} · «${h.frase}»`),
      '/anunciar vende espacio del sitio. Nombrá la excepción, decí qué es lo gratis, o no lo prometas.',
    ).toEqual([]);
  });

  it('DETECTOR: la frase que /ayuda tuvo que corregir se agarra, y las cinco fórmulas disparan', () => {
    /*
     * El control negativo, con la frase histórica de verdad y no con una
     * inventada. Va inline y no en `tests/fixtures/`: lo que enseña el caso es la
     * **comparación** con la corrección, que está en el caso de abajo, y
     * separarlas en otro archivo la esconde.
     *
     * Hay una fuente por fórmula, y no es prolijidad: una fórmula que ningún caso
     * dispara se puede achicar entera sin que nada se ponga en rojo, y a las
     * últimas cuatro no las ejercita el texto publicado —hoy nadie promete eso,
     * que es justamente lo que el barrido cuida—.
     *
     * La segunda fuente es aparte la que hace que `acotable: false` sea algo más
     * que una opinión escrita en un docblock. La promesa de que no hay publicidad
     * viaja pegada a una verdadera —«la agenda es gratis», que en la frase
     * original era «es gratis»— y en la misma ventana; un barrido que aceptara
     * cualquier alcance cercano la dejaría pasar, que es exactamente cómo B-785
     * llegó a producción. Con `acotable: false` las dos caen igual.
     *
     * Qué lo haría pasar si alguien lo rompe: sacar la promesa, o nombrar la
     * excepción como hizo `/ayuda`. Poner `acotable: true` no es arreglarlo.
     */
    const hallazgos = barrerPlata([
      deTexto(
        'B-785 · la respuesta original de /ayuda',
        'Sí, es gratis, no tiene publicidad y va a seguir así.',
      ),
      deTexto(
        'la misma promesa con el alcance legítimo pegado',
        'La agenda es gratis y va a seguir siendo gratis, y no tiene publicidad.',
      ),
      deTexto('la promesa dicha sin verbo', 'Una agenda sin publicidad, hecha a mano.'),
      deTexto(
        'la promesa de que no se vende espacio',
        'Acá no se vende espacio: ninguna marca puede comprar un lugar.',
      ),
      deTexto(
        'la promesa de no cobrar, sin decir a quién',
        'Lo hace una persona en sus ratos libres, y nunca vamos a cobrar.',
      ),
      deTexto(
        'la promesa de gratis para siempre, sin decir qué',
        'Todo lo que ves acá siempre va a ser gratis.',
      ),
    ]);
    expect(
      hallazgos.map((h) => `${h.archivo} · ${h.formula}`),
      'una fórmula dejó de disparar sobre la frase que existe para dispararla',
    ).toEqual([
      'B-785 · la respuesta original de /ayuda · no tiene publicidad / no hay anuncios',
      'la misma promesa con el alcance legítimo pegado · no tiene publicidad / no hay anuncios',
      'la promesa dicha sin verbo · sin publicidad / libre de anuncios',
      'la promesa de que no se vende espacio · no vendemos espacio / no se vende nada',
      'la promesa de no cobrar, sin decir a quién · nunca vamos a cobrar / no se cobra',
      'la promesa de gratis para siempre, sin decir qué · siempre va a ser gratis',
    ]);
  });

  it('DETECTOR: y no agarra ni el texto publicado ni la única forma honesta de negarlo', () => {
    /*
     * La otra dirección, la que evita que la familia se vuelva un impuesto sobre
     * el texto honesto (B-180). Las dos primeras son texto publicado hoy:
     *
     * - `/ayuda`, que en vez de prometer nombra la excepción («un café sí puede
     *   pagar para que se lo vea»): es la corrección que B-785 eligió;
     * - `/apoyar`, que dice **qué** es lo gratis —la agenda, publicar— y eso
     *   `/anunciar` no lo desmiente: lo que se vende es que se te vea, no leer la
     *   agenda ni estar en ella.
     *
     * La tercera **no** está publicada, y es la que mantiene abierta la única
     * puerta que le queda a una promesa no acotable: una página que necesite
     * hablar de anuncios puede hacerlo si nombra el espacio que sí se vende. Sin
     * este caso no hay nada que ejercite `CONDICIONES_PLATA`, y la familia queda
     * diciendo «esto no se puede decir» en vez de «así sí».
     *
     * Si alguna de las tres empezara a dar hallazgo, el arreglo no es corregir la
     * página: es que el barrido se pasó de rosca.
     */
    expect(
      barrerPlata([
        deTexto(
          'la corrección de /ayuda',
          'Sí. Entrar es gratis y publicar una actividad también, y las dos cosas van a seguir así. ' +
            'Un café, una librería o un espacio cultural sí puede pagar para que se lo vea.',
        ),
        deTexto(
          'la entrada de /apoyar',
          'La agenda es gratis y va a seguir siendo gratis. Publicar es gratis y va a seguir siendo ' +
            'gratis, así que aportar no adelanta a nadie en la fila.',
        ),
        deTexto(
          'cómo sí se puede hablar de anuncios',
          'En las páginas de actividad no vas a ver publicidad, salvo el espacio que un café, una ' +
            'librería o un espacio cultural puede pagar para que se lo vea.',
        ),
      ]),
    ).toEqual([]);
  });

  it('DETECTOR: «si no cobran» es sobre un lugar, no sobre el sitio — B-925', () => {
    /*
     * La clase: «cobran» es siempre tercera persona del plural —nunca
     * «nosotros»—, así que hablar de si un lugar, un club o un tallerista
     * cobra no puede ser la promesa de esta familia. La segunda frase es la
     * misma clase con «van a cobrar» (el mismo auxiliar en plural); la
     * tercera es el control: la promesa real sobre el sitio, que tiene que
     * seguir disparando.
     */
    expect(
      barrerPlata([
        deTexto('sobre un lugar, la frase real de SumarLugar.tsx', 'Si no cobran, dejalo vacío.'),
        deTexto('sobre un club de lectura', 'Algunos clubes no cobran por sumarse.'),
        deTexto('control: la misma clase, sujeto correcto', 'Nosotros nunca cobramos nada.'),
      ]).map((h) => `${h.archivo} · ${h.formula}`),
    ).toEqual(['control: la misma clase, sujeto correcto · nunca vamos a cobrar / no se cobra']);
  });
});
