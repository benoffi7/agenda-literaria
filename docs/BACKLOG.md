# Backlog

**Esto es lo que falta hacer.** El rastro de lo ya cerrado —lo hecho y lo
descartado, con su prosa entera— vive en
[`BACKLOG-cerrados.md`](BACKLOG-cerrados.md), y se mueve solo:
`node scripts/archivar-backlog.mjs` se lleva de acá todo lo que quedó
`✅ hecho` o `❌ descartado`. El 2026-09-17 eran 372 de 433 ítems y el 87% de las
líneas, así que lo pendiente estaba enterrado adentro del rastro.

**Un `B-` que este archivo cite y no tenga**, está en el de cerrados: los ítems
se citan por id desde la prosa de otros —hay 96 así— y el corte no los reescribió
uno por uno, porque el id es la dirección y sigue siendo única entre los dos
archivos. Si no aparece acá, buscalo allá.

**Todo reporte de posible bug entra acá**, incluso si se arregla en el momento:
en ese caso se carga y se marca `✅ hecho` en la misma tanda, y la próxima
corrida del archivador lo manda al otro archivo. Lo que se arregló sin ítem va a
la tabla de [Cerrados](BACKLOG-cerrados.md#cerrados), que también está allá.
**Nada se borra**: el rastro importa más que la prolijidad de la lista.

Prioridades: **P0** rompe algo o pierde datos · **P1** bloquea el objetivo del
proyecto · **P2** mejora real · **P3** cuando sobre tiempo.

> **Los números no se reciclan.** El próximo
> `B-` libre se calcula sobre **los dos archivos** —la mitad de los ids usados
> está en el de cerrados—, así que el tablero (`npm run tablero`) lo dice bien.
> Un id **reservado por una tanda y nunca escrito** lo lee el tablero de la
> sección `## Rangos` del archivo de coordinación de la tanda (B-1051, D-981).

> **Los huecos de numeración y los rangos que reservaron las tandas** están
> explicados al final de [`BACKLOG-cerrados.md`](BACKLOG-cerrados.md), en «Huecos de
> numeración». Se movieron ahí en la limpieza del 2026-09-25: son rastro, no trabajo.

---

## Decisiones pendientes del usuario

**No hay ninguna decisión del dueño pendiente.** Las ya resueltas, con sus tablas
(DEC-1 a DEC-15, B-28, B-29, B-102, B-124), están en
[`BACKLOG-cerrados.md`](BACKLOG-cerrados.md) § «Decisiones pendientes del usuario».

## Pendiente de acción manual del dueño

- **B-2240** — **verificar en la consola de Firebase que App Check esté exigiendo
  («Enforced») en Firestore.** Los formularios públicos de Espacios y de propuestas
  escriben sin login, y las reglas no tienen tope de cantidad: App Check en
  enforcement es la única capa que frena a un script que cree miles de fichas
  (pen-test del 2026-12-03, M-2). App Check → Firestore → estado, y que las
  solicitudes no verificadas estén cerca de cero.

- **B-2221** — corregir en el panel la fecha de fin del encuentro del 25/09 de
  **Tertulias Fanzineras**: dice el año **4050**. En el calendario público es un
  evento de dos mil años. Desde B-2221 el formulario no deja guardarla así, así que
  al abrirla y guardar va a marcar justo ese campo.
- **B-2167** — revisar once pares de actividades publicadas que parecen duplicadas:
  el filtro «Posibles duplicados» del listado los muestra juntos. Dejar una de cada
  par que sea la misma.
- **B-2166** — corregir la sede con un barrio «Rosario» sobrante en Rosario (la ciudad
  ya lo dice): desde el 2026-09-28 el aviso «Publicadas con un lugar que no cierra» del
  tablero la señala. En la actividad, «Dónde» → abajo de «Ciudad» aparece «Barrio» con
  el botón **«Quitar el barrio»** (hasta B-2173 ese campo no se veía fuera de CABA);
  quitarlo y guardar.
- **B-2168** — corregir en el panel los dos destinos de inscripción que el script no
  pudo decidir solo: «buscando» en *Club Pino presenta: Al margen de los libros*, y un
  @usuario y un mail juntos en *Buenos Aires desde los ojos de Roberto Arlt*. El resto
  ya se corrigió el 2026-09-29.
- **B-1235** — convertir en el panel de producción una propuesta con foto y
  confirmar que la actividad reabre con el flyer. Está en manos de la socia del
  dueño desde el 2026-09-25.
- **B-731** — esperar el resultado de la validación de «location» que se pidió en
  Search Console el 2026-09-25 (llega por mail). Nada que hacer hasta entonces.

## P0 — rompe algo o pierde datos

## P1 — bloquean el objetivo del proyecto

### B-2237 · `firestore.rules` pesa 207 KB y el límite de Firestore es 256 KB · P1 — revisión de arquitectura (2026-12-03)

Creció de 146 KB a 207 KB entre septiembre y hoy; **cada directorio de Espacios suma
25–30 KB**, casi todo comentario (2.516 de 3.623 líneas; sin comentarios serían
49 KB). Con ferias (B-2230) y dos ítems más **se pasa el límite y el deploy de
reglas falla**. Arreglo: un test de presupuesto que falle arriba de ~220 KB y bajar
la prosa larga de las reglas a `docs/07-seguridad.md`, dejando una línea con el
porqué y la referencia D/B. Antes hay que ajustar los ~49 tests que leen el texto
de las reglas. **Bloquea B-2230.**

### B-2238 · El aviso de cookies dice «no se instala ninguna medición» y el contador de banners mide igual · P1 — auditor-privacidad (2026-12-03)

`AvisoDeCookies.astro:70-71` promete que no hay medición hasta elegir, pero
`ranura.ts` manda la señal del banner (y marca `sessionStorage`) sin mirar el
consentimiento, también a quien eligió «Rechazar». Es la clase de B-848: una
promesa que una función nueva volvió falsa. Arreglo recomendado: reescribir el
aviso («No se instala Google Analytics hasta que elijas. Los banners cuentan
vistas y clics, sin cookies ni datos tuyos») y dejar escrito en una D que el
contador queda exento; con test que ate la frase al código de `medicion.ts`.

### B-1235 · La imagen de una propuesta no queda en la actividad al promoverla · P1 — 🟡 arreglado y verificado por partes, falta una conversión real (2026-09-24)

> 🟡 **Causa encontrada y verificada contra el bucket de producción (2026-09-23).** No era la cadena de guardado: era el **CORS**. La respuesta con los bytes (`alt=media`) no manda `Access-Control-Allow-Origin` para ningún origen, así que el `fetch` de `promoverImagenDePropuesta` falla en el navegador («Failed to fetch»); en el emulador anda porque no aplica el CORS del bucket, y en la bandeja la foto «se ve» porque un `<img>` no lo necesita. **Hecho** (`de19dc2`, `d245919`): `cors.json` en la raíz (solo GET/HEAD desde los cuatro orígenes del sitio), y una alerta visible arriba del formulario cuando la foto no entra, con la causa y qué hacer (`avisoDeImagenNoPromovida`, `Conversion.imagenNoPromovida`). **Falta:** B-1235a, y probar una conversión real. Se cierra cuando una propuesta con foto se convierta y la actividad reabra con el flyer.

> 🟡 **Las dos mitades verificadas por separado (2026-09-24), y por qué eso
> todavía no es el cierre.** B-1235a quedó hecho, así que ahora se puede medir:
>
> - **El permiso del navegador, contra producción.** `curl -H 'Origin:
>   https://agendaleh.ar'` sobre una imagen del `events.json` responde
>   `access-control-allow-origin: https://agendaleh.ar`; con un origen ajeno **no
>   manda el header**. O sea que el `fetch` que fallaba ahora está autorizado, y
>   el bucket no quedó abierto a cualquiera.
> - **La cadena, contra los emuladores.** `tests/propuesta-a-actividad.integracion.test.ts`
>   escribe un flyer en `propuestas/` como lo deja la callable, lo promueve con el
>   **SDK de cliente**, guarda la actividad, la **relee** —el gesto con el que
>   apareció el bug— y acepta la propuesta: la galería vuelve con la imagen y su
>   `portada`, el original se borra y la copia queda.
>
> **Falta la conversión real en el panel de producción**, que es la única que
> junta las dos mitades: navegador de verdad, bucket de verdad y una propuesta con
> foto de verdad. Se cierra ahí.

**Por qué la suite podía estar verde con esto roto, que es lo que hay que no
repetir.** Ningún test ejecutaba `promoverImagenDePropuesta`: el del panel la
mockea, el del borrado del original va por el Admin SDK, y el resto de la cadena
es puro. Entre el mock y el Admin SDK quedaba justo la función que fallaba. Y no
era por falta de ganas: `vitest.config.ts` no definía
`PUBLIC_FIREBASE_STORAGE_BUCKET`, así que cualquier test que intentara ese camino
moría con `storage/no-default-bucket` **antes** de tocar el emulador. Esa clave ya
está, y con ella el archivo de integración nuevo.

**El reporte:** «cuando una propuesta con imagen se promueve a actividad, el
usuario pulsó usar imagen pero no la tomó». Apretó «Sí, usarla», la imagen se veía
en el formulario, y al reabrir la actividad **el campo «Flyer e imágenes» está
vacío**.

**Lo que se descartó en la sesión del 2026-09-23, con la cadena corrida de punta a
punta y todo en verde.** Queda escrito porque es la mitad del trabajo y sin esto
la próxima sesión lo repite:

- `PropuestasPanel.convertir` promueve y manda la imagen en `copia.imagenes`, con
  `portada: true` — ya cubierto por `tests/propuestas-panel.render.test.tsx`;
- `ActividadFormulario` montado con esa `copia` llega a `guardarActividad` con la
  imagen puesta (montado de verdad, no leyendo el fuente);
- `guardarActividad` la pasa a `crearActividad` y el schema no la rechaza;
- `formADocumento` la escribe, con y sin `ancho`/`alto`;
- `documentoAForm`/`imagenesDe` la leen de vuelta;
- ninguna Function escribe `imagenes` de `/actividades`: el trigger de aceptación
  borra el **original** en `propuestas/` y verifica antes la copia (B-863), y el
  barrido de huérfanas tiene 72 horas de gracia.

**O sea que falta evidencia de runtime**, que es lo único que la sesión no pudo
conseguir: si `promoverImagenDePropuesta` falló de verdad —`getDownloadURL`, el
`fetch` del objeto, el re-saneado del cliente sobre un archivo que el servidor ya
saneó— la conversión **sigue igual** y el motivo va a un aviso arriba del
formulario («La imagen que mandaron no se pudo traer (…). La actividad se abre sin
ella»). Ese aviso es hoy un párrafo entre otros y puede pasar desapercibido, que
es justo lo que haría que el modo de falla se lea como «no la tomó».

**Próximo paso:** reproducir contra los emuladores con la consola abierta y mirar
(a) si el aviso aparece y con qué causa, y (b) qué tiene `imagenes` en el
documento recién creado. Según qué conteste, el arreglo es el fallo de Storage o
—si el documento sí la tiene— la lectura al reabrir. **Y en cualquiera de los dos
casos entra además hacer el fallo imposible de ignorar:** hoy, si la promoción no
sale, lo que queda es una actividad sin flyer y un original huérfano que nadie
barre (`propuestas/` no lo recorre `limpiarImagenesHuerfanas`).

## P2 — mejoras reales

### B-2239 · El contador de publicidad: inflado, pérdidas y fallas silenciosas · P2 — pen-test, arquitectura y auditor-trampas (2026-12-03)

Antes de entregarle el primer reporte pago a un anunciante:
- **Inflado** (pen-test M-1): `Origin` y `User-Agent` se falsifican desde un script
  y los ids están en `/vidriera.json`; ~2.400 señales por minuto pasan, y un clic no
  exige impresión (CTR > 100 %). El tope es global por instancia, así que llenarlo
  también tapa las señales legítimas de otro. Arreglo: tope por IP en memoria (un
  `Map` con TTL de un minuto, nunca a disco) y la cota clics ≤ impresiones por
  banner, lugar y día en el reporte.
- **Pérdida de sumas** (arquitectura #7): `contador-de-vidriera.js:262-277` vacía lo
  pendiente antes de que la escritura confirme y solo escribe con el pedido
  siguiente. Escribir con temporizador y vaciar después de confirmar.
- **Reintento** (auditor-trampas #4): si `leerCampanas` falla, cada beacon vuelve a
  leer `/campanas` y todo se descarta con 204. En el `catch`, reintentar cada 30 s.
- **Orden del deploy** (auditor-trampas #3): Hosting y Functions deployan en
  paralelo; si falla el de Functions, `/senal` apunta a nada y el reporte sale en
  cero sin error. `needs: functions` en el job de Hosting cuando cambia `functions/`,
  o un POST de humo post-deploy.
- **Referer** (auditor-privacidad #2): el beacon viaja con la URL de la página
  (incluida la búsqueda `?q=`) y Cloud Run la loguea con la IP. Cambiar a
  `fetch(…, { keepalive: true, referrerPolicy: 'no-referrer', credentials: 'omit' })`.

### B-2240 · Verificar que App Check exija en Firestore · P2 — pen-test (2026-12-03), acción del dueño

Es el paso de consola anotado arriba en «Pendiente de acción manual del dueño»: sin
App Check en «Enforced», las escrituras anónimas de los formularios públicos no
tienen tope. Si estuviera apagado, sumar además un trigger que cuente altas por hora
y avise.

### B-2241 · Antes de ferias: un registro único de directorios y el router del panel por tabla · P2 — revisión de arquitectura (2026-12-03)

Sumar emprendimientos tocó **67 archivos** (`307a3eb5`); ferias hoy serían 55–60.
**36 archivos** enumeran los directorios a mano. Propuesta, en orden: (1) derivar
`IdDirectorio` y todas las listas (rol, sitemap, mapa, analítica, etiquetas) de
`DIRECTORIOS`, con un test que compare las de `functions/` y `firebase.json`; (2) un
`REGISTRO_DE_VISTAS` del panel que reemplace el ternario de contexto de ayuda, los
botones repetidos y las ramas de `PantallaDelPanel`; (3) lector, endpoint JSON y
buscador genéricos de directorio (no formularios ni fichas). Con eso ferias baja a
~25 archivos. Junto con B-2237, antes de B-2230.

### B-2242 · Accesibilidad: doce hallazgos WCAG 2.2 AA · P2 — revisión de accesibilidad (2026-12-03)

Serios: el gráfico de visitas no anuncia nada con teclado (el `role="status"` está
adentro de un `role="img"`); anillos de foco `ring-acento/40` a 1,97:1
(`VisitasEnElTiempo`, `EstadisticasPanel`, `Reparto`) y un test de foco que solo mira
`claseInput`; las pestañas de Publicidad tienen `role="tab"` sin el patrón;
`Campo.tsx` no asocia ayuda ni error (`aria-describedby`/`aria-invalid`) y los
formularios públicos no llevan el foco al primer error; el foco se pierde al subir el
logo; el mapa no anuncia el resultado al filtrar. Menores: mapa (reduced-motion,
nombre de la región, «Ver más» sin contexto, controles de Leaflet en inglés, tipo
solo por color), banners sin aviso de pestaña nueva, panel sin `<nav>`/`<main>`,
foco perdido al cambiar de vista, `document.title` fijo, grilla de ocupación sin
`th`, saltos de encabezado en Reportes, botones de «Vista previa» de 16 px.

### B-2243 · UX del panel: menú en todas las pantallas, bandeja «Para revisar» y aviso de guardado · P2 — revisión de UX (2026-12-03)

Los 10 problemas, del más importante: (1) el menú solo existe en el listado — ~15
botones grises sin orden; (2) las fichas de Espacios que llegan del público no
avisan (sin contador); (3) guardar no confirma nada ni dice que el sitio tarda
minutos; (4) los formularios públicos dicen «están marcadas abajo» con el mensaje
abajo de todo; (5) «Sumá tu emprendimiento» tiene textos copiados de librerías y
muestra el error técnico crudo del logo; (6) el recuadro «¿Tu espacio acá?» ocupa
~280 px en el celular; (7) el mapa casi vacío ocupa 60 % de la pantalla y cada fila
dice «sin punto en el mapa»; (8) en el celular «Leer cerca» quedó en «Más»;
(9) la segmentación de campañas se tipea en slugs; (10) el panel no dice «Espacios»
y la ayuda tiene jerga («rebuild», «slug»). Propuesta de menú en seis grupos: Para
revisar · Agenda · Espacios (una pantalla con pestañas) · Difusión (correo y
publicidad) · Estadísticas · Cuenta.

### B-2244 · Huecos chicos de publicidad, mapa y panel · P2 — auditorías del 2026-12-03

- **Vidriera a 30 días** (auditor-trampas #1): un banner programado a más de 30 días
  no entra al JSON hasta que otro cambio dispare un build. Subir `DIAS_PROGRAMADOS`
  al máximo que deja el panel, o avisarlo en el formulario.
- **Mapa sin zona** (auditor-trampas #2): una ficha con `geo` y sin barrio ni ciudad
  desaparece del mapa y «Datos que faltan» no la muestra. Sumar el hueco `zona`.
- **Hash del panel** (auditor-trampas #5): cancelar el aviso de salida deja la barra
  con otra sección; un link a una pantalla que el rol no ve deja el hash puesto.
- **`esImagenDelBucket`** (auditor-privacidad #4): acepta cualquier bucket de Google;
  exigir el del proyecto.
- **`/anunciar` desactualizado** (auditor-privacidad #6): nombra solo home, barrios y
  ciudades; derivar la lista de los lugares activos.
- **Disparadores del auditor-privacidad** (#3): faltan el contador, `medicion.ts`, las
  páginas de emprendimientos, `leer-cerca.astro`, `emprendimientos.ts`,
  `emprendimiento-schema.ts` y `limpieza-imagenes.js`.
- **`/leer-cerca` pide tiles a un tercero al cargar** (auditor-privacidad #5): escribir
  la D que acepta la excepción, o cargar el mapa con un botón.

### B-2245 · Endurecimiento: CSP, CSV, logo atado a su subida y dependencias · P3 — pen-test (2026-12-03)

CSP en modo report-only (`script-src 'self'` + hashes, `img-src` bucket y OSM,
`connect-src` Firebase/GA/Nominatim); el CSV de reportes no cita `\r`
(`reporte.ts:113`); `logoPropuesto` puede nombrar cualquier objeto de `propuestas/`
(atarlo a un registro de la callable); `npm audit fix` en `functions/`
(`body-parser`); alertas de «verificación del navegador» falsificables (aceptar o
pedir umbral sostenido).

### B-2246 · Limpieza del roadmap y del backlog · P2 — revisión de roadmap (2026-12-03)

Reescribir `docs/17-roadmap.md` como documento de tres horizontes (ahora / próximo /
después) y archivar el de septiembre. Cerrar o decidir lo trabado: B-731 (mail de
Search Console, más de dos meses), B-2176 (sin pregunta hecha), B-2203 (pasar a
vigilado), B-1235 (una conversión real o bajarlo a P2). Los vencidos del roadmap: 3.9
(resumen a organizadores, se cumplieron los tres meses) y 4.5 (correo automático).
El CHANGELOG no corta versión desde 1.9.0.

> **Cinco pedidos del dueño del 2026-11-30, B-2229 a B-2233.** Cuatro ya están hechos
> y viven en `BACKLOG-cerrados.md` (B-2229, B-2231, B-2232, B-2233). **Queda B-2230**
> (ferias con puestos), que repite el molde de B-2229.

### B-2230 · Ferias de libros (paseos permanentes) con sus puestos: un sexto directorio de la Guía · P2 — pedido del dueño (2026-11-30)

«Algo parecido a las librerías pero que sea la feria de libros: son puestos en la
feria.» El caso es **la feria de Plaza Italia**: un **paseo de libros permanente**,
un lugar físico con puestos fijos —como los de Parque Centenario y Parque
Rivadavia—, **no un evento con fecha**. Corrección del dueño del 2026-11-30: la
primera versión de este ítem la trataba como actividad, y no lo es.

**Lo decidido con el dueño:**
- **La feria:** nombre, ubicación y **los días que atiende**. **La carga el
  equipo**, desde el panel: no hay formulario público para sumar una feria.
- **Cada puesto:** nombre, Instagram, horario, **el nombre de quien atiende** (el
  librero o la librera) y, en algunos, **WhatsApp**.
- **Un puesto que ya es una librería o un emprendimiento de la Guía se enlaza a su
  ficha** en vez de repetir los datos.
- **Solo ferias fijas, sin vigencia** (2026-11-30): días y horarios en que están
  abiertas, y sus puestos. **La Feria del Libro no entra acá**: es eventual y se
  carga como **actividad**, como cualquier otro evento con fecha.
- **El horario lleva dos temporadas**, otoño-invierno y primavera-verano, y el
  sitio muestra el que corresponde a la fecha (2026-11-30). Como el sitio es
  estático, lo decide el navegador, o se imprimen los dos.
- **En el panel se gestiona cada feria con cada uno de sus puestos**: la ficha de
  la feria tiene la lista de puestos para agregar, editar y sacar, como el editor
  de sesiones de una actividad.
- **Los puestos también los carga el equipo** (decidido el 2026-11-30): **no hay
  formulario público** ni para las ferias ni para los puestos. Todo entra desde el
  panel, así que no hay bandeja de propuestas ni `create` anónimo en la regla.

**Es un sexto directorio de la Guía, no una actividad.** Una feria es a un paseo
de libros lo que una librería es a un local: un lugar con dirección y días de
atención. Repite el molde de los directorios (M-10, `lib/directorios.ts`: listado,
ficha), **sin** `/guia/ferias/sumar` y sin bandeja: lo carga el equipo y nace
publicado o en borrador. Lo nuevo: **los puestos van
embebidos en la ficha de la feria**, como las sesiones en una actividad (§2.2)
—son de esa feria y se editan con ella—, cada uno con su `id` generado al
crearse, nunca por índice (trampa 2). **Los días que atiende son un horario semanal, como el de una librería**,
no sesiones: no hay eventos de Calendar. **Una plaza es espacio público**, así que
su punto en el mapa sale siempre (B-2232).

**El librero y el WhatsApp son datos de una persona.** Si los carga el equipo,
nada garantiza que esa persona esté de acuerdo, como con la casa de B-833. Por
eso:
- **El nombre de quien atiende sale público**, como el de un tallerista: es su
  rol en la feria.
- **El WhatsApp no sale si no se marca que es del puesto y se puede publicar**
  (una casilla, apagada por defecto). Si se publica, sale como link `wa.me` y no como número suelto
  (§5.1: un WhatsApp personal queda expuesto a bots). Pasa por el
  `auditor-privacidad`.

**Las ferias para sembrar** — las ocho de la página de la Ciudad
(<https://buenosaires.gob.ar/gcaba_historico/ferias-de-libros>, leída el
2026-11-30; la página no dice cuándo se actualizó ni cuántos puestos tiene cada
una). **La de Plaza Italia es la «Plazoleta Santa Fe».** Todas son CABA, así que
llevan barrio y no ciudad (D-710). Horarios: otoño-invierno / primavera-verano.

| Nombre en la página | Ubicación | Barrio | Días | Horario |
|---|---|---|---|---|
| Plazoleta Tango | Av. Leandro N. Alem y Juan Domingo Perón | San Nicolás | lun. a sáb. | 10–18 / 10–19 |
| Plaza Lavalle | Lavalle y Talcahuano | San Nicolás | lun. a vie. | 10–18 |
| Plaza Houssay | Av. Córdoba y Junín | Recoleta | lun. a sáb. | 10–18 / 10–19 |
| Parque Patricios | Av. Caseros y Monteagudo | Parque Patricios | todos los días | 10–18 / 10–20 |
| Parque Rivadavia | Av. Rivadavia y Beauchef | Caballito | todos los días | 10–18 / 10–20 |
| Plazoleta Primera Junta | Av. Rivadavia y Del Barco Centenera | Caballito | lun. a sáb. | 10–18 / 10–20 |
| Parque Centenario | Franklin y Leopoldo Marechal | Caballito | todos los días | 10–18 / 10–20 |
| Plazoleta Santa Fe (Plaza Italia) | Av. Santa Fe entre Uriarte y Thames | Palermo | todos los días | 10–18 / 10–21 |

**El horario de la Guía hoy es uno solo**: el de las ferias necesita las dos
temporadas (decidido arriba). La misma página lista, en
Rosario y Doblas, una feria de filatelia y otra de antigüedades: **no son de
libros y quedan afuera**. Las coordenadas de las ocho se pegan desde Google Maps
(D-46) al cargarlas.

### B-2203 · El panel relee la colección entera de `/actividades` cada vez que se vuelve al listado · P2 — 🟡 entre vistas resuelto (2026-10-19), falta la vuelta del formulario

`useActividades.ts` hace `getDocs` completo sin caché, y `ListaActividades` /
`CalendarioActividades` se desmontan al cambiar de vista: ~550 lecturas por
vuelta, más de 11.000 en una sesión de 20 ediciones. El badge de propuestas
(`bandejaDePropuestas.ts:516`) cuenta leyendo hasta 50 documentos en vivo.
**Arreglo:** caché de módulo por `rol|uid|ciudad` invalidada por `version` (como
`useContactoDeOrganizador`) o un `onSnapshot` compartido; `getCountFromServer`
para el badge.

**Hecho en parte (2026-10-19):** `useActividades` comparte la última lectura entre
las vistas del panel (lista ↔ calendario y las demás secciones) con la clave
versión/rol/uid/ciudad y dos minutos de vigencia; los parches en memoria la
actualizan y el formulario la tira al cerrarse, porque el autoguardado escribe sin
subir la versión. `tests/lectura-compartida-del-panel.render.test.tsx` (mutación
probada); el proyecto `render` de vitest la resetea antes de cada caso
(`tests/fixtures/aislar-render.ts`).

**Falta:** la vuelta del formulario sigue releyendo todo; lo justo sería releer
solo la actividad tocada (`getDoc`) y parcharla. Al volver se ve un instante la
lista anterior hasta que llega la nueva, porque el estado inicial de la vista se
arma antes de la limpieza del formulario. Y el badge de propuestas sigue leyendo
hasta 50 documentos en vivo (`getCountFromServer`).

**El badge de propuestas queda como está (2026-10-20):** el listener filtra por
`estado in [nueva, en-revision]`, así que lee solo las pendientes, no 50. Hoy hay 3
propuestas y ninguna pendiente: lee cero. `getCountFromServer` le sacaría la
actualización en vivo entre dos admins (por eso es `onSnapshot`) sin ahorrar nada.
Se revisa solo si alguna vez se juntan decenas sin decidir.

**Bajada de prioridad (2026-10-19):** guardar sube la versión y eso ya obliga a
releer; ahorrar ahí pide rediseñar cómo el panel decide qué está viejo, sobre la
pantalla que más se usa, y a los precios de Firestore son centavos por mes. No
vale el riesgo hasta que el costo o la espera molesten.

### B-2208 · Dependencias mayores atrasadas · P2 — 🟡 casi todo hecho (2026-10-20), faltan firebase 13 y TypeScript 7

**La foto del 2026-10-19** (lo que sigue ya está casi todo hecho; ver abajo). Raíz: `firebase` 11→13, `vitest` 3→5, `@astrojs/react` 6→7, `zod` 3→4,
`typescript` 5.9→7, `firebase-admin` 13→14; patches de `astro` (7.3.8) y `react`
(19.3). `functions/`: `firebase-functions` 6→7, `googleapis` 144→186,
`google-auth-library` 9→11. La raíz tiene `google-auth-library` en
`dependencies` y solo la usa un script. Sin Dependabot. `npm audit fix` resuelve
sin breaking `devalue`, `undici`, `http-cache-semantics`, `source-map-js` y
`smol-toml`. La foto de `10-salud` §6.2 es del 2026-09-09. **Arreglo:** un ítem
por salto, empezando por los patches y `firebase-functions` + `googleapis` contra
el emulador.

**Hecho (2026-10-19):** `npm update` dentro de los rangos (Astro 7.3.8, React y
React DOM 19.3.1, `@astrojs/react` 6.0.6, Testing Library, `yaml`) y `npm audit
fix` sin breaking en la raíz; `google-auth-library` pasó a `devDependencies`. En
`functions/` ya se había hecho con B-2189 y B-2206 (una sola `google-auth-library`,
la 11). Verificado con `tsc`, `astro check`, la suite y el gate de build. Quedan 4
altas en la raíz, todas `@grpc/grpc-js` dentro de `firebase` 11: en el navegador
Firestore no usa gRPC, así que no hay superficie, y se van con firebase 13.

**`firebase-functions` 6→7, hecho (2026-10-20):** sin uso de la API v1 ni de
`functions.config()`; tipos, las 22 Functions cargan y la suite con emuladores en
verde.

**`firebase-admin` 13→14, hecho (2026-10-20)** en la raíz y en `functions/`: el
único cambio que pegó fue que el error de Auth ya no trae `errorInfo` —el código
está en `code`—, y `set-admin-claim.mjs` lo leía de ahí. Suite con emuladores y
gate en verde.

**`firebase` 11→12.19, hecho (2026-10-20):** a la 12 y no a la 13, a propósito: la
13.0.0 salió el 2026-10-07 y no tenía ningún parche, y es el SDK del login del
panel. Suite con emuladores y gate en verde; el login lo confirma el dueño después
del deploy. Las 4 altas de `@grpc/grpc-js` se van con la 13.

**`@astrojs/react` 6→7.0.1, hecho (2026-10-20):** `~7.0.1` y no la 7.1.0, que tenía
cinco días; `oxc-transform-react` es un par opcional. Build, suite con emuladores y
gate en verde.

**`vitest` 3→5, hecho (2026-10-20):** el único cambio que pegó fue que Vitest 4
sacó `poolOptions`. Con la opción ignorada en silencio, los tests de integración
corrían en paralelo sobre el mismo emulador y daban 95 rojos; ahora el proyecto
`integracion` usa `maxWorkers: 1`. La suite con emuladores, la de Tokio y `tsc`
pasan.

**`zod` 3→4.6, hecho (2026-10-20):** tres cosas pegaron. El camino de un error
puede traer símbolos, y `faltaParaPublicar` e `issuesDelDocumento` ahora los
descartan. El valor fuera de la lista cambió de código (`invalid_enum_value` →
`invalid_value`), y el historial lo traduce igual que antes. Y el test que recorre
el schema leía los internos de zod 3. Los mensajes por defecto de zod siguen en
inglés, como en la 3: los obligatorios tienen mensaje propio. Pesa ~11 KB gzip más
(24 contra 13) en el panel y en los formularios públicos «Sumar…»; el listado y
el detalle no lo cargan. La suite con emuladores y el gate dan verde.

**`google-auth-library` 10→11 en la raíz, hecho (2026-10-20):** la usa solo
`verificar-calendario.mjs`, y subirla destapó B-2222.

**El login y el guardado con firebase 12.19, confirmados por el dueño
(2026-10-20).** La misma edición dejó escrita en producción la huella de Calendar
(`sincronizacion/calendar`) de la actividad: el sync de B-2218 anda de punta a
punta contra el calendario real.

**TypeScript 7, bloqueado:** `@astrojs/check` 0.9 acepta TypeScript 5 o 6, y sin
él los `.astro` vuelven a quedar sin chequear (B-2198). Se retoma cuando Astro lo
soporte.

**Falta:** `firebase` 12→13 cuando tenga parches (las 4 altas de `@grpc/grpc-js`
se van con ella) y TypeScript 7, bloqueado por `@astrojs/check`.

### B-770 a B-773 · La sección comercial `/anunciar` · P2

> ⚠️ **Este bloque estaba dentro de un bloque de código, y con él B-780 a B-786.**
> Dos ` ``` ` de sobra —restos de un texto pegado desde `.estado/comercial.md` con
> sus propias marcas— envolvían primero las tres filas de acá y después **siete
> ítems enteros**, que se renderizaban como código plano: sin tablas, sin negritas
> y sin links. Arreglado el 2026-09-07, junto con la misma cicatriz en
> `06-decisiones.md` (D-460 y D-461). Es el patrón de «merge mal resuelto» que ya
> tenía ítem propio en **B-294** y que ningún chequeo cuenta.

| # | Qué | Estado |
|---|---|---|
| **B-770** | **La sección comercial `/anunciar`**: ofrecerle espacio a cafés, librerías y espacios culturales, con el mail como única acción. Sin planes, sin precios y sin un número de audiencia inventado | ✅ hecho (2026-09-04) — D-450, `src/lib/comercialDelSitio.ts` + `src/pages/anunciar.astro`. Entra al sitemap y al pie; **B-377 sigue intacto** |
| **B-771** | ~~Revisar `/anunciar` cuando haya datos de audiencia.~~ **✅ Hecho el 2026-10-06 (roadmap 3.3)**: «Cuánta gente lo ve» con la audiencia del último mes cerrado, que guarda la analítica diaria en `sistema/audiencia-del-mes` y el build proyecta. El chequeo de `tests/comercial-del-sitio.test.ts` sigue prohibiendo cifras en lo escrito a mano: la única cifra la arma `bloqueDeAudiencia` con el dato | ✅ |
| **B-772** | **La fila de `/anunciar` en el índice de salidas públicas** | ✅ **hecho (2026-09-07)** — el dueño decidió numerarlas. Son **seis** filas y no cinco (`/suscribirse`, `/ayuda`, `/contacto`, `/404`, `/apoyar` y `/anunciar` → **13 a 18**), en las tres tablas atadas, más el `PALABRAS` del test y la prosa de los tres documentos. Cerró **B-654** de paso. Ver el ítem propio abajo |
| **B-773** | **Los settings de propiedad de GA4 que nadie verificó** — ver abajo, tiene cuerpo propio desde el 2026-09-07 | ✅ hecho (2026-09-25) — Signals y datos de usuarios apagados; la personalización de anuncios pasó de 307 a 0 regiones |

#### B-773 · Los settings de propiedad de GA4 que nadie verificó · P2 · ✅ hecho (2026-09-25)

**✅ Hecho (2026-09-25)**, con capturas del dueño de Administrar → Recogida de
datos. **Google Signals** estaba desactivado, y también la recogida de datos
proporcionados por los usuarios y la de ubicación y dispositivo granulares. Lo que
estaba prendido era la **personalización de anuncios**, en las 307 regiones: el
default de fábrica. No tenía efecto porque no hay cuenta de Ads vinculada y
Signals está apagado, pero bastaba con que alguien la vinculara. El dueño la dejó
en **0 de 307**. Anotado en `16-analitica-del-sitio.md` §9.4.

**Estaba citado en tres lugares y no tenía cuerpo.** Lo nombran la ficha del
`auditor-privacidad` (fila 12), `docs/13-agentes.md` y el texto de `/anunciar`, y
hasta hoy no había ítem que dijera qué es — o sea que las tres citas mandaban a un
número.

**Qué es.** B-480 cerró en la consola de GA4 las cuatro cosas del «Enhanced
Measurement» que mandaban eventos por su cuenta —búsquedas en el sitio, clics
salientes, `page_view` por cambio de historial, y el borrado de la clave `q`—.
**Lo que no se tocó son los settings de propiedad**, que son otra pantalla y otra
decisión:

- **personalización de anuncios** (`Google signals` / `Ad personalization`), que
  habilita audiencias y remarketing;
- **Google Signals**, que cruza la medición con la sesión de Google de quien mira
  y agrega datos demográficos.

**Por qué importa, y no es hipotético.** El texto de `/anunciar` afirma que «no hay
un anuncio, ni una red, ni un píxel», y el docblock de `comercialDelSitio.ts` ya
dejó escrito que la frase se redactó **evitando decir «no hacemos remarketing»**
justamente porque eso afirmaría un ajuste de consola que este repo no controla. O
sea: la página está escrita para no mentir sobre esto, y lo que falta es
**confirmar el estado real**.

**Y no hay ningún test que lo sostenga, ni puede haberlo**: es configuración de una
consola, no código. Es la misma clase que B-480 —cerrado y sin red— y por eso la
ficha del auditor ahora lo dice con esas palabras: si alguien lo reactiva, ningún
rojo lo dice.

**Qué habría que hacer**, y es de consola, no de repo:

1. En GA4 → Administrar → Configuración de datos → **Recopilación de datos**:
   confirmar que **Google Signals** está desactivado.
2. En Administrar → **Configuración de la propiedad**: confirmar que la
   personalización de anuncios no está habilitada para la propiedad.
3. Escribir el estado encontrado en `docs/16-analitica-del-sitio.md` §9.4, al lado
   de los otros pasos de consola, **con la fecha** — que es lo único que puede
   hacer de red acá: dejar por escrito qué se vio y cuándo.

Si alguno de los dos está activado, es una decisión: apagarlo (y entonces el texto
de `/anunciar` puede afirmar más) o dejarlo (y entonces hay que revisar que ninguna
página afirme lo contrario — el barrido de `tests/promesas-sobre-datos.test.ts`
mira las promesas sobre medición, no sobre publicidad).

---

### B-370 a B-379, B-480 y B-481 · La analítica del sitio público · P2

**Los diez ítems que salieron de la arquitectura de la analítica
([`16-analitica-del-sitio.md`](16-analitica-del-sitio.md), D-201), más dos que
salieron de auditar la implementación — uno antes de pushear.** El dueño ya
contestó las tres preguntas que bloqueaban este frente — **B-376 → C3**
(banner con aceptar/rechazar), **B-371 → aceptado** (el costo de JS de la
página de detalle) y **B-373 → diferido a propósito, para el final de todo**.
El §12 de `16-analitica-del-sitio.md` tiene el detalle completo de cada uno.

| Ítem | Qué es | Estado |
|---|---|---|
| **B-370** | El ítem paraguas y el documento de arquitectura | ✅ el tablero (con pestañas, B-500/B-501), el banner, el tag, los eventos, B-480, **y desde el 2026-09-03 B-373 y B-374** (`bcba7c6`: la Function diaria que lee GA4 y Search Console). Queda en futuro B-379 (B-377 se hizo como B-2231, 2026-12-03). *Corregido el 2026-10-06: esta fila decía que faltaban B-373 y B-374 un mes después de construidos* |
| **B-371** | **Decisión del dueño:** aceptar el costo de JavaScript en la página de detalle, que hoy tiene cero | ✅ resuelto — **aceptado** (D-251), con el número medido en el §6bis del documento |
| **B-372** | Instalar el tag de GA4 en las páginas públicas — la mitad vendible entera | ✅ hecho (2026-09-03) — código, enganche en `Base.astro` y **B-480 resuelto** en la consola. En el camino se encontró y corrigió un `preconnect` a `googletagmanager.com` sin condicionar al consentimiento (D-254), con un test que lee el `dist/` y frena cualquier tercero previo al consentimiento; B-481 anota lo que ese hallazgo dejó pendiente |
| **B-373** | Search Console: conectar el dominio y leerlo | ✅ **conectado el 2026-09-03 por el dueño, y leído al panel el mismo día** (`bcba7c6`, `traerAnaliticaDelSitio`: «¿Google nos encuentra?» en la pestaña «El sitio público») |
| **B-374** | La Function que lee la Data API de GA4 para el resumen del panel | ✅ hecho el 2026-09-03 (`bcba7c6`); con un mes de datos ya alimenta la 3.2 y la 3.3 del roadmap (2026-10-06) |
| **B-375** | Los eventos propios: el clic en inscripción y el filtro que deja cero | ✅ construidos (`clic_inscripcion`, `filtro_sin_resultados`) y **ya miden**, con B-372/B-480 cerrados |
| **B-376** | **Decisión del dueño:** el aviso de privacidad y el consentimiento, entre las tres opciones del §7 | ✅ resuelto — **C3** (D-250), banner construido en `src/components/sitio/AvisoDeCookies.astro` |
| **B-377** | El inventario publicitario: una salida pública nueva | ✅ hecho (2026-12-03) — absorbido por **B-2231** (D-1279): `/vidriera.json`, salida 36 de `07-seguridad.md` |
| **B-378** | El tablero del catálogo es una foto y no una serie | ✅ hecho (2026-09-28) — la **guarda**: `/fotosDelCatalogo/{AAAA-MM}` con los conteos de `estadoDelCatalogo`, la saca el panel de un admin la primera vez que carga el catálogo en el mes (`src/lib/fotoDelCatalogo.ts`, `03-modelo-de-datos.md`). Dibujar la serie es **B-2164** |
| **B-379** | El tablero agrupa en el navegador; con miles de actividades conviene un agregado | 🔵 futuro |
| **B-480** | — ✅ hecho (2026-09-03). El dueño apagó en la consola de GA4 (flujo `G-9CFMHSSGRC`, Enhanced Measurement) **«Búsquedas en el sitio»** y **«Clics salientes»**, y —al configurarlo— dos cosas más que aparecieron: **desactivó los `page_view` basados en el historial de navegación** (el buscador reescribe la URL con `replaceState` en cada filtro, así que sin esto cada toque contaba una vista con el texto de `q` en la URL), y en **Ocultar datos** activó el borrado de la clave de consulta **`q`** —el parámetro donde viaja el texto del buscador—, que es la red durable: GA4 lo borra al recibirlo pase por donde pase. Con esto B-372 queda cerrado. | ✅ hecho (2026-09-03) |
| **B-481** | **Las tipografías (`fonts.googleapis.com`/`fonts.gstatic.com`) son, hoy, una conexión a un tercero en el load** — el mismo `preconnect` que D-254 sacó para GA4, pero decidido antes de que hubiera un banner y sin la lupa del consentimiento encima. Autoalojarlas (servir los `.woff2` desde el propio dominio) la eliminaría del todo. No es privacidad en el mismo sentido que B-480 —una tipografía no manda datos de la persona—, es la misma clase de dato de red (que este navegador entró al sitio) que ya se decidió aceptar para las fuentes, y conviene tenerlo escrito ahora que el tema está sobre la mesa | ✅ **hecho (2026-09-03)** — autoalojadas en `public/fuentes/`, servidas con `@font-face` desde `src/styles/global.css` y precargadas en `Base.astro`. **Cero terceros en el load** y un pedido menos; el `preconnect` a `fonts.googleapis.com` ya no está. La decisión es **D-340**. Lo encontró `npm run backlog:contradicciones` (B-1170, B-1220): el documento lo decía bien y este registro no |
| **B-500** | El aviso «ya-paso»: el dueño no entendía por qué el tablero marcaba como problema algo que es el archivo funcionando bien | ✅ hecho (2026-09-03) — primero reencuadrado (D-270), después **sacado del todo** (D-273): el dueño señaló que la lista crece sin techo y no pide ninguna acción para casi nada. Queda la cobertura acotada «cuántas tienen fecha futura», no la lista |
| **B-501** | El tablero pasa a pestañas internas — «El catálogo» y «El sitio público» — para que entre sin scroll infinito | ✅ hecho (2026-09-03) — `EstadisticasPanel.tsx`, D-271 |
| **B-502** | La pestaña «El sitio público»: el andamiaje honesto de lo que B-374 va a mostrar, sin un solo número inventado | ✅ hecho (2026-09-03) — estado vacío deliberado, con la fecha de arranque de la medición (3 de septiembre de 2026) y qué falta para que deje de estar vacío. D-272 |
| **B-2236** | Las visitas del sitio en el tiempo — gráfico de líneas con filtros por día, semana, mes e histórico (pedido del dueño) | ✅ hecho (2026-12-03) — ver `BACKLOG-cerrados.md` |

### B-2168 · Los links rotos eran inscripciones «por formulario» con un @usuario · P3 — quedan dos a mano

B-2165 leyó los 14 links rotos del 2026-09-28 como webs de organizador mal cargadas.
Mirado contra la base, solo 3 webs estaban mal (un mail personal, un texto con un link
de Passline adentro y «Enlace en la descripción»); **los 14 rotos venían del destino de
la inscripción**: 36 actividades con vía «formulario» y un `@usuario` de Instagram de
destino, que `urlSegura` convertía en `https://usuario/`. Las tres «con forma de
dominio» que B-2165 daba por imposibles de detectar llevaban la arroba adelante
(`@sol.reviews`, `@savetheday.leer`, `@preferiaria.estar.leyendo`): `new URL` la
descarta como un usuario vacío. **Arreglado en el sitio:** `urlSegura` rechaza un texto
que empieza con `@` (test en `tests/detallePublico.test.ts`). **Falta el dato:**
`scripts/corregir-contactos-mal-cargados.mjs` lo corrigió: el dueño lo corrió en
producción el 2026-09-29 (39 actividades escritas) y `links:revisar` dio después
**cero rotos** en 508 páginas. Quedan los dos destinos que el script lista para
corregir a mano. Hueco que queda: el aviso «web que no enlaza» del tablero mira solo
`organizador.web` y no el destino de una inscripción por formulario, así que este caso
no aparecía en el tablero. Se cierra cuando se corrijan esos dos.

### B-2178 · Organizadores que el slug no junta, y valores que no son organizadores · P2 — unión aplicada y relleno sin sembrar (2026-09-29); quedan los grupos dudosos

**Hecho (2026-09-29): el script de unión.** `npm run organizadores:unir:prod`
(`scripts/unir-organizadores.mjs`) lee la tabla `scripts/datos/organizadores-a-unir.local.json`
y a cada actividad de un origen le escribe `organizador.nombre` (la etiqueta del
destino en `/opciones/organizador`, o su variante más escrita), `organizador.slug` y
el `searchText`. Sin `--aplicar` informa; `--aplicar` fuera del emulador pide
`--produccion` y además `confirmada: true` en la tabla. Deja una versión del §12 por
actividad, un rebuild y, en las publicadas cuyo nombre cambia, **un update de
Calendar por sesión**: la descripción del evento lleva «Organiza: {nombre}».

**La tabla no se versiona** (lo cobró el `auditor-privacidad`): se arma con los
nombres de todas las actividades, borradores incluidos, y muchos organizadores son
personas; el repo es público. La real es `scripts/datos/organizadores-a-unir.local.json`,
que git ignora y quedó armada como propuesta en la máquina del dueño (14 uniones,
2 grupos que no se unen porque son actividades conjuntas, 6 por completar y 3 dudas
de grafía). En el repo queda `organizadores-a-unir.ejemplo.json`, con nombres
inventados. **Nombres reales de organizadores no van a ningún archivo del repo**
(este ítem incluido): un borrador no es público.

**Aplicado el 2026-09-29:** la tabla confirmada por el dueño (21 uniones) reescribió
32 actividades en producción, 31 publicadas, con sus eventos de Calendar. Quedaron
afuera a propósito los grupos dudosos (la nota de la tabla local los nombra).

**Para que no vuelva a juntarse (2026-10-06):** el tablero tiene el aviso
«Publicadas con un organizador que no es un organizador» (`organizadorDeRelleno`): el
relleno, una cuenta, el barrio o la ciudad, o caracteres raros, al día siguiente de
cargarlos.

**Segunda tanda, aplicada el 2026-09-30:** dos uniones más confirmadas por el dueño
(2 actividades); tres grupos decididos como distintos y dos que el dueño está
averiguando. La nota de la tabla local los nombra. Las dos opciones de origen que
quedaban en `/opciones/organizador` se borraron el mismo día, después de revisar las
477 actividades y ver que ninguna las usaba: el `usos: 1` que les quedó era el
contador viejo, porque la unión no lo descuenta.

**Falta (lo de antes, ya resuelto salvo el relleno):** que el dueño corra el informe contra producción, complete y corrija la
tabla, ponga `confirmada: true` y lo aplique (fuera de hora, por Calendar). Después
de cada tanda, borrar las opciones de los orígenes que queden en la lista (el
informe las nombra; las de las dos primeras tandas ya están borradas). Y los valores de relleno de abajo, que el script no toca: **no se sembraron** (`--excluir`, 2026-09-29), así que no tienen página; sus actividades siguen con el nombre de relleno hasta que alguien las corrija, y guardarlas lo vuelve a dar de alta (B-2179).

La corrida en seco de `vocabulario:prod -- --campo=organizador` del 2026-09-29 (457
actividades, **267 organizadores**) muestra lo que ese número ya anunciaba en
B-2172: el slug junta las variantes de tipeo, pero no los nombres distintos de la
misma casa. Con las páginas ya construidas (B-2172 paso 4), **cada uno es una
página pública aparte** en cuanto se siembre la lista, así que hay que decidirlo
antes de sembrar.

**Unos 20 grupos parecen la misma casa** con dos o tres nombres —la sucursal, la
fundación y el museo, la casa con y sin «Libros», un typo que el slug no junta—, y
**unos 10 valores no son un organizador**: texto de relleno («A conf», 6
actividades, casi seguro un «a confirmar»; «Buscando»), lugares, un nombre cortado,
uno con un `|` al final y una cuenta de Instagram en lugar de un nombre. La lista
con los nombres es la de la corrida en seco, que no se versiona.

**Cómo se arregla, y por qué no alcanza con la lista.** Renombrar o borrar la opción
no toca las actividades: su slug sale de su propio nombre (D-26), así que la página
aparte seguiría existiendo. Juntar dos organizadores es **reescribir el
`organizador` de esas actividades** al mismo nombre. O a mano desde el panel —son
unas 60 actividades—, o con un script que tome una tabla `slug → slug` decidida por
el dueño (con la guarda de producción de los demás y versión del §12 por cada
documento). **El paso 4 no distingue el relleno**: quien está aprobado y tiene una
publicada tiene página. La defensa es borrar la opción desde el panel (ayuda de
Opciones) o corregir antes la actividad, no un filtro de código. Un
`/organiza/a-conf` indexado es peor que no tener la página.

### B-2167 · Once pares de actividades publicadas que parecen duplicadas · P2 — pendiente del dueño

> **2026-10-06 — el filtro puede mostrar más pares desde la 2.7**: la regla suma «el
> mismo organizador, el mismo día, a la misma hora», que no necesita títulos
> parecidos. Al revisar los once, mirá también los nuevos que aparezcan.

El aviso de posibles duplicados (roadmap 5.4), medido contra el `events.json`
publicado del 2026-09-28, encontró 11 pares que se parecen el mismo día. La mayoría
parecen la misma actividad cargada dos veces —«Festival argentino de historieta» y
«…de la Historieta», los dos «Borges salvaje», «El buen mal» en el mismo lugar y hora,
las dos «Lectura silenciosa», las dos «Gran Barata de libros», «El misterio del
cuento» con y sin «Octubre»— y una es la misma cargada una vez por modalidad
(«Alto viaje», presencial y virtual), que desde B-224 es **una** actividad con dos
filas de «Dónde». Otros pueden ser distintos a propósito (FILBA y un evento de FILBA).
**Qué hacer:** en el listado, Filtros → «Posibles duplicados» → «Solo las que se
parecen a otra» los muestra todos juntos (y el aviso aparece también al abrir
cualquiera de las dos). Si son la misma, dejar una y cancelar o borrar la otra. Se
cierra cuando el filtro no muestre ninguno que sea de verdad el mismo.

### B-2166 · Una sede con el barrio «Rosario» sobrante en Rosario · P3 — pendiente del dueño

Lo encontró el aviso nuevo «Publicadas con un lugar que no cierra» (roadmap 5.3) la
primera vez que se midió contra el `events.json` publicado, el 2026-09-28: es la única
actividad con fecha por venir que marca. Es el caso que B-1124 ya había nombrado
(«Lectura y análisis de Mariana Pineda»): el barrio repite la ciudad, y como
`piezasDeLugar` muestra un barrio cargado fuera de CABA, la ficha dice el lugar dos
veces. Se corrige en el panel con «Quitar el barrio», que aparece en «Dónde» desde
B-2173 (antes el formulario no mostraba el barrio fuera de CABA y no había qué tocar). Se
cierra cuando el aviso deje de marcarla.

### B-2164 · Dibujar la serie de fotos del tablero · P3 — vigilado hasta que haya tres fotos

Desde el 2026-09-28 el panel guarda una foto por mes del catálogo (B-378). Con
una sola foto no hay tendencia que mostrar; con tres (**enero de 2027**, si el
panel se abre en octubre, noviembre y diciembre) vale dibujar «publicadas por
mes» y «% gratis por mes» en la pestaña «El catálogo». Al dibujarla, decir el día
de `tomadaEn` si alguna foto se sacó tarde en el mes, y tener en cuenta
`version` si cambió la forma.

## P3 — cuando sobre tiempo

### B-2176 · «Algunos etiquetados menos»: averiguar qué pidió la publicadora · P3

En el mismo mensaje que pidió B-2175 (2026-09-29) agregó «y algunos etiquetados
menos», sin más. Revisado: **nada del panel exige etiquetar ni arrobar a nadie**
para guardar o publicar (el schema no tiene ninguna regla sobre `tags` ni sobre
`difusion.arrobar`). Lo que sí pasa solo es que el texto para redes suma al pie,
además de «Arrobar al publicar», **la cuenta de Instagram del organizador y la del
tallerista** (`handlesDe` en `src/lib/textoRedes.ts`), y hoy no hay forma de
sacarlas del posteo sin borrar el campo. Si el pedido es ése —no arrobar a una
cuenta que no contesta—, es decisión de producto. Se cierra preguntándole qué
quiso decir.

### B-731 · Confirmar en la consola que los avisos bajaron, después del próximo rastreo · P3

**Lo único que queda del lado del dueño, y es mirar, no arreglar.** Después del
próximo deploy y del rastreo siguiente:

1. **Inspección de URL** sobre una página de **ciclo** —cualquiera de las 17 con
   más de un encuentro; `feria-del-libro-malvinas-argentinas` es la más grande,
   con 11— y confirmar que en la pestaña de datos estructurados cada `subEvent`
   ahora trae `description`, `location` y `organizer`.
2. En el informe «Eventos», que `description` y `organizer` **desaparezcan** de
   la tabla de avisos, y que `offers` baje a las actividades ya pasadas.
3. Los conteos de `performer`, `image`, `price`, `priceCurrency`, `validFrom` y
   `organizer.url` **van a subir**, y está bien: el informe cubría 18 de 68
   páginas y va a cubrir las 68. No es una regresión, es el rastreo llegando.

**«Falta el campo "location"» (B-734, 2026-10-13):** después del deploy, abrir ese
aviso en el informe «Eventos» y apretar **«Validar corrección»**. Los dos items eran
los encuentros de `club-de-lectura-alma-lectora-mdp-octubre`, que ahora llevan cada
uno su sede.

**Cargar el `sitemap.xml` en Search Console si todavía no está** (lo pide B-373):
es lo que hace que las 50 páginas que Google no había visto entren rápido.

#### La lectura del 2026-09-25 (informe actualizado al 23/9) — el arreglo está en vivo, falta que Google relea

**Válidas 209, no válidas 31**, y las 31 son las mismas que ya se esperaba: `location`,
`description` y `organizer` valen **31 las tres**, o sea el markup anterior a B-730
en páginas que Google todavía no volvió a leer. La **prueba en tiempo real** de
`/actividad/feria-del-libro-malvinas-argentinas/` da **11 eventos válidos**, que
son los 11 `subEvent` de la feria: el punto 1 de arriba está cumplido. Esa URL no
estaba indexada («Google no reconoce esta URL», «No se ha detectado ningún sitemap
de referencia»). El sitemap **sí** estaba enviado, desde el 2026-09-03, pero como
`http://agendaleh.ar/sitemap.xml`: estado Correcto, última lectura el 24/9, 457
páginas descubiertas. Ese día el dueño pidió la indexación, pidió la validación de
`location` y envió también la versión `https://`, que es la canónica.
Los avisos de `organizer.url` (182), `performer` (157), `price`/`priceCurrency`
(87), `image` (76) y `offers` (56) son datos no cargados (B-813), no código. Se
cierra cuando la validación de `location` termine en «Superada». **Validación
iniciada el 2026-09-25**, con las 31 pendientes. Se comprobó en el sitio publicado
que los dos ejemplos que da Google (`taller-sillas-tres-sillas`, rastreada el 7/9,
y `libros-encontrados`, el 4/9) ya traen `location` en todos sus `subEvent`.

#### La lectura del 2026-09-08 (informe actualizado al 6/9) — el rastreo todavía no llegó

El dueño pasó la pantalla del informe «Eventos». Así está:

| | Elementos |
|---|---|
| **No válidas** — `Falta el campo "location"` (crítico) | **44** |
| **Válidas** | **24** |

Y los nueve avisos: `performer` 65, `image` 49, `offers` 44, `description` 44,
`organizer` 44, `validFrom` (en `offers`) 24, `url` (en `organizer`) 24,
`priceCurrency` 20, `price` 20.

**El punto 2 de arriba todavía no se puede dar por cumplido, y los números dicen
por qué:** `location`, `description`, `organizer` y `offers` valen **44 los
cuatro**. Ese 44 es exactamente el conjunto que B-730 arregló —los `subEvent` que
eran cáscaras de `name` + fechas, sin ninguno de los cuatro campos— así que lo
que se está mirando es el markup **anterior** al arreglo. B-730 se implementó el
2026-09-04 y el informe está actualizado al 6/9 con el rastreo a mitad de camino
(las barras arrancan el 31/8), o sea que Google todavía no volvió a leer esas
páginas. Las 44 no válidas son el pasado del sitio, no su estado.

**Lo que hay que hacer con esto: nada todavía, y no pedir la validación aún.**
Pedirla antes de que el rastreo termine la hace fallar y el informe queda con la
marca de «validación fallida» encima. El orden es: esperar el rastreo → confirmar
por Inspección de URL que una página de ciclo ya trae los cuatro campos en cada
`subEvent` → recién ahí pedir la validación de `location`.

**De los nueve avisos, ocho no son código.** Se separan en tres grupos y solo uno
tiene arreglo en el repo:

- **Es el markup viejo** (van a caer con el rastreo): `description`, `organizer`,
  `offers`, los tres en 44.
- **Falta el dato, no el campo** — el código ya los emite cuando están cargados,
  y no están: `performer` 65 (actividades sin tallerista), `image` 49 (sin
  imagen), `url` en `organizer` 24 (organizador sin web), `price` y
  `priceCurrency` 20 (arancelado sin `arancel.monto`, que es el campo que B-114
  acaba de agregar). Inventarlos sería afirmar algo falso, que es la regla del
  §7; lo que sí se puede hacer es que el panel avise **antes de publicar** qué se
  va a perder — **B-813**.
- **No se emite nunca**: `validFrom` en `offers`, 24 — **B-812**.

## Vigilado — sin trabajo hasta que se cumpla su condición

### B-2223 · El deploy de Hosting se cae si npm corta la descarga de `firebase-tools` · P3 — vigilado (2026-10-20)

El 2026-10-20 (`a4e5533`), `action-hosting-deploy` hizo `npx firebase-tools`, npm
cortó con `ECONNRESET`, y el reintento con `--debug` que trae la acción **publicó
el sitio** pero dejó el job en rojo, salteando reglas, Functions y tags.
`gh run rerun --failed` lo dejó en verde. Es un corte de red del runner, no del
repo. **Por ahora no se toca:** cachear o fijar `firebase-tools` cambia el paso que
publica, y esto pasó una vez. Si se repite, instalar `firebase-tools` con
`setup-node` y la caché de npm antes de la acción.


**Estos no son pendientes.** Son decisiones ya tomadas o limitaciones aceptadas que
llevan escrita la condición que las reabriría. Los juntó acá el triage del
2026-09-24 para que no se lean como trabajo en la lista de prioridades: si la
condición se cumple, el ítem vuelve a su P.

### B-2170 · El resumen diario lee con la key que más puede · P3 — vigilado (2026-10-20)

El resumen de la bandeja (roadmap 2.1) lee `/propuestas` y las fichas con
`FIREBASE_SERVICE_ACCOUNT`, que es `deploy-ci@`: además de leer, despliega reglas,
Hosting y Functions (02-infraestructura § Roles). Se eligió así para no crear una
credencial nueva, y la key vive en el `env` de un solo paso. Lo señaló el
`auditor-privacidad`: una **cuenta aparte con solo `datastore.viewer`** achicaría lo
que expone un job diario y desatendido. Costo: una service account más, su key en un
secret de Actions y una fila en 02-infraestructura. Decidirlo si el resumen crece o
si aparece otro job programado con la misma key.

**Vigilado (2026-10-20):** ninguna de las dos condiciones se cumplió —el resumen
no creció y no hay otro job programado con esa key—. Crear la cuenta es un
cambio de credenciales en GCP y en los secrets; se hace cuando se cumpla una.

### B-846 · La URL de descarga de un flyer privado es una capability, y eso no es «nadie puede leerlo» · P3

**Lo descubrió `tests/storage-reglas.integracion.test.ts` fallando**, escribiendo
el paso 8 de B-830: el caso afirmaba que sin sesión no se podía leer el objeto de
`propuestas/` «ni con la URL en la mano», y era falso.

`allow get: if esAdmin()` cierra el acceso **por ruta**: sin sesión, pedir la URL
de descarga es un permission-denied aunque se sepa el path exacto. Pero la URL que
`getDownloadURL()` **ya acuñó** sirve el objeto sin volver a evaluar las reglas —
es el mismo mecanismo que hace pública una imagen de `imagenes/`, donde es
deliberado (B-206 #1). O sea que el flyer de una propuesta es privado **mientras
su URL no salga del panel**.

**Por qué es P3 y no más:** la URL solo se acuña adentro del panel, con una sesión
de admin; el objeto se borra al rechazar o a los 30 días; y para que el token se
filtre tiene que salir del navegador del admin (una captura de devtools, un link
pegado en un chat). No hay ningún camino automático.

**Qué costaría cerrarlo:** no acuñar tokens nunca — bajar los bytes con `getBlob`,
que manda el `Authorization` en el header y no deja una URL portadora. Cuesta
**configurar CORS en el bucket** para el origen del panel (un `gsutil cors set`,
que es un paso de consola que hoy no existe en `08-operacion.md`) y cambiar el
visor y la promoción. Vale la pena el día que la bandeja tenga volumen, o antes si
aparece un segundo lugar que muestre objetos privados.

Está afirmado en las **dos** direcciones en el test, así que el día que se cierre,
el caso se pone rojo y hay que venir a decidirlo en vez de descubrirlo con una
imagen rota.

> **2026-09-16 — este ítem dejó de ser solo una fuga chica: es el primer escalón
> de otra cosa** (**D-722**, al cerrar **B-872**). Mientras las imágenes públicas
> se sirvan por URL de descarga, `firebasestorage` no se puede poner en
> `ENFORCED` sin apagar el sitio, así que **B-846 + B-222 son la precondición de
> exigir App Check en Storage**, no un arreglo paralelo. Eso no lo sube de P3 —no
> hay nada urgente colgando— pero sí cambia con qué se agenda: el día que se toque
> uno, se tocan los tres juntos, y recién ahí la medición de B-872 vale la pena.

> **A «Vigilado» el 2026-09-24 (triage):** diferido a propósito por el propio ítem, que dice cuándo vuelve.

### B-222 · Servir las imágenes propias por un dominio propio o un rewrite de Hosting · P3

**El motivo NO es privacidad** — eso quedó resuelto en B-206 #1 con el path opaco y la
lectura pública (D-131 §1). Lo que compra este cambio es otra cosa, y por eso bajó a P3:

- **Costo de egreso.** Hoy cada imagen se sirve desde `firebasestorage.googleapis.com`
  y paga egreso de GCS por descarga. Detrás del CDN de Hosting, la mayoría de las
  descargas las contesta el borde.
- **Portabilidad.** La `url` que se guarda en el documento **incluye el bucket y un
  token**: mudar de bucket, o revocar un token, invalida todas las URLs ya guardadas y
  hay que reescribir documentos. Con una URL propia (`/img/<id>.jpg`) el documento
  guarda algo estable y el mapeo vive en un solo lugar.

Firebase Hosting **no** tiene rewrite directo a un bucket de GCS: hay que poner una
Cloud Function o un Cloud Run que haga de proxy, y eso agrega cold start al camino de
una imagen. Conviene hacerlo junto con B-220, que ya va a tocar esa zona.

> **A «Vigilado» el 2026-09-24 (triage):** diferido a propósito por el propio ítem, que dice cuándo vuelve.

### B-786 · P3 — el `Referer` a Cafecito, y cuándo habría que volver a decidirlo

El enlace sale con el `Referer` por defecto
(`strict-origin-when-cross-origin`), así que a Cafecito le llega
`https://agendaleh.ar` — el origen, sin ruta ni query. No identifica a nadie, y no
se puso `noreferrer` a propósito: borraría la única señal de que el aporte vino del
sitio, y eso es información que nos interesa perder por nada.

Queda anotado por dos motivos. Uno: es la primera vez que el sitio manda un
`Referer` a un tercero **por una acción de la persona**, y el criterio con el que se
decidió que está bien tiene que estar escrito antes de que haya un segundo caso.
Dos: **si algún día el enlace sale desde otra página** —una tira en el pie de la
página de detalle, por ejemplo— el `Referer` pasa a decir **qué actividad** estaba
mirando, y ahí sí hay algo que decidir.

---

### B-225 · Partir la key de CI en dos el día que el secret tenga más de un lector · P2

D-132 le dio a `deploy-ci@` los roles para desplegar reglas y Functions, y aceptó
por escrito lo que eso significa: una key filtrada **hace legible todo Firestore** y
puede desplegar código que corre como `calendar-sync@`. La decisión se apoya en un
hecho del proyecto de hoy: **el secret tiene un solo lector**, el dueño del repo.

**El disparador de este ítem es que eso deje de ser cierto.** Un colaborador con
push a `main`, un fork con Actions habilitado, un runner de terceros: cualquiera de
los tres multiplica los lugares desde donde esa key se puede usar, y ahí el balance
de la tabla de D-132 se da vuelta.

**Lo que hay que hacer cuando pase**, que es lo que B-194 ya proponía como forma
menos mala y no se hizo:

- **`build-ci@`** — `datastore.viewer` + `serviceusage.serviceUsageConsumer`. Es la
  que usa el build de Astro para leer Firestore. Sin permiso de deploy de nada.
- **`deploy-ci@`** — el resto de los roles, y su key **detrás de un `environment` de
  GitHub con required reviewers**, para que desplegar reglas o Functions pida una
  aprobación humana en vez de ser un efecto de cualquier push.

El costo es un secret más y un `environment` que configurar; el beneficio es que el
job que solo lee no cargue el alcance del que publica.

**Mientras tanto, lo que sí está**: la rotación documentada en
[`08-operacion.md`](08-operacion.md), con el paso de redesplegar las reglas desde el
repo ordenado segundo, y `tests/roles-deploy-ci.test.ts`, que impide que el
documento de seguridad vuelva a decir que el daño se limita a leer.

> **2026-09-03 — verificado, el disparador todavía no ocurrió.** Contra la API
> de GitHub, con la cuenta dueña del repo (`gh api repos/benoffi7/agenda-literaria/…`):
> **un solo colaborador** (`benoffi7`, admin), **cero forks**, **cero
> colaboradores externos** (`?affiliation=outside`), **un solo secret de
> Actions** (`FIREBASE_SERVICE_ACCOUNT`) y **cero `environments`** configurados.
> El secret sigue teniendo un solo lector, así que la condición que dispara
> este ítem sigue sin cumplirse — no se implementó el split de `build-ci@` /
> `deploy-ci@` porque hacerlo ahora sería resolver un problema que todavía no
> existe, en contra de lo que el ítem mismo pide ("el día que pase"). Queda
> escrito para que la próxima vez que se agregue un colaborador con push, se
> habilite un fork con Actions, o se sume un runner de terceros, sea la señal
> de volver a este ítem.

---

### B-366 · Las reglas de Storage no se pueden particionar por proyecto · P3

Residual conocido de B-219, anotado en el docblock de `cargarReglasStorage`.

A diferencia de Firestore —que tiene
`/emulator/v1/projects/{p}:securityRules`— el emulador de Storage expone
`/internal/setRules`, que es **global**: la última carga gana para todos los
proyectos. Así que el aislamiento por `projectId` no llega hasta ahí.

**Hoy no muerde**, y vale decir por qué para no sobreestimarlo: los objetos van con
nombre único por caso (`img_test-<base36>-<n>`), nadie barre el bucket, y dos
checkouts empujando el mismo `storage.rules` cargan lo mismo. Muerde el día que dos
worktrees corran a la vez **con `storage.rules` distinto** — o sea, cuando alguien
esté cambiando esas reglas, que es justo cuando el test importa.

No hay arreglo dentro del emulador: sería un puerto de Storage por checkout, que es
la candidata que D-195 descartó. Si esto llega a molestar de verdad, el camino más
corto es un lock de archivo alrededor de `storage-reglas.integracion.test.ts`
—serializa un solo archivo, no la suite.

## Agentes y automatización del flujo (B-115 a B-124)

Lo que quedó pendiente al definir los agentes y skills de `.claude/`. El qué hay
y por qué está en [`13-agentes.md`](13-agentes.md). La prioridad va en cada ítem.
