# Seguridad

Premisa del §5: **todo lo que sale al `events.json` o al calendario es público y
scrapeable.** El calendario es tan público como el JSON, así que las dos salidas
comparten las mismas reglas.

**Son treinta y siete salidas, no dos.** Conviene tenerlas contadas antes de leer el resto,
porque la tabla de acá abajo habla de las dos primeras y es fácil auditar solo
esas. La **6** nació con B-227 y es la primera que es una *página* y no un
archivo de datos: por eso su proyección vive en un módulo aparte y la plantilla no
ve el documento (D-140). La **7** nació con B-265 y es la primera que **deriva de
otra salida** en vez de derivar del documento. La **8** nació con B-113 y no
publica ni un campo que la 1 no publique ya —es el mismo índice reagrupado por
mes— pero es una **página indexada más**, con tres frases propias, y una de ellas
interpola títulos de actividades. Está contada por eso: lo que decide si el
`auditor-privacidad` mira un archivo es que la tabla de acá abajo lo nombre —y,
atada a ella por `tests/agentes-y-skills.test.ts`, la lista de disparadores de
su ficha (D-1206, D-1207)—, no que hoy filtre algo.

Las **9** y la **10** nacieron con B-109, el día que el sitio tuvo dominio. Son
las dos primeras salidas que existen *para el buscador* y no para una persona: la
9 publica **solo rutas** —ni un título, ni una fecha, ni un campo— y la 10 es una
página que reagrupa el mismo índice de la 1, como la 8. Están contadas igual, y
por el mismo criterio: lo que decide si el `auditor-privacidad` mira un archivo
es que la tabla lo nombre, y con ella la lista de disparadores de su ficha. En la 9 además el error caro es al revés
del habitual —no filtrar de más, sino **ofrecerle al buscador la URL de algo que
no tendría que estar en Google**: `/admin`, un borrador, la página de un mes
vencido.

**Y la 12 nació con B-372/B-375, la primera vez que el sitio público manda algo
a un tercero.** Es una analítica, como la 4, pero no es su copia: la 4 es
estrictísima porque su fuente es el formulario, que tiene lo no publicado; la 12
mide páginas **ya publicadas** y su regla tiene otro alcance, escrito en
`docs/16-analitica-del-sitio.md` §5 (D-252). Es también la primera salida cuyo
**productor no controla del todo lo que se manda**: `gtag.js`, una vez cargado,
manda cosas por su cuenta (Enhanced Measurement) que ningún `pick` de este repo
filtra — ver la advertencia después de la tabla.

| # | Salida | Quién decide qué sale | Test que la fija |
|---|---|---|---|
| 1 | `events.json` **y `pasadas.json`** (D-1276: el mismo índice partido por `separarIndice`, una sola proyección; `src/pages/pasadas.json.ts`, `src/lib/indiceEntero.ts`) y el HTML del listado — **actividades y también las opciones de taxonomía** (§4.4) | **Tres archivos en serie:** `src/lib/toPublic.ts` (`toPublic`, `opcionesPublicas`) decide qué *puede* ser público; `src/lib/eventsJson.ts` (`entradaDeIndice`, `construirIndice`, `resumenDe`, y `encuentrosDelIndice` —el eje plano de encuentros de B-99, dato ya público re-indexado como `{slug, sesionId, inicio}`) decide qué necesita el listado, que es menos; `src/lib/contenidoDelSitio.ts` elige *qué documentos* se leen (el `where` del §5.3, mudado ahí en B-227 porque ahora son **tres** los consumidores) y `src/pages/events.json.ts` solo serializa. **La mitad HTML tiene un cuarto productor**, agregado en B-247: `src/lib/tarjetaPublica.ts` (`lugarDeTarjeta`, `avisoDeTarjeta`, `cicloDeTarjeta`, `arancelDeTarjeta`, `bloqueDeFecha`, `formasDeCursar`) decide **qué frases dice la fila** con los campos que el índice ya trae; los componentes de `src/components/publico/` **solo acomodan**, y qué campos de la entrada pueden tocar es una lista cerrada que verifica `tests/listado-del-sitio.test.ts` (la forma de D-140 donde el tipo no la puede dar). Y un quinto desde B-270: `src/lib/identidad.ts` (`colorDeTipo`, `tonoDeTipo`) decide **de qué color** se escribe la categoría, con `src/lib/listadoPublico.ts` (`tonosDeTipo`, `estiloDeTipo`) leyendo el matiz del propio archivo. **Un sexto desde B-107**, y solo de la mitad HTML de la home: `src/lib/hubsPublicos.ts` (`coleccionSchema`) arma el `CollectionPage`/`ItemList` del JSON-LD que `src/pages/index.astro` embebe — vive en el archivo de la salida 11 porque lo comparten cinco páginas, no una. **Y un séptimo desde B-600**, también solo de la mitad HTML de la home: `src/lib/ahoraPublico.ts` (`ventanasDeAhora`, `panelesDeAhora`) decide **qué encuentros** de los próximos entran al tríptico «¿Qué hay ahora?» y **qué dice** cada fila —hora, título, lugar, categoría y arancel— con los campos que el índice ya trae. Recibe la `EntradaDeIndice` entera y emite strings ya resueltos, así que es una frontera propia y tiene su `describe` en el barrido de centinelas. **Desde B-791 emite además una URL del sitio** —`rutaDelResto`, el destino del pie «+N más»—, armada por interpolación, y la gramática de ese `?cuando=` la deciden `diasDelCuando`, `cuandoDeDias` y `etiquetaDeDias` de `src/lib/listadoPublico.ts`, que además producen **el texto del `<option>`** del select de «Cuándo» (`src/components/publico/Buscador.tsx`). O sea que ese archivo está en esta fila por dos motivos ahora, y tocar la gramática del día es tocar texto y una URL de una salida pública. La defensa de lo que entra por ahí es `esClaveDeDia` (`src/lib/fechasPublicas.ts`), que existe porque B-791 abrió el primer camino desde la URL hasta la aritmética de días. **No es una salida nueva y eso es deliberado:** no agrega ninguna URL indexable, es una sección del HTML de la home, y numerarla aparte le sumaría a las dos tablas atadas una celda cuya respuesta sería siempre la misma que la de esta salida (D-320). **Y un octavo desde B-961**, también solo de la mitad HTML de la home: `src/lib/bannerDeCiudad.ts` (`BANNERS_DE_CIUDAD`, `bannerParaCiudades`) y `src/components/publico/BannerDeCiudad.tsx` producen el **banner de la ciudad filtrada**: texto cableado en el repo —el nombre del emprendimiento, que va al `aria-label` de la región, y el alternativo de la imagen— y **la primera URL saliente del HTML de la home**. **No reciben ningún campo de ningún documento**, y por eso no tienen `describe` en el barrido de centinelas: lo único que les llega del filtro es el valor del eje `ciudad`, que sirve para **elegir** una fila de una lista cableada y nunca para construir una. Están en esta fila porque el día que se agregue una fila —una URL de un tercero y una frase nuevas, en una página indexada— el diff tiene que disparar esta auditoría; lo encontró el `auditor-privacidad` sobre B-961. **Tampoco es una salida nueva** y por el mismo motivo que el tríptico: no agrega ninguna URL indexable propia (D-320). **Nombres exactos del índice:** `src/lib/contenidoDelSitio.ts` resuelve además `etiquetasDelListado`. | `tests/toPublic.test.ts`, `tests/barrido-de-salidas-publicas.test.ts`, `tests/eventsJson.test.ts`, `tests/events-json-endpoint.integracion.test.ts`, `tests/listadoPublico.test.ts`, `tests/tarjetaPublica.test.ts`, `tests/listado-del-sitio.test.ts`, `tests/color-de-tipo.test.ts`, `tests/ahoraPublico.test.ts`, `tests/fechasPublicas.test.ts` |
| 2 | El evento de Google Calendar | `functions/calendario.js`. **Y desde B-1145 dos productores más, los dos en `functions/` porque ese paquete se despliega con su propio `package.json` y no puede importar `src/` (D-20, B-968):** `functions/handle-instagram.js` — `arrobaInstagram`, `handleInstagram`—, que **decide el `@casabrandon` del bloque «Organiza:»/«Tallerista:»**, o sea texto que viaja a un calendario público y queda copiado en dispositivos ajenos; y `functions/geografia.js` — `geografiaNormalizada`, vía `piezasDeDireccion`—, que produce la dirección del bloque «Dónde». Igual que en la fila 6, **un cambio que toque solo uno de esos archivos tiene que despertar al `auditor-privacidad`**: es el modo de falla que B-863/B-896 dejaron escrito para las Functions de propuestas (`propuestas.js` y su trigger), y lo encontró el `auditor-privacidad` sobre B-1145 (**B-1182**). **Nombres exactos del índice:** `functions/calendario.js` — `construirEvento`, `construirDescripcion`, `construirUbicacion`, `construirLinkMapa`. | `tests/calendario.test.ts` |
| 3 | El issue en el repo público de GitHub | `functions/reportes.js` — `redactar`, `construirIssue`, `actividadParaIssue`; `functions/frescura.js` — `issueDeAtraso`, `issueDeSinLectura`, `slugImprimible`/`FORMA_DE_SLUG`; `functions/github-issues.js` (transporte) | `tests/reportes.test.ts`, `tests/frescura.test.ts` |
| 4 | La analítica del panel (GA4) | `src/lib/analytics-eventos.ts` — `construirEvento` y sus vocabularios | `tests/analytics-privacidad.test.ts` |
| 5 | El texto para copiar a redes | `src/lib/textoRedes.ts`, `src/lib/rutasPublicas.ts` (`urlDeDetalle`, B-312), y desde el roadmap 3.8 `src/lib/analyticsSitio.ts` (`conCampana`: la cola `?utm_source=instagram&utm_medium=posteo` del link, constante, D-1272). **Y desde el roadmap 4.1 `src/lib/difusionDeLaSemana.ts`**: el **posteo de la semana** (`posteoDeLaSemana`), que sale del mismo `Boletin` que el correo —o sea del `events.json` publicado, D-801— y no lee la base; y el **recordatorio de cada encuentro** (`recordatorioDeEncuentro`), que lee esa actividad a pedido y arma el texto con `construirTextoRedes`, la misma función del formulario: ninguna regla de qué entra a un posteo se reescribe ahí. **Y desde B-1142 `arrobaInstagram`** —que vive en `functions/handle-instagram.js` y `src/lib/handle-instagram.mjs` reexporta desde B-1180—, reexportada por `src/lib/enlaceSeguro.ts`: decide el texto literal del pie, no es un saneador de enlaces. Es el mismo argumento que la fila 6 enuncia para sí misma, corrido a **esta** salida, que es la irreversible — en un posteo la arroba no es texto, **menciona**: linkea y notifica a la cuenta etiquetada. Un cambio que toque solo ese archivo tiene que despertar esta auditoría (**B-1161**). **Y desde B-2225/B-2226 `src/lib/placas.ts`**: las placas para Instagram de una efeméride y de una actividad, la misma clase irreversible en forma de imagen —se comparte sin el texto—, así que llevan **menos** que el posteo: ni el destino de la inscripción (un teléfono en una imagen lo lee un OCR), ni la dirección, ni las notas del arancel, ni los handles; la foto solo si es la portada propia (D-1278). **Y desde B-2260 `src/lib/placasDeLaAgenda.ts`** —`fichasDeLosDias`, `placasDe`, `copyDeLaAgenda`—: las placas de varias actividades y su copy, desde el `events.json` publicado (D-801); la placa lleva solo día, mes y título, y el copy nombra al organizador sin arrobarlo (D-1301). `src/components/admin/placa/` solo dibuja. **Nombres exactos del índice:** `src/lib/textoRedes.ts` — `construirTextoRedes` y el `Pick` de `ActividadParaRedes`. | `tests/textoRedes.test.ts`, `tests/placas.test.ts` (B-2226: los centinelas del formulario lleno contra la placa), `tests/difusion-de-la-semana.test.ts` (roadmap 4.1: las guardas del recordatorio contra lo que cambió después del build) el barrido del posteo semanal en `tests/salidas/29-correo-semanal.test.ts` y el de las placas de la agenda en `tests/salidas/05-placas-de-la-agenda.test.ts` (B-2260) |
| 6 | La **página de detalle** `/actividad/{slug}` y su **JSON-LD** — HTML indexado: es la que un bot cosecha primero y la que se queda en Google | `src/lib/detallePublico.ts` (`detalleDeActividad` arma el view-model, `datosEstructurados` el JSON-LD, `urlSegura` sanea todo href, y desde B-830 se define en `src/lib/enlaceSeguro.ts` y se reexporta desde acá, porque el panel usa el mismo; **`handleInstagram` y `arrobaInstagram` no viven ahí sino en `functions/handle-instagram.js`** desde B-1180 —`src/lib/handle-instagram.mjs`, el `.mjs` que B-928 creó para los scripts de Node plano, es hoy una fachada de una línea—, y `enlaceSeguro.ts` solo los reexporta. **`arrobaInstagram` no es un saneador de `href`: decide el `@casabrandon` que se lee en la página** (B-1141), o sea texto visible de HTML indexado, así que ese archivo es un productor de esta salida y tocarlo solo a él tiene que despertar al `auditor-privacidad`); `src/lib/contenidoDelSitio.ts` (`caminosDeDetalle`, `tonosDelSitio`, y desde **B-110** sus **dos** cláusulas de estado —publicado y cancelado— más `estuvoPublicada`, que resuelve contra `/versiones` cuando el id del evento ya se borró); y desde **B-273** `src/lib/identidad.ts` (`colorDeTipo`), que resuelve el color de la categoría antes de que la plantilla lo vea; y desde **B-296** `src/lib/afiche.ts` (`rotuloDeGaleria` arma el `<h2>` de la tira de imágenes secundarias, `columnasDeGaleria` y `estiloDeAfiche` su forma). **Ese último es un productor de texto de esta salida, igual que las tres frases de la página de mes lo son de la salida 8**, y lo señaló el `auditor-privacidad`: hoy interpola solo la **cuenta** de imágenes y ningún dato de la actividad, y hay que volver acá el día que interpole el título o un epígrafe. Y desde **B-280** `src/lib/mesPublico.ts` (`mesesEnlazables`), que decide **cuál página de mes se puede enlazar** desde acá: el mes viaja en el view-model (`DetallePublico.mes`) y no lo deriva la plantilla, porque depende del índice entero y no de esta actividad — derivarlo de `proxima.iso` publicaría un enlace a un 404 en cuanto el mes tenga dos actividades. Y desde **B-107** `src/lib/detallePublico.ts` (`migasDeDetalle`) arma el `BreadcrumbList`, y `src/lib/hubsPublicos.ts` (`slugsConHub`) decide **cuál hub de tipo se puede enlazar** desde acá — el mismo patrón que `mesesEnlazables` un nivel más abajo: `DetallePublico.tipoTieneHub` viaja resuelto y no se deriva en la plantilla, porque depende de si alguna OTRA actividad publicada comparte el tipo. **Y desde B-321, otro productor: `src/lib/imagenes.ts` (`urlDeMiniaturaSiExiste`, `srcsetDeMiniatura`)** — mismo productor que usa la salida 7 desde B-220, ver esa fila. **Desde D-210 la miniatura llega resuelta en las props y la plantilla no la deriva:** `caminosDeDetalle` confirma el objeto contra `miniaturasConocidas` (el listado de `miniaturas/` que el build lee una vez) y manda un `string \| null`. El `Set` no entra al scope de la página: es la enumeración que la trampa 13 existe para no entregar, y además `JSON.stringify` no lo ve, así que ningún barrido podría auditarlo. La plantilla **solo acomoda**: recibe el view-model y llama a esos productores, y nada más (**D-140**). Es la única salida donde un documento que no está publicado produce HTML, y lo hace bajo la condición del §7.3 del diseño: solo si estuvo publicada alguna vez (**D-159**). **Y desde B-812 publica además el día de alta**, como el `validFrom` del `Offer` (`DetallePublico.ofertaDesde`): no es «desde cuándo se puede inscribir» —ese campo no existe, §3.1— sino una **cota inferior**, porque nada se pudo ofrecer antes de existir. Abre una celda que estaba cerrada con un test, y lo que la hace aceptable es que **el mismo día, con la misma precisión, ya sale en el `events.json` de la misma actividad** (D-138): es el argumento de B-733 corrido una salida. La hora no viaja, y el caso que lo cuidaba no se borró sino que se **acotó** — la fecha de alta puede estar en exactamente un campo del view-model y en ningún otro, que es el modo de falla real («cargado el …» en la ficha). **Nombres exactos del índice:** `src/lib/contenidoDelSitio.ts` resuelve además `etiquetasDelDetalle`; la plantilla `src/pages/actividad/[slug].astro` solo acomoda (D-140). | `tests/detallePublico.test.ts`, `tests/barrido-de-salidas-publicas.test.ts` (dos `describe`: la página y el JSON-LD), `tests/pagina-de-detalle.test.ts`, `tests/sitio-publico.integracion.test.ts`, `tests/color-de-tipo.test.ts`, `tests/detalle-visual.test.ts`, `tests/galeria-del-detalle.test.ts` |
| 7 | La **cartelera** `/cartelera` — la pared de afiches, HTML indexado (B-265) | `src/lib/cartelera.ts` (`carteleraDeDetalles`), y **su entrada es la salida 6, no el documento**: proyecta `DetallePublico` y por construcción solo puede **sacar** campos, nunca agregar uno que aquella no haya decidido publicar. `src/lib/contenidoDelSitio.ts` (`carteleraDelSitio` y el `where`). **Y desde B-220 hay un segundo productor de texto: `src/lib/imagenes.ts` (`urlDeMiniaturaSiExiste`, `rutaDeMiniatura`)**, que deriva la URL de la miniatura de la del original ya publicada y **solo la emite si el objeto está confirmado** en el listado que `carteleraDelSitio` le pasa (`miniaturasConocidas`, una lectura de Storage por build — D-210): un candidato de `srcset` que da 404 rompe la imagen, no degrada a la original — lo agregó el `auditor-privacidad`, porque un productor que no está en esta fila es un cambio que no dispara la auditoría. **Y desde B-320, `srcsetDeMiniatura` (mismo archivo) compone la lista de candidatos del `srcset`** —el `auditor-privacidad` encontró que armarla con un template en la plantilla exponía `afiche.url` (texto libre del documento, sin blindaje contra una coma) a romper la lista de candidatos; ahora esa composición es la única implementación, probada por valor, y la comparten esta salida y la 6. La plantilla, `src/pages/cartelera.astro`, solo acomoda. | `tests/cartelera.test.ts`, `tests/barrido-de-salidas-publicas.test.ts` (el `describe` de la cartelera), `tests/afiche.test.ts`, `tests/imagenes.test.ts` |
| 8 | La **página de mes** `/agenda/{aaaa-mm}` — HTML indexado, una por mes con 3 o más actividades (B-113) | `src/lib/mesPublico.ts` (`mesesDelSitio` decide qué meses se emiten, `entradasDelMes` qué entra en cada uno, `recorteDelMes` recorta la entrada al mes, y `tituloDelMes`, `descripcionDelMes` y `bajadaDelMes` arman las tres frases que van al `<title>`, a la `meta description` y a la bajada); `src/lib/tarjetaPublica.ts` (`cicloDelMes`); `src/lib/contenidoDelSitio.ts` (`caminosDeMes`, que arma el view-model). **Su entrada es la salida 1, no el documento**: recibe `EntradaDeIndice[]`, así que solo puede sacar. La plantilla recibe el view-model y nada más (**D-140**). La plantilla es `src/pages/agenda/[mes].astro`. | `tests/mesPublico.test.ts`, `tests/barrido-de-salidas-publicas.test.ts` (el `describe` de la página de mes), `tests/listado-del-sitio.test.ts` (la lista blanca de la fila) |
| 9 | El **`sitemap.xml`** y el **`robots.txt`** — lo que se le ofrece al buscador (B-109) | `src/lib/sitemap.ts` (`rutasDelSitemap` decide qué URLs entran —las páginas fijas de `RUTAS_FIJAS`, los meses enlazables, las publicadas hasta 90 días después de su última fecha y las canceladas hasta 30 días después de su última edición—, `xmlDelSitemap` serializa y `textoDeRobots` arma el `robots.txt` con `RUTA_BLOQUEADA`); `src/lib/rutasPublicas.ts` (`SITIO`, `rutaCanonica`, `urlAbsoluta`, `urlDeDetalle`, `urlDeMes` — el origen y la forma de toda URL absoluta del sitio, canonical y Open Graph incluidos); `src/lib/contenidoDelSitio.ts` (`sitemapDelSitio`, que aporta el reloj del índice y el `updatedAt` de las canceladas leído del documento crudo). **Y los TRES que deciden qué página se ofrece y no viven acá:** `src/lib/mesPublico.ts` (`mesesEnlazables` — qué meses se le ofrecen al buscador, o sea todos menos el vencido), `src/lib/listadoPublico.ts` (`estadoDe` — de ahí salen `paso` y `hasta`, que son la ventana de 90 días) y, desde la Guía, `src/lib/directorios.ts` (`directoriosDisponibles` — **un booleano escrito a mano decide si la URL de un directorio entra al sitemap**, y con dos secciones publicadas ya no es un caso hipotético: `RUTAS_FIJAS` las deriva de ahí, así que marcar una sección como disponible sin escribir su página le ofrece a Google un 404, y escribir la página sin marcarlo la deja invisible. Lo cruza `tests/directorios.test.ts` contra el disco en las dos direcciones). **B-898**. Lo señaló el `auditor-privacidad`: la fila describía las reglas sin nombrar a sus dueños, y en esta salida *lo que se puede colar es una página*. **Publica solo rutas**: `lastmod` no se emite hasta que exista B-112, así que `updatedAt` sigue sin salir a ninguna salida — acá es un predicado, no un dato. Los endpoints (`src/pages/sitemap.xml.ts`, `src/pages/robots.txt.ts`) solo serializan. El `canonical` y el `og:url` los pone `src/layouts/Base.astro`, derivados de `rutaCanonica`/`urlAbsoluta`. | `tests/sitemap.test.ts`, `tests/canonico.test.ts` |
| 10 | El **archivo** `/pasadas` — HTML indexado, y el único link interno permanente de cada actividad que ya pasó (B-109) | `src/lib/pasadasPublicas.ts` (`pasadasDelSitio` decide qué entra y en qué orden; `TITULO_DE_PASADAS`, `BAJADA_DE_PASADAS`, `VACIO_DE_PASADAS` y `descripcionDePasadas` son sus frases); `src/lib/contenidoDelSitio.ts` (`vistaDePasadas`, que arma el view-model). **Su entrada es la salida 1, no el documento**: recibe `EntradaDeIndice[]`, así que solo puede sacar — y las canceladas no le llegan ni queriendo, porque nunca entran al índice (B-110). Ninguna de sus frases interpola datos de una actividad, a diferencia de la 8. La plantilla `src/pages/pasadas.astro` recibe el view-model y nada más (**D-140**) | `tests/pasadas.test.ts`, `tests/listado-del-sitio.test.ts` (la lista blanca de la fila) |
| 11 | Los **hubs de búsqueda** `/tipo/{slug}`, `/barrio/{slug}`, `/ciudad/{slug}`, `/gratis` y `/online` — HTML indexado, **cinco** clases de ruta con una sola productora (B-108, y `/ciudad/*` desde **B-951**) | `src/lib/hubsPublicos.ts` (`hubDelSitio` arma el view-model y las frases; la `meta description` **interpola hasta tres títulos**; y desde **B-107**, `coleccionSchema` arma el `CollectionPage`/`ItemList` del JSON-LD de cada hub — la misma función que usa la home, salida 1), `src/lib/contenidoDelSitio.ts` (`caminosDeTipo`, `caminosDeBarrio`, **`caminosDeCiudad`**, `vistaDeHubTematico`). **La clase de ciudad solo pudo existir porque B-950 convirtió `ciudad` en taxonomía**: un hub se emite únicamente para las opciones *aprobadas* con alguna actividad publicada, y sobre texto libre eso habría sido una URL indexada por cada string tipeado. **Deriva de la salida 1** —`EntradaDeIndice[]`—, así que solo puede sacar campos; la etiqueta va resuelta y el slug en la URL (§4.1, trampa 10). **Nombres exactos del índice:** `src/lib/hubsPublicos.ts` — `hubsDelSitio`, `slugsConHub`, `hubsOfrecidos`, `esIndexable`, `exploracionDelSitio` y las frases `titulo`, `descripcion`, `bajada`, `avisoVacio`, `rotuloDelFiltro`, `pluralDeTipo`; `src/lib/contenidoDelSitio.ts` — `exploracionDeLaHome`. Las plantillas `src/pages/tipo/[tipo].astro`, `src/pages/barrio/[barrio].astro`, `src/pages/ciudad/[ciudad].astro`, `src/pages/gratis.astro` y `src/pages/online.astro` solo acomodan (D-140). **Y desde B-2172, las páginas de organizador `/organiza/{slug}`**, en esta misma fila porque son la misma clase de página: `src/lib/organizadorPublico.ts` (`paginasDeOrganizador`, `slugsConPaginaDeOrganizador` y las frases `titulo`, `descripcion`, `bajada`, `avisoSinProximas`, que interpolan **el nombre del organizador y hasta tres títulos**) y `caminosDeOrganizador` en `src/lib/contenidoDelSitio.ts`. **La lista `/opciones/organizador` no es pública** y no viaja en el índice: la lee el build y solo decide **qué slugs** tienen página (aprobados y usados por una publicada); el nombre que se muestra sale de la `EntradaDeIndice`, y desde el 2026-10-06 el Instagram y la web del organizador salen de sus `ActividadPublica` (`contactoDeOrganizador`, solo lo que `enlaceInstagram`/`urlSegura` dejan enlazar), o sea que la página no dice nada que el detalle no diga. `src/pages/organiza/[slug].astro` solo acomoda. **El índice `/organiza/`** («Quién organiza», 2026-10-06, `indiceDeOrganizadores` + `src/pages/organiza/index.astro`) lista los mismos nombres que esas páginas ya publican, con cuántas actividades tiene cada una por venir: no agrega ningún dato. | `tests/hubsPublicos.test.ts`, `tests/organizadorPublico.test.ts`, `tests/barrido-de-salidas-publicas.test.ts` |
| 12 | La **analítica del sitio público** (GA4, B-372/B-375/B-601/B-963) — el `page_view` automático más **cuatro** eventos propios | `src/lib/analyticsSitio.ts` (puro: el vocabulario y el saneador de `clic_inscripcion`, `filtro_sin_resultados`, `clic_triptico` y `clic_banner_ciudad` —este último con la ciudad de `BANNERS_DE_CIUDAD` (`bannerDeCiudad.ts`), una constante del repo y no un documento (B-963, D-950)—, `ubicacionSinQuery` — recorta la query del `page_location`, y desde D-253 también del `page_referrer`—, `consultaDeCampana` —la única excepción, desde el roadmap 3.8: `utm_source` y `utm_medium` si **la pareja** está en `CAMPANAS`, una lista cerrada; lo demás se sigue recortando y una pareja ajena se descarta entera—, y `ubicacionAMedir`, que en la página de error manda la canónica y no la dirección pedida: `/404.html` se sirve para cualquier ruta que no existe, y esa ruta no la publicó nadie (B-1793, D-1090; la prop `direccionAjena` de `Base.astro`, que además recorta el `Referer` al origen)); `src/lib/medicionSitio.ts` (el transporte: carga `gtag.js` solo con consentimiento `'aceptado'`, `medirSitio`); `src/components/sitio/AvisoDeCookies.astro` (el banner y el consentimiento, guardado en `localStorage`, nunca en Firestore). **Deriva de dos salidas y no del documento**: `via` viene de la salida 6 (`AccionDeInscripcion`, `detallePublico.ts`), y `eje`/`slug` —y, con B-601, también la clave del panel del tríptico— de la salida 1: los dos primeros de `filtros.valores` (`listadoPublico.ts`) y el tercero de `ClaveDePanel` (`ahoraPublico.ts`, el 7º productor de esa salida), así que solo puede sacar lo que esas dos ya decidieron publicar. **Con una precisión que B-798 obligó a escribir, porque la frase de arriba sola ya no describe el código:** desde ese cambio `eje` es un enum cerrado de **diez** valores y cuatro de ellos —«busqueda», «cuando», «abierta» y «cursada», que son **valores** y no funciones— dicen que un filtro que **no** es de taxonomía explicó el cero, nunca su valor; el `slug` lo arma `crudosDeFiltroSinResultados` (`analyticsSitio.ts`) **del mapa de los rieles y de ningún otro lado**, y un eje que no es de taxonomía ni lo consulta. Esa función es hoy la productora de esta celda y por eso está nombrada acá: la garantía **no** es el saneador —`lista-slugs` verifica la *forma* de un slug, y una búsqueda de una palabra en minúscula la tiene— sino de dónde sale el valor. **Y el productor no es solo nuestro código**: una vez que `gtag.js` carga, GA4 manda por su cuenta lo que su «Enhanced Measurement» trae activado — ver la advertencia de abajo, que es la que hace que esta fila no alcance sola. **Nombres exactos del índice:** `src/lib/analyticsSitio.ts` — `construirEventoSitio`, `leerConsentimiento`, `guardarConsentimiento`, `debeCargarGA`, `debeMostrarBanner`, `debeMedirSitio`; `src/lib/medicionSitio.ts` — `cargarGtag`, `aceptar`, `rechazar`. | `tests/analyticsSitio.test.ts`, `tests/detallePublico.test.ts`, `tests/detalle-visual.test.ts`, `tests/campanas.test.ts` (D-1272: `CAMPANAS`, `campanaDe`, `consultaDeCampana`, `conCampana`) |
| 13 | La página **`/suscribirse`** (B-230) — el `.ics` público del calendario, el mail de contacto y, desde **B-847**, el **alta al correo semanal**: la primera vez que el sitio público le manda a un tercero **un dato de una persona** | `src/lib/enlaces.ts` (`CALENDARIO_ID`, `CONTACTO`, `LISTA_DE_CORREO` y sus constructores —`urlDelIcs`, `urlDeAltaAlBoletin`, `campoTrampaDelBoletin`—: es el **único** lugar donde se escribe un destino externo del sitio), `src/lib/boletinDelSitio.ts` (las cinco promesas del correo y el texto del formulario; `formularioDelBoletin` decide si la sección existe, `tratoEnOrden` es lo que se muestra y `textoDelBoletin` el corpus del barrido de tono), `src/components/sitio/SuscribirseBoletin.astro` (el `<form method="post">`, **sin un solo script de tercero** — D-254) y `src/pages/suscribirse.astro`, que arma el texto. **No proyecta ningún documento**: no hay campo del modelo que se pueda colar por un spread, y por eso esta fila y las seis de abajo se numeran **por la promesa, no por la proyección** — ver el párrafo de la clase. **El **alta** no abre una fila propia** —es una decisión, ver «El alta al correo no es una salida nueva» más abajo—, pero **el correo que se manda es la salida 29** (B-1230) | `tests/suscribirse.test.ts`, `tests/boletin-del-sitio.test.ts`, `tests/promesas-sobre-datos.test.ts`, `tests/terceros-antes-del-consentimiento.test.ts` |
| 14 | La **ayuda** `/ayuda` (B-232) — veintiuna preguntas escritas a mano, en HTML indexado | `src/lib/ayudaDelSitio.ts`. Texto libre que **afirma cosas sobre tratamiento de datos** («no te pedimos ni guardamos datos para anotarte»), y ése es el riesgo propio de esta clase: una afirmación así puede **nacer falsa** | `tests/ayuda-del-sitio.test.ts`, `tests/promesas-sobre-datos.test.ts` |
| 15 | El **contacto** `/contacto` (B-232) — la casilla del proyecto y qué pasa después de escribir | `src/lib/contactoDelSitio.ts` y `src/lib/enlaces.ts` (`CONTACTO`). Afirma «no usamos tu dirección para nada más que responderte», que es una promesa **acotada a la casilla** y verificable: nada del repo guarda esa dirección. El JSON-LD `Organization` lo emite `src/pages/contacto.astro`; un `sameAs` nuevo tiene que ser un perfil propio, nunca una página del sitio (D-925). | `tests/contacto-del-sitio.test.ts`, `tests/promesas-sobre-datos.test.ts` |
| 16 | El **`/404`** (B-310) — la única página del sitio con `noindex` | `src/lib/noEncontrado.ts`. Lleva el buscador, la tira de hubs —la misma de la home, ya recortada— y el enlace al archivo. Las secciones de la Guía que sugiere las recorta `grupoDeLaGuia` con la cuenta de `src/lib/contenidoDeLaGuia.ts` — `fichasPorDirectorio` (lo mismo que pinta cada `/guia/<x>/`): un directorio vacío no se ofrece desde una página de error. **No entra al `sitemap.xml`** y está en la lista de excepciones de ese test con su motivo | `tests/no-encontrado.test.ts`, `tests/sitemap.test.ts` |
| 17 | La página de **apoyo** `/apoyar` (B-780) — y la primera arista propia de esta clase: un destino de cobro | `src/lib/apoyoDelSitio.ts` y `src/lib/enlaces.ts` (`CAFECITO`, `urlDeCafecito()`: el **único** lugar donde ese destino se escribe). Es la página donde la promesa ya nació falsa una vez —decía «no se guarda quién entró» con el banner de GA4 en la misma pantalla— y de ahí salió el barrido de la salida 12 cruzado con esta clase | `tests/apoyo-del-sitio.test.ts`, `tests/promesas-sobre-datos.test.ts`, `tests/terceros-antes-del-consentimiento.test.ts` |
| 18 | La página **comercial** `/anunciar` (B-770) — ofrece espacio y la única acción es un mail | `src/lib/comercialDelSitio.ts` y `src/lib/enlaces.ts` (`CONTACTO`). **No inventa un número de audiencia** y el test lo prohíbe en los textos escritos a mano. **Desde B-771 (roadmap 3.3) dice uno, y sale de un dato**: «Cuánta gente lo ve», armado por `bloqueDeAudiencia` con la audiencia del último mes cerrado (`sistema/audiencia-del-mes`, que escribe la analítica diaria). Son dos agregados del mes —personas y páginas vistas—, sin dimensiones (`pedidoDelMes`), que el build proyecta (`audienciaProyectada` en `contenidoDelSitio.ts`: mes, personas y vistas, validados). Sin dato no hay bloque. El pedido **excluye el panel** (`dimensionFilter` sobre `/admin`, el mismo del ranking), que mide sin consentimiento: sin eso la frase «contamos solo a quienes aceptan la medición» sería falsa (lo cobró el `auditor-privacidad`). Dice «al menos N visitantes»: GA4 cuenta navegadores, y lo que el consentimiento deja afuera pesa más que el doble conteo. Y su texto está redactado **evitando** afirmar ajustes de consola que este repo no controla (B-773) | `tests/comercial-del-sitio.test.ts`, `tests/promesas-sobre-datos.test.ts`, `tests/audiencia-del-mes.test.ts` |
| 19 | La página **`/mis-favoritos`** (B-848) — lo que cada persona guardó, y **la única página del sitio que no se indexa por lo que es y no por lo que le falta** | `src/lib/guardadosDelSitio.ts` (puro: la forma de lo guardado, `esRutaGuardable`/`esSlugGuardable`, y el acceso al almacén por puerto), `src/lib/guardadoDelNavegador.ts` (el `try`/`catch` alrededor de `window.localStorage`) y `src/components/publico/MisGuardados.tsx`, que resuelve contra el `events.json` — o sea que **deriva de la salida 1** y solo puede sacar campos que aquélla ya publicó. **No proyecta ningún documento y no manda nada a ninguna parte**: no hay fetch a un tercero, no hay Firestore, no hay analítica. Se numera **por la promesa** —«vive en este navegador y en ningún lado del servidor», el criterio con el que se numeraron las filas 13 a 18— y porque tiene un riesgo que ninguna otra tiene: **lo guardado se lee del `localStorage` y termina en un `href`**, así que la validación al leer es parte de esta salida y no un detalle del módulo. El botón que escribe vive en la salida 6 (un `<script>` de la página de detalle, el cuarto y último) y el que guarda una búsqueda, en la mitad HTML de la 1 (`GuardarBusqueda.tsx`). La búsqueda la guarda `src/components/publico/GuardarBusqueda.tsx`. | `tests/guardados-del-sitio.test.ts`, `tests/sitemap.test.ts`, `tests/promesas-sobre-datos.test.ts`, `tests/clases-de-bug.test.ts` |
| 20 | El **directorio de librerías** `/librerias.json` + `/guia/librerias` (B-901) — el JSON que baja el listado y el HTML indexado de la sección. **La primera salida pública del proyecto que proyecta un documento que NO es una actividad** | `src/lib/libreriaPublica.ts` — `libreriaPublica` (la whitelist: quince campos enumerados a mano, sin un solo spread — **`provincia` entró con B-967**, y con ella la cascada geográfica que las actividades ya tenían), `construirIndiceDeLibrerias` (el índice, con el recorte por uso de los **tres ejes de la cascada** desde B-970 —provincia, barrio y ciudad— en vez de solo el barrio) y `descripcionDelDirectorio` (la `meta description`); `src/lib/contenidoDelSitio.ts` — `libreriasPublicadas` (el `where('estado','==','publicado')` de B-903 **y** el `.select()` de D-159, que es lo que impide que el contacto interno entre siquiera a la memoria del build); `src/lib/contenidoDeLaGuia.ts` — `indiceDeDirectorio` y `vistaDeDirectorio` (el view-model, D-140), con el id `'librerias'`; `src/pages/[directorio].json.ts` solo serializa (una página para los cinco desde B-2241), y `src/components/publico/FichaDeLibreriaFila.tsx` y `BuscadorDeLibrerias.tsx` (sobre `BuscadorDeDirectorio.tsx`, B-2241) solo acomodan lo que el view-model decidió. **El JSON es propio y no viaja en `events.json`** (§ 4 del PRD 2): aquél lo baja toda persona que abre la agenda. **Lo que esta fila tiene y ninguna otra:** el documento lleva adentro el **segundo dato personal de un tercero** del proyecto (`contactoDeQuienCargo`, después del `contacto` de una propuesta) conviviendo con **cuatro contactos que sí son públicos** —`instagram`, `whatsapp`, `web`, `mail`, que son el punto de la ficha—, que es exactamente la condición donde un spread filtra un campo. `src/components/publico/BuscadorDeLibrerias.tsx` solo acomoda. | `tests/libreria-publica.test.ts` (el barrido de centinelas, con el control negativo codificado de B-212 y su fixture `tests/fixtures/centinelas-libreria.ts`), `tests/librerias.test.ts`, `scripts/build-contra-emulador.mjs` (paso 8i, contra el `dist/` de verdad) |
| 21 | La **ficha de una librería** `/guia/librerias/{slug}` y su **JSON-LD** (B-901) — HTML indexado, cero JavaScript, con `BookStore` + `BreadcrumbList` | `src/lib/libreriaPublica.ts` — `fichaDeLibreria` (el view-model, que proyecta **desde la salida 20 y no desde el documento**, así que solo puede sacar), `datosEstructuradosDeLibreria` (el `BookStore`, **sin `openingHours`**: desde B-982 el horario **sí se pide**, pero como texto libre, y un texto libre no valida contra el formato fijo de `schema.org` — emitirlo mal formado haría que Google muestre un horario equivocado, que es peor que no mostrar ninguno), `migasDeLibreria`, `coleccionDeLibrerias` y `descripcionDeLibreria` (la `meta description`, que vive acá y no en la plantilla por la lección de `descripcionDelMes`); `src/lib/contenidoDeLaGuia.ts` — `caminosDeDirectorio` con el id `'librerias'`. La plantilla `src/pages/guia/librerias/[slug].astro` **solo acomoda** (D-140) y monta `src/components/sitio/FichaDeGuia.astro`, que pinta las migas, la galería, los contactos con `rel="noopener"` sin `noreferrer` y los dos JSON-LD con el escape de `<`: recibe la ficha con los cuatro `href` ya saneados —`urlSegura`, `handleInstagram`— y no concatena un solo texto ajeno adentro de un atributo. **El `sameAs` lleva Instagram y web y no el WhatsApp ni el mail**: son canales de contacto, no perfiles, y en el marcado quedan cosechables sin que nadie abra la página. `urlSegura` y `handleInstagram` se definen en `src/lib/enlaceSeguro.ts`. | `tests/libreria-publica.test.ts` (tres listas de permitidos separadas: la proyección, la ficha y el marcado), `scripts/build-contra-emulador.mjs` (paso 8i) |
| 22 | El **directorio de suscripciones literarias** `/suscripciones.json` + `/guia/suscripciones` (B-832) — el JSON que baja el listado y el HTML indexado de la sección | `src/lib/suscripcionPublica.ts` — `suscripcionPublica` (la whitelist: diecinueve campos enumerados a mano, sin un solo spread), `fraseDePrecio` y `TEXTO_POR_PERIODO` (el formato del valor) y **`src/lib/datoConFecha.ts` — `fraseConFecha`**, que es quien **termina de armar la frase**: el separador, el literal «cargado el», la fecha, y la garantía que sostiene DEC-12 —sin fecha usable no sale el dato— son de ahí. Lo pidió el `auditor-privacidad`: nombrar solo el formateador dejaba al productor real fuera de la fila, que es la lección de la salida 5 un nivel más abajo, `construirIndiceDeSuscripciones` (el índice, con el recorte de cada eje por uso) y `descripcionDelDirectorioDeSuscripciones` (la `meta description`); `src/lib/contenidoDelSitio.ts` — `suscripcionesPublicadas` (el `where('estado','==','publicado')` **y** el `.select()` de D-159); `src/lib/contenidoDeLaGuia.ts` — `indiceDeDirectorio` y `vistaDeDirectorio` (el view-model, D-140), con el id `'suscripciones'`; `src/pages/[directorio].json.ts` solo serializa (una página para los cinco desde B-2241), y `src/components/publico/FichaDeSuscripcionFila.tsx` y `BuscadorDeSuscripciones.tsx` solo acomodan. **El JSON es propio y no viaja en `events.json`** (§ 5 del PRD 3). **Lo que esta fila tiene y ninguna otra:** publica un **dato que envejece** —el precio— y lo publica como **una frase** («$18.000 por mes · cargado el 24 de septiembre de 2026»), nunca como número. Eso es DEC-12 y no una preferencia de formato: sin número no hay nada que filtrar, ordenar ni meter en un `Offer`, y no existe la pantalla que muestre el monto sin su fecha. El documento además mezcla el `contactoDeQuienCargo` con **cuatro** destinos públicos, uno de ellos un link de cobro de un tercero. Si aparece un campo `precioMonto`, `precioCargadoEn` o cualquier par que separe el valor de su fecha, **eso es el hallazgo**. | `tests/suscripcion-publica.test.ts` (el barrido de centinelas, con el control negativo codificado de B-212 y su fixture `tests/fixtures/centinelas-suscripcion.ts`), `tests/suscripciones.test.ts`, `scripts/build-contra-emulador.mjs` (paso 8j, contra el `dist/` de verdad — incluido el barrido que exige que el monto nunca aparezca sin «cargado el» al lado) |
| 23 | La **ficha de una suscripción** `/guia/suscripciones/{slug}` y su **JSON-LD** (B-832) — HTML indexado, cero JavaScript, con `Product` + `Offer` + `BreadcrumbList` | `src/lib/suscripcionPublica.ts` — `fichaDeSuscripcion` (el view-model, que proyecta **desde la salida 22 y no desde el documento**, así que solo puede sacar; resuelve las etiquetas de los seis vocabularios y arma la **acción**, que nombra a quién le estás comprando — criterio 9 del PRD), `datosEstructuradosDeSuscripcion`, `migasDeSuscripcion`, `coleccionDeSuscripciones` y `descripcionDeSuscripcion` (la `meta description`, que vive acá y no en la plantilla por la lección de `descripcionDelMes`); `src/lib/contenidoDeLaGuia.ts` — `caminosDeDirectorio` con el id `'suscripciones'`. La plantilla `src/pages/guia/suscripciones/[slug].astro` **solo acomoda** (D-140) y monta `src/components/sitio/FichaDeGuia.astro`, que pinta las migas, la galería, los contactos con `rel="noopener"` sin `noreferrer` y los dos JSON-LD con el escape de `<`; **la acción** —el `linkDeSuscripcion`, el único con `noreferrer`— **queda en la plantilla de la entidad** y no en el esqueleto compartido. **Tres decisiones propias de esta fila:** (a) el JSON-LD es `Product` y **no** `BookStore` —ese tipo es un `LocalBusiness` y exige `address`, y una suscripción no tiene lugar: declararla así inventaría un local que no existe—; (b) **el precio NO va al `Offer`**, que es la excepción deliberada del § 5 del PRD: Google lo **muestra** en el resultado de búsqueda, y uno de tres meses se publica equivocado en el lugar de más visibilidad y con la credibilidad de un dato estructurado; (c) el `linkDeSuscripcion` sale con `rel="noopener noreferrer"` — y el `noreferrer` es **de este link y de ninguno más**: B-786 decidió a propósito que el de Cafecito no lo lleve. `datosEstructuradosDeSuscripcion` va **sin `price`** a propósito. | `tests/suscripcion-publica.test.ts` (tres listas de permitidos separadas: la proyección, la ficha y el marcado), `scripts/build-contra-emulador.mjs` (paso 8j) |
| 24 | El **directorio de lugares para eventos** `/lugares.json` + `/guia/lugares` (B-833) — el JSON que baja el listado y el HTML indexado de la sección. **La primera salida del proyecto en la que un campo sale o no sale según otro campo del mismo documento** | `src/lib/lugarPublico.ts` — `lugarPublico` (la whitelist: diecinueve campos enumerados a mano, sin un solo spread — **`donde` ganó `provincia` con B-967**, adentro del mismo sub-objeto, así que el conteo del nivel superior no se movió), **`dondeQueSale`** (el par flag + dato: decide si salen `direccion` y `geo`, y es UNA función para los dos porque unas coordenadas son la dirección con otro formato), `fraseDePrecioDeLugar` + `TEXTO_POR_UNIDAD` y **`src/lib/datoConFecha.ts` — `fraseConFecha`**, que termina de armar la frase del precio y es donde vive la garantía de B-837, `claseDeCosto` + `CLASE_DE_COSTO` (el filtro de costo son tres clases y no un rango de precios, § 5 del PRD 4), `RANGOS_DE_CAPACIDAD`, `construirIndiceDeLugares` y `descripcionDelDirectorioDeLugares`; `src/lib/contenidoDelSitio.ts` — `lugaresPublicados` (el `where('estado','==','publicado')` **y** el `.select()` de D-159 — y acá la lista del `.select()` **no** son las claves de la proyección: `donde` son cinco campos del documento y `costo` es derivado, así que la correspondencia está declarada y comparada en `tests/lugares.test.ts`); `src/lib/contenidoDeLaGuia.ts` — `indiceDeDirectorio` y `vistaDeDirectorio`, con el id `'lugares'`. `src/pages/[directorio].json.ts` solo serializa (una página para los cinco desde B-2241); `FichaDeLugarFila.tsx` y `BuscadorDeLugares.tsx` solo acomodan. **Lo que esta fila tiene y ninguna otra:** puede publicar **la dirección de la casa de una persona**, cargada por alguien que puede no vivir ahí (§ 6 del PRD 4). Lo que lo impide es `direccionPublica`, y las cuatro capas están dichas: el default del **panel** lo decide el tipo de lugar (`TIPOS_SIN_DIRECCION_PUBLICA`) y el formulario apaga la casilla solo —avisando, no bloqueando: un admin con permiso tiene que poder—, `firestore.rules` no deja que el **camino público** la prenda **con ningún tipo** (la cláusula mira el origen y no el tipo, porque el vocabulario es abierto y una lista sería una lista negra), y la proyección falla **cerrada** (`!== true`: ausente quiere decir no publicar). **Y una consecuencia que se ve venir tarde: el `searchText` se DERIVA acá, no se copia del documento** —ese campo se publica y lo escribe el cliente, así que copiarlo sería la puerta por la que la dirección sale esquivando el flag, y quedaría publicada después de apagarlo porque el índice se deriva al escribir—. Si ves `l.searchText` copiado, o la dirección adentro del índice de búsqueda, **eso es el hallazgo** | `tests/lugar-publico.test.ts` (el barrido de centinelas **corrido dos veces**, con el flag prendido y apagado, y el control negativo codificado de B-212 en las dos; fixture `tests/fixtures/centinelas-lugar.ts`), `tests/lugares.test.ts`, `tests/lugares.integracion.test.ts`, `scripts/build-contra-emulador.mjs` (paso 8k, con una casa publicada en el `dist/` cuya dirección no puede aparecer en ningún archivo) |
| 25 | La **ficha de un lugar** `/guia/lugares/{slug}` y su **JSON-LD** (B-833) — HTML indexado, cero JavaScript, con `Place` + `BreadcrumbList` | `src/lib/lugarPublico.ts` — `fichaDeLugar` (el view-model, que proyecta **desde la salida 24 y no desde el documento**, así que solo puede sacar; la plantilla no recibe la dirección de una casa ni queriendo), `datosEstructuradosDeLugar`, `migasDeLugar`, `coleccionDeLugares` y `descripcionDeLugar` (la `meta description`, en el módulo puro por la lección de `descripcionDelMes`); `src/lib/contenidoDeLaGuia.ts` — `caminosDeDirectorio` con el id `'lugares'`. La plantilla `src/pages/guia/lugares/[slug].astro` **solo acomoda** (D-140) y monta `src/components/sitio/FichaDeGuia.astro`, que pinta las migas, la galería, los contactos con `rel="noopener"` sin `noreferrer` y los dos JSON-LD con el escape de `<`. **Tres decisiones propias de esta fila:** (a) el JSON-LD es `Place` y **no** un `LocalBusiness`/`BookStore` —ese tipo exige `address`, y la mitad del directorio es una casa cuya dirección no se publica: un `LocalBusiness` sin `address` es un local que no existe— ni un `EventVenue`, que afirmaría que el lugar **es** un salón de eventos cuando un café que presta la mesa del fondo no lo es (el contra del § 9); (b) **`address` y `geo` salen SOLO si la dirección salió**, que es el criterio 5 del PRD y el camino que más fácil se filtra —«nadie lee el JSON-LD al revisar una ficha»—: la ausencia es total, ni siquiera un `address` con la localidad sola; (c) **sin `priceRange` y sin el precio en ninguna forma** — § 7 del PRD: «la condición no es un rango de precios», y un número que envejece publicado como dato estructurado es información equivocada donde más se ve. La `meta description` tampoco lleva la dirección, ni cuando el flag está prendido | `tests/lugar-publico.test.ts` (tres listas de permitidos separadas —la proyección, la ficha y el marcado—, cada una corrida con el flag prendido y apagado), `scripts/build-contra-emulador.mjs` (paso 8k) |
| 26 | El **directorio de bibliotecas** `/bibliotecas.json` + `/guia/bibliotecas` (B-960) — el JSON que baja el listado y el HTML indexado de la sección. **La cuarta salida que proyecta un documento que no es una actividad, y la primera que publica un dato con fecha SIN que ese dato sea un precio comparable** | `src/lib/bibliotecaPublica.ts` — `bibliotecaPublica` (la whitelist: dieciocho campos enumerados a mano, sin un solo spread), **`costoDeAsociarse`** + `src/lib/datoConFecha.ts` — `fraseConFecha`, que es donde vive la garantía de B-837: el costo sale como **frase con su fecha pegada** y nunca como número, así que no hay nada con lo que filtrar ni ordenar (regla 2, D-570); `searchTextDeBiblioteca` (derivado de los valores **ya proyectados**, no copiado del documento — esta colección nace con la versión que las otras tres tuvieron que corregir), `construirIndiceDeBibliotecas` (el índice, con el recorte por uso de los **cuatro ejes**: los tres de la cascada más `tipo-biblioteca`) y `descripcionDelDirectorio`; `src/lib/contenidoDelSitio.ts` — `bibliotecasPublicadas` (el `where('estado','==','publicado')` **y** el `.select()` de D-159, que acá **no pide `searchText`** justamente porque se deriva); `src/lib/contenidoDeLaGuia.ts` — `indiceDeDirectorio` y `vistaDeDirectorio` (el view-model, D-140), con el id `'bibliotecas'`. `src/pages/[directorio].json.ts` solo serializa (una página para los cinco desde B-2241); `FichaDeBibliotecaFila.tsx` y `BuscadorDeBibliotecas.tsx` solo acomodan. **Lo que esta fila tiene y ninguna otra:** el costo de asociarse es un `DatoConFecha<string>` —texto y no un entero, porque el carnet casi nunca es un número solo— y la proyección lo **descarta** cuando `asociarse.haceFalta` es `false`, aunque el documento lo traiga: la regla lo prohíbe, pero un script puede escribirlo, y publicar «no hace falta asociarse · $3.000 por año» sería publicar una contradicción. El documento lleva además el `contactoDeQuienCargo` conviviendo con los cuatro contactos públicos, igual que las otras tres | `tests/biblioteca-publica.test.ts` (el barrido de centinelas, con el control negativo codificado de B-212 y su fixture `tests/fixtures/centinelas-biblioteca.ts`), `tests/bibliotecas.test.ts`, `tests/bibliotecas.test.ts`, `tests/bibliotecas.integracion.test.ts` (**37 casos, verdes contra el emulador**) |
| 27 | La **ficha de una biblioteca** `/guia/bibliotecas/{slug}` y su **JSON-LD** (B-960) — HTML indexado, cero JavaScript, con `Library` + `BreadcrumbList` | `src/lib/bibliotecaPublica.ts` — `fichaDeBiblioteca` (el view-model, que proyecta **desde la salida 26 y no desde el documento**, así que solo puede sacar), `datosEstructuradosDeBiblioteca` (el `Library`, **sin `openingHours`** —los dos horarios son texto libre, B-982— y **sin `Offer` ni `priceRange`**: un precio comparable en la salida que más lo amplifica deshace D-570), `migasDeBiblioteca`, `coleccionDeBibliotecas` y `descripcionDeBiblioteca` (la `meta description`, en el módulo puro por la lección de `descripcionDelMes`); `src/lib/contenidoDeLaGuia.ts` — `caminosDeDirectorio` con el id `'bibliotecas'`. La plantilla `src/pages/guia/bibliotecas/[slug].astro` **solo acomoda** (D-140) y monta `src/components/sitio/FichaDeGuia.astro`, que pinta las migas, la galería, los contactos con `rel="noopener"` sin `noreferrer` y los dos JSON-LD con el escape de `<`: recibe los `href` ya saneados y **el costo ya como frase**, así que no puede imprimir el monto sin su fecha ni queriendo. **El `sameAs` lleva Instagram, web y el catálogo** —las tres son la misma entidad en otro dominio— y **no** el WhatsApp ni el mail, que son canales de contacto y en el marcado quedan cosechables sin que nadie abra la página | `tests/biblioteca-publica.test.ts` (tres listas de permitidos separadas: la proyección, la ficha y el marcado) |
| 28 | El **formulario público de bibliotecas** `/guia/bibliotecas/sumar` (B-960) — HTML indexado, con una island que **escribe**. La quinta página pública que puede alcanzar Firebase | `src/components/publico/SumarBiblioteca.tsx` (los campos y nada más) y `src/lib/enviar-ficha.ts` — `enviarBiblioteca`, cargado con `import()` en el **submit** y nunca desde el árbol estático: es lo que hace que reCAPTCHA Enterprise entre cuando alguien **decide mandar** algo y no cuando mira la página. La página lee los cuatro vocabularios **en el build** (`opcionesPublicas`, solo las aprobadas) y los pasa como prop, por el mismo motivo. **No publica nada**: es una salida pública por el HTML que indexa, no por proyectar un documento | `tests/panel-fuera-del-sitio.test.ts` (la lista `PAGINAS_QUE_ESCRIBEN`, que pasó de cuatro a cinco) |
| 29 | El **correo semanal** (B-1230) — sus links llevan desde el roadmap 3.8 la cola `?utm_source=correo&utm_medium=semanal` (`conCampana`, `analyticsSitio.ts`, constante, D-1272) — y desde el roadmap 4.1 su `Boletin` alimenta también el **posteo de la semana** de la salida 5 (`posteoDeLaSemana`), que por eso se barre acá con los cuerpos del correo — el borrador que se pega en Mailchimp y llega a la casilla de quien se anotó en la salida 13. **La décima que deriva de otra salida y no del documento** (la 1, igual que la 8, la 10 y la 11; la 7 deriva de la 6, y las cuatro fichas de la Guía de sus directorios) y **la primera que no se publica: se manda**, así que es la única que no se puede corregir con un rebuild — la clase de la 5, el texto para redes, con más alcance | `src/lib/boletinSemanal.ts` — `boletinSemanal` (qué encuentros entran y cómo se agrupan), `textoPlanoDelBoletin` y `htmlDelBoletin` (los dos cuerpos que se copian; el segundo escapa todo lo que viene de una actividad —el título **y** la línea de metadatos, que lleva el nombre de sede y las etiquetas tipeadas con «Otro»—, y los dos cierran con `AVISO_DE_CAMBIOS`: lo anunciado puede cambiar y este correo no se entera). **Su entrada es el `events.json` ya publicado y no el documento** (**D-801**): el link de la reunión, la dirección, las notas de difusión y los uids no están en la mano de este módulo, así que no hay nada que excluir. Arma cada fila con los **mismos** productores que el tríptico de la salida 1 en vez de derivarlos otra vez (D-20): un correo con la hora corrida tres horas es la trampa 1 en su versión más cara. **Y cuatro productores de texto más, los cuatro compartidos con la salida 1 y ninguno exclusivo de acá —un cambio que toque solo uno de ellos tiene que despertar esta auditoría (es la clase de B-1161 y B-1182):** `src/lib/tarjetaPublica.ts` — `lugarDeTarjeta`, `arancelDeTarjeta`; `src/lib/listadoPublico.ts` — `etiquetaDe`; `src/lib/fechasPublicas.ts` — **`fechaLargaDeDia`**, que nació con este cambio y **existe solo para el correo** (una línea que decide el encabezado de cada día de algo ya mandado), más `hora`; y `src/lib/rutasPublicas.ts` — `urlDeDetalle`/`urlAbsoluta`. **`metadatosDe` está exportada y la vista previa del panel la usa**: esa pantalla existe para revisar la fila antes de mandarla, así que tiene que imprimir exactamente la que sale — la tuvo copiada y lo encontró el `auditor-privacidad`. `src/components/admin/BoletinPanel.tsx` **solo acomoda** (D-140): es del panel, no del sitio, y no decide qué sale | `tests/boletin-semanal.test.ts`, `tests/barrido-de-salidas-publicas.test.ts` (el barrido del correo semanal, con su control negativo) |
| 30 | La **Guía** `/guia` (B-835, numerada por B-897) — el índice de los directorios, HTML indexado y enlazado desde la barra. **No proyecta ningún documento**: está numerada **por la promesa y no por la proyección**, el criterio de las 13 a 18 — texto escrito a mano en una página que Google indexa, que presenta tres directorios cargados con datos de terceros | `src/pages/guia/index.astro` (las tres frases de la página, escritas en la plantilla) y `src/lib/directorios.ts` — `DIRECTORIOS`, la tabla de secciones con su flag de disponible. **El día que la página tenga párrafos de verdad, el lugar es un `guiaDelSitio.ts`** (lo dice el propio docblock de la página), y esta fila cambia de productor en el mismo cambio. `/proponer` es el precedente de **no** numerar, y no aplica: aquélla está fuera del sitemap y del chrome | `tests/directorios.test.ts` (el flag de disponible cruzado contra las páginas en disco), `tests/promesas-sobre-datos.test.ts` (recorre todas las páginas) |
| 31 | El **índice de efemérides** `/efemerides.json` y el **renglón de la home** que lo lee (B-959) — el JSON lo baja toda persona que abre la home, y el renglón lo pinta el navegador con la efeméride de hoy en Buenos Aires. **La primera salida cuyo contenido visible elige el cliente y no el build**: el build publica todas y el navegador decide cuál se ve, así que lo que hay que mirar es el índice entero, no el renglón | `src/lib/efemeridePublica.ts` — `efemeridePublica` (la whitelist: siete campos enumerados a mano, sin spread; devuelve `null` en vez de tirar ante un día imposible o un slug raro), `construirIndiceDeEfemerides` y `entradaDeEfemeride` (el índice: **cinco** campos —slug, título, día, mes y año—, **sin la descripción ni la fuente**, que no usa el renglón), `entradasDelIndice` (valida lo que bajó el navegador), `renglonDeHoy` y `efemeridesDeHoy` (eligen con `claveDeDia`, en la zona del proyecto); `src/lib/contenidoDelSitio.ts` — `efemeridesPublicadas` (el `where('estado','==','publicado')` **y** el `.select()` de D-159: los uids de `createdBy`/`updatedBy` no entran ni a la memoria del runner) e `indiceDeEfemerides`. `src/pages/efemerides.json.ts` solo serializa; `src/components/sitio/EfemerideDeHoy.astro` solo pinta, con `textContent` y nunca con `innerHTML` | `tests/efemeride-publica.test.ts` (el barrido de centinelas con su control negativo y su fixture `tests/fixtures/centinelas-efemeride.ts`; listas de permitidos separadas para la proyección, el índice y el renglón), `tests/efemerides.test.ts`, `tests/efemerides.integracion.test.ts` y el **paso 8n** de `scripts/build-contra-emulador.mjs` (sobre el `dist/` de verdad: el borrador en ningún archivo, los uids en ninguno) |
| 32 | La sección **`/efemerides`** y la **página de cada efeméride** `/efemerides/{slug}` con sus migas (B-959) — HTML indexado, cero JavaScript propio. El listado va agrupado por mes y, vacío, sale con `noindex` y fuera del sitemap | `src/lib/efemeridePublica.ts` — `efemeridesPorMes`, `fechaDeEfemeride` (día y mes sin `Intl`: no hay instante que formatear), `descripcionDeEfemeride` y `descripcionDeLasEfemerides` (las `meta description`, en el módulo puro), `migasDeEfemeride` y `vecinasDelMes`; `src/lib/contenidoDelSitio.ts` — `efemeridesDelSitio` y `caminosDeEfemeride`. Las plantillas `src/pages/efemerides/index.astro` y `src/pages/efemerides/[slug].astro` **solo acomodan** (D-140): reciben `EfemeridePublica`, nunca el documento. **El link de la fuente** es el único `href` que sale de un dato tipeado: lo sanea `urlSegura` en la proyección y la regla exige `http(s)` en el dato | `tests/efemeride-publica.test.ts`, `tests/sitemap.test.ts` (el listado entra solo con alguna publicada) |
| 33 | **«Agendar este encuentro» y «Compartir por WhatsApp»** en la página de detalle (roadmap 1.1): el **`.ics` de un solo evento** que genera el build por cada encuentro que todavía puede pasar (`/actividad/{slug}/{encuentro}.ics`), el **link a la plantilla de Google Calendar** y el **`wa.me`** con el título y la dirección. Cero JavaScript: son links. **No lleva la descripción ni el link de la reunión**: el título es `tituloDeEvento` (el del calendario público), el lugar es `construirUbicacion` sobre la sede proyectada, y la descripción es solo el link a la página. La del calendario no se reusa a propósito: se arma desde el documento crudo, donde `online.url` permite sacar el link de reunión pegado en el texto, y acá no está | `src/lib/agendarEncuentro.ts` (`linkDeGoogleCalendar`, `icsDeEvento`, `linkParaCompartirPorWhatsApp`); `src/lib/detallePublico.ts` (`agendar` de cada encuentro, `agendarProximo`, `compartirPorWhatsApp` — qué encuentros se agendan: ni el cancelado, ni el que pasó, ni los de una actividad cancelada); `src/pages/actividad/[slug]/[encuentro].ics.ts` (el endpoint, que solo lee el `DetallePublico`). El gate barre los `.ics` con su propia canasta (`CENTINELA_DEL_ICS`: dirección y tema) | `tests/agendar-encuentro.test.ts` y el paso 11 del gate (`scripts/build-contra-emulador.mjs`) |
| 34 | El **directorio de emprendimientos** `/emprendimientos.json` + `/guia/emprendimientos` (B-2229) — el JSON que baja el listado y el HTML indexado de la sección | `src/lib/emprendimientoPublico.ts` — `emprendimientoPublico` (la whitelist, sin un solo spread), `searchTextDeEmprendimiento` (derivado de los valores ya proyectados), `construirIndiceDeEmprendimientos` (los tres ejes de la cascada más `rubro-emprendimiento`) y `datosEstructuradosDeEmprendimiento`; `src/lib/contenidoDelSitio.ts` — `emprendimientosPublicados` (el `where('estado','==','publicado')` **y** el `.select()` de D-159). **Lo que esta fila tiene y ninguna otra:** el local es opcional, y sin `direccion` la proyección **descarta** `horarios` y `geo` aunque el documento los traiga — la regla los prohíbe, pero la proyección no confía en la regla. Un emprendimiento suele ser una persona: el WhatsApp público lleva el cartel «este número se publica en el sitio», y el `contactoDeQuienCargo` interno convive con los cuatro contactos públicos, igual que en los otros cuatro. **Y es el único directorio que recibe una imagen desde afuera** (el logo, 2026-11-30): va en `logoPropuesto`, un `storagePath` de `propuestas/` acotado por `logoPropuestoValido()` y subido por la callable con App Check, y la proyección no lo lleva — sale recién cuando el admin lo pasa a la galería | `tests/emprendimiento-publico.test.ts` (el barrido de centinelas con su fixture `tests/fixtures/centinelas-emprendimiento.ts`, y el caso «sin local»), `tests/emprendimientos.test.ts`, `tests/emprendimientos.integracion.test.ts` (verde contra el emulador) |
| 35 | El **mapa «Leer cerca»** `/leer-cerca` (B-2232) — el HTML de la lista y los puntos que la island pinta sobre OpenStreetMap | `src/lib/mapaPublico.ts` — `puntosDelMapa` arma cada punto **desde las proyecciones públicas** (`LibreriaPublica`, `BibliotecaPublica`, `LugarPublico`, `EmprendimientoPublico`, `FeriaPublica` —B-2230—, `ActividadPublica`), nunca desde un documento: nombre, ruta, dirección, zona y `geo`. **Lo que esta fila tiene y ninguna otra:** junta en un solo lugar las direcciones y coordenadas de todas las secciones, y le agrega la sede y el punto de las actividades presenciales, que `events.json` no lleva (sí el HTML del detalle). Un lugar que es una casa llega con `direccion` y `geo` en blanco desde `dondeQueSale`, así que sale solo por su barrio; un emprendimiento sin local no entra. La island (`src/components/publico/MapaLeerCerca.tsx`) escapa el texto del popup de Leaflet y pide los tiles a `tile.openstreetmap.org`, que ve la IP y la zona que mira quien visita. Al elegir un barrio o una ciudad le pregunta a `nominatim.openstreetmap.org` dónde queda (`consultaDeZona`): viaja solo el nombre de la zona, una vez por zona y visita. **Los pedidos a OpenStreetMap —los tiles al cargar, Nominatim al elegir una zona— son una excepción aceptada a D-254/D-340, solo en esta ruta: D-1293** (no son medición; si un mapa se embebe en otra página, esa se carga con botón). Sin zona (ni barrio ni ciudad) una ficha no entra —«Datos que faltan» la pide desde B-2244— | `tests/mapa-publico.test.ts` |
| 36 | **`/vidriera.json` y los banners** (B-2231, D-1279) — el JSON que baja toda página con una ranura (la home; los hubs de barrio, ciudad, tipo, `/gratis` y `/online`; las efemérides; la portada de `/guia` y `/leer-cerca` — desde el 2026-12-03 —, cada una solo si tiene con qué llenarla) y el banner que el navegador pinta: imagen, alt y link con `rel="sponsored noopener"`. **La segunda salida cuyo contenido visible elige el cliente**, como la 31: el build publica lo vigente y lo programado a 30 días, y el navegador decide cuál se ve por fecha, lugar, recorte y peso; lo que hay que mirar es el JSON entero | `src/lib/publicidad/vidrieraPublica.ts` — `bannersDeCampana` (la whitelist, sin un solo spread: id, lugares, recorte, `desde`/`hasta` en ISO, peso —deja ver la prioridad relativa entre banners, y la elección del navegador lo necesita—, alt, los links ya armados por lugar con `conUtm`, y `src`/medidas de las dos piezas, **solo del bucket del proyecto** (`esImagenDelBucket`: una imagen de otro host haría de píxel; desde B-2244 exige el host **y** el nombre del bucket —`/v0/b/<bucket>/` o `storage.googleapis.com/<bucket>/`—, porque los dos hosts de Google sirven cualquier bucket); **sin** anunciante, valor, modalidad, contraprestación, notas, nombre de la campaña, `storagePath` ni uids) y `construirVidriera`; `src/lib/contenidoDelSitio.ts` — `vidrieraDelSitio` (`where('estado','==','activa')` **y** el `.select()` de D-159 con `CAMPOS_DE_LA_VIDRIERA`: lo comercial no entra ni a la memoria del runner). En el navegador, `src/lib/publicidad/rotacion.ts` (`bannersDeLaVidriera` vuelve a validar lo bajado: un link que no es `https:` no llega al DOM) y `src/lib/publicidad/ranura.ts` (pinta con `createElement`/`setAttribute`, nunca `innerHTML`). `src/pages/vidriera.json.ts` solo serializa; `src/components/sitio/Vidriera.astro` y `src/components/publico/RanuraDeVidriera.tsx` solo prestan el lugar. **El `slug` de la campaña sale solo adentro de `utm_campaign` y es neutro (`camp-<azar>`), no derivado del nombre, que es interno.** Los programados viajan hasta 30 días antes de arrancar, y el panel lo avisa; el que se carga con más anticipación entra cuando cruza los 30 días, porque la frescura rehace el sitio en ese momento (D-1292). **El nombre del archivo es neutro a propósito** (un bloqueador tira por nombre), no para esconder: el link dice `sponsored` | `tests/publicidad-vidriera.test.ts` (centinelas de cada campo comercial con su control negativo, el reloj falso que hace vencer un banner sin rebuild, la revalidación del navegador) y el **barrido del paso 9** de `scripts/build-contra-emulador.mjs`, que siembra una campaña activa con cinco centinelas (`CENTINELA.campana*`, `bannerStoragePath`) y exige que ninguno aparezca en ningún archivo del `dist/` |
| 37 | Las **ferias de libros** `/ferias.json` + `/guia/ferias` (B-2230) — el JSON que baja el listado y el HTML indexado de la sección, con la ficha de cada feria y **sus puestos** | `src/lib/feriaPublica.ts` — `feriaPublica` y `puestoPublico` (las dos whitelists, sin un solo spread: la de la feria y la de **cada puesto**, que se filtra uno por uno porque la regla no itera listas, B-842), `conFichasPublicadas` (el enlace de un puesto a su librería o emprendimiento sale solo si esa ficha está publicada), `searchTextDeFeria` (derivado de lo proyectado, con los nombres de los puestos y **sin** quién atiende), `construirIndiceDeFerias`, `fichaDeFeria` y `datosEstructuradosDeFeria` (un `Place` con los puestos como `containsPlace`: nombre y enlace, nada más); `src/lib/contenidoDelSitio.ts` — `feriasPublicadas` (el `where` y el `.select()` de la lectura genérica). **Lo que esta fila tiene y ninguna otra:** datos de personas que **cargó el equipo y no ellas**. El nombre de quien atiende un puesto **sale**, como «Atiende: …» (D-1295: es su rol en la feria, como el de un tallerista); el **WhatsApp de un puesto no sale** salvo que esté marcada la casilla `whatsappPublico` —apagada por defecto, y comparada con `=== true`—, y entonces sale como link `wa.me` y nunca como número suelto (§5.1). **El índice `/ferias.json` lleva cada puesto recortado** (`puestoDelIndice`: id, nombre y ficha enlazada): quién atiende y el WhatsApp salen solo en la ficha HTML, de a una feria (D-129: en lote serían baratos de cosechar). No hay formulario público ni `create` anónimo: lo carga solo el equipo, así que no hay `contactoDeQuienCargo`. La plaza es espacio público: su punto va al mapa (salida 35) | `tests/feria-publica.test.ts` (el barrido de centinelas con su fixture `tests/fixtures/centinelas-feria.ts`: el WhatsApp oculto no sale a ninguna parte, el publicado sí, como `wa.me`), `tests/ferias.test.ts` (la regla contra las constantes, la lectura contra la proyección) y el paso 8m del gate del build (`CENTINELA_DE_FERIAS`) |

Y una más que **estuvo abierta hasta el 2026-08-27**: la lectura directa de
Firestore por un anónimo, que no pasaba por ninguna de las proyecciones.
Cerrada con D-128 (ver [Reglas de Firestore](#reglas-de-firestore)). Está anotada
acá porque el modo de falla —una puerta que ninguna proyección atraviesa— es el
que hay que buscar al agregar una salida nueva.

**Y en la salida 7 esa puerta tiene nombre: `listAll()` sobre el bucket.** Armar
una pared de afiches listando `imagenes/` es más corto de escribir que armarla
desde el índice, no pasa por ninguna proyección, y traería también los flyers de
las actividades **en borrador**. Está cerrado en `storage.rules` desde D-131
(`allow get: if true`, `allow list: if esAdmin()` — la **trampa 13**) y además
`tests/cartelera.test.ts` falla si la página menciona `listAll`, `getStorage` o
`firebase/storage`. Las dos mitades: la regla que lo impide y el test que dice
que nadie lo intentó.

**El `<head>` de toda salida HTML lo produce `src/layouts/Base.astro`**, y
conviene tenerlo acá porque no es de ninguna fila en particular: desde B-109 ese
layout interpola el título, la descripción y la imagen en el `canonical`, en el
`og:title`, el `og:url`, el `og:description`, el `og:image` y el `twitter:card`
de **todas** las páginas —la mitad HTML de la 1, y las salidas 6, 7, 8 y 10, más
`/admin`—. Las filas dicen «la plantilla solo acomoda», y eso sigue siendo cierto
de cada plantilla: lo que ninguna arma es su propio `<head>`, y
`tests/canonico.test.ts` falla si alguna lo intenta. Lo que el layout publica son
los dos textos que la salida ya decidió (`titulo` y `descripcion`) y una imagen
que su view-model ya trae; lo que hay que mirar si aparece una prop nueva ahí es
de dónde sale. Lo señaló el `auditor-privacidad`.

> ⚠️ **Decisión del dueño el 2026-09-07: SÍ se numeran.** Son las filas **13 a
> 18** —y desde B-848 la **19**, que entró por este mismo criterio—, y este
> párrafo —que decía lo contrario— queda porque su argumento sigue siendo el que
> hay que entender para leer bien esas filas.
>
> **Lo que el argumento tenía bien:** estas páginas no proyectan ningún
> documento, así que no hay campo que se cuele por un spread y **no hay proyección
> que auditar**. Eso no cambió, y es lo que hace que sus seis celdas nuevas
> contesten «no sale» a cualquier campo del modelo.
>
> **Lo que el argumento no veía:** el índice de salidas no es solo un mapa de
> proyecciones, es **la lista de lo que hay que mirar** —lo que decide si el
> `auditor-privacidad` abre un archivo es que lo nombre la tabla de acá abajo y,
> por ella, la lista de disparadores de su ficha—. Y
> estas páginas tienen un riesgo propio que ninguna otra fila tiene: **la
> promesa**. Texto libre, escrito a mano, en HTML indexado, que afirma cosas sobre
> tratamiento de datos — y que puede **nacer falso**, como nació el de `/apoyar`.
> Con seis páginas de esa clase afuera del índice, lo que estaba pasando es que la
> lista de lo que hay que mirar no las nombraba.
>
> Así que se numeran **por la promesa, no por la proyección**. Y el costo que el
> argumento anticipaba —una celda de más por cada campo nuevo del modelo, con la
> respuesta siempre igual— es real y se paga: son seis celdas cuya respuesta es
> «no sale» y que hay que escribir igual.

**Las páginas de texto del sitio no son una salida más, y conviene tenerlo
escrito** para que nadie las cuente ni las deje de mirar. `/ayuda` y `/contacto`
(B-232), `/suscribirse` (B-230), `/404` (B-310) y `/apoyar` (B-780) no proyectan
ningún documento: su contenido está escrito a mano en `src/lib/ayudaDelSitio.ts`,
`src/lib/contactoDelSitio.ts`, `src/lib/enlaces.ts`, `src/lib/noEncontrado.ts` y
`src/lib/apoyoDelSitio.ts`. No hay campo que se pueda colar por un spread, así que
no hay proyección que auditar — y por eso **ninguna se numera**: una fila más en las
dos tablas atadas (la de acá y la del skill `campo-nuevo`) agregaría, por cada campo nuevo del modelo, una celda cuya
respuesta es siempre «no sale», que es el criterio de D-320.
`docs/12-sitio-publico.md` llamaba a `/404` «la salida pública 13»: era esta clase
mal contada, y se corrigió con B-780.

**El riesgo propio de esta clase no es la fuga: es la promesa** — B-781. Estas
páginas no proyectan ningún documento, así que no hay campo que se cuele; lo que
tienen es **texto libre, escrito a mano, en HTML indexado, que afirma cosas sobre
tratamiento de datos**. Y una afirmación así puede **nacer falsa**, no solo
envejecer: `/apoyar` salió diciendo «no se guarda quién entró» mientras el banner
de la misma pantalla decía que el sitio usa Google Analytics (salida 12). Lo
encontró el `auditor-privacidad`; se corrigió; y después el barrido general
encontró la segunda, en `/ayuda`: «esta agenda no toma inscripciones, no cobra y
**no guarda tus datos**».

`tests/promesas-sobre-datos.test.ts` es la red de esa clase, y es de **clase y no
de instancia** en los dos ejes que importan:

- **los archivos salen de globs** —todo `src/lib/*DelSitio.ts`, las páginas de
  `src/pages/` y los componentes de `src/components/sitio/`— así que la página que
  se escriba mañana entra al barrido sin que nadie la agregue, que es justo el
  modo de falla de `/apoyar`;
- **lo que detecta son fórmulas de negación** («no se guarda», «sin analítica»,
  «nadie te sigue»), no una lista de frases prohibidas, y la decisión la toma la
  ventana de contexto: una negación pasa si la frase la **condiciona** («no se
  instala nada hasta que elijas», la forma del banner) o la **acota** («no te
  pedimos ni guardamos datos para anotarte», la forma corregida de `/ayuda`).

Las dos escapatorias están en un solo lugar del test y se verifican en los dos
sentidos, con la frase histórica de `/apoyar` como control negativo. **Agregar una
frase a la lista de alcances no es arreglarla**: cada entrada de esa lista es una
promesa que alguien tiene que poder desmentir mirando el código.

**`/apoyar` (B-780) suma la primera arista propia de esta clase: un destino de
salida a un tercero que recibe plata.** `CAFECITO` y `urlDeCafecito()`
(`src/lib/enlaces.ts`) son el único lugar donde ese destino se escribe — la página
no escribe ninguna URL y `tests/apoyo-del-sitio.test.ts` lo exige. El botón lo
dibuja el sitio con `claseBotonPrimario` y **no** se usa el botón oficial de
Cafecito (un `<img>` de `cdn.cafecito.app`), que sería un host de tercero en el
load: eso lo cuida `tests/terceros-antes-del-consentimiento.test.ts` para todo lo
que no es `<img>`, y el `<img>` en particular lo cubre el barrido de
`tests/apoyo-del-sitio.test.ts` sobre `src/` y `public/`. Lo único que viaja a
Cafecito es el click de quien lo dio, con el `Referer` que el navegador manda por
default (`strict-origin-when-cross-origin`: el origen, sin ruta ni query). El clic
saliente **no se mide** —B-480 lo apagó en la consola de GA4—, así que la salida 12
no crece con esta página.

## El correo del sitio: la primera vez que un dato de una persona sale de acá

La decisión entera —las cinco que se tomaron al construirlo— está en
**[D-640](06-decisiones.md#d-640--el-correo-del-sitio-es-un-form-a-mailchimp-no-una-salida-nueva-y-su-promesa-dice-la-excepción)**. Acá va lo que hay que saber para auditar.

**Hasta B-847 el sitio público no le mandaba ni un dato de nadie a ningún
tercero, y conviene decir con precisión qué cambió, porque no es «ahora sí».**
Lo que había era la salida 12 —páginas ya publicadas medidas con
consentimiento— y enlaces salientes, que le dicen a un tercero que alguien vino
de acá y nada más. Lo que no había era **un dato que la persona escribe y que
nosotros le pedimos**. Un correo lo tiene: la casilla de quien se anota va a
**Mailchimp**, una empresa de Estados Unidos, y ahí queda.

Las tres cosas que hacen que eso sea sostenible, y ninguna es opcional:

1. **La forma es un `<form method="post">` y no el embebido con JavaScript.** El
   embebido de Mailchimp trae `mc-validate.js` desde `chimpstatic.com` en el
   load, o sea contacta a un tercero **antes de que nadie decida nada** y también
   para quien apretó «Rechazar» en el banner: es exactamente lo que D-254
   prohíbe, y ponerlo dejaría en rojo
   `tests/terceros-antes-del-consentimiento.test.ts`, con razón. Un `<form>` no
   contacta a nadie hasta que la persona aprieta el botón. Lo verifica además
   `tests/boletin-del-sitio.test.ts` sobre el **fuente**, que es la mitad que
   aquel barrido no cubre: aquél lee el `dist/` y se saltea si no hay build.
2. **El dato no pasa por acá.** No hay Function, no hay endpoint y no hay
   colección: el navegador de quien se anota postea **directo** a Mailchimp. El
   sitio no ve la dirección en ningún momento, así que sigue siendo cierto que
   este sitio no guarda un dato de nadie — lo que dejó de ser cierto es que no
   le mande ninguno a un tercero.
3. **La promesa se escribe donde se pide el dato.** Son cinco frases
   (`EL_TRATO`, `src/lib/boletinDelSitio.ts`) pegadas al campo y no en una letra
   chica: cada cuánto sale, qué trae, quién lo manda, **que la dirección la
   recibe Mailchimp** y cómo se sale. `tests/boletin-del-sitio.test.ts` exige
   las cinco, y exige además que el texto **no** diga «tu dirección no sale de
   acá», que es la mentira cómoda de esta pantalla y la clase exacta de B-781.
   Desde **D-802** (DEC-14) la de Mailchimp dice además que **registra si abrís
   cada correo y en qué enlaces hacés clic**: el seguimiento de aperturas y
   clics de la campaña queda prendido a propósito, y la promesa no puede ser más
   angosta que eso. El test exige también esa frase.

**La cadencia dice el ritmo y nombra la excepción, y eso es una decisión de
redacción.** El dueño pidió «al menos una vez por semana»; un **piso** se
incumple con una sola semana floja y esto vive en HTML indexado que
`tests/promesas-sobre-datos.test.ts` barre. Así que la frase dice que sale
semanal **y** que la semana que no haya nada no sale — la misma salida que usó
«casi nunca trae el link de la reunión» en esta misma página y la corrección de
`/ayuda` sobre la publicidad (B-785): nombrar la excepción en vez de aflojar la
promesa.

**El supuesto que ningún test sostiene: el doble opt-in.** La página promete que
llega un mail de confirmación y que sin confirmar no queda nadie anotado. Eso no
es código: es una casilla de la configuración de la lista en Mailchimp. Es la
misma clase que los ajustes de «Enhanced Measurement» que B-480 apagó en la
consola de GA4 —**configuración y no código, así que no hay ningún rojo que lo
diga**— y por eso está escrito acá, en el docblock del módulo y en el checklist
de [`08-operacion.md`](08-operacion.md). Si alguien apaga esa casilla, la página
pasa a mentir en silencio.

**Lo que el resto del sitio dice del correo se deriva de la misma constante.**
`/ayuda` y `/apoyar` preguntan `hayBoletin()` y solo cuentan el correo del lado
verdadero. No es prolijidad: corregir «no hay newsletter» escribiendo «hay un
correo semanal» **con la lista apagada** es cambiar una promesa falsa por otra, y
ningún barrido de fórmulas de negación la agarra, porque una afirmación no es una
negación. Es el patrón de `elSitioVendeEspacio()` de
`tests/promesas-sobre-datos.test.ts`: la premisa se lee del código que la hace
cierta.

**Y la lista, que hasta el 2026-09-23 no existía.** Hoy `LISTA_DE_CORREO` tiene
los cuatro valores (**B-1231**) y la sección se dibuja. Estuvo en `null` dos
semanas y **la sección no se dibujaba**, y eso no era una degradación: con un
`u`/`id` inventados el formulario no se rompe —postea igual— contra un endpoint
que o no existe o **es de otra cuenta**, y ahí la dirección de una persona
termina en la lista de un desconocido. Es el orden que dejó escrito B-780 con el
perfil de Cafecito, y el mismo motivo: que el destino exista del otro lado no se
sabe sin salir a la red, así que es una regla y no un chequeo. **Queda escrito
porque es el orden que hay que repetir el día que la cuenta cambie**, y porque lo
que sí se verificó de este lado —el `action` apunta a nuestra cuenta y el campo
trampa derivado coincide con el que publica Mailchimp— es lo máximo que se puede
verificar sin salir a la red.

### El **alta** al correo no es una salida nueva. El correo que se manda, sí

Es tentador numerarlo —es un tercero, es un dato personal, es lo más nuevo que
hay acá— y la respuesta es que no, por el criterio de **D-320** aplicado tal
cual. Las tablas contestan «¿este campo del modelo llega a esta salida?», y este
formulario **no recibe ni un campo del modelo**: es un `<input type="email">` y
nada más. Una fila propia agregaría, por cada campo nuevo, una celda cuya
respuesta es siempre «no sale» — que es exactamente el costo que D-320 decidió
no pagar cuando el tríptico de la home se sumó como séptimo productor de la
salida 1 en lugar de abrir la fila 20.

Lo que sí hace falta es lo otro que decide la tabla de salidas: **qué archivos
mira el `auditor-privacidad`**. Por eso `src/lib/boletinDelSitio.ts` y
`src/components/sitio/SuscribirseBoletin.astro` están nombrados en la fila 13 y
el módulo está en los disparadores de la ficha del agente —hoy la lista «Los
archivos que te despiertan», antes el `description`—, que es lo que decide si
corresponde (B-124, D-350). **El alta no movió la cuenta.**

> **Y el correo que se manda sí la movió: es la fila 29** (B-1230), agregada el
> 2026-09-23. No es una contradicción con lo de arriba: son dos cosas distintas y
> el criterio de D-320 las separa bien. El **alta** es un `<input type="email">`
> que no recibe ni un campo del modelo, así que su celda sería siempre «no sale».
> El **envío** recibe títulos, horarios, sedes y aranceles de actividades de
> verdad, y encima es la única salida que no se corrige con un rebuild. Si esta
> sección te trajo desde la fila 13 buscando por qué el correo no se numera: lo
> que no se numera es el formulario donde alguien se anota.

> **La que sí la movió es B-901**, y por el motivo contrario: el directorio de
> librerías **sí proyecta un documento** —el primero que no es una actividad— y
> tiene adentro el segundo dato personal de un tercero del proyecto. Son las
> filas **20** y **21**.
>
> **Y B-832 la volvió a mover, con una clase que no estaba**: el directorio de
> suscripciones literarias publica un **dato que envejece solo**. Las veintiuna
> anteriores publican cosas que son ciertas mientras nadie las cambie; un precio
> deja de ser cierto **sin que nadie toque nada**, y eso es lo que las filas
> **22** y **23** traen a esta tabla. La respuesta es de forma y no de
> disciplina: la proyección de un `DatoConFecha` es **la frase armada**, un solo
> string con el valor y su fecha de carga, así que no hay pantalla que pueda
> mostrar uno sin el otro ni número que se pueda filtrar (DEC-12, D-570). La
> cuenta quedó en **veinticinco**.
>
> **Y B-833 la cerró con una clase más**: las filas **24** y **25** son las
> primeras en las que **un campo sale o no sale según otro campo del mismo
> documento**. Las veintitrés anteriores publican lo que la whitelist dice,
> siempre; la dirección de un lugar sale solo si `direccionPublica` lo dice, y lo
> que esconde es la dirección de la casa de una persona (§ 6 del PRD 4). La
> respuesta es la misma forma que usó B-819 con el link de la reunión: **una sola
> función decide** (`dondeQueSale`), y la clase entera —los cuatro pares
> flag + dato del proyecto— pasó a tener registro y chequeo con **B-911**
> (`src/lib/paresFlagDato.ts`, `tests/clases-de-bug.test.ts`). Con eso la Guía
> quedó completa y la cuenta en **veinticinco**.

El día que esto deje de ser un `<form>` —una Function que valide y limite de
nuestro lado, la tercera opción que B-847 evaluó— cambia el análisis entero: ahí
el dato **sí** pasa por infraestructura nuestra, hay un endpoint de escritura
anónimo (la conversación de App Check de B-836a) y corresponde volver a hacer
esta cuenta.

### «Horario a confirmar» sale, y es un booleano (B-2175)

`sesiones[].horarioAConfirmar` es **público a propósito**: es lo que hace que las
salidas digan «Horario a confirmar por el organizador» en lugar de la medianoche
de relleno que guarda el documento. Llega a `toPublic`, al índice (solo cuando es
`true`), a la página y su JSON-LD, al evento de Calendar, al `.ics`, al tríptico,
al correo y al texto para redes. No es contenido de nadie: no dice nada que el
propio encuentro no diga. Su celda del fixture de centinelas está en
`VALORES_NO_TEXTO`, y el caso `true` lo recorre `tests/horario-a-confirmar.test.ts`.

## Qué NUNCA sale

| Campo | Motivo | Dónde se filtra |
|---|---|---|
| `online.url` **con `urlPublica: false`** | el link de la reunión se manda al inscribirse; publicarlo habilita zoombombing (trampa 5). Es el default. **Y con `urlPublica: true` sale solo a las salidas 1 y 2** (D-15): al índice del listado no (D-129), y a la **página de detalle** ni a su **JSON-LD** tampoco (**D-139**), porque un HTML indexado no se despublica. **A la 33 tampoco** (roadmap 1.1): el evento que se agenda no lee `online` en ningún caso —la descripción es solo el link a la página—, y un `.ics` bajado no se actualiza nunca, así que publicar el link ahí sería más irreversible todavía; lo fija `tests/agendar-encuentro.test.ts`. El mapa completo de las cinco celdas está en D-139. | `toPublic.ts`, `calendario.js`, `eventsJson.ts`, `detallePublico.ts` |
| `updatedAt` | se publica **cuándo se cargó** (`createdAt` → `creadoEn`, y solo `AAAA-MM-DD`: **D-138**) y no cuándo se editó. Una fecha de modificación convierte cada typo corregido en «actualizado hoy»; cuando el sitemap la necesite (§11.2 del diseño) es su propia decisión | `toPublic.ts` |
| la **hora** de `createdAt` | el campo sale recortado al día: con **un solo admin**, el instante exacto de cada carga no es una fecha, es su agenda de trabajo — a qué hora carga y en qué tandas. Mismo razonamiento que D-57 y D-27: con un universo de una persona, el dato que «no nombra a nadie» igual la describe (D-138) | `toPublic.ts` |
| `difusion` (incluidas las casillas `noArrobarOrganizador` / `noArrobarTallerista` de B-2176: deciden qué cuenta entra al pie del texto para redes y ellas mismas no se escriben en ninguna salida) | trabajo interno | ambos |
| `material.items[].url` con `publico: false` | solo tipo y título | ambos |
| `material.items[].id` | id de cliente (B-342), de máquina — no dice nada sobre la actividad, pero tampoco aporta nada afuera: es la trampa 2 en miniatura, no un dato de contenido | `toPublic.ts` |
| `createdBy` / `updatedBy` | uids | ambos |
| `propuestas[].contacto` | **el primer dato personal de un tercero que el proyecto guarda** (B-830), y reabre a propósito lo que B-102 había cerrado: sin forma de repreguntarle a quien propuso, la bandeja no sirve. Es interno como `difusion`, con una diferencia — no es nuestro. `allow read: if esAdmin()` en la colección entera, así que ni un anónimo ni alguien logueado sin claim la ven. **Retención de 30 días: escrita, y se despliega con este commit** (DEC-13, **B-838**, 2026-09-09) — `borrarPropuestasVencidas` borra la rechazada y su imagen a los 30 días del rechazo, contados desde `revision.en`; el barrido **no lee el contacto** (`select` acotado a `estado`/`creadoEn`/`revision.en`/`imagen.storagePath` + mapeo de seis claves; los dos anidados van por su path para que `revision.motivo` y `revision.porUid` tampoco viajen; la sexta clave es el `updateTime` que **B-864** exige como precondición del borrado, y es metadata del snapshot y no un campo, así que no afloja nada de esto — la relectura que ese ítem agregó usa `getAll(ref, { fieldMask: [] })` **y no un `ref.get()`** por el mismo motivo). Esta fila decía «pendiente» y era cierto: el camino de admin estaba abierto desde el paso 5 y la Function no existía, así que el dato podía entrar y no había con qué sacarlo (lo cobró el `auditor-privacidad`, **B-843** punto 1, y por eso el dueño adelantó este paso). **La ventana entre «escrita» y «corriendo», dicha una vez acá:** el push a `main` la despliega solo (`push-main.yml`, job `functions`), y ese job va **después** de `hosting`, así que el panel sale con su promesa de los 30 días unos minutos antes que la Function. La promesa no puede ser falsa en esa ventana —la primera rechazada tendría que cumplir treinta días para que lo fuera, y hoy la colección está vacía—, pero si el job de `functions` falla, lo que queda es un panel prometiendo un borrado que nadie hace: **el rojo del CI es la señal, y `comparar-infra.sh` la confirma después**. Y hay que decir lo que **no** hay: mientras tanto —y también después— **no existe ninguna forma de borrar en el acto**. `allow delete: if false` y el `update` acotado a `estado`+`revision` son formas de **no poder** borrar desde el panel, no de borrar; para honrar un «borrame» hay que rechazar y esperar el plazo, o correr `scripts/borrar-propuestas-vencidas.mjs` a mano. **Y desde B-844 hay un segundo plazo:** la `nueva` y la `en-revision` se borran a los **30 días de su última señal de vida** —el mismo número que la rechazada, contado distinto— —el máximo entre `creadoEn` y `revision.en`, o sea que lo que renueva el plazo es **un cambio de estado** —marcarla «la estoy mirando», o reabrirla— y no abrir la ficha para leerla, que no escribe nada—, con su imagen. Cubre el caso que DEC-13 no contestó porque no se le preguntó: **la que nadie miró**, que conservaba el contacto para siempre con el único borrado dependiendo de que un admin apretara «rechazar». La `aceptada` **sigue sin vencer**, y eso ahora es una decisión escrita y no lo que sobró (ahí el contacto sirve: la actividad existe y puede haber que repreguntar). **Conservaba también la foto original hasta B-863**, y ésa era la mitad que la decisión no cubrió: al convertir se promueve una **copia** a `imagenes/` y el objeto de `propuestas/` no se tocaba —«se lo lleva el ciclo de la propuesta», decía el panel— así que con `aceptada: null` ese ciclo no llegaba nunca y la foto de un tercero quedaba sin plazo bajo un prefijo que `limpiarImagenesHuerfanas` no barre. Lo señaló el `auditor-privacidad` y **se cerró el 2026-09-10** con la decisión del dueño: se borra al convertir, la copia promovida alcanza. Está implementado como la segunda rama de `borrarImagenAlCerrar`, con las dos cosas que la decisión no decía resueltas —**cuándo** (en el segundo momento de D-600, cuando la actividad ya se guardó, y no al abrir el formulario) y **en qué orden** (verificar que la copia exista antes de borrar el original)— y con el agujero que queda nombrado: si el borrado falla o la actividad se guardó sin imagen propia, el original sobrevive sin plazo y sale un log con `alerta: "flyer-de-propuesta-sin-borrar"` (**B-871**). Ver más abajo, § «El ciclo del objeto». **El número lo contestó el dueño el 2026-09-09** (la pregunta se le hizo con una hipótesis de 90 escrita en el código); el «la aceptada no vence» **no**, y sigue marcado como argumento propio. Los dos viven en `RETENCION_POR_ESTADO` para que moverlos sea una línea, y **son dos constantes y no una** aunque hoy den el mismo número: son dos decisiones que pueden divergir. La bandeja avisa «Se borra en N días» durante la última semana, que es la mitigación de que con 30 días una propuesta pueda caducar **antes de que nadie la haya abierto**. **Y desde B-864 la promesa «moverla de estado le renueva el plazo» es cierta también contra la carrera**: el barrido borra con precondición sobre la versión que leyó, así que tocarla mientras corre **le salva el documento siempre**, y la imagen salvo en la ventana de un round-trip (el cuarto final, `la-tocaron-tarde`: la relectura protege el objeto pero no es atómica, y Storage no tiene precondición que ponerle — está dicho entero en [`08-operacion.md`](08-operacion.md) § «Y no borra a ciegas»). Antes veía el plazo renovado en Firestore y perdía el documento igual. **Y desde B-866 cubre también convertir** (2026-09-24), que era lo que la precondición sola no podía: abrir «Convertir en actividad» sobre una `nueva` la pasa a `en-revision` (`estadoAlConvertir`), que escribe `revision.en` y le renueva el plazo, así que el barrido ya no se la lleva con el formulario abierto. D-600 quedó en «convertir no escribe **la actividad**» y no en «no escribe nada»: la marca es reversible y no dice que se aceptó nada. **Lo que sigue descubierto, dicho:** una `en-revision` o una `rechazada` vieja se convierten sin marca —la primera porque la regla no deja escribir sin mover el estado, la segunda porque reabrirla sería una decisión que nadie tomó— y en esas la ventana de B-866 sigue abierta (**B-1460**). Si la marca falla, la conversión sigue y el formulario lo avisa arriba | `firestore.rules`, y **ninguna proyección**; el resumen diario (roadmap 2.1) lee `/propuestas` con `select` de `titulo`/`creadoEn` y nunca el contacto: `/propuestas` no tiene salida pública. Lo que se publica es la **actividad** que sale de ella, por el camino que ya existe |
| `propuestas[].revision.motivo` | por qué un admin la rechazó. Es una nota interna sobre el trabajo de otra persona, del mismo orden que `difusion.notas` | `firestore.rules` (nadie fuera del panel lee la colección) |
| `sesion.calendarEventId` | interno | `toPublic.ts` |
| `modalidades[].inicio` / `modalidades[].fin` | **decisión, no olvido**: qué significa la ventana de una modalidad frente a las fechas de los encuentros sigue sin resolver (B-224), así que se guarda y no se publica en ninguna de las treinta y siete salidas. Un campo que no sale no puede decir algo equivocado en el calendario de todos los suscriptos; agregarlo después es una línea | `toPublic.ts`, `calendario.js`, `textoRedes.ts`, `normalize.ts`, GA4 | **Desde B-734 (2026-10-13) se usan sin publicarse:** `toPublic` los lee para decidir de qué fila es cada encuentro (`filaDeEncuentro`), y lo que sale a la proyección es solo esa atribución —`SesionPublica.modalidadId`, que como `comisionId` no llega a ningún archivo—. Con eso el `subEvent` del JSON-LD lleva el `location` de su fila. La ventana en sí sigue sin salir.
| `puestos[].whatsapp` de una feria **sin** `whatsappPublico` | lo carga el equipo sobre el número de otra persona: sin la casilla, nadie confirmó que se pueda publicar (D-1295, B-2230). Con la casilla sale solo en la ficha, como `wa.me` | `feriaPublica.ts` (`puestoPublico`, con `=== true`), y el índice no lo lleva nunca (`puestoDelIndice`) | Registrado en `paresFlagDato.ts` como par flag + dato. `formAPuesto` apaga la casilla si no hay número, y duplicar un puesto no la copia |
| **los metadatos del archivo** (EXIF/GPS, XMP, IPTC, C2PA) | una foto de celular lleva las coordenadas del lugar donde se sacó, y muchos talleres pasan en casas particulares. Se sacan **antes** de subir, y lo que se sube se barre buscando las cinco marcas: si alguna sobrevive, la subida se corta (D-131 §3). **Los dos formatos se limpian con lista blanca**: los chunks PNG desde B-323 y los segmentos APPn del JPEG desde **B-869** (**D-620**) — antes el JPEG iba por lista negra y no sacaba ni el APP11 de C2PA (que el barrido sí busca desde B-220, así que rechazaba la foto) ni el APP2 del índice MPF (que no busca, así que se subía) | `imagenes-archivo.ts` (`sinMetadatos`, `quedanMetadatos`), `functions/png-chunks-seguros.js`, `functions/jpeg-appn-seguros.js` |
| `imagenes[].storagePath` | no lo emitimos: es el handle autoritativo y no hace falta en el sitio (B-167). **Ojo, no es un secreto:** para una imagen propia el path viaja URL-encodeado adentro de la URL de descarga, junto con un token permanente, así que es público por ese lado. Lo que lo vuelve inofensivo es que el **nombre es opaco** —`imagenes/img_<uuid>.jpg`, un solo prefijo plano y sin nada de la actividad— y que bajo ese prefijo `storage.rules` da lectura pública, así que el token no protege nada que no estuviera abierto (B-206 #1, **D-131**; **medido contra producción el 2026-09-02** — el mismo objeto responde 200 con su token, sin token y con un token inventado) | `toPublic.ts` |
| `imagenes[].storagePath`, por la puerta de la miniatura | la miniatura de B-220 vive en `miniaturas/<id>.jpg`, **derivado** del path del original, así que su URL se puede calcular sin conocer el path… y al revés: el path del original se puede calcular desde la URL de la miniatura. No agrega exposición —las dos URLs son públicas y el nombre sigue siendo opaco— pero sí agrega una razón más para que `allow list` siga cerrado en **los dos** prefijos: enumerar uno es enumerar el otro (**D-175**) | `imagenes.ts` (`urlDeMiniatura`), `storage.rules` |
| `ValorOpcion.huellaCreador` | **el que menos se ve venir.** D-27 lo hizo una huella de 8 hex y no un uid justamente porque `/opciones/*` es de lectura pública — pero «no es un uid» no es «es publicable»: sigue siendo un identificador estable de una persona, y §5.1 dice que del creador no sale nada (B-212) | los cuatro de abajo |
| `ValorOpcion.orden` / `fijo` / `usos` / `aprobada` | son de gestión del panel: `orden` es del desplegable, `fijo` dice si la UI puede borrarla, `aprobada` es estado de moderación, y `usos` publicado dibuja qué carga esta gente y con qué frecuencia | los cuatro de abajo |

**`incluye` sí sale, y solo a dos de las treinta y siete** (B-830, **D-580**). Va a la
proyección —de donde lo lee la **página de detalle**, que muestra la etiqueta y no
el slug— y a la analítica del panel como **contador**. Y **no** va al índice del
listado, a la tarjeta, al evento de Calendar, al texto para redes ni al JSON-LD:
las cinco ausencias están decididas y con su motivo en D-580, no son omisiones.
La que más conviene tener presente es la del índice: meterlo ahí sería empezar a
servir en lote un dato de ficha —la salida más barata de cosechar, D-129— y
compromete la forma de una URL (`?incluye=`) el día que se vuelva chip, que es lo
que no se mueve una vez indexada (trampa 10). El texto para redes lo tiene cerrado
**por tipo**: `ActividadParaRedes` es un `Pick`.

**Y hay una sexta celda, que la primera versión de este párrafo se comió.** «No al
`events.json`» era cierto del campo y **falso del archivo**: el **vocabulario** de
la taxonomía viajaba por el otro camino —`opcionesDeTaxonomia()` recorre
`CAMPOS_TAXONOMIA`— con los siete slugs base y todo «Otro» que alguien tipee, que
desde B-131 nace aprobado. Lo cobró el `auditor-privacidad`, y hoy lo excluye
`TAXONOMIAS_FUERA_DEL_INDICE` (`eventsJson.ts`): sin chip no hay quién lo lea
(§4.4), y la página de detalle resuelve sus etiquetas en el build y no contra el
índice.

**`arancel.monto` sí sale, y es una decisión explícita** (B-114, **D-500**). El
`arancel` dejó de proyectarse entero: `toPublic` lo **enumera campo por campo**,
porque el passthrough tipado (`Actividad['arancel']`) era un agujero latente —
cualquier campo que se agregue a `Arancel` habría salido publicado sin que nadie lo
decidiera, que es exactamente lo que el §5.2 prohíbe—. El monto fue el primero que
lo habría atravesado.

Sale a las que ya decían el arancel —las salidas **1**, **2**, **5** y **6** con su
JSON-LD— y **no** a la cartelera ni al issue de GitHub, con test para las dos
ausencias.

**Y sale además al HTML de las páginas que pintan la tarjeta del listado** —la
página de mes, los hubs y `/pasadas`—, porque las tres reciben `EntradaDeIndice` y
la frase la arma una sola productora (`arancelDeTarjeta`). Dos de esas tres no
necesitan una decisión propia: son las filas de la home con otro recorte. **La
tercera sí, y la señaló el `auditor-privacidad`:** `/pasadas` es el único link
interno permanente de una actividad que ya pasó, así que **el precio de una edición
que ya se dio queda publicado ahí para siempre**, sobreviviendo a la entrada del
sitemap. Se acepta —es un precio que se publicó a propósito y el archivo es
justamente el registro de lo que pasó— y queda escrito para que no se herede en
silencio. (Dicho así y no con el número en palabras: el chequeo de B-216 exige que
ninguna prosa de este archivo nombre una cuenta de salidas distinta de la de su
tabla, y con razón — es lo que hace que el auditor no audite de menos.) Y a GA4 sale
**solo la ruta** `arancel.monto` cuando el schema la rechaza, nunca el número: ahí no
sale contenido.

Su barrido no pudo ser el de siempre: los centinelas del fixture son strings y el
monto es un entero, así que registrarlo en `RUTAS_CENTINELA` habría hecho buscar el
texto `'CENTINELA.arancel.monto'` — un chequeo verde para siempre. Se ancla por
valor y en las **dos** formas en que sale, el número crudo y el formateado.

**Y desde B-803/B-804 eso dejó de ser un caso suelto en dos sentidos.** El ancla por
valor tiene su registro (`CENTINELA_NUM`, con la regla de forma que hace que
encontrar el número pruebe **de qué campo salió**), y todo valor que no es texto
—números, booleanos, `null`, `Timestamp`— tiene que **declarar qué lo verifica en
lugar del barrido de cadenas**: el próximo campo numérico ya no puede entrar con un
`12` inocente. Lo mismo del lado del artefacto: el gate del build siembra el monto
y lo barre en sus dos formas, con permisos distintos —crudo al `events.json` y al
`Offer`, legible a la página y a **lo que pinte la tarjeta compartida** (D-500)— y
con controles positivos, porque un barrido que solo afirma ausencias vuelve solo al
estado del que venía.

**«Cuál es la imagen» y «hay tallerista» se contestan en un lugar, no en tres**
(B-854, y desde el 2026-09-11 **B-860** + **B-861**, que cerraron las dos hermanas
que aquél dejó afuera). No es una celda nueva —los dos datos ya eran públicos— sino
la **misma** pregunta contestada por funciones que nacieron para cosas distintas,
que es la clase de B-88 en su cara menos visible: no hay una segunda lista de
reglas que se olvide de actualizarse, hay dos derivaciones que coinciden hasta que
aparece el borde.

| Pregunta | Quién la contesta hoy | Qué pasaba antes |
|---|---|---|
| ¿cuál es la imagen de esta actividad? | `imagenesPublicables` + `portadaDe` (+ `urlSegura` para el valor), en `lib/imagenes.ts` — y la usan las **tres**: el panel (`faltaElFlyer`), la página de detalle y `/cartelera` (`imagenesDeDetalle`), y desde B-860 el índice del `events.json` (`imagenUrlDe`, `lib/eventsJson.ts`) | el índice era `portadaDe(a.imagenes)?.url ?? null`: **ni el filtro ni el saneador**. Con el `imagenUrl` legacy de D-125 —que nunca pasó por `esUrl` ni por el esquema de B-817— el archivo publicaba `imagenUrl: "javascript:alert(1)"` |
| ¿esta actividad tiene tallerista? | **que tenga nombre**. Para todo lo que deriva de la proyección se decide en `toPublic` (`lib/toPublic.ts`) y lo heredan el índice y el view-model del detalle; aguas arriba lo dicen `formADocumento` (`lib/actividades.ts`) y `diceQuienLaDa` (`lib/estadoDelCatalogo.ts`), con el mismo `?.nombre?.trim()`. **Falta la salida 5** — ver el aviso de abajo | `toPublic` miraba **el objeto**, así que la cáscara `{ nombre: '', bio: …, instagram: … }` —un documento anterior a esa regla, uno restaurado del historial, o media ficha cargada fuera del panel— publicaba la bio y el Instagram de alguien sin nombre, y el índice emitía `tallerista: ""` en vez de `null` |

⚠️ **La convergencia del tallerista NO llega a la salida 5, y B-861 la empeoró
antes de mejorarla** — lo encontró el `auditor-privacidad` sobre el mismo cambio, y
queda abierto como **B-881**. `handlesDe` (`src/lib/textoRedes.ts`) arroba
`tallerista.instagram` leyendo el **documento crudo** —`ActividadParaRedes` es un
`Pick<Actividad, …>`, no una `ActividadPublica`—, así que la cáscara sin nombre
sigue poniendo `@handle` en el pie del posteo mientras las salidas 1 y 6 ya dicen
que no hay tallerista. **Antes de B-861 las tres coincidían** (las tres
publicaban); ahora divergen. No se cerró en el mismo cambio porque arrobar a
alguien cuyo handle está cargado a mano es una decisión del dueño y no una
consecuencia mecánica del predicado.

**El `imagenUrl` del índice no tenía lector cuando se arregló, y conviene que eso
quede escrito** (verificado el 2026-09-11): D-146 sacó las imágenes del listado y
el `og:image` sale de `detalle.imagenes[0]`, ya saneado. O sea que no era un XSS
—ningún `href` ni ningún `src` recibía el valor— sino un dato crudo en un artefacto
público y estático, que el próximo consumidor iba a leer creyendo que había pasado
por el mismo filtro que las otras dos respuestas. Es lo que lo mantuvo en P4 y lo
que hace que arreglarlo valga igual.

Las dos ausencias y las dos formas están fijadas en
`tests/barrido-de-salidas-publicas.test.ts` (salida 1, las dos direcciones), y ese
barrido corre **insensible a mayúsculas** también para el índice desde B-860, por
lo mismo que ya lo hacía para la página de detalle: `urlSegura` normaliza el host a
minúscula, así que comparar sensible diría «dejó de publicar» sobre algo que sí se
publicó.

**Qué cuesta esa opción, dicho entero** (lo precisó el `auditor-privacidad`): para
la dirección que importa —la **fuga**— es estrictamente **más** estricta, porque
una fuga escrita en otra caja también se atrapa, y no hay dos centinelas que
difieran solo por mayúsculas, así que no genera falsos positivos. Lo que se afloja
es la otra dirección, «dejó de publicar», y se afloja para **los ~45 centinelas del
índice** y no solo para la portada: un `toLowerCase()` agregado mañana a `resumenDe`
o al título ya no dispararía el «faltantes». Para `imagenUrl` eso está compensado
por el aserto exacto de `tests/eventsJson.test.ts` —que además compara el valor
contra el que publica la página de detalle, o sea que la convergencia es una
propiedad y no dos literales que hoy coinciden—; para el resto del índice, no.

Y **la convergencia se afirma comparando las dos derivaciones**, no dos constantes
escritas a mano en dos archivos de test: es la misma clase de B-88 un nivel más
arriba, y el ítem la habría introducido sin red si el auditor no la pedía.

**`comisiones[].etiqueta` sale, y `comisiones[].id` casi no** (B-181, **D-530**).
Las «opciones para sumarse» son dos campos nuevos y cada uno tiene su celda,
porque no salen igual:

- **La etiqueta sale** a la salida **2** (el `summary` del evento, el encabezado de
  su descripción y el bloque «Otras opciones para el mismo ciclo») y a la **6** (el
  `<h3>` de cada grupo, la bajada, el `rotuloCiclo` y el `name` de cada
  `subEvent`). Es texto que el dueño escribe para mostrarlo, del mismo orden que
  el `tema` de un encuentro. Y desde el roadmap 1.1, a la **33**: el título del
  evento que se agenda es `tituloDeEvento`, el mismo del calendario. **No** sale a
  la 1, la 5 ni la 7, y las tres ausencias están afirmadas.
- **El id sale a la proyección del §5.2 y a ningún artefacto.** Es la distinción
  que el `auditor-privacidad` cobró dos veces: lo que se sirve como `/events.json`
  es el **índice** del listado (`entradaDeIndice`), que no lo lleva porque el
  listado no agrupa; y en la página de detalle el id se usa **dentro** del build
  para armar los grupos y no llega al view-model — el HTML solo tiene la etiqueta.
  Así que no hay ninguna excepción de barrido para el id en el detalle: la primera
  versión la tenía, y era un permiso para algo que nunca se pinta.

**Y la etiqueta tiene una guarda que el `tema` no tiene:** se rechaza si lleva la
dirección de una reunión —el `https://` suelto o uno de los hosts conocidos
(`meet.google`, `zoom.us`, `teams.microsoft`…), en cualquier posición del texto— y
corre en **`publicado` y en `cancelado`**, que son los dos estados con página
indexada (`tienePagina`, y la cancelada entra al sitemap por B-110). En **borrador**
no molesta: de ahí no sale nada. **Y también cubre la puerta del historial**, que
escribe con `updateDoc` directo: `camposRestaurables` no ofrece
`comisiones` cuando la versión trae una etiqueta con un link y la actividad tiene
página, **y `restaurarCampo` vuelve a evaluar esa guarda contra el documento que
relee antes de escribir** — sin eso la contestaba el snapshot de cuando se abrió la
pantalla, y bastaba publicar desde otra pestaña para colarla (el precedente es
B-285, que cerró la misma puerta para el slug; esa guarda también se re-evalúa
ahora).

**Y hay una tercera guarda en esa misma puerta, por los dos flags de publicación**
— B-819. `online.urlPublica` (D-15) y `material.items[].publico` deciden lo mismo
con dos nombres: si un link privado sale. **El schema no tiene regla sobre ninguno
de los dos** —la decisión se delegó al flag a propósito—, así que el piso de B-818
devuelve `[]` y no frena nada: restaurar unas `modalidades` o un `material` de
antes de que el dueño apagara el flag lo vuelve a prender, y la escritura marca
rebuild. Lo que lo hizo P1 y no P2 es que **la pantalla no puede avisar**:
`resumenDeCampo` resume un array como «2 elementos», así que la fila dice
«Modalidades — Decía: 2 elementos».

`flagsDePublicacionRestaurables` saca las dos filas cuando la versión prende algo
que hoy está apagado y la actividad tiene página, **y se re-evalúa contra lo
releído** igual que las otras dos. Los dos flags van en **una sola función**: son
un par, el precedente de tratarlos juntos lo escribió el propio repo
(`sinFlagsDePublicacion`, el P1 nº 1 de D-124), y cerrar una mitad de un par es la
clase D-30/B-88. Se casa por `id` y nunca por posición (trampa 2), y un item sin
`id` —material anterior a B-342— bloquea igual: no se puede probar que ya sea
público, y en la duda no se publica.

Que las **tres** guardas se evalúen contra el documento releído lo fija ahora un
control de **clase** y no tres asertos: `tests/historial-restaurar.test.ts` barre
las llamadas del cuerpo de `restaurarCampo` y rechaza cualquiera que mire el
snapshot del montaje. Es lo que faltó las dos veces anteriores — la tercera guarda
nació con el mismo agujero, y lo señaló este párrafo, no un test.

Lo
que la guarda **no** agarra está fijado en un test y no en un comentario: un host
de reunión fuera de la lista y sin esquema. No es una regla de forma, es de
probabilidad —
su contenido natural es «cómo se cursa este grupo» (el propio ejemplo del campo
incluye «Turno virtual»), así que es el campo del modelo con más chances de recibir
el link de la reunión, y su destino incluye una página indexada, donde D-139 dice
que ese link no va **nunca**, con flag o sin flag.

**Y desde B-818 esa puerta ya no es la puerta sin schema.** El párrafo de arriba
describe la tercera guarda puntual escrita para una regla puntual; el patrón se
cerró en general: `restaurarCampo` arma el payload, y antes de escribirlo corre el
documento resultante por el **mismo** `actividadFormSchema` que usa el guardado
(`issuesDeRestauracion`), bloqueando los rechazos que la restauración introduce.
Lo que lo hacía P1 era `estado`: «Restaurar → Estado» sobre una versión que decía
`publicado` publicaba salteando el nivel entero —y con él esta misma guarda de la
etiqueta, la sede incompleta y el slug `-copia`—, con rebuild marcado. Las guardas
puntuales se quedan igual: son un piso más fino, no un duplicado. Ver
[`06-decisiones.md`](06-decisiones.md) → D-540.

**De `/opciones/{campo}` salen `slug`, `label` y —desde D-150— `tono`** (§4.4). La proyección
se escribió **antes** que su consumidor —B-212 antes que B-106— y eso era a
propósito: el camino corto al implementar el índice es volcar `valores` tal cual, y
con eso entran los cinco campos de arriba sin que nadie lo haya decidido. Escribir
la whitelist primero es lo que evita que la decisión la tome un spread.

**Y funcionó**: cuando B-106 y después B-227 llegaron a consumirla, los chips del
sitio salieron con `slug` y `label` porque no había otra cosa que consumir. El
tercer campo, `tono`, entró **decidido** —con su motivo escrito en D-150, su guarda
en el productor y su fila en el barrido de centinelas—, que es la diferencia entre
agregar un campo público y que se agregue solo.

**Ojo, y esto es lo que no se ve mirando un solo archivo: la misma decisión está
escrita en CINCO lugares**, porque el documento de taxonomía llega a cuatro
salidas por cinco caminos distintos.

| Camino | A qué salida | Qué puede leer | Por qué no se comparte |
|---|---|---|---|
| `opcionesPublicas` (`src/lib/toPublic.ts`) | 1 — `events.json` | `slug`, `label`, **`tono`** | emite objetos |
| `labelsDeOpciones` (`src/lib/vistaPreviaEvento.ts`) | 5 (el posteo) y la vista previa del evento | `slug`, `label` | emite un `Record<slug, label>`, que es otra forma |
| `cargarLabels` (`functions/etiquetas.js`, desde B-77) | 2 — el evento de Calendar de verdad | `slug`, `label` | `functions/` se despliega con su propio `package.json` y **no puede importar de `src/`** (D-20) |
| `etiquetasDelDetalle` (`src/lib/contenidoDelSitio.ts`) | 6 — la página de detalle y su JSON-LD | `slug`, `label` | corre en el build y arma otro `Record<slug, label>` |
| `tonosDeTipo` (`src/lib/listadoPublico.ts`), que en el build llama `tonosDelSitio` (`src/lib/contenidoDelSitio.ts`) | 1 (el HTML del listado) y 6 (la cabecera del detalle) | `slug`, **`tono`** | arma un `Record<slug, tono>`, que es la cuarta forma. Y es el único que **no lee el documento**: recibe `OpcionPublica[]`, o sea la salida de `opcionesPublicas` — la misma herencia que hace segura a la salida 7 |

**Eran tres, fueron cuatro desde B-270 y son cinco desde B-273.** El cuarto lo
encontró el `auditor-privacidad`: proyectaba bien, pero era el único sin nada que
nombrara qué podía leer — y es la salida que un bot cosecha primero. El quinto entró
con B-273, cuando el color de la categoría pasó a pintarse también en el detalle, y
**no es una decisión de privacidad nueva**: lee la salida 1 ya proyectada, no la
taxonomía cruda, así que estructuralmente no puede alcanzar `huellaCreador`, `usos`
ni `aprobada`. Se cuenta igual, porque un camino que no está en la tabla es uno que
nadie mira el día que cambie de entrada.

Son cinco copias de una decisión de privacidad, y la tercera **no se puede
unificar**: es el mismo caso que la copia de `CAMPOS_TAXONOMIA`, donde la respuesta
del repo es «un test que compare las listas, no un import imposible». Ese test
existe — `tests/clases-de-bug.test.ts`, clase de B-212 — y exige que cada camino lea
exactamente lo que su salida publica y nada más.

**`tono` es público, y de dos salidas** — era de una sola hasta B-273 (D-150, D-153). Es el matiz de la categoría, un
entero de 0 a 359 elegido de una lista de doce colores; el sitio lo necesita porque
pinta la cajita del tipo y **no lee Firestore** (§2.5), así que sin publicarlo la
elección no llegaría a ninguna pantalla. No dice quién lo eligió ni cuándo. Que sea
público **para el `events.json`** no lo vuelve legible para los tres caminos que
resuelven una etiqueta: ahí no tendría dónde ir, y leerlo sería el síntoma de que
alguien está por publicarlo en una salida que no lo pidió. Por eso la lista de
arriba es **por camino** y no una sola compartida — escribirla compartida habría
abierto los cinco de golpe por un campo que necesitan dos.

**Y la segunda salida no lo publica como número: lo publica como color.** La
cabecera del detalle recibe el `oklch(...)` ya resuelto en el view-model
(`DetallePublico.tipoColor`, D-153), y esa es la forma correcta: la plantilla no ve
las opciones, así que no puede derivarlo ni equivocarse de lista. El matiz crudo
sigue saliendo por una sola puerta, el `events.json`.

Dos guardas más del lado del que escribe, las dos del `auditor-privacidad`: solo
sale si `esTonoElegible` (un `999` escrito a mano en la consola de Firestore no
llega al archivo) y **solo se puede elegir para `tipo`**, que es la única lista que
el sitio pinta — el matiz de un barrio en el `events.json` sería un dato que ninguna
salida consume.

Quien mañana busque por qué `usos` no aparece en el evento de Calendar va a mirar
`opcionesPublicas`, que **no interviene en ese camino**. Por eso está la tabla.

Y las **no aprobadas no entran a los filtros** del sitio (§4.3). Se filtran con
`opcionesVisibles` sin `uid`, que es la regla ya existente y no una copia: el matiz
de D-30 sigue valiendo — se filtra lo *elegible*, nunca la lista con la que se
*resuelve* un slug a su etiqueta, porque una actividad publicada puede tener
guardada una opción pendiente y el sitio tiene que poder mostrar su nombre.

**Y en el sitio eso son dos mapas de etiquetas, no uno** (B-227). La primera
versión derivaba los dos del `events.json` —o sea, de la lista ya filtrada— y con
eso la página de detalle de una actividad con una opción pendiente mostraba «Con
Beca Parcial» desSlugeado en vez de «Con beca parcial»: exactamente el síntoma que
D-30 existe para evitar, y que el evento de Calendar no tiene porque
`cargarLabels` lee `/opciones/*` entero. Lo encontró el `auditor-privacidad`.

| Quién resuelve | Con qué lista | Por qué |
|---|---|---|
| los **chips** del filtro y las tarjetas (`etiquetasDelListado`) | filtrada | §4.3 — ofrecer un chip *es* publicar vocabulario sin validar. Y tiene que ser el mismo mapa que usa la island, o la tarjeta cambiaría de texto al hidratar |
| la **página de detalle** (`etiquetasDelDetalle`) | sin filtrar | D-30 — resolver no es ofrecer: acá se traduce un slug que esa actividad **ya tiene guardado**, igual que el evento de Calendar |

No publica vocabulario de más: la página muestra la etiqueta del slug que usa esa
actividad, no una lista de opciones elegibles.

`libro` **sí** sale, título y autor, a las dos salidas públicas: es el dato central
de una presentación, del mismo orden que el título de la actividad, y entra también
al `searchText` para que buscar la obra encuentre la actividad (DEC-1, **D-126**). A
GA4 va solo `tiene_libro`, un booleano: el título es texto libre.

`inscripcion.completo` **sí** sale a las dos salidas públicas y **no** entra al
`searchText`. Y el canal de inscripción **sigue saliendo con el cupo completo**, por
decisión del dueño: siempre hay lista de espera, y esconderlo convierte una baja en un
lugar que se pierde (B-97, **D-127**).

`modalidades` **sí** sale, **menos las fechas**: la lista entera con la modalidad
de cada fila y su lugar (B-224, **D-130**). Es lo que el sitio necesita para decir
«los martes presencial en Villa Crespo, los jueves por Meet». `modalidadPublica`
enumera la sede campo por campo en lugar de copiarla con un spread, y no es
cosmético: la sede viaja **adentro de un array**, y la poda de `autoguardado.ts`
deja pasar los arrays a propósito. La otra mitad de esa guarda es que
`formADocumento` también enumera, así que una clave de más no llega ni a Firestore.

Y en el **índice del listado** (`eventsJson.ts`, la tercera proyección) entran
solo los **valores** de `modalidades` —`presencial`, `virtual`, `hibrido`—, que es
lo que el filtro del sitio necesita: las sedes de cada fila quedan en el detalle y
la ventana no sale. Su celda está fijada en el barrido, con el caso que lo dice
por su nombre.

**Con una excepción desde B-966, y conviene que esté acá y no solo en el código:**
los **tres slugs de lugar** de cada fila —provincia, barrio, ciudad— sí entran, en
la clave `zonas`. El nombre de la sede, la dirección, las indicaciones y las
coordenadas de las filas que no son la principal siguen sin entrar. Lo que se
sirve en lote es geografía de taxonomía, que es lo que el riel filtra y lo que la
salida 6 ya publica entera; sin eso, una actividad presencial en dos ciudades se
filtraba por una sola.

**El barrido no lo habría atrapado**, y por eso está escrito: `zonas` lleva los
mismos valores que `sede`, que ya están permitidos, así que los centinelas
coinciden. La red no puede decidir esto por nosotros — lo que la red sí cuida es
que la **forma** de `zonas` sean tres listas de slugs y nada más
(`tests/eventsJson.test.ts`).

`inscripcion.destino` **sí** sale: es el canal de inscripción. El §5.1 advierte
que un WhatsApp personal ahí queda expuesto a bots — conviene un número de
trabajo o un `wa.me` con mensaje precargado. El formulario lo dice en la ayuda
del campo.

## El texto para redes SÍ es una salida, y es la más irreversible

**Este documento se molestaba en explicar que la vista previa no es una salida y
que el borrador autoguardado tampoco, y se olvidaba de la que sí lo es.** El
`auditor-privacidad` lo encontró el 2026-08-27 y el hallazgo es de mapa, no de
código: quien auditara con este archivo en la mano contaba cuatro salidas y hay
**cinco**.

`src/lib/textoRedes.ts` (B-95) arma el texto que se copia y se pega en Instagram.
Es la salida de la que **no se puede volver**: un `events.json` se rebuildea, un
evento de Calendar se edita, un issue se borra — un posteo ya está capturado.

El módulo es de los más cuidadosos del repo, y por eso no hay hallazgo de código:
`ActividadParaRedes` es un `Pick` explícito y no la actividad entera, y
`tests/textoRedes.test.ts` tiene barrido de centinelas más una guarda de forma
sobre ese `Pick`.

**La tabla campo por campo vive en el docblock de `src/lib/textoRedes.ts`, y esa
es la autoritativa** — once filas, cada una con su motivo. No se copia acá a
propósito: dos copias de una tabla de privacidad es exactamente el problema que
D-20 evita en otro lado, y la copia que envejece siempre es la del documento.

Lo único que conviene tener escrito de este lado, porque es la regla que
sorprende:

**`online.url` no sale al posteo nunca, ni con `urlPublica: true`.** El desvío de
D-15 vale **solo para las salidas 1 y 2** —donde quien tilda la casilla ve un texto
que dice qué hace— y no se extiende a un posteo abierto.

Ojo con no leer eso como que el flag alcanza en las otras: a la **3** no llega
porque `actividadParaIssue` devuelve `{ titulo, slug }` y nada más, y a la **4** no
llega porque va `url_publica` como **booleano** — la salida más estricta, donde no
sale contenido ni con permiso del dueño. Las tres son "no, nunca"; lo que cambia es
por qué.

Y el que se lee al revés de lo que uno espera: **`difusion.arrobar` sí sale**, y
es su razón de existir — el campo se creó para este texto. Lo interno de
`difusion` es `notas`, que no sale.

Y sale con **otro criterio** que los dos Instagram de la actividad: no se
normaliza, porque puede ser una cuenta de otra red. Qué campo de Instagram usa
qué criterio —corregir, frenar o no normalizar—, con qué alfabeto y qué pasa
con lo que no se reconoce está en una sola tabla:
[`03-modelo-de-datos.md` § «Los campos de Instagram, campo por campo»](03-modelo-de-datos.md#los-campos-de-instagram-campo-por-campo-b-1191)
(B-1191).

## El bucket de Storage es una salida pública más (B-167, DEC-7)

Hasta acá las salidas del §5 eran **siete**: el `events.json`, el evento de Calendar,
el issue de GitHub, GA4, el texto para redes, la página de detalle y la cartelera.
El bucket es una **octava**, y es distinta de las otras siete en algo que conviene
tener presente: no pasa por `toPublic` ni por ninguna proyección, porque **no son
campos, son bytes**. Lo que se sube es lo que se publica.

(No entra a la tabla numerada de arriba porque esa tabla enumera *proyecciones*
—quién decide qué campo sale— y acá no hay ninguna: el objeto se sirve tal cual.
Lo que la gobierna son `storage.rules` y lo que el panel le saca al archivo antes
de subirlo.)

Dos consecuencias que están decididas, no heredadas:

- **Una imagen sube pública, y sube antes de que la actividad se publique.** Se
  puede cargar una imagen en una actividad en `borrador`, y desde ese instante
  cualquiera con la URL la puede pedir. `estado` no gobierna esta mitad del
  contenido. Es la contra de haber elegido subir **antes** de guardar —que a su
  vez es lo que hace que el path no pueda llevar el id de la actividad, D-131
  §1— y es aceptable porque la URL no es adivinable: el nombre es un uuid y
  **listar el prefijo está prohibido** (ver abajo).
- **Un objeto no se despublica al instante.** Quitar la fila de la galería lo
  saca del documento, no del bucket. Desde **B-221**, la Function programada
  `limpiarImagenesHuerfanas` (`functions/imagenes-limpieza-trigger.js`, cada 24
  horas) cruza los `storagePath` que las actividades referencian contra los
  objetos de `imagenes/` y `miniaturas/`, y borra los que ya nadie referencia
  — con un margen de gracia de 72 horas, así que **no** es un despublicado
  inmediato: quien tenía la URL guardada la sigue pudiendo pedir hasta que
  corra el barrido siguiente. Si hay que bajar una imagen de urgencia, sigue
  siendo borrar el objeto a mano (`gcloud storage rm`) o esperar al barrido.

**`get` sí, `list` no**, y esa distinción es lo que sostiene todo el argumento de
B-206 #1. Si el prefijo se pudiera enumerar, la opacidad del path no compraría
nada —no hace falta adivinar un uuid si te dan la lista— y adentro están también
las fotos de los borradores. **No alcanza con no escribirlo:** `allow read`
incluye `get` **y** `list`, y con `read: if true` un `listAll()` anónimo devolvía
el bucket entero. Se comprobó contra el emulador, no se dedujo, y desde entonces
las reglas dicen `allow get: if true` y `allow list: if esAdmin()`, con su caso en
`tests/storage-reglas.integracion.test.ts`.

Y tres cosas más que hacen que no filtre nada de más:

- **`storage.rules` es la mitad que el schema no puede dar** (DEC-7b). El panel
  valida tipo y tamaño, y abajo del panel hay una consola de navegador con el SDK
  cargado: cualquiera con el claim `admin` podría llamar a `uploadBytes` con un
  archivo de 80 MB. Las reglas verifican **de nuevo** el tamaño (3 MB), el tipo
  (JPG o PNG) y la forma del nombre. Lo que **no** pueden verificar es el tope de
  4 imágenes por actividad: una regla de Storage evalúa una operación sobre un
  objeto y no puede contar los de un prefijo. Ese tope vive solo en el schema, y
  su peor caso es una actividad con cinco imágenes que el panel no deja guardar.
  Lo verifica `tests/storage-reglas.integracion.test.ts`, **subiendo de verdad**
  contra el emulador: las reglas son un lenguaje que evalúa un motor que no es el
  nuestro y no hay forma honesta de probarlas sin ejecutarlas.
- **El panel le saca los metadatos al archivo antes de subirlo**
  (`sinMetadatos`, en `src/lib/imagenes-archivo.ts`). Una foto de celular lleva
  las coordenadas GPS del lugar donde se sacó, y muchos talleres pasan en la casa
  de alguien: eso es un dato personal de un tercero, y una vez publicado no se
  puede despublicar. Se saca sin recomprimir —los píxeles salen byte por byte
  iguales— y se verifica **sobre los bytes de salida**, no confiando en la
  función. DEC-7d le da ese trabajo a la Function, y sigue siendo así: la Function
  es la que no se puede saltear, igual que las reglas frente al schema. Lo que se
  agregó acá es la primera capa, porque entre las dos tajadas hay imágenes propias
  públicas y el hueco no podía quedar abierto.
  **Y desde B-869 los dos formatos se limpian con lista blanca** (D-620): del
  JPEG se conserva lo **estructural** —la tabla B.1 del spec, que está cerrada:
  SOF, DHT, DQT, DNL, DRI, DHP, EXP, SOS, RSTn, TEM— y de todo lo demás solo lo
  que la lista reconoce **por su firma**: `JFIF\0` (y solo sin thumbnail
  embebido), `ICC_PROFILE\0` y `Adobe`, los tres que cambian cómo se ve la
  imagen. Se va el resto **de los segmentos anteriores al primer SOS**,
  incluidos los que la lista negra anterior no nombraba (el APP11 de C2PA, el
  APP2 del índice MPF) y los marcadores reservados. Lo de «anteriores al primer
  SOS» es literal y está abierto: un APPn intercalado **entre scans** de un
  JPEG progresivo no pasa por la lista en ninguno de los dos runtimes —lo
  atrapa el barrido si lleva una de las cinco marcas, y se rechaza en vez de
  sanearse—; el motivo de no cerrarlo acá está en D-620 § «Lo que queda
  abierto». **El
  residuo declarado es el perfil ICC**: no lleva ubicación, pero su header
  lleva una fecha de creación y sus tags `cprt`/`desc` son texto libre, así que
  un perfil custom puede llevar un nombre — se acepta porque los perfiles de un
  teléfono son enlatados y la alternativa es publicar la foto con los colores
  cambiados.
- **Y desde el 2026-09-02 existe la segunda capa: la Function** (`optimizarImagen`,
  B-220 / D-175). Las dos se quedan, y no es duplicación: el panel se puede
  saltear abriendo la consola del navegador, la Function no. Tres cosas que
  conviene tener escritas de cómo saca los metadatos:
  - **`sharp` descarta todo por defecto.** No hay que pedirle que saque el EXIF;
    hay que tener cuidado de **no pedirle que lo deje** (`withMetadata`,
    `keepExif`, `keepMetadata`). La mutación que cambia `.keepIccProfile()` por
    `.keepMetadata()` está probada y muere.
  - **`.rotate()` sin argumentos, y es obligatorio.** Aplica la orientación del
    EXIF **antes** de descartarlo. Sin eso, sacarle el EXIF a una foto sacada con
    el teléfono de costado la publica girada 90 grados: el dato que decía cómo
    mostrarla se fue y el píxel nunca se movió. Es un bug de privacidad que se
    disfraza de bug visual.
  - **El perfil ICC se conserva**, misma decisión que el panel toma con el
    `0xE2` que arranca con `ICC_PROFILE\0` (la lista blanca compartida de
    B-869): descartarlo cambia los colores. **Con un residuo declarado**
    (D-620): un perfil de color no lleva ubicación, y los enlatados que emite
    un teléfono no llevan nada más, pero uno **custom** puede llevar la fecha
    de creación del perfil y un nombre en `cprt`/`desc` — y acá es donde se
    materializa, porque `.keepIccProfile()` lo re-embebe después de
    recomprimir. Se acepta porque la alternativa es publicar la foto con los
    colores cambiados; el tope de bytes quedó en el BACKLOG.
  - **Se reemplaza el original aunque no ahorre un byte** si traía metadatos. El
    corte por ahorro de bytes es una optimización; el de metadatos es una
    garantía y manda sobre el otro.
- **Solo JPG y PNG se pueden subir**, aunque la galería sepa mostrar también WebP
  y AVIF de otros sitios. Esos dos contenedores llevan EXIF/XMP y todavía no hay
  quien se lo saque: aceptarlos sería justamente publicar las coordenadas.

  **B-220 decía que volvían con la Function, y no volvieron** (D-175). El
  argumento del ítem era que la Function recomprime todo y por lo tanto los hace
  seguros, y no alcanza: el objeto es público **desde el instante en que se sube**
  (`allow get: if true`) y la Function corre unos segundos después. En esa ventana
  un WebP con GPS es una URL pública con las coordenadas de una casa particular.
  Vuelven recién con una zona de subida privada — **B-322**.

## El contador de los banners no es una salida, pero recibe del público (B-2231)

`contarVidriera` (`functions/contador-de-vidriera.js`) es la segunda `onRequest`
abierta del proyecto, y la primera que **escribe** algo que manda un anónimo:
los contadores de `/publicidadMetricas`. Lo que la hace aceptable:

- **Qué se guarda:** por día argentino y banner, `{ dia, bannerId, campanaId,
  impresiones: {lugar: n}, clicks: {lugar: n} }`. **Ni IP, ni user-agent, ni la
  página, ni la hora, ni cookie**: el user-agent se lee para descartar bots y no
  se escribe. `tests/publicidad-contador.test.ts` exige que cada documento tenga
  esas cinco claves y nada más.
- **Qué se acepta:** `POST` del `Origin` del sitio (`ORIGENES_PERMITIDOS`, la
  misma lista de la verificación del navegador), un cuerpo de hasta 160 bytes con
  exactamente `{t, b, s}`, y un banner vigente en ese lugar. Lo demás es 4xx o un
  204 que no cuenta.
- **Qué se acepta, el origen** (B-2239): el `Origin` de la lista, o —si el
  navegador lo manda `null` por el `no-referrer`— un `Sec-Fetch-Site:
  same-origin`, que una página de otro sitio no puede falsificar.
- **Qué no impide:** que alguien infle los números mandando señales a mano desde
  muchas IP. Lo acotan **un tope por IP y por minuto** (B-2239: un `Map` en la
  memoria de la instancia con entradas de un minuto; la IP sale de
  `fastly-client-ip`, y **el código no la escribe ni la loguea**; la memoria tiene
  techo. Ojo: el registro de pedidos de Cloud Run sí la anota, como la de cualquier
  pedido, y por eso el aviso no dice «ni datos tuyos». Un segundo tope, más alto,
  va por el salto que agregó el balanceador de Google —que un pedido directo a la
  URL de la Function no puede falsificar como sí puede `fastly-client-ip`—), el tope global por instancia y `maxInstances: 2`; y
  el reporte acota los clics a las vistas por banner, lugar y día y marca los
  días anómalos. Por eso los números se presentan como **mínimos estimados** y
  nunca como exactos.
- **Del lado del navegador** (`src/lib/publicidad/medicion.ts`): una vista es la
  mitad del banner a la vista durante un segundo; una vista y un clic por banner y
  por página, marcados en `sessionStorage` (en memoria si no hay). El link es
  directo: la señal va por un `fetch` con `keepalive`, **sin `Referer` ni
  credenciales** (B-2239; con `sendBeacon` viajaba la URL entera de la página,
  búsqueda incluida, y Cloud Run la logueaba con la IP), y no hay redirección.
- **No pasa por el consentimiento** (D-1280, B-2238): cuenta también a quien
  rechazó Google Analytics, y por eso el aviso de cookies lo nombra («Los banners
  cuentan vistas y clics sin cookies, y de eso se guarda solo el total por banner y
  por día») en vez de prometer «ninguna
  medición». `tests/promesas-sobre-datos.test.ts` ata la frase al comportamiento.

## La vista previa del panel no es una tercera salida

La vista previa del evento (B-12) muestra el evento armado por
`construirEvento`, **la misma función que lo publica** (D-20). No puede mostrar
de más (haría creer que se publica algo que no se publica) ni de menos (genera
desconfianza): es el mismo texto.

`tests/vistaPreviaEvento.test.ts` lo fija para los tres casos sensibles: el link
privado de la reunión, la difusión interna y la URL del material privado.

Y de paso la vista previa **avisa** cuando el link de la reunión va a salir: es
el último lugar donde se puede notar antes de publicar. Desde B-224 el aviso mira
**todas** las formas de cursar y no la derivada: con dos filas virtuales, mirar
solo la primera dejaría sin avisar un link público cargado en la segunda.

## El borrador autoguardado tampoco es una salida (B-191, D-122)

El formulario se persiste solo en el navegador de quien está cargando. **Es la
única cosa que el panel guarda fuera de Firestore que es contenido**: todo lo
demás que vive en el navegador son marcas (qué novedad se leyó, qué acordeón se
abrió, qué versión se vio, con qué forma se dibuja el formulario —B-814—, en qué
formato se tipean las horas —B-889—, con qué vista se pinta un reparto del
tablero).

Esa distinción es la que decide **cómo se llama la clave**, y por eso está escrita
acá y no solo en cada módulo: el borrador lleva la huella del uid porque es
contenido de una persona; una marca no la lleva, y su clave es fija
(`agenda:vista-del-panel`, `agenda:grafico:*`, el prefijo de secciones). Si algún
día una marca empieza a guardar algo que alguien tipeó, deja de ser una marca y le
corresponde el tratamiento del borrador.

### Las marcas, una por una — B-821

La lista es **normativa y exhaustiva**: `tests/clases-de-bug.test.ts` la deriva de
acá y del fuente, y falla en los dos sentidos —una marca nueva que no esté en la
tabla, o una fila que ya no exista en el código—. Antes esta sección nombraba tres
«a modo de ejemplo», y esa era la parte débil: la **cuarta** marca nacía sin
ninguna afirmación, que es la forma exacta del «se acordaron de sanear los cinco
campos que había».

| Clave | Qué guarda | Dónde |
|---|---|---|
| `agenda:vista-del-panel` | con qué forma se dibuja el formulario, `pc` o `celular` (B-814) | `lib/vistaDelPanel.ts` |
| `agenda:formato-de-hora` | en qué formato se tipean las horas, `24` o `12` (B-889, D-720) | `lib/formatoDeHora.ts` |
| `agenda:grafico:` | con qué vista se pinta un reparto del tablero (B-701) | `lib/vistaDeGrafico.ts` |
| `agenda:campos-de-la-placa` | qué filas lleva la placa de una actividad: una lista de `CAMPOS_DE_LA_PLACA`, sin nada tipeado (B-2227) | `lib/placas.ts` |
| `agenda:seccion:` | qué acordeón del formulario quedó abierto | `components/campos/Seccion.tsx` |
| `agenda:version-recargada` | qué versión del bundle ya se recargó, para no recargar en loop | `components/admin/useVersionPublicada.ts` |
| `agenda:analitica:perfil` | el perfil de medición del panel | `lib/analytics.ts` |
| `agenda:consentimiento-analitica` | si quien visita el sitio aceptó la analítica | `lib/analyticsSitio.ts` |
| `agenda-literaria:novedad-vista` | qué novedad del panel ya se leyó | `lib/novedades.ts` |
| `agenda:favoritos` | qué fichas del sitio guardó quien visita: `{ v, tipo, slug, guardadoEn }` (B-848) | `lib/guardadosDelSitio.ts` |
| `agenda-literaria:borrador:` | **contenido** — el formulario a medio cargar (D-122) | `lib/formulario/borradoresDelNavegador.ts` |
| `agenda:busquedas` | **contenido del visitante** — sus búsquedas guardadas: `{ v, nombre, url, guardadoEn }`, y el `nombre` lo escribe él (B-848) | `lib/guardadosDelSitio.ts` |

Las ocho primeras son marcas: clave fija —o un prefijo cerrado, con el sufijo
saliendo de un vocabulario del propio módulo— y valor de un enum o un contador.
`agenda:favoritos` es la novena y también es una marca, aunque no lo parezca: lo
que guarda son **slugs de actividades publicadas**, o sea identificadores que ya
son públicos, más un tipo de una lista cerrada y una fecha. Nada de eso lo tipeó
nadie.

Las dos últimas son contenido, y **no son el mismo caso** — B-848 abrió una clase
que hasta ahora no existía (la fila de `agenda:favoritos` va **antes** del borrador
justamente para que este corte sea el de la tabla y no una lista aparte):

| | `agenda-literaria:borrador:` | `agenda:busquedas` |
|---|---|---|
| de quién es | de un **admin**, con dos cuentas posibles en la misma máquina (D-57) | de quien visita, y **no hay cuentas**: no hay a quién distinguir |
| de qué habla | de datos del panel, con `difusion`, `inscripcion.destino` y `online.url` adentro | de un filtro del listado, y el texto libre es el nombre que él le puso |
| huella del uid en la clave | **sí** — si no, la cuenta B recibe el borrador de la A | **no hay uid**: el sitio público no tiene login, que es la decisión entera de B-848 |
| plazo de vencimiento | **30 días** — un borrador viejo aplicado sobre un formulario nuevo parece bueno | **ninguno**, y es deliberado: una búsqueda guardada no se «aplica» sobre nada, y borrarle a alguien lo que guardó es perder un dato que **no tenemos cómo devolverle** |

O sea que la regla de arriba —«si una marca empieza a guardar algo que alguien
tipeó, le corresponde el tratamiento del borrador»— sigue valiendo en lo que
importa (es contenido y se dice que lo es) y **sus dos mecanismos no se pueden
copiar acá**, porque los dos suponen una cuenta y un documento de respaldo en
Firestore. Lo que reemplaza al plazo es el tope de veinte búsquedas, que
**rechaza** en vez de descartar la más vieja (`MAXIMO_BUSQUEDAS`).

Y hay algo que estas dos claves tienen y ninguna de las ocho anteriores: **se leen
para pintar un `href`**. El `url` de una búsqueda guardada y el `slug` de un
favorito terminan en un enlace, así que se validan al leer como si vinieran de la
query string — `esRutaGuardable` exige una ruta interna (nada de `javascript:`,
nada de `//otro.sitio` protocolo-relativo) y `esSlugGuardable` el alfabeto que
produce `slugify`. Lo escribe nuestro código y lo puede editar cualquiera con la
consola abierta.

**Lo que el barrido NO puede ver, y conviene tenerlo escrito:** si el sufijo de un
prefijo sale de verdad de un vocabulario cerrado. Un test puede exigir que la clave
declarada sea un literal fijo —y lo hace—, pero no que lo que se le pega al final no
sea texto que alguien tipeó. Esa parte sigue siendo de quien revisa, y es
justamente la que convierte una marca en contenido.

Por qué no es una salida nueva:

1. **No sale del dispositivo.** No hay red en el camino: se escribe y se lee del
   mismo navegador, con clave **por admin y por formulario** — la huella del uid
   (`lib/huella.ts`, nunca el uid en claro) más el id de la actividad, o `nueva` /
   `copia` cuando todavía no hay documento.
2. **No pasa por la analítica.** El vocabulario de eventos solo acepta enums y
   contadores (§9 de este documento y `docs/09-analitica.md`), y un descuido acá
   sería la primera vía de fuga de texto libre del panel. `tests/autoguardado.test.ts`
   lee el código de `lib/formulario/autoguardado.ts` y de `useAutoguardado.ts`
   —con los comentarios afuera— y falla si aparece un `import` de `analytics`, un
   `medir(` o cualquier cosa de Firestore.
3. **No cambia lo que es público.** Lo guardado es una copia de lo que ya está en
   la pantalla de un panel que pide sesión con permiso de admin; y el borrador
   que se llegue a guardar en Firestore queda con `estado` no publicado, que las
   reglas del §5.3 ya mantienen fuera de una lectura anónima.
4. **Recuperar no puede publicar lo que estaba privado.** El borrador vive hasta
   30 días, así que un valor de hace tres semanas se aplica sobre el documento de
   hoy. El caso concreto: se destilda «mostrar el link sin inscribirse», no se
   guarda, se recupera a los veinte días y se publica — y el link de la reunión
   sale a `events.json` y a la descripción del evento (trampa 5). **Seis campos no
   se aplican tal cual:** los `calendarEventId`, que los escribe el backend
   (familia de B-80); los dos flags de publicación, que vuelven a `false`; y
   `estado`, el `slug` bloqueado y `sesiones[].cancelada`, que salen del documento
   de hoy —un borrador que decía `publicado` re-publicaba una actividad retirada a
   propósito—. La lista y el porqué de cada uno están en **D-124**, en un solo
   lugar: se quedó corta dos veces por estar repartida. El aviso de recuperación
   avisa cuando hay flags en juego, porque la casilla puede estar en una sección
   cerrada donde nadie la ve.

Lo que sí hay que tener presente: **es contenido en un dispositivo compartido**.
Mientras la sesión está abierta, el borrador queda ahí hasta que se descarta, se
guarda o pasan 30 días.

**Las dos salidas borran de verdad**, y las dos hubo que arreglarlas el 2026-08-26:

- **«Descartar»**, el botón del aviso de recuperación, borra la clave. Hasta ese día
  solo escondía el aviso, así que el borrador seguía en el navegador y volvía a
  ofrecerse al reabrir la actividad: el botón que esta sección presenta como la
  salida a mano no descartaba nada.
- **El fin de la sesión** borra todos: `alCambiarDeSesion` en el observador de auth,
  más `borrarTodosLosBorradores` antes del `signOut` en los dos botones «Salir». Sin
  eso el contenido sobrevivía al logout, en claro y bajo una clave predecible.

Con precisión, porque la diferencia importa: lo segundo lo garantiza **la sesión**, y
no los dos botones. Hasta B-203 lo garantizaban los botones —los dos únicos caminos
que llaman a `logout()`— y una sesión que terminaba sin un click (token revocado,
cuenta deshabilitada, logout en otra pestaña) volvía al login dejando los borradores
donde estaban.

**La condición es la transición y no el valor**, y eso no es un detalle de
implementación: el primer aviso de `onAuthStateChanged` es `null` mientras se
restaura la sesión guardada, así que borrar en cualquier `null` se llevaría lo que
alguien está escribiendo al abrir el panel — peor que la exposición residual, y
justo lo que el autoguardado vino a evitar. Se compara el uid anterior con el
actual: `null → uid` no borra, `uid → mismo uid` (refresco de token) tampoco,
`uid → null` y `uid → otro uid` sí. Ese último es el que se escapa con el predicado
ingenuo: `onAuthStateChanged` no garantiza pasar por `null` al cambiar de cuenta.

**Dos cosas que quedan afuera, asumidas y dichas:**

- Si la sesión se corta con la pestaña cerrada no hay observador corriendo, y el
  aviso siguiente es el de apertura, sin uid anterior — indistinguible del arranque
  normal, así que no borra. Esos borradores viven hasta que alguien los descarta,
  los guarda, entra con otra cuenta en ese navegador, o pasan 30 días.
- El borrado es por prefijo, o sea **de los borradores de este navegador** y no «de
  los míos»: el fin de sesión de una cuenta se lleva también los de la otra. Es el
  lado prudente del error —borra de más, no de menos— y para este panel es lo
  deseable, pero no es lo que el nombre sugiere.

## El link de la reunión: default privado, publicable a pedido

`online.urlPublica` **se respeta** desde el 2026-08-21 (D-15), en el
`events.json` y en la descripción del evento de Calendar.

Es un desvío consciente del §5.2 y del §7.4, que descartan la URL sin
condición. Lo decidió el dueño: el modelo del §3.1 tiene el flag y el
formulario su casilla, así que ignorarlo era prometer algo que no pasaba.

Tres cosas se mantienen porque son las que hacen que el desvío sea aceptable:

1. **El default es `false`.** Publicar el link es una acción deliberada por
   actividad.
2. **El formulario advierte** que un link de reunión público habilita
   zoombombing, en el propio checkbox.
3. **Sin URL cargada no se inventa el campo**, aunque el flag esté en true.

Si la actividad es un encuentro abierto sin inscripción, publicar el link tiene
sentido. Si tiene cupo, no: el link circula y el cupo deja de existir.

**Y la casilla dice a dónde sale** (B-240, D-158). Decía «Publicar el link en el
sitio», y en la página de detalle el link **no** sale ni con el flag en true
(D-139): la casilla prometía una pantalla que nunca lo muestra. Se corrigió el
texto y no el comportamiento, porque el argumento de D-139 es asimétrico — un
evento de Calendar se reescribe al destildar, un HTML indexado no se despublica.

**Y la cancelada que estuvo publicada es la misma salida 6, con el mismo barrido**
(B-110): `tests/barrido-de-salidas-publicas.test.ts` corre el barrido de centinelas
sobre ese caso con el link de la reunión publicado a mano —el peor combinado:
casilla tildada, actividad cancelada, página indexada para siempre— y con **la
misma** lista de permitidos, que es la afirmación: una cancelada publica ni más ni
menos que una viva. Mutación probada: copiar `online.url` en el view-model hace
fallar ese `it` igual que el de la actividad viva.

**Y la salida real es una sola: la descripción del evento de Calendar.** El ítem
B-240 decía «al `events.json` y al evento», y al `events.json` no va: `toPublic`
emite la URL (D-15) pero `entradaDeIndice` la descarta (D-129), así que el link
muere en la proyección y no llega a ningún archivo que el sitio publique — lo
fija el gate del build, que siembra `urlPublica: true` con un centinela y falla si
aparece en `dist/events.json`. La casilla, la guía y el aviso de campo faltante
dicen eso y nada más: prometer una salida que no existe invita al arreglo
equivocado, que sería agregarle la `url` al índice.

## La página «Suscribirse» publica la dirección del calendario — la pública

`/suscribirse` (B-230) imprime la dirección del `.ics` **a la vista**, para que se
pueda copiar y pegar en Outlook o en Thunderbird. Es correcto: esa dirección existe
para que la gente se suscriba y el calendario ya es público.

Lo que importa es **cuál** de las dos se imprime. Google publica dos direcciones del
mismo calendario:

```
.../ical/<id>/public/basic.ics              ← la que va
.../ical/<id>/private-<token>/basic.ics     ← nunca
```

La segunda **le da acceso de lectura al calendario entero a quien la tenga** y no se
revoca sin rotarla. Están a un path de distancia y se copian igual de fácil, y ahora
hay una página que muestra una dirección de calendario en pantalla: es el lugar más
probable donde alguien pegue la equivocada.

Tres redes, y ninguna es «acordarse»:

1. `src/lib/enlaces.ts` es el único lugar donde se arman, y **no sabe producir** la
   privada. `tests/enlaces.test.ts` falla si alguna de sus salidas contiene
   `private-`.
2. `tests/suscribirse.test.ts` exige que cada dirección de la página sea
   **exactamente una** de las que `enlaces.ts` produce. Una escrita a mano —aunque
   sea la buena— no pasa.
3. El mismo test barre el markup de la página y de sus componentes buscando
   cualquier `https://`, `http://` o `webcal://` escrito, y falla si encuentra uno.

Verificado sobre el HTML construido, no solo en los tests:

```bash
npm run build
grep -c 'private-' dist/suscribirse/index.html   # → 0
```

## Los reportes del panel salen a un repo público

El panel puede cargar bugs y sugerencias, y una Cloud Function los publica como
issue en `benoffi7/agenda-literaria`. Ese repo es **público** — verificado, no
asumido:

```bash
gh repo view benoffi7/agenda-literaria --json visibility   # → PUBLIC
```

Así que el issue es una tercera salida pública, junto con el `events.json` y el
calendario, y le aplican las mismas reglas.

| Qué | Sale al issue | Dónde queda |
|---|---|---|
| Título, descripción y pasos | sí, **filtrados** | completos en Firestore |
| Contexto técnico (navegador, ventana, ruta, zona horaria, versión) | sí | — |
| `reportadoPor.uid` / `reportadoPor.email` | **no** (D-32) | `/reportes/{id}` |
| Título y slug de la actividad referida | solo si está **publicada** (D-33) | `/reportes/{id}` |
| Id de la actividad referida | sí — es opaco | — |

El filtro (`redactar()` en `functions/reportes.js`) tapa **mails** y **links de
reunión** (zoom, meet, teams, jitsi, whereby, wa.me) en todo el texto libre. Es
la segunda defensa: la primera es que el formulario avisa, arriba de todo, que el
repo es público.

**Todo el texto libre incluye el título**, que es el `title` del issue y el
renglón que más se lee desde internet. Hasta el 2026-08-22 no pasaba por el
filtro: la tabla de arriba decía "filtrados" y valía para la descripción y los
pasos nada más (B-81 en [`BACKLOG.md`](BACKLOG.md) → Cerrados). Los tests que lo
sostienen están en `tests/costuras.test.ts`.

**Desde el 2026-09-02 el filtro no se aplica campo por campo, sino sobre la
salida armada** — el `title` y el `body` ya construidos, una vez cada uno
(B-137, D-197). Antes iba en cinco lugares sobre la entrada, y eso hacía que la
garantía dependiera de que quien agregara una interpolación se acordara: cuatro
valores ya se colaban crudos (el id del reporte, `actividad.slug`,
`reporte.actividad.id` y `severidad`). Ninguno filtraba nada —son ids y enums
acotados por `reporteValido()`— pero B-81 fue exactamente esa clase, y quedaba
abierta.

**Ojo con qué garantiza el filtro y qué no.** `redactar()` tapa dos patrones. Las
dos filas que dicen **no** en la tabla de arriba —`reportadoPor.uid` y
`reportadoPor.email`— no las protege el filtro: las protege la **enumeración**
del cuerpo, o sea que el issue elige qué interpola. Un uid interpolado saldría
entero. Eso lo sostiene `tests/clases-de-bug.test.ts` con un centinela que el
saneador **no** tapa (B-361), y hace falta que sea así: con un centinela
saneable, un campo que se cuela y se tapa deja el test verde igual que uno que no
se cuela, y los dos hechos se confunden. Se comprobó por mutación.

**Y el orden es sanear y después recortar** el título a 200 (B-362). No es
cosmético: `redactar` no acorta, **expande** —«link de reunión oculto» son 24
caracteres contra los 12 de un `http://wa.me`— así que un título al tope que las
reglas permiten (120) puede pasar de 200 al redactarse. Con el orden invertido,
ese caso publicaría un `https://us02web.zoom` cortado antes del dominio: medio
link de reunión, legible.

**El camino que quedaba abierto se cerró (B-363):** `desSlug()` corre **aguas
arriba** del filtro para `contexto.pantalla` y `severidad`, y le mete un espacio
al medio del patrón, así que `https://mi-org.zoom.us/j/x` sobreviviría legible
si llegara a colarse. `severidad` ya estaba acotada **por valor** en las
reglas; `contexto.pantalla` no lo estaba —las reglas validaban el juego de
claves del contexto, no sus valores— y desde el 2026-09-02 también lo está:
`reporteValido()` exige `d.contexto.get('pantalla', 'listado') in [...]` con
las cinco pantallas de `PANTALLAS` (`src/types/reporte.ts`). Los dos casos
—el intento de colarlo y las cinco pantallas reales aceptadas— están en
`tests/reportes.integracion.test.ts`.

La decisión sobre la actividad la toma la Function leyendo el documento, no el
panel: si dependiera del cliente, un panel viejo o modificado podría publicar el
título de un borrador.

**El PAT de GitHub no está en el cliente.** Si el panel llamara a la API de
GitHub, el token viajaría en el bundle de `/admin` y cualquiera podría escribir
en el repo. Por eso el panel escribe en Firestore y el token vive en Secret
Manager, accesible solo desde la Function (§5.4).

### Reglas de `/reportes/{id}`

```js
match /reportes/{id} {
  allow read: if esAdmin();
  allow create: if esAdmin() && reporteValido();
  // solo error → pendiente (B-31), o marcar/reabrir `resuelto` (B-580)
  allow update: if esAdmin() && (reintentoValido() || resueltoValido());
  allow delete: if false;
}
```

`reporteValido()` valida la **forma** del documento, no solo quién escribe:
conjunto exacto de campos, topes de largo (los mismos que el schema del
formulario), `reportadoPor.uid == request.auth.uid`, `creadoEn == request.time`,
y que nazca en `estado: 'pendiente'` con `intentos: 0` y `github: null`.

El motivo del último punto: el estado inicial es lo que decide si la Function
toma el reporte. Un documento que naciera "creado" quedaría muerto en Firestore
sin publicarse nunca, y uno que naciera con un `github` inventado apuntaría a un
issue ajeno.

`tests/reportes.integracion.test.ts` verifica cada uno de esos rechazos contra el
emulador, y `tests/reportes.test.ts` verifica que el issue armado a partir de un
reporte real no contenga el uid ni el mail.

### La única escritura del cliente sobre un reporte ya creado (B-31)

`reintentoValido()` habilita **una** transición: un reporte en `error` vuelve a
`pendiente` para que la Function lo tome de nuevo. Cinco condiciones, cada una
tapando una forma de hacer daño:

| Condición | Qué evita |
|---|---|
| `estado` previo es `error` | reintentar algo `enviando` o ya `creado` — así se crean dos issues del mismo reporte |
| `github` previo es `null` | lo mismo, en profundidad: si ya tiene número, no hay nada que reintentar |
| solo cambian `estado`, `intentos`, `error`, `actualizadoEn` | **editar el texto que va al repo público** por la puerta del reintento |
| `intentos == 0` | que el botón no haga nada: la Function ignora un reporte con los intentos agotados, que es el caso más común de un `error` |
| `actualizadoEn == request.time` | antedatar, igual que en la creación |

Borrar sigue prohibido: un reporte es el pedido de una persona y el panel no
tiene por qué poder hacerlo desaparecer.

**Lo borra el servidor a los seis meses de resuelto** (B-2213, decisión del dueño
del 2026-10-19): `borrarPropuestasVencidas` corre `barrerReportesResueltos` cada
día. Un reporte guarda el mail de quien lo mandó y su texto; el issue de GitHub
queda. Los no resueltos no se tocan.

`tests/reportes-reintento.integracion.test.ts` fija los siete casos contra el
emulador. Está en su propio archivo porque **carga en el emulador las reglas de
este checkout** antes de correr: el emulador sirve el `firestore.rules` del
directorio desde el que se lo arrancó, así que con varios worktrees a la vez un
test de reglas puede estar verificando el archivo de otra rama y dar verde sin
haber probado nada.

### La otra escritura del cliente: marcar/reabrir `resuelto` (B-580, D-310)

`resueltoValido()` es el mismo patrón que `reintentoValido()`, con `resuelto`
en vez del ciclo de vida de envío:

| Condición | Qué evita |
|---|---|
| solo cambian `resuelto` y `actualizadoEn` | colar cualquier otro campo —texto, `estado`, `github`— por esta puerta |
| `resuelto` está de verdad en el diff (`hasAny`) | una escritura que no toca lo que esta regla habilita |
| `resuelto` es booleano | un valor que no sea `true`/`false` rompería el filtro `!r.resuelto` del panel |
| `actualizadoEn == request.time` | antedatar, igual que en la creación y en el reintento |

A diferencia del reintento —una transición de un solo sentido,
`error`→`pendiente`— acá no hay condición sobre el `resuelto` previo: marcar
resuelto y reabrir son la misma escritura en las dos direcciones, y el botón
del panel («Marcar resuelto» / «Reabrir») manda el valor que corresponda.

**No hay sync desde GitHub.** El dueño descartó (B-30, "dejamos como está")
que cerrar el issue marque el reporte solo; `resuelto` lo decide un admin a
mano desde el panel. Detalle y motivo completo en **D-310**.

`tests/reportes-resuelto.integracion.test.ts` fija los casos contra el
emulador, con el mismo patrón de archivo propio que `reportes-reintento` (carga
las reglas de este checkout antes de correr).

## Analítica del panel

El panel manda eventos a GA4 (ver [`09-analitica.md`](09-analitica.md)). Es una
tercera salida además del `events.json` y del calendario, y la más estricta de
las tres: **acá no sale contenido, nunca, ni con permiso del dueño.**

### Qué se manda

Solo datos derivados: enteros, booleanos, valores de vocabularios cerrados, y
**rutas de campo** del schema (`arancel.tipo`, `sesiones.N.fin`).

Se mide *que* un campo falló validación y *cuál* campo. Nunca *qué* se escribió.

### Qué NUNCA sale

| Qué | Nota |
|---|---|
| Cualquier valor de cualquier campo | títulos, descripciones, temas, lecturas, notas |
| `inscripcion.destino` | el mail o teléfono de inscripción **sí** va al JSON público, pero no a analítica: acá no aporta nada |
| `online.url` | ni siquiera con `urlPublica: true`. El desvío del D-15 aplica al JSON y al calendario, no a esto |
| `difusion` | trabajo interno |
| `material.items[].url` y `titulo` | |
| `sede.direccion`, `sede.nombre`, `indicaciones` | |
| Handles de Instagram, webs, `imagenes[].url` y `imagenes[].epigrafe` | |
| `createdBy` / `updatedBy`, el uid y el mail del usuario logueado | ni crudos ni hasheados |
| El mensaje de un error | `formADocumento` tira `Fecha inválida: "<lo tipeado>"`: el mensaje *es* contenido. Sale la etiqueta `fecha-invalida` |

### Cómo se garantiza

Es el mismo criterio del §5.2 y de `toPublic.ts`: **se manda una proyección
deliberada, no el objeto.** Acá la proyección es una whitelist en las dos
direcciones (`construirEvento`, en `src/lib/analytics-eventos.ts`):

1. Un **nombre de evento** no declarado no manda nada.
2. Un **parámetro** no declarado en ese evento se descarta.
3. Cada parámetro declarado tiene un sanitizador, y **no existe un sanitizador
   de texto libre**: entero, booleano, enum cerrado, ruta del schema, o lista de
   esos. Un string fuera de su vocabulario se reemplaza por `otro`.
4. El único que no sale de un enum ni del schema es `version`, y va contra un
   **formato verificado**: semver de tres números más, como máximo, un sufijo que
   arranca alfanumérico y sigue con `[0-9A-Za-z.-]` hasta 40 caracteres. No entra
   un espacio, ni un acento, ni `@ : / ?`, así que un título, un mail, un handle
   o un link no pueden pasar por ahí; lo que no matchea viaja como `otro`. El
   formato es exactamente el que produce `scripts/version.mjs`, y que los dos
   lados no se separen lo verifica `tests/version.test.ts` (B-88 · D-98).

La consecuencia es la propiedad que importa: **no depende de que cada punto de
medición se acuerde de filtrar.** Un `medir()` mal escrito que pase el
formulario entero produce un payload vacío, no una fuga.

El identificador que distingue a las personas que cargan es un valor **aleatorio**
generado en el navegador y guardado en `localStorage`, no el uid ni el mail, y
tampoco un hash de ellos.

**Y el motivo no es cuántos admins hay** (eran dos, desde el 2026-09-08 son
cuatro): un hash no anonimiza, **renombra**, y lo que decide si se puede revertir
es que el conjunto de entradas sea **enumerable**. Acá lo es por construcción —son
las cuentas con claim `admin`, una lista finita, conocida y que crece de a una—,
así que revertirlo es hashear cada candidato y comparar, y sumar una cuenta no lo
encarece. **No existe un número de admins a partir del cual hashear el mail pase a
ser anonimizar** (D-57, reescrito con B-811 justamente porque la redacción anterior
contaba admins y sugería un umbral que no existe).

### Cómo verificar

`tests/analytics-privacidad.test.ts` es el equivalente, para la analítica, del
test que verifica que el link de Zoom no sale al calendario. No confía en la
intención del código: arma el payload y busca el dato adentro.

```bash
npx vitest run tests/analytics-privacidad.test.ts
```

Qué verifica:

- Un formulario con **centinelas** en cada campo de texto —incluidos el link de
  la reunión, la difusión interna, la URL del material privado, el uid y el mail
  del admin— metido como parámetros de **cada** evento declarado: ningún
  centinela aparece en ningún payload.
- Un centinela en **cada parámetro declarado de cada evento**, uno por uno. Es la
  garantía estructural: si mañana alguien agrega un parámetro que acepte texto
  libre, el test falla sin que haya que acordarse de escribirle un caso.
- Que ningún valor de parámetro sea un objeto o un array (un valor anidado podría
  esconder contenido), y que todo string esté en un vocabulario cerrado.
- Que los issues **reales** de zod sobre un formulario roto produzcan rutas de
  campo reconocidas, y no valores.
- Que con los emuladores prendidos la analítica esté apagada.

Sobre el sistema real, lo que corresponde es el DebugView de GA4: mirar evento
por evento lo que llega y confirmar que no hay un parámetro de más. Está en
[`09-analitica.md`](09-analitica.md).


## Autorización

### Reglas de Firestore

> **El porqué de cada regla está en [Las reglas, comentadas](#las-reglas-comentadas-b-2237)**,
> al final de este documento (B-2237, D-1281). `firestore.rules` lleva una o dos
> líneas por bloque con el título y las D/B; la prosa larga vive allá.

```js
function esPublicador() {                                       // B-888
  return request.auth != null && request.auth.token.get('publicador', false) == true;
}
function esAdmin() {
  return request.auth != null
    && request.auth.token.get('admin', false) == true
    && !esPublicador();          // B-888 — el orden de las guardas, ver abajo
}
function esDelPanel() { return esAdmin() || esPublicador(); }

match /usuarios/{uid} {          // B-888 — el mail de cada cuenta del panel
  allow read:   if esAdmin() || (esPublicador() && uid == request.auth.uid);
  allow create, update: if esDelPanel() && uid == request.auth.uid && usuarioValido();
  allow delete: if false;        // el registro sobrevive al claim
}
match /actividades/{id} {
  // D-128 — antes: || resource.data.estado == 'publicado'
  allow read:   if esAdmin() || (esPublicador() && esSuya());
  allow create: if esAdmin() || (esPublicador() && naceSuya() && firmaPropia());
  allow update: if esAdmin() || (esPublicador() && esSuya() && dueñoIntacto() && firmaPropia());
  allow delete: if esAdmin() || (esPublicador() && esSuya());
  match /versiones/{version} {
    allow read:  if esAdmin();   // el historial NO es del publicador (B-888)
    allow write: if false;       // solo el Admin SDK
  }
}
match /opciones/{campo} {
  allow read:  if true;          // los chips de filtro del §4.4
  allow write: if esAdmin();     // compartido: el publicador no escribe directo; crea por la callable (B-893)
}
match /reportes/{id} {
  allow read:   if esAdmin();    // lleva `reportadoPor.email` de otra cuenta
  allow create: if esAdmin() && reporteValido();
  allow update: if esAdmin() && (reintentoValido() || resueltoValido());
  allow delete: if false;
}
match /sistema/{doc} {
  allow read:  if esAdmin();
  allow write: if false;         // solo el Admin SDK
}
match /propuestas/{id} {         // B-830
  allow read:   if esAdmin();    // lleva el contacto de quien propuso
  allow create: if esAdmin() && propuestaValida();   // ← el `esAdmin()` sale con B-836a
  allow update: if esAdmin() && revisionValida();    // solo `estado` + `revision`
  allow delete: if false;       // la borra la Function de retención (DEC-13)
}
match /fotosDelCatalogo/{mes} {  // B-378 — la foto mensual del tablero
  allow read:   if esAdmin();    // conteos, sin ninguna actividad nombrada
  allow create: if esAdmin() && fotoValida();   // mes AAAA-MM == id, 4 claves, tomadaEn == request.time
  allow update, delete: if false;               // una serie corregible para atrás no es una serie
}
match /anunciantes/{id} {        // B-2231 — el contacto de un anunciante es de un tercero
  allow get, list, delete: if esAdmin();
  allow create, update: if esAdmin() && formaDeAnunciante() && firmaPropia();
}
match /campanas/{id} {           // B-2231 — lo que paga cada uno; el sitio lee /vidriera.json
  allow get, list, delete: if esAdmin();
  allow create, update: if esAdmin() && formaDeCampana() && firmaPropia();   // + el slug congelado
}
match /publicidadMetricas/{id} { // B-2231 — los contadores de la Function
  allow read:  if esAdmin();
  allow write: if false;         // ni el admin: un reporte corregible a mano no sirve
}
```

*(Los nombres `esSuya()`, `naceSuya()`, `dueñoIntacto()`, `firmaPropia()` y
`fotoValida()` son de este resumen y no del archivo: allá las cláusulas están
escritas en línea, con su comentario al lado. `fotoValida()` es: el mes `AAAA-MM`
coincide con el id, las cuatro claves son exactas y `tomadaEn == request.time`.
Los otros cuatro significan, en orden: el documento **previo** tiene mi uid en
`createdBy`; el documento **nuevo** lo tiene; el `createdBy` no cambia entre los
dos; y el `updatedBy` del documento nuevo es mío.)*

**El slug de una actividad que estuvo publicada no cambia** (B-2210): el `update`
de `/actividades` exige `slugDeActividadIntacto()`, la misma guarda que las fichas
de Espacios. Antes lo frenaban solo el formulario y la restauración del historial.

### Los dos roles del panel, y el modelo de amenaza del acotado (B-888)

`admin` ve y toca todo. `publicador` **gestiona solo las actividades que él
creó** —incluido su `estado`, o sea que publica sin que nadie revise— y, desde
B-919, además **ve en solo lectura las de su ciudad**; desde B-921, **si tiene
ciudad, carga solo ahí** y si no la tiene es un publicador **general**, que carga
en cualquiera (D-1150). Cruza el umbral que B-28
dejó escrito: «la confianza, no la cantidad;
vuelve cuando entre una tercera cuenta que no sea de confianza».

**La autorización es esta tabla y no el panel.** Que la UI esconda un botón no
impide nada a quien abra la consola de Firebase con su propia sesión — es el
mismo modo de falla que D-128 cerró: una puerta que ninguna proyección atraviesa.

| Pregunta | Respuesta | Qué la sostiene |
|---|---|---|
| ¿Puede robarse una actividad ajena escribiéndole su `createdBy`? | **No** | El dueño se mira en `resource.data` (el documento **previo**), así que la regla ya falló antes de mirar lo que se quiere escribir |
| ¿Puede regalar la suya? | **No** | `createdBy` no puede cambiar en un `update`. Sin esa cláusula podría empujar contenido al nombre de otra cuenta y perder de vista lo suyo |
| ¿Puede firmar una edición a nombre de otro? | **No** | `updatedBy` tiene que ser el propio. Importa desde que la marca de autoría muestra **el mail de quien lo cambió** |
| ¿Puede apropiarse de una actividad anterior a `createdBy`? | **No** | El default de `.get('createdBy', '')` es `''`: un documento sin dueño declarado no pasa a ser del primero que pregunte |
| ¿Puede escalar a admin escribiendo en `/usuarios`? | **No** | El documento tiene **dos campos y nada más** (`hasOnly`), y ninguno es el rol. El rol es el claim, y el claim solo lo escribe el Admin SDK |
| ¿Puede escribir el registro de otra cuenta? | **No** | El uid es el del **path** y tiene que ser el de la sesión |
| ¿Puede presentarse con el mail de otro? | **No** | `email` tiene que ser idéntico a `request.auth.token.email`, más `email_verified` |
| ¿Puede leer lo que no es suyo? | **Lo de su ciudad, y solo leerlo** (B-919) | `read` mira `createdBy` **o** `token.ciudad in resource.data.ciudades`. `update` y `delete` **no cambiaron**: siguen pidiendo `createdBy == uid`. Y como `read` incluye `list` y la condición es ahora una **disyunción**, ninguna query la satisface entera: el listado hace **dos** —`where('createdBy','==',uid)` y `where('ciudades','array-contains',ciudad)`— y las une en memoria (trampa 7: Firestore no filtra, rechaza) |
| ¿Puede colarse en otra ciudad? | **No** | El `array-contains` de una ciudad que no es la del claim se rechaza **entero**, y el `get` de un documento de otra ciudad también. Medido contra el emulador |
| **¿Qué incluye ese `read`?** | **El documento entero, no la vista de `toPublic`** | Una regla es **todo-o-nada por documento**: no proyecta (es el argumento de D-128, acá aplicado a un principal nuevo). O sea que de una actividad ajena de su ciudad lee también `online.url` con `urlPublica:false`, `difusion.arrobar` y `difusion.notas`, `inscripcion.destino`, la URL del material con `publico:false`, los uids y `imagenes[].storagePath`. Ver el párrafo de abajo: es una decisión, no un descuido |
| ¿Alcanza a los **borradores** ajenos de su ciudad? | **No, desde el 2026-10-06** (B-920, roadmap 2.5) | El disyunto de la ciudad lleva `resource.data.get('estado','') == 'publicado'`, decidido por el dueño **antes** de dar la segunda cuenta. De una publicada, casi todo lo que el `read` entrega ya salió por el `events.json` y la página de detalle; de un borrador ajeno no salió nada nunca, y ya no lo lee. La segunda query de `listarActividades` lleva el `where('estado','==','publicado')` —sin él Firestore rechaza la query entera (trampa 7), y el test lo mide— y su índice compuesto está en `firestore.indexes.json`. Lo propio lo sigue viendo entero, en cualquier estado |
| ¿Y si no tiene ciudad en el claim? | **Ve lo suyo y nada más** | Es el rol de B-888 tal cual. Y hay una cláusula propia —`token.ciudad != ''`— para que una lista `ciudades: ['']` escrita a mano en la consola no le abra nada: `ciudadesDe()` filtra los vacíos, pero la regla no se confía de eso |
| ¿Puede **cargar** fuera de su ciudad? (B-921) | **No, si tiene ciudad** | `dentroDeSuCiudad()` en el `create` y el `update`: `ciudades.hasOnly([token.ciudad])`. Una sede en su ciudad no «tapa» otra afuera. Una solo virtual (`[]`) pasa (D-1151). Una `ciudades` que no sea lista hace tirar a `hasOnly` y la regla deniega |
| ¿Y una presencial **sin ciudad**, que daría `ciudades: []` como una virtual? | **No** (D-1154) | La regla exige además que la primera sede (el derivado `sede`) tenga ciudad; el panel lo exige en **todas** las filas. Lo encontró el `auditor-privacidad`: fuera de CABA la ciudad no es obligatoria para publicar, y sin esto una presencial en Santa Fe sin ciudad pasaba como virtual |
| ¿Puede mudar una suya a otra ciudad editándole la sede? | **No** | `formADocumento` reescribe `ciudades` en cada guardado, así que la sede nueva cambia la lista y cae en la cláusula de arriba. Lo que ya estaba afuera **se mantiene** —una edición que no cambia `ciudades` pasa—, pero no se muda a una tercera (D-1153) |
| ¿Y el publicador **general** (sin ciudad)? | **Carga donde sea, ve lo suyo** | `token.ciudad == ''` es la primera salida de `dentroDeSuCiudad()`. «General» es dónde carga y no qué ve: la lectura no cambió (D-1152) |
| ¿Puede engañar a la regla con el derivado? | **Sí, escribiendo a mano, pero no dura** | La regla mira `ciudades` y la primera sede, no todas las `modalidades` (no puede recorrer un array de maps). Desde B-1920 `syncCalendar` recalcula `ciudadesDe(modalidades)` en cada escritura, corrige el campo y avisa con `alerta: 'ciudades-no-coinciden'` (D-1230, D-1231). No despublica. Corregir amplía la lectura del documento entero a los publicadores de la ciudad real y se la saca a los de la declarada. Desde B-2050 la primera `sede` —la otra mitad que mira la regla— se corrige en la misma escritura, junto con `modalidad`, `online` y `searchText` (`alerta: 'derivados-no-coinciden'`). La fila con sede y **sin ciudad** no se corrige —no hay de qué derivarla—: desde B-2052 avisa con `alerta: 'sede-sin-ciudad'` si la cargó una publicadora con ciudad, leyendo su claim con el Admin SDK |
| ¿Y los documentos anteriores a `ciudades`? | **No los ve** | `.get('ciudades', [])` — el default que preserva lo anterior, puesto en una regla. Es por eso que el backfill (`npm run ciudades:sembrar:prod`) es un **paso del despliegue**: hasta que corra **o hasta que cualquier escritura pase por `syncCalendar`** (B-1920), no ve nada de su ciudad |
| ¿Y las subcolecciones `versiones/`? | **No, ni la suya** | La regla del padre no cascadea: `versiones` decide aparte y se queda en `esAdmin()`. El historial es una de las pantallas que su panel no tiene |
| ¿Y `/opciones/*`, que es compartido? | **Lee, no escribe; crea por la callable** | Las reglas no pueden inspeccionar qué elemento del array cambió, así que el `write` sigue en `esAdmin()`. Desde B-893 (D-810) el publicador crea etiquetas por `crearOpcionDelPanel` (Admin SDK, `enforceAppCheck: true`), que verifica que lo único que cambia es un elemento nuevo con `aprobada: false` y `usos: 1`, o el `usos+1` de uno existente. **Ese reuso aprueba solo si quien reusa es admin** (B-29 acotado por D-811, DEC-15): si otro publicador tipea la misma etiqueta, suma un uso y sigue pendiente. Aprobada, sale al `events.json`, a los chips y —en `tipo`, `barrio` y `ciudad`— a un hub indexado y al sitemap, así que ese paso siempre lo da un admin |
| ¿Puede subir la imagen de su actividad? | **Sí, y solo crear** (B-888 tajada 2, D-660) | `create` abierto a los dos roles; para el acotado, además `resource == null`. El uuid del flyer de una actividad publicada **es conocible** —viaja adentro de la URL de descarga, que es pública—, así que sin esa guarda podría reemplazar el flyer de cualquiera. `delete` y `list` siguen en `esAdmin()` |
| ¿Y el índice `/slugs`? | **Lee por id, reserva lo suyo, suelta lo suyo** | Es lo que le permite verificar que una dirección web no esté tomada sin barrer el catálogo (que la regla le rechaza entero). `list` está en `false`: enumerarlo sería la lista de direcciones de **todos** los borradores |
| ¿Y las bandejas (`/reportes`, `/propuestas`)? | **No** | Llevan el mail de otra cuenta y el contacto de un tercero. Y revisar propuestas es decidir qué entra al catálogo, que es la autoridad que este rol no tiene |
| ¿Y `/sistema`? | **No** | Trae las consultas con las que Google nos muestra — texto que tipearon visitantes — y el flag de rebuild |
| ¿Puede **publicar el link de la reunión**? | **Sí, igual que un admin** | Lo señaló el `auditor-privacidad`, y va acá porque es lo único que la tabla no contestaba: `online.urlPublica: true` es el **único desvío del §5.1** (D-15), y hace salir el link al `events.json` y al evento de Calendar. Una regla no puede hacer política de campo —no sabe si ese link «debería» ser público—, así que el rol lo alcanza y la decisión es del dueño: si alguna vez hay que negárselo, la cláusula es `request.resource.data.online.urlPublica == false` para la rama del publicador, y va en `firestore.rules` |

**El alcance por ciudad es de LECTURA, y esa es la decisión de B-919.** El pedido
del dueño empezó en «que aparezcan en modo edición los de esa ciudad» y se corrigió
al día siguiente: **«era modo lectura los otros que no son de ella»**. Por eso el
disyunto de la ciudad entra en `allow read` y en ninguna de las tres escrituras —
con lo cual no hay ninguna pregunta que contestar sobre borrar trabajo de otro ni
sobre apropiarse de una ficha ajena, que eran las dos que la versión editable
abría. Si alguna vez hace falta que edite lo ajeno de su ciudad, el disyunto se
copia al `allow update` y **recién ahí** hay que decidir qué pasa con `delete` y
con `createdBy`.

**Ese `read` entrega el documento entero, y conviene decirlo al derecho.** Lo
marcó el `auditor-privacidad` y la respuesta es que **se acepta**, por tres
motivos: el claim lo entrega el dueño de a una cuenta por vez con un script; el
alcance es estrictamente menor que el del `admin`, que ya lee todo; y **recortar
por campo no es expresable en una regla** —la única alternativa sería una Function
que proyecte en el camino de lectura del panel, que es justo lo que D-660
descartó—. Lo que no puede quedar implícito es qué incluye, porque la frase del
dueño («era modo lectura los otros que no son de ella») decide sobre **escribir**,
y de ahí no se sigue que haya dicho que sí a que se lea el link de reunión y las
notas internas de los borradores de otra persona.

Dos cosas que salen de ahí y que conviene tener juntas:

- **El panel no se lo pone adelante igual.** La ficha ajena en solo lectura
  **no muestra la sección «Difusión»** —los handles a etiquetar y las notas
  internas—, que es la única puramente interna. No es la frontera (quien quiera
  leerla la lee desde la consola con su propia sesión), es no ofrecerlo.
- **Y el dueño recortó** (B-920, 2026-10-06): de lo ajeno de su ciudad, solo lo
  publicado. La cláusula de `estado` en el disyunto y el `where` en la segunda query
  de `listarActividades`, medidos contra el emulador: el testigo que se dio vuelta
  ahora dice `it('NO lee un BORRADOR ajeno de su ciudad: de lo ajeno, solo lo
  publicado (B-920)')`, y el del listado afirma que **sin** el `where` la query se
  rechaza. Lo que sigue valiendo de este párrafo es para lo ajeno **publicado**: el
  documento entero, no la vista pública.

**Y la ciudad no está donde parece.** Vive en `modalidades[].sede.ciudad` —una
**lista**, porque una actividad puede ser presencial en una librería y virtual por
Meet (D-130)—. Hasta B-950 era además un `<input>` de texto libre; **desde D-710
es taxonomía**, igual que `barrio`, así que la mitad de las mayúsculas ya no es un
problema del modelo. Lo que **no** cambió es lo que hace falta el derivado: no se
puede mirar adentro de un array de maps desde una regla (es lo mismo que frenó
abrir `/opciones` en B-888), y sobre los documentos anteriores al backfill —que es
opcional a propósito— un `==` contra lo guardado sigue siendo **un permiso que
falla en silencio**. De ahí el derivado `ciudades: string[]` —los slugs de
todas las ciudades de sus modalidades— que `formADocumento` escribe en cada
guardado con **el mismo `slugify`** que usa el claim. Que sea el mismo no es
prolijidad: si el script y el documento normalizaran distinto, el permiso no
matchearía y el síntoma sería «no hay actividades de tu ciudad», no «no tenés
permiso» (clase de B-88). Por eso la implementación vive en `functions/slugify.js`
—node no corre TypeScript y las Functions no pueden importar `src/`— y
`src/lib/slugify.ts` es su única fachada (M-18).

**Lo que el rol alcanza, dicho al derecho:** un publicador **publica sin
revisión**, que es lo que el dueño pidió. O sea que la confianza que el rol
recorta es sobre **lo ajeno y lo compartido**, no sobre lo que él mismo carga: lo
suyo sale al sitio, a Calendar y a las redes con los mismos permisos de campo que
si lo hubiera cargado un admin. El rol contesta «¿de quién es este documento?», no
«¿qué puede decir este documento».

**El orden de las guardas es parte del modelo, no un detalle.** Cada regla se lee
`esAdmin() || (esPublicador() && …)` y `||` cortocircuita: si `esAdmin()` diera
true para una cuenta que además tiene el claim `publicador`, la rama acotada no se
evaluaría nunca y el rol nuevo sería decorativo. Por eso `esAdmin()` exige además
**no** ser publicador: un token con los dos claims cae del lado acotado, que es la
dirección en la que conviene fallar. Ese estado no se puede crear con
`scripts/set-admin-claim.mjs` —`setCustomUserClaims` reemplaza el objeto entero—,
pero sí tocando la consola a mano, y las dos mitades hacen falta.

**B-919 agregó cinco mutaciones más, todas en rojo y cada una con un caso
propio:** copiar el disyunto de la ciudad al `allow update`; copiarlo al `allow
delete`; borrar la cláusula `token.ciudad != ''`; cambiar el default de
`.get('ciudades', [])` por uno que matchee el claim; y sacar el disyunto entero
—que es el control positivo, el que muestra que sin él las cuatro negaciones
pasarían con el rol de B-888 intacto (la lección de B-894: lo que se apaga primero
es lo que OTORGA).

**B-921 agregó ocho, también en rojo:** sacar `dentroDeSuCiudad()` del
`create`; sacar la mitad «sin cambio» del `update`; volverla `true`; cambiar
`hasOnly` por `in` y por `hasAll`; sacar la rama del publicador general;
reemplazar `dentroDeSuCiudad()` por `false` en el `update`; y sacar la mitad que
exige ciudad en la primera sede (D-1154). Los casos están en el
bloque 10 de `rol-publicador.integracion.test.ts`, y el aviso del panel —que es el
espejo, no la frontera— en `tests/alcance-de-ciudad.test.ts` y
`tests/aviso-fuera-de-su-ciudad.render.test.tsx`.

**Todo esto se verifica por mutación**, que es lo único que hace que una regla de
seguridad valga: `tests/rol-publicador.integracion.test.ts`,
`tests/usuarios.integracion.test.ts` y `tests/storage-reglas.integracion.test.ts`
tienen, cada cláusula, el caso que se pone rojo al borrarla, anotado al lado.

**La tajada 2 (D-660) agregó treinta y una mutaciones más, todas en rojo**, sobre las
cláusulas nuevas de `/slugs`, la de Storage y el gating del panel. **Y se cobró
cinco cosas**: dos cláusulas muertas en `reservaValida()` —el `hasAll` de las tres
claves y el `actividadId is string`, las dos por el mismo motivo que las tres de
`usuarioValido()`— y **tres bugs reales**, que son el mismo con tres caras: los
cuatro lugares que escriben el slug tienen que decidir contra el **documento** y
no contra el snapshot de la pantalla.

| Dónde | Qué hacía | Consecuencia |
|---|---|---|
| `actualizarActividad` | gateaba el batch con `slugEnDisco &&` | una actividad **sin** slug en disco se guardaba con su primera dirección web y **sin reserva** |
| `restaurarCampo` | comparaba y borraba contra `actual.slug` (el montaje) | con el slug cambiado en el medio, borraba **la reserva de otra actividad** |
| `borrarActividad` | soltaba el slug que le pasaba el listado | con la fila sin refrescar soltaba el **viejo**, y el actual quedaba reservado sobre un id borrado |

Los tres son alcanzables con dos pestañas del mismo panel, **ninguno tiraba un
error**, y los tres dejaban el índice diciendo lo contrario del catálogo — que es
peor que no tener índice. Los encontró el `auditor-trampas` en tres pases
sucesivos, y cada uno tiene ahora su caso con mutación probada. El de
`restaurarCampo` además hizo crecer un chequeo de clase que ya existía y no lo
veía: buscaba llamadas a guardas (`*Restaurables(…)`) y esto era una lectura cruda
de un campo.

**Y lo que `/slugs` acepta, dicho al derecho** (lo pidió el `auditor-privacidad`,
porque el bloque argumentaba largo lo que cierra y nada de lo que deja pasar):

| Qué queda abierto | Por qué se acepta |
|---|---|
| Un `get` entrega la reserva entera, **`porUid` incluido** | Una regla no proyecta (D-128). Condicionar el `get` por `porUid` rompería la unicidad: el publicador **tiene que** poder saber que un nombre ajeno está tomado. Lo que se entrega es un uid pelado, que él no puede resolver a un mail — el directorio le está cerrado. Tiene un caso **positivo** en el test, para que el día que alguien intente cerrarlo se vea qué se rompe |
| Un publicador puede **reservar un nombre sin cargar la actividad** | Verificar que `actividadId` exista pediría un `get()` a `/actividades` desde la regla, facturado en cada evaluación. Falla **cerrada** —un nombre que nadie puede usar, nunca dos actividades con la misma URL— y lo barre `scripts/sembrar-slugs.mjs --reparar` |

> ⚠️ **Y una enseñó algo sobre la plataforma, no sobre el código.** La guarda
> contra pisar una imagen ajena **no** es separar `allow create` de
> `allow update`, que es lo que uno escribe primero: contra el emulador, con
> `create: if true` y `update: if false`, **la segunda subida sobre el mismo
> objeto pasa**. El overwrite entra por `create`. La que sí frena —y que sí se
> puede verificar en las dos direcciones— es `resource == null`. Es exactamente la
> lección del `size() > 0` de `usuarioValido()` que sigue abajo: un supuesto sobre
> la plataforma declarado sin verificar es una cláusula que se lee como
> load-bearing y no frena nada.

De la tajada 1: **veinticinco mutaciones probadas, y tres se
las cobró** — tres asertos que se leían como load-bearing y no podían fallar (un
`create` con las dos firmas ajenas a la vez, dos escrituras a las bandejas con un
documento sonda que sus validadores rechazaban igual) más tres cláusulas muertas
en `usuarioValido()` que se borraron (`hasAll`, `is string` y el tope de largo: el
`email` no es un valor que el cliente elija, tiene que ser idéntico a un claim del
token).

**`/usuarios` no abre una fila en la tabla de las salidas** (D-320): no proyecta
a ninguna salida pública ni afirma nada en HTML indexado, que son los dos
criterios. Guarda un dato personal —el mail de una cuenta del equipo— y por eso
la lectura es del admin, pero el proyecto ya guardaba uno igual
(`/reportes.reportadoPor.email`) sin numerar una salida por él.

**`/propuestas` fue la primera escritura anónima del proyecto, y está abierta
desde el 2026-09-11** (B-896 paso 2). Hoy son **cuatro**: `/propuestas`,
`/librerias`, `/suscripciones` y `/lugares` — las tres últimas desde el
2026-09-15, con los formularios de `/guia/<x>/sumar` (B-831/B-832/B-915). El
párrafo de abajo describe el estado de **antes** y se conserva porque es el
razonamiento con el que se decidió el orden; lo que hoy sostiene las cuatro
puertas está más abajo, en «Las cinco escrituras anónimas».

> El texto original: «`/propuestas` es donde va a ir la primera escritura anónima,
> y todavía no está abierta. El `create` es `esAdmin() && propuestaValida()`: lo
> que falta no es código sino que **App Check esté exigiendo** (B-836a — publicar,
> verificar los dominios permitidos de la clave, verificar que lleguen peticiones
> y recién ahí exigir). Sin enforcement, borrar ese `esAdmin() &&` publica un endpoint de
escritura a Firestore que nada frena: `propuestaValida()` acota la **forma**, no
el volumen, y cada escritura se factura en un proyecto Blaze.» El orden para
abrirla está escrito en la propia regla, y el paso 3 es que
`escritura-anonima.integracion.test.ts` se ponga rojo — o sea que abrir la puerta
sea un diff visible en un test.

**Y lo que `propuestaValida()` no puede hacer, dicho acá y no supuesto:** una regla
de Firestore **no itera una lista**, así que de `fechas` acota la cantidad (1–12) y
el tipo y no la forma de cada fila — un `curl` puede mandar doce mapas arbitrarios,
con strings tan largos como el tope de 1 MB del documento permita. Lo mismo con los
elementos de `incluye`. Lo que lo hace aceptable es que **nada de una propuesta
llega a una salida pública sin que un admin la convierta en actividad**, y esa
conversión pasa por `actividadFormSchema`: el daño posible es «el admin ve una fila
rara en la bandeja». Está afirmado como asimetría —no como garantía— en
`tests/propuestas.test.ts`, y la defensa que falta, si aparece abuso, es del lado
de una Function (**B-842**).

**El flyer de una propuesta no es público, y eso quiere decir algo preciso**
(B-830 paso 8, DEC-11). El prefijo `propuestas/` de Storage va con **`get` solo
para un admin y `list` para nadie** —el PRD pedía «`get` y `list` en `false`» y se
desvía por decisión del dueño del 2026-09-09: con `get` cerrado para todos, el
admin no puede mirar la foto que le mandaron y decidir depende en parte de eso; la
trampa 13 está escrita contra el `read: if true` anónimo, no contra la sesión que
ya lee la propuesta entera en Firestore—. `list` está en `false` **y no en
`esAdmin()`** como en `imagenes/`: la bandeja llega a cada objeto por el
`storagePath` de su documento, y una lista de todas las fotos que mandaron
personas distintas no le sirve a nadie.

**Y el `create` de ese prefijo está en `if false` para todo cliente, anónimo o
admin, desde B-896 paso 1.** No es una puerta entornada que espera a que App
Check se exija en Storage: ese plan se descartó, porque el enforcement de App
Check es **por servicio y no por path**, y exigirlo en `firebasestorage` se
llevaba puestas las lecturas públicas de todas las imágenes del sitio (B-872). La
subida va a la callable `subirFlyerDePropuesta` (`enforceAppCheck: true`), que
vuelve a sanear la imagen del lado del servidor y escribe con el Admin SDK. Las
cláusulas de forma que tenía la regla —tipo, tamaño, nombre— se mudaron a
`functions/flyer-de-propuesta.js`, y el testigo de que el `create` no se reabra
es el caso «nadie sube desde un cliente, ni un admin» de
`tests/storage-reglas.integracion.test.ts`. B-908.

**Y lo que ese `get` no cierra, dicho con todas las letras porque no es lo que uno
supone:** la URL que `getDownloadURL()` acuña **sirve el objeto sin volver a
evaluar las reglas**. Es una capability, igual que en `imagenes/` (donde es
deliberado, B-206 #1). O sea que el flyer es privado **mientras su URL no salga
del panel**, y quien tenga esa URL lo lee sin sesión. Lo descubrió
`tests/storage-reglas.integracion.test.ts` fallando, y quedó afirmado en las dos
direcciones: sin sesión no se llega por la ruta, y la URL ya emitida sigue
sirviendo. Es aceptable —solo se acuña adentro del panel y el objeto se borra al
rechazar o a los 30 días— y cerrarlo pediría no acuñar tokens nunca (`getBlob` con
CORS configurado en el bucket): es **B-846**.

**El ciclo del objeto no lo decide una persona, lo decide el estado de su
propuesta.** Se promueve a `imagenes/` al convertir —el panel lo baja y lo vuelve
a subir por `subirImagen`, que le saca los metadatos: la foto de un taller en una
casa lleva las coordenadas de esa casa, y esta vez la mandó alguien de afuera— y
el original se borra **en los tres cierres** (`borrarImagenAlCerrar`): al
rechazar, en el acto; al **aceptar**, cuando la actividad se guardó y la copia
promovida ya lo reemplaza; y al **descartar** la foto en la conversión
(**B-926**), en el acto y sin verificar ninguna copia, porque no hay ninguna —
esa pregunta ya la contestó una persona que pudo ver la imagen. El detalle del
tercero está dos párrafos más abajo. El `delete` está en `false` para todo cliente, así que
el borrado es **consecuencia del estado** y no un botón que alguien puede
olvidarse de tocar.

**Lo de la aceptación es B-863, y hasta el 2026-09-10 no existía.** El
`auditor-privacidad` lo encontró sobre B-844: `aceptada: null` se decidió **por
el contacto** («ahí sirve: la actividad existe y puede haber que repreguntar») y
los tres textos que la justifican hablan solo de eso — pero se aplicaba también a
la foto. Con la aceptada sin plazo, el original quedaba **sin fecha de
vencimiento** bajo un prefijo que `limpiarImagenesHuerfanas` no recorre (solo
`imagenes/` y `miniaturas/`): la foto de un tercero, guardada para siempre. La
decisión del dueño del 2026-09-10 fue borrarla —la copia promovida alcanza, el
original no se guarda como prueba— y lo delicado no era el qué sino **el cuándo y
el orden**:

- **Cuándo:** en el segundo momento de la conversión (D-600), no al abrir el
  formulario. Borrar en el primero deja a la propuesta sin flyer cada vez que
  alguien abandona el formulario, con la copia promovida yéndose sola a las 72
  horas por huérfana — y sin nada que avise.
- **Orden:** verificar que la copia exista (en el documento de la actividad **y**
  en el bucket) y recién después borrar el original. Es el orden de B-838 al
  revés y por la misma clase de razonamiento: acá un borrado que falla deja un
  duplicado inofensivo, y una verificación que falla después de borrar pierde la
  foto sin retorno.

**Y desde B-926 hay un tercer cierre que se saltea ese orden a propósito.** La
conversión ahora pregunta si la actividad se queda con la foto, y si quien revisa
elige que no, el original se borra **sin verificar ninguna copia** — porque no hay
ninguna: la decisión fue no hacerla.

No debilita lo de arriba, y conviene ver por qué son dos cosas distintas. La
verificación existe para **no perder una foto que alguien podría querer**:
pregunta «¿quedó una copia?» y, ante la duda, conserva. En el descarte esa
pregunta ya la contestó una persona **mirando la foto** —y el panel se asegura de
que la haya podido mirar: si la miniatura no se pudo traer, el aviso lo dice y no
manda a bajarla—. Sin esta rama, descartar caería en `sin-copia` y el original
quedaría vivo —cuando se escribió, para siempre; desde B-871, 30 días que no
tienen por qué existir sobre una foto que una persona ya descartó—.

El camino tiene su propia rama en el trigger —no reusa el `else` del rechazo,
aunque el borrado sea idéntico— porque lo que cambia es qué pasa **si falla**: el
rechazo tiene red (la retención de 30 días) y el descarte no. Por eso su `catch`
lleva el mismo `alerta` que la aceptación. Y desde el mismo pase, **el `else`
final del trigger dejó de borrar**: era un catch-all cuyo default era el borrado
crudo, y ahora el default es conservar y avisar.

**Lo que antes quedaba abierto, y desde B-871 tiene plazo:** si el borrado del
original falla, o si la actividad se guardó sin ninguna imagen propia **sin que
nadie lo decidiera**, el original sobrevive a la transición y sale un
`warn`/`error` con `alerta: "flyer-de-propuesta-sin-borrar"`. Hasta B-871 eso era
**para siempre** —la retención no llega a la aceptada y ningún barrido recorría
`propuestas/`—. Desde la salida 3 (decisión del dueño del 2026-09-25, D-1160) el
barrido diario de `borrarPropuestasVencidas` lista los objetos vivos de
`propuestas/` y borra el original de toda aceptada **a los 30 días de aceptada**,
contados desde `revision.en` — y sin fecha legible no borra y avisa. El documento
sigue sin vencer: lo que se va es la foto, no el contacto. El mismo barrido borra
el objeto que **ningún** documento nombra, pasadas 72 horas (D-1161): la foto de
un `/proponer` abandonado, que antes tampoco tenía quien la borrara. Lee de cada
propuesta que nombra un objeto vivo solo `estado`, `creadoEn`, `revision.en` e
`imagen.storagePath`, y relee con `fieldMask: []` antes de borrar.

**Salvo cuando la foto llega después (B-1370, D-890).** Si la actividad se guardó
sin foto y alguien la sube a mano más tarde, el original deja de ser la única
copia, y desde B-1370 `borrarPropuestasVencidas` lo borra en su corrida diaria:
entra por el bucket, lee de cada propuesta solo `estado`, `revision.actividadId`,
`revision.fotoDescartada` e `imagen.storagePath` (ni el contacto ni
`revision.motivo`), de la actividad solo `imagenes`, y borra **únicamente** con
`borrarOriginalAlAceptar`, o sea después de volver a verificar la copia en el
documento y en el bucket. Los otros casos —sin ninguna foto, copia rota, solo
links de afuera, sin actividad— siguen conservando el original.

**Y desde la bandeja (B-830, paso 7) el panel muestra texto escrito por un
tercero sin login, que es una superficie que este proyecto no tenía.** Tres cosas
salen de ahí —eran dos hasta que el `auditor-privacidad` encontró la tercera, que
es el `href` de la imagen—:

- **El contacto se muestra como link, y el link se arma con una función que
  valida** (`enlaceDeContacto`, `src/lib/bandejaDePropuestas.ts`). Un `href` es
  donde un string ajeno deja de ser texto: `javascript:` en el panel de un admin
  logueado es código con su sesión, y React escapa el **contenido** de un
  atributo, no su esquema. Cada vía se arma de lo que puede: `mailto:` solo si
  parece un mail, `wa.me` solo con los dígitos, Instagram solo con el alfabeto de
  un handle. Cuando no se puede, **no hay link**: se muestra como texto, que
  sigue sirviendo para copiar. Con sus casos en
  `tests/bandeja-de-propuestas.test.ts` y el uso verificado en la pantalla
  (`tests/propuestas-panel.render.test.tsx`).
- **La imagen pegada pasa por `urlSegura`, que es el mismo saneador de la ficha
  pública** (`src/lib/enlaceSeguro.ts`, mudado ahí para que los dos lados usen
  uno solo). `imagen.url` es el **único string de una propuesta que no pasa por
  ningún validador de forma**: la regla exige `is string` y 1–500 caracteres, y
  el schema solo el largo, así que un `javascript:…` llega entero al documento.
  Hoy no sería explotable —React reescribe ese esquema y el `create` sigue cerrado
  a admin—, pero la defensa la estaba poniendo el framework y no el código, y el
  paso 9 abre la puerta anónima. Lo encontró el `auditor-privacidad`.
- **`redactar()` tapa ahora las tres vías de contacto, no una** (B-843 punto 4).
  Tapaba mails y links de reunión; un teléfono y un `@handle` pasaban enteros. El
  camino no existía mientras nada mostrara el contacto de un tercero — con la
  bandeja al lado del botón «Reportar algo» existe, y lo que se escribe en un
  reporte se publica en un repo **público**. El teléfono va con guarda: se tapa
  desde diez dígitos, y las fechas se **apartan** antes del pase y vuelven después
  —«el encuentro del 2026-10-07 19:00 no aparece» son diez dígitos y no es un
  teléfono, y tapar de más deja el reporte sin lo que hace falta para
  reproducirlo—. La primera versión salteaba el match en vez de apartar la fecha,
  y eso **dejaba pasar el teléfono entero** cuando venía pegado a una («del
  2026-10-07 1122223333» es un solo match): lo encontró el `auditor-privacidad`,
  y tiene su caso con mutación probada.

**Las cuatro páginas que escriben están anunciadas, y llegar a eso fue una
decisión de seguridad y no de producto.** `/proponer` desde el 2026-09-11 (B-896)
y las tres `/guia/<x>/sumar` desde el 2026-09-15: las cuatro en el sitemap y
enlazadas desde el sitio.

Durante toda la tajada 1 fue al revés, y el argumento vale escribirlo porque es el
que hay que volver a hacer la próxima vez: una página existe en `src/pages/`, así
que **se publica con el sitio** aunque nadie la enlace —cualquiera que sepa la URL
la abre—. Lo que decide si se **anuncia** es si su formulario puede recibir algo.
Con la puerta cerrada rebotaba para quien no tuviera el claim, e indexar una
página cuyo formulario rebota es prometer lo que no se cumple, que es lo que B-780
costó como P0.

Hoy las cinco puertas están abiertas y cada una tiene su control positivo contra
el emulador, así que anunciarlas no promete nada que no se cumpla. La excepción
que `tests/sitemap.test.ts` guardaba para `/proponer` se borró con su motivo, y
las tres rutas de la Guía entran **derivadas de la misma fila** que su listado
(`lib/directorios.ts`): el mismo flag mete a las dos, así que no se puede publicar
una sección y dejar su formulario invisible para el buscador.

**Y el tercero entra en el submit, no al abrir la página.** El módulo que habla con
Firebase se carga con `import()` adentro del handler, así que App Check —o sea
reCAPTCHA Enterprise, que es una petición a Google **con cuota facturable por
visitante**— se inicializa cuando alguien decide mandar algo, no cuando pasa a
mirar. No es una optimización: `app()` es el borde donde App Check arranca (B-836),
así que **el momento en que el módulo se carga es el momento en que el tercero
entra**. Lo hace cumplir `tests/panel-fuera-del-sitio.test.ts`, que desde este
cambio distingue el alcance **estático** del **diferido**: estático está prohibido
para toda página pública —incluidas las que escriben—, y diferido solo para las que
escriben, que hoy son **cuatro**: `/proponer` (por `lib/enviar-propuesta.ts`) y las
tres `/guia/<x>/sumar` (por `lib/enviar-ficha.ts`). La lista va a mano en ese
archivo justamente para que sumar una cueste ese renglón: es el único lugar del
repo donde se ve, de un vistazo, cuántas páginas públicas pueden cargar
reCAPTCHA Enterprise.

## Las cinco escrituras anónimas

**Hoy hay exactamente cinco colecciones donde alguien sin cuenta puede escribir,
y son solo `create`:** `/propuestas` (B-896, 2026-09-11), `/librerias`,
`/suscripciones` y `/lugares` (B-831/B-832/B-915, 2026-09-15) y `/bibliotecas`
(B-960). La lista que manda es `COLECCIONES_ABIERTAS` de
`tests/escritura-anonima.integracion.test.ts`; hasta B-2216 esta sección decía
«cuatro» y le faltaba la última. En las cinco,
`read`, `update` y `delete` siguen en `esAdmin()` — **mandar no es ver**, que es
lo que separa un buzón de una bandeja, y es lo que hace que abrir la escritura no
sea abrir la publicación.

**Y hay un quinto camino, que no es una colección sino el log** (B-930 paso 3,
D-1225, D-1226): `reportarVerificacionDelNavegador`
(`functions/verificacion-del-navegador.js`) es una `onRequest` sin App Check que
cualquiera puede llamar y que escribe un `logger.warn` con `alerta` y un `motivo` de
cuatro valores cerrados. Toda su garantía es que el log lleva **solo** eso —ni uid, ni
mail, ni IP, ni user agent—, y la fija un `toEqual` en
`tests/verificacion-del-navegador-reporte.test.ts`. Un campo nuevo en ese log es
materia de este documento.

**Y se puede falsificar, y se acepta** (B-2245, D-1296). Sin App Check no hay forma
de saber que el aviso viene del panel: cualquiera con la URL puede mandar un motivo
válido con un `Origin` inventado. Lo que consigue es **ruido**, sin texto propio
adentro y con `maxInstances: 1` y el tope por minuto acotando el log. Para que ese
ruido no sea un mail por aviso, la alerta pasa a un **umbral sostenido** (3 o más en
15 minutos, B-2248): la política vive en GCP y los comandos están en
`docs/08-operacion.md` § «El umbral sostenido de este aviso».

**Y eso está fijado, no supuesto.** `tests/escritura-anonima.integracion.test.ts`
(B-836) afirma la propiedad contra el emulador: ni un anónimo ni alguien logueado
**sin** el claim puede crear, actualizar ni borrar nada, en ninguna de las
colecciones que nombran las reglas ni en una ruta inventada —esa última es la que
prueba la red del `match /{document=**}`—. La lista de colecciones sale del propio
`firestore.rules`, así que un `match` nuevo entra al barrido solo; las que están
abiertas van **a mano** en `COLECCIONES_ABIERTAS`, con su motivo al lado, y ese
renglón es lo que hace que abrir una puerta sea un diff visible en un test y no un
efecto colateral de tocar las reglas.

⚠️ **Ese archivo es testigo de la LISTA, no de la forma de cada colección.** Prueba
con un documento sonda (`{ hola: 'mundo' }`), que el `hasOnly` de cualquier
validador rechaza con la puerta abierta o cerrada. El control positivo de cada
puerta —«un anónimo crea la ficha que el formulario manda»— vive en el archivo de
su colección, junto con las negaciones que siguen valiendo: no nace publicada, ni
revisada, ni con `origen: 'panel'`, ni con fotos (D-700), y en `/lugares` tampoco
con `direccionPublica: true` (§ 6 del PRD 4).

**Las capas que las sostienen son las cinco de B-836**, y ninguna reemplaza a
otra: App Check exigiendo en Firestore (la única que frena a un script que no pasa
por la página), la validación de la regla (la que un `curl` no se saltea), los
topes de forma atados a los tipos por test, el honeypot y el tiempo mínimo de
tipeo del componente (`altaPublica.tsx`, escrito una sola vez para los cuatro
formularios), y la bandeja — a un humano insistente no lo frena nadie: lo frena
que alguien mire y descarte.

**La foto entra por caminos distintos y ninguno es `storage.rules`.** En
`/propuestas`, por la callable `subirFlyerDePropuesta` con `enforceAppCheck: true`,
que sanea del lado del servidor (B-896); en las tres guías, **no entra**: la ficha
que llega de afuera nace con la galería vacía y la regla lo exige (**D-700**). Por
eso `storage.rules` se queda con el `create` de `propuestas/` cerrado a todo
cliente y sin ningún prefijo nuevo, que es más fuerte que abrirlos.

**Y el dato personal del tercero tiene plazo en las cuatro**: `/propuestas` con
`borrarPropuestasVencidas` (DEC-13, B-838, B-844) y las tres guías con
`borrarFichasVencidas` (B-904/B-912/B-917) — 30 días desde el rechazo, 30 días sin
que nadie la toque, y la publicada no vence. El número que las páginas `/sumar`
prometen sale de la misma constante que el barrido cumple, atado por
`tests/retencion-de-guias.test.ts`.

Se escribió **antes** de abrir la puerta a propósito: los cuatro formularios
públicos son la primera escritura anónima del proyecto, y un test que afirma «esto
no se puede» escrito después del cambio se escribe contra el código que quedó. Lo
que hay que capturar es el antes. Y las dos identidades no son la misma cosa: la
API key web es pública por diseño, así que cualquiera puede crear una cuenta —
«no está logueado» no es la defensa, la defensa es el claim.

Tres detalles que costaron encontrar:

- **`token.get('admin', false)`, no `token.admin`.** Leer una clave ausente de un
  map es un *evaluation error*, no `false`.
- **La lectura de `/actividades` es solo del admin (D-128, B-208).** El §5.3 del
  `CLAUDE.md` prescribía `resource.data.estado == 'publicado'`, y eso filtraba:
  **una regla de Firestore no proyecta.** Es todo-o-nada por documento, así que
  autorizaba entregar el documento entero —con el link de la reunión, la
  `difusion`, los uids y el `storagePath`— y no la vista de `toPublic`. El §2.5
  dice que el público hace cero lecturas de Firestore, y por eso se leía como
  inofensiva; lo que faltaba notar es que *permitirla* y *necesitarla* son cosas
  distintas.
- **La regla del padre no cascadea a la subcolección.** `versiones` necesita su
  propio `allow read: if esAdmin()` — está más abajo, con su comando de
  verificación.

**Advertencia del §5.3, hoy inerte pero no derogada:** una condición sobre
`resource.data` obliga a que toda query pública incluya el `where`
correspondiente, si no Firestore rechaza la query **entera** en vez de devolver
el subconjunto visible (trampa 7).

**Desde B-888 esa advertencia dejó de ser inerte y pasó a ser el mecanismo.** Lo
que decía este párrafo —«ninguna colección tiene una regla de lectura condicionada
por `resource.data`»— dejó de ser cierto: la lectura de `/actividades` para un
publicador es `resource.data.get('createdBy','') == request.auth.uid`, así que su
listado del panel **tiene que** pedir `where('createdBy','==',uid)` o Firestore le
rechaza la query entera. No es un defecto: es lo que hace que un olvido se vea
como un error y no como un listado que calladamente muestra de más. La contracara
es que `slugDisponible()` (`src/lib/actividades.ts`), que barre la colección sin
`where`, **no funciona con ese rol** — está anotado en B-888.

Para el admin nada cambió: su rama es `esAdmin()` puro, sin condición sobre
contenido, y `/opciones/*` sigue en `if true` salvo `organizador`, que lee solo
el panel (B-2172). La advertencia también sigue
valiendo para el caso que la trajo: el día que B-01 necesite lectura en vivo desde
el cliente, la forma que D-128 recomienda (una subcolección `privado/`) reintroduce
exactamente este mecanismo. El contraste está fijado en el `describe('trampa 7 —
el mecanismo, con una regla condicionada')` de
`tests/actividades.integracion.test.ts`, que carga su propio ruleset para probarlo
sin depender de cuál sea la regla viva.

### Aprobar taxonomías (§4.3)

`/opciones/{campo}` es de **lectura pública** —salvo `/opciones/organizador`,
que lee solo el panel porque un organizador suele ser una persona y la lista
incluye borradores (B-2172)— y de escritura directa solo con claim `admin`. Aprobar una opción (`aprobada: true`) es una escritura más de ese
documento, así que **cualquiera de las cuentas con el claim puede aprobar**
(D-28). **Y desde B-893 hay un segundo camino**: el publicador crea por la
callable `crearOpcionDelPanel` (D-810), siempre sin aprobar —desde B-2172 también
en `organizador`, cuya lista no es pública—. El reuso de B-29 la aprueba **solo si quien la
reusa es admin** (D-811): dos publicadores que tipean la misma etiqueta no
alcanzan para publicarla. No hay una regla más fina porque las reglas no pueden comparar el array
`valores` elemento por elemento contra el anterior: no hay forma de verificar
"esta escritura solo cambió `aprobada`". Está anotado en las propias reglas.

Dos consecuencias que importan acá:

- **El creador se guarda como huella, no como uid** (D-27). El documento es
  público y el §5.1 dice que los uids no salen al público. `huellaCreador` es una
  huella de 8 hex del uid: sirve para comparar igualdad y no dice nada de nadie.
  Un test de integración verifica que el uid no aparezca en el documento.
- **La aprobación no esconde etiquetas ya en uso** (D-30). Filtra lo que se puede
  *elegir*, no lo que se puede *mostrar*: si una actividad usa una opción
  pendiente, el evento público sigue diciendo "Con beca parcial" y no
  "con-beca-parcial".

Al `events.json` van **solo las aprobadas** — `opcionesVisibles(valores)` sin
uid: el sitio público no publica vocabulario sin validar. **«Solo aprobadas» vale
para el `events.json`, no para el documento.** `/opciones/{campo}` se lee entero
con `allow read: if true` (con App Check exigido, desde cualquier página del sitio
que cargue Firebase): las pendientes que tipeó un publicador —hasta 80
caracteres, sin revisar— se leen crudas, con `usos`, `aprobadaPorReuso` y
`huellaCreador`. La huella no se revierte a una identidad, pero es un seudónimo
estable: deja agrupar las pendientes por autor.

```bash
# Qué hay pendiente de aprobar en producción
node scripts/aprobar-opciones.mjs --listar
```

### Custom claim `admin`

Se setea una vez con el Admin SDK. El panel solo lo lee para decidir qué
mostrar; la autorización real la hacen las reglas.

```bash
# Emulador
npm run admin:claim -- --todos

# Producción
node scripts/preparar-produccion.mjs <email>
```

El claim entra al token en el próximo login.

**Las huellas del calendario** (`actividades/{id}/sincronizacion/calendar`,
B-2218) no tienen regla: el default de Firestore las niega a todo cliente, también
al admin del panel, y las escribe solo `syncCalendar`. No salen a ninguna salida;
lo fija `tests/huellas-reglas.integracion.test.ts`.

## Las cabeceras de seguridad de Hosting (B-2196)

Toda ruta del sitio sale con `X-Frame-Options: DENY`,
`Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options:
nosniff` y `Referrer-Policy: strict-origin-when-cross-origin` (`firebase.json`, la
primera regla). Lo que cierra: que otro sitio enmarque `/proponer`, los
formularios `/guia/*/sumar` o `/admin` para hacer clic por encima.

- **`/__/` queda afuera de la regla.** El `authDomain` es
  `agenda-literaria.firebaseapp.com`, este mismo sitio, y `signInWithPopup` carga
  su `/__/auth/iframe` desde `agendaleh.ar`: un `frame-ancestors 'none'` ahí
  rompería el login del panel. Hosting no aplica cabeceras propias a las rutas
  reservadas —medido el 2026-10-19: `/__/auth/iframe` responde con su propio
  `max-age=1800`—, pero la regex lo excluye igual. Es RE2, sin lookahead.
- **La CSP de contenido se aplica** (B-2245 la puso en `Report-Only`, B-2247 la
  pasó a `enforce` el 2026-12-03; D-1296). Va en la misma `Content-Security-Policy`
  que ya traía `frame-ancestors 'none'`. Sin `report-uri`: un endpoint propio sería
  otra entrada anónima que recibe URLs de páginas visitadas, y uno de terceros, un
  dato de navegación que sale del proyecto; lo que frena se ve en la consola del
  navegador («Refused to …»). **Antes de pasarla se recorrió producción con la
  `Report-Only` puesta** —Chrome headless sobre la home, `/cartelera`, `/guia`, una
  ficha de cada directorio, las ferias, `/leer-cerca` con tiles y un barrio
  (Nominatim), `/anunciar`, `/proponer` con App Check, los formularios de `/guia/*/sumar`,
  `/suscribirse`, una actividad y `/admin` sin sesión—: la única violación fue la
  prueba de `eval` de Zod 4 en los formularios, que se apagó con `jitless`
  (`src/lib/zod.ts`). La misma recorrida se repitió con la política aplicada.
  **Para volver atrás** si algo se rompe: mover el texto después de
  `frame-ancestors 'none'; ` a una cabecera `Content-Security-Policy-Report-Only`
  (el gate del artefacto acepta las dos formas).

  | Directiva | Qué permite y por qué |
  |---|---|
  | `default-src 'self'` | el piso |
  | `script-src` | `'self'`, **los hashes de los cinco scripts que Astro inlinea siempre** (el runtime de `<astro-island>` y las directivas `client:load/idle/only/visible`), GA4 (`www.googletagmanager.com`), reCAPTCHA Enterprise de App Check (`www.google.com/recaptcha/`, `www.gstatic.com/recaptcha/`) y `apis.google.com` (el `signInWithPopup` del panel). **Sin `'unsafe-inline'` ni `'unsafe-eval'`**: los `<script>` propios no se inlinean (`assetsInlineLimit` en `astro.config.mjs`) y los JSON-LD son datos, que la CSP no mira |
  | `style-src 'self' 'unsafe-inline'` | los `style="…"` del HTML y los `<style>` de las islas y de Leaflet. El riesgo de estilos inline es chico y hashearlos no es posible para atributos |
  | `img-src 'self' data: blob: https:` | `https:` y no una lista: una imagen `externa` de una actividad (§3.1) puede venir de cualquier host, además del bucket y los mosaicos de OSM |
  | `connect-src` | Firestore, Storage, Auth (`identitytoolkit`, `securetoken`), Installations y la config de Analytics, App Check (`content-firebaseappcheck`), las callables (`southamerica-east1-agenda-literaria.cloudfunctions.net`), `www.google.com` (reCAPTCHA), GA4 (`*.google-analytics.com`, `*.analytics.google.com`, `*.googletagmanager.com`) y Nominatim. `/senal` es `'self'` |
  | `frame-src` | el iframe de reCAPTCHA y el de Auth en el `authDomain` (`agenda-literaria.firebaseapp.com`) |
  | `object-src 'none'`, `base-uri 'self'`, `form-action 'self' https://*.list-manage.com` | sin plugins, sin `<base>` ajeno; los formularios van al sitio o al alta de Mailchimp |

  `frame-ancestors 'none'` sigue primero en la misma cabecera. Dos redes: `tests/cabeceras-de-seguridad.test.ts` (que exista,
  sin `unsafe-eval` ni comodines en `script-src`, con el hash de cada runtime de
  Astro calculado desde `node_modules` —un upgrade que lo cambie pone rojo el test—
  y con cada tercero que el código usa; se saltea con aviso si `node_modules` no es
  el del lockfile) y `scripts/verificar-bundle.sh` § 6 (cada `<script>` inline del
  `dist/` recién construido tiene su hash en la política: **es la que impide que un
  hash faltante frene la hidratación en producción**, y corre en el pre-push y en
  los dos workflows antes de publicar).

## Las dependencias: `npm audit` (B-2245)

El 2026-12-03 se corrió `npm audit fix` **sin `--force`** en la raíz y en
`functions/`. Subieron, entre otros, `body-parser`, `websocket-driver`, `ws`,
`cross-spawn` y `fast-xml-parser`; en la raíz arrastró Astro 7.3 → 7.4 (cambió el
hash de un runtime inline, que la red de la CSP marcó). Lo que quedó y por qué no
es explotable acá:

| Qué queda | Dónde | Por qué no importa acá |
|---|---|---|
| `@grpc/grpc-js` (alta) vía `firebase` | el SDK web | el navegador usa WebChannel, no gRPC: ese camino solo corre en Node, en los tests y en el build contra el emulador. El arreglo que propone npm es **bajar** `firebase` de mayor |
| `tar`, `glob`, `minimatch`, `uuid`, `@opentelemetry/core`, `archiver` | `firebase-tools` (CLI de deploy y emuladores) | procesan archivos del repo en la máquina del dueño o en CI, nunca entrada de terceros. npm propone `firebase-tools@13`, dos mayores atrás |
| `glob`, `minimatch`, `rimraf`, `gaxios` (moderadas) | `functions/`, adentro de `@google-cloud/firestore-api` → `google-gax` | `rimraf` se usa para limpiar temporales del propio paquete, sin rutas que vengan de un pedido. Se va cuando `firebase-admin` suba su dependencia |

## `firebase-admin` nunca al cliente

Si se cuela en un componente cliente, **la service account key termina en el
bundle** (trampa 4, §5.4). Tres defensas:

1. `src/lib/firebase-admin.ts` tira error si detecta `window`.
2. `astro.config.mjs` lo marca como `ssr.external`.
3. Se verifica sobre el build.

## Secretos

| Qué | Dónde va | Dónde NO |
|---|---|---|
| Service account key | ninguna parte en local: se usan las ADC de gcloud y la identidad del runtime | disco, repo |
| Key de `deploy-ci@` | secret `FIREBASE_SERVICE_ACCOUNT` de GitHub Actions | disco, repo |
| PAT de GitHub (reportes y §8) | Secret Manager, atado a la Function con `defineSecret` | `functions/.env`, repo, bundle del panel |
| URL privada del ICS | `.env` local si hace falta | repo |
| Nombre del repo (`GITHUB_REPO`) | `functions/.env`, versionado — no es secreto | — |
| Id del calendario (`GOOGLE_CALENDAR_ID`) | `functions/.env`, versionado — **no es secreto**: es la dirección de suscripción de un calendario público, y publicarla es el punto del proyecto | — |
| Config del SDK web (`PUBLIC_*`) | `.env.development` / `.env.production`, versionadas — pública por diseño, va al bundle | — |

**Esa columna «versionado — no es secreto» tiene gate automático desde el
2026-09-02** (B-213). Era la única puerta del proyecto que no lo tenía —
`verificar-bundle.sh` corre en los dos workflows, `build-credenciales.test.ts`
recorre `src/`, `ssr.external` está en la config de Astro— y es la que publica de
la forma más irreversible que hay: un commit a un repo público.
`tests/env-versionados.test.ts` descubre los `.env` del índice de git (no los
lista) y exige que toda clave sea `PUBLIC_*`, una excepción nombrada
(`GOOGLE_CALENDAR_ID`, `GITHUB_REPO`, `FIRESTORE_EMULATOR_HOST`) o esté vacía, y
que ningún **valor** tenga forma de secreto. Nunca imprime un valor: un test que
falla mostrando el secreto lo copia al log de CI, que también es público.

Dos cosas que salieron de escribirlo:

- **Son cuatro archivos versionados, no tres.** El que faltaba en la cuenta es
  `.env.example`, y es el que más importa: es el único que **nombra**
  `FIREBASE_SERVICE_ACCOUNT`, `GOOGLE_APPLICATION_CREDENTIALS` y
  `GOOGLE_CALENDAR_ICS_PRIVADO`, con el `=` puesto y el valor vacío. El camino
  más corto a la fuga no es agregar una clave: es **rellenar una que ya está
  esperando** para probar algo local. Por eso el gate tiene un aserto propio que
  exige que las tres sigan nombradas y vacías.
- **`AIza…` no está en los patrones de secreto**, a propósito: la API key del SDK
  web tiene esa forma y es el valor que este proyecto versiona deliberadamente.
  Un gate que grita por el caso legítimo enseña a apagarlo.

> La tabla estaba **partida en tres** por dos líneas en blanco, con `Service
> account key` y `PAT de GitHub` en dos redacciones distintas cada uno, así que
> las últimas filas renderizaban sin encabezado. Unificada el 2026-08-27, con las
> dos filas que faltaban: el id del calendario y la config del SDK web eran
> justamente las dos preguntas que alguien iba a venir a buscar acá y no
> encontraba (B-213).

La URL privada del ICS (`.../private-.../basic.ics`) da acceso de lectura al
calendario entero a quien la tenga. Si aparece en un historial de comandos o un
chat, conviene rotarla desde la configuración del calendario.

**La key de `deploy-ci@` es la única key del proyecto**, y existe porque un runner
de GitHub no tiene ADC. Por eso la cuenta es aparte de `calendar-sync@`. Lo que
tiene hoy:

```
roles/datastore.viewer                     leer Firestore en build time
roles/firebasehosting.admin                desplegar el sitio y el panel
roles/serviceusage.serviceUsageConsumer    preguntar si una API está habilitada
roles/firebaserules.admin                  desplegar firestore.rules y storage.rules
roles/datastore.indexAdmin                 desplegar firestore.indexes.json
roles/firebase.developAdmin                leer la config del proyecto
roles/secretmanager.viewer                 resolver los secrets que las Functions declaran
roles/cloudfunctions.developer             desplegar las Functions
roles/run.admin                            el Cloud Run que hay abajo de cada Function v2
roles/cloudbuild.builds.editor             el build que empaqueta la Function
roles/artifactregistry.writer              guardar la imagen de ese build
roles/cloudscheduler.admin                 el job de onSchedule del rebuild
roles/iam.serviceAccountUser               sobre las tres cuentas de runtime
```

**Esta key puede cambiar qué es legible, y hay que decirlo así.** Con
`firebaserules.admin` alcanza para reescribir `firestore.rules` y dejar
`/actividades` abierto a una lectura anónima — o sea, los borradores, `difusion`,
`online.url` y los uids. Con `cloudfunctions.developer` + `run.admin` +
`iam.serviceAccountUser` alcanza para desplegar código que corre como
`calendar-sync@`. **No** puede leer el contenido de un secret (`secretmanager.viewer`
ve los metadatos, no las versiones), **no** puede escribir datos en Firestore sin
antes reescribir las reglas, y **no** puede tocar IAM.

Hasta el 2026-08-28 tenía tres roles y esta sección decía lo contrario: *"el daño se
limita a leer datos que ya son públicos y a desplegar el sitio — no a modificar la
base ni a cambiar qué es legible"*. Eso **ya no es cierto**, y la frase quedó citada
acá a propósito en vez de borrada: quien la haya leído antes tiene que poder
encontrarla y ver que caducó. El cambio fue deliberado —**D-132**, que revierte D-119— para
que los seis jobs de `push-main.yml` puedan terminar bien; el costo es exactamente
el párrafo de arriba.

**Nada en CI contiene a esta key.** El workflow corre los tests de reglas antes de
desplegarlas, pero quien tenga la key no pasa por el workflow. La contención real es
que viva en un solo lugar —un secret de Actions— y el orden de rotación:
rotar → **redesplegar `firestore.rules` y `storage.rules` desde el repo** → recién
ahí investigar. Redesplegar las reglas va segundo y no último, porque mientras no se
haga no se sabe qué está publicado.

**La lista de roles de esta sección y la de
[`02-infraestructura.md`](02-infraestructura.md) § "Roles de `deploy-ci@`" tienen que
decir lo mismo**, y lo verifica `tests/roles-deploy-ci.test.ts`: el drift entre las
dos es cómo esta afirmación quedó mintiendo una hora el 2026-08-25, y una afirmación
de seguridad que miente es peor que no tenerla. Ese test hoy hace además lo
contrario de lo que hacía: en vez de exigir que no haya roles de escritura, exige
que **mientras los haya**, acá no reaparezca la frase de que el daño se limita a
leer.

## Cómo verificar — comandos

### El `events.json` que se sube es el que se cree (B-217)

```bash
npm run emu                              # en otra terminal
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199 ./scripts/build-contra-emulador.mjs  # o el paso 4 de verificar-todo.sh (B-1790)
```

Siembra dos actividades de centinelas —una publicada y una en borrador—, corre
el build y **afirma sobre `dist/events.json`**: que la publicada esté (o sea,
que el build leyó Firestore y no salió en verde con el índice vacío), que la
borrador no, y que ningún centinela de los campos que el índice recorta
sobrevivió al archivo.

Es la contraparte del barrido de `tests/barrido-de-salidas-publicas.test.ts`,
que corre sobre el **valor de retorno** de `construirIndice`. Entre ese valor y
el archivo que sube al Hosting están el `JSON.stringify` y la serialización del
endpoint, y esto mira el otro extremo. El endpoint en sí lo cubre además
`tests/events-json-endpoint.integracion.test.ts`, que corre en CI.

### El build no filtró el Admin SDK

```bash
npm run build
grep -rl "firebase-admin\|private_key\|service_account" dist/ && echo "FUGA" || echo "limpio"
```

El mismo chequeo corre como **paso bloqueante** del workflow de deploy
(`.github/workflows/deploy.yml`): si encuentra algo, el job falla y no se
publica nada. Falla cerrado a propósito — publicar la key es irreversible.

### Las reglas rechazan lo anónimo en producción

```bash
K=$(grep PUBLIC_FIREBASE_API_KEY .env.production | cut -d= -f2)
BASE="https://firestore.googleapis.com/v1/projects/agenda-literaria/databases/(default)/documents"

# Debe devolver "Missing or insufficient permissions"
curl -s -X POST "$BASE/actividades?key=$K" -H "Content-Type: application/json" \
  -d '{"fields":{"titulo":{"stringValue":"x"},"estado":{"stringValue":"publicado"}}}'

# Idem
curl -s -X PATCH "$BASE/opciones/arancel?key=$K" -H "Content-Type: application/json" \
  -d '{"fields":{"valores":{"arrayValue":{"values":[]}}}}'

# ── LECTURA (D-128, B-208) ────────────────────────────────────────
# Hasta el 2026-08-27 acá solo había escrituras, y del lado de la lectura la
# regla entregaba el documento ENTERO de toda actividad publicada. Estas dos
# son las que hay que correr después de deployar reglas.

# Debe devolver "Missing or insufficient permissions"
curl -s "$BASE/actividades?key=$K"

# Idem — la query con el where, que era la que pasaba y devolvía todo crudo
curl -s -X POST \
  "https://firestore.googleapis.com/v1/projects/agenda-literaria/databases/(default)/documents:runQuery?key=$K" \
  -H "Content-Type: application/json" \
  -d '{"structuredQuery":{"from":[{"collectionId":"actividades"}],
       "where":{"fieldFilter":{"field":{"fieldPath":"estado"},
       "op":"EQUAL","value":{"stringValue":"publicado"}}}}}'

# Esta SÍ debe funcionar: los chips de filtro la necesitan (§4.4)
curl -s "$BASE/opciones/arancel?key=$K"
```

**Ojo con leer el resultado de estas dos:** un `permission-denied` y un
"no encontré nada" se parecen si solo se mira que no haya datos. Si la primera
devuelve `{}` en vez del error, no significa que esté cerrada — significa que la
colección está vacía o que el `key` no era el de producción. El error tiene que
estar **nombrado** en la respuesta.

### El issue no filtró la identidad de quien reportó

Los tests lo cubren, pero cuando haya issues reales conviene mirarlos:

```bash
gh issue list --repo benoffi7/agenda-literaria --label reporte-panel \
  --json number,title,body |
  grep -Ei "@gmail|@hotmail|zoom\.us|meet\.google|wa\.me" && echo "FUGA" || echo "limpio"
```

### El calendario real no filtró nada

Leer el ICS y buscar lo que no debe estar. La URL privada **no** se pega acá:
va en una variable de entorno.

```bash
curl -s "$ICS_PRIVADO" -o /tmp/cal.ics
python3 - <<'PY'
import pathlib
# El formato ICS parte las líneas largas: hay que desdoblarlas antes de buscar,
# o un grep directo da falsos negativos.
raw = pathlib.Path('/tmp/cal.ics').read_text(errors='replace')
plano = raw.replace('\r\n ', '').replace('\n ', '')
for t in ['zoom.us', 'meet.google.com', 'us02web']:
    print(('  FUGA: ' if t in plano else '  ok  : ') + t)
PY
```

### Las reglas y el diff, en los tests

```bash
npm run emu      # en otra terminal
npm test
```

`tests/actividades.integracion.test.ts` verifica contra el emulador que sin claim
no se escribe, que un anónimo lee lo publicado pero no un borrador, y que la
proyección no filtra. `tests/calendario.test.ts` verifica lo mismo para el
evento.

## El resumen diario de la bandeja (roadmap 2.1)

Un mail por día a la casilla de avisos con **el título de cada propuesta y el
nombre de cada ficha de la Guía** que entraron en las últimas 24 horas
(`scripts/resumen-de-la-bandeja.mjs`, `.github/workflows/resumen-diario.yml`).
**No es una salida pública** —va a la casilla del dueño—, así que no tiene fila en
la tabla. Tres cosas que sí quedan decididas por escrito:

- **El contacto no viaja**: la lectura pide exactamente `titulo`/`nombre` y
  `creadoEn` con `select`, y `tests/resumen-de-la-bandeja.test.ts` fija esas listas
  exactas. Tampoco la descripción ni el lugar de una propuesta, que puede ser la
  dirección de una casa. **El día que alguien quiera sumar el contacto «total va a
  una casilla propia», esta es la cuenta que hay que rehacer**, por lo de abajo.
- **El mail es una copia fuera de la retención**: los títulos de lo que después se
  rechaza se borran de la base a los 30 días y en la casilla quedan. No rompe lo
  prometido —los formularios prometen borrar el contacto, no el título—, pero es la
  misma cuenta que se hizo con el respaldo.
- **El log del workflow, que es público, publica una cifra por día**: cuántos envíos
  nuevos y cuántos esperan. Es un agregado sin texto y se acepta; el texto del mail
  no se imprime nunca.

## El resumen para organizadores (roadmap 3.9, B-2246)

Borradores de mail para los cinco organizadores que más publicaron en los últimos
tres meses (`scripts/resumen-para-organizadores.mjs`, `08-operacion.md`). **No es
una salida automática**: el script no manda nada, el dueño lee cada borrador y lo
manda a mano. Pero el destinatario es **un tercero**, así que queda escrito:

- **Qué sale en el mail**: el nombre del organizador, los títulos y links públicos
  de sus publicadas, cantidades de actividades y encuentros, el link a su
  `/organiza/{slug}` solo si su opción está aprobada y sin `sinPagina`, y vistas
  **solo** de una actividad que esté en el top 10 de páginas de los últimos 28 días
  (`ga4.paginas`, agregados de GA4, con la ventana dicha). Se llaman «vistas» y no
  «visitas»: son `screenPageViews`, no sesiones.
- **Qué no se lee**: la consulta pide exactamente `estado`, `titulo`, `slug`,
  `organizador` y `sesiones` con `select`, y `tests/resumen-para-organizadores.test.ts`
  fija esa lista y barre centinelas de `difusion`, links de reunión, direcciones,
  destino de inscripción, uids y campos de sesión.
- **Dónde queda**: `.estado/resumen-para-organizadores.txt`, texto plano local que
  git ignora. El encabezado de cada borrador trae el Instagram y la web de la ficha
  (ya públicos) y avisa si bajo un mismo nombre hay contactos distintos: dos
  homónimos comparten slug, y mandarle a uno lo del otro sería dar dato ajeno.
- **La consola** imprime solo cifras y la ruta del archivo.

## El respaldo de la base (roadmap 5.1)

Desde el 2026-09-28 Firestore guarda **un respaldo por día de la base entera, y
cada uno vive 7 días** (`02-infraestructura.md` § «El respaldo de la base»). Es,
como el historial de versiones de abajo, **el documento entero y sin proyectar**
—`difusion`, `online.url`, los uids, el contacto de quien propone—, y eso está
bien por el mismo motivo: **no es una salida**. No lo lee el build, ni el sitio,
ni ninguna Function; se ve solo con permisos de IAM sobre el proyecto, que son
los del dueño.

**Lo que sí cambia es un plazo prometido, y hay que decirlo.** Los formularios
de la Guía y de propuestas prometen «tu contacto se borra a los 30 días». La base
lo cumple (`borrarPropuestasVencidas`, `borrarFichasVencidas`), pero el respaldo
de la víspera del borrado lo conserva **hasta 7 días más**. Por eso la retención
del respaldo es 7 y no los 30 que proponía el roadmap: con 30, el «30 días» real
pasaba a ser 60. Si alguna vez se alarga la retención del respaldo, esta cuenta
se hace de nuevo antes, no después.

Restaurar crea **una base nueva** con los datos personales adentro: se usa para
copiar lo necesario y se borra en el mismo día.

## Historial de versiones

`guardarVersion` escribe el documento anterior completo en
`/actividades/{id}/versiones/{version}` cada vez que una edición pisa contenido
cargado por una persona (§12, D-41).

**Guarda el documento entero, sin proyectar** — incluidos `difusion` y
`online.url`, que son internos. Eso es deliberado: el §12 pide el `before`
completo, y proyectarlo sería guardar un historial del que justamente no se
puede recuperar lo que uno quiere recuperar.

Es aceptable porque **la audiencia de la subcolección es exactamente la misma
que la del documento padre**, y no hay camino desde ahí a una salida pública:

| | |
|---|---|
| Quién puede leerla | solo un admin — `allow read: if esAdmin()` |
| Quién puede escribirla | nadie desde el cliente — `allow write: if false`, solo el Admin SDK |
| ¿Llega al `events.json`? | **no.** `toPublic.ts` nunca ve una versión. El build **sí** consulta la subcolección desde B-110, pero solo su existencia — ver abajo. |
| ¿Llega a Google Calendar? | **no.** `calendario.js` recibe el documento de la actividad, no sus versiones. |

O sea: un admin que lee una versión ya podía leer los mismos campos en el
documento padre, incluidos los borradores (D-04). La subcolección no amplía a
nadie lo que puede ver.

**Lo que sí hay que no hacer:** si algún día el build necesita recorrer
subcolecciones (`getCollections()`, `collectionGroup('versiones')`), pasaría a
tener en mano documentos con `difusion` y `online.url` de todas las actividades.
Cualquier lectura nueva ahí tiene que quedar afuera de lo que se proyecta al
JSON.

**Y desde B-110 el build sí toca esta subcolección** — es exactamente el caso que
el párrafo de arriba anticipaba, con la condición que pedía, cumplida.
`contenidoDelSitio.ts` necesita saber si una actividad cancelada **estuvo
publicada alguna vez** (la heurística del `calendarEventId` que propone el §7.3 del
diseño no sobrevive: el sync la borra al cancelar — **D-159**). La lectura es:

```js
ref.collection('versiones')
   .where('documento.estado', '==', 'publicado')
   .limit(1)
   .select()      // ← sin argumentos: devuelve el id y NINGÚN campo
   .get();
```

y lo que sale de ahí es un `boolean`. `difusion` y `online.url` de esas versiones
no llegan a la memoria del build, y mucho menos a una proyección.

**Se verifica sobre el fuente y no sobre el comportamiento, porque el
comportamiento no lo distingue:** sin el `.select()` la función devuelve
exactamente lo mismo y la suite entera queda verde mientras el documento completo
entra al proceso que genera el HTML. `tests/pagina-de-detalle.test.ts` exige el
`.select()` y el `.limit(1)` en el lector, junto al chequeo que ya vigilaba el
`where`. Mutación probada: borrarlo deja los nueve `it` de integración en verde y
solo ese en rojo.

El pedido que viene después de B-110 —«poné *cancelada el 19 de agosto* en la
franja»— es el que rompe esto: para eso hay que sacar el `.select()` o pedir
`guardadoEn`. Si llega, la respuesta es proyectar ese único campo, no traer el
documento.

Las reglas ya contemplaban esta subcolección desde antes de que existiera la
Function, así que no hubo que cambiarlas.

### Verificar que las versiones no son públicas

```bash
K=$(grep PUBLIC_FIREBASE_API_KEY .env.production | cut -d= -f2)
BASE="https://firestore.googleapis.com/v1/projects/agenda-literaria/databases/(default)/documents"

# Debe devolver "Missing or insufficient permissions" incluso si la actividad
# está publicada: la regla de lectura del padre no cascadea a la subcolección.
curl -s "$BASE/actividades/<id>/versiones?key=$K"
```

Y sobre el JSON, que desde **B-106** lo emite el build de verdad:

```bash
npm run build
grep -rl "difusion\|versiones" dist/events.json && echo "FUGA" || echo "limpio"
```

## Las reglas, comentadas (B-2237)

Hasta el 2026-12-03 esta prosa vivía **adentro** de `firestore.rules`, y el
archivo llegó a 207 KB con un límite de Firestore de 256 KB: el deploy de reglas
iba a fallar con el próximo directorio. Se bajó acá, bloque por bloque y sin
tocar una sola regla (B-2237). En `firestore.rules` quedó, en lugar de cada
comentario largo, su título y las D/B que cita; el título es el mismo que el
encabezado de abajo, así que se busca por texto. `tests/reglas-presupuesto.test.ts`
falla si el archivo vuelve a pasar los 200 KB.

Cada entrada dice **antes de qué línea** de las reglas estaba. Lo que sigue es el
texto original, sin reescribir: cuando una entrada dice «abajo» o «acá», habla
de esa línea.

### Lo común y `/usuarios/{uid}`

#### LOS DOS ROLES DEL PANEL — B-888

*Antes de* `function esPublicador() {`

**LOS DOS ROLES DEL PANEL — B-888**

`admin` es el de siempre: ve y toca todo. `publicador` es el rol acotado —
**gestiona solo las actividades que él mismo creó**, y las publica sin que
nadie revise. Todo lo demás del panel (reportes, propuestas, taxonomías,
tablero, historial) le está cerrado acá, en las reglas, y no en la UI:
**que el panel esconda un botón no impide nada** a quien abra la consola de
Firebase con su propia sesión (es el mismo razonamiento de D-128, que cerró
una puerta que ninguna proyección atravesaba).

Cruza el umbral que B-28 dejó escrito —«la confianza, no la cantidad:
vuelve cuando entre una tercera cuenta que no sea de confianza»— y por eso
el rol existe como claim y no como convención.

**El orden de las guardas, que es lo que hace que el rol se ejerza**

Cada regla de abajo se lee `esAdmin() || (esPublicador() && …)`, y `||`
cortocircuita: **si `esAdmin()` diera true para una cuenta que además es
publicadora, la rama acotada no se evaluaría nunca** y el rol nuevo sería
decorativo. Por eso `esAdmin()` exige, además del claim, **no ser
publicador**: un token con los dos claims —que solo puede salir de un error
del operador, porque `setCustomUserClaims` reemplaza el objeto entero y
nunca lo fusiona— cae del lado **acotado**, que es la dirección en la que
conviene fallar. El caso está en `tests/rol-publicador.integracion.test.ts`.

`token.get('publicador', false)` y no `token.publicador`, por el mismo
motivo que ya decía `esAdmin()`: leer una clave ausente de un map es un
evaluation error, no `false`, y el cliente recibe "evaluation error" en
lugar de un permission-denied limpio.

#### QUIÉN ES CADA UID — B-888

*Antes de* `function usuarioValido() {`

**QUIÉN ES CADA UID — B-888**

`/actividades` guarda `createdBy`/`updatedBy`, que son **uids**: el panel no
tiene con qué decir «la cargó fulano». D-610 ya decidió que el mail **no
entra al documento de la actividad**, y esa decisión no se toca: los dos
costos que la fundaron —un dato personal más del que acordarse en cada
salida pública (§5.1), y el mail copiado dentro de cada versión del §12, o
sea imborrable— son costos del **campo en `/actividades`**, no del dato.

Acá el mail vive **una vez, en su propia colección**, fuera de la
proyección pública y fuera del historial: se renombra una cuenta y se
arregla en un lugar, no en doscientos documentos ni en sus versiones.

**Por qué se le puede creer al mail (y por qué no hace falta una Function)**

`d.email == request.auth.token.get('email', '')`. Ese `email` **no es un
dato que mande el cliente**: es un claim del ID token que emite Identity
Platform y que sale del registro de la cuenta. Se verificó contra el
emulador que **ni siquiera un developer claim llamado `email` en un custom
token lo pisa** — el token emitido sigue trayendo el mail de la cuenta. O
sea que forjarlo exige la service account, y quien la tiene ya no necesita
esta colección para nada.

`email_verified` es la otra mitad, y es la que importa el día que alguien
habilite el proveedor de mail+contraseña en la consola: con Google el login
llega siempre verificado, pero un alta con contraseña deja elegir la
dirección **sin probarla**, y sin esta cláusula esa cuenta podría
presentarse con el mail de otra persona del equipo.

Una Function no agrega nada acá y sí quita: la autorización real son las
reglas (es lo que dice el bloque de `/reportes` más abajo), y un `onCall`
tendría que revalidar a mano exactamente lo que estas cuatro líneas ya
verifican contra el token.

**El uid del path es la guarda, y no `resource.data`**

`uid == request.auth.uid` condiciona por la **ruta**, no por el contenido:
no reintroduce el mecanismo de la trampa 7 (una condición sobre
`resource.data` obliga a que toda query traiga el `where` correspondiente).
La contracara es que un publicador no puede **listar** `/usuarios`: pide su
propio documento por id. El único que lista es el admin, y para él la regla
no mira contenido.

**Cuatro cláusulas, y ninguna de adorno**

El primer borrador tenía siete: copiaba de `propuestaValida()` el `hasAll`,
el `is string` y el tope de largo. **Tres de esas no podían fallar**, y la
mutación las delató (`hasAll` daba verde con el aserto puesto). El motivo es
que las dos funciones no se parecen en lo que importa: `propuestaValida()`
acota **texto libre de un desconocido**, y acá el `email` no es un valor que
el cliente elija —tiene que ser **idéntico a un claim del token**—, así que
el tipo y el largo ya los decidió el alta de la cuenta.

 - `hasAll` es letra muerta: una clave ausente la agarra la comparación de
   abajo, porque `.get(clave, default)` devuelve el default y el default
   **no puede ser igual** al mail del token. (En `revisionValida()` sí
   frena, y ahí está dicho por qué: allá `null` es un valor legítimo.)
 - `is string` tampoco: un valor de otro tipo no es igual al mail del
   token, así que la comparación de abajo lo rechaza igual.
 - Y el tope de largo tampoco: el único mail que pasa es el de la cuenta, y
   ése lo acota Identity Platform, no nosotros.

**La cuarta cláusula **no** es de adorno, y creerlo duró un borrador**

`size() > 0` estuvo a punto de irse con las otras tres, con este
argumento: «queda cubierto por `email_verified`, que no puede ser true en
una cuenta sin dirección». Lo marcó el `auditor-privacidad` como un
**supuesto sobre Identity Platform declarado sin verificar**, se probó
contra el emulador, y es **falso**: una cuenta creada con `emailVerified:
true` y **sin** `email` emite un token con `email_verified: true` y sin
claim `email`. Ahí `.get('email','')` da `''` en los dos lados, `'' == ''`
es true, y el registro entraría con el mail vacío.

O sea que la cláusula que parecía la más obvia de borrar era la única de
las cuatro que tapaba un caso que ninguna otra tapa. Tiene su testigo en
`tests/usuarios.integracion.test.ts`.

#### El registro sobrevive al claim, y es a propósito

*Antes de* `allow delete: if false;`

**El registro sobrevive al claim, y es a propósito.** Las actividades que
cargó una cuenta siguen existiendo cuando se le saca el permiso, y su
`createdBy` las sigue señalando: borrar el documento dejaría al panel
mostrando un uid pelado en trabajo que sí pasó. Si alguna vez hay que
borrar de verdad a una persona, es un `delete` con el Admin SDK — una
decisión explícita, no un botón.

### `/actividades/{id}`

#### Solo el admin lee — D-128, desvío deliberado del §5.3 del `CLAUDE.md`, que prescribía…

*Antes de* `allow read: if esAdmin()`

Solo el admin lee — D-128, desvío deliberado del §5.3 del `CLAUDE.md`,
que prescribía `allow read: if resource.data.estado == 'publicado'`.

Esa condición era coherente con §2.4/§2.5 (el público hace UN fetch de
`events.json` y CERO lecturas de Firestore), pero dejaba la puerta
abierta igual — y **las reglas son todo-o-nada por documento: no
filtran campos**. Con la API key web —pública por diseño y versionada
en `.env.production` de un repo público— un anónimo hacía la query con
el `where('estado','==','publicado')` y recibía el documento ENTERO:
`online.url` con `urlPublica:false`, `difusion.notas` y `arrobar`, la
URL del material con `publico:false`, `createdBy`/`updatedBy`,
`sesiones[].calendarEventId` y `imagenes[].storagePath`. Es la lista
completa del §5.1, salteando `toPublic` por completo.

O sea: toda la maquinaria de proyección estaba cuidando una puerta que
tenía otra abierta al lado. Se reprodujo contra el emulador antes de
tocar esto, y los dos `it` de `actividades.integracion.test.ts` lo
fijan — uno por documento y otro por query, porque son dos permisos
distintos.

No rompe nada: el panel siempre está logueado, y el sitio público
(B-01) sirve el `events.json` que produce el build con el Admin SDK. Si
alguna vez hace falta lectura en vivo desde el cliente, el camino **no**
es volver a esta regla: es sacar los campos privados del documento (una
subcolección `privado/{doc}` con `allow read: if esAdmin()`), porque una
regla no puede proyectar.

Nota del emulador, que importa para escribir los tests: cuando la
**lectura** se deniega, el `message` de la `FirebaseError` no es
"Missing or insufficient permissions" —eso es de las escrituras— sino la
traza de evaluación (`false for 'get' @ L50`), o directamente
`Property estado is undefined on object` cuando la regla no se puede
evaluar. Pero el **`code` sí es `permission-denied`** en todos esos
casos, y es `unavailable` si el emulador no está.

Por eso los tests de lectura afirman el `code` y no el mensaje
(`rechazadaPorPermisos` en `actividades.integracion.test.ts`): un
`rejects.toThrow()` pelado lo satisface un emulador caído, y un matcher
por mensaje falla contra la traza. Se probó en las dos direcciones.

**Y el publicador lee **las suyas**, con la trampa 7 a la vista**

B-888. `allow read` **incluye el `list`**, y una condición sobre
`resource.data` obliga a que toda query la traiga como `where`: sin
`where('createdBy','==',uid)` Firestore **rechaza la query entera**, no
filtra (trampa 7, y trampa 13 en Storage). O sea que el listado del panel
para un publicador tiene que ser esa query y no el barrido de hoy — y
`listarActividades()` ordena por `updatedAt`, así que hace falta el índice
compuesto `createdBy ASC, updatedAt DESC` que se agregó a
`firestore.indexes.json`. Es el trabajo de la tajada 2; acá queda dicho
porque la regla es la que lo obliga.

El otro efecto, y hay que saberlo: `slugDisponible()`
(`src/lib/actividades.ts`) barría **toda** la colección sin `where`, así
que para un publicador esa query se rechazaba entera. El slug único es un
invariante de todo el catálogo y no se puede verificar mirando solo lo
propio. **Lo resolvió la tajada 2 con `/slugs/{slug}`** — el bloque está
más abajo en este archivo, con el descarte de la Function anotado.

`.get('createdBy', '')` y no `resource.data.createdBy`, y esto se probó
contra el emulador en las dos formas: las dos sirven para el análisis de
la query (la lista con el `where` correcto pasa igual), pero el acceso
directo devuelve `Property createdBy is undefined on object` sobre un
documento anterior al campo, y con el default el rechazo es limpio. Es el
mismo idiom que `esAdmin()` y por el mismo motivo.

**Y desde B-919, también **las de su ciudad****

Pedido del dueño: «ella solo va a cargar eventos en Mar del Plata pero
puede ser que no sea la única. La idea es que en su bandeja de eventos
aparezcan los que ella creó (puede full editar) pero también aparezcan
los de esa ciudad que están en la base». Y la corrección que define la
forma de esta regla: **«era modo lectura los otros que no son de ella»**.

Por eso la ciudad entra en `allow read` y en **ninguna** de las tres
escrituras. Lo ajeno de su ciudad se ve y no se toca: `update` y `delete`
siguen pidiendo `createdBy == uid`, palabra por palabra igual que antes
de este ítem. Es la versión más chica del permiso que satisface el pedido,
y la que no obliga a contestar «¿puede borrar trabajo de otro?».

**Las tres cláusulas del disyunto, y por qué cada una**

1. `resource.data.get('ciudades', [])` — **`ciudades` y no
   `modalidades[].sede.ciudad`**, que es donde la ciudad vive de verdad
   (D-130). Dos motivos, y cualquiera de los dos alcanza:
     · una regla **no puede inspeccionar adentro de un array de maps** —
       es lo mismo que frenó abrir `/opciones` en B-888— así que
       `modalidades` no es consultable desde acá ni con un `where`;
     · y hasta B-950 la ciudad era un `<input>` de **texto libre**, así
       que «Mar del Plata», «mar del plata» y « MAR DEL PLATA » eran tres
       strings distintos y un `==` contra lo tipeado era **un permiso que
       falla en silencio**. Desde D-710 es taxonomía y esa mitad dejó de
       valer para lo nuevo — pero **sigue valiendo para lo viejo**: el
       backfill (`npm run geografia:sembrar`) es opcional a propósito, así
       que hay documentos con la forma anterior y la regla los ve crudos.
   `ciudades` es el derivado normalizado que `formADocumento` escribe en
   cada guardado, con el MISMO `slugify` que usa el claim (D-690).

2. `in` sobre una lista **sí** se puede en una regla, y por eso el campo
   es un array de slugs y no un escalar: una actividad presencial en dos
   ciudades tiene que aparecerle a las dos publicadoras.

3. `request.auth.token.get('ciudad', '') != ''` **no es de adorno, y se
   probó**: `--publicador` sin `--ciudad` produce un claim sin ciudad, y
   ahí `.get('ciudad','')` da `''`. `ciudadesDe()` filtra los vacíos, así
   que hoy ninguna actividad guardada desde el panel tiene `''` en la
   lista — pero **una escrita a mano sí puede**, y sin esta cláusula esa
   actividad se la abriría a toda cuenta publicadora sin ciudad. Es la
   misma lección que `size() > 0` en `usuarioValido()`: la cláusula que
   parecía tapada por otra era la única que tapaba su caso. Su testigo
   está en `tests/rol-publicador.integracion.test.ts`.

**El `list`, que es donde esto se paga (trampa 7)**

`read` incluye `list`, y ahora la condición es una **disyunción**: no hay
una sola query que la satisfaga entera. Firestore no filtra, **rechaza la
query completa**, así que el listado del panel necesita **dos** consultas
—`where('createdBy','==',uid)` y `where('ciudades','array-contains',
ciudad)`— unidas en memoria. Se midió contra el emulador que cada una pasa
por su disyunto y que un `or()` de las dos **también** pasa; se eligieron
las dos sueltas igual, y el motivo está en `listarActividades()`.
El índice `ciudades ARRAY_CONTAINS, updatedAt DESC` está en
`firestore.indexes.json` por el `orderBy` de esa segunda query.

**De lo ajeno de su ciudad, **solo lo publicado** (B-920, roadmap 2.5)**

Decisión del dueño, tomada **antes** de dar la segunda cuenta: una regla
es todo-o-nada por documento, así que el disyunto de la ciudad entregaba
el documento crudo —link de la reunión, `difusion`, uids— también de los
**borradores** ajenos, de los que nunca salió nada a ninguna parte. Con la
cláusula de `estado`, lo ajeno que ve ya era público en su mayor parte; lo
propio lo sigue viendo entero, en cualquier estado. La segunda query de
`listarActividades` lleva el mismo `where` (trampa 7), y su índice está
en `firestore.indexes.json`.

#### Las tres escrituras, separadas porque el dueño se verifica distinto

*Antes de* `function dentroDeSuCiudad() {`

**Las tres escrituras, separadas porque el dueño se verifica distinto**

Un publicador **nace dueño** de lo que crea y no puede dejar de serlo ni
volverse dueño de lo ajeno. Cada una de esas dos mitades es una cláusula,
y las dos hacen falta:

 - en el `create`, `request.resource.data.createdBy == uid`: nadie carga
   una actividad a nombre de otro;
 - en el `update`, el dueño se mira en el documento **previo**
   (`resource.data`), así que una actividad ajena no se puede tomar
   escribiéndole el `createdBy` propio: la regla ya falló antes de mirar
   lo que se quiere escribir;
 - y además `createdBy` **no puede cambiar** en el update, o sea que
   tampoco se puede regalar la propia. Sin esa cláusula un publicador
   podría empujar contenido al nombre de otra cuenta —incluido un admin—
   y perder de vista lo que cargó.

**`updatedBy` tiene que ser el propio**, que es la otra mitad de la marca
de autoría: desde B-888 el panel muestra el mail de quien tocó el
documento por última vez, así que dejarlo libre sería dejar firmar a
nombre de otro. Los tres caminos de escritura del panel ya lo escriben
siempre (`formADocumento`, `marcarCupoCompleto`, `restaurarCampo`), así
que la cláusula no rompe nada y fija lo que hoy es costumbre.

**Lo que a propósito NO se restringe: `estado`.** El pedido del dueño es
que lo que carga un publicador salga publicado sin que nadie revise, y que
pueda publicar, despublicar y volver a borrador lo suyo. Si alguna vez hay
que moderar, la cláusula va acá y no en el panel.

El admin queda como estaba —puede todo, incluido reasignar un
`createdBy`—: no es una omisión, es el rol que ya existía.

**B-921 — el publicador con ciudad carga **solo en su ciudad****

La decisión del dueño, textual: «un publicador que tiene una ciudad
asignada debería no poder publicar fuera de esa. Puede haber
publicadores generales» (D-1150).

`dentroDeSuCiudad()` mira el documento que **se va a escribir**:

 1. **Claim sin ciudad → pasa.** Es el publicador **general**
    (`--publicador` sin `--ciudad`): carga donde sea. Su lectura no
    cambió —ve lo suyo y nada más—, así que «general» es dónde carga, no
    qué ve (D-1152).
 2. **`ciudades.hasOnly([su ciudad])` → pasa.** `hasOnly` es «todo
    elemento de la lista está en esta otra», así que una actividad con una
    sede en su ciudad y otra en Rosario **no** pasa. Y **una lista vacía
    pasa**, que es la decisión sobre lo virtual (D-1151): una reunión por
    Meet no pasa en ninguna ciudad, así que no pasa fuera de la suya, y
    negarla le sacaría a una publicadora de Mar del Plata el club que
    hace por Zoom.
 3. **Y la primera sede tiene que tener ciudad** (D-1154). Fuera de CABA
    la ciudad no se exige para publicar, y `ciudadesDe()` descarta las
    vacías: sin esta cláusula, una presencial en Santa Fe **sin ciudad**
    quedaba con `ciudades: []` y pasaba por el punto 2 como si fuera
    virtual. Lo encontró el `auditor-privacidad`. Se mira en `sede`, el
    derivado «la primera fila que tenga sede» (D-130), porque es lo único
    de las sedes que una regla puede leer; las filas siguientes las frena
    el panel (`alcanceDeCiudad.ts`) y quedan dentro del límite de abajo.
    `sede` ausente o `null` es una actividad sin sede: la virtual.
 4. **Si no, no.** Una `ciudades` que no sea lista (escrita a mano) hace
    tirar a `hasOnly`, y una `sede` que no sea map hace tirar al `get`: una
    regla que tira deniega, así que falla cerrado.

**Mira `ciudades` y no `modalidades`, y ése es el límite.** Es el mismo
derivado de D-690 —una regla no puede recorrer un array de maps—, así que
la garantía es «nadie que guarde por el panel carga fuera de su ciudad».
Quien arme el documento a mano con el SDK puede escribir una sede de
Rosario con `ciudades: ['mar-del-plata']`: el derivado mentiría, y esta
regla no tiene con qué verlo. No es una fuga —es contenido propio,
publicado en otra ciudad por una cuenta que ya publica sin revisión— y
está anotado como B-1920 con su arreglo.

`request.auth.token.get('ciudad', '')`, con default, por el mismo motivo
que `esPublicador()`: una clave ausente de un map es un evaluation error.

#### B-919 no tocó ni una letra de estas dos reglas, y eso es la decisión

*Antes de* `allow update: if slugDeActividadIntacto()`

**B-919 no tocó ni una letra de estas dos reglas, y eso es la decisión.**
(B-921 le sumó al `update` la cláusula de la ciudad de abajo, que es
sobre **dónde** se escribe lo propio y no sobre de quién es.)
El alcance por ciudad es de lectura: «era modo lectura los otros que no
son de ella» (el dueño). Así que lo de su ciudad que cargó otra cuenta se
ve y no se escribe, y no hay ninguna pregunta que contestar sobre borrar
trabajo ajeno ni sobre apropiarse de una ficha. Si alguna vez hace falta
que edite lo ajeno de su ciudad, el disyunto de `read` se copia acá — y
recién ahí hay que decidir qué pasa con `delete` y con `createdBy`.

**B-921 — y en el update, «lo ya cargado no se toca».** La segunda mitad
del disyunto deja pasar una edición que **no cambia** `ciudades`: una
actividad propia que ya estaba en otra ciudad antes de esta regla se
sigue pudiendo mantener —despublicarla, marcar el cupo, corregir una
fecha—, pero no mudarla a una tercera. Sin ella, la regla nueva le
dejaría congeladas cosas que cargó cuando estaba permitido, y ni siquiera
podría cancelarlas.

Lo que cierra es el otro borde que B-921 anotaba: **editar la sede de una
propia para mandarla a otra ciudad** cambia `ciudades` (lo reescribe
`formADocumento` en cada guardado), así que cae en la primera mitad y
rebota. El `==` de listas es **en orden**: reordenar dos ciudades ajenas
cuenta como cambio, y falla cerrado.

Un documento anterior a B-919 sin `ciudades` se compara como `[]`, y el
panel le va a escribir el derivado: si es de su ciudad pasa por la
primera mitad, y si es de otra no pasa por ninguna. Es otro motivo para
que el backfill (`npm run ciudades:sembrar:prod`) sea un paso del
despliegue.

#### B-2210 — el slug de una actividad que estuvo publicada no cambia (trampa 10)

*Antes de* `function slugDeActividadIntacto() {`

B-2210 — **el slug de una actividad que estuvo publicada no cambia**
(trampa 10). El formulario y la restauración del historial ya lo frenan
(`slugRestaurable`), pero hasta acá la regla no: la consola o un SDK con
la sesión de alguien podían cambiar la URL de una página indexada. Es la
misma guarda que tienen las fichas de Espacios (`slugDeLibreriaCongelado`):
la marca `publicadaAlgunaVez`, o el estado si la marca todavía no llegó.
Al **publicar** se puede elegir el slug: el previo no estaba publicado.

#### Borrar lo propio sí, y es una decisión y no un descuido

*Antes de* `allow delete: if esAdmin()`

Borrar lo propio sí, y es una decisión y no un descuido: `estado:
'borrador'` ya saca una actividad del sitio y de Calendar (§7.3), así que
negar el borrado no protegería nada —solo dejaría al publicador
acumulando— y el §12 guarda la versión del borrado (B-41), que es de donde
se recupera. Lo ajeno, no: es la misma cláusula del update.

#### §12 — historial de versiones

*Antes de* `match /versiones/{version} {`

§12 — historial de versiones. Solo lo escribe la Function con Admin SDK.

**Y sigue siendo solo del admin, también con el rol nuevo** (B-888). El
panel del publicador es su listado más la vista de calendario; el
historial es una de las pantallas que no ve, así que la regla dice lo
mismo que la UI en vez de contradecirla.

Y si algún día hay que abrirlo, el problema no es encontrar el dueño —el
documento de la versión guarda el documento entero, así que lo tiene en
`documento.createdBy`— sino que **`read` incluye `list`**: el historial se
lista, y con una condición sobre `resource.data` esa query necesitaría
`where('documento.createdBy','==',uid)` y su índice, o un `get()` al
documento padre desde la regla (que se factura como lectura en cada
evaluación). Nada de eso hace falta hoy.

### `/slugs/{slug}`

#### EL ÍNDICE DE SLUGS — B-888, tajada 2

*Antes de* `function reservaValida(slug) {`

**EL ÍNDICE DE SLUGS — B-888, tajada 2**

**Qué problema resuelve.** `slugDisponible()` barría toda la colección sin
`where`, y con la regla de `/actividades` de arriba esa query se le rechaza
**entera** a un publicador (trampa 7). Y no tiene arreglo dentro de la
regla: el slug único es un invariante de **todo** el catálogo, y una regla
es todo-o-nada por documento — no puede contestar «¿existe otra actividad
con este slug?» mirando solo lo propio.

**Por qué esta colección y no una Function (D-660)**

La alternativa escrita en B-888 era un `onCall` que hiciera la query con el
Admin SDK. Se descartó por tres cosas, y la tercera es la que decide:

 1. **Ninguna acción del panel bloquea hoy sobre una Function.** Las cinco
    que existen son asíncronas y best-effort (el historial, el sync, la
    optimización, el rebuild, los issues): si una se cae, el panel sigue
    guardando. Meter una en el camino sincrónico del guardado —la acción
    más usada— sería el primer lugar donde un cold start deja a alguien sin
    poder guardar.
 2. **El CI no la podría probar.** `push-main.yml` levanta
    `--only auth,firestore,storage`, así que un `onCall` en el camino de
    guardado de **todos** los roles sería el único paso del guardado que
    nada ejercita. Esto, en cambio, es Firestore: lo prueban los emuladores
    que ya corren, con `cargarReglas()` y con mutaciones.
 3. **Y la dirección en la que falla.** Un `onCall` es check-then-write,
    igual que el barrido de hoy: dos guardados simultáneos con el mismo
    slug pasan los dos. Acá la unicidad la decide el **servidor**: un
    `create` sobre un documento que existe es un `update`, y `update` está
    en `false`. O sea que esto no reemplaza el chequeo: lo convierte en un
    invariante. Es lo único de toda la tajada que deja el catálogo mejor
    que antes de que existiera el rol.

**Lo que hay que saber para no romperlo**

**El índice es una segunda derivación del slug, y esa clase de cosa se
desincroniza** (B-88). Lo que la sostiene es que se escribe en los mismos
cuatro lugares que escriben el slug —crear, editar cuando cambió, borrar y
restaurar del historial—, centralizados en `src/lib/slugs.ts`, y que
**todas sus formas de fallar fallan cerradas**: una reserva que queda
huérfana hace que un nombre no se pueda usar (visible, y lo libera
`scripts/sembrar-slugs.mjs --reparar`), nunca que dos actividades compartan
una URL — que es el daño de la trampa 10.

**Y la siembra es obligatoria**: las actividades que ya existen no tienen
reserva, así que sin correr el script sus slugs se leerían como libres. Por
eso el script deja `/slugs/_indice`, y el panel **se niega a guardar** si
ese documento no está, en vez de creer que todo está libre. El `_` lo hace
inalcanzable como slug: `slugify` solo produce `[a-z0-9-]`, que es lo mismo
que exige el `matches` del `create` de abajo.

`list` en `false` y no en `esDelPanel()`: enumerar el índice es enumerar
las direcciones web de **todos** los borradores, que es justo lo que
`/actividades` le cierra a un publicador. Se llega por id o no se llega.

**Los dos límites que esto ACEPTA, dichos al derecho**

Los marcó el `auditor-privacidad`, y van escritos porque el resto de este
bloque argumenta largo lo que cierra y no decía nada de lo que deja pasar.

 1. **Un `get` entrega la reserva entera, `porUid` incluido.** Una regla es
    todo-o-nada por documento y no proyecta (es D-128 otra vez), así que un
    publicador que pregunte por un slug —y los publicados están en la URL
    del sitio— se entera de **qué uid** lo reservó, incluido el de un admin.
    No hay arreglo estrecho: condicionar el `get` por `porUid` rompería la
    unicidad, porque el publicador **tiene que** poder saber que un nombre
    ajeno está tomado. Lo que se entrega es un uid pelado, que él no puede
    resolver a un mail (el directorio le está cerrado). Se acepta, y tiene
    su caso positivo en `tests/rol-publicador.integracion.test.ts` para que
    el día que alguien intente cerrarlo se vea qué se rompe.
 2. **Un publicador puede reservar un nombre sin cargar la actividad.**
    `reservaValida()` no verifica que `actividadId` exista: hacerlo pediría
    un `get()` a `/actividades` desde la regla, facturado en cada
    evaluación. O sea que puede tomar `taller-de-poesia-2027` y nadie más lo
    puede usar. Falla **cerrada** —un nombre que nadie puede usar, nunca dos
    actividades con la misma URL— y lo barre
    `scripts/sembrar-slugs.mjs --reparar`, que saca toda reserva sin
    actividad viva. Es el mismo tipo de límite aceptado que `storage.rules`
    declara para su prefijo plano.

**Tres cláusulas y ninguna de adorno, igual que `usuarioValido()`.** El
primer borrador tenía cinco, y **dos no podían fallar**. La primera la marcó
el `auditor-privacidad`; la segunda la delató la mutación al ir a probarlas:

 - **`hasAll` de las tres claves** (copiado de `propuestaValida()`): si falta
   `actividadId`, el `.get()` da `''` y lo agarra el `size() > 0`; si falta
   `porUid`, `'' == request.auth.uid` es false (con `esDelPanel()` el uid
   nunca es vacío); si falta `creadoEn`, `null == request.time` es false.
 - **`actividadId is string`**: un valor de otro tipo no tiene `.size()`, así
   que lo rechaza igual el `size() > 0` de abajo —por un *evaluation error*,
   que deniega—. Es **exactamente** el mismo caso que el `is string` que se
   borró de `usuarioValido()` tres funciones más arriba, y por el mismo
   motivo.

Una cláusula que no puede fallar en una regla de seguridad es peor que
ninguna: se lee como load-bearing y el que venga la va a cuidar en vez de
mirar la que sí frena. Las tres que quedan se pueden mutar, y cada una tiene
su caso en `tests/rol-publicador.integracion.test.ts`.

#### `update` en `false`, y es la cláusula entera de la unicidad

*Antes de* `allow update: if false;`

**`update` en `false`, y es la cláusula entera de la unicidad.** No es
simetría ni prolijidad: es lo que hace que un `setDoc` sobre un slug ya
reservado sea un `update` y lo rechace el servidor. Aflojarlo a
`esDelPanel()` deja que el segundo guardado pise la reserva del primero y
la colección pasa a ser un registro de intenciones en vez de un índice.

#### Liberar el nombre

*Antes de* `allow delete: if esAdmin()`

Liberar el nombre: al borrar la actividad, y al cambiarle el slug antes
de publicarla (trampa 10 — después de publicar no se cambia).

El publicador libera **las suyas**, por `porUid`, que es el mismo dato que
el `create` obliga a que sea el propio. No se mira el dueño de la
actividad —eso pediría un `get()` a `/actividades` desde la regla, que se
factura como lectura en cada evaluación, y es lo mismo que el bloque de
`versiones` ya descartó—. La consecuencia está dicha en `slugs.ts`: si un
admin le renombró el slug a la actividad de un publicador, la reserva
queda a nombre del admin y el publicador no la puede liberar al borrar.
Falla cerrada (un nombre que no se puede reusar) y la barre el script.

### `/opciones/{campo}`

#### Roadmap 1.5 (B-2172) — `organizador` es la única taxonomía que no se lee sin sesión

*Antes de* `allow read: if campo != 'organizador' || esDelPanel();`

Roadmap 1.5 (B-2172) — **`organizador` es la única taxonomía que no se
lee sin sesión.** Las demás son vocabulario del sitio y sus chips salen
al público (§4.4); ésta no: un organizador suele ser **una persona**, y
la lista junta los de todas las actividades, borradores incluidos. El
índice ya la deja afuera (`TAXONOMIAS_FUERA_DEL_INDICE`) y el build la
lee con el Admin SDK, así que la única lectura de cliente que queda es
la del panel (`useOpciones`). Con `if true`, la lista entera salía por un
`getDoc` anónimo con la API key pública, sin pasar por ningún build.

#### §4.3 — `aprobada` decide si una opción creada con "Otro" entra al desplegable de las…

*Antes de* `allow write: if esAdmin();`

§4.3 — `aprobada` decide si una opción creada con "Otro" entra al
desplegable de las demás cuentas. Aprobar es, a nivel de reglas, una
escritura más de este documento: la autoridad para aprobar es el claim
`admin`, el mismo que ya habilita crear la opción y editar cualquier
actividad.

No se intenta una regla más fina (ej.: "solo el dueño puede aprobar")
porque las reglas no pueden inspeccionar qué elemento del array cambió:
`valores` llega como un array de maps y no hay forma de compararlo
elemento por elemento contra el anterior. Una regla que no puede
verificar lo que promete es peor que no tenerla. Si en algún momento
hace falta separar "quien carga" de "quien valida", el camino es un
claim aparte (`curador`) y mover la aprobación a un solo campo o a un
documento propio, que sí es verificable.

**El publicador no escribe acá, y es por el párrafo de arriba** (B-888).
`/opciones/{campo}` es un documento **compartido por todo el sitio**: los
chips de filtro salen de él (§4.4) y renombrar una etiqueta cambia lo que
ve el público. Y como las reglas no pueden inspeccionar qué elemento del
array `valores` cambió, darle `write` no sería «puede agregar una opción
con Otro»: sería **puede reescribir la taxonomía entera** —borrar valores,
dar vuelta `fijo`, aprobar lo que quiera— sin una sola cláusula que lo
verifique. Una regla que no puede verificar lo que promete es peor que no
tenerla, que es lo que ya decía este bloque.

Tenía una consecuencia concreta para la tajada 2: `upsertOpcion()` y
`registrarUsos()` corren al guardar una actividad (D-02), así que **con
este rol esas dos escrituras se rechazan** — y el `catch` de
`registrarUsos` es mudo a propósito, o sea que fallarían en silencio en
cada guardado.

Se resolvió en la tajada 2 no ofreciéndole «Otro…» y salteando las dos
escrituras en el guardado.

**Desde B-893 (D-810) el publicador sí crea etiquetas, y esta regla no
cambió: no pasa por acá.** Pasa por la callable `crearOpcionDelPanel`
(`functions/alta-de-opcion-trigger.js`), que corre con el Admin SDK —o
sea, sin evaluar estas reglas— y por eso **puede** hacer lo que este
bloque dice que una regla no puede: leer el array anterior y verificar
(`cambioInesperado`, en `functions/alta-de-opcion.js`) que lo único que
cambió es **un** elemento agregado con `aprobada: false`, `usos: 1` y la
huella de quien llama — o el `usos + 1` de uno que ya existía. Es el
camino que este comentario anticipaba desde la tajada 1.

Así que el `allow write` sigue en `esAdmin()` **a propósito**: abrirlo
ahora para el publicador sería volver a darle «reescribir la taxonomía
entera» por una puerta que no verifica nada, al lado de una que sí.
`tests/rol-publicador.integracion.test.ts` sigue exigiendo el rechazo.

Lo que queda afuera: los `usos` de las opciones que el publicador
**elige** del desplegable siguen sin contar (`registrarUsos` se saltea
para su rol). El camino es el mismo —la callable, con otra verificación:
que lo único que cambió son contadores—, y no se hizo en B-893.

### `/reportes/{id}`

#### B-363 — `contexto.pantalla` es el único subcampo de `contexto` que la Function pasa por…

*Antes de* `&& d.contexto.get('pantalla', 'listado')`

B-363 — `contexto.pantalla` es el único subcampo de `contexto` que la
Function pasa por `desSlug()` ANTES del saneador (`functions/reportes.js`).
`desSlug` reemplaza `-` por espacios, y eso le desafina los patrones al
saneador: `https://mi-org.zoom.us/…` → `Https://mi org.zoom.us/…` ya no
matchea `LINK_REUNION` (que no cruza un espacio), y se publicaría
legible. `severidad` no corre este riesgo porque ya está acotado arriba
por `in [...]`; `pantalla` no lo estaba. Acotarlo acá es más simple que
reordenar el armado del issue (`redactar` corre sobre el cuerpo entero,
no por campo — D-197), y cierra la única vía por la que ese campo podía
traer algo que no sea uno de los cinco valores fijos de `PANTALLAS`
(`src/types/reporte.ts`). `.get()` con default porque `contexto` no
fuerza `pantalla` con `hasAll`, así que puede venir ausente.

#### B-31 — el único cambio que el panel puede hacerle a un reporte ya creado

*Antes de* `function reintentoValido() {`

B-31 — el único cambio que el panel puede hacerle a un reporte ya creado:
volver a intentar la publicación de uno que quedó en `error`.

El ciclo de vida sigue siendo de la Function; esto no lo abre, agrega
**una** transición y la deja verificable en la regla misma. Cinco
condiciones, y cada una tapa una forma de hacer daño:

 - `estado == 'error'` de partida: no se puede "reintentar" algo que está
   en vuelo (`enviando`) ni ya publicado, que es como se crearían dos
   issues del mismo reporte.
 - `github == null` de partida: defensa en profundidad de lo mismo. Si el
   documento ya tiene número de issue, no hay nada que reintentar.
 - solo cambian cuatro campos: el texto del reporte —lo que va al repo
   PÚBLICO— no se puede editar por este camino. Reintentar publica lo
   mismo que se guardó, no otra cosa.
 - `intentos == 0`: es lo que hace que el reintento sirva. `decidirAccion`
   de `functions/reportes.js` ignora un reporte con los intentos
   agotados, así que mover solo el estado dejaría el botón sin efecto en
   el caso más común (falló tres veces por un token vencido).
 - `error == null`: se limpia el mensaje del fallo anterior, que si no
   queda contradiciendo al estado nuevo en la pantalla.

Borrar sigue prohibido: un reporte es el pedido de una persona, y el
panel no tiene por qué poder hacerlo desaparecer.

#### Todo con `.get(clave, default)` y no con acceso directo, por el mismo motivo que…

*Antes de* `return previo.get('estado', '') == 'error'`

Todo con `.get(clave, default)` y no con acceso directo, por el mismo
motivo que `esAdmin()`: leer una clave ausente de un map es un
evaluation error, no `false`. `actualizadoEn` es el caso real —es
opcional en el documento— y `github` lo sería en un documento anterior
al campo.

Igual que en `/actividades`, el emulador sigue reportando "evaluation
error" en algunos rechazos: evalúa ramas que la conjunción no necesita.
Es cosmético —deniegan igual, y los siete tests de B-31 lo fijan— y no
se arregla escribiéndolo de otra forma: se probó con `.get()` y con
`keys().hasAll()`, y el log dice lo mismo.

#### B-580 — el segundo (y único otro) cambio que el panel puede hacerle a un reporte ya creado

*Antes de* `function resueltoValido() {`

B-580 — el segundo (y único otro) cambio que el panel puede hacerle a un
reporte ya creado: marcarlo resuelto, o reabrirlo.

El dueño pidió que la pantalla de reportes deje de mostrar todo lo que
se cargó alguna vez y refleje solo los abiertos. La alternativa —que un
issue cerrado en GitHub marque el reporte solo— es la sync
GitHub→Firestore que el dueño **descartó** en esta misma tanda (B-30,
"dejamos como está") y que además el §2.1 del `CLAUDE.md` ya prohíbe
para Calendar por el mismo motivo (D-310): Firestore es la única fuente
de verdad, y quien cierra el reporte es un admin desde el panel.

Mismo criterio que `reintentoValido`, con `resuelto` en vez del ciclo
de vida de envío:

 - solo pueden cambiar `resuelto` y `actualizadoEn`: el texto, el
   estado de envío y el resto del documento no se tocan por acá.
 - `resuelto` tiene que estar de verdad en el diff (`hasAny`), y no
   solo `actualizadoEn` — una escritura que no cambia nada de lo que
   esta regla habilita no tiene motivo para pasar por ella.
 - `resuelto` tiene que ser un booleano: cualquier otro tipo (string,
   número) rompería el filtro `!r.resuelto` del panel de formas raras.
 - sin condición sobre el `resuelto` PREVIO, a propósito: al revés que
   el reintento (que es una transición de un solo sentido,
   `error`→`pendiente`), acá las dos direcciones son válidas — marcar
   resuelto y reabrir son la misma operación de escritura, y el botón
   del panel manda el valor que corresponda.

#### Reportes del panel (bugs y sugerencias)

*Antes de* `match /reportes/{id} {`

Reportes del panel (bugs y sugerencias). Los crea un admin desde
/admin y la Function `reporteAIssue` los publica como issue de GitHub.

Las reglas son la autorización real: por eso la Function es un trigger
de Firestore y no un `onCall` que tenga que revalidar el claim a mano.

Se valida la forma del documento, no solo quién escribe: el reporte
termina en un repo PÚBLICO, y el estado inicial es lo que decide si la
Function lo toma. Sin esto, un admin distraído (o un script con su
token) podría crear un reporte que nace "creado", o con los intentos
gastados, y nunca se publicaría.

#### Los admins leen todos los reportes

*Antes de* `allow read: if esAdmin();`

Los admins leen todos los reportes: es una bandeja compartida.

**Cerrada al publicador, las tres** (B-888), y no por simetría sino por lo
que hay adentro. Un reporte lleva `reportadoPor.email` —el mail de otra
cuenta del panel— y texto libre que alguien tipeó mientras le fallaba algo;
la bandeja es compartida entre los que la comparten. Y el `read` es
todo-o-nada por documento: no hay forma de entregar «solo los suyos» sin
una condición sobre `resource.data` que además arrastraría el `where` de la
trampa 7 a la pantalla de reportes.

Que un publicador pueda reportar un bug es razonable y se decide con el
dueño, no acá: sería un `create` propio, con `reportadoPor.uid ==
request.auth.uid` —que la regla ya exige— y **sin** abrir el `read`.

#### El ciclo de vida (estado, intentos, github) lo mueve la Function con el Admin SDK, que no…

*Antes de* `allow update: if esAdmin() && (reintentoValido() || resueltoValido());`

El ciclo de vida (estado, intentos, github) lo mueve la Function con el
Admin SDK, que no pasa por estas reglas. Las únicas dos excepciones son
el reintento de B-31 y marcar/reabrir resuelto de B-580, cada una
acotada arriba a los campos que le corresponden.

### `/sistema/{doc}`

#### Lo que el backend calcula y el panel mira

*Antes de* `match /sistema/{doc} {`

Lo que el backend calcula y el panel mira. Cuatro documentos hoy:

 - `rebuild` — el flag de rebuild pendiente del §8;
 - `audiencia-del-mes` — el mes y dos agregados de GA4 (B-771); lo lee el
   build con el Admin SDK para `/anunciar`, así que no necesita lectura acá;
 - `analitica-serie` — las visitas por día de GA4, agregados sin persona
   (B-2236); lo lee el gráfico del panel;
 - `analitica-sitio` — el resumen diario de GA4 y Search Console
   (B-374/B-373), y **éste lleva contenido**: los rankings de páginas del
   sitio y las consultas con las que Google nos muestra, o sea texto que
   una persona tipeó. Por eso la lectura es de admin y no de cualquiera.

`write: if false` para todos, incluido el admin: todos los escribe el
Admin SDK desde una Cloud Function, que no pasa por reglas. Así nadie
puede pisarle al tablero un número inventado.

`tests/sistema.integracion.test.ts` lo fija contra el emulador — era la
única colección con contenido sin test de reglas, y aflojar esto a
`if true` no rompía nada.

#### Sin cambios con el rol nuevo (B-888)

*Antes de* `allow read: if esAdmin();`

Sin cambios con el rol nuevo (B-888): `analitica-sitio` trae los rankings
de páginas y **las consultas con las que Google nos muestra**, o sea texto
que tipearon visitantes, el flag de rebuild es infraestructura, y la
audiencia y la serie de visitas (B-2236) son números del sitio entero.
Nada de eso es «lo que él creó». El `write: if false` ya alcanza a los
dos roles porque no mira quién escribe.

### `/propuestas/{id}`

#### PROPUESTAS DE ORGANIZADORES — B-830

*Antes de* `function fechasValidas(fechas) {`

**PROPUESTAS DE ORGANIZADORES — B-830**

`docs/prd/01-propuestas-de-organizadores.md`. Es la colección que va a
aceptar **la primera escritura anónima del proyecto**, y por eso este
bloque es el más delicado del archivo.

**Hoy el `create` sigue cerrado a admin, a propósito.** Ver el comentario
del `allow create` más abajo: falta que App Check esté **exigiendo**
(B-836a, pasos del dueño), y sin eso abrir la puerta es publicar un
endpoint de escritura a Firestore sin nada que frene a un script.
`tests/escritura-anonima.integracion.test.ts` es el testigo: mientras esté
verde, nadie escribe sin el claim.

La forma se valida acá y no solo en el schema de zod, por lo mismo que
`reporteValido()` y con más razón: del otro lado hay un anónimo, así que
**el schema se saltea con un `curl` y esto no**. Los números son los mismos
de `src/types/propuesta.ts` y los ata `tests/propuestas.test.ts`, que lee
este archivo.

Lo que las reglas **no pueden** hacer, y hay que saberlo: no iteran una
lista, así que de `incluye` se puede acotar la cantidad y **no** el largo
de cada elemento. El tope de tamaño del documento (1 MB) es el techo real,
y la defensa de fondo es que **nada de una propuesta llega a una salida
pública sin que un admin la convierta en actividad**.

#### `hasOnly` sobre las claves de cada fila no se puede sin iterar, así que lo que se acota…

*Antes de* `return fechas is list && fechas.size() >= 1 && fechas.size() <= 12;`

`hasOnly` sobre las claves de cada fila no se puede sin iterar, así que
lo que se acota es la cantidad y el tipo. La forma de cada fila la
valida el schema, y el daño posible queda en «el admin ve una fila
rara» — nada se publica sin que la convierta.

#### `hasOnly` + `hasAll`, y acá el `hasAll` sí hace falta — lo encontró el…

*Antes de* `return lugar == null || (`

**`hasOnly` + `hasAll`, y acá el `hasAll` sí hace falta** — lo encontró el
`auditor-privacidad`. Con `.get(k, '')` y solo `hasOnly`, `lugar: {}` y
`lugar: { barrio: 'x' }` **entraban**: el `.get()` devuelve `''` y los tres
asertos de tamaño pasan. Es el espejo exacto de `imagenValida()`, donde el
mismo `.get()` está para que el mapa vacío se **rechace**: la diferencia es
la cota mínima, que acá no puede estar porque el schema pide **uno** de los
dos primeros y no los tres.

#### Una URL de afuera o un objeto de nuestro bucket, nunca las dos (DEC-11)

*Antes de* `return imagen == null || (`

Una URL de afuera **o** un objeto de nuestro bucket, nunca las dos
(DEC-11). Dos mitades, y cada una tapa una forma distinta:

 - **`hasOnly`** rechaza el mapa con las **dos** claves: ninguno de los
   dos `hasOnly` acepta la clave del otro. Verificado por mutación —
   sacarlo deja pasar `{url, storagePath}`.
 - **`.get(clave, '')` + `size() >= 1`** rechaza el mapa **vacío** y la
   cadena vacía. Va con `.get()` y no con acceso directo por el mismo
   motivo que `esAdmin()`, dicho al principio de este archivo: leer una
   clave ausente de un map es un *evaluation error*, no `false`. El
   error deniega igual, así que la regla «funcionaría» — pero por el
   camino equivocado, con un mensaje que no dice nada y sin una cláusula
   que se pueda mutar para comprobarla.

**Acá hubo dos cláusulas que no hacían nada**, y las encontró la
verificación por mutación, no la lectura: primero un `size() == 1` con un
comentario que decía que era lo que hacía excluyente al par (falso: eso lo
hace `hasOnly`), y después un `hasAll` puesto para tapar el mapa vacío
(falso también: lo tapaba el error de evaluación). Sacar cualquiera de las
dos dejaba los casos en verde. Una cláusula que no puede fallar en una
regla de seguridad es peor que ninguna: se lee como load-bearing, y el que
venga la va a cuidar en vez de mirar la que sí frena.

#### Acotado al prefijo propio, y esto no es higiene

*Antes de* `&& imagen.get('storagePath', '').matches('^propuestas/[A-Za-z0-9_-]+[.](jpg|jpeg`

**Acotado al prefijo propio, y esto no es higiene: evita borrar el
afiche de otra actividad.** Lo encontró el `auditor-privacidad`.

Sin esta cláusula, con la puerta abierta un anónimo puede mandar
`storagePath: 'imagenes/img_<uuid>.jpg'` de una actividad **real y
publicada** — y el path no hay que adivinarlo: `storage.rules` deja
escrito que viaja adentro de la URL de descarga, y `rutaDeMiniatura`
lo deriva al revés desde la miniatura. Con el flujo previsto de
DEC-11 (rechazar → borrar la imagen), rechazar esa propuesta borra
el flyer de otra actividad, en vivo, y el sitio queda con la imagen
rota.

Mismo idiom que el `archivo.matches(...)` de `storage.rules`. Y es un
escalar, no un elemento de lista, así que **acá sí se puede** — a
diferencia de las fechas (B-842).

#### Por qué todo lo anidado se lee con `.get()`

*Antes de* `return d.keys().hasOnly(campos) && d.keys().hasAll(campos)`

**Por qué todo lo anidado se lee con `.get()`**

Es el idiom que este archivo prescribe en `esAdmin()`: leer una clave
ausente de un map es un *evaluation error*, no `false`. El error deniega
igual, así que la regla «funciona» — y por el camino equivocado. Acá eso
importa más que en ninguna otra colección: del otro lado va a haber un
navegador **anónimo**, y el caso más frecuente (un campo opcional que el
cliente omite en vez de mandar `null`) fallaría con una traza de
evaluación en vez de un permission-denied limpio. `reporteValido()` ya lo
había resuelto así para `contexto.pantalla`; este bloque no lo seguía.

**Y hay un efecto que es el que de verdad decide.** Con acceso directo,
la obligatoriedad de cada clave anidada la sostenía el error de
evaluación, o sea **nada declarado**: los `hasAll` que se agregaron para
declararla no se podían mutar —sacarlos dejaba la suite en verde— y eran
la clase de cláusula muerta que este mismo archivo persigue dos funciones
más arriba. Con `.get()`, cada `hasAll` es lo único que exige su clave, y
se puede verificar por mutación.

`contacto` **no** lleva `hasAll` y no es un olvido: sus dos claves son
obligatorias y las exigen sus propias cotas (`via in [...]` falla con
`''`, y `valor.size() >= 3` también), así que un `hasAll` ahí no podría
fallar. Los otros cuatro mapas **sí** lo llevan, porque tienen al menos
un campo opcional cuyo chequeo es `== null` y pasa con la clave ausente.

#### Y `revision` entera en null

*Antes de* `&& d.revision.keys().hasOnly(['porUid', 'en', 'actividadId', 'motivo'])`

Y `revision` entera en null: nadie nace revisado.

**El `.get(clave, 'x')` es lo que rechaza la clave ausente**, y por eso
acá no va `hasAll`: el default es un centinela que **no es `null`**, así
que una clave que falta no puede pasar el `== null`. Ausente y `null`
dejan de ser lo mismo sin necesidad de una cláusula aparte — que además
no se podría mutar, y sería la clase de cláusula muerta que este archivo
persigue dos funciones más arriba.

En `revisionValida()` sí va `hasAll`, y ahí sí frena: los dos campos
opcionales del update se chequean con `== null` **contra un default
`null`**, porque ahí `null` es un valor legítimo que un admin manda.

#### `!esAdmin()` y no `request.auth == null` — lo corrigió el `auditor-privacidad`, y las dos…

*Antes de* `&& ((d.origen == 'formulario-publico' && !esAdmin())`

**`!esAdmin()` y no `request.auth == null`** — lo corrigió el
`auditor-privacidad`, y las dos cosas que arregla son de las que no se
ven venir:

 - crear una cuenta está al alcance de cualquiera con la API key
   pública, así que con `== null` alguien **logueado sin el claim** no
   podría proponer, y el rechazo no diría por qué;
 - y el dueño, que **es** admin y va a tener sesión persistida en el
   mismo origen, no podría usar su propio formulario público. Que hoy
   funcionaría depende de que `/proponer` no inicialice Auth
   (`getAuth()` es lazy en `firebase-client.ts`) — un acoplamiento que
   nadie escribió y que se rompe el día que esa página llame a `auth()`.

La propiedad que se quiere es la misma —una propuesta anónima no puede
decir que la cargó el panel, ni al revés— apoyada en la autoridad real
en vez de en un proxy.

**Se revisó con el rol nuevo y se deja como está** (B-888). La
tentación era cambiarlo por `!esDelPanel()`, ya que un publicador
también es el panel. No: hoy el `allow create` de abajo exige `esAdmin()`
—así que un publicador no puede crear **ninguna** propuesta, de ningún
origen— y esa cláusula sería **letra muerta**, exactamente lo que este
archivo persigue dos funciones más arriba. Y el día que B-836 abra el
`create` anónimo, `!esDelPanel()` reintroduciría el bug que el
`auditor-privacidad` arregló acá, con otra cuenta: un publicador con
sesión no podría usar el formulario público, que es algo que va a hacer
como cualquier persona. Lo que la cláusula tiene que impedir —que una
propuesta de afuera se presente como cargada por el panel— lo sigue
impidiendo la rama de al lado, que exige `esAdmin()` para `origen:
'panel'`.

#### El único cambio que un admin puede hacerle a una propuesta

*Antes de* `function revisionValida() {`

El único cambio que un admin puede hacerle a una propuesta: **moverla de
estado y dejar constancia de quién la revisó**.

Mismo patrón que `reintentoValido()`/`resueltoValido()`: `affectedKeys`
acotado. Y la razón de fondo es la misma que hace que la bandeja valga:
un admin **no puede editar el contenido** de una propuesta. Si hay que
corregir el título, se corrige en la actividad que sale de ella — así la
propuesta queda como prueba de qué se pidió (§4.3 del PRD).

`porUid == request.auth.uid` para que un admin no pueda firmar la revisión
a nombre del otro, igual que `reportadoPor.uid` en `/reportes`.

#### `fotoDescartada` está en `hasOnly` y NO en `hasAll` — B-926, y es el mismo trato que…

*Antes de* `&& d.revision.keys().hasOnly(['porUid', 'en', 'actividadId', 'motivo', 'fotoDesc`

**`fotoDescartada` está en `hasOnly` y NO en `hasAll`** — B-926, y es
el mismo trato que `publicadaAlgunaVez` en los directorios. Es un flag
opcional que solo viaja cuando se convierte una propuesta con foto, y
exigirlo en el `hasAll` haría que toda revisión anterior —y todo
rechazo, que no tiene foto que descartar— rebotara.

Se acota el **tipo** y nada más: quién puede prenderlo ya lo decide
`allow update: if esAdmin()`, y **qué significa** lo decide el trigger,
que es el único que borra. La regla no puede verificar que la foto
exista ni que la persona la haya mirado; lo que sí puede es que no
entre un string donde va un booleano, porque
`decidirBorradoDeImagen` lo lee con `=== true` y un valor raro no tiene
que poder autorizar un borrado irreversible.

#### La bandeja la miran los admin, como `/reportes`

*Antes de* `allow read: if esAdmin();`

La bandeja la miran los admin, como `/reportes`. Y **solo** ellos: el
documento lleva el contacto de quien propuso, que es el primer dato
personal de un tercero que el proyecto guarda (§7 del PRD).

**Ese "solo ellos" ahora también excluye al publicador** (B-888), y acá es
donde más importa: es el único dato personal **de un tercero** que el
proyecto guarda, y una propuesta no es de nadie del panel —no hay un
`createdBy` propio que la vuelva «lo suyo»—. Revisar propuestas es
decidir qué entra al catálogo, que es justamente la autoridad que este rol
no tiene: sus propias actividades salen sin revisión, las de terceros no.
Las tres cláusulas de esta colección se quedan en `esAdmin()`.

#### ✅ LA PRIMERA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA desde el 2026-09-11 (B-896…

*Antes de* `allow create: if propuestaValida();`

✅ **LA PRIMERA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA** desde el
2026-09-11 (B-896, paso 2).

**Qué la sostiene, que son las cinco capas de B-836 y ninguna sobra**

  1. **App Check exigiendo en Firestore** — `ENFORCED` desde el
     2026-09-10 (B-836a paso 6). Es la capa que acota el **volumen**, que
     es lo único que `propuestaValida()` no puede: la regla mira la forma
     de una escritura, no cuántas llegan, y cada una es una escritura
     facturada en un proyecto Blaze.
  2. **`propuestaValida()`** — conjunto exacto de campos y topes de largo.
  3. **Los topes de tamaño y forma** de cada campo, acá mismo.
  4. **El honeypot y el tiempo mínimo de tipeo**, en `FormularioPublico`.
  5. **El barrido programado** de `functions/retencion.js`, que además es
     lo que honra DEC-13: la propuesta rechazada y la que nadie tocó se
     borran a los 30 días, documento **e** imagen.

**Y la foto NO entra por acá**

El flyer va por `subirFlyerDePropuesta`, una callable con
`enforceAppCheck: true` que sanea del lado del servidor y escribe con el
Admin SDK (**B-896**). `storage.rules` para `propuestas/` quedó en
`create: if false` **para todo cliente** — o sea que esta puerta se abrió
y la de Storage se cerró más de lo que estaba. Era lo que trababa el
anuncio de `/proponer`: exigir App Check en Storage es **por servicio y no
por path**, y se llevaba puestas todas las lecturas públicas de imágenes
del sitio (B-872).

**El testigo, y cuál NO es**

El que se pone rojo si esta línea se toca es
`tests/propuestas.integracion.test.ts` — el control positivo «un anónimo
crea una propuesta bien formada» más los negativos que siguen valiendo
(documento mal formado, `revision` puesta a mano, `origen: 'panel'`).

**`escritura-anonima.integracion.test.ts` NO es el testigo de esta
puerta**, aunque lo parezca: prueba con un documento sonda
(`{ hola: 'mundo' }`) que `propuestaValida()` rechaza con la puerta
abierta o cerrada. Es testigo de la **lista**, no de la puerta — por eso
`'propuestas'` se agrega a mano a `COLECCIONES_ABIERTAS`, para que abrir
una puerta sea un diff visible y no un efecto colateral.

Un admin sigue pudiendo crear una propuesta a mano (`origen: 'panel'`),
que es un camino del PRD y no un andamio: sirve para cargar lo que llega
por DM.

### `/librerias/{id}`

#### LIBRERÍAS — B-831, PRD 2

*Antes de* `function esProvinciaValida(p) {`

**LIBRERÍAS — B-831, PRD 2**

`docs/prd/02-librerias.md` § 3. Es el **primero de los tres directorios**
y el que valida el motor compartido (`src/lib/directorios.ts`, B-834): el
ciclo de vida —tres estados, el grafo de transiciones, qué escribe la
máquina— vive allá y los campos viven en `src/types/libreria.ts`. Acá vive
lo único que no se puede saltear: **la autorización y la forma**.

**La colección no lleva `/guia/`**

El documento es `/librerias/{id}` y la página se sirve en
`/guia/librerias/{slug}`: `/guia/` es navegación y SEO, no modelo
(`prd/README.md`).

**Dos clases de contacto en el mismo documento**

`instagram`, `whatsapp`, `web` y `mail` son **públicos y ése es el punto**
—la ficha existe para que la gente le escriba a la librería—, y
`contactoDeQuienCargo` es **interno**, como el `contacto` de una propuesta
(§ 8 del PRD, §5.1 del `CLAUDE.md`). Que convivan es justo la condición
donde una proyección por spread filtra un campo, y por eso la lectura de
esta colección está cerrada: **una regla no proyecta** (D-128).

La forma se valida acá y no solo en el schema de zod por lo mismo que
`propuestaValida()`: del otro lado va a haber un anónimo, así que **el
schema se saltea con un `curl` y esto no**. Los números son los de
`src/types/libreria.ts` y los ata `tests/librerias.test.ts`, que lee este
archivo.

**Lo que estas reglas NO pueden hacer, dicho y no supuesto**

**No iteran una lista** (B-842), así que de `imagenes` se acota la cantidad
y el tipo, nunca la forma de cada fila: un `curl` puede mandar cuatro mapas
arbitrarios. Lo que lo hace aceptable es lo mismo que allá — **nada de una
librería llega a una salida pública sin que un admin la publique**, y la
URL de cada imagen la tiene que sanear la proyección (`urlSegura` /
`imagenesPublicables`), que es donde el proyecto ya decidió que se sanea.

**Y no verifican que el barrio exista** en `/opciones/barrio`: eso pediría
un `get()` desde la regla, facturado en cada evaluación (el mismo descarte
que `reservaValida()` hace con `actividadId`). Lo que sí se acota es su
**forma** de slug, y el criterio de aceptación 5 del PRD —«un anónimo no
puede crear un barrio nuevo»— lo sostiene `/opciones/*`, cuyo `write` sigue
en `esAdmin()`. El daño máximo de un slug inventado es una ficha cuyo
barrio no resuelve etiqueta, visible en la bandeja antes de publicarse.

**Las 24 provincias, más los alias de CABA** — B-972.

Es la única de las tres piezas de la geografía con un conjunto cerrado, y
por eso la única que las reglas pueden verificar de verdad: el barrio y la
ciudad son vocabulario abierto, y comprobarlos pediría un `get()` a
`/opciones/*` facturado en cada evaluación (mismo descarte que arriba).
Acá no hace falta ninguna lectura: la lista no cambia.

**Está duplicada a propósito y tiene red.** Las reglas son un runtime
aparte que no puede importar `functions/geografia.js` (D-20), así que la
lista se copia; `tests/geografia.test.ts` la compara contra `PROVINCIAS` y
`ALIAS_DE_CABA` y falla si divergen. Sin esa red, agregar una provincia al
módulo dejaría una regla que la rechaza y una ficha inguardable.

#### Mismo rango que `sedeSchema` (`lib/schema.ts`)

*Antes de* `return g == null || (`

Mismo rango que `sedeSchema` (`lib/schema.ts`): una latitud de 200 no
existe, y un lat/lng invertido pone la librería del otro lado del mundo
— en un `GeoCoordinates` de JSON-LD, o sea en Google.

**Sin `hasAll` y sin `is number`, y las dos ausencias son deliberadas.**
El primer borrador tenía las dos y **la mutación las delató**: sacarlas
dejaba la suite entera en verde.

 - `hasAll`: la clave ausente la agarra el `.get(clave, 999.0)`, cuyo
   default está fuera de los dos rangos a propósito.
 - `is number`: un valor de otro tipo —`'-34.6'`, `true`, `null`— no se
   puede comparar con `>=`, así que lo rechaza igual el rango de abajo.
   Es **exactamente** el caso del `is string` que se borró de
   `usuarioValido()` y de `reservaValida()`, y por el mismo motivo.

Una cláusula que no puede fallar en una regla de seguridad es peor que
ninguna: se lee como load-bearing y el que venga la va a cuidar en vez
de mirar la que sí frena. Los casos están en
`tests/librerias.integracion.test.ts` («una geo rota»).

#### El contacto de quien cargó la ficha

*Antes de* `return c == null || (`

El contacto de quien cargó la ficha: **interno, no sale nunca**.

`null` es legítimo —una ficha cargada por un admin no tiene a quién
repreguntarle—, y por eso el obligatorio del formulario público vive en
`libreriaPublicaFormSchema` y no acá: una regla no sabe si del otro lado
hay una persona completando un formulario.

Sin `hasAll`, por el mismo motivo que el `contacto` de una propuesta:
las dos claves son obligatorias y las exigen sus propias cotas
(`via in [...]` falla con `''`, y `valor.size() >= 3` también).

#### ¿El slug de esta ficha ya no se puede tocar? Trampa 10 del §13

*Antes de* `function slugDeLibreriaCongelado(previo) {`

¿El slug de esta ficha ya no se puede tocar? **Trampa 10 del §13.**

Una dirección publicada está en Instagram, en un mail y en el índice de
Google: cambiarla es un 404 sin aviso y el SEO perdido. Se congela **al
publicar** y no al crear, porque corregirle el slug al nombre que llegó mal
escrito es justo el trabajo de la bandeja.

La pregunta de verdad es «¿estuvo publicada **alguna vez**?» (B-285): una
ficha que se publicó y se despublicó volvió a `pendiente`, y mirar solo el
estado actual le devolvería el slug editable — o sea la puerta de atrás del
mismo candado. Por eso se mira primero la marca `publicadaAlgunaVez`, que
**escribe el servidor desde B-905** (los triggers de rebuild de
directorio) y cuya ausencia se contesta con el estado.

`slugBloqueado` (`lib/directorios.ts`) suma la marca y el estado con el
mismo `||` desde D-911, así que las dos mitades contestan lo mismo: una
ficha `publicado` con la marca todavía en `false` —la ventana entre la
publicación y el write-back— queda congelada acá y allá. Falla cerrada.

#### La forma de una librería

*Antes de* `function formaDeLibreria() {`

La forma de una librería: lo que tiene que valer en **toda** escritura,
create y update. Lo que solo vale al crearse está en `libreriaValida()`.

#### B-982 — el horario de atención, texto libre

*Antes de* `'horarios',`

B-982 — el horario de atención, texto libre. Entra a
`hasAll` igual que `provincia` en B-967 y por el mismo
motivo: el formulario lo escribe en cada guardado
—`null` si está vacío—, así que no hay documento nuevo
sin la clave. Las siete fichas anteriores se migran al
reeditarse; hasta entonces la regla las rechazaría en
un `update`, que es el trato que ya recibieron
`searchText` y `provincia`.

#### B-967 — los tres de la geografía, los tres slugs de taxonomía

*Antes de* `'provincia', 'barrio',`

B-967 — los tres de la geografía, los tres slugs de
taxonomía. `provincia` es nueva y entra a `hasAll`: la
escribe el formulario en cada guardado, así que no hay
documento nuevo sin ella. Las fichas anteriores se
migran al reeditarse — hasta entonces la regla las
rechazaría en un `update`, que es el mismo trato que
recibió `searchText` cuando entró.

#### `publicadaAlgunaVez` está en `hasOnly` y no en `hasAll`

*Antes de* `return d.keys().hasOnly(obligatorios.concat(['publicadaAlgunaVez']))`

`publicadaAlgunaVez` está en `hasOnly` y **no** en `hasAll`: es un campo
opcional que escribe un trigger con el Admin SDK, así que hoy está
ausente en todos los documentos. Sin él en `hasOnly`, el día que el
trigger lo escriba **toda edición del panel se rompería** —
`request.resource.data` es el documento resultante, no el diff, así que
el campo viajaría en cada `update`. Que un cliente no lo pueda **mover**
lo garantizan el `create` y el `update` de abajo, cada uno con su
cláusula.

Los siete campos que pueden ser `null` (descripcion, geo, instagram,
whatsapp, web, mail, contactoDeQuienCargo) están igual en `hasAll`: se
leen con `.get(clave, null)`, así que ausente y `null` serían
indistinguibles y la presencia hay que declararla. Es la misma asimetría
que `propuestaValida()` documenta para sus cinco mapas anidados.

#### El slug es la URL pública, así que su alfabeto es el de `slugify`

*Antes de* `&& d.slug is string && d.slug.size() <= 120`

El slug **es** la URL pública, así que su alfabeto es el de `slugify`:
el mismo `RE_SLUG` que el schema, atado por el test.

**Sin `size() >= 1`, y la mutación es la que lo decidió**: el `+` del
patrón ya exige al menos un carácter, así que el piso no podía fallar.
Vale igual para `barrio` (mismo patrón) y para `web` (`^https?://.*`
son ocho caracteres como mínimo), y **no** para `ciudad`, que no tiene
`matches` — por eso ésa sí lo lleva. Es la misma poda que se les hizo a
`usuarioValido()` y a `reservaValida()`.

#### B-982 — `null` o texto de hasta 200

*Antes de* `&& (d.get('horarios', null) == null`

B-982 — `null` o texto de hasta 200. El tope tiene que estar acá y no
solo en el schema: el schema es del formulario y esto es lo que aguanta
un `curl`. 200 es `TOPE_HORARIOS_LIBRERIA`, y que los dos digan lo mismo
lo ata `tests/librerias.test.ts`.

#### B-967 — `ciudad` pasó a ser slug de taxonomía y gana el mismo `matches` que el barrio…

*Antes de* `&& d.ciudad is string && d.ciudad.size() <= 80`

B-967 — `ciudad` pasó a ser **slug de taxonomía** y gana el mismo
`matches` que el barrio, con el mismo motivo: con otro alfabeto, el hub
de ciudad no cruza las dos cosas. Por eso también **pierde el
`size() >= 1`**: el `+` del patrón ya exige un carácter, que es la poda
que el comentario de arriba explica.

`barrio` y `ciudad` admiten `''` porque la cascada pide **una** de las
dos según la provincia: en CABA el barrio y afuera la ciudad. Exigir
las dos haría inguardable media taxonomía.

#### Los tres contactos públicos que terminan en un `href` de una página indexada, con su…

*Antes de* `&& (d.get('instagram', null) == null`

Los tres contactos públicos que terminan en un `href` de una página
**indexada**, con su forma acotada acá y no solo en el schema:

 - el handle de Instagram, con el alfabeto real de Instagram — una
   barra adentro arma una URL a otra cuenta (es lo que ya cuida
   `handleInstagram`);
 - el WhatsApp **solo con dígitos**, porque de él sale un
   `wa.me/<digitos>` y un formato libre publica un link roto;
 - la web con esquema `http`/`https` obligatorio: sin esto, un
   `javascript:…` guardado se apoya en que el saneador de la ficha
   esté puesto, y la defensa la estaría poniendo el consumidor.

#### Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`), atados por el…

*Antes de* `&& d.estado in ['pendiente', 'publicado', 'rechazado']`

Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`),
atados por el test: dos vocabularios del mismo ciclo de vida se separan
sin que nada falle (clase de B-88).

**Y `origen` NO lleva su `in [...]`, aunque lo pida la simetría**: la
mutación lo delató como letra muerta. En el `create` el vocabulario lo
fuerza la cláusula de coherencia de `libreriaValida()` —que exige uno de
los dos valores exactos según quién escriba—, y en el `update` lo fuerza
`d.origen == previo.origen`. Un `in` acá no podría fallar nunca.

#### El estado inicial lo fuerza la REGLA y no el cliente

*Antes de* `&& (d.estado == 'pendiente'`

**El estado inicial lo fuerza la REGLA y no el cliente.** Sin esto, un
`curl` publica su propia librería y la bandeja no sirve para nada
(§1 del `prd/README.md`).

**B-983 · desde el panel, un admin puede nacer publicado**

El argumento de arriba es **sobre el anónimo**. Para `origen == 'panel'`
—que la cláusula de más abajo ata a `esAdmin()`— no hay tercero que
revisar: quien carga **es** el revisor, y el paso por la bandeja era
ceremonia. Lo reportó el dueño: «no se sube automáticamente, lo tengo
que validar después de cargar».

**No da poder nuevo**: un admin ya podía publicar desde la bandeja con
un `update`. Lo único que saca es el paso intermedio.

`pendiente` sigue siendo alcanzable desde el panel a propósito: los
estados del directorio no tienen `borrador`, así que es lo que permite
guardar una ficha a medio cargar sin que salga al sitio. De ahí los dos
botones del formulario.

#### Y `revision` entera en null

*Antes de* `&& d.revision.get('porUid', 'x') == null`

Y `revision` entera en null: nadie nace revisado. Con `.get(clave,
'x')` —un centinela que **no es `null`**— la clave ausente tampoco
pasa, así que acá no hace falta declarar la presencia aparte. Es el
mismo idiom que `propuestaValida()`.

#### `!esAdmin()` y no `request.auth == null`, por lo mismo que `propuestaValida()`

*Antes de* `&& ((d.origen == 'formulario-publico' && !esAdmin())`

**`!esAdmin()` y no `request.auth == null`**, por lo mismo que
`propuestaValida()`: crear una cuenta está al alcance de cualquiera con
la API key pública, y el dueño —que es admin y tiene sesión en el mismo
origen— tiene que poder usar su propio formulario público.

**Desde el 2026-09-15 las dos ramas son alcanzables**, que es todo el
cambio: `/guia/librerias/sumar` existe y el `allow create` de abajo ya
no exige `esAdmin()`. La cláusula sigue sosteniendo las dos mitades —un
anónimo no puede decir que su ficha vino del panel, y un admin no puede
hacer pasar su carga por una que llegó de afuera— y ahora las dos
tienen su caso.

#### Una ficha que llega de afuera nace SIN fotos — decisión del dueño, 2026-09-15, al abrir…

*Antes de* `&& (d.origen == 'panel' || d.imagenes.size() == 0)`

**Una ficha que llega de afuera nace SIN fotos** — decisión del dueño,
2026-09-15, al abrir los tres formularios públicos.

No es una limitación de producto disfrazada de seguridad: es lo que
hace que esta puerta sea chica y verificable. Con imágenes, abrir el
`create` anónimo arrastra cuatro cosas más —un `imagenValida()` por
entidad (hoy `formaDe{X}` solo acota `is list` y el **tope**, no la
forma de cada elemento: lo que llega al sitio lo acota la proyección,
`lib/imagenesDeFicha.ts`, desde B-907), un prefijo propio en
`storage.rules`, generalizar la callable de B-896 a tres destinos, y la
limpieza del objeto que se sube y nunca llega a un documento—. Cada una
es una superficie nueva contra la que hay que escribir mutaciones.

Las fotos las pone el admin desde el panel, que es donde vive el editor
de galería y donde hay alguien mirando. Queda anotado como B-924.

**`size() == 0` y no `== []`**: la comparación de listas existe, pero el
tamaño es lo que la mutación puede tocar sin que el resto del `hasOnly`
se queje, así que es la cláusula que se puede verificar sola.

#### Lo que un admin sí puede cambiarle a una librería ya creada

*Antes de* `function libreriaActualizable() {`

Lo que un admin **sí** puede cambiarle a una librería ya creada.

**Al revés que una propuesta**, acá el contenido se edita, y no es una
inconsistencia: una propuesta es *lo que alguien pidió* y queda como prueba
de eso; una ficha de directorio **es la entrada del catálogo**, y
completarla y corregirla es exactamente el trabajo de la bandeja (§ 5 del
PRD, y `contenidoEditable` de `lib/directorios.ts`).

Lo que no se puede, y cada cosa es una cláusula:

#### Publicar de un saque lo que ya se había descartado

*Antes de* `&& (previo.get('estado', '') != 'rechazado' || d.estado != 'publicado')`

**Publicar de un saque lo que ya se había descartado.** Es la única
arista que le falta al grafo de `TRANSICIONES` (`lib/directorios.ts`),
y es toda la razón por la que ese grafo existe: publicar directo desde
`rechazado` mete al sitio una ficha **sin que nadie la haya vuelto a
leer**, que es lo que la bandeja existe para impedir. Reabrir
(`→ pendiente`) y publicar desde ahí son dos clicks y un estado en el
medio donde la ficha se mira de nuevo.

Va acá y no solo en el panel por el motivo de siempre: que la UI
esconda un botón no impide nada a quien abra la consola de Firebase con
su propia sesión.

#### Y si la revisión se toca, se firma con el uid propio y con la hora del servidor

*Antes de* `&& (!d.diff(previo).affectedKeys().hasAny(['revision'])`

**Y si la revisión se toca, se firma con el uid propio y con la hora
del servidor.** Igual que `revisionValida()` en `/propuestas` y que
`reportadoPor.uid` en `/reportes`: nadie firma a nombre de otro, y
nadie antedata.

Condicionada a que `revision` esté en el diff, y eso es deliberado: una
edición de contenido que no mueve el estado no tiene por qué reescribir
la firma de quien la revisó, y exigirlo obligaría a refirmar en cada
corrección de un typo.

#### `get` y `list` se deciden por separado, y los dos dan `esAdmin()`

*Antes de* `allow get: if esAdmin();`

**`get` y `list` se deciden por separado, y los dos dan `esAdmin()`**

Dar la misma respuesta no los vuelve la misma decisión, y escribirlos
juntos esconde que los motivos son distintos.

**`get`: porque una regla no proyecta** (D-128). Es todo-o-nada por
documento: un `get` abierto a «las publicadas» entregaría el documento
**entero** —`contactoDeQuienCargo`, el motivo del rechazo, el
`storagePath` de cada imagen— y no la vista que `toPublic` decide. Es
exactamente la puerta que D-128 cerró en `/actividades`, y acá el
documento tiene adentro el dato personal de un tercero. Y no hace falta
abrirlo: el sitio es estático y hace **cero** lecturas de Firestore
(§2.5) — lee el `librerias.json` que produce el build con el Admin SDK.

**`list`: porque `read` incluye `list`** (trampa 13, la misma que en
Storage). Un `list` abierto no entrega un documento: entrega **el
directorio entero de una sentada** —las pendientes, las descartadas, y
todos los contactos internos cargados hasta hoy—, que es la cosecha más
barata que existe. Un id impredecible no protege nada si te dan la lista.

**Y la trampa 7, que es el motivo por el que ninguno de los dos se
condiciona por contenido.** La forma «abrilo solo para las publicadas»
sería `resource.data.estado == 'publicado'`, y eso hace dos cosas: sigue
entregando el documento entero (lo de arriba) **y** obliga a que toda
query traiga el `where` correspondiente o Firestore la rechace **entera**,
no recortada. Con las dos cláusulas en `esAdmin()` no hay condición sobre
`resource.data`, así que ninguna query del panel puede fallar por eso.

**Y el `publicador` (B-888): **nada, y es una decisión escrita****

Las cinco cláusulas de esta colección se quedan en `esAdmin()`, con el
mismo argumento con el que `/propuestas` se lo cierra, que acá vale
doble:

 1. **No hay «lo suyo».** El rol contesta «¿de quién es este documento?»
    y una librería no tiene `createdBy`: es la ficha de un tercero. Sin
    esa pregunta, el rol no tiene nada que recortar.
 2. **Decidir qué entra al catálogo es la autoridad que este rol no
    tiene.** Sus propias actividades salen sin revisión; las fichas de
    terceros no son suyas.
 3. **Y el documento lleva el contacto de un tercero**, igual que una
    propuesta.

Si algún día el dueño quiere que un publicador cargue librerías, el
camino no es abrir esto: es que la ficha tenga `createdBy` y que la rama
acotada se escriba como la de `/actividades`. Mientras tanto está cerrado
**acá** y no en la UI, que es lo único que vale.

#### ✅ LA SEGUNDA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA (2026-09-15)

*Antes de* `allow create: if libreriaValida();`

✅ **LA SEGUNDA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA** (2026-09-15).

El `create` público de `/guia/librerias/sumar` es el punto del PRD y
ahora funciona. Lo que lo bloqueaba está resuelto y **no era lo que este
comentario decía**: culpaba a **B-872** —Storage sigue en `UNENFORCED` y
exigir App Check ahí se llevaría puestas las lecturas públicas de
imágenes— porque el formulario subía una foto.

**Ese acoplamiento ya lo había roto B-896** para `/proponer`: la subida
no tiene por qué pasar por `storage.rules`. Y acá se rompió de la forma
más barata todavía: **la ficha que llega de afuera nace sin fotos**
(decisión del dueño, ver la cláusula de `imagenes` en `libreriaValida()`).
Sin bytes, no hay nada de Storage en este camino y B-872 no lo toca ni de
lejos.

Lo que sostiene la puerta, en orden de lo que frena más:

  1. **App Check exigiendo en Firestore** (B-836a paso 6, ya estaba): es
     lo único que frena al script que no pasa por la página.
  2. **`libreriaValida()`**, que fuerza el `estado` inicial, la `revision`
     en null, `creadoEn == request.time`, la coherencia de `origen` y la
     galería vacía. Es lo que un `curl` no se puede saltear.
  3. Los topes de forma de `formaDeLibreria()`, atados a
     `types/libreria.ts` por `tests/librerias.test.ts`.
  4. **El honeypot y el tiempo mínimo de tipeo**, que están en el
     componente y frenan lo automático y torpe.
  5. **La bandeja**: a un humano insistente no lo frena nadie: lo frena
     que alguien mire y descarte.

Y lo que **no** cambió, que es lo que hace que abrir esto no sea abrir la
publicación anónima: el `estado` inicial lo fuerza esta regla, el `update`
y el `delete` siguen en `esAdmin()`, y nada sale al sitio sin que un admin
lo publique.

**Los testigos**: `tests/librerias.integracion.test.ts` tiene el control
positivo («un anónimo crea la ficha que el formulario manda») y las
negaciones que siguen valiendo —no puede nacer publicada, ni revisada, ni
con `origen: 'panel'`, ni con fotos—. Y `'librerias'` está en
`COLECCIONES_ABIERTAS` de `tests/escritura-anonima.integracion.test.ts`,
que es lo que hace que abrir una puerta sea un diff visible y no un efecto
colateral.

#### Borrar sí, y es una decisión

*Antes de* `allow delete: if esAdmin();`

**Borrar sí, y es una decisión.** Al revés que `/propuestas`, donde el
`delete` está en `false` porque la borra la Function de retención
(DEC-13): acá la Function de retención **ya existe**
(`borrarFichasVencidas`, `functions/retencion-trigger.js`): recorre
`COLECCIONES_DE_DIRECTORIO`, que se deriva de
`CAMPOS_PUBLICOS_POR_DIRECTORIO`, así que esta colección entró sola. Borra
la rechazada a los 30 días del rechazo y la que nadie tocó a los 30 días
de su última señal de vida. El borrado manual sigue haciendo falta porque
es **inmediato**: es lo único que honra un «borrame» hoy y no dentro de
treinta días.

El camino normal sigue siendo `rechazado` —la ficha queda como registro
de que alguien la propuso—, y borrar es para el alta de spam y para el
pedido de una persona. **No hay subcolección `/versiones` acá**, así que
un borrado no se recupera: es lo mismo que el `delete` del admin en
`/actividades`, que sí la tiene, con una red menos.

### `/suscripciones/{id}`

#### SUSCRIPCIONES LITERARIAS — B-832, PRD 3

*Antes de* `function oferenteValido(o) {`

**SUSCRIPCIONES LITERARIAS — B-832, PRD 3**

`docs/prd/03-suscripciones-literarias.md` § 3. Es el **segundo de los tres
directorios** y el que más campos internos y públicos mezcla en el mismo
documento (§ 8 del PRD), así que es donde más importa que la lectura esté
cerrada: **una regla no proyecta** (D-128).

El ciclo de vida —tres estados, el grafo, qué escribe la máquina— vive en
`src/lib/directorios.ts` (B-834) y los campos en
`src/types/suscripcion-literaria.ts`. Acá vive lo único que no se puede
saltear: **la autorización y la forma**.

**La colección no lleva `/guia/`**

El documento es `/suscripciones/{id}` y la página se sirve en
`/guia/suscripciones/{slug}`.

**Las dos clases de contacto, y acá son cinco campos**

`instagram`, `whatsapp`, `mail` y `linkDeSuscripcion` son **públicos y ése
es el punto** —la ficha existe para que la gente se suscriba—, y
`contactoDeQuienCargo` es **interno**, como el `contacto` de una propuesta.

**Lo propio de esta colección, que las otras dos no tienen**

1. **Un link a la página de cobro de un tercero** (§ 7). Su esquema se
   acota acá y **solo `https:`**, al revés que la `web` de una librería
   que acepta `http`: mandar a alguien a pagar por un canal sin cifrar es
   otra cosa que mandarlo a leer. Es el criterio de aceptación 7, y B-817
   dejó anotado por qué la validación no puede vivir solo al cargar.
2. **Un precio con su fecha de carga pegada** (DEC-12, B-837). La regla no
   solo acota su forma: exige que la fecha **no se pueda mentir** —se
   estampa con `request.time` al cargarlo y al cambiarlo, y no se mueve si
   el número no se movió—. Sin esa cláusula, el panel podría publicar «$X ·
   cargado hoy» sobre un número de hace cuatro meses, que es exactamente la
   afirmación que DEC-12 existe para no hacer.

**Lo que estas reglas NO pueden hacer, dicho y no supuesto**

**No iteran una lista** (B-842), así que de `imagenes`, `incluye`, `extras`
y `alcance` se acota la cantidad y el tipo, nunca la forma de cada
elemento: un `curl` puede mandar doce strings arbitrarios en `incluye`. Lo
que lo hace aceptable es lo mismo que allá —**nada de una suscripción llega
a una salida pública sin que un admin la publique**— más que la proyección
**descarta** todo elemento que no sea un slug (`slugify(v) === v`), que es
donde el proyecto ya decidió que se sanea.

**Y no verifican que los slugs existan** en `/opciones/*`: eso pediría seis
`get()` por evaluación, facturados. Lo que se acota es su **forma**, y el
criterio 12 del PRD —«un anónimo no puede agregar ninguno»— lo sostiene
`/opciones/*`, cuyo `write` sigue en `esAdmin()`.

#### Quién la ofrece. `libreriaSlug` apunta a `/guia/librerias/{slug}` — un segmento de una…

*Antes de* `return o.keys().hasOnly(['nombre', 'tipo', 'instagram', 'libreriaSlug'])`

Quién la ofrece. `libreriaSlug` apunta a `/guia/librerias/{slug}` — un
segmento de una URL del propio sitio— así que se acota con el mismo
alfabeto de slug; que esa librería **exista y esté publicada** no se
puede saber desde una regla, y lo confirma el build antes de linkear.

#### Los cuatro campos de adentro pueden ser `null` con `manda` en `true` —«no lo dice» es una…

*Antes de* `return e.keys().hasOnly(['manda', 'cuantos', 'tematica', 'editoriales', 'sorpres`

Los cuatro campos de adentro **pueden ser `null` con `manda` en `true`**
—«no lo dice» es una respuesta legítima (§ 4.2: `no-dice` existe a
propósito)—, así que la regla no cruza el flag con el dato. Ese cruce lo
hace el schema del formulario, que es donde hay alguien mirando la
pantalla, y la proyección lo **impone** al publicar: con `manda` en
`false` los cuatro salen vacíos pase lo que pase en el documento.

Que la regla no lo exija es una decisión y no un olvido: obligarla a
cruzarlos convertiría un documento viejo —uno que dejó de mandar libros y
conservó su temática— en un documento **inguardable**, o sea que no se
podría ni corregir desde el panel.

#### El precio con su fecha — DEC-12 / B-837

*Antes de* `return p == null || (`

**El precio con su fecha** — DEC-12 / B-837. La forma es la de
`DatoConFecha<T>`: `{ valor, cargadoEn }`, y no los tres campos sueltos,
porque es el mecanismo compartido que el § 6 del PRD manda usar.

`monto` es **entero**: los centavos no existen en este circuito y un
decimal en la ficha se lee como un error de software. `porPeriodo` es un
slug de `/opciones/periodicidad` y **no se asume igual a
`periodicidad`**: una caja trimestral puede publicar su precio por mes.

Que `cargadoEn` sea **la hora del servidor** lo exigen el `create` y el
`update` de abajo, cada uno con su cláusula: acá solo se acota el tipo.

#### El contacto de quien cargó la ficha

*Antes de* `return c == null || (`

El contacto de quien cargó la ficha: **interno, no sale nunca**.
`null` es legítimo —una ficha cargada por un admin no tiene a quién
repreguntarle—, y el obligatorio del formulario público vive en
`suscripcionPublicaFormSchema`: una regla no sabe si del otro lado hay
una persona completando un formulario.

#### ¿El slug de esta ficha ya no se puede tocar? Trampa 10 del §13

*Antes de* `function slugDeSuscripcionCongelado(previo) {`

¿El slug de esta ficha ya no se puede tocar? **Trampa 10 del §13.**

Idéntica a `slugDeLibreriaCongelado` y con el mismo razonamiento: se
congela **al publicar**, la pregunta de verdad es «¿estuvo publicada alguna
vez?» (B-285), y la marca ausente se contesta con el estado. Y como
allá, `slugBloqueado` (`lib/directorios.ts`) suma la marca y el estado con
el mismo `||` desde D-911: las dos mitades contestan lo mismo.

#### La forma de una suscripción

*Antes de* `function formaDeSuscripcion() {`

La forma de una suscripción: lo que tiene que valer en **toda** escritura,
create y update. Lo que solo vale al crearse está en `suscripcionValida()`.

#### `publicadaAlgunaVez` va en `hasOnly` y no en `hasAll`, por lo mismo que en `/librerias`

*Antes de* `return d.keys().hasOnly(obligatorios.concat(['publicadaAlgunaVez']))`

`publicadaAlgunaVez` va en `hasOnly` y **no** en `hasAll`, por lo mismo
que en `/librerias`: es un campo opcional que escribe un trigger con el
Admin SDK, así que hoy está ausente en todos los documentos, y sin él en
`hasOnly` el día que el trigger lo escriba **toda edición del panel se
rompería** (`request.resource.data` es el documento resultante, no el
diff). Que un cliente no lo pueda **mover** lo garantizan el `create` y el
`update`, cada uno con su cláusula.

Los ocho campos que pueden ser `null` están igual en `hasAll`: se leen con
`.get(clave, null)`, así que ausente y `null` serían indistinguibles y la
presencia hay que declararla.

#### El slug es la URL pública, así que su alfabeto es el de `slugify`

*Antes de* `&& d.slug is string && d.slug.size() <= 120`

El slug **es** la URL pública, así que su alfabeto es el de `slugify`.
Sin `size() >= 1`: el `+` del patrón ya exige al menos un carácter, y
una cláusula que no puede fallar es peor que ninguna (la misma poda que
se le hizo a `/librerias`).

#### Las tres listas de slugs

*Antes de* `&& d.incluye is list && d.incluye.size() <= 12`

Las tres listas de slugs. **La regla no las itera** (B-842): acota la
cantidad y el tipo, y la forma de cada elemento la impone la proyección
descartando lo que no sea un slug. Los topes son los del modelo.

#### ⚠️ El link de cobro de un tercero, y `https:` sin excepción — § 7 y criterio 7

*Antes de* `&& (d.get('linkDeSuscripcion', null) == null`

⚠️ **El link de cobro de un tercero, y `https:` sin excepción** — § 7 y
criterio 7. Un `javascript:` en un `href` de una página indexada es un
XSS, y un `http://` es mandar a pagar por un canal sin cifrar. Sin esta
cláusula la defensa la pondría el consumidor, que es justo lo que B-817
dejó anotado como agujero.

#### Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`), atados por el…

*Antes de* `&& d.estado in ['pendiente', 'publicado', 'rechazado']`

Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`),
atados por el test. Y `origen` **no** lleva su `in [...]`, por lo mismo
que en `/librerias`: sería letra muerta — el vocabulario lo fuerza la
cláusula de coherencia del `create` y la inmutabilidad del `update`.

#### El estado inicial lo fuerza la REGLA y no el cliente

*Antes de* `&& (d.estado == 'pendiente'`

**El estado inicial lo fuerza la REGLA y no el cliente.** Sin esto, un
`curl` publica su propia suscripción —con su link de cobro— y la bandeja no sirve para nada
(§1 del `prd/README.md`).

**B-983 · desde el panel, un admin puede nacer publicado**

El argumento de arriba es **sobre el anónimo**. Para `origen == 'panel'`
—que la cláusula de más abajo ata a `esAdmin()`— no hay tercero que
revisar: quien carga **es** el revisor, y el paso por la bandeja era
ceremonia. Lo reportó el dueño: «no se sube automáticamente, lo tengo
que validar después de cargar».

**No da poder nuevo**: un admin ya podía publicar desde la bandeja con
un `update`. Lo único que saca es el paso intermedio.

`pendiente` sigue siendo alcanzable desde el panel a propósito: los
estados del directorio no tienen `borrador`, así que es lo que permite
guardar una ficha a medio cargar sin que salga al sitio. De ahí los dos
botones del formulario.

#### DEC-12 — el precio nace con la hora del servidor

*Antes de* `&& (d.get('precio', null) == null || d.precio.cargadoEn == request.time)`

**DEC-12 — el precio nace con la hora del servidor.** Sin esta
cláusula, quien crea la ficha elige qué fecha se publica al lado del
número, y la frase «cargado el …» deja de significar nada. Es lo mismo
que `creadoEn` con `request.time`, aplicado al único dato del proyecto
que envejece a la vista.

#### `!esAdmin()` y no `request.auth == null`, por lo mismo que en `/librerias` y `/propuestas`

*Antes de* `&& ((d.origen == 'formulario-publico' && !esAdmin())`

**`!esAdmin()` y no `request.auth == null`**, por lo mismo que en
`/librerias` y `/propuestas`: crear una cuenta está al alcance de
cualquiera con la API key pública, y el dueño —que es admin— tiene que
poder usar su propio formulario público. **Desde el 2026-09-15 las dos
ramas son alcanzables** —`/guia/suscripciones/sumar` existe— y cada una
tiene su caso: un anónimo no puede decir que su ficha vino del panel, y
un admin no puede hacer pasar su carga por una que llegó de afuera.

#### Una ficha que llega de afuera nace SIN fotos — decisión del dueño, 2026-09-15

*Antes de* `&& (d.origen == 'panel' || d.imagenes.size() == 0)`

**Una ficha que llega de afuera nace SIN fotos** — decisión del dueño,
2026-09-15. El argumento entero está en `libreriaValida()`: sin bytes,
abrir esta puerta no arrastra `storage.rules`, ni la callable de B-896,
ni el objeto huérfano, ni un `imagenValida()` por entidad que hoy no
existe (B-907). Las fotos las pone el admin desde el panel.

#### Lo que un admin sí puede cambiarle a una suscripción ya creada

*Antes de* `function suscripcionActualizable() {`

Lo que un admin **sí** puede cambiarle a una suscripción ya creada.

Mismas cuatro cláusulas que `libreriaActualizable()` —la historia, la marca
de la trampa 10, el slug congelado, la arista que le falta al grafo y la
firma de la revisión— más **una que es propia de esta colección**: la fecha
del precio.

#### Publicar de un saque lo que ya se había descartado

*Antes de* `&& (previo.get('estado', '') != 'rechazado' || d.estado != 'publicado')`

**Publicar de un saque lo que ya se había descartado.** Es la única
arista que le falta al grafo de `TRANSICIONES` (`lib/directorios.ts`):
publicar directo desde `rechazado` mete al sitio una ficha **sin que
nadie la haya vuelto a leer**, que es lo que la bandeja existe para
impedir. Va acá y no solo en el panel porque que la UI esconda un botón
no impide nada a quien abra la consola de Firebase con su sesión.

#### ⚠️ DEC-12 — la fecha del precio no se puede mentir, y tiene dos mitades que son la misma…

*Antes de* `&& (d.get('precio', null) == null`

⚠️ **DEC-12 — la fecha del precio no se puede mentir, y tiene dos
mitades que son la misma decisión.**

- Si el **valor** cambió (otro monto, u otro período), `cargadoEn` tiene
  que ser `request.time`: el número nuevo se fecha hoy, con el reloj del
  servidor, no con el del navegador.
- Si el valor **no** cambió, la fecha puede quedarse **exactamente donde
  estaba** —corregir un typo de la descripción no mueve el precio, que
  es lo que hace el panel— **o** volver a ser `request.time`, que es
  «lo revisé hoy y sigue siendo éste». Lo segundo es deliberado y es la
  respuesta al aviso de los 60 días (`pideRevision`): sin esa puerta, un
  precio que sigue vigente solo podría dejar de pedir revisión
  cambiándole el número, o sea mintiendo. Y sigue sin poder mentir la
  fecha: es la hora del servidor o nada.

Lo que NO se puede, que es lo que esta cláusula defiende: escribir una
fecha **elegida**. Sin ella la frase «$18.000 por mes · cargado el 24 de
septiembre» se fabrica desde el cliente, y entonces el mecanismo entero
de B-837 no afirma nada. Es la única cláusula de todo el archivo que
defiende una **afirmación** del sitio y no un dato privado.

#### Y si la revisión se toca, se firma con el uid propio y con la hora del servidor

*Antes de* `&& (!d.diff(previo).affectedKeys().hasAny(['revision'])`

**Y si la revisión se toca, se firma con el uid propio y con la hora del
servidor.** Condicionada a que `revision` esté en el diff: una edición
de contenido que no mueve el estado no tiene por qué reescribir la firma
de quien la revisó.

#### `get` y `list` se deciden por separado, y los dos dan `esAdmin()`

*Antes de* `allow get: if esAdmin();`

**`get` y `list` se deciden por separado, y los dos dan `esAdmin()`**

Los mismos tres motivos que en `/librerias`, y acá el primero pesa más:

**`get`: porque una regla no proyecta** (D-128). Es todo-o-nada por
documento, así que un `get` abierto a «las publicadas» entregaría el
documento **entero** —el `contactoDeQuienCargo`, el motivo del rechazo, el
`storagePath` de cada imagen **y el `precio` crudo con su fecha**— en vez
de la vista que la proyección decide. Ese último es propio de esta
colección: la ficha publica una frase y nunca un número, y un `get`
abierto devolvería el número (§ 6 del PRD).

**`list`: porque `read` incluye `list`** (trampa 13). Un `list` abierto
entrega el directorio entero de una sentada —las pendientes, las
descartadas y todos los contactos internos—, que es la cosecha más barata
que existe.

**Y la trampa 7**: ninguno se condiciona por contenido. Un
`resource.data.estado == 'publicado'` seguiría entregando el documento
entero **y** obligaría a que toda query del panel trajera ese `where` o
Firestore la rechazaría entera.

**El `publicador` (B-888): nada, y es la misma decisión escrita**

Las cinco cláusulas se quedan en `esAdmin()` con los tres argumentos de
`/librerias`: no hay «lo suyo» que recortar (una suscripción no tiene
`createdBy`), decidir qué entra al catálogo es una autoridad que ese rol
no tiene, y el documento lleva el contacto de un tercero.

#### ✅ LA TERCERA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA (2026-09-15)

*Antes de* `allow create: if suscripcionValida();`

✅ **LA TERCERA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA** (2026-09-15).

Este comentario decía que el bloqueo era **B-872** —Storage en
`UNENFORCED`— porque el formulario subía una foto. Se resolvió como en
`/librerias`, y de la forma más barata: **la ficha que llega de afuera
nace sin fotos** (ver la cláusula de `imagenes` en `suscripcionValida()`).
Sin bytes, este camino no toca Storage y B-872 no lo alcanza.

Lo que sostiene la puerta es lo mismo que en `/librerias` —App Check
exigiendo en Firestore, `suscripcionValida()`, los topes de forma, el
honeypot y la bandeja— **más una cosa propia de esta colección**: el
formulario público carga un **precio**, y su `cargadoEn` lo estampa la
regla con `request.time`. O sea que quien carga la ficha **no elige** qué
fecha se publica al lado del número, que es la mitad de DEC-12 que el
cliente no puede sostener.

**Y el link de cobro es el riesgo propio de este PRD (§ 7).** Sigue
acotado a `^https?://` por `formaDeSuscripcion()`, y sigue sin salir al
sitio hasta que un admin publique la ficha — que es lo que hace que abrir
el `create` no sea abrir la publicación.

**Los testigos**: `tests/suscripciones.integracion.test.ts` (el control
positivo y las negaciones) y `'suscripciones'` en `COLECCIONES_ABIERTAS`
de `tests/escritura-anonima.integracion.test.ts`.

#### Borrar sí, con el mismo argumento que en `/librerias`

*Antes de* `allow delete: if esAdmin();`

**Borrar sí**, con el mismo argumento que en `/librerias`: la Function de retención **ya existe**
(`borrarFichasVencidas`, `functions/retencion-trigger.js`): recorre
`COLECCIONES_DE_DIRECTORIO`, que se deriva de
`CAMPOS_PUBLICOS_POR_DIRECTORIO`, así que esta colección entró sola. Borra
la rechazada a los 30 días del rechazo y la que nadie tocó a los 30 días
de su última señal de vida. El borrado manual sigue haciendo falta porque
es **inmediato**: es lo único que honra un «borrame» hoy y no dentro de
treinta días. El camino normal sigue siendo `rechazado`. **No hay
subcolección `/versiones` acá**, así que un borrado no se recupera.

### `/lugares/{id}`

#### LUGARES PARA EVENTOS — B-833, PRD 4

*Antes de* `function geoDeLugarValida(g) {`

**LUGARES PARA EVENTOS — B-833, PRD 4**

`docs/prd/04-lugares-para-eventos.md` § 3. Es el **tercero de los tres
directorios** y **el único del proyecto que puede publicar la dirección de
la casa de una persona** (§ 6). Eso hace que acá haya una cláusula que
ninguna otra colección tiene, y es la que hay que leer antes de tocar nada:
ver `direccionPublica` en `lugarDeGuiaValido()`.

El ciclo de vida —tres estados, el grafo, qué escribe la máquina— vive en
`src/lib/directorios.ts` (B-834) y los campos en `src/types/lugar.ts`. Acá
vive lo único que no se puede saltear: **la autorización y la forma**.

**Por qué las funciones se llaman `lugarDeGuia*` y no `lugar*`**

Porque `lugarValido(lugar)` **ya existe** en este archivo y es otra cosa:
valida el sub-mapa `lugar` de una **propuesta** (B-830), que es un
`{nombre, direccion, barrio}` tipeado a mano por quien propone una
actividad. El compilador de reglas no tiene espacios de nombres, así que
dos funciones con el mismo nombre no compilan — y lo importante es que si
compilaran sería peor: dos validaciones distintas de dos cosas que se
llaman igual. El sufijo dice de cuál de las dos se está hablando.

**La colección no lleva `/guia/`**

El documento es `/lugares/{id}` y la página se sirve en
`/guia/lugares/{slug}`.

**Las dos clases de contacto**

`instagram`, `whatsapp`, `mail` y `web` son **públicos y ése es el punto**
—la ficha existe para que alguien pida el salón—, y
`contactoDeQuienCargo` es **interno**, como el `contacto` de una propuesta.

**Lo propio de esta colección, que las otras dos no tienen**

1. **`direccionPublica`**, § 6. La regla hace cumplir la mitad que un
   cliente no puede saltear: **desde el formulario público, un domicilio
   particular no puede nacer con la dirección publicada**, y el
   `direccionPublica` de esa rama se fuerza en `false` sin importar lo que
   mande el cliente (criterio 3 del PRD). Del panel un admin sí puede
   prenderlo — puede haber pedido permiso —, que es la única forma en que
   la casa de alguien publica su dirección: a pedido de alguien logueado.
2. **Un precio con su fecha de carga pegada** (B-837), exactamente igual
   que en `/suscripciones`: la regla exige que `cargadoEn` sea la hora del
   servidor o la que ya estaba, nunca una elegida. Sin esa cláusula, la
   frase «$25.000 por hora · cargado el 24 de septiembre» se fabrica desde
   el cliente y el mecanismo entero deja de afirmar nada.

**Lo que estas reglas NO pueden hacer, dicho y no supuesto**

**No iteran una lista** (B-842), así que de `imagenes` e `incluye` se acota
la cantidad y el tipo, nunca la forma de cada elemento. Lo que lo hace
aceptable es lo mismo que en las otras dos: **nada de un lugar llega a una
salida pública sin que un admin lo publique**, más que la proyección
**descarta** todo elemento que no sea un slug (`slugify(v) === v`).

**Y no verifican que los slugs existan** en `/opciones/*`: eso pediría
cuatro `get()` por evaluación, facturados. Lo que se acota es su **forma**,
y el criterio 9 del PRD —«un anónimo no puede agregar valores»— lo sostiene
`/opciones/*`, cuyo `write` sigue en `esAdmin()`.

#### Mismo rango y la misma poda que `geoDeLibreriaValida`

*Antes de* `return g == null || (`

Mismo rango y la misma poda que `geoDeLibreriaValida`: sin `hasAll` y sin
`is number`, porque el `.get(clave, 999.0)` con un default fuera de rango
agarra la clave ausente y un valor de otro tipo no se puede comparar con
`>=`. Una cláusula que no puede fallar en una regla de seguridad es peor
que ninguna.

⚠️ **Acá el dato pesa más que en una librería**: unas coordenadas son la
dirección con otro formato, y para una casa eso es la puerta de alguien
en un mapa. Lo que decide si sale es `direccionPublica` y lo hace cumplir
la proyección; esta función solo acota la forma.

#### El precio con su fecha — B-837

*Antes de* `return p == null || (`

**El precio con su fecha** — B-837. La forma es la de `DatoConFecha<T>`:
`{ valor, cargadoEn }`, y no los tres campos sueltos, porque es el
mecanismo compartido que el § 5 del PRD manda usar.

`monto` es **entero**. `porUnidad` es un vocabulario **cerrado en el
código** (`UNIDADES_DE_PRECIO_LUGAR`, `src/types/lugar.ts`) y no un slug
de `/opciones/*`, así que acá va con su `in [...]` y no con un `matches`:
es la única cota de este archivo que enumera valores de un vocabulario
que no es una taxonomía, y por eso el test la compara contra la
constante.

Que `cargadoEn` sea **la hora del servidor** lo exigen el `create` y el
`update` de abajo, cada uno con su cláusula: acá solo se acota el tipo.

#### El contacto de quien cargó la ficha

*Antes de* `return c == null || (`

El contacto de quien cargó la ficha: **interno, no sale nunca**.
`null` es legítimo —una ficha cargada por un admin no tiene a quién
repreguntarle—, y el obligatorio del formulario público vive en
`lugarPublicoFormSchema`: una regla no sabe si del otro lado hay una
persona completando un formulario.

Y acá ese contacto tiene un uso que en los otros dos directorios no
tiene: **es por dónde se pide el permiso del § 6** —que una sede figure
en una actividad no autoriza a publicarla como lugar que se alquila
(§ 10)—.

#### ¿El slug de esta ficha ya no se puede tocar? Trampa 10 del §13

*Antes de* `function slugDeLugarCongelado(previo) {`

¿El slug de esta ficha ya no se puede tocar? **Trampa 10 del §13.**

Idéntica a `slugDeLibreriaCongelado` y a `slugDeSuscripcionCongelado`, con
el mismo razonamiento: se congela **al publicar**, la pregunta de verdad es
«¿estuvo publicado alguna vez?» (B-285), y la marca ausente se contesta con
el estado. `slugBloqueado` (`lib/directorios.ts`) suma la marca y el
estado con el mismo `||` desde D-911: las dos mitades contestan lo mismo.

#### La forma de un lugar

*Antes de* `function formaDeLugar() {`

La forma de un lugar: lo que tiene que valer en **toda** escritura, create
y update. Lo que solo vale al crearse está en `lugarDeGuiaValido()`.

#### `publicadaAlgunaVez` va en `hasOnly` y no en `hasAll`, por lo mismo que en las otras dos…

*Antes de* `return d.keys().hasOnly(obligatorios.concat(['publicadaAlgunaVez']))`

`publicadaAlgunaVez` va en `hasOnly` y **no** en `hasAll`, por lo mismo
que en las otras dos colecciones: es un campo opcional que escribe un
trigger con el Admin SDK, así que hoy está ausente en todos los
documentos, y sin él en `hasOnly` el día que el trigger lo escriba **toda
edición del panel se rompería**.

Los campos que pueden ser `null` están igual en `hasAll`: se leen con
`.get(clave, null)`, así que ausente y `null` serían indistinguibles y la
presencia hay que declararla.

#### El slug es la URL pública, así que su alfabeto es el de `slugify`

*Antes de* `&& d.slug is string && d.slug.size() <= 120`

El slug **es** la URL pública, así que su alfabeto es el de `slugify`.
Sin `size() >= 1`: el `+` del patrón ya exige al menos un carácter, y
una cláusula que no puede fallar es peor que ninguna.

#### El tipo de lugar decide el default del panel de `direccionPublica` (§ 6)

*Antes de* `&& d.tipo is string && d.tipo.size() <= 80`

El tipo de lugar decide el **default del panel** de `direccionPublica`
(§ 6). Acá solo se acota su forma de slug: la cláusula que defiende la
dirección del camino público **no lo mira**, justamente porque
`/opciones/tipo-lugar` es un vocabulario abierto. Ver `lugarDeGuiaValido()`.

#### ⚠️ La dirección es opcional, al revés que en `/librerias` — § 6

*Antes de* `&& (d.get('direccion', null) == null`

⚠️ **La dirección es opcional, al revés que en `/librerias`** — § 6.
Un lugar puede ser la casa de alguien, y ahí la dirección no se va a
publicar: exigirla sería pedir el dato más sensible del proyecto para
guardarlo y no usarlo.

#### B-982 — `null` o texto de hasta 200 (`TOPE_HORARIOS_LUGAR`)

*Antes de* `&& (d.get('horarios', null) == null`

B-982 — `null` o texto de hasta 200 (`TOPE_HORARIOS_LUGAR`). **No
depende de `direccionPublica`**, a diferencia de la dirección: cuándo
se puede usar un lugar no identifica una casa.

#### El mismo slug de `/opciones/barrio` que usan las actividades y las librerías (§ 3 del PRD)

*Antes de* `&& d.barrio is string && d.barrio.size() <= 80`

El mismo slug de `/opciones/barrio` que usan las actividades y las
librerías (§ 3 del PRD): con otro alfabeto, el hub de barrio no cruza
las tres cosas. **Sale siempre**, también para una casa: es el «más o
menos por Villa Crespo» que el § 6 sí deja publicar.

B-967 — los tres de la geografía, con el mismo trato que en una
librería: `barrio` y `ciudad` admiten `''` porque la cascada pide **una**
de las dos según la provincia, y la provincia se exige. Ver la nota
larga en `formaDeLibreria()`.

#### ⚠️ El flag del § 6

*Antes de* `&& d.direccionPublica is bool`

⚠️ El flag del § 6. Su **valor** lo deciden `lugarDeGuiaValido()` (al crear,
con la cláusula del domicilio particular) y el panel; acá solo se acota
el tipo, que es lo que impide que llegue como `'si'` o como `1` y que
un truthy lo prenda por la ventana.

#### La lista de lo que incluye

*Antes de* `&& d.incluye is list && d.incluye.size() <= 16`

La lista de lo que incluye. **La regla no la itera** (B-842): acota la
cantidad y el tipo, y la forma de cada elemento la impone la proyección
descartando lo que no sea un slug.

#### Los cuatro contactos públicos que terminan en un `href` de una página indexada, con su…

*Antes de* `&& (d.get('instagram', null) == null`

Los cuatro contactos públicos que terminan en un `href` de una página
**indexada**, con su forma acotada acá y no solo en el schema. La `web`
acepta `http://`, al revés que el link de cobro de una suscripción: es
una página institucional, no un destino de pago.

#### Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`), atados por el…

*Antes de* `&& d.estado in ['pendiente', 'publicado', 'rechazado']`

Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`),
atados por el test. Y `origen` **no** lleva su `in [...]`, por lo mismo
que en las otras dos: sería letra muerta — el vocabulario lo fuerza la
cláusula de coherencia del `create` y la inmutabilidad del `update`.

#### Derivado por `formALugar` con `normalize` (§6)

*Antes de* `&& d.searchText is string && d.searchText.size() <= 2000`

Derivado por `formALugar` con `normalize` (§6). Nadie lo tipea: el tope
es lo que impide que un campo que nadie mira sirva de bolsa.

⚠️ Y hay algo que esta regla **no puede** verificar y conviene que esté
dicho: que el `searchText` no lleve la dirección adentro. El índice se
publica, así que meterla ahí la publicaría esquivando
`direccionPublica`. Lo sostiene `formALugar` y lo fija
`tests/lugares.test.ts`; desde acá no hay forma de mirar adentro de una
cadena derivada.

#### El estado inicial lo fuerza la REGLA y no el cliente

*Antes de* `&& (d.estado == 'pendiente'`

**El estado inicial lo fuerza la REGLA y no el cliente.** Sin esto, un
`curl` publica su propia lugar y la bandeja no sirve para nada
(§1 del `prd/README.md`).

**B-983 · desde el panel, un admin puede nacer publicado**

El argumento de arriba es **sobre el anónimo**. Para `origen == 'panel'`
—que la cláusula de más abajo ata a `esAdmin()`— no hay tercero que
revisar: quien carga **es** el revisor, y el paso por la bandeja era
ceremonia. Lo reportó el dueño: «no se sube automáticamente, lo tengo
que validar después de cargar».

**No da poder nuevo**: un admin ya podía publicar desde la bandeja con
un `update`. Lo único que saca es el paso intermedio.

`pendiente` sigue siendo alcanzable desde el panel a propósito: los
estados del directorio no tienen `borrador`, así que es lo que permite
guardar una ficha a medio cargar sin que salga al sitio. De ahí los dos
botones del formulario.

#### ⚠️⚠️ § 6 DEL PRD 4, CRITERIO 3 — LA CLÁUSULA QUE NO TIENE NINGUNA OTRA COLECCIÓN

*Antes de* `&& (d.origen != 'formulario-publico' || d.direccionPublica == false)`

⚠️⚠️ **§ 6 DEL PRD 4, CRITERIO 3 — LA CLÁUSULA QUE NO TIENE NINGUNA
OTRA COLECCIÓN.**

«Ese default no lo puede cambiar **el formulario público**.» Del camino
público, la dirección **nunca nace publicada**: la prende un admin
después, al revisar la ficha, que es el momento en que alguien mira.

Los dos agravantes del § 6 son por qué esto vive acá y no solo en el
schema: **lo carga cualquiera, sin login** —nada garantiza que quien
cargó la casa sea quien vive ahí— y **`geo` la pone en un mapa**. Con
la validación solo del lado del cliente, un `curl` publica la dirección
de la casa de un tercero.

**Por qué NO mira el tipo, que era la primera versión**

Lo encontró el `auditor-privacidad`: la primera redacción decía
`d.tipo != 'casa' || …`, o sea **una lista negra de un elemento sobre un
vocabulario abierto**. `tipo` sale de `/opciones/tipo-lugar`, que acepta
«Otro», y la regla solo puede acotar su **forma**: `ph`, `mi-living`,
`casa-de-familia` o `domicilio-particular` la pasaban con el flag
prendido y publicaban la dirección de una casa. El tipo sigue decidiendo
el **default del panel** (`TIPOS_SIN_DIRECCION_PUBLICA`,
`src/types/lugar.ts`), que es donde hay alguien mirando; acá la regla es
de una línea y no puede envejecer con el vocabulario.

**Un admin sí puede prenderlo**, y es deliberado: puede haber pedido
permiso a quien vive ahí, que es la única forma legítima en que la casa
de alguien publica su dirección. Por eso la cláusula mira el `origen`.

#### B-837 — el precio nace con la hora del servidor

*Antes de* `&& (d.get('precio', null) == null || d.precio.cargadoEn == request.time)`

**B-837 — el precio nace con la hora del servidor.** Sin esta cláusula,
quien crea la ficha elige qué fecha se publica al lado del número, y la
frase «cargado el …» deja de significar nada. Es lo mismo que `creadoEn`
con `request.time`, aplicado al segundo dato del proyecto que envejece a
la vista.

#### `!esAdmin()` y no `request.auth == null`, por lo mismo que en las otras dos

*Antes de* `&& ((d.origen == 'formulario-publico' && !esAdmin())`

**`!esAdmin()` y no `request.auth == null`**, por lo mismo que en las
otras dos: crear una cuenta está al alcance de cualquiera con la API key
pública, y el dueño —que es admin— tiene que poder usar su propio
formulario público. **Desde el 2026-09-15 las dos ramas son
alcanzables** —`/guia/lugares/sumar` existe— y cada una tiene su caso.
Acá eso importa más que en las otras dos: es la misma cláusula de
`origen` que la de arriba usa para forzar `direccionPublica == false`,
o sea que es lo que impide que la dirección de una casa se publique por
el camino público.

#### Una ficha que llega de afuera nace SIN fotos — decisión del dueño, 2026-09-15

*Antes de* `&& (d.origen == 'panel' || d.imagenes.size() == 0)`

**Una ficha que llega de afuera nace SIN fotos** — decisión del dueño,
2026-09-15. El argumento entero está en `libreriaValida()`: sin bytes,
abrir esta puerta no arrastra `storage.rules`, ni la callable de B-896,
ni el objeto huérfano, ni un `imagenValida()` por entidad que hoy no
existe (B-907). Las fotos las pone el admin desde el panel.

#### Lo que un admin sí puede cambiarle a un lugar ya creado

*Antes de* `function lugarDeGuiaActualizable() {`

Lo que un admin **sí** puede cambiarle a un lugar ya creado.

Las mismas cinco cláusulas que `suscripcionActualizable()` —la historia, la
marca de la trampa 10, el slug congelado, la arista que le falta al grafo y
la firma de la revisión— más la del precio.

⚠️ **`direccionPublica` sí se puede mover acá, y es la decisión.** Un admin
la prende cuando quien vive ahí lo pidió, y la apaga cuando alguien pide
que se baje — que es el caso urgente y el que tiene que ser de un click.
Lo que la cláusula del `create` impide es que la prenda **el formulario
público**, que es de donde viene el riesgo del § 6.

#### Publicar de un saque lo que ya se había descartado

*Antes de* `&& (previo.get('estado', '') != 'rechazado' || d.estado != 'publicado')`

**Publicar de un saque lo que ya se había descartado.** Es la única
arista que le falta al grafo de `TRANSICIONES` (`lib/directorios.ts`).

#### B-837 — la fecha del precio no se puede mentir, con las mismas dos mitades que en…

*Antes de* `&& (d.get('precio', null) == null`

**B-837 — la fecha del precio no se puede mentir**, con las mismas dos
mitades que en `/suscripciones`: si el valor cambió, `cargadoEn` es
`request.time`; si no cambió, puede quedarse donde estaba **o** volver a
ser `request.time` («lo revisé hoy y sigue siendo éste»). Lo que no se
puede es escribir una fecha **elegida**.

#### Y si la revisión se toca, se firma con el uid propio y con la hora del servidor

*Antes de* `&& (!d.diff(previo).affectedKeys().hasAny(['revision'])`

**Y si la revisión se toca, se firma con el uid propio y con la hora del
servidor.** Condicionada a que `revision` esté en el diff: una edición
de contenido que no mueve el estado no tiene por qué reescribir la firma
de quien la revisó.

#### `get` y `list` se deciden por separado, y los dos dan `esAdmin()`

*Antes de* `allow get: if esAdmin();`

**`get` y `list` se deciden por separado, y los dos dan `esAdmin()`**

Los mismos tres motivos que en las otras dos colecciones, y acá el primero
es el más caro de todo el proyecto:

**`get`: porque una regla no proyecta** (D-128). Es todo-o-nada por
documento, así que un `get` abierto a «los publicados» entregaría el
documento **entero** — y en esta colección eso incluye **la dirección y la
`geo` de una casa cuyo `direccionPublica` está en `false`**. O sea que la
decisión entera del § 6 se saltearía con una lectura, sin tocar una línea
de la proyección. Es la trampa 7 del §13 con el dato más sensible del
proyecto adentro.

**`list`: porque `read` incluye `list`** (trampa 13). Un `list` abierto
entrega el directorio entero de una sentada —los pendientes, los
descartados, todos los contactos internos y todas las direcciones—, que es
la cosecha más barata que existe.

**Y la trampa 7**: ninguno se condiciona por contenido. Un
`resource.data.estado == 'publicado'` seguiría entregando el documento
entero **y** obligaría a que toda query del panel trajera ese `where`.

**El `publicador` (B-888): nada, y es la misma decisión escrita**

Las cinco cláusulas se quedan en `esAdmin()` con los tres argumentos de
`/librerias`, y acá hay un cuarto: decidir si la dirección de una casa se
publica es exactamente la clase de autoridad que ese rol no tiene.

#### ✅ LA CUARTA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA (2026-09-15)

*Antes de* `allow create: if lugarDeGuiaValido();`

✅ **LA CUARTA ESCRITURA ANÓNIMA DEL PROYECTO, Y ESTÁ ABIERTA** (2026-09-15).

Cierra el criterio 11 del PRD 4 y el ítem **B-915**. Como en las otras
dos, lo que este comentario culpaba —B-872— dejó de aplicar porque **la
ficha que llega de afuera nace sin fotos** (ver la cláusula de `imagenes`
en `lugarDeGuiaValido()`), así que este camino no toca Storage.

⚠️ **Y acá la puerta abre sobre el problema serio del § 6: la dirección
de una casa.** Lo que lo cubre está arriba, en `lugarDeGuiaValido()`, y no
es nuevo: `d.origen != 'formulario-publico' || d.direccionPublica == false`.
Una ficha cargada desde afuera **nunca** publica su dirección, mire lo que
mire el `tipo` —que es un vocabulario abierto y por eso la regla no lo
consulta—. Prenderla es una acción de admin, que es la única forma
legítima: alguien pidió permiso a quien vive ahí.

El `searchText` es el otro campo a mirar y también está cubierto:
`formALugar` **no mete la dirección** en él (a diferencia de una
librería, donde es pública por definición), así que no hay puerta
lateral. Lo fija `tests/lugares.test.ts` con la mutación probada.

**Los testigos**: `tests/lugares.integracion.test.ts` —el control positivo,
y la negación que importa: un anónimo **no** puede crear una ficha con
`direccionPublica: true`— y `'lugares'` en `COLECCIONES_ABIERTAS` de
`tests/escritura-anonima.integracion.test.ts`.

#### Borrar sí, con el mismo argumento que en las otras dos

*Antes de* `allow delete: if esAdmin();`

**Borrar sí**, con el mismo argumento que en las otras dos: la Function de retención **ya existe**
(`borrarFichasVencidas`, `functions/retencion-trigger.js`): recorre
`COLECCIONES_DE_DIRECTORIO`, que se deriva de
`CAMPOS_PUBLICOS_POR_DIRECTORIO`, así que esta colección entró sola. Borra
la rechazada a los 30 días del rechazo y la que nadie tocó a los 30 días
de su última señal de vida. El borrado manual sigue haciendo falta porque
es **inmediato**: es lo único que honra un «borrame» hoy y no dentro de
treinta días. Acá hay una razón más: una ficha descartada puede conservar la
dirección de una casa. El camino normal sigue siendo `rechazado`. **No hay
subcolección `/versiones` acá**, así que un borrado no se recupera.

### `/bibliotecas/{id}`

#### BIBLIOTECAS — B-960

*Antes de* `function geoDeBibliotecaValida(g) {`

**BIBLIOTECAS — B-960**

El **cuarto** directorio de la Guía, y el primero que no tuvo PRD propio:
el pedido del dueño fue «lo mismo de librerías pero con bibliotecas», y lo
único que no era copiar-y-pegar era la decisión de producto. La contestó el
2026-09-17 y está escrita en `src/types/biblioteca.ts`: **son dos fichas**,
una como lugar y otra como biblioteca.

El ciclo de vida —tres estados, el grafo, qué escribe la máquina— vive en
`src/lib/directorios.ts` (B-834) y los campos en `src/types/biblioteca.ts`.
Acá vive lo único que no se puede saltear: **la autorización y la forma**.

**La colección no lleva `/guia/`**

El documento es `/bibliotecas/{id}` y la página se sirve en
`/guia/bibliotecas/{slug}`: `/guia/` es navegación y SEO, no modelo.

**Los cuatro campos que no tiene ninguna de las otras tres**

`tipo` (slug de `/opciones/tipo-biblioteca`), `horarioDeSala`, `catalogo` y
`asociarse`. Los tres primeros son cotas de forma como cualquier otra; el
cuarto es el que tiene algo que decir, y lo dice `asociarseValido()`.

Los topes salen de `src/types/biblioteca.ts` y los ata
`tests/bibliotecas.test.ts`, que lee este archivo y compara.

#### Mismo rango y mismas dos ausencias deliberadas que `geoDeLibreriaValida`

*Antes de* `return g == null || (`

Mismo rango y mismas dos ausencias deliberadas que
`geoDeLibreriaValida`: sin `hasAll` —la clave ausente la agarra el
`.get(clave, 999.0)`, cuyo default está fuera de los dos rangos a
propósito— y sin `is number`, porque un valor de otro tipo no se puede
comparar con `>=` y lo rechaza igual el rango.

Una cláusula que no puede fallar en una regla de seguridad es peor que
ninguna: se lee como load-bearing y el que venga la va a cuidar en vez de
mirar la que sí frena.

#### El contacto de quien cargó la ficha

*Antes de* `return c == null || (`

El contacto de quien cargó la ficha: **interno, no sale nunca**.

`null` es legítimo —una ficha cargada por un admin no tiene a quién
repreguntarle—, y por eso el obligatorio del formulario público vive en
`bibliotecaPublicaFormSchema` y no acá: una regla no sabe si del otro
lado hay una persona completando un formulario.

Sin `hasAll`: las dos claves son obligatorias y las exigen sus propias
cotas (`via in [...]` falla con `''`, y `valor.size() >= 3` también).

#### Si hace falta asociarse, y cuánto sale — B-960, con `DatoConFecha` (B-837 / DEC-12)…

*Antes de* `return a.keys().hasOnly(['haceFalta', 'costo'])`

**Si hace falta asociarse, y cuánto sale** — B-960, con `DatoConFecha`
(B-837 / DEC-12) adentro.

Tres cosas, y la tercera es la única que no es forma:

 1. La forma del par: `{ haceFalta, costo }`, con `costo` en la forma de
    `DatoConFecha<string>` (`{ valor, cargadoEn }`) o `null`.
 2. El costo es **texto** y no un número, al revés que el precio de una
    suscripción: el carnet casi nunca es un número solo («$3.000 por
    año, gratis para jubilados»), y como el § 2 de `datoConFecha.ts`
    prohíbe filtrar u ordenar por un dato que envejece, el entero no
    compraba nada.
 3. **Y un costo colgado de un «no hace falta» se rechaza acá**, no solo
    en el schema. Es la contradicción que la ficha publicaría al lado
    —«no hace falta asociarse · $3.000 por año»— y el schema lo frena
    para quien mira la pantalla; esto lo frena para el `curl`. La
    proyección tiene además su propia guarda, porque un documento
    anterior o escrito por un script puede tenerlo igual.

Que `cargadoEn` sea **la hora del servidor** lo exigen el `create` y el
`update` de abajo, cada uno con su cláusula: acá solo se acota el tipo.

#### ¿El slug de esta biblioteca ya no se puede tocar? — trampa 10

*Antes de* `function slugDeBibliotecaCongelado(previo) {`

¿El slug de esta biblioteca ya no se puede tocar? — trampa 10.

Misma forma que `slugDeLibreriaCongelado`: la marca y el estado se suman
con un `||`, igual que en `slugBloqueado` (`lib/directorios.ts`) desde
D-911, así que las dos mitades contestan lo mismo. Falla cerrada.

#### La forma de una biblioteca

*Antes de* `function formaDeBiblioteca() {`

La forma de una biblioteca: lo que tiene que valer en **toda** escritura,
create y update. Lo que solo vale al crearse está en `bibliotecaValida()`.

#### `publicadaAlgunaVez` está en `hasOnly` y no en `hasAll`

*Antes de* `return d.keys().hasOnly(obligatorios.concat(['publicadaAlgunaVez']))`

`publicadaAlgunaVez` está en `hasOnly` y **no** en `hasAll`: es un campo
opcional que escribiría un trigger con el Admin SDK, así que hoy está
ausente en todos los documentos. Sin él en `hasOnly`, el día que el
trigger lo escriba **toda edición del panel se rompería** —
`request.resource.data` es el documento resultante, no el diff—. Que un
cliente no lo pueda **mover** lo garantizan el `create` y el `update`.

Los campos que pueden ser `null` están igual en `hasAll`: se leen con
`.get(clave, null)`, así que ausente y `null` serían indistinguibles y la
presencia hay que declararla.

**Esta colección nace con `hasAll` completo y sin deuda de migración**,
que es la diferencia con librerías: allá `horarios` y `provincia`
entraron después y las fichas anteriores quedaron rechazadas hasta
reeditarse. Acá no hay fichas anteriores.

#### El slug es la URL pública, así que su alfabeto es el de `slugify`

*Antes de* `&& d.slug is string && d.slug.size() <= 120`

El slug **es** la URL pública, así que su alfabeto es el de `slugify`:
el mismo `RE_SLUG` que el schema, atado por el test. Sin `size() >= 1`
porque el `+` del patrón ya exige un carácter — la misma poda que en
librerías, decidida por mutación.

#### El tipo es un slug de `/opciones/tipo-biblioteca` y admite `''`

*Antes de* `&& d.tipo is string && d.tipo.size() <= 80`

El tipo es un slug de `/opciones/tipo-biblioteca` y **admite `''`**: es
opcional, con el mismo criterio que el horario de B-982 —una ficha sin
el tipo cargado sigue diciendo dónde queda y qué presta—. Con `''` no
se le puede pedir el `matches`, de ahí la disyunción.

#### Los dos horarios, texto libre de hasta 200

*Antes de* `&& (d.get('horarios', null) == null`

Los dos horarios, texto libre de hasta 200. El tope tiene que estar acá
y no solo en el schema: el schema es del formulario y esto es lo que
aguanta un `curl`. Que los dos digan lo mismo lo ata
`tests/bibliotecas.test.ts`.

#### El catálogo con esquema `http`/`https` obligatorio, igual que `web` y por el mismo motivo

*Antes de* `&& (d.get('catalogo', null) == null`

El catálogo con esquema `http`/`https` obligatorio, igual que `web` y
por el mismo motivo: sin esto, un `javascript:…` guardado se apoya en
que el saneador de la ficha esté puesto, y la defensa la estaría
poniendo el consumidor.

#### `barrio` y `ciudad` admiten `''` porque la cascada pide una de las dos según la provincia

*Antes de* `&& d.ciudad is string && d.ciudad.size() <= 80`

`barrio` y `ciudad` admiten `''` porque la cascada pide **una** de las
dos según la provincia: en CABA el barrio y afuera la ciudad. Exigir
las dos haría inguardable media taxonomía.

#### Los tres contactos públicos que terminan en un `href` de una página indexada, con su…

*Antes de* `&& (d.get('instagram', null) == null`

Los tres contactos públicos que terminan en un `href` de una página
**indexada**, con su forma acotada acá y no solo en el schema: el
handle con el alfabeto real de Instagram, el WhatsApp solo con dígitos
—de él sale un `wa.me/<digitos>`— y la web con esquema obligatorio.

#### Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`), atados por el…

*Antes de* `&& d.estado in ['pendiente', 'publicado', 'rechazado']`

Los tres estados son los de `ESTADOS_DIRECTORIO` (`lib/directorios.ts`),
atados por el test. **Y `origen` NO lleva su `in [...]`**, por lo mismo
que en librerías: en el `create` el vocabulario lo fuerza la cláusula de
coherencia de `bibliotecaValida()` y en el `update` lo fuerza
`d.origen == previo.origen`. Un `in` acá no podría fallar nunca.

#### El estado inicial lo fuerza la REGLA y no el cliente

*Antes de* `&& (d.estado == 'pendiente'`

**El estado inicial lo fuerza la REGLA y no el cliente.** Sin esto, un
`curl` publica su propia biblioteca y la bandeja no sirve para nada.

Desde el panel un admin puede nacer publicado (B-983): no hay tercero
que revisar, quien carga **es** el revisor, y no da poder nuevo —ya
podía publicar desde la bandeja con un `update`—. `pendiente` sigue
siendo alcanzable desde el panel a propósito: los estados del directorio
no tienen `borrador`, así que es lo que permite guardar una ficha a
medio cargar sin que salga al sitio.

#### `revision` entera en null

*Antes de* `&& d.revision.get('porUid', 'x') == null`

`revision` entera en null: nadie nace revisado. Con `.get(clave, 'x')`
—un centinela que **no es `null`**— la clave ausente tampoco pasa.

#### DEC-12 — el costo nace con la hora del servidor

*Antes de* `&& (d.asociarse.costo == null || d.asociarse.costo.cargadoEn == request.time)`

**DEC-12 — el costo nace con la hora del servidor.** Sin esta cláusula,
quien carga elige qué fecha se publica al lado del número, que es
exactamente lo que la fecha existe para impedir.

#### `!esAdmin()` y no `request.auth == null`

*Antes de* `&& ((d.origen == 'formulario-publico' && !esAdmin())`

**`!esAdmin()` y no `request.auth == null`**: crear una cuenta está al
alcance de cualquiera con la API key pública, y el dueño —que es admin y
tiene sesión en el mismo origen— tiene que poder usar su propio
formulario público. La cláusula sostiene las dos mitades: un anónimo no
puede decir que su ficha vino del panel, y un admin no puede hacer pasar
su carga por una que llegó de afuera.

#### Una ficha que llega de afuera nace SIN fotos — la misma decisión del dueño del 2026-09-15…

*Antes de* `&& (d.origen == 'panel' || d.imagenes.size() == 0)`

**Una ficha que llega de afuera nace SIN fotos** — la misma decisión del
dueño del 2026-09-15 que rige para las otras tres, y por el mismo
motivo: es lo que hace que esta puerta sea chica y verificable. Con
imágenes, abrir el `create` anónimo arrastra un `imagenValida()` por
entidad (B-907), un prefijo propio en `storage.rules`, generalizar la
callable de B-896 y la limpieza del objeto que se sube y nunca llega a
un documento.

Las fotos las pone el admin desde el panel, que es donde vive el editor
de galería y donde hay alguien mirando.

#### Lo que un admin sí puede cambiarle a una biblioteca ya creada

*Antes de* `function bibliotecaActualizable() {`

Lo que un admin **sí** puede cambiarle a una biblioteca ya creada.

Al revés que una propuesta, acá el contenido se edita: una propuesta es *lo
que alguien pidió* y queda como prueba de eso; una ficha de directorio **es
la entrada del catálogo**, y completarla y corregirla es exactamente el
trabajo de la bandeja.

#### Publicar de un saque lo que ya se había descartado

*Antes de* `&& (previo.get('estado', '') != 'rechazado' || d.estado != 'publicado')`

**Publicar de un saque lo que ya se había descartado.** Es la única
arista que le falta al grafo de `TRANSICIONES` (`lib/directorios.ts`):
publicar directo desde `rechazado` mete al sitio una ficha **sin que
nadie la haya vuelto a leer**, que es lo que la bandeja existe para
impedir. Va acá y no solo en el panel porque que la UI esconda un botón
no impide nada a quien abra la consola de Firebase con su sesión.

#### ⚠️ DEC-12 — la fecha del costo no se puede mentir, y tiene dos formas legales y ninguna…

*Antes de* `&& (d.asociarse.costo == null`

⚠️ **DEC-12 — la fecha del costo no se puede mentir, y tiene dos formas
legales y ninguna más:**

  - **es la hora del servidor**, o sea que el costo se acaba de cargar
    o de cambiar;
  - **o es exactamente la que estaba, con el mismo valor** — corregir un
    typo de la descripción no mueve la fecha del costo, que es la otra
    mitad de la decisión.

Sin la segunda cláusula, un cliente podría dejar la fecha vieja con un
valor nuevo (publicar un número de hoy con cara de viejo) o la fecha
nueva con el valor viejo (refrescar un dato que nadie miró).

#### Y si la revisión se toca, se firma con el uid propio y con la hora del servidor

*Antes de* `&& (!d.diff(previo).affectedKeys().hasAny(['revision'])`

**Y si la revisión se toca, se firma con el uid propio y con la hora del
servidor.** Nadie firma a nombre de otro y nadie antedata.

Condicionada a que `revision` esté en el diff: una edición de contenido
que no mueve el estado no tiene por qué reescribir la firma de quien la
revisó, y exigirlo obligaría a refirmar en cada corrección de un typo.

#### `get` y `list` se deciden por separado, y los dos dan `esAdmin()`

*Antes de* `allow get: if esAdmin();`

**`get` y `list` se deciden por separado, y los dos dan `esAdmin()`**

**`get`: porque una regla no proyecta** (D-128). Es todo-o-nada por
documento: un `get` abierto a «las publicadas» entregaría el documento
**entero** —`contactoDeQuienCargo`, el motivo del rechazo, el
`storagePath` de cada imagen— y no la vista que la proyección decide. Y
no hace falta abrirlo: el sitio es estático y hace **cero** lecturas de
Firestore (§2.5) — lee el `bibliotecas.json` que produce el build con el
Admin SDK.

**`list`: porque `read` incluye `list`** (trampa 13). Un `list` abierto
entrega **el directorio entero de una sentada** —las pendientes, las
descartadas, y todos los contactos internos cargados hasta hoy—, que es
la cosecha más barata que existe.

**Y la trampa 7**, que es por qué ninguno se condiciona por contenido: la
forma «abrilo solo para las publicadas» sigue entregando el documento
entero **y** obliga a que toda query traiga el `where` correspondiente o
Firestore la rechace **entera**. Con las dos cláusulas en `esAdmin()` no
hay condición sobre `resource.data`, así que ninguna query del panel puede
fallar por eso.

**Y el `publicador` (B-888): nada**, con el mismo argumento escrito en
`/librerias` — no hay «lo suyo» (una biblioteca no tiene `createdBy`, es
la ficha de un tercero), decidir qué entra al catálogo es autoridad que
ese rol no tiene, y el documento lleva el contacto de un tercero.

#### La quinta escritura anónima del proyecto, y la más barata de abrir de todas

*Antes de* `allow create: if bibliotecaValida();`

**La quinta escritura anónima del proyecto**, y la más barata de abrir de
todas: nace sin fotos, así que no toca Storage ni de lejos (el
acoplamiento con B-872 que las otras tuvieron que romper acá no existe).

Lo que sostiene la puerta, en orden de lo que frena más:

  1. **App Check exigiendo en Firestore** (B-836a paso 6): es lo único que
     frena al script que no pasa por la página.
  2. **`bibliotecaValida()`**, que fuerza el `estado` inicial, la
     `revision` en null, `creadoEn == request.time`, la hora del servidor
     en el costo, la coherencia de `origen` y la galería vacía.
  3. Los topes de forma de `formaDeBiblioteca()`, atados a
     `types/biblioteca.ts` por `tests/bibliotecas.test.ts`.
  4. **El honeypot y el tiempo mínimo de tipeo**, que están en el
     componente y frenan lo automático y torpe.
  5. **La bandeja**: a un humano insistente no lo frena nadie; lo frena que
     alguien mire y descarte.

Y lo que **no** cambia: el `update` y el `delete` siguen en `esAdmin()`, y
nada sale al sitio sin que un admin lo publique.

**Los testigos**: `tests/bibliotecas.integracion.test.ts` tiene el control
positivo y las negaciones, y `'bibliotecas'` está en
`COLECCIONES_ABIERTAS` de `tests/escritura-anonima.integracion.test.ts`,
que es lo que hace que abrir una puerta sea un diff visible y no un efecto
colateral.

#### Borrar sí, con el mismo argumento que en las otras tres

*Antes de* `allow delete: if esAdmin();`

**Borrar sí**, con el mismo argumento que en las otras tres: la Function de retención **ya existe**
(`borrarFichasVencidas`, `functions/retencion-trigger.js`): recorre
`COLECCIONES_DE_DIRECTORIO`, que se deriva de
`CAMPOS_PUBLICOS_POR_DIRECTORIO`, así que esta colección entró sola. Borra
la rechazada a los 30 días del rechazo y la que nadie tocó a los 30 días
de su última señal de vida. El borrado manual sigue haciendo falta porque
es **inmediato**: es lo único que honra un «borrame» hoy y no dentro de
treinta días. El camino normal sigue siendo `rechazado`. **No hay
subcolección `/versiones` acá**, así que un borrado no se recupera.

### `/emprendimientos/{id}`

#### EMPRENDIMIENTOS — B-2229

*Antes de* `function geoDeEmprendimientoValida(g) {`

**EMPRENDIMIENTOS — B-2229**

El quinto directorio de la Guía: gente que hace cosas para lectores. Es el
bloque de `/librerias` con dos diferencias, las dos de
`src/types/emprendimiento.ts`:

  1. `rubros`, una lista de slugs de `/opciones/rubro-emprendimiento`, de
     selección múltiple. **La regla no itera una lista** (B-842): acota la
     cantidad, y cada elemento lo filtra la proyección (`rubrosPublicables`).
  2. **El local es opcional**: `direccion` puede ser `null`, y entonces
     `horarios` y `geo` **tienen** que ser `null`. Un horario o un punto en
     el mapa colgados de un local que no existe contradicen al dato de al
     lado, y la proyección los descarta igual, pero un documento así no se
     guarda.

Los topes son los de `src/types/emprendimiento.ts` y los ata
`tests/emprendimientos.test.ts`, que lee **este** bloque: por eso las
funciones de geo, contacto y slug congelado están acá, con el nombre de
esta colección, igual que cada directorio tiene las suyas.

#### El logo que manda el formulario público (pedido del dueño, 2026-11-30)

*Antes de* `function logoPropuestoValido(l) {`

El logo que manda el formulario público (pedido del dueño, 2026-11-30): solo
un `storagePath` de `propuestas/`, que es adonde escribe la callable con App
Check (`subirFlyerDePropuesta`). Acotado al prefijo por lo mismo que en
`imagenValida()`: sin eso, un anónimo podría nombrar la foto de otra ficha.

#### B-2245: el logo tiene que ser una subida de la callable, no cualquier objeto

*Antes de* `&& (d.get('logoPropuesto', null) == null || exists(…/subidasDePropuesta/…))`

Acotar al prefijo no alcanzaba: el anónimo podía nombrar **cualquier** objeto
de `propuestas/` con la forma correcta —el flyer que mandó otra persona a
`/proponer`, por ejemplo— y el admin lo vería como el logo de esta ficha. Desde
B-2245 la callable `subirFlyerDePropuesta` anota cada objeto que escribe en
`/subidasDePropuesta/{nombre}` (`{ storagePath, creadoEn }`, el id es el nombre
sin el prefijo) y la regla de **creación** exige que esa entrada exista
(`storagePath.split('/')[1]`). Los nombres los acuña el servidor
(`prop_<uuid>`), así que un anónimo solo puede nombrar lo que le devolvió su
propia llamada: el uuid no se adivina y el registro no se lista. Solo al crear:
en el `update` el logo ya no puede cambiar por otro objeto, y la entrada se
barre a las 72 horas (`borrarSubidasVencidas`, en el barrido de flyers). Un
fallo al escribir el registro no corta `/proponer`, que no lo usa: se loguea y
la callable devuelve el path igual. Testigos:
`tests/emprendimientos.integracion.test.ts` («el logo que manda el formulario
público»).

#### El formulario público de `/guia/emprendimientos/sumar`, sin login

*Antes de* `allow create: if emprendimientoValido();`

El formulario público de `/guia/emprendimientos/sumar`, sin login. Los
testigos: `tests/emprendimientos.integracion.test.ts` (sin local, rubros,
anónimo sin fotos) y `'emprendimientos'` en `COLECCIONES_ABIERTAS` de
`tests/escritura-anonima.integracion.test.ts`.

### `/ferias/{id}`

#### FERIAS — B-2230

*Antes de* `function slugDeFeriaCongelado(previo) {`

**FERIAS — B-2230**

El sexto directorio de la Guía: los paseos de libros de plazas y parques. **Solo un
admin escribe y lee**: no hay formulario público, así que `feriaValida()` empieza
por `esAdmin()` y `origen` es siempre `'panel'`. Nace `pendiente` (sin publicar) o
`publicado`, con la revisión vacía.

Los **puestos van embebidos** y la regla **no los itera** (B-842): acota la lista
(`d.puestos.size() <= 100`) y nada más. Cada puesto lo valida el schema al guardar
(`feria-schema.ts`) y lo filtra uno por uno la proyección al publicar
(`puestoPublico`): el puesto sin id `pst_` o sin nombre no sale, y el WhatsApp de
uno sin la casilla `whatsappPublico` tampoco. Los topes son los de
`src/types/feria.ts` y los ata `tests/ferias.test.ts`, que lee **este** bloque.

#### Los puestos: la regla acota cuántos, no cada uno (B-842); cada elemento…

*Antes de* `function formaDeFeria() {`

Los puestos: la regla acota cuántos, no cada uno (B-842); cada elemento lo valida
el schema y lo filtra la proyección. El punto reusa `geoDeEmprendimientoValida`:
es la misma forma (`lat`/`lng` en rango, o `null`).

### `/efemerides/{id}`

#### EFEMÉRIDES — B-959

*Antes de* `function slugDeEfemerideCongelado(previo) {`

**EFEMÉRIDES — B-959**

El dato del día —«nació Cortázar»—, sin lugar ni horario. **No es una
actividad y no va al calendario**: por eso es una colección propia y no un
`tipo` de `/actividades` (D-1170). La carga solo un admin desde el panel,
así que el ciclo es el de un borrador (`borrador` → `publicado`) y no el
de un directorio de la Guía: no hay escritura anónima, no hay bandeja.

Día y mes son **dos enteros** y no un `Timestamp` (trampa 1: una fecha a
la medianoche de Buenos Aires es el día anterior en UTC). El año del hecho
es aparte y opcional. Los topes son los de `src/types/efemeride.ts` y los
ata `tests/efemerides.test.ts`.

#### La forma: lo que vale en toda escritura. `publicadaAlgunaVez` está en `hasOnly` y no en…

*Antes de* `function formaDeEfemeride() {`

La forma: lo que vale en **toda** escritura. `publicadaAlgunaVez` está en
`hasOnly` y no en `hasAll`: la escribe el trigger con el Admin SDK, así
que falta en los documentos nuevos; sin ella en `hasOnly`, toda edición
posterior a la primera publicación se rompería.

#### Solo el admin, para todo — D-128 y trampa 13

*Antes de* `allow get: if esAdmin();`

**Solo el admin, para todo** — D-128 y trampa 13. El sitio no lee de
acá: lee el `efemerides.json` que produce el build con el Admin SDK, así
que no hay nada que abrir. Un `get` condicionado a las publicadas
entregaría el documento **entero** —los uids de `createdBy`/`updatedBy`—
y un `list` abierto, todos los borradores de una sentada.

**El `publicador` (B-888): nada** — D-1171. No hay «lo suyo» que
gestionar, y decidir qué efemérides publica el sitio es una decisión
editorial del dueño.

#### Borrar sí, y es inmediato

*Antes de* `allow delete: if esAdmin();`

Borrar sí, y es inmediato: no hay subcolección `/versiones`, así que no
se recupera. El panel lo pregunta antes. Si estaba publicada, el trigger
de rebuild saca su página en el próximo build.

### `/fotosDelCatalogo/{mes}`

#### La foto mensual del tablero — B-378

*Antes de* `allow read: if esAdmin();`

**La foto mensual del tablero** — B-378. Son conteos del catálogo, sin
ninguna actividad nombrada (`src/lib/fotoDelCatalogo.ts`), pero se leen
como el tablero: solo el admin. La saca el panel de un admin porque el
cálculo vive en `src/` (D-20), y **no se reescribe ni se borra**: una
serie que se puede corregir para atrás deja de ser una serie. La
segunda pestaña que intenta sacarla el mismo mes cae en `update` y se
rechaza, que es lo que se quiere.

El publicador no la saca ni la lee: ve una parte del catálogo, y su foto
sería la de esa parte.

### `/anunciantes/{id}`

#### LA PUBLICIDAD DEL SITIO — B-2231, D-1279

*Antes de* `function formaDeAnunciante() {`

**LA PUBLICIDAD DEL SITIO — B-2231, D-1279**

Tres colecciones, **las tres solo del admin, para todo**. El sitio no lee
de acá: lee el `/vidriera.json` que proyecta el build con el Admin SDK
(§2.4), así que no hay lectura pública que abrir — una regla abriría el
documento **entero**, con el anunciante, lo que paga y su contacto (la
lección de D-128). **El `publicador`: nada**: lo comercial del sitio es una
decisión del dueño, y el contacto de un anunciante es el dato de un
tercero.

La forma se verifica entera en la raíz del documento; las creatividades
son una lista de maps y las reglas no pueden recorrerla, así que de ellas
se pide la forma de lista y el tope (el mismo que `TOPES.creatividades`
de `lib/publicidad/modelo.ts`). Lo que hay adentro de cada una lo valida
el panel, y lo que sale al público lo vuelve a filtrar la proyección.

### `/campanas/{id}`

#### El `slug` es el `utm_campaign` de cada link ya publicado

*Antes de* `allow update: if esAdmin() && formaDeCampana()`

El `slug` es el `utm_campaign` de cada link ya publicado: cambiarlo
partiría en dos las visitas de la campaña en la analítica del
anunciante. Se acuña al crear y no se toca.

### `/publicidadMetricas/{id}`

#### Los contadores los escribe solo la Function del contador, con el Admin SDK (que no pasa…

*Antes de* `allow read: if esAdmin();`

Los contadores los escribe **solo** la Function del contador, con el
Admin SDK (que no pasa por estas reglas). Ni el admin los toca desde el
panel: un número que se puede corregir a mano deja de servir como
reporte para un tercero.

### `/subidasDePropuesta/{id}`

#### Lo escribe solo la callable del flyer (Admin SDK); ningún cliente lo lee

*Antes de* `allow read, write: if false;` (el de `/subidasDePropuesta`)

El registro de B-2245 (ver «el logo tiene que ser una subida de la callable»
en `/emprendimientos`). `false` para todo cliente, admin incluido: lo lee la
regla con `exists()`, que no pasa por estas reglas, y lo escribe y lo borra el
Admin SDK. Listarlo sería entregar los nombres de los flyers vivos, que es
justo lo que hace que un nombre no se pueda adivinar.
