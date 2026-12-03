# Sitio público — diseño

Diseño del paso 3 del [§10](../CLAUDE.md#10-orden-de-implementación): el sitio
que la gente encuentra en Google. Es el ítem **B-01** del
[backlog](BACKLOG.md), desarmado acá en piezas construibles
(**B-105** a **B-114**).

**Este documento es de diseño, no de implementación.** Hay decisiones tomadas, con
su motivo, para que quien lo construya no tenga que volver a decidir nada. Los
fragmentos de código son ilustrativos.

> ## Qué de todo esto ya está construido (B-227, 2026-08-28 · B-247, 2026-08-31)
>
> Salió el primer frente: **el listado con búsqueda, filtros y orden**, y **la
> página de detalle**. Lo que hace hoy está en
> [`04-funcionalidades.md`](04-funcionalidades.md); acá queda el diseño completo,
> que sigue siendo la referencia de lo que falta.
>
> | Sección | Estado |
> |---|---|
> | §3 los datos · §3.2 credenciales | ✅ — las tres salidas del build salen de **un solo lector**, `src/lib/contenidoDelSitio.ts`. Desde B-110 son **dos queries** —una por estado— y no la lectura única que dibuja el §3; ver el desvío 7 |
> | §4.1 home · §4.2 tarjeta | ✅ — la tarjeta se regrilló en B-247, con el desvío 5 de abajo (**D-142**) |
> | §4.3 detalle | ✅ — menos la barra fija de móvil. «Compartir» y «Agendar este encuentro» están desde el roadmap 1.1 (2026-09-28), como **links** y no como el botón con `navigator.share` que describe el §8: ver el desvío ahí |
> | §4.4 hubs — `/tipo/*`, `/barrio/*`, `/ciudad/*`, `/online`, `/gratis` | ✅ — **B-108**, cerrado el 2026-09-02, y **la quinta clase con B-951** (2026-09-16). Un solo componente (`hubsPublicos.ts` + `CuerpoDeHub.astro`) para las cinco clases, con `esIndexable` fijando que `noindex` y "fuera del sitemap" sean las dos mitades de la misma señal, y la tira «Explorá por» (`ExploraPor.astro`) como el único enlace interno que un hub tiene |
> | §2.2 y §4.4 — las **páginas de mes** `/agenda/{aaaa-mm}` | ✅ — **B-113**, con las cuatro condiciones del §2.2 y cuatro desvíos escritos en **D-155**. Sus **dos** entradas están desde **B-280** (2026-09-02): la tira de la home y el enlace «Más en septiembre» del detalle |
> | §4.5 pasadas, calendario, acerca, 404 | ✅ **completo desde el 2026-09-03** — `/suscribirse` es el «calendario» (**D-134**), `/pasadas` está construida (**B-109**, con dos desvíos en **D-167**, y **desde B-292 tiene su buscador** — D-381), el rol de `/acerca` se repartió entre `/ayuda` y `/contacto` (**B-232**, **B-233**) y **`/404` entró con B-310**, con un desvío en **D-380**. Los nombres del §2 y del §4.5 se corrigieron contra las rutas reales el 2026-09-02 (**B-234**) |
> | *(fuera del diseño original)* `/anunciar` | ✅ — la sección comercial, **B-770** (2026-09-04). Tampoco estaba en este documento: nació de un pedido del dueño —ofrecerle publicidad a cafés, librerías y espacios culturales— y su acción es **un mail**, sin planes ni precios. Ver **D-450** |
> | *(fuera del diseño original)* `/cartelera` | ✅ — la pared de afiches, **B-265**. No estaba en este documento: nació de que el flyer es el medio de difusión del circuito y el sitio lo mostraba en un solo lugar. Ver **D-148** |
> | §5 SEO | 🟡 **casi** — `<title>`, `meta description`, JSON-LD `Event`, y desde **B-109** el `canonical` absoluto, el Open Graph, el `sitemap.xml` y el `robots.txt`. **Desde B-107 (2026-09-02)** también el `BreadcrumbList` del detalle y el `CollectionPage`/`ItemList` de la home y los cinco hubs del §5.5, y **desde B-112 (2026-09-03)** el `lastmod` de cada actividad, recortado al día (D-138). Lo único que falta es lo que no depende del dominio: las cinco imágenes de `public/og/` (**B-291** — hoy el `og:image` es el flyer en el detalle y la marca en el resto) |
> | §6 filtros | ✅ — con los desvíos de abajo |
> | §7 casos incómodos | ✅ — §7.3 (canceladas) entró con **B-110**, con el desvío 7 de abajo; la mitad de §7.1 que vive en `/pasadas` y la ventana de 90 días del sitemap entraron con **B-109**. El §7.6 tiene el mismo desvío que el §4.2 (**D-142**) |
> | §8 mobile | ✅ — una columna, chips con scroll, 44px y `pb-segura`; el panel de filtros dejó de comerse la pantalla en B-247 (**D-143**) y desde **B-238** (2026-09-03) es una hoja modal de verdad; el **CTA fijo** del detalle se resolvió sin capa modal en **D-145** |
> | §10 accesibilidad | ✅ |
>
> **Los siete desvíos, todos con su decisión escrita:**
>
> 1. **Hay selector de orden**, y §6.1 decía que no — **D-137**.
> 2. **`online.url` no sale al detalle** ni con `urlPublica: true`, o sea más
>    estricto que lo que dice §4.3 — **D-139**.
> 3. ~~**El panel de filtros es un *disclosure* inline y no una hoja modal**
>    (§8). Un diálogo modal necesita trampa de foco, cierre con `Escape`, click
>    en el fondo y `pushState`; un disclosure no necesita nada de eso y no tiene
>    cómo salir mal. La hoja queda en **B-238**, para hacerla bien y de una
>    vez.~~ **Cerrado el 2026-09-03 — B-238.** Ya no es un desvío: el panel del
>    teléfono es una hoja modal, con las cuatro cosas que ese párrafo pedía.
> 4. **La island renderiza su propia lista** en vez de mostrar y ocultar las
>    tarjetas del HTML por `data-id` (§6.3). Se conserva todo lo que esa sección
>    perseguía —el HTML completo del build, sin-JS servido, sin parpadeo, **un
>    solo** markup de tarjeta— pero por otro camino: la island **saca del DOM** la
>    lista del build cuando tiene el índice y monta la suya con el mismo
>    componente React. Sin `<template>`, sin reordenar nodos a mano, y con el
>    filtrado testeado como lógica pura. El costo, dicho: el runtime de React
>    viaja a la home (**B-239**).
> 5. **Sin imagen, la tarjeta ya no deja el hueco: genera una portada** (§4.2,
>    §7.6). Los dos apartados decían que la tarjeta sin portada no reserva la
>    columna y que no hay placeholder — correcto para la tarjeta horizontal de una
>    columna, falso desde que hay grilla: con las celdas a la misma altura, la
>    mitad sin portada se ve rota y no distinta. Lo que **no** cambió es lo que esos
>    apartados rechazaban: no hay placeholder gris, ni ícono, ni iniciales, ni foto
>    de stock — hay una portada tipográfica sobre el color del tipo. **D-142**.
> 6. **El panel de filtros de móvil no era la hoja inferior** del §8 cuando se
>    escribió esto —quedó en **B-238**, cerrado el 2026-09-03— pero ya entonces
>    había dejado de comerse la pantalla: «Cuándo» se fue adentro, topea a
>    `65svh` con scroll propio, y cierra desde abajo con «Ver N actividades»
>    devolviendo el foco al abridor. Las tres cosas siguen valiendo tal cual:
>    B-238 construyó la capa modal **encima** de este trabajo, no en su lugar.
>    **D-143**.
> 7. **El lector hace dos queries y no una, y «estuvo publicada alguna vez» se
>    prueba por el historial** (§3, §7.3). El diagrama del §3 dibuja un
>    `where('estado','in',['publicado','cancelado'])`; el código lo evita a
>    propósito, porque un `in` convierte el estado en una lista y a una lista
>    alguien le agrega un elemento. Y la heurística que el §7.3 propone —que alguna
>    sesión conserve `calendarEventId`— **no sobrevive en producción**: el sync la
>    borra al cancelar. **D-159**.

Restricciones que **no** se revisitan acá: Astro estático (§2.3), el JSON lo
genera el build y no una Function (§2.4), la búsqueda y el filtrado son en
memoria del cliente sin Algolia (§2.5), y lo que no está en
[`toPublic.ts`](../src/lib/toPublic.ts) no existe para el sitio (§5). Donde el
diseño necesita un dato que hoy no se proyecta, está anotado en
[§11](#11-lo-que-falta-decidir) como cambio a decidir, no dado por hecho.

---

## 1. A quién le hablamos

El sitio no tiene un usuario, tiene tres recorridos, y **el más importante no
empieza en la home**.

### Recorrido A — cae del buscador en una página de detalle (el mayoritario)

Googlea `club de lectura online`, `taller de escritura villa crespo`,
`taller de poesía a la gorra` y aterriza en `/actividad/{slug}`. No sabe qué es
este sitio ni le importa. Tiene una sola pregunta, y tiene tres segundos:
**¿esto me sirve y todavía puedo entrar?**

Las cinco cosas que tienen que estar sin hacer scroll:

1. **Qué es** — título y tipo ("Taller de escritura").
2. **Cuándo** — la próxima fecha en palabras ("miércoles 24 de septiembre,
   19:00"), no un rango ISO.
3. **Dónde** — barrio y ciudad, o "Online por Zoom".
4. **Cuánto** — "Gratis" / "A la gorra" / "Arancelado".
5. **Cómo entro** — un botón, con el verbo de la vía real
   ("Escribir por WhatsApp", "Mandar un mail", "Anotarme en el formulario").

Recién después: la descripción larga, quién lo da, la lista de encuentros, el
material, cómo llegar.

**Lo que lo lleva al resto del sitio** no es un menú: es el pie de la propia
actividad, que responde la pregunta siguiente. Si le sirvió pero no puede ese
día, o si ya pasó, quiere *otra parecida*: tres bloques de "más de esto" —
mismo tipo, mismo barrio, mismo organizador — con links a las páginas hub. Ese
es el único mecanismo de descubrimiento que funciona cuando la entrada es
lateral.

### Recorrido B — viene de un link de Instagram

Toca el link de la bio o de una historia, en el navegador embebido de
Instagram, en un teléfono. Ya está medio convencido: vio el flyer. Necesita
**la fecha y el botón**, en la primera pantalla, con el pulgar. Y necesita que
la vista previa del link (`og:image`, `og:title`) no sea un rectángulo gris: eso
decide si el link se toca o no.

### Recorrido C — quiere ver qué hay

Entra a la home o vuelve. Quiere barrer: "qué hay este mes", "qué hay gratis",
"qué hay en mi barrio". Este es el único recorrido que usa los filtros, y es el
menos frecuente de los tres — razón por la que el listado no puede ser lo único
que exista.

---

## 2. Mapa de URLs

> ⚠️ **Corregido el 2026-09-02 contra las rutas reales — B-234.** Este mapa
> nombraba tres páginas que se construyeron con otro nombre o con otro reparto, y
> se le había caído una que nació después:
>
> | El diseño decía | La ruta real | Dónde está el motivo |
> |---|---|---|
> | `/calendario` | **`/suscribirse`** | **D-134** (B-230) |
> | `/acerca` | **`/ayuda`** + **`/contacto`** — el rol se repartió en dos | B-232, B-233 |
> | *(no estaba)* | **`/cartelera`**, la pared de afiches | **D-148** (B-265) |
> | *(no estaba)* | **`/anunciar`**, la sección comercial | **D-450** (B-770) |
> | *(no estaba)* | **`/mis-favoritos`**, lo que cada persona guardó | **B-848** |
> | `/404` | ~~**no existe todavía**~~ → **`/404.html`**, construida el 2026-09-03 | **B-310**, con **D-380** |
>
> La fuente de verdad de qué páginas hay es `src/pages/`, y la de qué se le ofrece
> al buscador es `RUTAS_FIJAS` (`src/lib/sitemap.ts`) — con un test que exige que
> toda página estática esté en esa lista **o** exceptuada con su motivo, así que la
> próxima no se puede olvidar (B-109).

**Quince patrones de ruta de página, todos estáticos: nueve construidos, los
cinco hubs de B-108 —más `/ciudad/*`, de B-951— y el `/404` de B-310.** Ninguno se genera si quedaría vacío
— salvo el `/404` y `/anunciar`, que no pueden quedar vacíos porque no dependen
de los datos.

| URL | Qué renderiza | De dónde salen los datos |
|---|---|---|
| `/` | Listado de las actividades vigentes, completo, en HTML. Island de filtros encima. | Build: `estado == 'publicado'`. La island: `events.json` |
| `/actividad/{slug}` | Detalle de una actividad. **Cero JavaScript.** | `getStaticPaths` sobre publicadas + canceladas-que-fueron-publicadas |
| `/tipo/{slug}` | Hub por tipo: talleres, clubes de lectura, etc. | Build, filtrando por `tipo`. Un hub por slug de `/opciones/tipo` con actividad vigente |
| `/barrio/{slug}` | Hub por barrio | Build, filtrando por `sede.barrio`. Un hub por slug de `/opciones/barrio` con actividad vigente |
| `/online` | Hub de lo que se hace a distancia (`virtual` + `hibrido`) | Build |
| `/gratis` | Hub de lo que no se paga (`gratis` + `a-la-gorra`) | Build |
| `/agenda/{aaaa-mm}` | Qué hay en un mes | Build. Solo meses vigentes con **3 o más** actividades |
| `/pasadas` | Archivo: lo que ya pasó, por mes, de lo más reciente a lo más viejo. **Con buscador desde B-292** (D-381) | Build. La island: `events.json` + `pasadas.json` (D-1276) |
| `/cartelera` | La pared de afiches: solo las actividades con flyer, la imagen entera | Build. **No estaba en este diseño** — D-148 |
| `/suscribirse` | Cómo suscribirse al Google Calendar público. **Era `/calendario`** — D-134 | Estático, escrito a mano (`src/lib/enlaces.ts` pone las direcciones) |
| `/ayuda` | Qué es esto, qué tipos de actividad hay, cómo se lee una ficha | Estático (`src/lib/ayudaDelSitio.ts`) |
| `/contacto` | El canal para proponer una actividad y qué conviene contar. **`/ayuda` + `/contacto` son el reparto de `/acerca`** | Estático (`src/lib/contactoDelSitio.ts`) |
| `/anunciar` | La sección comercial: qué se le ofrece a un café, una librería o un espacio cultural, y el mail para preguntar. **No estaba en este diseño** — B-770, **D-450** | Estático (`src/lib/comercialDelSitio.ts`) |
| `/apoyar` | Quién hace la agenda, qué cuesta sostenerla, el enlace a Cafecito y tres formas de ayudar que no son plata. **No estaba en este diseño** — B-780 | Estático (`src/lib/apoyoDelSitio.ts`; el perfil sale de `src/lib/enlaces.ts`) |
| `/guia` | El índice de los cuatro directorios (eran tres hasta B-960). **No estaba en este diseño** — B-835, decisión del dueño del 2026-09-08. Las filas salen de `DIRECTORIOS` (`src/lib/directorios.ts`); una sin página diría «en camino» y no linkearía, pero **las cuatro existen: tres desde el 2026-09-11 y la de bibliotecas desde B-960**. Se llega por la pestaña «Espacios» (D-1274: el nombre visible cambió, la URL no; las filas van en tres grupos, `GRUPOS_DE_ESPACIOS`) y, desde B-900, también por una fila del pie | Build Está en el sitemap desde el día uno, con sus filas todavía en camino: una fila que no linkea no promete un camino que no existe; `/proponer`, en cambio, estuvo afuera hasta que pudo recibir (B-896). Ver D-990. |
| `/leer-cerca` | El mapa «Leer cerca» (B-2232): librerías, bibliotecas, lugares, emprendimientos con local y actividades presenciales próximas, por tipo y por zona. Leaflet y OpenStreetMap solo en esta ruta; la lista sale en el HTML. Detalle en `04-funcionalidades.md` | Build + island. En el sitemap y en la barra |
| `/guia/librerias` | El directorio de librerías: todas las fichas publicadas en el HTML, más una island que filtra por **dónde queda** —la cascada provincia → barrio o ciudad, desde B-970— y por texto. **No estaba en este diseño** — B-901 | Build. La island baja `/librerias.json` |
| `/guia/librerias/{slug}` | Las cuatro fichas de la Guía comparten el esqueleto `src/components/sitio/FichaDeGuia.astro` —migas, portada, galería, contactos y JSON-LD— y cada página le pasa sus campos (M-10). La ficha de una librería: dirección, provincia y barrio o ciudad (B-967), los cuatro contactos, la galería completa y el `BookStore`. **Cero JavaScript**, como el detalle — B-901 | Build (`caminosDeDirectorio('librerias')`) |
| `/guia/librerias/sumar` | **El formulario público**: cualquiera suma una librería sin tener cuenta. Es una de las cinco páginas del sitio que **escriben** en Firestore desde el navegador, y la ficha entra en `pendiente` — nada se publica sin que un admin lo mire. La ficha que llega de afuera **nace sin fotos** (D-700) — B-831 | Build + island (`SumarLibreria`, `client:load`) |
| `/librerias.json` | El índice del directorio, aparte del `events.json` para no cobrarle su peso a quien solo usa la agenda (B-901) | Build (ver [§3](#3-los-datos)) |
| `/guia/suscripciones` | El directorio de suscripciones literarias: todas las fichas publicadas en el HTML, más una island con los cuatro filtros del § 5 del PRD 3. **No estaba en este diseño** — B-832 | Build. La island baja `/suscripciones.json` |
| `/guia/suscripciones/{slug}` | La ficha: qué incluye, qué manda, extras, alcance, **el precio con su fecha de carga al lado** y la acción que nombra a quién le estás comprando. **Cero JavaScript** — B-832 | Build (`caminosDeDirectorio('suscripciones')`) |
| `/guia/suscripciones/sumar` | El formulario público de la sección. Lo propio: carga un **precio**, y su fecha la pone el servidor —quien carga no elige qué fecha se publica al lado del número (DEC-12)— B-832 | Build + island (`SumarSuscripcion`, `client:load`) |
| `/suscripciones.json` | El índice del directorio, aparte del `events.json` por lo mismo que el de librerías (B-832) | Build (ver [§3](#3-los-datos)) |
| `/guia/lugares` | El directorio de lugares para eventos: todas las fichas publicadas en el HTML, más una island con los cinco filtros del § 7 del PRD 4 —capacidad en rangos, costo en tres clases, **dónde queda** (la cascada provincia → barrio o ciudad, desde B-970), qué incluye y tipo—. Con esto la Guía queda completa: ninguna fila dice ya «en camino». **No estaba en este diseño** — B-833 | Build. La island baja `/lugares.json` |
| `/guia/lugares/{slug}` | La ficha: para cuántas personas, qué incluye, la condición con sus notas, el precio con su fecha al lado y los cuatro contactos. **La dirección sale solo si `direccionPublica`** (§ 6 del PRD 4): para una casa sale el barrio y una frase que dice que la dirección se pide escribiendo. **Cero JavaScript** — B-833 | Build (`caminosDeDirectorio('lugares')`) |
| `/guia/lugares/sumar` | El formulario público de la sección, y **la única página del sitio donde alguien puede tipear el domicilio de una casa**. Arranca con `direccionPublica` apagado y no ofrece la casilla; la regla lo exige (§ 6 del PRD 4) — B-915 | Build + island (`SumarLugar`, `client:load`) |
| `/lugares.json` | El índice del directorio, aparte del `events.json` por lo mismo que los otros dos (B-833) | Build (ver [§3](#3-los-datos)) |
| `/guia/bibliotecas` | El directorio de bibliotecas: todas las fichas publicadas en el HTML, más una island con la cascada de lugar, el tipo de biblioteca y un toggle de «hay que asociarse». **Es la cuarta y última sección de la Guía** — B-960 | Build. La island baja `/bibliotecas.json` |
| `/guia/bibliotecas/{slug}` | La ficha: los **dos** horarios —mostrador y sala de lectura—, el catálogo online, si hay que asociarse y cuánto sale (con su fecha de carga al lado), los cuatro contactos, la galería completa y el `Library`. **Cero JavaScript** — B-960 | Build (`caminosDeDirectorio('bibliotecas')`) |
| `/guia/bibliotecas/sumar` | El formulario público de la sección, y **la quinta página del sitio que escribe** en Firestore desde el navegador. Lo propio: el costo de asociarse, cuya fecha la pone el servidor — quien carga no elige qué fecha se publica al lado del monto (DEC-12) — B-960 | Build + island (`SumarBiblioteca`, `client:load`) |
| `/bibliotecas.json` | El índice del directorio, aparte del `events.json` por lo mismo que los otros tres (B-960) | Build (ver [§3](#3-los-datos)) |
| `/efemerides` | **Las efemérides**, agrupadas por mes y ordenadas por día, cada una con su ancla (`#dia-09-25`). **No estaba en este diseño** — B-959, decisión del dueño del 2026-09-25. Sin island: no hay nada que filtrar. **Vacía va con `noindex` y fuera del sitemap** (el criterio de los hubs vacíos) | Build (`efemeridesDelSitio`) |
| `/efemerides/{slug}` | La página de una efeméride: el título, «26 de agosto de 1914», el dato, la fuente con su link si tiene, y las otras del mismo mes. **Cero JavaScript**, con `BreadcrumbList` — B-959 | Build (`caminosDeEfemeride`) |
| `/efemerides.json` | **Todas** las efemérides publicadas, con lo mínimo para el renglón de la home (slug, título, día, mes, año). El navegador elige la de hoy: el build no sabe qué día va a ser (B-959, D-1173) | Build |
| `/events.json` | El índice que la island filtra en memoria (§2.5). **Desde D-1276, solo lo que termina desde el mes pasado** | Build (ver [§3](#3-los-datos)) |
| `/pasadas.json` | La otra mitad del índice: lo que terminó antes del mes pasado, con la misma forma. Lo leen `/pasadas`, los favoritos y la frescura; la home no (D-1276) | Build |
| `/sitemap.xml` · `/robots.txt` | Para el buscador | Build (B-109) |
| `/404.html` | La dirección que no existe: buscador, la tira de hubs y el enlace al archivo. **Cero JavaScript.** Firebase la sirve como cuerpo de cualquier ruta que no encuentre (B-310). Desde B-900 la tira termina con las secciones de la Guía **que tienen fichas publicadas** | Build. La tira sale de `exploracionDeLaHome` más `grupoDeLaGuia` (con los conteos de `fichasPorDirectorio`, en `src/lib/contenidoDeLaGuia.ts`); las frases, de `src/lib/noEncontrado.ts` |

Sin cambios: `/admin` y `/admin/**` (panel, `noindex`), `/version.json`.

> ✅ **`/404` construida el 2026-09-03 — B-310.** Era la única fila tachada de esta
> tabla. Astro emite la página como `dist/404.html` en la raíz —su caso especial
> para 404 y 500, incluso con `build.format` en `directory`— que es exactamente
> el nombre que Firebase Hosting busca, así que no hizo falta ninguna `rewrite`.
> **Y eso vuelve al nombre del archivo el cableado entero:** renombrarlo apaga la
> página sin romper el build ni ningún test de contenido, así que
> `tests/no-encontrado.test.ts` lo verifica sobre `dist/`.
>
> Con esto el conteo de arriba pasó de **doce a trece**. Es el único patrón de la
> tabla que va con `noindex` y fuera del `sitemap.xml` (§5.1), y las dos mitades
> de esa señal están atadas: la excepción de `tests/sitemap.test.ts` lleva su
> motivo escrito, que es lo que ese test exige para dejar nacer una página fuera
> del sitemap.

> ✅ **`/anunciar` construida el 2026-09-04 — B-770, con D-450.** Es la primera
> página del sitio que **no le habla a quien busca una actividad**: le habla a
> quien tiene un café, una librería o un espacio cultural y podría pagar por estar
> acá. Con esto el conteo de arriba pasó de **trece a catorce**.
>
> Cuatro cosas quedaron decididas y conviene tenerlas juntas:
>
> - **Se indexa, y no lleva `noindex`.** Quiere ser encontrada, y por *otra*
>   búsqueda que las actividades: quien tiene un local no teclea «taller de
>   escritura en Villa Crespo». Está en `RUTAS_FIJAS`, como `/contacto`.
> - **La entrada es el pie, no el encabezado.** La barra de arriba es para quien
>   vino por una actividad, que es casi todo el mundo; una sexta pestaña le cobra
>   el ancho de la fila a esa mayoría para hablarle a un visitante por mes. Es el
>   mismo criterio con el que `/pasadas` está solo en el pie (§2.1).
> - **La acción es un `mailto:`, y no hay planes ni precios.** El sitio es
>   estático y no hay backend que reciba un formulario, pero eso es la mitad
>   menos importante: una tabla de «Básico / Pro / Premium» en el sitio le saca
>   la negociación de las manos a quien tiene que negociar, y habría que inventar
>   los tres nombres y los tres números. Fue instrucción explícita del dueño.
> - **No afirma un número de audiencia, porque todavía no hay uno.** La medición
>   arrancó el 2026-09-03 (B-372, B-373), así que cualquier «X visitas al mes»
>   sería inventado. La página lo **dice** en su letra chica en vez de callarlo, y
>   `tests/comercial-del-sitio.test.ts` barre el texto buscando cifras de
>   audiencia y palabras de volumen: la próxima versión no las puede meter sin
>   ponerse en rojo. Cuando **B-374** acumule datos reales, esta sección se puede
>   volver a mirar con cifras y ese chequeo se revisa con los números en la mano.
>
> **Y lo que esta página NO es: el inventario publicitario.** Ofrecer espacio y
> *servir* un anuncio son dos cosas distintas, y la segunda es **B-377** —una
> salida pública nueva, con sus propias decisiones de privacidad y de peso, y con
> la preferencia ya anotada en el §10 de
> [`16-analitica-del-sitio.md`](16-analitica-del-sitio.md): vendida por nosotros y
> **servida** por nosotros, sin una red de anuncios en el medio—. `/anunciar` es
> la puerta de entrada de esa conversación y no cambia nada del sitio: hoy no hay
> un solo anuncio en ninguna página. (Lo que la página **no** puede decir es «ni
> un script de un tercero», que es lo que decía y lo que el `auditor-privacidad`
> frenó: las tipografías y `gtag.js` son terceros, y el banner de la misma página
> lo dice.)
> ✅ **`/apoyar` construida el 2026-09-04 — B-780.** Es la segunda fila que este
> diseño no tenía (la primera fue `/cartelera`), y con ella el conteo de arriba
> pasa de **trece a catorce**. Es estática y escrita a mano como `/suscribirse`,
> `/ayuda` y `/contacto`: no depende de los datos, así que no puede quedar vacía.
> Entra al `sitemap.xml` y **sin `noindex`**; el motivo, y el de por qué no está
> en el encabezado, están en su bullet del [§4.5](#45-pasadas-suscribirse-ayuda--contacto-404-anunciar).

### 2.1 Por qué cada hub es una URL y no un filtro

La regla que se aplicó: **una sección merece URL propia si alguien la teclea en
Google como frase y si el contenido resultante es distinto, no un subconjunto
arbitrario.**

- **`/tipo/{slug}`** — `taller de escritura`, `club de lectura` son *la* consulta
  del dominio, no un refinamiento de otra. Además `tipo` es taxonomía
  autogestionada (§4): los hubs se generan recorriendo `/opciones/tipo`, así que
  un tipo nuevo trae su hub solo, sin tocar código. El slug de la URL es el slug
  de la taxonomía (`/tipo/club-lectura`), no el label: el label se puede
  renombrar (§4.1) y una URL no (trampa 10).
- **`/barrio/{slug}`** — es la long tail que más importa: `taller de escritura
  villa crespo` es una consulta con intención altísima y competencia baja. Un
  filtro no puede ganarla porque no tiene título, ni `h1`, ni URL.
- **`/online`** — `club de lectura online` es la consulta que trae gente de todo
  el país, no solo de una ciudad. Es el hub con más alcance posible.
- **`/gratis`** — "qué hay gratis" es una intención propia y estable. Junta
  `gratis` y `a-la-gorra` a propósito: en el circuito literario "a la gorra" es
  la mitad de los casos (§4.1) y para quien busca cae del mismo lado. El texto
  de la página aclara la diferencia.
- **`/agenda/{aaaa-mm}`** — con reserva. Ver [2.2](#22-la-regla-de-las-tres).
- **`/pasadas`** — no es para el buscador: es para que **ninguna página de
  detalle quede huérfana**. Una actividad que pasó sale del listado y de los
  hubs; si nada la enlaza, su única entrada es el sitemap, y una página sin links
  internos vale casi nada. `/pasadas` le da un link permanente a cada una.

### 2.2 La regla de las tres

`/agenda/2026-09` es la más floja de las secciones: su contenido es un
subconjunto del de la home y su consulta (`agenda literaria septiembre`) es de
volumen bajo. Se incluye igual porque "qué hay este mes" es una forma real de
mirar la agenda, pero **acotada**:

- Solo se genera el mes en curso y los siguientes, nunca meses pasados.
- Solo si el mes tiene **3 o más** actividades. Con menos, la página sería un
  casi-duplicado de la home y no aporta: el link va a la home con el filtro de
  mes preaplicado (`/?mes=2026-09`).
- No va en la navegación. Se llega desde una tira "Próximos meses" al pie de la
  home y desde el detalle ("más en septiembre").
- Cuando el mes termina, el mes siguiente ya no lo genera. **La URL vieja no se
  rompe:** el build emite la página del mes pasado una última vez con un aviso
  "este mes ya pasó" y link a `/pasadas`, y sale del sitemap. Nunca un 404 sobre
  una URL que estuvo indexada.

> ⚠️ **Construida el 2026-09-01 (B-113), con cuatro desvíos — ver D-155 en
> [`06-decisiones.md`](06-decisiones.md).** Las cuatro condiciones de arriba se
> cumplen tal cual. Lo que cambió es cómo se bajan tres cosas que este documento
> da por construidas y todavía no lo están: el aviso del mes vencido manda a `/` y
> no a `/pasadas` (no existe — B-109, y queda anotado como **B-281**), «sale del
> sitemap» se implementó como `noindex` porque sitemap tampoco hay, y la tira de
> la home incluye el **mes en curso** además de los siguientes, para que su página
> no quede sin ningún link interno. El cuarto desvío es del §7.5 y está abajo.
>
> **Dos de esos tres se cerraron el 2026-09-02 con B-109:** el aviso del mes
> vencido manda a `/pasadas`, que ya existe (era **B-281**), y «sale del sitemap»
> es literal — el sitemap sale de `mesesEnlazables`, que deja afuera las vencidas.
> El `noindex` **se queda**: no era el sustituto, es la otra mitad. El sitemap dice
> qué se ofrece y el `noindex` dice qué no se indexa si alguien llega igual, y a
> una página vencida se llega con el link que ya tenía.

### 2.3 Lo que decidimos que **no** es URL

| Idea | Por qué queda como filtro y no como página |
|---|---|
| Modalidad presencial | No hay consulta "taller presencial": la intención presencial se expresa con el barrio o la ciudad, que ya tiene hub |
| Cada tipo de arancel (`/arancel/{slug}`) | `arancelado`, `beca-parcial`, `bono social` no son consultas. Solo "gratis" lo es |
| Tags / temas (`/tema/{slug}`) | Las etiquetas hoy están sin normalizar (**B-05**) y sin UI de administración (**B-06**): un typo se convertiría en una URL indexada para siempre. Depende de que eso se arregle primero |
| ~~Organizador (`/organiza/{slug}`)~~ | **Ya es URL desde B-2172 (roadmap 1.5)**: el organizador pasó a ser taxonomía con slug, así que «Casa Brandon» y «casa brandon » son una página. Se emite solo para las opciones aprobadas con alguna actividad publicada; ver `04-funcionalidades.md` § `/organiza/{slug}`. Lo que el slug no junta —dos nombres de la misma casa— lo resuelve B-2178 |
| Tallerista / autor | Igual que organizador, y además con datos personales de terceros: una página propia por persona es una decisión con más implicancias que un filtro |
| Ciudad | Hoy `sede.ciudad` es texto libre (no es taxonomía). Cuando lo sea, `/ciudad/{slug}` es el hub más valioso después de barrio |
| Búsqueda (`/buscar?q=`) | Un sitio estático no puede responder una consulta arbitraria en el servidor, y las páginas de resultados no se indexan de todas formas. La búsqueda vive en la home, en el cliente |

---

## 3. Los datos

Tres artefactos salen del build, con **un solo lector** de Firestore.

> ⚠️ **El `where('estado','in',[…])` del diagrama no es lo que se implementó, y es
> a propósito — B-110, D-159.** Son **dos queries**, una con `== 'publicado'` y
> otra con `== 'cancelado'`, y sus resultados van a dos campos distintos. Un `in`
> convierte el estado en una lista, y a una lista alguien le agrega un elemento; con
> dos `==` no hay lista que crecer, y lo peor que puede hacer un error en la
> segunda es no generar ninguna página de cancelada. Hay además una tercera
> lectura, **condicional y solo para las canceladas**, contra
> `/actividades/{id}/versiones` — ver el §7.3.

```
                    ┌──────────────────────────────────┐
   build de Astro   │ adminDb()                        │
   (Admin SDK)      │  .collection('actividades')      │
                    │  .where('estado','in',           │
                    │    ['publicado','cancelado'])    │
                    │ + /opciones/{tipo,barrio,arancel, │
                    │             tags,plataforma}     │
                    └───────────────┬──────────────────┘
                                    │  toPublic(a, id)   ← §5.2, la frontera
                    ┌───────────────┼──────────────────┐
                    ▼               ▼                  ▼
            dist/actividad/    dist/index.html    dist/events.json
              {slug}/          + hubs + agenda    (índice de la island)
            (HTML completo)    (HTML completo)
```

### 3.1 La frontera de privacidad es `toPublic`, y el listado recorta todavía más

`toPublic.ts` decide **qué puede ser público** (§5). El build, además, decide
**qué necesita el listado**, que es menos. Son dos filtros en serie, no uno.

`events.json` no lleva `descripcion`, ni `sede.direccion`, ni `sede.geo`, ni
`sede.indicaciones`, ni `inscripcion.destino`, ni `material`, ni
`sesiones[].tema`, ni `sesiones[].lectura`, ni `tallerista.bio`. Nada de eso se
usa para filtrar ni para pintar una tarjeta, y todo vive en el HTML de la página
de detalle, que es donde hace falta.

Dos ventajas, en este orden:

1. **Menos superficie scrapeable.** Hoy la proyección publica
   `inscripcion.destino` (un mail o un WhatsApp) y el §5.1 ya advierte que queda
   expuesto a bots. Sacarlo del JSON no lo esconde —está en el HTML— pero deja
   de servirlo en bandeja, en lote y en un solo GET.
2. **Peso.** El campo caro es `descripcion`, y `searchText` ya lo contiene
   normalizado (§6). Mandar los dos es mandar la descripción dos veces.

Forma de una entrada de `events.json` (ilustrativo):

```json
{
  "id": "abc123",
  "slug": "taller-de-cronica-en-boedo",
  "titulo": "Taller de crónica",
  "tipo": "taller",
  "resumen": "Ocho encuentros para escribir una crónica de barrio…",
  "imagenUrl": "https://…/flyer.jpg",
  "modalidad": "presencial",
  "modalidades": [{ "id": "mod_…", "modalidad": "presencial", "sede": { "…": "…" } }],
  "sede": { "nombre": "Casa Brandon", "barrio": "boedo", "ciudad": "CABA" },
  "arancel": { "tipo": "a-la-gorra" },
  "organizador": "Casa Brandon",
  "tallerista": "Ana Ruiz",
  "tags": ["cronica", "no-ficcion"],
  "destacado": false,
  "esCiclo": true,
  "estado": "publicado",
  "sesiones": [
    { "inicio": "2026-09-03T22:00:00.000Z", "fin": "2026-09-04T00:00:00.000Z", "cancelada": false }
  ],
  "inscripcion": { "requiere": true, "cupo": 12, "cierraEn": "2026-09-01T02:59:00.000Z" },
  "searchText": "taller de cronica ocho encuentros … casa brandon boedo ana ruiz"
}
```

Notas que importan:

- **`resumen`** son los primeros ~160 caracteres de `descripcion`, cortados en
  límite de palabra. Se calcula en el build; no es un campo nuevo del modelo.
  Sirve para la tarjeta y como `meta description` de la página de detalle.
- **`organizador` y `tallerista` son strings** en el JSON (solo el nombre): el
  Instagram y la bio son de la página de detalle. **Y `tallerista` es `null`
  cuando no hay nombre, nunca `""`** (**B-861**): «hay tallerista» es que tenga
  nombre, y eso se decide una sola vez en `toPublic` —de donde el índice lo
  hereda— porque es el mismo predicado que ya usan `formADocumento`,
  `diceQuienLaDa` y el view-model del detalle (B-854). La cáscara
  `{ nombre: '', … }` la produce un documento anterior a esa regla o una edición
  fuera del panel, y antes publicaba la bio de alguien sin nombre.
- **`imagenUrl` en el índice es un derivado, no el campo del modelo** (B-223). El
  modelo no tiene un campo único de imagen desde **D-125**: tiene
  `imagenes: Imagen[]` con un flag `portada`. El índice lleva **una** URL porque
  el listado necesita una sola imagen, y la saca de la portada
  —`imagenUrlDe`, `src/lib/eventsJson.ts`— conservando el nombre que este
  documento le había puesto. O sea que el nombre del campo del JSON es correcto y
  el del modelo ya no existe: donde este documento dice «imagen de la actividad»,
  leer «la portada de su galería».

  **Y desde B-860 la portada se elige con las mismas dos funciones que usa la
  página de detalle**, en el mismo orden: `imagenesPublicables` primero
  —descarta las filas cuya URL no pasa `urlSegura`— y `portadaDe` después, así
  que una portada rota con una foto sana al lado no deja al índice sin imagen. Lo
  que se publica es el valor **saneado**, o sea el mismo string que el detalle
  emite para esa imagen. La línea era `portadaDe(a.imagenes)?.url ?? null` —ni el
  filtro ni el saneador—, y con el `imagenUrl` legacy de D-125 el archivo llegaba
  a publicar `imagenUrl: "javascript:alert(1)"`. **No tenía lector cuando se
  arregló** (el listado no pinta imágenes desde D-146 y el `og:image` sale de
  `detalle.imagenes[0]`), y ése era justamente el riesgo: el próximo consumidor
  lo iba a leer creyendo que estaba filtrado.
- **`cierraEn` en vez de `abierta`.** Ver [§11.2](#112-cambios-a-topublicts): el
  booleano `abierta` que hoy calcula `toPublic` se congela en el momento del
  build y miente hasta el rebuild siguiente.
- **`modalidad` es el derivado y `modalidades` es la lista** (B-224, D-130). El
  índice del listado puede quedarse con el derivado —el chip del filtro es uno
  solo— pero la **página de detalle necesita la lista**: es donde se dice «los
  martes presencial en la librería, los jueves por Meet». Las **fechas** de cada
  fila hoy no salen de `toPublic` (decisión pendiente del dueño en B-224), así que
  cuando se decida hay que revisar si el detalle las quiere.
- **`sesiones` viene ordenado por `inicio`.** El array del documento no garantiza
  orden (el formulario permite agregar filas en cualquier orden); ordenarlo es
  del build, una vez, y no de cada consumidor.
- **Las opciones viajan en el mismo archivo** (§4.4), con `slug` y `label`, para
  que los chips de filtro no tengan nada cableado. Y con `tono` cuando alguien le
  eligió color a esa categoría (**D-150**): el caso normal es que no esté, porque el
  color se deriva del slug con la misma función en el build y en el cliente.

```json
{
  "generadoEn": "2026-08-21T18:04:00.000Z",
  "version": "1.0.1+a1b2c3d",
  "opciones": {
    "tipo": [{ "slug": "taller", "label": "Taller" }],
    "barrio": [],
    "arancel": [],
    "tags": []
  },
  "actividades": []
}
```

`version` es la misma que estampa `scripts/version.mjs`, para poder mirar un
`events.json` en producción y saber de qué build salió.

### 3.2 Un build sin credenciales no puede publicar un sitio vacío

`hayCredenciales()` ya existe en `firebase-admin.ts`. La regla, que no cambió:

- **En CI (`process.env.CI`), sin credenciales el build falla.** Un deploy con
  cero actividades borra el sitio entero de Google, y se recupera en semanas.
- **En local, sin credenciales el build sigue** con lista vacía y un aviso en
  consola, para poder trabajar el CSS sin emuladores.

**Quién implementa cada mitad** (B-189, D-123, cerrado el 2026-08-26):

- Las dos cláusulas de arriba las decide **el lector de Firestore** —el que arme
  el `events.json`—, porque "seguir con lista vacía" es una respuesta que solo
  puede dar él: es su valor de retorno. Va a ser cuatro líneas al principio de
  esa función:

  ```ts
  if (!hayCredenciales()) {
    if (process.env.CI) throw new Error('build sin credenciales en CI');
    console.warn('build sin credenciales: 0 actividades');
    return [];
  }
  ```

- Y detrás hay una **red que ya está puesta**: `adminApp()` tira si no hay
  credenciales, así que un consumidor que se olvide del chequeo de arriba —el
  patrón que dejó esta guarda apagada un mes— se encuentra un error claro en vez
  de leer cero documentos en silencio. Es la puerta única a Firestore en build
  time (§5.4), así que no se puede esquivar por olvido.
  `tests/build-credenciales.test.ts` fija las dos cosas: que la puerta tire, y
  que nada más en `src/` importe el Admin SDK por su cuenta.

> ⚠️ **Desde D-210 el build hace una segunda lectura externa, y su modo de falla
> es el opuesto al de esta sección.** `miniaturasConocidas()`
> (`src/lib/contenidoDelSitio.ts`) lista `miniaturas/` en Storage —una sola vez
> por build, con `adminBucket()`— para saber qué miniaturas existen de verdad
> antes de ponerlas en un `srcset`. **Esa lectura nunca tira.** Sin credenciales,
> sin permiso de listado o con Storage caído se degrada a «ninguna confirmada»,
> avisa por `console.warn` y el sitio sale con los originales: es exactamente el
> sitio que había antes de B-320, más pesado y **entero**. La asimetría es
> deliberada y está argumentada en D-210: un sitio sin actividades es un
> incidente, un sitio sin `srcset` es una optimización que no se aplicó. Lo que
> **no** puede pasar es que un build sin ese permiso se quede sin portadas, y eso
> lo fija un test.
>
> El permiso ya lo tiene `deploy-ci@` (`roles/firebase.developAdmin` incluye
> `storage.objects.list`), así que no hay ningún paso de operación previo — ver
> D-210 § «El permiso ya está».

### 3.3 Estados y qué se genera con cada uno

| `estado` | ¿Entra a `events.json`? | ¿Tiene página de detalle? | ¿En el sitemap? |
|---|---|---|---|
| `publicado`, con sesiones futuras | sí | sí | sí |
| `publicado`, todo pasado | sí, marcado como pasada | sí | sí, hasta 90 días después de la última sesión |
| `cancelado`, **que estuvo publicada** | no | sí, marcada CANCELADA | sí, 30 días; después se saca |
| `cancelado`, que nunca se publicó | no | **no** | no |
| `borrador`, `pendiente` | no | no | no |

Que una actividad cancelada conserve su página es deliberado y es la decisión
menos obvia del documento: ver [§7.3](#73-una-actividad-cancelada).

---

## 4. Pantalla por pantalla

Lenguaje visual: el que ya existe en
[`global.css`](../src/styles/global.css) — papel (`--color-papel`), tinta
(`--color-tinta`), un solo acento (`--color-acento`), Lora para títulos, Inter
para el resto. Sin rediseño de marca, sin sombras, sin gradientes. Los bordes
son líneas de 1px en `--color-borde`. Las fechas y los datos duros van en Inter;
los títulos y el nombre de la actividad, en Lora.

### 4.1 Home — `/`

> ✅ **El renglón de la efeméride del día — B-959 (2026-09-25).** Entre el `<h1>` y
> el tríptico va, cuando hay una, **una línea**: «Efeméride del día · Un 26 de
> agosto de 1914: Nace Julio Cortázar», con el título enlazado a su página y un
> «N más hoy» si hay varias. **Lo pinta el navegador** —`EfemerideDeHoy.astro`, un
> `<script>` chico y no una island— porque el contenido cambia cada día sin que
> nadie edite nada, y elegirlo en el build sería un rebuild diario para siempre
> (D-1173). Sale del build **oculto**: sin JavaScript, si el fetch de
> `/efemerides.json` falla o si hoy no hay ninguna, no se ve nada. El día se decide
> en Buenos Aires (`claveDeDia`), no en el reloj del teléfono. Google no ve el
> enlace, y no hace falta: el camino indexable es la fila «Efemérides» del pie y
> el sitemap.

> ⚠️ **Al diagrama de abajo le falta la primera sección de la página — ver D-320
> y D-470 en [`06-decisiones.md`](06-decisiones.md).** Desde **B-600** (2026-09-03), arriba
> del buscador y **a todo el ancho**, va el **tríptico de programación
> inmediata**: una banda de sección en la capa tonal con el rótulo «¿Qué hay
> ahora?» a la izquierda y el sello de actualización a la derecha, y debajo tres
> columnas separadas por reglas.
>
> ```
> ├───────────────────────────────────────────────────────────┤
> │ ¿QUÉ HAY AHORA?                    ACTUALIZADO: VIE 3 SEP │  ← banda tonal, label-caps
> ├──────────────────┬──────────────────┬─────────────────────┤
> │ Hoy    VIE 3 SEP │ Este finde       │ Esta semana         │  ← rótulo + los días
> │                  │ SÁB 4 A DOM 5 SEP│ LUN 7 A JUE 10 SEP  │    que abarca
> │ 19:00            │ 11:00  sáb 4     │ 18:00  lun 7        │
> │ Taller de crónica│ Club de lectura  │ Lectura en voz alta │
> │ Casa Brandon ·   │ Online por Meet  │ Bar Lorca · Almagro │
> │ Boedo, CABA      │ CLUB · Gratis    │ ENCUENTRO · Gorra   │
> │ TALLER · Gorra   │                  │                     │
> │ ──────────────── │ ──────────────── │ ─────────────────── │
> │ 21:00            │ 18:00  dom 5     │ 20:00  mié 9        │
> │ …                │ …                │ …                   │
> │ ──────────────── │ ──────────────── │ ─────────────────── │
> │ +3 MÁS HOY       │ +2 MÁS ESE FINDE │ +5 MÁS ESTA SEMANA  │  ← enlace al listado
> └──────────────────┴──────────────────┴─────────────────────┘    con ?cuando= puesto
> ```
>
> ⚠️ **El diagrama es el de B-791 (2026-09-07) y el texto de abajo es el de
> B-600.** Cambiaron tres cosas y las decide **D-470**: los rótulos (eran «Hoy ·
> Mañana · Este finde»), el tope (era de cuatro filas, ordenadas por hora; ahora
> son **dos sorteadas** con una semilla derivada de los días de la ventana, para
> que el build y la island pinten lo mismo) y el pie (era texto, ahora es un
> **enlace** al listado de la misma página filtrado por esos días — el día sigue
> sin ser una URL del sitio). Lo que **no** cambió: las tres ventanas siguen siendo
> **disjuntas** y cada panel sigue escribiendo los días que abarca, que es lo que
> ahora impide que «Esta semana» —que son cuatro días, no siete— mienta.
>
> Lo que decide:
>
> - **Es centrado en el encuentro, no en la actividad.** El listado de abajo
>   ordena por próxima fecha de la **actividad** (§2.2 del `CLAUDE.md`: un club de
>   ocho encuentros es una tarjeta), así que un ciclo que arrancó en agosto aparece
>   arriba con su próximo encuentro del 20 y hay que abrir tarjetas para saber qué
>   pasa hoy. Esto lo contesta de un vistazo y **sin ningún dato nuevo**: sale del
>   eje plano de encuentros que **B-99** metió en el `events.json` (`{slug,
>   sesionId, inicio}`), cruzado contra las actividades del mismo índice.
> - **Las tres ventanas.** «Hoy» es lo que **queda** de hoy —se filtra `inicio >=
>   ahora`; el eje de B-99 no lleva el fin, a diferencia de `proximaVentana` del
>   listado, así que una actividad que empezó hace diez minutos desaparece del
>   panel y sigue en la lista—. «Mañana» es el día siguiente entero. El tercero es
>   el sábado y domingo de la semana en curso **menos los días que ya contaron los
>   dos primeros**; cuando la resta lo deja sin días salta al finde siguiente y el
>   rótulo pasa a «El finde que viene». **La resta y el rótulo son D-320.**
>   (Con B-791 el segundo panel es el finde —restando solo hoy— y el tercero «Esta
>   semana», restando los otros dos. La resta sigue; lo que cambió es de qué panel
>   es. Ver D-470.)
> - **No responde a los filtros.** Contesta una pregunta fija. Un panel que dice
>   «Hoy» y esconde media programación porque quedó puesto un chip de barrio miente
>   con el rótulo puesto, y con dos filtros combinados quedaría vacío justo cuando
>   más orienta.
> - **Un solo markup, dos relojes** ([§6.3](#63-con-javascript-apagado--el-listado-híbrido)).
>   Lo pinta el build —SEO, sin un byte de JavaScript— y lo repinta la island con el
>   reloj de quien mira ([§6.4](#64-fechas-en-el-cliente)). Acá pesa más que en el
>   listado: **«Hoy» envejece de un día para el otro sin que cambie ningún dato**,
>   y el sitio se rehace solo cuando cambia un dato (§8 del `CLAUDE.md`). Es el
>   argumento de B-111 con `cierraEn`, un escalón más arriba.
> - **Cada panel imprime los días que abarca** («Hoy · vie 3 sep»). No es
>   decoración: es lo que impide que un rótulo armado por el build mienta cuando la
>   página se mira dos días después, y lo único que queda en pie con JavaScript
>   apagado.
> - **Tope de cuatro filas**, y lo que sobra se dice en palabras y **sin enlace**
>   (D-320: el día no es una URL de este sitio, [§2.3](#23-lo-que-decidimos-que-no-es-url)).
> - ~~**Un panel vacío se dibuja** y dice que no hay nada: «el sábado está libre» es
>   información, y sacarlo dejaría un tríptico de dos columnas que se lee como si el
>   dato faltara.~~ **Al revés desde el 2026-09-03: un panel vacío no se dibuja**, y
>   lo decidió el dueño mirando el sitio publicado — un panel que dice que no hay
>   nada ocupa un tercio de la banda para no decir nada, arriba del listado, que es
>   el lugar más caro de la home. La sección sale entonces con **uno, dos o tres**
>   paneles y la grilla se adapta (`CLASES_DEL_TRIPTICO`, un mapa de literales
>   porque Tailwind no genera una clase compuesta en runtime). **La sección entera
>   no se dibuja** cuando no queda ninguno, que es la misma regla una vez más. El
>   desvío está escrito en **D-320**.
> - **El sello** («Actualizado: vie 3 sep», del `generadoEn` del índice) dice de
>   qué día es la página que se está mirando, que es lo que impide que «Hoy»
>   prometa ser el estado del mundo. Un `generadoEn` ilegible deja el sello vacío,
>   no tira abajo la home. **Decía la hora y el minuto hasta B-792**: con el
>   debounce de cinco minutos del rebuild, eso publicaba cuándo fue la última
>   escritura del panel, que es la cantidad que D-138 decidió no publicar. La
>   latencia que la hora explicaba está contestada en `/ayuda`.
>
> El cálculo vive en `src/lib/ahoraPublico.ts` (puro), el markup en
> `src/components/publico/PanelesDeAhora.tsx` (presentacional: no formatea una
> fecha, no decide una frase y no lee ninguna `EntradaDeIndice`). El bloque del
> build va **adentro** del ancla `#listado` y la island lo saca del DOM cuando
> tiene el índice. En el barrido de centinelas entra como **séptimo productor de
> la salida 1** —no es una URL nueva, es una sección del HTML de la home— con su
> propia lista de permitidos y su control negativo.
>
> El diagrama de abajo queda como estaba escrito, para que el desvío se lea contra
> su original.

Orden de prioridad visual, de arriba abajo:

```
┌──────────────────────────────────────────────────────────┐
│ Agenda literaria            Talleres · Clubes · Online · │  ← cabecera fina,
│                             Gratis · Calendario          │    no fija
├──────────────────────────────────────────────────────────┤
│  Talleres, clubes de lectura y encuentros en Argentina   │  ← h1 en Lora, 2 líneas
│  38 actividades con fecha próxima                        │  ← el número, del build
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │ 🔍 Buscar por título, barrio, tallerista…          │  │  ← input, foco NO automático
│  └────────────────────────────────────────────────────┘  │
│  [Próximas ▾] [Todos los tipos ▾] [Cualquier lugar ▾]    │  ← 3 filtros primarios
│  Más filtros ▾                                           │
├──────────────────────────────────────────────────────────┤
│  DESTACADAS  (solo si hay; máximo 3, en una tira)        │
├──────────────────────────────────────────────────────────┤
│  SEPTIEMBRE                                              │  ← separador de mes,
│  ┌───────┬────────────────────────────────────────────┐  │    en versalitas
│  │ imagen│ mié 3 · 19:00           TALLER · A la gorra│  │
│  │  o    │ Taller de crónica                          │  │  ← título en Lora
│  │ nada  │ Casa Brandon · Boedo, CABA                 │  │
│  │       │ Ciclo de 8 encuentros · hasta el 22 de oct │  │
│  └───────┴────────────────────────────────────────────┘  │
│  … (todas las actividades vigentes, sin paginar)         │
├──────────────────────────────────────────────────────────┤
│  EXPLORÁ POR                                             │  ← links reales a los hubs:
│  Talleres · Clubes de lectura · Encuentros · …           │    navegación sin JS y
│  Boedo · Villa Crespo · Almagro · …                      │    linkeo interno para SEO
│  Online · Gratis · Septiembre · Octubre                  │
├──────────────────────────────────────────────────────────┤
│  ¿Organizás algo? · Suscribite al calendario · Acerca     │
└──────────────────────────────────────────────────────────┘
```

Decisiones de esta pantalla:

- **La lista se renderiza completa en el HTML del build**, sin paginar y sin
  "ver más". Con cientos de actividades el documento pesa poco y es lo mejor
  posible para el buscador y para JavaScript apagado. Si algún día son miles, el
  corte es por tiempo (los próximos 6 meses en la home, el resto en las páginas
  de mes), nunca un "cargar más" que esconda contenido del indexador.
- **Agrupado por mes**, con un separador. Una lista plana de 38 fechas no se
  lee; el mes da estructura sin costar un control.
- **El buscador no roba el foco al cargar.** En móvil abriría el teclado y
  taparía la lista.
- **`destacado` no reordena la lista.** Va en una tira aparte arriba, de a 3.
  Meter destacadas dentro del listado cronológico rompe lo único que el listado
  promete: orden por fecha. La actividad destacada aparece **dos veces** (en la
  tira y en su mes), y está bien: son dos lecturas distintas.
- **"Explorá por" no es decorativo.** Es la navegación sin JavaScript, y es el
  linkeo interno que hace que los hubs existan para Google.

### 4.2 Tarjeta del listado

> ⚠️ **Y quedó viejo otra vez el mismo día — ver D-146.** La tarjeta ya no es una
> tarjeta: es una **fila** (`FilaDeActividad.tsx`) sobre una grilla de 12 columnas,
> **sin imagen en ningún caso** — ni foto real ni portada generada. Se retiraron
> `Tarjeta.tsx` y `PortadaDeTarjeta.tsx`. **El color derivado por tipo volvió el
> 2026-09-01 con D-150**, pero no ahí: hoy lo pinta `estiloDeTipo`/`colorDeTipo`
> (`src/lib/listadoPublico.ts`, `src/lib/identidad.ts`) por `style` en la cajita de
> la categoría, y es elegible desde Opciones.
> Lo que **sigue valiendo** es el contenido: el orden de los datos, la entrada
> entera como un solo link, el arancel con acento solo cuando no se paga, y nada
> de «quedan 3 lugares». Los dos avisos quedan apilados a propósito, para que cada
> desvío se lea contra el original que corrigió.

> ⚠️ **Este apartado quedó viejo el 2026-08-31 — ver D-142** en
> [`06-decisiones.md`](06-decisiones.md). La tarjeta es **vertical, con portada
> arriba**, dentro de una grilla de una, dos o tres columnas, y **cuando no hay
> imagen la portada se genera** en vez de no reservar la columna. Se deja escrito como
> estaba para que el desvío de D-142 se lea contra su original: lo que sigue vale
> —el orden de los datos, la tarjeta entera como link, el arancel con acento solo
> cuando no se paga, nada de «quedan 3 lugares»— salvo lo que dice de la imagen.

Es el componente que más se repite; lo que muestra está elegido, en este orden:

```
┌───────────┬──────────────────────────────────────────────┐
│           │ mié 24 sep · 19:00            TALLER · GRATIS│  ← fecha primero,
│  imagen   │ Taller de crónica de barrio                  │    después el qué
│  (16:9,   │ Casa Brandon · Boedo, CABA                   │
│  lazy)    │ Ciclo de 8 encuentros · empezó el 3 de sep   │  ← solo si es ciclo
│           │ Inscripción abierta · cupo 12                │  ← solo si aporta
└───────────┴──────────────────────────────────────────────┘
```

- **La fecha va arriba y en Inter**, no el título. Es el dato que decide.
- Toda la tarjeta es un link (`<a>` envolviendo el `<article>`), sin botones
  internos: en móvil un botón dentro de un link es un blanco ambiguo.
- **Sin imagen no hay hueco gris.** La tarjeta sin portada —o sea con
  `imagenes: []`, que es la forma que tiene «no hay imagen» desde **D-125**; el
  campo único `imagenUrl` ya no existe (**B-167**, **B-223**)— no reserva la
  columna: el texto ocupa todo el ancho y el título sube un escalón de tamaño.
  Es una tarjeta distinta, no una tarjeta rota. Ver
  [§7.6](#76-una-actividad-sin-imagen), y el desvío 5 de la caja de estado: hoy
  esa tarjeta **genera** una portada tipográfica (D-142).
- El badge de arancel solo se pinta con el acento cuando es `gratis` o
  `a-la-gorra`; el resto va en gris. Es el único color de la lista.
- Nada de "quedan 3 lugares": no sabemos cuántas inscripciones hay. `cupo` es el
  cupo total y se dice así.

### 4.3 Detalle — `/actividad/{slug}`

> ⚠️ **La portada del diagrama y las dos primeras viñetas de abajo se desviaron — ver
> D-144 y D-147 en [`06-decisiones.md`](06-decisiones.md).** Desde B-253 (2026-08-31)
> la portada va **arriba**, y no después de la ficha. El motivo original —un flyer
> vertical empuja la fecha fuera de la pantalla— **sigue siendo válido**; lo que
> cambió es cómo se resuelve.
>
> **Y la primera respuesta estuvo mal, corregida el 2026-09-01 (B-263, D-147):** se
> resolvió con relación de aspecto fija (`--aspect-portada`, 16/9) y `object-cover`,
> y como los flyers reales son verticales eso recortaba el **51 %** de la imagen —o
> sea el título y la fecha, que en un flyer están escritos adentro—. Lo que hacía
> falta era topear el **alto**, no fijar la proporción. Hoy la imagen se muestra
> entera, con su propia proporción y el alto acotado. El diagrama y las viñetas
> quedan como estaban, para que las dos decisiones se lean contra su original.
>
> **Y una tercera vuelta, el 2026-09-02 (B-296, D-168):** arriba va **una sola**
> imagen —la portada—, y las demás que la actividad tenga (hasta cuatro, DEC-7b)
> salen en una tira **al final** del contenido, entre «Cómo llegar» y «Organiza».
> Hasta ese día no salían a ninguna parte del sitio.
>
> **Y una corrección al `srcset` de esa portada (B-321, D-210).** La portada sale
> con dos candidatos —la miniatura de 480px y el original de 1600— y el `src`
> **siempre** en el original. La primera versión justificaba ese `src` diciendo
> que «un candidato de `srcset` que no existe degrada al `src`»: **es falso**. El
> candidato elegido *reemplaza* al `src`, así que un 404 rompe la imagen en vez
> de degradarla; el `src` es el respaldo para un navegador sin soporte de
> `srcset`, nada más. Hoy la miniatura entra al `srcset` solo si el build la
> **confirmó** contra Storage (`urlDeMiniaturaSiExiste`), y si no, el atributo
> sale ausente y la portada es el original. Vale igual para `/cartelera`.

> **Y una cuarta vuelta, el 2026-09-04 (B-720, D-430): la galería se recorre y se
> ve en pantalla completa.** Cada imagen —la portada y las de la tira— es un
> enlace a su archivo, y una island lo intercepta para abrirla en una capa que se
> recorre con las flechas. Es **la primera island de esta página**, así que el
> «cero islands» del párrafo de abajo dejó de ser cierto: el costo está medido en
> D-430 y anotado en el [§9](#9-rendimiento-y-cache). Lo pidió el dueño mirando
> el sitio publicado, y el caso que lo motiva es el flyer: es texto tipografiado
> adentro de un JPEG (D-147) y al tamaño que entra en la columna no se lee.

La pantalla más importante del sitio, y la que **casi no lleva JavaScript**: es
HTML y CSS, cero `events.json`, y **una** island —el visor de la galería
(B-720)— que no participa de la primera pantalla (`client:idle`) y que ni se
monta cuando la actividad no tiene imágenes.

~~Cero islands, cero `events.json`, cero hidratación.~~ **La mitad de las
islands se desvió en B-720** (D-430); la de `events.json` sigue en pie: esta
página no baja el índice.

```
┌──────────────────────────────────────────────────────────┐
│ ← Agenda literaria                                       │
├──────────────────────────────────────────────────────────┤
│ [ aviso de estado, solo si aplica: CANCELADA / YA PASÓ ] │  ← franja, no se puede
├──────────────────────────────────────────────────────────┤    perder de vista
│ TALLER                                                   │
│ Taller de crónica de barrio                              │  ← h1, Lora
│                                                          │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ 📅  miércoles 24 de septiembre, 19:00 a 21:00        │ │  ← "la ficha":
│ │ 📍  Casa Brandon · Aráoz 32, Boedo, CABA             │ │    los 4 datos que
│ │ 💰  A la gorra · incluye el material                 │ │    decidís mirando
│ │ 🎟  Inscripción abierta hasta el 22 de septiembre    │ │
│ └──────────────────────────────────────────────────────┘ │
│                                                          │
│ [  Escribir por WhatsApp  ]                              │  ← CTA único, verbo real
│                                                          │
│ (imagen, si hay — acá, no arriba)                        │
│                                                          │
│ Descripción larga, tal como la cargó el organizador,     │
│ respetando los saltos de línea.                          │
│                                                          │
│ LOS 8 ENCUENTROS                                         │  ← solo si esCiclo
│  1 · mié 3 sep 19:00 — La ciudad como texto      (pasó)  │
│  2 · mié 10 sep 19:00 — Escuchar                 (pasó)  │
│  3 · mié 17 sep 19:00 — Cancelado          ~~tachado~~   │
│  4 · mié 24 sep 19:00 — El personaje real     ← próximo  │
│  …                                                       │
│                                                          │
│ QUIÉN LO DA                                              │
│  Ana Ruiz — bio breve · @anaruiz                         │
│                                                          │
│ MATERIAL                                                 │  ← solo si material.tiene
│  · La guía de lectura (se manda al inscribirte)          │
│  · Crónica de Boedo → link  (los que son públicos)       │
│                                                          │
│ QUÉ SE LLEVAN                                            │  ← solo si incluye.length (B-830)
│  [MERIENDA] [MATERIAL DE LECTURA]                        │
│                                                          │
│ CÓMO LLEGAR                                              │  ← solo si presencial
│  Aráoz 32 · "timbre del fondo" · [ver en el mapa]        │
│                                                          │
│ ORGANIZA                                                 │
│  Casa Brandon · @casabrandon · casabrandon.com           │
├──────────────────────────────────────────────────────────┤
│ MÁS DE ESTO                                              │  ← la salida al resto
│  Otros talleres → /tipo/taller                           │    del sitio
│  Otras actividades en Boedo → /barrio/boedo              │
│  Toda la agenda → /                                      │
├──────────────────────────────────────────────────────────┤
│ [ Escribir por WhatsApp ]   (barra fija en móvil)        │
└──────────────────────────────────────────────────────────┘
```

Decisiones de esta pantalla:

- ~~**"La ficha" antes de todo lo lindo.** La imagen del flyer va después de la
  ficha y del botón.~~ **Desviado por D-144:** la portada va arriba. Sin imagen la
  ficha sigue siendo lo primero y no queda ningún hueco, que era la otra mitad del
  argumento.
- ~~**La imagen no es hero.**~~ **Desviado por D-144 y corregido por D-147**, y el
  motivo original es el que se conserva: un flyer vertical **sí** empujaría la fecha
  fuera de la pantalla si su alto lo decidiera el archivo. Lo que acota el alto es un
  tope (`max-h`), **no** una proporción fija: con `--aspect-portada` y `object-cover`
  el flyer se recortaba y perdía justamente los datos que trae escritos. Los
  `width`/`height` siguen puestos, y ahora también los tienen las imágenes externas
  (el panel las mide).
- **Las demás imágenes van al final, y no pegadas a la portada** (**B-296**,
  **D-168**). Grilla de dos columnas —tres cuando son tres—, cada una con su propia
  proporción y sin recortar, diferidas con `loading="lazy"`. La posición es parte de
  la optimización y no una preferencia: `lazy` solo sirve si están de verdad abajo
  del pliegue. **Con una sola imagen la sección no existe** —ni encabezado, ni
  hueco—, y eso es el 87 % de las actividades que tienen alguna (26 de 30, medido el
  2026-09-02). El texto alternativo de las secundarias queda **vacío a propósito**:
  DEC-7a lo deriva del título de la actividad, y repetirlo en tres imágenes es peor
  que no decir nada, así que la cuenta se dice una vez en el encabezado («Dos
  imágenes más») y el epígrafe, cuando está cargado, es el `figcaption` de su imagen
  y lo único que la describe. ~~Sin lightbox: no agrega ninguna parada de
  tabulación.~~ **Desviado por B-720 (D-430):** sí hay capa, y sí agrega una
  parada de tabulación por imagen — con nombre accesible propio, que es lo que
  aquella frase protegía (un enlace alrededor de un `alt=""` se anuncia sin
  nombre).
- **La galería se recorre y se ve en pantalla completa** (**B-720**, **D-430**).
  Cada imagen es un `<a href>` a su archivo con `data-visor`, y la island
  `VisorDeGaleria` intercepta el click para abrir una capa: la imagen entera
  sobre `bg-tinta`, con su epígrafe, el contador («2 de 3») y los controles
  calados en papel. Se recorre con **← →** y con dos botones, cierra con
  `Escape`, con el botón, tocando el fondo y con el **botón atrás del teléfono**
  (`pushState`, compartido con la hoja de filtros de B-238 desde
  `useHistorialDeCapa`). El foco queda atrapado en la capa y vuelve al enlace que
  la abrió.

  Cuatro decisiones que la hacen barata, y que son las que no se pueden perder:

  1. **El abridor es un `<a href>`, no un `<button>`.** Sin JavaScript —y en la
     ventana antes de que la island hidrate— el click abre el archivo en el visor
     del navegador, que es «verla grande» igual. Un `<button>` impreso por el
     build sería un control que miente. Un click con Cmd/Ctrl/Shift o del botón
     del medio **no se intercepta**: ahí la persona pidió otra pestaña.
  2. **La capa muestra el original y no la miniatura** (D-210), y no por
     acordarse: muestra el `href` del enlace, que es el original por
     construcción. El `<img>` de la página puede haber elegido la miniatura de
     480px del `srcset`, que en pantalla completa se vería mal.
  3. **Una sola imagen en el aire.** La capa no precarga la siguiente ni arma una
     tira: las originales de una actividad suman hasta 3,15 MB (D-168) porque la
     recompresión no existe todavía. La contra asumida es que pasar a la
     siguiente espera esa descarga.
  4. **Las imágenes no viajan como props.** La island las lee del HTML que
     imprimió el build ([§6.3](#63-con-javascript-apagado--el-listado-híbrido)):
     su única prop es el título, que es el nombre accesible del diálogo. Así
     ninguna URL se serializa dos veces y no hay dos fuentes de la misma galería.
- **Un solo CTA, con el verbo de la vía.** `inscripcion.via` dice el verbo:
  `whatsapp` → "Escribir por WhatsApp" a un `wa.me` con mensaje precargado
  ("Hola, quiero anotarme en Taller de crónica"); `mail` → `mailto:` con asunto
  precargado; `dm` → el perfil de Instagram; `formulario` → "Anotarme". Con
  `requiere: false` no hay botón: dice "Entrada libre, no hace falta anotarse".
- **El link de la reunión no está.** Ni acá ni en el JSON ni en el JSON-LD, salvo
  el caso explícito de `urlPublica` (D-15), y aun así **nunca en el JSON-LD**
  (ver [§5.4](#54-el-caso-online)).
- **La descripción se respeta como se cargó** (`white-space: pre-line`). Es texto
  plano de un `<textarea>`: sin markdown, sin autolinkeo — ver
  [§11.1](#111-decisiones-del-dueño).
- **La lista de encuentros muestra los que ya pasaron**, atenuados. Borrarlos
  haría parecer que el ciclo es más corto, y ver que van cuatro encuentros es
  parte de decidir si te subís.
- **Con opciones para sumarse, la lista se agrupa** (B-181, D-530). El título de
  la sección pasa a «Elegí tu opción», arriba dice en cuántos horarios se da el
  mismo ciclo y que cada persona va a uno solo, y cada grupo lleva el nombre de su
  opción con sus fechas debajo. El número de cada encuentro es el de **su** grupo:
  quien cursa los martes ve «Encuentro 1» y «Encuentro 2», no el 3 y el 7 del ciclo
  entero. Sin opciones —el caso de todas las actividades de hoy— la sección es
  exactamente la de siempre.

### 4.4 Hubs — `/tipo/*`, `/barrio/*`, `/online`, `/gratis`, `/agenda/*`

Un solo componente de página con tres variables: título, párrafo de contexto y
el subconjunto ya filtrado.

```
┌──────────────────────────────────────────────────────────┐
│ ← Agenda literaria                                       │
│ Talleres de escritura                                    │  ← h1 = el nombre del hub
│ 12 talleres con fecha próxima en Argentina.              │  ← 1-2 frases escritas,
│ Se actualiza cuando entra una actividad nueva.           │    no autogeneradas del todo
│                                                          │
│ [Todos los tipos: Taller ×]  🔍 buscar dentro            │  ← el filtro del hub
│                                                          │    aparece como chip
│ … el mismo listado agrupado por mes, las mismas tarjetas  │
│                                                          │
│ EXPLORÁ POR  → los otros hubs                            │
└──────────────────────────────────────────────────────────┘
```

- **El hub es el filtro hecho página.** La misma island se monta con el filtro
  preaplicado y visible como chip; sacar el chip **navega a `/`**, no hace
  desaparecer el título de la página.
- Un párrafo de contexto por hub, con algo de texto real (no "12 resultados"):
  es lo que diferencia la página del filtro para el buscador y para una persona.
  Los hubs de barrio pueden tener el párrafo autogenerado con el nombre del
  barrio; los cinco de tipo y los dos temáticos van escritos a mano.
- Un hub que se queda sin actividades vigentes **no se borra**: se genera con el
  aviso "Ahora no hay talleres con fecha próxima" y links a los demás hubs y al
  archivo. Un 404 sobre una URL indexada es peor que una página honesta y vacía.

### 4.5 `/pasadas`, `/suscribirse`, `/ayuda` + `/contacto`, `/404`, `/anunciar`

> **Los nombres de esta sección son los del diseño y tres cambiaron — B-234.** El
> reparto real está en la caja del [§2](#2-mapa-de-urls); cada bullet de abajo
> lleva el suyo.

- **`/pasadas`** — mismas tarjetas, atenuadas, agrupadas por mes de más reciente
  a más antiguo, sin filtros salvo la búsqueda. Cabecera honesta: "Lo que ya
  pasó. Muchas de estas actividades se repiten: si te interesa una, seguí a quien
  la organiza."

  > ✅ **Construida el 2026-09-02 (B-109), con dos desvíos — ver D-167.** La
  > cabecera es esa, palabra por palabra, y el orden es el de acá. Lo que cambió:
  > **no está atenuada** —el sistema visual de D-146 prohíbe las opacidades
  > (B-235) y la fila ya distingue una pasada por la tinta del bloque de fecha,
  > que va en `super` y no en el terracota de lo que se puede hacer— y **no tiene
  > buscador**: la island filtra el índice de lo vigente, así que enseñarle un
  > modo nuevo es un cambio de la island y no de esta página (**B-292**). Mientras
  > tanto la página enlaza la búsqueda de la agenda.
  >
  > Y ganó una razón de ser que este documento no le daba: la entrada del sitemap
  > de una pasada **vence a los 90 días** (§7.1), así que a partir de ahí ésta es
  > la única página que la enlaza. Sin ella, cada actividad que pasa se queda sin
  > un solo link interno tres meses después.
  >
  > ✅ **Y desde el 2026-09-03 sí tiene buscador — B-292, con D-381.** El segundo
  > desvío se cerró, y **no** como el párrafo de arriba lo planteaba: no se le
  > enseñó un modo nuevo a la island de la home. La página monta una island propia
  > y chica, `BuscadorDePasadas`, con **una** dimensión —que es lo que el §4.5
  > pide— y lo que reusa es lo único que podría contestar distinto: **el match**.
  > `buscarEnPasadas` filtra con `coincideBusqueda` (`lib/listadoPublico.ts`), la
  > misma función que usa `filtrarPublico` para la home, los hubs y los meses; y
  > las filas las pinta el mismo `ListaDeActividades` que imprime el build. Dos
  > definiciones de «coincide» serían la home y el archivo contestando distinto a
  > la misma consulta, en lo único que la gente usa tipeando.
  >
  > Lo que la página **deja de ser** es de cero JavaScript, y está medido: el
  > chunk propio son **2,9 KB**; el resto de lo que carga —el runtime de React y
  > `ListaDeActividades`— ya lo trae quien pasó por la home, que es de donde se
  > llega acá. El HTML del build sigue completo y sigue siendo la verdad (§6.3):
  > la island saca la lista de abajo recién cuando tiene el índice, y **si el
  > fetch falla no saca nada** — lo que se pierde es el buscador, no el archivo,
  > que es la propiedad que esta página no puede perder.
- **`/calendario`** — tres botones: agregar a Google Calendar, suscribirse por
  iCal, y cómo hacerlo desde el teléfono. **Solo la URL pública del calendario**
  (la que se arma con `GOOGLE_CALENDAR_ID`); la URL `private-…` del ICS es un
  secreto y no aparece nunca (§5.4).

  > **Construida el 2026-08-28 como `/suscribirse`, no como `/calendario`** — B-230,
  > el motivo del nombre está en **D-134**. Lo demás se cumplió y creció: son cuatro
  > caminos y no tres (Google, `webcal:` para iPhone y Mac, la dirección del `.ics`
  > para Outlook y Thunderbird, y abrir el calendario sin suscribirse), más una
  > sección de lo que el calendario **no** hace. Lo de «solo la URL pública» dejó de
  > depender de acordarse: las direcciones salen de `src/lib/enlaces.ts` (B-228) y hay
  > un test que falla si alguna aparece escrita en el markup de la página.
  >
  > **Y desde B-847 la página ofrece una quinta forma que no es un calendario:
  > el correo** (D-640). Es un `<form method="post">` que postea **directo** a
  > Mailchimp —ningún script de tercero, que es lo que deja D-254 en verde— con
  > cinco promesas pegadas al campo: sale semanal y la semana que no haya nada
  > no sale, trae una selección hecha a mano de todos los precios y las tres
  > maneras de cursar, lo manda la casilla del proyecto, **la dirección la
  > recibe Mailchimp y no este sitio**, y se sale con el enlace de baja de cada
  > envío.
  >
  > Es el primer dato de una persona que el sitio público le manda a un tercero,
  > y **el alta no abre una salida pública nueva**: entra en la fila 13, por
  > D-320 —no recibe ni un campo del modelo, así que su celda sería siempre «no
  > sale»—. Lo que sí abrió una fila es **el correo que se manda**, que es otra
  > cosa: lleva títulos, horarios y sedes de actividades de verdad, y es la
  > **salida 29** desde B-1230.
  >
  > **Encendida el 2026-09-23** (B-1231): la audience existe, `LISTA_DE_CORREO`
  > tiene los cuatro valores y la sección se dibuja. **Estuvo apagada dos semanas
  > a propósito** —con `null` la sección no se dibujaba— y es el orden de B-780
  > con el perfil de Cafecito. Los pasos de la consola están en
  > [`08-operacion.md`](08-operacion.md) § «El correo semanal».
- **`/acerca`** — qué es, quién lo mantiene, cómo se carga una actividad, y el
  canal para proponer una. Es la página que le da a un buscador y a una persona
  con quién está tratando. Necesita un canal de contacto — ver
  [§11.1](#111-decisiones-del-dueño).

  > **Construida el 2026-08-28 como dos páginas y no una** — B-232 y B-233. El
  > rol se partió por lo que cada mitad contesta: **`/ayuda`** es «qué es esto y
  > cómo se lee» (qué tipos de actividad hay, qué significa cada dato de una
  > ficha, cómo funciona el calendario) y **`/contacto`** es «cómo propongo una»,
  > con la lista de qué conviene contar. Partirlas es lo que dejó a cada una con
  > un `<title>` y una `meta description` que dicen algo distinto —una sola página
  > con los dos temas no puede— y lo que hizo que el pie deje de mandar a un
  > `mailto:` crudo que se salteaba esa lista (B-233).
  >
  > El canal de contacto que este bullet pedía **se decidió**: es el que
  > `/contacto` publica. El `Organization` del §5.5 ya está, en
  > `/contacto` (B-1122); lo que sigue afuera es la página de identidad
  > institucional —quién lo mantiene—, que no tiene ítem propio porque nadie la
  > pidió.
- **`/404`** — buscador, los hubs, y "quizá la actividad que buscás ya pasó:
  mirá el archivo".

  > ~~❌ **No se construyó, y no tiene ítem.**~~ **Construida el 2026-09-03 —
  > B-310, con un desvío en D-380.** Están las tres cosas que este bullet pide:
  > el buscador, la tira de hubs y el enlace al archivo. Lo que quedó dicho, y es
  > el desvío:
  >
  > **El buscador es un `<form method="get">` a la home, no la island.** El §6.2
  > ya define que la búsqueda vive en la query string de la home (`/?q=…`), así
  > que un formulario GET con `name="q"` manda exactamente ahí: es *la misma*
  > búsqueda, no una segunda implementación, y la página sale del build sin un
  > byte de JavaScript. Montar `Buscador` acá habría traído la home entera —su
  > listado completo, su riel de filtros y el fetch del `events.json`— a la
  > página de error. El nombre del parámetro sale de una constante y hay un test
  > que lo mete por `aQuery` y lo saca por `desdeQuery`: renombrarlo de un solo
  > lado rompe eso en vez de publicar un formulario que no filtra nada.
  >
  > **Con JavaScript apagado el formulario llega a la agenda completa** y no
  > aplica el texto, porque el filtrado es del cliente (§2.5). Es una degradación
  > honesta —se llega a algo— y no un enlace roto.
  >
  > El motivo por el que tardó sigue valiendo tal cual y explica por qué es P3:
  > mientras el slug sea inmutable (trampa 10) ninguna URL nuestra se rompe sola,
  > así que este 404 lo ven sobre todo los bots y quien tipea mal una dirección.
  > Lo que gana la página es el caso que B-310 nombra: **el link viejo de
  > Instagram hacia algo que se renombró antes de la regla**, y el destino de esos
  > es el archivo.
  >
  > Es una de las **páginas de texto** del sitio —la clase que
  > `docs/07-seguridad.md` decide **no** numerar como salida, porque no proyecta
  > ningún documento (D-320)— y la más chica del repo: cuatro frases escritas a
  > mano en `src/lib/noEncontrado.ts` y ningún dato de ninguna actividad. Como en
  > `/pasadas`, la función que las arma **recibe** los únicos datos que la página
  > ve —los grupos de la tira— y no los usa, así que el barrido de centinelas
  > corre con la lista de permitidos **vacía**.
  >
  > **Desde B-900 sugiere también las secciones de la Guía** —el § 2.1 del
  > inventario lo pedía: «el 404 sugiere secciones; hay tres más»—, como un último
  > grupo de la tira, «En Espacios» (antes «En la Guía»; D-1274). Entra cada sección que **existe**
  > (`disponible`) y cuyo **listado no está vacío**, el mismo recorte con el que
  > la tira deja afuera los hubs vacíos. Lo que la página recibe para decidirlo
  > son cuatro números (`fichasPorDirectorio`), no las fichas, y ninguno se
  > publica. El grupo entra a los que reciben las frases, así que el barrido de
  > centinelas lo ve.
- **`/apoyar`** — *(no estaba en este diseño)*. Quién hace la agenda, qué cuesta
  sostenerla, el enlace al perfil de Cafecito y tres formas de ayudar que no son
  plata. Construida el 2026-09-04 — **B-780**.

  > **El nombre se eligió entre tres, y los otros dos tenían un problema.**
  > `/donar` reduce la página a la plata, y la mitad de lo que ofrece no es plata;
  > `/colaborar`, en este circuito, quiere decir *colaborar con el contenido* —
  > que es exactamente lo que hace `/contacto`, así que serían dos páginas que
  > suenan a lo mismo y contestan cosas distintas. `/apoyar` es el verbo de quien
  > entra y cubre las dos formas. El razonamiento está en `RUTA_APOYAR`
  > (`src/lib/rutasPublicas.ts`).
  >
  > **El botón lo dibuja el sitio, no Cafecito.** Cafecito ofrece un botón para
  > pegar —un `<img>` servido desde `cdn.cafecito.app` dentro de un `<a>`— y no
  > se usa: sería un pedido a un host de tercero **en el load**, sin que la
  > persona haya tocado nada, que es lo que este sitio dejó de hacer (D-254,
  > B-481). Tampoco se rehospeda su SVG acá: sus términos dicen que sus marcas y
  > signos distintivos son de ellos y que acceder al sitio no da ningún derecho
  > sobre ellos. Lo que la página hace es **nombrar** «Cafecito» en una frase y
  > llevar a `cafecito.app/<usuario>` con un enlace de salida, dibujado con
  > `claseBotonPrimario`.
  >
  > **Y no se mide.** Un click a Cafecito es un clic saliente, y el sitio ya
  > decidió que no los mide (B-480 los apagó en la consola de GA4): esta página no
  > agrega ningún evento propio, así que la salida 12 no crece.
  >
  > **Entra por el pie y por el `sitemap.xml`, y no por el encabezado.** Es el
  > mismo criterio con el que `/pasadas` vive en el pie (B-109) —la barra ya tiene
  > cinco pestañas y un sexto lugar fijo le daría a un pedido el mismo peso que a
  > la agenda— más una razón propia: una página que promete que nadie tiene que
  > pagar nada y aparece en la navegación de todas las pantallas se contradice
  > sola. `'apoyar'` sí está en el tipo `Seccion` del encabezado y **no** en su
  > lista de enlaces: es lo que le da encabezado y pie sin darle pestaña, y es lo
  > que `/pasadas` resolvió reusando `'agenda'` —marcando una pestaña equivocada—
  > antes de que existiera esta forma.
  >
  > **Se indexa** (sin `noindex`). Es la página que contesta «¿quién hace esto y
  > cómo se sostiene?», que es lo primero que se pregunta quien llega a un sitio
  > que no conoce: esconderla del buscador para que no parezca que pedimos plata
  > sería esconder justamente donde está escrito que no hace falta pagar nada.
  >
  > **Es una página de texto más**, de la misma clase que `/ayuda`, `/contacto`,
  > `/suscribirse` y `/404`, y por lo tanto **sin número de salida** (D-320, ver
  > `docs/07-seguridad.md`): todo el texto está escrito a
  > mano en `src/lib/apoyoDelSitio.ts` y **la página no recibe ni un dato de
  > ninguna actividad**, así que su barrido de centinelas corre con la lista de
  > permitidos vacía, como el de `/404` y el de `/pasadas`. Lo que sí tiene, y no
  > tienen las otras, son **cuatro promesas** que un rediseño puede borrar sin que
  > nada falle —«la agenda es gratis», «si nadie aporta no pasa nada», «una parte
  > se la quedan Cafecito y Mercado Pago», «aportar no compra un lugar en la
  > agenda»—: están exigidas una por una en `tests/apoyo-del-sitio.test.ts`, junto
  > con el tono que pidió el dueño, por su negación (la lista de fórmulas que este
  > texto no puede usar).
  >
  > **El `<title>` y la `meta description` salen del módulo** y no de la
  > plantilla, a diferencia de `/ayuda`, `/contacto` y `/suscribirse`. Es un
  > desvío del precedente con motivo: escritas en el `.astro` quedan afuera de
  > `TEXTO_DE_APOYO`, o sea afuera del barrido de centinelas y de los asertos de
  > tono — y la `meta description` es exactamente la superficie que obligó a
  > barrer la salida 8 con centinelas. Lo encontró el `auditor-privacidad`.
  >
  > ⚠️ **Bloqueante del deploy: el perfil de Cafecito no existe.** `CAFECITO`
  > (`src/lib/enlaces.ts`) está puesto por coherencia con el dominio, pero nadie
  > registró `agendaleh` en cafecito.app. El 404 es la mitad menor; la mitad
  > grande la señaló el `auditor-privacidad`: esta página entra al `sitemap.xml`
  > **sin `noindex`** y se enlaza desde el pie de todas, así que deployar así
  > **publica e indexa un nombre de usuario de cobro que no tiene dueño** —
  > cualquiera puede registrarlo y quedarse con los aportes dirigidos a la
  > agenda, y eso no se deshace: la página ya quedó en Google apuntando a un
  > perfil ajeno. **Primero se crea el perfil, después se deploya.** Es **B-780**
  > en el `BACKLOG`.

- **`/anunciar`** — *no estaba en este diseño.* La sección comercial: la entrada
  con el único argumento que la página necesita (el público de esta agenda y el de
  un café literario son el mismo), cuatro bloques de «por qué acá» —todos
  verificables abriendo el sitio, ninguno afirmando un tamaño de audiencia—, la
  letra chica de lo que **todavía no se puede decir**, y el mail.

  > ✅ **Construida el 2026-09-04 — B-770, con D-450.** La forma es la de
  > `/contacto` y `/suscribirse` a propósito: es la misma clase de página
  > («ofrecemos algo, hacé esto») y no necesita un lenguaje propio. La letra chica
  > va sobre la capa tonal más honda, en el mismo lugar y con el mismo criterio
  > que «lo que el calendario no hace» de `/suscribirse`: es la sección que hace
  > honesta a la página y tiene que verse como letra chica sin dejar de leerse.
  >
  > Lo primero que dice, arriba de todo, es que **publicar una actividad no
  > cuesta nada** y se pide por `/contacto`. La mitad de los espacios que van a
  > leer esto **organizan** actividades literarias, y sin esa línea la página
  > convierte un pedido gratuito en una consulta comercial.
  >
  > Todo el texto sale de `src/lib/comercialDelSitio.ts` —igual que `/ayuda`,
  > `/contacto` y `/suscribirse`— y por el mismo motivo, que acá es más fuerte que
  > en las otras tres: **lo que hay que verificar es el texto**, y la forma en que
  > esta página sale mal es escribiendo un número que no existe.
  >
  > **No es una salida numerada del §5 de
  > [`07-seguridad.md`](07-seguridad.md), y está decidido:** ese documento tiene
  > escrito que «las páginas de texto del sitio no son una salida más» porque no
  > proyectan ningún documento, y ésta es la más chica de esa clase — no recibe ni
  > una prop, así que no hay un solo dato de una actividad que pueda tocar. Lo que
  > sí tiene es el riesgo del texto libre en una página pública (el ejemplo bien
  > intencionado), y de eso se ocupa el barrido de su test.

- **`/mis-favoritos`** — **no estaba en este diseño**: nació con **B-848**, el
  día que el sitio tuvo un «usuario» sin login. Es la sección propia de lo que
  cada persona guardó: las actividades que marcó y las búsquedas que dejó
  anotadas con un nombre.

  > ✅ **Construida el 2026-09-10 — B-848.** Es la primera página del sitio cuyo
  > contenido **no lo produce el build**: sale del `localStorage` de quien la
  > abre. Eso da vuelta tres cosas que hasta acá valían para todas.
  >
  > | Regla del sitio | Acá |
  > |---|---|
  > | «el HTML es la verdad, la island solo re-renderiza» (§6.3) | no hay verdad que imprimir: el build emite el marco y el `<noscript>`, y la island (`client:only="react"`) pone el contenido |
  > | toda página estática entra al `sitemap.xml` o se exceptúa con motivo (§5.6) | **se exceptúa, y para siempre**: para Googlebot —que llega sin nada guardado— está siempre vacía, y una página vacía indexada es peor que ninguna. Va con `noindex` y **sin** `Disallow`, porque un `Disallow` impide leer el `noindex` |
  > | las páginas de texto no son una salida numerada | **sí lo es, la 19**, y por el criterio de las filas 13 a 18: se numera **por la promesa** («vive en este navegador y en ningún lado del servidor»), no por la proyección |
  >
  > **La regla general que deja escrita, y vale para lo que venga:** cualquier
  > página cuyo contenido dependa del navegador de quien la abre queda fuera del
  > sitemap y lleva `noindex`.
  >
  > **Dónde se guarda cada cosa, que no es acá:** el botón «Guardar en mis
  > favoritos» vive en la ficha de `/actividad/{slug}` y es un `<script>` liso
  > —**sin React**, que es lo que mantiene a la página más visitada sin framework
  > (B-239): pesa **447 B** sin comprimir contra los 57,3 KB gzip que costaría el
  > runtime, medido en el build del 2026-09-10—; el «Guardar esta búsqueda» vive al pie del riel de
  > filtros de la home, y solo aparece con filtros puestos. Esta página es donde
  > se ven y se sacan.
  >
  > **La actividad que ya pasó sigue siendo favorita y no se esconde** —decisión
  > del dueño—. Lo que **no** se hace es griselas: el sistema visual prohíbe las
  > opacidades (D-146, B-235) y ya hubo un pedido idéntico rechazado con ese
  > argumento en `/pasadas` (**D-167**). La distinción la trae la fila y no es
  > solo color: el bloque de fecha va en `super` **y dice la palabra** «Pasó».
  >
  > **Y tolera que el slug ya no esté** —despublicada, cancelada, borrada—: la
  > fila se dibuja igual, dice qué pasó con palabras y tiene su botón para
  > sacarla. Hacerla desaparecer sería borrarle a alguien algo que guardó sin
  > decirle nada.
  >
  > Se enlaza desde el pie y **no desde el encabezado**, el mismo criterio con el
  > que están ahí `/pasadas` (B-229) y `/anunciar` (B-770): hasta que alguien
  > guarda su primera actividad no tiene nada, y en la barra tendría el mismo
  > peso que la agenda y la cartelera.

---

## 5. SEO

Es requisito, no adorno (§2.3). Tres capas: etiquetas, datos estructurados, y
que el contenido esté en el HTML (que es lo que garantiza el SSG).

### 5.1 Etiquetas por tipo de página

En todas: `<html lang="es">` (ya está en `Base.astro`), `canonical` absoluto,
Open Graph completo, `twitter:card = summary_large_image`.

> ✅ **Construido el 2026-09-02 (B-109), con dos precisiones y una carencia.** El
> `canonical` absoluto y el Open Graph los pone `Base.astro` **para todas las
> páginas de una sola vez**, con `urlAbsoluta` (`lib/rutasPublicas.ts`): con una
> prop por página, la que se olvidara de pasarla se publicaría sin canónica y
> nada fallaría. Las dos precisiones: la canónica lleva **barra final** porque es
> la forma que contesta 200 en Firebase (`/x` da un 301 a `/x/`), y `twitter:card`
> es `summary_large_image` **solo cuando hay imagen** —la tarjeta grande sin
> imagen se dibuja como un rectángulo vacío—. La carencia son las cinco imágenes
> de `public/og/`, que siguen sin existir: hoy solo la página de detalle manda
> `og:image`, con el flyer de la actividad. Es **B-291**.
>
> **Y desde el 2026-09-02 la barra final no es solo de la canónica** (B-293,
> **D-180**): los `href` internos del sitio salen por `rutaCanonica` igual que
> ella, así que hay una sola forma de cada ruta y ningún click paga el 301.

| Página | `<title>` | `meta description` | `canonical` |
|---|---|---|---|
| `/` | `Agenda de actividades literarias en Argentina` | `Talleres de escritura, clubes de lectura, encuentros y presentaciones. 38 actividades con fecha próxima.` | `/` — **siempre sin query string** |
| `/actividad/{slug}` | `{titulo} · {Tipo} en {barrio o ciudad}` / `{Tipo} online` / `en {barrio} y online` `— Agenda LEH` (B-2216: sin la sede, que dejaba el barrio después del corte) | `resumen` (los ~160 caracteres de la descripción). Si está vacía: `{Tipo} · {fecha} · {sede o plataforma} · {arancel}` | la propia |
| `/tipo/{slug}` | `{Label en plural} en Argentina — Agenda literaria` | `{N} {label} con fecha próxima: {tres títulos}.` | la propia |
| `/barrio/{slug}` | `Actividades literarias en {Barrio} — Agenda literaria` | `Talleres, clubes de lectura y encuentros en {Barrio}. {N} con fecha próxima.` | la propia |
| `/online` | `Talleres y clubes de lectura online — Agenda literaria` | escrita a mano | la propia |
| `/gratis` | `Actividades literarias gratis y a la gorra — Agenda literaria` | escrita a mano | la propia |
| `/agenda/{aaaa-mm}` | `Qué hay en {mes} de {año} — Agenda literaria` | `{N} actividades literarias en {mes}: {tres títulos}.` | la propia |
| `/pasadas` | `Actividades que ya pasaron — Agenda literaria` | escrita a mano | la propia |
| `/cartelera` | `Cartelera de actividades literarias · {NOMBRE}` | armada con la cuenta de afiches | la propia |
| `/suscribirse` | `Suscribirse al calendario y al correo — {NOMBRE}` | escrita a mano | la propia |
| `/ayuda` | `Ayuda — {NOMBRE}` | escrita a mano | la propia |
| `/contacto` | `Contacto — {NOMBRE}` | escrita a mano | la propia |
| `/anunciar` | `Anunciar en la agenda — {NOMBRE}` | escrita a mano | la propia |
| `/404` | `No encontramos esa página · {NOMBRE}` | — | la propia · **`noindex`** |
| `/apoyar` | `Apoyar la agenda — {NOMBRE}` | escrita a mano | la propia · **sin `noindex`**, ver B-780 |

> **Las cuatro filas del medio se agregaron el 2026-09-02 (B-234)**: son páginas
> reales que este documento no tenía —dos porque nacieron con otro nombre, una
> porque no estaba diseñada—, y el `<title>` de cada una es el que emite hoy, no
> el que este documento hubiera propuesto. `{NOMBRE}` sale de
> `src/lib/identidad.ts`, que es la única vez que el nombre del sitio se escribe
> (un test lo exige). ~~La fila de `/404` queda tachada: la página no se
> construyó.~~ **Destachada el 2026-09-03 — B-310**, con dos precisiones sobre lo
> que esa fila decía:
>
> - **el `<title>` lleva el nombre del sitio**, como las otras doce. La fila lo
>   omitía, y omitirlo es lo único que este documento no puede pedir: hay un test
>   que exige que toda página se titule con `NOMBRE` (B-245, D-141), justamente
>   porque una página sin identidad en la pestaña es cómo se llegó a que el sitio
>   se llamara «Agenda literaria»;
> - **la canónica se emite**, y la fila decía «—». No es un olvido: `Base.astro`
>   la arma para **todas** las páginas de una sola vez (B-109) precisamente para
>   que ninguna se publique sin ella, y abrirle una excepción a una página sería
>   devolverle a cada plantilla la posibilidad de olvidarse. En esta página es
>   inerte: Firebase la sirve con estado **404** y con `noindex, nofollow`, o sea
>   que no hay nada que canonizar. Está en **D-380**.

Reglas:

- **El título de la actividad va primero en el `<title>`.** Google recorta a
  ~60 caracteres y lo que importa es el nombre, no la marca.
- **El barrio entra en el `<title>` de la actividad.** Es la palabra que hace
  match con `taller de escritura villa crespo`.
- **La home canoniza a `/` sin query.** Los filtros escriben en la query string
  (`/?tipo=taller&barrio=boedo`), y sin canonical fijo Google indexaría
  combinaciones infinitas del mismo contenido, compitiendo con los hubs que sí
  queremos posicionar.
- **`og:image`**: la primera imagen de la galería que se pueda publicar, cuando
  hay. Sale de `detalle.imagenes[0]` y no de `portadaDe(a.imagenes)` como decía
  acá hasta B-854: la portada es la que lleva el flag `portada` y no la primera
  cargada (B-268), pero **el flag se aplica después de descartar las URLs que
  `urlSegura` rechaza**, así que una portada rota no deja la página sin imagen
  habiendo otras válidas. Cuando no hay ninguna, una imagen estática de
  1200×630 en papel y tinta con el nombre del sitio, distinta por tipo de
  actividad (cinco archivos en `public/og/`). Sin generación de imágenes en el
  build: es complejidad grande para una ganancia chica, y una imagen tipográfica
  sobria es coherente con el resto.
- **`noindex`** solo en `/admin` (ya está) y `/404`. Las actividades pasadas
  **no** llevan `noindex`: son la prueba de que el ciclo existe y de que se
  repite, y suelen ser la primera cosa que la gente encuentra buscando el nombre
  de un taller.

### 5.2 Datos estructurados: `Event` de schema.org

Es el tipo que encaja: **[`Event`](https://schema.org/Event)**, con JSON-LD en
`<script type="application/ld+json">`. Es el que hace que el resultado de Google
muestre **fecha y lugar** debajo del título en vez de solo texto, y el que
alimenta el carrusel de eventos.

Google pide, para el resultado enriquecido de evento:

| Campo | ¿Obligatorio? | ¿Lo tenemos hoy? |
|---|---|---|
| `name` | **sí** | sí — `titulo` |
| `startDate` (con offset o timezone) | **sí** | sí — `sesiones[].inicio` |
| `location` | **sí** (presencial) | sí — `sede` |
| `location` como `VirtualLocation` con `url` | **sí** (online) | **no exactamente** — ver [5.4](#54-el-caso-online) |
| `endDate` | recomendado | sí — `sesiones[].fin` |
| `description` | recomendado | sí |
| `image` | recomendado | a veces — la **primera publicable**: la portada si su URL pasa `urlSegura`, si no la siguiente que pase (`imagenesPublicables` + `portadaDe`, B-854). Desde **B-860** el `imagenUrl` del `events.json` contesta con las mismas dos funciones, así que ya no hay una tercera derivación en el repo |
| `eventAttendanceMode` | recomendado | sí — `modalidad`, el derivado de B-224 |
| `eventStatus` | recomendado | **parcialmente** — falta `estado` en la proyección |
| `organizer` | recomendado | sí |
| `performer` | recomendado | a veces — `tallerista`, **y solo si tiene nombre** (B-854). Desde **B-861** la condición vive en `toPublic`, así que el `events.json` hereda el mismo `null` en vez de emitir `""` |
| `offers` (`price`, `priceCurrency`, `url`, `availability`, `validFrom`) | recomendado | **no el precio**: `arancel.tipo` es un slug, no un monto |
| `url` | recomendado | sí — la canónica |

Subtipo por `tipo`, porque schema.org tiene los dos que hacen falta:

| `tipo` | `@type` |
|---|---|
| `taller`, `club-lectura` | `EducationEvent` |
| `presentacion`, `charla`, `encuentro` | `LiteraryEvent` |
| un tipo nuevo de la taxonomía | `Event` (el genérico, seguro) |

### 5.3 Un encuentro suelto vs. un ciclo

**Una actividad de una sola sesión** → un `Event`.

**Un ciclo** → un `EventSeries` con `subEvent`, uno por sesión. Es la traducción
literal del §2.2: una actividad, N encuentros. La alternativa (N `Event` sueltos
en la misma página) le diría a Google que hay ocho eventos distintos y compite
consigo mismo.

```json
{
  "@context": "https://schema.org",
  "@type": "EventSeries",
  "name": "Taller de crónica de barrio",
  "url": "https://…/actividad/taller-de-cronica-en-boedo",
  "startDate": "2026-09-03T19:00:00-03:00",
  "endDate": "2026-10-22T21:00:00-03:00",
  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
  "eventStatus": "https://schema.org/EventScheduled",
  "location": {
    "@type": "Place",
    "name": "Casa Brandon",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Aráoz 32",
      "addressLocality": "CABA",
      "addressCountry": "AR"
    },
    "geo": { "@type": "GeoCoordinates", "latitude": -34.6, "longitude": -58.42 }
  },
  "organizer": { "@type": "Organization", "name": "Casa Brandon", "url": "https://casabrandon.com" },
  "performer": { "@type": "Person", "name": "Ana Ruiz" },
  "offers": {
    "@type": "Offer",
    "url": "https://…/actividad/taller-de-cronica-en-boedo",
    "availability": "https://schema.org/InStock",
    "category": "A la gorra"
  },
  "subEvent": [
    {
      "@type": "EducationEvent",
      "name": "Taller de crónica de barrio — La ciudad como texto",
      "startDate": "2026-09-03T19:00:00-03:00",
      "endDate": "2026-09-03T21:00:00-03:00",
      "eventStatus": "https://schema.org/EventScheduled",
      "url": "https://…/actividad/taller-de-cronica-en-boedo",
      "description": "…",
      "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
      "location": { "…": "el mismo Place de la serie" },
      "organizer": { "…": "el mismo Organization" },
      "performer": { "…": "el mismo Person" },
      "offers": { "…": "el mismo Offer" }
    },
    {
      "@type": "EducationEvent",
      "name": "Taller de crónica de barrio — Escuchar",
      "startDate": "2026-09-17T19:00:00-03:00",
      "endDate": "2026-09-17T21:00:00-03:00",
      "eventStatus": "https://schema.org/EventCancelled",
      "url": "https://…/actividad/taller-de-cronica-en-boedo",
      "description": "…",
      "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
      "location": { "…": "el mismo Place de la serie" },
      "organizer": { "…": "el mismo Organization" },
      "performer": { "…": "el mismo Person" }
    }
  ]
}
```

**Los `subEvent` repiten los datos de la actividad, y el segundo no lleva
`offers`**: las dos cosas son de **B-721** y están en la regla 7, más abajo.
Hasta el 2026-09-04 eran una cáscara con `name`, las dos fechas y el
`eventStatus`. Este ejemplo dibujaba además el `url` con el ancla de la fila
(`#ses_9f2a`) y **el código nunca lo emitió**; hoy el `url` es el de la página,
heredado como el resto. El ancla sería más precisa pero publica el `id` de la
sesión en el JSON-LD —una entrada nueva en la lista blanca del §5.1, que el
barrido de centinelas frena— y quedó propuesta en **B-733**.

Reglas del armado, todas verificables:

1. **Las fechas se emiten con offset de Buenos Aires (`-03:00`)**, no en `Z`.
   `toPublic` serializa a ISO en UTC (`toISOString()`); el build convierte con
   `Intl` y `timeZone: 'America/Argentina/Buenos_Aires'`. Es la trampa 1 otra
   vez: un `19:00` publicado como `22:00Z` está bien, pero un consumidor que lo
   muestre sin convertir dice "22:00" y la gente llega tarde. Emitir el offset
   explícito saca la ambigüedad.
2. **`eventStatus`** sale del cruce de `estado` y `sesiones[].cancelada`:
   actividad `cancelado` → `EventCancelled` en la serie **y** en todos los
   subeventos; sesión `cancelada` → `EventCancelled` solo en ese subevento.
   **Las fechas se conservan** en un evento cancelado: Google pide que el
   `startDate` original siga ahí, si no no puede tacharlo en el resultado.
3. **`offers`**: con `arancel.tipo == 'gratis'` se emite
   `price: "0", priceCurrency: "ARS"`. Con cualquier otro valor **no se emite
   precio**: un `0` en un taller arancelado es un dato falso publicado en un
   formato que las máquinas creen. Se emite `url`, `availability` y `category`
   con el label. Para tener precio real hace falta un campo de monto — **B-114**.
4. **`availability`**: `InStock` si la inscripción está abierta y hay sesiones por
   venir. `SoldOut` no se usa nunca: no sabemos cuántos se anotaron. Cuando la
   inscripción cerró, no se emite `offers`.
5. **`performer` solo si hay `tallerista`.** No inventar el organizador como
   performer.
6. **Nada de `aggregateRating`, `review`, ni `Offer` sin respaldo.** Marcar datos
   que la página no muestra es lo que hace que Google deje de confiar en el sitio
   entero.
7. **Cada `subEvent` es un item completo, no una cáscara con fechas** — B-721
   (2026-09-04). Hereda de la actividad `description`, `location`, `organizer`,
   `url`, `eventAttendanceMode`, `image` y `performer`: un encuentro de un ciclo
   **es** la misma actividad en otra fecha —mismo lugar, mismo organizador,
   misma descripción— así que repetir esos datos no afirma nada nuevo, que es lo
   único que el §7 prohíbe. Lo hereda del objeto común, no de una segunda lista
   de campos: dos listas se separan (la clase de B-88). Lo que no se hereda:
   - **`@context`** va una sola vez, en la raíz.
   - **`name`** y **`eventStatus`** son del encuentro (reglas 2 y 3).
   - **`offers` se vuelve a decidir encuentro por encuentro.** La serie puede
     seguir abierta y este encuentro estar cancelado o ya haber pasado, y ahí un
     `availability: InStock` es la afirmación falsa que la regla 4 evita — es
     B-650 aplicado a la fecha de cada fila y no solo a la última de la serie.

   El motivo de fondo no es Search Console: **`location` es obligatorio en un
   `Event`**, así que un `subEvent` sin él era un item incompleto que Google
   tolera heredando del padre. Es el §7.7 un nivel más abajo — si una actividad
   sin sede no lleva JSON-LD, un encuentro no debería llevarlo a medias.

   **Cuesta 45 bytes.** Medido sobre la página real más grande (la feria de
   11 encuentros): +9,9 kB de HTML crudo, +143 B con gzip y **+45 B con
   brotli**, que es lo que Hosting sirve. Los strings repetidos son justo lo
   que un compresor borra.

   **La invariante que hace segura la herencia** —y la fija un test de clase,
   «ningún `subEvent` publica una clave que la raíz no publique»— es que el
   objeto común se emite **entero** en la raíz, así que las claves de un
   `subEvent` son siempre un subconjunto de las de la serie: nada puede
   aparecer en un encuentro sin aparecer antes en la serie. El test compara
   **claves y no valores** a propósito, porque el barrido de centinelas solo
   puede plantar strings: un campo numérico o booleano agregado al objeto común
   —un `maximumAttendeeCapacity`, que es justo lo que un informe de Search
   Console invita a agregar— se le escaparía, y esta rama lo multiplicaría por
   N encuentros. Lo señaló el `auditor-privacidad`.

> ⚠️ **El caveat del `location` de la regla 7, que es de honestidad de datos y
> no de privacidad.** Con **más de una fila de modalidad** (B-224, «presencial
> los martes y por Meet los jueves») la serie decía «esto ocurre en estos
> lugares» y cada encuentro pasa a decir «*esta fecha* ocurre en todos ellos».
> `modalidadDeDetalle` no lleva el `inicio`/`fin` de la fila al view-model, así
> que el JSON-LD **no puede** saber qué encuentro va con qué lugar. No es una
> fuga —el conjunto de lugares ya era público y es el mismo— y no dice más que
> la página, que tampoco los reparte; pero es una afirmación más fina que el
> dato que la respalda, o sea que roza la regla 6.
>
> **Hoy es hipotético**: de las 68 actividades publicadas, ninguna tiene más de
> una fila. Si el caso aparece, las salidas son dos: omitir `location` en el
> `subEvent` cuando hay más de una fila, o llevar las fechas de la fila al
> view-model y repartir los lugares de verdad.

> ⚠️ **La regla 4 estaba implementada por la mitad, y la mitad que faltaba era la
> que más pesa — corregido el 2026-09-03 (B-650).** «`InStock` si la inscripción
> está abierta **y hay sesiones por venir**»: lo segundo no se miraba. El código
> emitía `offers` mirando solo `inscripcion.cerrada`, que a su vez mira solo
> `cierra` — así que una actividad **sin fecha de cierre**, que es el caso normal,
> quedaba abierta para siempre y el taller de enero seguía publicando
> `availability: InStock` en septiembre, en el formato que Google lee como una
> afirmación.
>
> Es la misma trampa que el §7.1 ya nombraba para el CTA de la página —«el CTA se
> decide por fecha, no por `inscripcion.abierta`; `abierta` solo mira `cierra`»—
> un nivel más abajo: la página apagaba el botón y el JSON-LD seguía ofreciendo.
> Las tres puertas —cancelada, inscripción cerrada, ya pasada— viven ahora en una
> sola condición (`ofrecible`, `src/lib/detallePublico.ts`) y salen del mismo
> view-model que el botón.
>
> **La regla 3 sigue igual y `offers` sigue sin precio real**: el campo de monto
> del modelo es **B-114**, y no se puede abrir desde este frente (ver la nota del
> §11.2 #5).

### 5.3bis Los nueve avisos de Search Console, y qué contestó la cuenta

**B-721, 2026-09-04.** El informe «Eventos → Mejorar el aspecto de los
elementos» listaba nueve campos recomendados faltando, con estos conteos:
`performer` 41, `image` 28, `offers`/`description`/`organizer` 25 cada uno,
`validFrom`/`organizer.url` 18 cada uno, `price`/`priceCurrency` 16 cada uno.
Son **avisos, no errores**.

Los dos que no cerraban eran `description` y `organizer`: el JSON-LD los emite
**siempre**, así que 25 elementos sin ellos no podían ser 25 páginas de detalle.
Y no lo eran.

**Los 25 son los `subEvent`.** Search Console cuenta cada `subEvent` anidado
como un item propio, y hasta este cambio esos items llevaban solo `name`, las
dos fechas y el `eventStatus` — sin `description`, sin `organizer` y sin
`offers`. De ahí que los tres números sean idénticos: es **un** conjunto de
items, no tres problemas.

La cuenta cierra con **18 páginas + 25 `subEvent` = 43 items**, y cierra en los
nueve números a la vez:

| Campo | Informe | De dónde sale |
|---|---|---|
| `description`, `organizer` | 25 | los 25 `subEvent` (una página nunca los omite) |
| `offers` | 25 | los 25 `subEvent`; las 18 páginas lo tenían |
| `validFrom` | 18 | las 18 con `offers` — no se emite nunca |
| `organizer.url` | 18 | las 18 páginas; ninguna tenía `organizador.web` cargada |
| `price`, `priceCurrency` | 16 | 16 de las 18 no eran `gratis` (regla 3) |
| `image` | 28 | los 25 `subEvent` + 3 páginas sin imagen |
| `performer` | 41 | los 25 `subEvent` + 16 páginas sin tallerista |

**Y eran rastreos parciales, además.** 43 items sobre 18 páginas: el sitio tenía
**59** actividades publicadas el 2026-09-03 y **68** el 2026-09-04. Google había
rastreado menos de un tercio, que es lo esperable en una propiedad conectada el
día anterior — los conteos de `image` (28 de 41 items) contra el sitio de hoy
(14 de 67 páginas sin imagen) miran dos sitios distintos.

**Lo que se verificó contra el sitio publicado**, no contra la consola (no hace
falta acceso: `events.json` y las páginas son públicas): de las 68 páginas, 67
emiten `Event` —la que falta es una presencial sin sede, el §7.7— y **las 67
llevan `description` y `organizer.name` no vacíos**. Ninguna actividad publicada
tiene la descripción vacía, y no puede tenerla: `src/lib/schema.ts` exige
`descripcion.length >= 10` y `organizador.nombre` para publicar. Los tres campos
nacieron juntos en el primer commit del detalle (`8083417`), así que **ninguna
versión de la página emitió nunca un `Event` sin ellos**.

De los nueve avisos, entonces: **tres los cierra la regla 7** (los `subEvent`
completos). Los otros seis son decisiones ya tomadas y no bugs — `performer`
(regla 5), `offers`/`price`/`priceCurrency`/`validFrom` (**B-114**, falta el
campo de monto) e `image` (actividades sin imagen, que es un caso de primera
clase del modelo; la salida decidida es **B-291**, el `og:image` generado en el
build, que serviría también para este campo).

### 5.4 El caso online

Google pide, para un evento online, `location` de tipo `VirtualLocation` con
`url`. Nosotros **no publicamos el link de la reunión** (§5.1, trampa 5).

**Decisión: `VirtualLocation.url` es siempre la URL canónica de la actividad**,
que es donde efectivamente se consigue el acceso. Y **nunca `online.url`, ni
siquiera con `urlPublica: true`** (D-15): que el dueño decida mostrar el link en
la página no es lo mismo que servirlo en JSON-LD, que es un formato hecho para
que lo lean máquinas y el primero en ser cosechado por un bot. El HTML muestra
lo que el dueño eligió; el JSON-LD no.

Híbrido → `eventAttendanceMode: MixedEventAttendanceMode` y `location` como
array de `[Place, VirtualLocation]`.

Con **varias formas de cursar** (B-224) el `location` array sale natural: una
entrada por fila, con su `Place` o su `VirtualLocation`. El `eventAttendanceMode`
sigue siendo uno solo y es el derivado — que para una actividad presencial y
virtual ya da `hibrido`, o sea `Mixed`, que es lo correcto.

### 5.5 Los otros datos estructurados

| Página | Además de `Event` |
|---|---|
| `/actividad/{slug}` | `BreadcrumbList`: Agenda → {Tipo} → {título} |
| Home y hubs | `CollectionPage` con `ItemList` de `ListItem { position, url, name }`, en el orden en que se ven. Ayuda a que Google entienda que la página es un listado y siga los links |
| `/guia/librerias/{slug}` | `BookStore` (subtipo de `LocalBusiness`) con `address`, `geo`, `sameAs` e `image`, más su `BreadcrumbList`: Agenda → Guía → Librerías → {nombre}. **Sin `openingHours`**, porque no se piden horarios y uno inventado es peor que ninguno (B-901) |
| `/guia/librerias` | `CollectionPage` + `ItemList`, la misma forma que la home. **No reusa `coleccionSchema`**: aquélla arma los `item` con `urlDeDetalle`, o sea la ruta de una actividad, y publicaría `/actividad/{slug}` para cada librería — URLs que dan 404. Es la misma razón por la que la proyección no se generaliza (B-901) |
| `/guia/suscripciones/{slug}` | `Product` + `Offer` + `BreadcrumbList`. **No es `BookStore` ni ningún `LocalBusiness`**: ese tipo exige `address` y una suscripción no tiene lugar, así que declararla así inventaría un local que no existe —y competiría con la ficha de la librería real que a veces la ofrece—. `Service` se evaluó: describe bien el club que no manda nada y no la caja que envía tres libros, y elegir por ficha daría dos marcados para la misma sección. **Y el `Offer` va sin `price`, a propósito** (§ 5 del PRD 3, DEC-12): Google lo muestra en el resultado de búsqueda, y un precio de tres meses se publica equivocado en el lugar de más visibilidad y con la credibilidad de un dato estructurado. El costo asumido es no ser elegible para el resultado enriquecido de precio (B-832) |
| `/guia/suscripciones` | `CollectionPage` + `ItemList`, la misma forma. No reusa el de librerías por el mismo motivo por el que aquél no reusa `coleccionSchema`: los `item` se arman con la ruta de **su** entidad |
| `/guia/lugares/{slug}` | `Place` + `BreadcrumbList`, con `maximumAttendeeCapacity` y `amenityFeature`. **No es un `LocalBusiness`/`BookStore`**: ese tipo exige `address`, y la mitad de este directorio es una casa cuya dirección no se publica — un `LocalBusiness` sin `address` es un local que no existe, y además declararía como comercio a un lugar que presta el salón sin cobrar. **Y no es `EventVenue`**, que se evaluó: suena más preciso y por eso mismo afirma de más —dice que el lugar *es* un salón de eventos, y un café que presta la mesa del fondo los martes no lo es—, que es el contra del § 9 escrito para una máquina; tampoco tiene propiedades propias ni resultado enriquecido que ganar. **`address` y `geo` salen solo si la dirección salió** (criterio 5 del PRD: «`direccion` ausente de la ficha implica ausente del JSON-LD»), y **no hay `priceRange`**: la condición no es un rango de precios (§ 7) (B-833) |
| `/guia/lugares` | `CollectionPage` + `ItemList`, la misma forma. No reusa el de los otros dos por el mismo motivo: los `item` se arman con la ruta de **su** entidad |
| ~~`/acerca`~~ | `Organization` con `name`, `url`, `logo`, `sameAs` (Instagram). **`/acerca` no existe** (B-234): el rol se repartió entre `/ayuda` y `/contacto`, y el `Organization` se emite en `/contacto` desde B-1122 (2026-09-24): `ORGANIZACION_DEL_SITIO`, con `sameAs` a Instagram y Cafecito y un `@id`; la forma y los descartes en D-925 |

No se usa `WebSite` + `SearchAction`: Google retiró el sitelinks searchbox y hoy
no hace nada.

> ✅ **Construidas las dos filas de arriba el 2026-09-02 (B-107).** Una sola
> función por caso, compartida entre las cinco páginas que la necesitan —
> `migasDeDetalle` (`detallePublico.ts`) y `coleccionSchema` (`hubsPublicos.ts`),
> que arma la home y los cinco hubs con la misma llamada— por el mismo motivo
> por el que este documento entero insiste en eso: escrita cinco veces sería la
> clase de bug de B-88 el día que una de las cinco quede afuera de un cambio.
>
> **Un caso que el diseño no anticipaba:** el segundo nivel del `BreadcrumbList`
> (el hub de tipo) no siempre existe. Un hub de `/tipo/{slug}` se emite si
> **alguna actividad publicada** usó ese tipo alguna vez (B-108), y una
> cancelada no entra a esa cuenta (D-159) — así que la miga de una cancelada
> cuyo tipo nadie más usa se resuelve con **dos** niveles (Agenda → título) y no
> tres, para no enlazar un `/tipo/{slug}` que el build nunca generó. Lo decide
> el lector (`contenidoDelSitio.ts`, campo `tipoTieneHub`), no la plantilla —
> D-140 de siempre—, con el mismo default `false` («no publiques un link que
> puede no existir») que ya usaban `cancelada` y `mesesConPagina`. Verificado
> contra un build real con el emulador.

### 5.6 `sitemap.xml` y `robots.txt`

```
sitemap.xml   →  /  ·  hubs (tipo, barrio, online, gratis)  ·  meses vigentes
                 ·  /pasadas  ·  /cartelera  ·  /suscribirse
                 ·  /ayuda  ·  /contacto
                 ·  cada /actividad/{slug} con <lastmod>

                 (los nombres corregidos contra las rutas reales — B-234;
                  la lista de verdad es RUTAS_FIJAS en src/lib/sitemap.ts,
                  y los hubs entran cuando existan — B-108)

robots.txt    →  User-agent: *
                 Disallow: /admin
                 Sitemap: https://{dominio}/sitemap.xml
```

- **`lastmod` sale de `updatedAt`**, que hoy **no está en la proyección**. Sin
  ese dato la única opción honesta es omitir `lastmod` (mejor que poner la fecha
  del build en todas las páginas: eso le enseña a Google que nuestras fechas
  mienten). Ver [§11.2](#112-cambios-a-topublicts).
- Se generan a mano en el build (dos endpoints estáticos), no con
  `@astrojs/sitemap`: las reglas de qué entra y qué no (90 días para pasadas, 30
  para canceladas, meses con 3 o más) son nuestras y no se expresan en la
  configuración del integrador.
- ~~**Todo esto necesita `site` en `astro.config.mjs`**, que hoy no está~~ —
  **`site` existe desde B-109** (D-165): sale de `SITIO`, la única aparición del
  dominio en el repo, y la config lo **importa** en vez de copiarlo.

> ✅ **Construido el 2026-09-02 (B-109).** Lo que salió distinto de este bloque,
> y todo con motivo:
>
> - **el `robots.txt` es un endpoint y no un archivo en `public/`**: su línea
>   `Sitemap:` lleva el dominio, y el dominio se escribe una sola vez;
> - **las URLs llevan barra final** (`rutaCanonica`), que es la forma que contesta
>   200 en Firebase — una entrada que apunta a un 301 es una URL menos rastreada;
> - **los hubs todavía no están en el sitemap** porque todavía no existen (B-108);
>   la lista de páginas fijas es explícita y un test exige que cada página del
>   sitio esté en ella **o** exceptuada con su motivo, así que la que nazca no
>   entra sola ni se olvida;
>
> ✅ **Y desde B-108 (2026-09-02) sí están.** Los dos temáticos entraron a
> `RUTAS_FIJAS` —son secciones fijas del sitio, como `/pasadas`— y los de tipo y
> barrio entran por su propia regla dinámica (`hubsOfrecidos`), la misma idea que
> ya usaban las actividades y los meses: se ofrecen los que tienen algo vigente, y
> el resto sale con `noindex` en vez de faltar del sitemap. `tests/sitemap.test.ts`
> fija que las dos señales no puedan separarse.
> - **la ventana de las canceladas se mide con `updatedAt` leído del documento
>   crudo**, que el lector pasa **al lado** de la proyección (`canceladasEditadasEn`):
>   es un predicado —decide si la URL entra— y no un dato de salida, así que
>   `updatedAt` sigue sin salir a ninguna salida. El razonamiento está en **D-166**;
> - `lastmod` **se omite**, tal cual lo dice este bloque, y el test lo fija para
>   que agregarlo con la fecha del build sea una decisión y no un descuido.
>
> ✅ **Y desde B-112 (2026-09-03), para las actividades, ya no se omite.**
> `lastmodDelSitemap` (`lib/sitemap.ts`) arma `{ ruta: AAAA-MM-DD }` a partir de
> `publicadasEditadasEn` — el mismo patrón que `canceladasEditadasEn`, un dato
> que viaja al lado de la proyección y no adentro de `toPublic` — y solo lo
> emite para una ruta que `rutasDelSitemap` ya ofrece: dos derivaciones de la
> misma selección no pueden discreparse. Los hubs, los meses y el resto de
> `RUTAS_FIJAS` siguen sin `lastmod`, tal como decía este bloque: no tienen una
> fecha de edición propia que declarar.

---

## 6. Filtros

Un solo `fetch` de `events.json` y todo en memoria del cliente (§2.5).

### 6.1 Cuáles, en orden de importancia

| # | Filtro | Control | Combina |
|---|---|---|---|
| 1 | **Búsqueda de texto** | input | Contra `searchText`, con `normalize()` (§6). Se parte la consulta en palabras y se exige que **todas** aparezcan (AND), como substring. `"cronica boedo"` encuentra la crónica de Boedo |
| 2 | **Cuándo** | select | `Próximas` (default) · `Este mes` · `Próximos 3 meses` · `Un mes puntual` · `Incluir las que ya pasaron` |
| 3 | **Tipo** | chips multi | OR entre los elegidos |
| 4 | **Dónde** | select + chips | `Presencial` (incluye híbrido) · `Online` (incluye híbrido) · y con presencial, chips de barrio (OR) |
| 5 | **Arancel** | chips multi | OR. `Gratis` y `A la gorra` primero, siempre |
| 6 | **Inscripción abierta** | toggle | Descarta lo que ya cerró |
| 7 | **Tipo de cursada** | toggle | `Solo ciclos` / `Solo encuentros únicos` |
| 8 | **Temas** (`tags`) | chips multi, en "más filtros" | OR |

**AND entre grupos, OR dentro de cada grupo.** "Taller o club de lectura, en
Boedo o Almagro, gratis" es la combinación que la gente espera y es la única que
no sorprende.

- Los chips salen de `opciones.*` del JSON (§4.4) **intersectados con lo que hay
  en el resultado actual**: un chip que da cero no se muestra. Cada chip lleva su
  número ("Taller 12").
- `Presencial` incluye `hibrido` y `Online` incluye `hibrido`, a propósito: una
  actividad híbrida sirve a los dos, y esconderla de ambos filtros es el peor
  resultado posible.
- El orden del listado es siempre por próxima sesión ascendente. **No hay
  selector de orden**: no hay un segundo orden que alguien pida (¿por precio? no
  hay precio; ¿por relevancia? es una lista de 40 cosas).
- Un contador vivo arriba ("12 de 38"), y un `aria-live="polite"` que anuncia el
  cambio para quien usa lector de pantalla.
- Cero resultados no es una pantalla vacía: dice qué filtro sacar primero
  ("probá sin el filtro de barrio") y ofrece el link al hub más cercano.

### 6.2 Estado en la URL

Los filtros se serializan a la query string y se escriben con
`history.replaceState` (no `pushState`: veinte toques de chip no son veinte
entradas del historial; solo abrir y cerrar el panel en móvil sí lo es).

```
/?q=cronica&tipo=taller,club-lectura&barrio=boedo&arancel=gratis,a-la-gorra&cuando=mes-2026-09
```

Sirve para compartir un filtro por WhatsApp, que es cómo circula esto. Y la home
canoniza a `/` sin query para que esas URLs no compitan en el índice
([§5.1](#51-etiquetas-por-tipo-de-página)).

### 6.3 Con JavaScript apagado — el listado híbrido

El §2.3 pide SSG por SEO y el §2.5 pide filtrado en el cliente. Las dos cosas
conviven así:

> **El HTML es la verdad; `events.json` es el índice.**

1. El build renderiza en HTML **todas** las tarjetas vigentes, cada una con sus
   datos de filtrado en atributos (`data-tipo`, `data-barrio`, `data-arancel`,
   `data-inicio`, `data-ciclo`, `data-id`).
2. Sin JavaScript: se ve la lista completa, ordenada y agrupada por mes; los
   filtros no se pintan; y "Explorá por" —links reales a los hubs— es la
   navegación. **Nada del contenido depende de JS.** Google también ve esto.
3. Con JavaScript: la island monta los controles y, en `requestIdleCallback`,
   baja `events.json`. El filtrado **muestra y oculta las tarjetas que ya están
   en el DOM** por `data-id`; el JSON sirve para la búsqueda de texto (que
   necesita `searchText`, que no se imprime en el HTML), para los contadores de
   los chips y para el orden.
4. Lo único que la island **renderiza** son las tarjetas que no están en el HTML:
   las actividades pasadas, cuando el usuario pide incluirlas. Para eso hay un
   `<template>` en la página con el markup de la tarjeta, que la island clona.
   **Una sola definición del markup de la tarjeta**, en el componente Astro; no
   hay una versión React que se desincronice.

Esto también resuelve el peor defecto del patrón "island que re-renderiza todo":
que la lista parpadee y se reemplace a sí misma después de hidratar.

Si el `fetch` falla (offline, CDN caída), los controles quedan deshabilitados con
un aviso chico y la lista completa sigue ahí. Nunca una pantalla vacía.

### 6.4 Fechas en el cliente

Todo lo que se formatea, en el build y en la island, con
`Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })`.
Las fechas del JSON son ISO en UTC; un teléfono con el reloj en Madrid tiene que
ver la hora de Buenos Aires, porque la actividad pasa en Buenos Aires. Es la
trampa 1 aplicada al frontend.

### 6.5 El banner de una ciudad — B-961

Cuando el filtro **Ciudad** tiene marcada una ciudad que tiene banner, arriba del
listado aparece una imagen que lleva al sitio del emprendimiento de **quien
publica esa ciudad** en la agenda (hay un rol `publicador` con su ciudad en el
claim, B-919). Cuatro decisiones adentro:

1. **Es por ciudad, no por Mar del Plata.** Los banners son datos —una fila por
   ciudad en `src/lib/bannerDeCiudad.ts`— y no una condición en el marcado. El
   mecanismo es «la ciudad que se está filtrando»: la segunda ciudad es una fila
   más, y apagarlos todos es vaciar la lista.
2. **La ciudad se compara en slug.** El eje `ciudad` filtra por `sede.ciudad`,
   que es texto libre: «Mar del Plata» y «mar del plata» son dos valores
   distintos del filtro y los dos tienen que encontrar el mismo banner. Se
   normaliza con `slugDeCiudad`, la misma función con la que se escribe
   `ciudades[]` en el documento (B-919). Comparar contra el texto crudo sería un
   banner que desaparece el día que alguien carga una sede con otra mayúscula, y
   sin que nada falle.
3. **No es publicidad, y por eso no lo dice** — decisión del dueño
   (2026-09-15), después de que la primera versión lo rotulara «Publicidad» y le
   pusiera `rel="sponsored"`. No es espacio vendido: es el proyecto de quien
   publica esa ciudad, así que declararlo como aviso pago —a quien mira, o a
   Google, que es lo que significa `sponsored`— sería afirmar algo que no es
   cierto. Queda `rel="noopener"` y abre en pestaña nueva: quien filtró no pierde
   el filtro que armó. Sin rótulo, lo que lo identifica es la forma —caja con
   borde, ancho completo, separada del listado— y el texto alternativo de la
   imagen, que es también lo que anuncia la región a un lector de pantalla. **Si
   algún día se vende un espacio, el rótulo y el `sponsored` vuelven, y eso es
   otra decisión: no alcanza con agregar una fila.**
4. **Dos archivos, no uno** (`<picture>`, corte en 40rem): una franja apaisada de
   **2400 × 600** para escritorio —la columna de contenido mide 1080px— y una
   compacta de **1200 × 900** para el teléfono. La misma pieza en los dos lugares
   o se ve ilegible achicada a 360px o desperdicia media pantalla estirada.

   > **Esas son las medidas que se le piden a quien manda el arte; lo que se
   > declara en la fila es lo que el archivo mide de verdad** (B-962). La primera
   > apaisada llegó en 1600 × 400 —la relación 4:1 es la correcta, el ancho no— y
   > se aceptó: es tipografía sobre fondo liso, que es lo que menos sufre un ancho
   > corto. `ancho`/`alto` están en el marcado para **reservar el espacio** (§CLS),
   > así que escribir ahí 2400 × 600 sobre un archivo de 1600 × 400 haría que el
   > navegador reserve un alto que la imagen no tiene. Por eso el test compara la
   > **relación de aspecto** y no las medidas: lo que evita es que se deforme.

**Solo existe con JavaScript**, y no es una omisión: sin la island no hay filtro
puesto: la lista del build no tiene ninguna ciudad elegida. El efecto lateral es
bueno — la imagen no se baja nunca para quien no filtra por esa ciudad.

Los dos archivos viven en `public/banners/` y **la fila se declara en el mismo
cambio que las imágenes** —así entró la de Mar del Plata el 2026-09-18, B-962—: `tests/banner-de-ciudad.test.ts` exige que cada `src`
declarado exista en disco, porque nada del build mira `public/` y un `src` con un
typo sale a producción en verde. Ese chequeo **se prueba a sí mismo** contra
banners de mentira, porque con la lista vacía un `it.each` no registra ningún
caso y el bloque pasaría sin ejercitar una sola aserción — hallazgo del
`auditor-trampas` sobre este mismo cambio.

**Es la única imagen de `src/components/publico/` junto con el visor de la
galería, y está declarada:** `tests/listado-del-sitio.test.ts` prohíbe `<img>` en
esa carpeta (D-146, «el listado es puramente tipográfico») y el banner figura en
su lista de exclusiones con el motivo escrito. No contradice D-146: esa decisión
es sobre **las filas** —sin portada, sin miniatura, para sacar la textura de
plataforma— y el banner no es una fila ni sale de ninguna actividad. Una fila con
imagen sigue prohibida. (Ese barrido enumeraba con `git ls-files` a secas, así que
no veía un componente todavía sin `git add` — o sea que pasaba en verde justo en
la corrida que tenía que hablar. Se le sumó `--others --exclude-standard`, la
lección de B-826; el resto de los barridos de clase sigue con el problema y es
B-964.)

**Y está en el índice de salidas** (`docs/07-seguridad.md` salida 1, la ficha del
`auditor-privacidad` y el skill `campo-nuevo`), como octavo productor de la mitad
HTML de la home. No porque publique datos —no recibe ni un campo de ningún
documento— sino porque agregar una fila es **una URL de un tercero y una frase
nuevas en una página indexada**, y ese diff tiene que disparar la auditoría.

**El `href` no pasa por `urlSegura`** porque lo escribe quien tiene commit y no un
formulario; lo que sostiene esa premisa es el chequeo de `https:` del test. El día
que un banner se cargue desde el panel, tiene que pasar por el saneador.

**El clic se mide** (B-963): `clic_banner_ciudad`, con la ciudad en slug y nada
más, desde el `onClick` del componente. Una ciudad nueva en `BANNERS_DE_CIUDAD`
tiene que sumarse también a `CIUDADES_CON_BANNER` de `analyticsSitio.ts`;
`tests/analyticsSitio.test.ts` lo exige. Detalle en
[`16-analitica-del-sitio.md` § 7.7](16-analitica-del-sitio.md#77--el-cuarto-evento-propio-el-banner-de-una-ciudad-b-963) (D-950).

---

## 7. Los casos incómodos

| Caso | Qué se hace |
|---|---|
| Ya pasó | Sale del listado, conserva la página, cambia el CTA. [7.1](#71-una-actividad-que-ya-pasó) |
| Ciclo empezado al que todavía se puede entrar | Se muestra como vigente, con la próxima fecha y el aviso "ya empezó". [7.2](#72-un-ciclo-en-curso) |
| Actividad cancelada | La página sobrevive, marcada, con `EventCancelled`. [7.3](#73-una-actividad-cancelada) |
| Una sesión cancelada de ocho | Tachada en la lista, fuera del cálculo de "próximo". [7.4](#74-una-sesión-cancelada-de-ocho) |
| Ciclo de 8 encuentros en el listado | Una tarjeta, nunca ocho. [7.5](#75-un-ciclo-en-un-listado) |
| Sin imagen | Tarjeta tipográfica, no un rectángulo gris. [7.6](#76-una-actividad-sin-imagen) |
| Todo lo demás | [7.7](#77-el-resto-de-la-lista) |

### 7.1 Una actividad que ya pasó

"Pasó" = **todas** sus sesiones no canceladas terminaron.

- Sale del listado por defecto, de los hubs y de las páginas de mes.
- **Conserva su página, indefinidamente.** Está linkeada de Instagram, de un
  mail, de un grupo de WhatsApp, y está en el índice de Google (trampa 10).
- La página cambia: franja "Esta actividad ya pasó", el CTA de inscripción
  **desaparece** y en su lugar van "Ver otros talleres", "Seguí a Casa Brandon"
  y "Toda la agenda". El bloque de encuentros muestra todas las fechas
  atenuadas.
- **Desde B-253 esa franja es una sola y sirve para los cuatro estados** —cancelada,
  ya pasó, inscripción cerrada, cupo completo— con una prioridad entre ellos decidida
  en el view-model (`detalle.aviso`), del más irreversible al menos. Los cuatro pueden
  valer a la vez, y apilarlos es la forma de que no se lea ninguno. El cupo completo
  avisa pero **no** cierra el canal (D-127).
- **El CTA se decide por fecha, no por `inscripcion.abierta`.** `abierta` solo
  mira `cierra`: una actividad sin fecha de cierre queda `abierta: true` para
  siempre y mostraría "Anotate" en un taller de hace un año.
- Sale del sitemap 90 días después de la última sesión. Sin `noindex`: sigue
  siendo la mejor respuesta a quien busca ese taller por nombre.
- Aparece en `/pasadas` para siempre.

> ✅ **«Ver otros talleres», construido el 2026-09-24 (B-1794, D-1091).** Va en el
> `<nav>` «Seguir mirando» del pie de la página, en el lugar del enlace al mes
> —que en una pasada viene en `null` a propósito—, y sale del view-model
> (`DetallePublico.masDelTipo`), no de la plantilla. Tres desvíos del texto de
> arriba, los tres a propósito: dice **«Más talleres»** y no «Ver otros», porque
> el plural del hub no trae género y «otros presentaciones» está mal; aparece
> **solo si el hub del tipo se ofrece** —tiene algo vigente, el corte de
> `hubsOfrecidos` que usan la tira de la home y la del `/404` (B-1800)—, mientras
> el segundo nivel del `BreadcrumbList` sigue con `tipoTieneHub`, el hub emitido
> (D-1115); y **no hay un equivalente por barrio**: el
> §7.1 no lo pide y el renglón «Dónde» de la ficha ya enlaza el hub del barrio
> (B-951). «Seguí a Casa Brandon» no se agregó al `<nav>`: el Instagram de quien
> organiza ya está enlazado en la ficha.

> ✅ **Las dos cosas, construidas el 2026-09-02 (B-109).** Y son una sola: la
> entrada del sitemap vence a los 90 días, así que a partir de ese día `/pasadas`
> es el **único** link interno que le queda a esa página. La ventana se mide desde
> `hasta` —la última sesión no cancelada— y una actividad **sin ninguna fecha
> usable entra igual**: no hay reloj contra el que medirla y excluirla sería
> decidir que es vieja sin ningún dato que lo diga.

### 7.2 Un ciclo en curso

Un club de lectura que arrancó el 3 y va hasta el 22 de octubre, al que todavía
se puede entrar.

- **Es vigente**: tiene sesiones futuras. Ordena por su **próxima** sesión.
- La tarjeta dice: `Ciclo de 8 encuentros · empezó el 3 de sep · próximo mié 24`.
  Decir solo "empieza el 3 de septiembre" en octubre es información falsa.
- **Antes de empezar** (roadmap 1.6, 2026-10-06): si el primer encuentro de un ciclo
  cae en los próximos siete días y se puede anotar —inscripción abierta, sin cupo
  completo—, la tarjeta dice «**Empieza hoy / mañana / el jueves**» (`empiezaPronto`).
  **Solo con el reloj del navegador**: lo pinta la fila cuando la dibuja una island
  (`enVivo`: la home y «Mis favoritos»), nunca el HTML del build, que lo diría viejo
  al día siguiente. Un evento de una sola fecha no lo lleva (el bloque de fecha ya lo
  dice), y no dice «quedan lugares», que no sabemos.
- El aviso "**Ya empezó — se puede entrar**" se muestra cuando quedan sesiones
  **y** la inscripción está abierta. Eso último es lo más cerca que estamos del
  dato real: hoy no hay un campo que diga "acepta incorporaciones tardías", y
  `inscripcion.cierra` posterior a la primera sesión es exactamente la forma en
  que el dueño lo expresa hoy. **Y así queda: la decisión 5 de
  [§11.1](#111-decisiones-del-dueño) se resolvió el 2026-09-16 por la negativa**
  (D-723) — la deducción es fiel a cómo se carga, y el aviso que sale de ella se
  lee bien. El campo explícito vuelve con un caso real donde la deducción mienta.
- El `EventSeries` mantiene `startDate` en la fecha original de arranque y los
  `subEvent` pasados con su fecha. No se reescribe la historia para que parezca
  que empieza ahora.

### 7.3 Una actividad cancelada

Es el caso que más se puede hacer mal, y la decisión menos obvia del documento.

El camino ingenuo: el build pide `estado == 'publicado'`, la cancelada no
aparece, su página no se genera, y la URL que estuvo tres semanas en Instagram y
en Google **devuelve 404**. La persona que pregunta "¿se hace o no se hace?"
recibe "no existe", que es la peor respuesta posible: da a entender que el
problema es suyo.

**Decisión: el build también trae `estado == 'cancelado'` y genera su página**,
si esa actividad **estuvo publicada alguna vez**.

- La página se genera con la franja `CANCELADA` arriba, sin CTA de inscripción,
  con el texto y las fechas intactos, y `eventStatus: EventCancelled` en el
  JSON-LD (que es justo lo que Google pide: página que sigue viva, evento marcado
  como cancelado; un 404 no le comunica nada).
- **No entra a `events.json`** ni al listado ni a los hubs ni a `/pasadas`: no es
  algo a lo que se pueda ir. Solo existe para quien tiene el link.
- Sale del sitemap 30 días después de cancelarse.

  > ✅ **Construido el 2026-09-02 (B-109), con el criterio de la fecha escrito en
  > D-166.** «Cuándo se canceló» no es un dato del modelo, así que la ventana se
  > mide con **`updatedAt`**: cualquier edición posterior corre el reloj hacia
  > adelante, o sea que la URL se queda un poco más de tiempo — el lado inofensivo
  > del error. El dato lo lee el lector del documento crudo y viaja **al lado** de
  > la proyección, como predicado: no se emite en ninguna parte, y por eso
  > `updatedAt` sigue sin salir a ninguna salida.
- **"Estuvo publicada alguna vez"** no es un dato del modelo. Dos salidas:
  agregar `publicadaAlgunaVez: boolean` (explícito, correcto) o, mientras no
  exista, usar la heurística de que **alguna sesión tenga `calendarEventId`**: el
  sync solo crea eventos de Calendar para actividades publicadas (§7.3 del
  `CLAUDE.md`), así que su presencia prueba que estuvo publicada. La heurística
  la puede leer el build (trabaja sobre el documento crudo, antes de proyectar) y
  alcanza para arrancar; el campo explícito es lo que hay que decidir.

  > ⚠️ **La heurística de este punto NO sobrevive en producción — B-110, D-159.**
  > El razonamiento es correcto y el dato se borra solo: al pasar a `cancelado`,
  > `syncCalendar` borra los N eventos y **escribe `calendarEventId: null` de
  > vuelta en cada sesión** (`reponerIds`, B-80). Para cuando el build lee el
  > documento, la prueba que este punto pedía ya la borró el propio sync — con esa
  > heurística sola, B-110 no habría generado ni una página.
  >
  > Lo que sí sobrevive es el **historial** (§12 del `CLAUDE.md`): cancelar es un
  > cambio de contenido, así que `guardarVersion` deja una versión cuyo
  > `documento.estado` es `'publicado'`, y una actividad que nunca lo estuvo no
  > puede tener ninguna. `estuvoPublicada` (`contenidoDelSitio.ts`) prueba primero
  > el `calendarEventId` —es gratis y a veces alcanza— y si no, consulta la
  > existencia de esa versión con `.limit(1).select()`, sin traer ningún campo.
  > El campo explícito sigue siendo lo correcto y queda en **B-285**.
- Una actividad que nace y muere en `cancelado` no genera nada. Nunca estuvo
  pública y publicarla ahora sería filtrar un borrador.

### 7.4 Una sesión cancelada de ocho

- En la lista de encuentros: tachada, con la palabra "Cancelado" y sin link.
- **Fuera del cálculo de "próximo encuentro"** y de "ya pasó": ocho sesiones con
  la última cancelada tienen siete fechas reales.
- `subEvent` con `eventStatus: EventCancelled`, con su fecha original.
- El evento de Calendar ya se borra (§7.3 del `CLAUDE.md`): el sitio y el
  calendario dicen lo mismo por caminos distintos.
- La tarjeta del listado **no** menciona sesiones canceladas. Es ruido para
  decidir; está en el detalle.

### 7.5 Un ciclo en un listado

Una actividad, una tarjeta (§2.2). Sin excepciones y en todas las vistas.

- La **clave de orden** de un ciclo es su próxima sesión no cancelada. Si no hay,
  la última que hubo (y entonces está en `/pasadas`).
- La tarjeta agrega una línea: `Ciclo de 8 encuentros · 3 sep – 22 oct`.
- **En una página de mes**, un ciclo que cruza dos meses aparece en los dos, y en
  cada uno muestra *las fechas de ese mes*: `/agenda/2026-09` dice "4 encuentros
  en septiembre, del 3 al 24". Es la misma tarjeta con el subtítulo recalculado,
  no una tarjeta distinta.

  > ⚠️ **Construido en B-113 y con el total adelante — D-155.** La frase quedó
  > «Ciclo de 8 encuentros · 4 en septiembre, del 3 al 24»: el literal de arriba
  > pierde cuántos encuentros tiene el ciclo, que es el dato con el que alguien
  > decide si se anota. Lo que sí se cumple entero es la mitad importante — la
  > misma fila, el subtítulo recalculado, y las fechas, el bloque de fecha y el
  > orden de la página salen del **recorte al mes** y no del ciclo entero.
- En el filtro por mes desde la home, igual: un ciclo matchea el mes si alguna
  sesión cae ahí.
- `esCiclo: true` con una sola sesión: se confía en el flag (el dueño puede estar
  cargando el primer encuentro de un ciclo que sigue) pero se escribe "1
  encuentro", no "Ciclo de 1 encuentro".
- `esCiclo: false` con tres sesiones: se muestran las tres fechas sin llamarlo
  ciclo. El flag manda para el vocabulario; los datos, para las fechas.

### 7.6 Una actividad sin imagen

> ⚠️ **Y se volvió a dar vuelta el mismo día — ver D-146.** Hoy **el listado no
> tiene imagen bajo ninguna forma**: ni foto real ni portada generada. O sea que la
> viñeta original vuelve a ser cierta en su conclusión —no hay hueco que llenar—
> pero por otro motivo: no es que la tarjeta sin imagen se adapte, es que **ninguna
> entrada del listado lleva imagen**, y eso es una decisión de forma («el listado es
> puramente tipográfico»), no una respuesta a que falte la portada. La foto **sí**
> sigue en la página de detalle —entera desde D-147, ya no recortada— y desde B-265
> también en `/cartelera`, que es una página **de** imágenes: ahí una actividad sin
> imagen simplemente no aparece.

> ⚠️ **La primera viñeta se revirtió el 2026-08-31 — ver D-142.** Hoy la tarjeta sin
> imagen **sí** tiene portada: generada, con el título sobre el color del tipo. El
> argumento de abajo era correcto para la tarjeta horizontal de una columna, donde
> los dos ritmos conviven; en una grilla las celdas tienen el mismo alto y la mitad
> sin portada queda mocha. Lo que **no** cambió es lo que la viñeta rechazaba: no hay
> placeholder gris, ni ícono, ni iniciales, ni foto de stock.

**El caso es `imagenes: []`, la lista vacía — no `imagenUrl: null`.** El campo
único que este documento diseñaba lo reemplazó `imagenes: Imagen[]` con un flag
`portada` en la primera tajada de **B-167** (**D-125**), y sigue en el tipo solo
como `@deprecated` para leer los documentos viejos: nada nuevo lo escribe. La
lista vacía es frecuente y no es un error.

- **La tarjeta no reserva el espacio de la imagen.** No hay placeholder gris, ni
  ícono, ni iniciales: el texto usa todo el ancho y el título sube un tamaño. La
  lista queda con dos ritmos de tarjeta, y está bien: es una lista de papel, no
  una grilla de Instagram.
- La página de detalle simplemente no tiene imagen. La ficha ya es lo primero,
  así que no queda ningún hueco.
- **`og:image`**: la imagen estática por tipo (§5.1). Es el único lugar donde la
  ausencia de imagen realmente dolía —un link sin preview en Instagram no se
  toca— y se resuelve con cinco archivos.
- Nunca una foto de stock: prometer una foto que no es de la actividad es peor
  que no tener foto.

**El caso vecino, que es nuevo: una actividad *con* imagen y *sin* miniatura**
(D-210). Pasa en la ventana entre que el panel sube el archivo y
`optimizarImagen` lo procesa, y en cualquier corrida del trigger que falle. La
respuesta es la misma que arriba —no inventar—: el afiche sale **sin** `srcset`,
o sea con el original solo. Pesa más y se ve igual, y se corrige solo en el
rebuild siguiente. Lo que **no** se hace es poner la URL que le correspondería:
un candidato de `srcset` que da 404 deja la imagen rota, que es peor que una
imagen pesada y es lo que costó D-210.

### 7.7 El resto de la lista

| Caso | Qué se hace |
|---|---|
| Una sesión está pasando **ahora** | "Está pasando ahora" en el detalle. Es cosmético y solo se puede calcular en el cliente: el HTML del build lo diría mal a los cinco minutos. La island lo pinta; sin JS no aparece |
| Inscripción cerrada, actividad futura | Se muestra, con "Las inscripciones cerraron" en vez del CTA, y la fecha de cierre. Sigue sirviendo saber que existe (y que el año que viene se repite). Sin `offers` en el JSON-LD |
| `requiere: false` | No hay botón. "Entrada libre, no hace falta anotarse" |
| Sin `cupo` | No se dice nada. No se inventa "cupos limitados" |
| Descripción de 4000 caracteres | Completa en el detalle, con ancho de lectura (~70 caracteres por línea). En la tarjeta, el `resumen` |
| Descripción de 20 caracteres | La `meta description` cae al formato armado (`{Tipo} · {fecha} · {lugar} · {arancel}`), que es más útil que una frase trunca |
| Descripción con un link pegado | Clickeable en la página de detalle desde B-980 (solo `http(s)://` explícito, `nofollow`); en Calendar, JSON-LD y `meta` sigue en texto plano, a propósito. Un link de reunión pegado se reemplaza por un aviso (D-1036). Ver D-1035 y [§11.1](#111-decisiones-del-dueño) |
| Sesiones desordenadas en el array | El build ordena por `inicio`. Nadie más lo asume |
| Actividad publicada **sin** sesiones | No se genera nada y el build lo avisa por consola con el slug: es un dato incompleto, no un caso de diseño |
| `sede: null` en una presencial | Se muestra "Lugar a confirmar" y **no se emite `Event`**: Google pide `location` obligatorio, y un `Place` inventado es peor que no tener datos estructurados |
| `sede.geo` sin cargar | El link "ver en el mapa" se arma con el texto de la dirección, como ya hace `construirLinkMapa` |
| Barrio cargado en minúscula ("boedo") | El hub se titula con el label de `/opciones/barrio` tal como está. Es **B-05**: mientras las etiquetas no se normalicen, el `h1` de `/barrio/boedo` va a decir "boedo". El sitio no lo capitaliza por su cuenta: eso taparía el problema en un solo lugar y dejaría el calendario público diciendo otra cosa |
| Dos actividades con títulos casi iguales | Nada especial: el slug es único e inmutable (trampa 10) |
| El mail de inscripción cosechado por bots | El §5.1 ya lo advierte. El diseño lo saca de `events.json` ([§3.1](#31-la-frontera-de-privacidad-es-topublic-y-el-listado-recorta-todavía-más)), lo que reduce el lote pero no lo esconde. La recomendación operativa sigue siendo la del §5.1: dirección de trabajo, no personal |

---

## 8. Mobile

Es el caso por defecto, no la adaptación: la mayoría entra del teléfono desde un
link de Instagram, dentro de un navegador embebido.

- **Una columna siempre.** Nada de grilla de dos tarjetas en 375px.
- **El panel de filtros es una hoja inferior.** *(Hecho — **B-238**, 2026-09-03;
  la base sobre la que se construyó, y por qué, está en **D-143**.)* En la home,
  en móvil, se ve el buscador y un botón `Filtros (2)` con la cantidad activa; el
  resto de los controles viven en una hoja que sube desde abajo, con `pb-segura`
  para la barra de gestos y un botón "Ver N actividades" que la cierra. Abrir la
  hoja **sí** hace `pushState`: el botón atrás del teléfono la cierra en vez de
  sacar a la persona del sitio, con `Escape` y el click en el fondo por el mismo
  camino (`useCapaModal`, compartido con las dos capas del panel desde este
  mismo ítem — `src/lib/capaModal.ts`).
- **Chips en una fila con scroll horizontal** y desvanecido al borde. Nunca cuatro
  filas de chips comiéndose la pantalla.
- **CTA fijo abajo en el detalle**, con `pb-segura`. Es el único elemento fijo del
  sitio. ~~desde que el botón original sale de la pantalla~~ — esa cláusula obliga a
  medir el scroll, o sea JavaScript en la única página con presupuesto de 0 KB, y
  **D-145** cambió la regla en vez de la herramienta: en el teléfono el botón del flujo
  no se pinta y la barra es el único CTA, así que no hay nada que medir. Es `fixed` y
  no `sticky` porque ~~el `overflow-x-hidden` del `body` rompe `sticky` en
  silencio~~ **— ese motivo caducó, B-261.** El `body` pasó a `overflow-x: clip` con
  **B-259**, que recorta igual y **no** crea contenedor de scroll, así que `sticky`
  volvió a estar disponible. La barra sigue siendo `fixed` y eso no es un olvido:
  cambiarla son dos piezas y no una clase —el aire del pie (`<style is:global>` de
  la ruta) es la otra mitad de D-145— y `fixed` funciona. Lo que sí quedó fijado es
  el hecho, en `tests/detalle-visual.test.ts`: el invariante condicional de D-145
  dejó de oponerse solo, que es para lo que se escribió condicional.
- Blancos táctiles de `var(--spacing-touch)` (44px), que ya está definido; los
  `input` a 16px en pantallas chicas, que ya está resuelto en `global.css` (iOS
  hace zoom por debajo de eso y no vuelve).
- **Nada depende de `:hover`.** Todo estado tiene su forma visible sin puntero.
- Las imágenes con `loading="lazy"`, `decoding="async"` y `width`/`height`
  declarados: sin eso la lista salta mientras carga y se toca la tarjeta
  equivocada.
- Fechas cortas en móvil (`mié 24 sep · 19:00`) y largas de `sm` en adelante.
- El navegador embebido de Instagram no tiene barra de direcciones ni "compartir"
  cómodo: en el detalle va un botón "Compartir" que usa `navigator.share` si
  existe y copia el link si no.
  > **Desvío (roadmap 1.1, 2026-09-28):** es un **link** «Compartir por WhatsApp»
  > (`wa.me` con el título y la dirección) y no un botón con `navigator.share`:
  > el presupuesto de abajo dice 0 KB de JavaScript para el detalle, y un link anda
  > en el navegador de Instagram sin script. Junto a él, **«Agendar este
  > encuentro»** en cada encuentro que puede pasar y en la ficha: el link a la
  > plantilla de Google Calendar y un `.ics` de un solo evento que genera el build
  > (`src/lib/agendarEncuentro.ts`). Es la salida 33 de `07-seguridad.md`.
  >
  > **Y la invitación al correo (roadmap 4.4):** en la ficha, abajo de «Compartir»,
  > «¿Querés que te llegue lo de cada semana? Anotate al correo», que lleva a la
  > sección de alta de `/suscribirse` (`RUTA_ALTA_AL_CORREO`). La misma línea va al
  > pie de «Mis favoritos». Es un **link y no un segundo formulario**: una sola
  > promesa escrita, un solo `<form>` que postea a Mailchimp (`invitacionAlCorreo`,
  > en `boletinDelSitio.ts`). No aparece mientras la lista no exista.
- Presupuesto: **la página de detalle, 0 KB de JavaScript**. La home, solo la
  island de filtros.

---

## 9. Rendimiento y cache

| Recurso | `Cache-Control` | Por qué |
|---|---|---|
| `/_astro/**` | `max-age=31536000, immutable` | ya está: llevan hash |
| HTML | `no-cache` | ya está: revalida en cada visita, así un rebuild se ve |
| `/events.json` y `/pasadas.json` | `no-cache` | **cierra B-37.** No lleva hash en el nombre y cambia en cada rebuild. Un `max-age` corto haría que la lista del JSON contradiga al HTML |
| `**/*.ics` | `no-cache` | **roadmap 1.1.** El `.ics` de un encuentro tiene URL fija (el id de sesión no cambia) y su contenido cambia si se edita la fecha o la sede: sin esto, alguien podía agendarse el horario viejo desde la caché. Lo señaló el `auditor-trampas` |
| `/og/*.png` | `max-age=31536000, immutable` | archivos fijos del repo |

La island pide `/events.json?v={VERSION_APP}` — la misma versión que estampa el
build. Con `no-cache` no hace falta para el CDN, pero blinda contra un
intermediario mal configurado que sirva el JSON del build anterior contra el HTML
del nuevo, que es la única forma de que el sitio se contradiga consigo mismo.

**Desde el roadmap 5.4 hay otro lector en el panel:** el formulario pide
`/events.json?t=<ahora>` con `no-store`, una vez cada 15 minutos por pestaña, para
avisar posibles duplicados (`src/components/admin/useIndicePublicado.ts`). No usa
`VERSION_APP` porque no es un pedido del sitio: comparte la promesa de frescura del
correo semanal (D-801), no la del cache del listado.

Otras reglas:

- Fuentes: ya vienen de Google Fonts con `preconnect` y `display=swap` en
  `Base.astro`. No vale la pena self-hostear todavía.
- **Hay dos clases de imagen y no una, y el consejo de abajo vale solo para una.**
  Desde la segunda tajada de **B-167** una `Imagen` puede ser **propia** —subida
  desde el panel, con `storagePath`, `ancho` y `alto`— o **externa** (Instagram,
  Drive, un link que pegó quien organiza), y se distinguen por `origen`.
  - La **externa** es la que este bloque describía: no se optimiza en el build
    porque no la controlamos, y se le pone `referrerpolicy` más un `onerror` que
    la esconde, porque una imagen rota es peor que ninguna. Y **puede caerse
    mañana** sin que nos enteremos, que es el riesgo que el §7.6 nombraba para
    todas las imágenes y hoy es de la mitad de los casos.
  - La **propia** vive en nuestro Storage, así que no se cae sola, y **trae sus
    medidas**: `ancho` y `alto` son exactamente lo que hace falta para reservar
    el hueco con `aspect-ratio` y que la página no salte al cargar. **Ojo con
    dónde entra eso:** hoy `src/lib/eventsJson.ts` recorta el índice a una sola
    URL —`imagenUrlDe`, que desde B-860 filtra con `imagenesPublicables` y sanea
    con `urlSegura`, y conserva el nombre del diseño a propósito; ver su
    docblock— y **no lleva las medidas**. No está
    roto; pero el día que una tarjeta las quiera, el campo tiene que entrar al
    índice, y eso es agrandar una salida pública: pasa por el fixture de
    centinelas como cualquier otro campo nuevo. Y **la recompresión sigue sin
    existir** (B-220, DEC-7d), así que hoy se sirve el original: es B-266 y
    B-300.
- La home no bloquea nada esperando `events.json`: el HTML ya está completo.
- **El costo de la island del detalle, medido contra `dist/` el 2026-09-04**
  (**B-720**, **D-430**). Es la primera de esa página, así que el número hay que
  tenerlo escrito y no estimado:

  | Pieza | Sin comprimir | gzip |
  |---|---|---|
  | `client.*.js` — el runtime de React | 186.619 | **58.536** |
  | `VisorDeGaleria.*.js` — el componente | 2.713 | **1.279** |
  | el `<astro-island>` + su runtime inline, dentro del HTML | 3.808 | (va con el HTML) |
  | **total de JS nuevo** | **189.332** | **59.815** |

  Los dos vecinos que lo ponen en escala, los dos de esta misma página: el HTML
  de una página de detalle con tres imágenes pesa **24.847** sin comprimir
  (6.752 gzip), y el `gtag.js` que D-251 aceptó acá pesa **155.578 gzip** — o
  sea que la island es el **38 %** del tag de analítica que ya está aprobado, y
  ~9 veces el HTML.

  Tres cosas lo abaratan y son parte de la decisión, no optimizaciones
  posteriores: **`client:idle`** (no compite con el LCP de la portada, y el
  respaldo mientras no hidrata es el enlace al archivo), **la island no se monta
  si la actividad no tiene imágenes** (16 de 46 publicadas, medido el
  2026-09-02: esas páginas siguen en cero bytes de framework), y **las imágenes
  no viajan como props** (§4.3), así que el HTML no crece con la galería.

  Lo que **no** se hizo, dicho para que no parezca olvido: escribir la capa en
  JavaScript a mano habría costado ~2 KB en vez de 58, y se descartó porque
  duplicaba `lib/capaModal.ts` —el cableado de foco, `Escape` y scroll que ya
  tienen las otras tres capas del repo— y esa duplicación es la clase de bug que
  ese archivo existe para cerrar (su docblock cuenta el caso: dos copias, una
  con el arreglo y la otra sin él).

---

## 10. Accesibilidad

Lo mínimo que no se negocia, y que además es lo que el buscador lee:

- Un solo `h1` por página, y jerarquía sin saltos.
- Link "Saltar al listado" como primer elemento enfocable.
- La tarjeta es un `<a>` con nombre accesible completo (título + fecha + lugar),
  no "leer más".
- `<time datetime="…">` en toda fecha.
- Los chips son `<button aria-pressed>`, no `div`s con `onclick`.
- El contador de resultados en un `aria-live="polite"`.
- La hoja de filtros de móvil cierra con `Escape`, con el botón y tocando el
  fondo, y **atrapa el foco**. Es la deuda que quedó abierta en **B-14** y
  **B-64** en el panel; en el sitio público se hace bien de entrada, y ese
  componente puede después resolver las dos.
- **La capa de la galería del detalle es la segunda capa del sitio** (**B-720**),
  y usa el mismo cableado (`useCapaModal`): foco atrapado, `Escape`, scroll de
  atrás frenado, y el foco de vuelta al enlace que la abrió. Lo propio de ésta,
  que es lo que una capa de imágenes hecha a medias se olvida:
  - **← →** para recorrer, y el contador («2 de 3») en un `aria-live="polite"`:
    con `alt=""` en las secundarias (D-168), ese contador es lo **único** que le
    dice a quien no ve la foto nueva que la flecha hizo algo.
  - Los abridores son enlaces de verdad con **nombre accesible propio**
    (`rotuloDeAmpliar`): un enlace alrededor de un `alt=""` se anunciaría sin
    nombre, que era la objeción con la que D-168 rechazaba el lightbox.
  - Los controles van **calados en papel** y con subrayado, no en el acento:
    sobre `tinta`, `acento` da **2,57:1** y no pasa AA, así que la señal de «esto
    se toca» no puede depender del color ahí.
  - El botón atrás del teléfono cierra la capa en vez de salir del sitio, igual
    que la hoja de filtros (§8) y con el mismo hook.
  - Sin animación: no hay nada que `prefers-reduced-motion` tenga que apagar.
  Todo eso se verifica ejecutando el componente, en
  `tests/visor-de-galeria.render.test.tsx` — un test de fuente sobre este tipo de
  cableado da falso verde (la lección de B-202).
- Foco visible en todo lo enfocable, con el acento.
- Contraste: **medido en B-227**, y la respuesta a la pregunta abierta es que el
  acento se puede usar en texto chico.

  **Los números de abajo se remidieron el 2026-08-31**, después de que D-141 tocara la
  paleta —el acento se profundizó a terracota— y B-253 sumara superficies. Los de
  B-227 (16,59 / 5,63 / 5,29 / 4,49) eran de la paleta anterior y quedaron viejos sin
  que nada lo dijera: son la clase de dato que hay que recalcular junto con el token,
  no copiar. La columna nueva es la que importa, porque el sitio ya no tiene un solo
  fondo.

  > ⚠️ **Esta tabla es de la paleta de D-141 y quedó vieja el 2026-08-31 — ver
  > D-146.** `acento-hondo` ya no existe y los tres tokens que quedan cambiaron de
  > valor. **`colorDeTipo` sí volvió**, el 2026-09-01 y con la misma banda de
  > luminosidad y croma — pero elegible desde Opciones (**D-150**), y sus números de
  > hoy salen de `tests/color-de-tipo.test.ts`: el peor de los 360 da **5,90:1**
  > sobre la más oscura de las **tres** superficies, no las dos de esta tabla. Los números de abajo son los de aquella paleta y se
  > dejan escritos para que el cambio se lea contra su original. **La tabla vigente
  > está en D-146**, y la calculan `tests/contraste-de-superficies.test.ts` y
  > `tests/sistema-visual.test.ts` sobre los tokens de `global.css` — que es lo que
  > hace que no haya que mantener una tabla a mano en dos lugares.
  >
  > El número que conviene recordar de la paleta nueva: **`azul` da 6,14:1 sobre el
  > papel y 4,99:1 sobre `hondo`**, así que el margen que sobra arriba casi no
  > existe abajo — y eso solo se ve midiendo contra las tres superficies.

  | | Sobre `papel` | Sobre `hondo` (la más oscura) | Veredicto |
  |---|---|---|---|
  | `tinta` | **16,35:1** | **14,73:1** | AAA de sobra |
  | `acento` | **5,59:1** | **5,04:1** | AA ✅ (no AAA) |
  | `acento-hondo` | **8,55:1** | **7,71:1** | AAA en texto grande |
  | `colorDeTipo`, el peor de los 360 tonos | **7,21:1** | **6,50:1** | AA ✅ (número de aquella paleta; hoy ver D-150) |
  | `papel` sobre `acento` (el botón) | **5,59:1** | — | AA ✅ |

  **Lo que sí falla es la rampa de opacidad**, que era el riesgo de verdad y no el
  acento. Sobre papel, `tinta/65` da 5,26 y pasa; `tinta/60` da 4,47 y queda justo
  abajo. **Sobre `hondo` el margen es menor todavía**: `tinta/65` da 5,04 y `tinta/61`
  ya da 4,38 —o sea que hay un rango que pasa sobre papel y no sobre una tarjeta— y
  ése es exactamente el hueco que `tests/contraste-de-superficies.test.ts` (B-256)
  cerró. `tinta/55` da 3,84 y `tinta/45` da 2,86, que no pasa ni para texto grande.
  La primera versión del sitio usaba las cuatro. **El piso es `tinta/65`** y lo
  verifica un test (`tests/contraste-del-sitio.test.ts` — `contraste.test.ts` es la
  matemática pura, otra cosa), que calcula los ratios y además
  falla si aparece una clase de texto por debajo del piso — porque esto es
  exactamente la clase de cosa que se afirma en una doc y se rompe en el componente
  siguiente.
- `prefers-reduced-motion` ya está respetado en `global.css`.

---

## 11. Lo que falta decidir

> **2026-09-16 — la tabla 11.1 quedó sin ninguna decisión abierta.** Las cuatro
> que faltaban (5 a 8) se resolvieron el mismo día, con una sola instrucción del
> dueño: *«tomá lo recomendado, un equilibrio entre código y usabilidad»*. Está
> razonado en **D-723**, y el título de esta sección queda porque **11.2 sigue
> teniendo trabajo pendiente** — pero ya no es «falta que alguien decida», es
> «falta construirlo».

### 11.1 Decisiones del dueño

| # | Decisión | Por qué bloquea |
|---|---|---|
| 1 | ~~**El dominio final.**~~ **Resuelta el 2026-09-02: `https://agendaleh.ar`** (D-165). Se registró un dominio propio y también responde `agendaleh.com.ar`, que va a redirigir con un 301 en cuanto el dueño lo configure en la consola; `agenda-literaria.web.app` sigue sirviendo el mismo HTML para siempre, y el `canonical` absoluto es lo que evita que eso sea contenido duplicado. Con esto se cerró **B-109**: `site`, canonical, Open Graph, sitemap, robots y `/pasadas` | ✅ |
| 2 | ~~**Canal de contacto público.**~~ **Resuelta**: es lo que publica `/contacto` (**B-232**, **B-233**), con la lista de qué conviene contar — que es lo que el `mailto:` crudo del pie se salteaba. El bullet del §4.5 pedía «un canal» y hoy existe | ✅ |
| 3 | ~~**Nombre del sitio y una línea de qué es.**~~ **Resuelta: «Agenda LEH»** (**B-245**, D-141). Vive en `src/lib/identidad.ts` (`NOMBRE`, `BAJADA`) y es la única vez que se escribe: un test falla si alguna página lo pega literal. Antes el sitio se presentaba con su categoría —«Agenda literaria»—, que es lo contrario de tener nombre | ✅ |
| 4 | ~~**¿Se mide el sitio público?**~~ **Resuelta: sí, con un banner de consentimiento** (B-372/B-376, D-201, D-250, D-251). GA4 con `gtag.js` directo, condicionado a que la persona acepte — si rechaza, no se carga el tag y no se manda nada. El clic en el CTA de inscripción es uno de los dos eventos propios (B-375). Arquitectura completa en [`16-analitica-del-sitio.md`](16-analitica-del-sitio.md) | ✅ |
| 5 | ~~**¿Un campo "acepta incorporaciones tardías"?**~~ **Resuelta el 2026-09-16: no** (D-723). Se sigue deduciendo de `inscripcion.cierra`, que es como el dueño ya lo expresa. El booleano sería el recorrido completo de `campo-nuevo` —tipo, schema, form ⇄ documento, formulario, `toPublic`, ayuda, tests— para desambiguar algo que hoy **no se lee ambiguo en la pantalla**: el aviso «Ya empezó — se puede entrar» ya sale bien. Vuelve el día que alguien cargue una actividad donde la deducción dé el resultado equivocado — y ese caso hay que traerlo con el documento, no imaginado | ✅ |
| 6 | ~~**¿La descripción admite formato?**~~ **Resuelta el 2026-09-16: autolinkear las URLs, y nada más** (D-723) — la opción del medio, que es la que pedía el criterio. Un link pegado deja de ser texto muerto; negritas y listas no entran. Markdown acotado tocaría el formulario, la vista previa, el JSON-LD y el evento de Calendar, y traería su propio saneado. → **B-980** | ✅ |
| 7 | ~~**¿Cuánto vive una actividad pasada en el índice?**~~ **Resuelta el 2026-09-16: para siempre, sin `noindex`** (D-723) — o sea, se ratifica lo que ya está construido desde B-109. Cero código. El `noindex` al año resolvería «páginas muertas», que es un problema que este sitio **no tiene**: la página de un taller que pasó sigue siendo la mejor respuesta a quien lo busca por nombre, y ya sale del listado, de los hubs y del sitemap sola | ✅ |
| 8 | ~~**Páginas por organizador.**~~ **Resuelta el 2026-09-16: no ahora, y decidido cómo será cuando sea** (D-723). No se construye: es una entidad nueva y va detrás de las que ya están pedidas (B-959, B-960). Lo que **sí** queda cerrado es el camino, que es lo que evita que se haga mal a las apuradas: el día que se haga, `organizador` se vuelve **taxonomía del §4** —como `ciudad` en D-710— y no una colección nueva. El §12 decía que con texto libre serían páginas duplicadas por cada variante de tipeo; el patrón de taxonomía es exactamente la máquina que ya resuelve eso, con `slugify`, autocompletado y `usos`. **Construida el 2026-09-29 (roadmap 1.5, B-2172): ver `04-funcionalidades.md` § `/organiza/{slug}`.** | ✅ |

### 11.2 Cambios a `toPublic.ts`

Lo que el diseño necesita y hoy no se proyecta. Ninguno agrega datos privados:
son datos que ya se muestran en público por otros caminos.

| # | Campo | Para qué | Prioridad |
|---|---|---|---|
| 1 | **`inscripcion.cierraEn`** (ISO de `cierra`) | Dos cosas. Una: la página quiere decir "las inscripciones cierran el 22 de septiembre", que es lo que hace que alguien escriba hoy. Dos, y más grave: **`abierta` se calcula con `Date.now()` del build** y se congela. Una inscripción que cerró a la mañana sigue diciendo "abierta" hasta el rebuild siguiente, y con el rebuild automático todavía pendiente (**B-20**) eso puede ser días. Con la fecha, el HTML dice la verdad y el cliente la recalcula. **Es un bug, no una mejora** → **B-111** | alta |
| 2 | **`estado`** (`'publicado' \| 'cancelado'`) | Para pintar la franja CANCELADA y emitir `eventStatus`. Hoy la proyección no lo lleva, así que el HTML no puede distinguirlo | alta |
| 3 | ~~**`actualizadoEn`** (ISO de `updatedAt`)~~ — **hecho el 2026-09-03, la mitad del `lastmod`** (B-112). `lastmodDelSitemap` la arma desde `publicadasEditadasEn`, que sigue viajando **al lado** de la proyección y no adentro de `toPublic` — el mismo patrón que `canceladasEditadasEn` (D-166). La otra mitad, "actualizado el …" en el detalle, quedó afuera a propósito: es una decisión de contenido visible y no de plomería, y no la resolvía este ítem | `lastmod` del sitemap, con la fecha recortada al día (D-138) | hecha |
| 4 | ~~**`publicadaAlgunaVez`** (o la heurística de `calendarEventId`)~~ — **resuelto por ahora sin campo nuevo** (B-110, D-159): se prueba por el historial. El campo explícito queda en **B-285** | Que una cancelada no se convierta en 404, sin publicar un borrador ([7.3](#73-una-actividad-cancelada)). Es un campo del **modelo**, no solo de la proyección | media |
| 5 | **`arancel.monto` + `moneda`** | `offers.price` del JSON-LD, que es lo que hace que Google muestre el precio en el resultado. Campo del modelo → **B-114**. **Mirado el 2026-09-03 y dejado sin hacer, con el motivo escrito abajo** | baja |
| 6 | ~~**`sede.provincia`**~~ — **el campo existe desde B-950** (D-710): es taxonomía, se exige al publicar y se completa para casi todo el catálogo. Lo que sigue sin emitirse es el `addressRegion` del `PostalAddress`, y eso quedó como estaba porque Google lo tolera vacío | `addressRegion` del `PostalAddress`. Se puede omitir sin romper el resultado enriquecido | baja |
| 7 | **`resumen` / copete escrito a mano** | Hoy se corta la descripción a 160 caracteres para la `meta description`. Una frase escrita a propósito rinde bastante más en el clic desde el buscador | baja |
| 8 | ~~**`organizador.slug`**~~ — existe desde B-2172 (tramo A): la clave de `/organiza/{slug}`; los documentos viejos lo derivan del nombre | — | — |

> **La fila 5 (B-114) no se puede abrir desde el sitio, y conviene que quede
> dicho — 2026-09-03.** «Precio real en `Event.offers`» suena a un cambio del
> JSON-LD y no lo es: es el recorrido completo del skill `campo-nuevo`, y **la
> mayor parte de ese recorrido queda del lado del panel**, no del sitio. Lo que
> hay que tocar, en orden: el tipo (`src/types/actividad.ts`), el schema de zod,
> la conversión form ⇄ documento, **el formulario** (`src/components/admin/**`),
> **la proyección pública** (`src/lib/toPublic.ts`) y recién ahí `offers`.
>
> El punto de decisión no es técnico y por eso el ítem sigue en P3: **hay que
> definir qué significa el monto**, y `arancel.tipo` ya dice que el binario
> gratis/pago no alcanza. «A la gorra» no tiene precio que publicar (§4.1 del
> `CLAUDE.md`: en el circuito es la mitad de los casos), «arancelado» puede ser
> por encuentro o por el ciclo entero, «con beca parcial» tiene dos, y el
> `arancel.notas` de hoy —«2 cuotas», «incluye material»— es justamente el campo
> donde eso se escribe en prosa. Un `offers.price` que no diga por cuál de esas
> cosas se paga es tan falso como el `price: 0` que la regla 3 prohíbe.
>
> Mientras tanto lo que el sitio **sí** podía arreglar de esa regla se arregló:
> la actividad que ya pasó dejó de publicar `availability: InStock` (B-650, ver
> la nota del §5.3).
>
> **Search Console lo confirmó al día siguiente y no cambia nada** (B-721,
> [§5.3bis](#53bis-los-nueve-avisos-de-search-console-y-qué-contestó-la-cuenta)):
> cuatro de sus nueve avisos son `offers`, `price`, `priceCurrency` y
> `validFrom`, o sea esta fila. Un aviso de Google no es un argumento para
> inventar el monto — es la misma decisión de producto, con un recordatorio
> automático encima.

### 11.3 Cosas que este diseño **quita** del JSON

No hace falta decidirlas, pero conviene que estén dichas: `events.json`
**no** lleva `descripcion`, `inscripcion.destino`, `sede.direccion`, `sede.geo`,
`sede.indicaciones`, `modalidades` (el índice se queda con el derivado
`modalidad`), `material`, `tallerista.bio`, `sesiones[].tema` ni
`sesiones[].lectura`. Todo eso sigue siendo público en el HTML de la página de
detalle, que es donde se usa. `toPublic.ts` **no cambia** por esto: el recorte lo
hace el build al armar el índice del listado
([§3.1](#31-la-frontera-de-privacidad-es-topublic-y-el-listado-recorta-todavía-más)).

---

## 12. Qué queda afuera de la primera versión

Y por qué. Todo esto está pensado y descartado a propósito, no olvidado.

| Afuera | Motivo |
|---|---|
| **Páginas por organizador y por tallerista** | Es lo más valioso que falta —"todo lo de Casa Brandon" es una consulta real— pero necesita que el organizador sea una entidad con slug, no un texto por actividad. Con texto libre serían páginas duplicadas por cada variante de tipeo. **La decisión de modelo ya está tomada (2026-09-16, decisión 8 de §11.1, D-723): será taxonomía del §4, no colección.** **Las de organizador ya existen** (B-2172, 2026-09-29); lo que queda es la de tallerista, que tiene además datos personales de terceros |
| **Páginas por tema (`tags`)** | Depende de **B-05** (etiquetas sin normalizar) y **B-06** (sin UI de administración). Un typo cargado una vez se convertiría en una URL indexada que después hay que sostener |
| ~~**Páginas por ciudad**~~ — **hecho el 2026-09-16** (B-951) | Estaba afuera con este motivo: «el hub más valioso después de barrio, pero `sede.ciudad` todavía no es taxonomía: hoy sería "CABA", "Caba", "Capital Federal" y "Buenos Aires" como cuatro ciudades». **B-950 lo destrabó convirtiéndola en taxonomía** (D-710), así que la defensa es la misma del hub de barrio —solo las opciones aprobadas con actividad publicada— y no hizo falta inventar ninguna otra |
| **RSS / ICS por hub** | "Suscribirme a los talleres de Boedo" es lindo y es barato de generar, pero el Google Calendar público ya cubre la necesidad de suscripción, y sumar dos formatos más de la misma agenda multiplica lo que puede quedar desincronizado |
| ~~**Mapa con todas las sedes**~~ — **reabierto y hecho** (B-2232, 2026-12-03) | Era: «una librería de ~50 KB, tiles de terceros y una API que puede ser paga». El dueño lo reabrió cuando el sitio pasó a tener cinco secciones con dirección: hoy es `/leer-cerca`, con Leaflet solo en esa ruta, tiles de OpenStreetMap y sin API paga. El «cómo llego» de cada actividad sigue siendo el link a Google Maps |
| **Guardar favoritos / recordatorios** | Necesita estado del usuario. El proyecto no tiene usuarios públicos y no quiere tenerlos; el recordatorio lo da el Google Calendar |
| **Compartir con imagen generada por actividad** | Un renderer de imágenes en el build (satori y compañía) por una ganancia que las cinco imágenes por tipo cubren en un 80% |
| **Paginación / scroll infinito** | Con el volumen actual, la lista completa en HTML es mejor para todo: SEO, sin-JS, y buscar con Ctrl+F. Cuando haga falta, el corte es temporal (6 meses en la home) y no un botón que esconda contenido |
| **Selector de orden** | No hay un segundo criterio que alguien pida ([§6.1](#61-cuáles-en-orden-de-importancia)) |
| **Modo oscuro** | El lenguaje visual es papel y tinta. Un papel oscuro es otra decisión de marca, y no es de este documento |
| **Traducción / hreflang** | Un solo idioma y un solo país |

**«Analítica del sitio público» ya no va en esta lista.** Era la decisión 4 de
[§11.1](#111-decisiones-del-dueño), y esa nota decía «arrancar sin una sola
cookie es un buen lugar donde estar» — describía un estado de espera, no algo
descartado a propósito, y la decisión 4 ya se resolvió: hay banner de
consentimiento y GA4 mide con el permiso de quien visita
([`16-analitica-del-sitio.md`](16-analitica-del-sitio.md)).

---

## 13. Los pedazos, en orden

Los ítems están en el [backlog](BACKLOG.md), **B-105** a **B-114**. El orden en
que conviene construirlos:

1. ~~**B-109** — `site` en la config, `robots.txt`, `sitemap.xml`.~~ **Hecho el
   2026-09-02** (D-165, D-166, D-167), y salió **último** en vez de primero: la
   decisión del dominio tardó, y el resto del sitio se construyó sin URLs
   absolutas a propósito —cada lugar que las necesitaba dejó escrito que faltaban,
   con su ítem— en vez de inventar un dominio que después habría que mudar.
2. **B-106** — la lectura de Firestore en build time y `events.json`.
3. **B-105** — el detalle (`/actividad/{slug}`) y después la home. El detalle
   primero: es el que recibe el tráfico y no lleva JavaScript.
4. **B-107** — meta, Open Graph y JSON-LD. Va pegado a B-105: una página de
   detalle sin `Event` no sirve para lo que existe el proyecto.
5. **B-111** y **B-112** — los campos que faltan en la proyección. Antes de los
   hubs, porque el detalle ya los necesita para no mentir.
6. ~~**B-110** — las canceladas.~~ **Hecho el 2026-09-01** (D-159).
7. ~~**B-108** — los hubs.~~ **Hecho el 2026-09-02.**
8. **B-113**, **B-114** — meses y precio, cuando el resto esté en pie.
