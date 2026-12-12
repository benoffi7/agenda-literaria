/**
 * B-95 — el texto para publicar en redes.
 *
 * `difusion.arrobar` era el único campo del §3.1 que se cargaba y **no se usaba
 * para nada**: se guardaba y ahí moría. Mientras tanto cada actividad se volvía
 * a escribir a mano en Instagram, con la hora y el arancel copiados de mirar el
 * panel en otra pestaña — y con la tallerista sin arrobar, que es el olvido que
 * cuesta.
 *
 * Dos variantes bastan: **`anuncio`** (el ciclo entero, para cuando abre la
 * inscripción) y **`recordatorio`** (el próximo encuentro, con su tema y su
 * lectura, para el día antes).
 *
 * **La forma imita a `construirDescripcion` de `@calendario`** (§7.4): bloques
 * de líneas etiquetadas separados por una línea en blanco, armados con lo que
 * esté cargado y nada más. Texto plano, porque el destino es el cuadro de texto
 * de una red.
 *
 * **Qué NO se reimplementa acá** (D-20, que es la regla que este repo aprendió a
 * la mala): la regla de duplicados de handles sale de `formulario/chips.ts`, el
 * respaldo de slug de `@calendario`, la etiqueta de modalidad de
 * `filtrosActividades.ts` —que ya son dos mapas y el `it.fails` de
 * `tests/etiquetas-de-ui.test.ts` los vigila: un tercero sería el mismo bug otra
 * vez—, la numeración "Encuentro 3 de 8" de `calendarioPanel.ts` (D-95) y el
 * criterio de "¿cuál es el próximo?" de `filtrosActividades.ts`.
 *
 * ── Privacidad (§5.1) ────────────────────────────────────────────────────────
 *
 * **Un posteo es más público que las otras dos salidas.** El `events.json` y el
 * evento de Calendar son scrapeables; un texto pegado en Instagram ya está
 * copiado, y no hay despublicación posible. Así que acá la lista es más corta
 * que la del §5.2, no más larga:
 *
 * | Campo | ¿Entra? | Motivo |
 * |---|---|---|
 * | `online.url` | **NUNCA**, ni con `urlPublica: true` | trampa 5. El desvío de D-15 vale para el `events.json` y para el evento —donde el dueño tildó una casilla que dice qué hace— y **no** se extiende a un posteo: el link de la reunión se manda al inscribirse |
 * | `difusion.notas` | **no** | notas internas, §3.2 |
 * | `difusion.arrobar` | **sí** | es su lugar y su razón de existir: el campo existe para este texto |
 * | `difusion.noArrobarOrganizador` / `noArrobarTallerista` | **no** (el valor) | son casillas: deciden si la cuenta del organizador o del tallerista entra al pie (B-2176, D-1297), y ellas mismas no se escriben |
 * | `inscripcion.destino` | **sí**, tal cual salvo por DM | es el canal de inscripción y ya sale al `events.json` y al evento (§5.2, D-127). Con `via: 'dm'` pasa por `arrobaInstagram` (B-1540, ver `destinoLegible`); lo que no se reconoce sale como se escribió. La advertencia del §5.1 sobre el WhatsApp personal la da la ayuda del campo, no este módulo |
 * | `inscripcion.completo` | **sí** | D-127: cambia lo que hay que anunciar, y el canal **no** se esconde al lado del cartel |
 * | `libro` | **sí** | D-126: en una presentación es el dato central, del orden del título |
 * | `imagenes` | **no** | D-125: un texto no lleva imágenes. El epígrafe es de la foto y el `storagePath` no sale nunca |
 * | `material` | **no** | la URL depende de `publico` por ítem y el material se entrega al inscribirse; en una caption es ruido con riesgo |
 * | `sede.indicaciones` | **no** | "timbre 3B" es para quien ya va: al evento sí, al posteo no |
 * | `sede.provincia` | **sí**, como **etiqueta** | B-950. Es lo que hace legible una sede de afuera de CABA —«Av. Luro 3000, Mar del Plata» no dice si es la de acá— y es una etiqueta geográfica: no dice nada de nadie. Adentro de CABA se colapsa sola, porque es la misma etiqueta que la ciudad |
 * | `sede.ciudad` | **sí**, como **etiqueta** y nunca el slug | B-950. Ya salía; lo que cambió es que dejó de ser texto libre, así que sin resolver este posteo diría «caba» o «mar-del-plata» — y un posteo copiado no se despublica |
 * | `createdBy` / `updatedBy` | **no** | uids |
 * | `slug` | **sí**, dentro del link y **solo con la actividad publicada** | B-312: es la URL pública, la misma que ya sale al `events.json`, al sitemap y a la canónica. Nunca suelto: lo que se imprime es el link, con la cola de campaña constante `?utm_source=instagram&utm_medium=posteo` desde el roadmap 3.8 (D-1272) |
 *
 * **El link a la página de la actividad sí va**, desde B-312 — y hasta hace
 * unos días no iba, con un motivo que caducó: la página no existía y el dominio
 * no estaba elegido (DEC-6). Las dos cosas pasaron —el sitio salió con B-227 y
 * el canónico es `agendaleh.ar` desde D-165—, así que el posteo que se copia a
 * Instagram lleva a dónde inscribirse en vez de terminar en un handle.
 *
 * **Pero solo con la actividad publicada**, y el porqué está abajo, en
 * `construirTextoRedes`: en borrador el slug todavía se mueve con el título.
 *
 * **La URL sale de `urlDeDetalle` (`lib/rutasPublicas.ts`)**, que es la misma
 * función de la que salen la canónica, el sitemap y el JSON-LD. Escrita a mano
 * acá sería la cuarta derivación de la misma ruta y **la única de la que no se
 * puede volver**: un posteo con una URL rota ya está pegado en Instagram.
 *
 * **La descripción tampoco va**, y no es un olvido: es la parte que quien
 * publica va a reescribir con su voz igual (el contra del §1 de
 * `docs/11-ideas-de-producto.md`). Lo que se automatiza es el bloque de datos
 * —la hora, la sede, el arancel, los handles—, que es lo aburrido y lo que se
 * equivoca. Si algún día se quiere, es un `bloques.push` más.
 *
 * **El reloj entra como parámetro** (`ahora`), como en `functions/rebuild.js`: el
 * recordatorio depende de cuál es el próximo encuentro, y un test no puede
 * depender de qué día es hoy.
 */
import { conCampana } from '@/lib/analyticsSitio';
import { desSlug } from '@calendario';
import { admiteMonto, montoLegible } from '@/lib/arancel';
import { formADocumento } from '@/lib/actividades';
import { cuandoLegible, encuentrosDe, fechaHoraLegible } from '@/lib/calendarioPanel';
import { ETIQUETA_MODALIDAD, proximoEncuentro } from '@/lib/filtrosActividades';
import { SLUG_PLATAFORMA_A_CONFIRMAR, plataformaDiceOnline } from '@/lib/modalidades';
import { agregarChips } from '@/lib/formulario/chips';
// B-1142 — cómo se escribe un handle de Instagram lo decide `arrobaInstagram`
// (B-1141), no un regex de acá: ver `handlesDe`.
import { arrobaInstagram } from '@/lib/enlaceSeguro';
import { instanteDeTimestamp } from '@/lib/sesiones';
// B-2219 — el posteo es público: el link de la reunión no viaja ni en las notas.
import { linksDeReunionDe, sinLinksDeReunion } from '../../functions/links-de-reunion.js';
// B-312 — la URL absoluta del detalle, de la misma función que la canónica y el
// sitemap. `rutasPublicas` es puro y sin dependencias: entra al bundle del panel
// sin arrastrar nada (§5.4).
import { urlDeDetalle } from '@/lib/rutasPublicas';
import type { LabelsTaxonomia } from '@/lib/vistaPreviaEvento';
import type {
  Actividad,
  ActividadConId,
  ActividadForm,
  CampoTaxonomia,
  ViaInscripcion,
} from '@/types/actividad';

// ─────────────────────────────────────────────────────────────────
// Variantes
// ─────────────────────────────────────────────────────────────────

export const VARIANTES_REDES = ['anuncio', 'recordatorio'] as const;
export type VarianteRedes = (typeof VARIANTES_REDES)[number];

/** Lo que se lee en el selector de variante. */
export const ETIQUETA_VARIANTE: Record<VarianteRedes, string> = {
  anuncio: 'Anuncio',
  recordatorio: 'Recordatorio',
};

/** Para qué sirve cada una: sin esto el selector son dos palabras sin criterio. */
export const AYUDA_VARIANTE: Record<VarianteRedes, string> = {
  anuncio: 'Todas las fechas del ciclo. Para cuando abre la inscripción.',
  recordatorio: 'Solo el próximo encuentro, con su tema y su lectura. Para el día antes.',
};

/**
 * `ok: false` es un caso normal y no un error: una actividad a la que todavía no
 * se le cargó una fecha, o un ciclo que ya terminó y no tiene próximo encuentro.
 * Es la misma forma que `ResultadoVistaPrevia` (B-12), y por el mismo motivo: el
 * motivo se muestra en pantalla en lugar de un texto vacío o inventado.
 */
export type ResultadoTextoRedes = { ok: true; texto: string } | { ok: false; motivo: string };

/**
 * Los campos que este texto lee. Es un subconjunto declarado a propósito y no
 * `Actividad` entera: la lista de arriba dice qué sale y qué no, y esta interfaz
 * es la que hace que agregar un campo al §3.1 **no** lo meta al posteo por
 * accidente — para que entre, hay que nombrarlo acá.
 */
export type ActividadParaRedes = Pick<
  Actividad,
  | 'tipo'
  | 'titulo'
  // B-312 — el slug entra **solo** para armar el link con `urlDeDetalle`. No se
  // imprime: un slug suelto en un posteo no le dice nada a nadie.
  | 'slug'
  | 'esCiclo'
  | 'sesiones'
  | 'modalidad'
  | 'sede'
  | 'online'
  | 'inscripcion'
  | 'arancel'
  | 'organizador'
  | 'tallerista'
  | 'difusion'
  | 'estado'
> &
  Pick<Partial<Actividad>, 'libro'>;

// ─────────────────────────────────────────────────────────────────
// Piezas
// ─────────────────────────────────────────────────────────────────

/**
 * Slug de taxonomía → etiqueta legible (§4.1). El respaldo para un slug que no
 * está en `/opciones/*` es `desSlug` de `@calendario`, importado y no copiado:
 * si el posteo y el evento des-sluguearan distinto, la misma actividad se leería
 * de dos maneras y nada fallaría (D-20).
 */
const etiqueta = (labels: LabelsTaxonomia, campo: CampoTaxonomia, slug: string): string =>
  slug ? (labels[campo]?.[slug] ?? desSlug(slug)) : '';

/**
 * Cómo se dice cada canal de inscripción **en una red**.
 *
 * Es un mapa propio y no el de `construirDescripcion`, por el mismo motivo por
 * el que ese archivo no exporta `ETIQUETA_ENTREGA`: acá es prosa de caption y
 * allá es una línea de un evento de calendario. `dm` es la diferencia que lo
 * justifica — "por DM al Instagram" en el calendario, donde hay que decir de qué
 * DM se habla, y "por DM" en Instagram, donde decirlo sobra.
 */
const ETIQUETA_VIA: Record<ViaInscripcion, string> = {
  mail: 'por mail',
  whatsapp: 'por WhatsApp',
  dm: 'por DM',
  formulario: 'por formulario',
};

/**
 * Le pone el `@` a un handle pelado y deja intacto todo lo demás.
 *
 * El pedido es que los handles salgan con `@`, y `chips.ts` decide a propósito
 * **no** normalizar el valor guardado ("forzar el arroba rompería los handles
 * que no son de Instagram, y quitarlo perdería información"). Las dos cosas
 * conviven porque acá no se guarda nada: se decora la salida, y solo cuando lo
 * que hay parece un handle —una sola palabra de letras, números, punto o guion
 * bajo—. Un mail, una URL o un nombre con espacios salen como se escribieron, y
 * uno que ya trae `@` no lo duplica.
 *
 * ── Lo que esta función **no** es, y por qué (B-1142) ───────────────────────
 *
 * **No es el normalizador de Instagram.** Ve los tres orígenes del pie mezclados
 * —`difusion.arrobar` primero, que admite `-`, que puede ser de otra red y que
 * es texto libre del §3.2—, así que lo único que puede hacer con seguridad es
 * decorar. Un handle **de Instagram** guardado como URL no lo cumple y sale
 * pelado: eso no se arregla acá, se arregla antes, en `handlesDe`, donde se sabe
 * de qué campo viene cada valor.
 */
const conArroba = (handle: string): string =>
  /^[A-Za-z0-9._-]+$/.test(handle) ? `@${handle}` : handle;

/**
 * Los handles del pie: `difusion.arrobar`, después `organizador.instagram` y
 * `tallerista.instagram` —este último **solo si el tallerista tiene nombre**
 * (B-881, abajo)—, **deduplicados** y en ese orden.
 *
 * **La regla de duplicados no se reimplementa:** la aplica `agregarChips` de
 * `formulario/chips.ts`, que ya sabe que `@CasaBrandon`, `casabrandon` y
 * `@casabrandon` son la misma cuenta (B-133) y que conserva la forma con la que
 * se escribió la primera. Es la misma función con la que se cargó la lista, así
 * que el pie del posteo no puede tener una idea distinta de "ya está" que el
 * campo del formulario. El caso real es el organizador que además está en
 * «arrobar», escrito con otras mayúsculas.
 *
 * ── El del tallerista sale **solo si tiene nombre** (B-881) ─────────────────
 *
 * «¿Esta actividad tiene tallerista?» se contesta en un lugar y la respuesta es
 * **que tenga nombre**: lo escribe `formADocumento` (`lib/actividades.ts`,
 * «el tallerista solo tiene sentido si tiene nombre»), lo cuenta `diceQuienLaDa`
 * (`lib/estadoDelCatalogo.ts`), lo aplica el view-model del detalle desde B-854 y
 * la proyección pública desde B-861. Esta línea era **la última del repo** que la
 * contestaba de otra manera —mirando si el handle está cargado—, y la única en
 * una salida de la que no se puede volver: el `events.json` y la página de
 * detalle ya decían que no hay tallerista mientras el pie del posteo seguía
 * poniendo `@ana`.
 *
 * Lo que atraviesa la regla es la cáscara `{ nombre: '', bio: …, instagram: … }`
 * —un documento anterior a esa regla, uno restaurado del historial, o media ficha
 * cargada fuera del panel—, y el arreglo es el mismo predicado que las otras dos
 * salidas, no uno nuevo (D-20: la misma pregunta, una sola respuesta).
 *
 * **No se pierde el camino para arrobar una cuenta a propósito**, que es lo que
 * hacía dudar de esta decisión: `difusion.arrobar` existe justamente para eso,
 * entra primero y **no** mira el nombre de nadie. El handle deliberado se carga
 * ahí —es su lugar y su razón de existir, según la tabla del §5.1 de arriba— y
 * sale igual aunque el tallerista sea una cáscara. Lo que se cierra es el olvido
 * del formulario, no la intención. Decisión del dueño, 2026-09-11.
 *
 * El encabezado ya usaba este mismo `?.nombre?.trim()` para decidir el «Con tal»
 * (`bloqueEncabezado`), así que el módulo se contestaba a sí mismo distinto en
 * dos líneas: el posteo podía no nombrar a nadie y arrobarlo en el pie.
 *
 * ── Los dos campos de Instagram pasan por `arrobaInstagram` (B-1142) ────────
 *
 * Y los otros no. Es la distinción que hace este arreglo, y la razón de que no
 * haya entrado con B-1141: **`difusion.arrobar` no es un campo de Instagram**.
 * Admite el `-` que Instagram no tiene, puede ser un handle de otra red, y su
 * razón de existir es etiquetar lo que quien publica quiso etiquetar (§5.1).
 * Pasarlo por el saneador de Instagram convertiría `@la-mona` en texto sin
 * arroba: rompería el caso que el campo existe para servir. Los otros dos
 * **dicen Instagram en el nombre**, y ahí sí hay una sola forma correcta de
 * escribirlos.
 *
 * **El caso**: las fichas cargadas antes del 2026-09-17 tienen
 * `https://www.instagram.com/casabrandon/` guardado adentro del campo —B-928
 * normalizó al guardar y **no reescribió lo ya cargado**—, y esa URL no cumple
 * el alfabeto de `conArroba`, así que un valor así llega hasta el pie y sale
 * pelado donde tenía que ir `@casabrandon`: no rompe nada, simplemente no hace
 * lo único que el pie existe para hacer, que es etiquetar la cuenta.
 *
 * ── Y por el panel **no se veía**, que es lo que B-1142 no decía ────────────
 *
 * Se midió antes de escribir esto, no se dedujo. El único consumidor del módulo
 * es `textoRedesDeForm`, que arma el documento con `formADocumento` — y ése
 * normaliza el campo con `conHandle` desde B-928. O sea que al `handlesDe` de
 * hoy **le llega el handle ya pelado** y el pie del panel ya decía
 * `@casabrandon`. El ítem lo daba por visible leyendo esta función sola; con el
 * formulario cargado con la URL cruda, el pie que sale es `@casabrandon`, y hay
 * un test que lo fija.
 *
 * **Entonces esto no es el arreglo de un síntoma, es sacarle al pie una
 * dependencia que no controla.** La correctitud del texto para redes colgaba de
 * una normalización que vive en otro módulo y que existe para otra pregunta
 * —*qué se guarda*, no *cómo se muestra*—: si `conHandle` dejara de reescribir
 * lo tipeado (por ejemplo si B-1144 lo cambia por una validación que rechaza en
 * vez de normalizar), el pie volvía a la URL en silencio. Y `construirTextoRedes`
 * está exportado y toma un documento: cualquier segundo consumidor que no pase
 * por el formulario entra por la puerta sin cubrir.
 *
 * Se deriva **al mostrar** y no con una migración, igual que en la ficha
 * pública (B-1141): vale para las viejas y las nuevas con la misma línea y no
 * toca datos de producción. `arrobaInstagram` es esa misma función —no una
 * copia—, así que el pie del posteo y la ficha no pueden discrepar sobre cómo se
 * escribe una cuenta (D-20).
 *
 * **Lo que no se reconoce sigue saliendo como se escribió**, sin arroba: es el
 * criterio de `arrobaInstagram` y el de `conArroba`, y acá suman igual. Y entra
 * **antes** de `agregarChips`, lo que de yapa deduplica un organizador cargado
 * como URL contra el mismo handle escrito a mano en «arrobar». Por el panel eso
 * ya pasaba —lo deduplicaba `formADocumento`, ver abajo—; lo que se empareja es
 * la puerta del documento, que hasta hoy sacaba las dos.
 *
 * **El borde que ese orden deja afuera, dicho**: un campo de Instagram con dos
 * handles separados por coma falla el alfabeto **entero**, así que vuelve crudo
 * y recién después `separarPegado` lo parte — salen los dos sin derivar. Se
 * acepta: el campo es uno solo por definición (el organizador tiene una cuenta),
 * y el orden inverso perdería la deduplicación, que es el caso real.
 *
 * **Este arreglo cubre esta salida y nada más.** La validación del campo al
 * publicar es B-1144, y la descripción del evento de Calendar va por B-1145 —que
 * se resuelve aparte porque ahí no es gratis: normalizar cambia el payload que
 * la guarda anti-loop compara, así que dispara un update de una sola vez contra
 * el calendario de quien tenga el evento agendado (D-95, trampa 3 del §13).
 */
const handlesDe = (actividad: ActividadParaRedes): string[] => {
  const tallerista = actividad.tallerista;
  const candidatos = [
    ...(actividad.difusion?.arrobar ?? []),
    // B-2176 (D-1297) — las casillas de «Difusión» sacan del pie la cuenta del
    // organizador o la del tallerista en esta actividad. Lo escrito a mano en
    // «Arrobar al publicar» sale igual: es un pedido explícito.
    actividad.difusion?.noArrobarOrganizador ? '' : arrobaInstagram(actividad.organizador?.instagram),
    tallerista?.nombre?.trim() && !actividad.difusion?.noArrobarTallerista
      ? arrobaInstagram(tallerista.instagram)
      : '',
  ]
    .map((h) => h.trim())
    .filter(Boolean);

  // `agregarChips` recibe el texto crudo y corta por sus separadores, así que se
  // le pasa uno por línea: si alguien dejó dos handles en un mismo campo,
  // separados por coma, salen como dos y no como uno raro.
  return agregarChips([], candidatos.join('\n')).map(conArroba);
};

/**
 * Dónde es. Primera línea la modalidad, con la etiqueta compartida del panel;
 * después la sede y/o la plataforma.
 *
 * **El link de la reunión no sale nunca** (§5.1, trampa 5), ni con
 * `online.urlPublica` en `true`: en su lugar va la misma promesa que hace el
 * evento —se envía a quienes se inscriban—, que es la que evita el DM
 * preguntando por el link.
 *
 * La dirección se arma acá y no con `construirUbicacion`: esa existe para que
 * Google geolocalice el evento, y por eso termina en ", Argentina" y repite la
 * ciudad. En una caption eso es ruido.
 */
const bloqueDonde = (actividad: ActividadParaRedes, labels: LabelsTaxonomia): string => {
  const lineas = [ETIQUETA_MODALIDAD[actividad.modalidad] ?? actividad.modalidad];

  const sede = actividad.sede;
  if (sede) {
    /*
     * **B-950 — la ciudad y la provincia se resuelven a su etiqueta.** El barrio
     * ya se resolvía; la ciudad se imprimía cruda porque era texto libre, y desde
     * que es un slug esta línea publicaba «Luis María Drago 236, Villa Crespo,
     * caba» en el posteo que alguien copia a Instagram.
     *
     * Lo encontró el `auditor-privacidad`, y es la salida donde más duele: **una
     * vez pegado no hay despublicación**. La provincia entra después de la ciudad
     * por lo mismo que en la dirección del evento — es lo que hace legible una
     * sede de afuera de CABA— y adentro de CABA la deduplicación de acá abajo la
     * colapsa sola, porque es la misma etiqueta.
     */
    const partes = [
      sede.direccion,
      etiqueta(labels, 'barrio', sede.barrio),
      etiqueta(labels, 'ciudad', sede.ciudad),
      etiqueta(labels, 'provincia', sede.provincia),
    ]
      .map((p) => (p ?? '').trim())
      .filter(Boolean);
    // Barrio y ciudad se cargan repetidos seguido ("Palermo" en los dos campos),
    // igual que en `construirUbicacion`.
    const unicas = partes.filter(
      (p, i) => partes.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i,
    );
    const linea = [sede.nombre?.trim(), unicas.join(', ')].filter(Boolean).join(' · ');
    if (linea) lineas.push(linea);
  }

  const online = actividad.online;
  if (online) {
    // B-190 — «Por A confirmar» se lee como si «A confirmar» fuera el nombre
    // de una plataforma. Se mira el slug (no el label, que se puede renombrar
    // sin que esto deje de aplicar) para publicar lo que se sabe de verdad.
    // B-2261 — una plataforma cargada como «On line» tampoco: «Por On line».
    const etiquetaDePlataforma =
      online.plataforma === SLUG_PLATAFORMA_A_CONFIRMAR
        ? null
        : etiqueta(labels, 'plataforma', online.plataforma);
    const plataforma = plataformaDiceOnline(etiquetaDePlataforma) ? null : etiquetaDePlataforma;
    lineas.push(
      `${plataforma ? `Por ${plataforma}` : 'Encuentro virtual'} · el link se envía a quienes se inscriban`,
    );
  }

  return lineas.join('\n');
};

/**
 * Arancel y sus notas, que se publican tal cual (son "2 cuotas", "incluye
 * material").
 *
 * **El monto va pegado a la etiqueta** — B-114, igual que en la tarjeta y en la
 * descripción del evento: «Arancel: Arancelado · $15.000». En un posteo de
 * Instagram el precio es de lo primero que se pregunta en los comentarios, así que
 * ponerlo en el texto que se pega ahorra la ida y vuelta.
 *
 * Se emite solo si el arancel lo admite, aunque el schema ya lo garantice: **este
 * texto es el más irreversible de las salidas** —un posteo pegado ya está copiado—
 * y un «Gratis · $8.000» ahí no se corrige.
 */
const bloqueArancel = (actividad: ActividadParaRedes, labels: LabelsTaxonomia): string => {
  const lineas: string[] = [];
  const tipo = etiqueta(labels, 'arancel', actividad.arancel?.tipo ?? '');
  const monto = actividad.arancel?.monto;
  if (tipo) {
    lineas.push(
      monto != null && admiteMonto(actividad.arancel?.tipo ?? '')
        ? `Arancel: ${tipo} · ${montoLegible(monto)}`
        : `Arancel: ${tipo}`,
    );
  }
  const notas = actividad.arancel?.notas?.trim();
  if (notas) lineas.push(sinLinksDeReunion(notas, linksDeReunionDe(actividad)));
  return lineas.join('\n');
};

/**
 * **El canal de inscripción tal como se lee en el posteo** — B-1540.
 *
 * Con `via: 'dm'` el destino es una cuenta de Instagram —la ficha pública ya lo
 * lee así: `accionDeInscripcion` arma el link al perfil con `handleInstagram`—,
 * pero el campo se guarda solo recortado (`limpiar`), sin el `conHandle` que
 * tienen el organizador y la tallerista. Concatenado tal cual, un destino cargado
 * pelado salía «Inscripción por DM: casabrandon», sin la arroba que es lo único
 * que hace que la red lo reconozca como mención, y uno pegado desde «Compartir»
 * salía con su `?igsh=…`. Es B-1142 en el campo que no dice «instagram» en el
 * nombre.
 *
 * Se deriva **al mostrar**, igual que los otros dos (B-1141, D-763): no toca el
 * documento y vale para las fichas viejas y las nuevas. **Solo con `dm`**: con
 * `mail`, `whatsapp` o `formulario` el destino no es una cuenta, y `casa.brandon`
 * pasaría el alfabeto de Instagram y saldría con una arroba que nadie escribió.
 * Lo que `arrobaInstagram` no reconoce —«Casa Brandon / IG», un handle con `-` de
 * otra red— sale como se escribió, recortado: el mismo criterio de D-767.
 */
const destinoLegible = (via: ViaInscripcion | null | undefined, destino: string | null | undefined): string =>
  via === 'dm' ? arrobaInstagram(destino) : (destino ?? '').trim();

/**
 * Cómo se inscribe. Sigue el criterio de D-127: «se llenó» va **arriba** y el
 * canal queda igual, abajo y con el paréntesis que explica por qué sigue ahí.
 * Esconder el canal convierte una baja en un lugar que se pierde.
 */
const bloqueInscripcion = (actividad: ActividadParaRedes, ahora: Date): string => {
  const insc = actividad.inscripcion;
  if (!insc) return '';
  const completo = insc.completo === true;

  if (!insc.requiere) {
    // Sin inscripción previa también se llena: es un hecho de la sala, no del
    // canal. Acá no hay a quién escribirle, así que la línea va sola y seca.
    return completo ? 'Sin inscripción previa\nCupo completo' : 'Sin inscripción previa';
  }

  const lineas: string[] = [];
  if (completo) {
    lineas.push('Cupo completo (se puede escribir igual: puede liberarse un lugar)');
  }
  const via = insc.via ? ETIQUETA_VIA[insc.via] : '';
  const destino = destinoLegible(insc.via, insc.destino);
  lineas.push(`Inscripción${via ? ` ${via}` : ''}${destino ? `: ${destino}` : ''}`);
  if (insc.cupo) lineas.push(`Cupo: ${insc.cupo}`);
  /**
   * La fecha de cierre solo sale si **todavía no pasó**, y es el único lugar
   * donde este texto mira el reloj además del recordatorio. Un posteo del 16 que
   * dice "se inscribe hasta el 1" no es un dato viejo: es una instrucción falsa
   * sobre qué hacer ahora. Las fechas de los encuentros sí se listan enteras
   * aunque alguna haya pasado — ahí el ciclo es lo que se anuncia y su historia
   * es parte de lo que se cuenta.
   */
  const cierra = instanteDeTimestamp(insc.cierra);
  if (cierra && cierra.getTime() > ahora.getTime()) {
    lineas.push(`Se inscribe hasta el ${fechaHoraLegible(cierra)}`);
  }
  return lineas.join('\n');
};

/**
 * El libro presentado (D-126). Es público a propósito y del orden del título:
 * en una presentación es el dato central, y un anuncio sin la obra no anuncia
 * nada. El autor sale solo si está cargado, que es solo cuando difiere del
 * invitado.
 */
const bloqueLibro = (actividad: ActividadParaRedes): string => {
  const libro = actividad.libro;
  if (!libro?.titulo?.trim()) return '';
  const autor = libro.autor?.trim();
  return `Libro: ${libro.titulo.trim()}${autor ? ` — ${autor}` : ''}`;
};

/**
 * Las dos o tres primeras líneas: el título, la línea de contexto (tipo, cuántos
 * encuentros o cuál) y quién está al frente.
 *
 * **El nombre de la persona sí entra, y su bio no.** «Charla con tal» o «taller
 * de tal» es el dato que decide si alguien se anota, del mismo orden que el
 * título, y dejarlo solo en el handle lo pierde cuando el handle no está
 * cargado. La bio, en cambio, es un párrafo: al evento de Calendar sí (§7.4),
 * a una caption no. Se dice «Con» y no «Tallerista»/«Invitado» a propósito: es
 * prosa, y evita un cuarto mapa de roles por tipo.
 *
 * El nombre del organizador **no** va: en una red el que publica es él, y su
 * handle está en el pie.
 */
const bloqueEncabezado = (
  actividad: ActividadParaRedes,
  titulo: string,
  contexto: string,
): string => {
  const persona = actividad.tallerista?.nombre?.trim();
  return [titulo, contexto, persona ? `Con ${persona}` : ''].filter(Boolean).join('\n');
};

// ─────────────────────────────────────────────────────────────────
// El texto
// ─────────────────────────────────────────────────────────────────

/**
 * Convierte la actividad al eje de encuentros para reusar la numeración
 * "Encuentro 3 de 8" y el orden cronológico de `calendarioPanel.ts`.
 *
 * `encuentrosDe` pide una `ActividadConId` porque su uso normal es el calendario
 * del panel; acá el id no importa (hay una sola actividad) y se pasa vacío. Lo
 * que se gana es la regla de D-95: se numera **por fecha** y sobre **todas** las
 * sesiones, canceladas incluidas, que es el número que el evento público y la
 * vista calendario ya usan para el mismo encuentro. Numerarlo de nuevo acá haría
 * que el posteo diga "Encuentro 5 de 7" de lo que el calendario llama "6 de 8".
 */
const encuentrosDeLaActividad = (actividad: ActividadParaRedes) =>
  encuentrosDe([{ ...actividad, id: '' } as unknown as ActividadConId]);

export const construirTextoRedes = (
  actividad: ActividadParaRedes,
  variante: VarianteRedes,
  ahora: Date,
  labels: LabelsTaxonomia = {},
  /**
   * ¿La actividad **guardada** está publicada, o sea que su página existe?
   *
   * Es lo que decide si sale el link (B-312), y **no** se deriva de
   * `actividad.estado`: ése es el del formulario en curso. Ver el bloque del
   * link, abajo. Default `false` — el lado barato de equivocarse.
   */
  yaTienePagina = false,
): ResultadoTextoRedes => {
  const encuentros = encuentrosDeLaActividad(actividad);
  const titulo = actividad.titulo?.trim() || 'Sin título';
  const tipo = etiqueta(labels, 'tipo', actividad.tipo);
  const bloques: string[] = [];

  if (variante === 'anuncio') {
    /**
     * Los cancelados no se anuncian: un encuentro cancelado no va a pasar (§7.3
     * le borra el evento del calendario), y listar su fecha en un posteo es
     * mandar gente un día que no hay nada.
     */
    const fechas = encuentros.filter((e) => !e.cancelada);
    if (!fechas.length) {
      return {
        ok: false,
        motivo: 'Cargá al menos un encuentro con su fecha para armar el texto.',
      };
    }

    /**
     * El "N encuentros" cuenta **las fechas que se listan abajo**, no el total de
     * D-95: en un posteo, decir "8 encuentros" arriba de siete fechas es un
     * error de los que se leen. El "Encuentro 3 de 8" del recordatorio sí usa el
     * total de D-95, porque ahí el número es la identidad del encuentro dentro
     * del ciclo —el mismo que dice el evento de Calendar— y no un recuento.
     */
    const esCicloDeVarios = actividad.esCiclo && fechas.length > 1;
    bloques.push(
      bloqueEncabezado(
        actividad,
        titulo,
        [tipo, esCicloDeVarios ? `${fechas.length} encuentros` : ''].filter(Boolean).join(' · '),
      ),
    );

    const libro = bloqueLibro(actividad);
    if (libro) bloques.push(libro);

    bloques.push(
      ['Cuándo:', ...fechas.map((e) => `- ${cuandoLegible(e.inicio, e.horarioAConfirmar)}`)].join('\n'),
    );
  } else {
    /**
     * Cuál es "el próximo" no se decide acá: lo decide `proximoEncuentro`, que
     * descarta por el **fin** y no por el inicio —un taller de 19 a 21, a las
     * 19:30, sigue siendo lo próximo— y saltea los cancelados. Es el mismo
     * criterio que el orden del listado y que el "ya pasó" del calendario: si
     * este módulo eligiera por su cuenta, el panel diría que lo próximo es una
     * cosa y el recordatorio hablaría de otra.
     */
    const proximo = proximoEncuentro({ ...actividad, id: '' } as unknown as ActividadConId, ahora);
    const encuentro = proximo
      ? encuentros.find((e) => !e.cancelada && e.inicio.getTime() === proximo.getTime())
      : undefined;
    if (!encuentro) {
      return {
        ok: false,
        motivo:
          'No queda ningún encuentro por venir: el recordatorio se arma con el próximo. Usá «Anuncio».',
      };
    }

    const posicion =
      actividad.esCiclo && encuentro.total > 1
        ? `Encuentro ${encuentro.indice} de ${encuentro.total}`
        : '';
    bloques.push(
      bloqueEncabezado(
        actividad,
        titulo,
        [tipo, posicion, cuandoLegible(encuentro.inicio, encuentro.horarioAConfirmar)]
          .filter(Boolean)
          .join(' · '),
      ),
    );

    const libro = bloqueLibro(actividad);
    if (libro) bloques.push(libro);

    // Lo propio de este encuentro, que es la mitad de por qué el recordatorio
    // existe: el tema y la lectura viven en la sesión, no en la actividad.
    const sesion = actividad.sesiones?.find((s) => s.id === encuentro.sesionId);
    const deEsteEncuentro: string[] = [];
    if (sesion?.tema?.trim()) deEsteEncuentro.push(`Tema: ${sesion.tema.trim()}`);
    if (sesion?.lectura?.trim()) deEsteEncuentro.push(`Lectura: ${sesion.lectura.trim()}`);
    if (deEsteEncuentro.length) bloques.push(deEsteEncuentro.join('\n'));
  }

  bloques.push(bloqueDonde(actividad, labels));

  const arancel = bloqueArancel(actividad, labels);
  if (arancel) bloques.push(arancel);

  const inscripcion = bloqueInscripcion(actividad, ahora);
  if (inscripcion) bloques.push(inscripcion);

  /*
   * El link a la página de la actividad — B-312. Va **último antes de los
   * handles**: es la acción, y lo que sigue son las menciones.
   *
   * ── Solo con la actividad publicada, y esto es la mitad del ítem ─────────
   * La primera versión emitía el link siempre, con el argumento de que «la
   * página va a existir cuando el posteo se publique». **El `auditor-privacidad`
   * lo tiró abajo con dos contraejemplos mecánicos del propio repo**, y tenía
   * razón:
   *
   * 1. Mientras `estado !== 'publicado'` el slug **se re-deriva del título con
   *    cada tecla** (`slugBloqueado` en `formulario/cascadas.ts` solo se activa
   *    con la actividad publicada). O sea que en borrador el slug es provisorio
   *    por construcción — y el borrador es justo cuando se copia el posteo.
   * 2. Una actividad duplicada nace en borrador con slug `…-copia`, y el schema
   *    **prohíbe publicar con ese slug** (`esSlugDeCopia`). Para esa clase la URL
   *    emitida está garantizada de no existir jamás.
   *
   * Y un tercero que ese mismo auditor encontró: una actividad con
   * `estado: 'cancelado'` **no** la frena `construirTextoRedes` —lo que ahí se
   * mira es `sesion.cancelada`, que es otra cosa— y por B-110 una cancelada solo
   * tiene página si estuvo publicada alguna vez. Una cancelada que nunca se
   * publicó llevaría a una página que por diseño no va a existir nunca.
   *
   * Los tres se cierran con lo mismo: **el link se emite solo cuando la
   * actividad ya tiene página**, que es cuando su URL es una promesa que el
   * sitio cumple. Es la trampa 10 aplicada a una salida de la que no se puede
   * volver: un posteo con una URL rota ya está pegado en Instagram.
   *
   * ── Y «ya tiene página» NO es `estado === 'publicado'` ───────────────────
   * La primera corrección usaba el `estado` del documento que arma
   * `formADocumento`, y **el auditor volvió a tirarla abajo**: ese `estado` es
   * el del **select del formulario**, sin guardar (`actividades.ts`,
   * `estado: f.estado`). O sea que poner el select en «Publicado» y copiar el
   * posteo antes de guardar emitía el link igual, con el slug todavía
   * moviéndose — el mismo agujero, un paso más adentro. Y con un caso peor: si
   * el guardado vuelve con `slug-tomado` y el admin cambia el slug, el link ya
   * copiado apunta a la página **de otra actividad**.
   *
   * Por eso entra `yaTienePagina` como parámetro explícito y **su default es
   * `false`**: quien llame tiene que afirmar que el documento **guardado** está
   * publicado. Es el mismo predicado con el que `ActividadFormulario` congela el
   * slug (`inicial?.estado === 'publicado'`) y con el que `historial.ts` decide
   * si se puede restaurar — dos precedentes de que el que vale es el del
   * documento y no el del formulario.
   *
   * El default conservador no es pereza: si mañana aparece un llamador nuevo que
   * se olvida del parámetro, lo que pasa es que **no sale el link**, que es el
   * lado barato de equivocarse.
   *
   * El slug vacío se descarta aparte: `urlDeDetalle('')` devolvería la home, y
   * mandar a la home a alguien que quería anotarse a un taller es peor que no
   * poner nada.
   */
  if (yaTienePagina && actividad.slug?.trim()) {
    // Roadmap 3.8 — con la campaña puesta, así GA4 sabe que vino de un posteo en
    // vez de contarlo como «directo». La pareja sale de la lista cerrada.
    bloques.push(conCampana(urlDeDetalle(actividad.slug.trim()), { fuente: 'instagram', medio: 'posteo' }));
  }

  const handles = handlesDe(actividad);
  if (handles.length) bloques.push(handles.join(' '));

  // `filter(Boolean)` es la última línea de defensa: cada bloque opcional ya se
  // empuja bajo su `if`, y son dos guardas para lo mismo a propósito — un bloque
  // vacío que se cuele deja dos líneas en blanco en el medio del posteo, que es
  // de las cosas que se ven y no se explican.
  return { ok: true, texto: bloques.filter(Boolean).join('\n\n') };
};

/**
 * La versión que usa el panel: el texto a partir del **formulario**, con las
 * fechas todavía como strings de `datetime-local`.
 *
 * La conversión la hace `formADocumento`, la misma que corre al guardar, así que
 * el texto se arma sobre exactamente el documento que se va a escribir: las
 * cascadas de modalidad (una sede que quedó cargada al pasar a virtual no sale),
 * el tallerista sin nombre que es `null`, el libro sin título que es `null` y el
 * recorte de espacios ya están aplicados. Es el mismo camino que la vista previa
 * del evento (B-12, D-20): si este módulo interpretara el formulario por su
 * cuenta, el posteo hablaría de una actividad distinta de la guardada.
 */
export const textoRedesDeForm = (
  form: ActividadForm,
  variante: VarianteRedes,
  ahora: Date,
  labels: LabelsTaxonomia = {},
  /**
   * ¿La actividad **guardada** está publicada? — B-312.
   *
   * Sale de `inicial?.estado === 'publicado'` en `ActividadFormulario`, que es
   * el mismo booleano con el que ahí se congela el slug. Mientras el panel no lo
   * pase, el default `false` deja el posteo **sin link**, que es exactamente lo
   * que tiene que pasar: el formulario no sabe si la página existe.
   */
  yaTienePagina = false,
): ResultadoTextoRedes => {
  let documento: ActividadParaRedes;
  try {
    documento = formADocumento(form, '', false) as unknown as ActividadParaRedes;
  } catch {
    // `formADocumento` tira si una fecha está a medio cargar, que mientras se
    // carga un encuentro es lo normal y no una excepción (mismo caso que la
    // vista previa del evento).
    return {
      ok: false,
      motivo: 'Completá las fechas de los encuentros para armar el texto.',
    };
  }
  return construirTextoRedes(documento, variante, ahora, labels, yaTienePagina);
};
