/**
 * Las clases compartidas del sitio público — B-253, reescritas en B-260.
 *
 * ── Por qué existe ────────────────────────────────────────────────────────
 * El panel ya tiene esto resuelto: `campos/Campo.tsx` centraliza `claseInput`,
 * `claseBotonPrimario` y compañía, y el §«Estilo de UI» de `05-patrones.md` dice
 * con todas las letras **«no escribir clases de botón sueltas»**. El sitio
 * público no tenía el equivalente, y se notaba: el anillo de foco estaba copiado
 * **doce veces** entre la página de detalle, `/ayuda`, `/contacto` y el chrome.
 *
 * Doce copias de un anillo de foco no son doce copias de una decoración: la copia
 * que se escriba mal el mes que viene deja **un** control sin foco visible, y eso
 * no se ve mirando la pantalla con el mouse.
 *
 * `tests/estilos-del-sitio.test.ts` falla si un `.astro` del sitio vuelve a
 * escribir el anillo a mano.
 *
 * ── Lo que B-260 cambió ───────────────────────────────────────────────────
 * El sistema visual es **brutalismo editorial** (`docs/referencias/sistema-visual.md`,
 * D-146), y eso toca todas las clases de este archivo por tres reglas que no son
 * negociables ni caso por caso:
 *
 * 1. **Radio 0.** No hay `rounded-*` en ninguna clase de acá. El lenguaje es
 *    filoso: botones, campos y contenedores tienen esquina viva.
 * 2. **Estrictamente plano.** Ninguna sombra, ningún degradado. Lo que separa una
 *    superficie de otra es una **regla** o una **capa tonal**, nunca una sombra.
 * 3. **Tintas con nombre, no opacidades.** Donde antes había `text-tinta/70` hoy
 *    va `text-super` o `text-suave`, que son tintas del sistema con su contraste
 *    medido. Una opacidad es una trama de medio tono: en una impresión a tintas
 *    planas no existe, y además es por donde se cae el contraste (B-235).
 *
 * ── Y por qué es un `.ts` y no un componente ──────────────────────────────
 * Porque lo que se comparte son **clases**, no markup: el enlace acentuado a
 * veces es un `<a>`, a veces un `<button>` del componente de copiar, y a veces
 * cuelga de un `class:list`. Un componente obligaría a envolver los tres.
 */

/**
 * El anillo de foco del sitio, y el único.
 *
 * Va con el acento —no con la tinta— porque es el color que el sitio usa para
 * «esto es interactivo», y está medido: `acento` (#a7341c) sobre las tres
 * superficies da 6,33 / 6,01 / 5,15, o sea AA en la peor.
 *
 * **`outline-offset` positivo y no `0`**: con radio 0 y reglas por todos lados,
 * un anillo pegado al borde se lee como parte del marco y deja de decir dónde
 * está el foco. Es la contrapartida de que ya no haya esquinas redondeadas.
 */
export const foco =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento';

/**
 * El mismo anillo, más separado. Para lo que se apoya contra un borde o contra el
 * fondo de una superficie propia, donde un offset de 2px se pega al borde.
 */
export const focoAmplio =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-acento';

/**
 * **El enlace de salto**: invisible hasta que recibe el foco — B-108.
 *
 * Lo que se comparte es la **mecánica**, no la piel: `sr-only` más el
 * `focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50` que lo
 * saca del lector de pantalla al viewport en la esquina, por encima de todo. La
 * tinta la pone cada uno, porque el «Saltar al contenido» del encabezado va
 * calado en tinta plena y el «Saltar al listado» de la home va en papel con
 * borde de acento — el primero abre la página y el segundo cae encima de ella.
 *
 * Estaba copiado en los dos, con los cinco `focus:` escritos a mano cada vez, y
 * es la clase de copia que este archivo existe para cerrar: **si una de las dos
 * se escribe con un typo, ese enlace de accesibilidad deja de aparecer al
 * enfocarlo** — no lo ve nadie que use el mouse, no falla nada, y quien navega
 * con teclado se queda sin el salto.
 */
export const claseSalto =
  'sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50';

/**
 * Un enlace dentro de un párrafo.
 *
 * **Subrayado grueso, no fino** (`decoration-2`): es el mismo gesto que el botón
 * de texto del sistema —«texto con un subrayado grueso»— y hace que el enlace se
 * lea como enlace sin depender solo del color, que es el requisito de
 * accesibilidad de siempre.
 */
export const claseEnlace = `text-acento underline decoration-2 underline-offset-4 hover:text-super hover:decoration-super ${foco}`;

/**
 * La acción principal de una pantalla: **un bloque rectangular macizo**.
 *
 * Hay una sola por pantalla y siempre es terracota. `text-papel` sobre
 * `bg-acento` da 6,33:1; el hover pasa a `super` —la tinta de superposición, que
 * es lo que el sistema pide para el hover de una tinta plena— y ahí da 6,34:1.
 * Los dos pasan AA con margen.
 *
 * Sin `rounded-*` y sin `shadow-*`, y no es un olvido: es la regla 1 y la 2.
 */
export const claseBotonPrimario = `inline-flex min-h-touch items-center justify-center bg-acento px-6 py-2 text-center font-medium text-papel transition-colors hover:bg-super ${foco}`;

/**
 * La acción de al lado: **texto con el subrayado grueso**, no una segunda caja.
 *
 * El sistema da dos formas de botón —bloque macizo o texto subrayado— y usar la
 * segunda para lo secundario es lo que hace que la principal se distinga sin
 * inventar una tercera. `text-acento` sobre las tres superficies pasa AA.
 */
export const claseBotonSecundario = `inline-flex min-h-touch items-center justify-center px-2 py-2 text-center font-medium text-acento underline decoration-2 underline-offset-4 transition-colors hover:text-super hover:decoration-super ${foco}`;

/**
 * Un **botón rectangular de contorno**: la tercera forma de control del sitio,
 * entre el bloque macizo de `claseBotonPrimario` y el texto subrayado del
 * secundario. Es un control de la pantalla —«Filtros (3)», «Guardar en mis
 * favoritos»— y no el llamado a la acción de la página.
 *
 * **Vivía en `Buscador.tsx` y se mudó acá con B-848**, cuando apareció el
 * segundo consumidor. Es la regla del §«Estilo de UI» de `05-patrones.md`: las
 * clases compartidas del sitio están en este archivo, y no se escriben clases de
 * botón sueltas. Dos definiciones del mismo botón se separan en el primer
 * retoque y nadie las ve juntas para notarlo.
 *
 * **Trae la forma y no la tinta**: quien la usa pone `bg-*`/`text-*` si necesita
 * el estado macizo (el botón de filtros lo hace cuando hay filtros puestos). Es
 * la trampa 1 de Tailwind del §«Estilo de UI» — dos utilidades del mismo tipo en
 * un elemento no las resuelve el orden del atributo.
 */
export const claseBotonBloque = `label-caps inline-flex min-h-touch shrink-0 items-center justify-center gap-2 border border-borde px-4 transition-colors ${foco} disabled:opacity-60`;

/**
 * Un bloque apoyado sobre el papel: **regla y capa tonal, nunca una sombra**.
 *
 * Sustituye a la `claseTarjeta` de D-141. No se llama «tarjeta» a propósito: en
 * este sistema no hay tarjetas —hay bloques separados por reglas—, y el nombre
 * viejo invitaba a volver a apilarlas con sombra.
 */
export const claseBloque = 'border border-borde bg-crema';

/** Una superficie hundida: el índice de `/ayuda`, la caja de una cita. */
export const claseHundido = 'border border-borde bg-hondo';

/**
 * El rótulo **de un control**: el `<label>` que va arriba de un campo o de un
 * desplegable.
 *
 * Es `claseRotulo` (de abajo) más la separación y el `block` que necesita una
 * etiqueta que se apoya sobre su campo. Vive acá desde **B-292**, que fue cuando
 * apareció el segundo buscador del sitio y con él la segunda copia del mismo
 * string: es exactamente lo que este archivo existe para evitar —el anillo de
 * foco llegó a estar escrito doce veces— y el modo de falla es el mismo, una
 * etiqueta que se separa del resto sin que nada falle.
 */
export const claseEtiquetaDeCampo = 'label-caps mb-1 block text-azul';

/**
 * La grilla del tríptico de «¿Qué hay ahora?», según cuántos paneles queden —
 * B-600, con el cambio de D-320 del 2026-09-03.
 *
 * Desde que un panel sin encuentros no se dibuja, los paneles son **uno, dos o
 * tres**, y una grilla de `lg:grid-cols-3` fija dejaría columnas fantasma: un
 * solo panel ocuparía un tercio del ancho y los otros dos tercios quedarían en
 * blanco, que se lee como que falta algo.
 *
 * ── Por qué un mapa de literales y no `lg:grid-cols-${n}` ─────────────────
 * Porque **Tailwind genera las utilidades leyendo el fuente**: una clase armada
 * en tiempo de ejecución no existe en la hoja, así que `lg:grid-cols-2` no se
 * emitiría y la grilla se quedaría en una columna sin que nada falle. Es la misma
 * razón —y el mismo patrón— que `CLASES_DE_PARED`, más abajo: los tres valores
 * tienen que estar escritos literales en algún lado, y ese lado es este archivo.
 *
 * `tests/ahoraPublico.test.ts` verifica que las tres salgan **en el CSS
 * construido**, que es lo único que sabe la verdad: un mapa de literales que
 * Tailwind igual no ve —por vivir en un archivo fuera de su `content`— tendría
 * exactamente el mismo aspecto en el fuente y el mismo bug en pantalla.
 */
export const CLASES_DEL_TRIPTICO: Record<1 | 2 | 3, string> = {
  1: 'grid grid-cols-1',
  2: 'grid grid-cols-1 lg:grid-cols-2',
  3: 'grid grid-cols-1 lg:grid-cols-3',
};

/**
 * El rótulo de un dato: «CUÁNDO», «DÓNDE», «MATERIAL».
 *
 * Es `label-caps` del sistema —Archivo Narrow 11/12, versalitas— con la tinta
 * azul, que es la que el sistema reserva para lo funcional y las categorías.
 * `azul` da 6,14 / 5,82 / 4,99 sobre las tres superficies: AA en la peor, que es
 * lo que hay que exigirle a 11px.
 */
export const claseRotulo = 'label-caps text-azul';

/** El mismo rótulo cuando va calado sobre una tinta plena. */
export const claseRotuloCalado = 'label-caps text-papel';

/** El título de una sección de contenido largo. */
export const claseTituloSeccion = 'headline-sm text-tinta';

/**
 * El bloque de fecha: **rectángulo de tinta plena con el texto calado en papel**.
 *
 * Es el gesto central del sistema, así que se escribe una sola vez: lo usan la
 * fila del listado y los encuentros de la página de detalle, y dos definiciones
 * serían dos bloques de fecha distintos para el mismo dato.
 *
 * ── La tinta la pone quien lo usa, y eso no es pereza ─────────────────────
 * Esta clase trae la **forma** y el texto calado, no el fondo. El bloque va en
 * `acento` cuando la fecha todavía va a pasar y en `super` cuando ya pasó o se
 * canceló —el terracota es la tinta de lo que se puede hacer—, así que hay dos
 * fondos posibles.
 *
 * La primera versión traía `bg-acento` adentro y los llamadores le agregaban
 * `bg-super` encima. **Eso salía mal en silencio**: dos utilidades de
 * `background-color` en el mismo elemento no las resuelve el orden en que están
 * escritas en el atributo, sino el orden en que Tailwind las emitió en la hoja.
 * Hoy ganaba `bg-super` por casualidad alfabética; un cambio de versión de
 * Tailwind, o una clase nueva que corra el orden, y el bloque de un encuentro
 * cancelado se pinta terracota — sin que falle nada. Lo encontró **mirar el HTML
 * construido**, no un test.
 *
 * Con el fondo afuera no hay conflicto que resolver: cada llamador pone una sola
 * tinta. `tests/sistema-visual.test.ts` prohíbe que vuelvan a convivir dos.
 *
 * `text-papel` da 6,33:1 sobre `acento` y 6,34:1 sobre `super` — el sistema lo
 * midió y da cómodo incluso para las versalitas de 11px que van adentro.
 */
export const claseBloqueFecha =
  'flex min-w-14 flex-col items-center justify-center px-2 py-1.5 text-papel';

/**
 * Un afiche: la imagen de una actividad, **entera y sin recortar** — B-263.
 *
 * Es la clase que reemplaza al token `--aspect-portada` de B-249, y lo sustituye
 * por una garantía más fuerte. El token compartía **un número** entre los
 * consumidores para que la misma imagen no tuviera dos recortes; esta clase
 * comparte **la regla**: nadie recorta. Un token no impedía que un consumidor lo
 * usara con `object-cover` y otro con `object-contain` —que es cómo la
 * divergencia volvería— y esto sí, porque el `object-fit` viaja adentro.
 *
 * Las tres piezas, y ninguna es decorativa:
 *
 * | Pieza | Qué hace |
 * |---|---|
 * | `object-contain` | la red: si la caja y la imagen no coinciden, sobra papel a los costados, **nunca falta imagen** |
 * | `w-full` | la imagen ocupa la columna. Una más angosta se agranda, y eso se acepta: los flyers del circuito salen de Instagram y vienen de 1080 de ancho |
 *
 * La proporción **no** está acá: es un dato de cada imagen y la pone
 * `estiloDeAfiche` (`lib/afiche.ts`). Escribirla en la clase sería volver al
 * número único para imágenes de formas distintas, que es el bug de B-263.
 *
 * El borde y la capa tonal son la física del sistema —una regla separa, no una
 * sombra— y el fondo solo se ve si sobra caja.
 */
export const claseAfiche = 'block w-full border border-borde bg-hondo object-contain';

/**
 * El afiche **de la página de detalle**: el mismo, con el alto topeado.
 *
 * El tope es lo que hace válido el desvío del §4.3 (D-144): arriba de la ficha,
 * un flyer vertical de 1080×1350 empujaría la fecha fuera de la primera
 * pantalla. `svh` y no `vh` por lo mismo que el panel de filtros de D-143: con
 * la barra retráctil de un navegador móvil, `vh` mide de más.
 *
 * **Y la cartelera no lo lleva, a propósito.** Ahí no hay ficha que quede
 * abajo: el afiche *es* el contenido y la página se recorre scrolleando, que es
 * lo que se hace frente a una pared de afiches. Topear el alto en una columna
 * ancha además dejaría el flyer flotando entre dos bandas de papel, que es
 * exactamente el aspecto que B-263 vino a sacar.
 */
export const claseAfichePortada = `${claseAfiche} max-h-[70svh]`;

/**
 * El afiche **dentro de la capa del visor** — B-720 (D-430).
 *
 * La regla de D-147 —ninguna salida del sitio recorta una imagen— vale igual acá
 * y de hecho es la razón de la capa: quien la abre quiere ver el flyer **entero**
 * y más grande, no un recorte a pantalla completa. De ahí `object-contain` otra
 * vez, y los dos topes contra el hueco disponible en vez del `w-full` de la
 * columna: en la capa la imagen no llena un ancho, entra en un rectángulo.
 *
 * **Sin borde y sin la capa tonal de `claseAfiche`**, y no es un olvido: el
 * fondo del visor ya es `tinta` plena, así que la imagen se separa sola y un
 * borde de `borde` sobre tinta sería una regla que no separa nada. `bg-hondo`
 * además pintaría un rectángulo claro alrededor de una foto vertical mientras
 * carga, que es justo el aspecto que B-263 vino a sacar.
 *
 * No lleva proporción por el mismo motivo que `claseAfiche`: es un dato de cada
 * imagen. Acá ni siquiera hace falta reservar la caja —la imagen está centrada
 * en un hueco fijo, así que no hay layout debajo que se corra al cargar— pero el
 * `width`/`height` del `<img>` sigue puesto, que es lo que le da al navegador la
 * proporción antes de tener los bytes.
 */
export const claseAficheEnVisor = 'max-h-full max-w-full object-contain';

/**
 * Los controles de la capa del visor: calados en papel sobre la tinta plena
 * — B-720 (D-430).
 *
 * Es el gesto del sistema para lo que va sobre tinta (el mismo de la franja de
 * estado del detalle y de `claseRotuloCalado`), y el contraste es el de la tabla
 * de D-146 al revés: `papel` sobre `tinta` da **16,27:1**, medido con
 * `lib/contraste.ts` sobre los tokens de `global.css`.
 *
 * `focoAmplio` y no `foco`: el anillo de 2px con offset 2 se pega al borde de un
 * control que está contra el fondo de la capa, que es exactamente el caso para
 * el que existe la variante amplia.
 *
 * El subrayado es lo que dice «esto se toca» sin un color propio, y acá no es
 * una preferencia: **sobre tinta el acento del sistema no pasa AA**. `acento`
 * sobre `tinta` da **2,57:1** (misma medición), o sea que la señal «esto es
 * interactivo» del resto del sitio no se puede usar dentro de la capa. Con el
 * subrayado la señal no depende del color, que además es lo que pide el §10.
 */
export const claseBotonDelVisor = `label-caps inline-flex min-h-touch items-center gap-2 px-2 text-papel underline decoration-2 underline-offset-4 ${focoAmplio}`;

/**
 * La pared de `/cartelera`, según cuántos afiches haya — B-265.
 *
 * El número lo decide `columnasDeCartelera` (`lib/afiche.ts`), que es la regla y
 * está testeada; acá está el mapeo a clases, y vive en este archivo por una
 * razón mecánica además de la de siempre: **Tailwind genera las utilidades
 * leyendo el fuente**, así que un `columns-${n}` armado en tiempo de ejecución
 * no existiría en la hoja. Los tres valores tienen que estar escritos literales
 * en algún lado, y ese lado es el centralizador.
 *
 * Son **columnas de CSS** y no una grilla, y esa es la decisión: una grilla
 * alinea filas, y una fila de afiches de altos distintos deja huecos debajo de
 * los más bajos. Las columnas dejan que cada uno mida lo que mide y el de abajo
 * arranque donde terminó el anterior — que es literalmente cómo se pega un
 * afiche sobre una pared. Nada se mueve solo: es continuo porque no termina, no
 * porque avance.
 *
 * Con **una** columna se agrega un tope de ancho: sin él, el afiche mediría el
 * ancho entero de un monitor de 27". Era el caso de todos los días cuando esto se
 * escribió —había dos flyers cargados— y al 2026-09-18 hay **218**, así que hoy
 * es el caso de una cartelera que se vacía, no el normal.
 */
export const CLASES_DE_PARED: Record<1 | 2 | 4, string> = {
  1: 'mx-auto max-w-3xl',
  2: 'sm:columns-2',
  /*
   * **B-1133 — la cuarta entra en `xl` (≥1280px), y antes entraba en `2xl`.**
   *
   * B-958 la había puesto en `2xl` con un número medido: el contenedor de
   * `/cartelera` es `max-w-[90rem]` con `px-10`, o sea ~1360px de contenido, y
   * cuatro columnas dan **~320px por afiche** — el ancho con el que B-249 había
   * descartado la cuarta columna («para un flyer con texto adentro es
   * ilegible»). `2xl` es el único breakpoint donde el contenedor ya está en su
   * ancho máximo, así que ahí esos 320px son los más anchos posibles.
   *
   * **Ese número no cambió y sigue siendo la objeción.** Lo que cambió es que el
   * pedido volvió al día siguiente: con `2xl`, quien mira en 1366px o 1440px
   * —las pantallas de notebook más comunes— **nunca** veía cuatro, así que la
   * función devolvía 4 y la pantalla mostraba 3. Un escalón que no se alcanza es
   * lo mismo que no tenerlo.
   *
   * En `xl` cada afiche cae a ~280px. Se asume, con el costo escrito y
   * presentado antes de elegir: es la decisión de siempre de este proyecto
   * cuando el pedido vuelve (D-720, B-928).
   *
   * **El `lg:columns-3` intermedio se queda**, y no es un resto: entre 1024 y
   * 1279 el contenedor no da para cuatro, y sin ese escalón ese rango caería de
   * tres columnas a dos — o sea que destrabar la cuarta habría empeorado una
   * pantalla que hoy está bien.
   */
  4: 'sm:columns-2 lg:columns-3 xl:columns-4',
};

/**
 * Un afiche pegado en la pared: el bloque entero es el enlace.
 *
 * `break-inside-avoid` es la mitad que no se puede olvidar — sin él, CSS parte
 * el bloque entre dos columnas y el epígrafe de un afiche aparece arriba del
 * siguiente.
 */
export const claseAficheEnPared = `mb-10 block break-inside-avoid ${foco}`;

/**
 * Un campo: **la etiqueta apoyada sobre una regla de 1px, sin caja**.
 *
 * La caja aparece solo al enfocar, que es lo que el sistema pide. Se consigue con
 * el borde de abajo siempre presente y el anillo de foco haciendo el resto: no
 * hace falta cambiar el `border` en `:focus`, porque el `outline` ya dibuja la
 * caja y además es el único que un lector de pantalla y el modo de alto
 * contraste respetan.
 */
export const claseCampo = `w-full border-0 border-b border-borde bg-transparent px-0 py-2 text-tinta placeholder:text-super ${foco}`;

/**
 * Una casilla cuadrada con la X maciza en azul — ver `@utility casilla` en
 * `global.css`, que es donde se dibuja.
 *
 * `accent-color` no sirve acá: pinta el tilde nativo del sistema operativo, que
 * es redondeado en macOS y no es una X. La casilla del sistema hay que dibujarla.
 */
export const claseCasilla = `casilla ${foco}`;

/**
 * La tira de imágenes secundarias de la página de detalle — B-296.
 *
 * El número de columnas lo decide `columnasDeGaleria` (`lib/afiche.ts`), que es
 * la regla y está testeada; acá está el mapeo a clases, y vive en este archivo
 * por la misma razón mecánica que `CLASES_DE_PARED`: **Tailwind genera las
 * utilidades leyendo el fuente**, así que un número de columnas armado en tiempo
 * de ejecución no existiría en la hoja.
 *
 * ── Grilla acá, columnas de CSS en la pared: son problemas distintos ──────
 * D-148 eligió columnas para `/cartelera` porque una fila de afiches de altos
 * distintos deja huecos debajo de los más bajos. Acá la fila tiene **dos o tres
 * elementos y una sola línea**, así que no hay «debajo» que rellenar, y la grilla
 * da lo que las columnas no dan: cada celda mide lo mismo de ancho, o sea que dos
 * secundarias de formas distintas salen a la misma escala en vez de una grande y
 * una chica según cómo CSS reparta el alto.
 *
 * `items-start` es la mitad que no se puede olvidar: sin él la celda se estira al
 * alto de la más alta y el epígrafe de la más baja queda flotando lejos de su
 * imagen, que es justo lo que un `figcaption` no puede hacer.
 *
 * **Dos columnas en el teléfono también con tres imágenes** (2 + 1): un tercio de
 * 343px son 105px, que para una foto es una estampilla. `sm:grid-cols-3` es el
 * refinamiento donde hay ancho de sobra.
 *
 * El `gap-4` es el medianil de 16px del sistema visual, no un número elegido acá.
 * El contenedor no lleva borde ni fondo: el borde lo trae cada imagen desde
 * `claseAfiche`, y dos reglas pegadas serían una regla doble.
 */
export const CLASES_DE_GALERIA: Record<2 | 3, string> = {
  2: 'grid grid-cols-2 items-start gap-4',
  3: 'grid grid-cols-2 items-start gap-4 sm:grid-cols-3',
};

/**
 * **El marco de un banner** — B-2231, D-1279. Una superficie hundida, sin borde
 * y con aire alrededor de la imagen: **no imita una tarjeta** ni una fila del
 * listado, que son las dos cosas con las que se podría confundir. No lleva rótulo
 * «Publicidad» (decisión del dueño); lo que lo distingue es la forma, y el
 * `rel="sponsored"` se lo dice a Google. Lo usan la vidriera del sitio y la
 * vista previa del panel, así que la previa es lo que se ve.
 */
export const claseMarcoDeBanner = 'block bg-hondo p-2 sm:p-3';
