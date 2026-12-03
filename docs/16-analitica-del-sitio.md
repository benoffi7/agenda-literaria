# Analítica del sitio público — arquitectura

| | |
|---|---|
| Qué es esto | Un documento de arquitectura que ya se implementó en la mayor parte. Sigue empezando por las preguntas y no por los eventos porque esa disciplina es la que evitó medir lo fácil en vez de lo que importa |
| Alcance | el **sitio público** (`agendaleh.ar`). La analítica del **panel** ya existe y está en [`09-analitica.md`](09-analitica.md) |
| Para qué se mide | **dos cosas distintas, con requisitos distintos** ([§2](#2--dos-mitades-y-no-una)): números para **vender publicidad**, y números para **mejorar el sitio** |
| Decidido | **GA4 va en el sitio público** (D-201). El dueño contestó las tres preguntas que faltaban: **B-376 → C3**, un banner con aceptar/rechazar (D-250); **B-371 → aceptado**, el costo de JavaScript de la página de detalle con el número del §6 a la vista (D-251); **B-373 → diferido a propósito**, ver [§11](#11--el-orden-en-que-conviene-hacerlo) |
| Construido | el tablero de [§8](#8--el-primer-tramo-el-que-se-implementó), con pestañas («El catálogo» / «El sitio público», B-501/B-502) — **y** el banner + el tag + los **cuatro** eventos propios —`clic_inscripcion` y `filtro_sin_resultados` en [§7](#7--el-consentimiento-implementado-b-376), `clic_triptico` en [§7.5](#75--el-tercer-evento-propio-el-tríptico-b-601), `clic_banner_ciudad` en [§7.7](#77--el-cuarto-evento-propio-el-banner-de-una-ciudad-b-963)—, definidos en `EVENTOS_SITIO` (`src/lib/analyticsSitio.ts`) — [§6bis](#6bis--lo-que-se-agregó-de-verdad-medido) tiene los bytes reales |
| **Qué falta hoy** | **Ya mide en producción**: B-480 se resolvió el 2026-09-03 (ver [§7.4](#74--lo-que-el-código-no-puede-tapar-b-480)) y los **cinco pasos de consola** del [§9.4](#94--los-pasos-de-consola-del-dueño) están hechos y verificados de punta a punta (B-790, 2026-09-07). Quedan **el mes de datos** —que ninguna de las dos APIs mide para atrás— y el **paso 7**, registrar `eje` y `slug` como dimensiones, que tampoco es retroactivo |
| También construido, el 2026-09-03 a la tarde | las **tipografías autoalojadas** ([§7.4ter](#74ter--las-tipografías-autoalojadas-b-481), B-481: cero terceros en el load), el **evento del tríptico** ([§7.5](#75--el-tercer-evento-propio-el-tríptico-b-601), B-601; se enganchó el 2026-09-07) y la **lectura de GA4 + Search Console al panel** ([§9.3bis](#93bis--cómo-quedó-construido-b-374-y-b-373), B-374/B-373) |
| La regla que sigue rigiendo | a GA4 **no sale contenido del panel, nunca** ([`07-seguridad.md`](07-seguridad.md#analítica-del-panel), salida 4). La salida nueva —el sitio público, salida 12— tiene su propio alcance, escrito en [§5](#5--la-regla-de-que-no-sale-contenido-y-qué-le-hace-el-sitio-público) |

---

## 1 · El hecho que reordena el pedido

El pedido fue «una opción en el panel para ver estadísticas del sitio, con los
eventos más vistos, secciones, pulsaciones y fricciones a detectar». Suena a
tablero, o sea a la mitad de atrás de la cadena. La mitad de adelante no existe:

> **El sitio público no mide nada.** Cero eventos, cero cookies, cero
> JavaScript de telemetría. Hoy no hay datos que mostrar.

Verificado el 2026-09-02, en producción y en el árbol de trabajo:

| Qué se miró | Cómo | Resultado |
|---|---|---|
| El HTML de una página de detalle real | `curl https://agendaleh.ar/actividad/taller-de-cuento-luciano-lamberti/` | **un** `<script>`, y es `type="application/ld+json"` — el JSON-LD del §5 del diseño. Es **datos, no código**: el navegador no lo ejecuta. **18.341 bytes de HTML, cero bytes de JavaScript** |
| Cookies de esa misma respuesta | cabeceras de la misma petición | **ningún `Set-Cookie`** |
| La home | ídem | dos `<script>` inline, y son el runtime de hidratación de la island `Buscador` (`client:load`), la única del sitio público |
| `/cartelera`, `/ayuda`, `/pasadas` | build local | **cero** `<script>` |
| Cualquier rastro de un medidor | `grep` de `gtag`, `googletagmanager`, `google-analytics`, `analytics`, `measurement` sobre `src/layouts/`, `src/pages/`, `src/components/publico/` y `src/components/sitio/` | **cero coincidencias** |
| El único `import` de `firebase/analytics` del repo | `src/lib/analytics.ts` | es **dinámico** y vive del lado del panel; `analiticaHabilitada()` exige `PUBLIC_FIREBASE_MEASUREMENT_ID`, y quien lo lee es `/admin` |

**Una corrección al encargo, para que quede escrita:** la página de detalle no
tiene «tres `<script>`, el JSON-LD y el runtime de la island». Tiene **uno**, el
JSON-LD, y **no tiene island** — el `grep` de directivas `client:` del proyecto
devuelve exactamente dos usos, `admin.astro` e `index.astro`. Importa porque
cambia el tamaño de la decisión de [§6](#6--el-costo-en-la-página-de-detalle-medido):
no es «agregar un poco más de JS a una página que ya trae algo», es **estrenar**
JavaScript en la página que recibe el tráfico.

De ahí la forma de este trabajo: primero la arquitectura escrita, y como único
tramo construido el que se puede usar esta semana sin pedirle permiso a nadie —
porque **un tablero de GA4 el día uno muestra cero**, y hay que dejarlo juntar
historia.

---

## 2 · Dos mitades, y no una

El propósito lo puso el dueño: *«tener números para ofrecer publicidad más
tarde. Además de mejora continua en el sitio y tener visibilidad de lo que se
usa, cómo, lo que falla y margen de mejora.»*

Son **dos productos distintos** que salen de la misma instalación, y confundirlos
es la forma más rápida de construir mal:

| | **a · Los números para vender** | **b · Los números para mejorar** |
|---|---|---|
| Quién los lee | un anunciante, en un mail | el dueño, decidiendo qué tocar |
| Qué necesita | **credibilidad**, no riqueza | **precisión sobre un punto concreto** |
| Cuáles son | sesiones, usuarios, vistas de página, páginas más vistas, geografía, dispositivo, sistema operativo | fricciones: filtros que no encuentran nada, quién llega a escribirle al organizador, dónde se abandona |
| De dónde salen | **GA4 los da solos**, sin un solo evento personalizado | **eventos propios**, diseñados uno por uno |
| Cuánto trabajo es | instalar el tag | el diseño de una taxonomía, como la del panel |
| Cuándo sirven | cuando haya historia: un mes mínimo | desde el primer dato con volumen |
| La regla de contenido | **no la necesita**: un anunciante quiere cuántas visitas hubo, no qué actividad se miró | **rige entera** ([§5](#5--la-regla-de-que-no-sale-contenido-y-qué-le-hace-el-sitio-público)) |

**La consecuencia práctica más importante:** la mitad **a** —la que motiva el
pedido— **no requiere diseñar nada**. Se instala el tag y a los treinta días hay
un número que se puede poner en un mail. Todo el trabajo de diseño de este
documento es para la mitad **b**.

**Y la segunda consecuencia, que es la que ahorra plata:** la mitad **a** se
puede leer en GA4, gratis, sin construir un tablero. Lo que el panel tiene que
mostrar de la mitad **a** es el resumen que uno pega en un mail —cuatro números y
su período—, no una réplica peor de GA4 ([§9.3](#93--qué-muestra-el-panel-de-la-mitad-vendible-y-con-qué-período)).

---

## 3 · Las preguntas primero, y no los eventos

Un tablero armado desde los eventos disponibles termina mostrando lo que es
fácil de medir. Así que la lista empieza por las preguntas, **en el idioma del
dueño**, y cada una dice a qué mitad pertenece y quién la contesta.

| # | La pregunta | Mitad | Qué se hace con la respuesta | Quién la contesta | ¿Hoy? |
|---|---|---|---|---|---|
| 1 | **¿Cuánta gente entra?** | a | **el número que se vende.** «El sitio tiene X visitas al mes» | GA4, solo | 🟡 al instalar el tag → **B-372** |
| 2 | **¿Qué páginas se miran más?** | a | qué se destaca, y qué se le ofrece a un anunciante como lugar caro | GA4, solo — pero ver [§5](#5--la-regla-de-que-no-sale-contenido-y-qué-le-hace-el-sitio-público) | 🟡 B-372 |
| 3 | **¿De dónde es la gente, con qué aparato y qué sistema entra?** | a | lo que un anunciante pregunta segundo, después del volumen | GA4, solo | 🟡 B-372 |
| 4 | **¿Por dónde entra la gente?** (buscador, Instagram, un link pegado, directo) | a y b | dónde publicar; y qué canal se le puede prometer a un anunciante | GA4, solo | 🟡 B-372 |
| 5 | **¿Cuántos llegan a escribirle al organizador?** | b | **el único número que dice si el sitio sirve.** Sin esto, «el sitio anda» significa «carga rápido» | un **evento propio** | ✅ `clic_inscripcion` **construido y midiendo** (B-375) desde el 2026-09-03, con B-372 y B-480 cerrados |
| 6 | **¿Qué filtro usa la gente, y cuál deja cero resultados?** | b | qué ejes quedan y cuáles se retiran; qué taxonomías del §4 vale la pena curar | un **evento propio**, en la island de filtros que **ya corre en el navegador** | 🟡 `filtro_sin_resultados` **construido y midiendo** (B-375), y desde **B-798** dice **cuál** eje dejó la lista vacía — el `eje` no se puede **consultar** hasta el paso 7 del [§9.4](#94--los-pasos-de-consola-del-dueño), que es lo único que falta |
| 7 | **¿Google nos está encontrando?** ¿con qué búsquedas? | a y b | si el trabajo de SEO de B-109 rindió. Es la razón de ser del sitio (§2.3 del `CLAUDE.md`) | **Search Console**, que no es GA4 | 🟡 **no necesita ni JS ni cookies**. Dominio conectado el 2026-09-03 y la lectura al panel construida (**B-373**); falta el paso de consola del dueño ([§9.4](#94--los-pasos-de-consola-del-dueño)) |
| 8 | **¿Qué se está ofreciendo hoy, y en qué estado está?** | b | el trabajo del día: qué falta publicar, qué quedó a medias | el propio catálogo | ✅ **implementado** |
| 9 | **¿Hay algo publicado que no se pueda usar?** | b | lo que hace que alguien escriba y no le contesten | el catálogo + el reloj | ✅ **implementado** |
| 10 | **¿Lo que publicamos está completo?** (imagen, etiquetas, descripción) | b | lo que decide si una actividad aparece en la cartelera, en los filtros y con imagen en un link compartido | el catálogo | ✅ **implementado** |

### 3.1 · Lo que esta lista deja afuera a propósito

- **«Secciones» y «pulsaciones»**, tal cual estaban en el pedido. Son categorías
  de herramienta, no preguntas: «pulsaciones» sin decir de qué es un número que
  nadie va a mirar dos veces. Se convirtieron en la 5 y la 6, que sí tienen una
  decisión atada.
- **Mapas de calor y grabación de sesión.** Son la forma más invasiva de medir
  —reconstruyen lo que una persona hizo en la pantalla—, no las da GA4, y con
  este volumen no dirían nada. No entran.
- **Tiempo en página y scroll.** GA4 los trae en parte solos (`engagement_time`),
  así que si vienen, vienen; pero no se diseña nada alrededor. Nadie va a cambiar
  una actividad porque el scroll promedio fue del 60 %.

---

## 4 · Las «fricciones a detectar», traducidas

La parte más interesante del pedido y la más vaga, y toda de la mitad **b**.
Traducida, una fricción es **una situación concreta, detectable, en la que el
sitio le hace perder algo a alguien**. Lista corta y defendible; no un catálogo.

| # | La fricción | Cómo se detecta | Qué se hace con eso | ¿Hoy? |
|---|---|---|---|---|
| 1 | **Una actividad publicada a la que ya no se puede entrar** — la inscripción cerró y todavía tiene encuentros por venir | catálogo + reloj | cambiar el estado, correr la fecha de cierre, o avisarlo en la descripción | ✅ |
| 2 | ~~Una actividad que ya pasó y sigue en `publicado`~~ — **descartada como aviso, D-273**: no es una fricción (es el archivo funcionando, §2.1, `/pasadas`), la lista crecería sin techo y para casi nada hay acción. Lo cubre la cobertura acotada «cuántas tienen fecha futura», no un aviso | catálogo + reloj | nada como aviso; la excepción (un ciclo que vuelve) no se puede aislar hoy | ❌ sacada |
| 3 | **Una actividad publicada sin imagen** | catálogo | conseguir el flyer: sin él no entra a la cartelera y el link compartido va con la marca genérica. Al 2026-09-01 eran **2 de 42** | ✅ |
| 4 | **Una actividad publicada sin etiquetas** | catálogo | ponerle etiquetas: sin ellas existe en el sitio pero no se encuentra filtrando | ✅ |
| 5 | **Una actividad publicada con descripción demasiado corta** | catálogo | escribir dos frases más: la `meta description` sale de ahí, y es la que decide el clic | ✅ |
| 6 | **Algo que quedó a medio publicar** — en `borrador` o `pendiente` sin tocarse hace más de 30 días | catálogo + reloj | publicarlo o descartarlo. Es trabajo hecho que no rinde | ✅ |
| 7 | **Un filtro que se aplica y deja cero resultados** | un evento propio en la island de filtros, con la combinación que quedó vacía | retirar el eje, o cargar lo que falta. Un eje que da cero seguido es un eje que estorba | 🟡 **el evento está y mide** (B-375, con el eje desde B-798) — falta registrar `eje` como dimensión para poder consultarlo (paso 7 del [§9.4](#94--los-pasos-de-consola-del-dueño)) |
| 8 | **Una actividad que se abre mucho y no genera ni un mensaje** | vistas de página (GA4) + clic en el botón de inscripción (evento propio) | revisar la descripción, el precio o la forma de anotarse de **esa** actividad | ❌ el clic ya se mide (B-375); falta la otra mitad del cruce — las vistas por actividad, que son **B-374** y un mes de datos |
| 9 | **Una actividad publicada con una web del organizador que no enlaza** — está cargada y no es una dirección | catálogo | corregirla: suele ser un espacio o una palabra de más. Mientras tanto las tres salidas la tiran sin decir nada — la página de detalle la muestra como texto plano, el JSON-LD no emite `organizer.url` y el texto para redes tampoco la enlaza | ✅ **B-813** |
| 10 | **Una actividad publicada con un lugar que no cierra** — el barrio, la ciudad y la provincia se contradicen | catálogo | corregir la fila de «Dónde»: casi siempre es un dato viejo, de antes de la cascada de B-950. Mientras tanto el sitio muestra un lugar equivocado | ✅ **roadmap 5.3** |

**La 9 llegó después que las ocho, y de otro lado** (**B-813**, 2026-09-08): no
salió de pensar fricciones sino del informe «Eventos» de Search Console, que
avisaba por cuatro datos faltantes del resultado enriquecido. Tres de esos cuatro
**no** son una fricción —una actividad sin tallerista, sin web o sin un monto
cerrado es legítima— y quedaron como proporciones del tablero, no como avisos
([§8.1](#81--qué-muestra-la-pestaña-el-catálogo)). El cuarto sí lo es, y es éste:
**`organizador.web` es texto libre** —el schema lo valida como texto opcional, no
como URL—, así que nada frena en la carga un valor que después ninguna salida
puede enlazar.

### 4.1 · Las dos que hay que leer con cuidado

**La 8 no es una fricción por sí sola.** «Alguien abre una actividad y se va sin
escribir» es lo que hace la mayoría de la gente en cualquier sitio, y en uno de
agenda cultural mirar qué hay es un uso legítimo y completo. El número suelto no
dice nada. Lo que dice algo es la **comparación entre actividades**: si nueve
talleres convierten parecido y uno no, la explicación está en ese uno. Un tablero
que muestre la tasa suelta va a provocar decisiones equivocadas, así que si esto
se construye, se construye como comparación o no se construye.

**La 7 tiene una mitad que no necesita medir a nadie.** «Qué combinación de
filtros deja cero» es en parte derivable del catálogo: los ejes se arman de las
opciones presentes en los datos y ya existe el criterio de no ofrecer un valor
que ninguna actividad usa (`opcionesPresentes`, con su motivo escrito: «ofrecer
un barrio que ninguna actividad usa es ofrecer un filtro que siempre devuelve
cero»). Lo que **no** se deriva es qué combinación **eligió una persona**, que es
la mitad valiosa: un cruce vacío que nadie intentó no es un problema.

### 4.2 · El límite que ninguna de las nueve esquiva

**Con el tráfico que este sitio tiene, la mayoría de las métricas de fricción no
va a alcanzar significancia por un buen rato.** Es el mismo aviso que
[`09-analitica.md`](09-analitica.md) ya se hace sobre el panel —«un ranking con
40 eventos ya dice algo; una tasa de abandono con 6 no»—, y acá pesa más: son 46
actividades y el dominio se conectó hace días.

Eso no es un argumento contra medir, y menos ahora que la mitad **a** tiene un
propósito comercial: **el volumen es justamente lo que hay que juntar**, y para
eso el tag tiene que estar puesto cuanto antes, porque GA4 **no mide
retroactivamente**. Es un argumento sobre el **orden**: el tag primero para que
junte historia, el tablero de fricciones después, y mientras tanto lo que se mira
es el catálogo.

---

## 5 · La regla de que no sale contenido, y qué le hace el sitio público

Este es el punto más delicado del documento, y no se resuelve suponiendo.

### 5.1 · El `page_view` automático manda la URL, y la URL lleva el título

La forma corriente de instalar GA4 es pegar el snippet de `gtag.js`. Ese snippet
manda, **solo y sin que nadie escriba un `medir()`**, un `page_view` con
`page_location`: la URL completa. En este sitio, la URL de la página que interesa
es `https://agendaleh.ar/actividad/taller-de-cuento-luciano-lamberti/`, y ese
slug **se deriva del título de la actividad**.

O sea: **instalar GA4 en el sitio manda a un tercero el título de cada actividad
visitada, derivado, por diseño de la herramienta.** Y la garantía que hace segura
la analítica del panel —«un `medir()` mal escrito produce un payload vacío, no
una fuga»— **no cubre este caso**, porque el evento no pasa por
`construirEvento`: lo arma la librería del tercero antes de que nuestro código
exista.

### 5.2 · Por qué eso igual está bien, dicho con precisión

La regla del §5 protege lo que **no está publicado**: los borradores, el link de
la reunión, `difusion`, los uids, el `storagePath`. La analítica del panel es
estrictísima porque su fuente es **el formulario**, que contiene todo eso.

En el sitio público la fuente es distinta: **es HTML ya publicado e indexado.**
El slug de una actividad publicada ya está en el `sitemap.xml` que le ofrecemos a
Google (salida 9), en el índice de Google, en la barra del navegador y en el link
que alguien pega en Instagram. Mandarlo a GA4 no publica nada que el sitio no
publique ya.

**Así que la regla no se rompe: se le pone alcance.** Y el alcance hay que
escribirlo, porque «no sale contenido nunca, ni con permiso del dueño» tal cual
está redactado hoy en [`07-seguridad.md`](07-seguridad.md#analítica-del-panel)
no distingue las dos fuentes:

| | Regla |
|---|---|
| **Salida 4 · la analítica del panel** | **sin cambios.** No sale contenido, nunca. Su fuente es el formulario y el formulario tiene lo no publicado |
| **Salida nueva · la analítica del sitio público** | sale **lo que la página ya publica**: su ruta y su título de `<head>`. **Nada más, y nada de un documento que no esté publicado** |

### 5.3 · El invariante nuevo que esto crea, y que hay que testear

Y acá está lo que de verdad hay que cuidar de acá en adelante:

> **Con GA4 instalado, la URL y el `<title>` de cada página pasan a ser
> telemetría automática.** Lo que hoy es «un dato que se ve en la barra del
> navegador» mañana es «un dato que se manda a un tercero, sin que nadie lo
> escriba».

Las tres consecuencias, en orden de probabilidad:

1. **Ninguna página del sitio puede llevar datos privados en su URL.** Hoy no
   los lleva: las rutas son `/`, `/cartelera`, `/agenda/{aaaa-mm}`,
   `/actividad/{slug}`, `/pasadas`, `/ayuda`, `/contacto`, `/suscribirse`,
   `/anunciar` (B-770) y `/admin`. Y `/admin` es la que hay que mirar: es `noIndex`, pero **el tag no
   se instala ahí** —el panel ya tiene su propia propiedad y su propia
   proyección—, y hay que dejarlo escrito para que nadie lo agregue «para tener
   todo junto».
2. **Ningún parámetro de query puede llevar contenido.** La island de filtros
   escribe la selección en la query (`aQuery` / `desdeQuery` en
   `listadoPublico.ts`) — hoy son slugs de taxonomía y el texto de búsqueda. **El
   texto de búsqueda es lo que una persona tipeó**, así que si algún día viaja en
   la URL y GA4 está instalado, lo que se escribió en el buscador de un sitio de
   actividades literarias se convierte en telemetría. Hay que verificar qué
   escribe hoy `aQuery` y, si escribe el texto, **excluirlo del `page_location`
   que se manda** o sacarlo de la query.

   > **La única excepción, desde el roadmap 3.8 (2026-09-28):** `utm_source` y
   > `utm_medium`, y solo si **la pareja** está en `CAMPANAS`
   > (`analyticsSitio.ts`): `instagram` con `posteo`, `historia` o `bio`, y
   > `correo` con `semanal`. Todo lo demás de la query se sigue recortando, y una
   > pareja que no está en la lista se descarta entera —no se reemplaza por
   > `otro`—, así lo que alguien escriba a mano en la barra no llega. Son las
   > etiquetas de los links que armamos nosotros (el correo y el texto para
   > redes, con `conCampana`), y sin ellas el correo llegaba a GA4 como «directo».
   > El `page_referrer` no las lleva: sigue recortado entero.
3. **El `<title>` viaja igual que la URL** (`page_title`), y lo arma
   `Base.astro`. Es el mismo dato que la salida 6 ya publica, así que no agrega
   nada — pero cuando aparezca una página nueva, el `<head>` es parte de lo que
   se le manda a Google Analytics y no solo de lo que se le muestra a la gente.
4. **La ruta tiene que ser la de una página que el build generó** — B-1793
   (D-1090). La consecuencia 1 habla de las rutas del sitio, y `/404.html` no
   tiene una: Firebase la sirve como cuerpo de **cualquier** dirección que no
   existe, así que en el 404 la barra dice lo que el visitante pidió —un slug
   renombrado, uno que nunca se publicó, texto arbitrario pegado— y
   `ubicacionSinQuery` recorta la query pero conserva esa ruta. La página lo
   declara con la prop `direccionAjena` de `Base.astro`, y eso hace dos cosas:
   la medición manda la canónica (`/404/`, vía `ubicacionAMedir`) y no
   `window.location` —se sigue contando cuántos 404 hay, sin saber cuáles—, y
   la página emite `<meta name="referrer" content="origin">`, porque si no el
   `page_referrer` de la página siguiente sería esa misma dirección, un salto
   más tarde (la forma de D-253). Una `rewrite` de Hosting hacia una página
   del sitio sería otro caso igual: `tests/analyticsSitio.test.ts` falla si
   aparece una además de la del panel.

Eso es un chequeo, no un párrafo: forma parte de **B-372**, y se verifica del
mismo modo que el resto de las salidas — con un barrido de centinelas sobre lo
que se manda, no confiando en la intención del código.

### 5.4 · Lo que la mitad **b** no puede hacer

Los **eventos propios** de la mitad **b** (B-375) van con la regla completa del
panel: **vocabulario cerrado, sin sanitizador de texto libre.** Concretamente:

- el clic en el botón de inscripción manda **la vía** (`mail`, `whatsapp`, `dm`,
  `formulario`) y **no el destino**: el destino es un mail o un teléfono;
- el filtro que dejó cero manda **el eje y el slug** (`tipo=taller`,
  `barrio=villa-crespo`), que son vocabulario cerrado del §4, y **nunca el texto
  del buscador**;
- nada manda un id de actividad **además** de la ruta que el `page_view` ya lleva:
  duplicarlo no agrega una respuesta y agrega una superficie.

Y hay una consecuencia de diseño que conviene tener escrita: **la proyección que
hace segura la analítica del panel no se hereda.** `analytics-eventos.ts` vive del
lado del panel y el sitio público no lo importa. Si se mide el sitio, esa
proyección hay que construirla de nuevo del lado público, con sus propios tests
de centinelas. Es trabajo, y es el trabajo que hace que la mitad **b** sea segura.

---

## 6 · El costo en la página de detalle, medido

Es la página que recibe el tráfico —la que Google indexa y la que se pega en
Instagram— y hoy son **18.341 bytes de HTML y cero bytes de JavaScript**,
verificado en producción. Eso no es un accidente: es `toPublic` →
`detalleDeActividad` → una plantilla que solo acomoda (**D-140**), y está
declarado como virtud.

### 6.1 · Los números, no una estimación

Medido el 2026-09-02 contra el tag de la propiedad real:

```bash
curl -H 'Accept-Encoding: gzip' 'https://www.googletagmanager.com/gtag/js?id=G-9CFMHSSGRC'
```

| Qué | Cuánto |
|---|---|
| `gtag.js`, **transferido** (gzip) | **155.578 bytes** |
| `gtag.js`, descomprimido (lo que el navegador parsea y ejecuta) | **444.757 bytes** |
| El HTML entero de la página de detalle hoy | 18.341 bytes |
| **La proporción** | el tag es **8,5 veces la página** en bytes transferidos, y **24 veces** en bytes a parsear |
| Su `cache-control` | `private, max-age=900` — **15 minutos** |
| Hosts nuevos que aparecen | `www.googletagmanager.com` (el script) y `*.google-analytics.com` (el beacon `/g/collect`) |
| Cookies que pone | `_ga` y `_ga_<contenedor>`, **de primera parte** (las pone el script, no Google desde otro dominio) |

**El `max-age=900` es el dato que más cambia la cuenta y el que nadie mira:** el
tag **no se amortiza**. Alguien que vuelve mañana lo baja de nuevo. Con una
cache de un año, 152 KB serían un costo de la primera visita; con quince
minutos, son el costo de **casi cada** visita.

### 6.2 · Cómo se paga menos, y qué cuesta cada forma

| | Forma | Qué ahorra | Qué cuesta |
|---|---|---|---|
| **1** | **El snippet estándar `async`** (lo que recomienda Google) | nada de bytes; sí evita bloquear el render | es la línea base. **Los números salen enteros y creíbles**, que es el requisito de la mitad **a** |
| **2** | **Cargarlo diferido**, con `requestIdleCallback`, como el panel hace con `firebase/analytics` (**D-58**) | los bytes se piden después del primer render: la página se ve igual de rápido | **rompe justo la métrica que se vende.** Quien entra y se va en dos segundos no queda contado, y esa gente existe. Se undercuenta el número que va al mail del anunciante, y no se sabe cuánto |
| **3** | **Solo `page_view`, sin la librería entera** | no existe: `gtag.js` es un bundle, no un menú. Se puede apagar el `page_view` automático, pero eso no baja un byte | — |
| **4** | **El Measurement Protocol**, mandando los hits desde el servidor | cero JavaScript en la página | **no aplica a un sitio estático.** No hay servidor: habría que poner una Function y un beacon del lado del cliente para llamarla, o sea JavaScript igual. Y sin un `client_id` real, GA4 degrada usuarios y sesiones — que son **los dos números que se venden** |
| **5** | **Google Tag Manager en vez de `gtag.js`** | nada. Agrega una capa de ~100 KB más para no hacer nada que no hagamos con el tag directo | **es el error caro y es el más fácil de cometer**, porque «GTM» suena a lo profesional. No entra |
| **6** | **El tag solo en la home, no en el detalle** | el detalle sigue sin JS | mata la pregunta 2 —qué páginas se miran—, que es una de las que se venden |

### 6.3 · La recomendación, con el número

**Aceptar el costo: el snippet estándar `async`, en todas las páginas públicas
—el detalle incluido— y no en `/admin`.**

Son 152 KB transferidos en una página de 18 KB, y no hay forma de bajarlos sin
dañar exactamente el número que motiva el pedido. Las formas 2 y 6 ahorran bytes
pagando con credibilidad, y la credibilidad es el requisito de la mitad **a**:
un número que subestima no se puede defender frente a un anunciante, y peor,
**no se sabe por cuánto** subestima.

Lo que sí se puede hacer sin pagar nada:

- **`gtag.js` directo, nunca GTM** (forma 5): ahorra ~100 KB por no perder nada.
- **No instalarlo en `/admin`.** El panel ya mide, con su propia proyección, y
  ahí el `page_view` automático **sí** sería una fuga de las de verdad.
- **`async` de verdad**, sin `defer` y sin ponerlo antes del contenido: no cambia
  los bytes pero saca el tag del camino del primer render.
- ~~**Un `preconnect` a `www.googletagmanager.com`** en el `<head>`: no ahorra
  bytes, ahorra el ida y vuelta de DNS + TLS en el celular en la calle, que es
  donde se nota.~~ **Retractado — D-254.** Este documento lo recomendaba antes
  de construirse, y era un error: en un sitio estático el `<head>` es el mismo
  para todo el mundo, así que un `preconnect` acá no se puede condicionar al
  consentimiento — y un `preconnect` sin condicionar abre TCP y completa el
  handshake TLS con Google **para quien todavía no decidió, y también para
  quien rechaza**. Se implementó, el coordinador lo encontró antes de
  pushear, y se sacó. Ver [§7.4bis](#74bis--el-preconnect-que-se-sacó-d-254).
- **Volver a medir después de instalarlo**, y anotar el número. Si el tag pasa a
  300 KB en un año, la decisión se toma de nuevo con el número nuevo, no con este.

**El dueño aceptó ese costo** sabiendo lo que se pierde: la frase «esta página no
ejecuta una línea de JavaScript» deja de ser cierta, y un ad blocker pasa a
alterar el resultado —una parte del tráfico no se va a medir, y no una parte al
azar, sino la más técnica—. Escrito como **D-251** en `06-decisiones.md`.

---

## 6bis · Lo que se agregó de verdad, medido

**El número de arriba (152 KB de `gtag.js`) seguía siendo una proyección hasta
que se construyó B-376 y B-375: había que medir también lo que este frente
mismo agregó**, porque el banner y los dos eventos propios no son gratis.
Medido contra un build real (`scripts/build-contra-emulador.mjs`), comparando
el HTML de la página de detalle antes y después del cambio, byte por byte —y
**re-medido después de D-254**, que sacó el `preconnect` a
`googletagmanager.com`: los números de abajo son los de después, no los que se
publicaron primero:

| Qué | Antes | Después | Diferencia |
|---|---|---|---|
| HTML de la página, sin comprimir | 17.040 B | 18.631 B | **+1.591 B** |
| HTML de la página, gzip | 4.279 B | 4.719 B | **+440 B** |
| `<script>` propios (sin contar el JSON-LD) | 0 | 2 | — |

La diferencia de HTML es casi entera el **markup del banner** —la caja, los dos
botones, el control «Cookies»—, que aparece en **todas** las páginas porque vive
en `Base.astro`; el resto son las dos etiquetas `<script type="module" src="...">`.
**No hay ningún `<link rel="preconnect">` a `googletagmanager.com`** — hubo uno
sin condicionar al consentimiento, D-254 lo sacó, y
`tests/terceros-antes-del-consentimiento.test.ts` (§7.4bis) es la red para que
no vuelva.

Y el JavaScript, en bytes **transferidos** (gzip, que es lo que importa en la
red — sin cambios por D-254, que solo tocó HTML):

| Chunk | Qué es | Raw | Gzip |
|---|---|---|---|
| `_slug_....js` | el clic de inscripción (una página) | 249 B | 274 B |
| `AvisoDeCookies....js` | el banner (todas las páginas, vía `Base.astro`) | 524 B | 357 B |
| `medicionSitio....js` | el transporte compartido — acá vive `analyticsSitio.ts` entero, inlineado: **no** arrastra `listadoPublico.ts` ni su motor de filtrado (D-252) | 2.190 B | 1.173 B |
| `actividad....js` | las constantes del modelo (`VIAS_INSCRIPCION`) | 371 B | 271 B |
| **Total** | | **3.334 B** | **2.075 B** |

> ⚠️ **Dos números de esa tabla envejecieron, y se vieron al re-medir para
> B-798.** `analyticsSitio.ts` **ya no viaja inlineado** en el chunk del
> transporte: hoy Rollup lo parte en un `analyticsSitio....js` propio, porque
> tiene más de un importador. Lo que la fila afirma y sigue siendo cierto —lo que
> D-252 decidió— es lo que importa: **no arrastra `listadoPublico.ts` ni su motor
> de filtrado**. La suma sigue siendo del mismo orden; la tabla no se rehízo
> entera porque re-medirla de verdad pide el build contra el emulador con datos,
> y este frente midió solo su propio delta (abajo).

**Y la cuenta que importa, la que compara con el §6.1:** para quien **rechaza**
o no decidió, el costo de este frente es nada más que esto —**2.515 B gzip**
(440 B de HTML + 2.075 B de JS)—, porque `gtag.js` nunca se descarga (§7.3) **y
no hay ninguna conexión de red a un tercero mientras tanto** (D-254, §7.4bis;
y desde B-481 eso es literal, sin la excepción de las tipografías — §7.4ter).
Antes de D-254 esta frase era falsa: el `preconnect` abría una conexión a
Google en el load, la persona hubiera rechazado o no. Para quien **acepta**, se
suma el número entero del §6.1: 152 KB de `gtag.js` más los ~2,5 KB de acá,
contra una página que ahora pesa 18,6 KB sin comprimir. La proporción del §6.1
(«8,5 veces la página») sube apenas, a **8,6 veces** en bytes transferidos — el
banner y los eventos propios no son lo que pesa acá, `gtag.js` sigue siendo el
número que manda.

**Lo que no se cuenta en esta tabla:** `gtag.js` mismo (152 KB), que es el
mismo número del §6.1 y no cambió. Y lo que el propio `gtag.js` manda por su
cuenta una vez cargado —el Enhanced Measurement del §7.4—, que no es JavaScript
de este repo y no tiene un byte que medir acá: es tráfico que sale igual,
apagado o no el ítem de código.

---

## 7 · El consentimiento, implementado (B-376)

> **Esto no es asesoramiento legal.** Es una descripción de qué hace la
> herramienta, qué se ve en la práctica y qué costaría cada camino. Si el dueño
> quiere certeza jurídica, la pregunta es para un abogado y no para este
> documento.

### 7.1 · Qué implica GA4 con cookies, concretamente

- Pone **`_ga` y `_ga_<contenedor>`**, cookies de primera parte con un
  identificador **aleatorio** generado en el navegador. No llevan nombre, ni mail,
  ni nada que la persona haya escrito.
- Manda a Google, en cada `page_view`: la URL, el `<title>`, el referrer, el
  idioma, la resolución, y **la IP**, que Google usa para la geografía y que —según
  su documentación— no almacena. Eso último es una promesa de la herramienta, no
  algo que podamos verificar de este lado; conviene decirlo así.
- Google actúa como **procesador** de esos datos por cuenta nuestra.
- **Lo que no pasa:** no hay login público y GA4 no manda nada que la persona
  haya escrito. Lo que cambia con el tag es que hay un tercero contando visitas,
  no que empecemos a guardar gente.

  **Este bullet decía además «el sitio no tiene formularios» y «no guarda ni un
  dato personal de un tercero», y las dos envejecieron.** La segunda la abrió
  **B-830** (`propuestas[].contacto`); la primera la cerró `/proponer` el mismo
  día y **B-847** le sumó el alta al correo en `/suscribirse`. No es una
  corrección cosmética: «no hay formularios» era la premisa por la que el cuarto
  interruptor del Enhanced Measurement no figuraba en la lista de B-480 — ver el
  §7.4.

### 7.2 · Qué hace la práctica en Argentina

El marco local es la **Ley 25.326** de protección de datos personales, que es
anterior a esta discusión y **no tiene un mandato de consentimiento previo para
cookies** del estilo del que impuso Europa. Lo que se ve en la práctica en sitios
argentinos, de más barato a más caro:

| | Camino | Qué es | Qué cuesta |
|---|---|---|---|
| **C1** | **Nada.** El tag, sin aviso | lo que hacen la mayoría de los sitios chicos del país | cero trabajo. Y es el camino que ningún visitante puede consultar: no hay dónde leer qué se mide |
| **C2** | **Una página de privacidad**, linkeada del pie | una página de texto —como `/ayuda` y `/contacto`, que ya existen y no proyectan ningún documento— que dice qué se mide, con qué, qué cookies se ponen y cómo se rechaza (el ajuste del navegador, o la extensión de opt-out de Google) | **una página nueva y una línea en el pie.** Cero JavaScript, cero cookies, y **la única de las tres que se puede escribir esta semana** |
| **C3** | **Un banner de consentimiento** | el cartel que pide aceptar antes de medir | una pieza de UI **en todas las páginas**, JavaScript en el detalle —lo que la decisión de §6 justamente pone en duda—, una preferencia guardada, el tag condicionado a ella, y **la métrica que se vende cae por lo que rechace la gente**. Si algún día hace falta, GA4 tiene «modo de consentimiento» y se puede agregar después sin rehacer nada |

**La recomendación era C2. El dueño eligió C3** — un banner con «aceptar» o
«rechazar», el patrón estándar de los sitios hoy. Está en `docs/06-decisiones.md`
como **D-250**, con las palabras que importan: **el número que se vende baja por
lo que rechace la gente**, y eso está aceptado a propósito, no es un costo que se
descubra después.

### 7.3 · Lo que «rechazar» significa de verdad, y por qué no es Consent Mode v2

El patrón que casi cualquier tutorial de 2026 recomienda es **Consent Mode v2**:
cargar `gtag.js` siempre, con `analytics_storage: 'denied'` por defecto, y
actualizar el consentimiento cuando la persona decide. **Acá no se implementó
así**, porque en modo denegado GA4 **igual manda pings sin cookies** — el botón
«Rechazar» mentiría.

Lo que se construyó en cambio: **si la persona rechaza, no se manda nada y no se
carga el tag.** Tres reglas que se sostienen con el mismo mecanismo:

1. **Hasta que decide, no se mide.** No hay un tercer estado «mientras tanto, sin
   cookies»: `debeCargarGA`/`debeMostrarBanner` (`src/lib/analyticsSitio.ts`) solo
   conocen `'sin-decidir'`, `'aceptado'` y `'rechazado'`, y el tag nunca se carga
   en el primero.
   **La excepción es el contador de los banners** (D-1280, B-2238): no es GA, no
   deja cookie ni identificador, y cuenta también a quien rechazó. El aviso lo
   dice con todas las letras.
2. **La preferencia se guarda en el navegador de cada uno, nunca en Firestore.**
   Una sola clave de `localStorage` — no hay nada que guardar del lado nuestro, y
   el §4 de `07-seguridad.md` es explícito en que del público no se guarda nada.
3. **Se puede revisar y cambiar después.** El botón «Cookies» que el banner deja
   siempre disponible una vez decidido reabre el mismo banner — un banner sin
   forma de revisar la decisión es peor que no tenerlo.

Los dos botones —«Aceptar» y «Rechazar»— son dos bloques del **mismo tamaño y el
mismo peso**, uno macizo en `acento` y el otro con borde de `tinta`: nunca un
botón contra un link de texto, que es el dark pattern más común de este tipo de
banner.

Construido en `src/components/sitio/AvisoDeCookies.astro` (el banner, sin
framework ni island: es JavaScript liso, como `SuscribirseCamino.astro`),
`src/lib/analyticsSitio.ts` (puro: el estado del consentimiento y el vocabulario
de los eventos propios) y `src/lib/medicionSitio.ts` (el transporte: carga
`gtag.js` solo con `'aceptado'`). Tests en `tests/analyticsSitio.test.ts` y
`tests/medicionSitio.test.ts`, con la guarda central —«con `'rechazado'` no se
mide, sea cual sea el resto del entorno»— probada por mutación.

### 7.4 · Lo que el código no puede tapar (B-480)

> **Resuelto el 2026-09-03.** El dueño apagó «Búsquedas en el sitio» y «Clics salientes», desactivó los `page_view` basados en el historial de navegación —el caso del buscador que reescribe la URL con `replaceState`— y agregó la clave **`q`** al borrado de «Ocultar datos». Lo que sigue describe por qué hacía falta.

**Recortar el `page_location` y el `page_referrer` no alcanza.** El
`auditor-privacidad` encontró, sobre este mismo cambio, que una vez que
`gtag.js` carga, su **Enhanced Measurement** —prendido por default en toda
propiedad nueva— manda tres cosas que ningún saneador de este repo ve:

| Qué manda solo | El dato que se escapa |
|---|---|
| **«Búsquedas en el sitio»** | lee `?q=...` (`aQuery`, `listadoPublico.ts`) y lo manda como `search_term` — el mismo texto del buscador que el §5.3 ya identificaba como el riesgo, por una puerta que el recorte de `page_location` no tapa |
| **«Cambios de página según el historial»** | la island de filtros llama a `replaceState` en cada tecla; esto dispara un `page_view` nuevo por cada una, leyendo la URL **real** en el momento |
| **«Clics salientes»** | manda el `link_url` completo de un link a otro dominio — el botón de inscripción linkea a `wa.me/<teléfono>` o a `instagram.com/<handle>`, el **destino** que `via` existe para no mandar |
| **«Interacciones con formularios»** — ⚠️ **el cuarto, y no estaba en esta lista hasta B-847** | manda `form_start` y `form_submit` con `form_id`, `form_name`, `form_destination` y `form_submit_text`. **No manda valores de campo**, así que la dirección de quien se anota al correo no se escapa por acá; lo que sí sale es que este `client_id` mandó el formulario y **a qué lista** (`form_destination` es la URL de `list-manage`). Faltaba con motivo: hasta que existieron `/proponer` (B-830) y el alta al correo (**B-847**), este bullet del §7.1 decía «el sitio no tiene formularios» y el interruptor era irrelevante. Hoy no lo es |

**No hay un parámetro de código que las apague.** Es un ajuste del flujo de
datos en la consola de GA4 (Administrar → Flujos de datos → el flujo → Enhanced
measurement), la misma clase de paso manual que `docs/09-analitica.md` ya pide
para el panel. Acá es **bloqueante**: instalar el tag sin apagar «Búsquedas en el
sitio» y «Clics salientes» filtra aunque todo el código esté bien.

> ✅ **Apagado el 2026-09-25** (B-874), con captura del dueño de la pantalla de
> Medición mejorada: «Interacciones con formularios», «Clics de salida» y
> «Búsquedas en el sitio» apagados, y en «Vistas de página» la casilla de los
> cambios del historial destildada. Quedan prendidos desplazamientos, vídeos y
> descargas, que no dicen nada de la persona. El párrafo de abajo queda como
> estaba escrito.

**Y el cuarto está pendiente, y desde el 2026-09-23 está VENCIDO.**
«Interacciones con formularios» sigue **prendido**: nunca hizo falta apagarlo
porque no había formularios que mirar. Con el alta al correo de B-847 pasa a ser
el mismo tipo de fuga chica que los otros tres —conducta de una persona sobre un
acto que hizo, mandada a un tercero— y correspondía apagarlo **antes** de que la
lista existiera, que es cuando el formulario empieza a dibujarse. **La lista
existe desde el 2026-09-23** (**B-1231**) y el interruptor sigue prendido: cada
alta al correo **ya** manda `form_start`/`form_submit` con su destino a GA4. Dejó
de ser preventivo. Está en el checklist de
[`08-operacion.md`](08-operacion.md) § «El correo semanal», junto al
doble opt-in y por el mismo motivo: **es configuración y no código, así que no
hay ningún test que lo sostenga**. Lo único que un test puede fijar es que el
checklist lo nombre, y eso lo hace `tests/boletin-del-sitio.test.ts`.

Anotado como **B-480** en el `BACKLOG`, con el detalle completo en **D-253**
(`06-decisiones.md`) y en la salida 12 de `07-seguridad.md`. Bloquea el cierre
real de B-372 aunque el código y el enganche en `Base.astro` ya estén hechos.

### 7.4bis · El `preconnect` que se sacó (D-254)

**El §6.3 de este mismo documento recomendaba un `preconnect` a
`www.googletagmanager.com`, y era un error.** Se implementó (con `conChrome`,
para no ofrecerlo en `/admin`) y el coordinador lo encontró antes de
pushear, leyendo `dist/index.html` de un build real.

Un `preconnect` **no es una pista pasiva**: el navegador resuelve DNS, abre TCP
y completa el handshake TLS con SNI para el host **en el load** — no manda la
URL ni cookies, pero sí le dice al borde de Google que este navegador, desde
esta IP, entró al sitio. Eso pasaba **antes** de que la persona tocara el
banner, y también para quien **rechaza**: contradice la promesa central de
D-250 («hasta que la persona decide, no se mide») y es exactamente lo primero
que busca una auditoría de banner de cookies.

**Y no había forma de condicionarlo.** En un sitio estático el HTML del
`<head>` es el mismo para todo el mundo — la decisión de consentimiento vive en
el `localStorage` de cada visitante, y el build no sabe cuál es. El arreglo fue
sacarlo, no condicionarlo: lo que se pierde son unos milisegundos de DNS/TLS en
la primera carga del tag **de quien ya aceptó**, que es barato al lado de lo
que costaba.

**La red que faltaba, ahora existe:**
`tests/terceros-antes-del-consentimiento.test.ts` lee el HTML construido (no el
fuente — necesitaría reimplementar el parser de Astro) y falla si aparece un
`<link>` de conexión (`preconnect`/`dns-prefetch`/`prefetch`/`preload`/
`stylesheet`), un `<script src>` o un `<iframe src>` apuntando a un host que no
esté en una lista blanca explícita, con motivo. Cuando este ítem cerró esa lista
tenía dos entradas — `fonts.googleapis.com` y `fonts.gstatic.com`, las
tipografías del sistema visual (B-260), anteriores a todo esto — y **no** tenía
`googletagmanager.com`: si vuelve, el test lo dice, con el archivo y el host
exactos. Mutación probada: se repuso el `preconnect` a mano, el test pasó a
rojo nombrándolo, se sacó de nuevo. **Desde B-481 la lista está vacía** (las
tipografías se sirven de este dominio, §7.4ter): la constante queda igual, y
agregar un tercero es agregarle una entrada con el motivo escrito.

**Y una idea que quedó anotada, no resuelta:** las tipografías son, hoy, la
misma clase de conexión a un tercero en el load que este ítem acaba de sacar
—solo que decidida antes y sin la lupa del consentimiento encima—.
Autoalojarlas la eliminaría del todo. Es una decisión de otro día, pero con un
banner ya construido conviene tenerla escrita: **B-481** en el `BACKLOG`.

**Resuelto el 2026-09-03 — ver el [§7.4ter](#74ter--las-tipografías-autoalojadas-b-481).**
La lista blanca de ese test quedó **vacía**.

### 7.4ter · Las tipografías, autoalojadas (B-481)

Era el último tercero que quedaba en el load de una página pública, y el único
que el test de §7.4bis todavía permitía —anotado como pendiente y no como
aceptado—. Se sacó del mismo modo que el `preconnect` de GA4: **no se
condicionó, se eliminó la conexión.**

Las tres familias del sistema visual (B-260/B-262) se sirven ahora desde
`/fuentes/` de este dominio, con `@font-face` propias en
`src/styles/global.css`. Son **los mismos archivos** que servía
`fonts.gstatic.com`, copiados con la misma hoja de estilos que había en
`Base.astro`, así que ni los pesos ni los ejes ni el `font-display: swap`
cambiaron: la página se ve igual.

**Los números, medidos igual que el §6bis** —build real, antes y después—:

| | antes (Google) | ahora (propio) |
|---|---|---|
| Pedidos en el load de una página en castellano | **4** — 1 hoja de estilos + 3 `.woff2` | **3** — los `.woff2` |
| Hosts de tercero contactados | **2** (`fonts.googleapis.com`, `fonts.gstatic.com`) | **0** |
| Bytes de la hoja de fuentes | **677 B** gzip, en un pedido propio | **+351 B** gzip **adentro** del CSS del sitio, que ya se bajaba — cero pedidos |
| Bytes de tipografía | 63.696 B (los tres subsets `latin`) | **63.696 B** — los mismos archivos |
| Cache de la hoja de fuentes | `private, max-age=86400` — se rebajaba **cada día** | la del CSS del sitio: `/_astro/**`, un año, `immutable` |
| Cache de los `.woff2` | `public, max-age=31536000` | `public, max-age=31536000, immutable` |
| HTML de la home | 18.200 B / 5.545 B gzip | 18.232 B / **5.533 B** gzip |

O sea **un pedido y dos handshakes TLS menos, 326 B menos en la visita fresca, y
cero terceros** — y en la visita repetida la diferencia es mayor, porque la hoja
de Google se rebajaba cada 24 horas y el CSS del sitio no se rebaja en un año.

Tres cosas que hay que saber para no romperlo:

1. **El `Cache-Control` de un año lo pone `firebase.json`** (`/fuentes/**`), y
   no es opcional: sin esa regla Firebase sirve lo de `public/` con **una hora**
   de cache, o sea que autoalojar sin tocar el hosting cambia una mejora por una
   regresión. Es el mismo tipo de regla que ya existía para `/_astro/**`.
2. **La versión va en el nombre del archivo** (`public-sans-v21-latin.woff2`),
   que es lo que hace cierto el `immutable`: actualizar una familia cambia el
   nombre, no el contenido de una URL cacheada por un año.
3. **`latin-ext` está, y `vietnamese` no.** El `unicode-range` es el mismo que
   mandaba Google, así que `latin-ext` **se baja solo si la página tiene una de
   esas letras** — en castellano son cero bytes, exactamente como antes.
   `vietnamese` se descartó: 20,3 KB de repositorio para un caso que este sitio
   no tiene.

**La red, y qué cambió en los dos tests que la tenían:**

- `tests/terceros-antes-del-consentimiento.test.ts` tiene la lista blanca
  **vacía**. Sigue existiendo como constante a propósito: agregar un tercero es
  agregarle una entrada con el motivo escrito, y eso se lee en una review. Y se
  le sumó lo que ese barrido no veía —**el CSS construido**: un
  `@import url('https://fonts…')` o un `src: url('https://fonts.gstatic…')`
  dentro de una `@font-face` salen a la red igual que un `<link>` y no aparecen
  en ninguna etiqueta del HTML—, más el lado positivo (las seis `@font-face`
  existen, apuntan a `/fuentes/` y el archivo está en el repo), porque un
  chequeo que solo prohíbe pasa también con el archivo vacío.
- `tests/sistema-visual.test.ts` verificaba «la hoja de fuentes pide exactamente
  esas tres» leyendo los `family=` de la query de Google. Ese `<link>` ya no
  existe, así que **el caso mira el lugar correcto**: las `font-family` de las
  `@font-face`. Verifica lo mismo, en el archivo que hoy lo decide. Dejarlo
  mirando el `<link>` habría sido peor que borrarlo: el regex no encontraría
  nada y un caso en rojo empuja a reponer el `<link>` «para arreglar el test».

Y un tercero que se llevó por delante, que conviene tener escrito porque no
tenía nada que ver con las fuentes: el barrido de `tests/canonico.test.ts`
—«ningún archivo de `src/` escribe un `href` interno a mano»— marcaba los tres
`<link rel="preload">` nuevos. No era un hallazgo: un `<link>` de **recurso**
lleva la ruta de un archivo, y un archivo con barra final es un 404. Pasaba
inadvertido hasta acá porque los tres que había (`/marca.svg`,
`/compartir.png`) están en la **raíz**, y para la raíz `rutaCanonica` ya
devuelve el archivo tal cual; los `.woff2` viven en `/fuentes/`, dos segmentos,
y ahí la única forma «canónica» es con barra. **No se tocó `rutaCanonica`** —
tiene su propio caso decidido a propósito (una página de más de un segmento
lleva barra *aunque tenga un punto*, porque un `slug` editado a mano puede tener
uno): la ruta suelta no permite distinguir un archivo de una página con punto, y
el barrido sí, porque mira la etiqueta donde está escrita. Se descartan los
`<link>` con un `rel` de recurso, **nunca `canonical`**.

### 7.5 · El tercer evento propio: el tríptico (B-601)

**B-600** puso en la home el tríptico «¿Qué hay ahora?» —tres paneles **Hoy ·
Este finde · Esta semana** desde B-791, arriba del buscador— y **no emitía
nada**. Es una sección
grande, en la página que recibe casi todo el tráfico, y sin un evento no hay
forma de saber si se usa o si es un bloque que la gente saltea para bajar al
listado. Es la misma pregunta que `estadisticas-abrir` contesta para el tablero
del panel ([§8.3](#83--dos-cosas-que-no-hace-y-una-que-sí)): **¿alguien lo
toca?** — y la que decide si la sección merece crecer o achicarse.

| | |
|---|---|
| Nombre | `clic_triptico` |
| Parámetro | **`panel`**, y nada más: `hoy` \| `finde` \| `semana` (eran `hoy` \| `manana` \| `finde` hasta B-791) |
| Dónde vive la especificación | `EVENTOS_SITIO` en `src/lib/analyticsSitio.ts`, con su saneador `enum` — el mismo camino que los otros dos, así que pasa por `construirEventoSitio` y por los centinelas |
| Qué contesta | «¿se toca el tríptico, y qué panel?» |

**Lo que no manda, y el motivo escrito para que nadie lo agregue después:**

- **No manda la actividad** a la que el clic lleva —ni el slug, ni el título, ni
  la ruta—. No es prudencia genérica: el `page_view` de la página de detalle a
  la que ese clic **navega** ya manda la ruta, así que repetirla acá no agrega
  una respuesta y sí agrega superficie. Es el tercer punto del
  [§5.4](#54--lo-que-la-mitad-b-no-puede-hacer), aplicado. Hay un caso de test
  que lo fija con centinelas en cinco parámetros a la vez.
- **No manda el rótulo del panel.** «Este finde» y «El finde que viene» son la
  misma clave (`finde`) con dos textos que decide `ahoraPublico.ts` según el
  día: mandar el texto sería un valor abierto para contestar lo mismo.
- **No mide impresiones.** «Se vio el tríptico» pediría un observador de
  intersección en una sección que hoy no ejecuta JavaScript propio, y la
  pregunta que decide algo es la del clic.

**El vocabulario de los paneles está copiado, no importado**, por el mismo
motivo que `EJES_MEDIBLES`: `ClaveDePanel` vive en `ahoraPublico.ts`, que trae
el motor que resuelve las tres ventanas contra el índice entero, y este archivo
entra por el banner de `Base.astro`, o sea **en todas las páginas** —la de
detalle, que no tiene tríptico, pagaría el peso de calcularlo—. Si la copia se
desactualiza, un panel nuevo cae en `otro`: el clic se cuenta y el desfase se ve
en los datos, que es la degradación que este saneador está diseñado para dar.

**Y la red que falta, nombrada por el `auditor-trampas`:** `PANELES_MEDIBLES`
es una copia sin test, a diferencia de `EJES_MEDIBLES`, que sí está atado a
`EJES` de `listadoPublico.ts`. No se puede escribir todavía porque el tipo del
que se copia (`ClaveDePanel`) vive en un módulo que esta rama no tiene; el test
—un `Record<ClaveDePanel, PanelMedible>`, que **no compila** si el tríptico gana
un panel y el evento no— va junto con el enganche, y el parche está escrito en
`.estado/analitica-sitio.md`. Mientras tanto la degradación es visible y no
silenciosa: un panel nuevo llega a GA4 como `panel=otro`.

> ✅ **Superado el 2026-09-07 (B-601):** el enganche está puesto —el handler va
> en `Buscador.tsx`, `onEncuentro={(panel) => medirSitio('clic_triptico', { panel })}`—
> y desde B-791 la red que el párrafo de arriba daba por faltante también existe:
> el `Record<ClaveDePanel, PanelMedible>` de `tests/analyticsSitio.test.ts`. El
> aviso de abajo queda como se escribió, para que se lea contra su original.
>
> ⚠️ **Estado real al 2026-09-03: el evento está declarado y testeado, y el
> enganche no está puesto.** Este frente trabajó sobre una rama que todavía no
> tiene B-600 —`PanelesDeAhora.tsx` y `ahoraPublico.ts` viven en la rama de ese
> otro frente—, así que instrumentar el componente habría sido escribirlo de
> nuevo y garantizar un conflicto. Falta una prop opcional en
> `PanelesDeAhora` y el handler en `Buscador.tsx`; el parche exacto quedó en
> `.estado/analitica-sitio.md`. **Hasta que se aplique, `clic_triptico` no
> emite.**

---


**Cuenta también el clic del medio (B-1501).** Abrir un encuentro del tríptico en
pestaña nueva con la rueda del mouse es un uso real y dispara `auxclick`, no
`click`. `PanelesDeAhora` llama a `onEncuentro` con los dos gestos, con el
criterio de `lib/clicQueAbre.ts` (D-995): el derecho no cuenta y un gesto no suma
dos. El HTML del build sigue sin handler; mide la island, como decidió B-601.

### 7.6 · `filtro_sin_resultados` dice **cuál** filtro, no solo que hubo uno (B-798)

**Lo preguntó el dueño el 2026-09-07 mirando la pantalla del panel:** «¿no hay
que expandir eso para saber qué filtros?». El evento contaba los ceros y la fila
mostraba un número, y la pregunta que decide algo es otra: **si el eje que nunca
encuentra nada es siempre `barrio`, falta contenido en un barrio; si es la
búsqueda de texto, el problema es otro.**

Este tramo es la mitad de emisión. Las otras dos —registrar las dimensiones en la
consola y desglosarlas en el panel— están en el [§9.4](#94--los-pasos-de-consola-del-dueño)
paso 7 y en el ítem del backlog.

**Qué faltaba, con precisión.** El evento ya llevaba `eje` y `slug`, pero el eje
salía de `ejeQueSobra` (`listadoPublico.ts`), que mira **los siete rieles de
chips** y nada más. El listado tiene **once** filtros: esos siete, el texto del
buscador, el «Cuándo», «solo con inscripción abierta» y «ciclos / encuentros
únicos». (Eran diez y seis hasta B-950, que sumó el eje `provincia`.) Un cero causado por cualquiera de los cuatro últimos llegaba **sin
ningún parámetro** — o sea, indistinguible de «ningún filtro solo explica el
cero», que es una situación completamente distinta y se arregla de otra manera.

| | Antes | Desde B-798 |
|---|---|---|
| cero por un chip (`barrio=villa-crespo`) | `eje=barrio`, `slug=villa-crespo` | igual, **sin un evento de diferencia** |
| cero por el texto del buscador | *sin parámetros* | `eje=busqueda`, sin `slug` |
| cero por «Cuándo» / «abierta» / «cursada» | *sin parámetros* | `eje=cuando` \| `abierta` \| `cursada`, sin `slug` |
| cero que ningún filtro solo explica | *sin parámetros* | *sin parámetros* — sigue siendo la señal válida que era |

**El método es el mismo que ya existía y no se reimplementó:** sacar un filtro
solo y ver si vuelve a haber resultados. `ejeQueSobra` contesta por los seis
chips y su respuesta **manda** —es la que la pantalla ya muestra («Probá sin el
filtro de…»), así que la serie histórica de esos seis no se corta ni se
contamina—; recién si ninguno lo explica se prueban los otros cuatro, en el
orden declarado de `EJES_SIN_SLUG`. `busqueda` va primero: es el más accionable
y el único que no se ve en la barra de filtros.

#### La mitad de privacidad, que es la razón de ser del ítem

**`busqueda` es un eje; el texto tipeado no viaja nunca.** Lo que llega a GA4 es
la palabra `'busqueda'`, un valor de un enum cerrado — igual que `barrio` o
`tipo`. Lo que la persona escribió no sale, y no sale **por construcción**:

- El payload no se arma a mano. Lo arma `crudosDeFiltroSinResultados`
  (`src/lib/analyticsSitio.ts`), que recibe el eje y **el mapa de valores de
  taxonomía** (`filtros.valores`) — y `filtros.q` no vive en ese mapa. Un eje que
  no es de taxonomía **ni siquiera consulta el mapa**: se va con `eje` y nada más.
- **El saneador solo no alcanzaría, y eso está escrito y fijado en un test.**
  `lista-slugs` verifica la *forma* (`FORMATO_SLUG`), y una búsqueda de una sola
  palabra en minúscula —`poesia`, `borges`, `caballito`— tiene exactamente la
  forma de un slug de taxonomía. Los centinelas del test tampoco lo verían: los
  cinco tienen mayúsculas, espacios, acentos o arrobas. O sea que si alguien
  pasara `filtros.q` como `slug`, **pasaría**. Lo que impide la fuga es **de dónde
  sale el valor**, no cómo se ve, y el origen es lo único que un test puede
  verificar.

Esa distinción —un **eje** es un enum cerrado; un **slug** es seguro **por el
campo del que sale**, no porque tenga forma de slug— quedó escrita en el docblock
de `construirEventoSitio`, que es donde la va a leer quien agregue el próximo
parámetro. Y hay un chequeo que lee el fuente del único emisor y exige que el
payload pase por la helper: sin él, `medirSitio('filtro_sin_resultados', { eje,
slug: [filtros.q] })` **compila y pasa la suite entera**, porque la helper sigue
existiendo y sigue siendo correcta — solo que nadie la usa. Lo encontró el
`auditor-privacidad`, y es la clase de B-81.

> ⚠️ **«Sale del mapa» no es «sale de la taxonomía», y la diferencia importa
> para no apoyarse en una frase que no era.** `desdeQuery` llena
> `filtros.valores` partiendo el query string **sin contrastarlo contra las
> opciones conocidas**, así que un `?barrio=lo-que-sea` entra igual y lo único
> que lo recorta es `FORMATO_SLUG` — hay un caso de test que lo fija. Lo que
> hace segura la proyección no es que el valor esté en la taxonomía: es que **el
> buscador no escribe en ese mapa** y que un eje que no es de taxonomía ni lo
> consulta. Lo que queda —un valor que la propia persona puso en su propia URL,
> ya recortado a forma de slug— es superficie de B-375, no de este ítem.

**Y la firma que decide si un cero ya se midió sigue sin incluir `q`**, como
desde B-375: si no, cada tecla de una búsqueda que sigue en cero dispararía el
evento de nuevo. Que `busqueda` sea ahora un eje medible no cambia eso.

#### Las dos redes

| Qué se puede romper en silencio | Qué lo frena |
|---|---|
| el listado gana un filtro y nadie lo mide | el `Record<EjeSinSlug, …>` de `SIN_EL_FILTRO` en `Buscador.tsx` **no compila** si `EJES_SIN_SLUG` gana un valor y no se escribe cómo se saca ese filtro |
| un eje nuevo de `listadoPublico.ts` se llama igual que uno de los cuatro | `tests/analyticsSitio.test.ts` exige que los dos vocabularios sean **disjuntos**: si se solaparan, el nombre pasaría a habilitar el `slug` y la guarda de arriba diría otra cosa de la que dice |

#### Lo que costó, medido

El [§6](#6--el-costo-en-la-página-de-detalle-medido) se comprometió a medir cada
cosa que este frente le suma al sitio y a no dejarla crecer de a poco, así que va
el delta de este ítem contra el mismo build sin él:

| Chunk | Dónde carga | Antes (gzip) | Después (gzip) | Diferencia |
|---|---|---|---|---|
| `analyticsSitio....js` | **todas** las páginas, vía el banner de `Base.astro` | 778 B | 866 B | **+88 B** |
| `Buscador....js` | solo el listado | 5.095 B | 5.251 B | **+156 B** |

**+88 B gzip en todas las páginas** es lo único que se paga en la de detalle, que
es la que el §6 cuida: el vocabulario nuevo y el armador del payload. La
detección —los cuatro pasajes de `filtrarPublico`— vive en `Buscador.tsx`, o sea
**solo donde hay filtros**, y solo corre cuando la lista quedó vacía.

### 7.7 · El cuarto evento propio: el banner de una ciudad (B-963)

**B-961** puso un banner arriba del listado cuando el filtro de ciudad elige una
ciudad que tiene uno —hoy, Mar del Plata— y **no emitía nada**. La primera
pregunta de quien lo puso va a ser «¿sirve?», y es la misma que `clic_triptico`
contesta para el tríptico: **¿alguien lo toca?**

| | |
|---|---|
| Nombre | `clic_banner_ciudad` |
| Parámetro | **`ciudad`**, y nada más: el **slug** de la ciudad del banner, de un vocabulario cerrado —`CIUDADES_CON_BANNER`, hoy `mar-del-plata`— |
| Dónde vive la especificación | `EVENTOS_SITIO` en `src/lib/analyticsSitio.ts`, con saneador `enum`; `EVENTOS_PROPIOS` de `functions/analitica.js` lo suma para que el resumen del panel lo lea |
| Dónde se emite | el `onClick` del enlace de `src/components/publico/BannerDeCiudad.tsx` |
| Qué contesta | «¿se toca el banner, y el de qué ciudad?» |

**Lo que no manda, y el motivo escrito para que nadie lo agregue después:**

- **Ni el destino ni el nombre del emprendimiento.** Hay un banner por ciudad,
  así que los dos son función de la ciudad y no contestan nada que ella no
  conteste. Y el destino es **justo lo que «Clics salientes» apagado en la
  consola existe para no mandar** ([§7.4](#74--lo-que-el-código-no-puede-tapar-b-480)):
  ponerlo en un evento propio sería reabrir por código la puerta que se cerró en
  la configuración. Un test de render fija por valor que el handler pide
  `{ ciudad }` y nada más, y otro de `analyticsSitio.test.ts` que el saneador
  descarta `href`, `nombre` y `textoAlternativo` si alguien se los pasa.
- **No mide impresiones**, por el mismo motivo que el tríptico. El denominador
  se puede aproximar sin un observador: el banner aparece cuando el filtro de su
  ciudad está puesto.

**Es `enum` y no `lista-slugs`, aunque el valor ya sea un slug.** `FORMATO_SLUG`
dejaría pasar cualquier palabra en minúscula, y la ciudad que llega acá tiene
que ser **una de las que tienen banner** — si no, no hubo banner que tocar. Una
ciudad fuera del vocabulario llega como `ciudad=otro`: el clic se cuenta y el
desfase se ve.

**El vocabulario está copiado de `BANNERS_DE_CIUDAD`, no importado**, por el
motivo de siempre: `analyticsSitio.ts` carga en **todas** las páginas, e
importar la lista de banners arrastraría a cada una los destinos, los nombres y
`slugDeCiudad` para una pregunta que solo se hace en la home. La red de la copia
es `tests/analyticsSitio.test.ts`, que compara las dos listas **en las dos
direcciones**: **una ciudad nueva en `BANNERS_DE_CIUDAD` pone el test en rojo
hasta que se suma a `CIUDADES_CON_BANNER`.**

**El handler va en el componente y no en `Buscador`**, al revés que el
tríptico, y es consistente con el motivo de aquel caso y no una excepción:
`PanelesDeAhora` lo pintan el build **y** la island, y el del build no se
hidrata; `BannerDeCiudad` lo monta **solo** la island (detrás de `indice`, que
recién existe en el navegador), así que el `onClick` corre en su único uso. El
día que el banner se pinte también desde el build, el handler tiene que mudarse a
una prop, como el del tríptico.

**El consentimiento no lo resuelve este evento, y no hace falta.** `medirSitio`
no manda nada si `gtag.js` no está cargado, y solo se carga con «aceptar»
([§7.3](#73--lo-que-rechazar-significa-de-verdad-y-por-qué-no-es-consent-mode-v2)).
El evento no agrega ninguna conexión a un tercero ni antes ni después del
consentimiento: el banner y sus imágenes se sirven desde `public/`, y el clic
abre el destino en una pestaña nueva, así que la página que mide sigue viva
cuando el evento sale.

**Los bordes, dichos:** desde B-1501 se mide también la rueda del mouse —un clic
del medio abre la pestaña con `auxclick`, no con `click`—, con el mismo criterio
que el tríptico y el botón de inscripción: `click` con el botón principal o
`auxclick` con el del medio, nunca el derecho y nunca dos veces por el mismo gesto.
El criterio vive en `src/lib/clicQueAbre.ts` (D-995). Y en el tablero del panel la fila aparece sola (se deriva de
`NOMBRES_EVENTOS_SITIO`), pero con su nombre técnico hasta que
`NOMBRE_DE_EVENTO` de `estadisticas/PanelSitioPublico.tsx` le escriba el castellano.

---

## 8 · El primer tramo, el que se implementó

**«Estado del catálogo»**, una vista nueva del panel. El criterio de por qué es
éste y no otro está en **D-860**.

Sigue siendo lo primero incluso con GA4 decidido, y el motivo es de calendario:
**GA4 no mide retroactivamente**, así que su tablero muestra cero el primer día y
poco el primer mes. El catálogo, en cambio, sirve desde que se abre.

Es además el único tramo claramente seguro:

- **no mide a ningún visitante** — no existe el visitante en este tramo;
- **no toca el sitio público** — ni un byte, ni un `<script>`, ni una cookie;
- **no manda nada a ningún tercero** — nada sale del navegador del dueño;
- **no cuesta una lectura de Firestore de más** — es la misma lectura de
  `/actividades` que el listado ya hace, agrupada de otra manera;
- **contesta las preguntas 8, 9 y 10 y seis de las nueve fricciones** (la de «ya
  pasó» se sacó, D-273; las otras dos necesitan medir a alguien), que son las que
  se convierten en trabajo del día siguiente.

### 8.0 · Dos pestañas, no una página larga (B-501)

El tablero era una sola página apilada: avisos, cobertura y conteos, uno debajo
del otro. Con la mitad nueva de abajo (§8.1bis) apilar una tercera cosa la
volvía un scroll interminable, así que pasó a **pestañas internas** — es un
island `client:only`, sobra JavaScript para esto y no hace falta navegación:

| Pestaña | Qué tiene | Mide a alguien que visita el sitio |
|---|---|---|
| **El catálogo** | lo que ya existía, reorganizado: los avisos siguen arriba a todo lo ancho, pero «Lo que se publica» y «Qué hay cargado» pasan a ir lado a lado desde `lg` en vez de apiladas | no |
| **El sitio público** | lo de §8.1bis, y desde B-374/B-373 **con los números de verdad** cuando los hay: visitas/personas/vistas con su variación, las páginas más vistas, de dónde entra la gente, con qué aparato, los eventos propios, y lo que Search Console dice de las búsquedas. Sin datos sigue el estado vacío, ahora explicando **cuál** de las cuatro situaciones es ([§9.3bis](#93bis--cómo-quedó-construido-b-374-y-b-373)) | lee un resumen que la Function ya calculó: la pantalla no mide a nadie |

Pestañas de verdad, con el patrón «tabs, automatic activation» de WAI-ARIA APG:
`role="tablist"`/`"tab"`/`"tabpanel"`, roving `tabIndex` (solo la pestaña
activa entra en el orden de `Tab`), y las flechas mueven el foco **y** activan
la pestaña en el mismo gesto — `Home`/`End` van a los extremos. Es el mismo
patrón que `CentroAyuda` ya usaba para Guía/Novedades, con la navegación por
teclado que a `CentroAyuda` le faltaba.

**No dispara un evento nuevo por cambiar de pestaña.** El §8.3 ya dice por qué
`estadisticas-abrir` es el único evento de esta pantalla — «un entero y nada
más» — y sigue siendo cierto: cuál pestaña mira alguien no cambia la respuesta
a «¿vale construir B-374?», así que agregar telemetría acá sería medir por
medir.

### 8.1 · Qué muestra la pestaña «El catálogo»

**Arriba, cuatro números:** actividades, publicadas, encuentros por venir y
encuentros en los próximos 30 días. Los encuentros son los que **de verdad pueden
pasar**: no cuentan los cancelados ni los de una actividad cancelada. Con el
catálogo vacío no se dibuja nada — dice que cuando haya actividades va a aparecer
qué se está ofreciendo y qué le falta.

Debajo, tres bloques, en el orden de lo que hay que hacer primero:

1. **Los avisos** — las **siete** fricciones detectables del
   [§4](#4--las-fricciones-a-detectar-traducidas) (las cinco originales, la web
   del organizador que no enlaza que sumó **B-813**, y el lugar que no cierra que
   sumó el **roadmap 5.3**), cada una con las
   actividades que la disparan y un click para
   abrirlas. Van primero porque son lo accionable, y entre ellas el orden es por
   **gravedad y no por cantidad**: arriba lo que le hace perder algo a alguien de
   afuera —escribir y que no le contesten—, abajo lo que nos hace perder algo a
   nosotros —trabajo hecho que no rinde—. Solo aparece el aviso que tiene al menos
   una actividad; si no hay ninguno, lo dice. **No hay un aviso de «ya pasó»
   (D-273):** se probó —reencuadrado y todo (D-270)— y se sacó, porque listaba el
   archivo entero, que sólo crece y para casi nada pide acción. Lo que sí queda es
   la cobertura acotada «cuántas publicadas tienen fecha futura» (punto 2), que
   dice lo mismo sin ser una lista que envejece.
2. **Lo que se publica, completo o no** — hoy son **tres** tandas de números, y
   lo que las separa es si hay una acción pendiente detrás:
   - **Cuatro coberturas** sobre las publicadas: cuántas con imagen, cuántas con
     etiquetas, cuántas con descripción suficiente, cuántas con encuentros por
     venir. Es el termómetro de B-264 («2 de 42 con imagen») **medido exacto**, y
     no estimado desde un cruce de GA4. «8 de 20 sin imagen» tiene algo que
     hacer detrás, y eso es lo que las hace coberturas.
   - **«Lo que Google puede mostrar»** (**B-813**) — tres **proporciones**: dicen
     quién la da, con web del organizador, y aranceladas con el monto cargado.
     Salieron de los cuatro avisos del informe «Eventos» que **no** eran un
     defecto del markup —`datosEstructurados` los emite cuando el dato está
     cargado (B-731)—, menos la imagen, que ya es la primera cobertura de
     arriba. Van como proporción y no como aviso porque listarlas sería **D-273
     otra vez**: 65 de 68 publicadas sin tallerista no es una lista de trabajo,
     es el catálogo con otro nombre, y para casi ninguna entrada hay algo que
     hacer. La del monto se reparte **sobre las que admiten monto** y no sobre
     todas las publicadas: gratis y a la gorra no lo llevan, así que el
     denominador entero sería la mentira que el punto siguiente ya esquivaba.
   - **Las tres de inscripción** (**B-703**), y solo si alguna publicada la pide:
     cuántas piden, cuántas de ésas declaran cupo, cuántas están completas. **No
     son un reparto y por eso no llevan torta** (**D-401**): son tres preguntas
     de sí/no independientes y no las partes de un todo — una torta sobre ellas
     sumaría porcentajes que se solapan (una actividad puede estar en las tres) y
     dibujaría más de una vuelta. Las dos últimas van sobre las que piden
     inscripción y no sobre todas las publicadas: un cupo en una actividad de
     entrada libre no significa nada, y el denominador equivocado es lo que
     convierte una proporción en una mentira.
3. **Qué hay cargado** — **cuatro repartos en la grilla** (B-700, B-701,
   **B-702**): por estado, por tipo, por arancel y **por barrio**. Cada uno con
   torta o lista, el toggle propio de cada reparto —que se recuerda en el
   navegador, porque la preferencia es de quien mira— y, siempre, la nota de
   sobre qué todo reparte, que es obligatoria por firma del componente
   (**D-401**). Los cuatro tienen el mismo toggle; lo que cambia es con qué
   abren, y el de barrio es el único de la grilla que abre en lista: el circuito
   porteño tiene veinte barrios, así que la torta mostraría «las cinco primeras
   y el resto», que contesta menos que la lista entera. Cuenta **solo lo
   presencial** y sale de todas las filas de «Dónde» —no del `sede` derivado—,
   así que una actividad en dos barrios cuenta en los dos, pero una sola vez por
   barrio.
   **La forma de cursar va aparte, abajo, y también abre en lista** (B-224), y
   no es un descuido de maquetación: es el único reparto donde una actividad
   cuenta en más de una tajada por razones que no son geográficas, y una torta
   de «47 formas» al lado de tres de «40 actividades» invita a compararlas, que
   es justo lo que no se puede hacer. Cierra una frase con ciclos, sueltas y
   encuentros cargados, que se quedó como frase a propósito: una torta de dos
   cuñas no dice nada que «12 ciclos y 28 sueltas» no diga mejor y en menos
   lugar.

### 8.1bis · Qué muestra la pestaña «El sitio público» — el andamiaje, no los datos (B-502)

> **Desde el roadmap 3.2 (2026-10-06)** la pestaña suma «Se miran y casi no generan
> mensajes»: un informe más por ventana (`conversion`, `pagePath` × `eventName` sobre
> `/actividad/…`, con `page_view` y `clic_inscripcion`), que `comparacionDeConversion`
> convierte en clics por vista **comparados contra la mediana**, con piso de 30 vistas
> (`PISO_DE_VISTAS`) y mínimo de tres actividades (`MINIMO_PARA_COMPARAR`). Es la
> fricción 8 del §4 resuelta como el diseño la pedía: comparación o nada.

> **Esta sección describe el estado del 2026-09-03 a la mañana, y sigue siendo
> exacta para el caso «todavía no hay datos» — que es el caso normal el primer
> mes.** A la tarde se construyó la lectura (**B-374/B-373**), así que cuando
> hay datos la pestaña muestra números: eso está en el
> [§9.3bis](#93bis--cómo-quedó-construido-b-374-y-b-373). Lo que **no** cambió
> es la decisión de esta sección —ni un número inventado— y lo que se agregó es
> decir **cuál** de las cuatro situaciones explica el vacío.
>
> **Y la «franja fija» de la primera viñeta de abajo ya no está** desde el
> 2026-09-07: el dueño sacó los cuatro párrafos de arriba de la pestaña mirando
> la pantalla publicada. Qué sigue cubriendo lo que decían está en la nota de
> **D-272** y en el comentario de `PanelSitioPublico`
> (`estadisticas/PanelSitioPublico.tsx`).

El pedido original quería vistas, páginas más vistas, secciones, clics y
fricciones **en el panel**. Esa lectura es **B-374**, y hasta que haya un mes de
datos no va a tener nada que mostrar (GA4 no mide retroactivo, §9.2). Mostrar
cero o inventar un número habría sido peor que no construir nada: la pestaña
existe para dejar la estructura escrita y honesta, no para simular que ya mide.

Lo que hay hoy, agrupado igual que el [§2](#2--dos-mitades-y-no-una) de este
documento:

- **Una franja fija** con tres cosas: que esto todavía no tiene un solo número,
  y es a propósito; la fecha exacta desde la que hay algo que medir (**el 3 de
  septiembre de 2026** — antes de esa fecha el sitio no medía nada, y GA4 no
  reconstruye ese vacío); y qué falta en concreto para que deje de estar vacío
  (un mes de datos + la Function de B-374).
- **«Para ofrecer a un anunciante»** — las cuatro filas de la mitad **a**:
  visitas y personas, vistas de página, las páginas más vistas (agrupado como
  «qué secciones se usan más» — inicio, cartelera, agenda por mes, detalle,
  archivo — que es la misma pregunta 2 del §3, no una nueva), y de dónde entra
  la gente. Cada fila con su «sin datos aún».
- **«Para mejorar el sitio»** — las dos filas de la mitad **b**, y la única
  diferencia real con la anterior: `clic_inscripcion` y `filtro_sin_resultados`
  **ya están instalados** (B-375) y van a empezar a juntar volumen apenas el
  tag mida en producción. Lo que falta para verlas acá es la misma Function,
  no escribirlas de nuevo.

**Lo que se decidió no hacer, para que quede escrito:** no se agregó «tiempo en
página» ni «scroll» (el §3.1 ya los excluyó del diseño), y «secciones» no es
una fila propia — es la misma pregunta que «páginas más vistas», agrupada, para
no inventar una categoría nueva donde el documento de arquitectura ya la había
retirado a propósito.

### 8.2 · Dónde vive

| Pieza | Archivo | Qué es |
|---|---|---|
| El cálculo | `src/lib/estadoDelCatalogo.ts` | **puro**. Recibe `ActividadConId[]` y un reloj, devuelve el estado. No sabe de React, ni de Firestore, ni de pantallas |
| La pantalla y las pestañas | `src/components/admin/EstadisticasPanel.tsx` | lee `/actividades` en vivo, como las otras vistas del panel, y acomoda las dos pestañas. Cada pestaña vive en su archivo (M-17) |
| La pestaña «El catálogo» | `src/components/admin/estadisticas/PanelCatalogo.tsx` | los avisos, la cobertura, los repartos y el ritmo, con lo que el tablero le pasa |
| El andamiaje de «El sitio público» | `src/components/admin/estadisticas/PanelSitioPublico.tsx` | las métricas de GA4 y Search Console, y el estado vacío que dice por qué está vacío |
| Las barras de cobertura y proporción | `estadisticas/PanelCatalogo.tsx` | **barras de CSS**, sin ninguna dependencia. Cada barra lleva su número escrito al lado: el gráfico ayuda a comparar, no informa solo — de ahí que vaya `aria-hidden` |
| Un reparto, con sus dos vistas | `src/components/admin/estadisticas/Reparto.tsx` | maquetación y cableado, y **acá no se decide nada**: los ángulos, la agrupación de la cola, el color y el porcentaje salen de los dos módulos puros de abajo. Lo único que sí decide son tres cosas de presentación — el `role="img"` con el reparto entero en palabras (un `<svg>` de cuñas no lo lee nada), el filete del color del papel entre cuña y cuña, y la nota de unidad, **obligatoria por firma** (D-401) |
| La aritmética de la torta | `src/lib/tortaDelPanel.ts` | **puro, y dibujada a mano** (B-700): una cuña es un `path` con dos puntos y un arco, así que no entra ninguna librería de gráficos —son 50-200 KB para cinco cuñas, contra el corte de bundle de B-09— y a cambio la aritmética es testeable. `arcosDeTorta` **no recibe ningún total**: el todo es siempre la suma de sus tajadas (D-401), así que no hay forma de pasarle uno equivocado |
| Con qué vista arranca un reparto, y que se recuerde | `src/lib/vistaDeGrafico.ts` | **puro**, con el almacén como puerto, así que se testea sin DOM. La lista no es un modo degradado de la torta sino su alternativa accesible (B-701), y la preferencia es de quien mira. Lo que se guarda es el nombre del reparto y la palabra `torta` o `lista` — una marca, no contenido ([§5.1](#51--el-page_view-automático-manda-la-url-y-la-url-lleva-el-título)) |
| La entrada | `src/components/admin/pantallas/diferidas.tsx` | una vista más del router propio (`pantallas/PantallaDelPanel.tsx`, M-17), **diferida** por `import()` como las otras once (el corte de bundle de B-09 / B-117) |
| Los tests del cálculo | `tests/estado-del-catalogo.test.ts` | el módulo puro caso por caso, con los bordes de cada umbral, más el barrido de que nada de lo que la pantalla ve llega a la analítica |
| Los tests de los gráficos | `tests/torta-del-panel.test.ts`, `tests/vista-de-grafico.test.ts` | los dos módulos puros: que la torta cierre en 360° aun con la cola agrupada, y que la memoria de la vista no invente un valor que no existe |
| Los tests de las pestañas | `tests/estadisticas-pestanias.render.test.tsx` | renderizado real (jsdom): qué panel se ve al hacer click y al navegar con las flechas, y el roving `tabIndex` — cableado que un test del fuente no puede verificar sin arriesgar un falso verde |

### 8.3 · Dos cosas que no hace, y una que sí

- **No dibuja ninguna serie temporal, aunque desde el 2026-09-28 la foto ya se
  guarda** (B-378): el panel de un admin la saca sola, la primera vez que carga
  el catálogo en el mes, en `/fotosDelCatalogo/{AAAA-MM}`. Con una sola foto no
  hay tendencia que mostrar; dibujarla cuando haya tres es **B-2164**.
- **Desde el 2026-12-03 calcula del lado del servidor** (B-379, D-1298). La
  Function de frescura guarda el tablero en `sistema/estado-del-catalogo` y el
  panel lee **un** documento en vez de la colección entera; dice «Calculado hace
  N minutos» y ofrece «Recalcular ahora». Si el documento no está o es viejo,
  calcula en el navegador como antes. El cálculo es uno solo:
  `src/lib/tableroDelCatalogo.ts`, empaquetado para la Function
  (`npm run generar:tablero`).
- **Sí manda un evento**, y uno solo: `funcion_usada` con
  `funcion: estadisticas-abrir` y, como `valor`, cuántas actividades tenía el
  catálogo. Contesta la única pregunta que decide si vale construir la mitad que
  lee GA4: **¿alguien abre el tablero?** Si nadie lo abre, la Function de la Data
  API (**B-374**) no vale lo que cuesta.

---

## 9 · Leer GA4 desde el panel: lo que cuesta de verdad

El pedido asume que el tablero vive en el panel. Con GA4 como fuente eso tiene un
costo que conviene medir **antes** de construirlo, porque no es «una llamada más».

### 9.1 · Las piezas, una por una

| Pieza | Por qué hace falta | Costo |
|---|---|---|
| **La Data API de GA4** | GA4 **no se puede consultar desde el navegador**: la API pide credenciales de servidor y no acepta una API key. Y el §5.4 es tajante — `firebase-admin` y cualquier key de cuenta de servicio, nunca al bundle del cliente | habilitar `analyticsdata.googleapis.com` |
| **Una Cloud Function nueva** | es el único lugar del proyecto que puede tener credenciales de servidor | +1 Function que hoy no existe, con su región, su despliegue y su presupuesto |
| **Una cuenta de servicio con acceso a la propiedad** | la Function tiene que estar autorizada a leer `G-9CFMHSSGRC` | +1 identidad, y un paso manual en la consola de GA4 que solo el dueño puede hacer |
| **Autorizar la Function** | un endpoint que devuelve las métricas del sitio no puede ser anónimo | `onCall` con verificación del claim `admin`, o `onRequest` verificando el ID token. Es la misma superficie que `/reportes` ya tuvo que cuidar |
| **Caché** | la Data API tiene cuotas por propiedad y por día, y un tablero que se abre y se recarga las consume | un documento de caché en Firestore o memoria de la instancia, con su invalidación |
| **Tests** | **GA4 no tiene emulador.** El camino de lectura solo se puede testear contra un doble | los tests dicen que el nuestro parsea bien lo que **suponemos** que devuelve la API, no que la API devuelva eso. Es la clase de test que da verde el día que el contrato cambia |
| **La latencia** | los informes de GA4 tardan **24 a 48 horas** ([`09-analitica.md`](09-analitica.md)) | un tablero recién construido muestra vacío dos días y parece roto. Hay que decirlo en la pantalla |

### 9.2 · Y la pregunta que hay que hacerse antes

**¿El panel necesita ser un cliente de GA4?** GA4 ya tiene una interfaz para
mirar GA4, gratis, sin construir nada, y con exploraciones que un tablero casero
no va a igualar. Lo que el panel puede dar y GA4 no es lo que GA4 no sabe: **el
catálogo**.

La recomendación es entonces la mínima que sirve: el panel muestra **el catálogo**
(hecho) más **el resumen vendible** (§9.3) — cuatro números y su período, que es
lo que uno copia a un mail—, y todo el análisis fino se mira en GA4 o en Search
Console. La Data API entra **por ese resumen y por nada más**, y solo si
`estadisticas-abrir` dice que el tablero se usa.

### 9.3 · Qué muestra el panel de la mitad vendible, y con qué período

Un anunciante pregunta el volumen primero y **siempre con un período**. Un número
sin período no se puede usar, así que el tablero muestra exactamente esto:

| Qué | Período | Por qué ése |
|---|---|---|
| **Visitas** (sesiones) y **personas** (usuarios activos) | **últimos 28 días**, con el **cambio contra los 28 anteriores** | 28 y no «este mes»: son cuatro semanas exactas, así que no mezcla meses de 30 y 31 días ni cambia el peso de los fines de semana. Y es el número que se cotiza mensual |
| **Vistas de página** | ídem | el otro número que se cotiza, y el que dice si la gente mira más de una actividad por visita |
| **Las 10 páginas más vistas** | ídem | de la mitad **a** es lo que se le ofrece a un anunciante como lugar caro; de la mitad **b**, la lista de qué se mira |
| **De dónde entran** (buscador / redes / directo) y **con qué aparato** | ídem | lo que se pregunta segundo |
| **Gente nueva** (`newUsers`) | ídem | **B-800.** Contesta lo que sesiones y personas no: si la audiencia **crece** o son los mismos volviendo. Con las tres primeras solas, un mes de puro público fiel y un mes de puro descubrimiento se ven iguales |
| **Cuánto se quedan** (`averageSessionDuration`) | ídem | **B-800.** Entrar y salir no es leer. Es además el número que separa «llegó por una búsqueda que no era» de «encontró lo que buscaba» |
| **Sesiones con interacción** (`engagementRate`) | ídem | **B-800.** GA4 reemplazó el rebote por esto. Va **sin decimal** —vive entre 40 % y 80 %, donde el decimal es ruido—, a diferencia del CTR de Search Console, que lleva uno porque vive entre 1 % y 5 % |
| **Desde cuándo hay datos** | la fecha del primer dato | **es la línea que hace creíble a las demás.** «12.000 visitas» sin decir que la medición arrancó hace seis semanas es un número que se cae en la primera pregunta |

> **Las tres de B-800 fueron baratas por una razón que conviene tener escrita:
> son métricas, no dimensiones.** Una métrica es un agregado sobre la ventana
> entera y no puede traer contenido de nadie; una dimensión sí —`pageLocation`
> llevaría el `?q=` de lo que alguien tipeó, `city` y `userGender` la
> demografía—. Por eso hay lista blanca de dimensiones (§ `DIMENSIONES_PERMITIDAS`)
> y no de métricas. Y entran en el **mismo informe** que las tres primeras, así
> que la variación de las tres sale sin un round trip más.
>
> El corolario, para la próxima vez que se quiera «sumar algo»: **agregar una
> métrica es mecánico; agregar una dimensión es una decisión de privacidad.** El
> desglose de «qué filtro no encontró nada» (B-798) es del segundo tipo, y por eso
> es un ítem y no una línea.

Y una línea que el tablero tiene que decir siempre, porque es la que evita el
error más caro: **de dónde sale cada número.** El que sale de GA4 se puede
defender; el que sale del catálogo, no es comparable con el de nadie. Mezclarlos
en la misma grilla sin decir cuál es cuál es cómo un número propio termina en un
mail presentado como si fuera de Google.

### 9.3bis · Cómo quedó construido (B-374 y B-373)

**Se construyó, y con un desvío respecto de lo que el [§9.1](#91--las-piezas-una-por-una)
listaba** — escrito como **D-341** en `06-decisiones.md`. Ese cuadro pedía siete
piezas; se hicieron cinco, y las dos que no están no se saltearon: no hacían
falta.

| Pieza del §9.1 | Cómo quedó |
|---|---|
| **La Data API de GA4** | `functions/analitica.js` arma los pedidos (`runReport` v1beta) y `functions/analitica-trigger.js` los ejecuta |
| **Una Cloud Function nueva** | `traerAnaliticaDelSitio`, un `onSchedule` diario a las 07:00 (`America/Argentina/Buenos_Aires`). **Desde B-771 (roadmap 3.3) hace un pedido más**: la audiencia del último mes cerrado (`mesCerrado`, `pedidoDelMes`: visitantes y vistas, sin dimensiones y **sin el panel**, que mide sin consentimiento), que guarda aparte en `sistema/audiencia-del-mes` para `/anunciar` y no en el documento del panel |
| **Una cuenta de servicio con acceso a la propiedad** | **no se creó una nueva.** Es `calendar-sync@`, la que ya existe y a la que el proyecto ya le da permisos a mano en consolas de Google. Una identidad menos que rotar y un paso de consola menos |
| **Autorizar la Function** | **no hay endpoint que autorizar.** El resumen se escribe en `sistema/analitica-sitio`, que en `firestore.rules` ya es `read: if esAdmin()` / `write: if false` |
| **Caché** | es el mismo documento. Un `onCall` con un caché al lado eran dos piezas para el mismo fin |
| **Tests** | `tests/analitica-del-sitio.test.ts` (el módulo de la Function, con fixtures de la forma real de cada respuesta), `tests/resumen-del-sitio.test.ts` (el lector del panel) y `tests/sistema.integracion.test.ts` (las reglas de `/sistema/*` contra el emulador — la colección era la única con contenido que no tenía ninguno, y desde este cambio ahí vive el texto de las búsquedas). El §9.1 ya advertía qué prueban y qué no, y los archivos lo repiten en su cabecera |
| **La latencia** | la pantalla la dice: 24 a 48 h para GA4, 2 a 3 días para Search Console, y el último día de cada ventana queda afuera a propósito (`RETRASO`) |

**Por qué un `onSchedule` que escribe Firestore y no un `onCall`.** Es el mismo
razonamiento que `reportes-trigger.js` ya había escrito para el reporte a issue:
la autorización la hacen las reglas de Firestore, así que el panel lee con el
permiso que ya tiene y un endpoint nuevo solo agregaría una superficie de
autenticación que hay que escribir, testear y no equivocar. Y
`reconciliacion.js` dejó el criterio general: no se agrega un `onCall` cuando la
vía ya sancionada por la arquitectura alcanza.

**Lo que se pierde, dicho de frente:** el panel no puede pedir «recalculá
ahora». Ve el resumen de la última corrida. No es una pérdida real —los informes
de GA4 tardan de 24 a 48 horas, así que un botón de refrescar traería el mismo
número— pero es un desvío del pedido y conviene tenerlo escrito.

**Cinco decisiones chicas que el diseño no tenía y ahora sí:**

1. **Un informe por pregunta, y una ventana por llamada.** Cinco `runReport`
   chicos en vez de uno con las dimensiones cruzadas: un `pagePath` ×
   `deviceCategory` × canal devuelve el producto de las tres y hay que volver a
   agregarlo de este lado, que es exactamente donde los números se rompen. Y sin
   usar los dos `dateRanges` que la API acepta, porque entonces GA4 agrega por su
   cuenta una dimensión `dateRange` y las filas se duplican con un valor extra.
   **Las tres tandas van en serie**, y eso sí es obligatorio: son trece informes
   y la cuota de la Data API es de **10 pedidos concurrentes por propiedad**, así
   que un `Promise.all` sobre los trece devuelve `RESOURCE_EXHAUSTED` — y no
   siempre, sino según cuáles terminen primero, que es la peor forma de fallar.
   En serie el pico es de seis, y el costo son tres round trips en una Function
   que corre una vez por día.
2. **La variación es `null`, no `0 %`, cuando la ventana anterior fue cero.**
   Dividir da infinito, y «+100 %» sobre una base de cero es el número que un
   anunciante pincha primero. Es el estado del **primer mes entero** de
   medición, no un borde raro: la pantalla dice «sin comparación todavía».
3. **Un evento propio que todavía no ocurrió sale en cero explícito.** GA4 no
   devuelve fila para un evento con cero ocurrencias, y sin ese relleno la
   pantalla no puede distinguir «cero clics de inscripción» —un dato— de «este
   evento no está enganchado» —un bug—: las dos se ven como un hueco.
4. **Cada fuente lleva su propio estado.** Las dos APIs fallan por separado, y
   un resumen a medias es más útil que ninguno: si GA4 contesta y Search Console
   no, la pantalla muestra GA4 y explica la otra.
5. **La respuesta cruda de un error va al log, nunca al documento.** El panel lee
   ese documento; volcarle el cuerpo de una respuesta de Google es la clase de
   fuga que el `auditor-privacidad` busca. Al log sí, porque un 403 sin cuerpo no
   distingue «la property no existe» de «la cuenta de servicio no tiene acceso»,
   que son dos pasos de consola distintos. **El recorte del motivo va del lado
   que escribe** y no solo del que lee: `e.message` lo arma `googleapis`, no
   este repo, y el tope en el lector llega después de persistir.
6. **Las dimensiones que se le piden a GA4 son una lista blanca.** Es el
   invariante del [§5.3](#53--el-invariante-nuevo-que-esto-crea-y-que-hay-que-testear)
   visto **del lado que lee**, que hasta acá no lo protegía nada. `pagePath` no
   lleva la query; **`pagePathPlusQueryString` sí** — una palabra de diferencia,
   y el ranking de páginas del panel mostraría `?q=<lo que alguien tipeó>`. Por
   la misma puerta entran `city`, `region`, `userAgeBracket`, `userGender` o
   `pageLocation`. Las cinco permitidas son agregados sin persona (una ruta
   pública, un canal, una categoría de aparato, el nombre de un evento propio,
   una fecha), pedir otra **corta el informe** en vez de emitirlo, y el test
   compara el conjunto exacto. Search Console tiene la suya, con dos: `query` y
   `page` — se dejan afuera `country` y `device`, que sobre un puñado de
   consultas de un sitio chico dejan de ser un agregado.

**Y una decisión de privacidad que hay que escribir, porque este repo las
escribe:** las **consultas de Search Console son texto que una persona tipeó**
—en Google, no acá, pero tipeó—. Es el único campo de texto libre de procedencia
desconocida que este frente trae al proyecto, y **se acepta**, por tres cosas que
se sostienen juntas: Google ya descarta las consultas anonimizadas (las que
hicieron muy pocos usuarios), el documento es `read: if esAdmin()` con su test
de reglas, y la pantalla lo escapa como cualquier texto (React, sin
`dangerouslySetInnerHTML`, sin armar un `href` con la consulta). **Lo que no
puede pasar, y es la parte accionable:** ese texto no sale del panel. Ni a la
analítica del panel (salida 4, donde la regla de contenido rige entera), ni a un
export, ni a un issue de GitHub, ni a un mensaje de reporte. Es lo mismo que ya
vale para el contenido del formulario, aplicado a un dato que entra en vez de
uno que estaba. Lo mismo, más leve, para la dimensión `page`: devuelve URLs
completas y **podría** traer query si Google llegara a indexar una URL con
parámetros — hoy no puede (la canónica es sin query, `/admin` es `noindex` y
está bloqueada en `robots.txt`), pero es el mismo canal.

**Y lo que la pantalla hace con todo eso** — es la mitad que sostiene **D-272**.
El andamiaje de B-502 era honesto por construcción, porque no leía nada. Con
datos entrando aparecen **cuatro situaciones que se ven parecidas y piden
acciones distintas**, y confundir dos es cómo un tablero empieza a mentir:

| Situación | Qué pasó | Qué dice la pantalla |
|---|---|---|
| **sin documento** | la Function nunca corrió | «todavía no llegó ningún resumen; la lectura corre una vez por día» |
| **sin configurar** | falta el `propertyId` o el sitio de Search Console | «falta un paso de configuración», y **cuál** |
| **falla** | la API dijo no (permiso, cuota, property equivocada) | el motivo, en el acento |
| **sin datos** | la API contestó bien y **el número es cero** | «contestó bien y todavía no hay volumen: los números están en cero de verdad, no falta nada» |

La última es la que un tablero corriente muestra como «0 visitas», y es la que
motivó D-272: un cero durante tres semanas parece un tablero roto, y el dueño no
puede distinguirlo de un enganche que no funciona. Las distingue
`src/lib/resumenDelSitio.ts`, que es puro y está testeado caso por caso.

**Una lentitud de la API no es una falla** (B-2235). Cada informe de GA4 tiene 20 s
y, si no contesta a tiempo o devuelve un 5xx, se reintenta **una vez** a los 3 s:
la Data API a veces se cuelga en un pedido que todos los otros días contesta en
segundos, y sin el reintento eso dejaba la mitad de GA4 en «falla» un día entero y
mandaba el mail de alerta. Un 4xx (permiso, property equivocada) no se reintenta:
daría lo mismo. Si la alerta llega igual, ya no es un timeout suelto.

**La serie diaria de visitas** (B-2236, pedido del dueño: «gráficos lineales con
las visitas diarias, filtros por día, por semana, por mes, históricos»). Un
informe más, `pedidoSerieDiaria`, con la dimensión `date` —que ya estaba en la
lista blanca— y tres métricas: `sessions`, `screenPageViews` y `newUsers`. **Solo
métricas sumables**, porque el panel agrupa por semana y por mes sumando días;
`activeUsers` no se guarda, porque la misma persona dos días seguidos son dos en la
suma y una en la semana. Lleva el mismo filtro que excluye `/admin`, así que la suma
de un mes puede dar un poco menos que el total de 28 días de arriba, que no lo filtra.

- **Todo el histórico en cada corrida**, desde `INICIO_DE_LA_SERIE` (2026-09-01)
  hasta ayer: es a la vez el backfill —la primera corrida trae desde el 2026-09-03— y
  la corrección de los días que GA4 todavía estaba completando. Son unas cien filas
  hoy, unas 365 por año; un informe por día no mueve la cuota.
- **Acumulativa** (`unirSerie`): lo de hoy pisa el mismo día guardado, y lo guardado
  que hoy no vino se queda. Si GA4 un día deja de devolver fechas viejas, la serie del
  panel no se acorta.
- **Documento propio**, `sistema/analitica-serie`, y no un campo de
  `analitica-sitio`: aquél es una foto que se reescribe entera; ésta crece. Se escribe
  **después** del resumen, con su propio `try` y en transacción: si falla, el resumen
  del día ya está y la serie queda como estaba (alerta `analitica-sitio-serie` en el
  log).
- El panel la lee y la agrupa en `src/lib/serieDelSitio.ts` (puro, con test): rellena
  en cero los días que GA4 no devuelve, nunca dibuja antes del primer día medido y
  marca `parcial` la semana o el mes que el rango corta.

### 9.4 · Los pasos de consola del dueño

> **Settings de propiedad, vistos el 2026-09-25** (B-773, con capturas del dueño):
> Google Signals **desactivado**; recogida de datos proporcionados por los usuarios
> **desactivada**; ubicación y dispositivo granulares **apagado**; personalización
> de anuncios **0 de 307 regiones** (estaba en 307, el default, y se apagó ese
> día). En la Medición mejorada, «Interacciones con formularios» quedó apagado el
> mismo día (B-874). Ninguno de estos lo sostiene un test: si alguien los vuelve a
> prender, nada lo va a marcar en rojo.

**Un agente no puede hacer ninguno de estos, y no es una limitación técnica: es
el §5.4 del `CLAUDE.md`.** Son credenciales y permisos sobre recursos del dueño.
**Los cinco primeros están hechos** — el dueño los corrió el 2026-09-07 y se
verificaron de punta a punta forzando una corrida del job: el log dice
`analítica del sitio actualizada`, o sea que las dos APIs contestaron y
`sistema/analitica-sitio` se escribió (**B-790**). Quedan el **6** (opcional) y
el **7**, que es el que corre el reloj.

Quedan escritos igual, y no es archivología: son los pasos a rehacer si se cambia
de propiedad de GA4, de dominio o de cuenta de servicio, y cada uno dice con qué
error se manifiesta cuando falta. Mientras alguno faltaba, la pantalla lo decía
con todas las letras («falta un paso de configuración para Google Analytics:
`GA4_PROPERTY_ID` sin configurar») en vez de mostrar un cero.

Van en este orden porque cada uno se verifica con el anterior hecho.

**1 · Habilitar las dos APIs** (una vez, en el proyecto de Google Cloud)

```bash
gcloud services enable analyticsdata.googleapis.com \
  searchconsole.googleapis.com --project agenda-literaria
```

> ✅ **Hecho el 2026-09-07** por el dueño, y verificado con el comando de abajo:
> las dos APIs aparecen habilitadas (`Google Analytics Data API`, `Google Search
> Console API`).

*Cómo verificar:* `gcloud services list --enabled --project agenda-literaria | grep -E 'analyticsdata|searchconsole'`
tiene que devolver las dos líneas. Sin esto, la Function loguea un 403 con
`SERVICE_DISABLED` y un link para habilitarla — que es el error más fácil de
leer de los cuatro que pueden pasar acá.

**2 · Dar acceso de lectura a la cuenta de servicio en GA4** — ✅ **hecho el 2026-09-07**

`calendar-sync@agenda-literaria.iam.gserviceaccount.com` — **la misma que ya
tiene el calendario**, no una nueva.

En Google Analytics: Administrar → (columna Propiedad) **Accesos a la
propiedad** → **+** → Agregar usuarios → pegar ese mail → rol **Lector** →
destildar «Notificar por correo» (una cuenta de servicio no lee mails) →
Agregar.

*Cómo verificar:* la cuenta aparece en esa misma lista con rol «Lector». Si el
rol quedara en «Nadie», la Data API devuelve
`User does not have sufficient permissions for this property` — que es lo que la
pantalla del panel va a mostrar textualmente.

**3 · Dar acceso de lectura a la misma cuenta en Search Console** — ✅ **hecho el 2026-09-07**

En Search Console: la propiedad de `agendaleh.ar` → Configuración → **Usuarios y
permisos** → Agregar usuario → pegar el mismo mail → permiso
**Restringido** (alcanza: solo se lee) → Agregar.

*Cómo verificar:* aparece en la lista. Con el permiso mal puesto la API devuelve
403 con `User does not have sufficient permission for site`.

**4 · Cargar los dos identificadores en `functions/.env` y desplegar** — ✅ **hecho el 2026-09-07**

```
GA4_PROPERTY_ID=<el id NUMÉRICO de la propiedad>
SEARCH_CONSOLE_SITE=<sc-domain:agendaleh.ar   o   https://agendaleh.ar/>
```

> ⚠️ **El `propertyId` NO es el `G-9CFMHSSGRC`.** Ese es el *measurement id*, el
> que va en el tag del navegador. La Data API pide el **id numérico** de la
> propiedad, que está en Administrar → **Configuración de la propiedad** →
> Detalles de la propiedad (arriba a la derecha, «ID de propiedad»).
> Confundirlos devuelve un 403 que no dice cuál de los dos está mal, y es el
> primer lugar donde este ítem se traba.

> ⚠️ **`SEARCH_CONSOLE_SITE` es la propiedad tal cual se registró.** Si el
> dominio se verificó **por DNS**, es `sc-domain:agendaleh.ar` (sin `https://`,
> sin barra). Si se registró como **prefijo de URL**, es `https://agendaleh.ar/`
> **con la barra final**. No son intercambiables: con la que no es, 403.
>
> ✅ **Resuelto el 2026-09-07: es `sc-domain:agendaleh.ar`**, ya cargado. Dos
> señales que coinciden: el DNS de `agendaleh.ar` tiene un TXT
> `google-site-verification=` en el apex —el único método de verificación de una
> propiedad de dominio— y el dueño confirmó que en el selector de Search Console
> aparece **sin el `https://`**, que es como se lista una propiedad de dominio.
>
> **Cómo distinguirlas de un vistazo**, que es la pregunta que costó: en el
> selector de propiedades, una **propiedad de dominio** se lista como
> `agendaleh.ar` a secas y cubre todo lo de abajo (con y sin `www`, http y https,
> subdominios); un **prefijo de URL** se lista **con el esquema y la barra**,
> `https://agendaleh.ar/`, y cubre solo eso. La de dominio se verifica **solo**
> por DNS; el prefijo admite además archivo HTML, etiqueta `meta`, Analytics o
> Tag Manager — así que el TXT del DNS es señal fuerte pero no prueba, y por eso
> hicieron falta las dos.

Los dos son identificadores de recursos, no credenciales, y por eso pueden ir en
un `.env` versionado — `tests/env-versionados.test.ts` los tiene como excepción
nombrada, con el motivo escrito ahí.

Después: `firebase deploy --only functions:traerAnaliticaDelSitio`.

**5 · Confirmar que la zona horaria de la propiedad de GA4 es la del proyecto** — ✅ **hecho el 2026-09-07**

Administrar → Configuración de la propiedad → **Zona horaria de los informes** →
`(GMT-03:00) Buenos Aires`.

*Por qué importa:* la Function manda fechas explícitas (`2026-09-17`) y GA4 las
interpreta **en la zona de la propiedad**. Si no coincide, los números **no
fallan**: se corren un día. Es la trampa 1 del §13 con otra cara, y no hay forma
de detectarla desde el código.

**6 · Cargar el `sitemap.xml` en Search Console** (opcional, y conviene)

Search Console → Sitemaps → `https://agendaleh.ar/sitemap.xml` → Enviar. Ya
existe desde B-109; cargarlo hace que Google descubra las páginas nuevas más
rápido en vez de esperar a encontrarlas.

**7 · Registrar `eje` y `slug` como dimensiones personalizadas de evento** (B-798)

**Este es el que corre el reloj y conviene hacerlo aunque el resto quede para
después.** Un parámetro de evento **no se puede consultar** por la Data API hasta
que está registrado como dimensión personalizada, y **el registro no es
retroactivo**: los datos empiezan a acumularse desde que se registra. O sea que
registrarlo hoy es lo único que hace posible verlo el mes que viene.

En Google Analytics: Administrar → **Definiciones personalizadas** → *Crear
dimensión personalizada*, alcance **Evento**, dos veces:

| Nombre de la dimensión | Parámetro del evento | Qué va a tener |
|---|---|---|
| `eje` | `eje` | `tipo` · `arancel` · `modalidad` · `provincia` · `barrio` · `ciudad` · `tag` · `busqueda` · `cuando` · `abierta` · `cursada` · `otro` |
| `slug` | `slug` | slugs de taxonomía, unidos por coma — **solo** de los siete primeros ejes ([§7.6](#76--filtro_sin_resultados-dice-cuál-filtro-no-solo-que-hubo-uno-b-798)) |

`eje` es vocabulario cerrado y `slug` son valores con forma de slug que el sitio saca
de los chips: **ninguno puede llevar el texto que alguien tipeó**, y eso es una
garantía del código, no de la consola. Ojo con una media verdad: «forma de slug» no es
«slug de la taxonomía». El mapa de los chips se llena desde la URL sin contrastarlo
contra las opciones, así que un `?barrio=lo-que-sea` escrito a mano llega igual a
GA4. **Al panel no**: la Function contrasta cada slug contra las opciones aprobadas de
su eje antes de escribir el resumen (D-1271, B-2161). Van con `panel` y `via`, que son los parámetros de los
otros dos eventos propios y siguen la misma regla.

El límite del plan gratuito es 50 dimensiones de evento por propiedad, y esta es
otra propiedad que la del panel, así que sobra.

*Cómo verificar:* con volumen, en Explorar → exploración libre, `eje` aparece
como dimensión y se puede desglosar `filtro_sin_resultados` por ella. Sin el
registro, la Data API devuelve la cuenta y nada más — que es exactamente el
síntoma con el que nació B-798.

> ✅ **Hecho el 2026-09-25**, con los nombres visibles «Eje del filtro sin
> resultados» y «Opción del filtro sin resultados» (el nombre visible no importa: la
> Data API consulta por el parámetro). El mismo día entraron `customEvent:eje` y
> `customEvent:slug` a `DIMENSIONES_PERMITIDAS`, que era una decisión de privacidad y
> quedó escrita en **D-1271**. Los datos se acumulan desde esa fecha, no antes.

**Cómo verificar que todo quedó bien, de punta a punta**

1. Forzar una corrida sin esperar al día siguiente:
   ```bash
   gcloud scheduler jobs run firebase-schedule-traerAnaliticaDelSitio-southamerica-east1 \
     --location southamerica-east1 --project agenda-literaria
   ```
2. Mirar el log: `firebase functions:log --only traerAnaliticaDelSitio`. La línea
   buena dice `analítica del sitio actualizada` con `ga4: ok` y
   `searchConsole: ok`.
3. Abrir el panel → Estadísticas → pestaña **El sitio público**. Si los pasos
   están bien y todavía no hay volumen, va a decir «contestó bien y todavía no
   hay volumen», que es el resultado **correcto** durante el primer mes: la
   diferencia con «falta un paso» está a la vista, que es todo el punto de §9.3bis.

**Los cuatro errores que puede tirar, y qué es cada uno**

| Lo que dice el log o la pantalla | Qué es | Qué hacer |
|---|---|---|
| `GA4_PROPERTY_ID sin configurar` | falta el paso 4 | cargar el `.env` y desplegar |
| `SERVICE_DISABLED` / «has not been used in project» | falta el paso 1 | habilitar la API |
| `User does not have sufficient permissions for this property` | falta el paso 2, o el `propertyId` es de otra propiedad | revisar los dos, en ese orden |
| `User does not have sufficient permission for site` | falta el paso 3, o `SEARCH_CONSOLE_SITE` no es la forma con la que se registró la propiedad | revisar el paso 3 y la nota de `sc-domain:` |

---

## 10 · Lo que el propósito comercial abre y nadie nombró

> **Resuelto el 2026-12-03 (B-2231, D-1279):** la publicidad es propia —sin red, sin
> scripts de afuera—, con su contador sin cookies (`/senal`) y `/vidriera.json` como
> salida 36 de `07-seguridad.md`. Lo de abajo queda como el planteo original.

**Vender publicidad significa poner un anuncio en el sitio.** Eso es una **salida
pública nueva**, y hoy el sitio no tiene **un solo script de afuera** — verificado
en el §1. No se resuelve acá; se anota, porque va a llegar, y llega con una
superficie que este documento entero se ocupó de mantener chica.

Lo que habría que decidir cuando toque (**B-377**):

| Qué | Por qué importa |
|---|---|
| **Dónde va el inventario** | en el listado, entre las filas; en la cartelera; en el detalle. Cada lugar es una salida distinta de las diez del §5, y la del detalle es la que está indexada |
| **Vendido por nosotros, o por una red** | son dos mundos. **Vendido por nosotros** es una imagen y un link cargados como una actividad más: **cero scripts de terceros**, cero cookies, y el conteo lo hace el mismo evento propio de la mitad **b**. **Una red** (AdSense y compañía) es un script de un tercero que trae los suyos, cookies de seguimiento, y **contenido que no controlamos en una página nuestra** |
| **Qué le pasa al §5** | una red de anuncios recibe la URL de la página donde se muestra, igual que GA4 — pero además puede poner sus propias cookies y su propio identificador. Es una fila nueva en la tabla de salidas, y la más difícil de auditar de todas, porque lo que se manda lo decide el script del tercero |
| **Qué le pasa al peso** | el §6 acaba de medir 152 KB por el tag de GA4 en una página de 18 KB. Una red de anuncios pesa **más** que eso, y en la misma página |
| **Qué le pasa al sitio** | «efímera cultural en risografía» (D-146) con un banner de una red arriba deja de ser eso. Es una decisión de identidad y no solo técnica |

**Lo que este documento recomienda dejar anotado como preferencia:** si se vende
publicidad, **vendida por nosotros y servida por nosotros** — una imagen, un link,
cargados por el panel como se carga una actividad. Es la única forma que no le
agrega un script de tercero al sitio, y la que deja el conteo del lado nuestro,
donde ya vamos a tener los eventos.

---

## 11 · El orden en que conviene hacerlo

Porque el orden acá no es cosmético: GA4 no mide retroactivamente, así que **cada
semana sin el tag es una semana de historia que no se recupera**.

| # | Qué | Por qué en ese lugar |
|---|---|---|
| 1 | **El tablero del catálogo** | ✅ hecho. Sirve desde hoy y no espera nada |
| 2 | **Search Console** (**B-373**) | no necesita ninguna decisión, no pone cookies, no agrega JS, y contesta la pregunta que justifica el proyecto. **Diferido a propósito, no descartado**: el dueño lo deja para el final de todo. El motivo por el que igual conviene no demorarlo mucho es de calendario y sigue vigente — Search Console no muestra histórico anterior a la conexión, así que cada día sin conectarlo es un día que no se recupera |
| 3 | **El banner y el consentimiento** (**B-376**, camino C3) | ✅ construido — es la pieza que hace que el tag esté informado desde el primer día en que mide de verdad |
| 4 | **El tag de GA4** (**B-372**) | ✅ código y enganche en `Base.astro` hechos, incluido el chequeo del [§5.3](#53--el-invariante-nuevo-que-esto-crea-y-que-hay-que-testear) y el de `page_referrer` (D-253). **B-480 se resolvió el 2026-09-03** — ver [§7.4](#74--lo-que-el-código-no-puede-tapar-b-480)— y desde ahí el tag mide en producción |
| 5 | **Los eventos propios** (**B-375**) | ✅ construidos **y midiendo** desde el 2026-09-03, con B-372 y B-480 cerrados: el clic en el botón de inscripción y el filtro que deja cero. El tercero, el del tríptico (**B-601**), se enganchó el 2026-09-07, y el cuarto, el del banner de ciudad (**B-963**), el 2026-09-24 |
| 6 | **El resumen vendible en el panel** (**B-374**) | ✅ construido (2026-09-03) — y con un desvío del criterio que decía «recién cuando haya un mes de datos y `estadisticas-abrir` diga que el tablero se abre». **El criterio era correcto para el orden y se cumplió por el otro lado:** lo que se construyó no muestra un cero ni un número inventado, sino cuál de las cuatro situaciones está pasando ([§9.3bis](#93bis--cómo-quedó-construido-b-374-y-b-373)), así que sirve **antes** de que haya datos — dice si los pasos de consola están bien. Lo que sigue esperando el mes de datos son los números, no la pantalla. Ver [§9.4](#94--los-pasos-de-consola-del-dueño) para lo que falta del lado del dueño |

---

## 12 · El backlog de este frente

| Ítem | Qué es | Estado |
|---|---|---|
| **B-370** | **Analítica del sitio público** — el ítem paraguas, y este documento | ✅ **todo el código está** (tablero, banner, tag, los cuatro eventos propios —el cuarto, el del banner de ciudad, desde B-963—, las tipografías autoalojadas y la lectura de GA4 + Search Console al panel). Los cinco pasos de consola del [§9.4](#94--los-pasos-de-consola-del-dueño) se hicieron el 2026-09-07 (B-790) y el evento del tríptico se enganchó el mismo día (B-601). Lo que falta: el **mes de datos** que ninguna de las dos APIs mide para atrás, y el **paso 7** del §9.4 con su mitad de código (B-798). Los tres ítems 🔵 futuro siguen fuera de alcance a propósito |
| **B-371** | Decisión del dueño: aceptar el costo de JavaScript en la página de detalle, con el número del [§6](#6--el-costo-en-la-página-de-detalle-medido) | ✅ resuelto — **aceptado** (D-251) |
| **B-372** | **Instalar el tag de GA4** en las páginas públicas — la mitad vendible entera, sin un evento propio. Incluye el chequeo del §5.3 y el de `page_referrer` (D-253) | ✅ **hecho (2026-09-03)** — código, enganche en `Base.astro` y B-480 resuelto en la consola. En el camino salió D-254, el `preconnect` a `googletagmanager.com` sin condicionar al consentimiento |
| **B-373** | **Search Console**: conectar el dominio y leerlo | ✅ conectado el 2026-09-03; **la lectura al panel está construida** (2026-09-03) — con qué se busca y qué páginas rankean, en la pestaña «El sitio público». Los dos pasos que faltaban —el permiso **Restringido** para `calendar-sync@` y `SEARCH_CONSOLE_SITE=sc-domain:agendaleh.ar`— se hicieron el 2026-09-07 (B-790). Falta el volumen, no un paso |
| **B-374** | La Function que lee la Data API de GA4 para el resumen vendible del panel | ✅ **construida** (2026-09-03): `traerAnaliticaDelSitio`, diaria, escribe `sistema/analitica-sitio`, y el panel la lee con estado vacío honesto por situación ([§9.3bis](#93bis--cómo-quedó-construido-b-374-y-b-373)). Lo que un agente no podía hacer —habilitar la Data API, el rol **Lector** para `calendar-sync@` y `GA4_PROPERTY_ID`— lo hizo el dueño el 2026-09-07 y quedó verificado con una corrida forzada del job (B-790, [§9.4](#94--los-pasos-de-consola-del-dueño)). Falta **un mes de datos**, que es lo que la pantalla dice mientras no lo haya |
| **B-375** | Los **eventos propios** de la mitad de mejora: el clic en el botón de inscripción y el filtro que deja cero | ✅ construidos **y ya miden**, con B-372 y B-480 cerrados |
| **B-376** | El **aviso de privacidad** y el consentimiento — decisión del dueño entre C1, C2 y C3 | ✅ resuelto — **C3** (D-250), banner construido |
| **B-377** | El **inventario publicitario**: una salida pública nueva | ✅ hecho (2026-12-03) como **B-2231** (D-1279) |
| **B-378** | El tablero del catálogo es una foto y no una serie: guardar la foto para ver la tendencia | ✅ hecho (2026-09-28) — se guarda en `/fotosDelCatalogo/{AAAA-MM}`, la saca el panel de un admin. Dibujar la serie es **B-2164** |
| **B-2236** | Las visitas del sitio en el tiempo: gráfico de líneas por día, semana o mes, con todo el histórico | ✅ hecho (2026-12-03) — `sistema/analitica-serie` y «Las visitas en el tiempo» en la pestaña del sitio; ver §9.3bis |
| **B-379** | El tablero agrupa en el navegador; con miles de actividades conviene un agregado | ✅ hecho (2026-12-03) — `sistema/estado-del-catalogo`, D-1298 |
| **B-480** | **Era bloqueante para B-372:** apagar «Búsquedas en el sitio» y «Clics salientes» (Enhanced Measurement) en la consola de GA4 — ningún código de este repo los tapa (D-253, §7.4) | ✅ **hecho (2026-09-03)**, y con dos apagados más que aparecieron al configurarlo: los `page_view` por historial de navegación —el buscador reescribe la URL en cada filtro— y el borrado de la clave de consulta `q` en «Ocultar datos», que es la red durable |
| **B-481** | Las tipografías (`fonts.googleapis.com`/`fonts.gstatic.com`) eran una conexión a un tercero en el load, la misma clase que D-254 sacó para GA4 — autoalojarlas la elimina | ✅ **hecho (2026-09-03)** — servidas desde `/fuentes/`, **cero terceros** en el load y un pedido menos, con los números en [§7.4ter](#74ter--las-tipografías-autoalojadas-b-481). D-340 |
| **B-500** | El aviso «ya-paso»: reencuadrado (D-270) y después sacado del todo (D-273), porque la lista crece sin techo y no pide acción para casi nada | ✅ hecho (2026-09-03) |
| **B-501** | El tablero pasa a pestañas internas — «El catálogo» / «El sitio público» (D-271) | ✅ hecho (2026-09-03) |
| **B-502** | La pestaña «El sitio público»: el andamiaje honesto de lo que B-374 va a mostrar, sin datos inventados (D-272) | ✅ hecho (2026-09-03) |
| **B-798** | `filtro_sin_resultados` decía **cuántas** veces, no **cuál** filtro dejó la lista vacía ([§7.6](#76--filtro_sin_resultados-dice-cuál-filtro-no-solo-que-hubo-uno-b-798)) | ✅ **hecho (2026-09-25)** — la emisión desde el 2026-09-09 (`eje` cubre los once filtros; **`busqueda` es un eje, nunca el texto tipeado**), las dos dimensiones registradas en la consola y pedidas por la Function en el informe `sinResultados` (D-1271), y el desglose en la fila del panel. Los datos se acumulan desde el registro: GA4 no es retroactivo |
| **B-601** | El tríptico «¿Qué hay ahora?» (B-600) no emitía ningún evento: `clic_triptico`, con la clave del panel y nada más ([§7.5](#75--el-tercer-evento-propio-el-tríptico-b-601)) | ✅ **enganchado el 2026-09-07**. El handler va en `Buscador.tsx` y no adentro del componente, y el motivo es que **el mismo componente lo pintan el build y la island**: el del build no se hidrata, así que un `medirSitio` adentro entraría en los dos usos y mediría en uno solo. Con la prop, el único que la pasa es el que puede medir, y el HTML del build sigue sin una línea de JavaScript por esta sección. Consecuencia escrita: **se mide el clic de la island**, no el del HTML previo a hidratar. **Lo que sigue sin decidir es el clic del pie** «+N más» de B-791: si cuenta como clic del panel o como evento propio (D-470) |
| **B-963** | El banner de ciudad (B-961) no emitía ningún evento: `clic_banner_ciudad`, con la ciudad en slug y nada más ([§7.7](#77--el-cuarto-evento-propio-el-banner-de-una-ciudad-b-963)) | ✅ **hecho (2026-09-24)**. Vocabulario cerrado —las ciudades con banner, copiadas de `BANNERS_DE_CIUDAD` con un test que ata las dos listas—, nunca el destino ni el nombre del emprendimiento. El handler va en el componente porque, a diferencia del tríptico, lo monta solo la island. Falta el castellano de la fila en el tablero del panel |

---

## Ver también

- [`09-analitica.md`](09-analitica.md) — la analítica del **panel**: ocho eventos,
  su vocabulario y la garantía de que no sale contenido. Es el estándar que la
  mitad **b** tiene que cumplir.
- [`07-seguridad.md`](07-seguridad.md#analítica-del-panel) — la salida 4 y cómo se
  verifica; el alcance nuevo del [§5.2](#52--por-qué-eso-igual-está-bien-dicho-con-precisión);
  y la **salida 12**, la analítica del sitio público, con la advertencia de
  Enhanced Measurement que este documento cita en el [§7.4](#74--lo-que-el-código-no-puede-tapar-b-480).
- [`12-sitio-publico.md`](12-sitio-publico.md) §11.1 — la decisión 4 del dueño,
  que es la que se contestó acá.
- [`06-decisiones.md`](06-decisiones.md) — **D-860** (por qué el tablero arranca
  por el catálogo), **D-201** (GA4 en el sitio público, con su costo medido y el
  alcance de la regla de contenido), **D-250** (el banner es C3, y qué significa
  «rechazar» de verdad), **D-251** (el costo de JS aceptado, con el número),
  **D-252/D-253** (las decisiones técnicas de B-372/B-375, y lo que Enhanced
  Measurement de GA4 no deja tapar desde el código), **D-254** (por qué el
  `preconnect` a GA4 se sacó en vez de condicionarlo, y la red que lo cubre),
  **D-340** (las tipografías se autoalojan en vez de condicionarse — B-481, la
  misma decisión que D-254 aplicada al último tercero que quedaba) y **D-341**
  (por qué la lectura de GA4 va por un documento de Firestore y no por un
  `onCall`, y las cuatro situaciones que la pantalla distingue).
