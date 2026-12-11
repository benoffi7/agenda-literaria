# Decisiones

Decisiones tomadas **durante la implementación**, que no están en el
`CLAUDE.md`. Incluye los desvíos del documento, con su motivo.

Las decisiones de arquitectura ya cerradas están en el §2 del
[`CLAUDE.md`](../CLAUDE.md) y no se revisitan sin pedido explícito.

**Índice:** [`06-decisiones-indice.md`](06-decisiones-indice.md), una línea por
decisión, generado con `npm run decisiones:indice`.

---

## D-01 · Sin librería de formularios

**Decisión:** el formulario es estado controlado de React más zod en el submit.

**Alternativa descartada:** react-hook-form (llegó a estar instalada y se
quitó). Con campos anidados de tres niveles y componentes propios (taxonomías,
editor de sesiones) habría hecho falta un `Controller` en cada campo, sin ganar
nada sobre `useState` + validación al guardar.

---

## D-02 · Las etiquetas nuevas se persisten en el submit

**Decisión:** cuando alguien crea una opción con "Otro", el `upsertOpcion` corre
al guardar la actividad, no al tipear la etiqueta.

**Motivo:** abandonar el formulario a mitad de camino no debe dejar basura en la
taxonomía. El §4.3 se queja justamente de las opciones con `usos: 1` creadas por
error.

**Costo:** el componente tiene que devolver el label junto con el slug, y el
formulario acumularlos hasta el submit.

---

## D-03 · Las opciones base viven en un JSON

**Decisión:** `src/lib/opciones-base.json`, importado por `src/lib/opciones.ts`
y por los scripts de seed.

**Motivo:** los scripts corren en Node plano y no pueden importar TypeScript. La
alternativa era duplicar los valores.

---

## D-04 · La regla de lectura suma `|| esAdmin()`

**Desvío del §5.3.** El documento propone:

```js
allow read: if resource.data.estado == 'publicado';
```

**Lo implementado:**

```js
allow read: if esAdmin() || resource.data.estado == 'publicado';
```

**Motivo:** sin eso el panel no puede listar sus propios borradores, que es su
función principal.

**Nota sobre el emulador:** cuando la lectura se deniega, el emulador reporta
`evaluation error` en vez de `permission-denied`, porque en su primera pasada
`resource` todavía no está cargado. Es cosmético: las cuatro evaluaciones
deniegan igual. Se probó blindarlo con `resource != null` y con
`.get('estado','')` y no lo evita. En producción el mensaje es correcto.

---

## D-05 · `token.get('admin', false)` en vez de `token.admin`

**Motivo:** leer una clave ausente de un map en las reglas de Firestore es un
*evaluation error*, no `false`. Con el acceso directo, cualquier usuario sin el
claim hacía fallar la regla y el cliente recibía "evaluation error" en lugar de
un permission-denied limpio.

Lo encontró un test de integración.

---

## D-06 · La Function corre como la service account, sin key

**Desvío del §2.6.** El documento dice que la Function autentica con la *key* de
la service account.

**Lo implementado:** la Function corre **como** `calendar-sync@…` y toma el
token de las credenciales de su propio runtime (`GoogleAuth` sin credenciales
explícitas).

**Motivo:** mismo resultado y no queda ninguna key para guardar, rotar ni
filtrar. El setup del calendario es idéntico: compartirlo con el mail de la
service account dándole "Realizar cambios en los eventos".

**Costo:** hay que otorgar a mano `eventarc.eventReceiver`, `run.invoker` y
`artifactregistry.reader`, que la service account por defecto de Compute trae de
fábrica. Sin eso el deploy falla con `eventarc.events.receiveEvent denied`.

---

## D-07 · La guarda anti-loop compara payloads, no una lista de campos

**Desvío del §7.1.** El documento propone:

```js
const CAL_FIELDS = ['titulo','descripcion','estado','sede','modalidad','sesiones'];
const relevantChanged = (a, b) => CAL_FIELDS.some(f => JSON.stringify(a?.[f]) !== JSON.stringify(b?.[f]));
```

**Lo implementado:** se arma el evento que se le mandaría a Calendar antes y
después, y se comparan.

**Motivo:** al pasar la descripción del evento de 3 campos a ~20 (D-09), la
lista mantenida a mano se volvió una bomba de tiempo: agregar un dato a la
descripción sin agregarlo a la lista dejaba de propagar ese cambio al
calendario, en silencio.

La propiedad anti-loop se conserva y es más fuerte: `construirEvento` no lee
`calendarEventId`, así que la escritura del id de vuelta produce un payload
idéntico por construcción, no por acuerdo.

**Efecto lateral bueno:** editar la difusión interna o el link privado de la
reunión ya no dispara un update inútil de las N sesiones.

---

## D-08 · La config del SDK web va versionada

**Decisión:** `.env.production` y `.env.development` están en el repo con la
API key, el appId y el resto de la config de Firebase.

**Motivo:** no es secreta. Viaja en el bundle del cliente por diseño y la
seguridad la dan las reglas de Firestore (§5.3), no el secreto de esos valores.
Versionarla hace que el deploy no necesite configurar nada.

Lo que sigue fuera del repo es la service account key (§5.4) y el PAT de GitHub.
`functions/.env` también está versionado: solo tiene el id del calendario.

---

## D-09 · La descripción del evento lleva todo lo publicable

**Pedido del usuario:** "en la descripción del evento debe ir toda la info que
el usuario cargó en el formulario".

**Lo implementado:** todo lo del formulario **excepto** lo que el §5.1 y el §7.4
prohíben, porque el calendario es tan público y scrapeable como el
`events.json`: el link de la reunión, la difusión interna, la URL del material
privado y los uids.

Ver [`07-seguridad.md`](07-seguridad.md) para la lista y cómo se verifica.

---

## D-10 · La ubicación se arma completa, con link a Maps

**Pedido del usuario:** "cargar la dirección puede ser con Google Maps así el
evento queda bien cargado".

**Era además un bug:** se mandaba solo `sede.direccion` ("Drago 236"), sin
ciudad ni país. Google no tenía con qué desambiguar y el evento quedaba sin mapa
o con el mapa en otra ciudad.

**Lo implementado:** `location` con sede, calle, barrio, ciudad y país, sin
repetir un valor cargado en dos campos. Más un link de Google Maps en la
descripción, que usa las coordenadas si `sede.geo` está presente.

`sede.geo` ya se captura en el formulario (D-46): si está cargado, el link
apunta al punto exacto; si no, sigue resolviendo por dirección.

---

## D-11 · Los slugs se resuelven a etiqueta, con des-slug de respaldo

**Motivo:** la actividad guarda solo el slug (§4.1), así que sin resolver la
descripción del evento diría "a-la-gorra". La Function lee `/opciones/*` con
caché por instancia.

Si un slug no está registrado, se des-sluguea: `"parque-chas"` → `"Parque
Chas"`. El calendario es público y mostrar el slug crudo se ve roto.

El barrio se resuelve **también** dentro de la ubicación: mandarle
"villa-crespo" a Google geolocaliza peor que "Villa Crespo".

**Limitación conocida:** renombrar una etiqueta no actualiza los eventos ya
creados. Está en el [backlog](BACKLOG.md).

---

## D-12 · Los desplegables preseleccionan la primera opción

**Pedido del usuario**, a partir de un bug real: los placeholders de los
desplegables eran textos de ejemplo ("Gratis, a la gorra…", "Taller, club de
lectura…") que se renderizaban como el primer `<option>`, con valor `""`. El
campo se veía **idéntico a uno ya elegido** y al guardar saltaba "Elegí el
arancel" sobre un formulario que parecía completo.

**Lo implementado:** los placeholders se leen como instrucción ("Elegí el
arancel…"), y `arancel`, `tipo` y `plataforma` preseleccionan la primera opción.
`barrio` y `tags` no, porque no tienen opciones base.

**Corregido el 2026-08-21 (D-16):** `arancel` quedó fuera de la preselección.
El texto de abajo describe el estado anterior.

**Riesgo que se corrigió:** `arancel` arrancaba en "Gratis". Si se carga un taller pago y
no se cambia, se publica como gratuito. `tests/opciones-orden.test.ts` fija cuál
es el default de cada campo para que un reordenamiento no lo cambie en silencio.
El usuario está avisado.

---

## D-13 · `dispararRebuild` escrita pero sin desplegar — desplegada desde el 2026-08-25

**Motivo:** es un `onSchedule` cada 5 minutos y todavía no existen el sitio
público ni el workflow de Actions que tendría que disparar. Desplegarla sería
pagar por un schedule que no hace nada.

El flag `sistema/rebuild` **sí** se escribe, así que cuando exista el paso 5 ya
hay de dónde leer.

**Actualización (B-02):** el workflow ya existe y la Function está completa.
Sigue sin desplegarse, pero por otro motivo: le faltan credenciales que solo
puede crear el dueño (el PAT y la key de CI, §5.4). Los pasos están en
[`08-operacion.md`](08-operacion.md).

**Cierre (B-20, 2026-08-25).** Está desplegada, y el lazo se verificó **de punta a
punta** ese mismo día: un `repository_dispatch` a mano hizo correr «Build y deploy
del sitio» y publicó. Las seis Functions están `ACTIVE` — relevado con `gcloud`,
ver [`02-infraestructura.md`](02-infraestructura.md) — y
[`08-operacion.md`](08-operacion.md) pasó de ser la lista de lo que faltaba a ser
el runbook para rearmarlo en un proyecto nuevo o rotar el PAT.

El motivo original de esta decisión sigue siendo válido como razonamiento: no se
paga un schedule antes de que exista quien lo consuma. Lo que cambió es que ya
existe.

---

## D-14 · La documentación se actualiza con cada cambio

**Pedido del usuario.** Está en [`05-patrones.md`](05-patrones.md) como regla de
proceso, con la tabla de qué documento toca según el tipo de cambio, y la regla
de que todo reporte de posible bug va al [`BACKLOG.md`](BACKLOG.md) ordenado por
prioridad.

---

## D-16 · `arancel` no se preselecciona

**Decisión del usuario** (2026-08-21), revisando el riesgo que D-12 había
dejado abierto: **arancel obliga a elegir**.

`tipo` y `plataforma` siguen preseleccionando la primera opción, porque ahí
equivocarse es barato — una categoría o una plataforma mal puesta se ve y se
corrige. En `arancel` el default era "Gratis": un taller pago que nadie corrige
se publica como gratuito, en el sitio **y** en el calendario público, y la gente
llega esperando no pagar. Un clic más por actividad vale menos que eso.

`tests/opciones-orden.test.ts` verifica que el atributo
`autoSeleccionarPrimera` **no** esté en el campo de arancel. Es un test que lee
el fuente, poco ortodoxo, pero es la forma de fijar una decisión de producto que
de otro modo se revierte con un copy-paste distraído entre campos vecinos.

---

## D-15 · `urlPublica` se respeta

**Decisión del usuario** (2026-08-21), sobre la pregunta de si el checkbox
"publicar el link de la reunión" debía respetarse o quitarse: **respetarlo**.

**Desvío del §5.2 y del §7.4**, que descartan la URL de la reunión sin
condición. El motivo del desvío es que el modelo del §3.1 tiene el flag
`urlPublica` y el formulario su casilla: ignorarlo era prometer algo que no
pasaba.

**Lo que se mantiene**, y es lo que hace aceptable el desvío: el default sigue
en `false`, el formulario advierte sobre el zoombombing en el propio checkbox, y
sin URL cargada no se inventa el campo aunque el flag esté en true.

Aplica en las dos salidas: `toPublic.ts` y la descripción del evento.

---

## D-41 · El historial guarda por contenido editable, no por escritura

**Contexto.** El §12 pide un `onDocumentUpdated` que escriba el `before` en
`/actividades/{id}/versiones/{timestamp}` y dice que son 5 líneas. Escritas de
corrido, esas 5 líneas generan versiones de basura: el trigger se dispara con
**toda** escritura, y `syncCalendar` escribe `calendarEventId` de vuelta en
`sesiones` después de sincronizar. Cada publicación dejaría dos versiones (el
cambio real y el write-back), y editar ocho veces seguidas mientras el sync
corre, muchas más.

**Decisión:** se guarda una versión cuando cambió el **contenido editable** del
documento, definido como el documento *menos lo que escribe la máquina*:

```js
const CAMPOS_DE_MAQUINA = ['updatedAt', 'updatedBy'];
const CAMPOS_DE_MAQUINA_SESION = ['calendarEventId'];
```

Es el mismo criterio de D-07 —derivar lo relevante y comparar eso, en vez de
mantener una lista de campos— aplicado en la dirección contraria, y la dirección
es la decisión:

| | Falla si te olvidás de un campo nuevo |
|---|---|
| Lista **blanca** de campos recuperables | pisar ese campo **no** guarda versión → **pérdida de datos, en silencio** |
| Lista **negra** de campos de máquina | una versión **de más** → un documento de basura, visible y acotado por D-42 |

De los dos errores posibles, el segundo es barato. Así un campo nuevo del modelo
(`libro`, DEC-1) entra al historial solo, sin que nadie se acuerde de
nada.

**Por qué la propiedad se sostiene y no es un acuerdo entre dos listas:** el
write-back de `syncCalendar` toca *únicamente* `calendarEventId`, así que
produce un contenido editable idéntico **por construcción**. Igual que en D-07,
no hay forma de romperlo por olvido.

La comparación se hace sobre una forma canónica (claves ordenadas, `Timestamp`
normalizado a milisegundos) porque `JSON.stringify` respeta el orden de
inserción y nada garantiza que dos lecturas de Firestore entreguen los campos en
el mismo orden.

**Efecto lateral bueno:** guardar el formulario sin cambiar nada —que igual
escribe `updatedAt`/`updatedBy`— no deja una versión idéntica a la anterior.

**Diferencia deliberada con el sync:** `difusion` y `online.url` no alteran el
evento de Calendar y no disparan nada allá (D-07), pero **sí** guardan versión
acá. Son texto que tipeó una persona: pisarlos tiene que ser recuperable.

---

## D-42 · Retención por cantidad, no por antigüedad

**Decisión:** se conservan las últimas **20 versiones** por actividad
(`MAX_VERSIONES`). La poda corre en el mismo trigger que escribe la versión.

**Por qué acotarlo:** una actividad muy editada acumula copias del documento
entero. No es un problema de costo —20 copias de unos pocos KB es storage
irrelevante— pero crecer sin límite era una decisión implícita, y esas son las
que después sorprenden.

**Por qué por cantidad y no un TTL:** por antigüedad falla justo en el caso de
uso. El escenario real es "pisé la descripción hace meses y recién ahora me doy
cuenta": un ciclo cargado en marzo, editado una vez y revisado en diciembre
habría perdido su única versión útil con cualquier TTL razonable. Por cantidad
el crecimiento queda acotado **y** siempre quedan las N más nuevas, que son las
que se piden de vuelta, incluido el caso de las ocho ediciones seguidas.

**Costo de la poda:** se leen solo los ids (`select()` sin campos), o sea
`MAX_VERSIONES + 1` lecturas por edición. Despreciable al lado de las llamadas a
Calendar que la misma edición ya dispara.

Depende de que el id ordene cronológicamente, que es lo que garantiza D-43.

---

## D-43 · El id de la versión no es solo el timestamp

**Desvío del §12**, que propone `/versiones/{timestamp}`.

**El agujero:** dos escrituras en el mismo milisegundo colisionan y la segunda
**pisa** a la primera. Perder una versión es exactamente lo que esta feature
viene a evitar, así que no se puede dejar al azar del reloj.

**Lo implementado:** `{instante ISO-8601}_{id del evento}` — por ejemplo
`2026-08-21T18-00-00-123Z_abc123`. Dos propiedades salen de ahí:

- **Único:** dos disparos simultáneos son dos eventos distintos, así que no se
  pisan aunque caigan en el mismo milisegundo.
- **Idempotente:** Cloud Functions v2 entrega *al menos* una vez. Un reintento
  del mismo evento tiene el mismo instante y el mismo id, así que reescribe la
  misma versión en lugar de duplicarla. Por eso el instante sale de `event.time`
  y no de `Date.now()`.

**Por qué ISO y no milisegundos:** antes de que existiera la pantalla de
historial (B-40), el historial se leía desde la consola de Firestore, donde el
id es todo lo que se ve de un documento — y el ancho fijo seguía importando
igual una vez que hubo pantalla, porque `listarVersiones` ordena por el id del
documento (D-43 en `src/lib/historial.ts`), no por un campo separado. Al ser de
ancho fijo, el orden lexicográfico de los ids es el orden cronológico — de eso
depende la poda de D-42 y el orden que ve la pantalla.

## D-31 · Los reportes van por trigger de Firestore, no por `onCall`

**Decisión:** el panel escribe `/reportes/{id}` y un `onDocumentWritten` crea el
issue en GitHub.

**Alternativa descartada:** una función `onCall` que reciba el reporte y llame a
GitHub en la misma request.

**Motivo:** el reporte no se puede perder. Con `onCall`, mientras dura la
llamada el reporte solo existe en la memoria de la Function: si la API de GitHub
está caída o el token venció, la llamada falla y lo que escribió la persona se
va con ella. Con el trigger, la escritura **es** el reporte —queda guardado
antes de que GitHub entre en juego— y el issue es un efecto posterior,
reintentable, cuyo resultado se ve en el propio documento.

Además la autorización ya la hacen las reglas con `esAdmin()` (§5.3), sin
reimplementar el chequeo del claim, y el panel se entera del número de issue
escuchando el documento.

**Costo:** el número de issue no aparece en el mismo click. Llega un segundo
después por `onSnapshot`, y hasta entonces la lista dice "creando el issue…".

---

## D-32 · El issue no dice quién reportó

**Decisión:** el issue lleva el id del documento (`reportes/{id}`) y nada más
sobre la persona. El uid y el mail quedan en Firestore.

**Motivo:** el repo `benoffi7/agenda-literaria` es **público** (verificado con
`gh repo view --json visibility`), así que el issue es público. Publicar el mail
de quien carga actividades lo expone a bots, y el §5.1 ya prohíbe los uids en
las salidas públicas.

La trazabilidad que pedía el pedido —quién lo cargó, cuándo, y el número de
issue— está completa en el documento, que solo leen los admins. Con dos cuentas
cargando, mirar el documento cuesta un click.

---

## D-33 · El texto libre se filtra antes de publicarlo

**Decisión:** `redactar()` tapa mails y links de reunión en todo lo que sale al
issue, y el título de la actividad referida se copia **solo si está publicada**.

**Motivo:** el issue es público. Alguien que explica un problema pega lo que
tiene a mano: "no me deja mandar el link https://zoom.us/j/… a
hola@taller.org". Eso es exactamente la trampa 5 y el §5.1.

Detalles que hacen que sirva:

- El texto **completo** queda en Firestore: no se pierde nada, solo se recorta
  lo que se publica.
- La decisión sobre la actividad la toma la Function leyendo el documento, no el
  panel: así no depende de lo que mande el cliente.
- El formulario avisa que el repo es público, para que el filtro sea la segunda
  defensa y no la primera.

---

## D-34 · Los reintentos se cuentan en el documento, no en la plataforma

**Decisión:** el estado del reporte (`pendiente` → `enviando` → `creado` |
`error`) más `intentos`. Un fallo transitorio vuelve el estado a `pendiente`, y
esa misma escritura vuelve a disparar el trigger, hasta 3 intentos.

**Alternativa descartada:** `retry: true` en el trigger, que reentrega el evento
con backoff durante días.

**Motivo:** hace falta distinguir lo transitorio (5xx, 429, error de red) de lo
que es configuración (401, 403, 404: token vencido, sin permiso, repo mal
escrito). Reintentar un 401 durante siete días no arregla nada y no se ve en
ninguna parte. Con el estado en el documento, el fallo aparece en el panel con
su motivo, y el intento queda acotado.

La transacción que toma el reporte cumple dos funciones: es la guarda anti-loop
(la escritura de vuelta del número de issue dispara el trigger otra vez, y ahí
no hay nada que hacer — §7.1, trampa 3) y evita el issue duplicado cuando
Firestore entrega el mismo evento dos veces, que es su garantía real ("al menos
una vez").

---

## D-35 · El trigger de reportes lleva sus opciones explícitas

**Decisión:** `reporteAIssue` declara región, `maxInstances`, service account y
`secrets` en su propia definición, en vez de heredar el `setGlobalOptions()` de
`functions/index.js`.

**Motivo:** no es preferencia de estilo. En ESM los imports se ejecutan antes
que el cuerpo del módulo que importa, así que cuando `reportes-trigger.js`
define la Function el `setGlobalOptions()` de `index.js` **todavía no corrió**:
el endpoint quedaría sin región ni service account. Con las opciones explícitas
el orden deja de importar.

Efecto lateral bienvenido: `index.js` solo suma la línea del export, así que dos
personas (o dos agentes) tocando Functions en paralelo no chocan.

**Se reusa la service account `calendar-sync@`** en lugar de crear una propia:
una nueva necesitaría a mano los tres roles que la default de Compute trae de
fábrica (D-06) y es el error que ya hizo fallar dos deploys. El precio es que
esa identidad suma el acceso al secreto del PAT.

## D-26 · `aprobada` ausente cuenta como aprobada

**Contexto:** el §4.3 pide `aprobada: boolean` ahora que hay dos cuentas con
claim `admin` cargando. Los documentos de `/opciones/*` que ya están en
producción **no tienen el campo**, y `preparar-produccion.mjs` es idempotente:
no los pisa.

**Decisión:** `estaAprobada(v) = v.fijo || (v.aprobada ?? true)`. La ausencia se
lee como aprobada.

**Motivo:** el otro default hace desaparecer opciones que hoy se usan. Una
actividad publicada que guarda `sede.barrio = 'villa-crespo'` quedaría, al
editarla, con un desplegable que no ofrece su propio valor y mostrando el slug
crudo; y los chips del sitio público perderían filtros que ya funcionaban. El
campo nuevo tiene que ser invisible para lo que ya estaba: **solo lo nuevo nace
pendiente, porque solo lo nuevo se escribe con el campo puesto.**

**Alternativa descartada:** una migración que marque `aprobada: true` en todo lo
existente y después leer el campo como obligatorio. Deja el código dependiendo
de que la migración haya corrido — y si mañana aparece un documento viejo (un
restore, un proyecto nuevo sembrado con un JSON anterior) vuelve el problema.
El default seguro no necesita que nada haya corrido antes. La migración existe
igual, como comodidad y no como requisito:
`node scripts/aprobar-opciones.mjs --backfill`.

---

## D-27 · El creador se guarda como huella, no como uid

**Decisión:** `huellaCreador` es una huella FNV-1a de 32 bits del uid
(8 caracteres hex), no el uid.

**Motivo:** `/opciones/{campo}` es de **lectura pública** (§5.3, y hay un test
que lo verifica) y el §5.1 es explícito en que los uids no salen al público.
Guardar el uid ahí lo publicaría para cualquiera con la API key del cliente.
Lo único que necesita la visibilidad es una comparación de igualdad ("¿esta
opción la creé yo?"), y para eso alcanza un pseudónimo opaco.

**Por qué FNV-1a y no SHA-256:** `crypto.subtle` es asincrónico en el navegador
y obligaría a un estado de carga en cada desplegable, y a partir la
implementación entre `crypto.subtle` y `node:crypto`. La función no protege un
secreto, distingue personas. Con dos o tres cuentas la colisión es del orden de
1 en mil millones y su peor consecuencia es ver una opción pendiente de más.

**Costo:** la huella no es reversible, así que el script no puede decir *quién*
creó una opción. El rastro está en la actividad que la usa (`createdBy`), que es
admin-only.

**Si el dueño prefiere el uid** (más simple, resoluble a un mail con el Admin
SDK), es cambiar una línea; o cerrar la lectura pública de `/opciones/*`, que
hoy nadie usa porque el sitio público lee `events.json` y no Firestore (§2.5).
Eso último toca el §5.3, así que no se hizo por cuenta propia.

---

## D-28 · Aprobar es una escritura más: la autoridad es el claim `admin`

**Decisión:** cualquiera de las cuentas con claim `admin` puede aprobar. No se
agregó un claim nuevo ni una noción de "dueño" en el código.

**Motivo:** las reglas de Firestore **no pueden verificar** una autoridad más
fina. `valores` llega como un array de maps y no hay forma de compararlo
elemento por elemento contra el anterior para detectar "esta escritura cambió
`aprobada`". Una regla que no puede verificar lo que promete es peor que no
tenerla, y las dos cuentas ya pueden escribir cualquier actividad y crear
cualquier opción: la frontera que agrega valor real es "alguien lo validó
deliberadamente", no "cuál de los dos lo validó".

**Si hiciera falta separar quien carga de quien valida** (más gente cargando),
el camino es un claim aparte (`curador`) y mover la aprobación a un documento o
campo propio, que sí es verificable desde las reglas. Está anotado en el
[backlog](BACKLOG.md) como decisión del dueño.

---

## D-29 · La aprobación se hace por script, no por UI — superada por B-06/B-25

> **Superada el 2026-08-24.** La pantalla de administración de taxonomías se
> construyó (B-06 y B-25): `TaxonomiasPanel.tsx` tiene un botón **Aprobar** por
> fila pendiente —transaccional, y rechaza las `fijo`— y uno de **Borrar**. Ver
> [`04-funcionalidades.md`](04-funcionalidades.md). El script sigue sirviendo
> desde la terminal, pero ya no es el único camino, y el «costo aceptado» de más
> abajo dejó de aplicar: se puede aprobar desde el teléfono.
>
> Con D-104 (mismo día) las opciones nuevas además nacen aprobadas, así que la
> pantalla hoy importa sobre todo para lo que quedó pendiente de antes de esa
> decisión. El resto de la entrada queda como estaba: el razonamiento de por qué
> el desplegable de un formulario de carga era el lugar equivocado sigue siendo el
> motivo por el que la pantalla es una pantalla aparte.

**Decisión:** `scripts/aprobar-opciones.mjs` (`--listar`, aprobar por
`campo`+`slug`, `--backfill`). El panel **no** tiene pantalla de aprobación.

**Motivo:** la pantalla natural para esto es la administración de taxonomías que
pide el §4.3 (editar, borrar, ver `usos`), que no existe y está en el backlog
como B-06. Meter un botón de aprobar en el desplegable de un formulario de carga
es el lugar equivocado: no es una acción de carga.

**Lo que sí se hizo en la UI**, porque sin eso la feature es incomprensible para
quien la usa: las opciones propias sin aprobar se muestran marcadas
"(sin aprobar)" en el desplegable, en las sugerencias del autocompletado y en
los chips de tags. Quien creó la etiqueta entiende por qué la otra cuenta no la
ve.

**Costo aceptado:** aprobar necesita una máquina con Node y `gcloud`, no se
puede desde el teléfono. Anotado en el backlog.

El script corre contra el emulador si `FIRESTORE_EMULATOR_HOST` está seteado y
contra producción si no, y **anuncia el objetivo antes de escribir**. Los tests
de integración lo ejecutan de verdad contra el emulador (no reimplementan su
lógica), que es el patrón de "verificar contra el sistema real" de
[`05-patrones.md`](05-patrones.md).

---

## D-30 · La aprobación filtra lo elegible, nunca la resolución de etiquetas

**Decisión:** `aprobada` decide qué opciones se pueden **elegir**. Resolver un
slug a su etiqueta usa **siempre la lista completa**, aprobadas y pendientes.

**Motivo:** una actividad puede estar usando legítimamente una opción pendiente
—la creó la otra cuenta y guardó bien— y el evento de Calendar es público. Si el
resolvedor filtrara, la descripción diría "con-beca-parcial" en lugar de "Con
beca parcial" (D-11) y el formulario mostraría el slug crudo al editar.

Donde vive esto:

- `useOpciones` devuelve **dos** listas: `valores` (todas, para resolver) y
  `elegibles` (lo que esta cuenta puede elegir). Cualquier consumidor nuevo que
  necesite etiquetas —una vista previa, un badge— usa `valores`.
- `cargarLabels` en `functions/index.js` no filtra, y hay un comentario que
  explica por qué para que nadie lo "arregle".
- El autocompletado de "Otro" busca coincidencia de slug en la lista completa:
  si la etiqueta ya existe como pendiente de otra persona hay que **reusarla**,
  no crear un duplicado. La deduplicación del §4.2 gana; es crítica.

**Lo único que se genera sin usuario, y por eso solo con aprobadas, es el
`events.json`** (§4.4): el sitio público no debe publicar vocabulario sin
validar. `opcionesVisibles(valores)` sin uid devuelve exactamente eso.

## D-36 · La versión es `package.json` + SHA del commit, no un timestamp

**Decisión:** la versión que estampa el build es `0.1.0+a1b2c3d` — el `version`
del `package.json` más el SHA corto de git (`scripts/version.mjs`).

**Motivo:** tiene que ser reproducible (mismo commit → misma versión, así se
puede volver a buildear lo que alguien reportó) y legible por una persona (el
dueño necesita saber qué versión reporta un bug, y del otro lado alcanza un
`show` de ese SHA para ver el código exacto).

**Alternativa descartada: el timestamp del build como identidad.** El sitio se
rebuildea cada vez que cambia una actividad en Firestore (§8) y en todos esos
builds el JS del panel es idéntico. Con el timestamp como versión, el panel se
habría recargado solo varias veces por día sin ningún motivo.

Los dos casos sin commit del que colgarse **sí** llevan sello de tiempo, porque
ahí no hay identidad estable posible: árbol sucio (`+a1b2c3d-sucio.20260821-2129`)
y clone sin `.git` (`+sin-git.…`). El sufijo `sucio` además avisa que lo
publicado no corresponde exactamente a ningún commit.

**Consecuencia asumida:** dos builds del mismo commit son la misma versión. Si
se despliega dos veces el mismo código, el panel no se recarga — y está bien,
porque el JS es el mismo.

---

## D-37 · El panel se recarga solo, salvo con el formulario a medio cargar

**Decisión:** cuando la versión publicada no coincide con la que está corriendo,
el panel hace `location.reload()` sin preguntar. La única excepción es el
formulario con cambios sin guardar: ahí **avisa y espera**.

**Motivo:** el formulario son 30+ campos y varios minutos de trabajo (§11).
Recargar en el medio lo borra, y eso es peor que tener el JS viejo. Al revés,
preguntar siempre convierte una mejora invisible en una molestia diaria.

Al guardar, el formulario se desmonta, deja de haber algo que perder y la
recarga ocurre sola: el aviso se resuelve sin que nadie tenga que hacer clic en
nada.

**Cómo se sabe si el formulario está sucio:** un store de módulo de diez líneas
(`src/lib/formulario-sucio.ts`) que el formulario actualiza comparando el JSON
de su estado contra el inicial (`useFormularioSucio`, un `useEffect`).
Descartadas: pasar el dato por props (obligaba a cablear `AdminApp` → vista →
formulario) y un contexto de React (envolver el árbol entero para un booleano).
El formulario toca **una línea**.

**Protección anti-loop:** `location.reload()` **no puede** saltear el cache — no
existe forma de forzar un hard refresh desde JS. Si después de recargar la
versión sigue sin coincidir (algún intermediario ignorando las cabeceras), el
panel no recarga de nuevo: avisa y pide intervención a mano. La marca de "ya
recargué por esta versión" va en `sessionStorage`, que es exactamente lo que
sobrevive a un reload y muere con la pestaña.

---

## D-38 · Cabeceras de cache explícitas en `firebase.json`

**Decisión:** `firebase.json` declara el cache de Hosting en vez de dejar el
default.

| Recurso | Cabecera | Por qué |
|---|---|---|
| `/_astro/**` | `public, max-age=31536000, immutable` | el nombre lleva hash de contenido: si cambia el contenido cambia la URL, así que cachear un año es gratis y es lo que hace rápida la recarga |
| `/version.json` | `no-store, max-age=0` | es el recurso que dice qué hay publicado; cacheado no sirve para nada |
| `**/*.html`, `/`, `/admin`, `/admin/**` | `no-cache` | el HTML es el que referencia los assets nuevos |

**Motivo:** sin esto la detección de versión no sirve. El default de Hosting
cachea el HTML, y con el HTML cacheado recargar vuelve a pedir los mismos assets
viejos: el panel detecta que hay versión nueva, recarga, y sigue corriendo la
vieja. Las cabeceras son la mitad del mecanismo, no un detalle de performance.

`no-cache` no es "no cachear": el navegador guarda la copia pero **revalida**
antes de usarla, así que un deploy nuevo se detecta en el primer pedido y una
recarga sin cambios sigue costando un 304. Es el punto justo para el HTML.

Las rutas de la SPA (`/admin`, `/admin/**`) van explícitas porque los globs de
Hosting matchean la **URL pedida**, no el archivo que se sirve después del
rewrite: `**/*.html` no matchea un pedido a `/admin`.

## D-46 · Las coordenadas se pegan desde Google Maps, sin geocoding

**Problema:** `sede.geo` estaba en el modelo y la Function ya lo usaba (D-10),
pero el formulario no lo pedía, así que era siempre `null`. Resolver por texto
alcanza para una dirección de ciudad normal y falla justo en lo que abunda en el
circuito literario: la librería sin numeración clara, el centro cultural dentro
de un predio, la casa en un pasaje.

**Alternativa descartada: la API de Geocoding de Google.** Cuesta plata, pide
otra key y el proyecto tiene un budget de USD 5/mes (§2.3). Un mapa embebido
para elegir el punto tampoco: es otra key y otro script en el bundle del panel,
que ya pesa 570 KB.

**Lo implementado:** un campo donde se pega el link de Google Maps del lugar —
lo que la persona ya tiene abierto cuando carga la actividad — o un par
`lat, lng`. El parseo es una función pura (`src/lib/coordenadas.ts`), la UI un
control chico (`CoordenadasSede.tsx`).

**Los links cortos (`maps.app.goo.gl`) no se soportan y se dicen así.** Son un
redirect y seguirlo desde el navegador lo bloquea CORS. Antes que resolverlos
con una Function (otro endpoint, otro deploy, para un caso que se arregla
abriendo el link), el mensaje explica qué hacer.

**Cómo se verifica que el punto sea el correcto:** el propio campo muestra la
coordenada cargada con un link al mapa —armado igual que el de la Function, no
uno parecido—, y la vista previa del evento del formulario
(`VistaPreviaEvento.tsx`) muestra la ubicación y el link de Maps tal como van a
salir. Pegar el link y mirar la vista previa es el ciclo completo, sin publicar.

**El rango se valida; la geografía solo avisa.** Una latitud de 200 no existe y
se rechaza. Un punto fuera de Argentina es legal —puede haber una actividad en
Montevideo— así que se guarda con un aviso: el caso normal es un typo o un
lat/lng al revés, y ahí el aviso lo dice explícitamente.

## D-21 · El PAT va por `defineSecret`, no por `process.env`

**Decisión:** `dispararRebuild` declara el secreto con
`defineSecret('GITHUB_TOKEN')` y lo pide con `.value()`.

**Motivo:** el código anterior leía `process.env.GITHUB_TOKEN` sin declararlo.
En Cloud Functions v2 eso da `undefined` en producción, porque nadie monta el
secreto en el runtime si la Function no lo pide. La única forma de que
funcionara habría sido poner el PAT en `functions/.env`, que está versionado —
exactamente lo que el §5.4 prohíbe.

Como efecto lateral, el deploy falla si el secreto no existe. Es preferible a un
schedule que corre cada 5 minutos loguéandose como "sin GitHub configurado".

---

## D-22 · Un solo workflow, disparado por evento y a mano — no por push

**Decisión:** `.github/workflows/deploy.yml` responde a `repository_dispatch`
(`types: [rebuild]`) y a `workflow_dispatch`. **No** corre con el push a `main`.

**Motivo:** el disparador del §8 es un cambio de **datos**, no de código, y es
el caso frecuente. Para un cambio de código está el botón "Run workflow", que
además obliga a mirar el resultado en vez de descubrir un deploy roto por
accidente. Si más adelante molesta, agregar `on: push` es una línea.

**Lo que sí tiene el workflow, y es deliberado:**

- **`npm test` antes del build.** Un test roto no debe publicarse. Los de
  integración se saltean solos sin emuladores.
- **El grep de `dist/` como gate del deploy.** Es el mismo chequeo que ya
  documentaba el §5.4, ahora bloqueante: publicar la service account key es
  irreversible, así que falla cerrado.
- **`concurrency` con `cancel-in-progress: true`.** Si llega un dispatch nuevo
  mientras corre un build, el viejo se cancela: el nuevo lee los mismos datos y
  más frescos.
  > **Dado vuelta por B-2211 (2026-10-19): `false`.** Cancelar se llevaba puesto
  > también el aviso «volvió a publicar» de una corrida que ya había publicado, y
  > el historial que leen los avisos marcaba deploys buenos como cancelados. Con
  > `false` el dispatch nuevo espera y GitHub deja uno solo pendiente: la ráfaga
  > sigue siendo un build en curso más uno, con uno o dos minutos más de atraso.
- **Una service account propia (`deploy-ci@`) con `datastore.viewer` +
  `firebasehosting.admin`,** no la de las Functions. El workflow solo lee
  Firestore; si la key se filtrara, el daño se limita a datos ya públicos.
  > **Esa última mitad caducó el 2026-08-28 (D-132).** La cuenta propia sigue
  > siendo lo correcto, pero ya no tiene dos roles de lectura: hoy puede desplegar
  > reglas y Functions. El radio real está en
  > [`07-seguridad.md`](07-seguridad.md) § "La key".

---

---

## D-190 · La cuenta del encuentro se comparte; la puerta de si se muestra, no

**Contexto (B-163).** El número del encuentro —"Encuentro 3 de 8"— sale en dos
pantallas: la descripción del evento público (`posicionEnCiclo`) y el "3 de 8"
de la vista calendario del panel (`encuentrosDe`, D-70). Cada lado **ordenaba
las sesiones y contaba por su cuenta.** Coincidían, pero porque los dos habían
llegado al mismo criterio, no porque fuera el mismo código: es la forma exacta
que D-71 y D-20 evitan, y es la que produjo B-84 — el día que uno cambió, el
panel dijo "6 de 8" y el evento "5 de 7" para el mismo encuentro, y no falló
nada.

**Decisión: se parte en dos, y solo una mitad se comparte.**

| | Qué es | Dónde vive |
|---|---|---|
| **La aritmética** | `{ indice, total }` por fecha, contando todas las sesiones (D-95) | `numeroDeEncuentro`, exportada de `@calendario`, y el panel la importa |
| **La puerta** | ¿el evento muestra el número? | `elEventoNumeraElCiclo`, exportada y con nombre: `esCiclo` tildado y ≥ 2 sesiones |

**Motivo de compartir la aritmética:** es un derivado del documento, tiene una
sola respuesta correcta, y la copia es indetectable — dos implementaciones que
hoy dan lo mismo no rompen ningún test de comportamiento el día que una cambia.
Por eso además de compartirla hay un chequeo **estructural** en
`tests/clases-de-bug.test.ts` que lee el fuente del panel: pide que importe
`numeroDeEncuentro` y prohíbe las dos formas de la copia vieja
(`total: ordenadas.length`, `indice: i + 1`). Es la tercera instancia de la
clase que ese archivo ya persigue.

**Motivo de NO unificar la puerta:** las dos pantallas muestran el número con
criterios distintos —el panel numera cualquier actividad de más de una sesión,
el evento solo un ciclo declarado— y **elegir uno es una decisión de producto,
no una cuenta duplicada.** Las dos salidas no cuestan lo mismo:

- *que el evento numere con más de una sesión aunque no sea ciclo:* cambia el
  texto de los eventos **ya publicados** de esas actividades. Es el argumento de
  D-95 y B-84 otra vez: a quien los tiene agendados se le reescribe el evento sin
  que nada haya cambiado para él;
- *que el panel deje de numerar sin `esCiclo`:* no toca nada publicado, pero
  devuelve el problema que la regla 1 de D-70 resuelve — varias filas con el mismo
  título se leen como varias actividades.

Queda en B-163, y ahora elegir es una línea en un solo lugar.

**Un cambio de comportamiento, chico y en un caso que el schema rechaza.** La
cuenta compartida mira el array **completo**; `encuentrosDe` descarta de la
**vista** las sesiones sin fecha usable para no dejar el calendario en blanco.
Antes esas sesiones tampoco entraban en el total y el panel decía "1 de 1"
mientras el evento de ese mismo encuentro decía "2 de 2". Ahora no se pintan pero
**cuentan**, que es lo que coincide con lo que la gente tiene agendado. Sesión sin
fechas es un documento que el schema rechaza en los dos niveles, así que solo se
llega editando Firestore a mano.

`numeroDeEncuentro` además tolera Timestamp, `Date`, número y string (el helper
`milisDe`, mismo criterio que `fecha` y que el `milis` de `rebuild.js`): el módulo
lo comparte el panel por `@calendario` y no puede suponer que del otro lado hay un
Timestamp de Firestore. La versión anterior contaba cualquier otra cosa como `0` y
la ponía primera.

**Alternativas descartadas:**

- *Unificar también la puerta, eligiendo la del evento.* Es tomar la decisión de
  producto de arriba por su lado técnico, y encima la barata para el código: el
  panel pierde el número y nadie decidió eso.
- *Guardar `indice`/`total` como campos de la sesión.* Estable ante cualquier
  edición, pero es un cambio de modelo (§3.1) que se propaga al formulario, al
  generador de encuentros y a la proyección pública, para algo que se resuelve
  derivándolo en un solo lugar. Es la misma alternativa que D-95 ya descartó.

---

## D-191 · Un evento que falta en Calendar se repone; un 404 al crear es un error

**Contexto (B-125).** El §2.1 dice que Calendar es un espejo de solo lectura y que
editarlo a mano no es un caso soportado: un cambio hecho allá se pierde en el
próximo sync, y eso es lo esperado. Lo que **no** era esperado es que un
**borrado** hecho a mano no se recuperara nunca.

El `catch` de `syncCalendar` tenía una sola condición: 404 o 410 **en un borrado**
limpiaba el id; todo lo demás era `logger.error`. Así que si alguien borraba a mano
el evento de un encuentro publicado, el documento se quedaba con su
`calendarEventId`, el diff seguía viendo un id y emitía `actualizar`, Calendar
contestaba 404 y eso caía en el `else`. **El id no se limpiaba, así que cada
edición siguiente repetía la misma operación imposible:** el encuentro
desaparecía del calendario público para siempre, y la vista calendario del panel
seguía diciendo "En el calendario" porque el id estaba ahí (D-71).

**Decisión:** el `catch` consume `decidirAnteFallo(op, code)` —pura, en
`functions/sincronizacion.js`— con tres salidas:

| Operación | 404 / 410 | Qué se hace |
|---|---|---|
| `borrar` | el evento ya no estaba | `limpiar-id`: es el resultado buscado, y se limpia el id colgado |
| `actualizar` | lo borraron a mano | **`recrear`**: `debeExistir` ya dijo que ese encuentro tiene que estar (§7.3) |
| `crear` | — | `registrar-error` |
| cualquiera | cualquier otro código | `registrar-error` |

**Por qué recrear y no solo limpiar el id.** Limpiar el id dejaría que la
**siguiente** escritura emita `crear`, o sea que el encuentro volvería una edición
más tarde. Recrear en el acto lo repone en la misma pasada y no depende de que
alguien vuelva a guardar. Pasa por `crearEvento`, así que hereda el id derivado y
el 409 de B-82: el evento vuelve con el id que le corresponde y el write-back lo
deja en el documento.

**Por qué un 404 al crear sigue siendo un error, y es la parte que importa de la
tabla.** Ahí "no está" no habla del evento: habla del **calendario**. Es un
`GOOGLE_CALENDAR_ID` equivocado, o un calendario que no está compartido con la
service account (D-06). Recrear en loop no lo arregla, y taparlo como aviso
esconde el único error que hay que mirar. Es el mismo criterio con el que el
límite de reintentos del rebuild distingue "falló" de "no está configurado"
(D-23).

**No cierra B-125.** La otra mitad del ítem es enterarse **sin editar nada**, y
eso pide leer la API de Calendar desde el panel o desde un script — que hoy no
tiene con qué autenticarse, porque la identidad es de la Function (D-06). Lo que
cambia es que el estado dejó de ser permanente: cualquier edición de la actividad
lo repara.

**No reescribe ningún evento ajeno:** repone el que faltaba y nada más. El
`actualizar` que disparó la reposición ya iba a ocurrir por el cambio que lo
originó.


## D-23 · El backoff del rebuild se rinde, y se rearma con el próximo cambio

**Decisión (B-13):** ante un `repository_dispatch` fallido, el schedule
reintenta con backoff exponencial (5, 10, 20, 40 min) hasta cinco veces, deja
`intentos`/`ultimoError`/`agotado` en `sistema/rebuild`, loguea `error` al
agotarse, y **no** vuelve a intentar hasta que haya un cambio nuevo.

**El problema que resuelve:** con el PAT vencido, reintentar cada 5 minutos son
~288 llamadas por día que fallan todas, y ningún registro de que el sitio está
viejo salvo un log perdido.

**La pregunta difícil era cómo se vuelve a la normalidad.** Dos caminos, y hacen
falta los dos:

1. **Un disparo exitoso** resetea el contador. Es el camino normal.
   **Actualización (B-85):** el disparo exitoso resetea el contador siempre,
   pero baja `pendiente` solo si la marca `actualizado` del documento sigue
   siendo la que el tick leyó. Si cambió, alguien marcó un rebuild nuevo durante
   los hasta 15 s del `fetch` y ese cambio no entró al build que arrancó: el
   flag queda arriba y el próximo tick dispara otro.
2. **Un cambio nuevo rearma los intentos** (`CAMPOS_REARME` en `marcarRebuild`).
   Sin esto, agotarse sería un estado terminal que hay que destrabar a mano
   editando Firestore.

Con eso el presupuesto de reintentos es **por cambio**, no global: aunque el
problema persista, cada edición gasta a lo sumo cinco llamadas, no infinitas. Y
cuando el problema se arregla, la siguiente edición publica sin intervención.

**Costo aceptado:** si el PAT vence y nadie mira, el sitio se queda viejo en
silencio después del `error` inicial. La alternativa (un mail por tick) es la
que genera el ruido que hace que nadie mire nada. El estado vive en
`sistema/rebuild`, que es un solo documento y contesta "¿está roto el rebuild?"
de un vistazo.

**Lo que no se hizo:** una alerta de verdad (log-based alert de GCP sobre el
mensaje `el rebuild agotó los reintentos`, o un mail). Es configuración de
consola, no código, y queda a criterio del dueño.

## D-20 · La lógica del evento se comparte por alias, no se duplica

**Contexto:** la vista previa del panel (B-12) tiene que mostrar la descripción
del evento tal como va a salir. Esa descripción la arma `construirDescripcion`
en `functions/calendario.js`, que corre en la Cloud Function.

**Decisión:** el panel **importa** esa función. `functions/calendario.js` se
expone al código de `src/` con el alias `@calendario`, declarado en los tres
lugares que resuelven módulos: `astro.config.mjs` (Vite), `tsconfig.json`
(TypeScript) y `vitest.config.ts` (los tests).

**Motivo:** si la vista previa armara su propio texto, las dos versiones se
separarían en el primer cambio y la vista previa mentiría. Una vista previa que
miente es peor que no tenerla, y acá el costo es concreto: la descripción
respeta las reglas de privacidad del §5.1, así que una copia desactualizada
podría mostrar de menos (genera desconfianza) o de más (hace creer que se
publica algo que no se publica). Con una sola fuente de verdad eso sale gratis.

**Por qué funciona:** `functions/calendario.js` es JS puro, sin dependencias de
Firebase ni de red. Está separado así desde el sync (D-07) justamente para poder
testearlo sin emuladores; reusarlo desde el panel es la misma propiedad.

**Alternativas descartadas:**

- *Mover el módulo a `src/lib/` e importarlo desde `functions/`.* La Function se
  despliega con su propio `package.json` y su propio directorio: `functions/` no
  puede importar hacia arriba sin un paso de copiado o build.
- *Un alias con comodín (`@funciones/*` → `functions/*`).* Invitaría a importar
  `functions/index.js` desde un componente cliente, y eso arrastra
  `firebase-admin` al bundle (trampa 4, §5.4). El alias apunta a un solo
  archivo, el que se sabe puro.

**Costo:** `functions/calendario.js` pasó a ser código compartido y entra al
bundle del panel (~6 KB). Cambiarlo ahora afecta dos consumidores, no uno: el
sync y la vista previa. Es la contrapartida buscada — que no se puedan separar.

`debeExistir` (§7.3) también se exportó, para que el aviso de "esto todavía no
está en el calendario" use el criterio del sync y no una copia.

## D-17 · La copia corre las fechas en semanas enteras

**Decisión** (B-11): al duplicar una actividad, la copia conserva la estructura
interna del ciclo intacta —los mismos huecos entre encuentros, las mismas
duraciones— y mueve el bloque completo en **semanas enteras** hacia adelante. El
piso es el más tardío entre hoy y el último encuentro del original.

**Alternativas descartadas:**

- **Las mismas fechas.** Un ciclo del año anterior con las fechas del año
  anterior no sirve, y publicar la copia sin mirar crearía eventos vencidos en el
  calendario.
- **Fechas vacías.** Obliga a cargar ocho fechas de cero, que es justo el trabajo
  que duplicar viene a evitar. Además el formulario abre con ocho errores de
  validación.
- **Correr un año exacto.** Mueve un martes a un miércoles. Los ciclos literarios
  son "los martes a las 19"; el día de semana es parte del dato.

**Por qué el piso es el último encuentro y no solo hoy:** duplicar un ciclo en
curso significa "la próxima edición", y esa arranca cuando la actual termina.
Con un solo criterio quedan bien los dos casos (ciclo viejo y ciclo en curso), y
el desplazamiento mínimo es de una semana: una copia sentada exactamente sobre
las fechas del original no le sirve a nadie.

**Se corre también `inscripcion.cierra`.** Si quedaba en el valor viejo, la
proyección pública calculaba `abierta: false` y la copia salía con la
inscripción cerrada.

**La suma es por componentes locales** (`setDate`), no `+ n * 86400000`: sumar
milisegundos corre el horario del encuentro si en el medio hay un cambio de
horario de verano. Argentina hoy no lo tiene, pero el navegador que carga puede
estar en otro huso.

**Lo que queda a cargo del usuario:** las excepciones del ciclo nuevo (un
feriado, una semana que se corre). Las fechas quedan editables una por una, igual
que las del generador de encuentros del §11.

---

## D-18 · La copia se marca en el título y en el slug

**Decisión** (B-11): la copia arranca como «Título del original (copia)» con
slug `slug-original-copia`, y `-copia-2`, `-copia-3`… si ese slug ya está tomado.
Ambos son propuestas editables.

**Motivo del sufijo en el título:** en el listado, dos filas con el mismo título
son indistinguibles, y la copia es un borrador que hay que revisar. Además el
slug se sigue derivando del título mientras la actividad no esté publicada, así
que en cuanto el usuario pone el título real ("Club 2027") el slug lo acompaña y
el `-copia` desaparece solo.

**El sufijo no se encadena:** duplicar una copia no da "Taller (copia) (copia)"
ni `taller-copia-copia`.

**Riesgo aceptado:** publicar sin revisar deja un "(copia)" a la vista y una URL
`…-copia` que después queda fija (trampa 10). Se mitiga con el aviso arriba del
formulario, que nombra los tres campos a revisar, y con que la copia sea siempre
borrador.

**La unicidad se propone en memoria, se verifica en Firestore.** El listado ya
tiene todos los slugs cargados, así que alcanza para proponer uno libre sin una
lectura extra; `slugDisponible` en el submit sigue siendo la guarda real.

---

## D-19 · Duplicar y borrar van en un menú de acciones

**Decisión** (B-11): cada fila del listado tiene "Editar" como botón y un menú
"⋯" con "Duplicar" y "Borrar".

**Motivo:** el listado es tarjeta en mobile y fila desde `sm`. Tres botones en
fila en 360px dan blancos de ~100px y se erra el toque; el mínimo del proyecto es
44px. De paso, "Borrar" deja de estar pegado a "Editar" y pasa a requerir un
toque deliberado.

**Costo:** un componente propio (`MenuAcciones`) con cierre por click afuera y
por `Escape`. El panel no tiene librería de UI y no se agregó ninguna.


---

## D-61 · La ayuda es una capa, no una pantalla del panel

**Decisión** (B-60): el botón "Ayuda" del encabezado abre una capa sobre lo que
esté en pantalla. No es una vista del router propio (`lista` / `nueva` /
`editar` / `duplicar`).

**Motivo:** el momento en que se consulta la ayuda es *mientras* se carga una
actividad. Una vista nueva desmonta `ActividadFormulario`, y con él los 30+
campos cargados a mano: la ayuda tendría el peor precio posible justo cuando más
se necesita. Con una capa, consultarla cuesta cero.

**Por qué va en el encabezado y no dentro de cada pantalla:** es el único lugar
que se ve en todas, y así el formulario no necesita saber que la ayuda existe
—cosa nada menor con varias manos tocando ese archivo al mismo tiempo—. El
contexto (listado o formulario) es lo único que se pasa, y solo decide qué
capítulo aparece desplegado.

**Alternativas descartadas:**

- *Un "?" por sección del formulario.* Es lo que mejor apunta, pero obliga a
  tocar las nueve secciones del formulario. Queda como [B-60](BACKLOG.md) con el
  mecanismo listo: cada capítulo ya declara a qué sección corresponde.
- *Un tour guiado al primer ingreso.* Se ignora, se saltea, y hay que
  mantenerlo alineado con el layout además de con la funcionalidad.
- *Un documento aparte (Drive, Notion).* Es lo que ya no funciona: nadie abre
  otra pestaña para cargar un taller, y un documento afuera del repo se
  desactualiza sin que nada lo note.

---

## D-62 · El contenido de la ayuda es data tipada y testeada

**Decisión:** el texto vive en `src/lib/ayuda.ts` como arrays de objetos
(`AVISOS`, `CAPITULOS`), y los componentes solo lo pintan.

**Motivo:** el riesgo real de una ayuda no es que quede fea, es que **mienta**.
Con el contenido como data se puede verificar:

- `tests/ayuda.test.ts` lee `ActividadFormulario.tsx` y falla si hay una sección
  del formulario sin capítulo. Es el mismo recurso poco ortodoxo de
  `tests/opciones-orden.test.ts` (leer el fuente), y por el mismo motivo: fija
  algo que de otro modo se pierde en silencio.
- Verifica que los seis avisos irreversibles sigan explicados, con un mínimo de
  largo para que no se puedan vaciar.
- Verifica el **tono**: el texto no puede contener `§`, "trampa", nombres de
  archivo, ni nombres de campo (`slug`, `urlPublica`, `searchText`). Sin eso, la
  jerga del resto de la documentación se filtra sola.

**Costo:** el texto entra al bundle del panel, pero no al chunk inicial: la guía
(`ayuda.ts`) y el texto de las novedades (`novedades.ts`) se cargan con
`CentroAyuda`, que es diferido. La estimación original («unos 19 KB entre la guía y
las novedades») quedó corta: al 2026-09-25 las novedades solas eran 69 KB (21 KB
gzip) y viajaban en el chunk inicial porque el contador las importaba. Desde B-1961
el contador cuenta sobre `novedadesIds.ts` (solo los ids). Queda aislado en
`/admin`, así que no afecta al sitio público ni al SEO (ver B-09).

---

## D-63 · Las novedades viven en el repo, no en Firestore

**Decisión:** `src/lib/novedades.ts` se despliega con el build. No hay una
colección de novedades editable desde el panel ni desde la consola.

**Motivo — el mantenimiento decide el diseño.** La pregunta no es dónde es más
flexible, es quién lo va a mantener al día dentro de dos meses:

| | En el repo | En Firestore |
|---|---|---|
| Cuándo se escribe | en el mismo commit que la funcionalidad | después del deploy, a mano |
| Quién revisa que esté | la review del cambio, y la regla de proceso | nadie |
| Qué hace falta construir | nada | reglas, tests de integración y una pantalla de edición |
| Si nadie lo escribe | se nota en el diff | no se nota nunca |

Y el argumento que cierra: **una novedad existe porque se publicó código**. No
hay caso en que haga falta anunciar algo sin haber desplegado nada, así que
"editable sin deploy" no compra nada real. La evidencia está en el propio
proyecto: [B-06](BACKLOG.md) pide desde el principio una pantalla para
administrar taxonomías y nunca se construyó. Una pantalla para editar novedades
habría corrido la misma suerte, y con ella la lista entera.

**Costo aceptado:** no se puede corregir una errata ni avisar de una caída sin
desplegar. Queda anotado como [B-62](BACKLOG.md); si algún día hace falta un
aviso urgente, es otra cosa y se resuelve aparte.

---

## D-64 · Lo no leído se marca con un id en el navegador, y el aviso es un número

**Decisión:** se guarda el id de la última novedad vista en el navegador de cada
persona; las posteriores son "sin leer" y el botón "Ayuda" muestra su cantidad.

**Por qué el id y no la fecha:** varias novedades comparten fecha (salen el
mismo día) y una fecha no distingue entre ellas. El orden del array es el orden
real, así que "hasta acá leí" es una posición, y la posición se nombra con un id
estable. De ahí la regla de no reusar ni renombrar ids.

**Los dos casos de borde, y hacia dónde se falla:**

- **Sin marca guardada** (primera vez, navegador nuevo, datos borrados) → todo
  cuenta como nuevo. Es deliberado: la primera vez, el número es la invitación a
  leer la lista completa.
- **Marca que ya no está en la lista** (alguien borró una entrada vieja) → no se
  avisa de nada. Se falla hacia el silencio: un aviso falso que aparece siempre
  se aprende a ignorar, y ahí el mecanismo entero deja de servir.

**Por qué no algo compartido entre dispositivos:** guardarlo en Firestore por
usuario haría que el teléfono y la computadora lleven la misma cuenta, a cambio
de una escritura, unas reglas y un documento por persona. Para "¿vi esta lista?"
no vale: leerla dos veces no molesta a nadie.

**Cómo se avisa, y cómo no:** un número al lado de la palabra "Ayuda". Sin
ventana que se abra sola, sin cartel que haya que cerrar, sin punto rojo
parpadeando. Quien está cargando una actividad a las once de la noche no quiere
enterarse de una mejora: quiere guardar. El número espera, y se apaga al abrir
la pestaña de novedades una vez. El único aviso que interrumpe en este panel
sigue siendo el de versión nueva (D-37), y ese interrumpe porque si no se pierde
trabajo.

---

## D-65 · Guía y novedades comparten un botón, con dos pestañas

**Decisión:** una sola entrada en el encabezado, con pestañas "Guía" y
"Novedades". Si hay novedades sin leer, abre en Novedades; si no, en la guía.

**Motivo:** el encabezado tiene que seguir entrando en 360px al lado de
"Volver", "Salir" y el mail de la cuenta. Dos botones más ahí es una fila que se
parte en tres líneas. Y las dos cosas se consultan en el mismo momento —"¿cómo
era esto?" y "¿qué cambió?"—, así que separarlas no ayuda a encontrarlas.

**Costo:** la pestaña que abre depende del estado de lectura, o sea que la misma
acción no siempre muestra lo mismo. Es lo que se quiere: si hay algo sin leer, es
la razón por la que la persona hizo clic.

## D-51 · El bundle del panel se corta en el login, no con `manualChunks`

**Decisión** (B-09): la carga inicial de `/admin` baja de ~750 kB a ~353 kB
(gzip 200 → 95) cortando el grafo de imports en dos lugares, sin tocar
`astro.config.mjs` ni agregar dependencias:

1. **`db()` se mudó a `src/lib/firestore-client.ts`.** `firebase-client.ts` es el
   módulo que carga la pantalla de login; mientras importaba `firebase/firestore`
   para `getFirestore` y `connectFirestoreEmulator`, el SDK entero entraba al
   chunk inicial. Ahora ese módulo es solo `firebase/app` + `firebase/auth`.
2. **`AdminApp` carga `ListaActividades` y `ActividadFormulario` con `import()`.**
   Mover `db()` sola no alcanzaba: `actividades.ts` y `opciones.ts` importan
   `firebase/firestore` de forma estática por su cuenta, así que Firestore sigue
   entrando a cualquier chunk que las alcance. Diferir las dos vistas que las
   usan es lo que efectivamente lo saca del arranque.

**Motivo del orden:** hacer solo (1) no cambia nada medible, y hacer solo (2)
deja Firestore en el chunk del login por culpa de `getFirestore`. Las dos juntas
son las que mueven el número, y son cuatro líneas de import más un módulo nuevo.

**Alternativa descartada: `build.rollupOptions.output.manualChunks`.** Parte los
archivos pero no cambia lo que el navegador necesita para el primer render: lo
que se importa de forma estática se baja igual. Además `astro.config.mjs` es el
archivo que sostiene la guarda de `firebase-admin` (§5.4) y el alias
`@calendario` (D-20); no vale meterle configuración de chunks para algo que se
resuelve en los imports.

**Alternativa descartada: `db()` async con `await import('firebase/firestore')`.**
Habría contagiado `await` a `refOpciones`, a `observarOpciones` —que devuelve la
función de desuscripción de forma sincrónica— y de ahí a `useOpciones` y a los
componentes. Mucho más código tocado para el mismo resultado.

**Costo:** la suma de todos los chunks sube ~2 kB (+0,3%) por partirlos, y
después del login hay un salto de red extra que se ve como un "Cargando…" de un
frame. A cambio, la pantalla de login —lo único que se ve con mala señal— pesa
la mitad.

**Trampa nueva:** el corte no está en la configuración, está en el grafo de
imports, así que un `import` estático de más lo deshace **con el build en verde**.
Dos reglas, con tests en `tests/bundle-panel.test.ts` que fallan si se rompen:
`db` se importa de `@/lib/firestore-client` y nunca de `firebase-client`, y
`AdminApp` no importa las dos vistas de forma estática.

**El `Suspense` va adentro del helper `diferido()`** y no en los puntos de uso
del JSX, así el cambio en `AdminApp.tsx` queda contenido en el bloque de
imports.


---

## D-56 · La analítica manda una proyección, no el objeto

**Decisión:** los eventos de analítica del panel pasan por una whitelist en las
dos direcciones: un nombre de evento no declarado no manda nada, y un parámetro
no declarado en ese evento se descarta. Cada parámetro tiene un sanitizador, y
**no existe un sanitizador de texto libre**: entero, booleano, enum cerrado,
ruta de campo del schema, o lista de esos.

**Motivo:** es el criterio del §5.2 y de `toPublic.ts` —se manda una proyección
deliberada, no el objeto— pero llevado un paso más allá, porque el destino es un
tercero. La diferencia práctica es de dónde viene la garantía: con filtros en
cada punto de medición, la privacidad depende de que quince llamadas se acuerden
de filtrar; con la whitelist, un `medir()` que pase el formulario entero produce
un payload vacío.

**Alternativa descartada:** sanitizar en cada `medir()`. Se descartó por lo de
arriba, y porque el mismo argumento del D-07 aplica: lo que se mantiene a mano
se desactualiza en silencio, y acá el silencio es una fuga.

**Costo:** medir un dato nuevo obliga a declararlo y a elegirle un vocabulario.
Es la intención.

---

## D-57 · El perfil es un identificador aleatorio, no el uid ni un hash del mail

**Decisión:** para distinguir a las personas que cargan, se usa un valor
aleatorio generado en el navegador y guardado en `localStorage`.

**Alternativas descartadas:**

- **El uid o el mail.** Son exactamente lo que el §5.1 mantiene fuera de toda
  salida.
- **Un hash del mail.** Parece la opción prudente y no lo es. Un hash no
  anonimiza: **renombra**. Lo que decide si se puede revertir no es cuántos
  admins hay, es que **el conjunto de entradas sea enumerable**, y acá lo es por
  construcción: son las cuentas con claim `admin`, una lista finita, conocida y
  que crece de a una. Revertirlo es hashear cada candidato y comparar —una tabla
  que se arma en un segundo— y sumar una cuenta no lo encarece. O sea que **no
  existe un número de admins a partir del cual hashear el mail pase a ser
  anonimizar**: sería el mail con otro nombre. Lo único que cambiaría el
  razonamiento es una sal secreta que no salga del servidor, y entonces el valor
  ya no lo deriva nadie del mail — es un identificador aleatorio con una clave
  más que administrar, que es exactamente lo que ya hay, sin la clave.
- **Solo el `client_id` de GA4.** Alcanzaría, pero es una cookie propia de GA y
  no se puede leer ni razonar sobre ella desde el código.

> **El número salió de la frase a propósito** (B-811, 2026-09-09). Este párrafo
> decía «el conjunto de admins es de dos personas conocidas, así que el hash se
> revierte probando dos entradas», y esa redacción tenía dos problemas: quedó
> falsa el día que entró la tercera cuenta —y estaba copiada palabra por palabra
> en `src/lib/analytics.ts` y parafraseada en `07-seguridad.md` y en D-138, o sea
> que envejeció en cuatro lugares a la vez— y, peor, **le sugería al lector un
> umbral que no existe**: «bueno, ahora somos cuarenta, quizás ya está bien».
> Escrito sobre la enumerabilidad, el argumento no tiene número que se pueda
> quedar viejo, y las copias dejan de ser deuda: solo caducan si cambia el
> razonamiento, que es mucho más raro que un alta de cuenta.

**Costo:** el identificador se pierde si se limpia el navegador, y una misma
persona en dos aparatos cuenta como dos. Aceptable: lo único que se necesita es
separar "una persona se trabó diez veces" de "diez personas se trabaron una
vez".

---

## D-58 · El SDK de analítica se carga diferido, y su ausencia no rompe nada

**Decisión:** `firebase/analytics` entra por un `import()` dinámico disparado con
`requestIdleCallback`, y todo `medir()` está envuelto en un `try/catch`.

**Motivo:** el bundle del panel ya pesa ~570 KB (B-09) y hay trabajo en curso
para bajarlo; sumarle el SDK al chunk inicial sería trabajar en contra. Medido:
el SDK queda en un chunk propio de 34.5 KB (7.3 KB gzip) que no lleva
`modulepreload` y solo se descarga cuando el navegador está libre.

Y un ad blocker que bloquee ese `import()` no puede tirar el formulario: los
eventos previos a la carga se encolan (máximo 30), y si el SDK nunca llega la
cola se descarta.

**Costo:** un evento disparado al cerrar la pestaña se pierde si el SDK todavía
no cargó ([B-57](BACKLOG.md)). El camino que importa —"Cancelar" / "Volver"— no
sale de la página, así que se mide igual.

---

## D-59 · Ocho eventos con nombres estables, y uno por campo inválido

**Decisión:** la taxonomía tiene ocho eventos
([`09-analitica.md`](09-analitica.md)), no uno por interacción. Las funciones del
panel van todas en `funcion_usada` con un enum cerrado.

**Motivo:** cincuenta eventos sueltos no se analizan; diez bien elegidos sí. Un
test fija el tope en diez, para que el número once sea una decisión y no un
descuido, y otro verifica que la lista de nombres implementados sea exactamente
la documentada — si se agrega uno sin documentarlo, falla.

**La excepción es `campo_invalido`**, que se dispara una vez **por campo** además
del `validacion_fallida` que resume el intento. Es redundante a propósito: GA4 no
sabe desarmar una lista concatenada, y sin un evento por campo no se puede
rankear qué campo traba a la gente, que es la pregunta que motivó todo esto.

---

## D-60 · El vocabulario de campos se deriva del schema, no se mantiene a mano

**Decisión:** las rutas de campo válidas para `campo_invalido` se derivan
recorriendo `actividadFormSchema` al cargar el módulo, colapsando los índices de
array a `N` (`sesiones.3.fin` → `sesiones.N.fin`).

**Motivo:** es el mismo argumento del D-07. Una lista escrita al lado del schema
se desactualiza, y acá desactualizarse significa que un campo nuevo que falla
validación se reporta como `otro` justo cuando alguien está buscando por qué la
gente se traba en él. En silencio, otra vez.

**Costo:** el recorrido usa las estructuras internas de zod (`_def.typeName`,
`shape`, `innerType`). Es la parte más frágil de la instrumentación, y por eso
hay un test que verifica que el vocabulario derivado contenga rutas concretas y
que tenga un tamaño plausible: si una actualización de zod rompe el recorrido, el
test falla en vez de dejar todo en `otro`.

**Enmienda (B-09):** el recorrido dejó de correr en el navegador. Importar
`@/lib/schema` desde el módulo de analítica arrastraba zod al chunk inicial del
panel —68 kB que el corte de B-09 había sacado—, así que hoy `CAMPOS_VALIDABLES`
es una constante y **el recorrido vive en `tests/analytics-campos.test.ts`**, que
lo deriva del schema y falla diciendo qué sobra y qué falta. La decisión de fondo
no cambió: la lista no se mantiene a mano, se verifica contra el schema. Lo que
cambió es dónde corre la verificación. Es el patrón que D-98 generaliza.


---

## D-70 · Dos lentes sobre lo mismo: el listado enumera actividades, el calendario enumera encuentros

**Contexto:** el pedido fue "una vista calendario donde lo importante es el
estado de la publicación". El listado muestra **una tarjeta por actividad** — el
§2.2 es explícito: un club de ocho encuentros es una actividad, no ocho. Un
calendario muestra **días**, así que ese mismo club aparece ocho veces. Las dos
formas son correctas y hay que decidir cómo se relacionan.

**Decisión:** son **dos lentes sobre los mismos documentos**, con ejes distintos
y un solo lugar donde se edita.

| | Listado | Calendario |
|---|---|---|
| Qué enumera | actividades | encuentros |
| Para qué | encontrar y editar | ver qué está publicado y cuándo |
| Unidad de la fila | la actividad | la sesión |
| Qué abre al tocar | la actividad | **la actividad** |

Tres reglas sostienen que no se lea como duplicación:

1. **Cada encuentro dice qué lugar ocupa en su actividad** ("Encuentro 3 de 8").
   Sin eso, ocho renglones con el mismo título se leen como ocho actividades.
2. **El resumen del mes cuenta las dos cosas**: "12 encuentros de 3 actividades".
3. **La unidad de edición no cambia:** tocar un encuentro abre la actividad
   completa. No hay ninguna escritura desde el calendario — sigue siendo una sola
   escritura por actividad, como pide el §2.2.

**Alternativas descartadas:**

- *Que el calendario muestre una entrada por actividad, en su primera fecha.* Es
  el listado con otra forma: no responde "qué hay el jueves", que es la única
  razón de mirar un calendario.
- *Colapsar el ciclo en su rango ("del 3/9 al 22/10") ocupando una barra.* Pierde
  exactamente el dato que el estado de publicación necesita: cada encuentro tiene
  su propio evento y puede estar publicado o no **por separado** (uno cancelado,
  uno cuyo evento falló). Una barra no puede tener siete estados.
- *Convertir las sesiones en documentos propios para que el calendario los
  consulte.* Es revisitar el §2.2, que es una decisión cerrada.

---

## D-71 · El estado de publicación se deriva, y `debeExistir` no se reimplementa

**Contexto:** "estado de la publicación" no es el campo `estado`. La pregunta que
se contesta mirando un calendario es *¿esto ya lo ve la gente?*, y eso depende de
tres datos a la vez: `actividad.estado`, `sesion.cancelada` y si la sesión tiene
`calendarEventId` — o sea si el evento **existe** en el calendario público.

**Decisión:** `estadoPublicacion` (en `src/lib/calendarioPanel.ts`) cruza
`debeExistir(actividad, sesion)` —**importada de `@calendario`**, la misma
función que usa el sync para decidir— con la existencia de `calendarEventId`:

| debería existir | existe | estado |
|---|---|---|
| sí | sí | `en-calendario` |
| sí | **no** | `falta-en-calendario` |
| no | **sí** | `sobra-en-calendario` |
| no | no | el motivo: `encuentro-cancelado`, `borrador`, `pendiente` o `cancelado` |

**Motivo de no copiar la regla:** es el mismo de D-20. Si el panel reimplementara
el §7.3, el día que cambie la condición del sync el panel mostraría un estado y
el calendario público tendría otro — y esta vista existe precisamente para
detectar esa clase de divergencia. Reimplementarla sería construir el detector
con el mismo defecto que busca.

**Lo que aparece gracias al cruce, y hoy no muestra ninguna pantalla:**

- `falta-en-calendario` — la actividad dice "publicado", el encuentro no está
  cancelado, y en el calendario no hay nada: la Function no corrió o falló. Antes
  de esto nadie se enteraba nunca; el panel no tenía forma de saberlo y el
  calendario tampoco grita.
- `sobra-en-calendario` — el espejo: pasó a borrador o se canceló, y el evento
  sigue ahí. La gente puede seguir viendo algo que ya no debería estar.

`calendarEventId` es fiable en las dos direcciones porque `syncCalendar` lo
escribe al crear el evento y lo vuelve a `null` al borrarlo, incluso cuando
Calendar responde que el evento ya no existía.

**Límite conocido:** el id dice qué cree Firestore, no qué tiene Google. Un
evento borrado a mano en Calendar (§2.1: el calendario es un espejo) sigue
figurando como `en-calendario` hasta la próxima edición. Verificar contra la API
sería una lectura de red por sesión en una pantalla de solo lectura, y contradice
que Firestore es la única fuente de verdad. Anotado en **B-125**.

> **Dos correcciones, del 2026-09-02.**
>
> La primera es de referencia: acá decía "anotado en B-127", que es otro ítem
> (las cinco suscripciones de `useLabelsTaxonomia`). El ítem de este límite
> siempre fue **B-125**.
>
> La segunda es del límite en sí, y es la que importa: **"hasta la próxima
> edición" era falso cuando se escribió.** El párrafo prometía que el estado se
> curaba solo al editar la actividad, y no se curaba: el `catch` de
> `syncCalendar` no limpiaba el id de un `actualizar` que fallaba, así que cada
> edición volvía a emitir la misma operación contra un evento inexistente y el
> encuentro quedaba fuera del calendario público **para siempre** (ver D-191).
> Desde ese arreglo la frase es cierta —el evento se recrea en la próxima
> escritura— así que el límite quedó reducido a lo que dice el título: el panel
> muestra lo que cree Firestore, y **sin editar nada** nadie se entera.
>
> Vale como patrón, porque es peor que un drift común: la doc no describía el
> comportamiento con optimismo, describía un comportamiento que **no existía**, y
> era justo la mitad tranquilizadora de un límite conocido. Un límite que se
> escribe junto con su consuelo es un lugar donde conviene verificar el consuelo.

**Segundo límite, deliberado:** `sobra-en-calendario` es transitorio durante los
segundos que tarda el sync después de guardar. El aviso lo dice en lugar de
esconderlo: preferimos un falso positivo que se va solo antes que ocultar el caso
real, que es el que nadie ve.

---

## D-72 · En el teléfono no hay grilla de mes

**Contexto:** una grilla de 7 columnas en 360px da celdas de ~45px. No entra la
hora, mucho menos el título, y los blancos táctiles quedan en la mitad de los
44px del proyecto.

**Decisión:** la grilla de mes se renderiza **solo desde `sm`**
(`hidden sm:block`), y abajo de ese ancho se ve siempre la **agenda**: los días
que tienen algo, uno abajo del otro, con el encabezado del día y una fila por
encuentro de 44px de alto. Los días vacíos no se dibujan.

Desde `sm` aparece el conmutador "Mes / Agenda" y la grilla es el default.

**Por qué el corte es por CSS y no por una medición en JavaScript:** así no hay
un estado que pueda quedar en "mes" en una pantalla donde el mes no se lee — por
ejemplo al girar el teléfono o angostar la ventana. Si el modo es "mes", abajo de
`sm` la agenda sigue estando y la grilla simplemente no se muestra.

**Lo que se pierde:** en el teléfono no se ve la forma del mes (qué semanas están
cargadas y cuáles vacías). Es aceptable: en un teléfono lo que se consulta es
"qué se viene", y para eso la agenda es mejor que la grilla incluso donde la
grilla cabría.

---

## D-73 · El listado ordena por lo que se viene, no por lo que se tocó

**Contexto (B-96):** el listado ordenaba por `updatedAt desc`, así que arriba
estaba lo último editado. Con dos personas cargando, un borrador cuyo primer
encuentro es en cuatro días quedaba al fondo — y pasada la fecha no tiene
arreglo.

**Decisión:** el orden por defecto es **próximo encuentro ascendente**. Lo que no
tiene nada por venir va al final, ordenado por última modificación. "Última
modificación" sigue disponible como opción explícita, junto con "título A-Z".

**Por qué la cola va por última modificación y no por su fecha vieja:** si las
pasadas se intercalaran cronológicamente, el fondo del listado sería un archivo
histórico y lo recién tocado —que es lo que alguien está editando ahora— quedaría
perdido en el medio.

**Los cancelados no cuentan como próximos:** un encuentro cancelado no va a
pasar, y si contara, un ciclo cancelado a mitad de camino aparecería arriba como
lo más urgente.

Cierra B-96 por otro camino que el que proponía el backlog (un bloque "esta
semana" arriba del listado): el orden resuelve el problema sin agregar una
sección que hay que mantener, y la vista calendario cubre el panorama. Lo que el
bloque hacía y esto no: avisar de las inscripciones que cierran en los próximos
días — queda anotado en B-128.

---

## D-74 · Cinco filtros, y cuatro descartados con su motivo

> ⚠️ **Tres de los cuatro descartes cayeron — ver D-152 y D-480.** El de `arancel`
> se revirtió el 2026-09-01 (D-152); los de `tags` y `destacado`, el 2026-09-07
> (D-480). Sigue en pie **solo el de quién la cargó**, que es un uid. Hoy el
> listado tiene **siete desplegables más el eje de etiquetas**, no seis ni cinco.
>
> El argumento de abajo no se borra ni se corrige, y los dos motivos son
> distintos: para `arancel` **sigue siendo cierto** para la pregunta que contestaba
> («nadie *busca* el taller arancelado») y lo que cambió es que se pide contestar
> otra; para `tags` y `destacado` lo que cambió es que **el motivo del descarte
> caducó** —la lista sin curar ya está curada, y el booleano que no consumía nadie
> lo consume el sitio—. D-152 y D-480 dicen, cada una, cuál es su caso.

**Decisión:** el listado filtra por **estado, tipo, modalidad, barrio y fechas**
("con algo por venir" / "sin fechas por venir"), y todo se cruza con el buscador
de texto que ya existía. Los desplegables ofrecen **solo los valores que alguna
actividad usa**, y muestran la **etiqueta** de la taxonomía, nunca el valor
guardado (§4.1): un filtro que dice `villa-crespo` está roto a la vista.

Todo corre en memoria sobre lo que `listarActividades()` ya trajo: cero lecturas
nuevas, cero índices compuestos. Es el §2.5 aplicado al panel.

**Qué se descartó y por qué:**

| Filtro | Por qué no |
|---|---|
| `arancel` | Es un atributo de publicación, no una forma de recordar una actividad: nadie busca "el taller arancelado". Y su riesgo real —publicar un taller pago como gratuito (D-16)— se previene en el formulario, que es donde se carga, no en el listado |
| `tags` | Es multivaluado, así que necesita un control de selección múltiple, y hoy nadie cura esa lista: sin normalización de etiquetas ni UI de administración (B-05, B-06) el desplegable sería un catálogo de variantes de lo mismo. Cuando exista B-06, se reconsidera |
| `destacado` | Un booleano que hoy no consume nadie: el sitio público todavía no existe (B-01). Filtrar por él contesta una pregunta que nadie tiene |
| quién la cargó | El dato es un identificador de usuario y no un nombre: haría falta un mapa de personas que no existe, y el §5.1 mantiene esos identificadores fuera de todo lo que se muestre. Vale con dos cuentas y con las cuatro que hay desde el 2026-09-08 — D-610 |
| estado de publicación (el del calendario) | Existe, pero **en la vista calendario**. Ponerlo también acá sería derivar lo mismo en dos pantallas con dos criterios que se pueden separar, que es justo lo que D-71 evita |

**Los filtros arrancan colapsados detrás de un botón con el número de filtros
puestos.** En 360px cinco desplegables abiertos empujan el listado abajo del
pliegue; y el número es lo que impide que un filtro olvidado se lea como un
listado vacío.

---

## D-88 · Un formato o un valor se escribe una sola vez: el otro lado lo importa, y si no puede, queda atado por un test

> **Esta entrada se escribió el 2026-09-24 (B-1330), una semana después de que el
> número empezara a citarse.** Nació en el commit `5888106 fix(D-88)` del
> 2026-09-17 (B-1110), que la nombró sin escribirla, y para cuando se escribió ya
> la citaban veintiún archivos, la mayoría de código. Lo de abajo está
> **reconstruido de ese commit y de esas citas**, y no agrega criterio que no
> estuviera escrito en alguna de ellas. El número coincide con el de **B-88**, el
> bug de la versión de build que los auditores registran como el primer caso de
> la clase, y cuya decisión es **D-98**: D-98 dice qué guardia elegir para una
> lista duplicada; esta dice que la copia es el bug, sea del formato o del valor
> que sea.

**Contexto (B-1110):** `scripts/archivar-backlog.mjs` tenía su propia copia de
`ENCABEZADO` y de `SECCION`, idéntica por casualidad a la de
`scripts/tablero/parseo.mjs`, que no los exportaba. Hoy coincidían y nada rompía;
el día que el parser reconociera un prefijo de id nuevo, el archivador dejaba de
ver esos ítems y **no los archivaba nunca más, con la suite en verde**.

**La clase:** un formato cuyo consumidor deriva por separado — o, como lo dicen
otras citas, **dos lados derivando el mismo valor, uno de los dos
desactualizado**. El modo de fallar es el peor que hay porque es silencioso: la
copia que se olvida de actualizar es la que falla el día que hace falta, y nada se
pone rojo.

**Decisión:**

1. **La definición vive en un solo lugar y se exporta; el otro lado la importa**,
   aunque la copia sea idéntica hoy: idéntica por casualidad es exactamente el
   caso de B-1110. Cuando el consumidor necesita una forma distinta —por ejemplo,
   grupos de captura propios, que `ID` no tiene—, se exportan **los átomos**
   (`DIGITOS`, `SUFIJO`) para que componga su matcher sin volver a escribir el
   formato (B-1113).
2. **Si importar no se puede, los dos lados se atan con un test que los hace
   hablar**, no se dejan sueltos. Es el caso del `sed` de
   `commit-base-deploy.sh`, que es bash y no puede importar `shaDeVersion`
   (B-1121): unificarlo era tocar el camino del deploy para arreglar un reporte,
   así que en vez de unificarlos se los ata — para toda versión que el build
   puede estampar, los dos tienen que contestar lo mismo. Cómo verificar que esa
   red de verdad ata los dos lados es **D-775**; cómo elegir la guardia de una
   lista duplicada es **D-98**.
3. **Las redes son dos, porque una sola no alcanza** (del commit de origen):
   - **de texto**, que prohíbe que otro archivo vuelva a escribir la definición y
     frena la copia **antes** de que diverja;
   - **de comportamiento**, que arma el caso a partir de la definición —los
     prefijos del test salen de `ID`—, así que agregarle algo a la fuente exige
     que el consumidor lo reconozca, aunque alguien igual haya escrito la copia.
4. **La firma de la red de texto persigue la forma de la copia, no el literal**
   (B-1113). Por eso descarta comentarios antes de mirar —una cita en prosa no es
   una copia—, y por eso no se construye una lista de excepciones escrita a mano.

**Probado con la mutación** (en `5888106`): con la copia de vuelta en el
archivador caen las dos redes de texto; con la copia **y** un prefijo `INC-`
nuevo en `parseo.mjs`, la de comportamiento dice
`expected ['B-700','DEC-701'] to deeply equal ['B-700','DEC-701','INC-702']`,
que es exactamente el ítem que no se archivaría nunca.

**Dónde se aplicó**, según las citas. La tabla no es la fuente de verdad de
nada: es para quien llega desde una de ellas.

| Qué se escribe una sola vez | Dónde vive | Ítem |
|---|---|---|
| el formato del backlog (id, encabezado, sección) | `scripts/tablero/parseo.mjs` | B-1110, B-1113 |
| el formato de la versión y su parser inverso | `scripts/version.mjs` (`componerVersion`, `shaDeVersion`); el `sed` del deploy queda atado por test | B-1121 |
| el `projectId` del emulador, sin el proyecto real como fallback | `PROJECT_ID_EMULADOR`, importado desde `tests/emulador.ts` | B-1111 |
| los sufijos de archivo de test | el `include` de `vitest.config.ts` | B-1131 |
| las extensiones que barren los chequeos de citas | `scripts/items-referenciados.mjs`, reexportadas | B-1147 |
| «capturo el error y miro el `code`» de los tests de reglas | `tests/fixtures/rechazos-del-emulador.ts` | B-1130 |
| el parser del string de `datetime-local` | `src/lib/formatoDeHora.ts` | B-889 |
| el envío del mail de aviso, en vez de dos bloques de `curl` en el YAML | `scripts/mail-de-aviso.sh` | B-1140 |
| el ancla de resultados de la home, y el alto del encabezado pegado | `ANCLA_RESULTADOS` y el token `--spacing-encabezado` | B-1136, B-1232 |
| el estilo de una pestaña del encabezado | `clasePestania` | — |

---

## D-98 · Toda lista duplicada lleva guardia, y la guardia más barata que alcance

**Contexto:** la analítica tenía cuatro vocabularios que se mantenían por
separado de su fuente. Tres eran copias literales de enums del modelo
(`ESTADOS`, `MODALIDADES`, `CAMPOS_TAXONOMIA` — B-75) y el cuarto era el formato
de la versión, que `scripts/version.mjs` **produce** y `analytics-eventos.ts`
**consume** (B-88). Los cuatro se habían separado o iban a separarse, y el modo
de falla es siempre el mismo: el valor nuevo viaja como `'otro'` **en silencio**,
justo cuando alguien está mirando los datos para entender algo.

**Decisión:** ninguna lista duplicada queda sin guardia, y la guardia se elige
por lo que el bundle permite:

| Caso | Guardia | Por qué esa |
|---|---|---|
| `ESTADOS`, `MODALIDADES`, `CAMPOS_TAXONOMIA` | **importar** el enum del modelo | `@/types/actividad` tiene fan-out 0: cuesta 203 bytes en la carga inicial de `/admin` (+0,05 %) y el chunk de zod no se movió. Si se puede importar, se importa |
| El formato de `version` | **un test que ata productor y consumidor** | No se puede importar: el productor usa `node:child_process` y el consumidor viaja al navegador. Es el caso del D-60 con zod |
| Las rutas de campo (`CAMPOS_VALIDABLES`) | test que las deriva del schema (D-60) | Idem: importar `@/lib/schema` metía 68 kB de zod en el chunk inicial |

**El import se prefiere al test** porque no hay nada que mantener: la guardia es
la identidad. El test de B-75 no compara valores, compara referencias (`toBe`):
si alguien vuelve a escribir la lista al lado del import, falla aunque los
valores coincidan ese día.

**Cómo se ata un formato que no se puede importar** (B-88, y el patrón para el
próximo):

1. El productor tiene **un solo lugar** donde se arma la cadena
   (`componerVersion`, puro) y declara al lado el **dominio completo de entradas**
   que un build puede tener (`ENTRADAS_DE_BUILD`: hay commit o no, el árbol está
   limpio o no).
2. `versionesPosibles()` recorre ese dominio y devuelve todo lo que el build
   puede llegar a estampar. No es una lista de ejemplos escrita a mano: sale de
   ejecutar el productor.
3. El test mete cada salida en el sanitizador **real** del consumidor y exige que
   viaje entera, y además hace lo mismo con la versión que estampa el árbol de
   trabajo de quien corre los tests (git de verdad: en CI limpio, en la máquina
   de quien trabaja casi siempre sucio, y las dos ramas tienen que pasar).

Una forma nueva inventada del lado del build rompe ese test en vez de mandar
`'otro'` a GA4.

**Alternativa descartada: arreglar el regex y listo.** Era una línea y dejaba el
mismo problema para el próximo formato que alguien invente — que es exactamente
cómo apareció este.

**Alternativa descartada: mover el formato a un módulo compartido.** Tendría que
ser importable desde un `.mjs` de build y desde el bundle del navegador a la vez.
Se puede, pero el módulo compartido más chico posible es una constante de una
línea, y para sostenerla habría que meter un archivo nuevo en `src/lib/` que el
script de build importe cruzando la frontera TS/Node. El test cuesta menos y
cubre más (verifica el productor **ejecutándolo**, no leyéndolo).

**Costo asumido:** el formato aceptado se amplió a `[-+][0-9A-Za-z][0-9A-Za-z.-]`
hasta 40 caracteres, para que entren `+5e2cb50-sucio.20260821-2124` y
`+sin-git.20260821-2124`. Sigue siendo cerrado: sin espacios, sin acentos, sin
`@ : / ?`, así que un título, un mail, un handle o un link no pueden pasar. Nueve
entradas rechazadas quedaron fijadas en un test, y los 11 tests de privacidad
siguen en verde sin tocarse.

---

## D-106 · Un chequeo estructural pregunta por el grafo, no por un archivo

**Decisión (B-117, B-50, trampa 4):** los tests que cuidan el corte del bundle y
la separación cliente/servidor recorren el **cierre transitivo de imports** desde
la entrada de la island, y afirman propiedades sobre lo alcanzable. No comparan
listas de nombres de archivos.

**El motivo, que es un patrón y no una preferencia.** La regla del §5.4 no es
"`AdminApp` no importa `firebase-admin`": es "**no se llega** a `firebase-admin`
desde el cliente". La del corte del bundle no es "estos dos componentes se cargan
con `import()`": es "lo que se difiere **no es alcanzable** de forma estática".
Las dos son preguntas sobre el grafo, y una lista de nombres las responde solo
para el repo del día que se escribió: `bundle-panel.test.ts` nombraba dos
componentes diferidos cuando ya había cuatro, y el modo de falla más probable
—un import nuevo tres saltos más abajo que arrastra el SDK por la cadena— no
tenía forma de aparecer en ninguna lista.

**La contracara, que es obligatoria:** un recorrido de grafo puede fallar
devolviendo poco, y entonces "no se alcanza X" pasa en verde porque no se alcanza
nada. Por eso cada chequeo de este tipo lleva su **control positivo**: se afirma
que siguiendo los `import()` el SDK **sí** aparece, que el grafo inicial tiene un
mínimo de archivos y que incluye `react`. Sin el control, la propiedad no se
puede creer.

Vale para lo que venga: la pregunta "¿esto llega hasta acá?" se contesta
recorriendo, y se acompaña de la pregunta "¿el recorrido sabría encontrarlo?".

## D-107 · El mapa de trampas se verifica contra el repo, no se lee

**Decisión (B-119):** `docs/15-mapa-de-trampas.md` es el mapa trampa → test →
archivo, y `tests/mapa-de-trampas.test.ts` lo contrasta con el repo en cada
corrida. La lista de trampas se **lee** del §13 del `CLAUDE.md` y la lista de
trampas descubiertas se **calcula** de los tests; el documento solo declara, y el
test compara las dos direcciones.

**Por qué no alcanzaba con escribir el documento.** El ítem pedía reemplazar un
`grep` frágil del `auditor-trampas` por algo determinístico. Un documento a mano
es determinístico y **peor**: el `grep` al menos mira el repo de hoy, y una tabla
sin verificar envejece en silencio justo en la dirección que importa (dice que
algo está cubierto cuando ya no lo está). Verificándolo, la tabla no puede
mentir en ninguno de los dos sentidos.

**Lo que esto convierte en regla:** el test que cubre una trampa la **nombra**
(`trampa N`) en su `describe` o en su cabecera. Era una costumbre que hacía
posible el `grep`; ahora es obligatoria y hay un test que la exige.

**Lo que el mapa no dice, y está anotado en el propio documento:** si la red es
*completa*. Verifica que exista un test que nombre la trampa, no que ese test
agote el modo de falla. La cobertura parcial se anota a mano en la sección
correspondiente.

## D-108 · Un detector estático sigue la llamada, y se testea con cuerpos sintéticos

**Decisión (B-171):** los chequeos que buscan un patrón en el código de las
Functions (efecto duplicable, guarda de reentrega) operan sobre la **traza** del
trigger —expandiendo las llamadas a funciones declaradas en `functions/**`, del
mismo archivo o importadas— y no sobre el texto del cuerpo del trigger.

**El motivo:** el refactor de B-77 movió a helpers exactamente las dos cosas que
el detector buscaba, y el detector se apagó. No fue mala suerte: **`Extract
Function` es el refactor más común que existe**, y cualquier chequeo que mire una
sola hoja del árbol va a quedar ciego la primera vez que alguien lo aplique. La
pregunta "¿este trigger produce un efecto duplicable?" no es sobre su texto, es
sobre lo que ejecuta.

**Y qué es un efecto duplicable, afinado en el camino.** Crear algo cuya
identidad elige el receptor (`fetch(`, `.insert(`, `.add(`, `.create(`) o
escribir en una **dirección calculada** (`.doc(<expresión>).set(`) puede
duplicar. Direccionar una identidad que ya existe (`.update(`, `.delete(`,
`.patch(`) o escribir siempre en la misma dirección (`.doc('literal').set(`, o
sea `marcarRebuild`) no puede: re-ejecutarlo no produce un segundo nada. Sin esa
distinción el detector pedía guardas de reentrega donde no hacían falta.

**La parte que faltaba la primera vez:** el detector **se testea**. Nueve tests
con cuerpos inventados y un resolver falso —incluida la regresión exacta de
B-171, un efecto que solo vive en un helper— más los controles positivos y
negativos sobre el repo real (hay al menos dos triggers con efecto duplicable,
y hay al menos uno **sin**). El detector es lo que decide si el chequeo mira algo
o da un verde vacío; hasta ahora nadie lo verificaba, y el síntoma fue un test
que hubo que apagar.

**El corolario que más duele:** un detector ciego no solo pierde regresiones.
También **miente sobre lo que sigue roto** — el `it.fails` de B-82 siguió
fallando meses después de que el bug estaba arreglado, y nadie lo notó porque un
`it.fails` que falla se ve exactamente como debe verse.

## D-99 · La proyección de analítica no se muda al lado diferido

**Decisión** (B-59, descartado): `construirEvento` y los vocabularios se quedan
en el chunk inicial del panel. No se mueven al lado diferido con `medir()`
encolando valores crudos.

**Lo medido** (2026-08-24, cierre estático de imports de `/admin`, comparando el
build real contra el mismo build con la instrumentación en no-ops):

| | raw | gzip |
|---|---|---|
| Carga inicial de `/admin` hoy | 386.303 B | 107.590 B |
| Sin ninguna instrumentación | 377.245 B | 104.464 B |
| Toda la instrumentación | 9.058 B | 3.126 B (2,9 %) |
| **Solo la taxonomía + la proyección** | **6.522 B** | **2.188 B (2,0 %)** |

Esa última fila es el techo de lo que B-59 podía ganar: **2,14 kB gzip**, el
2,0 % de la carga inicial comprimida y el 1,7 % de la cruda. El chunk del SDK
(34,5 kB / 7,3 kB gzip) ya está diferido y sin `modulepreload` (D-58), que era el
bulto de verdad.

**Motivo para no hacerlo:** hoy la proyección es **un único portón sincrónico**.
`medir()` proyecta antes de encolar, así que lo que espera en la cola —hasta 30
eventos, si el SDK todavía no cargó o nunca carga— son payloads ya sanitizados.
Con la proyección del otro lado, la cola guardaría **los valores crudos**: el
contenido del formulario viviría en memoria esperando a un SDK que un ad blocker
puede impedir que llegue, y la propiedad que hace valer a los 11 tests de
`analytics-privacidad.test.ts` —"un `medir()` mal escrito produce un payload
vacío, no una fuga"— pasaría a depender de dos pasos en vez de uno.

2,14 kB gzip no paga eso. Si algún día el bundle necesita esos kilobytes, hay
34,5 kB de SDK y 186 kB de runtime de React antes en la fila.

## D-90 · El id del evento de Calendar lo elige el cliente, derivado del id de sesión

**Decisión (B-82):** al crear un evento, `syncCalendar` manda el `id` en el
`requestBody` — `ses_<uuid>` sin el `_` ni los guiones, que es lo que
`idDeEvento` deriva del id de sesión. Un `insert` repetido devuelve **409** y se
resuelve con un `update` sobre ese mismo evento.

**El problema:** la entrega de eventos de Firestore es *al menos una vez*, y la
Function decide con el payload del evento (`before`/`after`), no con el estado
del documento. Una reentrega de la escritura que publicó una actividad trae el
mismo `before` y el mismo `after`, así que `planificar` vuelve a decir `crear`:
dos eventos para el mismo encuentro en el calendario **público**, y el primero
huérfano. La guarda anti-loop del §7.1 (D-07) no cubre esto: corta la
*recursión* —la segunda escritura produce el mismo payload— no la *reentrega*.

**Por qué esta salida y no un marcador en el documento.** La alternativa era
llevar en Firestore los `event.id` ya aplicados, como hace `guardarVersion` con
`idDeVersion(event.time, event.id)` (D-43). Funciona, pero deja la idempotencia
del lado equivocado: la Function tendría que **acordarse** de lo que hizo, con
un registro que hay que escribir, leer y podar, y que puede desincronizarse del
calendario real. Con el id derivado, la unicidad la garantiza el sistema donde
está el daño. No hay estado nuevo que mantener y la propiedad no se puede
romper por olvido, igual que en D-07.

**Lo que hubo que verificar, y no asumir:** Calendar acepta un id elegido por el
cliente solo en **base32hex** (`0-9a-v`, RFC 2938 §3.1.2) y de 5 a 1024
caracteres. `ses_` + un uuid sin guiones son 35 caracteres de `0-9a-f`, que es
un subconjunto. `tests/sincronizacion.test.ts` lo comprueba contra ids generados
por el mismo código del panel (`nuevaSesionId`), no contra un literal.

Y sacar los guiones es **inyectivo** porque están en posiciones fijas: dos
sesiones nunca comparten el id del evento. Si colisionaran, el 409 haría que dos
encuentros terminaran apuntando al mismo evento.

**Compatible hacia atrás:** los eventos que ya existen conservan el id que les
dio Google. El diff los sigue encontrando por el `calendarEventId` guardado;
esto solo decide el id de los que se crean de ahora en adelante.

**Efecto lateral bueno:** una sesión que pasó a borrador (se borró su evento) y
volvió a publicarse antes se recreaba con un id nuevo; ahora el `insert` da 409
—Calendar reserva el id de un evento borrado— y el `update` con
`status: 'confirmed'` **restaura el evento original**, con los recordatorios y
las suscripciones de la gente. Sin el 409 manejado, ese encuentro no habría
podido volver nunca al calendario.

**Costo aceptado:** si el id de sesión no tiene la forma documentada —el
respaldo de `nuevaSesionId` sin `crypto.randomUUID` usa base36, que tiene letras
fuera del alfabeto— `idDeEvento` devuelve `null`, el `insert` va sin id y lo
elige Google. Se pierde la idempotencia de esa sesión, nunca la sincronización.

---

## D-91 · El `calendarEventId` se repone en toda operación, y solo si cambió

**Decisión (B-80):** el write-back de `syncCalendar` escribe el id del evento
para **las tres** operaciones del plan —`crear`, `actualizar` y `borrar`— y no
solo para la primera y la última. `reponerIds` devuelve `null` si el documento
ya tiene los ids que corresponden, y en ese caso no se escribe nada.

**El problema:** el panel es dueño de un campo que escribe la Function.
`formADocumento` emite `calendarEventId` en cada guardado, y el listado se
refresca al guardar (`setVersion(v + 1)`), o sea **antes** de que llegue el
write-back. Guardar desde ese snapshot pisa el id con `null`. Ese guardado
todavía actualiza el evento correcto —`planificar` lo saca del `before`— así que
no se nota; la edición siguiente ya no tiene de dónde sacarlo y emite `crear`.

**Por qué del lado de la Function.** El backlog listaba tres salidas y la más
prolija era del lado del panel (que `actualizarActividad` relea y fusione los
ids antes de escribir, y el panel deje de ser dueño del campo). Se eligió la de
la Function porque es **defensiva**: no depende de que el cliente se porte bien,
y cubre también un guardado hecho por un script, por la consola de Firestore o
por una versión vieja del panel abierta en otra pestaña. La ventana entre las
dos escrituras sigue existiendo, pero ya no deja daño permanente: la pasada que
pisó el campo es la misma que lo repara.

La salida del panel sigue valiendo y quedó abierta como **B-150**: son
complementarias, no alternativas.

**Por qué `reponerIds` devuelve `null` cuando no hay cambios.** Sin eso, cada
`actualizar` escribiría el documento para dejarlo igual, y cada escritura es un
disparo más de esta misma Function (y de `guardarVersion`). Con la comparación,
el caso normal no escribe: solo escribe cuando de verdad hay un id para reponer
o para limpiar.

---

## D-92 · El rebuild se marca por contenido editable, no por operaciones de Calendar

**Decisión (B-83):** `syncCalendar` marca `sistema/rebuild` **al principio**,
antes de los cortes `if (ops.length === 0)` y `if (!CALENDAR_ID)`, y la
condición es `huboCambioDeContenido(antes, despues)` — la misma función que
decide si se guarda una versión del historial (D-41).

**El problema:** el rebuild era un *efecto secundario* del sync a Calendar.
`destacado`, `imagenUrl`, `searchText` y el `slug` salen al `events.json` (§5.2)
y no entran al evento del calendario, así que tildar "Destacar en la portada" de
una actividad publicada no generaba ninguna operación, no marcaba rebuild y no
llegaba nunca al sitio. Y sin `GOOGLE_CALENDAR_ID` configurado la Function
volvía antes de marcar: un proyecto sin calendario no publicaba nada, nunca.

**Por qué con guarda y no `marcarRebuild` arriba a secas.** Esta misma Function
escribe `calendarEventId` de vuelta en el documento, y esa escritura la vuelve a
disparar. Marcar sin condición pediría un build por cada sincronización, y no es
solo un build de más: `marcarRebuild` incluye `CAMPOS_REARME`, que rearma el
contador de reintentos (D-23), y volvería a subir `pendiente` justo después de
que un build arrancó — el mismo daño que B-85, provocado por nosotros.

**Por qué `huboCambioDeContenido` y no una lista de campos públicos.** Porque la
pregunta ya estaba resuelta en `historial.js`: el contenido editable es el
documento *menos lo que escribe la máquina*, o sea "todo lo que pudo tipear una
persona". Es una lista **negra** (D-41), así que un campo nuevo del modelo entra
solo: el error posible es un build de más, nunca un cambio que no se publica.
Una lista blanca de campos públicos fallaría en la dirección cara: agregar
un campo al `events.json` y olvidarse de sumarlo a la lista dejaría de publicar
ese dato, en silencio. Es el mismo razonamiento de D-07 y D-41, y reusar la
función es lo que impide que los dos criterios se separen.

**Costo aceptado:** un cambio puramente interno (`difusion`, el link privado de
la reunión) marca un rebuild que no cambia nada del sitio. Al lado de no
publicar `destacado` es gratis, y el debounce del §8 junta los seguidos.

---

## D-93 · Renombrar una etiqueta re-sincroniza los eventos publicados

**Decisión (B-04):** `rebuildPorOpciones` compara las etiquetas del `before` con
las del `after` y, si alguna cambió, reescribe los eventos de las actividades
publicadas que la usan. Con tope de 150 eventos por corrida y
`timeoutSeconds: 300`.

**El problema:** la descripción y la ubicación del evento muestran la
**etiqueta**, no el slug (D-11). La actividad guarda solo el slug (§4.1), que es
lo que permite renombrar sin tocar documentos — pero el evento de Calendar es una
copia ya materializada. Renombrar "A la gorra" arreglaba el sitio (que se
rebuildea) y dejaba el calendario diciendo lo anterior hasta la próxima edición
de cada actividad.

**Por qué no se resuelve con `planificar`.** El diff recibe **un** juego de
etiquetas y compara el evento de `antes` contra el de `despues`; con la actividad
igual a los dos lados no ve ninguna diferencia. Acá lo que cambió son las
etiquetas, así que `replanificarPorEtiquetas` construye el mismo evento con el
mapa viejo y con el nuevo y compara **eso**. Es el criterio de D-07 —comparar el
payload que se le mandaría a Calendar— aplicado al otro eje.

**La guarda que hace esto viable:** `/opciones/*` se escribe en **cada** guardado
del formulario, porque `upsertOpcion` sube `usos` (§4.2). Sin `mismasEtiquetas`,
cada guardado dispararía una re-sincronización completa del calendario. La
comparación es sobre el mapa `{slug: label}`, así que `usos` y el reordenamiento
de las opciones no cuentan como renombre. Una opción **nueva** sí cuenta como
cambio, y no hace daño: todavía no la usa ninguna actividad, así que no genera
ninguna operación.

**Costo aceptado:** el tope de 150 eventos. Con 20 actividades publicadas de 8
encuentros ya son 160 round trips a Calendar, y la Function tiene timeout. Si se
alcanza, se loguea `error` con cuántos quedaron: el sitio ya está al día y cada
actividad se pone al día sola con su próxima edición. Es un tope de seguridad
para que un renombre no deje la Function reintentando en loop.

> **Superado por D-1273 (2026-09-30):** el tope pasó a ser de tiempo. Con 451
> actividades publicadas, renombrar «Arancelado» son 584 eventos.

---

## D-94 · Borrar una actividad guarda su última versión, y no es borrado lógico

**Decisión (B-41):** un `onDocumentDeleted` sobre `actividades/{id}` escribe el
documento completo en `/actividades/{id}/versiones/{version}` con
`borrado: true`, por el mismo camino que el trigger de edición (mismo id
idempotente, misma retención).

**El problema:** `guardarVersion` es un `onDocumentUpdated` (§12), así que no se
disparaba al borrar. El panel borra por fila y sin papelera: era el último
agujero de pérdida de datos, y el único irreversible.

**Por qué no borrado lógico.** `estado: 'borrado'` + filtrarlo del listado
también resolvería el "lo borré sin querer", y encima sin subcolección huérfana.
Se descartó por dos motivos: toca el listado, el formulario, las reglas y el enum
del modelo —o sea la fase 2 del plan de saneamiento, con el archivo más
disputado del repo— y sobre todo porque `estado` ya decide qué se publica (§7.3):
sumarle un valor mezcla "esto no se muestra" con "esto no existe". El trigger son
quince líneas, no cambia el modelo y guarda exactamente lo que se perdía.

**Lo que queda pendiente, y ya estaba (B-89):** la subcolección sobrevive al
documento padre, así que la versión del borrado queda huérfana — alcanzable por
path desde la consola de Firestore, invisible desde el panel. Es a la vez lo que
hace recuperable el borrado y lo que B-89 sigue sin resolver: la pantalla de
restauración (B-40) ya existe, pero se abre desde la fila de una actividad viva
en el listado, y una actividad borrada no tiene fila. Borrarla en el mismo
trigger sería tirar justo lo que se acaba de guardar.

**Quién borró no se sabe:** el evento de borrado no trae uid, así que
`actualizadoPor` guarda el último que editó. Es lo más cerca que se puede estar
sin agregar un campo al modelo.

## D-95 · El número del encuentro cuenta también los cancelados

**Contexto (B-84).** La descripción del evento abre con "Club de lectura ·
Encuentro 3 de 8". `posicionEnCiclo` numeraba sobre las sesiones **no
canceladas**, así que cancelar el tercero de ocho convertía al sexto en
"Encuentro 5 de 7". Dos costos, y el segundo es el que importa:

- Siete `actualizar` a la API de Calendar por cancelar un encuentro, cuando el
  §7.2 existe para tocar solo lo que cambió.
- **El texto de siete eventos ya agendados cambiaba.** Quien anotó "Encuentro 6
  de 8" veía cómo se le renombraba el evento sin que nada hubiera cambiado para
  él, y el número dejaba de coincidir con la lectura asignada a esa fila del
  formulario. No se perdían los eventos —eran `actualizar`, no `borrar`+`crear`,
  así que los recordatorios y las suscripciones sobrevivían—, pero el daño de
  reescribir lo que la gente ya leyó es real.

**Decisión:** se numera sobre **todas** las sesiones del array, canceladas
incluidas. El cancelado no tiene evento (§7.3), así que en el calendario queda
un hueco en la serie.

**Motivo:** el número es la **identidad** del encuentro dentro del ciclo, no un
recuento en vivo de los que siguen en pie. Es lo que le sirve a quien lo tiene
agendado: le dice qué encuentro del ciclo es este, con qué lectura se
corresponde y qué fila del formulario le pidió el organizador. Una identidad que
cambia retroactivamente no es una identidad. El §2.2 le da sentido justamente
así: las sesiones son una lista explícita —y no un evento recurrente— porque
cada encuentro tiene su propio tema y su propia lectura.

Y es el criterio que el panel **ya** usaba para el "2 de 8" de la vista
calendario (`encuentrosDe`, D-70): antes de esto, el panel decía "6 de 8" y el
evento público "5 de 7" para el mismo encuentro. Dos criterios para lo mismo
derivado es exactamente lo que D-71 y D-20 evitan.

**El costo, asumido:** el total dice 8 cuando hay 7 encuentros que se van a
hacer, y quien mira el calendario cuenta 7 eventos. Es información, no un error
de conteo: el hueco en la serie es cómo un suscripto se entera de que ese día se
canceló. La alternativa lo borra de la historia y le renombra el resto.

**Alternativas descartadas:**

- *Numerar sobre las no canceladas con el total original ("Encuentro 5 de 8").*
  Mantiene el daño —la posición sigue renumerándose y sigue reescribiendo los
  otros siete— y encima vuelve incoherente el par: la posición contada de una
  manera y el total de otra. Sin la propiedad que se buscaba, con un texto peor.
- *Sacar la numeración de la descripción.* Es lo único en el evento que dice
  **cuál** de los encuentros del ciclo es este: sin eso, el evento del sexto es
  indistinguible del quinto salvo por la fecha, y el tema —que es opcional— deja
  de tener con qué anclarse. Además el panel lo muestra, así que la vista previa
  y el evento perderían información que la pantalla sí tiene. Tirar la
  funcionalidad para arreglar su caso borde.
- *Guardar el número como campo de la sesión.* Sería estable ante cualquier
  edición, pero es un cambio de modelo (§3.1) que se propaga al formulario, al
  generador de encuentros y a la proyección pública, para un problema que se
  resuelve derivándolo bien.

**Lo que sigue renumerando, por diseño:** **agregar o borrar una fila** de un
ciclo publicado cambia el largo del ciclo, así que el "de N" de los demás pasa a
ser falso y se actualizan (nunca se borran ni se recrean). Ahí el conjunto de
encuentros cambió de verdad; en una cancelación no. Queda anotado como **B-160**
por si el costo molesta en la práctica — **y se resolvió el 2026-09-08 a favor de
dejarlo así: ver [D-520](#d-520--el-número-del-encuentro-se-queda-con-el-total-aun-a-costa-de-reescribir-el-ciclo).**


---

## D-100 · La mitad cliente del §4.2 vive en un módulo puro, y los widgets no se unifican

**Problema:** `TaxonomiaSelect` y `TagsInput` resolvían el mismo problema del
§4.2 —autocompletado contra lo existente y deduplicación por slug antes de
escribir— con **dos implementaciones separadas**, las dos en `.tsx`, ninguna con
test, y ya divergidas: distinto tope de sugerencias, distinto comportamiento con
el input vacío, y una avisaba "ya existe como «X»" mientras la otra reusaba en
silencio (B-72). El §4.2 está marcado **crítico** en el `CLAUDE.md` y esa mitad
es la que evita que el 90 % de los duplicados nazca.

**Lo decidido:** `src/lib/taxonomia.ts`, puro y sin Firestore, con
`sugerenciasPara`, `resolverEtiqueta`, `etiquetaPresentable`, `pistaDeOpcion` y
`etiquetaConEstado`, más los tres predicados que ya existían (`ordenarValores`,
`estaAprobada`, `opcionesVisibles`) mudados desde `opciones.ts` — que los
re-exporta, así ningún consumidor cambia de import y sigue siendo la única
puerta a `/opciones/*`.

**Los componentes NO se unifican.** Un `<select>` con "Otro" y un input de chips
son widgets distintos: unificarlos sería un componente con dos modos y ningún
uso claro. Lo que se comparte es lo que no puede divergir.

Las dos diferencias que quedan son ahora **parámetros con motivo escrito**, no
accidentes:

| | Desplegable | Chips de tags |
|---|---|---|
| tope de sugerencias | 8 | 8 (antes 6, sin razón) |
| con el input vacío | muestra las primeras 8 | no muestra nada |

Lo segundo no es un descuido: el modo "Otro" del desplegable se abre a propósito
y ver la lista orienta; el input de tags está siempre visible y una lista
desplegada sin que nadie escriba taparía el formulario.

**Por qué un módulo puro y no un hook:** se testea sin emulador y sin
testing-library — que en ese momento no estaba instalada; desde B-08 sí, pero
angosta y para otro caso (el cableado de `MenuAcciones`), y esto sigue sin
necesitarla: es una pregunta pura. `tests/taxonomia.test.ts` cubre
las cuatro variantes de "a la gorra" del §4.2, el autocompletado sin acentos, el
tope, la exclusión de lo ya elegido, y lleva una guardia de que la copia no
vuelva a nacer (D-98: la guardia más barata que alcance).

---

## D-101 · La etiqueta se guarda presentable; el slug es la identidad

**Problema:** un tag tipeado "narrativa" se guardaba así y se publicaba así —en
el calendario y en los chips de filtro del sitio (§4.4)— al lado de "Poesía" que
alguien escribió con mayúscula. La taxonomía se veía descuidada sin estar
duplicada (B-05). Ya había pasado: `/opciones/tags` tiene `narrativa="narrativa"`.

**Lo decidido:** `etiquetaPresentable` —trim, colapsar espacios internos y
**primera letra en mayúscula, nada más**— aplicada en `upsertOpcion`, que es el
punto de paso obligado de toda creación. No en cada componente: es la lección de
B-81, el saneador va en la salida y no campo por campo. (Y desde **B-137** /
D-197 esa lección está aplicada también donde nació: `construirIssue` sanea el
`title` y el `body` ya armados, no los cinco campos de la entrada.)

**Solo la primera letra**, y es la parte que importa:

- bajar el resto rompería "Villa Crespo", "Google Meet" o unas siglas;
- subir cada palabra rompería "Club de lectura" → "Club De Lectura".

`slugify` normaliza la **identidad**; esto normaliza lo que se **ve**. Son dos
funciones distintas sobre el mismo texto y por eso no se combinan.

**Lo que ya está cargado mal no se toca por migración**: se corrige renombrando
desde la pantalla de taxonomías (D-102), que es de una vez y a la vista. Una
migración que capitalice labels ajenos es más riesgo que valor para cuatro
etiquetas.

---

## D-102 · La pantalla de taxonomías renombra sin tocar el slug, y borra sin tocar las actividades

**Problema:** el §4.3 dice que las opciones creadas con "Otro" son editables y
borrables y que `usos` sirve para detectar basura, y nada de eso tenía dónde
pasar: había que abrir la consola de Firestore (B-06). Aprobar, además, pedía una
máquina con Node y `gcloud`, o sea que desde el teléfono no se podía (B-25).

**Lo decidido:** `src/components/admin/taxonomias/TaxonomiasPanel.tsx`, una
pantalla con las cinco taxonomías y tres acciones por fila —renombrar, borrar,
aprobar— sobre `renombrarOpcion` / `borrarOpcion` / `aprobarOpcion` de
`opciones.ts`. Las tres pasan por un solo `editarValor` transaccional, donde vive
la guarda de `fijo` del §4.3: una guarda copiada tres veces se olvida en la
cuarta.

Tres reglas, y las tres son decisiones:

1. **Renombrar no recalcula el slug.** Es exactamente el punto del §4.1 ("la
   actividad guarda solo el slug, así renombrar el label no obliga a tocar ningún
   documento"): arreglar "narrativa" → "Narrativa" no puede desconectar las
   actividades que ya la usan. Consecuencia aceptada: el slug puede quedar viejo
   respecto del label. Es lo mismo que ya pasa con cualquier renombre y no se ve
   en ninguna salida.
2. **Borrar no busca las actividades que la usan.** Serían cientos de documentos
   y esto corre en el navegador. La actividad que la tenga guardada sigue
   mostrando su etiqueta des-slugueada (D-11), que es el respaldo para el que se
   escribió. Por eso borrar algo con `usos > 0` se confirma aparte, y el aviso
   muestra el des-slug real importado de `@calendario` (D-20) en vez de una copia
   que podría mentir.
3. **Las opciones base no ofrecen ninguna acción.** No es solo esconder botones:
   `editarValor` las rechaza. Son las que pueden estar cableadas en la lógica (el
   badge verde de "Gratis").

**La señal de basura del §4.3 se muestra, no se calcula aparte:** una opción no
fija con `usos <= 1` se marca "casi sin usar, puede ser un typo". Es la lectura
literal del §4.3, y no borra nada sola.

La pantalla es **autocontenida** (no recibe nada del router) porque montarla es
editar `AdminApp.tsx`, que en el plan de saneamiento es de otro frente: queda
como **B-170**.

---

## D-103 · `usos` se cuenta al elegir, no solo al crear, y en una transacción por campo

**Problema:** el §4.3 le da dos trabajos a `usos` —ordenar el desplegable por
frecuencia real y delatar basura— y ninguno funcionaba: solo se contaba la
creación, así que todas las creadas quedaban clavadas en 1 y las base en 0
(B-86). `ordenarValores` terminaba ordenando por etiqueta y la señal de basura no
distinguía el typo del barrio que se usa todas las semanas.

**Lo decidido:** `registrarUsos(campo, slugs)` en `opciones.ts`, una transacción
por campo (no una por slug: en `tags` una actividad puede traer cinco).

Dos reglas que la hacen difícil de usar mal:

- **los slugs que no existen se ignoran.** Sin label no hay opción que crear, y
  crear una des-slugueada acá metería vocabulario que nadie tipeó;
- **un slug repetido en la misma llamada cuenta una vez.** Una actividad usa una
  etiqueta, no la usa N veces.

**Lo que queda pendiente y es de otro frente:** llamarla desde `guardar()`. El
orden correcto es actividad primero, después `upsertOpcion` de las etiquetas
nuevas, después `registrarUsos` con los slugs elegidos **menos** los que se
acaban de crear (nacen con `usos: 1`; sumarlos otra vez los deja en 2). Engancha
con la inversión de orden de B-71, así que sale en el frente del formulario
(**B-168**).

---

## D-104 · Las opciones nuevas nacen aprobadas, y la maquinaria queda dormida

**Decisión del dueño (2026-08-24), ejecutada acá.** Una etiqueta nueva cargada
con "Otro" queda disponible para las dos cuentas enseguida: `aprobada: true` en
`upsertOpcion` (B-131).

**El argumento:** el problema que el §4.3 quería evitar era que el desplegable se
llene de variantes de lo mismo, y eso lo resuelve el §4.2 —slugify más
autocompletado—, que ataja los duplicados **antes** de que nazcan. La aprobación
agregaba control de vocabulario, no corrección; con dos personas de confianza la
fricción no se paga.

**Lo que NO se hizo, y es la mitad de la decisión:** desarmar la maquinaria.
`estaAprobada`, `opcionesVisibles`, `huellaCreador`, `aprobarOpcion`, el
indicador "(sin aprobar)", el contador de pendientes y
`scripts/aprobar-opciones.mjs` quedan **enteros**. El §4.3 anticipa el escenario
("si en el futuro carga gente además del dueño") y volver a prenderla es poner
`false` en un lugar.

Para que el código dormido no se lea como código muerto:

- el default lleva **el motivo escrito al lado**, con el número de ítem;
- `tests/opciones-aprobacion.test.ts` **fija el default** leyendo el fuente —el
  camino real necesita el emulador y sus tests se saltean cuando no está
  corriendo, que es justo cuando un cambio de default pasaría inadvertido;
- los tests de la aprobación **se conservan**. Ya no pueden fabricar una
  pendiente llamando a `upsertOpcion`, así que la ponen pendiente a mano
  (`volverPendiente`) y siguen ejercitando la maquinaria de punta a punta con el
  script real. Es lo que garantiza que funcione el día que se prenda, y además
  cubre las opciones que quedaron pendientes en producción **antes** de esta
  decisión.

**Consecuencia sobre otros ítems:** B-25 (aprobar desde el panel) y B-26 (avisar
que hay pendientes) se construyeron igual —son la maquinaria— pero hoy operan
sobre un conjunto que solo tiene lo viejo. B-28 (¿claim `curador`?) y B-29
(¿auto-aprobar una etiqueta reusada?) quedan sin efecto práctico mientras esto
esté vigente; siguen siendo decisiones del dueño y no se tocaron.

---

## D-105 · Los tags se miden con los mismos eventos, menos el que no existe

**Problema:** `CAMPOS_TAXONOMIA_MEDIBLES` declaraba `'tags'` como valor válido de
`detalle` para los cuatro eventos de taxonomía, y `TagsInput` no llamaba a
`medirFuncion` en ningún lado (B-73): el campo con más volumen esperado era el
único invisible en GA4, y el vocabulario declaraba algo que el código no podía
producir.

**Lo decidido:** `TagsInput` emite `taxonomia-nueva`, `taxonomia-reusada` y
`taxonomia-sugerencia` con `detalle: 'tags'`, en los mismos puntos donde el
desplegable ya los tenía.

**`taxonomia-otro` no se emite para tags, a propósito.** No hay modo "Otro" que
abrir: el input de chips es siempre el de tipear. Emitirlo en cada tag tipeado
inflaría el evento que mide "cuánta gente sale del desplegable enumerado", que es
otra pregunta. Queda documentado en [`09-analitica.md`](09-analitica.md) para que
su ausencia no se lea como un bug.

Un tag que ya estaba puesto no se mide: no es una interacción con la taxonomía.

## D-111 · La actividad se escribe antes que las etiquetas nuevas

**Decisión:** en el guardado del formulario, primero se escribe la actividad y
recién después se registran en `/opciones/*` las etiquetas creadas con "Otro".
Era al revés (B-71).

**Motivo:** las dos escrituras pueden fallar por separado, y una de las dos no
se puede deshacer desde el panel: no hay UI para limpiar taxonomías (B-06). Con
el orden viejo, un guardado que fallaba —red, permisos, un slug que se tomó en
el medio— dejaba opciones colgadas en el desplegable de todo el mundo, que es
justo lo que D-02 quiso evitar. Invertido, el peor caso es que el slug quede
guardado sin estar registrado: el evento público lo resuelve con el des-slug de
D-11 ("Con Beca Parcial" en lugar de "Con beca parcial") y volver a tipear la
etiqueta la registra. **El modo de falla pasa de basura permanente en la
taxonomía a una capitalización distinta.**

**Y un fallo al registrar la etiqueta no vuelve fallido el guardado.** La
actividad ya está escrita; devolver error haría que el segundo intento choque
contra su propio slug (`slugDisponible` ya lo ve tomado) sobre algo que en
realidad se guardó bien. El caso de uso lo informa en su resultado
(`etiquetasSinRegistrar`) y hoy nadie lo muestra en pantalla — queda anotado
como **B-177** (decía «B-167» hasta el 2026-08-27; ese número se reasignó a la
galería de imágenes).

> **Resuelto en B-177 (D-187, 2026-09-02): el párrafo de arriba ya no es cierto y
> se deja para que se lea contra su original.** El aviso se muestra en pantalla,
> arriba de la vista, y **nombra la etiqueta** que no quedó — para eso
> `etiquetasSinRegistrar` pasó de `boolean` a la lista de labels. Lo encontró el
> `auditor-documentacion`, y es el patrón de B-56: una decisión que describe el
> estado del mundo («hoy nadie lo muestra») envejece cuando el ítem que nombra se
> cierra, y nada falla.

**Alternativa descartada:** las dos escrituras en una sola transacción. Son
documentos de colecciones distintas y `upsertOpcion` ya corre su propia
transacción por etiqueta (§4.2); envolver todo pedía rehacer esa función para un
caso cuyo daño ya quedó acotado.

**La guarda es de clase, no de instancia:** el chequeo de
`tests/clases-de-bug.test.ts` busca las dos escrituras por nombre en todo `src/`
y falla si la irreversible queda primero, así que cubre también el próximo flujo
que escriba en dos lugares. Por eso `guardar.ts` llama a sus puertos por nombre
desestructurado y no como `puertos.x(...)`: escondidos, la guarda pasaría sin
mirar nada.

---

## D-112 · La preselección del desplegable va en el estado inicial, no en un efecto

**Decisión:** el `tipo` de una actividad nueva viene ya preseleccionado desde
`formVacio()` (D-12 sigue valiendo: el desplegable muestra la primera opción).
El efecto `autoSeleccionarPrimera` del hijo se sigue usando en `plataforma`,
pero **no** en un campo que exista desde el montaje.

**Motivo:** el efecto de un hijo corre antes que los del padre, así que escribía
el estado del formulario después del primer render y los dos consumidores de
"¿cambió algo?" veían un cambio que nadie hizo (B-87): el aviso de versión nueva
no se auto-recargaba nunca —mostraba "Guardá lo que estás cargando" sobre un
formulario vacío— y el parámetro `sucio` de `formulario_abandonado` era siempre
1, o sea que dejaba de responder la única pregunta que justifica ese evento.

**Se puede resolver sin leer Firestore** porque `ordenarValores` pone las
opciones fijas antes que las creadas con "Otro" (§4.3): la primera elegible es
siempre la primera opción base, y eso se sabe desde `OPCIONES_BASE`. Un test ata
las dos derivaciones, para que reordenar el JSON no separe la preselección de lo
que muestra el desplegable.

`plataforma` se queda con el efecto a propósito: su bloque lo crea un cambio de
modalidad, o sea una acción de quien carga, y para entonces el formulario ya
está sucio de verdad.

---

## D-113 · Las escrituras del caso de uso de guardado entran como puertos

**Decisión:** `src/lib/formulario/guardar.ts` recibe sus seis escrituras
(`slugDisponible`, `upsertOpcion`, `upsertOpciones`, `registrarUsos`,
`crearActividad`, `actualizarActividad`) como un objeto de puertos, con
`puertosFirestore` como default.

> Decía «cinco» y no listaba `registrarUsos`, que entró con B-168/B-86 el
> 2026-08-25. Corregido el 2026-09-02, lo encontró el `auditor-documentacion`.
> Que el número quedara viejo importa más de lo que parece: este documento es lo
> que se lee para saber **qué escrituras** hay que poder falsear al testear el
> orden, y un puerto que no figura es un puerto que un test nuevo no va a mockear.

**Motivo:** el bug que se estaba arreglando (B-71) **es un orden de
escrituras**, y un orden no se afirma mirando el resultado: hay que ver la
secuencia de llamadas. Con puertos falsos que anotan su nombre, el test afirma
"slug → actividad → etiquetas" y, sobre todo, "si la actividad no se pudo
escribir, no se creó ninguna opción" — sin emuladores, en milisegundos y sin
poder tocar datos de verdad.

**Alternativa descartada:** testearlo contra el emulador, como
`tests/actividades.integracion.test.ts`. Ese archivo verifica el ida y vuelta
del documento, que es su valor; para el orden habría que provocar un fallo de
permisos a mitad de camino, y además los tests de integración se saltean solos
cuando el emulador no está, así que la guarda desaparecería justo en la corrida
de CI.

Es el mismo criterio que `functions/rebuild.js` con el reloj
([`05-patrones.md`](05-patrones.md) → "El reloj también es infraestructura"): lo
que hace falta controlar para testear entra como parámetro con default.

---

## D-114 · Regenerar los encuentros conserva la identidad de la fila

**Decisión:** `generarSesiones` recibe la lista que reemplaza (`previas`) y la
fila que queda en cada posición hereda su `id` y su `calendarEventId`. Solo las
posiciones que no existían estrenan un id.

**Motivo (B-90):** el generador daba ocho ids nuevos, así que sobre un ciclo ya
publicado el diff del §7.2 no reconocía ningún encuentro y hacía ocho `borrar` y
ocho `crear`. Eso es exactamente lo que ese diff existe para evitar: "perdería
los recordatorios y las suscripciones de la gente". El caso real es banal —el
ciclo se corre una semana y se regeneran las fechas— y el cartel decía
"Reemplaza la lista actual", que nadie lee como "reemplaza el calendario".

Con el id heredado, correr el ciclo una semana son ocho `actualizar`: al
suscripto se le mueve la fecha del evento, que es lo que pasó de verdad.

**Se reusa por posición, no solo cuando la cantidad no cambia** (que era la
salida mínima que proponía el backlog): generar diez sobre ocho son ocho
actualizaciones y dos altas, y generar seis sobre ocho, seis actualizaciones y
dos bajas. Cuesta lo mismo y cubre los dos casos que más se usan.

**Esto no contradice la trampa 2** ("ids de sesión por índice, nunca"). El id no
se *deriva* del índice: se **hereda** de la fila que ocupaba esa posición, y las
filas nuevas siguen estrenando un uuid de cliente. La trampa habla de ids
calculados como `ses_${i}`, que cambian de dueño cuando se borra una fila del
medio; acá el generador reemplaza la lista entera de una, así que la posición es
la única correspondencia que existe entre lo viejo y lo nuevo.

**Lo que sigue borrando:** el tema y la lectura de cada fila. No es lo que B-90
pedía y en un club de lectura es trabajo tipeado a mano, así que quedó anotado
como **B-169**, ahora que conservar la fila lo vuelve barato.

**La guarda:** los tests de B-90 en `tests/costuras.test.ts` corren el generador
de verdad contra el `planificar` de verdad. Es el par lo que estaba roto —cada
pieza por separado hacía lo suyo bien—, así que la afirmación tiene que cruzar
las dos.

---

## D-115 · El formulario se parte por sección, y las secciones son presentación

**Decisión:** las nueve secciones del §11 y la barra de acciones viven en
`src/components/admin/formulario/`, una por archivo.
`ActividadFormulario.tsx` se queda con el estado, las cascadas, el guardado y
el orden de las secciones: pasó de 858 a ~230 líneas.

**Motivo (B-79):** era el segundo archivo más tocado del repo (9 de 41 commits)
y en este proyecto ya se commitearon marcadores de conflicto que sobrevivieron
dos commits (`tests/sin-marcadores-de-conflicto.test.ts`). Nueve `<Seccion>` en
un solo `return` significa que dos cambios cualesquiera del panel chocan en el
mismo archivo.

**Las secciones no deciden nada.** Reciben `form`, `set`, `errorDe` y `uid`, y
los condicionales del §11 ya resueltos. Por eso el cuerpo del JSX se movió
**verbatim**: las props se llaman igual que las variables que tenía adentro, así
que el diff del refactor no esconde ningún cambio de comportamiento.

**Y los condicionales del §11 se fueron a un módulo puro**
(`lib/formulario/condicionales.ts`), no a cada sección: `necesitaSede` decide a
la vez qué se muestra y qué exige el schema en su `superRefine`. Si esas dos
derivaciones se separan, el formulario esconde un campo que el guardado pide y
el error aparece sobre un campo que no está en pantalla. Un test las ata.

**El vocabulario de la UI** (`ETIQUETA_MODALIDAD`, `ETIQUETA_VIA`,
`ETIQUETA_ESTADO`) quedó en `formulario/etiquetasUI.ts` porque ahora lo comparten
varias secciones. **No se unificó con los `ETIQUETA_*` de
`functions/calendario.js`**: esos son prosa del evento público y unificarlos
haría que un cambio de copy del panel cambie lo que se publica. B-76 quiere
llevarlos a un `src/lib/etiquetas.ts` compartido con el listado; cuando salga,
son estos tres mapas los que se mudan.

**Costo medido:** la carga inicial de `/admin` pasó de **387.797 a 388.380
bytes** (+583 B, +0,15 %; gzip 106.934 → 107.127, +193 B), con los mismos 4
chunks. La suma de todos los chunks subió 3.418 B: es el envoltorio de diez
componentes nuevos. Se paga en superficie de conflicto y en poder tocar una
sección sin abrir las otras ocho (B-62 pedía exactamente eso).

**Dos tests leían `ActividadFormulario.tsx` como texto** y había que arreglarlos
en el mismo cambio, no después: `tests/ayuda.test.ts` (cada sección tiene su
capítulo) y `tests/opciones-orden.test.ts` (el arancel no se preselecciona).
Los dos leen ahora el directorio, y el segundo afirma primero que **encontró**
el campo: si no, un `not.toContain` sobre un string vacío pasa sin haber mirado
nada.

---

## Decidido, sin trabajo pendiente

| Tema | Resolución |
|---|---|
| Home indexable con el placeholder | se deja así (usuario, 2026-08-21) |
| Eventos de prueba en el calendario | los borra el usuario (2026-08-21) |
| Si las opciones nuevas deberían nacer aprobadas | sí, nacen aprobadas (dueño, 2026-08-24 — D-104) |

## Pendiente de decidir

| Tema | Quién decide |
|---|---|
| `libro presentado`: campo propio o dentro de la descripción | usuario |
| Si `arancel` debe seguir preseleccionando "Gratis" | usuario |
| Si hace falta un claim `curador` aparte del `admin` para aprobar taxonomías (D-28) | dueño |
| Si una etiqueta que una segunda cuenta reusa debería aprobarse sola | dueño |

---

## D-109 · Toda salida del formulario pasa por una sola puerta

**Contexto (B-35):** el store de `formulario-sucio.ts` ya sabía que había cambios
pendientes —lo usaba el aviso de versión nueva para no recargar la pestaña por
atrás—, pero las salidas que dispara la propia persona no lo miraban. "Volver",
"Reportar algo", "Salir" y "Cancelar" descartaban los 30+ campos del §11 sin
preguntar, y cerrar la pestaña también.

**Decisión:** un único `salirDe(accion)` en `AdminApp` envuelve a las cuatro
salidas, y la regla de cuándo preguntar es una función pura
(`src/lib/salida-del-panel.ts`).

**Por qué envolver la acción y no chequear en cada `onClick`.** El chequeo
repetido cuatro veces es la misma lista duplicada que D-98 combate: el día que se
agregue una salida nueva —y este encabezado ya sumó tres botones en un mes— nadie
se acuerda del quinto chequeo, y el olvido no falla en ninguna parte. Con el
envoltorio, la forma de escribir un botón de salida **es** la que lleva el aviso.

**Por qué la vista entra en la decisión y no solo el store.** El store se apaga
en el cleanup del formulario, así que en régimen alcanzaría con él. Pero si
alguna vez queda encendido por un camino no previsto, la consecuencia sin el
chequeo de vista es que todos los botones del panel piden confirmación, incluso
en el listado, donde no hay nada que perder — y un aviso que aparece cuando no
hay nada en juego se aprende a ignorar, con lo cual también se ignora el que sí
importa.

**Lo que el `beforeunload` no puede hacer:** el navegador muestra su propio
cartel y no acepta texto. Por eso el `confirm()` de las cuatro salidas
controladas vale la pena aparte: es el único lugar donde se puede decir *qué* se
pierde.

**De paso**, "← Volver" pasó a respetar `volverA` igual que "Cancelar": eran dos
salidas del mismo formulario con dos criterios, y volver por el encabezado desde
el calendario perdía el mes que se estaba mirando.

---

## D-110 · El reintento de un reporte es una escritura acotada, no un `onCall`

**Contexto (B-31):** un reporte que la Function no pudo publicar queda en `error`,
visible en el panel y sin nada que hacerle. Reintentar era abrir una terminal con
el Admin SDK, o sea una máquina con Node y credenciales — desde el teléfono,
imposible.

**Decisión:** un botón "Reintentar" en la pantalla de reportes que escribe
`estado: 'pendiente'`, `intentos: 0` y `error: null`, habilitado por una regla
(`reintentoValido`) que permite exactamente esa transición y ninguna otra.

**Por qué no una función `onCall`.** El disparador de la publicación **ya** es una
escritura en el documento: `estadoTrasFallo` reintenta poniendo el estado en
`pendiente`, y esa misma escritura vuelve a disparar el trigger. El botón hace lo
que el sistema ya hace solo. Un `onCall` habría sido un segundo camino al mismo
efecto, con su endpoint, su chequeo del claim reimplementado a mano —que las
reglas ya hacen (§5.3)— y su propia forma de fallar. Es la duplicación de
`docs/05-patrones.md`: dos derivaciones de la misma idea que se separan sin que
nada falle.

**`intentos: 0` no es un detalle de implementación.** `decidirAccion` ignora un
reporte con los `MAX_INTENTOS` gastados, que es el caso más común de un `error`
(falló tres veces por un token vencido). Mover solo el estado habría dado un botón
que escribe el documento y no produce nada — el peor resultado posible, porque se
ve como si hubiera funcionado.

**Qué NO habilita la regla, y por qué cada una importa:**

| Prohibido | Si se permitiera |
|---|---|
| cambiar el texto del reporte | el documento que se revisó al crearlo deja de ser el que se publica en un repo **público** |
| reintentar en `enviando` | la Function lo tomó hace un segundo: es la carrera que crea el issue duplicado |
| reintentar con `github` puesto | dos issues para el mismo reporte |
| borrar | un reporte es el pedido de una persona; el panel no tiene por qué poder hacerlo desaparecer |

El estado `enviando` queda deliberadamente afuera del panel aunque también se
destrabe poniéndolo en `pendiente`: ahí sí puede haber una invocación en vuelo, y
esa operación se queda en el runbook con el Admin SDK
([`08-operacion.md`](08-operacion.md)).

## D-116 · Una lista de texto libre no se edita con el widget de una taxonomía

**Contexto.** B-133: el campo «arrobar al publicar» era un `<input>` de una línea
que hacía `join(', ')` para mostrar y `split(',')` en cada tecla para guardar. Al
tipear la coma, el `split` producía un elemento vacío, el `filter(Boolean)` lo
descartaba y el `join` volvía a pintar el valor sin la coma: **la coma se borraba
sola en el momento de escribirla**, así que no había forma de cargar un segundo
handle. Enter tampoco servía — es un input dentro del `<form>`, así que intentaba
guardar la actividad.

El backlog proponía reusar `TagsInput`, que ya resuelve exactamente esa
interacción: chips, Enter para confirmar, Backspace para borrar el último.

**Decisión.** Se reusa el **patrón**, no el componente. `TagsInput` está atado a
la taxonomía `tags`: slugifica lo que se escribe y lo persiste en
`/opciones/tags` (§4.2). Los handles de arrobar no son una taxonomía —son trabajo
interno del §3.2, no salen nunca al público (§5.1) y nadie va a filtrar por
ellos—, así que reusarlo habría metido `@casabrandon` en el desplegable de
etiquetas de todas las actividades, y con `usos` contándolo. Queda `ChipsInput`
sobre un módulo puro (`src/lib/formulario/chips.ts`).

**Por qué importa más de lo que parece.** "Ya existe un componente que se ve
así" es la forma más fácil de acoplar dos cosas que no tienen nada que ver, y el
acoplamiento no se nota hasta que el desplegable de etiquetas está lleno de
handles de Instagram y hay que limpiarlo a mano actividad por actividad. El bug
de fondo de B-133 era **modelar una lista como string**; cambiarla por la lista
equivocada lo hubiera reemplazado por uno más caro de deshacer.

**Consecuencia.** Hay dos widgets de chips. Comparten el patrón y no el código, y
eso está bien: si mañana la taxonomía cambia cómo persiste, «arrobar» no tiene
por qué enterarse. Lo que **sí** se comparte es la lógica pura de separar,
deduplicar y quitar, que es donde estaba el bug.

## D-117 · Un número de versión que ya salió no se reusa para lo que no salió

**Contexto.** Desde B-64 cada novedad del panel se ancla a la versión en la que
sale, para que un reporte pueda decir "esto empezó a pasar con la versión en la
que salió tal cosa". El problema apareció al ir a publicar: `package.json` decía
`1.0.1`, y **`1.0.1` ya estaba en producción** —el panel servía
`1.0.1+538bef7`, desplegado el 2026-08-21— mientras siete novedades escritas
después decían `version: '1.0.1'` porque en el momento de escribirlas era el
número vigente. Otras seis, de las mismas semanas, no decían nada.

Trece entradas, entonces, apuntaban a una versión que no las contenía o a
ninguna.

**Decisión.** Se sube a `1.1.0` y se re-sellan las trece: las siete que decían
`1.0.1` sin haber salido, y las seis que no tenían número. Se deja intacta la
única que sí salió en `1.0.1` (`version-en-el-pie`, que es justamente el commit
que la estampó) y las cuatro de `1.0.0`.

`1.1.0` y no `1.0.2` porque entre el commit desplegado y este hay dos pantallas
nuevas —la vista calendario y la de taxonomías—, filtros y orden en el listado, y
un tipo de actividad más. Un parche no describe eso.

**Por qué no se dejó como estaba.** El campo `version` existe para una sola cosa:
correlacionar un síntoma con una release. Un valor equivocado ahí es peor que un
valor ausente — ausente hace que quien diagnostica busque en otro lado, y
equivocado lo manda a leer el diff de una versión que no tocó ese código. Y el
error no se detecta después: nada puede verificar que `1.0.1` era mentira una vez
que 1.0.1 quedó atrás.

**Consecuencia, y la regla que queda.** El número se escribe cuando se escribe la
novedad, así que el desfasaje puede volver a pasar: la regla es que **publicar una
versión incluye revisar que las novedades sin publicar apunten a la que se está
publicando**, y no al número que había cuando se escribieron. `id` y `fecha` no se
tocan nunca —el `id` es la marca de "hasta acá leí" en el navegador de cada
persona—; `version` sí, mientras la entrada no haya salido.

## D-118 · La trampa 11 entra al §13, aunque no sea de dominio

**Contexto.** B-188: `deploy.yml` estuvo desde el primer día registrado en GitHub
**sin ningún trigger**, porque un `: ` dentro de un escalar sin comillas invalidaba
el YAML entero. El lazo del §8 quedaba cortado en el último eslabón y **nada de
este lado lo decía**: la Function veía su `repository_dispatch` devolver 204, la
suite pasaba, el typecheck pasaba, y lo único visible era una corrida sin jobs en
la pestaña Actions.

**Decisión.** Se agrega como **trampa 11** al §13 del `CLAUDE.md`, con su fila en
[`15-mapa-de-trampas.md`](15-mapa-de-trampas.md) y su test.

**Por qué, si las otras diez son de dominio.** Las diez trampas del §13 son errores
de modelo o de datos —timestamps, ids, loops, slugs—; ésta es de un archivo de
configuración. Lo que las hace la misma cosa no es el tema sino **la forma de
fallar**: un error que deja todo en verde y solo se nota del otro lado. Ese es el
criterio con el que el §13 se escribió ("verificar cada uno antes de dar por cerrada
una feature"), y el que hace que valga la pena una lista en lugar de confiar en la
memoria.

Y hay una razón mecánica: `tests/mapa-de-trampas.test.ts` **lee la lista del §13** y
exige que cada trampa tenga fila y que cada test nombre la suya. Dejarla afuera del
§13 la habría dejado también afuera de esa maquinaria — con lo que el chequeo nuevo
podría desaparecer en un refactor sin que nada se ponga rojo, que es el problema que
B-119 vino a resolver.

**Consecuencia.** El §13 pasa a ser "errores que fallan en silencio", no "errores
del modelo de datos". Si más adelante aparece un tercer grupo, conviene subtitular
la sección antes de que la lista mezcle cosas que no se revisan en el mismo momento.

## D-119 · La única key del proyecto no puede cambiar qué es legible

> **Revertida el 2026-08-28 — ver D-132.** La cuenta volvió a tener los roles que
> esta decisión quita: `firebaserules.admin`, `datastore.indexAdmin` y los de
> Functions. **El razonamiento de abajo no se refutó** —se decidió pagarlo, porque
> el rojo permanente que esta decisión dejaba había hecho que una publicación
> fallara en silencio—, así que se lee contra su original.

**Contexto.** El 2026-08-25, para que el job de reglas de `push-main.yml` dejara de
fallar, se le agregaron a `deploy-ci@` los roles `firebaserules.admin` y
`datastore.indexAdmin`. Un rato después el auditor de privacidad encontró que
`07-seguridad.md` seguía afirmando lo de siempre —*"si se filtrara, el daño se limita
a leer datos que ya son públicos y a desplegar el sitio — no a modificar la base"*—
y que eso **había dejado de ser cierto**.

**Decisión.** Se revierten los dos roles. Las reglas y los índices se despliegan a
mano, igual que las Functions y por el mismo argumento.

**El razonamiento, que es el que hay que volver a hacer si alguien propone
agregarlos de nuevo.** Las reglas del §5.3 son lo **único** que mantiene fuera de
una lectura anónima los borradores, `difusion`, `online.url` y los uids. Con
`firebaserules.admin`, una key filtrada dejaba de poder "leer lo que ya es público"
y pasaba a poder **hacer legible todo Firestore**. Y es peor que el caso de las
Functions con el que se comparó: los roles de Functions habilitan un deploy, éste
cambia la visibilidad de datos que **ya están guardados**.

`serviceusage.serviceUsageConsumer` se queda. Lo único que habilita es preguntar si
una API está habilitada, que es lo que cualquier comando de `firebase` hace antes de
empezar; sin él el job cortaba con un 403 que no tenía nada que ver con el deploy.

**La contra, asumida y anotada.** Un push que toque `firestore.rules` deja la
corrida roja, y si toca las reglas **y** `src/` en el mismo push, el panel tampoco se
publica: el `if` del job de Hosting pide `needs.firestore.result != 'failure'`. Ese
`if` existe para que el panel nuevo no salga antes que las reglas que necesita — y
con las reglas a mano, ese orden pasó a ser responsabilidad de quien deploya en lugar
del workflow. Es **B-194**, con las salidas escritas.

**Y una consecuencia de proceso.** El drift entre `02-infraestructura.md` (que se
actualizó) y `07-seguridad.md` (que no) es cómo una afirmación de seguridad estuvo
mintiendo una hora. Las dos listas quedaron atadas por
`tests/roles-deploy-ci.test.ts`, que además falla si aparece cualquier rol de
escritura que no sea el de Hosting: la próxima vez que el radio de la key cambie, el
test obliga a reescribir la afirmación en el mismo commit.

## D-120 · Dos niveles de validación sobre un solo schema, y la línea es «publicado»

**Contexto.** Reporte del dueño usando el panel (2026-08-25): *"No me deja GUARDAR
BORRADOR si no completo todo. Tiene que ser más flexible el guardar borrador"*.
`actividadFormSchema` validaba lo mismo para un borrador que para algo publicado, así
que un borrador —que por definición es lo que **todavía no** está completo— exigía
título, descripción, un encuentro, arancel, sede y dirección. Con B-35 avisando al
salir con cambios sin guardar, quien cargaba quedaba encerrado entre un aviso que
decía "vas a perder el trabajo" y un guardado que no lo aceptaba.

**Decisión.** Dos niveles **sobre el mismo schema**, no dos schemas: las reglas de
completitud pasan a correr dentro de un `superRefine` condicionado a
`estado === 'publicado'`.

**Por qué un schema y no dos.** El patrón ya estaba en el archivo aplicado a una
regla sola —el slug `…-copia`, que solo se bloquea al publicar (trampa 10)—, así que
los `superRefine` no cambiaron de contenido: cambiaron de condición. Dos schemas
paralelos se desincronizan en el primer campo nuevo, y el que se olvida de actualizar
es siempre el de publicar, que es el que importa.

**Por qué la línea es `publicado` y no «borrador vs. el resto».** Publicado es
exactamente lo que sale: el sitio filtra por ese estado y el §7.3 borra de Calendar
los eventos de todo lo que no lo tiene. `pendiente` y `cancelado` se guardan con el
nivel corto a propósito — el bloqueo llega al intentar publicar, que es cuando puede
salir algo a medias.

**Lo que sigue bloqueando en los dos niveles**, y no es completitud: el `id` de cada
sesión (trampa 2), que sus fechas se puedan convertir a `Timestamp` (trampa 1), el
formato del slug y el rango de las coordenadas. Un borrador con eso roto no es un
borrador incompleto, es un documento ilegible: `formADocumento` tira
`Fecha inválida` antes de escribir.

**La contra, cubierta por D-121.** Si el borrador valida con menos, el bloqueo
aparecería recién al final. Por eso la barra muestra siempre lo que va a faltar para
publicar, en gris: aviso, no bloqueo.

## D-121 · El mensaje de la barra nombra campos o secciones, y lleva hasta ahí

> ⚠️ **El botón hace una cosa más desde [D-490](#d-490--el-formulario-de-carga-va-en-pestañas-y-la-barra-de-guardar-sigue-fija).**
> Antes de abrir la sección y scrollear, ahora **cambia a la pestaña de esa
> sección**: con pestañas, una sección de otra solapa no está en la pantalla, que
> es el mismo agujero que esta entrada cerró cuando la sección estaba dentro de un
> acordeón colapsado. Y cada solapa muestra cuántos campos le faltan para
> publicar, que es la otra mitad. Lo de abajo queda como estaba escrito, para que
> la entrada de D-490 se lea contra su original.

**Contexto.** Reporte del dueño (2026-08-25): *"cuando no se pueda guardar y diga que
faltan campos, siempre especificarlos"*. La barra decía «3 campos para revisar». Era
una decisión escrita —listar rutas de campo tapaba media pantalla en mobile y el
detalle está en rojo al lado de cada campo— y el reporte la dio por equivocada.

**Decisión.** El mensaje nombra los campos cuando son pocos (hasta tres) y las
secciones con su cuenta cuando son muchos, y cada nombre es un botón que abre la
sección y scrollea hasta el primer campo rechazado.

**El dato que la decisión original no tuvo en cuenta**, y que es el que la vuelve
equivocada: **cinco de las diez secciones arrancan colapsadas**. Un campo rechazado
adentro de un acordeón cerrado no está en ninguna parte de la pantalla —el contador
decía tres y se veían cero—, así que no era un resumen apretado: era un mensaje que
no se podía accionar. Nombrar secciones con su cuenta resuelve además lo que motivó
la decisión original: es más corto que tres rutas de campo.

**Dónde vive.** El diccionario de nombres y secciones es data
(`lib/formulario/camposFaltantes.ts`), no JSX, para poder testearlo. La cadena que lo
mantiene honesto es de tres eslabones: el schema de zod deriva el vocabulario de
rutas (`tests/analytics-campos.test.ts`) y ese vocabulario exige un nombre para cada
ruta (`tests/campos-faltantes.test.ts`). Un campo nuevo sin nombre falla en el test,
no en producción con un mensaje que dice «1 campo» y no dice cuál. Los títulos y los
ids de sección viven como literales en los `.tsx` y el test los compara: si alguien
renombra una sección, el mensaje mandaría a una sección que no existe.

**Cómo se encuentra "el primer campo".** El campo rechazado se marca en el DOM
(`data-campo-con-error`) y se busca con `querySelector`, que devuelve el primero **en
orden de documento**. Nadie mantiene un orden a mano, y el orden del formulario es el
único que le sirve a quien lo está recorriendo.

## D-122 · El autoguardado vive en el navegador, no en Firestore

**Contexto.** Un reporte desde el panel (issue #6, Android, `1.0.1+538bef7`): *"Se
podrá guardar algo como borrador o auto guardado, como en word? Porque reporté algo y
todo lo que escribí se borró"*. El accidente concreto ya estaba cerrado —B-35 avisa
antes de descartar el formulario, publicado en `1.1.0`—, pero un aviso evita el
accidente y no recupera el trabajo.

**Decisión.** El formulario se persiste en `localStorage`, con clave por admin y por
formulario, y al abrir se **ofrece** lo recuperado.

> **La forma de la clave y lo que pasa al recuperar los corrige D-124.** Esta
> decisión decía "clave por actividad, más una para la actividad nueva", y esa
> clave compartida entre la carga nueva y la copia era un bug; y la guarda de
> `calendarEventId` que se describe abajo era **la mitad** de la que hacía falta.
> Lo que sigue vale, salvo esos dos puntos.

**Por qué no Firestore.** Es lo que hace que esto sea chico: no hay reglas nuevas, ni
campos nuevos, ni un trigger que dispare el sync a Calendar, ni una escritura por
tecla que cueste plata. Y el borrador a medias tampoco tendría por qué existir en la
base: no es una actividad, es lo que alguien está escribiendo.

**Las tres cosas que no se podían hacer mal:**

1. **Recuperar en silencio es peor que no recuperar.** Si al abrir aparece texto que
   no está guardado, sin decir de dónde salió, la próxima duda es "¿esto lo guardé o
   no?". El aviso dice que es de este dispositivo, de cuándo es, y que no llegó a la
   agenda; y se puede descartar.
2. **Lo guardado es contenido**, a diferencia de todo lo demás que el panel persiste
   en el navegador (qué novedad se leyó, qué acordeón se abrió). No puede filtrarse a
   la analítica, que solo acepta enums y contadores (§9): el módulo y el hook no
   importan nada de `analytics` y `tests/autoguardado.test.ts` lo verifica leyendo el
   código, con los comentarios afuera.
3. **Limpiar al guardar bien**, o el borrador viejo reaparece encima de la versión
   buena la próxima vez que se abra la actividad.

**Lo que se descarta y se borra al leerlo:** un JSON ilegible, uno de otra
`VERSION_BORRADOR` —un borrador viejo aplicado sobre un formulario nuevo parece
bueno, que es lo peligroso— y uno de más de 30 días. Se borra en el mismo paso: si
quedara, reaparecería en cada apertura sin que nadie pueda hacer nada con él.

**Nunca rompe el formulario.** `localStorage` **tira** —no devuelve `null`— en modo
privado, con la cuota llena y en un iframe con cookies bloqueadas, así que el acceso
entero va en try/catch y el autoguardado que no pudo guardar no interrumpe el tecleo.

**La guarda que no era obvia: `calendarEventId`.** Es el único campo del formulario
que **escribe el backend** (el write-back del §7.1), y el autoguardado
institucionaliza los formularios viejos: hasta 30 días. Un borrador guardado antes
del write-back lo tiene en `null`, y aplicarlo tal cual persistiría ese `null`; el
sync de ese guardado todavía usa el id del snapshot anterior
(`previa?.calendarEventId ?? …`) así que **no se nota**, y la edición siguiente ve
una sesión conocida sin evento y crea un segundo evento para el mismo encuentro. Es
el mecanismo de B-80 con un día de demora. Por eso lo recuperado pasa por
`conIdsDeCalendarioDe`, que cruza por id de sesión —estable y del cliente, trampa 2—
y le devuelve a cada fila el id de calendario que hoy tiene en el documento. Queda
anotado en `15-mapa-de-trampas.md` como vía nueva de una clase conocida.

**Lo que esta guarda no vio, y es la lección que dejó:** el razonamiento era
correcto —hay campos donde un valor de hace 30 días tiene consecuencias— y el error
fue creer que `calendarEventId` era el único. Los otros dos son los flags de
publicación, y eso es **D-124**.

**Orden con D-120.** B-183 iba primero por diseño: es más barato, cierra el agujero
de raíz y baja mucho la urgencia de esto. Los tres ítems eran una sola historia
contada en tres pedazos —no podés guardar, no sabés por qué, y si te vas lo perdés—.

## D-123 · La guarda de credenciales va en la puerta, no en el paso del workflow

**Contexto.** B-189: `hayCredenciales()` estaba escrita en `firebase-admin.ts`
desde el principio y **no la llamaba nadie**. Hoy no rompe —ninguna página lee
Firestore en el build todavía—, y por eso pasó un mes desapercibida. Rompe con
B-106: un build sin credenciales que arma el `events.json` no falla, produce cero
actividades, y el deploy lo publica encima del sitio que sí tenía datos. En verde
y sin log.

**Decisión.** El chequeo va adentro de `adminApp()`, la única puerta a Firestore en
build time.

**Por qué no en el paso de build de los workflows**, que era la otra opción escrita
en el ítem: cubre menos. `1.1.0` se desplegó a mano
(`npm run build && firebase deploy`), que es exactamente el camino que ningún `if`
de un YAML mira. En la puerta, en cambio, la guarda **no se puede no llamar**:
cualquier lectura de Firestore en el build pasa por ahí porque `firebase-admin` no
se importa desde ningún otro lado (§5.4), y eso lo fija un test que recorre `src/`.

**Por qué no alcanzaba con la regla del §3.2 de `12-sitio-publico.md`.** Esa regla
—falla en CI, en local sigue con lista vacía y un aviso— **no cambió**, y sigue
siendo del lector de Firestore: "seguir con lista vacía" es un valor de retorno, y
la puerta no puede devolver eso. Lo que se agrega es la red de atrás. Las dos
capas responden a preguntas distintas: la del lector es *qué hacer sin datos*, la
de la puerta es *que nadie lea sin credenciales sin enterarse*. Y la de la puerta
existe justamente porque la del lector es la que se olvida — es el patrón que dejó
esta guarda apagada: alguien escribe la guarda pensando en el consumidor que
todavía no existe, y el consumidor nace sin llamarla.

**La contra, asumida.** Un build en una máquina de Google con credenciales del
metadata server —que `applicationDefault()` encuentra sin ninguna variable— queda
bloqueado hasta exportar una de las tres. Es el lado prudente del error: hoy el
build corre en Actions con el secret y a mano en una máquina de trabajo, y en los
dos casos hay variable. El camino local sin credenciales de producción es el
emulador, que `hayCredenciales()` acepta y que el §10 pide igual para desarrollar.

**Se verificó reintroduciendo el bug:** sacando la llamada de `adminApp()` y
dejando la función exportada —o sea el estado exacto de B-189—, tres tests de
`tests/build-credenciales.test.ts` se ponen rojos.

---

## D-124 · Lo que se recupera de un borrador no es lo que se guardó

**Contexto.** B-191 dejó el autoguardado andando, y los tres auditores del cierre
encontraron que la guarda que traía era **la mitad** de la que hacía falta.
`conIdsDeCalendarioDe` reconciliaba un campo, `calendarEventId`, con un
razonamiento correcto: el borrador vive hasta 30 días, así que un valor viejo se
aplica sobre el documento de hoy y hay campos donde eso tiene consecuencias. El
error no era el razonamiento: era creer que ese campo era el único.

**Decisión.** Lo recuperado pasa por **cuatro** saneadores —uno en la lectura y
tres en la recuperación— antes de entrar al formulario:

1. **Los `calendarEventId` son del documento de hoy** (`conIdsDeCalendarioDe`). Lo
   escribe el backend; aplicar el de hace un mes crea un segundo evento para el
   mismo encuentro en la edición siguiente. Es la familia de B-80.
2. **Los flags de publicación vuelven a privado** (`sinFlagsDePublicacion`).
   `online.urlPublica` y `material.items[].publico` son los dos que deciden si el
   link de la reunión y las URLs del material salen a `events.json` y a la
   descripción del evento. Se destilda una casilla, no se guarda, se recupera a los
   veinte días, se publica — y el link sale. Es la trampa 5 por una puerta nueva.
3. **Solo entran las claves que el formulario conoce** (`podarConMolde`, en la
   **lectura**, no en la recuperación: es el único de los cuatro que corre al leer
   de `localStorage`). La guarda
   de forma mira dos campos de ~30, y aguas abajo `formADocumento` copia `sede`,
   `online`, `organizador` y `tallerista` tal cual, y `toPublic` proyecta los tres
   primeros **enteros**: una clave de más en el borrador termina en `events.json`.
   Hoy no filtra nada, porque nadie escribe esa clave; entra por la regla de
   "publica solo el campo que se agregue mañana" (§5.2).

**Por qué los flags vuelven a `false` y no se preservan.** La asimetría es total:
una casilla destildada se vuelve a tildar en dos segundos, y un link publicado no
se despublica de donde ya lo copiaron. Es además el default que `toPublic` ya
declara — publicar un link es una acción deliberada por actividad, no el
comportamiento por omisión (D-15).

**El agravante que lo hacía silencioso**, y que es la razón de que el aviso lo
diga: `SeccionMaterial` decide si abre según `form.material.tiene`, y `Seccion` lee
`abiertaPorDefecto` **solo al montar**. Un flag que llega con el borrador —después
del montaje— quedaba en una sección cerrada, o sea en ninguna parte de la pantalla.
Es el mismo agujero que documenta B-184 para los errores, aplicado a un flag de
publicación.

**La clave del borrador es por admin y por formulario.** Dos cosas que faltaban:

- **Por admin**, con la huella de `lib/huella.ts` y no el uid en claro. El §5.1
  marca como interno buena parte de lo que el formulario contiene (`difusion`,
  `inscripcion.destino`, `online.url`), y con dos cuentas en la misma máquina —la
  premisa de D-57— una clave sin dueño le ofrecía a B el borrador sin guardar de A.
- **Distinguiendo la carga nueva de la copia.** Las dos nacen sin id, así que
  compartían la clave `nueva`. El comentario que lo justificaba —"las dos se
  guardan creando un documento"— razona sobre la **escritura**, y lo que se ofrece
  es **contenido**: un borrador de "nueva" interrumpido se ofrecía dentro de un
  duplicado y, aceptado, publicaba una actividad distinta de la que se quiso
  duplicar. El discriminador ya estaba una línea más abajo, en la medición.

**Lo que se decidió dejar pasar, y queda dicho para que no vuelva a preguntarse.**
La tercera pasada del auditor encontró un séptimo caso y dos campos borderline, y
los tres se quedan del lado del borrador a propósito:

- **La membresía de filas de `sesiones`.** Un encuentro que hoy existe en el
  documento y no en el borrador desaparece al recuperar, y el diff del §7.2 le
  borra el evento a quien esté suscripto. Es la simétrica de `cancelada`, con el
  signo invertido, y no se protege por una razón: la sección **Encuentros no está
  colapsada**, así que la fila que falta se ve antes de guardar — al contrario de
  la casilla de material, que fue todo el argumento del punto 2. Y borrar una fila
  dentro del borrador es trabajo legítimo que restaurarla desharía.
- **`destacado`** y **`inscripcion.cierra`**. El segundo es el menos obvio: de él
  sale `inscripcion.abierta` en la proyección, así que un `cierra` vacío de hace
  tres semanas **reabre** una inscripción cerrada. Los dos son reversibles con un
  click y ninguno toca el calendario, así que quedan afuera — pero quedan
  **nombrados**, que es lo que faltó las dos veces que la lista se quedó corta.

**Y cerrar sesión se lleva los borradores.** Sin eso, el contenido sobrevivía al
logout hasta 30 días. La frase que `07-seguridad.md` ya afirmaba —"es el mismo
alcance que la sesión del panel en ese navegador"— era falsa como estaba
implementado, y de las dos salidas posibles se eligió **cumplir la promesa** en vez
de bajarla a la prosa.

**Por qué hay un módulo nuevo, `borradoresDelNavegador.ts`.** El borrado lo
necesita `AdminApp`, que vive en el chunk inicial del panel; `autoguardado.ts`
importa el molde del formulario y con él `lib/opciones`. Importarlo desde `AdminApp`
se habría llevado todo eso a la carga inicial y habría deshecho el corte de
B-09/D-51 — que ya se rompió tres veces sin que nada fallara. El módulo nuevo no
importa nada, y `autoguardado.ts` re-exporta lo suyo para que sus consumidores no
cambien.

**Y la lista se quedó corta otra vez.** Con los flags arreglados, la re-auditoría
encontró tres campos más con la misma propiedad, y el precedente estaba en el
repo: `duplicar.ts` —el otro lugar donde se aplica un formulario viejo— ya había
contestado esta pregunta con una línea y un comentario, `estado: 'borrador'`,
«duplicar no publica». Recuperar aplicaba `estado` crudo, así que un borrador de
hace veinte días que decía `publicado` **re-publicaba** una actividad retirada a
propósito: vuelve a `events.json` y la Function le recrea los N eventos. Es el
§7.3 al revés. Con `slug` es la trampa 10 —el input está bloqueado al publicar,
pero el borrador pisaba el campo sin mirar ese flag— y con `sesiones[].cancelada`
es recrearle el evento a todo el que esté suscripto.

Los tres salen ahora del documento de hoy (`conLoQueEsDelDocumento`), y **la lista
vive en un solo lugar**: se quedó corta dos veces porque estaba repartida entre dos
funciones. La regla, escrita: *recuperar un borrador no cambia el estado de
publicación; publicar y despublicar se eligen mirando la pantalla*. La contra
asumida es `cancelada`: si la cancelación se hizo dentro del borrador, hay que
volver a tildarla — una casilla contra un evento que reaparece en el calendario de
otros.

**El molde de la poda estaba mal, y borraba `tallerista.bio`.** Escrito a mano, le
puso a `tallerista` la forma de `organizador` —que tiene `web` y no `bio`, porque
son dos tipos distintos—, así que la poda que existe para no *publicar* una clave
de más **perdía** el texto más largo sobre una persona, en la función que existe
para no perder texto. Es la clase de B-88 otra vez: el productor de la forma
(`cascadas`) y el consumidor (el molde) derivando por separado. Ahora el molde sale
de las mismas fábricas, y para eso `personaVacia()` salió de `cascadas.ts` a
`estadoInicial.ts`, donde ya viven `sedeVacia()` y `onlineVacio()`.

De paso, dos cosas que el molde destapó: **el molde da la forma, no los defaults**
—tiene `sede.geo` con forma de coordenada para poder podar adentro, y usarlo como
default metería un `{lat: 0, lng: 0}`, el golfo de Guinea, en una sede sin bloque—,
y **podar no puede dejar el formulario incompleto**: la guarda de forma mira dos
campos de ~30, así que un borrador sin `material` la pasa y el primer consumidor
que haga `f.material.items.some(...)` se lleva puesta la isla del panel. Lo que
falta se completa desde `formVacio()`.

**Se verificó reintroduciendo cada bug**, uno por uno: sin `sinFlagsDePublicacion`
en el formulario caen dos tests, con la clave compartida entre nueva y copia cae
uno, y sin la poda caen dos. La primera corrida de esa verificación **no falló**, y
eso destapó un cuarto problema: el test que afirmaba la guarda de B-80 decía
`toContain('conIdsDeCalendarioDe')`, y esa cadena **la satisface el import**. O sea
que verificaba que el nombre estuviera importado, no que se llamara. Ahora los dos
tests afirman la composición con los espacios colapsados, y se verificó que caen.

Y esa clase se repitió **en el test escrito para arreglarla**: el que fija el
borrado al cerrar sesión decía `toContain('borrarTodosLosBorradores')`, que lo
satisface el import de `AdminApp.tsx`. Es la señal de que la forma del aserto es
más fácil de equivocar que el código que verifica, y por eso quedó anotada en
`13-agentes.md` y no solo arreglada acá. Hay dos asertos vivos con la misma forma
en `tests/foco.test.ts`, que son **B-202**.

---

## D-125 · La galería: una lista, un epígrafe opcional, y el texto alternativo del título

**Contexto.** B-167, con las cuatro decisiones de DEC-7 tomadas por el dueño el
2026-08-26. El modelo pasa de un campo a una lista, y eso tenía que entrar
**antes** del sitio público: B-107 necesita exactamente una imagen para Open
Graph, así que si la galería llegaba después había que rehacer la tarjeta, el
detalle, la proyección y el `events.json`.

**La que más pesa, y no es cosmética: el epígrafe no es el texto alternativo.**
Se pidió "descripción opcional", que es un **epígrafe**: se muestra debajo de la
foto y puede no estar. El **texto alternativo** es otra cosa —lo que leen un
lector de pantalla y Google— y no debería ser opcional. Las tres salidas posibles
eran dos campos, un campo obligatorio que sirva para las dos cosas, o un campo
opcional con el alternativo derivado. **Se eligió la tercera:** el epígrafe es
opcional y el texto alternativo sale del **título de la actividad**.

Por qué, y la contra asumida: un campo obligatorio por imagen en un panel de una
persona produce "foto" como texto alternativo, que es peor que un título
descriptivo ("Taller de crónica urbana en Casa Brandon"). La contra real es que
las cuatro imágenes de una actividad comparten el mismo alternativo, que para un
lector de pantalla es repetición. Se acepta: la alternativa medía peor.

**`portada` es un flag explícito y no "la primera".** La imagen que uno quiere que
aparezca al compartir el link no siempre es la primera que cargó, y reordenar
necesita su propio gesto —arrastrar— que es más trabajo de formulario que un
botón. El schema valida **exactamente una** en los dos niveles de D-120: dos
portadas hacen que B-107 emita una imagen distinta según el orden de lectura, que
es la clase de bug que no falla, miente.

**El default de lectura, para siempre, y con id determinístico.** Lo segundo es lo
que casi fue un bug: la regla del repo es que los ids se generan en el cliente
(trampa 2), pero un default de **lectura** que genera un uuid produce un id
distinto en cada lectura, y entonces `huboCambioDeContenido` ve un cambio cada vez
que se abre el formulario. El centinela `img_legacy` además dice, a quien lo mire,
que esa fila viene de un documento anterior a la galería.

**Duplicar hereda las externas y no las propias.** Una externa es una URL de otro
lado: copiarla no cuesta nada. Una propia vive en nuestro Storage, y si la copia
compartiera el `storagePath`, borrar una le rompería las imágenes a la otra — la
clase de B-71 con estado compartido. Es la respuesta conservadora **hasta B-199**,
el modal que va a dejar elegir qué se duplica; ahí se decide si las propias se
copian como objetos.

**Lo que esta decisión NO resolvió**, y está dicho para que no parezca olvido:
subir archivos propios. El modelo ya lo soportaba (`origen: 'propia'`,
`storagePath`) y faltaba la mitad de infraestructura — `storage.rules`, el target
de deploy que `que-deployar.sh` no conocía, la Function que quita el EXIF y deriva
la miniatura, y el SDK de Storage en su propio módulo lazy. Fue a su propia tajada
porque cada uno de esos cuatro es un lugar donde equivocarse en silencio.

**Y dos cosas que la auditoría de esta tajada dejó decididas a medias**, las dos
sin efecto entonces y las dos reales el día que hubiera propias: la URL pública de
una imagen propia **contiene** el `storagePath` URL-encodeado más un token
permanente, así que ocultar el campo no lograba lo que decía el comentario de
`toPublic.ts`; y `storagePath`/`ancho`/`alto` iban a tener dos escritores —la
Function y el spread de `formADocumento`—, que es `calendarEventId` dentro de
`sesiones` otra vez. Las dos eran **B-206**, y las dos se resolvieron en la segunda
tajada: ver **D-128**.

---

## D-126 · El libro presentado es un campo propio de dos textos, y es público

**Contexto.** DEC-1, decidido por el dueño el 2026-08-21 e implementado el
2026-08-26: campo propio —no dentro de la descripción— con el título de la obra y el
autor de la obra si difiere del invitado, para poder filtrar y mostrarlo aparte.

**Campo propio y no un párrafo.** Dentro de la descripción el dato existe para quien
lee y no existe para nada más: no se puede mostrar aparte, no se puede filtrar, y no
se puede buscar sin buscar en todo el texto. La contra es un campo más en un
formulario de 30+, y se paga con el condicional del §11: aparece en presentación y
charla, los dos tipos en los que la persona al frente es «autor o autora invitada».

**Dos textos y no uno.** `titulo` identifica la obra; `autor` se llena **solo cuando
difiere del invitado** —una traducción, una antología, un autor que no viene—. En una
presentación normal el autor es quien viene, ya cargado en `tallerista`, y la
descripción del evento no lo repite. Sin título no hay libro: se escribe `null`,
igual que un `tallerista` sin nombre.

**La tabla del paso 0, que es lo que no se puede deshacer:**

| Salida | ¿Sale? | Motivo |
|---|---|---|
| `events.json` | **sí** (`titulo`, `autor`, enumerados) | información de la actividad, del orden del título |
| Evento de Calendar | **sí**, en la descripción | «presentación de tal libro» es el dato central del evento |
| Issue de GitHub | **no** | el reporte es sobre el panel; de la actividad salen título y slug |
| GA4 | **no** el contenido; sí `tiene_libro` y las rutas de campo | no hay sanitizador de texto libre y no se agrega uno |
| `searchText` (→ `events.json`) | **sí** | encontrar la presentación buscando la obra era la mitad del pedido |

Esa quinta fila no está en el paso 0 del skill y **debería**: es una salida pública
por la puerta de atrás, porque el `searchText` viaja entero al `events.json`.

**Entra al evento por `construirDescripcion`**, adentro de `construirEvento`, así que
corregir el título de la obra propaga a las N sesiones del ciclo sin ningún caso
especial (trampa 9, D-07). Armado por fuera dejaría de propagarse en silencio. La
vista previa del panel se actualiza sola por `@calendario` (D-20).

**El default de lectura es determinístico, y es la lección de D-125 aplicada.**
`libroVacio()` es la única fábrica de la forma: la usan el formulario nuevo, la
lectura de todo documento anterior a DEC-1 y —por venir dentro de `formVacio()`— el
molde con el que el autoguardado poda lo recuperado. Un default no determinístico
haría que `huboCambioDeContenido` vea un cambio en cada apertura del formulario: una
versión al historial por cada vez que alguien **mira** una actividad.

**`VERSION_BORRADOR` no subió, y esa es la diferencia con D-125.** La guarda de B-88
se puso roja —correcto, la forma del formulario cambió— y la respuesta fue agregar las
dos rutas y **no** subir la versión: `libro` es **aditivo**. Un borrador anterior no
trae la clave, la poda no la copia y la mezcla la completa con `libroVacio()`, o sea
el mismo resultado que un formulario abierto hoy sin cargar el campo. Subirla tiraría
a la basura todo borrador en curso en el navegador de cada admin a cambio de nada. La
guarda existe para hacer pensar, no para subir el número.

**El bloque se muestra en cualquier actividad que ya lo tenga cargado**, no solo en
los dos tipos que lo piden. `formADocumento` conserva el libro al cambiar de tipo
—las cascadas agregan y no sacan— y `duplicar` lo hereda, mientras las dos salidas
públicas no miran el `tipo`: sin esa segunda mitad, una presentación pasada a taller
seguía publicando «Libro: …» sin pantalla desde donde verlo ni borrarlo. La
alternativa —condicionar la proyección por tipo— es peor: esconde en la salida algo
que el documento sigue teniendo.

**No se exige para publicar.** Igual que el bloque de autor invitado: una presentación
ya publicada no puede volverse inguardable por un campo que se agregó hoy, y el §11
dice qué se **pide**, no qué se prohíbe publicar sin.

**Lo que esta decisión NO resuelve:** filtrar por libro en el sitio público. El dato
ya viaja y es buscable por `searchText`; un chip de filtro por obra tiene sentido
recién cuando haya varias presentaciones del mismo libro.

---

## D-127 · «Se llenó» es un booleano, se prende desde el listado, y no esconde el canal

**Contexto.** B-97, decidido por el dueño el 2026-08-26 e implementado el mismo día.
Después de publicar no había forma de decir nada: el taller se llenaba, la gente
seguía mandando DM, y el sitio y el calendario seguían mostrando «cupo: 12» porque
`inscripcion.cupo` se carga una vez y no se vuelve a mirar.

**Un booleano y no un contador de lugares.** Un contador queda viejo con **cada**
inscripción y no solo con la última, y un número viejo es peor que ninguno porque
parece información fresca. `inscripcion.completo` se prende cuando no entra nadie más
y se apaga si se libera un lugar. Es además la salida que **B-102** ya nombraba para
resolver el conteo sin guardar un dato de ningún tercero: el sistema sigue sin saber
quién se anotó, y el §5 sigue cabiendo en una tabla.

**El canal de inscripción NO se esconde.** `via` y `destino` siguen saliendo con el
cupo completo, en el `events.json` y en la descripción del evento, con el cartel **al
lado** y no en su lugar. Siempre hay lista de espera y las bajas existen: esconder el
canal convierte una baja en un lugar que se pierde. Para el organizador, un DM de más
cuesta menos que un lugar vacío. En el evento la línea lleva el paréntesis que explica
por qué el contacto sigue ahí —«se puede escribir igual: puede liberarse un lugar»—:
sin él, un cupo completo con un mail al lado se lee como un error.

**Se prende desde el menú «⋯» del listado, no desde el formulario**, y esa es la mitad
del valor. Es el dato que cambia *después* de publicar, cuando ya no se está cargando
nada: abrir 30+ campos desde el teléfono para tocar una casilla no se hace, y lo que
no se hace no informa a nadie. `marcarCupoCompleto` escribe **solo esa clave**, con
ruta punteada, así que un toque no puede pisar el destino ni el cierre que el
documento tenga en ese momento.

**La tabla del paso 0, que es lo que no se puede deshacer:**

| Salida | ¿Sale? | Motivo |
|---|---|---|
| `events.json` | **sí** (`completo`, enumerado) | es el punto del campo: sin esto el sitio sigue diciendo «cupo: 12» cuando ya no entra nadie |
| Evento de Calendar | **sí**, en la descripción | es la única salida que le llega **sola** a quien ya guardó la fecha |
| Issue de GitHub | **no** | el reporte es sobre el panel; de la actividad salen título y slug |
| GA4 | **no** hay contenido posible: va `cupo_completo` (booleano), la ruta `inscripcion.completo` y la función `actividad-cupo-completo` | un booleano no lleva texto libre |
| `searchText` (→ `events.json`) | **no** | nadie busca «completo», y el `searchText` viaja entero al `events.json` en cada visita |

Esa quinta fila la agregó D-126 y sigue haciendo falta: es una salida pública por la
puerta de atrás. Acá la respuesta es la contraria a la del libro, y por eso vale
escribirla.

**Entra al evento por `construirDescripcion`**, adentro de `construirEvento`, así que
prenderlo actualiza los N eventos del ciclo sin ningún caso especial (trampa 9, D-07).
Es el riesgo que el ítem marcaba para mirar de verdad, y está fijado con un test que
exige **ocho `actualizar` y cero `borrar`**: borrar y recrear le perdería a la gente
sus recordatorios. Apagarlo propaga igual. Y hay un test que pide que la línea aparezca
**una sola vez** en el evento: armarla *también* por fuera no rompe la propagación
—sigue entrando al payload— pero deja la línea dos veces en el calendario público, y
ningún test de propagación se da cuenta. La vista previa del panel se actualiza sola
por `@calendario` (D-20).

**El default de lectura es `false` y es determinístico**, la lección de D-125 y D-126
aplicada: un default derivado (comparar el cupo contra algo, mirar la hora) haría que
`huboCambioDeContenido` vea un cambio en cada apertura del formulario, o sea una
versión al historial por cada vez que alguien **mira** una actividad. La primera
edición de una actividad anterior a B-97 sí registra `inscripcion` como cambiado —el
documento cambió de verdad— y es **una sola vez por actividad**, no una por apertura.

**Tiene un solo dueño, y no es el formulario.** `inscripcion` se escribe **por
subcampos punteados** al guardar, y `completo` queda afuera (`payloadDeActualizacion`).
Sin eso el campo tenía dos escritores adentro de un objeto de contenido —el perfil
exacto de `calendarEventId` dentro de `sesiones`, o sea la clase de B-80— y un
formulario abierto desde antes de marcarlo apagaba el cartel del sitio y de los N
eventos en su próximo guardado, sin que nadie lo pida. El otro camino era el borrador
local, que vive hasta 30 días: `completo` entró a la lista de D-124, que con esto se
quedó corta por **tercera** vez.

**`VERSION_BORRADOR` no subió.** La guarda de B-88 se puso roja —correcto, la forma del
formulario cambió— y la respuesta fue agregar la ruta y no subir el número:
`inscripcion.completo` es **aditivo**, y un borrador anterior no trae la clave, la poda
no la copia y la mezcla la completa con el `false` de `formVacio()`, que es lo mismo que
muestra un formulario abierto hoy. No hay una forma nueva que haga que lo viejo
*parezca* bueno, que es el criterio del bump (y lo que sí pasaba con B-167).

**La copia no lo hereda.** Mismo criterio que `cancelada` en las sesiones: que la
edición anterior se haya llenado es un hecho de esa edición, no una propiedad del ciclo
nuevo, que todavía no tiene una sola inscripción.

**Lo que se publica se ve desde el panel.** El cartel está en la fila del listado y la
sección «Arancel e inscripción» muestra un **aviso** cuando está marcada —un aviso y no
una casilla: con una casilla habría dos lugares donde prenderlo y ninguno sería el
bueno—. Es la segunda mitad de lo que D-126 aprendió con el libro heredado por un
taller: algo que sale al sitio y al calendario no puede quedar sin pantalla desde donde
verlo y sacarlo.

**Lo que esta decisión NO resuelve:** el cartel en el sitio público. Es B-01, y el dato
ya viaja en el `events.json` esperándolo.

---

## D-128 · Solo el admin lee `/actividades` — desvío del §5.3

**Contexto.** Lo encontró el `auditor-privacidad` en el barrido del 2026-08-27, y se
reprodujo contra el emulador antes de tocar nada. El §5.3 del `CLAUDE.md` prescribe:

```js
match /actividades/{id} {
  allow read:  if resource.data.estado == 'publicado';
  allow write: if request.auth.token.admin == true;
}
```

Esa regla es coherente con el resto del diseño —§2.4 y §2.5 dicen que el público hace
**un** fetch de `events.json` y **cero** lecturas de Firestore—, así que se leía como
inofensiva: nadie del lado público la iba a usar. El problema es que **una regla de
Firestore no proyecta**. Es todo-o-nada por documento: autoriza entregar el documento,
no una vista de él.

**Lo que pasaba.** Con la API key web —pública por diseño, en el bundle de `/admin` y
versionada en `.env.production` de un repo **público**— una query anónima con el
`where('estado','==','publicado')` devolvía los documentos enteros. La query estaba
permitida porque cada documento devuelto cumple la condición. Volvía la lista completa
del §5.1:

| Campo | §5.1 dice |
|---|---|
| `online.url` con `urlPublica:false` | el link de la reunión no se publica nunca (trampa 5) |
| `difusion.notas`, `difusion.arrobar` | trabajo interno |
| `material.items[].url` con `publico:false` | solo título y tipo, sin URL |
| `createdBy` / `updatedBy` | uids |
| `sesiones[].calendarEventId` | dato de máquina |
| `imagenes[].storagePath` | dibuja el bucket |

O sea: `toPublic`, `construirDescripcion`, el barrido de centinelas de B-196 y la tabla
de las cuatro salidas cuidaban una puerta que tenía otra abierta al lado. Y agrava que
`toPublic` **todavía no tiene consumidor** (B-106 abierto, no hay `events.json` en
`dist/`): el 100 % de lo que se alcanzaba desde afuera entraba por acá y no por la
proyección.

**Decisión:** `allow read: if esAdmin();`.

**Por qué no rompe nada.** El panel siempre está logueado. El sitio público (B-01) sirve
el `events.json` que produce el build con el Admin SDK, que no pasa por reglas. No hay
ninguna lectura anónima en el repo hoy.

**Alternativa descartada: partir el documento.** Mover los campos privados a una
subcolección `privado/{doc}` con `allow read: if esAdmin()` conservaría la lectura en
vivo de lo publicado. Se descartó **por ahora** porque nada la necesita: agregaría una
lectura más por actividad y una escritura transaccional en el panel para sostener una
capacidad que no se usa. **Es el camino correcto el día que haga falta lectura en vivo
desde el cliente** — lo que no hay que hacer es volver a la regla de arriba.

**Lo que se aprendió, y es lo que vale de esta entrada.** El `it` que fijaba el
comportamiento se llamaba `it('un anónimo lee lo publicado')` y estaba **en verde**. No
estaba mal escrito: fijaba fielmente lo que el §5.3 prescribía. Un test puede estar
verde, ser correcto respecto de su especificación, y estar certificando una fuga —
porque lo que estaba mal era la especificación. Por eso el reemplazo tiene control
positivo (`el admin SÍ lee la publicada, con sus campos privados adentro`): sin él, los
dos `it` de rechazo darían verde sobre una colección vacía.

De paso **cierra B-172**: escribir la consulta de colección en el test de reglas era
exactamente la red que le faltaba a la trampa 7 del §13. Ver
[`15-mapa-de-trampas.md`](15-mapa-de-trampas.md).

**El §5.3 del `CLAUDE.md` queda con un puntero a esta entrada**, para que el próximo que
lo lea completo —como pide el encabezado— no restaure la regla de buena fe.

## D-129 · El índice no lleva el link de la reunión ni con `urlPublica: true`

**Contexto.** D-15 es un desvío consciente del §5.2: el modelo tiene el flag
`online.urlPublica` y el formulario su casilla, así que ignorarlo era prometer
algo que no pasaba. Con el flag prendido, el link **sale** — a la salida 1
(`events.json` y las páginas) y a la 2 (el evento de Calendar). A la 3, la 4 y la
5 no llega nunca, con flag o sin flag.

B-106 partió la salida 1 en dos artefactos: el **índice** (`/events.json`) y el
**detalle** (el HTML de cada actividad). El flag de D-15 no decía nada sobre esa
partición, porque cuando se escribió no existía.

**Qué se decidió.** El link entra al **detalle** y no al índice. `entradaDeIndice`
ya lo dejaba afuera —toma `online.plataforma` y nada más—, pero eso era una
consecuencia y no una decisión: nadie la había tomado y nada la sostenía.

**Por qué.** Es el mismo argumento que decide el recorte de `inscripcion.destino`
y no es privacidad estricta: el link **es** público cuando el dueño prende el
flag. Lo que cambia es que el índice lo entregaría **en lote y en un solo GET**,
mientras que en el detalle hay que crawlear una página por actividad. Esa
diferencia es la que decide si alguien lo cosecha, y con el link de una reunión
el costo de que alguien lo coseche es zoombombing (trampa 5), que es
irreversible mientras dura el encuentro.

Y del otro lado no se pierde nada: el listado no lo usa. La tarjeta no tiene
botón «Unirse» — eso es del detalle, que es donde alguien decide anotarse.

**Cómo se sostiene.** Dos tests que se pusieron rojos con la mutación antes de
darse por buenos: uno en `tests/eventsJson.test.ts` con control positivo (del
otro lado de la frontera el link **sí** está, o el test estaría celebrando que se
perdió un campo) y el caso `urlPublica: true` del barrido del índice en
`tests/barrido-de-salidas-publicas.test.ts`, cuya lista de permitidos va **sin**
`online.url` y eso es la afirmación. Además, el fixture del gate mecánico
(`scripts/build-contra-emulador.mjs`) usa `urlPublica: true` a propósito: es el
único caso que prueba que el índice lo saca por decisión propia y no de rebote.

**Lo encontró el `auditor-privacidad`**, y la forma del hallazgo se repite: las
otras dos salidas que consumen el flag tenían su caso `urlPublica: true` en el
barrido y el índice era la única de las tres sin él. Una celda de la matriz sin
decidir se resuelve sola hacia el lado seguro **hasta que alguien escribe la
línea que la resuelve para el otro** — que acá iba a ser cuando B-105 pinte la
tarjeta.

---

## D-130 · Las modalidades son una lista con su lugar adentro, y las fechas todavía no salen

**B-224.** Pedido del dueño, textual: «Una actividad tiene N modalidades (mismo
sistema que encuentro, misma UI). Cada modalidad puede ser presencial, virtual o
híbrida, como está ahora. Solo hay que sumarle una fecha y hora de inicio y una
fecha y hora de finalización. Ambas son opcionales.»

**`sede` y `online` se mudaron adentro de la fila**, y eso lo decidió él cuando se
le preguntó: «el formulario de modalidad se mantiene tal cual + doble fecha. Y
sobre eso es tener N modalidades así como N encuentros. Misma interfaz y
funcionalidades». O sea que la fila no es solo un enum con dos fechas: es el
bloque «Dónde» entero, repetido. Es lo que permite decir «los martes presencial en
la librería, los jueves por Meet», que con una sede sola no se podía.

**Quedan tres campos derivados en el documento: `modalidad`, `sede` y `online`.**
No son una segunda fuente de verdad: los escribe `formADocumento` en cada
guardado, igual que `searchText`, y existen porque hay salidas que **solo pueden
decir una cosa** — el campo `location` del evento, que es el que dibuja el mapa;
el `searchText` del §6; el filtro por barrio; la analítica. `modalidad` es la
**unión** de las filas (dos que difieren dan `hibrido`) y no «la primera»: lo
segundo depende del orden del array, que es la trampa 2 en otra forma —reordenar
las filas cambiaría lo que publica el `events.json`—. `sede` y `online` sí son «la
primera fila que tenga una», porque una dirección sola hay que elegirla y el orden
de las filas lo decide quien carga y se ve en pantalla; si algún día importa
distinguirla, la respuesta es un flag explícito como el `portada` de D-125.

**El filtro del panel busca por *cualquiera* de las formas de cursar.** Una
actividad con una fila presencial y otra virtual aparece bajo «Presencial», bajo
«Virtual» **y** bajo «Presencial y virtual», porque las tres cosas son ciertas de
ella. Filtrar solo por la resultante la escondería de los dos filtros que la
describen mejor.

**Las fechas de la ventana no salen a ninguna salida pública, y es a propósito.**
El dueño dejó abierto qué significan frente a `sesiones[].inicio/fin` («sobre las
fechas, te lo consulto pero hacé el resto»), así que se guardan y no se publican:
un campo que no sale no puede decir algo equivocado en el calendario de todos los
suscriptos, y agregarlo después es barato — sacarlo de algo ya publicado, no. La
celda tiene su test, que las busca **por su valor** en las cinco salidas
(`tests/modalidades.test.ts`).

**No hay migración, y esa fue la otra respuesta del dueño**: «no te preocupes por
hoy, no hay nada en producción». No hay backfill ni script: nada se escribe para
convertir nada.

**Y tampoco hay lectura de compatibilidad — pero la hubo, y sacarla fue la
decisión.** Vale contarlo entero porque el camino enseña más que el resultado.

El `auditor-trampas` mostró que con `?? []` a secas, abrir en el panel un
documento que solo tuviera los campos viejos y guardarlo —aunque fuera para
cambiar el título— derivaba `sede: null` y `online: null` sin que nada tirara
error: la ubicación desaparecía del sitio y del calendario semanas después. El
arreglo fue una `modalidadesDe` compartida por `@calendario` que sintetizaba una
fila con id determinístico `mod_compat`, copiando `imagenesDe()` (D-125).

Después le llegaron dos hallazgos más, de dos auditores distintos: el de
privacidad, que es una **rama de proyección pública que ningún centinela
recorre**; y el de trampas otra vez, que **fabrica una fila fantasma** cuando la
lista está vacía a propósito —un borrador al que le borraron todas las
modalidades— porque `modalidadResultante([])` devuelve `'presencial'` y hace
falsa la condición de al lado.

Dos hallazgos en una sesión sobre una función que existe **para leer documentos
que no existen**. Se borró. De las dos salidas posibles para una rama de
proyección sin barrido —escribirle el barrido o no tener la rama—, la segunda es
más barata: una celda que no existe no hay que decidirla en cada una de las cinco
salidas, ni mantenerle un fixture. Lo que queda es `?? []` donde el campo puede
faltar, y `tests/calendario.test.ts` fija la consecuencia: un documento sin la
lista no explota, no inventa una fila y **no dice dónde**.

**La lección, que vale más que el arreglo:** el bug de la fila fantasma nació de
que `modalidadResultante([])` devuelve `'presencial'` y no vacío. Un default
razonable en un lugar volvió falsa la condición de otro, a distancia y sin que
nada fallara. Es la familia del §13 aunque no esté en la lista: dos piezas
correctas por separado que se contradicen en el medio.

**La descripción del evento no cambió para una actividad de una sola modalidad, y
es deliberado.** Si el texto cambiara, el diff del §7.2 vería un evento distinto y
la primera edición de cada actividad publicada reescribiría sus N eventos en el
calendario de todos los suscriptos sin que nada hubiera cambiado para ellos. Es el
argumento de D-95, aplicado a un cambio de modelo.

**La guarda que protegía a `sede` y `online` se mudó.** La poda de
`autoguardado.ts` deja pasar los arrays a propósito, porque «sus proyecciones
públicas enumeran campo por campo»; al mudar la sede adentro de `modalidades`, esa
frase dejaba de ser cierta. Ahora la cuida `formADocumento`, que **enumera** los
campos de la fila en vez de copiarla con un spread — más fuerte que la poda,
porque la clave de más no llega ni siquiera a Firestore. Y `toPublic` enumera
también la sede de la fila. Las dos tienen su test y las dos se verificaron por
mutación.

**`VERSION_BORRADOR` subió a 3, y esta vez sí correspondía.** Es el caso de B-167 y
no el de `libro` o `inscripcion.completo`: un borrador de la forma anterior tiene
`titulo` y `sesiones`, así que **parece bueno**, y la mezcla lo completaría con la
fila presencial vacía de `formVacio()` — un taller virtual recuperado volvería como
presencial, con la sede y el link perdidos y sin que nada avise.

**El chasis de la lista se extrajo en vez de copiarse** (`campos/FilasEditor.tsx`),
y lo usan el editor de modalidades y el de encuentros: dos listas con el cableado
copiado terminan con el arreglo aplicado en una sola, que es una clase que este repo
ya pagó. Lo que queda en
cada editor es lo propio de su dominio (el generador de N encuentros, los saltos de
fecha, el selector de modalidad); un chasis que intente cubrir eso deja de serlo.

**Dos cosas más que arrastró, y las dos son de la misma clase que un derivado.**
El `searchText` indexa la sede de **todas** las filas y no solo la principal: con
dos barrios, buscar por el segundo tenía que encontrar la actividad. Y el
historial dejó de ofrecer `modalidad`, `sede`, `online` y `searchText` para
restaurar sueltos —restaurar un derivado por separado deja el documento
contradiciéndose hasta el próximo guardado, y en el medio eso sale al
`events.json`—; restaurar `modalidades` recalcula los tres derivados en la misma
escritura, que es B-207 con otro campo.

**Lo que esta decisión NO resuelve:** qué significan las fechas de una modalidad
(sigue en B-224 como decisión pendiente del dueño), y si una «opción para sumarte»
de DEC-8 lleva su propia modalidad — ahí los dos ejes se multiplicarían.
## D-131 · Subir una imagen propia: path opaco, metadatos afuera antes de subir, y la miniatura para después

**Contexto.** Segunda tajada de B-167, 2026-08-27. La primera dejó la galería
aceptando **URLs de afuera**; el dueño la usó y avisó que «no estoy viendo lo de
cargar imágenes». Tenía razón: DEC-7c decidió que conviven externas y propias desde
el día uno, y las propias no existían. Esta tajada las trae, y contesta las dos
preguntas que **B-206** había dejado escritas y sin implementar.

### 1 · Cómo se sirve una imagen propia (B-206 #1)

**Decisión: `getDownloadURL()`, la opción barata — pero con dos condiciones que la
vuelven honesta en vez de resignada.**

B-206 planteaba dos caminos: un rewrite de Hosting o dominio propio (el path deja de
verse y el egreso pasa por el CDN), o `getDownloadURL()` asumiendo que path y token
son públicos **y escribiéndolo como tal**. Decía además que la primera era «la única
que cumple la promesa» del comentario de `toPublic.ts`.

Lo que cambia la cuenta es que la promesa estaba mal escrita. El comentario decía que
publicar `storagePath` «dibuja la estructura del bucket y deja probar objetos por
nombre». Con las dos condiciones de abajo no hay estructura que dibujar ni nada que
ganar probando:

1. **El path es opaco y plano.** Un solo prefijo, `imagenes/`, y el nombre del objeto
   es el id de la fila de la galería — un uuid que ya se generaba en el cliente por la
   trampa 2. `imagenes/img_0e2a-4b1f.jpg` no dice nada de la actividad, del título ni
   de la fecha. Y **no se agrupa por actividad**, que era lo intuitivo, por una razón
   dura: al subir todavía no hay actividad. Una actividad nueva no tiene id hasta que
   se guarda, y un path `actividades/{id}/…` obligaría a guardar antes de poder subir
   una imagen — justo al revés de cómo se carga una actividad.
2. **Bajo ese prefijo la lectura es pública en `storage.rules`.** El token permanente
   de `getDownloadURL()` deja de ser lo que protege el objeto, así que un token
   «filtrado» no abre nada que no estuviera abierto. Es coherente con lo que la imagen
   es: la portada que va a `og:image`.

Con eso, `storagePath` **sigue sin salir al `events.json`**, pero por lo que sí es —el
handle autoritativo con el que el panel y la Function direccionan el objeto, y que un
consumidor del JSON no usa para nada— y no por una confidencialidad que la URL
desmentía. El comentario de `toPublic.ts` se reescribió: una afirmación de seguridad
que miente es peor que no tenerla, porque se usa para decidir (la lección de B-195).

**El rewrite de Hosting queda en el BACKLOG**, y con el motivo corregido: lo que compra
es **costo y portabilidad** —egreso por el CDN, poder mudar de bucket sin reescribir las
URLs ya guardadas— no privacidad.

### 2 · Dos dueños para `storagePath`, `ancho` y `alto` (B-206 #2)

**Se implementó el arreglo tal como B-206 lo dejó escrito**, sin cambiarlo:
`CAMPOS_DE_MAQUINA_IMAGEN = ['storagePath','ancho','alto']` en
`functions/historial.js`, y `formADocumento` **enumerando** las claves de cada imagen
en vez de spreadear la fila — igual que ya hacía con
`calendarEventId: s.calendarEventId ?? null`.

Hoy el segundo escritor todavía no existe (los tres los escribe la subida del panel),
así que las dos mitades son preventivas. Se hicieron igual, y ahora, por lo mismo que
se agregaron las clases `onObject*` al descubridor de triggers: es el único momento en
que el cambio es gratis, y el día que la Function llegue el costo de haberse olvidado
es **una versión de historial y un rebuild del sitio por cada imagen optimizada**.

Un detalle que no se adivina: los tres se copian con «si está», no con `?? null`.
Firestore guardaría el `null` como valor presente, y `huboCambioDeContenido` **no
unifica ausente con `null` a propósito** (D-41), así que escribir `storagePath: null`
en toda imagen externa produciría una diferencia de contenido contra cualquier
documento anterior — o sea, una versión y un rebuild por guardado.

### 3 · Los metadatos se sacan en el panel, además de en la Function

**Es un agregado a DEC-7d, no un reemplazo.** DEC-7d le da a la Function el EXIF, la
recompresión y la miniatura. La Function sigue haciendo falta y por el motivo de
siempre: es la que **no se puede saltear**, igual que `storage.rules` frente al schema.

Pero la Function es justamente lo que esta tajada **no** trae (ver abajo), y entre una
tajada y la otra hay imágenes propias públicas. Una foto sacada con un celular lleva
las coordenadas GPS del lugar donde se sacó, y muchos talleres pasan en la casa de
alguien: publicar eso no es una optimización pendiente, es el dato personal de un
tercero en el `events.json`, y una vez publicado no se despublica. Así que el panel lo
saca ahora y la Function lo va a sacar otra vez después. Defensa en profundidad, que es
el mismo patrón que DEC-7b ya había elegido para el tamaño.

**Se saca sin recomprimir**, y esa parte sí es una decisión. La otra forma —dibujar en
un `canvas` y volver a exportar— también borra el EXIF, y se descartó por tres motivos:
pierde calidad sin que nadie lo pida; **hace que el tope de 3 MB de DEC-7b deje de
significar lo que se decidió que significara** (una foto de 8 MB entraría recomprimida
y el mensaje que empuja a recortar no aparecería nunca); y no se puede testear sin un
navegador. Recorriendo los segmentos JPEG y los chunks PNG a mano, en cambio, la
función es pura y el test verifica **sobre los bytes de salida** que el bloque `Exif`
no está y que el dato comprimido salió idéntico.

**Y la primera versión de esto tenía dos agujeros, los dos de la misma familia: una
capa confiando en lo que le decía otra.** Los encontró el `auditor-privacidad` y vale
dejarlos escritos porque el arreglo de fondo es el que hay que repetir.

*Uno.* **El tipo del archivo se creía.** El `type` de un `File` lo deriva el navegador
de la **extensión**, así que un WebP —o un HEIC— renombrado `.jpg` pasaba
`validarArchivo`, hacía que `sinMetadatos` no reconociera la firma y devolviera el
archivo **tal cual**, y engañaba también a `storage.rules`, que compara el
`contentType` que manda ese mismo cliente. Tres capas mirando el mismo dato, y el
navegador después lo renderiza igual porque para mostrar una imagen se mira la firma y
no el nombre. Se verifica la firma antes de subir (`esDelTipoDeclarado`); no puede
rechazar un archivo bueno, porque un JPEG empieza siempre con `FF D8`.

*Dos.* **«Desde SOS hasta el final son los datos comprimidos» era falso.** Muchos
celulares apendan cosas **después del EOI**: la imagen secundaria MPF de los Samsung es
un JPEG entero **con su propio APP1 y su propio GPS**; también están el MP4 de una
motion photo y el trailer `SEFH`. Copiar «hasta el final» se los llevaba puestos, o sea
exactamente lo que el módulo existe para sacar. Ahora se corta en el EOI real
(`finDelJpeg`), respetando las tres cosas que impiden buscar `FF D9` a lo bruto: el
byte stuffing, los marcadores de reinicio y los segmentos que un JPEG progresivo
intercala entre scans.

*Y el arreglo que vale más que los dos:* **un barrido sobre la salida**. Antes de
`uploadBytes` se buscan las tres marcas de metadatos en los bytes que se van a subir y,
si aparece alguna, la subida se corta con un mensaje que dice qué hacer. Es el §5
aplicado a una salida binaria: se afirma sobre el **resultado** en vez de sobre la
lista de marcadores, así que un contenedor nuevo o un trailer que todavía no vimos cae
igual, sin que nadie lo haya previsto. Falla cerrado a propósito — una foto que hoy no
se puede subir es un problema de una tarde; una foto con las coordenadas de una casa
particular en el `events.json` no se despublica.

**Consecuencia: solo se pueden subir JPG y PNG.** WebP y AVIF se siguen mostrando —una
externa la sirve su origen y no la tocamos, DEC-7d— pero no se suben, porque sus
contenedores también llevan EXIF/XMP y no hay quien se lo saque todavía. Ningún celular
saca fotos en esos formatos, así que la contra es chica y la alternativa era publicar
coordenadas. Vuelven a entrar con la Function, que recomprime todo.

### 4 · Qué NO trae esta tajada, y por qué se partió

**No trae la Function de DEC-7d**: ni la recompresión, ni la miniatura, ni el segundo
pase de EXIF. Queda en el BACKLOG con su diseño.

Se partió porque las dos mitades juntas eran demasiado para un cambio: la Function
arrastra una dependencia nativa de procesamiento de imágenes en `functions/`, el
emulador de Functions atado al de Storage, el write-back al documento y la guarda
anti-loop —escribir la miniatura en el mismo bucket re-dispara el trigger, que es la
trampa 3 con otra cara—. Y el criterio del repo es preferir **subir imágenes sin
miniatura a no subir nada**.

Lo que sí se hizo, para que la mitad que falta no pueda entrar sin su guarda:
`tests/clases-de-bug.test.ts` descubría los triggers del fuente buscando `onDocument*`
y `onSchedule`, **y nada más**. Un `onObjectFinalized` no habría entrado solo, o sea
que la promesa de la cabecera de ese archivo —«un trigger nuevo entra solo»— era falsa
justamente para el trigger más peligroso que le falta al proyecto. Se agregaron las
cuatro clases `onObject*` al descubridor. Hoy no cambian ningún resultado, y ese es el
punto: es el único momento en que agregarlas es gratis.

### 5 · Lo que se decidió en el camino

**La casilla «las imágenes subidas al panel» del modal de duplicar dejó de mostrarse.**
B-199 la había dejado apagada y con `aplica` escondiéndola, porque no podía existir una
imagen propia. Desde que puede, `aplica` daría `true` y sería una casilla que **no hace
nada**: tildarla no copia el objeto de Storage. Lo que se ofrecía como opción pasó a
`SIEMPRE_AL_DUPLICAR`, que es donde viven los hechos no negociables del duplicado. Una
casilla que miente es peor que una función que falta.

**`allow read` de Storage incluye `list`, y eso era una fuga viva.** Es la **trampa 13**
del §13, que no existía hasta este cambio. La primera versión de las reglas decía
`allow read: if true` bajo `imagenes/`, con el razonamiento de arriba: son imágenes
públicas, no hay nada que esconder. Lo que no se vio es que `read` son **dos**
operaciones, y que la segunda desarma el punto 1 de esta misma decisión: con un
`listAll(ref(storage, 'imagenes'))` **anónimo** se obtenía el bucket entero. Un path
opaco no compra nada si te dan la lista de paths — y adentro están también las fotos de
las actividades que todavía están en borrador. Ahora van separadas
(`allow get: if true`, `allow list: if esAdmin()`), con su caso en el test de
integración. **Se encontró ejecutándolo contra el emulador, no leyendo la regla**, que
es la diferencia entre el test de integración y una revisión.

**El schema acepta `http://` contra `localhost`.** El emulador de Storage sirve por
`http://127.0.0.1:9199/…`, así que sin la excepción una imagen propia subida en
desarrollo no se puede publicar ni para probar el flujo — que es exactamente lo que el
§10 pide hacer contra emuladores. Lo que la excepción habilita en producción es una URL
a `localhost`, o sea una imagen rota en la vista previa del propio panel; `data:` y
`javascript:` siguen bloqueados por el mismo `if`, que era el motivo real de esa
validación.

**No se borra nada de Storage, ni al quitar la fila ni al fallar a mitad de camino.**
Un objeto huérfano cuesta centavos y es invisible; un borrado automático no tiene
papelera de la que sacarlo, y hoy no hay ningún conteo de referencias que diga si ese
archivo lo usa otra actividad. La limpieza queda en el BACKLOG con su criterio
(**B-221**).

**Y esa decisión desactiva sola el sexto campo que B-206 le sumaba a D-124.** El ítem
advertía que un borrador de `localStorage` vive 30 días y que `sinFlagsDePublicacion`
no toca `imagenes`, así que podía volver con un `storagePath` a un objeto ya borrado.
Con «no se borra nada», ese objeto **sigue estando**: el borrador recuperado apunta a
una imagen que existe y se ve. No hizo falta agregar `imagenes` a la poda, y tampoco
subir `VERSION_BORRADOR` —la forma del formulario no cambió, `imagenes` ya estaba— que
es el criterio de D-127: se bumpea cuando hay una forma nueva que hace que lo viejo
*parezca* bueno, no cuando cambia lo que se puede escribir adentro. **Si algún día
B-221 empieza a borrar, esto se reabre**, y queda dicho en ese ítem.

---

## D-132 · La key de CI pasa a poder desplegar todo — se revierte D-119

**Contexto.** D-119, del 2026-08-25, dejó a `deploy-ci@` con tres roles de lectura y
Hosting, y asumió por escrito la contra: dos de los seis jobs de `push-main.yml`
—«Reglas e índices» y «Cloud Functions»— **no podían terminar bien nunca**. Se
anotó como B-194 y se dio por aceptado.

En tres días la contra se cobró lo suyo. El 2026-08-28 se publicó `1.5.0` y el sitio
seguía mostrando `1.4.0`: el job de reglas cortó con 403, el de Hosting tiene
`needs.firestore.result != 'failure'`, y el deploy no ocurrió. **No hubo ninguna
señal de que faltara publicar** —la corrida estaba roja "como siempre"—, así que el
rojo permanente había dejado de significar algo. Lo encontró el dueño mirando la web,
que es el peor lugar donde encontrarlo.

**Decisión.** Se le otorgan a `deploy-ci@` los roles que faltaban para que los seis
jobs terminen bien: reglas, índices, Functions (con su Cloud Run, su Cloud Build, su
Artifact Registry y su Cloud Scheduler) y `iam.serviceAccountUser` sobre las tres
cuentas de runtime. La lista completa está en
[`02-infraestructura.md`](02-infraestructura.md) § "Roles de `deploy-ci@`".

**Lo que esto cuesta, sin suavizar.** Todo lo que D-119 dijo sigue siendo cierto: con
`firebaserules.admin`, una key filtrada **hace legible todo Firestore** —borradores,
`difusion`, `online.url`, uids— porque las reglas del §5.3 son lo único que los
mantiene afuera. Y con `cloudfunctions.developer` + `run.admin` +
`iam.serviceAccountUser` puede desplegar código que corre como `calendar-sync@`. El
argumento de D-119 no se refutó: **se decidió pagarlo**, y la decisión es del dueño
del proyecto.

**Por qué se paga.** Los dos lados del intercambio no son "seguridad contra
comodidad", que sería una mala razón:

| | Con D-119 | Con D-132 |
|---|---|---|
| Radio de la key filtrada | leer lo público, publicar el sitio | reescribir reglas, desplegar código |
| Reglas en producción | las que alguien recordó desplegar a mano | las del repo, en cada push |
| Un push que toca reglas y panel | no publica el panel | publica los dos, en orden |
| Una corrida roja | el estado normal | algo pasó |

Las filas 2 y 4 son las que dan vuelta el balance. Con las reglas a mano, **lo que
protege a Firestore es que alguien se acuerde**, y ya falló una vez: el P0 de B-208
—`/actividades` legible por un anónimo— vivió en producción hasta que un auditor lo
encontró, con la regla correcta ya escrita en el repo. Un rojo que significa algo y
unas reglas que se publican solas cubren un riesgo que ocurre seguido; el radio de la
key cubre uno que requiere que la key se filtre.

**Lo que se hace en consecuencia, y no es opcional.**

- La afirmación de `07-seguridad.md` § "La key" se reescribió en el **mismo** cambio.
  Es lo que D-119 dejó atado y es la mitad del valor de esta decisión: la vez
  anterior el radio cambió y el documento no, y estuvo mintiendo una hora.
- `tests/roles-deploy-ci.test.ts` cambió de propiedad. Ya no exige "ningún rol de
  escritura" —sería exigir que D-132 no exista—, sino algo que sigue teniendo
  sentido: **mientras haya un rol de escritura declarado, el documento de seguridad
  no puede afirmar que el daño se limita a leer.** Las dos listas se siguen atando.
- El runbook de rotación de [`08-operacion.md`](08-operacion.md) pasa a tener un paso
  nuevo y ordenado segundo: **redesplegar `firestore.rules` y `storage.rules` desde
  el repo**. Antes rotar alcanzaba; ahora, hasta que eso se haga, no se sabe qué
  reglas están publicadas.

**Lo que sigue sin tener.** No se otorgó `secretmanager.secretAccessor` (ve los
metadatos, no las versiones), ni escritura de datos en Firestore, ni nada de IAM. No
es una cuenta de owner: es la que hace falta para que el workflow que ya existe
termine.

**Lo que reabriría esto.** Si el proyecto suma gente con acceso al repo, el secret
deja de tener un solo lector y el balance cambia: ahí corresponde volver a D-119 y
partir la key en dos —una de lectura para el build, otra con permiso de deploy y
`environment` con aprobación—. Está anotado como **B-225**.

## D-133 · El texto de «Suscribirse» es data testeada, y ninguna dirección se escribe en el markup

**Contexto.** B-230, 2026-08-28. `/suscribirse` es una página estática de texto: lo
natural era escribirla en el markup, como `index.astro`. Se hizo al revés — el
contenido vive en `src/lib/suscripcion.ts` y la página lo recorre — y conviene dejar
por qué, porque la alternativa era más corta.

**Qué se decidió.**

1. **El contenido va como data**, en registros tipados (`Record<IdCamino, Camino>`,
   `Record<IdAdvertencia, Advertencia>`) más una lista de orden.
2. **Ninguna URL se escribe en la página ni en sus componentes.** Todas salen de
   `src/lib/enlaces.ts` (B-228), y el test barre el markup buscando cualquier
   esquema escrito a mano.
3. **Las promesas que la página hace sobre el calendario se verifican contra la
   función que construye el evento** — el mismo módulo que consume la Cloud
   Function (`functions/calendario.js`), no una copia.

**Por qué.** Esta página no falla rompiéndose: falla dejando un camino a medias, y
todas esas formas de fallar dejan el build en verde.

| Cómo falla de verdad | Qué lo frena |
|---|---|
| se agrega un quinto camino y la página no lo muestra | el tipo obliga a que tenga contenido; la lista de orden y el test obligan a que se muestre |
| un camino queda con el botón y sin los pasos | el test exige pasos en cada uno, y en el de copiar y pegar exige que nombre dónde se pega |
| alguien pega en el markup la variante `private-` del `.ics`, que **da acceso de lectura al calendario entero** | el barrido de markup falla ante cualquier dirección escrita, y el del contenido exige que cada una sea exactamente una de las que `enlaces.ts` produce |
| el enlace `webcal:` deja de avisarle a quien no ve la pantalla que se va a abrir otra aplicación | el aviso es un campo obligatorio del tipo, y el test exige que la única acción que no es `https:` lo nombre |
| el comportamiento del calendario cambia y la página sigue prometiendo lo de antes | los cuatro tests contra `construirEvento`/`planificar` |

La última fila es la que más pesa y es la lección de **B-63**, la misma por la que
cada aviso de `src/lib/ayuda.ts` nombra el test que lo sostiene: un chequeo puede
verificar que el texto **esté**, nunca que sea **cierto**. Acá pesa más todavía,
porque este texto lo lee gente de afuera del proyecto y decide con él si espera el
link de una reunión o si se presenta a un encuentro. Se verificó reintroduciendo el
bug en las dos direcciones: sacándole la guarda de `urlPublica` al evento y dejando
en pie el evento de un encuentro cancelado. Las dos ponen la página en rojo.

**Un detalle del camino de Outlook que vale escribir.** Ese camino **no** lleva un
botón que abra la dirección del `.ics`: abrirla en el navegador **descarga un
archivo**, y ese archivo es exactamente lo que los pasos de ese mismo camino piden no
usar —importarlo copia las fechas de hoy y no vuelve a mirar nunca más—. Un botón ahí
deja el error a un toque de distancia del consejo que dice evitarlo. Va la dirección
escrita, con botón de copiar que **aparece solo si el navegador tiene portapapeles**
(sale del HTML oculto y lo muestra el script), porque un botón que no hace nada es
peor que ninguno y el texto se puede seleccionar igual.

**Lo que esto costó y se aceptó.** Un módulo y tres componentes para una página de
texto. Es más de lo que pide el tamaño de la página y menos de lo que cuesta el
primer camino que se publique sin instrucciones.

**Un hallazgo del camino, que cambió el texto.** El primer borrador decía que el
evento **nunca** trae el link de la reunión, citando el §7.4. Es falso desde D-15:
con `urlPublica: true` el link sale en la descripción, por decisión explícita del
dueño. La página dice «casi nunca» y explica el caso — y el test lo fija en las dos
direcciones, así que el día que se saque esa posibilidad, se pone en rojo y la
página puede volver a prometer «nunca».

---

## D-134 · La página es `/suscribirse` y no `/calendario`, y el bloque de la home queda escrito sin cablear

**Contexto.** B-230, 2026-08-28. [`12-sitio-publico.md`](12-sitio-publico.md) §4.5
diseñó esta página como **`/calendario`**. El encabezado del sitio (B-229, escrito
antes que las páginas justamente para que los tres frentes en paralelo no se
pisaran) ya enlaza **`/suscribirse`**, y el pie también.

**Qué se decidió.** Vale `/suscribirse`, y se anota el desvío en vez de renombrar.

**Por qué.**

- **El enlace ya publicado manda.** Cambiarlo obligaba a tocar `Encabezado.astro` y
  `PieDePagina.astro`, que tienen un solo dueño a propósito, y a hacerlo desde un
  frente que corre en paralelo con otros dos.
- **Nombra la acción y no la cosa.** «Calendario» es lo que hay del otro lado;
  «suscribirse» es lo que la persona va a hacer, y es el único de los dos que
  distingue esta página de la que solo muestra el calendario — que es, además, uno
  de los cuatro caminos de adentro.
- **El slug de una página pública es caro de mover** (trampa 10): mejor decidirlo
  antes de que se indexe, que es ahora.

**Lo que quedó pendiente y por qué no se hizo acá.** El bloque corto para la home
—`src/components/sitio/SuscribirseResumen.astro`, con el botón de Google y un enlace
a la página entera— quedó escrito y **sin cablear**: la home la construía otro
frente y este no la tocó. Era **B-231**, con el componente ya hecho para que fuera
una línea.

> **Cableado el 2026-09-01 — B-231.** `src/pages/index.astro` lo importa y lo
> renderiza abajo del listado, después de la tira de meses. La línea era una, pero
> el ítem tenía tres decisiones adentro y las tres están en la sección de la home
> de [`04-funcionalidades.md`](04-funcionalidades.md): fuera del contenedor que la
> island reemplaza —adentro lo vería solo quien tiene JavaScript apagado—, visible
> también con el listado vacío o filtrado a cero —que es cuando más sirve: la
> alternativa que se ofrece hoy es «volvé en unos días»— y a lo ancho de `main`,
> sin la sangría del riel, porque habla de la agenda entera y no del listado
> filtrado. `tests/suscribirse.test.ts` las fija, incluida la que frena la
> duplicación el día que otra página quiera el mismo bloque.
## D-135 · La ayuda y el contacto del sitio son datos derivados, no párrafos en la página

**Contexto.** `/ayuda` y `/contacto` (B-232) son las dos primeras páginas del sitio
público que son **texto y nada más**: no leen `events.json`, no tienen island, no
tocan Firestore. El camino corto era escribir los párrafos adentro del `.astro` y
listo — son dos páginas estáticas.

**Decisión.** El contenido vive en dos módulos (`src/lib/ayudaDelSitio.ts`,
`src/lib/contactoDelSitio.ts`) y la página solo lo recorre. Y lo que se puede
derivar, se deriva: el glosario de tipos y el de aranceles salen de
`opciones-base.json`, los motivos de contacto salen de `MOTIVOS_DE_CONTACTO`, y las
rutas a las que la ayuda linkea las verifica el test contra las que declara
`Encabezado.astro`.

**Por qué, y no es una preferencia de estilo.** Un texto en el marcado no se puede
verificar, y acá hay tres cosas que verificar que no se ven mirando la página:

| Riesgo | Qué lo frena |
|---|---|
| Se saca la respuesta que dice por qué el link de la reunión no se publica | la lista `OBLIGATORIAS` del test, con el motivo de cada una |
| Se agrega una categoría base y la ayuda sigue enumerando las de antes | el glosario se deriva de `opciones-base.json`: el test nombra la que falta explicar |
| Un ejemplo bien intencionado publica un link de reunión de verdad | el barrido de centinelas sobre todos los textos |

La segunda ya ocurrió dos veces en el modelo antes de que estas páginas existieran:
`feria` (B-129) y `libreria-a-la-calle` entraron como opción base después del
`CLAUDE.md`, y una lista de cinco tipos escrita a mano en la ayuda habría quedado
vieja **sin que nada fallara**. Es la clase que `05-patrones.md` llama «verificar la
clase, no la instancia»: la lista se deriva del código y lo nuevo entra solo.

**Lo que esto cuesta.** Una indirección para leer el texto: quien quiera cambiar una
frase la busca en el módulo y no en la página. Se acepta porque es exactamente el
mismo trato que ya tiene la guía del panel (`src/lib/ayuda.ts`) y por el mismo
motivo.

**Lo que NO se hizo, a propósito:** unificar los dos módulos con `src/lib/ayuda.ts`.
Comparten la forma —texto como data, testeado— y no comparten nada más: uno le habla
a quien carga actividades desde adentro del panel y el otro a quien busca un taller
desde Google. Unificarlos obligaría a que un cambio de tono en uno pase por el otro.

## D-136 · La ayuda se muestra entera, no en un acordeón

**Contexto.** 22 preguntas en una página. El reflejo es un acordeón: se ve
corto, prolijo y moderno.

**Decisión.** Todo abierto, con encabezados jerárquicos, un índice arriba y un ancla
estable por pregunta (`/ayuda#a-la-gorra`).

**Por qué.** El uso principal de una página de ayuda **no es leerla entera**: es
mandarle a alguien el link de una respuesta puntual, o caer en ella desde una
búsqueda. Las dos cosas se rompen o se degradan con un acordeón — se aterriza sobre
un título plegado — y encima hay que adivinar en cuál de los cinco grupos está la
respuesta antes de poder buscarla. Con todo abierto, el buscador del navegador
encuentra cualquier palabra y el ancla lleva al texto ya visible.

**El argumento en contra, que es real:** en un teléfono la página es larga. Se
compensa con el índice de cinco grupos arriba, que es un salto y no una lista de
20. Si algún día las preguntas se duplican, lo que corresponde es partir la
página por tema, no plegarla.

**Consecuencia de accesibilidad, y es la mitad del motivo:** sin acordeón no hay nada
que abrir, así que no hay estado, ni JavaScript, ni un patrón de `aria-expanded` que
implementar mal. La página funciona igual con JavaScript apagado, que es lo que el
§2.3 pide del sitio público.
---

## D-137 · El listado público **sí** tiene selector de orden — desvío del §6.1 del diseño

`docs/12-sitio-publico.md` §6.1 cierra la lista de filtros con una línea tajante:
«**No hay selector de orden**: no hay un segundo orden que alguien pida (¿por
precio? no hay precio; ¿por relevancia? es una lista de 40 cosas)».

El sitio construido en **B-227** tiene tres órdenes. El desvío es a pedido del
dueño, y el argumento del diseño resulta incompleto por un motivo concreto: las
dos alternativas que evaluó —precio y relevancia— son las dos que **derivan del
contenido**, y la que falta deriva de **cuándo se cargó**.

| Orden | Qué pregunta contesta | Por qué el orden cronológico no puede |
|---|---|---|
| `proxima` (**default**) | «¿qué se viene?» | — |
| `nuevas` | «¿qué se sumó desde la última vez que miré?» | una actividad cargada hoy para diciembre queda **al fondo** de la lista cronológica: es la más nueva y la última que se ve |
| `titulo` | «¿dónde estaba aquella que vi?» | volver a encontrar algo visto no tiene nada que ver con su fecha |

El recorrido C del §1 —«el que vuelve»— es exactamente el que usa los filtros, y
`nuevas` es la única forma de contestarle. Con 40 actividades el orden
cronológico ya no alcanza para eso.

**Lo que se conserva para que el desvío sea barato:**

1. **El default sigue siendo `proxima`.** El HTML que imprime el build, lo que ve
   Google y lo que ve alguien sin JavaScript no cambian: el selector es del
   cliente y arranca en el orden de siempre.
2. **La agrupación por mes se apaga con los otros dos órdenes.** Un separador
   «Septiembre» encima de una lista alfabética miente, y mentir con una etiqueta
   es peor que no tenerla. Lo decide quien llama a `agruparPorMes`, no la
   función — así se testea por separado.
3. **El orden viaja en la URL** (`?orden=nuevas`) como los filtros, y la home
   sigue canonizando a `/` sin query.

`nuevas` es la que obligó a agregar un campo a la proyección pública: ver
**D-138**.

## D-138 · `creadoEn` es público — la fecha de alta, no la de edición

Para ordenar por «Recién agregadas» hace falta un dato que hasta B-227 no salía:
cuándo se cargó la actividad. Se agrega `creadoEn` a `toPublic` y al índice, **como
`AAAA-MM-DD`**.

**Por qué es publicable.** Lo que el §5.1 mantiene afuera del creador es su
**identidad**: `createdBy`/`updatedBy` son uids, y hasta la `huellaCreador` de una
opción de taxonomía queda afuera aunque no sea un uid (D-27). *Qué día* se cargó
algo que ya es público no dice nada de nadie: no identifica, no correlaciona y no
se puede revertir a una persona. El §11.2 del diseño del sitio ya contemplaba
publicar `updatedAt` con el mismo criterio, para el `lastmod` del sitemap.

**Por qué el día y no el instante, que es la parte que se decidió mal primero.**
La versión original publicaba el ISO completo, y el `auditor-privacidad` lo marcó:
con **un solo admin**, un `events.json` con `"creadoEn":"2026-08-27T03:14:52.881Z"`
en cada actividad **no es una fecha, es la agenda de trabajo de una persona
identificada** — a qué hora carga, qué noches, en qué tandas. Es exactamente el
razonamiento por el que D-57 rechaza el hash del mail (el conjunto de admins es
**enumerable**, así que el hash se revierte probando la lista, sin importar cuán
larga sea) y por el que D-27 saca `huellaCreador` de la salida: el dato no nombra
a nadie, pero con un universo chico y conocido la desanonimización es gratis.

Y una precisión que la revisión de B-811 dejó, porque acá el número **sí** hace
falta: lo que hace que el instante de carga sea una agenda de trabajo es que
haya **un solo** admin cargando, y por eso esta frase conserva su «un solo
admin» mientras D-57 dejó de contar. Son dos argumentos distintos que se
parecían: el de D-57 no depende de la cantidad y el de acá vive de ella.

Y el único consumidor no necesitaba nada de eso: ordenar por día alcanza, y dos
actividades cargadas el mismo día desempatan por título. Vale anotar la forma del
error, porque es la que se repite: **la decisión no era «¿sale este campo?» sino
«¿con cuánta precisión sale?»**, y la primera se contestó con cuidado mientras la
segunda no se contestó nunca. La regla de siempre —se publica lo que el sitio
necesita, no lo que el documento tiene— aplica también a la precisión.

**Por qué `updatedAt` NO sale, y esto es la mitad que importa.** Son dos datos
distintos con dos consumidores distintos:

| | Qué dice | Quién lo pide |
|---|---|---|
| `creadoEn` | cuándo entró al sitio | el orden «Recién agregadas» (D-137) |
| `updatedAt` | cuándo se tocó por última vez | el `lastmod` del sitemap (§11.2 #3), que **todavía no existe** |

Publicar el segundo «porque ya que estamos» convertiría cada corrección de un
typo en «actualizado hoy», que es ruido presentado como información fresca. Y
sería publicar un campo sin consumidor, que es exactamente lo que la whitelist de
`toPublic` existe para evitar. Cuando el sitemap lo necesite va a ser una línea,
con su propia decisión.

**El default de lectura.** `aIsoSeguro` devuelve `''` con cualquier cosa que no
sea una fecha usable, y no es paranoia: un documento **recién armado por
`formADocumento`** tiene el *sentinel* de `serverTimestamp()` en `createdAt`, que
no tiene `toDate()` porque el `Timestamp` recién existe cuando el servidor lo
resuelve al escribir. Sin ese default, `toPublic` tiraba sobre un documento que el
panel produce todo el tiempo — lo agarró `tests/modalidades.test.ts` en la primera
corrida. Vacío ordena al fondo de «Recién agregadas», que es lo mismo que pasaba
antes de que el orden existiera (D-26).

Como el valor es una fecha, **el barrido de centinelas no lo puede ver** —un
`Timestamp` no lleva un centinela adentro, igual que las fechas de las modalidades
de B-224—, así que el campo tiene casos nombrados en `tests/toPublic.test.ts` y en
`tests/eventsJson.test.ts`, en las dos direcciones: que `creadoEn` salga (con el
día y sin la hora) y que la fecha de edición no. Y una celda más, que también
estaba resuelta por omisión: **la página de detalle no publica ninguna de las dos**
—no las necesita— y eso lo afirma `tests/detallePublico.test.ts` buscando los dos
valores del fixture en la salida.

## D-139 · El link de la reunión tampoco sale a la página de detalle

**Es más estricto que D-15**, y conviene tener el mapa completo de una vez porque
ahora son **seis** celdas y casi ninguna se deduce de las otras:

| Salida | ¿Sale `online.url` con `urlPublica: true`? | Por qué |
|---|---|---|
| 1a · `events.json` (proyección `toPublic`) | **sí** | D-15: el modelo tiene el flag y el formulario su casilla; ignorarlo era prometer algo que no pasaba |
| 1b · el **índice** del listado | **no** | D-129: la tarjeta no tiene botón «Unirse», y servirlo en lote en un solo GET es lo que hace barato el zoombombing |
| 1c · la **página de detalle** | **no** | **esta decisión** |
| 1d · el **JSON-LD** de esa página | **no** | §5.4 del diseño: «el HTML muestra lo que el dueño eligió; el JSON-LD no» |
| 2 · el evento de Calendar | **sí** | D-15, igual que 1a |
| 3, 4, 5 · issue, GA4, posteo | **no, nunca** | cada una por su motivo (ver `07-seguridad.md`) |
| 7 · la **cartelera** | **no** | la única que **sí** se deduce, y por construcción: proyecta el `DetallePublico` de 1c, que ya lo descartó. Agregada en B-265; lo fija el barrido de la salida 7, que corre también con `urlPublica: true` |

El argumento de D-129 para el índice era «en lote y en un solo GET». Acá es otro y
es más fuerte: **la página de detalle es la superficie que Google indexa**. Un
link de reunión en un HTML indexado no se despublica —queda en el índice, en la
caché y en cualquier scraper que haya pasado— y el link se manda al inscribirse,
que es para lo que está el botón que la página ya tiene arriba.

**La contra, dicha:** el dueño tildó una casilla que dice «publicar el link en el
sitio» y el sitio no lo publica. Es una inconsistencia entre lo que la casilla
promete y lo que pasa, y se elige a propósito el lado del que se puede volver:
mostrar el link mañana es una línea; sacarlo de Google no. Si el dueño lo quiere a
la vista, la conversación es sobre el texto de la casilla —que hoy nombra «el
sitio»— y no sobre agregar un `?.url` sin ruido. Queda anotado en **B-240**.

## D-140 · La plantilla no recibe el documento: recibe un view-model

La página de detalle (`src/pages/actividad/[slug].astro`) es la primera salida
pública que es una **página** y no un archivo de datos, y eso rompe dos cosas que
las otras cuatro daban por sentadas:

1. **Un `.astro` no se puede importar desde vitest.** No hay forma de renderizarlo
   en un test, así que el barrido de centinelas —que necesita un valor sobre el
   cual afirmar— no tenía dónde agarrarse.
2. **Una plantilla interpola.** Si tiene el documento en la mano, publicar un
   campo de más es un `{a.online.url}` que se lee bien y que nada frena.

La decisión: **la frontera de privacidad es un tipo, no la disciplina de quien
escribe la plantilla.** `src/lib/detallePublico.ts` decide, campo por campo, qué
muestra la página, y `getStaticPaths` le pasa **solo** ese `DetallePublico`. La
plantilla no tiene la `ActividadPublica` ni el documento: no puede publicar
`online.url` porque no lo tiene.

Lo que eso compra, y que ninguna otra forma daba:

| | Cómo |
|---|---|
| la salida es barrible | `tests/barrido-de-salidas-publicas.test.ts` corre sobre el view-model, con control negativo |
| la plantilla no se escapa | `tests/pagina-de-detalle.test.ts` lee el `.astro` y falla si aparece una segunda prop o el nombre de un campo privado |
| el `where` del §5.3 es testeable | `getStaticPaths` delega en `caminosDeDetalle` (`lib/contenidoDelSitio.ts`), que sí se importa desde un test de integración |

Es la cuarta proyección en serie sobre el mismo documento —`toPublic` →
`entradaDeIndice` → `opcionesPublicas` → **`detalleDeActividad`**— y como el
índice, recorta una `ActividadPublica` y no una `Actividad`: no puede publicar
algo que la frontera ya descartó, porque no lo recibe.

**El costo, dicho:** hay un tipo más que mantener, y un campo nuevo que la página
quiera mostrar hay que agregarlo en dos lugares (la proyección y la plantilla). Es
el mismo costo que `toPublic` ya paga por enumerar en vez de hacer `pick`, y por
el mismo motivo: se paga cuando se agrega algo, no cuando se filtra algo.

---

## D-141 · El sitio se llama Agenda LEH, y el color del tipo se deriva del slug

**Contexto.** El dueño lo dijo así: «el nuestro no tiene identidad ni nada», pidiendo
que el sitio se parezca a Eventbrite. La causa no era del todo estética. El nombre
estaba **decidido desde el 2026-08-27** —«Agenda LEH — Leer, Escribir, Hacer», DEC-6,
elegido justamente para desbloquear el dominio y los metadatos— y **no se había usado
en ninguna parte**: ocho lugares del sitio repetían «Agenda literaria», que es la
categoría del sitio y no su nombre. Un sitio que se presenta con su categoría no
puede tener identidad; el diseño encima de eso no la iba a dar.

**Decisión 1 — el nombre vive en un módulo y se interpola.** `src/lib/identidad.ts`
exporta `NOMBRE`, `BAJADA`, `NOMBRE_COMPLETO` y `QUE_ES`. Ocho literales sueltos son
ocho lugares donde el nombre puede quedar viejo, y ya habían quedado viejos los ocho
a la vez. `tests/identidad.test.ts` exige que toda página se titule con el nombre.

En la home el nombre va **al final** del título y las palabras que se buscan
adelante: quien tipea «taller de escritura buenos aires» no conoce el nombre todavía,
y en un resultado de Google el título se corta por la derecha.

**Decisión 2 — la dirección visual es la estructura de Eventbrite con paleta
propia.** Se adoptan sus patrones —grilla de tarjetas con portada, chips de
categoría, jerarquía fuerte, CTA fijo en móvil— y **no** su temperatura. El papel
cálido y la tinta azulada eran una decisión, no un descuido: lo que faltaba era
jerarquía y densidad, no saturación. La paleta se amplía con tres niveles de
superficie (`papel`, `crema`, `hondo`) para poder apilar una tarjeta sobre el fondo
**sin sombras**, que es lo que da el aire de plataforma genérica.

**Decisión 3 — cuando no hay imagen, la portada se genera**, con el título sobre un
color derivado del tipo. Es lo que evita el hueco gris: en este circuito muchas
actividades no van a tener foto, y una grilla con la mitad de los huecos vacíos se ve
rota. La alternativa —exigir imagen para publicar— se descartó: agrega fricción a
quien carga y frena publicaciones.

**Y el color del tipo se deriva del slug, no se elige de una tabla.** Acá está el
razonamiento que importa, porque es el que no se ve. `tipo` es una **taxonomía
autogestionada** (§4 del `CLAUDE.md`): quien carga puede crear un tipo nuevo desde la
casilla «Otro». Una tabla de siete colores escritos a mano queda vieja **el mismo
día** que alguien agregue el octavo, y el modo de falla es silencioso — el tipo nuevo
cae en un gris de descarte, sus tarjetas se ven roídas, y nada falla.

Entonces: los siete de hoy tienen tono asignado —para que «taller» sea siempre el
mismo color y la gente lo aprenda— y cualquier otro **deriva su tono del slug**, de
forma determinística y empujado para no caer a menos de 18° de un tono ya asignado.

**La luminosidad y el croma son fijos para todos los tipos**, y eso no es estética:
es lo que permite **garantizar el contraste de una sola vez**. Como varía solo el
matiz, el test no verifica los siete tipos de hoy —eso dejaría la garantía en «los
que ya vimos»— sino **los 360 tonos posibles**. El peor de los 360 da 7,21:1 contra
un piso de 4,5. O sea: la portada de un tipo que alguien invente el año que viene
está garantizada legible, y si algún día alguien aclara la banda, el test lo dice.

**Lo que esto NO decide.** El dominio sigue sin registrar, así que no hay `site`, ni
canonical, ni Open Graph, ni sitemap: es B-109 y sigue abierto. DEC-6 pedía además
decidir **qué parte del nombre va en la URL**, y sigue pendiente.

> ✅ **Las dos cosas se resolvieron el 2026-09-02.** «Qué parte del nombre va en la
> URL» es `agendaleh` —el dominio es `agendaleh.ar`— y con él se cerró B-109:
> `site`, canonical absoluto, Open Graph, sitemap, robots y `/pasadas`. Ver
> **D-165**.

## D-142 · La tarjeta pasa a grilla con portada, y cuando no hay imagen la portada se genera

**Contexto.** D-141 decidió la dirección —la estructura de Eventbrite con paleta
propia— y dejó anotado que «cuando no hay imagen, la portada se genera». Esto es esa
decisión bajada a la tarjeta, y **se desvía de dos párrafos del diseño de B-227** que
conviene dejar escritos porque siguen ahí:

> §4.2 de [`12-sitio-publico.md`](12-sitio-publico.md): «Sin imagen no hay hueco
> gris. La tarjeta sin `imagenUrl` no reserva la columna: el texto ocupa todo el
> ancho y el título sube un escalón de tamaño».
>
> §7.6: «No hay placeholder gris, ni ícono, ni iniciales. (…) La lista queda con dos
> ritmos de tarjeta, y está bien: es una lista de papel, no una grilla de Instagram».

**Eso era correcto y dejó de serlo, y el motivo es la grilla.** En una lista vertical
de una columna, una tarjeta horizontal sin la columna de la imagen se lee como otra
tarjeta: los dos ritmos conviven porque el ancho es el mismo y el ojo baja en línea
recta. En una grilla de tres columnas no hay dos ritmos posibles — las celdas tienen
el mismo alto —, así que la mitad sin portada queda como una fila de rectángulos
mochos. La alternativa que el §7.6 rechaza («ni ícono, ni iniciales») sigue
rechazada: **no se pone un placeholder, se pone una portada**.

**Qué la hace una portada y no un relleno.** Tres cosas, y las tres son
determinísticas a partir del tipo:

| Qué | Cómo | Por qué |
|---|---|---|
| el color de fondo | `colorDeTipo(slug)` | derivado del slug, no de una tabla: `tipo` es taxonomía autogestionada (§4) y una tabla de siete queda vieja el día que aparece el octavo, en silencio (D-141) |
| el cuerpo del título | `escalaDePortada`, cuatro escalones por largo | un título de una palabra y uno de doce no pueden ir al mismo cuerpo: con uno solo, el primero queda perdido en el medio del rectángulo y el segundo no entra |
| el motivo | `renglonesDePortada`, renglones de anchos derivados del **mismo tono** | le da carácter propio a cada tipo sin inventar un segundo color, y sembrarlo con `tonoDeTipo` evita una segunda derivación de «qué le toca a este slug» (clase de B-88) |

**Y el título aparece dos veces a propósito**: en la portada y en el `<h3>` del
cuerpo. No es una duplicación que se pasó por alto — es lo que hace un afiche, y un
afiche con el título es justamente lo que la tarjeta con foto también tendría. Para
lector de pantalla **no** se dice dos veces: el arte va `aria-hidden` y la foto con
`alt=""`, porque ninguno de los dos aporta nada que el texto de la tarjeta no diga
ya. Lo que sí queda **fuera** del arte es la píldora del tipo, que es información y
no decoración.

**La jerarquía del cuerpo es qué / cuándo / dónde / cuánto**, que es lo que alguien
decide mirando una tarjeta. La fecha sigue yendo primero y en Inter (§4.2), el
arancel se apoya al pie con `mt-auto` para que quede a la misma altura en toda la
fila —se compara de un barrido vertical—, y «a la gorra» se pinta con el acento
igual que «gratis»: es la mitad de los casos del circuito y no entra en el binario
gratis/pago (§4.1 del `CLAUDE.md`).

**Lo que dice la tarjeta no vive en el componente.** Está en `src/lib/tarjetaPublica.ts`,
puro y testeado, porque los componentes de React de este repo no tienen tests de
render (`docs/05-patrones.md`): una frase escrita adentro del `.tsx` no se verifica en
ninguna parte, y las frases en juego son del dominio —el verbo del ciclo cambia con el
reloj de quien mira, el orden entre «cerraron» y «cupo completo» decide si se invita a
una lista de espera que ya no existe—.

**Una columna en el teléfono sigue en pie.** El §8 dice «nada de grilla de dos
tarjetas en 375px» y eso no cambió: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`, con
un test que lo fija.

## D-143 · Los filtros de móvil: lo que se puede tener sin construir una capa modal

**Contexto.** El §8 del diseño pide una **hoja inferior** para los filtros en móvil.
**B-238** la dejó abierta con un argumento que sigue siendo bueno: una hoja es una
capa modal, y una capa modal mal hecha es peor que no tenerla —necesita trampa de
foco, `Escape`, cierre tocando el fondo, devolver el foco al abridor y `pushState`
para que el botón atrás del teléfono la cierre en vez de salir del sitio—.

**Decisión: no se construye la capa, se ataca el problema que la capa resolvía.** El
problema es medible y no necesita una hoja: cuántos píxeles hay entre el borde de
arriba y la primera tarjeta. Tres cambios, ninguno de los cuales puede salir mal:

1. **Arriba queda el buscador y una fila de botones**, nada más. «Cuándo» era un
   `select` con su etiqueta ocupando un tercio del ancho y se fue **adentro** del
   panel, que es donde viven los otros filtros y donde el contador del botón ya lo
   cuenta.
2. **El panel abierto está topeado a `65svh` con scroll propio** en el teléfono, así
   que el arranque de la grilla nunca queda fuera de la pantalla. `svh` y no `vh`:
   en un navegador móvil con barra retráctil, `vh` mide la pantalla sin la barra y el
   panel termina más alto que el hueco real.
3. **Cierra desde abajo con «Ver N actividades»** y el foco vuelve al botón que lo
   abrió. Es la parte de la hoja inferior que sí se puede tener sin ser modal: quien
   terminó de tocar chips está al final del panel, y volver arriba a buscar el botón
   es el paso que sobra.

**B-238 sigue abierto** y con su alcance recortado a lo que de verdad falta: la capa
modal y el CTA fijo del detalle.

**Y de paso, el chip elegido dejó de mentir.** B-227 lo pintaba `bg-acento/10
text-acento`, que sobre la superficie `hondo` da **4,38:1** contra un piso de 4,5 —y
se ve perfecto, que es el modo de falla de B-235 otra vez—. Ahora va lleno
(`bg-acento text-papel`, 5,59:1), que además es cómo se ve un control elegido en una
plataforma y no un link subrayado. El número lo verifica
`tests/listado-del-sitio.test.ts`, que es el chequeo que faltaba: el de B-235 barre
`src/pages` y `src/components/sitio`, mide solo `text-tinta/NN` y solo sobre `papel`,
y la grilla no cumple ninguna de las tres cosas.
---

## D-144 · La portada va arriba, y el §4.3 del diseño se desvía por una condición

**Contexto.** D-141 adoptó la **estructura** de Eventbrite, y esa estructura empieza
con la portada: imagen, después título y datos duros juntos. El §4.3 de
[`12-sitio-publico.md`](12-sitio-publico.md) decía lo contrario, y con un buen
argumento:

> **La imagen no es hero.** Un flyer vertical de Instagram como cabecera empuja la
> fecha fuera de la pantalla en un teléfono. Va en su lugar del flujo.

**El argumento sigue siendo cierto, y no se descarta: se le saca la premisa.** Lo que
empuja la fecha fuera de la pantalla no es que la imagen esté arriba — es que **su
alto lo decida la imagen**. Un flyer de 1080×1350 en una pantalla de 375px de ancho
mide 469px de alto y se come la mitad de un teléfono.

**Decisión: la portada va arriba con relación de aspecto fija** —`aspect-portada`, el
token `--aspect-portada` de B-249— y `object-cover`. El alto de la caja pasa a
depender del ancho de la pantalla y no del archivo que subió quien organiza, así que
un flyer vertical se recorta en vez de empujar. En 375px la portada mide 211px y la
ficha entra en la primera pantalla.

**La proporción sale del token y es la misma en todos los anchos, a propósito.** Es la
misma imagen que muestra la tarjeta del listado: dos recortes distintos hacen que la
foto que se veía bien en la grilla aparezca cortada al abrirla, y con la portada
generada —cuyo título va **dentro** del recorte— serían además dos tamaños de letra
para el mismo texto. Una portada más apaisada en escritorio era tentadora y se
descartó por eso: habría sido el mismo número escrito en dos componentes. Si algún día
se quiere, va como **segundo token** y no como una variante `sm:` acá.

| | Antes (§4.3) | Ahora (D-144) |
|---|---|---|
| Dónde | después de la ficha y del botón | arriba, antes del título |
| Alto | el de la imagen | el que decide `--aspect-portada` |
| Flyer vertical en 375px | 469px, la fecha se va de la pantalla | 211px, recortado |
| `loading` | `lazy` | `eager` + `fetchpriority="high"` |

El `loading` cambia con la posición y no es un detalle suelto: arriba, la portada es
el elemento más grande de la primera pantalla, y pedirla tarde retrasa justo lo que
mide un Largest Contentful Paint.

**La condición está atada, no confiada.** `tests/detalle-visual.test.ts` exige
`aspect-portada` y **prohíbe cualquier `aspect-[…]` escrito a mano**, que es la clase
y no la instancia. Una versión anterior del chequeo aceptaba cualquier proporción
—prefijada incluida—, así que dejar solo un `sm:aspect-…` lo pasaba con la caja sin
recortar **justo en el teléfono**, que es el único lugar donde el problema existe. Lo
enseñó una mutación; exigir el token lo cierra mejor, porque un token no tiene
variantes por breakpoint.

**Lo que no cambia:** sin imagen no hay hueco. El §7.6 sigue valiendo tal cual — la
página simplemente no tiene portada, y la ficha ya es lo primero. La portada generada
con el color del tipo (D-141, decisión 3) es de la **tarjeta del listado**, donde el
hueco rompe una grilla; en una página sola no hay grilla que romper. Lo que el detalle
sí toma de ahí es el **cintillo del tipo**: una barra fina y el nombre del tipo en
`colorDeTipo(slug)`, que es identidad por un dato que ya estaba.

## D-145 · El CTA fijo de móvil no lleva JavaScript, y es `fixed` y no `sticky`

> ⚠️ **El disparador de la decisión 2 ya no existe: el `body` no lleva
> `overflow-x-hidden` desde B-259 — pasó a `overflow-x: clip`.** Lo encontró el
> `auditor-documentacion`, y es **anterior** al cambio que lo encontró.
>
> Quien lea la decisión abajo va a buscar en `Base.astro` algo que no está. Qué
> queda en pie y qué no:
>
> - **La decisión sigue siendo la correcta y el CTA sigue siendo `fixed`.** No hay
>   nada que cambiar en el código.
> - **El motivo que la justificaba cambió de forma, no de fondo.** B-259 cambió
>   `hidden` por `clip` **justamente porque `hidden` crea un contenedor de scroll y
>   rompe `sticky` en silencio** — o sea que el problema que esta entrada describe
>   es el que B-259 fue a arreglar, un nivel más abajo. Con `clip`, `sticky`
>   **funcionaría**; lo que ya no hay es la urgencia de cambiar el CTA, porque
>   `fixed` anda y la barra no tiene ningún problema.
> - **El invariante condicional de abajo sigue teniendo sentido y sigue verde**,
>   pero ahora por la otra rama: `bodyRecorta` es falso. Eso es lo correcto y es lo
>   que hace que el chequeo no haya que tocarlo — está escrito como cruce y no como
>   prohibición precisamente para esto.
>
> Lo de abajo queda como estaba escrito.

**Contexto.** El §8 del diseño pedía «CTA fijo abajo en el detalle, con `pb-segura`,
**desde que el botón original sale de la pantalla**». B-238 no lo construyó y anotó
por qué: esa cláusula —«desde que sale de la pantalla»— obliga a medir el scroll, o
sea JavaScript, en la única página del sitio que tiene un presupuesto de **0 KB**.

**Decisión 1 — se cambia la regla, no la herramienta.** En el teléfono el botón del
flujo **no se pinta** (`hidden sm:block`) y la barra de abajo es el único CTA
(`sm:hidden`). Sin dos botones no hay «desde que el otro sale de la pantalla» que
calcular: hay uno y está siempre a mano. En `sm` y arriba, al revés — el botón del
flujo se ve sin scrollear y la barra sería una franja comiéndose pantalla sin motivo.

**Uno y solo uno por pantalla**, y eso no es estética: dos enlaces al mismo destino
hacen que quien escucha la página oiga el mismo botón dos veces.
`tests/detalle-visual.test.ts` cuenta las dos apariciones y exige que cada una esté
detrás de su corte.

**Decisión 2 — `fixed`, aunque `sticky` sea mejor.** `position: sticky` con `bottom-0`
al final del contenido habría sido más elegante: la barra se suelta sola al llegar al
final y el pie no necesita ningún aire extra. **No se puede usar acá:** `Base.astro`
le pone `overflow-x-hidden` al `body`, y un ancestro con `overflow` distinto de
`visible` **rompe `position: sticky`** — el elemento nunca se pega, sin error, sin
warning y sin que ningún test lo note.

Ese cruce quedó escrito como un invariante condicional y no como una prohibición:

```ts
expect(usaSticky && bodyRecorta).toBe(false);
```

Así, el día que el layout pase a `overflow-x: clip` —que recorta igual y **no** crea
contenedor de scroll—, el chequeo deja de oponerse solo y `sticky` vuelve a estar
disponible. Es lo que necesito de otro frente: `Base.astro` no es de este.

**Decisión 3 — el aire del pie va en el `<style>` de esta ruta, no en el pie.** Una
barra `fixed` tapa la última fila del pie al final del scroll, que es donde están
«Sugerir una actividad» y el Instagram. El arreglo es un `padding-bottom` en el
`body`, y va en un `<style is:global>` **de la página de detalle**: Astro empaqueta el
CSS por ruta, así que ninguna otra lo hereda. La alternativa —dárselo al pie, que es
de las cinco páginas— habría dejado 76px de aire permanente en las cuatro que no
tienen barra.

No va condicionado a que haya CTA, y el comentario lo dice: Astro extrae los `<style>`
en compilación y los sirve para la ruta entera, así que un `{hayCta && …}` daría la
impresión de no aplicarse cuando no hay botón y se aplicaría igual. Un poco de aire al
final de una página sin botón no se ve; un comentario que miente sí se paga.

**Las dos mitades solo sirven juntas** —la barra sin el aire tapa el pie, el aire sin
la barra es un hueco— así que el test las exige de a dos.

**Qué cierra y qué no.** Cierra la mitad «CTA fijo» de **B-238**. La otra mitad —la
hoja inferior de filtros de la home— **sigue abierta**, y por el motivo que B-238 ya
daba: es una capa modal, necesita trampa de foco, `Escape`, cierre tocando el fondo y
`pushState`, y nada de eso lo resuelve una regla de CSS.
## D-146 · Brutalismo editorial: la tercera dirección visual, y la que se aprobó

> ⚠️ **El punto 2 de «las tres cosas que el sistema mata de D-141» se revirtió el
> 2026-09-01 — ver D-150.** El color por tipo de actividad volvió, y con la misma
> banda de luminosidad y croma que se describe más abajo. Lo que cambió no es el
> argumento —una paleta *impuesta por el sistema* sigue sin poder tener ocho
> tintas— sino de quién es la paleta: ahora la administra el sitio desde Opciones.
> El resto de esta entrada, incluidos los otros dos puntos (la portada generada y
> la grilla que pasa a filas), **sigue vigente**.

**Contexto.** El dueño rechazó **dos** direcciones por genéricas. La segunda fue
D-141 —«la estructura de Eventbrite con paleta propia»— y su bajada a la tarjeta
(D-142), al detalle (D-144) y al CTA móvil (D-145). No se rechazó por estar mal
ejecutada: se rechazó porque *la estructura de Eventbrite es la estructura de una
plataforma*, y un sitio que se ve como una plataforma se ve como cualquier otra.

La tercera dirección la generó él en Stitch y está aprobada:
[`docs/referencias/sistema-visual.md`](referencias/sistema-visual.md) y
[`stitch-detalle.md`](referencias/stitch-detalle.md). **Se implementa, no se
rediseña.** Es un **programa impreso** —efímera cultural en risografía— y no una
plataforma: densidad antes que aire, reglas visibles antes que sombras, tintas
planas antes que degradados.

Esta entrada registra qué se implementó, **qué se le corrigió a la referencia**, y
las tres cosas que el sistema mata de la dirección anterior.

### Las tres reglas que atraviesan todo

| | |
|---|---|
| **Radio 0** | esquina viva en botones, campos y contenedores. El sistema admite 1–2px en el contenedor más externo «para imitar el redondeo de una hoja física», y **acá no hay dónde aplicarla**: el papel *es* el fondo del viewport, así que la hoja no tiene un borde exterior visible |
| **Estrictamente plano** | ninguna sombra, ningún desenfoque, ningún degradado. La profundidad sale de **superponer tintas** |
| **Tintas con nombre, no opacidades** | una opacidad es una trama de medio tono, que en una impresión a tintas planas no existe |

La tercera es la que más lejos llega, y no es estética. `text-tinta/60` da 4,49:1
contra un piso de 4,5 —cuatro centésimas que no se ven y se calculan— y es la
historia entera de B-235. Con tintas con nombre **no hay nada que calcular caso por
caso**: cada una tiene un contraste y está medido. Hoy el sitio tiene **cero**
atenuaciones de color.

### La paleta: tres tintas y dos reglas

Los valores salen del documento y están en `global.css` **en OKLCH**, porque los
chequeos de contraste parsean los tokens de ahí en vez de copiarlos — que es lo que
hace que aclarar una tinta ponga en rojo lo que dejó de alcanzar. La conversión es
exacta: cada token vuelve a su hex al redondear a 8 bits, y
`tests/sistema-visual.test.ts` lo verifica **contra la tabla del propio documento**,
así que el código y la referencia no pueden separarse en silencio.

| Token | Hex | Rol | Sobre papel |
|---|---|---|---|
| `papel` | `#fbf9f4` | el fondo. **Nunca blanco puro** | — |
| `crema` / `hondo` | `#f5f3ee` / `#e4e2dd` | las capas tonales que separan secciones | — |
| `tinta` | `#1b1c19` | el texto | 16,27:1 |
| `suave` | `#58413c` | texto secundario | 8,92:1 |
| `acento` | `#a7341c` | **la principal**: títulos, fechas, CTA | 6,33:1 |
| `azul` | `#4f6073` | lo funcional: categorías, rótulos | 6,14:1 |
| `super` | `#6c575a` | la superposición: cuerpo denso, reglas, **y el hover de toda tinta plena** | 6,34:1 |
| `borde` | `#8c716b` | **regla, nunca texto** | 4,26:1 |
| `regla` | `#e0bfb9` | regla decorativa; no llega ni al 3:1 de un borde | 1,62:1 |

**Se midió todo de nuevo, no se asumió.** Las mediciones del documento se
reprodujeron exactamente, y además se midió lo que el documento **no** cubría: cada
tinta sobre las **tres** superficies. Ahí aparece el número que importa —`azul` da
6,14 sobre el papel y **4,99 sobre `hondo`**—, o sea que el margen que sobra arriba
casi no existe abajo. Aclarar `azul` a L=0,55 lo deja en 3,74 sobre `hondo` y sigue
dando 4,60 sobre el papel: pasaría un chequeo que solo mire el papel. Por eso
`contraste-de-superficies.test.ts` mide contra las tres.

**`--color-acento-hondo` se borró.** El sistema dice que el hover de una tinta plena
es la de superposición, así que `super` hace ese trabajo. Una tinta menos que
mantener.

**Sobre `primary-container` y `tertiary-container`:** están medidos (4,55:1 con su
`on-*`, `#fffcff`, y **no** con el papel, que da 4,40 y no pasa) y **no se usaron**.
La referencia del detalle los pone en la franja de estado, la etiqueta del tipo y el
botón; acá esos tres van con `primary`, que da **6,33:1** en vez de 4,55. El motivo
es doble: la paleta es limitada por definición y sumar un cuarto terracota va en
contra, y un margen de cinco centésimas sobre el piso es una deuda —cualquier
retoque de ese tono lo tira abajo—. Es reversible en una línea si el dueño prefiere
el tono más claro.

### La tipografía: tres familias que pesan menos que las dos anteriores

**Adiós a Inter y a Lora**, que son el par por defecto de todo sitio hecho con IA y
eran la mitad de por qué esto se veía genérico.

| | antes | ahora |
|---|---|---|
| display | Lora 500;600 — 36,9 KB | **Bodoni Moda** 800 — 14,6 KB |
| títulos densos | (no había) | **Archivo Narrow** 400..700 — 18,3 KB |
| cuerpo | Inter 400;500;600 — 47,2 KB | **Public Sans** 400..700 — 26,0 KB |
| **total** | **84,2 KB** | **58,8 KB** (−30 %) |

Está **medido**, no estimado: son los woff2 del subset latin que Google sirve para
la URL exacta que emite el build. Se pasa de dos familias a tres y aun así baja,
porque Inter y Lora se bajaban como variables completos: pedir tres pesos de Inter
traía el rango entero.

Dos decisiones de peso, las dos con número:

- **El eje `opsz` de la Bodoni va fijado en 48.** Abierto cuesta 26,5 KB; fijado,
  14,6 KB. Y 48 es el punto óptico que corresponde: la Bodoni se usa entre 26px (la
  marca) y 72px (el mes).
- **No se carga la cursiva de Bodoni**, aunque `stitch-detalle.md` pide la lectura
  de un club en cursiva. Son **+17 KB** —el 29% del presupuesto— para una línea que
  aparece solo en las páginas de club de lectura y **nunca en la home**, que es la
  que recibe el tráfico. Va en Bodoni redonda y en terracota, que ya la separa del
  tema. Se revierte cambiando el `href` de la hoja de fuentes en `Base.astro`.

**`--font-serif` se borró y no se aliaseó**, y eso hay que saberlo: Tailwind trae el
suyo (`ui-serif, Georgia`), así que un `font-serif` que sobreviva de la dirección
anterior **no falla, no rompe el build y pinta Georgia** en el medio de una página
en Bodoni. Es el modo de falla más silencioso del rediseño y por eso está prohibido
por test.

### Las tres cosas que el sistema mata de D-141

**1 · La portada generada (D-142) se retira.** El listado es **puramente
tipográfico**: filas, sin foto, sin miniatura, sin portada generada. Una miniatura
de 64px de un rectángulo de color no dice nada y devuelve la textura de plataforma
que el rediseño existe para sacar. `PortadaDeTarjeta.tsx` se borró.

Se evaluaron las tres opciones. **Conservarla para la página de detalle** era la más
tentadora —no se borraba trabajo, y de hecho un bloque de tinta plena con el título
calado *es* el gesto central del sistema— y se descartó por una razón concreta: en
el detalle la portada queda **inmediatamente encima del `h1`**, así que sería el
título dicho dos veces, a dos cuerpos, en la misma pantalla. El detalle muestra la
foto cuando la hay y no muestra nada cuando no la hay, que es lo que la referencia
pide («sin foto obligatoria»).

**2 · El color derivado por tipo de actividad se retira.** D-141 daba un tono por
tipo, derivado del slug para que un tipo nuevo no cayera en un gris de descarte. El
razonamiento era bueno y la garantía estaba bien construida —contraste probado sobre
los 360 tonos posibles, no sobre los siete que existían—. Lo que cambió es la
premisa: la paleta ahora es **limitada, «como una impresión a tintas planas»**, y
siete u ocho tintas —una por categoría— es exactamente lo contrario. El sistema
además ya le asigna un lugar a la categoría: «azul tinta — texto funcional,
**categorías**».

Así que el tipo se escribe **todo en azul tinta** y lo que distingue un taller de un
club de lectura vuelve a ser la palabra. Se borraron `colorDeTipo`, `tonoDeTipo`,
`TIPOS_CON_TONO` y `contrasteSobreTipo` de `identidad.ts`, y con ellos
`escalaDePortada` y `renglonesDePortada`. **Lo que queda de D-141 es lo que valía de
fondo**: que el nombre del sitio viva en un módulo y se interpole.

**Cómo volver, si hiciera falta:** está entero en el historial
(`git show 41057d6 -- src/lib/identidad.ts src/components/publico/PortadaDeTarjeta.tsx`).

**3 · La grilla de tarjetas pasa a filas.** «Filas cronológicas en lugar de
tarjetas, separadas por una regla fina». A igual ancho entran tres veces más
actividades —la densidad que el sistema pide como principio— y **la página no pide
un solo byte de imagen**, que es la mejora de rendimiento más grande del rediseño y
salió de una decisión de diseño, no de una optimización.

### Lo que se le corrigió a la referencia, y por qué

| # | Qué traía | Cómo quedó |
|---|---|---|
| 1 | Material Symbols | **ningún icono, ninguna librería.** Un `laptop_mac` al lado de «virtual» devuelve el sitio a Google al instante. La flecha del desplegable es un triángulo de tres bordes; la X de la casilla, dos pseudo-elementos |
| 2 | la paleta Material 3 entera | solo las tintas que el documento nombra, mapeadas a los tokens del proyecto |
| 3 | el nombre del sitio y el mes, los dos a 72px | **gana el mes.** Si dos cosas son la más grande, ninguna lo es. La marca usa `marca` (26/32px), la misma Bodoni un escalón y medio abajo |
| 4 | cabecera fija de 72px | **fija solo de `sm` en adelante.** En 375px, 72px permanentes son el 12% de la única pantalla donde hay que decidir si un taller sirve. No se arregla achicándola |
| 5 | filtros como `<a href="#">` | **controles de verdad**: multi-selección, conteo por faceta y sincronización con la URL, todo conservado. Cambió la piel, no la función |
| 6 | bordes en `pt` | **px.** `0.5pt` se redondea a 0 o a 1 según el zoom y el `devicePixelRatio`: la misma regla aparece y desaparece. `1px` se ve igual en pantalla normal y en retina, y **siempre se ve** |
| 7 | «Privacidad», «Términos», «© 2024», «entrada libre» | **fuera.** Las dos páginas no existen; el año estaba mal **y no se reemplazó por el correcto** (nadie pidió una línea de copyright); y el arancel es taxonomía de `/opciones/*`, no un literal |
| 8 | la fecha entera en `label-caps` (11px) | el **bloque de fecha** lleva el día en un cuerpo propio de 28px y el resto en versalitas. En el resto del sistema `label-caps` es un *rótulo*; ahí sería *contenido*, y 11px queda por debajo del `body-sm` (12px) que el propio sistema fija como piso del contenido |
| 9 | el encuentro cancelado mostraba el tema del siguiente | cada fila usa **su** dato, y tolera que el cancelado **no tenga tema** |
| 10 | la ficha pegada con `top-24` | `top-encabezado`, del **mismo token** que da la altura de la cabecera. Un número suelto se desincroniza y no falla nada |

Las tres imágenes de relleno en `googleusercontent.com`, el `lang="en"`, el
«Suscribirse» duplicado, las clases fantasma, las `dark:` sin paleta oscura y el
`transition-all duration-0` no llegaron nunca al código.

### Lo que la referencia resolvió bien y se conserva tal cual

**El encuentro cancelado sigue visible y tachado** —baja de tinta, número y tema
tachados, y una regla que lo cruza entero— en vez de desaparecer o pintarse de rojo
de alarma. Es lo correcto: quien tenía anotado el miércoles 17 necesita **ver** que
esa fecha se movió. La regla que cruza va como pseudo-elemento, o sea decoración
pura: lo que *dice* que está cancelado es la palabra «Cancelado», que es texto.

**El material distingue con link de sin link por color y peso, sin un solo icono.**
Con link va en la tinta principal, subrayado y grueso; sin link, en gris y sin nada.
La diferencia entre «esto lo podés leer ahora» y «esto te llega al inscribirte» se
lee sin candaditos.

### Qué NO cambió, y es deliberado

- **La home imprime el listado completo en HTML desde el build** (SSG, sin JS) y la
  island lo reemplaza al hidratar. El SEO es requisito del proyecto (§2.3).
- **La página de detalle sigue sin una línea de JavaScript**: el único `<script>` es
  el JSON-LD.
- **La frontera de privacidad sigue siendo un tipo** (D-140): la plantilla recibe el
  view-model y nada más.
- **En el teléfono los filtros siguen siendo el disclosure de D-143**, con su tope
  de 65svh y el foco que vuelve al abridor. Los tres argumentos de D-143 valen en la
  pantalla chica; el riel los reemplaza **solo en escritorio**, donde hay una columna
  entera. **B-238 sigue abierta** por el mismo motivo de siempre.

---

## D-147 · Ninguna salida del sitio recorta una imagen — se retira `--aspect-portada`

**Contexto.** B-263. La página de detalle pintaba la portada con
`class="aspect-portada … object-cover"`, y `--aspect-portada` valía **16/9**. Los
flyers que de verdad se cargan son **verticales**: los dos que hay en producción
miden 720 × 826, o sea **0,87**. Con esa combinación se perdía el **51 %** de la
imagen, mitad arriba y mitad abajo.

**Y lo que se perdía no era margen.** Un flyer no es una foto: es **texto metido
adentro de un JPEG**. El título, la fecha, la sede y cómo anotarse están
tipografiados ahí. Recortar arriba y abajo se lleva exactamente los datos y deja
en pantalla la parte del medio, que suele ser la ilustración.

### Las cuatro salidas, y por qué la elegida

| Opción | Por qué no |
|---|---|
| un segundo token, para retrato | hay que **saber** que la imagen es retrato, y de una externa no se sabe. Y son dos números que mantener en vez de uno |
| `object-contain` sobre una caja de proporción fija | no recorta, pero deja el flyer vertical encogido entre dos bandas de papel **siempre**, no solo mientras carga |
| bajar el token a 3/4 | recorta menos y sigue recortando. Y rompe la foto apaisada del espacio, que es el otro uso real de la galería |
| **respetar la proporción de cada imagen, con tope de alto** | **la elegida** |

**La regla que se adopta es más fuerte que el número que reemplaza: ninguna
salida del sitio recorta una imagen.** No es «16/9 estaba mal y otro valor está
bien» — no hay proporción única que sirva a la vez para un flyer de historia, una
foto apaisada del espacio y la tapa de un libro. Cualquier caja fija con
`object-cover` recorta algo.

### Qué pasa con el motivo por el que existía el token (B-249)

B-249 creó `--aspect-portada` para que **la misma imagen no tuviera dos recortes
en dos lugares distintos**. Ese problema es real y no se descarta: se resuelve
mejor.

| | el token | lo que lo reemplaza |
|---|---|---|
| qué se comparte | un **número** | la **regla** (`claseAfiche` en `components/sitio/estilos.ts`) |
| qué impide | dos proporciones distintas | **recortar**, en cualquier página |
| qué **no** impedía | usarlo con `object-cover` en una página y `object-contain` en otra | — el `object-fit` viaja adentro de la clase |
| dónde se verifica | un aserto sobre la página de detalle | un barrido sobre **todos** los `.astro` del sitio (`tests/afiche.test.ts`) |

Con «nadie recorta», dos consumidores no pueden diferir en el recorte: no hay
recorte. Y el barrido cubre la página que se escriba el mes que viene, que el
aserto anterior —atado a un archivo— no cubría.

**No se declara un token de proporción nuevo**, y eso es parte de la decisión:
cualquier valor único vuelve a ser un recorte para alguna forma de imagen.

### El alto sí se topea, que era lo que D-144 necesitaba de verdad

El §4.3 del diseño no quería la imagen arriba porque «un flyer vertical de
Instagram como cabecera empuja la fecha fuera de la pantalla». D-144 le sacó la
premisa fijando la **proporción**; lo que en realidad hacía falta era topear el
**alto**. La diferencia importa: con proporción fija el flyer se ve cortado en
todas las pantallas; con tope de alto se ve entero en casi todas, y encogido
—nunca cortado— en las pocas donde no entra.

El tope es `max-h-[70svh]` y vive en `claseAfichePortada`, **no** en la clase
base. `svh` y no `vh` por lo mismo que el panel de filtros de D-143: con la barra
retráctil de un navegador móvil, `vh` mide de más.

**La cartelera no lleva el tope, a propósito.** Ahí no hay ficha que quede abajo:
el afiche *es* el contenido y la página se recorre scrolleando. Topear el alto en
una columna ancha dejaría el flyer flotando entre dos bandas de papel, que es
justo el aspecto que este cambio vino a sacar.

### No saber la forma de una imagen es un caso de primera clase

La proporción se reserva con `aspect-ratio` sacado de `ancho`/`alto` de **esa**
imagen (`lib/afiche.ts`). Una imagen **propia** los trae desde que se sube
(`subir-imagen.ts` los mide sobre los bytes). Una **externa** es una URL de otro
lado y DEC-7d decidió que el build no las descarga, así que su forma solo se
puede conocer en un navegador.

**Entonces el panel la mide.** La vista previa del editor ya carga la imagen;
`naturalWidth`/`naturalHeight` se leen de ahí sin pedir permiso de CORS —no son
datos de píxel— y se guardan en la fila. La medida viaja sola hasta la página
porque `formADocumento` ya copiaba `ancho` y `alto` «si están» (D-131 §2) y
`imagenPublica` ya los emitía.

**Se miden solo las filas que esta sesión escribió** —la recién agregada y
aquella a la que se le cambió la dirección— y no todas las que se ven. Medir al
cargar la vista previa de una fila **ya guardada** escribiría en el formulario
apenas se abre, y `useFormularioSucio` compara el estado contra el inicial: abrir
una actividad sin tocar nada diría «tenés cambios sin guardar» y dispararía el
autoguardado. Es la misma familia que la advertencia de D-125 sobre el id
determinístico.

Las filas viejas quedan sin medida hasta que alguien vuelva a tocarlas, y ahí
**no se reserva ninguna caja**. Es preferible a inventar una: sin `aspect-ratio`
el navegador usa la forma real al cargar y el costo es un salto de layout, una
vez; con una caja inventada el flyer queda encogido **para siempre**.

Y una medida corrupta —un `alto: 0` de un documento tocado a mano— se trata como
«no sé» y no como cero: `aspect-ratio: 720 / 0` es una caja de alto cero, o sea
la imagen desaparecida de la página con el build en verde.

---

## D-148 · La cartelera es una pared de afiches, y se arma desde el índice

**Contexto.** B-265. El flyer es el medio de difusión del circuito literario y el
sitio lo mostraba en un solo lugar —la cabecera de la página de cada actividad—,
al que solo llega quien ya decidió entrar. `/cartelera` le da un lugar propio:
todos los flyers, grandes, uno al lado del otro, cada uno enlazando a su
actividad.

Es además la otra mitad de B-264: el panel dice «sin imagen no entra en la
cartelera», y esa frase tiene que ser verdad.

### Una pared, no un carrusel

El pedido fue «en continuado», y dentro del sistema visual eso se lee como
**continuo porque no termina**, no porque se mueva. Nada de esta página avanza
solo, así que tampoco hay `prefers-reduced-motion` que respetar: no hay
movimiento que reducir. Un carrusel además **esconde** — con 30 flyers, 27
quedarían fuera de pantalla esperando que alguien toque una flecha.

### Columnas de CSS y no una grilla

Una grilla alinea filas, y con afiches de altos distintos cada fila deja huecos
debajo de los más bajos. Las columnas dejan que cada afiche mida lo que mide y
que el de abajo arranque donde terminó el anterior, que es literalmente cómo se
pega un afiche sobre una pared.

**Lo que se paga es el orden de lectura**: con columnas se lee de arriba hacia
abajo por columna y no de izquierda a derecha por fila. Se acepta porque la
lectura en orden cronológico es el trabajo de la **agenda**, que es la página de
al lado y está ordenada; acá cada afiche lleva su fecha escrita al pie.

### El número de columnas está atado a la cantidad

Hoy hay **dos** flyers. Con `columns-3` fijo, CSS reparte el alto y esos dos
quedan del ancho de un tercio de pantalla, cada uno en su columna y con la
tercera vacía: se ve como una plantilla a medio llenar, que es distinto de verse
poco. Con el tope atado a la cantidad (`columnasDeCartelera`: ≤2 → una columna
con tope de ancho, ≤5 → dos, más → tres) los dos de hoy salen grandes y uno abajo
del otro, y la pared se densifica sola a medida que se carguen.

**Con cero no se dibuja una grilla vacía.** Se dice qué es la página y se manda a
la agenda, que sí tiene contenido — el mismo criterio del §7.6 con el hueco de la
portada: no hay placeholder.

### Qué entra a la pared

- **Una imagen por actividad, la portada.** Una actividad puede tener cuatro y
  las otras tres suelen ser fotos del espacio: con las cuatro, la pared deja de
  ser una pared de flyers y pasa a ser un álbum. `portada` es justamente el flag
  de «esta es la que quiero que se vea al compartir» (D-125).
- **Solo lo que todavía va a pasar**, la misma regla que la home. Una pared de
  afiches de cosas que ya ocurrieron es un museo, y el clic lleva a una página
  que arranca con «esta actividad ya pasó».
- **Ordenado por fecha próxima, y con desempate por título.** Firestore no
  garantiza el orden de un `get()` de colección: sin desempate, dos actividades
  del mismo día pueden salir distinto en cada build y la página cambia sin que
  haya cambiado nada.

### De dónde salen los datos, y de dónde no

Del **mismo** `DetallePublico` que genera cada página de actividad, no de una
segunda proyección. Así la pared y la cabecera muestran la misma imagen por
construcción y no por coincidencia, que es la clase de B-88.

Y trae la consecuencia que importa para el §5: la frontera de privacidad ya es un
tipo (D-140) y ya está auditada, así que esta proyección solo puede **sacar**
campos. `storagePath` no está en `DetallePublico`, entonces tampoco puede estar
acá — se verificó además sobre el `dist/` construido.

**Nunca desde un listado de Storage**, y hay un test que lo prohíbe explícito. Es
la **trampa 13**: `allow list` está cerrado a propósito (`allow get: if true`,
`allow list: if esAdmin()`), y un `listAll()` traería también los flyers de las
actividades en borrador. La cartelera se arma desde el índice de lo publicado,
igual que el resto del sitio.

### El texto alternativo es `alt=""`, y eso **es** DEC-7a

DEC-7a decide **de dónde sale** el texto alternativo de una imagen —del título de
la actividad, no de un campo por imagen— y no que haya que decirlo dos veces. En
la cartelera el título está ahí abajo como texto, dentro del mismo enlace, así
que es el nombre accesible del enlace; repetirlo en el `alt` se escucharía dos
veces seguidas. D-142 ya había aplicado exactamente esto donde la imagen convive
con su título. En la página de detalle, donde la portada está sola arriba del
`h1`, el `alt` sigue siendo `Imagen de {título}`.

### Dónde entra en la navegación

**Segunda, pegada a «Agenda».** Son las dos formas de mirar lo mismo —la lista y
la pared— y quien entra por la agenda tiene que poder pasar a la otra sin buscar.
«Suscribirse», «Ayuda» y «Contacto» son de después de haber encontrado algo. El
orden está fijado en `tests/estilos-del-sitio.test.ts` porque es una decisión:
mover «Cartelera» al final la esconde detrás de tres enlaces de servicio.

---

## D-149 · El peso de la cartelera sin la Function de recompresión, con los números

**Contexto.** B-266. La cartelera es la **única** página del sitio que pide
imágenes: la home no pide ninguna desde D-146 y el detalle pide una. Así que el
presupuesto de bytes del sitio se decide ahí, y la Function que recomprime y
deriva miniaturas (**B-220**, DEC-7d) todavía no existe: hoy una imagen propia se
sirve **tal cual la subió quien organiza**, hasta 3 MB.

> **Corregido el 2026-09-02 (B-296, D-168):** el detalle pide **una si no tiene
> galería y hasta cuatro si la tiene**, no una fija. No cambia el diagnóstico de
> abajo —la cartelera sigue siendo la única página que muestra **muchas** imágenes
> a la vez, y el presupuesto por recorrido se decide ahí—, pero el peor caso **por
> página** ya no es la pared: es un detalle con cuatro imágenes. Los números de esa
> página están en D-168 §3, y el techo que se movió, en **B-300**. La premisa queda
> escrita como estaba para que D-168 se lea contra su original.

> **Cerrado del todo el 2026-09-02 (B-220, B-320).** La Function de B-220 derivó
> la miniatura que esta decisión pedía, y B-320 le puso el `srcset` que faltaba
> del lado de la plantilla. El «no se puede hacer sin B-220» de más abajo ya no
> aplica: recorrer la pared entera con las 30 imágenes de producción pasa de
> 3518,5 KB a 1032,4 KB (−71 %).

### Lo medido

Contra el emulador, con 42 actividades publicadas de la forma de las reales y
flyers de 720 × 826 como los dos que hay cargados:

| | 2 flyers (hoy) | 30 flyers |
|---|---|---|
| `dist/index.html` | 61,9 KB | 61,9 KB |
| `dist/events.json` | 59,2 KB | 63,2 KB |
| `dist/cartelera/index.html` | **8,2 KB** | **30,8 KB** |
| `<img>` en la pared | 2 (1 `eager`, 1 `lazy`) | 30 (1 `eager`, 29 `lazy`) |
| con la caja reservada | 2 de 2 | 30 de 30 |

El markup cuesta **~0,75 KB por afiche**, o sea nada. Lo que pesa son los
archivos, y ahí los números reales son 31 KB y 90 KB — **un solo flyer pesa más
que el HTML entero de la home**.

Para reproducirlo: sembrar N actividades publicadas con una imagen de 720 × 826 y
`ancho`/`alto` puestos, correr el build contra el emulador y medir `dist/`.

### El veredicto, en dos mitades

**Por pantalla se sostiene, y va a seguir sosteniéndose.** Con `loading="lazy"`
en todos menos el primero y la caja reservada por la medida de cada imagen, el
navegador baja lo que está cerca del viewport y nada más:

- en un teléfono de 390px, un afiche de 0,87 mide ~411px más ~90px de pie, así
  que entra ~1,5 en pantalla y se piden 2 o 3 → **180–270 KB**;
- en un escritorio de 1440px con tres columnas se ve una fila → **~270–360 KB**.

Eso **no crece** con el total: es lo mismo con 30 flyers que con 300.

**Por recorrido completo deja de sostenerse alrededor de los 20-25 flyers.**
Scrollear la pared entera con 30 flyers de 90 KB baja **2,6 MB**; con 42 serían
3,8 MB. Y el techo es peor que el promedio: el tope de subida son 3 MB por imagen
(DEC-7b), o sea que **un solo flyer sin recortar puede pesar más que toda la
pared medida acá**.

### Qué se hizo, y qué no se puede hacer sin B-220

Las tres palancas que existen sin variantes de imagen están puestas:
`loading="lazy"` salvo el primero, `width`/`height` más `aspect-ratio` para que
el diferido no haga saltar la página, y `decoding="async"`.

**`sizes` no está, y es a propósito: sin `srcset` no hace nada.** Un `sizes`
suelto es decoración que parece optimización. Lo que haría falta —servir la
imagen a 430px cuando la columna mide 430px— necesita **variantes**, y las
variantes son B-220.

**Conclusión: sin la Function esto se sostiene mientras la pared se recorra de a
pantallas, y no se sostiene para quien la recorra entera.** No se construye nada
más acá para taparlo: sería trabajo que se cae con 30 actividades. B-220 sube de
prioridad y el disparador queda escrito en B-266.

**Y B-220 no se implementa de paso.** Arrastra una dependencia binaria en
`functions/`, el write-back al documento y —sobre todo— la guarda anti-loop: un
`onObjectFinalized` que escribe la miniatura en el **mismo bucket** se dispara a
sí mismo, que es la trampa 3 con otra cara (trampa 12 del §13).
## D-150 · El color del tipo de actividad vuelve, y se elige desde Opciones — revierte el punto 2 de D-146

**Contexto.** D-141 le dio a cada tipo de actividad su propio tono, derivado del
slug para que un tipo creado desde «Otro» no cayera en un gris de descarte. D-146
lo retiró, y su argumento era bueno: la paleta del sistema visual es **limitada,
«como una impresión a tintas planas»**, y siete u ocho tintas —una por categoría—
es exactamente lo contrario. El tipo pasó a escribirse todo en azul tinta.

El dueño pide el color de vuelta, y con una diferencia que es la que cambia la
decisión: **quiere poder elegirlo desde la sección de opciones del panel.**

### Qué cambia respecto de D-146, y qué no

D-146 no decía «el color por tipo está mal»: decía que **una paleta impuesta por
el sistema** no puede tener ocho tintas. Eso sigue siendo cierto. Lo que cambia es
de quién es la paleta: ya no la fija el sistema visual, la administra el sitio,
igual que administra las etiquetas y los barrios. Un color por categoría elegido
por quien publica es una decisión editorial del programa, no una ampliación de la
paleta del sistema — y el sistema le asigna a la categoría un lugar propio («azul
tinta — texto funcional, **categorías**»), que es el que ahora se puede pintar.

**Lo que se paga, y hay que decirlo:** la home deja de tener tres tintas y pasa a
tener tres más una por tipo presente. Es la contradicción con la «paleta limitada»,
y es deliberada. Se acota con dos cosas: el color aparece **solo en la cajita de la
categoría** (no en el bloque de fecha, no en el título, no en el arancel) y todos
los tonos comparten luminosidad y croma, así que la página se sigue leyendo de una
pieza — varía el matiz, no el peso.

### Las tres decisiones

**1 · Se deriva del slug; lo elegido es la excepción.** `tipo` es una taxonomía
autogestionada (§4 del `CLAUDE.md`): quien carga puede crear un tipo nuevo desde la
casilla «Otro» y ese tipo aparece solo en los filtros. Si el color se asignara
**solo** a mano, el tipo nuevo nacería sin color y **nadie se enteraría** — el modo
de falla es silencioso, que es el mismo argumento con el que D-141 rechazó la tabla
de siete. Así que `tonoDeTipo(slug, elegido)` resuelve en tres escalones: lo elegido
si es elegible, el tono de arranque del tipo si lo tiene, y el derivado del slug si
no. El campo guardado (`tono`, en `/opciones/tipo`) es la excepción, no la regla.

La tabla `TONOS_DE_TIPO` de los siete tipos de hoy sobrevive como **default**, no
como fuente de verdad: existe para que los que están desde el día uno arranquen con
colores elegidos y no con siete matices repartidos por una función de hash. Puede
quedarse corta —un tipo que no esté deriva el suyo— pero no puede envejecer
nombrando tipos que ya no existen, y eso lo fija un test contra `opciones-base.json`.

**2 · El contraste no depende del gusto de quien elige.** Esta es la parte que hace
posible todo lo demás.

La derivación de D-141 fijaba la **luminosidad y el croma** y variaba **solo el
matiz**, y por eso podía garantizar los 360 tonos posibles de una vez. Un selector
de color libre destruye esa garantía: el espacio pasa de 360 valores a millones, y
la promesa se degrada a «los que alguien ya miró». Alguien elige un amarillo, el
nombre de la categoría queda ilegible, y **no falla nada**.

Así que **el selector ofrece la banda**: lo que se elige es el matiz, no el color.
`L = 0,42` y `C = 0,105` para todos, y el panel muestra doce matices con nombre —
Terracota, Ocre, Petróleo, Azul tinta, Ciruela…—. Con eso, *cualquier cosa que se
pueda elegir* pasa AA, y no hay error que explicar después.

Medido, no supuesto: `tests/color-de-tipo.test.ts` recorre **los 360** contra las
**tres** superficies del sitio (`papel`, `crema`, `hondo` — el hover de la fila es
`crema`, y medir solo contra el papel da un número optimista, que es la lección de
B-256). El peor de los 360 da **5,90:1** contra un piso de 4,5.

Y hay tres guardas más, porque la banda sola es una promesa sobre el presente:

| Guarda | Qué ataja | Dónde |
|---|---|---|
| `revisarTono` al guardar | que aflojar la banda pase en silencio: si mañana se sube la `L` para que los colores se vean más vivos, el guardado empieza a rechazar lo que dejó de alcanzar, con **el ratio y el piso** en el mensaje | `identidad.ts`, llamada desde `pintarOpcion` |
| `esTonoElegible` al leer | un `tono: 999` o un `tono: 12.5` escritos a mano en la consola de Firestore: se ignoran y se cae al derivado, que sí está garantizado | `tonoDeTipo` |
| el mismo filtro al proyectar | que un valor así llegue al `events.json` | `opcionPublica` |

El piso de `revisarTono` es un **parámetro con default** —el patrón de los límites
de `functions/rebuild.js`— y no por elegancia: con la banda de hoy la guarda **no se
puede disparar**, así que un test que no pueda subir el piso no la verifica, y
sacarle el `throw` quedaría en verde. Es exactamente lo que pasó con su default,
que se escapó a la primera pasada de mutación y terminó afirmado sobre el fuente.

**3 · Dónde se ve.** Un ajuste que no se ve en ninguna parte es una pantalla de
configuración que no configura nada. El color vuelve a **la cajita del tipo en cada
fila del listado público** —texto y borde, el mismo color en los dos, porque el
chequeo lo mide como texto (4,5:1) que es más exigente que el 3:1 de un borde— y se
muestra además en la pantalla de Opciones, al lado de cada tipo, que es donde se
elige.

Va por `style` inline y no por clase de Tailwind, y eso no es descuido: Tailwind
solo genera las clases que **ve escritas en el fuente**, así que una clase por tipo
dejaría sin color al tipo que alguien cree mañana — el mismo modo de falla
silencioso que la decisión 1 evita.

**Lo que queda afuera, con su motivo:**

| Dónde | Por qué no |
|---|---|
| la etiqueta del tipo en la cabecera del **detalle** | es la otra candidata obvia y **corresponde**; no se hizo porque `[slug].astro` y `detallePublico.ts` los está tocando otro frente en paralelo. Queda como **B-273**, y no es una omisión inofensiva: la ficha del detalle sigue pintando el tipo en `bg-azul` con un comentario que dice «es la misma que abre cada fila del listado», y esta decisión lo volvió falso. Quien navegue del listado al detalle ve la cajita saltar de color. Lo encontró el `auditor-trampas` |
| los chips del eje «Tipo de actividad» en los filtros | son controles, y su estado activo ya es `bg-acento` con el texto calado. Pintarlos de doce colores pelea con lo que el control tiene que comunicar, que es si está puesto o no |
| el bloque de fecha, el título, el arancel | el color dice «de qué categoría es esto». Extenderlo al resto de la fila lo convierte en decoración y devuelve la textura de plataforma que D-146 vino a sacar |

### Y el color de una opción base sí se puede cambiar

Los siete tipos de `/opciones/tipo` son `fijo: true`, así que la guarda del §4.3
—«las base no se editan desde la UI»— dejaría la pantalla sin nada que configurar:
no se podría elegir el color de **ninguno de los tipos que existen**. `pintarOpcion`
la saltea con una llave explícita (`tocaFijas`) y es la **única** operación que la
tiene: renombrar y borrar la siguen respetando, con un test de integración que lo
fija.

El razonamiento: lo que `fijo` protege de una opción base es su **identidad** —el
slug que puede estar cableado en la lógica, la etiqueta con la que se la reconoce—.
El matiz no es identidad, es presentación, y es justo lo que se pidió poder cambiar.

### Alternativas descartadas

| Alternativa | Por qué no |
|---|---|
| **Selector de color libre**, validando el contraste al guardar | Es la que el pedido admitía explícitamente, y funciona: se mide con `contraste.ts` y no se deja guardar lo que no pasa. Pero deja a alguien eligiendo un amarillo, viéndolo bien en el selector, y recibiendo un rechazo con un número — cuando el problema se puede **no tener**. La banda convierte «avisar del error» en «que el error no exista». La validación quedó igual, abajo, para el día que la banda se afloje |
| **Solo elección manual**, sin derivar | El tipo nuevo nace sin color y nadie se entera (§4). Es el modo de falla silencioso que D-141 ya había identificado |
| **Guardar el color entero** (`oklch(...)` o un hex) en la taxonomía | Publica en el dato lo que hoy es una función, y con eso la luminosidad se vuelve editable: la garantía de los 360 se pierde en el primer documento escrito a mano. Guardando el matiz, la banda vive en el código y el dato solo tiene la dimensión que se puede elegir |
| **Volver a la portada generada de D-142** | No se pidió, y D-146 la retiró con su propio argumento, que sigue en pie: el listado es puramente tipográfico y no pide un byte de imagen |

---

## D-151 · El arancel sube al segundo eje del sitio, y lo que no se paga va primero

**Contexto.** El pedido fue «revisar filtros para que estén los eventos gratis
(tanto web como admin)». En la web **ya estaban**: corrido contra el `events.json`
de producción con la misma función que usa la island (`chipsDe`), el eje «Arancel»
devuelve `Gratis (8)`, `A la gorra (1)` y `Arancelado (32)`. No faltaba código.

Lo que faltaba era encontrarlo, y por dos motivos que se suman.

**1 · El eje estaba tercero, detrás de «Cómo se cursa».** Eso partía el grupo de
«dónde» al medio —modalidad, precio, barrio, ciudad— cuando las tres primeras
contestan la misma pregunta y el precio no. Y en el teléfono los ejes viven detrás
del disclosure de D-143, topeado a **65svh** con scroll propio: arriba del arancel
había el select de «Cuándo» más **ocho filas de 44px** (los seis tipos y las dos
modalidades que hay en producción), así que su rótulo caía cerca de los **520px**,
por debajo del corte del panel en una pantalla de 390px. El filtro estaba y
funcionaba; había que scrollear adentro del panel para llegar. Es la forma que
tiene una funcionalidad de no existir.

**2 · Dentro del eje, «Gratis» era el segundo chip.** Los chips se ordenan por
cantidad, y en producción hay 33 arancelados contra 8 gratis: el chip que alguien
viene a buscar quedaba tapado por el que más aparece. El **§6.1 del diseño ya decía
«`Gratis` y `A la gorra` primero, siempre»** y la implementación no lo había bajado
— o sea que esto no es una idea nueva, es una línea del diseño que faltaba.

**Decisión.** `arancel` pasa al **segundo** puesto de `EJES` (después de «Tipo»,
antes del grupo de lugar), y dentro del eje los chips se ordenan **primero por si se
paga o no** y después por cantidad, como siempre. Lo decide `esSinCosto`, la misma
función con la que la fila del listado pinta el arancel con el acento: dos listas de
«lo que no se paga» son dos maneras de que una se olvide de «a la gorra», que es la
mitad de los casos del circuito (§4.1).

Con eso, en producción el eje queda `Gratis (8) · A la gorra (1) · Arancelado (32)`
y su rótulo entra sin scroll en el panel del teléfono.

**Desvío del §6.1 del diseño**, que lo ponía **quinto** «en orden de importancia»,
detrás de «Dónde». Se desvía por lo de arriba: en la lista del diseño «Dónde» es un
solo filtro y en la implementación son tres ejes, así que respetar el orden
literalmente empuja el precio ocho filas abajo. Lo que el diseño quería —que el
precio importe— se cumple mejor subiéndolo.

**Lo que el reordenamiento no cambia:** los parámetros de la URL son con nombre y no
posicionales, así que un filtro compartido por WhatsApp hace meses sigue dando lo
mismo. `ejeQueSobra` sí cambia de resultado en un empate —recorre `EJES` al revés—
y eso es una sugerencia, no un filtro.

**`SIN_COSTO` se muda a `src/lib/arancel.ts`.** Nació en `tarjetaPublica.ts`, donde
lo usaba una sola cosa; ahora lo usan tres, y no puede vivir en ninguna de ellas
porque `tarjetaPublica` importa de `listadoPublico`, que importa de
`filtrosActividades`. Un módulo puro sin dependencias, como `slugify` y `normalize`.

---

## D-152 · El panel gana el filtro de arancel — se revierte D-74

**Contexto.** D-74 eligió cinco filtros para el listado del panel y **descartó
`arancel` a propósito**, con este argumento:

> «Es un atributo de publicación, no una forma de recordar una actividad: nadie
> busca "el taller arancelado". Y su riesgo real —publicar un taller pago como
> gratuito (D-16)— se previene en el formulario, que es donde se carga, no en el
> listado.»

El dueño pide el filtro. **Eso solo no refuta el argumento**, así que —como en
D-119 → D-132— lo que corresponde no es borrar la decisión vieja sino decidir
pagarla y escribir por qué.

### El argumento de D-74 sigue siendo cierto, para la pregunta que contestaba

«Nadie busca el taller arancelado» es verdad **como búsqueda**: para volver a
encontrar una actividad que ya se vio, el arancel no es el dato con el que se la
recuerda — se la recuerda por el título, el tallerista o el barrio, que es lo que el
buscador de texto ya cubre. Ese filtro no se agrega porque D-74 se haya equivocado.

### Lo que cambió, que es la pregunta

La que se pide contestar no es «¿cuál era?» sino **«¿qué tengo publicado que sea
gratis?»**. Es de **repaso**, no de búsqueda: se hace sobre el listado entero y no
sobre una actividad, y aparece cuando alguien quiere saber si la agenda tiene
suficiente oferta sin costo, o revisar que las ocho gratis estén bien cargadas antes
de difundirlas. Esa pregunta **el buscador de texto no la puede contestar**: el
arancel no está en el `searchText` (§6, que lleva título, descripción, sede, barrio,
organizador y tallerista), y aunque estuviera, tipear «gratis» traería también las
que lo digan en la descripción.

Y hay un dato objetivo que D-74 no podía tener: **razonaba en parte sobre que «el
sitio público todavía no existe»** (lo dice en la fila de `destacado`). Hoy existe, y
el arancel es un **eje de filtro del sitio** desde B-227, y el segundo desde D-151.
Cuando el público filtra por algo, quien publica necesita poder mirar su listado por
lo mismo: si no, revisa una lista distinta de la que la gente ve.

### Qué se paga

Un desplegable más en un panel que ya tenía cinco, en una pantalla que D-74 dejó
colapsada justamente porque en 360px cinco desplegables abiertos empujan el listado
abajo del pliegue. Se acota igual que el barrio: **el filtro solo aparece si alguna
actividad tiene arancel cargado**, y sigue todo detrás del botón «Filtros» con su
contador — que ahora puede llegar a seis.

### Detalles

Va **pegado a «Tipo»** y antes de modalidad, por lo mismo que en el sitio (D-151), y
ordena con el **mismo comparador** (`primeroSinCosto`): lo que no se paga arriba. El
desempate adentro de cada grupo sí difiere y a propósito — el sitio por cantidad de
actividades, el panel alfabético como sus otros cuatro desplegables. Lo que no puede
pasar es que «Arancelado» quede arriba de «Gratis» en una pantalla y abajo en la
otra: es la misma lista mirada por dos personas que hablan entre ellas.

El filtro compara con el default de lectura puesto (`a.arancel?.tipo ?? ''`): una
actividad vieja sin el objeto cargado queda afuera de cualquier valor concreto, que
es lo correcto, y no rompe el listado entero.

### Los otros tres descartes de D-74

| Filtro | ¿Caducó el motivo? |
|---|---|
| `tags` | **A medias, y se anota** (B-274). D-74 lo descartó porque «hoy nadie cura esa lista: sin normalización de etiquetas ni UI de administración (B-05, B-06) el desplegable sería un catálogo de variantes de lo mismo. Cuando exista B-06, se reconsidera». **B-05 y B-06 existen desde hace semanas**, así que la condición que el propio D-74 puso se cumplió. Lo que sigue en pie es la otra mitad: es multivaluado y necesita un control de selección múltiple, que ninguno de los seis desplegables actuales tiene. No se agrega ahora porque no se pidió |
| `destacado` | **Sí caducó, y se anota** (B-274). Era «un booleano que hoy no consume nadie: el sitio público todavía no existe». Hoy existe y la fila del listado pinta «Destacada», así que el booleano lo consume alguien. No se agrega ahora porque no se pidió, y porque con pocas destacadas un filtro booleano compra menos que un orden |
| quién la cargó | **No.** El motivo era que el dato es un identificador de usuario y no un nombre, y que el §5.1 los mantiene fuera de todo lo que se muestre. Las dos cosas siguen igual |

---

## D-153 · El color del tipo también pinta la ficha del detalle, y ese es otro par de contraste

**Contexto.** D-150 le devolvió el color a la cajita de la categoría, pero solo en el
listado. La ficha de `/actividad/{slug}` seguía en `bg-azul` fijo, con un comentario
al lado que decía «es la misma que abre cada fila del listado: quien viene del
listado reconoce la pieza». D-150 volvió falsa esa frase el mismo día: quien navegaba
del listado al detalle **veía la cajita saltar de color**, que es exactamente lo
contrario de reconocer la pieza. Lo encontró el `auditor-trampas` al cerrar B-270 y
quedó anotado como **B-273**; la propia D-150 lo dejó escrito en su tabla de «lo que
queda afuera», con la advertencia de que no era una omisión inofensiva.

No se hizo ahí porque `[slug].astro` y `detallePublico.ts` los estaba tocando otro
frente en paralelo (las imágenes), y tocar los mismos archivos desde dos lados es
cómo se pierde trabajo.

### El color llega resuelto, porque la plantilla no puede resolverlo

`DetallePublico` gana `tipoColor: string` — el `oklch(...)` ya calculado con
`colorDeTipo`, **la misma función que usa la fila**. No es una comodidad: la página
de detalle recibe el view-model y nada más (D-140), así que no tiene las opciones en
la mano y no puede saber qué matiz se eligió. Derivarlo en la plantilla habría
significado darle acceso a la taxonomía, que es justo lo que D-140 cerró.

Va por `style` inline y no por clase de Tailwind, por lo mismo que en la fila:
Tailwind solo genera lo que **ve escrito en el fuente**, y una clase por tipo dejaría
sin color al tipo que alguien cree mañana desde «Otro».

### `tonosDelSitio()` es el único lugar del build que arma el mapa

La home lo derivaba por su cuenta (`tonosDeTipo(indice.opciones)`) y el detalle
habría necesitado el suyo. Dos derivaciones del mismo valor son dos maneras de que
una quede vieja —la clase de B-88— y acá el síntoma sería precisamente el bug que
esta decisión arregla, así que el mapa se arma **una vez**, en
`contenidoDelSitio.ts`, y lo consumen las dos pantallas.

**Sale del índice, o sea de las opciones ya filtradas por aprobación**, y esa es la
asimetría opuesta a `etiquetasDelDetalle` (D-30). Las dos mitades tienen su motivo y
conviene tenerlas juntas:

| | Qué lista | Por qué |
|---|---|---|
| la **etiqueta** del detalle | sin filtrar | D-30 — resolver no es ofrecer: una actividad publicada puede tener guardada una opción todavía pendiente, y su página tiene que poder decir «Con beca parcial» |
| el **color** del detalle | filtrada | B-273 — tiene que coincidir con el del listado, y el listado solo puede usar la filtrada: es la que viaja en el `events.json` y la que la island vuelve a leer al hidratar. Con la lista sin filtrar, un tipo pendiente pintaría el matiz elegido en el detalle y el derivado en la fila — el salto de color de vuelta, ahora **solo para los tipos pendientes**, o sea invisible |

Lo pidió el `auditor-privacidad` y quedó atado con un test de integración: un
`opciones/tipo` con un tipo pendiente que tiene matiz elegido, y la afirmación de que
el detalle pinta el derivado y **lo mismo** que la fila.

### El cuarto parámetro de `detalleDeActividad` es obligatorio, no opcional

`tonos` podría haber tenido un default `{}` y no lo tiene. Un default deja al detalle
derivando del slug mientras el listado usa lo elegido: el mismo bug, en silencio, y
**solo para los tipos que alguien pintó a mano** desde Opciones — o sea invisible
hasta que se usa la pantalla que existe para eso. Obligándolo, un llamador que se
olvide no compila.

### El par de contraste no es el mismo, y hay que medirlo aparte

Esta es la parte que no era obvia. En la fila, la cajita es **el color como texto y
borde sobre el papel**; en la cabecera del detalle es **tinta plena con el papel
calado encima**. Son dos pares distintos, y el sistema visual los tabula por separado
(`docs/referencias/sistema-visual.md`, «Y el texto calado sobre las tintas»)
justamente porque un color puede pasar en uno y no en el otro. La garantía de D-150
—los 360 matices contra las tres superficies— cubre el primero y no dice nada del
segundo.

`contrasteCaladoDelTono` (`identidad.ts`) mide el segundo, y `color-de-tipo.test.ts`
lo recorre sobre **los mismos 360** y no sobre los siete tipos de hoy: el matiz de un
tipo nuevo lo decide un slug que todavía no existe.

| Dirección | Dónde | El peor de los 360 |
|---|---|---|
| el color **como texto**, contra las tres superficies | la cajita del listado | **5,90:1** |
| el **papel calado** encima del color | la cabecera del detalle | **7,27:1** (tono 191) |

Contra un piso de 4,5. Y contra el `azul` fijo que había antes, que calado daba
**6,14:1**: el cambio no gasta contraste, lo gana.

**`revisarTono` sigue midiendo solo la dirección de texto, y no es un olvido.**
`contrasteDelTono` es el **mínimo** contra las tres superficies y `papel` es una de
las tres, así que el calado —que es el contraste contra `papel` a secas— nunca puede
dar menos. Una guarda que sumara este par rechazaría exactamente lo mismo con dos
mensajes distintos. Lo que sí se puede romper es la premisa —que el papel esté entre
las superficies del mínimo— y eso es lo que el test fija.

### La red que faltaba

**No existía ningún test que comparara el color del tipo entre las dos pantallas.**
Es la clase de B-88 —dos derivaciones del mismo valor separándose— con las dos
mitades a la vista, y por eso el bug pasó por dos cierres sin que nada fallara. Ahora
hay tres cosas:

- el caso cruzado en `color-de-tipo.test.ts`, que compara **los dos valores
  producidos** y no las dos funciones (es lo que sigue siendo cierto el día que
  alguna cambie de forma);
- el describe del calado sobre los 360;
- el guard de markup en `detalle-visual.test.ts`, gemelo del que ya tenía el listado:
  una clase de fondo sobreviviente le gana al `style` inline, y el resultado es la
  cabecera pintada de un color que no es el de su categoría.

`tono` pasa a llegar a **dos** salidas —el `events.json` y, como color ya resuelto,
la página de detalle— y el registro de caminos de una opción pasa de cuatro a cinco.
El quinto (`tonosDeTipo`) **no lee el documento**: recibe `OpcionPublica[]`, o sea la
salida de `opcionesPublicas`, así que estructuralmente no puede alcanzar
`huellaCreador`, `usos` ni `aprobada`. Es la misma herencia que hace segura a la
salida 7.

### Lo que se miró y no era el mismo bug

**El rótulo de la cartelera** (`{tipo} · {cuándo}`, en `azul`) es la otra pieza
pública que nombra la categoría, y **se deja como está**. No es la misma pieza: no es
una cajita, es una línea compuesta donde el tipo comparte renglón con la fecha, y
pintarla de la categoría pintaría también la fecha — que es exactamente lo que D-150
dejó afuera («extenderlo al resto lo convierte en decoración»). Queda anotado como
**B-275**, en P3, para que la decisión no se vuelva a discutir desde cero.

### Alternativas descartadas

| Alternativa | Por qué no |
|---|---|
| **Dejarlo en azul y arreglar solo el comentario** | Era la salida barata y B-273 la contemplaba explícitamente. Se descarta porque la tabla de D-150 ya había marcado el detalle como «la otra candidata obvia, y **corresponde**»: el problema no era el comentario, era que la pieza se comportaba distinto en dos pantallas |
| **Pasar el matiz (`tipoTono: number`) en vez del color** | Obliga a la plantilla a llamar a `colorDeTipo`, o sea a conocer la banda. Una segunda derivación del mismo color, que es la clase que este cambio cierra |
| **`tonos` con default `{}`** | Ver arriba: reproduce el bug en silencio y solo para los tipos pintados a mano |
| **Usar la lista sin filtrar, por simetría con `etiquetasDelDetalle`** | Ver la tabla de la asimetría: la simetría cómoda es el bug |
## D-158 · Se corrige la casilla, no el comportamiento: el link de la reunión sale al calendario

**B-240**, y es la conversación que D-139 dejó abierta con nombre y apellido: «la
casilla dice *publicar el link en el sitio* y el sitio no lo publica». El ítem
ofrecía dos salidas —cambiar el texto, o publicar el link en el detalle y aceptar
el riesgo—. **Se elige cambiar el texto.**

### El argumento de D-139 es asimétrico, y por eso gana

Las dos salidas parecen simétricas —«que la casilla diga la verdad» vs. «que el
sitio cumpla lo que la casilla dice»— y no lo son:

| | ¿Se puede volver atrás? |
|---|---|
| link en la **descripción del evento** de Calendar | **sí**: se destilda la casilla, el sync reescribe el evento y el link deja de estar. Quien lo copió lo tiene, pero no queda publicado en ningún lado |
| link en la **página de detalle** | **no**: es un HTML que Google indexa. Queda en el índice, en la caché de Google, en archive.org y en cualquier scrapeo que haya pasado. Sacarlo del repo no lo saca de ahí |

Publicar un link de reunión en una página indexable es **irreversible de una forma
en que ponerlo en el evento no lo es**. Entre una inconsistencia de texto —que se
arregla escribiendo— y una publicación que no se puede deshacer, se elige la que
tiene vuelta. Es el mismo criterio con el que D-139 se decidió; acá solo se lo
lleva hasta su consecuencia en la UI.

### A dónde sale de verdad, que es lo que el texto tiene que decir

**A un solo lugar: la descripción del evento de Google Calendar**
(`functions/calendario.js`, `Link: <url>`). Es donde lo ve quien está suscripto al
calendario público, y es la única salida que la casilla gobierna.

Y acá el ítem B-240 —y la primera versión de esta decisión— decían de más. Lo
encontró el `auditor-privacidad`: el ítem afirma que «el link va al `events.json`
y a la descripción del evento», y **al `events.json` no va**. La confusión está en
que D-139 tiene dos filas distintas:

| | ¿Lleva el link con `urlPublica: true`? | Qué es |
|---|---|---|
| 1a · la **proyección** `toPublic` | **sí** (D-15) | un valor en memoria del build |
| 1b · el **índice**, que es el `events.json` que se sube | **no** (D-129) | el archivo público |

`entradaDeIndice` emite `online: { plataforma }` y nada más, así que el link muere
en la proyección y nunca llega a un artefacto. Lo fija el gate del build:
`scripts/build-contra-emulador.mjs` siembra `urlPublica: true` con un centinela y
falla si aparece en `dist/events.json`.

Por eso el texto de la casilla dice «es el único lugar a donde sale» y no menciona
ningún archivo de datos. Prometer una salida que no existe es peor que un texto
vago: el arreglo natural de quien note la discrepancia es *hacer que el código
coincida con el texto*, agregándole la `url` al índice — y eso es la trampa 5
servida en lote, que es exactamente lo que D-129 cerró.

La página de detalle **no** (D-139), el índice del listado **no** (D-129), el
posteo para redes **no**, la analítica **no**, el issue de GitHub **no**. La tabla
completa de las siete salidas está en D-139.

### El texto nuevo

| Dónde | Antes | Ahora |
|---|---|---|
| la casilla (`ModalidadesEditor.tsx`) | «Publicar el link en el sitio.» | «Publicar el link en el evento del calendario, que es donde lo ve quien está suscripto.» + «Es el único lugar a donde sale. En la página de la actividad **no** aparece, ni tildado: una página que Google indexa no se despublica.» |
| el aviso al lado | zoombombing, y se queda | igual, sin tocar: sigue siendo lo que hay que saber antes de tildarla |
| la ayuda del panel (`ayuda.ts`, `link-reunion`) | «Solo sale al sitio y al evento del calendario si tildás…» | «sale en el evento del calendario público —donde lo ve quien está suscripto— y en ningún otro lado», con el porqué de que la página quede afuera |
| el campo faltante (`camposFaltantes.ts`) | «Publicar el link en el sitio» | «Publicar el link en el calendario» — es el nombre con el que hay que ir a buscarla |
| el campo «Link del encuentro» | «No se publica: se manda al inscribirse.» | «**Por defecto** no se publica: se manda al inscribirse.» — era falso con la casilla tildada |

### Lo que NO cambia, y es la mitad importante

`online.url` **sigue sin salir a la página de detalle**, ni con `urlPublica: true`.
El barrido de centinelas lo fija con su propio caso («con `urlPublica: true` el
link de la reunión TAMPOCO sale al detalle»), que además es ahora uno de los
`atadoA` del punto de la guía: si mañana alguien publica el link en el detalle, el
test se pone rojo y la guía que promete lo contrario se rompe en el mismo commit.

### Si el dueño prefiere la otra salida

La conversación queda abierta y el lugar es este documento, no un `?.url` agregado
sin ruido. Lo que hay que saber para decidirla es lo de la tabla de arriba: el
costo de publicar el link en el detalle no se paga el día que se publica, se paga
para siempre.


---

## D-159 · La heurística del §7.3 no sobrevive en producción: «estuvo publicada» se prueba por el historial

**B-110.** Una actividad cancelada conserva su página **solo si estuvo publicada
alguna vez** — una que nace y muere en `cancelado` nunca fue pública, y publicarla
ahora es filtrar un borrador por otra puerta. Eso no es un dato del modelo, y el
§7.3 del diseño proponía inferirlo: *«alguna sesión tenga `calendarEventId`: el
sync solo crea eventos de Calendar para actividades publicadas, así que su
presencia prueba que estuvo publicada»*.

### El razonamiento es correcto y el dato se borra solo

Al pasar a `cancelado`, `debeExistir` da `false` para todas las sesiones, el sync
borra los N eventos y —esto es lo que el §7.3 no tuvo en cuenta— **escribe
`calendarEventId: null` de vuelta en cada sesión**. Es `reponerIds`, y no es un
detalle de implementación: es lo que B-80 arregló, para que una edición hecha
sobre un snapshot viejo no cree un segundo evento.

Para cuando el build lee el documento, la prueba que el §7.3 pedía la borró el
propio sync. **Con esa heurística sola, B-110 no habría generado ni una página en
producción** — habría pasado todos sus tests y no habría hecho nada, que es la
peor forma de cerrar un ítem.

### Lo que sí sobrevive

`guardarVersion` (§12) guarda el documento **anterior** a cada edición de
contenido en `/actividades/{id}/versiones/{version}`. Cancelar es un cambio de
contenido —`estado` no está en `CAMPOS_DE_MAQUINA` (D-41)—, así que deja una
versión cuyo `documento.estado` es `'publicado'`. Y una actividad que nunca lo
estuvo no puede tener ninguna: es el mismo tipo de rastro que el §7.3 buscaba, en
el único lugar donde nada lo borra.

### Cómo queda `estuvoPublicada`

```
1 · ¿alguna sesión conserva su `calendarEventId`?   → sí: estuvo publicada
    (la heurística del §7.3, primera porque es gratis y a veces alcanza —
     un sync que no llegó a correr, un borrado que falló)
2 · ¿hay una versión con `documento.estado == 'publicado'`?
    `.limit(1).select()` — pregunta de existencia
```

**No se lee un solo campo de las versiones**, y eso importa: una versión es el
documento **entero** de aquel momento —`difusion`, `online.url`, uids,
`storagePath`— y nada de eso tiene por qué entrar al proceso que genera un HTML
indexado. El `.select()` sin argumentos devuelve documentos con id y nada más, y
el valor de retorno de la función es un booleano. `tests/pagina-de-detalle.test.ts`
lo fija sobre el fuente, porque es una propiedad de la **forma**: sin el
`.select()` la función devuelve exactamente lo mismo y la suite entera queda
verde.

### Lo que se paga, dicho

| | |
|---|---|
| una query por cancelada | son un puñado de documentos, y solo las canceladas la pagan. Las publicadas no leen nada nuevo |
| el build toca la subcolección `/versiones` | es el caso que `07-seguridad.md` tenía anotado como «lo que sí hay que no hacer», con la condición que pedía cumplida: la lectura queda afuera de todo lo que se proyecta |
| la retención de D-42 | 20 versiones por actividad. Editar una **cancelada** 20 veces empuja la versión publicada afuera y la página vuelve a dar 404. **Falla cerrado**, que es el lado correcto del error |
| el campo explícito sigue faltando | `publicadaAlgunaVez: boolean` es lo correcto y era la decisión 4 del §11.1 del diseño. Queda en **B-285**, y no bloqueaba: sin él, esto funciona hoy y para los documentos que ya existen — que es lo que un campo nuevo **no** puede hacer |

Esa última fila es la que decidió el orden. Un `publicadaAlgunaVez` escrito por el
panel solo sirve **hacia adelante**: una actividad ya cancelada en producción no
lo tiene, y seguiría dando 404 hasta que alguien la vuelva a guardar. El historial
funciona retroactivamente, que es donde está el problema que B-110 vino a
resolver.

### Y el estado no se proyecta

`DetallePublico` gana un `cancelada: boolean` que llega **como argumento** de
`detalleDeActividad`, no adentro de `ActividadPublica`. Es lo contrario de lo que
B-112 anticipaba —«`estado` en la proyección pública, lo necesita B-110»— y es
mejor: el único que sabe de qué query salió cada documento es el lector, `toPublic`
no gana un campo, y el `events.json` no puede publicar un estado por accidente.
B-112 se queda con `actualizadoEn`, que sigue haciendo falta para el `lastmod`.
## D-155 · Las páginas de mes se desvían del §2.2 y el §7.5 en cuatro puntos

**Contexto.** B-113, 2026-09-01. El §2.2 de [`12-sitio-publico.md`](12-sitio-publico.md)
diseñó `/agenda/{aaaa-mm}` con condiciones precisas, y las cuatro se
implementaron tal cual: solo meses vigentes, solo con **3 o más** actividades,
fuera de la navegación, y la URL que no se rompe cuando el mes termina.

Lo que sigue son los cuatro puntos donde el diseño **describe el estado final**
—dominio elegido, sitemap armado, `/pasadas` construida— y B-113 se escribió
antes de esas tres cosas. Van juntos y no en cuatro entradas justamente por eso:
tienen una sola causa, y separados alguien resuelve el primero sin darse cuenta
de que el segundo se destraba con lo mismo.

> ✅ **Y se destrabaron con lo mismo, al día siguiente: B-109 (2026-09-02).** Los
> puntos 1 y 2 de abajo dicen «`/pasadas` todavía no existe» y «no hay sitemap
> todavía», y las dos cosas existen. Lo que pasó con cada uno:
>
> - **el punto 1 se cerró como estaba previsto** —una línea en
>   `DESTINO_DEL_MES_VENCIDO`— y es **B-281**, hecho el 2026-09-02;
> - **el punto 2 quedó como este texto anticipaba**: las dos cosas conviven. La
>   vencida no entra al sitemap (`mesesEnlazables`, no `mesesDelSitio`) **y**
>   sigue emitiéndose con `noindex` para que su URL no se rompa.
>
> Los puntos 3 y 4 no dependían del dominio y siguen valiendo tal cual. Esta
> entrada no se reescribe: la predicción y su cumplimiento valen más juntos.

**1 · El aviso del mes vencido manda a `/`, no a `/pasadas`.**
`/pasadas` es parte de **B-109** y todavía no existe. Enlazarla sería poner un 404
en la única salida que ofrece la página vencida, que es peor que el problema que
esa página resuelve. El destino vive en una constante —`DESTINO_DEL_MES_VENCIDO`,
`src/lib/mesPublico.ts`— y no escrito en la plantilla, así que el día que
`/pasadas` exista el cambio es una línea; y `tests/mesPublico.test.ts` verifica
que apunte a **una ruta que el sitio sirve de verdad**, o sea que falla si alguien
la apunta a `/pasadas` antes de construirla. Queda anotado como **B-281**.

**2 · «Sale del sitemap» se implementó como `noindex`.**
No hay sitemap todavía (B-109): no hay de dónde sacar la página. El gesto
equivalente que sí existe hoy es dejar de ofrecérsela al buscador sin dejar de
responderle a quien tenga el link — que es exactamente lo que el §2.2 quiere. El
día que el sitemap exista, las dos cosas conviven: la vencida no entra al sitemap
**y** sigue con `noindex`.

**3 · La tira de la home incluye el mes en curso, no solo «los siguientes».**
El §2.2 la llama «Próximos meses». Si el mes en curso quedara afuera, su página
—que el build genera igual, porque el §2.2 lo pide— no tendría **ningún** link
interno: una página estática que solo enlaza el sitemap vale casi nada para un
buscador, y es el mismo argumento con el que el propio §2.1 justifica la
existencia de `/pasadas`. Se prefiere que la tira no se llame como el diseño la
llamó antes que dejar una página huérfana.

**4 · El subtítulo del ciclo a caballo no repite el literal del §7.5.**
El diseño da el ejemplo «4 encuentros en septiembre, del 3 al 24». Un ciclo de
ocho mostrando solo esa frase en la página de septiembre **pierde el total**, y
para quien está decidiendo si se anota a un ciclo, cuántos encuentros son es el
dato. La frase quedó «Ciclo de 8 encuentros · 4 en septiembre, del 3 al 24»: la
cabeza es el total —la misma que dice la home— y la cola es el recorte al mes.
Cuando todas las fechas caen en ese mes no se repite el número, porque «Ciclo de
4 encuentros · 4 en septiembre» hace dudar de si son cuatro u ocho. Lo decide
`cicloDelMes` (`src/lib/tarjetaPublica.ts`), que es puro y está testeado.

**Y una decisión de forma que no es un desvío, pero explica el resto.** Lo que
hace que las tres frases del mes hablen del mes no es un parámetro más en cada
una: es `recorteDelMes`, que devuelve **la misma entrada con solo las sesiones de
ese mes**. Recortando la entrada, todo lo que deriva de las sesiones —el bloque de
fecha, «ya empezó», el orden de la página— habla del mes sin que ninguna frase
tenga que enterarse. Lo único que viaja aparte es el total de encuentros, que es
justo el dato que el recorte no puede perder (punto 4).
---

## D-165 · El canónico es `agendaleh.ar`, y el dominio se escribe una sola vez

**La decisión del dueño, y la que desbloqueó la cadena entera** (B-109, DEC-6).

### Qué se decidió

**`https://agendaleh.ar`** es el canónico. El dominio se registró junto con
`agendaleh.com.ar`, y `agenda-literaria.web.app` —el nombre que Firebase le da a
todo proyecto— sigue existiendo. O sea que el 2026-09-02, medido con `curl`, había
**tres hostnames sirviendo contenido idéntico**, sin canonical y sin redirección:
contenido duplicado de manual.

Se arregló ahora porque era gratis: **todavía no había nada indexado** (no existían
ni `robots.txt` ni sitemap). Mudar un canónico después de indexar cuesta meses de
posicionamiento; antes de indexar no cuesta nada.

### Las tres cosas que hacen que la decisión se sostenga

**1 · Una sola constante.** `SITIO`, en `src/lib/rutasPublicas.ts`, es la única
aparición del dominio en todo el repo. De ella salen `site` de `astro.config.mjs`
—que la **importa**, no la copia—, el `canonical`, el `og:url`, las URLs del
JSON-LD y el `sitemap.xml`.

Son **cuatro** consumidores, y las cuatro copias fallan en silencio: un canonical
viejo hace que Google indexe otro dominio, un `og:url` viejo manda a otra parte el
link pegado en Instagram, un sitemap viejo ofrece URLs que no responden, un JSON-LD
viejo apunta el resultado enriquecido a otro sitio. Ninguna se ve mirando la
página. Es la clase de B-88 con cuatro consumidores, y por eso `tests/canonico.test.ts`
falla si el dominio aparece escrito en cualquier archivo de `src/` que no sea el
que lo define.

**2 · El canonical es absoluto.** Es lo que hace que los otros dos nombres puedan
seguir respondiendo sin costo: `agenda-literaria.web.app` **no se apaga nunca**
—Firebase no lo permite— y sirve este mismo HTML. Un canonical relativo se
resuelve contra el host que lo sirvió, así que en el espejo diría que la página
buena es la del espejo, que es exactamente el contenido duplicado que esto viene a
cerrar. Con el absoluto, los tres nombres le dicen a Google lo mismo: la buena es
`agendaleh.ar`.

**3 · Con barra final, salvo los archivos.** Medido contra producción:
`curl -I https://agendaleh.ar/cartelera` devuelve **301** a `/cartelera/`, que es
el comportamiento por defecto de Firebase Hosting con las páginas que Astro emite
como `carpeta/index.html`. Una canónica que apunta a una redirección es un aviso
en Search Console («la URL canónica alternativa es una redirección») y una entrada
de sitemap que redirige es una URL menos rastreada. Así que `rutaCanonica` agrega
la barra — y **no** la agrega cuando la ruta es un archivo de la raíz
(`/sitemap.xml`, `/robots.txt`, `/events.json`, `/version.json`), donde una barra
final es un 404.

Que los `href` internos del sitio sigan sin barra —y por lo tanto coman un 301 al
navegar— es una deuda chica y anotada: **B-293**.

> ✅ **Cerrada el 2026-09-02 — D-180.** Los `href` internos van hoy por
> `rutaCanonica` igual que la canónica, así que hay **una sola forma** de la ruta y
> un solo lugar donde darla vuelta. Se eligió eso antes que `"trailingSlash": false`
> en `firebase.json`, y el motivo está abajo.

### Lo que no se decidió acá

El **301 de `agendaleh.com.ar`** y el `www` se configuran en la consola de
Firebase, no en el repo: son acción del dueño y están escritos paso por paso en
[`08-operacion.md`](08-operacion.md) § «El dominio», junto con las dos trampas de
falla diferida que la investigación del dominio encontró (el TXT de verificación
es permanente; la renovación de NIC.ar no es automática y la delegación se apaga
el día 31).

---

## D-166 · El sitemap se genera a mano, y `updatedAt` viaja al lado de la proyección

**Decisión:** `sitemap.xml` y `robots.txt` son **endpoints propios**
(`src/lib/sitemap.ts` decide, `src/pages/sitemap.xml.ts` y
`src/pages/robots.txt.ts` serializan), no `@astrojs/sitemap`.

### Por qué no el integrador

No es por evitar una dependencia —aunque también: agregar una es una decisión que
este cambio no necesitaba tomar—. Es que el integrador arma el sitemap **de lo que
hay en `dist/`**, y lo que hay en `dist/` incluye, a propósito, todo lo que **no**
tiene que estar en el sitemap:

| En `dist/` | En el sitemap |
|---|---|
| la página de la actividad de hace dos años | no (90 días desde su última fecha) |
| la página de la cancelada de marzo | no (30 días desde su última edición) |
| la página del mes vencido | no (se emite con `noindex` para que su URL no se rompa) |
| `/admin` | no |

Son **dos preguntas distintas** —«¿esta URL responde?» y «¿le pido a Google que la
rastree?»— y confundirlas es lo que llena el índice de páginas muertas. Las reglas
de qué entra son del §5.6 del diseño y no se expresan en la configuración de un
integrador.

### La fecha de las canceladas: `updatedAt`, y como predicado

El §7.3 dice «30 días **desde que se canceló**», y *cuándo se canceló* no es un
dato del modelo (igual que «estuvo publicada alguna vez», B-285). Las tres opciones
las había razonado el propio ítem B-109:

| Fecha | Sirve | Problema |
|---|---|---|
| `updatedAt` | es la edición que la canceló, si nadie la tocó después | cualquier corrección posterior corre el reloj; y **no está en la proyección** |
| la versión de `/versiones` cuya edición cambió `estado` | es la fecha exacta | una lectura más por cancelada, y la retención de D-42 la puede podar |
| `publicadaAlgunaVez` + un `canceladaEn` | exacto y barato de leer | dos campos nuevos |

**Se eligió `updatedAt`**, con su error dicho: correr el reloj hacia adelante deja
la URL un poco más de tiempo en el sitemap, que es el lado inofensivo del error.

Y la parte que importa: **no se agregó a la proyección.** `toPublic` deja
`updatedAt` afuera a propósito —publicar una fecha de modificación convierte cada
corrección de un typo en «actualizado hoy»— y `07-seguridad.md` promete que no sale
a ninguna salida. Así que el dato lo lee **el lector** (`contenidoDelSitio.ts`),
que es el único que ve el documento crudo, y viaja **al lado** de la proyección en
un mapa `slug → ISO` (`canceladasEditadasEn`). Es el mismo patrón con el que B-110
resolvió la bandera `cancelada`: lo decide quien tiene el dato, y se pasa como
argumento en vez de agregarle un campo a la frontera de privacidad.

Lo que hace que esto **no** agrande la superficie pública es que la fecha es un
**predicado y no un dato de salida**: decide si la URL entra al sitemap y no se
emite en ninguna parte. El sitemap va **sin `lastmod`** —estampar la fecha del
build en las N entradas le enseña a Google que nuestras fechas mienten, y a partir
de ahí deja de mirarlas—, así que `updatedAt` sigue sin salir. El `lastmod` de
verdad necesita **B-112**, y el test lo fija para que agregarlo sea una decisión.

### Y `robots.txt` es un endpoint por la misma razón que todo lo demás

Un archivo en `public/robots.txt` habría sido la segunda copia del dominio: su
línea `Sitemap:` lleva la URL absoluta. La que quede vieja el día que el dominio
cambie apunta el sitemap a un host que no responde, sin que nada falle de este
lado.

Sobre `/admin` hay una sutileza que conviene tener escrita: **el `Disallow` no
reemplaza al `noindex` de la página**. Un `Disallow` impide el rastreo, y por eso
mismo impide *leer* el `noindex`, así que Google puede listar una URL bloqueada si
alguien la enlaza («indexada aunque bloqueada»). Se acepta porque `/admin` no está
enlazada desde ninguna página pública y lo que se gana es que ningún rastreador
baje el bundle del panel; si algún día apareciera indexada, la respuesta es
**sacar el `Disallow`** y dejar el `noindex`, no agregar nada.

---

## D-167 · `/pasadas` sin atenuar y sin buscador — dos desvíos del §4.5

**Decisión:** la página del archivo se construyó con las filas **iguales** a las
del listado y **sin** buscador, contra las dos cosas que el §4.5 pedía («mismas
tarjetas, atenuadas… sin filtros salvo la búsqueda»).

**1 · Sin atenuar, porque el sistema visual lo prohíbe.** El §4.5 se escribió
antes del rediseño de D-146, cuyo tercer principio es «tintas con nombre, no
opacidades: una opacidad es una trama de medio tono, y además es por donde se cae
el contraste» (B-235). Atenuar cuarenta filas sería bajarle el contraste a la
página entera.

Y no hace falta: la fila **ya** distingue una pasada, con la herramienta que el
sistema sí da. El bloque de fecha va en `super` y no en terracota —«el terracota
es la tinta de lo que se puede hacer, y un bloque terracota en algo que ya pasó
promete una acción que no existe»— y dice «Pasó» en vez de la fecha. La distinción
está, sin tocar el contraste de nadie.

**2 · Sin buscador, porque es un cambio de la island.** La búsqueda del sitio es
la island de la home, que filtra `vigentesDelIndice` — o sea el índice de lo
**vigente**, que por definición no incluye una pasada. Enseñarle un modo nuevo es
un cambio de la island y de su contrato con el `events.json`, no de esta página.
Queda como **B-292**; mientras tanto la página enlaza la búsqueda de la agenda,
que es lo que sí existe.

**Lo que sí se cumplió del §4.5, palabra por palabra:** la cabecera («Lo que ya
pasó. Muchas de estas actividades se repiten: si te interesa una, seguí a quien la
organiza»), la agrupación por mes y el orden de más reciente a más antiguo.

**Y una razón de ser que el diseño no le daba.** El §2.1 justifica `/pasadas`
porque «ninguna página de detalle puede quedar huérfana». Con B-109 eso se volvió
literal y medible: la entrada del sitemap de una pasada **vence a los 90 días**,
así que a partir de ese día esta página es el **único** link interno que la
apunta. Por eso se enlaza desde el pie de todas las páginas y no desde una sexta
pestaña del encabezado: alcanza un link permanente, y una pestaña le daría a un
archivo el mismo peso que a la agenda.

El invariante que lo sostiene está en un test: **la home y `/pasadas` parten en
dos el conjunto de las publicadas** — ninguna en las dos, ninguna en ninguna.

---

## D-168 · Las secundarias del detalle son decorativas, y la cuenta se dice una vez en el encabezado

**Contexto.** B-296. La página de detalle hacía `detalle.imagenes[0]` y pintaba
**una sola** imagen. No era un olvido: se decidió así al escribir la página, con
el argumento de que «la actividad tiene una portada opcional» (la corrección 1 de
[`referencias/stitch-detalle.md`](referencias/stitch-detalle.md), que sacaba una
grilla de tres fotos de relleno). Lo que cambió es el dato: hay galerías cargadas
y esas imágenes **no se veían en ninguna salida del sitio**.

**Medido contra producción el 2026-09-02**, leyendo Firestore, 46 publicadas:

| Imágenes | Actividades |
|---|---|
| 0 | 16 |
| 1 | **26** |
| 2 | 3 |
| 3 | 1 |

Las 30 imágenes son **todas propias** (Firebase Storage); no hay ni una externa.

**Eso decide la forma antes que cualquier consideración estética: el caso normal
es una sola imagen.** Una galería que se ve bien con tres y rara con una está mal
resuelta, porque con una es el 87 % de las páginas que tienen imagen. De ahí la
primera decisión, que es la que ningún markup deja ver: **con una sola imagen la
sección no existe en el HTML** — ni el encabezado, ni un hueco, ni una segunda
copia de la portada. La página de las 26 es la de antes.

### 1 · El texto alternativo, que es el problema real

DEC-7a (**D-125**) decidió que hay **un solo campo opcional** por imagen —el
epígrafe— y que el texto alternativo sale del **título de la actividad**. Fue una
decisión de accesibilidad tomada a propósito, con su contra asumida por escrito:
«las cuatro imágenes de una actividad comparten el mismo alternativo, que para un
lector de pantalla es repetición».

Con una imagen eso funciona y es lo correcto: «Imagen de *Usted está aquí*»
describe el afiche mejor que el «foto» que produce un campo obligatorio en un
panel de una persona. **Con tres, el mismo alt tres veces es peor que no
tenerlo**: se anuncia lo mismo tres veces seguidas y no se distingue ninguna de
las tres.

B-296 dejó las cuatro salidas escritas. La elegida y por qué las otras no:

| Salida | Por qué no |
|---|---|
| el epígrafe, cuando está, es el alt | **es el que menos hace de los cuatro, y eso está medido**: de las 4 imágenes secundarias que hay en producción, **ninguna** tiene epígrafe cargado. O sea que hoy describiría cero imágenes y dejaría igual el caso «sin epígrafe», que hay que decidir de todas formas. Y donde sí hubiera epígrafe, ponerlo en el `alt` **además** del `figcaption` lo hace anunciar dos veces |
| enumerar: «Imagen 2 de 3 de *X*» | dice la misma frase tres veces para transmitir un dato —cuántas hay— que se dice una sola vez. Y describe la **estructura de la página**, no la imagen: no hay nada ahí que sirva para decidir si ir al taller |
| un campo de texto alternativo por imagen | es lo correcto en abstracto y **reabre DEC-7a**, que lo descartó explícitamente. No es una decisión de implementación: es del dueño. Queda anotada en **B-301** |
| **las secundarias son decorativas (`alt=""`), y la cuenta va en el encabezado** | **la elegida** |

**La decisión, en tres reglas:**

1. **La portada conserva su alt del título.** Es una sola, es el afiche, y es la
   que alimenta el `og:image`. DEC-7a no se toca donde funciona.
2. **Las secundarias van con `alt=""`.** Es lo que declara «decorativa», y es
   honesto: la información con la que se decide ir —qué, cuándo, dónde, cómo
   anotarse— está en el texto de la página, y de esas fotos no tenemos nada que
   decir que no sea el título que la portada ya dijo.
3. **Lo que se calla en el `alt` lo dice el `<h2>`, una vez y en prosa:** «Dos
   imágenes más» (`rotuloDeGaleria`, en `lib/afiche.ts`).

**La tercera es la que hace aceptables a las otras dos**, y es lo que separa esta
decisión de «no poner alt y listo». Sin encabezado, `alt=""` en todas deja el
grupo entero fuera del árbol de accesibilidad: quien escucha la página no se
entera de que hay más imágenes, y no puede ni saber que no se está perdiendo
nada. Con el encabezado se entera, se entera **una vez**, y se entera en una
frase escrita por una persona en vez de un contador. Es la salida de enumerar,
subida un nivel: del `alt` de cada imagen al nombre del grupo.

Y el número va en palabras —«Una», «Dos», «Tres»— porque es un encabezado de
sección al lado de «Material» y «Quién lo da». El texto vive en `lib/` y está
testeado, por lo mismo que el de «Suscribirse» (**D-133**): un rótulo escrito en
la plantilla no tiene forma de probar que diga «Una imagen más» y no «1 imágenes
más».

**El epígrafe es el `figcaption` de su imagen y nunca el `alt`.** Cada secundaria
es su propia `<figure>`, así que el pie queda atado a la imagen que describe y no
suelto debajo de la fila; y como el `figcaption` ya lo lee un lector de pantalla,
copiarlo al `alt` solo agrega una repetición. Encima el `figcaption` lo ve **todo
el mundo**, que es más de lo que consigue un `alt`.

**Lo que esta decisión renuncia, dicho explícito:** una foto secundaria con
contenido —la fachada del lugar, la tapa del libro— no se describe. Es la contra
de la salida elegida, y es lo que el dueño tiene que mirar (B-301).

### 2 · La forma: al final del contenido, en grilla, y sin recortar

**Va al final de la columna de contenido, antes del colofón «Organiza», y no
debajo de la portada.** Tres razones que apuntan al mismo lugar:

1. **La pregunta de la página se contesta arriba.** El recorrido mayoritario cae
   desde Google o Instagram y pregunta «¿esto me sirve y todavía puedo entrar?»
   (§1 del diseño). Una tira de fotos entre la portada y la descripción empuja la
   respuesta hacia abajo justo en el teléfono, donde la portada ya puede medir
   70svh.
2. **`loading="lazy"` solo sirve si de verdad están abajo.** No es una promesa: es
   una pista que el navegador atiende según la distancia al viewport. Pegadas a la
   portada entran en la primera pantalla de un escritorio y se piden igual. **La
   posición es parte de la optimización, no una preferencia de diseño**, y por eso
   hay un test que la fija.
3. **Son de apoyo, y el orden lo dice.** El afiche es la portada; las secundarias
   reales son fotos del espacio o de ediciones anteriores. Arriba las ascendería a
   algo que no son.

**Grilla de dos columnas, tres en `sm` cuando son tres** (`CLASES_DE_GALERIA` en
`components/sitio/estilos.ts`, con el tope en `columnasDeGaleria`). Dos cosas que
se pueden discutir mirando esas dos piezas:

- **Con una sola secundaria son dos columnas y no una**, o sea media columna de
  ancho. A ancho completo la página tendría dos imágenes protagonistas y ninguna
  portada. Y una sola secundaria es el caso frecuente: 3 de las 4 actividades con
  galería tienen exactamente dos imágenes.
- **Grilla acá y columnas de CSS en la cartelera** (**D-148**), y no es
  inconsistencia. Allá una fila de afiches de altos distintos deja huecos debajo
  de los más bajos, y las columnas lo resuelven; acá la fila tiene dos o tres
  elementos y **una sola línea**, así que no hay «debajo» que rellenar, y la
  grilla da lo que las columnas no dan: cada celda mide lo mismo de ancho, o sea
  que dos imágenes de formas distintas salen a la misma escala en vez de una
  grande y una chica según cómo CSS reparta el alto.

**Ninguna se recorta, y esa era la parte difícil** (**D-147**). Tres imágenes de
proporciones distintas sin recortar y sin que la página quede a los saltos se
resuelve con lo que ya estaba: `claseAfiche` trae `object-contain` y cada imagen
reserva **su** caja con `estiloDeAfiche(imagen)` desde su `ancho`/`alto`. Las tres
imágenes de «Usted está aquí» son cuadrada (1024 × 1024), apaisada (1408 × 768) y
apaisada chica (548 × 364) — el caso que rompe una caja fija, y el que el gate
mecánico siembra.

**Y la celda no lleva el `max-h-[70svh]` de `claseAfichePortada`**, a propósito:
en una celda que mide la mitad o un tercio de la columna, el ancho ya limita el
alto. El tope además dejaría una foto vertical encogida entre dos bandas de papel,
que es el aspecto que B-263 vino a sacar.

### 3 · El peso, con los números, y el techo que se movió

La Function que recomprime (**B-220**, DEC-7d) no existe, así que una imagen
propia se sirve **tal cual la subió quien organiza**. Medido el 2026-09-02 con el
`Content-Length` real de las 30 portadas de producción: mediana **92,6 KB**, p90
**124,2 KB**, máximo **1091,5 KB**.

Las cuatro páginas que ganan imágenes, con los bytes exactos:

| Actividad | Portada | Secundarias | Total | Delta |
|---|---|---|---|---|
| 2do Festival Literario San Isidro | 106,8 KB | 107,5 KB | 214,3 KB | +107,5 KB |
| Desayuno epistolar | 60,9 KB | 51,0 KB | 111,9 KB | +51,0 KB |
| Taller de cuento (Lamberti) | 34,0 KB | 96,8 KB | 130,8 KB | +96,8 KB |
| **Usted está aquí** | **1091,5 KB** | 1808,5 + 326,7 KB | **3226,7 KB** | **+2135,2 KB** |

El markup no cuesta nada: medido sobre `dist/`, dos secundarias agregan **867 B**
en crudo y **165 B gzippeados**, o sea ~83 B por imagen. Es el mismo orden que
D-149 midió para la cartelera.

**El veredicto, en tres mitades.**

**Las 42 páginas que no ganan imágenes no cambian un byte**, y son la enorme
mayoría: 16 sin imagen y 26 con una.

**Tres de las cuatro se sostienen sin discusión.** +51 a +108 KB, por debajo de la
mediana de una sola portada, diferidas y al final de la página.

**La cuarta no se sostiene — y no se sostiene ya hoy, sin galería.** «Usted está
aquí» tiene una portada de **1,07 MB**, que es **11,8 veces** la mediana del
sitio, y una secundaria de **1,77 MB**, que es el 59 % del tope de 3 MB de DEC-7b.
La galería no crea ese problema: lo hace visible, y le agrega 2,1 MB que se bajan
solo si alguien scrollea hasta el final. **Lo que arregla esa página es B-220**, y
mientras no exista, volver a subir esas dos imágenes recomprimidas — un JPEG de
1408 × 768 no tiene por qué pesar 1,77 MB.

**Lo que sí se movió es el techo, y hay que decirlo:** con una sola imagen
servida, el peor caso legal de una página de detalle era **3 MB** (el tope de
DEC-7b). Con la galería son cuatro imágenes de 3 MB, o sea **12 MB**. Está
mitigado —`lazy`, al final, con la caja reservada— pero el techo es el techo, y es
el argumento más fuerte que tiene B-220 para subir de prioridad. Queda escrito en
**B-300**.

**`sizes` sigue sin estar, y por lo mismo que en D-149:** sin `srcset` no hace
nada, y las variantes son B-220. Un `sizes` suelto es decoración que parece
optimización — y acá se notaría más, porque servir una imagen de 1080 de ancho en
una celda de 105px es exactamente el desperdicio que las variantes arreglarían.

### 4 · Sin JavaScript, y sin una parada de tabulación más

**No hay lightbox.** La página de detalle tiene un presupuesto de **0 KB de
JavaScript** (§4.3 del diseño) y un visor modal accesible —foco atrapado, cierre
con Escape, foco devuelto al disparador— es bastante más de lo que este ítem
pedía. Sin él, la tira **no agrega ni una parada al orden de tabulación**: no hay
enlaces, no hay `tabindex`, no hay island. Se recorre con el scroll, como el resto
de la página.

Y un enlace al JPEG suelto habría sido peor que nada: con `alt=""` el enlace se
anuncia **sin nombre**, y saca a quien lo sigue del sitio a un archivo sin
navegación.

No hay ningún par de contraste nuevo: el `<h2>` es `text-tinta` sobre papel
(16,27:1) y el `figcaption` es `text-super` (6,34:1), los dos ya medidos en el
sistema visual, y el barrido de `tests/contraste-del-sitio.test.ts` cubre el
markup nuevo solo.

### 5 · Qué queda atado, y dónde

| Lo que se rompe sin que se note | Qué lo frena |
|---|---|
| una secundaria heredando el `alt` del título | `tests/galeria-del-detalle.test.ts` + paso 8d del gate mecánico |
| el epígrafe promovido a `alt` | el mismo test, **y solo ahí**: con los datos de hoy el epígrafe está vacío, así que la mutación es invisible en el HTML construido |
| un `loading="eager"` en una secundaria | el test + paso 8c del gate |
| la tira subiendo a la primera pantalla | el aserto de posición del test |
| la portada dejando de ser la primera | `tests/cartelera.test.ts` (B-268), el test nuevo, y el paso 8b del gate — cuyo fixture pone la portada **segunda** a propósito |
| la página de una sola imagen cambiando | el paso 8h del gate, sobre el HTML de verdad |
| tres proporciones saliendo con una sola caja | el paso 8e, que exige las tres `aspect-ratio` distintas |
| un `object-cover` en cualquier salida | el barrido de `tests/afiche.test.ts` (D-147), que ya cubría esto |
| un campo interno de la imagen colándose por la salida nueva (`id`, `origen`, `storagePath`) | el paso 8g: el barrido de centinelas sobre el HTML de la página **con** galería. **Faltaba**, y lo encontró el `auditor-privacidad`: el barrido de HTML que ya existía corría sobre la cancelada, que tiene una sola imagen y por lo tanto no genera la sección |
| la tira armándose con un `listAll()` del bucket (trampa 13) | el aserto que `/cartelera` ya tenía, ahora también sobre el detalle. El detalle **pasó a ser** una página de varias imágenes, así que heredó la trampa propia de esa clase |

Las 18 mutaciones con las que se validaron esos asertos están en el CHANGELOG del
2026-09-02.


---

## D-170 · Cuándo se cierra un ítem paraguas, y cuándo se descarta uno que espera al dueño

**Contexto.** El barrido de backlog del 2026-09-02. El backlog tenía 76 ítems
abiertos y doce en la sección P1, y varios ya estaban hechos: los números habían
dejado de significar algo. Al recorrerlos aparecieron dos preguntas que no eran
sobre ningún ítem en particular y que van a volver cada vez que se haga un
barrido, así que se contestan una vez acá.

La regla de fondo, de la que salen las dos: **un ítem cerrado en falso es peor
que uno abierto.** El abierto se revisa; el cerrado no lo mira nadie nunca más.
Por eso nada se cierra sin reproducirlo contra el código, y por eso las dos
respuestas de abajo son restrictivas.

### 1 · Un ítem paraguas se cierra cuando su promesa está cumplida, no cuando no le quedan hijos

**El caso.** **B-01** era «Sitio público (paso 3 del §10)» y su cuerpo decía «lo
construible son **B-105 a B-114**». De esos, B-108 (los hubs), B-112 y B-114
siguen abiertos, y B-107 quedó a medias. La pregunta es si un paraguas con
hijos abiertos se puede cerrar.

**Se cierra.** El criterio es que **el paso 3 del §10 del `CLAUDE.md` pedía que
el sitio público exista, se indexe y se use**, y eso se puede verificar: ocho
salidas indexables, dominio propio, canónica absoluta, sitemap y robots. Los
hijos que quedan son mejoras de indexación y de peso, cada uno con su número y
su prioridad — ninguno hace que el sitio no exista.

**Y la razón por la que no se deja abierto «hasta que no quede ninguno»:** un
paraguas que sobrevive a todos sus hijos deja de ser un ítem y pasa a ser una
categoría. Nadie lo puede tomar —no hay nada que hacer que no esté en otro
número— y sin embargo cuenta como trabajo pendiente, y en la sección P1 cuenta
como trabajo que bloquea el objetivo del proyecto. Eso es exactamente lo que
hacía que la lista mintiera.

**Las dos condiciones, para que esto no sea una licencia:**

1. **La promesa del paraguas tiene que ser verificable y estar verificada** — no
   «el sitio está bastante bien», sino un build verde y los artefactos leídos.
2. **Cada cosa que queda tiene que tener número propio antes de cerrar.** Si al
   cerrar el paraguas algo queda sin ítem, lo que se hizo no fue cerrar: fue
   perder el pendiente. En B-01 eso obligó a crear **B-310**, porque la página
   `/404` estaba diseñada y no tenía ítem.

### 2 · Un ítem que espera una decisión que nadie pidió se descarta, no se deja abierto

**El caso.** **B-275** — el rótulo de `/cartelera` nombra la categoría en azul
fijo y no en el color de su tipo. El ítem estaba bien escrito: se había mirado
al cerrar B-273, tenía los tres argumentos de por qué no entró y terminaba con
«qué haría falta para cerrarlo: que el dueño decida si la pared también tiene
que identificar la categoría por color».

**Se descarta.** La distinción que decide es **si hay una afirmación falsa que
corregir**. En B-273 la había: la ficha del detalle pintaba el tipo en azul fijo
**y su comentario decía que era el mismo color que el listado**. Eso es un bug de
verdad —el código y su propia documentación discrepaban— y se arregla sin
preguntarle a nadie. En B-275 no hay nada falso: hay una propuesta de diseño
nueva, coherente con el sistema visual como está, cuyo único camino a ejecución
es un pedido que no existe.

**Y lo que hace que descartarlo no pierda nada** —que es la condición—: **el
texto no se borra**. Queda el razonamiento y queda el camino corto por si el
pedido llega (una cajita como la del listado en vez de teñir la línea entera,
medida con `contrasteCaladoDelTono` o `contrasteDelTono`, sin nada nuevo que
medir). Reabrirlo es gratis y arranca con el trabajo ya hecho, que era el
propósito de haberlo anotado. Lo que se recupera al cerrarlo es que deje de
contarse como trabajo.

**El límite, dicho:** esto **no** aplica a un ítem que espera una decisión que
el dueño ya pidió o que bloquea algo. Esos son las `DEC-*` de la cabecera del
backlog y la sección «Pendiente de acción manual del dueño», y siguen abiertos
justamente porque hay alguien esperando del otro lado.

### 3 · Y una tercera, más chica: un número viejo se remide o se marca como no medido

**El caso.** **B-201** — el §1.3 de [`10-salud-del-codigo.md`](10-salud-del-codigo.md)
citaba cifras del 2026-08-27. El ítem ya traía el criterio y conviene dejarlo
escrito como regla: **ponerle un número estimado es peor que dejarlo viejo,
porque el viejo al menos se sabe viejo.**

De ahí las dos únicas salidas legítimas: **remedirlo con el criterio del conteo
escrito al lado** —que es lo que se hizo, y por eso el §1.3 ahora define sus tres
cifras arriba de la tabla— o **marcar el bloque como no medido**. La segunda es
la que aplica al resto de ese documento, que tiene el aviso en el encabezado y su
propio ítem (**B-311**).

Y el corolario que salió de remedirlo: **el «puesto en la lista» es la peor de
las tres cifras para seguir un archivo.** `ActividadFormulario.tsx` cayó de 14º a
28º sin que nadie lo tocara —catorce archivos le pasaron por arriba, seis de
ellos nacidos con el sitio público— así que baja cuando el repo crece y sube
cuando el repo se encoge, sin decir nada del archivo. Se mira junto a LOC y
fan-out, que son las que dependen de él.
## D-185 · El aviso de «lo que falta para publicar» no se debouncea, y la medición dice por qué

**B-198.** El aviso de B-183 es un `useMemo` sobre `form`, y `setForm` devuelve un
objeto nuevo en cada tecleo: **cada tecla dispara un `safeParse` de zod sobre el
formulario entero**. El ítem lo dejó sin optimizar a propósito, con dos frases: que
era "del mismo orden que el `JSON.stringify` que ya corre en cada tecla" y que "en
un teléfono viejo con un ciclo de 20 encuentros es lo primero que se notaría". Y
pedía **medir antes de tocar**.

### Lo medido

| Encuentros | `faltaParaPublicar` | `JSON.stringify` del mismo form |
|---|---|---|
| 1 | 0,107 ms | 0,001 ms |
| 8 | 0,107 ms | 0,007 ms |
| 20 | 0,123 ms | 0,012 ms |
| 50 | 0,205 ms | 0,025 ms |

**Las dos frases del ítem eran falsas, y en direcciones opuestas.**

1. **No es del mismo orden que el `stringify`: es ~10× más caro.** La premisa con
   la que el ítem se tranquilizaba no se sostiene.
2. **Y el escenario que temía no existe.** Con **un** encuentro ya cuesta
   0,107 ms: lo que se paga es el costo fijo del schema, no el ciclo. Cincuenta
   encuentros lo duplican, no lo multiplican por cincuenta. El "ciclo de 20
   encuentros" no es el caso malo — es indistinguible del caso chico.

### La decisión

**No se debouncea.** Con 0,2 ms en el peor caso medido, un dispositivo diez veces
más lento sigue en ~2 ms: una octava parte de un frame de 16 ms. Un debounce
compraría eso a cambio de un número mágico y de una ventana en la que el aviso
dice algo que ya no es cierto — y el aviso existe para que no se publique algo
incompleto, así que una ventana de mentira es justo lo que no puede tener.

También se descartó `useDeferredValue`, que era la versión sin número mágico: no
hay nada que diferir cuando el trabajo no llega a un frame, y agrega un render de
baja prioridad por tecla que hay que entender para leer el componente.

### Qué queda atado

`tests/costo-por-tecla.test.ts`, con **dos** asertos y un techo deliberadamente
grosero (20 ms, dos órdenes de magnitud arriba de lo medido):

- que un ciclo de 20 encuentros se valide muy por debajo de un frame;
- que **el costo no escale con la cantidad de encuentros**, que es el hallazgo que
  decide todo esto. Si un día una regla nueva comparara cada encuentro con todos
  los demás, el escenario que el ítem temía volvería a ser real y esto lo diría.

El techo no es un objetivo de performance: es el piso de lo absurdo. Un techo
ajustado a lo medido sería un test que falla en una máquina cargada, y **un test
que falla por su propia plomería enseña a saltearlo** — la lección del gate de
`verificar-todo.sh`. Lo que tiene que detectar es que alguien meta red, `crypto` o
una regla cuadrática en el camino del tecleo.

---

## D-186 · El motivo del fallo lo produce el parseo, no la pantalla — y el denominador se mide

**B-55.** El vocabulario de `coordenadas-pegar` / `coordenadas-fallo` estaba
declarado en `analytics-eventos.ts` desde antes y `CoordenadasSede` se mergeó
después, así que los dos eventos **nunca se emitieron**: sus cruces vacíos en GA4
se leían como "nadie pega coordenadas". El ítem prometía "una línea por rama". Son
tres decisiones.

**1 · `coordenadas-pegar` es el denominador, no "se pegó un link bueno".** Cuenta
cada intento de resolver lo que hay en el campo, salga o no. Sin eso la pregunta
que el ítem quiere contestar —"si el 80 % de los fallos es un link corto, hay que
resolverlos"— no tiene con qué compararse: cuatro fallos son muchos sobre cinco
intentos y ninguno sobre cuatrocientos.

**2 · Un intento no se cuenta dos veces.** Hay **cuatro** disparadores sobre el
mismo texto —pegar, Enter, el botón "Usar" y salir del campo— y uno encadena con
otro: pegar aplica y **deja el texto puesto**, así que el blur lo vuelve a
aplicar. Sin guarda, un solo link corto pegado llega como dos o tres fallos, y el
sesgo no es parejo: **infla justo el modo de fallo más frecuente**, que es el que
decide B-45. La guarda es un `useRef` con lo último medido, y se limpia al
resolver bien (el campo queda vacío, así que el próximo intento es uno nuevo).

**3 · El `motivo` lo devuelve `parsearCoordenadas`, no el componente.** Es la
lección de B-88, la misma por la que `MOTIVOS_IMAGEN` vive con el vocabulario y no
en el subidor: el productor y el consumidor tienen que ser el mismo. La
alternativa —que el componente deduzca el motivo del texto del mensaje— es la
variante silenciosa del bug: el día que se mejore una redacción el evento empieza
a llegar como otra cosa, nada falla, y el número que decide B-45 queda mal para
siempre.

### `coord-coma-decimal` era vocabulario sin rama

Los cuatro valores de `FALLOS_COORDENADAS` estaban declarados, y **ninguna ruta
del código producía `coord-coma-decimal`**. Un `detalle` declarado que nadie emite
es peor que uno que falta: su cruce vacío en GA4 se lee como "eso no pasa nunca".

Ahora existe la rama. Un par con coma decimal ("-34,5989, -58,4392" — lo que copia
una máquina configurada en español) **se sigue rechazando**, porque es
genuinamente ambiguo: podrían ser dos números o cuatro, y equivocarse manda el
evento al otro lado del planeta. Lo que cambió es que se nombra: antes caía en «no
parece un link de Google Maps ni un par de coordenadas», que es **falso** —el par
está, con el separador de otro idioma— y no dice qué corregir.

El regex exige la coma **pegada a un dígito en los dos números**, y eso es lo que
lo mantiene disjunto del par: para que `RE_PAR` matchee el string entero la única
coma posible es la del separador, así que un string que matcheara los dos
necesitaría dos comas-con-dígito y una sola coma a la vez. El orden entre los dos
regex es defensivo, no la garantía — la garantía es el regex, y el test la fija con
la mutación puesta: escrito más flojo (`-?\d{1,3},\s*-?\d{1,3}`, que es la primera
versión que a uno se le ocurre) se come «-34, -58», un par legítimo.

---

## D-187 · El aviso de la etiqueta sin registrar vive en el chasis del panel, y nombra la etiqueta

**B-177.** Con el orden de escritura de D-111 son **dos** escrituras: primero la
actividad, después la etiqueta nueva en `/opciones/*`. La segunda puede fallar
sola, y ese modo de falla se eligió a propósito (al revés se perdía la actividad
entera, B-71). Lo que faltaba: `guardarActividad` devolvía `etiquetasSinRegistrar`
y **nadie lo miraba**, así que un guardado con la etiqueta perdida se veía
exactamente igual que uno perfecto.

**1 · Dice cuál, no que hubo alguna.** El resultado pasó de `boolean` a la lista de
labels. Con un booleano el aviso solo puede decir "alguna etiqueta nueva no se
registró", y eso no es accionable: hay cinco campos con taxonomía y el arreglo es
volver a tipear **esa**. Se descuenta cada alta que sale bien, así que con dos
etiquetas nuevas y la segunda fallando el aviso nombra la segunda y no las dos —
mandar a re-tipear una que ya quedó es trabajo inventado.

**2 · `registrarUsos` salió del `catch` compartido, y eso cambia lo que el flag
significa.** Antes compartía el `try` con las altas, así que un fallo al **contar
el uso** se reportaba como "la etiqueta no se registró". Es mentira: la etiqueta
está, lo que no se contó es el uso. Con el aviso en pantalla eso mandaría a
arreglar algo que no está roto. Un fallo al contar **no se reporta**: lo único que
se pierde es una posición en el orden del desplegable, y avisar de eso gasta la
atención que el aviso necesita para lo que sí importa.

**3 · El aviso vive en `AdminApp`, no en el formulario.** Al guardar, el formulario
se desmonta. El ítem nombraba dos salidas —una franja en el listado o quedarse en
el formulario con el aviso— y la segunda es peor: la actividad **ya está escrita**,
así que un formulario que se queda abierto invita a un segundo guardado que choca
contra su propio slug. Y la franja va **afuera de la vista**, no adentro del
listado, porque del formulario se puede volver al listado o al calendario según de
dónde se entró; adentro del listado, editar desde el calendario se comería el
aviso.

Se limpia al abrir **cualquiera** de las cuatro entradas a un formulario (nueva,
editar desde el listado, editar desde el calendario, duplicar): un aviso del
guardado anterior colgado arriba de una carga nueva se lee como si fuera de esta,
y manda a arreglar la etiqueta de otra actividad.

**Por qué recién ahora vale la pena.** El ítem decía "vale poco por sí solo; vale
más el día que exista la UI de taxonomías (B-06), que es donde la etiqueta faltante
se arregla en un clic". Ese día llegó con B-170, así que el aviso tiene a dónde
mandar y no es solo una mala noticia.

### Qué queda atado, y la clase

`tests/senales-del-guardado.test.ts` no verifica la instancia: **deriva del fuente
los campos de la variante `estado: 'ok'`** de `ResultadoGuardado` y exige que la
pantalla consuma cada uno. La clase de B-177 no es "este booleano": es *un campo
del resultado que nadie mira*, y una señal nueva que la pantalla ignore falla acá.
Se verificó con la mutación: agregar un `usosSinContar` al resultado y no
consumirlo pone el test en rojo nombrándolo.

**Una mutación sobrevivió a la primera versión del test**, y vale escribirla: el
aserto de "cada entrada a un formulario limpia el aviso" miraba una ventana de 200
caracteres antes del `setVista`, y los handlers están pegados, así que la ventana
se comía la limpieza **del handler de al lado**. Sacar la limpieza de «duplicar»
pasaba en verde. El corte ahora es por el cuerpo del handler (`=> {` más cercano
hacia atrás).
---

> **Hueco de numeración: D-169 a D-194 están reservados.**
> El backlog de septiembre se reparte **entre worktrees en paralelo**, y a cada
> frente se le asigna un rango de números para que dos no escriban la misma
> `D-xx` sobre la misma línea. Los que faltan no se perdieron ni se descartaron:
> los está usando otro frente, o quedaron sin usar cuando su tanda cerró con
> menos decisiones que números asignados.
>
> Se anota porque la ausencia de una `D-xx` intermedia se lee como «acá había
> algo y se borró», que es justo la sospecha que `docs/BACKLOG.md` ya tuvo que
> desactivar con su propia nota de hueco (B-297 a B-299).

## D-195 · Una base de emulador por checkout, no un puerto por checkout

**El problema.** El emulador de Firestore es estado compartido de la **máquina**,
no del checkout: escucha en `127.0.0.1:8080` y le pega cualquier working-tree.
`src/lib/firestore-client.ts` tiene el host escrito
(`connectFirestoreEmulator(_db, '127.0.0.1', 8080)`) y `vitest.config.ts` caía al
`?? '127.0.0.1:8080'` cuando la variable no venía exportada. Como **todo** archivo
de integración empieza por `limpiarFirestore()` —un `DELETE` sobre la base
entera— dos corridas concurrentes se vaciaban el fixture entre sí a mitad de un
`it`.

Cinco observaciones independientes de eso, de tres worktrees y dos días, están en
B-219. Lo que las hacía caras no era la falla sino que **no se reproducía**: un
rojo que aparece una de cada N corridas enseña a re-correr en vez de mirar.

**Lo primero fue dejar de adivinar.** `scripts/probar-concurrencia.sh` corre dos
suites de integración a la vez y reproduce la falla **6 de 6 veces** con
`--misma-base` (2 a 10 tests rojos por corrida, distintos cada vez, con los
mensajes de siempre: «el fixture dejó de tener "taller" como base», «No existe(n)
en `opciones/arancel`»). Recién con eso el arreglo pasó a ser verificable — y
mutable, que es la mitad que faltaba.

### Las dos candidatas

| | Un **puerto** de emulador por worktree | Un **`projectId`** por worktree |
|---|---|---|
| Qué hay que tocar | el host del emulador tiene que volverse configurable en **código de producción** (`firestore-client.ts`, `firebase-client.ts`), más coordinar cuatro puertos por checkout (auth, firestore, storage, hub) y un `firebase.json` por checkout | nada de producción: la API REST del emulador ya está parametrizada por proyecto en las tres operaciones que importan — el borrado, la carga de reglas y los documentos |
| Costo en recursos | una JVM por worktree (el emulador de Firestore son ~300 MB) | una |
| Qué aísla | bases **y** puertos | bases |
| Riesgo | cambiar el panel para arreglar los tests | ninguno visible |

**Lo decidido: el `projectId`.** Es más barato, no toca producción, y el argumento
de fondo es que el problema es de **datos compartidos**, no de puertos
compartidos: dos suites pueden convivir en un puerto sin molestarse si no se
tocan los documentos.

**La objeción que B-219 anotaba era falsa, y se verificó en vez de suponerse.**
Decía «choca con `singleProjectMode: true` de `firebase.json`, que habría que
apagar». No choca: con el emulador levantado por el checkout principal (o sea con
`--single_project_mode true` en su línea de comandos) se cargaron reglas para dos
projectIds inventados, se escribió un documento en cada uno, se borró **uno**
entero y el documento del otro siguió ahí — 200 contra 404. El modo de proyecto
único **avisa; no aísla ni impide**. Eso quedó fijado en
`tests/emulador-aislado.test.ts` en vez de escrito en un comentario, porque es la
premisa de la que depende todo el resto.

### La huella sale de la ruta, y no de un azar

Tiene que ser **estable entre corridas del mismo checkout**: el emulador persiste
con `--export-on-exit`, así que un projectId nuevo por corrida dejaría una base
huérfana por vez. Y tiene que ser **distinta entre checkouts sin que nadie
configure nada**, porque el modo de falla apareció en worktrees creados al vuelo.
La ruta absoluta del working-tree cumple las dos: es lo único que distingue a dos
checkouts del mismo repo.

`agenda-literaria-<8 hex de sha256 de la ruta>` — 25 caracteres, dentro de los 30
que acepta un project id de Firebase.

### Un solo lugar deriva el valor

Tres tipos de consumidor lo necesitan: `vitest.config.ts` (por import), el gate en
bash (por CLI) y los scripts que un test ejecuta (por entorno). Los tres lo toman
de `scripts/project-id-emulador.mjs`. Que cada uno lo derive por su cuenta es la
clase de B-88, y acá el síntoma sería del peor tipo: el paso 4 del gate sembrando
en una base y el paso 3 borrando otra. La normalización de la barra final del path
existe justamente por eso — `new URL('..', …)` termina en `/` y
`git rev-parse --show-toplevel` no.

### Qué NO resuelve, dicho explícito

- **No separa los puertos.** Sigue habiendo una tanda de emuladores por máquina, y
  de ahí salió **B-365**: una tanda puede quedar **a medias** —el hijo de Firestore
  huérfano y vivo, Auth muerto con su padre— y eso el `projectId` no lo toca.
- **`fileParallelism: false` se queda.** Particiona por *checkout*, no por
  archivo, así que los archivos de una corrida siguen compartiendo base. Los dos
  mecanismos cubren mitades distintas y sacar cualquiera reabre la suya: es lo que
  dicen la segunda y la cuarta observación de B-219.
- **Las reglas de Storage no se pueden particionar**: el `/internal/setRules` del
  emulador de Storage es global y no tiene endpoint por proyecto. Hoy no muerde
  —los objetos van con nombre único y nadie barre el bucket— y muerde el día que
  dos worktrees corran con `storage.rules` distinto.

### El efecto lateral bienvenido

`npm run dev` y `npm run seed` siguen en `agenda-literaria` (el de
`.env.development`), así que **los datos que uno carga a mano en el panel local ya
no los borra ninguna corrida de tests**. Antes cada `npm test` vaciaba la base de
desarrollo del dueño.

---

## D-196 · La decisión de plomería del gate sale del gate

El paso 3 de `verificar-todo.sh` decide entre usar los emuladores que ya están y
levantar unos efímeros. Era un `if` en bash sin ningún test, y desde B-217 decide
**dos** ramas y no una (la comparten los pasos 3 y 4).

**Lo decidido:** sacarla a `scripts/emuladores-arriba.sh`, por el mismo argumento
que sacó `que-deployar.sh` del YAML — una decisión que no se puede probar se
prueba en producción, y acá «producción» es el momento de pushear. El modo de
falla es el que ya se vio: con los emuladores arriba, `emulators:exec` corta con
«port taken» y el gate falla **por su propia plomería**, lo cual enseña a
saltearlo, y ahí deja de ser un gate.

Se prueba con un servidor HTTP de dos líneas apuntado por
`FIREBASE_EMULATOR_HUB`, así que las tres respuestas quedan ejercitadas sin
arrancar ningún Java. Que el 503 **no** cuente como «arriba» es una decisión y no
un accidente de `curl -sf`: correr la suite contra algo que contesta un error en
`/emulators` es correrla contra un proceso que no sabemos qué es, y levantar unos
propios falla ruidoso en vez de silencioso.

Y se pregunta por el **hub** y no por Firestore: el hub es lo que
`emulators:exec` va a querer para sí, o sea la respuesta a la pregunta que de
verdad se está haciendo («¿puedo levantar los míos?»).

---

## D-197 · El saneador del issue va sobre la salida armada, no sobre la entrada

`construirIssue` aplicaba `redactar()` campo por campo, en cinco lugares sobre la
**entrada**. B-81 fue una instancia de eso —el `title` era el único de los tres
textos libres que no pasaba por el filtro, o sea el renglón más visible de un
issue en un repo público—, se arregló con una línea, y la clase quedó abierta.

**Lo decidido:** un único punto de paso, sobre el `title` y el `body` ya
construidos. Cuatro valores se colaban crudos (el id del reporte,
`actividad.slug`, `reporte.actividad.id` y `severidad`); ninguno filtraba nada
—son ids y enums acotados por `reporteValido()`— pero el punto es que la próxima
interpolación no tiene por qué serlo.

**Lo que se paga, y por qué se acepta:** el saneador deja de trimear cada celda
del cuadro de contexto. Ese `.trim()` se mudó a `bloque()`, donde corresponde
—normalizar el formato y tapar lo que no puede salir son dos responsabilidades— y
lo que queda sin cubrir es escapar un `|` dentro de una celda, que hoy no es
alcanzable: los seis valores los arma `contextoTecnico` de
`navigator`/`window`/`Intl`/`location.pathname`. Cuando el contexto gane una celda
de texto libre, lo que hay que hacer es **escapar ahí**, no volver a `redactar`
por celda.

### Tres cosas que el `auditor-privacidad` encontró sobre este cambio

1. **El barrido no barría los campos privados del reporte** (B-361): el fixture
   tenía 8 de las 13 claves de `reporteValido()`, y las que faltaban eran las que
   el §5.1 prohíbe publicar. La lista de claves ahora se **lee de
   `firestore.rules`**.
2. **Y el centinela no alcanzaba para esos campos.** El centinela del archivo es
   un link de zoom, o sea justo lo que el saneador tapa: un campo que se cuela y
   se sanea deja el barrido en verde igual que uno que no se cuela, y los dos
   hechos se confunden. Se comprobó por mutación — interpolar el mail del
   reportante **sobrevive** a un aserto contra el mail del fixture. El barrido
   nuevo usa un centinela que el saneador deja pasar.
3. **El orden sanear→recortar no lo fijaba ningún test** (B-362), y el recorte es
   alcanzable porque `redactar` **expande**: «link de reunión oculto» son 24
   caracteres contra los 12 de un `http://wa.me`.

**Y el límite del punto de paso único, anotado como B-363:** `desSlug()` corre
**aguas arriba** del filtro y le mete un espacio al medio del patrón, así que
`https://mi-org.zoom.us/j/x` sobrevive legible. Con una transformación en el
medio, la garantía sigue dependiendo de quién agregue la interpolación — que es
exactamente lo que este punto de paso venía a resolver.

---

## D-198 · Los `.env` versionados se verifican por lista blanca de claves, no de archivos

Versionar `.env.development`, `.env.production` y `functions/.env` es una
excepción deliberada y bien argumentada (la config del SDK web es pública por
diseño). Lo que no tenía era gate: la única defensa era la memoria, y es la puerta
que publica de la forma más irreversible que hay.

**Lo decidido:** un test que **descubre** los archivos con `git ls-files` y valida
las claves por lista blanca (`^PUBLIC_`, más tres excepciones nombradas) más las
**formas** de los valores. Dos elecciones de diseño que importan:

- **Descubrir en vez de listar.** Eran **cuatro** archivos y el ítem decía tres.
  El que faltaba en la cuenta es `.env.example`, y es el que más importa: es el
  único que **nombra** `FIREBASE_SERVICE_ACCOUNT`,
  `GOOGLE_APPLICATION_CREDENTIALS` y `GOOGLE_CALENDAR_ICS_PRIVADO`, con el `=`
  puesto y el valor vacío. El camino más corto a la fuga no es agregar una clave:
  es **rellenar una que ya está esperando** para probar algo local. Un archivo con
  la lista escrita a mano habría repetido el error que este mismo ítem cometió.
- **`AIza…` no entra en los patrones de secreto.** La API key del SDK web tiene
  esa forma y es el valor que este proyecto versiona a propósito. Un gate que
  grita por el caso legítimo enseña a apagarlo.

**Nunca imprime un valor.** Los mensajes nombran archivo, clave y qué patrón
matcheó: un test que falla mostrando el secreto lo copia al log de CI, que también
es público.

La tercera excepción la encontró el gate en su primera corrida
(`FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` en `.env.example`): una dirección de
loopback, que no identifica ni autoriza nada. Entró a la lista con su motivo
escrito, que es la forma en que esa lista tiene que crecer.

---

## D-199 · «Sin versión estampada» es un valor del vocabulario, no la bolsa de `otro`

`VERSION_APP` vale `'desconocida'` cuando el build no estampó nada (dev server,
tests), y el sanitizador de analítica lo mandaba como `'otro'` — el mismo valor
con el que reporta «este formato no lo reconozco».

**Lo decidido:** un valor propio. Después de B-88 el segundo caso no debería
ocurrir nunca, así que un `version: otro` con volumen **es una alarma** —el
productor estrenó una forma que el consumidor no acepta— y compartiendo valor esa
alarma no se podía distinguir del ruido de dev. Era lo único útil que este
parámetro podía decir.

Es un bug de **datos**, no de código, y su costo es exactamente ése: nada se
rompe, y la única señal que el parámetro sabe dar queda inservible.

**Se importa de `src/lib/version.ts` en vez de escribir el literal.** Que el
consumidor derive por su cuenta un valor del productor es la clase de B-88, y este
parámetro ya la tenía del lado del formato: si la analítica escribiera
`'desconocida'` por su cuenta, el día que el productor cambie el texto los eventos
empezarían a viajar como `'otro'` sin que nada se ponga rojo.

---

## D-200 · Los nombres de los meses se comparten; el argumento para duplicarlos no se sostiene

> **Este número se citó durante un tiempo con otro sentido** —«por qué el
> tablero arranca por el catálogo»— desde el panel, la analítica y dos
> documentos. Esa decisión es **D-860**, y las citas se corrigieron el
> 2026-09-23 (B-1083). Lo de abajo es la única decisión D-200.

`calendarioPanel.ts` tenía los doce nombres con un comentario que justificaba la
copia: «duplicados a propósito respecto de `novedades.ts`: ahí son contenido de
una lista de novedades y acá son la navegación del calendario; atar los dos
módulos por una constante de texto no compra nada».

**El argumento es razonable y es falso**, y vale escribir por qué en vez de
borrarlo: los doce nombres **no son de ninguno de los dos dominios**. Son un hecho
del castellano. Atar dos módulos por una constante de dominio los acopla —si
mañana el calendario quiere «Ene» y las novedades «enero», la constante
compartida estorba—; atarlos por el nombre de un mes no, porque no hay ninguna
versión del futuro en la que agosto se llame distinto en una pantalla y no en la
otra. Si hace falta otra forma, es un **formateo** sobre esta lista, no otra
lista.

Y lo que sí puede pasar con dos copias es que **una se arregle**: un acento
corregido en un archivo y no en el otro, con las dos pantallas a un clic de
distancia. Es la divergencia de B-175 —«Híbrido» en el formulario y «Presencial y
virtual» en los filtros—, que también nació de dos mapas separados a propósito.

`nombreDeMes` devuelve `null` y no cadena vacía para un número que no es un mes, y
eso es load-bearing: los tres llamadores usan ese `null` para caer en la clave
cruda (`'2026-13'`), y una cadena vacía se colaría al HTML como un hueco
silencioso — «de 2026» sin mes.

---

## D-860 · El tablero del panel arranca por el catálogo, no por las visitas

**2026-09-23 · B-1083.** *Escrita acá el 2026-09-23. El criterio se citaba como
**D-200** desde `EstadisticasPanel.tsx`, `estadoDelCatalogo.ts`,
`analytics-eventos.ts`, `tests/estado-del-catalogo.test.ts`, `09-analitica.md`,
D-270, D-271 y dos secciones de
[`16-analitica-del-sitio.md`](16-analitica-del-sitio.md), pero D-200 es otra
decisión —la de los nombres de los meses, B-215— y el enlace resolvía a ella. No
es una decisión nueva: es la que el § 8 de `16-analitica-del-sitio.md` ya tenía
redactada, puesta bajo un número propio.*

**Decisión: el primer tramo de la analítica es «Estado del catálogo»** (B-370),
una vista del panel que cuenta lo que ya está cargado en `/actividades` —qué se
publica, qué falta, qué avisos hay— **sin medir a ningún visitante**.

**Por qué éste y no el tablero de visitas, aunque GA4 ya esté decidido (D-201):**

- **Sirve desde el primer día.** GA4 no mide retroactivamente: su tablero muestra
  cero el día que se abre y poco el primer mes. El catálogo tiene todo su dato
  desde el momento en que existe la pantalla.
- **Es el único tramo claramente seguro.** No mide a nadie, no toca el sitio
  público —ni un byte, ni un `<script>`, ni una cookie—, no manda nada a un
  tercero y no cuesta una lectura de Firestore de más: es la misma lectura de
  `/actividades` que el listado ya hace, agrupada de otra manera.
- **Contesta lo que se convierte en trabajo del día siguiente**: las preguntas 8,
  9 y 10 del § 3 de `16-analitica-del-sitio.md` y las fricciones que no necesitan
  medir a alguien (inscripción cerrada, sin flyer, sin etiquetas…).

**Lo que no decide:** la forma de la pantalla. Las pestañas son D-271, la mitad
«El sitio público» es D-272, y el aviso «ya pasó» es D-270 y D-273.
---

## D-175 · La Function que optimiza las imágenes propias: la salida va **encima del original**

Cierra **B-220** (DEC-7d), y con él **B-300** y **B-266**. La numeración salta a
175 por reserva de números entre frentes en paralelo.

### El problema, con los dos disparadores medidos

DEC-7d dejó explícitamente para después la mitad de la galería que optimiza las
imágenes propias. Los dos disparadores escritos sonaron, y los dos están medidos
contra producción el 2026-09-02:

- **B-300** — el peor caso de **una página de detalle**. Con la galería el techo
  legal pasó de 3 MB a 12 MB, y ya había una página real de **3226,7 KB**.
- **B-266** — el costo de **recorrer la cartelera entera**. Se cae alrededor de
  los 20-25 flyers y hoy hay 29 con imagen; las 30 imágenes cargadas pesan
  **3518,5 KB** en total.

### Lo que la medición dijo, y no era lo que el ítem suponía

Se bajaron las 30 imágenes propias de producción y se corrió el pipeline sobre
cada una. Dos resultados cambiaron el diseño:

**1 · Recomprimir los JPEG no sirve para nada.** 29 de las 30 son JPEG
exportados de Instagram y ya están en su punto: el total pasa de 3518,5 KB a
3134 KB, o sea **−11 %**, y casi todo ese 11 % es la única que no es JPEG.
Imagen por imagen el ahorro va de 0 a 5 KB, y **en dos casos el resultado pesa
más** que el original (92,6 → 92,7 KB y 100,9 → 101,1 KB). Recomprimirlos es
perder calidad a cambio de nada.

**2 · El peor caso del sitio es un PNG, y eso es todo el problema.** La imagen
de 1091,5 KB —11,8 veces la mediana de 92,6 KB— es un **PNG** de 1024 × 1024. Y
la página de 3226,7 KB de B-300 son **tres PNG**. Reencodeados a JPEG:

| | antes | después |
|---|---|---|
| PNG 1024 × 1024 (la portada) | 1091,5 KB | **34,0 KB** |
| PNG 1408 × 768 | 1808,5 KB | 118,5 KB |
| PNG 548 × 364 | 326,7 KB | 31,7 KB |
| **la página entera** | **3226,7 KB** | **184,3 KB** |

**17,5 veces más liviana.** Dejarlos en PNG optimizado da 403,5 KB en vez de
184,3: la palanca no es la compresión, es el **formato**.

De ahí las dos reglas de `convieneReemplazar` y `formatoDeSalida`:

- **un PNG opaco sale JPEG**, siempre;
- **un JPEG se reemplaza solo si ahorra más del 5 %** (`AHORRO_MINIMO`), o si
  trae metadatos — ver más abajo;
- **un PNG con transparencia real se queda en PNG.** `isOpaque` y no `hasAlpha`:
  los tres PNG de producción declaran canal alfa y los tres son completamente
  opacos, así que aplanarlos sobre blanco no cambia un píxel. Uno con
  transparencia de verdad, aplanado, aparecería con un recuadro blanco sobre el
  fondo de la página — y el sitio tiene tema claro y oscuro, así que no hay color
  de fondo correcto que elegir.

### La decisión de fondo: se escribe **encima del original**

B-220 daba por **bloqueante** el write-back al documento: la Function tendría que
escribir `storagePath`/`ancho`/`alto` en la fila de la galería, y no puede
**encontrar** la actividad porque el path del objeto no lleva su id — y no lo
lleva por una razón dura (al subir todavía no hay actividad, D-131 §1). El ítem
proponía dos salidas caras: una query `array-contains` sobre un subcampo, que
Firestore no sabe hacer, o un documento puente que el panel escriba.

**Sobreescribir el original disuelve el problema en lugar de resolverlo.**

- La `url` guardada en el documento sigue siendo válida y ahora apunta a los
  bytes buenos: **no hay nada que escribir**.
- **Todas las salidas se benefician sin tocar una plantilla.** La página de
  detalle, la cartelera y `og:image` piden la misma URL de siempre. Es lo que
  permite cerrar B-300 sin un `srcset`, que era la única palanca que quedaba
  (D-149: `sizes` sin `srcset` es decoración).
- `ancho`/`alto` siguen siendo verdad **como razón**, que es lo único para lo que
  se usan (`proporcionDeAfiche` reserva la caja): `4032 / 3024` y `1600 / 1200`
  reservan la misma. Los absolutos pueden quedar viejos —anotado en
  `03-modelo-de-datos.md`— y no hay salida que dependa de ellos. Hay un test que
  fija que el reescalado conserva la proporción, porque de eso depende todo el
  párrafo.

**Verificado de punta a punta contra los emuladores:** subida la portada de
1091,5 KB, la URL de descarga que quedaría en el documento —con su token—
responde **200** y devuelve los 34,0 KB con `Content-Type: image/jpeg`.

Dos consecuencias que no se adivinan:

- **El objeto queda con extensión que no coincide con su contenido**:
  `imagenes/img_x.png` con bytes JPEG y `contentType: image/jpeg`. Es correcto por
  HTTP —el navegador obedece el `Content-Type`— y no rompe ninguna promesa: el
  nombre del objeto **nunca fue** una afirmación sobre el contenido, es el id
  opaco de la fila (B-206 #1). La alternativa era cambiar de path, y cambiar de
  path es exactamente el write-back que esto evita.
- **El `Cache-Control` de la subida tuvo que acortarse.** El original vive unos
  segundos antes de ser reemplazado, y marcarlo `immutable` en esa ventana sería
  pedirle al CDN y al navegador que se queden **un año** con los bytes que están
  por reemplazarse. Así que el panel sube con `CACHE_AL_SUBIR`
  (`max-age=300`) y la Function pone `CACHE_OPTIMIZADO` (un año, inmutable) al
  terminar. Modo de falla si la Function no está desplegada: las imágenes se
  cachean cinco minutos en vez de un año — más egreso de GCS, no una imagen
  rota, y visible en los logs.

### La guarda anti-recursión: **las dos**, y por qué no alcanza una

Es la **trampa 12** del §13, que es la 3 con otra cara. DEC-7d nombraba las dos
formas conocidas y pedía elegir una. Van las dos, y cada una tapa un agujero que
la otra no puede:

1. **`customMetadata` en el objeto derivado** (`MARCA_OPTIMIZADA`). Es la
   **obligatoria**, y es una consecuencia directa de la decisión de arriba: con
   la derivada en la **misma dirección** que el disparador, una guarda por
   prefijo es *estructuralmente imposible*. No hay prefijo que las distinga.
2. **Prefijo separado que el trigger ignora** (`miniaturas/`). Hace falta igual
   porque un trigger de Storage v2 **no se puede filtrar por prefijo en la
   declaración**: se suscribe al bucket entero, así que escribir la miniatura lo
   vuelve a disparar y el corte lo tiene que hacer el handler.

La marca se detecta **por presencia y no por valor**: comparar contra la versión
del pipeline haría que subirla reprocese el bucket entero… y que cada reproceso
se reprocese, que es el loop disfrazado de migración.

#### Storage **no** corta la recursión, y eso hay que tenerlo escrito

El §7.1 dice que Firestore corta a las ~20 iteraciones. **Storage no corta.**
Medido contra el emulador (Storage + Functions), a partir de **una** subida de
2,6 KB:

| | ejecuciones del trigger |
|---|---|
| con la guarda | **3**, y para |
| sin la guarda por marca | **4**, y para — pero **no** por ninguna guarda |
| sin la guarda y con `convieneReemplazar` en `true` | **5077 en 40 segundos, y subiendo** (~120/s) |

**El hallazgo del medio es el que importa.** Hoy existe un **segundo freno
accidental**: la segunda pasada recomprime un JPEG que ya está en su punto fijo,
`convieneReemplazar` dice que no conviene, y entonces se escribe con
`setMetadata` — que dispara `onObjectMetadataUpdated` y no `onObjectFinalized`.
Eso no es una guarda: es la casualidad de que recomprimir sea una contracción y
que el umbral de ahorro sea mayor que cero. El día que `AHORRO_MINIMO` baje a
cero, el freno desaparece sin que nada avise.

Y hay un **tercero**: `idDeObjeto` exige el prefijo de originales para poder
devolver un id, así que también corta. Solo manda cuando faltan las dos guardas a
la vez.

**Cuál guarda corta qué, dicho con precisión, porque la primera versión de D-175
lo decía mal y lo corrigió el `auditor-trampas`:** la miniatura de hoy la corta
**la marca**, no el prefijo, porque el trigger la escribe marcada igual que la
salida principal. Lo que el prefijo cubre es el objeto que aparezca en otro
prefijo **sin** marca — el prefijo que alguien invente mañana, o esa misma
miniatura el día que alguien escriba una derivada y se olvide de marcarla. Es la
guarda que **no depende de que nos acordemos de marcar lo que escribimos**, y por
eso no es redundante; tiene su propio caso afirmado en el test.

Por eso el test del lazo afirma **qué guarda cortó cada vuelta** y no solo que el
lazo terminó: con tres cortes encimados, el conteo de vueltas queda en verde
mientras sobreviva cualquiera. Es la clase de B-265, heredar un filtro «por
construcción» hasta que se deje de heredar.

#### La red

- `tests/imagenes-function.test.ts` **corre el lazo**: un bucket simulado encola
  los disparos que producen las escrituras del trigger. Los bytes bajan en cada
  pasada y siempre se reemplaza, **a propósito**: modela el peor caso y no el
  comportamiento amable de hoy. Sin la marca da `expected 200 to be 3`.
- `tests/clases-de-bug.test.ts` estrena `clase de la trampa 12`, que es una
  regla y no un caso: **todo trigger de Storage que escriba en el bucket tiene
  guarda, y la guarda domina las escrituras**. Hace falta aparte de la de B-82
  porque su noción de «efecto duplicable» son los verbos de creación de Firestore
  y de Calendar, y `bucket.file(x).save(...)` no es ninguno — escribir dos veces
  la misma dirección de Storage no produce un segundo objeto. **El daño de esta
  trampa no es un duplicado, es un lazo.**
- El descubridor de triggers **encontró la Function solo**, que era la promesa de
  D-131 §4: las cuatro clases `onObject*` se habían agregado a
  `CLASES_DE_TRIGGER` el 2026-08-28, antes de que existiera ninguna Function de
  Storage, «porque es el único momento en que el cambio es gratis». El `it` de
  «los seis triggers» se puso rojo el día que se escribió el archivo.

**Dos falsos positivos del detector nuevo, encontrados mutándolo**, y los dos
son la misma lección de B-171:

- `guardaPorMarca` con un `/MARCA_\w+/` suelto daba `true` con la guarda ya
  sacada, porque la Function también **escribe** la marca. Ahora pide la
  **lectura** (`metadatos[MARCA_…]`).
- `guardaPorPrefijo` daba `true` por `idDeObjeto`, que compara el prefijo para
  parsear un nombre y no para ignorar un objeto. Ahora pide que del mismo cuerpo
  salga un `'ignorar'`.

### Qué consume la miniatura, y dónde

**La cartelera**, y es la única candidata que se sostiene con números: es la
**única** página del sitio que pide muchas imágenes a la vez (la home no pide
ninguna desde D-146, el detalle pide entre una y cuatro). Con miniaturas de
**480 px**, recorrer las 30 de producción pasa de **3518,5 KB a 1032,4 KB
(−71 %)**.

480 y no 320 —que daba −84 %— porque la pared es de flyers y **un flyer es texto
metido adentro de un JPEG** (D-147): bajarle la resolución es bajarle la
legibilidad, no el peso de una foto. En el teléfono la columna mide ~343 px CSS.

**La URL de la miniatura se deriva, no se guarda.** `urlDeMiniatura` cambia el
prefijo del path que la URL de descarga lleva URL-encodeado adentro y fuerza
`.jpg`. Eso es lo que completa la decisión de no hacer write-back: ni el path ni
la existencia de la miniatura necesitan un campo en el documento. El token se
descarta porque **no autoriza nada**: verificado contra producción el
2026-09-02, el mismo objeto responde 200 con su token, **sin token** y con un
token inventado — lo que autoriza es `allow get: if true`.

> ⚠️ **La última frase del párrafo de abajo es falsa — ver D-210.** «Un `srcset`
> cuyo candidato no existe hace que el navegador caiga al `src`» **no** es
> cierto: el candidato elegido *reemplaza* al `src` en el algoritmo de selección
> de imagen, así que un 404 deja la imagen **rota**, no degradada. El `src` es el
> respaldo para un navegador sin soporte de `srcset`, nada más. B-320 y B-321 se
> construyeron sobre esa premisa, y D-210 es la corrección: la miniatura entra al
> `srcset` solo si el build la **confirmó** contra Storage. El párrafo queda como
> estaba escrito, para que D-210 se lea contra su original.

`Afiche.urlMiniatura` está puesto y probado; **la plantilla todavía no lo
pinta**, porque `src/pages/cartelera.astro` es de otro frente. Falta un `srcset`
de una línea, con el original como `src` — que es lo único que degrada bien: un
`srcset` cuyo candidato no existe hace que el navegador caiga al `src`. Queda
como **B-320**.

### `sharp` y el prefijo nuevo

- **`sharp` ya estaba en el árbol** (dependencia opcional de Astro, 0.34.5 en
  `package-lock.json`, así que pasa por el `npm audit` del proyecto), pero
  **heredarla del root no alcanza**: `functions/` tiene su propio
  `package.json` y su propio `node_modules` en el deploy. Está declarada ahí. Es
  la primera dependencia binaria del proyecto y cambia el tiempo de deploy de
  las Functions.
- El pipeline **descarta todos los metadatos por defecto** —a `sharp` no hay que
  pedirle que saque el EXIF, hay que tener cuidado de no pedirle que lo deje— y
  pide explícito dos cosas: `.rotate()` sin argumentos, que aplica la orientación
  del EXIF **antes** de descartarlo (sin eso, sacar el EXIF de una foto sacada de
  costado la publica girada 90°), y `.keepIccProfile()`, que conserva el perfil
  de color: misma decisión que el panel toma con el marcador `0xE2`, porque
  descartarlo cambia los colores, y un perfil ICC no lleva ubicación ni autor.
- **El prefijo de la miniatura es `miniaturas/`, hermano de `imagenes/` y no
  hijo.** El motivo estaba escrito de antemano, en el propio test de integración
  de `storage.rules`: «el día que alguien escriba `{ruta=**}` —el patrón más
  natural, y el que va a hacer falta si mañana hay `imagenes/miniaturas/`— la
  lectura sigue andando, todo lo demás sigue verde, y esto se abre sin que nada
  avise». Se le hizo caso. Con el prefijo hermano, `match /imagenes/{archivo}`
  sigue siendo de un solo segmento y el `list` sigue cayendo en el `deny`.
- Sus reglas van **en el mismo cambio**: `allow get: if true`,
  `allow list: if esAdmin()` (trampa 13, y acá importa más que en `imagenes/`
  porque el nombre de la miniatura se **deriva** del del original, así que
  enumerar un prefijo es enumerar el otro), y `allow write: if false` — **ni un
  admin escribe ahí**. No es simetría: la dirección de una miniatura la
  **calcula** el sitio, y dejar escribir ahí sería dejar elegir qué se muestra en
  la cartelera sin pasar por ninguna validación de tipo ni de tamaño, y sin pasar
  por el pipeline que le saca los metadatos.

### El EXIF sigue saliendo dos veces, y sigue estando bien

D-131 §3 decidió que el panel saque los metadatos aunque DEC-7d ponga la Function
después, porque entre una tajada y la otra había imágenes propias públicas. Ahora
existen las dos capas, y las dos se quedan: el panel se puede saltear abriendo la
consola del navegador, la Function no. Es la misma defensa en profundidad que
DEC-7b eligió para el tamaño.

Y una decisión que **no** se tomó, aunque B-220 la listaba: **WebP y AVIF siguen
afuera de `TIPOS_SUBIBLES`.** El ítem decía que la Function los vuelve seguros, y
no del todo: el objeto es público desde el instante en que se sube
(`allow get: if true`) y la Function corre unos segundos después. En esa ventana
un WebP con GPS es una URL pública con las coordenadas de una casa particular.
Volverían a entrar recién con una zona de subida privada, que es otro frente
(**B-322**).

### `convieneReemplazar` reemplaza siempre que haya metadatos

El corte por ahorro es una optimización; el corte por metadatos es una garantía,
y manda sobre el otro. Un original con EXIF, XMP o IPTC se reemplaza **aunque no
ahorre un byte** — o aunque el resultado pese más. La mutación que saca ese
`return` deja la privacidad dependiendo del ahorro de bytes, y es una de las que
se probaron.

### Lo que encontraron los auditores, y era la mitad del valor de este cambio

Los dos corrieron sobre los tres commits, y entre los dos encontraron **un P0, dos
P1 y una corrección de este mismo documento**. Vale enumerarlo porque tres de los
cuatro son cosas que ningún test de este repo podía ver.

#### P0 · la guarda anti-recursión era **escribible desde el cliente**

`decidirOptimizacion` corta cuando el objeto ya trae `optimizada` en su
`customMetadata`… y ese mapa **lo elige quien sube**. `storage.rules` validaba
`contentType`, `size` y la forma del nombre, pero no los metadatos. Así que
alcanzaba una línea en la consola del navegador —

```js
uploadBytes(ref(storage, 'imagenes/img_x.jpg'), archivo, {
  contentType: 'image/jpeg',
  customMetadata: { optimizada: '1' },
});
```

— para que el trigger se salteara **entero** y el JPEG quedara público con su APP1
y su GPS adentro. La capa que este frente presenta como «la que no se puede
saltear» se salteaba desde la misma consola que motiva su existencia.

Es la **tercera defensa del mismo párrafo de DEC-7b**: el tamaño y el tipo se
verifican en las reglas porque el cliente se puede saltear, y la marca también.
Arreglado con una condición sobre `request.resource.metadata`, con su caso de
integración y su mutación. **No reabre el loop**: la Function escribe con el Admin
SDK, que pasa por encima de las reglas.

#### P1 · `sharp` no reporta todos los metadatos, y la rama que **no** recomprime los dejaba pasar — para siempre

`sharp.metadata()` informa `exif`, `xmp`, `iptc` y `comments`. **No informa** lo
que el docblock de `finDelJpeg` documenta como el motivo de existir de ese módulo:
lo que viene después del EOI real (la imagen secundaria MPF de los Samsung, que es
un JPEG completo **con su propio APP1 y su propio GPS**; el MP4 de una motion
photo; el trailer `SEFH`) y los APPn desconocidos (APP2 con índice MPF, APP4–APP12,
el thumbnail `JFXX` de APP0).

**Y era permanente, no un caso perdido.** Si el bloque no lo ve `metadata()`,
`convieneReemplazar` cae al criterio de ahorro; un JPEG ya comprimido no ahorra el
5 %, se toma la rama que **no toca los bytes**… y se le escribe la marca igual.
Como la guarda es por presencia de la marca, ese objeto quedaba **exento para
siempre** del trigger y del barrido: un archivo que nunca se saneó, marcado como
saneado.

Se cerró con `estructuraConocida`, que recorre el archivo y devuelve `false` si no
puede dar cuenta de **todos** los bytes; `conMetadatos` es ahora
`traeMetadatos(meta) || !estructuraConocida(...)`. La regla es «si no lo
entendemos, se recomprime», que es la misma elección de `quedanMetadatos` en el
panel. **Costo medido: cero** — de los 29 JPEG de producción, 28 traen solo APP0 y
uno además APP2 con el perfil ICC; ninguno tiene cola ni APPn desconocido, así que
no recomprime ni una imagen más de las que ya están.

#### Y buscando eso apareció un bloque de 13,6 KB **ya publicado** que ninguna capa veía

La portada de «Usted está aquí» —la misma imagen de 1091 KB de B-300— trae un chunk
PNG **`caBX`** de 13,6 KB: es la caja JUMBF de las **credenciales de contenido
C2PA**, y adentro hay un manifiesto **firmado por Google LLC** («Google C2PA Media
Services») con la herramienta que generó la imagen, un certificado y un `urn:c2pa:`
que identifica esa copia.

Lo dejaron pasar **las dos** capas del panel: `CHUNKS_A_TIRAR` no lo enumera y las
tres marcas de `quedanMetadatos` no lo describen. Estuvo público desde que se
subió.

Se tapó en los dos lados: `caBX` entra a `CHUNKS_A_TIRAR`, y `jumdc2pa` y
`urn:c2pa:` entran a `MARCAS_DE_METADATOS` —la estructura y el identificador, para
que el centinela sobreviva a que el perfil cambie de una a la otra—.

**Y la lección es sobre la forma de la lista, no sobre el chunk.**
`CHUNKS_A_TIRAR` es una lista **negra**: enumera lo que se tira y deja pasar todo
lo que no conoce. Para PNG eso está al revés de lo que hace falta, y los chunks
seguros **son enumerables** (los enumera `estructuraConocida`). Invertirla es
**B-323**; no se hizo acá para no tocar la subida del panel en el mismo commit que
estrena la Function.

> ⚠️ **B-323 ya invirtió la lista.** `CHUNKS_A_TIRAR` no existe más:
> `src/lib/imagenes-archivo.ts` importa `CHUNKS_PNG_SEGUROS` (lista blanca) del
> alias `@png-chunks-seguros`, que apunta al mismo archivo nuevo,
> `functions/png-chunks-seguros.js`, que `estructuraConocida` ya usaba. Es la
> misma lista de los catorce, ahora en un solo lugar y no en dos. El párrafo de
> arriba queda como estaba escrito, para que se lea contra el hallazgo original.
>
> ⚠️ **Y B-869 hizo lo mismo del lado JPEG** (**D-620**, 2026-09-10), que es lo
> que este ítem había dejado explícitamente afuera. El mismo manifiesto C2PA
> viaja en JPEG en **APP11**, que `APP_A_TIRAR` —la lista negra de acá al
> lado— no tiraba: el saneador se quedaba corto justo donde `quedanMetadatos`
> ya miraba, así que la foto se rechazaba en vez de limpiarse. Hoy el JPEG
> también va por lista blanca (`APPN_JPEG_SEGUROS`, `@jpeg-appn-seguros`) y por
> **firma**, no por marcador.

#### P1 · `.rotate()` transpone, y el argumento de «conserva la proporción» no lo cubría

El `auditor-trampas` lo vio y tiene razón en el fondo: `.rotate()` sin argumentos
**transpone** ancho y alto para orientación 5/6/7/8 (una foto sacada con el
teléfono de costado). Si el documento guardara la medida cruda y la Function
publicara la rotada, la proporción quedaría **invertida** —no vieja— y la caja que
el sitio reserva sería la contraria. El test de rotación probaba la Function sola y
el de proporción probaba una imagen ya derecha: nadie los cruzaba.

**Verificado, y hoy coinciden — pero por una razón que no estaba escrita.** No es
casualidad: es el orden de `subirImagen`. El panel saca el EXIF **antes** de medir
y antes de subir, así que la orientación ya no está cuando `dimensiones()` mide ni
cuando la Function abre el archivo, y `.rotate()` no encuentra nada que rotar.
Ahora hay dos `it` que lo fijan: uno cruza los dos lados con el mismo buffer, el
otro afirma que con el EXIF intacto la Function **sí** transpone. La propiedad pasó
de accidental a afirmada.

**Y de paso quedó al descubierto un bug anterior a este frente:** el panel saca la
orientación **sin rotar los píxeles**, así que una foto tomada de costado **se
publica de costado**. `.rotate()` en la Function la arreglaría, pero no llega a
verla nunca porque el tag ya no está. Es **B-324**, y no se arregla acá porque la
salida buena —que el panel conserve solo `Orientation` y tire todo lo demás—
implica emitir un bloque EXIF desde el panel, que es justo lo que `quedanMetadatos`
está puesto para rechazar.

#### Dos correcciones a los detectores, y una a este documento

- **`escribeEnElBucket` era sobre-inclusivo**: aceptaba `bucket.file(` a secas, y
  `bucket.file(nombre).download()` es una **lectura**. Un trigger de Storage futuro
  que solo leyera iba a recibir la exigencia de una guarda que no necesita. Es el
  error inverso a los otros dos falsos positivos de ese bloque —más seguro, igual
  de impreciso— y se apretó ahora, que es cuando es gratis.
- **`roles/storage.objectAdmin` era más de lo necesario, y el motivo escrito estaba
  al revés.** `objectUser` ya trae `.update`, así que alcanza para el `save()`
  encima del original y para el `setMetadata()`. Lo único que agrega `objectAdmin`
  es `getIamPolicy`/`setIamPolicy` **por objeto**: el canal de permisos que **no
  pasa por `storage.rules`** y que por lo tanto no audita nada de este repo.
  Corregido en `08-operacion.md`, junto con la consecuencia que conviene tener al
  lado de la trampa 13: cualquier rol de lectura concede `objects.list`, así que
  `allow list: if esAdmin()` protege **un canal y no el bucket**.
- **Cuál guarda corta qué estaba mal dicho acá y en el código.** La miniatura de hoy
  la corta **la marca**, no el prefijo, porque el trigger la escribe marcada. Ver
  arriba, en la sección de la guarda: la corrección está incorporada y tiene su
  propio `it` con una derivada **sin** marca, que es el caso para el que la guarda
  por prefijo existe.
- **Y un hueco de índice que no es de cobertura**: `src/lib/imagenes.ts` pasó a
  producir texto de la salida 7 (`urlDeMiniatura`) y no estaba nombrado en la fila 7
  de `07-seguridad.md`, ni en la ficha del `auditor-privacidad`, ni en el skill
  `campo-nuevo`. O sea que un cambio futuro a esa derivación **no dispararía la
  auditoría**. Agregado a los tres.
---

## D-180 · La barra final va en los `href`, no en la config del host

**Contexto.** B-293, cerrado el 2026-09-02. Medido contra producción:

```
curl -I https://agendaleh.ar/cartelera   → 301 → /cartelera/
curl -I https://agendaleh.ar/cartelera/  → 200
```

Es el comportamiento por defecto de Firebase Hosting con las páginas que Astro
emite como `carpeta/index.html`. D-165 ya lo había resuelto **para la mitad que
Google mira**: `rutaCanonica` agrega la barra, así que el `canonical`, el
`og:url`, el JSON-LD y el `<loc>` del sitemap salen con la forma que contesta 200
—una canónica que apunta a una redirección es un aviso en Search Console y una
entrada de sitemap que redirige es una URL menos rastreada—.

La otra mitad quedó anotada como deuda: los `href` del propio sitio iban **sin** la
barra y se comían un 301 por click. No rompe nada y no se ve —el navegador sigue la
redirección sin decir nada— y eso es justo lo que lo hacía crónico.

### Las dos salidas, y por qué se eligió la fea

El ítem las dejó escritas y decía, con razón, que **ninguna es obvia**:

| | Qué implica | Por qué no / por qué sí |
|---|---|---|
| `"trailingSlash": false` en `firebase.json` | Firebase sirve `/cartelera` directo y redirige `/cartelera/`. URLs más limpias a la vista | **Da vuelta la dirección del 301**, así que hay que invertir `rutaCanonica` en el mismo commit; y la mitad que decide es la **config del host**, que este repo no puede verificar sin deployar |
| la barra en los `href` | una línea en `rutasPublicas.ts` y un barrido de los literales del markup | URLs con barra a la vista, que es más feo. Pero es la que se puede **verificar acá**: `npm run build` y `grep href="/` sobre `dist/` |

**Se eligió la segunda**, y el argumento decisorio no es estético: es que la
primera pone la corrección de un lado de un par y la comprobación del otro. La
predicción de `rutaCanonica` la hace cierta la config de Firebase más el formato
de salida de Astro, y ninguno de los dos está en un test de este repo — por eso
`tests/canonico.test.ts` afirma que `cleanUrls`, `trailingSlash` y `build.format`
siguen sin tocarse, con el motivo escrito. Cambiar la config habría sido tocar
exactamente la mitad que ese test protege, para ganar URLs más lindas.

**Lo que no se puede hacer es tocar una sola de las dos mitades**, y sigue siendo
cierto en la dirección contraria: el día que alguien quiera `cleanUrls`, ese test
lo manda a dar vuelta `rutaCanonica` en el mismo commit, y ahora también todos los
`href` — que salen del mismo lugar, así que es una línea.

### Y la parte que vale más que el 301: una sola forma escrita

El síntoma era un salto por click. El problema de fondo era que **había dos textos
para la misma página** conviviendo en el repo: uno para enlazar y otro para
indexar, cada uno derivado por su lado. Es la clase de B-88 con el agravante de que
las dos formas *funcionan*.

Hoy hay una y la produce `rutaCanonica`. Las constantes de las páginas fijas están
definidas **pasándolas por ella**:

```ts
export const RUTA_CARTELERA = rutaCanonica('/cartelera');
```

No es un detalle de estilo: escrito `'/cartelera/'` a mano, el literal correcto de
hoy es el literal equivocado del día que la config cambie, y nada lo diría. Con
esta forma, dar vuelta la decisión es editar `rutaCanonica` y nada más.

Entraron en el mismo cambio los constructores que **B-330** iba a necesitar
(`rutaDeTipo`, `rutaDeBarrio`, `RUTA_ONLINE`, `RUTA_GRATIS`), para que el frente de
los hubs no pudiera introducir una segunda forma en cuatro patrones de URL nuevos.

### Lo que faltaba en el relevamiento del ítem

B-293 hablaba de «un barrido de los literales del markup». Los literales no estaban
solo en el markup: `src/lib/ayudaDelSitio.ts` tenía **siete** (`/contacto`,
`/suscribirse`, `/`) y `src/lib/contactoDelSitio.ts` uno (`/ayuda`), y esos textos
se renderizan en dos páginas públicas. Por eso el barrido nuevo mira `.astro` y
`.tsx`, y los dos módulos de texto pasaron a importar las constantes: un `href`
interno es una ruta del sitio, no un dato de la página que lo muestra.

## D-201 · GA4 va en el sitio público, porque es la vara que un anunciante conoce

Cierra la mitad de arquitectura de **B-370** que estaba abierta desde que se cayó
el frente de analítica: qué medidor usa el sitio público, hoy en cero — **cero
eventos, cero cookies, cero JavaScript de telemetría**, verificado en producción
el 2026-09-02 (`docs/16-analitica-del-sitio.md` §1). No es una opción entre
varias: es la que sigue de separar el pedido del dueño en sus dos mitades
(§2 del mismo documento).

**El pedido tiene dos productos distintos, y solo uno pide GA4.** *Vender
publicidad* necesita un número que un anunciante lea en un mail y le crea, no un
número rico. *Mejorar el sitio* necesita precisión sobre un punto concreto —qué
filtro deja cero, quién llega a escribirle al organizador— y eso son eventos
propios, diseñados uno por uno, GA4 o no.

**El motivo de la decisión es la mitad que vende.** Un anunciante no audita un
contador casero por más preciso que sea: no tiene cómo verificarlo, y "confiá en
mí" no es una moneda que se pueda ofrecer en un mail. GA4 es la moneda que ya
conoce — la puede pedir por su cuenta, la reconoce de otros sitios, y no hace
falta convencerlo de que el número es real. Un tablero propio, aunque muestre
exactamente lo mismo, no compra esa credibilidad: hay que ganarla desde cero con
cada anunciante, y GA4 ya viene con ella puesta. Por eso la mitad vendible **no
se diseña**: se instala el tag y a los treinta días hay un número (§2, §6.3).

**Lo que esta decisión no resuelve, y queda abierto a propósito:**

| No decide | Por qué | Dónde vive |
|---|---|---|
| Si el dueño acepta el costo de JavaScript en la página de detalle | Es plata del anunciante, pero el peso lo paga la visita: 152 KB en una página de 18 KB, sin caché útil (`max-age=900`) — §6 | **B-371**, decisión del dueño |
| El consentimiento | GA4 pone cookies de primera parte; qué aviso corresponde es una lectura legal, no técnica | **B-376**, decisión del dueño |

**B-372** (instalar el tag) depende de las dos. Esta decisión es la que las
desbloquea a ambas: sin ella no había ni siquiera qué preguntarle al dueño.

**La regla de que ningún contenido sale a una salida pública** (`07-seguridad.md`,
salida de analítica) sigue rigiendo entera para la mitad que mejora — los eventos
propios de **B-375** no van a mandar qué actividad se miró, igual que la
analítica del panel. La mitad que vende no la necesita: un anunciante pregunta
volumen, no cuál actividad, y GA4 sin un solo evento personalizado no puede
filtrar contenido porque no lo recibe.

**Alternativas para pagar menos, y por qué ninguna reemplaza al snippet estándar**
(medidas en §6.2, no supuestas): cargarlo diferido deshace la cuenta que se
vende — quien entra y se va en dos segundos deja de contarse, y no se sabe
cuánto; Google Tag Manager suma ~100 KB para no hacer nada que el tag directo no
haga; el Measurement Protocol server-side no aplica a un sitio estático y sin
`client_id` real degrada justo los dos números que se venden (usuarios y
sesiones); instalarlo solo en la home mata la pregunta de qué páginas se miran
más, que es una de las que se vende. La recomendación medida es el snippet
`async` estándar, `gtag.js` directo, en todas las páginas públicas salvo
`/admin` — pero instalarlo es B-372, no esta decisión.

Detalle completo, con los números y las preguntas que el tablero contestaría:
[`docs/16-analitica-del-sitio.md`](16-analitica-del-sitio.md).
---

## D-250 · B-376 — el banner es C3, y «rechazar» no manda ni un byte

**Contexto:** `docs/16-analitica-del-sitio.md` §7 dejaba tres caminos (C1 nada,
C2 una página de privacidad, C3 un banner) y recomendaba C2 por ser la que no
le cobra nada al número que se vende. **El dueño eligió C3** — un banner con
«aceptar» o «rechazar», el patrón que hoy es estándar.

**Decisión, en tres partes:**

1. **Sin Consent Mode v2 con default denegado.** El patrón «hoy estándar» que
   `gtag.js` documenta es cargar el tag siempre, con
   `analytics_storage: 'denied'` por defecto, y solo actualizar el consentimiento
   cuando la persona decide. **No se implementó así**, porque en modo denegado
   GA4 igual manda pings sin cookies — y eso hace que el botón «Rechazar»
   mienta: alguien que lo aprieta espera que no se mande nada, no que se mande
   igual sin una cookie. Acá **si rechaza, no se carga el tag**: no hay
   `gtag('consent', ...)`, hay «se instala o no se instala» (`debeCargarGA` /
   `debeMedirSitio`, `src/lib/analyticsSitio.ts`).
2. **Hasta que la persona decide, no se mide.** No hay un tercer estado
   «mientras tanto, sin cookies»: `debeMostrarBanner`/`debeCargarGA` solo
   conocen `'sin-decidir'`, `'aceptado'` y `'rechazado'`, y el tag **nunca**
   se carga en el primero.
3. **La preferencia se guarda en el navegador de cada uno, nunca en
   Firestore.** No hay nada que guardar del lado nuestro y no queremos
   empezar a tener datos de visitantes — el §4 de `07-seguridad.md` es
   explícito en que del público no se guarda nada. Vive en una sola clave de
   `localStorage` (`CLAVE_CONSENTIMIENTO`, `analyticsSitio.ts`) y se puede
   revisar y cambiar después con el control «Cookies» que el propio banner
   deja siempre disponible una vez decidido — un banner sin forma de revisar
   la decisión es peor que no tenerlo.

**Lo que se pierde, y hay que poder defenderlo:** el número que se le vende a
un anunciante **baja por lo que rechace la gente**. Es la consecuencia que el
§7 del diseño ya anticipaba al describir C3 («la métrica que se vende cae por
lo que rechace la gente») y que el dueño aceptó al elegirlo. Un número que
subestima se puede defender frente a un anunciante — uno que se infla con
tráfico no consentido, no.

**Costo de UI:** los dos botones —«Aceptar» y «Rechazar»— son dos bloques del
mismo tamaño, el mismo padding y el mismo peso de fuente (uno macizo en
`acento`, el otro con borde de `tinta`), nunca un botón contra un link de
texto: es la garantía explícita contra dark patterns que el pedido puso por
escrito.

---

## D-251 · B-371 — se acepta el costo de JavaScript en la página de detalle

**Decisión:** instalar el snippet de GA4 (`gtag.js`, forma 1 del §6.2 del
diseño) en **todas** las páginas públicas, la de detalle incluida, y nunca en
`/admin`.

**El número, tal como lo midió el §6.1 del diseño y como el dueño lo vio antes
de decidir:** `gtag.js` pesa **155.578 bytes transferidos** (gzip) contra los
**18.341 bytes** de HTML de la página de detalle — el tag es **8,5 veces la
página**, y con un `cache-control: private, max-age=900` (15 minutos) no se
amortiza: es un costo de casi cada visita, no solo de la primera.

**Motivo para aceptarlo igual, y no una de las formas más baratas del §6.2:**
las alternativas que ahorran bytes —cargarlo diferido, o solo en la home—
pagan con **credibilidad**, que es el requisito de la mitad que motiva el
pedido (vender publicidad con un número de GA4). Un número que subestima **no
se sabe por cuánto** subestima, y eso no se puede defender frente a un
anunciante. Se aceptó el costo entero a cambio de un número entero.

**Lo que sí se aplicó del §6.3 sin costo:** `gtag.js` directo y nunca Google
Tag Manager (ahorra ~100 KB por no perder nada), `async` de verdad, y nunca en
`/admin` — el panel ya mide con su propia proyección y ahí el `page_view`
automático sí sería una fuga.

**Falta medir de nuevo tras el deploy real** (el número de este documento sale
de pegarle al tag en producción desde `curl`, no del build de este repo): si
en un año el tag pesa distinto, la decisión se revisa con el número nuevo, no
con este.

---

## D-252 · B-372/B-375 — la analítica del sitio público no hereda la del panel

Tres decisiones de implementación, ninguna heredada de `analytics-eventos.ts`
(el panel): «la proyección que hace segura la analítica del panel no se
hereda», dice el §5.4 del diseño, y hay que construirla de nuevo con sus
propios tests.

1. **El `page_location` que se manda a GA4 recorta la query entera, no un
   parámetro a la vez** (`ubicacionSinQuery`, `analyticsSitio.ts`). El
   `page_view` automático de `gtag.js` manda la URL completa, y la island de
   filtros escribe el texto del buscador en la query (`?q=...`, `aQuery` de
   `listadoPublico.ts`): sin este recorte, lo que alguien tipeó en el
   buscador de un sitio de actividades literarias se habría convertido en
   telemetría hacia un tercero por el solo hecho de instalar el tag. Se
   recorta la query **entera** y no un parámetro con nombre, porque es más
   simple de auditar y no depende de acordarse de sumar un eje nuevo el día
   que se agregue uno a la query. **Desvío desde D-1272:** la pareja de campaña
   de una lista cerrada pasa; todo lo demás se sigue recortando.
2. **El clic de inscripción manda la vía, nunca el destino** — `via` se
   agregó a `AccionDeInscripcion` (`detallePublico.ts`) para que la plantilla
   pueda poner un `data-via="mail"` sin tener que derivarlo del `href`
   (`mailto:`, `wa.me/`, `instagram.com/`, o una URL de formulario), que sí
   podría tentar a alguien a leer el destino real más adelante.
3. **El filtro sin resultados manda el eje que `ejeQueSobra` ya identifica,
   no todos los ejes activos.** Es la misma señal que la pantalla ya
   muestra («Probá sin el filtro de…»): el único eje que, sacado, deja de dar
   cero. Cuando ninguno lo explica solo, el evento se manda igual pero sin
   `eje` ni `slug` — sigue siendo una señal válida y no hace falta inventar
   un valor «combinado» fuera de vocabulario.

Y una guarda que no es nueva pero se repitió a propósito: **el `slug` de ese
evento pasa por un formato de slug** (`^[a-z0-9]+(-[a-z0-9]+)*$`), no por un
vocabulario cerrado enumerado a mano — un texto de buscador con mayúsculas,
acentos o espacios no matchea y se descarta entero, en vez de viajar.

---

## D-253 · B-372 — GA4 tiene un productor que este repo no controla, y hace falta un paso manual del dueño

El `auditor-privacidad` encontró, sobre el mismo cambio que instala el tag, que
recortar el `page_location` no alcanza: **GA4 manda cosas por su cuenta que
ningún código de acá puede pisar.**

**Lo que se arregló en código, y entra en el mismo cambio que D-252:**

1. **El `page_referrer` también se recorta**, no solo el `page_location`.
   Navegar de `/?q=...` a la página de detalle mandaba, sin este segundo
   recorte, la URL de origen **entera** como referrer del `page_view` de
   llegada — el mismo dato que el primer recorte ya sacaba, por una puerta
   distinta. `ubicacionSinQuery` se reusa para las dos.
2. **El shim de `gtag` usa `arguments`, no un array armado con rest params.**
   `dataLayer.push(arguments)` es el snippet exacto que documenta Google;
   `dataLayer.push([...args])` construye un array de otra forma, y el riesgo
   —no verificado contra el `gtag.js` real, pero gratis de evitar— es que la
   librería, una vez cargada, ignore en silencio las entradas que no
   reconoce como `arguments`. Igualar el snippet real no cuesta nada y saca
   la duda.

**Lo que NO se puede arreglar en código, y queda como acción manual
bloqueante (B-480):** una vez que `gtag.js` carga, su **Enhanced
Measurement** —prendido por default en toda propiedad nueva— manda tres
cosas que no pasan por `construirEventoSitio` ni por `ubicacionSinQuery`:

| Qué manda solo | El dato que se escapa |
|---|---|
| **«Búsquedas en el sitio»** | lee parámetros de query con nombres típicos —`q` entre ellos— y los manda como `search_term`. Es el texto del buscador (`aQuery`, `listadoPublico.ts`), la misma fuga que el §5.3 del diseño ya había señalado, por una puerta que ningún recorte de `page_location` tapa |
| **«Cambios de página según el historial del navegador»** | la island de filtros llama a `replaceState` en cada tecla; esta función de GA4 dispara un `page_view` nuevo por cada uno, leyendo la URL **en el momento** y no la recortada del `config` inicial |
| **«Clics salientes»** | manda el `link_url` completo de un link a otro dominio — el botón de inscripción linkea a `wa.me/<teléfono>` o a `instagram.com/<handle>`, exactamente el **destino** que `via` existe para no mandar |

**No hay un parámetro de `gtag('config', ...)` que las apague.** Son ajustes
del flujo de datos en la consola de GA4 (Administrar → Flujos de datos → el
flujo → Enhanced measurement), la misma clase de paso manual que
`docs/09-analitica.md` ya documenta para el panel («qué tiene que hacer el
dueño») — acá es **bloqueante**: instalar el tag sin apagar «Búsquedas en el
sitio» y «Clics salientes» manda de más aunque todo el código de este repo
esté bien. Documentado en `docs/07-seguridad.md` (salida 12) y anotado como
**B-480** en el `BACKLOG`, bloqueando el cierre real de B-372 aunque el
código y el enganche en `Base.astro` ya estén hechos.


---

## D-254 · Se saca el `preconnect` a GA4 en vez de condicionarlo

**Encontrado antes de pushear, no en producción.** `Base.astro` tenía
`<link rel="preconnect" href="https://www.googletagmanager.com">`, condicionado
solo a `conChrome` (para no ofrecerlo en `/admin`) — sin ninguna condición de
consentimiento. El coordinador lo encontró leyendo `dist/index.html` de un
build real, antes de pushear el merge.

**Por qué un `preconnect` sin condicionar rompe D-250.** No es una pista
pasiva: el navegador resuelve DNS, abre TCP y completa el handshake TLS con SNI
para el host **en el load**, antes de que exista cualquier script y sin que la
persona haya tocado el banner. No manda la URL ni cookies, pero sí le dice al
borde de Google que este navegador, desde esta IP, entró al sitio — y eso
pasaba también para quien **rechaza**. D-250 promete «hasta que la persona
decide, no se mide»; con el `preconnect` puesto, esa frase era falsa desde el
primer render.

**Decisión: sacarlo, no condicionarlo.** En un sitio estático el `<head>` es el
mismo HTML para todo el mundo — la decisión de consentimiento vive en el
`localStorage` de cada visitante, y `Base.astro` no la conoce cuando genera la
página. No existe un `preconnect` condicional acá. Ponerlo por JavaScript un
instante antes de inyectar el script del tag tampoco ahorra nada: el pedido del
script sale en el mismo tick que lo haría sin el `preconnect`.

**Costo de sacarlo:** unos milisegundos de DNS/TLS en la primera carga del tag,
y solo para quien **ya aceptó** — el único momento en que ese tiempo se
gastaba con sentido. Barato al lado de lo que costaba dejarlo.

**La red que faltaba:** `tests/terceros-antes-del-consentimiento.test.ts` lee
el HTML **construido** (no el fuente — reimplementaría el parser de Astro) y
exige que todo host de un `<link>` de conexión (`preconnect`/`dns-prefetch`/
`prefetch`/`preload`/`stylesheet`), un `<script src>` o un `<iframe src>`
absoluto esté en una lista blanca explícita, con el motivo escrito al lado de
cada host. Hoy la lista tiene dos entradas —`fonts.googleapis.com` y
`fonts.gstatic.com`, las tipografías del sistema visual (B-260), anteriores a
todo esto y sin tocar en este ítem— y no tiene `googletagmanager.com`.

**No mira `<img>` a propósito.** El host de la imagen de una actividad varía
por documento (un flyer puede vivir en Instagram) y es una salida pública ya
decidida y auditada en `07-seguridad.md`, sin relación con el consentimiento de
analítica. Lo que este chequeo cuida es la **infraestructura fija** que sale
igual en todas las páginas porque viene de un layout o componente compartido —
que es exactamente la clase de bug que causó esto.

**Mutación probada:** se repuso el `<link rel="preconnect">` a mano en
`Base.astro`, se corrió el build y el test pasó a rojo nombrando
`www.googletagmanager.com` y el archivo exacto en las doce páginas construidas
(incluida `/admin`, porque la mutación de prueba no llevaba `conChrome`). Se
sacó de nuevo y se confirmó que vuelve a pasar.

**Anotado también, no resuelto:** las tipografías son, hoy, la misma clase de
conexión a un tercero en el load que este ítem acaba de sacar — solo que
decidida antes y sin la lupa del consentimiento encima. Autoalojarlas la
eliminaría del todo. Es una decisión de otro día: **B-481** en el `BACKLOG`.

---

## D-273 · El aviso «ya-paso» se saca del todo (revierte D-270)

**Contexto.** D-270 reescribió el aviso «ya pasó y sigue publicada» para que no
sonara a fricción. El dueño, al verlo ya reformulado, marcó el problema de fondo,
que el reencuadre no tocaba: **«en un año será enorme, no sirve para nada»**.

**Tenía razón, y es estructural, no de texto.** El aviso listaba *toda* actividad
publicada sin fecha futura — o sea el archivo entero, que sólo crece. Reformular
el título no cambia que:

- para la **mayoría** (las actividades únicas) no hay ninguna acción posible;
- el **único** caso accionable —un ciclo que vuelve y necesita fechas nuevas— no
  se puede distinguir del resto con los datos que hay;
- el archivo **ya vive en `/pasadas`**, así que el tablero lo estaba duplicando
  como lista de pendientes.

Una lista que crece sin techo y que para casi todo no pide nada enseña a ignorar
el tablero — el costo que D-270 ya nombraba, sin sacar la conclusión.

**Decisión.** Se elimina la clase de aviso `ya-paso` (título, filtro y su lugar
en `CLASES_DE_AVISO`). **Se conserva la cobertura «cuántas publicadas tienen
fecha futura»** (`publicadas.conFuturo`): dice lo mismo —qué parte del catálogo
sigue vigente— pero como **número acotado**, no como lista que crece. Quedan cinco
avisos, los cinco accionables y de tamaño acotado.

**Qué se pierde, y por qué está bien.** El recordatorio de «este ciclo terminó,
¿le cargás fechas nuevas?». No se puede aislar ese caso hoy; si más adelante el
modelo distingue «ciclo recurrente» de «actividad única», se puede reponer
**acotado a eso**, que es lo que D-270 intentaba aproximar listando todo.

## D-270 · El aviso «ya-paso» se reencuadra: no es una fricción, es el archivo funcionando

> **Superada por D-273 (2026-09-03):** el aviso se sacó del todo. Esta entrada queda por el rastro del razonamiento.

**El dueño lo marcó textual: «los eventos siguen publicados como archivos, no
entiendo el aviso».** Tenía razón. El tablero «Estado del catálogo» (B-370,
D-860) traía un aviso, «Publicadas a las que no les queda ningún encuentro»,
con el texto «Ya pasaron y siguen figurando como publicadas» — al lado de
avisos que sí son fricciones reales a arreglar (la inscripción cerrada con
gente que todavía puede escribir, sin flyer, sin etiquetas). Pero que una
actividad publicada **siga publicada** después de pasar es exactamente el
comportamiento correcto: se convierte en archivo, su página de detalle sigue
viva, el slug es inmutable (§2.1 y §2.2 del `CLAUDE.md`, `/pasadas` es ese
archivo). El texto viejo describía una anomalía donde no hay ninguna.

**Dos caminos, y se eligió el (a):** reescribir el texto para que sea
informativo y no alarmante, o sacar el aviso de la lista de fricciones y
mostrarlo aparte como estado. Se descartó (b) — separar la sección — porque el
tablero no distingue hoy ninguna otra gravedad de forma estructural (los seis
avisos comparten la misma forma de tarjeta, ordenados por gravedad en una sola
lista); crear una sección nueva para uno solo habría sido más superficie para
un caso que el texto ya resuelve. Se aplicó (a): el título pasa a «Terminaron y
pasaron al archivo» y el «porque» explica la única acción real —«si alguna es
un ciclo que vuelve, cargale las fechas nuevas; si fue una actividad única, no
hay nada que hacer»— en vez de sonar a alarma.

**Y se movió al final de `CLASES_DE_AVISO`.** El orden de la lista es por
gravedad (comentario ya existente en el código), de lo que le hace perder algo
a alguien de afuera arriba, a lo que nos hace perder trabajo propio abajo. Un
aviso que la mayoría de las veces no pide ninguna acción no puede ir segundo,
al lado de «inscripción cerrada» que sí es urgente. Queda último, después de
`esperando`.

**Lo que NO se tocó: el filtro.** `publicadas.filter(a => (a.sesiones ?? []).length > 0 && !tieneFuturo(a, ahora))`
sigue exactamente igual — el criterio de qué actividad se señala es correcto,
lo que estaba mal era cómo se presentaba. Cerrado con `tests/estado-del-catalogo.test.ts`
(dos casos nuevos: la posición en `CLASES_DE_AVISO` y el texto del aviso, con
mutación probada — revertir el cambio los pone en rojo).

Ítem: **B-500**.

---

## D-271 · El tablero pasa a pestañas internas, con el patrón de teclado que a `CentroAyuda` le faltaba

**Por qué.** El dueño pidió que el tablero «Estado del catálogo» (B-370,
D-860) deje de ser una página larga, y con la mitad nueva de B-502 sumándose
abajo, apilar una tercera sección la volvía un scroll interminable de verdad.
`EstadisticasPanel.tsx` es un island `client:only`: sobra JavaScript para
pestañas reales, así que no hace falta ninguna navegación ni un cambio de
ruta — es estado de React, como ya lo es todo lo demás de la pantalla.

**Dos pestañas de primer nivel: «El catálogo» y «El sitio público».** No tres
ni cinco — son las dos mitades que el propio [`16-analitica-del-sitio.md`](16-analitica-del-sitio.md)
§2 ya distingue («los números para vender» y «los números para mejorar» son
la mitad de abajo; «lo que hay cargado» es la de arriba), así que la pestaña
no inventa una categoría nueva, refleja una que ya existía en el diseño.

**El patrón: WAI-ARIA APG, «tabs con activación automática».** `role="tablist"`
en el contenedor, `role="tab"` + `aria-selected` + `aria-controls` en cada
botón, `role="tabpanel"` + `aria-labelledby` en el contenido, y roving
`tabIndex` — solo el botón activo lleva `tabIndex=0`, los demás `-1`, así que
`Tab` entra una sola vez a la pestaña activa y no obliga a tabular por las dos.
Las flechas (`←`/`→`) mueven el foco **y** cambian la pestaña activa en el
mismo gesto, sin esperar un `Enter` después; `Home`/`End` van a los extremos.

**Por qué no reusar el patrón de `CentroAyuda` tal cual.** `CentroAyuda.tsx`
(Guía/Novedades del centro de ayuda) ya usa `role="tablist"`/`"tab"`/`"tabpanel"`
con la misma estética (`claseBotonTinta`/`claseBotonSecundario`), pero **solo
cablea el click** — sin flechas, sin roving `tabIndex` (los dos botones llevan
`tabIndex` implícito). Con dos pestañas y un mouse a mano nunca se notó. Este
tablero copia la forma visual y agrega la navegación por teclado completa: es
la pieza que faltaba, no una nueva. Queda anotado por si alguna vez conviene
extraer un hook común — hoy son dos usos, no tres, y extraer con dos instancias
suele producir la abstracción equivocada.

**Reorganización de «El catálogo», no solo el nombre de pestaña.** «Lo que se
publica» y «Qué hay cargado» pasan de estar apiladas a ir lado a lado desde
`lg` (`grid gap-8 lg:grid-cols-2`). Los avisos siguen arriba y a todo lo ancho
porque siguen siendo lo accionable — eso no cambia.

**Sin telemetría nueva.** `estadisticas-abrir` sigue siendo el único evento de
esta pantalla (§8.3 del documento): cuál pestaña mira alguien no cambia si vale
construir B-374, así que medir el cambio de pestaña sería medir por medir —
la misma disciplina de «diez eventos bien elegidos» de `09-analitica.md`.

**Verificado con DOM real**, no con el fuente: `tests/estadisticas-pestanias.render.test.tsx`
(qué panel se ve al hacer click, `ArrowRight`/`ArrowLeft` con wrap, y el roving
`tabIndex`), con mutación probada — se fijó el panel mostrado en «catálogo» sin
importar la pestaña activa, y dos tests pasaron a rojo señalando exactamente
eso.

Ítem: **B-501**.

---

## D-272 · La pestaña «El sitio público»: andamiaje honesto, ni un número inventado

> **Superada en parte (2026-09-07): la franja fija del punto 1 ya no existe.**
> El dueño sacó, mirando la pantalla publicada, los cuatro párrafos de arriba de
> la pestaña —el que explicaba de qué es, el «hay datos desde el…», el de
> «GA4, 28 días contra los 28 anteriores» y el «resumen calculado el…»—. El
> argumento para conservarlos y por qué perdió están en el comentario de
> `PanelSitioPublico` (`src/components/admin/EstadisticasPanel.tsx`).
>
> **La decisión no cambió**: ni un número inventado, y un vacío que dice por qué
> está vacío. Lo que caducó es la forma. Lo que hacía la franja lo siguen
> haciendo otras piezas: los cuatro estados de `QueFalta` (nunca corrió, falta un
> paso de consola, la API falló, o hay cero de verdad), la `variacion` en `null`
> cuando no hay ventana anterior contra la cual comparar, y `ga4.desdeCuando`,
> que sigue en el dato aunque no se pinte. B-1086.
>
> Lo de abajo queda como estaba escrito, igual que D-270 frente a D-273.

**El problema que esta decisión resuelve.** El pedido quería vistas, páginas
más vistas, secciones, clics y fricciones **en el panel**. Esa lectura —la
Data API de GA4 vía una Cloud Function— es **B-374**, y no se puede construir
todavía: GA4 no mide retroactivo (§9.2 del documento) y hace falta al menos un
mes de datos desde que el tag mide de verdad. Construir la pestaña sin esos
datos deja dos caminos malos — no construir nada (el pedido de tres cosas queda
en dos) o mostrar números de relleno (mentirle al dueño en la única pantalla
que existe para no mentirle, justo la que el pedido original quería para
vender confianza a un anunciante). Se eligió un tercer camino: **construir la
estructura, con un estado vacío deliberado.**

**Qué tiene la pestaña, concretamente:**

1. Una franja fija que dice tres cosas sin adornos: que hoy no hay un solo
   número y es a propósito; la fecha exacta desde la que hay algo que medir
   —**el 3 de septiembre de 2026**, el día en que el tag de GA4 empieza a
   medir en producción (B-372, B-480 ya resuelto)—; y qué falta en concreto
   (un mes de datos + la Function de B-374), no un genérico «próximamente».
2. Dos grupos de filas, calcados de la tabla del [§2](16-analitica-del-sitio.md#2--dos-mitades-y-no-una)
   del documento de arquitectura: «Para ofrecer a un anunciante» (lo que GA4 da
   solo) y «Para mejorar el sitio» (los dos eventos propios, `clic_inscripcion`
   y `filtro_sin_resultados` — ya instalados por B-375, esperando volumen).
   Cada fila con su explicación en el idioma del dueño y un «sin datos aún», en
   vez de un número o un gráfico vacío que se puede confundir con un error.

**Lo que se decidió no inventar.** El pedido nombraba «secciones» como una
métrica propia. El documento de arquitectura ya la había retirado a propósito
en su §3.1 —«categoría de herramienta, no pregunta»— y la convirtió en la
pregunta 2 («¿qué páginas se miran más?»). Esta pestaña no la resucita como
fila aparte: la fila «Las páginas más vistas» aclara que agrupar por sección
(inicio, cartelera, agenda por mes, detalle, archivo) es la misma pregunta,
vista agrupada — una decisión de presentación cuando B-374 exista, no una
métrica nueva que este cambio esté prometiendo.

**Diseño visual: se mantuvo el lenguaje ya establecido del panel** (bordes
finos `border-borde`, sin sombras, densidad, la paleta `tinta`/`acento` que ya
usa el resto de `EstadisticasPanel.tsx`), en vez de importar el sistema
«Brutalismo editorial» de [`docs/referencias/sistema-visual.md`](referencias/sistema-visual.md)
tal cual —radio 0 en todo, tipografía Bodoni Moda/Archivo Narrow— porque ese
sistema está aprobado y aplicado para el **sitio público**, no para `/admin`,
y el resto del panel (`Campo.tsx`, `CentroAyuda.tsx`, y el propio tablero) usa
hoy bordes redondeados (`rounded-md`) de forma consistente. Mezclar dos
lenguajes visuales en una sola pantalla —uno filoso y otro redondeado— habría
sido peor que no aplicar ninguno de los dos a fondo. Lo nuevo de esta pestaña sí
sigue el espíritu que pide el sistema —sin sombras, sin degradados, reglas
finas, densidad— y no agrega radio nuevo donde antes no lo había. Si el panel
entero adopta el sistema visual del sitio alguna vez, es un cambio consciente
y parejo, no uno que empiece por una sola pestaña.

Ítem: **B-502**.
## D-230 · `usos` cuenta contra el documento anterior, no con una lectura extra

**Problema (B-340):** `registrarUsos` sumaba 1 por guardado, así que editar (o
re-guardar borrador, B-183) la misma actividad varias veces inflaba `usos` de su
tipo, arancel, barrio y etiquetas sin que nadie hubiera vuelto a elegir esa
opción. Rompe los dos trabajos del §4.3: ordenar por frecuencia real y detectar
un `usos: 1` como typo colgado.

**Las alternativas que el ítem dejaba abiertas:** una lectura extra a Firestore
antes de guardar, que `actualizarActividad` devuelva el `before` que la Function
de historial ya escribe, o descontar el uso viejo cuando una etiqueta se
reemplaza.

**Lo decidido:** ninguna lectura nueva. `ActividadFormulario` ya tiene `inicial`
—el documento tal como estaba cuando el formulario se abrió, cargado una sola
vez— y hasta ahora nadie lo usaba para esto. Se lo pasa a `guardarActividad`
como `anterior`, y `usosAContar(guardado, labelsNuevos, tagsNuevos, anterior)`
resta lo que ya estaba en `anterior` además de lo recién creado con "Otro"
(B-168): las dos restas conviven, no se reemplazan.

**Por qué alcanza sin tocar `actualizarActividad`:** el componente del
formulario se desmonta después de **cualquier** guardado (`AdminApp.tsx` vuelve
siempre a la vista anterior), así que dentro de una misma sesión de edición
`inicial` nunca queda desactualizado por un guardado propio — no hay reintentos
sobre la misma instancia que pudieran recontar un cambio ya contado. Reabrir la
actividad más tarde trae un `inicial` fresco de Firestore, que es exactamente
la comparación correcta.

**Consecuencia en una actividad nueva:** sin `anterior` (no hay documento previo)
se cuenta todo, igual que antes — no hay nada que restar.

## D-231 · La plataforma «a confirmar» se detecta por slug, nunca por label

**Problema (B-190):** con la opción base `a-confirmar` sola (`{slug:
'a-confirmar', label: 'A confirmar'}`), el detalle público y el texto para
redes leían el *label* igual que cualquier otra plataforma real — «Online por A
confirmar», `VirtualLocation { name: "A confirmar" }` en el JSON-LD— y eso
publica una plataforma que no existe, justo en el lugar que Google indexa
primero.

**Lo decidido:** `ModalidadDeDetalle.plataformaAConfirmar` (y su equivalente
inline en `textoRedes.ts`) se calcula comparando `online.plataforma` —el
**slug** guardado— contra `'a-confirmar'`, nunca comparando el label resuelto
contra el string `"A confirmar"`. El label es texto editable desde la pantalla
de Opciones (§4.3): si alguien lo renombra a «Por confirmar» o «TBD», una
detección por label deja de disparar y el sitio vuelve a publicar el nombre
inventado sin que nada avise. El slug es la identidad estable de la opción; el
label es cosmético.

**Consecuencia por consumidor**, tres, no cuatro (el cuarto, `functions/
calendario.js`, ya leía bien con «Plataforma: {label}»):

- `dondeCorto` (`detallePublico.ts`): "Online, plataforma a confirmar" en vez de
  "Online por {label}".
- El JSON-LD (`lugaresDe`, mismo archivo): el `VirtualLocation` sale **sin**
  `name` — no hay plataforma que nombrar, y `VirtualLocation` no exige el campo.
- `bloqueDonde` (`textoRedes.ts`): cae al genérico "Encuentro virtual", que ya
  existía para el caso sin plataforma.

## D-232 · Las fechas del formulario se validan con el mismo parser que las convierte, y `superRefine` en vez de `refine`

**Problema (B-200):** `sesionSchema` y `modalidadFilaSchema` comparaban fechas
con `new Date(a) > new Date(b)` sin verificar antes que fueran parseables.
Medido antes de decidir nada: en `sesionSchema` (las dos fechas obligatorias)
una fecha corrupta **ya** hacía fallar la comparación —cualquier comparación
contra `NaN` da `false`—, pero con el mensaje equivocado. El agujero de verdad
estaba en `modalidadFilaSchema`, donde las dos fechas son opcionales y el corto
circuito `!m.inicio || !m.fin || …` corta antes de comparar nada: una ventana
con una sola punta corrupta pasaba entero. Lo mismo en `inscripcion.cierra`, sin
ninguna guarda. Los dos casos llegaban intactos a `formADocumento`, que recién
ahí tiraba `Fecha inválida: "…"` — el crash real que B-200 reporta.

**Lo decidido:**

1. `fechaValida()` en `schema.ts` usa `deDatetimeLocal` de `lib/sesiones.ts` —el
   mismo parser que `formADocumento`— en vez de reimplementar el chequeo
   (B-72/B-75, D-20): antes solo `formADocumento` sabía distinguir una fecha
   corrupta de una válida, y se enteraba después de que el schema ya había dado
   el visto bueno.
2. Los dos `.refine` pasan a `.superRefine`, para poder emitir un mensaje
   distinto según cuál fecha falló («Fecha de inicio inválida» / «Fecha de fin
   inválida») en vez de agrupar todo bajo «tiene que terminar después de
   empezar», que es engañoso cuando el problema es que se tipeó cualquier cosa
   y no que el orden está invertido.
3. `inscripcion.cierra` gana su primera guarda de forma, en el `superRefine`
   incondicional del schema (el mismo donde ya viven las dos reglas de la
   galería que corren en los dos niveles, D-120): es forma, no completitud —
   una fecha corrupta haría ilegible el documento, no lo dejaría incompleto.

## D-292 · La vista calendario del panel usa la misma puerta que el evento público para numerar

**Contexto (B-163).** D-190 ya había unificado la **aritmética** del número de
encuentro (`numeroDeEncuentro`, compartida por `@calendario`) pero dejó la
**puerta** —¿se muestra el número?— sin decidir a propósito: el evento numera
solo si `esCiclo` está tildado (`elEventoNumeraElCiclo`), y la vista calendario
del panel (`encuentrosDe`) numeraba **cualquier** actividad de más de una
sesión. El schema prohíbe `esCiclo` con menos de dos sesiones pero no el
recíproco, así que tres encuentros sin tildar el ciclo eran un documento válido
donde el panel decía "Encuentro 2 de 3" y el evento público no decía nada — dos
criterios para lo mismo derivado, la forma que D-71 y D-20 existen para evitar.

**Decisión: la vista calendario del panel adopta `elEventoNumeraElCiclo`**, la
misma función que ya usa `construirDescripcion`, en vez de tener su propia
puerta. Se agrega `numeraElCiclo: boolean` a `Encuentro`
(`src/lib/calendarioPanel.ts`) y `CalendarioActividades.tsx` la usa para decidir
si pinta "Encuentro N de M" — la aritmética (`indice`/`total`) se sigue
calculando siempre, se muestre o no, así que no hay nada que recalcular el día
que se tilda `esCiclo`.

**Por qué esta de las dos salidas, y no "que el evento numere sin `esCiclo`".**
D-190 dejó escritas las dos, con su costo:

- *que el evento numere con más de una sesión aunque no sea ciclo* → le cambia
  el texto a los eventos **ya publicados** de esas actividades: a quien los
  tiene agendados se le reescribe el evento sin que nada haya cambiado para él.
  Es el argumento de D-95 y B-84 otra vez, y es exactamente lo que este cluster
  de decisiones (D-95, D-190, D-191) viene evitando en cada esquina.
- *que el panel deje de numerar sin `esCiclo`* → **no toca ningún evento
  publicado.** Es la que se eligió.

El costo que se acepta, a propósito: una actividad de más de una sesión sin
`esCiclo` tildado vuelve a mostrar sus filas sin número en la vista calendario
del panel — el problema que la regla 1 de D-70 existe para resolver ("varias
filas con el mismo título se leen como varias actividades"). Se acota porque en
la práctica el caso es de borde: el formulario tilda "es ciclo" solo como parte
de la cascada de "club de lectura" y "feria" (§11 del CLAUDE.md), así que casi
toda actividad de más de una sesión ya llega con `esCiclo` tildado. Si en el uso
real aparece seguido una actividad de varias sesiones deliberadamente sin
`esCiclo`, revisar esta decisión — pero no reescribiendo eventos ya publicados
sin que el dueño lo pida explícitamente.

**Es reversible en una línea:** `numeraElCiclo` es un campo derivado, no
guardado; volver al criterio anterior (`total > 1`) no requiere ninguna
migración de datos.

Tests: `tests/costuras.test.ts` (`sin esCiclo ni el panel ni el evento
numeran; con esCiclo, los dos`) fija la aritmética, la puerta compartida y que
el panel la respeta, los tres a la vez. `tests/calendarioPanel.test.ts` cubre
además el caso de una sola sesión con `esCiclo` tildado (el schema no prohíbe
el recíproco).

## D-293 · Leer Calendar de verdad es un script que impersona la service account, no un `onCall` del panel

**Contexto (B-125, la mitad que quedaba tras D-191).** D-191 ya resuelve el
caso en que una escritura genuina descubre un evento borrado a mano (un
`actualizar` que pega 404 se recrea). Lo que seguía sin cerrar es enterarse
**sin** esa escritura: la vista calendario sigue leyendo `calendarEventId` del
documento y asumiendo que eso es lo que Calendar tiene (D-71). Cerrarlo pide
preguntarle a la API, y la identidad para hacerlo es la de la Function
(`calendar-sync@…`, D-06) — el panel no tiene, ni debería tener, credenciales
propias contra Calendar.

**Decisión: un script (`scripts/verificar-calendario.mjs`), no un `onCall`
nuevo en `functions/`.** Las dos vías estaban sancionadas desde D-191 ("el
panel o un script"); se elige la segunda porque un `onCall` suma una superficie
de auth nueva —un endpoint HTTPS más para proteger, versionar y no romper— para
una tarea de mantenimiento ocasional que el dueño corre a mano, no algo que el
panel necesite en cada carga. El script:

1. Se autentica **impersonando** `calendar-sync@agenda-literaria.iam.gserviceaccount.com`
   desde las ADC de quien lo corre (`google-auth-library`, clase
   `Impersonated`), sin bajar ninguna key — mismo espíritu que D-06. Pide un
   permiso nuevo, de una sola vez: `roles/iam.serviceAccountTokenCreator` sobre
   esa service account, otorgado a la cuenta de quien lo va a correr. Runbook en
   `docs/08-operacion.md` § "Verificar contra Calendar de verdad (B-125)".
2. Llama a la API REST de Calendar con `fetch`, no con el paquete `googleapis`:
   el script usa un solo verbo de lectura (`events.get`) y ocasionalmente
   `insert` para reparar, y eso no justifica sumar el SDK completo (~150 MB de
   tipos generados) a las dependencias de la raíz del repo. `functions/` sí lo
   usa, porque ahí es una dependencia productiva con más superficie.
3. **Nunca toca un evento que Calendar confirma que existe.** Solo repara
   (recrea) los que Calendar confirma con 404/410 — los mismos códigos que
   `decidirAnteFallo` (D-191) — y dijo `desconocido` con cualquier otro código
   (403, timeout, cuota): afirmar un borrado sobre un error ambiguo generaría
   una reparación sobre una sospecha, y un evento duplicado es peor que no
   decir nada.
4. El default es de **solo lectura** (reporta, no escribe nada); reparar pide
   `--reparar` explícito.
5. La reparación reusa `construirEvento`, `idDeEvento` y `reponerIds` de
   `functions/calendario.js` y `functions/sincronizacion.js` — los mismos que
   usa el sync real — en vez de reimplementarlos: es la misma clase de bug que
   `milisDe` ya hizo una vez (B-350) y que `clases-de-bug.test.ts` persigue.

**El tope de 200 sesiones por corrida es real, con cursor — no una promesa
vacía.** Lo encontró el `auditor-trampas` (P1) en la primera versión: la query
no tenía orden ni cursor, así que "correr de nuevo" —lo que el mensaje y la
doc de operación prometían— repetía siempre las mismas primeras 200
candidatas. Una sesión borrada a mano más allá del tope no se detectaba
**nunca**, en cualquier despliegue con más actividades publicadas de las que
entran en una corrida — exactamente el escenario que B-125 existe para cubrir,
fallando en silencio. Arreglado: `sesionesAVerificar`
(`functions/reconciliacion.js`) corta por **actividad completa**, nunca a
mitad de una, y devuelve `siguienteCursor` — el id de la última actividad
procesada entera. La query de Firestore se ordena por
`FieldPath.documentId()` (mismo patrón que `historial-trigger.js`) y
`--desde <cursor>` la arranca después de ese punto con `startAfter`. El
mensaje de la corrida truncada imprime el comando exacto para seguir, en vez
de una promesa genérica.

**Por qué no se puede probar contra el emulador, y qué se hizo en su lugar.**
No existe un emulador de Calendar — el gate del §10 del CLAUDE.md ("nunca
desarrollar el sync contra el calendario real") no tiene cómo aplicarse acá tal
cual. La lógica de **decisión** (qué verificar, qué significa cada respuesta)
es pura y está en `functions/reconciliacion.js`, testeada sin red
(`tests/reconciliacion.test.ts`). La **orquestación** (Firestore + Calendar +
la reparación, `ejecutarVerificacion` en el script) se separó del `main` que
arma las credenciales reales, así que se testea con un `db` y un `cal` de
mentira (`tests/verificar-calendario.test.ts`) sin tocar ni el emulador ni el
calendario real — el mismo criterio con el que `functions/index.js` tampoco se
testea de forma directa, solo sus dependencias puras.

**Alternativa descartada: leer el ICS privado** (la vía que ya usa
`docs/08-operacion.md` § "Leer el calendario real" para diagnóstico manual).
No pide ningún permiso nuevo, pero Google actualiza los feeds ICS con demora
—horas, no al toque— y el `UID` de cada `VEVENT` no está documentado como
estable frente al `id` que devuelve la API: verificar contra un feed que puede
tardar en reflejar un borrado cambia qué tan rápido se detecta el problema, y
depender de un formato no garantizado por Google para decidir si se recrea un
evento es peor que pedir el permiso de impersonación una vez.

## D-310 · `resuelto` es un campo local del panel, no un espejo del cierre del issue en GitHub

**Problema (B-580):** la pantalla de Reportes mostraba todos los reportes que
se cargaron alguna vez, resueltos o no. El dueño quiere que refleje solo los
abiertos.

**La alternativa obvia era la sync GitHub→Firestore:** que cerrar el issue
marque el reporte solo, con un `onSchedule` que consulte los issues con la
etiqueta `reporte-panel` o un webhook hacia una función HTTP. Es exactamente lo
que **B-30** ya describía ("las respuestas del dueño no vuelven al panel") y el
dueño **acaba de descartar en esta misma tanda** ("dejamos como está") — con
webhook, además, hay que validar `X-Hub-Signature-256` con un secreto nuevo en
Secret Manager, más superficie para un caso de uso que no lo justifica.

**Decisión: un flag `resuelto: boolean` en `/reportes/{id}`, que marca un admin
a mano desde el panel.** Es el mismo criterio del §2.1 del `CLAUDE.md` para
Calendar, aplicado acá: Firestore es la única fuente de verdad, y sincronizar
de vuelta desde un sistema externo (Calendar allá, GitHub acá) es
desproporcionado para el caso de uso. Si el dueño cierra el issue en GitHub y
se olvida de tocar el panel, el reporte sigue en la lista de abiertos — es el
comportamiento esperado, igual que un evento editado a mano en Calendar se
pierde en el próximo sync.

**Por qué no vive en `functions/reportes.js`:** no hay ninguna Function nueva.
`marcarResuelto` (`src/lib/reportes.ts`) es un `updateDoc` directo desde el
cliente, autorizado por una regla nueva (`resueltoValido`, mismo patrón que
`reintentoValido` de B-31/D-101): acota la escritura a **solo** `resuelto` y
`actualizadoEn`, y exige el claim `admin`.

**El filtro por defecto de la pantalla es en memoria, no en la query.**
`resuelto` es opcional —los reportes de antes de B-580 no lo tienen— y
Firestore no matchea un documento sin el campo ni con `== false` ni con `!=`:
una query `where('resuelto','!=',true)` habría ocultado de la vista "abiertos"
a todo lo cargado antes de este cambio, que es lo contrario de lo pedido. Se
subió el `limit()` del `onSnapshot` de 10 a 50 y se filtra del lado del
cliente, para que el filtro no le coma cupo a los reportes abiertos cuando hay
varios resueltos entre los más nuevos.



## D-320 · El tercer panel del tríptico resta los días ya contados, salta de semana con otro rótulo, y su «+N más» no es un enlace

> ⚠️ **Los rótulos, el tope y el pie cambiaron en B-791 — ver [D-470](#d-470--el-tríptico-cambia-de-ventanas-sortea-dos-por-panel-y-el-pie-lleva-al-filtro).**
> Las ventanas son hoy **Hoy · Este finde · Esta semana**, el tope es de **dos**
> filas **sorteadas** y el «+N más» **sí** es un enlace —al listado de la misma
> página con `?cuando=` puesto—. Lo que **no** cambió es lo que esta entrada
> decide y sigue vigente: las tres ventanas son **disjuntas**, el salto de semana
> cambia el rótulo, y el día **sigue sin ser una página** del sitio (el pie usa el
> filtro, no una URL nueva). Lo de abajo queda como estaba escrito, para que
> D-470 se lea contra su original.
>
> ⚠️ **Un panel vacío ya no se dibuja — lo decidió el dueño el 2026-09-03,
> mirando el sitio publicado.** Esta entrada y el §4.1 de
> [`12-sitio-publico.md`](12-sitio-publico.md) decían lo contrario: que un panel
> sin encuentros se dibujaba y decía que no había nada, porque «el sábado está
> libre» es información y sacarlo dejaría un tríptico de dos columnas que se lee
> como si el dato faltara.
>
> **En pantalla no se lee así.** Un panel que dice que no hay nada ocupa un tercio
> de la banda para no decir nada, arriba del listado, que es el lugar más caro de
> la home. El criterio del dueño gana sobre el argumento de acá.
>
> Qué cambió, en concreto:
>
> - `panelesDeAhora` devuelve **solo los paneles con encuentros**, así que la
>   sección puede salir con uno, dos o tres. El `null` de «no se dibuja la
>   sección» deja de ser una condición aparte: es la misma regla una vez más —si
>   no sobrevive ninguno, no hay sección—;
> - **las frases del caso vacío se borraron** (`vacio` del view-model y las tres de
>   `FRASES`). Un campo que ningún componente pinta es peso que el próximo lector
>   tiene que descartar, y además invita a reponer la rama que se acaba de sacar;
>   `tests/listado-del-sitio.test.ts` sigue prohibiendo la frase en el markup para
>   que nadie la escriba ahí;
> - la grilla dejó de ser `lg:grid-cols-3` fija y sale de `CLASES_DEL_TRIPTICO`
>   (`components/sitio/estilos.ts`), un **mapa de literales** —el patrón de
>   `CLASES_DE_PARED`— porque Tailwind genera las utilidades leyendo el fuente y
>   una clase compuesta en runtime no existiría en la hoja. Hay un caso que lo
>   verifica **sobre el CSS construido**, que es lo único que sabe la verdad: un
>   mapa que Tailwind igual no ve tiene el mismo aspecto en el fuente y el mismo
>   bug en pantalla;
> - la regla que separa los paneles se cuenta sobre la lista **ya filtrada**: el
>   primero de los que quedan no lleva regla a la izquierda aunque no sea «Hoy».
>   Por eso el filtro vive en el módulo y no en el `map` del componente.
>
> **Lo que esta entrada decidió sigue vigente entero**: la resta del tercer panel,
> el salto de semana con su rótulo propio, y el «+N más» como texto. La fila
> «Dejar el tercero vacío» de la tabla de abajo tampoco cambia de sentido —decía
> que «Este finde: no hay nada» **un sábado** es falso, y eso sigue siendo
> cierto—; lo que cambió es que ahora ese panel directamente no está.
>
> El resto de la entrada queda como estaba escrito, para que el desvío se lea
> contra su original.

**Problema (B-600).** El tríptico «¿Qué hay ahora?» de la home son tres paneles
—**Hoy · Mañana · Este finde**— y los tres tienen que caber en una sola línea de
lectura, uno al lado del otro. Eso obliga a decidir dos cosas que con paneles
separados no harían falta: **qué días agarra el tercero** y **qué se hace con lo
que no entra en el tope de cuatro filas**.

### La resta: el finde es sábado y domingo **menos** lo que ya contaron los dos primeros

Un viernes, «Mañana» **es** el sábado. Con el finde definido como «sábado y
domingo de esta semana» a secas, el mismo encuentro sale en la segunda y en la
tercera columna del mismo tríptico, a diez centímetros de distancia. Eso se lee
como un error de software y no como dos lecturas del mismo dato.

**No es el caso de la actividad destacada del §4.1**, que aparece en la tira de
arriba y otra vez en su mes: ahí las dos apariciones están a media pantalla y
contestan preguntas distintas («lo que recomendamos» / «lo que hay en
septiembre»). Acá los tres paneles contestan **la misma** pregunta partida en
ventanas, y ventanas que se solapan no son ventanas.

Así que el tercero se queda con los días del finde que no estén ya en «Hoy» ni en
«Mañana». Un viernes es solo el domingo; un jueves son los dos.

### El salto de semana, y por qué cambia el rótulo

Cuando la resta deja la ventana **sin días** —hoy es sábado, o es domingo— hay
tres salidas posibles y dos son peores:

| Salida | Por qué no |
|---|---|
| Dibujar dos paneles | El tríptico deja de ser un tríptico un día y medio de cada siete, y la página cambia de forma sin que nadie la haya cambiado |
| Dejar el tercero vacío | «Este finde: no hay nada» **un sábado** es falso: el finde es hoy, y lo que hay está en el panel de al lado |
| **Saltar al finde siguiente** | Es lo que alguien quiere saber un domingo a la tarde, y es lo que se hizo |

Pero saltando, **el rótulo no puede seguir siendo «Este finde»**: un sábado, «este
finde» es hoy, y el panel estaría hablando de algo que falta una semana. Con la
fecha escrita al lado («sáb 26 sep y dom 27 sep») el desvío se vería, pero un
rótulo que hay que desmentir con la letra chica de al lado es un rótulo mal
elegido. Así que pasa a **«El finde que viene»**.

**Y un domingo usa ese mismo rótulo por una razón distinta**, que es la parte que
se equivoca sola si se implementa mirando el salto en vez del día de la semana: un
domingo **no hay salto** —el sábado que viene está a seis días y no se solapa con
nada— pero el finde de su propia semana se está terminando, así que tampoco es
«este». Los dos casos comparten rótulo y no comparten causa; por eso la condición
mira `dow === 0` además del salto.

### El «+N más» es texto, no un enlace

El tope es de cuatro filas por panel (un panel de doce filas deja de leerse de un
vistazo y empuja el listado abajo del pliegue en un teléfono — el argumento de
D-143 sobre los filtros). Lo que sobra se dice en palabras: «+2 más hoy».

**Y no linkea a ninguna parte, a propósito.** El [§2.3](12-sitio-publico.md#23-lo-que-decidimos-que-no-es-url)
decide qué es página y qué es filtro, y **el día no está en ninguna de las dos
listas**: no existe un «cronograma de hoy» al que mandar. Inventar acá un
`/dia/2026-09-15` sería decidir de paso una decena de URLs indexables nuevas —con
su título, su `meta description`, su canónica y su lugar en el sitemap— en el pie
de un panel, y contra la regla de las tres del [§2.2](12-sitio-publico.md#22-la-regla-de-las-tres):
un día suelto casi nunca tiene tres actividades.

Lo que sí hay es **el listado completo, en esta misma página y unos centímetros
más abajo**, ya agrupado por mes. Un enlace a otro lugar sería peor que el texto:
mandaría a buscar afuera lo que está debajo.

### Dónde vive

`src/lib/ahoraPublico.ts`, puro y testeado (`tests/ahoraPublico.test.ts`, con los
siete días de la semana table-driven). No vive en el componente por lo mismo que
`tarjetaPublica.ts`: los componentes de este repo no tienen tests de render
([`05-patrones.md`](05-patrones.md)), y lo que se decide acá es **aritmética de
calendario en una zona con offset**, que es la trampa 1 del §13 en su versión más
filosa.

## D-330 · El ancho del panel se decide por vista, y el listado es una grilla de tarjetas — la decisión 2 acotada por D-550

> **Acotada el 2026-09-08 (B-814, D-550).** La **decisión 2** de acá —el
> formulario excluido del ancho completo— dejó de ser universal: hoy depende de la
> vista que elige quien carga, y por eso `ocupaTodoElAncho` toma dos parámetros y
> no uno.
>
> En vista **«celular»** sigue exactamente como está escrito abajo, y el motivo
> también: ahí el formulario **es** la lista de 30+ campos de la que habla este
> párrafo, así que el ancho de lectura sigue ganando. En vista **«PC»** el
> formulario usa todo el ancho, porque el motivo dejó de aplicar entero por dos
> cosas posteriores a esta entrada: D-490 lo partió en pestañas —una pestaña tiene
> seis campos, no treinta— y las secciones ya reparten en columnas. No es una
> derogación: es la misma decisión con el eje que le faltaba.
>
> Dos frases de abajo hay que leer con eso puesto: «es *peor* que el panel
> angosto» vale para el formulario apilado y no para el de pestañas, y la lista de
> `anchoDelPanel.ts` ya no es «hoy solo `lista`» (B-621 le sumó `estadisticas` y
> `calendario`, y B-814 el formulario en «PC»). Lo que **no** cambió es el
> **default angosto**, que sigue siendo el lado barato de equivocarse. Ver D-550
> para el razonamiento completo. El bloque de abajo queda como estaba escrito.

**Problema (B-620):** el panel se veía encajonado en escritorio. El chasis fijaba
`mx-auto max-w-3xl lg:max-w-4xl` para todas las vistas, o sea 896px como máximo en
cualquier monitor, y el listado era una fila por actividad dentro de esa columna:
en 1920px entraban seis actividades y el catálogo real son cuarenta y sigue
creciendo. Un listado que obliga a scrollear veinte veces no contesta «¿qué tengo
publicado?», que es para lo que existe.

**Decisión 1: el listado pasa a grilla de tarjetas**, 1 columna hasta `md` y
**2/3/4** en `md`-`lg` / `xl` / `2xl`. El tope es cuatro y no «todas las que
entren»: con más, el título de un taller cae en dos renglones de seis caracteres y
la grilla deja de leerse de un barrido, que es justo lo que se vino a ganar. `lg`
hereda las dos columnas de `md` a propósito — una laptop de 1280 lógicos ya entra
en `xl`, y la franja de 1024 a 1279 es donde la tercera columna empieza a apretar.

**Decisión 2: el ancho es por vista, no universal.** «Aprovechar el ancho» no es
una mejora que aplique a todo: un formulario de 30+ campos a 1900px separa la
etiqueta de su error y pasa el límite de renglón cómodo, así que es *peor* que el
panel angosto, no mejor. Lo que gana con el ancho es lo que se recorre de un
barrido. `lib/anchoDelPanel.ts` tiene la lista explícita —hoy solo `lista`— y el
**default es angosto**: la vista que se agregue mañana no aparece ahí y se comporta
como hoy, que es el lado barato de equivocarse (mismo criterio que D-41).

**Y el ancho completo tiene tope** (`max-w-[100rem]`, 1600px). `max-w-none` sería
el problema original dado vuelta: en un monitor de 2560px las cuatro columnas
darían tarjetas de 600px de ancho.

**El calendario y el tablero quedan angostos**, y no es un olvido: las dos
pantallas ganarían con el ancho —una grilla de mes y un tablero de métricas son
exactamente lo que se recorre de un barrido— pero ensancharlas es un cambio visual
propio de cada una, y este cambio no las mira. Entrar en la lista es una línea el
día que se decida (B-621).

**Decisión 3: qué dice la tarjeta vive afuera del componente**
(`lib/tarjetaDelPanel.ts`), como `tarjetaPublica.ts` del otro lado y por el mismo
motivo del §05: los componentes del panel no tienen tests de render salvo para el
cableado de DOM, así que una frase decidida adentro del JSX no se puede verificar
de ninguna manera. Eran cinco cadenas de ternarios, y la tarjeta agregaba dos datos
más — siete decisiones sin red. El **badge de estado** se quedó en el componente:
es lo único que lleva tinta además de texto (`COLOR_ESTADO`) y su etiqueta ya sale
del mapa compartido con el formulario (B-76), así que pasarla por el view-model
sería un salto más sin quitar ninguna decisión, y partiría en dos un badge cuyo
color y cuyo texto se eligen juntos.

**Por qué la modalidad y el arancel entran ahora.** Los dos eran ejes de filtro
—modalidad desde siempre, arancel desde D-152— y no aparecían en el resultado: se
podía filtrar por «Gratis» y después no ver cuál de las tarjetas era la gratuita.
La modalidad que se muestra es la **resultante** de las filas de «Dónde» (B-224),
no la de la primera fila: «la primera manda» dependería del orden del array, que es
la trampa 2 con otra cara.

## D-340 · Las tipografías se autoalojan; no se condicionan

**2026-09-03 · B-481.** *Pegada acá el 2026-09-17 (**B-910**). El número se citaba
desde `16-analitica-del-sitio.md` y el `BACKLOG.md` y no tenía entrada, así que un
enlace a `#d-340` abría el documento sin ancla y sin error. **No hizo falta
reconstruirla:** el commit que la acuñó dice dónde había quedado el texto —«listo
para pegar en 06-decisiones.md, está en `.estado/analitica-sitio.md`», `ce30fae`—
y ese archivo sigue existiendo en el árbol principal, sin versionar. Lo que sigue
es ese texto tal como se escribió el 2026-09-03; lo único agregado es el párrafo
final, que apunta a dónde quedó registrado el resto.*

**El problema.** `Base.astro` abría dos `preconnect` y pedía una hoja de estilos a
`fonts.googleapis.com` en el load de **toda** página pública. Es la misma clase de
conexión que **D-254** acababa de sacar para `googletagmanager.com`: no manda la
URL ni cookies, pero le dice al borde de un tercero que este navegador, desde esta
IP, entró al sitio — y pasaba **antes** de que la persona tocara el banner y
también para quien **rechaza**. D-254 lo dejó anotado como pendiente (B-481) y no
como aceptado, con la lista blanca del test guardándolo.

**Lo que se descartó.** Condicionarlo, que es lo que uno intenta primero: no
existe. En un sitio estático el `<head>` es el mismo para todo el mundo y la
decisión de consentimiento vive en el `localStorage` de cada visitante — el mismo
argumento de D-254, que ya estaba escrito.

**La decisión.** Servir los `.woff2` desde `/fuentes/` de este dominio, con
`@font-face` propias en `global.css`. **Los mismos archivos** que servía
`fonts.gstatic.com`, con los mismos pesos, los mismos `unicode-range` y el mismo
`font-display: swap`: la página se ve igual, y el peso de tipografía no cambia
(63.696 B). Lo que cambia es que hay **un pedido y dos handshakes TLS menos** y
**cero terceros**. `vietnamese` se descartó (20,3 KB para un caso que no existe);
`latin-ext` se conserva con su `unicode-range`, así que sigue bajándose solo
cuando la página tiene una de esas letras.

**El costo, y la parte que no es gratis.** Los `.woff2` viven en el repo (116 KB)
y hay que acordarse de actualizarlos a mano — con la contrapartida de que la
versión está en el nombre del archivo, así que el `immutable` es cierto. Y el
`Cache-Control` de un año hay que replicarlo en `firebase.json` (`/fuentes/**`):
**sin esa regla Firebase sirve `public/` con una hora de cache**, o sea que
autoalojar sin tocar el hosting cambia una mejora por una regresión de 24×.

**La red.** La lista blanca de `tests/terceros-antes-del-consentimiento.test.ts`
queda **vacía** —la constante se conserva para que agregar un tercero sea
agregarle una entrada con el motivo escrito— y el barrido se extendió al **CSS
construido**, que es por donde volverían de verdad: un `@import url('https://…')`
o un `src: url('https://fonts.gstatic…')` no aparecen en ninguna etiqueta del
HTML.

**Dónde quedó lo demás** (agregado al pegarla, y por eso separado). La tabla de
antes y después —bytes, pedidos y cache, medidos contra un build real— está en el
[§7.4ter](16-analitica-del-sitio.md#74ter--las-tipografías-autoalojadas-b-481), y
no se copia acá para no tener dos versiones del mismo dato. Ahí están también los
otros dos tests que el cambio movió: `tests/sistema-visual.test.ts`, que pasó a
leer las `font-family` de las `@font-face` en vez de los `family=` de la query de
Google —el mismo aserto, en el archivo que hoy lo decide—, y el barrido de
`tests/canonico.test.ts`, que marcaba los `<link rel="preload">` nuevos y **no era
un hallazgo**: un `<link>` de recurso lleva la ruta de un archivo, así que se
acotó el barrido (descarta los `rel` de recurso, **nunca `canonical`**) en vez de
tocar `rutaCanonica`, cuyo caso está decidido a propósito.

## D-341 · La lectura de GA4 va por un documento de Firestore, no por un `onCall`

**2026-09-03 · B-374.** *Pegada acá el 2026-09-17 (**B-910**), por lo mismo que
D-340 y desde el mismo `.estado/analitica-sitio.md`. Texto original, salvo el
párrafo final.*

**El problema.** El §9.1 de `16-analitica-del-sitio.md` listaba, para traer los
números de GA4 al panel, siete piezas: la Data API, una Function nueva, una cuenta
de servicio nueva, **autorizar la Function con un `onCall` que verifique el claim
`admin`**, un caché en Firestore con su invalidación, los tests y la latencia.

**La decisión.** Un `onSchedule` diario que escribe `sistema/analitica-sitio`, y
ni `onCall` ni cuenta de servicio nueva.

- **El `onCall` sobra porque el caché ya está.** Si el resultado se cachea igual
  en Firestore, el endpoint solo agrega una superficie de autenticación nueva que
  hay que escribir, testear y no equivocar. La autorización ya la hacen las
  reglas: `sistema/{doc}` es `read: if esAdmin()` / `write: if false`. Es
  textualmente el razonamiento de `reportes-trigger.js` (trigger sobre `onCall`) y
  el criterio general que dejó `reconciliacion.js`.
- **La cuenta de servicio nueva sobra porque ya hay una** que el proyecto autoriza
  a mano en consolas de Google: `calendar-sync@`, la del calendario. Sumarle dos
  permisos de **solo lectura** es un paso de consola menos y una identidad menos
  que rotar.

**Lo que se pierde, dicho de frente.** El panel no puede pedir «recalculá ahora»:
ve el resumen de la última corrida. No es una pérdida real —los informes de GA4
tardan 24 a 48 h y Search Console 2 a 3 días, así que un botón de refrescar
traería el mismo número— pero es un desvío del pedido.

**Y la decisión que la acompaña, que es la que sostiene D-272 con datos
entrando:** la pantalla distingue **cuatro** situaciones y no dos. Sin documento /
sin configurar / falla / **sin datos**. La cuarta es la que un tablero corriente
muestra como «0 visitas», y es exactamente la que D-272 vino a evitar: un cero
durante tres semanas parece un tablero roto y el dueño no lo puede distinguir de
un enganche que no funciona. Las separa `src/lib/resumenDelSitio.ts`, que es puro
y las testea una por una.

**Dónde quedó lo demás** (agregado al pegarla). Qué dice la pantalla en cada una
de las cuatro situaciones, y las decisiones chicas que el diseño no tenía —un
informe por pregunta con las tandas en serie por la cuota de la Data API, la
variación `null` y no `0 %` sobre una base de cero, el evento propio que todavía
no ocurrió en cero explícito, la respuesta cruda de un error al log y **nunca** al
documento, y la lista blanca de dimensiones donde `pagePath` entra y
`pagePathPlusQueryString` no— están en el
[§9.3bis](16-analitica-del-sitio.md#93bis--cómo-quedó-construido-b-374-y-b-373).

## D-350 · El auditor caro se dispara solo cuando el diff toca una salida pública

**2026-09-03 · B-124.** *Escrita a posteriori el 2026-09-09 (**B-808**): el número
se citaba desde `13-agentes.md`, el `BACKLOG.md` y el `CHANGELOG.md`, y no tenía
entrada — un enlace a `#d-350` abría el documento sin ancla y sin error. Lo que
sigue es el **acta de lo que se decidió entonces**; lo que pasó después va al pie,
separado, para que la decisión no se lea con el resultado ya puesto.*

**Contexto.** Los tres auditores de este repo miran lo que la suite no puede ver, y
uno de ellos corre en **`opus`** a propósito: un falso negativo del de privacidad es
una credencial filtrada o el link de una reunión público. Correrlos «siempre» no es
gratis, y correrlos «cuando uno se acuerde» no es una red. B-124 planteó la pregunta
como tres opciones, con la plata y la fricción de cada una.

| Opción | Qué cuesta | Qué falla |
|---|---|---|
| **A pedido** | cero | **se olvida** |
| **En cada cierre de cambio**, por hook | tres corridas por cambio, una con el modelo caro | nada se olvida, pero se paga siempre — incluso en una tanda que solo toca `docs/` |
| **Solo en el PR**, por Actions | acotado, y queda escrito en el PR | llega **después** de haber commiteado |

**La decisión.** El intermedio: el `auditor-privacidad` se dispara
**automáticamente cuando el diff toca una salida pública**, y los otros dos quedan
para antes del PR.

**Y la condición que la hace verificable, que es la mitad que importa.** La
pregunta «¿este diff toca una salida?» **no** vive adentro del hook: vive en un
script puro que recibe rutas por stdin y contesta por stdout,
`scripts/auditores-que-corresponden.mjs`. Un `if` adentro de un hook es igual de
imposible de probar que un `if` adentro de un YAML, y es el mismo corte que
`scripts/que-deployar.sh` ya tenía: la decisión se testea sin git y sin estado, y
la plomería queda afuera.

**La lista de disparadores no se mantiene en el script.** Se **deriva del
`description` de cada ficha de `.claude/agents/`**, que es el mismo texto que decide
si Claude invoca al auditor por nombre de archivo. Copiar las rutas al script habría
creado un tercer lugar que envejece sin que nada falle —la clase de B-88—;
derivándolas, **una salida nueva entra sola al disparador** en cuanto se suma a la
ficha, que es lo que `docs/07-seguridad.md` ya pide. El `auditor-documentacion` es
la excepción declarada: corresponde siempre, y eso no se puede derivar de ninguna
lista porque su disparador es el cambio y no el archivo, así que está escrito en el
script con el motivo al lado en vez de fingir que sale de un grep.

**Qué se descartó, y no por desconocer la contra.** «A pedido» venía escrita en el
propio ítem con su contra pegada —«cero costo, **se olvida**»— y se descartó por
eso. «En cada cierre» se descartó por pagar el modelo caro en cada cambio, sin
mirar si el cambio toca algo público. «Solo en el PR» se descartó porque el commit
ya pasó: encontrar una fuga ahí es encontrarla tarde.

**La contención que la decisión trajo con ella.**
`tests/auditores-que-corresponden.test.ts` verifica las **dos** direcciones —que se
dispare con cada archivo que la ficha declara, y que **no** se dispare con lo que no
es una salida—, porque un disparador que se prende siempre es el costo de la opción
cara con la etiqueta de la intermedia: la decisión deshecha sin que nada falle. Y
como derivar las dos puntas del mismo `description` se satisfaría solo (sacarle una
salida a la ficha la saca de las dos listas y todo queda verde), el test lleva un
**ancla independiente**: la tabla numerada de salidas públicas de
`docs/07-seguridad.md`, parseada aparte. La cadena queda **tabla → ficha → disparo**.

### Qué pasó después, y qué sobrevive

Esta decisión se revisó dos veces, y hoy **el disparo automático que decide ya no
existe**:

- **2026-09-07 · B-124 contestado.** El dueño pidió «siempre antes de pushear, los
  tres», y el gate de push lo exigió en un séptimo paso con un sello por auditor.
  Esa revisión **conservó** el disparo automático de acá: era lo que hacía que, al
  llegar el push, el caro ya estuviera corrido — «los tres siempre» no significaba
  pagar tres auditorías por push, significaba que ninguna faltara.
- **2026-09-08 · D-560.** Se sacó el aparato entero —los tres hooks, el sello, el
  paso del gate y la salida `SALTEAR_AUDITORES=1`— y los auditores pasaron a correr
  **solo** cuando alguien invoca `/audit`.

**Lo que sobrevive es la mitad buena, y sobrevive intacta.**
`scripts/auditores-que-corresponden.mjs` y su test siguen en pie y siguen siendo lo
que decide **cuáles** auditores corresponden a un alcance, ahora del lado de
`/audit`: «a pedido» decide *si* se audita, el script sigue decidiendo *qué*, y
pedir `/audit` sobre una tanda que solo toca `docs/` sigue sin gastar el de `opus`.
Lo que se fue fue el disparo, no el criterio.

Y la contra que esta entrada le puso a la opción «a pedido» —**se olvida**— es
exactamente la que D-560 eligió pagar, con los ojos abiertos y por escrito: el
riesgo dejó de tener mitigación técnica y pasó a cargarlo quien trabaja.

## D-360 · El `calendarEventId` lo escribe la Function, y el panel lo relee (B-150)

**Contexto.** `formADocumento` emitía `calendarEventId` en cada guardado. B-80
había mostrado el daño (dos eventos para el mismo encuentro, el primero
huérfano) y D-91 lo había tapado del lado de la Function, reponiendo el id en
**toda** operación del sync y no solo al crear y borrar. Lo que quedaba abierto
era de quién es el campo: mientras el panel lo emitiera con lo que tuviera en el
snapshot, la ventana existía.

**Opciones.**

1. **Que `formADocumento` no emita el campo.** Parecía la barata. Es un bug
   peor: `actualizarActividad` usa `updateDoc`, que reemplaza el array `sesiones`
   entero, así que una clave ausente adentro de cada elemento borra el
   `calendarEventId` de **todas** las sesiones. La pasada siguiente del sync no
   ve ningún id y emite `crear` por encuentro: N eventos duplicados en el
   calendario público. Es el mismo argumento que el comentario de `completo`
   (B-97) — un objeto de contenido que se reemplaza entero no tolera omitir una
   clave que otro escribe.
2. **Releer y fusionar por id de sesión antes de escribir.** Elegida.
3. **Transacción de cliente en el guardado del formulario.** Descartada: cierra
   la ventana del todo, pero le cambia los modos de falla a la acción más usada
   del panel por un P3, y la reposición de D-91 ya cubre lo que queda —una
   ventana del tamaño de un `updateDoc`, no de los minutos que tarda alguien en
   guardar desde un listado viejo.

**Decisión.** La 2. `actualizarActividad` hace un `getDoc` y le pasa las sesiones
del documento a `payloadDeActualizacion`, que las fusiona con `fusionarSesiones`:
el contenido sale del formulario, los campos de máquina salen del documento,
emparejados por `id` de sesión. Una sesión que el documento no tiene —una fila
recién agregada— queda con `calendarEventId: null` explícito: el panel no puede
inventar un id, y el `null` es lo que hace que el sync le cree su evento.

**Consecuencias.**

- Un `getDoc` más por guardado del formulario. Irrelevante contra las llamadas a
  Calendar que el mismo guardado dispara.
- La reposición de D-91 sigue puesta y pasa a ser lo que es: la red de abajo, no
  el arreglo.
- El emparejamiento por id de sesión es **uno**: lo comparten el guardado y la
  restauración del historial (`valorARestaurar`), que lo tenía escrito aparte.
- La lista de campos de máquina viaja por `@historial`, así que el segundo campo
  de máquina que aparezca en una sesión entra solo — y si no entra,
  `tests/clases-de-bug.test.ts` lo dice.

## D-361 · Las versiones huérfanas se purgan por reloj y con margen, no al borrar (B-89)

**Contexto.** `borrarActividad` es un `deleteDoc` y Firestore no borra
subcolecciones: `/actividades/{id}/versiones/*` sobrevivía para siempre al
documento padre, con copias completas —`online.url`, `difusion`— y sin camino
desde el panel. B-89 proponía «una Function `onDocumentDeleted` que borre la
subcolección, del mismo tamaño que la poda que ya existe».

**Por qué eso no se puede.** El borrado de una actividad **escribe** una versión:
`guardarVersionAlBorrar` (B-41, D-94), que es la única de la que se puede
recuperar la actividad entera. Un segundo trigger sobre el mismo evento la
borraría, y encima en carrera con el primero —el orden entre dos triggers del
mismo evento no está definido, así que el resultado sería *a veces* una versión y
*a veces* ninguna, que es peor que cualquiera de los dos—. El arreglo de B-89
habría dejado inerte al de B-41 y devuelto el último agujero de pérdida de datos
que ese ítem había cerrado.

**Opciones.**

1. **`onDocumentDeleted` que purgue en el acto.** Descartada por lo de arriba.
2. **Borrado lógico de la subcolección** (marcar y filtrar). Descartada por lo
   mismo que D-94 descartó el borrado lógico de la actividad: toca el modelo para
   resolver algo que no es un problema de modelo.
3. **`onSchedule` con margen de rescate.** Elegida.

**Decisión.** `limpiarVersionesHuerfanas`, cada 24 horas, purga las
subcolecciones cuyo documento padre no existe y cuya versión **más nueva** tiene
más de `MARGEN_DE_RESCATE_MS` (30 días). El barrido tiene que correr *más tarde*
que el borrado, y eso es justamente lo que un trigger del borrado no puede hacer.

**Por qué 30 días, y no el criterio de D-42.** La retención de versiones es por
**cantidad** y no por antigüedad porque su caso de uso es «pisé la descripción
hace meses y recién ahora me doy cuenta». Acá la pregunta es otra —cuánto tarda
alguien en notar que una actividad **entera** ya no está— y esa sí tiene una
respuesta temporal: un mes cubre un ciclo completo de uso del panel. Los dos
criterios conviven porque contestan preguntas distintas.

**Consecuencias.**

- El borrado de una actividad deja de ser recuperable **para siempre** y pasa a
  ser recuperable **por 30 días**. Es una pérdida de capacidad, y es deliberada:
  la alternativa es que `difusion` y `online.url` de todo lo borrado vivan
  indefinidamente en una subcolección que nadie mira.
- La purga falla cerrado: una versión sin fecha legible bloquea la de esa
  actividad. Ante la duda no se borra — el error caro acá es borrar de más.
- Se apoya en `listDocuments()`, la única forma de ver un documento fantasma. Eso
  es una promesa de la API de Firestore, así que está verificada contra el
  emulador y no asumida.
- No es la trampa 3 ni la 12: nada escucha `versiones/{version}` y un trigger de
  documento no se dispara con escrituras en subcolecciones.

---

## D-210 · La miniatura del `srcset` se confirma contra Storage: un candidato que da 404 rompe la imagen, no degrada

**Contexto.** **B-320** (la pared de `/cartelera`) y **B-321** (la portada de la
página de detalle) pusieron la miniatura de 480px que deriva la Function de
B-220 como candidato chico de un `srcset`, con el original **siempre** como
`src`. El diseño se apoyaba en una afirmación escrita, en `src/lib/cartelera.ts`
y repetida en las dos plantillas:

> «un `srcset` cuyo candidato no existe hace que el navegador caiga al `src`»

**Eso es falso, y es todo el problema.** El algoritmo de selección de imagen de
HTML elige un candidato del `srcset` y esa URL **reemplaza** al `src`: el `src`
es el respaldo para un navegador que no soporta `srcset`, no para un candidato
que responde 404. Una miniatura ausente no degrada al original — deja la imagen
rota, en la página más visual del sitio y en la cabecera de cada actividad.

La afirmación importaba porque `urlDeMiniatura` **deriva la URL a ciegas**: la
saca del path que la URL del original lleva adentro (B-206 #1), sin preguntarle
a nadie si el objeto existe. Eso es una virtud del diseño de B-220 —es lo que
hizo innecesario el write-back de la Function al documento— y a la vez su
límite: la función devuelve la URL que *le correspondería*.

**Cuál es hoy la ventana de rotura, y por qué la corrección igual entra.**
Cuando se escribió la primera versión de esto, `optimizarImagen` no estaba
desplegada, así que **ninguna** miniatura existía y cada imagen propia iba a
salir rota. Eso ya no es cierto: la Function está viva desde el 2026-09-03 y el
barrido corrió sobre el bucket entero (49 de 49, `docs/08-operacion.md` §
«Estado: desplegada y barrida»), así que lo que está subido tiene su miniatura.
Lo que queda abierto es más chico y **permanente**: los segundos entre que el
panel sube el objeto y el trigger termina, más cualquier corrida que falle o se
saltee. Cada imagen nueva atraviesa esa ventana, y un build que caiga adentro
publica ese afiche roto hasta el rebuild siguiente (2-7 minutos, §8, o hasta la
próxima edición). La urgencia bajó; la corrección no cambia, porque lo que se
arregla no es «la Function todavía no corrió» sino **un campo que promete más de
lo que sabe**.

### Decisión

**El `srcset` público solo lleva miniaturas confirmadas.** Tres piezas:

| Pieza | Dónde | Qué hace |
|---|---|---|
| `urlDeMiniaturaSiExiste(url, conocidas)` | `src/lib/imagenes.ts` | como `urlDeMiniatura`, pero `null` si el path no está en el set |
| `miniaturasConocidas()` | `src/lib/contenidoDelSitio.ts` | **una sola** lectura de Storage por build: `getFiles({ prefix: 'miniaturas/' })` |
| `adminBucket()` | `src/lib/firebase-admin.ts` | el bucket en build time, la puerta única, igual que `adminDb()` para Firestore |

`urlDeMiniatura` **sigue existiendo** y sigue siendo pública: es la derivación
pura que `urlDeMiniaturaSiExiste` usa por dentro y la que los tests comparan
contra `rutaDeMiniatura` de `functions/imagenes.js`. Lo que cambia es que
**ninguna salida la llama**, y eso lo fija un test por regla y no por lista:
`tests/imagenes.test.ts` recorre `src/**`, saca los comentarios, y falla si
alguien que no sea `src/lib/imagenes.ts` la invoca. Los dos tests de las salidas
de hoy —el valor de `Afiche.urlMiniatura`, y el markup de `[slug].astro`, que
afirma que la plantilla **no deriva nada**— fijan las salidas que existen; ése
fija la tercera que alguien agregue.

### Una lectura por build, no un pedido por imagen

Es la parte que hace viable confirmar. **DEC-7d decidió que el build no descarga
imágenes**, y esto no lo contradice: `getFiles` **lista** un prefijo, no baja un
byte. Se hace una vez, se memoiza en el módulo (mismo patrón que
`contenidoDelSitio()`, con su `olvidarMiniaturas()` para los tests) y el `Set`
resultante viaja por referencia a los dos consumidores — como argumento de
`carteleraDeDetalles` y como prop de cada página de detalle. Pasarlo a N páginas
no cuesta N lecturas.

**Y las dos puntas de la clave se comparan por test.** El set lo produce
`@google-cloud/storage` (`o.name`) y la consulta la deriva `rutaDeMiniatura`:
son dos strings que **nadie más compara**, o sea la clase de B-88. Si algún día
el listado devolviera las claves con otra forma, `has()` daría `false` siempre,
**todos** los `srcset` del sitio desaparecerían y la suite quedaría en verde —
la optimización apagada en silencio, que es la familia de B-189 del lado de
Storage. Lo ata `tests/miniaturas-storage.integracion.test.ts` contra el
emulador; los tests de unidad no pueden, porque usan un `Set` escrito a mano, o
sea el lado del consumidor duplicado.

**Las alternativas y por qué no.** Un `HEAD` por imagen desde el build es
exactamente el pedido de red por imagen que DEC-7d prohíbe (y 30 afiches son 30
round-trips). Chequear desde el navegador con un `onerror` es un pedido de más
por afiche y llega tarde: la imagen ya se rompió. Y el write-back de la Function
al documento es justo lo que B-220 evitó a propósito, porque es la trampa 3.

### Nunca tira: un build sin `srcset` no es un incidente

`contenidoDelSitio()` **sí** tira sin credenciales (B-189): un `events.json`
vacío publicado encima del que tenía datos es un incidente. Esta lectura es la
contraria y se degrada en silencio a «ninguna confirmada»:

- sin credenciales → set vacío, sin tocar la red;
- sin permiso de listado, o con Storage caído → `console.warn` y set vacío;
- con `FIRESTORE_EMULATOR_HOST` pero **sin** `FIREBASE_STORAGE_EMULATOR_HOST` →
  set vacío y aviso, **a propósito** (ver abajo).

En los tres casos el sitio sale con los originales: es el sitio exacto que había
antes de B-320 —más pesado y entero—, no un sitio sin portadas. Un `throw` acá
convertiría una optimización de peso en un bloqueante de publicación, y eso está
fijado por test (`tests/imagenes.test.ts`, «sin credenciales: set vacío, no
tira, y el sitio se queda con los originales»), que además afirma que el afiche
**sigue saliendo** con su `url` original.

### El permiso ya está, y la primera versión de esta decisión suponía que no

Conviene dejarlo escrito porque casi genera un paso de operación inexistente:
`deploy-ci@` ya tiene `roles/firebase.developAdmin`
([`02-infraestructura.md`](02-infraestructura.md) § «Roles de `deploy-ci@`»), y
ese rol incluye `storage.objects.list`. Verificado contra el proyecto el
2026-09-03 con `gcloud iam roles describe` y `get-iam-policy`. **No hay nada que
otorgar antes de mergear esto.**

Y el canal es el del Admin SDK, no el de las reglas: `adminBucket()` bypasea
`storage.rules` igual que `adminDb()` bypasea `firestore.rules`. La **trampa 13**
(`allow read` en Storage incluye `list`) sigue intacta —`allow list: if
esAdmin()` no se toca— y esto no la afloja: lo que la trampa protege es lo que
ve un anónimo con el SDK web. `docs/08-operacion.md` ya dejaba anotada la
contracara: `allow list` protege **un canal y no el bucket**, y ahora hay un
principal más del otro lado, con un rol que ya tenía.

### El emulador, y la variable que faltaba en `vitest.config.ts`

El cliente de `@google-cloud/storage` **no** mira `FIRESTORE_EMULATOR_HOST`:
mira `FIREBASE_STORAGE_EMULATOR_HOST`. Eso abre un modo de falla nuevo, que lo
trae este código y no existía antes: una corrida que lea el bucket con el Admin
SDK sin esa variable sale a **producción**, y en una máquina con credenciales de
GCP da **verde** leyendo el bucket real.

Se cierra por los dos lados: `vitest.config.ts` la setea con el mismo default
que `HOST_STORAGE` de `tests/emulador.ts`, y `leerMiniaturas()` corta explícito
cuando el build apunta al emulador de Firestore sin la de Storage — si no, un
build local confirmaría paths de un bucket que no es el que está leyendo.

**Lo que NO era cierto y conviene desmentir**, porque la primera versión de esta
decisión lo afirmaba: que sin esa línea «los tests le hablaban a Storage de
producción». Hasta acá nada de la suite tocaba Storage con el Admin SDK, y lo
que sí lo toca —`tests/emulador.ts`— resuelve el host con `HOST_STORAGE`, que ya
cae al emulador por defecto. La variable no arregla una fuga vieja: es la
**condición** para que la lectura nueva pueda entrar.

### Consecuencias

- Un afiche cuya miniatura todavía no existe sale **sin** `srcset` (atributo
  ausente, no vacío) y pesa lo que pesa el original. Es el precio de no
  arriesgar una imagen rota, y se corrige solo en el rebuild siguiente.
- El build hace una lectura de Storage más. Es una, y es un listado.
- `carteleraDeDetalles` toma un segundo argumento con default `new Set()`: un
  llamador que no tenga la lectura a mano —la mayoría de los tests— obtiene el
  comportamiento **seguro**, nunca el de confiar y derivar a ciegas.
- La página de detalle suma una segunda prop, `urlMiniaturaPortada:
  string | null`, **ya resuelta**. Ver la sección siguiente: la primera versión
  pasaba el `Set` y eso estaba mal por dos motivos.
  `tests/pagina-de-detalle.test.ts` sigue fijando la lista completa de props,
  así que una tercera obliga a decidirla.

### La prop es una URL resuelta y no el set, y lo corrigió el `auditor-privacidad`

La primera versión de esta decisión pasaba el `Set` de miniaturas confirmadas
como prop de cada página de detalle y dejaba el `.has()` adentro de
`[slug].astro`. Está mal por dos motivos, y el segundo es el que manda:

1. **La plantilla dejaba de «solo acomodar»** (D-140): recibía una estructura de
   infraestructura y derivaba con ella.
2. **`getFiles({ prefix: 'miniaturas/' })` devuelve el prefijo entero**, y
   `miniaturas/` es plano y compartido por todas las actividades: adentro están
   también las miniaturas de las que están en **borrador**. O sea que la
   enumeración que `allow list: if esAdmin()` existe para negarle a un anónimo
   —la **trampa 13**— entraba al scope de render de una página HTML indexada.
   Hoy no filtraba nada, porque solo se consultaba con `.has()`; el próximo
   `map`, `size`, `<link rel=preload>` o comentario de debug sí.

Y lo que cierra el argumento: **las dos redes que custodian esas props están
ciegas a un `Set`.** Las dos (`tests/sitio-publico.integracion.test.ts`)
serializan las props con `JSON.stringify` y buscan centinelas adentro, y
`JSON.stringify(new Set(['miniaturas/img_x.jpg']))` es `{}`. Ningún centinela lo
habría encontrado, ni ahora ni el que se agregue mañana. Es el modo de falla de
B-580 —el barrido ciego a los campos post-creación— con otra causa: allá
faltaban claves, acá **el tipo se come el contenido**.

Así que la confirmación se hace en `caminosDeDetalle` y a la página llega un
`string | null`: una URL que ya era pública (la de su propia portada, con otro
path), que los dos barridos **sí** ven. Es además lo que la salida 7 ya hacía
bien y sirvió de patrón — en `/cartelera` el `Set` muere adentro de
`carteleraDeDetalles` y la plantilla nunca lo ve.

De paso, la regla que `tests/pagina-de-detalle.test.ts` sostiene se volvió más
fuerte: no solo **cuántas** props hay, sino que ninguna sea de un tipo que
`JSON.stringify` no pueda mirar. Una prop que la red no puede auditar es peor
que una prop de más.

### Dos cachés, dos `olvidar`

`contenidoDelSitio()` memoiza los documentos y `miniaturasConocidas()` memoiza
el listado de Storage: son dos variables de módulo, y
`tests/sitio-publico.integracion.test.ts` tiene tres bloques que siembran estados
distintos y llamaban `olvidarContenido()` en cada uno. Con una sola caché
olvidada, el segundo bloque siembra un estado nuevo y sigue leyendo el `Set` del
primero. No rompía nada todavía —ningún `it` de ese archivo afirma sobre
`urlMiniatura`— y por eso mismo el primero que lo afirme mentiría en verde. Lo
encontró el `auditor-trampas`, y la regla que deja es la general: **una caché
nueva se agrega al `olvidar` de todos los consumidores que ya tenían esa
disciplina, en el mismo cambio.**

## D-380 · El buscador del `/404` es un formulario a la home, no la island

**2026-09-03 · B-310.** *Pegada acá el 2026-09-17 (**B-910**). El número se citaba
cuatro veces desde `12-sitio-publico.md` y no tenía entrada. **No hizo falta
reconstruirla:** el frente que la decidió dejó el texto completo en
`.estado/sitio.md`, bajo un encabezado «Para `06-decisiones.md`», y ese archivo
sigue existiendo en el árbol principal sin versionar. Va tal como se escribió.*

**Contexto.** El §4.5 del diseño del sitio pide para la página de error
«buscador, los hubs, y "quizá la actividad que buscás ya pasó: mirá el
archivo"». Los hubs y el archivo son enlaces; el buscador no.

**Decisión: un `<form method="get">` con `action="/"` y `name="q"`.** El §6.2 ya
define que la búsqueda del sitio **vive en la query string de la home**
(`/?q=…`) — es lo que `aQuery` escribe y `desdeQuery` lee. Un formulario GET
manda exactamente ahí, así que es *la misma* búsqueda y no una segunda
implementación, y la página sale del build sin un byte de JavaScript.

**La alternativa descartada era montar `Buscador`**, y no se descartó por peso
sino por lo que arrastra: trae su propio listado completo, el riel de filtros, la
hoja modal del teléfono, el selector de orden y el fetch del `events.json`. La
página de error se habría convertido en una segunda portada.

**El nombre del parámetro no se escribe a mano**: sale de `CLAVE_BUSQUEDA`
(`lib/noEncontrado.ts`) y `tests/no-encontrado.test.ts` lo mete por `aQuery` y lo
saca por `desdeQuery`. Escrito como literal, el día que ese parámetro se renombre
el formulario mandaría a la agenda sin filtro y nadie se enteraría (la clase de
B-88).

**Lo que se paga, dicho:** con JavaScript apagado el formulario llega a la home y
**no aplica el texto** —el filtrado es del cliente (§2.5)—, así que se ve la
agenda completa. Es una degradación honesta: se llega a algo, y no a un enlace
roto.

**Y una precisión sobre la canónica.** El §5.1 pone «—» en la columna `canonical`
de la fila del 404, y la página **sí la emite**: `Base.astro` la arma para todas
las páginas de una sola vez (B-109) para que ninguna se publique sin ella, y
abrirle una excepción a una página sería devolverle a cada plantilla la
posibilidad de olvidarse. Acá es inerte: Firebase la sirve con estado 404 y con
`noindex, nofollow`.

**Y el nombre del archivo es el cableado entero.** Firebase Hosting sirve
`dist/404.html` de la raíz; Astro emite `404.astro` como archivo suelto incluso
con `build.format` en `directory` (su caso especial para 404 y 500), así que no
hace falta ninguna `rewrite` en `firebase.json`. Renombrar el archivo apaga la
página sin romper el build ni ningún test de contenido, por eso
`tests/no-encontrado.test.ts` lo verifica sobre `dist/`.

## D-381 · El archivo tiene su propio buscador, y lo que se comparte es el match

**2026-09-03 · B-292.** *Pegada acá el 2026-09-17 (**B-910**), desde el mismo
`.estado/sitio.md`. El commit que la acuñó ya decía dónde estaba: «Ver D-381, cuyo
texto queda en `.estado/sitio.md`» (`4ff3379`). Texto original.*

**Contexto.** D-167 dejó `/pasadas` sin buscador con el motivo escrito: la
búsqueda del sitio es la island de la home, que filtra `vigentesDelIndice` —el
índice de lo **vigente**, que por definición no incluye una pasada—, así que
traerla era enseñarle un modo nuevo y cambiarle el contrato con el
`events.json` (**B-292**).

**Decisión: una island propia y chica, que reusa el match y el markup.**
`BuscadorDePasadas` tiene **una** dimensión, que es la que el §4.5 pide («sin
filtros salvo la búsqueda»), y no repite nada de lo que podría contestar
distinto:

| Qué | De dónde sale | Por qué compartido |
|---|---|---|
| qué coincide | `coincideBusqueda` (`lib/listadoPublico.ts`), vía `buscarEnPasadas` | dos definiciones de «coincide» son la home y el archivo contestando distinto a la misma consulta, en lo único que la gente usa tipeando (la clase de B-88) |
| el markup de la fila | `ListaDeActividades` | es el mismo componente que imprime el build, o sea la regla del §6.3 aplicada a esta página |
| qué es una pasada y en qué orden | `pasadasDelSitio` | la misma función que usó el build, así la lista no se reacomoda sola al hidratar |
| el texto | `frasesDePasadas` | es lo que mete las frases nuevas en el barrido de centinelas de la salida 10 |

`coincideBusqueda` **se extrajo de `filtrarPublico` en este mismo cambio** y
`filtrarPublico` pasó a llamarla: no es una función nueva al lado, es la misma
movida a donde la puedan usar los dos.

**Alternativa descartada 1: enseñarle el modo a la island de la home.** Es lo que
D-167 anticipaba y lo que este cambio evita. La island de la home tiene el riel,
la hoja modal, el orden, los chips y la serialización a la query; darle un modo
«archivo» habría hecho que cada uno de esos controles necesite decidir qué
significa en ese modo.

**Alternativa descartada 2: filtrar el DOM con un script chico.** Sale más barato
en bytes y necesita publicar el `searchText` de cada fila en el HTML de
`/pasadas` (o comparar contra el texto visible de la fila, que es *otra*
búsqueda: la de la home mira la descripción y el organizador, que en la fila no
están). Las dos mitades de esa alternativa empeoran justo lo que esta página
cuida.

**Lo que se paga, medido:** la página deja de ser de cero JavaScript. El chunk
propio son **2,9 KB**; el resto —el runtime de React (187 KB) y
`ListaDeActividades`— es compartido con la home, que es de donde se llega acá. Y
lo que **no** se paga: el HTML del build sigue completo y la island saca la lista
de abajo recién cuando tiene el índice; **si el fetch falla no saca nada**, así
que lo que se pierde es el buscador y no el archivo — que es la propiedad por la
que esta página existe (§2.1).

## D-400 · El tablero usa todo el ancho, y el calendario todavía no

**2026-09-03 · B-621.** *Pegada acá el 2026-09-22 (**B-1082**). El número se
acuñó en `49248b4` y se citaba desde `src/lib/anchoDelPanel.ts` (dos veces),
desde dos bloques de `EstadisticasPanel.tsx` y desde
`tests/ancho-del-panel.test.ts`, sin tener entrada. **No hizo falta
reconstruirla:** el frente que la decidió dejó el texto completo en
`.estado/tablero.md`, bajo «Para `docs/06-decisiones.md`», y ese archivo sigue
existiendo en el árbol principal sin versionar. Es **B-1090** otra vez, con la
misma forma que las seis de **B-910**: lo que faltó no fue redactar, fue pegar —
y el propio frente lo dejó escrito («**Quien integre tiene que pegarlo, si no
quedan dos referencias colgadas**»). Va tal como se escribió; lo que cambió
después va en el bloque de abajo.*

> **Superada en su segunda mitad el 2026-09-07.** «El calendario todavía no» dejó
> de ser cierto cuatro días más tarde: el dueño pidió la grilla del mes a todo
> ancho mirando el panel publicado, y `'calendario'` entró en
> `VISTAS_A_TODO_ANCHO` con su motivo propio anotado en `anchoDelPanel.ts` —a
> 896px las celdas quedaban en 120px—. Lo que **no** cambió es el argumento de esta
> entrada: no se ensanchó por simetría, se ensanchó cuando hubo un reparto
> decidido. La primera mitad sigue entera.

B-621 nombraba dos pantallas y se resolvió una. El motivo está en el propio
ítem: «ensanchar cada una es un cambio visual propio —qué crece, qué se reparte
en columnas, qué queda con su ancho—, no el mismo cambio aplicado dos veces
más». El tablero tenía siete visualizaciones nuevas que repartir y el calendario
tiene tres preguntas sin contestar (¿crece la celda o el alto de la fila?,
¿cuántas actividades antes del «+N»?, ¿entra la hora?). Entrar a
`VISTAS_A_TODO_ANCHO` sin contestarlas daría siete columnas de 220px con el
contenido de 120: más aire, no más información.

El reparto del tablero: avisos en dos columnas desde `xl` —dos y no cuatro, el
título de un taller ya usa media columna—; los cuatro repartos categóricos en
`lg:grid-cols-2 2xl:grid-cols-4`, que es donde una torta de 112px con su
referencia al lado deja de apretarse.

**Lo que el texto original no dice porque todavía no existía**, verificado contra
el código de hoy al pegar esta entrada: los 1600px sobre los que está calculado
el reparto de cuatro columnas son `ANCHO_COMPLETO = 'max-w-[100rem]'`, que vive en
`AdminApp.tsx`; y `estadisticas` entra por `VISTAS_A_TODO_ANCHO` y **no** por
`VISTAS_DE_FORMULARIO`, así que la excepción de B-814 —«lectura en celular, todo
en PC»— no lo toca: va completo en las dos vistas, y `tests/ancho-del-panel.test.ts`
lo fija en las dos.

## D-401 · El todo de una torta es la suma de sus tajadas

**2026-09-03 · B-700, B-701.** *Pegada acá el 2026-09-22 (**B-1082**), junto con
D-400 y desde el mismo `.estado/tablero.md`. El número se acuñó en `1f41108` y se
citaba **doce veces**: cuatro en `src/lib/tortaDelPanel.ts`, cuatro en
`src/components/admin/estadisticas/Reparto.tsx`, dos en
`src/lib/estadoDelCatalogo.ts` y dos en `tests/torta-del-panel.test.ts`. Texto
original.*

Un reparto del tablero puede contar la misma actividad más de una vez —por forma
de cursar (B-224) y por barrio (B-702)—, así que 40 actividades dan 47 tajadas.
Una torta dibujada «sobre 40» pintaría 117 % de circunferencia: cuñas encima de
cuñas, y la pantalla se ve perfecta.

Dos mitades:

1. **`arcosDeTorta` no recibe ningún total.** Lo saca de las tajadas, así que no
   hay forma de pasarle uno equivocado. Es la misma clase de guarda que
   `estiloDeTipo`, que no deja elegir un segundo color sin medir.
2. **La unidad es obligatoria por firma.** `Reparto.tsx` pide `unidad`, y la
   pantalla escribe «Sobre 47 formas de cursar ofrecidas» — nunca un porcentaje
   sin decir de qué. El módulo puro no puede hacer cumplir esto, y es la mitad
   que evita que alguien compare dos tortas que no se comparan.

Corolario, y por eso la forma de cursar va aparte y arranca en lista: poner una
torta que reparte «formas ofrecidas» al lado de tres que reparten «actividades»
invita a compararlas, que es justo lo que no se puede.

**Dos consecuencias que el código sacó de acá y el texto original no nombra**,
verificadas al pegar la entrada:

- **`agruparCola` conserva la suma.** Juntar la cola en «el resto» no puede correr
  ningún porcentaje, porque si «el resto» no suma lo que junta la torta cierra
  igual en 360° y cada tajada queda desplazada. Es lo que hace que el tope de
  legibilidad no pelee con esta regla.
- **Lo que no es un reparto no lleva torta.** Las tres proporciones de inscripción
  de B-703 —¿pide inscripción?, ¿declara cupo?, ¿está llena?— son preguntas de
  sí/no que se solapan, no las partes de un todo: una torta sobre ellas sumaría
  más de una vuelta. Van como proporciones, cada una con su denominador dicho
  (`conCupo` y `completas` se cuentan **sobre las que piden inscripción**, porque
  el denominador equivocado es lo que convierte una proporción en una mentira).

## D-410 · Un `subEvent` repite los datos de su actividad, y eso no es inventar

**Contexto.** Search Console reportó `description`, `organizer` y `offers`
faltando en 25 elementos cada uno, y `datosEstructurados` los emite siempre. Los
25 eran los `subEvent` de los ciclos, que llevaban solo `name`, las dos fechas y
el `eventStatus`.

**La tensión.** El §7 del diseño y media docena de decisiones dicen lo mismo: es
mejor un campo ausente que un campo que miente. Llenar un campo porque Google lo
pide es exactamente lo que este repo no hace — es el motivo por el que
`performer` no se llena con el organizador y por el que `offers` no lleva
`price: 0` (B-114).

**La decisión: se llenan, porque no es el mismo caso.** Un `subEvent` **es** la
misma actividad en otra fecha: mismo lugar, mismo organizador, misma
descripción. Repetir un dato verdadero no afirma nada nuevo. La línea es
«¿existe el dato?», no «¿lo pide Google?»:

- `performer` no se llena porque **el dato no existe**: no hay nadie actuando, y
  el organizador es otra cosa.
- `offers.price` no se llena porque **el dato no existe**: el modelo no tiene
  monto y «a la gorra» no tiene precio.
- `description` en un `subEvent` **sí existe**: es la de la actividad, y ya está
  publicada tres líneas más arriba en el mismo `<script>`.

**Y el argumento decisivo no es el aviso**, que es lo que hace que la decisión no
dependa de Google: **`location` es obligatorio en un `Event`**. Un `subEvent` sin
él era un item incompleto que Google tolera heredando del padre. Depender de esa
tolerancia es la misma clase de apuesta que el §7.7 ya resolvió para el lado
opuesto —una actividad presencial sin sede **no lleva** JSON-LD en vez de llevar
un `Place` inventado—: un encuentro no debería llevarlo a medias.

**Consecuencia que se aceptó.** El HTML crudo de un ciclo de 11 encuentros crece
9,9 kB. Con brotli, que es lo que Hosting sirve, crece **45 bytes**: los strings
repetidos son lo que un compresor borra. Se midió antes de decidir.

**Lo que la decisión NO habilita.** No habilita heredar `offers` sin volver a
mirar la fecha y el estado de cada encuentro —ahí el dato *cambia* entre la serie
y la fila, y afirmar `InStock` en un encuentro cancelado sí sería mentir—, ni
copiar la marca del sitio en `image` cuando la actividad no tiene imagen propia
(ver B-732).

## D-411 · Un aviso de Search Console es un dato, no un pedido

**Contexto.** Nueve avisos, de los que cinco eran consecuencia de decisiones ya
escritas y cerradas.

**La decisión.** Los avisos de «campos recomendados» se tratan como **una
observación sobre lo que Google vio**, que hay que reconciliar con lo que el
sitio emite antes de tocar nada. Concretamente:

1. **Primero se explica el número, después se cambia el código.** Los nueve
   cerraron exactamente con 18 páginas + 25 `subEvent`, y ese ejercicio fue lo
   que reveló que la premisa del ítem («25 páginas sin descripción») era falsa.
   Sin la cuenta, el arreglo obvio —hacer que el formulario exija descripción—
   habría cambiado el panel para resolver un problema que no existía.
2. **Los conteos son de un rastreo, no del sitio.** 43 items sobre 18 páginas,
   con 68 publicadas: cualquier proporción leída de ahí (por ejemplo «el 68 % de
   las actividades no tiene imagen», que hoy es el 21 %) es una proporción del
   rastreo.
3. **Y se verifica contra el sitio publicado, que es público.** `events.json`,
   el `sitemap.xml` y el HTML de cada página alcanzan para contar qué emite cada
   campo, sin acceso a la consola y sin depender de cuándo Google vuelva a
   pasar. El emulador **no** alcanza: el seed no siembra actividades.

**La regla corta:** un aviso de Google no es un argumento para inventar un dato.
Cuando el campo se puede llenar con algo verdadero, se llena; cuando no, se
escribe por qué y se deja ausente.

## D-430 · B-720 — la galería del detalle se abre en una capa, y se acepta la primera island de esa página

**2026-09-04 · B-720.** *Pegada acá el 2026-09-17 (**B-910**). El número se citaba
desde `12-sitio-publico.md`, desde cuatro archivos de `src/` y desde cinco de
`tests/`, y no tenía entrada. **No hizo falta reconstruirla:** el frente que la
decidió dejó el texto completo en `.estado/galeria.md`, bajo «Para las decisiones
(`docs/06-decisiones.md`)», y ese archivo sigue existiendo en el árbol principal
sin versionar. Va tal como se escribió.*

**Decisión:** la página de detalle gana una capa a pantalla completa para las
imágenes, recorrible con las flechas, montada como **una** island de React
(`client:idle`). Es la primera de esa página, que hasta acá mandaba cero.

**El pedido.** El dueño, el 2026-09-03, mirando el sitio publicado: que la
galería sea clickeable para recorrer las fotos y verlas en pantalla completa. El
caso concreto es la portada, no la tira: un flyer es texto tipografiado adentro de
un JPEG (D-147), y al tamaño que entra en la columna no se lee. O sea que la
página mostraba imágenes que **no se podían mirar**.

**Qué se da vuelta, y era una decisión escrita.** D-168 (B-296) cerró la tira de
secundarias diciendo «sin lightbox: no agrega ninguna parada de tabulación», y el
§4.3 del diseño decía «cero islands, cero hidratación». Las dos mitades de aquel
argumento se separan acá: la de la accesibilidad **sigue siendo cierta y se
atiende** (un enlace alrededor de un `alt=""` se anuncia sin nombre, así que cada
abridor lleva su `rotuloDeAmpliar`), y la del costo se paga con el número medido.

**El número, contra `dist/` el 2026-09-04:** 59.815 bytes gzip de JS (58.536 el
runtime de React + 1.279 el componente; 189.332 sin comprimir) más 3.808 de HTML.
Los dos vecinos de la misma página: el HTML de un detalle con tres imágenes pesa
24.847 (6.752 gzip) y el `gtag.js` que D-251 aceptó acá pesa 155.578 gzip. La
island es el 38 % del tag ya aprobado, y ~9 veces el HTML.

**Lo que se rechazó, con su motivo.** Escribir la capa en JavaScript a mano
costaba ~2 KB en vez de 58, y se descartó: duplicaría el cableado de
`lib/capaModal.ts` —foco atrapado, `Escape`, scroll de atrás, foco devuelto— que
ya tienen las otras tres capas del repo, y esa duplicación es exactamente la clase
de bug que ese archivo existe para cerrar (dos copias, una con el arreglo y la
otra sin él). También se rechazó una librería: cero dependencias nuevas es regla
del repo.

**Las cuatro decisiones que hacen barata la capa**, y ninguna es una optimización
posterior:

1. **El abridor es un `<a href>` y no un `<button>`.** Sin JavaScript —y antes de
   que la island hidrate— el click abre el archivo en el visor del navegador. Un
   `<button>` impreso por el build sería un control que miente. Un click con
   Cmd/Ctrl/Shift o del botón del medio no se intercepta.
2. **La capa muestra el `href`**, o sea el original y nunca la miniatura de 480px
   del `srcset` (D-210), por construcción y no por acordarse.
3. **Una sola imagen en el aire:** ni precarga ni tira de miniaturas. Las
   originales de una actividad suman hasta 3,15 MB (D-168) porque la recompresión
   no existe (B-220, DEC-7d).
4. **Las imágenes no viajan como props.** La island las lee del HTML que imprimió
   el build (§6.3, «el HTML es la verdad»): su única prop es el título, que es el
   nombre accesible del diálogo. Así ninguna URL se serializa dos veces y no hay
   dos fuentes de la misma galería.

**Y una consecuencia de forma:** sobre `tinta` el acento del sistema da **2,57:1**
(medido con `lib/contraste.ts` sobre los tokens de `global.css`), así que dentro de
la capa la señal de «esto es interactivo» no puede ser el color: los controles van
calados en papel (16,27:1) y subrayados.

**Y lo que quedó dicho después** (agregado al pegarla, y por eso separado). La
island **no se monta** cuando la actividad no tiene imágenes, así que las 16 de 46
publicadas que no tienen ninguna siguen mandando cero bytes; el `client:idle` hace
que tampoco participe de la primera pantalla. Y la mitad del «cero» que **no** se
desvió sigue en pie: esta página sigue sin bajar el `events.json`. Está en el §4.3
y el §9 de [`12-sitio-publico.md`](12-sitio-publico.md).

## D-440 · El texto alternativo es un campo **de la imagen**, y se pide una sola vez: en la portada

**2026-09-03 · B-301.** *Escrita a posteriori el 2026-09-09 (**B-815**): el número
se citaba desde `03-modelo-de-datos.md`, el `CHANGELOG.md` y el `BACKLOG.md`, y no
tenía entrada, mientras el razonamiento vivía en un docblock de `src/lib/schema.ts`.
Lo que sigue es el acta de lo que se decidió entonces; la revisión del 2026-09-07 va
al pie, separada.*

**Contexto.** **D-125** —la galería (DEC-7a)— había decidido lo contrario **a
propósito**: el texto alternativo de una imagen no era un campo, salía del título de
la actividad («Imagen de {título}»). El argumento estaba escrito: **un campo
obligatorio por imagen, en un panel que usa una persona, produce «foto»**, y un
alternativo de compromiso es peor que un título descriptivo, porque suena a
descripción y no lo es. El 2026-09-03 el dueño pidió el desvío: la portada tiene que
poder describirse a mano.

**La decisión, en tres partes que no se adivinan del tipo.**

1. **El campo vive en `Imagen`, no en `Actividad`.** Describe *esa* imagen: si la
   portada pasa a ser otra fila, el alternativo de la anterior sigue siendo cierto
   para ella. Ponerlo en la actividad habría hecho que cambiar de portada dejara
   una descripción mintiendo sobre otra foto.
2. **Se pide en una sola fila: la portada.** Lo que cumple «un campo solo» no es el
   tipo sino el **formulario**, que lo muestra únicamente en la fila que `portadaDe`
   devuelve. Y es `portadaDe` —la misma función que usaba el `superRefine` para
   decidir a quién pedírselo—, no `img.portada`: con dos derivaciones, una lista sin
   ninguna fila marcada (posible en un documento anterior a la galería) pediría el
   campo en una fila y lo mostraría en otra, o sea un error que existe en el mapa y
   no se pinta en ninguna parte. Es la clase de B-268 y B-341 a la vez.
3. **La obligatoriedad era condicional, y por eso no estaba en el tipo.** El schema
   de la fila lo declara como una cadena más: un `.min(1)` ahí habría dejado
   inguardable cualquier borrador con una imagen a medio cargar. La exigencia vivía
   en el `superRefine` del nivel «publicar» de **D-120**, como los condicionales
   del §11 y por el mismo motivo — en el tipo no se puede escribir «obligatorio si
   esta fila es la portada».

**Por qué la portada y no las cuatro.** Es la que va a Open Graph y a la tarjeta:
la única que se comparte. El desvío **le acepta el argumento a D-125 y le cambia el
alcance** — un campo, no cuatro, y en la imagen que sale del sitio.

**Qué se descartó.**

| Descartado | Por qué |
|---|---|
| Un alternativo por cada imagen de la galería | Es exactamente lo que D-125 midió y rechazó: cuatro campos obligatorios por actividad producen «foto» cuatro veces |
| Dejarlo derivado del título, sin campo (el estado previo) | El título no dice lo que el flyer sí: la fecha, el precio, la sede, que viajan como texto **dentro** de la imagen |
| `textoAlternativo` en `Actividad` | Sobrevive al cambio de portada describiendo la foto equivocada |
| Un `.min(1)` en el schema de la fila | Bloquearía el **guardado** de un borrador, no el publicado |

**Y una consecuencia que se aceptó a ojos abiertos:** exigirlo al publicar
**bloqueaba el re-publicado de lo que ya estaba publicado**. Las imágenes en
producción no tenían el campo, así que la próxima vez que alguien tocara esas
actividades tenía que escribirlo. Se aceptó porque el sitio no se rompe mientras
tanto —sin el campo la página sigue armando el `alt` con el título, que es lo que
hacía antes— y porque el aviso sale en la barra de abajo desde el principio
(`faltaParaPublicar`).

### La revisión del 2026-09-07: el bloqueo se sacó, el campo se quedó

Cuatro días después el dueño lo revirtió a medias: «sacame lo de la descripcion
obligatoria de la imagen». **Se sacó el `superRefine`, no el campo.**

**El argumento es el de D-125, llevado hasta el final** — el mismo que esta entrada
había aceptado a medias: un campo obligatorio en un panel de una persona produce
«foto», y con el campo opcional el alternativo que se escriba va a ser el que
alguien **quiso** escribir. Del otro lado, lo que el bloqueo costaba: las 30
imágenes que ya estaban en producción no tenían el campo, así que la próxima
publicación de cualquiera de esas actividades lo exigía primero.

**Qué se pierde, dicho una vez y sin dramatizar:** no hay imágenes sin `alt` —la
página sigue armando «Imagen de {título}»—, hay un `alt` **genérico**. Lo que se
pierde es lo que el título no dice y el flyer sí.

### Qué de todo esto sigue siendo cierto hoy

Verificado contra el código el 2026-09-09:

- El campo vive en `Imagen` (`src/types/actividad.ts`) y es `textoAlternativo?:`,
  opcional en el tipo y en las dos capas del schema (`src/lib/schema.ts`). No queda
  ningún `superRefine` que lo exija.
- El editor lo muestra **solo** en la fila que `portadaDe` devuelve
  (`src/components/admin/GaleriaEditor.tsx`), que es la parte de la decisión que no
  se revirtió.
- **Sigue viajando en `toPublic` y sigue sin llegar a ninguna salida.**
  `ImagenPublica.textoAlternativo` está en `src/lib/toPublic.ts` y en la lista de
  centinelas permitidos de `tests/barrido-de-salidas-publicas.test.ts` **por
  adelantado**: el archivo que se sirve es el índice, que de la galería lleva solo
  la URL de la portada, y la página de detalle arma el `alt` con el título.
- **Lo que D-440 dejó pendiente sigue pendiente**, y no cambió con la revisión: que
  `src/lib/detallePublico.ts` proyecte el campo y la plantilla lo use cuando está.
  Ese cambio tiene que decidir además el JSON-LD y el `og:image:alt`.

---

## D-450 · La sección comercial ofrece un mail, no un plan — y no inventa un número

**2026-09-04 · B-770**

El pedido del dueño fue una sección para ofrecerle publicidad a cafés, espacios
culturales, librerías y establecimientos afines, con dos frases que son el
alcance entero: *«la idea no es más que mandarnos un mail»* y *«no hagas planes
ni nada»*.

### Las tres decisiones

**1 · La acción es un `mailto:`, y no hay planes ni precios.** Que el sitio sea
estático y no tenga backend para un formulario es la mitad menos importante del
argumento: se podría publicar un formulario de Google en dos minutos. La razón
es la otra. Una tabla de «Básico / Pro / Premium» con un precio al lado **le
saca la negociación de las manos a quien tiene que negociar** —el dueño arregla
por mail, caso por caso, y con un precio publicado ya arrancó cediendo— y, peor,
habría que inventar los tres nombres, las tres duraciones y los tres números,
que hoy no existen. La página dice que no hay lista de precios en vez de dejar
el tema sin mencionar: el silencio en una página comercial también engaña,
porque quien lee supone que hay una lista y que se la van a mandar.

**2 · No se afirma ningún número de audiencia, y se dice por qué.** El sitio
empezó a medir el 2026-09-03 (B-372, B-373). Cualquier «X visitas al mes» o
«llegamos a N personas» estaría inventado, y es exactamente lo que una página
comercial se escribe sola: suena mejor que la verdad y no se puede desmentir
hasta que un anunciante pregunte de dónde salió. Es la misma regla que D-138,
D-159 y D-272 vienen aplicando del lado de los datos —**mejor un dato ausente
que uno que miente**— entrando por la puerta que ninguna proyección cubre:
texto libre en una página pública.

Lo que se vende en su lugar es lo que sí es cierto y no necesita un número:

| Lo que se afirma | Cómo se verifica |
|---|---|
| el público es **el mismo**, no parecido: quien entra ya salió a buscar algo para leer o escribir | el sitio entero, y el §1 del diseño |
| se llega **buscando**: una página propia por actividad, en el sitemap, con los datos escritos para que Google los entienda | `sitemap.xml`, cualquier `/actividad/{slug}` |
| es **de acá** y **cargado a mano**, solo actividades literarias en Argentina | `/ayuda`, y el propio catálogo |
| **hoy no hay un anuncio, ni una red, ni un píxel**, no armamos perfiles ni vendemos datos, y la medición es una sola y con consentimiento | el `dist/` de cualquier página, `src/lib/medicionSitio.ts` y `tests/terceros-antes-del-consentimiento.test.ts`. **No** se afirma «ningún script de un tercero» —las tipografías y `gtag.js` lo son— ni «no hacemos remarketing», que es un ajuste de consola que el repo no controla (**B-773**) |

Y el chequeo que lo sostiene no es la buena intención:
`tests/comercial-del-sitio.test.ts` barre el texto buscando **la forma** de una
cifra de audiencia (dos dígitos o más a menos de 40 caracteres de «visitas»,
«personas», «lectores»…) y una lista de palabras de volumen («miles»,
«cientos», «masivo», «líder»). Las dos mutaciones están probadas y ponen el
caso en rojo. Un año pelado queda exceptuado, con su motivo escrito: la frase
honesta de la página —«empezamos a medir las visitas en septiembre de 2026»— cae
a dos palabras de «visitas», y un gate que falla contra lo correcto se aprende
a saltear (B-180).

**3 · Lo primero que dice la página es que publicar es gratis.** La mitad de los
espacios que la van a leer **organizan** actividades literarias, y eso entra en
la agenda sin costo por `/contacto`, donde además está la lista de qué conviene
contar. Sin esa línea arriba de todo, la sección comercial convierte un pedido
gratuito en una consulta comercial: una confusión que sale caro aclarar después
y que se la come el dueño en la bandeja.

### Lo que se descartó, y por qué

| Alternativa | Por qué no |
|---|---|
| tres planes con precios | el pedido decía lo contrario, y arriba está el motivo de fondo |
| un formulario | no hay backend, y sobre todo no hace falta: el pedido es «que nos manden un mail» |
| `/publicidad` como ruta | el sitio nombra sus páginas por lo que la persona va a hacer (`/suscribirse`, `/contacto`, `/anunciar`), no por el nombre de la industria. Y «publicidad» es la consulta de quien quiere entender cómo funciona la publicidad, no de quien quiere poner un aviso acá |
| ponerla en el encabezado | la barra es para quien busca una actividad, que es casi todo el mundo: una sexta pestaña le cobra el ancho de la fila a esa mayoría para hablarle a un visitante por mes. Va en el pie, como `/pasadas` (§2.1 del diseño) |
| `seccion="contacto"` para reusar la pestaña | pone `aria-current="page"` en un enlace que lleva a **otra** página: quien navega escuchando la barra oiría «página actual» sobre algo que no es esta página. Se agregó `'anunciar'` a `Seccion` **sin enlace**, que prende el chrome y no marca nada |
| un tercer `MOTIVO_DE_CONTACTO` para el asunto | `/contacto` deriva sus bloques recorriendo ese registro, así que le habría aparecido una tercera tarjeta —«Anunciar en la agenda»— a una página cuyo `<title>`, cuya `meta description` y cuya forma («una elección entre dos», B-253) hablan de sugerir una actividad y de reportar un error. Se comparte lo que importa, que es el mecanismo: la casilla y el armado del `mailto:` salen del mismo helper privado de `enlaces.ts` |
| `noindex` | es la única página del sitio cuyo lector **no** es quien busca una actividad, así que quiere ser encontrada por otra búsqueda. Entra al sitemap como `/contacto` |

### Qué NO hace esta decisión

**No abre B-377.** Ofrecer espacio y *servir* un anuncio son dos cosas
distintas: la segunda es una salida pública nueva, con sus propias decisiones de
privacidad, de peso y de identidad, y con la preferencia ya anotada en el §10 de
`16-analitica-del-sitio.md` (vendida por nosotros y **servida** por nosotros,
sin una red de anuncios en el medio). `/anunciar` es la puerta de entrada de esa
conversación: no muestra un anuncio, no carga un script y no cambia una sola
página del sitio.

**Y no la hace una salida numerada del índice del §5 de `07-seguridad.md`**, que
ya tiene escrito que «las páginas de texto del sitio no son una salida más»:
`/ayuda` y `/contacto` no proyectan ningún documento y no llevan fila. Ésta es
la más chica de esa clase —no recibe ni una prop, así que no hay un solo dato de
una actividad que pueda tocar— y lo que sí tiene, el riesgo del texto libre en
una página pública, lo cubre el barrido de su test, igual que en esas dos. Si se
decide contarla igual, es **B-772**, junto con la fila pendiente del `/404`
(B-654).

---

## D-460 · La página se llama `/apoyar`, y no `/donar` ni `/colaborar`

**Fecha:** 2026-09-04 · **Ítem:** B-780

**Decisión:** la ruta es `/apoyar`.

**Motivo:** los tres nombres se pensaron y dos tenían un problema concreto.

- **`/donar`** reduce la página a la plata, y la mitad de lo que ofrece no es
  plata: mandar una actividad que falta o pasarle el link a alguien sostienen la
  agenda igual, y de hecho más. «Donar» además pone al visitante frente a una
  causa, y esto no es una causa.
- **`/colaborar`** es el peor de los tres. En el circuito literario «colaborar»
  quiere decir *colaborar con el contenido* —mandar un texto, sugerir una
  actividad—, que es exactamente lo que hace `/contacto`. Serían dos páginas que
  suenan a lo mismo y contestan cosas distintas.
- **`/apoyar`** es el verbo de quien entra, cubre las dos formas y no promete nada
  que la página no tenga.

**Consecuencia:** el razonamiento vive en `RUTA_APOYAR`
(`src/lib/rutasPublicas.ts`), donde lo va a leer quien vaya a renombrarla. Y no se
renombra después de publicar, como cualquier ruta (trampa 10).

---

## D-461 · `/apoyar` entra por el pie y por el sitemap, no por el encabezado

> ⚠️ **Revertido por el dueño el 2026-09-07: `/apoyar` y `/anunciar` están en el
> encabezado.** El pedido fue literal —«anunciar en la agenda y apoyar en la
> agenda, tambien subirlo. ahora esta en el footer»— y el criterio del dueño gana
> sobre los dos motivos de abajo. Esta entrada dejó escrito que «el día que se
> decida subirla el caso se pone en rojo y hay que venir a decidirlo acá»: los
> tres casos de `tests/apoyo-del-sitio.test.ts` se pusieron en rojo, se
> actualizaron con su motivo, y esto es la parte de venir a decidirlo.
>
> Qué queda en pie del argumento y qué no:
>
> - **El motivo 1 caducó por decisión.** La barra tiene ahora siete pestañas. El
>   argumento de que un sexto lugar fijo «le daría a un pedido el mismo peso que a
>   la agenda» era razonable y el dueño decidió que ese peso está bien.
> - **El motivo 2 sigue siendo verdad y ahora es un riesgo asumido**, no una
>   objeción: una página que promete que nadie tiene que pagar nada gana en
>   visibilidad lo que puede perder en no parecer un peaje. Lo que lo compensa es
>   el texto de la propia página, que abre diciendo que el sitio es gratis y va a
>   seguir siéndolo.
> - **Lo que no cambió**: sigue indexándose, sigue en el `sitemap.xml`, y el pie
>   la sigue enlazando. Subirla al encabezado sumó una entrada, no movió ninguna.
> - **La mecánica que esta entrada inventó no se perdió** —una sección que está en
>   el tipo `Seccion` y no en `ENLACES`— y sigue siendo la forma que le falta a
>   `/pasadas`. Ahora no tiene usuario; el día que haya otra página de solo-pie,
>   está lista.
>
> Lo de abajo queda como estaba escrito.

**Fecha:** 2026-09-04 · **Ítem:** B-780

**Decisión:** la página se enlaza desde el pie y desde el `sitemap.xml`, sin
`noindex`. **No** tiene pestaña en el encabezado.

**Motivo:** dos, y el segundo es propio de esta página.

1. El de siempre, el que B-109 ya aplicó a `/pasadas`: la barra tiene cinco
   pestañas y un sexto lugar fijo le daría a un pedido el mismo peso que a la
   agenda. Para lo que esta ruta necesita alcanza **un** link permanente desde
   todas las páginas, y el pie lo es.
2. El propio: **una página que promete que nadie tiene que pagar nada y aparece en
   la navegación de todas las pantallas se contradice sola.** Lo que hace que un
   aporte sea un gesto y no un peaje es que haya que ir a buscarlo.

Y **sí se indexa**. Es tentador esconderla para que el sitio no parezca que pide
plata, y sería al revés: es la página que contesta «¿quién hace esto y cómo se
sostiene?» —lo primero que se pregunta quien llega a un sitio que no conoce— y
esconderla del buscador es esconder justamente donde está escrito que no hace
falta pagar nada. Mismo razonamiento con el que `/contacto` se indexa aunque
publique una casilla.

**Mecánica:** `'apoyar'` entra al tipo `Seccion` de `Encabezado.astro` y **no** a
su lista `ENLACES`. Eso es lo que le da encabezado y pie sin darle pestaña:
`Base.astro` los apaga enteros si no le pasan sección (`'ninguna'`, para `/admin`)
y `activa` solo se compara contra las entradas de `ENLACES`. Es la forma que a
`/pasadas` le faltaba —reusó `'agenda'` y marca una pestaña equivocada— y queda
disponible para la próxima página de pie.

**Consecuencia:** `tests/apoyo-del-sitio.test.ts` ata las **dos** direcciones (el
pie la enlaza, el encabezado no), así que el día que se decida subirla el caso se
pone en rojo y hay que venir a decidirlo acá.

---

## D-470 · El tríptico cambia de ventanas, sortea dos por panel, y el pie lleva al filtro

**Fecha:** 2026-09-07 · **Ítem:** B-791 · **Revisa:** [D-320](#d-320--el-tercer-panel-del-tríptico-resta-los-días-ya-contados-salta-de-semana-con-otro-rótulo-y-su-n-más-no-es-un-enlace)

**Quién lo pidió.** El dueño, mirando el sitio publicado, con tres pedidos en una
línea: «dos elementos por día aleatorios», «que el texto “+xx mañana” sea un link
para que aparezcan todos», «cambiar Hoy, este Finde, está semana». Los tres tocan
decisiones escritas de D-320, así que van con el original al lado.

### 1 · Las ventanas: `Hoy · Este finde · Esta semana`

Eran `Hoy · Mañana · Este finde`. El cambio parece de rótulos y no lo es: **las
tres viejas eran disjuntas por naturaleza** —tres tramos distintos del calendario—
y **las nuevas están anidadas**: hoy está dentro de esta semana, y el finde
también.

D-320 decidió que ningún encuentro puede salir en dos paneles («el mismo encuentro
repetido en dos columnas pegadas de un tríptico se lee como un error de
software»), y esa decisión **no se cayó**. Así que la resta que antes hacía el
tercer panel ahora la hacen dos:

| Panel | Ventana |
|---|---|
| **Hoy** | lo que queda de hoy |
| **Este finde** / **El finde que viene** | sábado y domingo, **menos hoy** |
| **Esta semana** | los días que faltan hasta el domingo, **menos** los dos de arriba |

Con eso, «Esta semana» un lunes son el martes, miércoles, jueves y viernes: **no
es toda la semana, y el rótulo solo no lo dice**. Lo que lo hace honesto es lo que
D-320 ya había puesto por otro motivo —**cada panel escribe los días que
abarca**—: «Esta semana · mar 15 sep a vie 18 sep». Sin esa línea, el rótulo de
este cambio mentiría; con ella, la resta es visible. Es la razón por la que la
línea de fechas no es decorativa y no se puede sacar para ganar espacio.

Dos efectos secundarios, los dos a favor y ninguno pedido:

- **El sábado ya no salta de semana.** Antes «Mañana» le comía el domingo al panel
  del finde y la ventana quedaba sin días, así que un sábado el tríptico ofrecía
  el finde **siguiente**. Ahora un sábado el panel dice «Este finde · dom 20 sep»,
  que es lo que alguien quiere saber ese día.
- **Un domingo el tercer panel queda vacío** —no hay días entre hoy y el domingo—
  y no se dibuja, que es la regla que el dueño ya había pedido para los vacíos.

### 2 · Dos por panel, y sorteados

El tope pasó de cuatro a dos. Cuatro filas de un día que tiene cinco dejaban
afuera una; **dos filas de cinco dejan afuera tres, y con un orden fijo por hora
son siempre las mismas tres**: la actividad de las 21:00 no aparece nunca en la
portada. Por eso el tope y el sorteo son un solo cambio y no dos.

El problema del sorteo no es sortear: es que **el panel se pinta dos veces**. El
build genera el HTML y la island lo reemplaza al arrancar —el patrón de los dos
relojes del §6.4—, los dos con el mismo módulo. Con `Math.random()` los dos
sorteos dan distinto: el HTML muestra dos actividades y medio segundo después la
island muestra otras dos, o sea **la página cambia sola delante de quien la está
leyendo**. Ese parpadeo es peor que el orden fijo que veníamos de tener.

| Salida | Por qué no / por qué sí |
|---|---|
| Sortear en el cliente | El parpadeo de arriba, y además el HTML que ve Google no coincide con el que ve la gente |
| Sortear en el build y que el orden viaje en el `events.json` | Funciona, pero le agrega un campo al índice —o le impone un orden al eje de encuentros de B-99, que hoy es por hora y lo usan otros— para un problema de presentación |
| **Semilla derivada de los días de la ventana** | Las dos pinturas derivan la misma semilla de un dato que **ya tienen**, sin agregar nada al índice. Es lo que se hizo |

La semilla son los días del panel (`2026-09-19|2026-09-20`), así que el sorteo
**rota una vez por día**. Eso es deliberado y es más de lo que la semilla resuelve
de paso: sortear por rebuild haría que la portada cambie cada vez que se corrige
un typo en otra actividad, que no es lo que «aleatorio» quiere decir acá. Quien
entra tres veces en la tarde ve lo mismo las tres veces.

Se ordena por un número derivado de cada clave (FNV-1a de 32 bits, cuatro líneas)
en vez de permutar el array, para que agregar o borrar un encuentro no reacomode a
los demás.

**El costo, escrito para que nadie lo descubra como bug:** una actividad puede no
aparecer en el panel de su día si el sorteo la deja tercera. Por eso el pie tiene
que llevar a algún lado, que es el punto siguiente.

### 3 · El pie es un enlace, y el día sigue sin ser una página

D-320 decía: «el "+N más" es texto, no un enlace: el día no es una URL de este
sitio (§2.3), así que no hay ningún "ver el cronograma de hoy" al que mandar».

Ese argumento **sigue siendo cierto**, y el link no lo contradice. El §2.3 separa
lo que es **página** de lo que es **filtro**, y el pie usa lo segundo: lleva a la
home con `?cuando=` puesto en los días de la ventana. Ni una URL indexable nueva
—la home canoniza a `/` sin query—, y el destino es el listado que ya estaba
abajo, ahora acotado a lo que el pie promete.

| Salida | Por qué no / por qué sí |
|---|---|
| Una página por día | Cientos de URLs casi vacías e indexables, la mitad sin una sola actividad. Es la decisión que D-320 se negó a tomar en el pie de un panel, y con razón |
| Expandir el panel en su lugar | Un panel de doce filas empuja el listado abajo del pliegue en un teléfono (D-143), que es el argumento por el que existe el tope |
| **Filtrar el listado por los días de la ventana** | Cero URLs nuevas, el listado completo ya está en la página, y el filtro por «Cuándo» ya aceptaba un mes puntual. Es lo que se hizo |

Para eso, «Cuándo» pasó a aceptar **un día** (`2026-09-18`) y **un rango de hasta
siete** (`2026-09-19..2026-09-20`). Reusa el campo que ya existía en vez de
agregar un eje nuevo: la idea de «acotá el listado a este tramo del calendario» ya
vivía ahí (el mes puntual), y reusándolo el filtro por día es mutuamente
excluyente con el mes **por construcción**. Un rango y no una lista de días
sueltos porque las tres ventanas del tríptico son siempre un tramo seguido.

Tres cosas que el cambio obligó a escribir, y son las que valen:

1. **`esClaveDeDia`.** El docblock de `anclaDeDia` decía «la clave sale siempre de
   `claveDeDia`: no hay ningún camino desde la URL hasta acá». **B-791 abrió ese
   camino**, y la forma sola no alcanza: `2026-13-01` pasa un
   `\d{4}-\d{2}-\d{2}` y `Date.UTC(2026, 12, 1)` no falla —**rueda** a enero de
   2027 en silencio—, así que el listado filtraría por un día que nadie pidió. Se
   valida con la ida y la vuelta (`claveDeDia(anclaDeDia(c)) === c`), que es la
   propiedad que ese docblock ya afirmaba.
2. **El `<option>` del select.** Un `<select>` cuyo `value` no está entre sus
   opciones se dibuja **en blanco**: el listado saldría filtrado y el control
   diría que no hay filtro puesto. Cuando el «Cuándo» es un día, se agrega la
   opción con las fechas escritas.
3. **El filtro trae el día entero y el panel no.** «Hoy» muestra lo que todavía no
   arrancó; `?cuando=2026-09-18` muestra las 24 horas. Es la única diferencia
   entre el panel y su propio link, y es deliberada: el pie promete «lo de hoy», y
   lo de hoy incluye lo de las siete.

### Lo que queda pendiente

**El evento de analítica del tríptico (B-601) sigue sin enganche**, y ahora tiene
un clic más que medir: el del pie. `PANELES_MEDIBLES` se actualizó al renombre
(`manana` → `semana`) porque es un `Record<ClaveDePanel, …>` que **no compila** si
el tríptico gana o pierde un panel —lo cual funcionó exactamente como su autor
esperaba—, pero el `clic_triptico` del pie no está decidido: si el pie cuenta como
clic del panel o como un evento propio es una pregunta que se contesta cuando se
enganche.

---

## D-480 · El panel gana los filtros de etiquetas y destacada — se revierte D-74 del todo

**Fecha:** 2026-09-07 · **Ítem:** B-274 · **Revisa:** [D-74](#d-74--cinco-filtros-y-cuatro-descartados-con-su-motivo) · **Continúa:** [D-152](#d-152--el-panel-gana-el-filtro-de-arancel--se-revierte-d-74)

**Quién lo pidió.** El dueño, contestando la pregunta abierta de B-274: «los dos:
filtro por tags y por destacado».

D-74 eligió cinco ejes y descartó cuatro. D-152 repuso `arancel`; esta entrada
repone los otros dos que quedaban, y el tercero —**quién la cargó**— se queda
afuera: es un uid, y el §5.1 mantiene los identificadores afuera de todo lo que se
muestre. Ese descarte no se revisa.

### La diferencia con D-152: acá los motivos **caducaron**, no se pagaron

D-152 fue una decisión pagada: el argumento de D-74 sobre el arancel seguía siendo
cierto y se decidió pagar el costo igual. Estos dos son otra cosa, y B-274 lo había
verificado antes de que el dueño los pidiera:

| Eje | Lo que decía D-74 | Por qué ya no |
|---|---|---|
| `tags` | «hoy nadie cura esa lista: sin normalización ni UI de administración (B-05, B-06) el desplegable sería un catálogo de variantes de lo mismo. **Cuando exista B-06, se reconsidera**» | **B-05 y B-06 existen.** La condición que D-74 se puso a sí mismo para reconsiderarlo se cumplió |
| `destacado` | «un booleano que hoy no consume nadie: **el sitio público todavía no existe** (B-01)» | El sitio existe y la fila del listado pinta «Destacada»: el booleano lo consume alguien |

**Un descarte que sobrevive a su razón es peor que una decisión equivocada**, porque
nadie lo vuelve a mirar. Por eso B-274 existía como ítem aunque nadie hubiera
pedido los filtros.

### Lo que sí quedó del argumento viejo: el control

De `tags` seguía en pie la otra mitad —**es multivaluado**, y ninguno de los seis
desplegables del panel sabe seleccionar más de un valor—. Se resuelve con **chips
de alternancia**, con las tres reglas de conteo que el sitio ya usa (`chipsDe`):

1. el número de cada chip se cuenta **con los demás filtros puestos y este eje no**
   —si no, elegir la primera etiqueta deja todas las otras en cero y no hay forma de
   sumar la segunda—;
2. un chip en cero no se muestra **salvo que esté elegido**, porque si desapareciera
   no habría cómo sacarlo y el listado quedaría vacío sin explicación;
3. el orden es por cantidad y después alfabético: frecuencia real (§4.3) con el
   desempate estable.

**No se importó el `EjeDeFiltro` del sitio, que era el camino corto que B-274
proponía.** Está compuesto con el sistema visual del sitio —`label-caps`,
`bg-acento`, `text-papel`, radio 0— y el panel tiene el suyo. Traerlo dejaría un
pedazo del sitio adentro del panel y pondría a los tests visuales del sitio a medir
un componente usado sobre superficies que no son las suyas. Lo que se comparte es lo
que de verdad no puede divergir: la aritmética del foco (`lib/foco.ts`), la forma del
chip y el motivo de cada una de las tres reglas.

### Tres decisiones chicas que están adentro

- **`destacado` va con tres valores y no con una casilla.** «Solo no destacadas» es
  la pregunta de curaduría que faltaba —«¿qué publiqué que todavía no destaqué?»— y
  cuesta lo mismo. Los dos valores **parten** el universo, incluidos los documentos
  anteriores al campo: se compara con `!a.destacado`, así que un `undefined` cuenta
  como «no destacada» y no se vuelve invisible para los dos filtros.
- **El desplegable de destacada solo aparece si hay alguna**, como el barrio y el
  arancel: sin ninguna, los tres valores contestan lo mismo.
- **Las etiquetas cuentan como UN filtro en el número del botón «Filtros».** Ese
  número contesta «cuántas cosas están recortando el listado», y adentro del eje las
  etiquetas se suman con «o»: la segunda **ensancha**. Contarlas de a una diría que
  hay más recorte cuando hay menos.

### La etiqueta de cada chip sale de `/opciones/tags`, y estuvo a punto de no salir

`chipsDeTags` nació resolviendo la etiqueta con `desSlug` a secas, con un comentario
que decía que la curada «no había llegado al componente». **Era falso y lo cobró el
`auditor-trampas`:** `useLabelsTaxonomia` trae `tags`, el componente ya tenía
`labels.tags`, y lo que faltaba era pasárselo.

El síntoma habría aparecido semanas después y en un solo lugar: `desSlug` separa por
guiones y capitaliza, **no restaura acentos ni la ñ**. Una etiqueta cargada como
«Poesía» se guarda con el slug `poesia` (§4.2), así que el chip del panel iba a decir
«Poesia» mientras el autocompletado del formulario, la tarjeta de la actividad y los
chips del sitio decían «Poesía» — el mismo dato con dos nombres en dos pantallas que
se miran juntas. Y el orden dependía de eso también: el desempate es por `label`.

Lo peor no era el bug: **el test de render lo había fijado como comportamiento
esperado**, afirmando el nombre sin tilde. Hoy hay dos casos, uno por cada camino, y
el que verifica la curada tiene su mutación probada.

### Un ciclo de imports que apareció, y dónde quedó el tipo

`chipsDeTags` devuelve la misma forma que `chipsDe`, así que lo primero fue importar
el tipo `Chip` de `lib/listadoPublico.ts`. **Eso cerró un ciclo**: ese módulo ya
importa `ETIQUETA_MODALIDAD` del panel, para que «Presencial y virtual» se diga igual
en las dos pantallas. Lo cobró `tests/salud-del-codigo.test.ts`, que afirma cero
ciclos (§1.5 de `10-salud-del-codigo.md`).

La salida no fue declararlo dos veces —**es la misma cosa mirada por quien carga y
por quien busca**, y dos declaraciones se separan sin que nada falle— sino moverlo a
`lib/chip.ts`, un módulo de cuatro campos que los dos importan. `listadoPublico` lo
reexporta para no tocar los imports que ya estaban escritos.

## D-490 · El formulario de carga va en pestañas, y la barra de guardar sigue fija

**Fecha:** 2026-09-07 · **Ítem:** pedido directo del dueño · **Revisa:** [D-121](#d-121--el-mensaje-de-la-barra-nombra-campos-o-secciones-y-lleva-hasta-ahí), [B-184](BACKLOG.md), [B-193](BACKLOG.md)

**Quién lo pidió y con qué palabras.** «¿Podemos hacer un rediseño del formulario
en la carga? Quedó muy largo. Que sean tabs y con la barra de guardar siempre
visible como ahora.» Y la agrupación la eligió él: **una pestaña por sección**, con
los nombres de hoy.

El §11 del CLAUDE.md ya lo había anticipado —«con este esquema el formulario
completo son 30+ campos y es inusable de corrido»— y había resuelto dos tercios:
los campos condicionales por tipo y el acordeón «opcional». Lo que faltaba es lo
que el dueño pidió: que **no** haya que recorrerlo entero para llegar a la parte
que se está cargando.

### Nueve pestañas, y ninguna lista escrita a mano

El registro de secciones ya existía (`lib/formulario/camposFaltantes.ts`): id,
título y ancla de cada una, y es el que la barra usa para decir «Falta completar:
Dónde (2)». **Escribir una segunda lista de nueve nombres al lado garantizaba el
bug de siempre**: la sección que se agregue mañana entra en el registro, la barra
la nombra, y no tiene pestaña donde vivir.

Así que las pestañas se **derivan** del registro: una por sección, en su orden, y
lo único escrito a mano son las excepciones. Hay una sola —«Vista previa» junta
«Texto para publicar» y «Vista previa del evento», que son las dos «cómo se ve esto
afuera» y ninguna tiene campos que cargar—. El título de esa pestaña se declara
aparte porque no puede ser el de ninguna de las dos.

`tests/pestanias-del-formulario.test.ts` exige la **partición**: cada sección del
registro en exactamente una pestaña. Ni huérfanas ni repetidas, y una sección nueva
sin cuerpo **no compila** —el mapa de contenido está tipado `Record<IdSeccion,
ReactNode>`—.

### El riesgo entero del rediseño es el mismo que B-184 ya había pagado

B-184 arregló esto: **un campo rechazado adentro de un acordeón cerrado no está en
ninguna parte de la pantalla.** La barra decía «3 campos» y se veían cero.

Las pestañas reintroducen el mismo agujero con otra cara: de nueve secciones, ocho
están fuera de la pantalla. Dos cosas lo cierran, y las dos son parte de la
decisión y no un extra:

1. **El enlace de la barra cambia de pestaña** antes de abrir el acordeón y
   scrollear. Es una línea, y sin ella el rediseño rompe la funcionalidad que
   D-121 documenta.
2. **Cada solapa dice cuántos campos le faltan para publicar.** No los que el
   schema rechazó —eso existe recién después de un guardado fallido— sino los
   pendientes, que están desde la primera tecla. Es lo que permite orientarse sin
   abrir las nueve.

### Tres cosas que **no** cambiaron, y una que sí

- **La barra de guardar sigue fija abajo** (pedido explícito). Está fuera de los
  paneles: adentro de uno se esconderían los botones de guardar en ocho de las
  nueve pestañas.
- **Los nueve paneles se quedan montados**, y los inactivos se esconden con una
  clase. El estado de cada sección vive adentro de ella —el acordeón, la imagen que
  se está subiendo, el editor de encuentros— y desmontarla lo perdería al cambiar
  de solapa; además `[data-campo-con-error]` tiene que existir en el DOM para que
  la barra pueda llevar hasta él. No cuesta nada nuevo: hasta hoy los nueve estaban
  montados **y** visibles.
- **Se esconden con la clase `hidden` de Tailwind y no con el atributo HTML.** El
  `[hidden]` del preflight va con `:where()`, o sea especificidad cero, así que
  cualquier utilidad de `display` en el mismo elemento le gana y el panel
  «escondido» se vería igual.
- **Lo que sí cambió: el acordeón dejó de ser el mecanismo de plegado.** Al entrar
  a una pestaña de una sola sección, esa sección se abre — quien hizo click en
  «Material» hizo click para verlo, y un panel que muestra un título y un ▶ es un
  click de más. La memoria de B-193 sigue mandando en la única solapa que tiene
  **dos** secciones, que es donde cerrar una para ver la otra sigue siendo una
  preferencia legítima. La condición sale de `PESTANIAS` (`secciones.length`), no de
  una lista: la sección que se agregue cae del lado correcto sola.

## D-500 · El monto del arancel se publica en las cinco salidas que ya dicen el arancel

**Fecha:** 2026-09-07 · **Ítem:** B-114 · **Continúa:** [D-16](#d-16--arancel-no-se-preselecciona), [D-152](#d-152--el-panel-gana-el-filtro-de-arancel--se-revierte-d-74)

**Quién lo pidió.** El dueño: «sí: agregar `arancel.monto` al modelo», y después,
sobre el alcance, «en todo lo que ya dice el arancel» y «solo donde tiene sentido».

### Qué pedía B-114, y qué regla reemplaza

El `offers` del JSON-LD podía decir la **categoría** del arancel pero no un precio,
porque `arancel.tipo` es un slug de taxonomía. La regla del §5.3 era **no emitir
precio salvo `gratis`**: un `price: '0'` en un taller pago es un dato falso
publicado en un formato que las máquinas creen, y Google lo muestra en el resultado
enriquecido.

Con el monto en el modelo hay **tres casos y no dos**, y el tercero es el que
importa que siga existiendo:

| Arancel | `offers` |
|---|---|
| `gratis` | `price: '0'`, `priceCurrency: 'ARS'` |
| cualquier otro **con monto** | el monto, sin formato (`'15000'`) |
| cualquier otro **sin monto** | **sin precio**, como antes |

La tercera fila no es una excepción a la que se llegó por falta de tiempo: es «a la
gorra» —la mitad de los casos del circuito, §4.1— y el arancelado al que nadie le
cargó el número. Un precio inventado ahí sería peor que la ausencia.

### Dónde se muestra: las cinco que ya decían el arancel

El dueño eligió el alcance amplio, y el criterio es sencillo de sostener: **el monto
califica al arancel, así que va donde el arancel ya está.** En las cinco va *pegado*
a la etiqueta y no en una línea propia («Arancelado · $15.000»): es una sola cosa que
se lee de un tirón, y ninguna de las cinco superficies necesita un renglón más.

| Salida | Qué dice |
|---|---|
| 1 · `events.json` y la tarjeta del listado | «Arancelado · $15.000» en la fila |
| 2 · el evento de Calendar | `Arancel: Arancelado · $15.000` en la descripción |
| 5 · el texto para redes | lo mismo, en el bloque del arancel |
| 6 · la página de detalle | la frase, y el `offers.price` del JSON-LD |
| 4 · GA4 | **solo la ruta** `arancel.monto` cuando el schema la rechaza, nunca el número |

A eso hay que sumarle **las páginas que pintan la tarjeta del listado** —la de mes,
los hubs y `/pasadas`—: las tres reciben `EntradaDeIndice` y la frase la arma la
misma productora, así que el monto aparece ahí sin una decisión nueva. Dos son la
home con otro recorte; **`/pasadas` no**, y lo señaló el `auditor-privacidad`: es el
único link interno permanente de una actividad que ya pasó, así que el precio de una
edición que ya se dio queda publicado para siempre. Se acepta —el archivo es el
registro de lo que pasó, y el precio se publicó a propósito— y queda escrito.

Y **no** llega a la cartelera (salida 7), que no muestra el arancel de ninguna
forma, ni al issue de GitHub (salida 3), que reporta un problema y no una ficha
comercial. Las dos ausencias están afirmadas por test, para que el día que la
cartelera empiece a decir el arancel esa celda se decida en vez de heredarse.

### El monto es un número, así que su barrido no podía ser el de siempre

Los centinelas del fixture son **strings** (`CENTINELA.<ruta>`) y el monto es un
entero. Registrarlo en `RUTAS_CENTINELA` hacía que el barrido buscara el texto
`'CENTINELA.arancel.monto'` en cada salida — algo que ninguna puede contener nunca,
o sea **un chequeo verde para siempre, esté la fuga o no**. Es la peor clase de red:
la que se cree puesta.

Se ancla por valor (`987654`) y en **las dos formas** en que puede salir: el número
crudo en las salidas que serializan JSON y `$987.654` en las que arman texto. Mirar
una sola era la trampa siguiente — el crudo no aparece en la descripción del evento
y el formateado no aparece en el `events.json`—, así que un barrido de una forma
daría verde en la mitad de las salidas por el motivo equivocado.

### Tres decisiones chicas que están adentro

- **Vacío es `null` y no `0`.** «No cargué el monto» y «cuesta cero» son cosas
  distintas, y la segunda no existe en este modelo: para eso está el arancel
  `gratis`. El schema rechaza el `0` explícitamente.
- **Sin centavos.** `z.number().int()`: los centavos no existen en este dominio y un
  `$15.000,50` en un cartel es un error de carga. `montoLegible` redondea.
- **La copia hereda el monto** (`duplicar.ts`). Es un dato de la actividad y no de
  una edición del ciclo: quien duplica un taller de $15.000 lo va a dar al mismo
  precio, o lo cambia en el mismo formulario donde revisa el título y las fechas.

## D-510 · Cada push deja su tag, y son dos de distinta naturaleza

**Fecha:** 2026-09-07 · **Ítem:** pedido directo del dueño · **Revisa:** la decisión escrita en `push-main.yml` («el tag: solo cuando cambia `version` en package.json, o sea cuando una persona decidió que esto es una versión. No uno por commit»)

**Quién lo pidió.** El dueño, en la misma línea del reporte de B-805: «cada push que
hacemos tiene que generar un tag y version».

### Lo primero es separar dos cosas que se estaban mezclando

**La versión del panel ya cambiaba en cada push.** `scripts/version.mjs` la compone
como `1.9.0+<sha corto>`, así que el `/version.json` de producción y el bundle que
corre en cada navegador se distinguen commit por commit — verificado contra
producción el 2026-09-07: decía `1.8.0+28f4c6d`. **Es lo que hace que la detección
de «pestaña vieja» funcione**, y no estaba roto.

Lo que faltaba era el **tag**: la versión existía, se mostraba en el panel, viajaba
en cada reporte de bug… y no se podía hacer `git show` de ella. Eso es lo que el
pedido arregla.

### Dos tags, porque son dos preguntas distintas

| Tag | Cuándo | Para qué |
|---|---|---|
| `v1.9.0+a1b2c3d` | **uno por push** que deploya. Liviano | Es **exactamente** la cadena que el panel muestra y que un reporte copia. Sirve para pararse en lo que esa persona estaba usando |
| `v1.9.0` | cuando `package.json` cambia. Anotado, con mensaje | Leer el historial. `git tag --list 'v*.*.*'` los da sin el ruido de los de deploy, porque los otros llevan `+` |

El `+` es legal en un nombre de ref —git prohíbe el espacio, `~`, `^`, `:`, `?`,
`*`, `[`, `\`, `..` y `@{`— y es el separador que semver define para metadata de
build. O sea que **el tag se llama igual que la versión**, sin traducción de nadie.

### La cadena la compone `version.mjs` y nadie más

Es la clase de B-88 (D-98: «el único lugar donde se arma una cadena de versión»), y
acá el modo de falla es mudo: si el YAML armara el tag a mano —un
`v$VERSION+$(git rev-parse --short HEAD)`— el día que `componerVersion` cambie de
formato el tag y el panel dirían cosas distintas, y `git show` de lo que reporta una
persona no encontraría nada. Hay un test que lo exige sobre el YAML.

### Lo que **no** se hizo, y por qué

**El número de `package.json` sigue moviéndolo una persona.** La alternativa era que
CI le sumara el patch en cada push y commiteara el cambio: eso da un `1.9.13` que no
dice nada —trece pushes no son trece versiones— y mete a CI a escribir en `main`,
con el riesgo de disparar su propio workflow. La identidad por push ya la da el
SHA, que es más preciso y no requiere una escritura.

Si algún día se quiere que el número también se mueva solo, la línea a cambiar está
en el job `etiquetar` y esta entrada es contra qué leerla.

## D-520 · El número del encuentro se queda con el total, aun a costa de reescribir el ciclo

**Fecha:** 2026-09-08 · **Ítem:** B-160 (y cierra B-162 por otro camino) · **Continúa:** [D-95](#d-95--el-número-del-encuentro-cuenta-también-los-cancelados)

**Contexto.** D-95 decidió que el número cuenta también los cancelados, y dejó
explícitamente abierta la otra mitad: qué hacer cuando se **agrega o se borra** una
fila de un ciclo publicado, que sí cambia el largo del ciclo y vuelve falso el «de
N» de todos los demás. Quedó anotado como **B-160** con una instrucción clara: «se
decide con uso real, no antes» — o sea que no era una decisión técnica.

**Quién lo pidió y con qué palabras.** El dueño, el 2026-09-08: «"Encuentro 3 de 8"
(con el total; agregar o borrar una fila reescribe los N)».

### La decisión

**El total se queda.** «Encuentro 3 de 8», no «Encuentro 3». Agregar o borrar una
fila de un ciclo publicado sigue reescribiendo los otros N eventos.

**Lo que compra:** el número no es un contador en vivo, es la **identidad del
encuentro dentro del ciclo** —el mismo argumento de D-95— y el total dice de
cuántos encuentros es el ciclo. Es el dato que ubica a quien recibe el evento en su
calendario: «voy al 3 de 8» dice algo que «voy al 3» no dice.

**Lo que paga, con número medido** (la tabla de fan-out de B-161): agregar un noveno
encuentro son **1 `crear` + 8 `actualizar`**; borrar el último, **1 `borrar` + 7
`actualizar`**. Y lo que **no** paga, que es lo que de verdad importaba: **nunca
`borrar`+`crear`**, así que los recordatorios que la gente puso y sus suscripciones
sobreviven a la reescritura.

### La consecuencia que hay que tener presente

B-162 —los ciclos ya publicados con un encuentro cancelado se quedan con el número
viejo en el calendario— esperaba **la decisión contraria**: sacar el total habría
reescrito los N eventos de todo ciclo publicado y, de paso, les habría corregido el
número. Ese «camino gratis» **queda descartado** por esta decisión.

B-162 se cerró igual, y por otro camino: **medición**. Contra producción, el
2026-09-08, **cero de 36 ciclos publicados** tienen un encuentro cancelado, así que
la divergencia que describía no existe en ninguna actividad. Si mañana nace, se
corrige sola con el próximo cambio que salga al evento; un resync de verdad sigue
siendo **B-125**.

---

## D-530 · Las comisiones de un ciclo son un `comisionId` en cada encuentro, no encuentros anidados

> ⚠️ **La guarda #3 de más abajo describe un estado que B-818 cerró — ver D-540.**
> «cubre la puerta del **historial**, que no pasa por el schema» y «lo que **no**
> cubre —restaurar `estado`— … quedó como **B-818**» dejaron de ser ciertos: desde
> D-540 esa puerta corre el documento resultante por el mismo schema que usa el
> guardado (`issuesDeRestauracion`), y restaurar `estado` salteando el nivel de
> publicar es justamente lo que esa guarda general bloquea. La guarda de la
> etiqueta con un link **sigue viva igual** —nombra el problema mejor y saca la
> fila de la pantalla, que la general no hace—, así que ninguna de las tres
> mitades de abajo quedó de más. Y su mensaje pasó a ser una constante nombrada
> (`MENSAJES_DE_PRIVACIDAD`) porque D-540 necesita distinguir un rechazo de
> privacidad de uno de completitud. El bloque de abajo queda como estaba escrito,
> para que D-540 se lea contra su original.

**Fecha:** 2026-09-08 · **Ítem:** B-181 · **Continúa:** [D-95](#d-95--el-número-del-encuentro-cuenta-también-los-cancelados), [D-520](#d-520--el-número-del-encuentro-se-queda-con-el-total-aun-a-costa-de-reescribir-el-ciclo)

**Contexto.** El reporte del dueño usando el panel (2026-08-25): «un club de
lectura puede darte 4 opciones para sumarte. Pero no son 4 encuentros, sino
opciones». `sesiones` (§2.2) es una **secuencia** —N filas son N encuentros que
pasan todos y quien se anota va a todos— y un club que abre cuatro horarios del
mismo ciclo tiene cuatro grupos de filas que son **alternativas excluyentes**.

El ítem dejaba tres caminos y el dueño eligió el tercero, el del eje nuevo. Lo
que esta entrada decide es **la forma** de ese eje, que era la pregunta abierta.

### La decisión, en dos partes

**1 · La lista de encuentros sigue siendo plana.** El documento gana
`comisiones: [{ id, etiqueta }]` y **cada fila de `sesiones` gana su
`comisionId`**. Lo que el ítem proponía —`opciones: [{ id, etiqueta, sesiones }]`,
con los encuentros adentro— se descartó.

El motivo es dónde queda el riesgo:

- El **diff contra Calendar** (§7.2) es un `Map` por id de sesión sobre una lista
  plana, y es el código más delicado del repo: con los encuentros anidados hay que
  rehacerlo. Con el `comisionId` no se toca una línea.
- Lo mismo vale para todo lo que hoy recorre `sesiones` de corrido: los filtros,
  la tarjeta del listado, «la próxima fecha», el sitemap, el JSON-LD.
- **Una actividad sin comisiones queda byte por byte como estaba.** Eso es el
  argumento de D-95 y de B-84: la guarda anti-loop compara payloads recalculados,
  así que cualquier cambio en la composición del evento —para todos— habría
  updateado los eventos de cada ciclo publicado y renombrado lo que la gente ya
  tiene agendado.

**2 · El calendario publica todas las comisiones, y cada evento dice de cuál
es.** En el `summary` («Club de Saer — Martes 19 h · Cap. 1-4»), en el encabezado
de la descripción, y con un bloque que nombra a las otras («Otras opciones para el
mismo ciclo»).

La alternativa era publicar una sola comisión, o pedir que se elija cuál se
publica. Se descartó: el calendario es un espejo de lo que existe (§2.1), y quien
se suscribe puede elegir si sabe de cuál es cada evento. El bloque de las otras
existe para el caso inverso —caer en el evento de los martes por un link y no
enterarse de que hay uno los jueves—.

### Lo que se deriva de la forma elegida

- **El número se cuenta dentro de la comisión** (`numeroDeEncuentro`): quien
  cursa los martes va a cuatro encuentros, no a los dieciséis del ciclo. D-95
  sigue valiendo **adentro** del grupo: el cancelado se cuenta igual, porque el
  número es la identidad de la fila. Y una comisión de **una sola** fecha no se
  numera: «Encuentro 1 de 1» tres veces es ruido.
- **El `comisionId` sale a la proyección del §5.2, y de ahí no llega a ningún
  archivo.** La distinción la cobró el `auditor-privacidad` y vale escribirla: lo
  que se sirve como `/events.json` es el **índice** del listado
  (`entradaDeIndice`), que no lleva ni las comisiones ni el `comisionId` porque el
  listado no agrupa. Quien lee la proyección es el build de la página de detalle,
  y ahí el id se usa para armar los grupos y **no se pinta** — el view-model lleva
  solo la etiqueta. Las dos rutas quedan igual ancladas en el barrido de
  centinelas: la proyección es una de las dieciocho salidas.
- **Tres reglas de coherencia en el schema**, y las tres son de dos campos a la
  vez —por eso viven en el `superRefine` de la actividad—: la etiqueta no puede
  estar vacía, dos comisiones no pueden llamarse igual, y **si hay comisiones cada
  encuentro pertenece a una**. Esta última es la que impide el documento mitad y
  mitad, que multiplica dos dimensiones y es exactamente lo que el ítem señalaba
  como ilegible.
- **Borrar una comisión desengancha sus encuentros y no los borra** (`sinComision`,
  una sola función para las dos mitades). Son fechas cargadas a mano: que
  desaparezcan por sacar una etiqueta sería destruir trabajo sin preguntar.
- **La etiqueta no puede llevar la dirección de una reunión**, y la guarda tiene
  **tres** mitades que costaron tres pasadas del `auditor-privacidad`:
  1. corre en `publicado` **y en `cancelado`** —los dos estados con página
     indexada (`tienePagina`, B-110)— y no solo al publicar;
  2. mira **hosts conocidos** (`meet.google`, `zoom.us`, `teams.microsoft`…) y no
     solo el `https://`, **sin grupo de borde**: con él, `Virtual:meet.google.com/…`
     pasaba, y los cinco casos del test caían todos donde el borde se cumplía;
  3. y cubre la puerta del **historial**, que no pasa por el schema:
     `camposRestaurables` no ofrece `comisiones` cuando la actividad de hoy tiene
     página y la versión trae una etiqueta con un link. Es el precedente de B-285
     con otro campo. Lo que **no** cubre —restaurar `estado`, que saltea todas las
     reglas de publicar— es preexistente y quedó como **B-818**.

  Y por la misma puerta, la otra propiedad del campo: `comisiones` y
  `sesiones[].comisionId` son **un par**, y restaurar una mitad sola deja
  encuentros apuntando a una opción que no existe. `payloadDeRestauracion` los
  desengancha **en los dos sentidos** y en la misma escritura, que es el patrón que
  `modalidades` ya usaba (B-224). El segundo sentido lo cobró el `auditor-trampas`
  sobre la corrección del primero: cerrar una mitad de un par y no la otra es la
  clase D-30/B-88.

  Lo que la guarda deja pasar está declarado en un test y no en un comentario: un
  host de reunión que no está en la lista y viene sin esquema. Es el costo de no
  usar un patrón de dominio genérico, que rechazaría «Sábados 11.30 hs».

- **«Esta comisión tiene nombre» se deriva en un solo lugar**
  (`etiquetaDeComision`, en `functions/calendario.js`, importada por el sitio con
  `@calendario`), y lo comparten los **cinco** consumidores de la etiqueta: el
  `summary` del evento, el encabezado de su descripción, el bloque «Otras
  opciones», el encabezado del grupo en la página y el `subEvent.name` del JSON-LD.
  Es D-20/D-71, y el camino hasta acá vale como lección: el primer arreglo del
  espacio en blanco quedó del lado del sitio, y con eso la divergencia no se cerró
  —se mudó de adentro de la salida 6 a **entre** la 6 y la 2—.
- **La página nunca pierde una fila.** Los grupos se arman con `porComision` y se
  filtran solo por «tiene encuentros»: una comisión sin nombre y los encuentros
  cuyo `comisionId` no resuelve se pintan **sin encabezado**. La invariante está
  fijada como propiedad —la unión de los grupos son todos los encuentros— porque
  este mismo cambio la rompió dos veces, en dos correcciones distintas.

### Por qué `comisiones` en el código y «opciones» en pantalla

`opciones` **ya está tomada en este repo, y significa otra cosa**: la taxonomía
autogestionada del §4 —la colección `/opciones/{campo}`, la clave `opciones` del
`events.json` (§4.4), `lib/opciones.ts`, `opciones-base.json`, el panel de
taxonomías—. Dos `opciones` distintas, y una adentro de cada actividad del mismo
JSON que ya tiene la otra en la raíz, es una trampa permanente para cualquier
grep.

`comisiones` es la palabra que el circuito usa para los grupos paralelos de un
mismo curso —«la comisión de los martes»— y es la que usó la propia decisión del
dueño al elegir el título del evento. **El nombre de pantalla es el del reporte**:
«Opciones para sumarse» en el formulario, «Elegí tu opción» en la página. Las dos
son correctas y ninguna se contradice: una es el modelo, la otra es el idioma de
quien lee.

**Consecuencia.** El campo es aditivo con el default más benigno posible: sin
`comisiones`, todo se comporta como antes —incluido `VERSION_BORRADOR`, que **no**
subió (un borrador viejo recuperado sobre la forma nueva no queda con ningún valor
equivocado, solo sin el campo que antes no existía)—. Lo que queda para cuando
esto se use en serio: un **cupo por comisión** (hoy `inscripcion.cupo` es de la
actividad) y los **encuentros comunes a todas** las comisiones, los dos anotados en
B-181.

---

## D-540 · Restaurar del historial valida el documento resultante, en vez de filtrar campo por campo

**El problema, que era B-818 y lo encontró el `auditor-privacidad` cerrando
B-181.** `restaurarCampo` escribe con un `updateDoc` directo, así que la pantalla
de historial es la única puerta del panel al documento que no pasaba por el
schema. La respuesta a eso había sido, hasta acá, **una guarda por regla**,
escrita cada vez que un auditor encontraba la instancia:

| Guarda | Ítem |
|---|---|
| el slug no se restaura si la actividad estuvo publicada (trampa 10) | B-40, B-285 |
| los cuatro derivados no se ofrecen sueltos | B-224 |
| un campo que no existía en esa versión no se ofrece | B-167 |
| la etiqueta de una opción con un link de reunión, sobre una con página | B-181 |

Y faltaba la que abre todas las demás: **`estado`**. «Restaurar → Estado» sobre
una versión que decía `publicado` escribía `estado: 'publicado'` **salteando el
nivel entero de publicar** —la sede incompleta, el canal de inscripción sin
destino, el monto contradictorio, el slug `-copia`—, y la escritura marca rebuild,
así que sale al sitio sola. El camino no necesita mala fe ni consola: publicada →
borrador → editar algo que **en borrador está permitido a propósito** → «Restaurar
→ Estado».

### Las tres salidas, y por qué la del medio

El ítem se anotó sin aplicar justamente porque era una decisión de producto y no
un bug obvio. Las tres, como quedaron escritas en el BACKLOG:

| Salida | Costo | Veredicto |
|---|---|---|
| filtrar `estado` de `camposRestaurables` | una línea | **no**: cierra una fila y deja el resto de la puerta abierta |
| **validar el documento resultante antes de escribir** | una función y un mensaje | **elegida** |
| dejarlo y documentarlo | gratis | **no**: es una puerta que ya se sabe que existe |

Lo que decidió es que **filtrar `estado` no cerraba el agujero, solo su instancia
más visible**. Restaurar una `inscripcion` sin destino o unas `modalidades`
incompletas **sobre una publicada** saltea el mismo nivel por el mismo
`updateDoc`, y eso no lo tapaba ninguna de las guardas de la tabla de arriba. La
pregunta general —«¿el documento que va a quedar pasa el schema?»— las cubre a
todas, y cubre la regla que se agregue mañana sin que haya que volver a pasar por
acá.

### La forma: el diff de rechazos, no el veredicto

`issuesDeRestauracion` (`src/lib/historial.ts`) compara los rechazos del
documento de **hoy** con los del documento que **va a quedar**, y solo bloquean
los nuevos.

Sin esa resta, una actividad publicada **antes** de que existiera la regla que hoy
la rechaza quedaría con la pantalla de recuperación entera bloqueada — y es justo
la pantalla a la que se va cuando algo está roto. La restauración responde por lo
que rompe, no por lo que se encontró roto.

El caso de B-818 igual queda bloqueado, y no por casualidad: restaurar `publicado`
**mueve el nivel de validación** (`tienePagina`), así que todos los rechazos del
nivel largo son nuevos por definición. Y el simétrico sigue libre: restaurar
`borrador` sobre una publicada solo puede quitar rechazos.

Los dos lados se leen con `documentoAForm` —el mismo borde que usa el formulario—
y se validan con `actividadFormSchema` —el mismo schema que usa `guardarActividad`—.
**Importados y no reescritos**: el schema tiene dos niveles sobre el mismo objeto y
la línea que los separa es `tienePagina(estado)`, así que una segunda derivación de
«esto se valida con el nivel largo» sería la clase de B-88 en el único lugar del
panel que escribía sin validar.

### Las dos consecuencias que hay que tener presentes

**1. La resta tiene una excepción, y sin ella la guarda era una fuga.** Lo cobró
el `auditor-privacidad` sobre la primera versión de esto. Enmascarar un rechazo
que ya estaba es correcto para la **completitud** e incorrecto para las reglas que
existen para que un dato **no salga**: el mismo rechazo sobre un estado que cambia
el destino del dato es una fuga nueva. El caso medido: una actividad **cancelada**
cuya etiqueta de opción ya lleva un link de reunión tiene ese rechazo en la línea
de base —`tienePagina` ya es `true`— así que restaurar `estado: 'publicado'` no lo
contaba como nuevo; y publicarla **sí mueve el dato**, porque una cancelada no
tiene eventos de Calendar (§7.3) y una publicada sí: el link pasa a salir en el
`summary` del evento **público**, donde no estaba. Esos rechazos ahora bloquean
aunque estuvieran, y viven nombrados en el schema (`MENSAJES_DE_PRIVACIDAD`), que
es donde están las reglas — `historial.ts` pregunta, no decide.

**La condición pasó por tres versiones, y las dos primeras estaban mal.** La
primera no acotaba nada: con eso una actividad que ya filtra quedaba con **toda**
restauración bloqueada, o sea la pantalla tapiada que la resta existe para evitar,
y encima sobre el documento que hay que arreglar. La segunda preguntaba si
**cambiaba el estado**, y ésa era la mitad del §7.3: la condición del sync es
`estado === 'publicado' && !sesion.cancelada`, así que **descancelar un encuentro
crea un evento que no existía** sin que el estado se mueva — una publicada con el
link en la etiqueta y todos los encuentros cancelados no tiene hoy ningún evento, y
«Restaurar → Encuentros» le pone el link en el `summary` del calendario público. La
tercera pregunta lo que importa: **¿esta restauración le abre al dato un destino que
hoy no tiene?** (`cambiaElDestino`), con las dos mitades que los destinos son dos —
la página la decide `estado`, el evento lo decide `debeExistir`, importada de
`@calendario` y no reescrita (D-20). Solo cuenta lo que **crece**: cancelar o
despublicar cierra un destino, y cerrar nunca es una fuga.

**Y la lista no queda colgada de la memoria.** `tests/schema.test.ts` deriva del
comportamiento el conjunto de reglas que solo corren con página —los mensajes que
aparecen en `cancelado` y no en `borrador`— y exige que estén todos declarados. Sin
eso, el docblock decidía que «la regla que se agregue mañana … decide en una línea»
y nada se lo preguntaba: una regla nueva quedaba afuera, la resta la enmascaraba y
la suite seguía verde. Es una lista y no un flag por regla porque el default tiene
que ser «completitud».

**Lo que la excepción no mira es el valor**, y está dicho en el docblock para que
nadie lo suponga: el enmascaramiento compara `path|message`, así que el mismo
rechazo con otro valor en el mismo path cuenta como «ya estaba». Hoy no filtra
porque la única regla de la lista cae en `comisiones[].etiqueta` y ahí
`comisionesRestaurables` rechaza cualquier versión con un link. Se abre el día que
una regla de privacidad caiga en un campo sin guarda puntual, y la que está anotada
para entrar es **B-817**: la decisión se toma ahí, con la regla en la mano.

**2. El desenganche de B-181 dejó de ser lo último que decide, sobre una
publicada.** `payloadDeRestauracion` desengancha los encuentros que quedarían
apuntando a una opción borrada, y B-181 eligió eso **en vez de** bloquear la
restauración («bloquearlo sería esconder una versión legítima»). El desenganche
deja `comisionId: null` con `comisiones` no vacío, y ése es el rechazo «Elegí de
qué opción es este encuentro» del nivel largo: sobre una publicada la guarda
general lo cuenta como nuevo y la restauración se rechaza. Es coherente —dejar
publicada una actividad con encuentros sin opción es justo lo que el nivel largo
no permite, y hasta acá esta puerta lo escribía igual— pero **es un cambio de
comportamiento respecto de B-181** y por eso queda escrito acá y en el docblock.
En borrador y pendiente el desenganche sigue siendo el comportamiento.

**3. El mensaje no puede llevar un valor del documento, y ahora por
construcción.** De los defaults de zod alcanzables, `invalid_enum_value` es el
único que interpola el valor recibido; se reemplaza por un mensaje escrito, que
además está en castellano y dice algo («Invalid enum value. Expected 'a' | 'b',
received 'x'» no le sirve a nadie que cargue actividades). El cartel del panel no
es una salida pública, así que esto no era una fuga: era una propiedad sin nada que
la sostenga, y el barrido de centinelas de `historial-restaurar.test.ts` ahora la
sostiene — su primera versión **no podía fallar**, porque los centinelas del
fixture estaban en campos válidos que no producen ningún rechazo.

**4. El fail-open del ilegible no corre la excepción de privacidad.** Con
`antes === null` no corre nada. Es el precio elegido y el alcance es angosto: para
llegar hace falta un documento cuyas fechas no sean `Timestamp`, o sea escrito por
fuera del panel.

### Lo que **no** cambió, y hay que tenerlo presente

- **Las guardas puntuales se quedan todas.** El slug no lo frena el schema —que
  rechaza el `-copia`, no la mutación— y el mensaje de las comisiones nombra el
  problema mejor que el genérico. Y la de `existiaEnLaVersion` es la que **el
  schema no puede ver**: `documentoAForm` lee `imagenes: null` con `imagenesDe`,
  que cae al `imagenUrl` viejo y devuelve una galería válida. **La validación
  general es un piso, no un reemplazo.**
- **La fila sigue en la pantalla.** Se valida al apretar «Restaurar», no al
  renderizar: hacerlo en el render serían hasta veinte versiones por N campos de
  `safeParse` en cada pintada, y a cambio de nada — el mensaje dice qué rompería,
  que es más que esconder la fila sin motivo.
- **Se valida el `payload` que se escribe**, no uno rearmado: `restaurarCampo` lo
  construye una vez, lo valida y lo escribe. Dos derivaciones del mismo documento
  resultante es el bug que `historial.ts` ya tiene documentado tres veces.
- **El mensaje corta en tres rechazos.** Restaurar el estado sobre una incompleta
  puede juntar diez, y una lista de diez en un cartel de error no se lee. Es B-184
  con otra cara: decir «no se puede» sin decir qué es lo mismo que decir «faltan 4
  campos» sin decir cuáles.

---

## D-550 · El formulario tiene dos formas y las elige quien carga, no el navegador

**Fecha:** 2026-09-08 · **Ítem:** B-814 · **Revisa:** D-330 (B-620)

**Contexto.** Pedido del dueño: «el formulario que tenga una vista PC o mobile
configurable. si es mobile es a lo largo y si es pc usar pestañas y todo a lo
ancho. **que no sea automatico por deteccion sino eleccion del usuario**».

### La decisión que va contra el reflejo

Esa última frase es la decisión, y el reflejo era un `@media` o un `matchMedia`.
El pedido tiene razón: **el ancho de la ventana no es la pregunta.** Quien carga
desde una notebook con la ventana a media pantalla puede querer las nueve
secciones apiladas, y quien carga desde una tablet apoyada puede querer las
pestañas. Detectar acierta en el promedio **y no se puede contradecir**; elegir
acierta siempre.

Consecuencia práctica: en `src/lib/vistaDelPanel.ts` no hay ninguna consulta de
ancho, y eso lo fija un test sobre la fuente (`tests/vista-del-panel.test.ts`) —
porque un `matchMedia` agregado mañana dejaría todos los demás tests en verde: el
módulo seguiría devolviendo una vista válida. Lo que se rompería es el pedido.

El **default es `pc`**, que es lo que el panel ya hacía: quien no toque el
interruptor no ve ningún cambio. Y el default tampoco se detecta, por lo mismo de
arriba: uno que dependiera del ancho de la primera visita haría que la misma
persona abriera el panel de dos formas según con qué aparato entró, sin haber
elegido nada.

### Dónde vive el interruptor

En la **cabecera del panel**, elegido por el dueño sobre las tres alternativas
(formulario / cabecera / las dos). Es una preferencia, y una preferencia se busca
donde están las preferencias; la cabecera se ve en todas las pantallas (mismo
argumento que D-61 para el botón de ayuda), así que también es el único lugar
desde donde se puede elegir **antes** de entrar a cargar — que es lo que quiere
quien abre el panel en el teléfono.

Contra asumida: con el formulario abierto hay que mirar arriba de todo. Se aceptó
porque es una elección que se hace una vez y se recuerda. Si resultara que se
cambia seguido, el atajo en la barra de guardar es la tercera alternativa, y queda
escrita acá.

### Y esto revisa D-330, que hay que decirlo

D-330 excluyó `nueva`/`editar`/`duplicar` del ancho completo con un motivo
escrito: «un formulario de 30+ campos a 1900px es peor que a 900, porque la
etiqueta de un campo y su error quedan a treinta centímetros del ojo». **Ese
motivo era cierto y dejó de aplicar entero**, por dos cosas que pasaron después:

1. **D-490 partió el formulario en pestañas.** El argumento hablaba de 30+
   campos; una pestaña tiene seis.
2. **Las secciones ya reparten en dos columnas** (`grid sm:grid-cols-2`, con los
   textos largos abarcando la fila), y ese reparto estaba **apretado en 896px**.
   O sea que el ancho no se estira: se usa, que es exactamente lo que B-621 pide
   antes de ensanchar algo.

Así que la fila de la tabla de `anchoDelPanel.ts` dejó de ser fija y pasó a
depender de la vista: **lectura en «celular», todo en «PC»**. Y no es una
derogación de D-330 — es su acotación a la vista donde sigue siendo cierto: en
«celular» el formulario vuelve a ser la lista de 30+ campos de la que hablaba, así
que vuelve al ancho de lectura. Es la misma vista la que decide las dos cosas, y
eso es lo que hace imposible la combinación absurda: apilado y a 1900px.

### El reparto, que es el trabajo real (B-621)

Ensanchar sin repartir da «más aire, no más información», que es la lección que
B-621 dejó escrita con la grilla del calendario. Dos cosas:

- **Los textos largos abarcan la fila entera** (`col-span-full`) y no dos
  columnas. Con tres columnas, un `col-span-2` deja una celda vacía al lado de la
  descripción.
- **La tercera columna la decide el contenedor y no el viewport**
  (`@5xl:grid-cols-3` sobre un `@container` en el cuerpo de `Seccion`). Un
  `xl:grid-cols-3` mira la ventana: el mismo monitor de 1920px pinta el formulario
  a 896px cuando la vista elegida es «celular», y ahí tres columnas son de 290px.
  **Fue el bug de la primera versión de este cambio**, y el umbral también estuvo
  mal antes de quedar en 64rem — 48rem lo cruza el ancho de lectura.
  Y el `@container` va en el cuerpo de la sección y no en cada grilla: una grilla
  no puede consultarse a sí misma, así que el contenedor tiene que ser un
  ancestro.

Las tres secciones que **no** reparten —«Encuentros», «Dónde», «Material»— son
editores de **filas**, o sea el caso que D-330 dice que sí gana con el ancho
directamente, sin reparto que decidir.

### Lo que la vista «celular» conserva de antes de D-490

- **Los acordeones vuelven a ser los de antes**: apilado no corre el efecto que
  abre la sección de la pestaña activa, y es a propósito — «la pestaña era el
  mecanismo de plegado», y sin pestañas ese click no existe. Abrir las cinco
  colapsables al montar daría el formulario largo que D-490 vino a partir, y
  encima ignorando la memoria de B-193.
- **La barra sigue llevando al campo que falta** (B-184), y ésa es la única pieza
  que hubo que elegir por vista: con pestañas cambia de solapa; apilado scrollea
  al ancla, porque `setPestania` no movería nada con los nueve paneles visibles.
  Las dos rutas ya existían en el código —el ancla es de antes de D-490—.
- **No quedan `tabpanel` huérfanos.** Sin la fila de solapas no hay `tablist` que
  los gobierne, y un `tabpanel` suelto le anuncia al lector de pantalla una
  pestaña que no existe.

## D-560 · Los auditores corren a pedido, con `/audit`, y nada los dispara solo

**Pedido del dueño, el 2026-09-08:** «Comitea y saca las auditorias. ahora se
haran a pedido con un comando /audit que tenes que diseñar.»

Es la **tercera** respuesta a la misma pregunta —«¿cuándo corren los tres
auditores?»— y revisa las dos anteriores:

| Fecha | Decisión | Qué la sostenía |
|---|---|---|
| 2026-09-03 | El intermedio: privacidad automático cuando el diff toca una salida; los otros dos antes del PR | el costo — el de privacidad corre en `opus` |
| 2026-09-07 | **Siempre los tres antes de pushear**, y el gate lo exige (B-124) | «a pedido se olvida» |
| **2026-09-08** | **A pedido, con `/audit`.** Ni un hook ni un gate | esta entrada |

### Qué se sacó

Los tres hooks de `.claude/settings.json` (avisar al terminar el turno, frenar el
`git commit`, sellar lo auditado), el séptimo paso de `verificar-todo.sh` que
exigía los tres sellos, el sello entero (`<git-dir>/auditores.json`), la plomería
que lo escribía (`scripts/hook-auditores.mjs`), el detector de commits que solo
existía para el hook del commit (`scripts/comando-de-commit.mjs`) y la salida
explícita `SALTEAR_AUDITORES=1`, que sin gate no significa nada. El inventario
pieza por pieza está en [`13-agentes.md`](13-agentes.md).

**Los tres agentes quedan intactos.** Lo que cambió es *quién los llama*, no lo
que saben mirar — y siguen siendo lo que encuentra lo que la suite no puede ver.

### Qué sobrevivió, y por qué no es casual

- **`scripts/auditores-que-corresponden.mjs`.** Era la mitad buena del
  mecanismo: la decisión pura de qué auditor corresponde a qué archivos, testeada
  sin git y sin estado. `/audit` la usa para elegir. Así que «a pedido» decide
  **si** se audita, y el script sigue decidiendo **qué**: pedir `/audit` sobre una
  tanda que solo toca `docs/` no gasta el de `opus`. La lista de disparadores
  sigue derivándose del `description` de cada ficha, así que una salida nueva
  entra sola.
- **`scripts/sin-comentarios.mjs`** (era `huella-de-auditoria.mjs`). La huella se
  fue con el sello, pero el saneador tiene un consumidor propio y bien vivo: los
  tests que afirman **sobre el fuente** necesitan distinguir lo que el código hace
  de lo que un comentario dice que hace. Se renombró al renombrar lo que hace, por
  la misma razón por la que este documento persigue el drift: un archivo con el
  nombre de un mecanismo que ya no existe miente igual que un párrafo.

### La contra, que estaba escrita de antes

**El argumento contra esto es el de B-124, y sigue siendo cierto: «a pedido, cero
costo, *se olvida*».** No se elige por desconocerlo. Lo que cambió no es la
evaluación del riesgo sino quién lo asume: con el disparo automático, el
mecanismo cargaba con acordarse; ahora carga quien trabaja. Si el cambio toca una
salida pública y nadie invoca `/audit`, **no hay red** — y ningún test puede
cubrir eso, porque lo que falta es una decisión humana. Está escrito en el propio
skill, arriba de todo, para que se lea antes de usarlo.

Lo que sí quedó cubierto es la otra cara. `tests/red-de-contencion.test.ts` cambió
de bug a vigilar: antes verificaba que el disparo automático estuviera cableado
—la clase «un hook que no hace nada y nadie se entera»—; ahora verifica que **a
los auditores se pueda llegar**, o sea que no vuelva un hook sin decidirlo, que
el gate no los exija, y que `/audit` nombre a los tres. Sin el disparo
automático, un auditor que el skill no nombra no corre nunca y su ficha se queda
en el repo pareciendo cobertura.

### Y con el sello se fue B-794 entero

Ese arreglo —hashear el código **sin comentarios**— existía porque el sello volvía
a pedir la auditoría justo cuando uno aplicaba sus hallazgos, que aterrizan como
un docblock en el archivo auditado. Era la clase de B-180 (un gate que falla por
su propia plomería enseña a saltearlo) y costaba unos 176 mil tokens por vuelta.
Sin sello no hay nada que invalidar: **el problema desapareció con su causa.**

Vale dejar el razonamiento escrito porque sigue siendo bueno y va a hacer falta
el día que algo vuelva a querer recordar «esto ya se revisó». Y sirve de aviso: la
huella tiene que ser del **contenido** y no del reloj, y el sello no puede
invalidarse con el trabajo que él mismo provocó.

### Una nota sobre D-350, que se escribió después

Esta entrada revisa una decisión que la doc citaba como **D-350** —el disparo
automático, B-124— y que cuando esto se escribió **no existía**: era una de las
huérfanas de `node scripts/decisiones-referenciadas.mjs`, citada desde
`13-agentes.md`, el `BACKLOG.md` y el `CHANGELOG.md`. Lo que decía este párrafo era
que redactarla a posteriori, con el resultado a la vista, sería reescribir y no
documentar.

**La entrada se escribió el 2026-09-09 cerrando B-808, y la objeción se manejó en
vez de esquivarse.** D-350 está redactada como **acta de lo que se decidió el
2026-09-03**, con las dos revisiones —la del 07 y esta— al pie y separadas, así que
la decisión no se lee con su final ya puesto. El motivo para escribirla igual es el
que el propio B-808 daba: una decisión citada que no existe es lo que hace que la
próxima persona la reinvente distinta, y acá lo que se reinventaría es el disparo
automático, que es justo lo que esta entrada sacó. Con ella escrita, la cita
resuelve y esta revisión tiene a qué apuntar.

~~Las huérfanas que quedan —D-9, D-340, D-341, D-380, D-381 y D-430— siguen
abiertas y son su propio pendiente.~~ **Cerradas el 2026-09-17 (B-910), y la sexta
no era una.** D-340, D-341, D-380, D-381 y D-430 están escritas y **no hizo falta
reconstruir ninguna**: las cinco estaban redactadas enteras en un `.estado/*.md`,
bajo un cartel que decía «para `06-decisiones.md`», y lo que no ocurrió fue el paso
de pegarlas. `D-9` era un falso positivo del barrido —es `D-09`, escrita sin el
cero a la izquierda, y las dos menciones que la producían no eran citas sino un
ejemplo de ordenamiento—; `scripts/decisiones-referenciadas.mjs` compara por número
desde ese día, y las citadas con otra grafía se informan aparte.

Y lo que esa tanda dejó como pregunta es más grande que las seis entradas, porque
no es «escribir la decisión» sino **dónde se pega**: el número se acuña en un
commit, el texto se escribe en un pizarrón que no está versionado, y lo único que
los une es que alguien se acuerde. Queda anotado en B-1090.

---

## D-570 · La proyección pública de un dato que envejece es **un string**, y la fecha es absoluta

**Sale de B-837**, el mecanismo compartido de DEC-12: las promos bancarias de una
librería y el precio de una suscripción son el mismo problema —un dato que nadie
va a mantener y que, cuando está y ya no es cierto, es peor que ausente—. Los
PRDs dejaron escritas las tres reglas
([`prd/02-librerias.md`](prd/02-librerias.md) § 6,
[`prd/03-suscripciones-literarias.md`](prd/03-suscripciones-literarias.md) § 6).
Lo que decide esta entrada es **con qué forma** se cumplen, porque las tres se
pueden implementar de dos maneras y una de ellas es la que este proyecto ya sabe
que no aguanta.

### La decisión

`src/lib/datoConFecha.ts` no exporta ninguna función que devuelva el valor solo.
La única salida es `fraseConFecha`, y devuelve **un solo string**:

```
$18.000 por mes · cargado el 24 de septiembre de 2026
```

| | Lo descartado | Lo elegido |
|---|---|---|
| Qué se proyecta | `{ valor, cargadoEn }`, y cada página los pinta | **la frase**, ya armada |
| Regla 1 («la fecha se muestra siempre») | una convención, más un test que la vigile en cada consumidor nuevo | **imposible de romper**: no hay forma de obtener uno sin el otro |
| Regla 2 («nunca a un filtro, a un orden ni a un `Offer`») | una prohibición: hay un número ahí, y filtrar por él es una línea | **no hay número**. `Number('$18.000 por mes · …')` es `NaN`, y ordenar frases pone «$9.000» después de «$18.000» |

### Por qué la forma y no la disciplina

Porque el proyecto tiene medido lo que pasa con la otra. Es el par flag+dato de
**B-819** —`urlPublica`, `material.items[].publico`, y `direccionPublica` que
viene— donde la garantía existe pero es voluntaria; y es la clase de **B-827**,
cerrada el 2026-09-09 exactamente por esto: una asociación que se ofrece en vez de
exigirse la incumplen once usos y nadie se entera. Un `{ valor, cargadoEn }`
proyectado es la misma apuesta: el primer consumidor lo pinta bien, y el cuarto
—o la tarjeta del listado, donde no entra la fecha— pinta el valor solo.

El costo es real y se paga a propósito: el consumidor **no puede** formatear el
precio distinto en la ficha y en la tarjeta, ni decir «desde $18.000». Si algún día
hace falta, se agrega otro `formatear`, no otra salida.

### Y el valor sin fecha usable no se muestra, no al revés

La vuelta de la regla 1 es la mitad que importa. El `cargadoEn` llega de Firestore
y puede venir ausente, en `null` o como string —un documento anterior al campo, un
script, una restauración desde el historial—, y en cualquiera de esos casos
`fraseConFecha` devuelve vacío: **el dato huérfano desaparece en vez de publicarse
solo**, que es el único resultado aceptable para un dato cuyo problema es la edad.
Tampoco tira: reventar el build de una página por un campo opcional sería peor
(mismo criterio que el `catch` de `issuesDelDocumento` en `historial.ts`). Y el
problema no se esconde: un dato sin fecha usable **pide revisión** en el panel, así
que queda invisible en el sitio y visible para quien lo cargó.

### La fecha es absoluta y lleva el año

«cargado hace tres meses» se lee mejor y acá **no se puede**: las páginas son
estáticas (§2.3) y se rebuildean cuando cambia un dato, no cuando pasa el tiempo,
así que una frase relativa horneada en el HTML envejece sola y termina afirmando
algo falso con cara de cierto — que es el daño que este módulo existe para evitar,
y la clase de B-780.

Y lleva el año aunque para un dato reciente sea ruido, así que va `fechaCompleta`
(«24 de septiembre de 2026») y no el `12/09` que ilustraba el PRD: el único trabajo
de esta fecha es dejar que quien lee decida si le cree, y «cargado el 24 de
septiembre» sin año no lo deja decidir nada. De paso no agrega un cuarto formato de
fecha al sitio.

---

## D-580 · `incluye` sale a la ficha y **no** al índice del listado, y no es eje de filtro

**Sale de B-830** (`prd/01-propuestas-de-organizadores.md` § 5). El PRD dice que
«qué incluye el evento» es un campo del modelo de actividad y que va como
taxonomía autogestionada, y no dice **a qué salidas**. Las dos celdas que faltaban
son las que este proyecto no puede dejar sin contestar: el paso 0 del skill
`campo-nuevo` exige resolver las dieciocho, y «no decidí» no es una opción porque
el default de agregarlo al `pick` es publicar (§5.1).

### La decisión

| Salida | ¿Va? |
|---|---|
| 1 · `toPublic` (proyección) | **sí** — es de donde lo lee la página de detalle |
| 1 · `entradaDeIndice` (`events.json`), el campo | **no** |
| 1 · el **vocabulario** de la taxonomía en `events.json` | **no**, y hubo que decidirlo aparte — ver abajo |
| 1 · la frase de la tarjeta (`tarjetaPublica.ts`) | **no** |
| 6 · la página de detalle | **sí**, con la etiqueta resuelta |
| 6 · el JSON-LD del detalle | **no** |
| 2 · el evento de Calendar | **no** |
| 5 · el texto para redes | **no** |
| 4 · la analítica del panel | **sí, como contador** |
| las demás | no las alcanza |

### La celda que faltaba: el vocabulario también viaja, por otro camino

**La primera versión de esta entrada decía «no al `events.json`» y era cierta del
campo y falsa del archivo.** Lo cobró el `auditor-privacidad` el mismo día:
`opcionesDeTaxonomia()` recorre `CAMPOS_TAXONOMIA` y `construirIndice` no filtraba
ninguna clave, así que el archivo ganaba una `incluye-actividad` con los siete
slugs y etiquetas base **más todo «Otro» que alguien tipee** — y desde B-131 una
opción nueva nace aprobada, así que sale en el rebuild siguiente, incluso si se
tipeó mientras se cargaba una actividad en **borrador**.

Decidido que **no**, con `TAXONOMIAS_FUERA_DEL_INDICE` (`eventsJson.ts`). El §4.4
dice para qué viajan las opciones —«la web arma los chips de filtro recorriendo
`opciones.*`»— y eso define quién las lee: la island. Sin chip no hay lector, así
que era la primera taxonomía del repo cuyo vocabulario viaja sin consumidor, en la
salida más barata de cosechar (D-129). Y el filtro es gratis: la página de detalle
resuelve las etiquetas en el **build**, contra `contenidoDelSitio()` directo, no
contra el índice (§2.4).

Es una lista y no un `!== 'incluye-actividad'` a propósito, por lo mismo que
`TAXONOMIAS_FUERA_DEL_EVENTO`: la séptima taxonomía tiene que obligar a decidir en
vez de entrar sola.

### Por qué no es eje de filtro, que es la parte que se decide y no se descubre

Un chip de filtro trae una **URL**: `?incluye=merienda`. Y una URL indexada no se
mueve —es la trampa 10, la misma razón por la que el slug es inmutable—, así que
elegir hoy la forma de ese parámetro es comprometerse antes de tener con qué
decidir. Con cero actividades cargadas con el campo, no hay manera de saber si
«solo las que incluyen merienda» es un filtro que alguien va a usar o un séptimo
chip que hace más angosta la fila de los seis que sí sirven.

**Y el camino tiene una sola dirección barata.** De ficha a filtro es aditivo: se
agrega al índice, se suma un valor a `EJES`, nace el chip. De filtro a ficha hay
que **retirar** un parámetro que Google ya indexó. Así que se empieza por el lado
del que se puede volver.

El día que se quiera, el rojo está puesto: `tests/incluye.test.ts` y el barrido de
salidas públicas afirman la ausencia **con su motivo**, no como una omisión — que
es la diferencia que el `auditor-privacidad` ya cobró una vez sobre las comisiones
(«la ausencia estaba afirmada y no estaba decidida»).

### Por qué no al evento de Calendar

Dos motivos, y el segundo es de forma. El de contenido: el calendario dice
**cuándo y dónde**; qué te llevás es de la ficha, y una descripción de evento que
crece con cada campo del modelo deja de leerse en el teléfono. El de forma: la
descripción entra al payload que compara la guarda anti-loop, así que un cambio en
`incluye` reescribiría los **N** eventos de un ciclo (D-07, trampa 9) — mucho
trabajo y mucha notificación a la gente suscripta por un dato que no cambia el
cuándo ni el dónde.

### Por qué no al texto para redes

El posteo es la salida más irreversible del proyecto (§5 del skill, B-95) y el
texto ya dice lo que decide a alguien: qué es, cuándo, dónde, cuánto. «Incluye
merienda» es un detalle de ficha, no un titular, y un renglón más en un texto que
se lee en un celular se paga con que se lea menos. La garantía acá **la da el
tipo**: `ActividadParaRedes` es un `Pick`, así que el campo no puede llegar al
posteo sin que alguien lo agregue a mano a esa lista.

### Lo que queda anotado como ausencia y no como decisión

**No entra al `searchText`** (§6). Buscar «merienda» y encontrar los talleres que
la incluyen es plausible y hoy no funciona, pero no es una decisión en contra: es
que el `searchText` se arma en el cliente al guardar y ahí solo hay **slugs**, no
etiquetas. Resolverlo pide meter el mapa de etiquetas al armado, que es otro
cambio y con su propio riesgo (el `searchText` viaja entero al JSON, quinta fila de
D-126). Queda dicho en `03-modelo-de-datos.md` para que no se lea como un olvido.

---

## D-590 · Las fechas de una propuesta son strings, no `Timestamp`

**Desvío del §3.2 del `CLAUDE.md`** —«Guardar `Timestamp`, nunca strings de
fecha»— y hay que leerlo como lo que es: la regla del §3.2 sigue valiendo para
`/actividades` y para todo lo que el proyecto publica. Esto vale **solo para
`/propuestas`**, y por tres motivos que no aplican a una actividad. Sale de B-830
y estaba anticipado en el § 4.1 del PRD, que ya pedía que se escribiera acá
«porque sin el motivo al lado parece un olvido».

```ts
fechas: { dia: string; desde: string; hasta: string | null }[]  // 'aaaa-mm-dd', 'hh:mm'
```

### Los tres motivos

1. **Un `Timestamp` armado en el navegador de quien propone lleva SU zona
   horaria.** Es literalmente la trampa 1 del §13, con el agravante que hace toda
   la diferencia: el cliente es **anónimo**. De un admin sabemos que carga desde
   Buenos Aires; de quien propone no sabemos nada — puede estar de viaje, con el
   reloj mal, o en otro país cargando algo que pasa acá. Un `Timestamp` no deja
   ver ese error: llega un instante perfectamente formado y equivocado.
2. **La conversión pasa a ocurrir una vez, y del lado del admin.** Al convertir la
   propuesta en actividad, con `America/Argentina/Buenos_Aires` explícito, que es
   donde el proyecto ya la hace bien y tiene tests. En vez de N conversiones en N
   navegadores desconocidos, una sola en el único lugar que controlamos.
3. **`'aaaa-mm-dd'` es validable y un `Timestamp` no.** En una regla de Firestore
   un `Timestamp` se valida por **tipo** y nada más; un string se valida con
   `matches`. Acá eso no se llegó a usar —ver abajo— pero el argumento vale para
   el schema, y valdría para la regla el día que se pueda.

### Lo que esto cuesta, y no se esconde

**La regla no puede validar la forma de cada fecha.** Una regla de Firestore no
itera una lista, así que de `fechas` se acota la **cantidad** (1–12) y el tipo, y
no la forma de cada fila: un `curl` puede mandar doce mapas arbitrarios ahí
adentro, con strings tan largos como el tope de 1 MB del documento permita. Con
`Timestamp` tampoco se podría —el problema es la lista, no el tipo— así que no es
un costo de esta decisión, pero conviene tenerlo en el mismo párrafo.

**Qué lo hace aceptable:** nada de una propuesta llega a una salida pública sin
que un admin la convierta en actividad, y esa conversión pasa por
`actividadFormSchema` con su `superRefine` entero. El daño posible es «el admin ve
una fila rara en la bandeja», no un dato publicado. Está afirmado como asimetría
—no como garantía— en `tests/propuestas.test.ts`, y si aparece abuso la defensa
que falta es del lado de una Function, no de la regla (**B-842**).

### Y el 31 de febrero

`2026-02-31` pasa el `matches` de los dos lados: la forma es correcta y el día no
existe. Eso lo valida **solo el schema** (`diaReal`, con aritmética de calendario
y sin reloj — `Date.UTC` y no `new Date(dia)`, que obligaría a preguntar el día
«en alguna zona» y sería la trampa 1 otra vez). Es la división que corresponde: la
regla frena lo que un `curl` puede mandar para hacer daño, y el schema además
ayuda a quien está completando el formulario.

---

## D-600 · Aceptar una propuesta es **una** escritura, y la actividad se crea primero

> ⚠️ **Cambió de alcance el 2026-09-24 — ver D-930.** «Convertir no escribe nada» pasó a ser «convertir no escribe **la actividad**»: desde B-866, abrir la conversión de una `nueva` la mueve a `en-revision`. El orden de las dos escrituras de aceptar —actividad primero, después `estado` + `revision` en una sola— **no cambió**, y el argumento de la asimetría de fallos sigue entero. El bloque de abajo queda como estaba escrito.

**Decisión del dueño el 2026-09-09**, sobre el punto 2 de B-843. Lo destapó el
`auditor-privacidad` antes de que el panel existiera, que es el único momento en
que era barato.

### El problema

`revisionValida()` exige `d.diff(previo).affectedKeys().hasAny(['estado'])`: todo
update de una propuesta tiene que **mover el estado**. Y el flujo natural de
aceptar son dos escrituras:

```
1. propuesta.estado = 'aceptada'          ← mueve estado, pasa
2. propuesta.revision.actividadId = 'act_…'  ← NO mueve estado, la regla lo rechaza
```

O sea que el camino obvio no funciona, y se descubre con la pantalla escrita.

### Lo elegido

**Crear la actividad primero, y después mover `estado` + `revision` en una sola
escritura.**

```
1. crearActividad(...)  →  act_<uuid>
2. propuesta: { estado: 'aceptada', revision: { porUid, en, actividadId, motivo: null } }
```

| | Dos escrituras, aflojando el `hasAny` | **Una escritura, la actividad primero** |
|---|---|---|
| La regla | hay que aflojarla | **queda como está** |
| Estado intermedio posible | `aceptada` **sin** `actividadId` — una propuesta que dice que se aceptó y no dice en qué | ninguno: o está aceptada con su id, o sigue nueva |
| Si falla el paso 1 | la propuesta ya se movió y la actividad no existe | la actividad queda huérfana, sin propuesta que la señale |
| Si falla el paso 2 | — | la propuesta sigue `nueva` y hay una actividad **en borrador** de más |

**La asimetría de los fallos es lo que decide.** Los dos órdenes pueden fallar a
mitad de camino, pero el residuo no es el mismo: una actividad en borrador de más
la ve el admin en su listado y la borra en dos clics; una propuesta marcada
`aceptada` que no dice en qué actividad terminó es un dato **mentiroso** que nadie
va a notar, y que rompe el único trabajo de la bandeja — saber qué se hizo con
cada pedido.

Y la regla se queda como está, que es el otro lado del mismo argumento: **una
regla que acepta una propuesta a medio revisar es más difícil de arreglar que un
`await` en el orden correcto.** Lo primero se descubre leyendo documentos raros
meses después; lo segundo se descubre la primera vez que se corre.

### Lo que esto obliga

- `src/lib/propuestas.ts` no escribe: **devuelve** el `ActividadForm` prellenado.
  Quien acepta es el panel, y el orden de las dos escrituras vive ahí, en un solo
  lugar, con su test.
- La actividad nace **borrador**, como cualquier copia (D-17): el admin la revisa
  y la publica desde el formulario que ya existe. Aceptar una propuesta no publica
  nada.

---

## D-610 · La marca de autoría se queda como está, y el mail no entra al documento

> **Sigue en pie, y D-650 (B-888) es su confirmación y no su vuelta atrás.** Ahí
> aparece el mail de quien cargó, pero **no en el documento de la actividad**:
> vive en `/usuarios/{uid}`, una vez, fuera de `toPublic` y fuera del historial
> del §12. Los dos costos que fundan esta entrada —un dato personal más del que
> acordarse en cada salida, y el mail copiado dentro de cada versión, imborrable—
> son costos del **campo en `/actividades`**, y son exactamente los que la
> colección aparte evita. El aserto de `tests/autoria.test.ts` que se pone rojo el
> día que alguien guarde el mail en el documento **sigue verde**, que es la forma
> de comprobarlo sin creerle a este párrafo.

Cierra **B-179**, que esperaba exactamente el escenario que llegó: desde el
**2026-09-08** hay **cuatro** cuentas con claim `admin` (eran dos), así que
«La cargó otra cuenta» ya dice «no fuiste vos» y nada más. La propuesta escrita
del ítem era guardar el mail de quien carga en el documento para poder nombrar a
la persona. **No se hace.**

### Por qué, y esto es lo que el ítem tenía dado vuelta

La marca **no se rompió**: se rompió una frase sobre la marca.

| | |
|---|---|
| Lo que B-130 se propuso contestar | *«los eventos que crea el otro admin también me aparecen, ¿no?»* — o sea **¿esto lo cargué yo?** |
| Lo que la marca contesta hoy, con cuatro cuentas | exactamente eso, igual de bien que con dos |
| Lo que caducó | que «no fuiste vos» **implicara** «fue la otra persona» — un efecto de al lado, nunca el requerimiento |

El texto de la marca resultó estar bien escrito de antes: dice «**otra** cuenta»,
indefinido, y un indefinido no envejece con la cantidad de cuentas. Lo que estaba
mal era el comentario que lo justificaba, que sí contaba. Es la misma corrección
—y el mismo tamaño de corrección— que el rótulo de taxonomías, donde «la usaron
**las** dos cuentas» pasó a «la usaron dos cuentas»: **el artículo definido es la
pieza que se pone falsa, no el mecanismo.**

### La pregunta que quedaba abierta no gatilla nada, y eso es lo que destraba el ítem

B-179 mandaba a decidir sobre el umbral de **B-28/B-34**: la confianza, no la
cantidad. Es una pregunta para el dueño y no se puede contestar desde el código
— pero **las dos respuestas apuntan al mismo lado**, así que no bloquea:

- **Si las cuatro cuentas son de confianza**, perder la identificación es puro
  costo y no compra privacidad: son cuentas que ya leen y escriben todo lo de las
  demás, no hay nadie de quien protegerse ahí (el §5.1 gobierna lo que sale al
  público anónimo, que no es esto).
- **Si alguna no lo fuera**, lo que hace falta es **más** trazabilidad, no menos.

Y en las dos ramas la respuesta es la misma, porque **la trazabilidad ya existe y
es mejor que un nombre en la tarjeta**: el historial del §12 guarda `updatedBy`
en **cada** escritura. Un mail en el documento dice quién **creó** la actividad;
el historial dice quién cambió **qué**, que es la pregunta que se hace de verdad
el día que hay que auditar algo. Poner el mail contestaría peor algo que ya está
contestado.

### Lo que costaba, que el propio B-179 ya había anotado

1. **El §5.1.** `toPublic` es lista blanca, así que un campo nuevo queda afuera
   por construcción — pero pasa a ser un dato personal más del que acordarse en
   cada salida que se agregue, y las salidas se agregan seguido.
2. **El §12.** El mail entra en las versiones guardadas, así que borrar una
   cuenta **no** lo borra de ahí.

### Qué queda fijado, y dónde

`tests/autoria.test.ts` afirma las tres mitades de la decisión, para que se
discuta acá y no en un `git blame`: que el veredicto de `autoriaDe` no dependa de
cuántas cuentas haya, que la marca no afirme que la otra cuenta es una sola, y
que la autoría se decida leyendo `createdBy` **y ningún otro campo** del
documento — el aserto que se pone rojo el día que alguien guarde el mail.

Lo que **no** se toca son los «Contexto» de las decisiones viejas que dicen «hay
dos cuentas» (D-26, D-28, D-32, D-73, D-104, D-124): describen el estado del día
en que se decidió, ninguna apoya su conclusión en el número, y son historial —
igual que las entradas de novedades que citan el rótulo viejo. Lo que se corrigió
es lo que se afirma **en presente**: D-57, D-74, el § `aprobada` de
`03-modelo-de-datos.md`, el § analítica de `07-seguridad.md`, las dos menciones
de `04-funcionalidades.md` y los tres comentarios de `src/lib/`.


## D-620 · La lista de segmentos JPEG también es blanca, y por firma — se revierte lo que B-323 dejó escrito

Cierra **B-869**, reportado por el dueño el **2026-09-10** con una foto normal:
el panel se la rechazó diciéndole que su teléfono le guardaba «una segunda copia
adentro» y que la abriera en el editor de fotos. Era falso, y el modo de falla
estaba escrito en el propio código desde B-220.

### El agujero, y por qué era inevitable

`sinMetadatos` (`src/lib/imagenes-archivo.ts`) tiraba, para JPEG, una lista
**negra** de tres marcadores: `APP_A_TIRAR = new Set([0xe1, 0xed, 0xfe])` —
APP1, APP13 y COM. `quedanMetadatos`, que corre después y **corta la subida**,
busca cinco cadenas. **Dos de las cinco no podían estar cubiertas por esa
lista:**

| cadena | dónde viaja en JPEG | ¿la tiraba `APP_A_TIRAR`? |
|---|---|---|
| `Exif\0\0` | APP1 (`0xE1`) | sí |
| `http://ns.adobe.com/xap/` | APP1 (`0xE1`) | sí |
| `Photoshop 3.0` | APP13 (`0xED`) | sí |
| `jumdc2pa` | **APP11** (`0xEB`) | **no** |
| `urn:c2pa:` | **APP11** (`0xEB`) | **no** |

O sea: **el detector rechazaba un bloque que el saneador no sabía sacar.** Una
foto exportada de Google Photos lleva un manifiesto C2PA firmado por Google, así
que no hacía falta nada exótico — es el mismo manifiesto que B-220 encontró
**ya publicado** en la portada de una actividad real, ahí en PNG (D-175 §
auditoría). La única salida que le quedaba a la persona era un cartel que le
echaba la culpa a su teléfono.

Y había un segundo bloque no cubierto, con el modo de falla al revés: el índice
**MPF** viaja en **APP2** (`0xE2`), tampoco se tiraba, y `quedanMetadatos` no
tiene centinela para él. Ese no se rechazaba: **se subía**.

### Lo que decía B-323, por qué ya no aplica, y qué lo reemplaza

B-323 invirtió la lista de PNG a blanca y **dejó escrito que el JPEG se quedaba
como estaba, a propósito**:

> «El JPEG queda como está, y a propósito: ahí `APP_A_TIRAR` es negra por una
> razón escrita —quedarse corto tira un bloque de más, que es una imagen que se
> ve igual— y la lista blanca de APPn sí se queda corta seguido. Lo que cubre
> ese lado es `estructuraConocida`, que ahora rechaza todo APPn que no
> reconozca.»

Los dos argumentos se cayeron, y por motivos distintos:

1. **La red que invocaba está río abajo del punto que falla.**
   `estructuraConocida` vive en `functions/imagenes-optimizar.js`, o sea que
   corre **después de la subida**, sobre el objeto ya en el bucket. Acá la
   subida nunca llega: `quedanMetadatos` la corta antes. Verificado
   ejecutándolo el 2026-09-10 — con un JPEG con APP11, `sinMetadatos` lo deja
   pasar y `quedanMetadatos` da `true`.
2. **La decisión envejeció y nadie volvió a mirar el saneador.** Cuando se
   escribió, `quedanMetadatos` tenía **tres** centinelas y los tres estaban
   cubiertos por la lista negra. **B-220 le agregó los dos de C2PA** —que viven
   en un marcador que la lista no nombra— y ahí la lista negra dejó de ser una
   decisión y pasó a ser una inconsistencia.

**Lo que la reemplaza:** la lista blanca `APPN_JPEG_SEGUROS`
(`functions/jpeg-appn-seguros.js`), **por firma y no por marcador**, con la
regla partida en dos mitades:

- **Lo que el decodificador necesita se conserva sin preguntar** — los quince
  SOF, DHT, DAC, DQT, DNL, DRI, DHP, EXP, SOS, los RSTn y el TEM. Es la tabla
  B.1 de ITU-T T.81, y **está cerrada**: el formato no agrega marcadores desde
  hace treinta años porque una extensión nueva llega como APPn. Eso es lo que
  hace seguro enumerarla, al revés de los chunks PNG, que son registrables por
  diseño. **`0xC8` no está**, aunque caiga en el rango `0xC*`: el spec lo lista
  como `JPG`, «reserved for JPEG extensions», o sea el mismo caso que los
  `JPG0`–`JPG13`.
- **Todo lo demás se tira** salvo que la firma con la que arranca su cuerpo esté
  en la lista: `JFIF\0` (densidad), `ICC_PROFILE\0` (colores) y `Adobe` (sin él
  un JPEG CMYK se ve invertido). Son los tres que **cambian cómo se ve la
  imagen**. «Todo lo demás» incluye los APPn, el COM, los `JPG0`–`JPG13`
  (`0xF0`–`0xFD`, reservados para extensiones: un contenedor sin reglas) y los
  reservados `0x02`–`0xBF`.

**Y las cuatro correcciones que los auditores le hicieron a la primera versión
de esta decisión**, porque las cuatro desmentían lo que la decisión afirmaba —
vale dejarlas escritas porque las cuatro son la misma forma de error: *la regla
decía más de lo que el código chequeaba*:

1. **El corte no podía ser «APPn y COM».** Escrito así dejaba conservados los
   `JPG0`–`JPG13` y los reservados —el recorrido los trata como segmentos con
   largo declarado y los copiaba enteros—, o sea exactamente lo que hacía la
   lista negra. La propiedad que esta decisión vende es «lo que no está
   enumerado se va», y solo es cierta si lo enumerado es lo **estructural**.
2. **El APP0/JFIF también trae thumbnail, y la firma sola lo dejaba pasar.** El
   NUL de `JFIF\0` deja afuera a `JFXX` —el thumbnail de *otro* APP0— pero el
   JFIF base tiene el suyo: `Xthumbnail`/`Ythumbnail` en los bytes 12 y 13 del
   cuerpo, y hasta 255×255×3 ≈ 195 KB de RGB sin comprimir. Es la misma
   imagen-adentro-de-la-imagen de **antes** de cualquier recorte que el proyecto
   ya había decidido no publicar, y **ninguna de las dos capas la sacaba** —
   `estructuraConocida` también daba el segmento por conocido, así que
   `conMetadatos` quedaba en `false` y la rama que no toca los bytes lo
   publicaba. La entrada `0xE0` de la tabla tiene ahora, además de la firma, la
   condición de que esos dos bytes estén en cero.
3. **Reconocer la firma no acota el cuerpo.** Lo que se copia sale del **largo
   declarado**, así que un APP0 con la firma buena, los dos bytes del thumbnail
   en cero y un largo de 500 se conservaba entero: la misma clase, un nivel más
   afuera. Los dos segmentos de forma fija del spec se acotan ahora al byte —
   JFIF **16**, Adobe **14**—; el ICC no se puede acotar así porque es variable
   por diseño, y ése es el residuo de la sección anterior.
4. **`0xC8` no era un SOF.** El primer conjunto estructural lo metió adentro
   «porque cae en el rango `0xC*`», así que se conservaba entero y sin mirarle
   el cuerpo mientras su gemelo `0xF7` se tiraba — en las dos capas a la vez,
   que es exactamente el costo del punto único de decisión que esta misma
   decisión declara más abajo. Lo encontraron los **dos** auditores.

### El residuo del ICC, declarado y no barrido debajo de la alfombra

«Un perfil ICC no lleva ubicación, autor ni fecha» era la frase que este
proyecto venía repitiendo desde B-220, y **es cierta de los perfiles enlatados
y falsa del contenedor**: el header ICC lleva la fecha de creación del perfil
(bytes 24–35) y los tags `cprt`, `desc`, `dmnd` y `dmdd` son texto libre, así
que un perfil **custom** —el que exporta Lightroom o Capture One— puede llevar
el nombre de quien fotografió. Ubicación no lleva.

Se acepta el residuo, y conviene decir por qué y qué queda abierto: los
perfiles que emite un teléfono son enlatados (sRGB, Display P3), la alternativa
es publicar la foto con los colores cambiados, y **acá no hay segunda capa** —
`quedanMetadatos` no tiene ningún centinela que caiga adentro de un ICC, y la
Function hace `.keepIccProfile()`, o sea que si el perfil trae un nombre lo
**re-embebe** después de recomprimir. La palanca barata, si algún día hace
falta, es un tope de bytes de ICC conservados; quedó anotado y no se hizo acá.

### El cuidado que hace que esto no sea un `sed`: APP2 lleva también el ICC

Tirar `0xE2` entero habría sacado el **perfil ICC** junto con el índice MPF, y
eso cambia los colores de una foto de gama amplia: degradar la imagen sin que
nadie lo pida, que es exactamente lo que el docblock de `sinMetadatos` promete
que no pasa («los píxeles salen byte por byte iguales a como entraron»). Por eso
la lista es por firma: en un mismo archivo, el APP2 que arranca con
`ICC_PROFILE\0` se conserva y el que arranca con `MPF\0` se va. Lo mismo del
lado de APP0: `JFIF\0` queda, `JFXX` —el thumbnail del original **antes** de
cualquier recorte— se va, aunque compartan marcador.

### La respuesta al argumento que sí era real

«La lista blanca de APPn sí se queda corta seguido» es cierto, y la respuesta no
es negarlo sino acotar el costo: **un APPn legítimo que no esté en la lista se
tira**, y un APPn es por el propio spec una extensión de aplicación que un
decodificador puede ignorar. El peor caso es perder una extensión que el
navegador no mira. En PNG el mismo error habría costado un `PLTE` o un `IDAT`
—una imagen rota—, y por eso allá la lista tiene que ser completa y acá no: lo
que un JPEG necesita para renderizar **no está en esta lista**, se conserva por
clase. `tests/imagenes-archivo.test.ts` lo fija ejecutándolo, con la mutación
anotada.

### El cartel, que también estaba mal

Decía «algunos celulares le guardan una segunda copia adentro» y mandaba a abrir
el editor de fotos del teléfono. Para el caso que de verdad lo disparaba eso era
**falso**, y le pedía a la persona que arreglara algo que no estaba roto de su
lado. Ahora dice lo único que sabemos —quedó un bloque de datos ocultos que no
supimos sacar, no lo subimos porque puede llevar la ubicación— y pide
reportarlo. Y el caso en el que aparece es el que de verdad no podemos sanear:
un archivo cuyo recorrido de marcadores no cierra, o una marca adentro de un
bloque que sí conservamos. El de C2PA en APP11 ya no llega hasta ahí.

### Una sola tabla, no dos — es la misma pregunta

`estructuraConocida` (la Function) y `sinMetadatos` (el panel) hacen **la misma
pregunta**: «¿este APPn es metadato, o hace falta para ver la imagen?». Hasta
acá la Function tenía su propia tabla (`BLOQUES_CONOCIDOS`) y el panel no tenía
ninguna. Es la clase de **B-88**, y el precedente de cómo resolverlo lo dejó
**B-323**: la tabla sale a `functions/jpeg-appn-seguros.js` —sin `sharp` ni
`firebase-admin`— y el panel la importa por el alias `@jpeg-appn-seguros`
(`astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, y el `awk` de
`scripts/que-deployar.sh`, que es lo que hace que un cambio a la tabla deploye
Hosting **y** Functions). **No hay dos copias.**

Lo que **no** se comparte es la respuesta: ante un APPn desconocido el panel lo
**tira** (es un saneador y el bloque sobra) y la Function **recomprime** (no
puede dar cuenta de esos bytes). Dos respuestas distintas a la misma pregunta es
justamente lo que justifica compartir la pregunta y no la respuesta.

El aserto que ata las dos mitades está en `tests/imagenes-function.test.ts` §
«lo que está escrito dos veces, atado»: **lo que el panel sube, la Function lo
entiende**. Si las tablas se separaran, el panel dejaría un APPn que la Function
no reconoce y cada imagen subida se recomprimiría de más sin que nada se
pusiera rojo.

**Y compartirla tiene un costo que hay que tener escrito**, porque lo señaló el
`auditor-privacidad` y es real: antes de B-869 la copia independiente de la
Function fue lo que **salvó** el caso de C2PA —el panel lo dejaba pasar y la
Function, al no reconocer el APP11, recomprimía—. Con una sola tabla, **una
entrada floja es floja en las dos capas al mismo tiempo**: fue lo que pasó con
la primera versión de la entrada `0xE0`. `APPN_JPEG_SEGUROS` es un punto único
de decisión, así que agregarle una firma se decide con el criterio de una
excepción de barrido y no como una config. La dirección neta sigue siendo la
buena —el panel hoy tira estrictamente más que antes— pero el costo no es cero.

### Lo que queda abierto, dicho acá y no descubierto después

**Los APPn que aparecen después del primer SOS no pasan por la lista, en
ninguno de los dos runtimes.** `sinMetadatos` aplica la regla al prefijo
anterior al SOS y de ahí a `finDelJpeg` copia verbatim; el loop que busca el EOI
real ya camina los segmentos que un JPEG **progresivo** intercala entre scans,
pero los saltea por su largo sin consultar la lista, y `estructuraConocida`
tiene el mismo hueco. Un APPn colocado ahí pasa entero.

Lo que sí lo cubre a medias: `quedanMetadatos` barre el archivo **completo**,
así que un EXIF, un XMP, un `Photoshop 3.0` o un C2PA puestos entre scans se
**rechazan** igual — pero se rechazan, que es el modo de falla que este ítem
vino a eliminar. Lo que pasa las dos capas en silencio es lo que no tiene
centinela: el índice MPF, un JFXX, un APPn de fabricante. No se cierra acá
porque tocar el recorrido de `finDelJpeg` es tocar la guarda que cierra el
segundo agujero de D-131 §3, y un error ahí corta el dato comprimido. Queda
anotado en el BACKLOG.

---

## D-630 · El «usuario» del sitio público es `localStorage` y nada más, y lo guardado nace con `tipo` y versión

> **Reemplazada por D-1299 (2026-12-03).** El dueño decidió que el público tenga
> perfil y cuentas, con lo guardado en Firestore. Lo que sigue queda como estaba
> escrito: es el razonamiento de por qué en septiembre no había cuenta, y la
> forma `{ v, tipo, slug }` que dejó lista es la que el perfil reusa sin
> convertir nada. **Hasta que salga la tajada 1 del
> [PRD 7](prd/07-perfil-de-usuario.md), el sitio sigue funcionando como dice
> esta entrada.**

Cierra la primera mitad de **B-848**, pedido del dueño el **2026-09-09**:
«empezar a tener un usuario en el frente público (por ahora sin login ni nada)».

### La decisión que hace barato a todo lo demás: no hay cuenta

«Sin login» no es una etapa previa a tener cuentas: es lo que permite que esta
funcionalidad **no toque nada**. Sin cuenta no hay nada que guardar del lado
nuestro, así que no hay colección nueva, ni reglas de Firestore, ni retención,
ni un dato de un tercero que administrar — y el sitio sigue **sin guardar un
dato de nadie**, que es la promesa que sostiene B-102 y que afirma
`07-seguridad.md`. Es el mismo patrón que el panel ya usa para los borradores
(D-122) y el banner para el consentimiento.

El precio está dicho en la pantalla y no en letra chica: lo guardado es de **ese
navegador**, no viaja al teléfono, y se va si se borran los datos del sitio.

### Lo guardado lleva `tipo` y `v` desde el día uno, con una sola entidad

`{ v: 1, tipo, slug, guardadoEn }`. Hoy `tipo` solo puede valer `'actividad'` y
`v` solo puede valer `1`, así que **los dos campos parecen gratuitos y
sobrantes**. El argumento por el que están:

> Son datos que **no podemos ver ni migrar**. El día que la forma cambie, lo
> guardado no se convierte solo: o se pierde, o hay que leerlo con un default
> para siempre.

Las dos mitades, y no son la misma:

| Campo | Qué pasa si no está |
|---|---|
| `v` | un formato nuevo tiene que **adivinar** si lo que leyó es viejo o corrupto, y las dos respuestas son destructivas |
| `tipo` | el dueño ya contestó que el favorito es genérico —«puede ser un evento, una librería, una suscripción…»—, así que el día que existan las cuatro entidades de `docs/prd/` hay que adivinar de qué era cada slug guardado, sin nadie a quien preguntarle |

La llave es **`tipo` + `slug`**, y funciona porque el slug es **inmutable
después de publicar** (trampa 10): un favorito sobrevive a que le editen el
título, la sede o la fecha. Es la misma clase de decisión que B-843 — una línea
hoy, un rediseño después.

**Una búsqueda guardada no lleva `tipo`, y eso también es una decisión.** De qué
listado es ya está en el path que se guarda (`/` hoy, `/librerias` el día que
exista); un slug suelto no dice de qué era, una ruta sí. `v` sí lleva, por el
motivo de arriba.

### Guardar un filtro es guardar una URL con un nombre

Los filtros del listado **ya viajan en la query string** (`aQuery` / `desdeQuery`,
§6.2 de `12-sitio-publico.md`), así que no hay nada que serializar. Y se lee de
`window.location` al guardar, no se vuelve a derivar de los filtros: dos
derivaciones del mismo formato —la de la barra de direcciones y la de lo
guardado— es la clase de B-88, y se separarían el día que una de las dos cambie.

### Lo que se lee de `localStorage` se valida como si viniera de afuera

Es la parte que ninguna de las ocho marcas anteriores necesitaba: **el `url` de
una búsqueda guardada y el `slug` de un favorito terminan en un `href`**. Lo
escribe nuestro código y lo puede editar cualquiera con la consola abierta, así
que `esRutaGuardable` exige una ruta interna —nada de `javascript:`, nada de
`//otro.sitio` protocolo-relativo, nada de barra invertida— y `esSlugGuardable`
el alfabeto que produce `slugify`. Lo que no pasa se descarta en silencio; nunca
rompe la página.

### El tope está en las búsquedas y no en los favoritos

Veinte búsquedas guardadas, y **rechaza** en vez de descartar la más vieja. Los
favoritos no tienen tope. La asimetría:

- una búsqueda guardada es una fila de una lista que se mira entera para elegir:
  pasadas veinte deja de servir para lo que existe;
- un favorito es una colección — que alguien tenga ochenta es que el sitio le
  sirve, y **descartar uno en silencio para hacer lugar sería perder un dato que
  no tenemos cómo devolverle**.

Es también lo que reemplaza al plazo de 30 días del borrador (D-122): acá no hay
documento de respaldo en Firestore del cual recuperar nada.

### La vencida sigue siendo favorita, y no se grisea

Decisión del dueño: «la actividad vencida sigue siendo favorita», con la idea de
«una diferenciación por color (tipo más griseada o algo). Hay que probar cómo
queda». **Se probó contra el repo y no entra**: el sistema visual del sitio
prohíbe las opacidades («tintas con nombre, no opacidades», D-146, B-235) y
`tests/sistema-visual.test.ts` las frena. No es una regla nueva para este caso —
el §4.5 de `12-sitio-publico.md` pedía las tarjetas de `/pasadas` «atenuadas» y
se resolvió con **tinta**, no con opacidad (**D-167**).

Y no hace falta agregar nada: la fila ya distingue una pasada con el bloque de
fecha en `super` en vez del terracota de lo que se puede hacer, **y con la
palabra** «Pasó» — que es lo que pide la regla de que el color nunca sea la
única señal.

### La página no se indexa, y la regla general que deja escrita

`/mis-favoritos` va con `noindex` y **fuera del sitemap**. Para Googlebot —que
llega sin nada guardado— está siempre vacía, y una página vacía indexada es peor
que ninguna. **Sin `Disallow`**, porque un `Disallow` impide leer el `noindex`
(el docblock de `textoDeRobots` ya lo tenía escrito para `/admin`).

> **Regla general, y vale para lo que venga:** cualquier página cuyo contenido
> dependa del navegador de quien la abre queda fuera del sitemap y lleva
> `noindex`.

### Y el botón de la ficha no es React

El corazón va en la página de detalle, que es **la más visitada y la que no
lleva framework**. B-239 ya descartó el runtime de React ahí, y el visor de la
galería (D-430) sigue siendo la única excepción, con su costo medido. El botón
es un `<script>` liso —la misma forma del aviso de cookies— y nace
`hidden`: si el JavaScript no corre, no aparece un control que no hace nada. La
sección propia **sí** es una island (`client:only="react"`), y ahí el argumento
de B-239 no aplica: esa página no tiene contenido que el build pueda imprimir.

**Y el costo está medido, no estimado** (build contra el emulador, 2026-09-10):

| Qué | Dónde | Peso |
|---|---|---|
| el botón de la ficha | `/actividad/{slug}`, la página más visitada | **447 B** sin comprimir, **360 B** gzip |
| «Guardar esta búsqueda» | el chunk del listado de la home, que ya existía | **+1.928 B** sin comprimir, **+678 B** gzip |
| el runtime de React + la island | **solo** `/mis-favoritos` | 184,0 KB / **57,3 KB** gzip, más 3,7 KB / 1,6 KB de la island |

O sea que la diferencia entre las dos formas, en la página que importa, es de
**dos órdenes de magnitud y medio**.

---

> ⚠️ **El punto 4 de esta decisión describe un estado que cambió — ver B-1231.**
> `LISTA_DE_CORREO` tiene hoy los cuatro valores de la audience y la sección de
> `/suscribirse` **se dibuja**; cuando esto se escribió era `null` y no se
> dibujaba. Y el título quedó angosto de un lado: **el alta** no es una salida
> nueva y eso sigue en pie, pero **el correo que se manda sí lo es** desde
> B-1230 — es la salida 29, con títulos, horarios y sedes de actividades de
> verdad. Todo el resto de D-640 —el `<form>` sin script de tercero, la cadencia
> con su excepción, el remitente— sigue vigente. El bloque de abajo queda como
> estaba escrito.

## D-640 · El correo del sitio es un `<form>` a Mailchimp, no una salida nueva, y su promesa dice la excepción

**B-847, 2026-09-10.** El dueño pidió «un formulario para un newsletter, la idea
es usar mailchimp… meterlo dentro de suscribirse», y contestó las tres preguntas
que el ítem dejó abiertas: la forma es el `<form>` HTML, lo manda el proyecto al
menos una vez por semana con eventos curados «para todos los gustos y
modalidades», y el remitente es `agendaleh@gmail.com`. Esta entrada registra lo
que **no** contestó y hubo que decidir al construirlo.

### Lo que ya estaba decidido, y por qué la primera forma gana

Las tres formas no eran equivalentes y una sola no toca ninguna capa construida:

| Forma | Qué rompe |
|---|---|
| **`<form>` HTML que postea a `list-manage.com`** | nada. No carga ningún script de tercero, así que **D-254 sigue verde** |
| El embebido con JavaScript | `mc-validate.js` desde `chimpstatic.com` **en el load**, antes de cualquier consentimiento y también para quien apretó «Rechazar» → D-254 en rojo, con razón |
| Una Function que llame a la API | nada, y es la única que deja validar de nuestro lado — pero es **un endpoint de escritura anónimo**, o sea la conversación de App Check de B-836a otra vez |

El precio aceptado del `<form>` es que **el «gracias» lo da Mailchimp**. Se
mitiga con `target="_blank"` —quien se anota no pierde la página— y con el aviso
para lector de pantalla adentro del botón, que es el mismo patrón que el camino
de la aplicación Calendario en esta misma página.

### Lo que se decidió acá

**1 · No es una salida pública nueva.** Es la decisión menos obvia del ítem. Un
tercero, un dato personal y una promesa nueva empujan a numerarla; el criterio
de **D-320** dice que no. Las tres tablas atadas contestan «¿este campo del
modelo llega a esta salida?», y este formulario **no recibe ni un campo del
modelo**: es un `<input type="email">`. Una fila propia agregaría, por cada
campo nuevo, una celda cuya respuesta es siempre «no sale» — el costo exacto que
D-320 decidió no pagar cuando el tríptico de la home entró como séptimo
productor de la salida 1 en lugar de abrir una fila. Lo que sí hacía falta es la
otra mitad de lo que las tablas deciden —**qué archivos mira el
`auditor-privacidad`**— y eso se resolvió nombrando los dos archivos nuevos en
la fila **13** y agregando el módulo al `description` del agente, que es lo que
lo despierta (B-124, D-350). La cuenta sigue en diecinueve.

El día que esto sea la tercera forma —una Function— cambia el análisis: ahí el
dato pasa por infraestructura nuestra y corresponde rehacer la cuenta.

**2 · La cadencia dice el ritmo y nombra la excepción, en vez de prometer un
piso.** «Al menos una vez por semana» es lo que se pidió y es lo que **no** se
escribió, porque un piso se incumple con una sola semana floja y esto vive en
HTML indexado que `tests/promesas-sobre-datos.test.ts` barre. La página dice que
sale semanal **y** que la semana que no haya nada que valga la pena no sale. No
es aflojar la promesa: es la salida que este repo ya usó dos veces —«casi nunca
trae el link de la reunión» en esta misma página, porque «una advertencia que
promete "nunca" miente el día que pasa», y la corrección de `/ayuda` sobre la
publicidad (B-785)—. Las dos mitades son verdad hoy y lo siguen siendo la semana
que viene, que es lo único que se le puede pedir a un texto publicado.

**3 · El doble opt-in se adopta como default, y es un supuesto declarado.** El
dueño no lo dijo; es lo que hace que la casilla sea de quien la escribió. **No
es código**: es una casilla de la configuración de la audience en Mailchimp. Lo
que sí es código es que la página lo **prometa** —«hasta que no lo confirmes no
quedás anotado»— y eso está exigido por test. Que la lista esté configurada así
no lo puede sostener ningún test de este repo: es la misma clase que los ajustes
de «Enhanced Measurement» que B-480 apagó a mano en la consola de GA4, y por eso
está escrito en tres lugares —el módulo, el §5 de `07-seguridad.md` y el
checklist de `08-operacion.md`— en vez de confiado a la memoria.

**4 · La lista no existe todavía, y por eso la sección sale apagada.**
`LISTA_DE_CORREO` es `null` y con `null` no se dibuja nada. Es el orden de
**B-780** con el perfil de Cafecito, y acá el costo de saltearlo es peor: con
`u`/`id` inventados el formulario **no se rompe, postea igual**, contra un
endpoint que o no existe —y quien se anotó ve un error de Mailchimp con nuestra
promesa recién leída— o **existe y es de otra cuenta**, y ahí la dirección de una
persona termina en la lista de un desconocido. Eso no se deshace y ningún test lo
puede ver: que la lista sea la nuestra no se sabe sin salir a la red.

**5 · Y lo que el sitio dice del correo se deriva de esa misma constante.** Es la
mitad que casi se pierde. La primera versión de este cambio corrigió la frase
falsa de `/apoyar` («no hay newsletter») escribiendo lo contrario —«hay un correo
semanal»— y le sumó a `/ayuda` un párrafo que lo cuenta. Con la lista en `null`
**eso también es falso**: no hay correo al que anotarse. Arreglar una promesa
falsa con otra promesa falsa es B-781 al revés, y ningún barrido de fórmulas lo
agarra, porque una afirmación no es una negación.

Así que `/ayuda` y `/apoyar` **preguntan `hayBoletin()`** y el texto del correo
existe solo del lado verdadero. Es el patrón de `elSitioVendeEspacio()` en
`tests/promesas-sobre-datos.test.ts`: la premisa se lee del código que la hace
cierta, no se afirma a mano. El día que la lista exista, las tres páginas
empiezan a contarlo solas y nadie tiene que acordarse de venir a escribirlo — que
es la otra mitad del mismo error, la que hoy nadie vería.

### Lo que este cambio volvió falso, y dónde se corrigió

Tres afirmaciones vivas dejaron de ser ciertas el día que existió el correo, y
las tres estaban escritas antes de que nadie pensara en un newsletter:

| Dónde | Decía | Qué se hizo |
|---|---|---|
| `/apoyar`, «Quién hace esto» | «acá no hay cuenta, **no hay newsletter**» | lo dice al revés: hay correo, anotarse es opcional y la lista la maneja Mailchimp |
| `/apoyar`, «Qué cuesta plata» → «Nada más» | «no hay… **ni una herramienta de mails**» | pasa a «Casi nada más»: la herramienta existe, hoy entra en su plan gratis, y si la lista crece va a figurar en la lista de costos |
| El pie (`PieDePagina.astro`) | «un sitio que no guarda un solo dato personal de un tercero (B-102) no tiene de qué hacer una política» | el argumento ya lo había abierto **B-830** (`propuestas[].contacto`) y esto lo mueve otra vez. La decisión no cambia —no hay `/privacidad`— pero el motivo sí: **lo que se hace con un dato se dice donde se lo pide** |

La cuarta no es falsa y hay que leerla con cuidado: «este sitio no guarda un dato
de nadie» **sigue siendo cierto**, porque el navegador postea directo a Mailchimp
y el sitio no ve la dirección en ningún momento. Lo que dejó de ser cierto es la
frase de al lado: que el sitio público no le mande **ningún** dato de una persona
a un tercero.

---

## D-650 · El segundo rol vive en las reglas, y el mail vive en `/usuarios`

**Decisión (B-888):** se agrega un custom claim `publicador` —una cuenta que
gestiona **solo las actividades que ella creó**, y las publica sin revisión— y
una colección `/usuarios/{uid}` con `{ email, actualizadoEn }`, que cada cuenta
escribe sola al entrar, con el mail de su propio ID token.

**Lo entregado es la frontera, no el panel**: reglas, colección, script del claim
y sus tests. `src/lib/usuarios.ts` existe y todavía **no tiene consumidor**, así
que la colección está vacía y el panel no muestra ningún mail hasta la tajada 2.

**Motivo:** cruza el umbral que **B-28** dejó escrito hace dos meses —«el umbral
que importa es el de la **confianza, no la cantidad**: vuelve cuando entre una
tercera cuenta que no sea de confianza»—. Hasta hoy todas las cuentas del panel
eran de confianza y un rol acotado era maquinaria de permisos para un problema
que no existía.

### Por qué la tajada es la frontera y no el panel

El pedido se puede leer como «que el panel le esconda las opciones», y esa
lectura es la que no sirve: **que un botón no esté no impide nada** a quien abra
la consola de Firebase con su propia sesión. Es el mismo modo de falla que
**D-128** cerró —una puerta que ninguna proyección atraviesa—, y por eso las
reglas, la colección, el script del claim y sus tests entran juntos, y el panel
queda para una tajada aparte.

### Las tres decisiones finas

| Qué | Decisión | Por qué |
|---|---|---|
| Dónde vive el mail | Colección propia, **no** un campo de la actividad | **No contradice D-610, la usa**: los dos costos que fundaron aquella decisión —un dato personal más del que acordarse en cada salida (§5.1) y el mail copiado dentro de cada versión del §12, imborrable— son costos del **campo en `/actividades`**, no del dato. Acá vive una vez, fuera de `toPublic` y fuera del historial |
| Quién lo escribe | La propia cuenta, con una **regla** que lo verifica. Sin Function | `request.auth.token.email` es un claim del ID token y no un dato que mande el cliente. Se verificó contra el emulador que **ni un developer claim llamado `email` en un custom token lo pisa**: el token emitido sigue trayendo el del registro. Forjarlo pide la service account, y quien la tiene no necesita la colección. Una Function no agregaría nada y sí quitaría: la autorización real son las reglas, y un `onCall` tendría que revalidar a mano lo mismo. **Y es lo que hace que el mail no envejezca**: se refresca en cada login en vez de quedar cableado, que es el defecto que D-610 le señalaba al mapa uid→nombre a mano |
| Qué pasa con los dos claims a la vez | `esAdmin()` exige además **no** ser publicador | Cada regla se lee `esAdmin() \|\| (esPublicador() && …)` y `\|\|` cortocircuita: sin eso, una cuenta con los dos claims pasaría como admin y **el rol nuevo no se ejercería nunca**. El estado solo sale de un error del operador —`setCustomUserClaims` reemplaza el objeto entero, así que el script no puede crearlo— y la dirección en la que conviene fallar es la restrictiva |

**Costo, y hay que saberlo:** la lectura de `/actividades` vuelve a estar
condicionada por `resource.data`, que es el mecanismo de la **trampa 7**. Para un
publicador, `read` incluye `list` y una query sin `where('createdBy','==',uid)` se
rechaza **entera**. Eso obliga al listado del panel a pedir explícitamente lo
propio (con el índice compuesto `createdBy ASC, updatedAt DESC`, ya agregado) y
deja `slugDisponible()` sin funcionar con ese rol, porque el slug único es un
invariante de todo el catálogo y no se puede verificar mirando solo lo propio. Es
lo primero que la tajada 2 tiene que resolver.

**Alternativa descartada:** que el script del claim escriba también `/usuarios`
con el Admin SDK (`write: if false`, como `/sistema`). Da un solo escritor, pero
vuelve el mail un mapa mantenido a mano que envejece sin que nada falle — que es
exactamente lo que D-610 rechazó. El registro se refresca en cada login, o no
sirve.

---

## D-660 · La unicidad del slug vive en `/slugs`, y la subida acotada en `resource == null`

**Decisión (B-888, tajada 2):** las dos roturas de la tajada 1 que no tenían
arreglo obvio se resuelven así:

- **el slug único** lo contesta una colección índice `/slugs/{slug}`, cuya reserva
  viaja en el **mismo `writeBatch`** que la actividad;
- **la subida de imágenes** se le abre al publicador con `resource == null` — la
  guarda de «no pisar lo de otro»— sin cambiar la forma del prefijo.

### Por qué el slug no se pudo resolver dentro de la regla

`slugDisponible()` barría toda la colección. Con la regla de B-888 esa query se
le rechaza **entera** a un publicador (trampa 7: una regla no filtra, corta) y no
se arregla con un `where`, porque el slug único es un invariante de **todo** el
catálogo. B-888 dejó escritas dos salidas: una colección índice o una Function.

**Se eligió la colección, y la Function se descartó por tres cosas:**

| | Por qué pesa |
|---|---|
| Ninguna acción del panel bloquea hoy sobre una Function | Las cinco que existen son asíncronas y best-effort (historial, sync, optimización, rebuild, issues): si una se cae, el panel sigue guardando. Un `onCall` en el camino sincrónico del guardado —la acción más usada— sería el primer lugar donde un cold start deja a alguien sin poder guardar |
| El CI no la podría probar | `push-main.yml` levanta `--only auth,firestore,storage`. Un `onCall` en el guardado de **todos** los roles sería el único paso del guardado que nada ejercita. La colección, en cambio, la prueban los emuladores que ya corren, con `cargarReglas()` y con mutaciones |
| Y la dirección en la que falla | Un `onCall` es check-then-write, igual que el barrido de hoy: dos guardados simultáneos con el mismo slug pasan **los dos**. Con la reserva adentro del batch, la unicidad la decide el servidor (`allow update: if false`) |

O sea que esto no reemplaza el chequeo: **lo convierte en un invariante**. Es lo
único de la tajada que deja el catálogo mejor que antes de que existiera el rol.

**Lo que cuesta, dicho al derecho.** El índice es una segunda derivación del slug
y esa clase de cosa se desincroniza (B-88). Lo sostienen dos cosas: se escribe en
los **mismos cuatro lugares** que escriben el slug —crear, editar cuando cambió,
borrar y restaurar del historial—, centralizados en `src/lib/slugs.ts`; y **todas
sus formas de fallar fallan cerradas**: una reserva huérfana hace que un nombre no
se pueda usar (visible, y lo libera `scripts/sembrar-slugs.mjs --reparar`), nunca
que dos actividades compartan una URL, que es el daño de la trampa 10.

> ⚠️ **Y los cuatro tienen que decidir contra el documento, no contra el snapshot
> de la pantalla.** Los tres bugs que los auditores encontraron en esta tajada son
> el mismo, con tres caras: `actualizarActividad` no reservaba cuando el documento
> **no tenía** slug; `restaurarCampo` comparaba y borraba contra `actual.slug` —el
> montaje— en vez de `fresco.slug`; y `borrarActividad` soltaba el slug que le
> pasaba el listado, que con la fila sin refrescar es el **viejo**, dejando el
> actual reservado sobre un id borrado. Los tres son alcanzables con dos pestañas,
> ninguno tiraba un error, y los tres tienen ahora su caso con mutación probada.
> El de `restaurarCampo` además hizo crecer un chequeo de clase que ya existía y
> no lo veía: buscaba llamadas a guardas y esto era una lectura cruda de un campo
> (`tests/historial-restaurar.test.ts`).

**Los dos límites que el índice acepta**, escritos porque el bloque de la regla
argumentaba largo lo que cierra y nada de lo que deja pasar: un `get` entrega la
reserva entera —`porUid` incluido— porque una regla no proyecta y acotarlo
rompería la unicidad; y un publicador puede reservar un nombre sin cargar ninguna
actividad, porque verificar que el `actividadId` exista pediría un `get()` a
`/actividades` facturado en cada evaluación. Los dos fallan cerrados y el segundo
lo barre `--reparar`.

**Y la siembra es un paso del despliegue, no una prolijidad.** Las actividades que
ya existen no tienen reserva, así que sin correr el script sus slugs se leerían
como libres. Por eso el script deja el centinela `/slugs/_indice` y el panel **se
niega a guardar** si no está, en vez de creer que todo está libre. El `_` lo hace
inalcanzable como slug: `slugify` solo produce `[a-z0-9-]`, que es lo que exige el
`matches` de la regla.

### Por qué Storage no se agrupó por uid

`storage.rules` no conocía el rol, así que un publicador no podía subir la imagen
de su actividad. La tajada 1 dejó escritas dos salidas, y **la de agrupar por uid
(`imagenes/{uid}/{archivo}`) se descartó**: la URL de descarga lleva el path
adentro (B-206 #1), así que mover un objeto le cambia la URL — y esas URLs están
escritas en documentos publicados, en el `events.json`, en `og:image` y en el
`srcset` del sitio, o sea que migrar objetos sería reescribir documentos. Arrastra
además `rutaDeImagen`, `rutaDeMiniatura`/`urlDeMiniatura`, el trigger de
optimización y `limpiarImagenesHuerfanas`; y obliga a un comodín de ruta completa
en el `match`, que es —está anotado desde antes, en el docblock de `miniaturas/` y
en su test— el día en que la trampa 13 se reabre sin que nada avise.

**Lo que sí se hizo: `create` para los dos roles, y `resource == null` para el
acotado.** El uuid del flyer de una actividad publicada **es conocible** (viaja
adentro de la URL de descarga, que es pública), así que sin esa guarda abrir la
subida sería dejar reemplazar el flyer de cualquiera.

> ⚠️ **La guarda NO es separar `allow create` de `allow update`, y eso se probó.**
> Es lo que uno escribe primero. Contra el emulador, con `create: if true` y
> `update: if false`, **la segunda subida sobre el mismo objeto pasa**: el
> overwrite entra por `create`. La documentación dice que en producción no, pero
> eso es un supuesto sobre la plataforma que no podemos verificar — y este
> proyecto ya se quemó con uno (el `size() > 0` de `usuarioValido()`, que el
> `auditor-privacidad` marcó y resultó falso). `resource == null` **sí** se
> comporta igual en el emulador, probado en las dos direcciones, y lo fija
> `tests/storage-reglas.integracion.test.ts`.

`delete` y `list` se quedan en `esAdmin()`, y el primero no cuesta nada: el panel
no borra de Storage desde ningún lado —no hay un solo `deleteObject` en `src/`— y
los huérfanos los barre `limpiarImagenesHuerfanas` con el Admin SDK.

### Las dos decisiones chicas que quedan escritas

| Qué | Decisión | Por qué |
|---|---|---|
| Cómo decide el panel qué esconder | Una tabla pura, `PERMISOS` en `src/lib/rolDelPanel.ts` | Es la forma de `anchoDelPanel.ts`: la pantalla que se agregue mañana **arranca cerrada** y quien la escriba la habilita en una línea, en vez de heredar un `rol === 'admin' &&` suelto que nadie sabe si está puesto en las diez puertas o en nueve. `tests/rol-del-panel.test.ts` deriva la lista del tipo `Vista` de `AdminApp`, así que una vista nueva sin decidir pone el chequeo en rojo |
| Cómo sabe un desplegable si ofrecer «Otro…» | Un **store de módulo** (`rolActivo.ts`), no una prop | El camino por props son seis saltos para un booleano, y **se puede olvidar**: el campo de taxonomía que alguien agregue mañana nacería ofreciendo crear una etiqueta a quien no puede, con el alta fallando en silencio. Pasando por `campos-del-panel.tsx` —el único lugar por el que pasan las cinco taxonomías del panel— el campo nuevo hereda la regla sin que nadie se acuerde. **No es autorización**: el portón real está en `formulario/guardar.ts`, con el rol por parámetro, y el default del store es permisivo |

---

## D-670 · La ficha de una suscripción es un `Product` con una `Offer` **sin precio**

**Sale de B-832**, la tajada 3. El § 5 del PRD 3 ya había elegido `Product`, y esta
entrada existe porque la tajada tuvo que contestar la pregunta que ese PRD no
hace: **por qué no el tipo que usa la ficha de al lado**, que es la que se acababa
de construir y de la que esta sección está calcada.

### Por qué no `BookStore` ni ningún `LocalBusiness`

Porque **no hay lugar**. `BookStore` es un subtipo de `LocalBusiness` y
`LocalBusiness` exige `address`: es un negocio con puerta, y de ahí salen el panel
local y el mapa. Una suscripción literaria no tiene dirección, así que copiar el
marcado de la ficha de una librería deja una de dos cosas:

- **inventar una dirección** —la de quien la ofrece, por ejemplo—, que es afirmar
  que hay un local donde se puede ir a buscar la caja;
- o **emitir un `BookStore` sin `address`**, que es declarar un lugar que no
  existe y ensuciar el dato que Google geocodifica.

Y hay un daño extra que es propio de este directorio: cuando la suscripción la
ofrece **una librería que ya tiene su ficha en la Guía**, un segundo `BookStore`
con el mismo nombre compite con el real.

### Por qué no `Service`

Se evaluó, y describe bien **la mitad** del catálogo: el club que da acceso a
encuentros y no manda nada. No describe la otra —una caja que envía tres libros
por trimestre es un producto que llega a tu casa—, y elegir por ficha
(`envio.manda ? Product : Service`) daría **dos marcados para la misma sección**:
dos formas que mantener, y el error de la rama que se use menos no se ve nunca.
`Product` cubre las dos y es el tipo que lleva `offers` de forma natural, que es
lo que esta ficha realmente publica: una oferta a la que se accede por un link.

### Y el precio queda afuera del `Offer`, que es la parte deliberada

Es el criterio de aceptación 5 del PRD y la continuación de **DEC-12**: Google
**muestra** el precio del `Offer` en el resultado de búsqueda, o sea que un número
de tres meses se publicaría equivocado en el lugar de más visibilidad del sitio y
con la credibilidad de un dato estructurado. En la página va, con su fecha al
lado, donde la persona lo lee en contexto.

**El costo está asumido y escrito:** la ficha no es elegible para el resultado
enriquecido de precio. El beneficio es no afirmar un número que nadie mantiene, que
es exactamente la clase de decisión de B-780 —`/apoyar` publicaba un usuario de
cobro que nadie había registrado— y la del texto de `/anunciar` (B-773).

Lo sostienen dos chequeos, y el primero está escrito para que se lea cuando falle:
`tests/suscripcion-publica.test.ts` prohíbe `price`, `priceCurrency`,
`priceSpecification`, `lowPrice` y `highPrice` en el marcado **con el motivo al
lado**, y el paso 8j de `scripts/build-contra-emulador.mjs` lo verifica sobre el
`dist/` construido.

### La decisión chica que queda al lado

| Qué | Decisión | Por qué |
|---|---|---|
| `compromisoMinimo` | **texto libre**, no un séptimo vocabulario | El § 3 del PRD lo dibuja como slug (`'sin-compromiso'`, `'3-meses'`), y el § 2.4 del inventario avisa en la dirección contraria: «once vocabularios nuevos de golpe es mucho; vale preguntarse cuáles se pueden empezar como texto libre». El criterio que decide es el del § 4.2 del propio PRD: **lo que necesita slug es un eje de filtro**, y éste no lo es —los cuatro filtros del § 5 son otros—. Lo único que hace es leerse en la ficha, y para eso «Sin compromiso» tal como se escribió es mejor que un desplegable que hay que mantener. Entra a `searchText`, como `tematica` |

---

## D-680 · La dirección de un lugar sale por un flag, y la ficha es un `Place`

**B-833, tajada 4.** § 6 y § 7 del [PRD 4](prd/04-lugares-para-eventos.md).

`/guia/lugares` es **el único directorio del proyecto que puede publicar la
dirección de la casa de una persona**, y esta entrada es lo que se decidió al
respecto: cómo se decide si sale, y cómo se declara el lugar para una máquina.

### La dirección sale por un flag, y el flag lo decide el tipo

«Casa», «PH con patio» y «mi living» son lugares reales de este circuito —los
talleres de escritura pasan en casas— y la diferencia con un café es total: la
dirección de un local comercial es pública por definición; la de una casa es el
dato con el que se llega a la puerta de alguien. Con dos agravantes propios: **lo
carga cualquiera sin login** —nada garantiza que quien cargó la casa sea quien
vive ahí— y **`geo` la pone en un mapa**.

La forma es la de `online.url` con `urlPublica` (D-15) y **no** la de `envio` con
`manda` (B-832), y la diferencia es para qué sirve el dato: **la dirección se
guarda igual aunque no se publique**, porque el admin la necesita para poder
contestar «¿dónde queda?»; una temática de algo que ya no manda libros no le sirve
a nadie y por eso aquélla se vacía.

Cuatro capas, y ninguna sola alcanza:

| Capa | Qué hace | Dónde |
|---|---|---|
| **El default lo decide el tipo** | `casa` arranca con la casilla apagada, y el formulario la apaga sola al elegirlo. «Un default que hay que apagar a mano es el que se olvida» (§ 6) | `TIPOS_SIN_DIRECCION_PUBLICA` (`src/types/lugar.ts`), `LugarFormulario.tsx` |
| **El formulario público no puede prenderlo** | criterio 3 del PRD, y la cláusula mira **solo el origen**: del camino público la dirección nunca nace publicada, sea cual sea el tipo. Un admin sí puede — puede haber pedido permiso, y es la única forma legítima. **La primera versión miraba el tipo** (`d.tipo != 'casa' || …`) y el `auditor-privacidad` mostró que era una **lista negra de un elemento sobre un vocabulario abierto**: `/opciones/tipo-lugar` acepta «Otro», así que `ph`, `mi-living` o `casa-de-familia` la pasaban con el flag prendido | `firestore.rules` (`lugarDeGuiaValido()`) |
| **La proyección lo mira, en UNA función** | `dondeQueSale` decide por la dirección **y** por la `geo` juntas: `geo` sin `direccion` sigue poniendo la casa en un mapa. Falla **cerrada** (`!== true`), así que el flag ausente quiere decir «no publicar» | `src/lib/lugarPublico.ts` |
| **La proyección DERIVA el `searchText`** | ese campo **se publica** —viaja en `/lugares.json`— y en el documento lo escribe el cliente. Que no lleve la dirección lo sostenía `formALugar`, que **no es la defensa**: se saltea con un `curl`, y el índice se deriva al escribir, así que apagar la casilla después no lo saca. Lo encontró el `auditor-privacidad`, y la respuesta es de forma: la proyección lo **vuelve a armar** con los valores que publica, así que la dirección queda afuera por construcción. Una sola derivación, dos llamadores (`formALugar` la importa) | `searchTextDeLugar` (`src/lib/lugarPublico.ts`) |

**La proyección mira el flag y no el tipo**, y es deliberado: si mirara el tipo,
apagar el flag no alcanzaría para bajar una dirección a pedido —que es el caso
urgente y el que tiene que ser de un click— y cualquier tipo nuevo tipeado con
«Otro» se llevaría el default permisivo, porque el vocabulario es abierto.

**Y el schema no bloquea al admin**, que fue el segundo hallazgo del
`auditor-privacidad`: la primera versión emitía un error de validación cuando un
domicilio particular llegaba con la casilla prendida, y eso **cerraba el único
camino legítimo** —el permiso de quien vive ahí— mientras cuatro docblocks, la
ayuda del panel y un caso de integración decían lo contrario. Fallaba cerrada, o
sea que no filtraba nada; lo caro era el próximo cambio, cuando el arreglo obvio
fuera aflojar la capa que no correspondía. El aviso quedó donde hay alguien
mirando —un cartel en el formulario, al lado de la casilla— y no frena.

Es la **cuarta instancia** de la clase «flag booleano + dato que el flag esconde»,
y la que hizo que la clase dejara de estar cubierta solo por instancia: el
registro es `src/lib/paresFlagDato.ts` y el chequeo vive en
`tests/clases-de-bug.test.ts` (**B-911**). De ese registro sale además **qué
campos vigila** `flagsDePublicacionRestaurables` (B-819), en vez de una lista de
dos nombres escrita a mano.

> **Lo que el registro deja escrito y hoy no se puede hacer.** B-819 tiene dos
> mitades: la proyección y **la restauración desde el historial**. La segunda no
> aplica a `/lugares` porque esa colección **no tiene subcolección `/versiones`**
> —ninguno de los tres directorios la tiene, y `firestore.rules` lo dice en cada
> bloque—: no hay versión vieja que restaurar, así que no hay flag que se pueda
> volver a prender por ahí. No es que la guarda esté floja: la puerta no existe.
> Está declarado (`conHistorial: false`) y el chequeo de la clase lo cruza contra
> las reglas, así que el día que un directorio gane historial pide la guarda en el
> mismo cambio.

### El JSON-LD es un `Place`, y no las otras dos opciones

Es la misma pregunta que [D-670](#d-670--la-ficha-de-una-suscripción-es-un-product-con-una-offer-sin-precio)
contestó para una suscripción, con la respuesta del otro lado.

**Por qué no `LocalBusiness`/`BookStore`:** ese tipo **exige `address`** —es un
negocio con puerta, y Google lo usa para el panel local y el mapa—. Acá la mitad
del directorio sí tiene puerta, pero **la otra mitad es una casa cuya dirección
decidimos no publicar**, y un `LocalBusiness` sin `address` es un local que no
existe. Además declararía como comercio a un lugar que presta el salón sin cobrar,
que es la mitad de este directorio.

**Por qué no `EventVenue`:** es subtipo de `Place`, suena más preciso y por eso
mismo **afirma de más**: dice que el lugar *es* un salón de eventos. Un café que
presta la mesa del fondo los martes no lo es, y el § 9 del PRD nombra ese
deslizamiento como el contra de la sección entera —«puede convertirse en una
inmobiliaria de salones, que no es lo que el proyecto es»—. El marcado es donde esa
afirmación queda escrita para una máquina, así que se elige el tipo que dice lo que
sabemos: es un **lugar**. `EventVenue` además no tiene propiedades propias ni
resultado enriquecido que ganar.

Lo que sí lleva: `maximumAttendeeCapacity`, `amenityFeature` como
`LocationFeatureSpecification`, y **`address` y `geo` solo si la dirección salió**
—criterio 5 del PRD: «`direccion` ausente de la ficha implica ausente del
JSON-LD»—. La ausencia es **total**, ni siquiera un `address` con la localidad
sola: con la clave presente, el próximo campo entra por ahí.

**Y sin `priceRange`**, que el § 7 pide con todas las letras: «la condición no es
un rango de precios» —`con-consumicion` no tiene rango—. Tampoco el precio en
ninguna otra forma, por lo mismo que el `Offer` de D-670.

### Las tres decisiones chicas que quedan al lado

| Qué | Decisión | Por qué |
|---|---|---|
| `precio.porUnidad` | **vocabulario cerrado en el código**, no una cuarta taxonomía | El § 2.4 del inventario avisa que «once vocabularios nuevos de golpe es mucho», y el criterio que decide es el mismo de D-670 al revés: esto **no** puede ser texto libre —de él sale la mitad de una frase publicada, y un texto libre ahí produce «x hora», «la hora», «hs», que es la trampa 6— y **tampoco** necesita ser taxonomía: no es eje de filtro y son cuatro valores que no crecen. Con vocabulario cerrado, `TEXTO_POR_UNIDAD` los cubre a todos y no existe el caso «una unidad que no sabemos nombrar» que sí existe en el precio de una suscripción |
| El filtro de costo | **tres clases derivadas**, no un rango de precios | § 5 del PRD: «el filtro que la gente quiere no es "hasta $X": es "¿tengo que pagar algo?"». `claseDeCosto` las deriva de la condición **en la proyección**, así que la island no tiene un mapa que se pueda quedar viejo. Y funciona igual de bien con un precio de hace tres meses, que es la propiedad que hay que buscar en todo dato que envejece |
| El filtro de capacidad | **rangos que se solapan**, y el lugar sin capacidad no entra en ninguno | «Los rangos toleran que la capacidad esté aproximada, un input no» (§ 7). Un lugar de 25 entra en «10 a 25» y en «25 a 50» porque una capacidad aproximada no tiene un borde exacto; y uno sin capacidad cargada no entra en ninguno, porque meterlo en todos afirmaría que entran 50 personas sin que nadie lo haya dicho (§ 9: «es un dato que quien carga no sabe») |

---

## D-690 · El alcance por ciudad del publicador es **un campo derivado y de solo lectura**

**B-919.** **Contexto.** Pedido del dueño, 2026-09-14: «ella solo va a cargar eventos en Mar
del Plata pero puede ser que no sea la única. La idea es que en su bandeja de
eventos aparezcan los que ella creó (puede full editar) pero también aparezcan en
modo edición los de esa ciudad que están en la base». Y la corrección del día
siguiente, que es la que fija la forma: **«era modo lectura los otros que no son
de ella»**.

O sea que el rol `publicador` de B-888 —que veía y tocaba **solo lo que él creó**—
gana un segundo alcance de **lectura**, por ciudad.

### 1. La ciudad no está donde parece, y por eso hace falta un campo nuevo

La ciudad vive en `modalidades[].sede.ciudad`, que es una **lista** (D-130), y es
un `<input>` de texto libre, no una taxonomía. Las dos cosas juntas la vuelven
inservible para una regla:

| Problema | Por qué no tiene arreglo adentro de la regla |
|---|---|
| Está adentro de un array de maps | Una regla de Firestore **no puede inspeccionarlo**. Es lo mismo que frenó abrir `/opciones` al publicador en B-888, y tampoco se puede hacer un `where` sobre ese path |
| Es texto libre | «Mar del Plata», «mar del plata» y « MAR DEL PLATA » son tres strings distintos, y un `==` contra lo tipeado es **un permiso que falla en silencio** el día que alguien escribe la ciudad con otra mayúscula (la trampa 6, en un lugar donde nadie la había puesto) |
| Es una lista | Una actividad puede ser presencial en dos ciudades, y las dos publicadoras tienen que verla |

**La decisión: un cuarto derivado en la raíz, `ciudades: string[]`** — los slugs
de todas las ciudades de las modalidades, sin repetir y sin las vacías. Lo escribe
`formADocumento` en cada guardado, igual que `searchText`, `modalidad` y `sede`:
**no es una segunda fuente de verdad, es la misma proyectada.** La regla queda
`request.auth.token.ciudad in resource.data.ciudades`, y el `in` sobre una lista sí
se puede.

**Todas las ciudades y no la de `sede`**, que es el derivado «la primera fila que
tenga una»: quedarse con una dejaría la segunda ciudad fuera del alcance de su
publicadora **sin que nada falle**. Es el mismo motivo por el que el `searchText`
indexa todas las sedes.

**Una actividad solo virtual queda con `[]`** y no la ve ningún publicador por
ciudad. Es correcto y no un agujero: el alcance dice «lo que pasa en tu ciudad», y
una reunión por Meet no pasa en ninguna.

### 2. Una sola normalización, y por eso `slugify` se mudó a `.mjs`

El claim lo escribe un script de node (`set-admin-claim.mjs --ciudad`) y el
documento lo escribe el panel (TypeScript). **Si los dos slugificaran distinto, el
permiso no matchearía** — y el síntoma no sería «no tenés permiso», sería «no hay
actividades de tu ciudad»: el peor de los dos, porque parece un problema de datos.
Es exactamente la clase de B-88: la misma pregunta contestada por dos derivaciones
que se separan sin que nada falle.

La implementación pasó a `src/lib/slugify.mjs` y `src/lib/slugify.ts` la
reexporta (**superado por B-968**: hoy la implementación vive en
`functions/slugify.js`, y `src/lib/slugify.ts` es la fachada), así que los ~veinte `import { slugify } from '@/lib/slugify'` del panel
y del sitio no cambiaron. Es el mismo reparto que `@calendario`: una
implementación, dos runtimes. Y hay un **chequeo de clase** que lo sostiene
(`tests/ciudades.test.ts`): ningún script de `scripts/` puede contener
`normalize('NFD')`, que es la firma inconfundible de esta normalización — el
script que se la copie entra en rojo el día que se escribe.

### 3. Lectura y **solo** lectura: qué se ahorra esa decisión

El disyunto de la ciudad entra en `allow read` y en **ninguna** de las tres
escrituras. `update` y `delete` no cambiaron ni una letra respecto de B-888.

| Con el alcance editable (la versión descartada) | Con el alcance de solo lectura |
|---|---|
| Hay que decidir si puede **borrar** trabajo de otro — irreversible | No hay nada que decidir |
| Hay que impedir que se **apropie** de una ficha ajena (`createdBy` inmutable en el update ajeno) | No hay escritura ajena posible |
| Hay que decidir qué pasa si edita `modalidades` y se saca a sí misma del alcance | Idem |
| Dos cláusulas más en dos reglas más, cada una con su mutación | Cero cláusulas nuevas en las escrituras |

Si alguna vez hace falta que edite lo ajeno de su ciudad, el disyunto se copia al
`allow update` y **recién ahí** hay que contestar las tres preguntas de la
izquierda. La ruta está anotada en `firestore.rules`.

### 4. La trampa 7 obliga a **dos** consultas, y el `or()` se descartó habiéndolo medido

`read` incluye `list`, y la condición pasó a ser una **disyunción**: no hay una
sola query que la satisfaga entera. Se midió contra el emulador antes de elegir:

| query | veredicto |
|---|---|
| la colección entera, sin `where` | `permission-denied` |
| `where('createdBy','==',uid)` (+ `orderBy`) | pasa |
| `where('ciudades','array-contains',ciudad)` (+ `orderBy`) | pasa |
| `or(` las dos `)` (+ `orderBy`) | **también pasa** |
| `array-contains` de una ciudad que **no** es la del claim | `permission-denied` |

O sea que el `or()` de Firestore alcanzaba, y **igual van dos consultas sueltas**
unidas en memoria. El motivo es a qué se le confía el listado entero: cada query
suelta satisface **un** disyunto por sí misma, que es lo más simple que el análisis
del servidor tiene que probar; el `or()` depende de que Firestore siga probando una
query disyuntiva contra una regla disyuntiva, y si eso se endurece alguna vez lo
que se rompe no es una fila, **es la pantalla**. Además la segunda query no existe
cuando el claim no trae ciudad, así que con `or()` habría dos formas de query igual.
La medición quedó anotada en `listarActividades()` para que nadie tenga que
rehacerla.

La unión es **por id y no una concatenación**: una actividad propia y en su ciudad
cae en las dos consultas —el caso normal de quien carga en su ciudad— y con un
`concat` el listado la mostraría dos veces y los contadores contarían de más. El
índice `ciudades ARRAY_CONTAINS, updatedAt DESC` está en `firestore.indexes.json`
por el `orderBy` de la segunda.

### 5. La cláusula que parecía tapada por otra

`request.auth.token.get('ciudad', '') != ''` estuvo a punto de irse con el
argumento «`ciudadesDe()` filtra los vacíos, así que ningún documento tiene `''` en
la lista». Es cierto **de lo que escribe el panel**, y falso de lo que se puede
escribir a mano en la consola de Firebase. Con una lista `ciudades: ['']`, un claim
`--publicador` sin `--ciudad` da `''` en los dos lados y la actividad se le abre.

Es la misma lección que `size() > 0` en `usuarioValido()` (D-650): la cláusula que
parecía la más obvia de borrar era la única que tapaba su caso. Tiene su testigo y
su mutación.

### 6. El panel tiene que **verse** distinto, no solo comportarse distinto

Una fila que se puede abrir pero no guardar no puede verse igual que una propia, y
un formulario no puede ofrecer «Guardar» sobre algo que la regla va a rechazar:
**un botón que existe y siempre falla es peor que no tenerlo** (es el argumento
entero de `rolDelPanel.ts`), y acá el fallo llegaría después de veinte minutos de
edición.

- La fila lleva el chip **«Solo lectura»**, el botón dice **«Ver»** en vez de
  «Editar» y **no tiene menú de acciones**: las cuatro acciones del menú o
  escriben (marcar cupo, borrar, duplicar) o ya estaban cerradas (historial). Se
  saca el menú entero en vez de vaciarlo: un «⋯» que se abre sin nada adentro se
  aprieta dos veces antes de entenderlo.
- El formulario se abre con un **`<fieldset disabled>`** alrededor de todo el
  cuerpo y sin los botones de guardar. El fieldset y no una lista de `disabled`
  campo por campo: es el navegador el que apaga los ~ochenta controles, así que
  **el campo que se agregue mañana nace apagado** — el §«Verificar la clase, no la
  instancia» aplicado a la UI.
- Y el `onSubmit` corta igual, porque un `<form>` se manda también con Enter en un
  campo de texto y eso no lo frena ningún botón escondido.

La pregunta la contesta **una sola función pura**, `esSoloLectura()`, que usan la
fila y el formulario: con un `rol === 'admin' ||` suelto en cada uno se arregla uno
y no el otro (B-175).

### 7. Y un paso de producción, que es la parte que hay que decir fuerte

Los documentos que ya están en producción no tienen `ciudades`, y el default de la
regla —`.get('ciudades', [])`— los deja afuera de todo alcance. Es la dirección
correcta para fallar, y es **el default que preserva lo anterior** puesto en una
regla en vez de en una lectura.

Pero significa que **hasta que corra el backfill, la publicadora no ve nada de su
ciudad**:

```bash
npm run ciudades:sembrar:prod                              # informa, no escribe
npm run ciudades:sembrar:prod -- --aplicar --produccion    # escribe
```

Es el mismo lugar que ocupó `sembrar-slugs.mjs` en B-888, y con el mismo riesgo de
olvido: el código funciona, los tests están verdes, y la persona para la que se
hizo el ítem no ve nada.

---

## D-700 · La ficha que llega de un formulario público de la Guía nace **sin fotos**

**B-831 / B-832 / B-915.** **Contexto.** Decisión del dueño, 2026-09-15, al abrir
`/guia/librerias/sumar`, `/guia/suscripciones/sumar` y `/guia/lugares/sumar`.
Desvía el § 5 de [`prd/02-librerias.md`](prd/02-librerias.md) —que especificaba
«foto: URL o archivo (**DEC-11**)» para el formulario público, igual que
`/proponer`— y a **DEC-11** misma, que es la decisión que le puso ese patrón a la
primera escritura anónima del proyecto.

### 1. Por qué no es DEC-11 otra vez

Porque el caso no es el mismo. En una propuesta, el flyer **es** el contenido: lo
que llega es una actividad que nadie del proyecto vio, y la imagen es lo que la
hace publicable. En un directorio, la foto es de la ficha y la pone quien la
revisa — el admin ya tiene el `GaleriaEditor` abierto delante para todo lo demás.

Y lo que cuesta abrirla es desparejo. Con imágenes, el `create` anónimo arrastra
cuatro cosas más:

1. un **`imagenValida()` por entidad** en las reglas: hoy `formaDe{X}` acota
   `imagenes is list` y el tope, y **no la forma de cada elemento** (es **B-907**),
   así que un anónimo escribiría objetos arbitrarios adentro del array;
2. un prefijo propio en **`storage.rules`**, con su `create` acotado a tipo,
   tamaño y cantidad, y su `get`/`list` decididos (trampa 13);
3. **generalizar la callable de B-896** a tres destinos más, con el saneado del
   servidor corriendo para cada uno;
4. la **limpieza del objeto que se sube y nunca llega a un documento**, que es un
   huérfano bajo un prefijo que `limpiarImagenesHuerfanas` no barre.

Cada una es superficie nueva contra la que hay que escribir mutaciones.

### 2. Lo que se gana, y es más que ahorrar trabajo

**El camino público no toca Storage en absoluto.** Con eso, **B-872** —el
enforcement de App Check en Storage, y la duda sin contestar sobre las URLs de
descarga— deja de estar en el camino, igual que ya había dejado de estarlo para
`/proponer` con B-896; pero acá ni siquiera hace falta la callable.

Los tres comentarios de `firestore.rules` que culpaban a B-872 decían lo que se
creía en su momento, y lo que resultó no es que B-872 se resolviera: es que el
bloqueo era **el pedido**, no la infraestructura.

### 3. La cláusula

```
&& (d.origen == 'panel' || d.imagenes.size() == 0)
```

En las tres colecciones, en la función de validación del `create`. **`size() == 0`
y no `== []`**: la comparación de listas existe, pero el tamaño es lo que la
mutación puede tocar sin que el resto del `hasOnly` se queje, así que es la
cláusula que se puede verificar sola.

Va con su **control negativo** en las tres: un admin sí puede cargar la ficha con
fotos desde el panel. Sin ese caso, `d.imagenes.size() == 0` a secas pasaría los
casos de la puerta anónima y se llevaría puesto el único camino legítimo.

### 4. Consecuencia práctica, y dónde está dicha

Una ficha cargada desde afuera aparece en la bandeja **con el texto completo y
sin ninguna foto**. Agregarlas es tarea del admin al revisarla, y eso está dicho
en `src/lib/ayuda.ts` (el capítulo de cada directorio) y en las tres páginas
`/sumar` —«las fotos las ponemos nosotros al publicarla, así que este formulario
no las pide»—, que es lo que evita que alguien busque el campo y crea que se
rompió.

**Testigos:** `tests/librerias.integracion.test.ts`,
`tests/suscripciones.integracion.test.ts` y `tests/lugares.integracion.test.ts`,
el caso «ni traer fotos» en las tres, con la mutación probada: borrar la cláusula
pone un caso en rojo por colección y ningún otro se mueve.

---

## D-710 · La geografía es **provincia → barrio *o* ciudad**, y las tres son taxonomía

**B-950, B-951, B-952, B-953.** Pedido del dueño (2026-09-15): *«lo de provincia,
barrio y ciudad hay que rehacerlo casi en todos lados. En la web no puede ser una
lista enorme sino selectores: provincia primero (CABA y Buenos Aires) y de ahí
despliega barrios o ciudades»*.

### 1. El problema, que era una asimetría

`barrio` era **taxonomía autogestionada** (§4: slug, `aprobada`, `usos`) y
`ciudad` era un **`<input>` de texto libre**. `provincia` no existía en ningún
lado: ni en `Sede`, ni en el schema, ni en el formulario, ni en las tres guías.

Esa asimetría ya había mordido una vez: `src/lib/ciudades.mjs` (B-919, D-690)
existe justamente porque «Mar del Plata», «mar del plata» y « Mar del Plata » son
tres strings distintos, y hubo que derivar `ciudades: string[]` en la raíz del
documento para que una regla de Firestore pudiera preguntar por la ciudad.

Y volvía a morder en cuanto había que ofrecer una cascada: **no se puede
desplegar «las ciudades de esta provincia» sobre un campo donde cada persona
escribe lo que quiere**.

### 2. Las tres decisiones

**`ciudad` pasa a ser taxonomía** (`/opciones/ciudad`). Es lo que hace expresable
la cascada, y lo que le da al hub de ciudad (B-951) la misma puerta de «aprobada»
con la que el hub de barrio se defiende de publicar un typo como URL indexada.

**`provincia` también es taxonomía** (`/opciones/provincia`), sembrada con las 24
jurisdicciones como `fijo: true` desde `PROVINCIAS` (`src/lib/geografia.mjs`).

Acá hay algo que parece contradictorio y no lo es: **es un conjunto que no
crece**, y va por el mecanismo del §4 igual. Lo que gana no es la autogestión —
son el desplegable con «Otro», la deduplicación por slug, el orden por `usos`, la
pantalla que las administra y el contador de pendientes. Reimplementar esas cinco
cosas para un vocabulario que no está en `CAMPOS_TAXONOMIA` es exactamente la
clase de B-72. `fijo: true` es lo que impide que alguien borre una provincia desde
la pantalla de taxonomías y deje las sedes que la usaban mostrando el slug crudo.

**La cascada es de dos niveles, no de tres.** CABA es ciudad **y** provincia a la
vez, y lo que la subdivide es el barrio. Así que no es «provincia → ciudad →
barrio» sino **«provincia → barrio *o* ciudad»**, con CABA de un lado y todo lo
demás del otro. El modelo de tres niveles —CABA como una provincia con una sola
ciudad que a su vez tiene barrios— agrega un paso vacío al 100 % de los casos de
CABA, que hoy son casi todos.

### 3. CABA se **guarda** con ciudad y solo se **esconde** al mostrarla

Una sede en CABA queda con `provincia: 'caba'` **y** `ciudad: 'caba'`, aunque el
formulario no la pregunte: la completa la cascada (`conProvincia`).

No es redundancia. Si la ciudad quedara vacía:

- **`ciudades[]` dejaría afuera a todo CABA.** Es el derivado con el que
  `firestore.rules` contesta el alcance por ciudad del rol `publicador` (D-690),
  así que ninguna actividad de CABA entraría en el alcance de ningún publicador —
  y CABA es casi todo el catálogo.
- **Tres salidas dejarían de verla**: el eje `ciudad` del listado, el banner de
  B-961 y el hub de B-951 leen `sede.ciudad`, y ninguna se pondría en rojo.

Que en CABA no se diga «Boedo, Ciudad Autónoma de Buenos Aires» es una regla de
**presentación**, y por eso vive en `piezasDeLugar()` (`src/lib/geografia.mjs`):
una función que comparten las **cinco** salidas que arman ese renglón —la tarjeta
del listado, el tríptico de la home, la ficha de detalle, la tarjeta del panel y
el JSON-LD—. B-953 lo pide con todas las letras: «conviene que esté ahí y no en la
plantilla». Escrita en cada plantilla, sería una regla aplicada en cuatro lugares
y en el quinto no.

**El borde que obligó a un `if` más:** «si es CABA, solo barrio» da por hecho que
el barrio está cargado. Sin él, cortar ahí devolvería una lista vacía y la tarjeta
diría «Casa Brandon» sin decir en qué ciudad queda. Con el barrio vacío se cae a
la ciudad, que es lo que había antes.

### 4. Qué se exige al publicar, y qué no

**La provincia sí**, junto al nombre y la dirección: es el primer nivel de la
cascada, así que sin ella la actividad no aparece bajo ningún filtro de lugar del
sitio. Una presencial que no se puede encontrar por dónde queda está tan
incompleta como una sin dirección.

**La subdivisión no.** `/opciones/barrio` y `/opciones/ciudad` arrancan vacías y
las llena quien carga: exigirlas convertiría cada localidad nueva en un paso
obligatorio antes de poder publicar.

### 5. Lo que ya estaba cargado no se reescribe por las bravas

`geografiaNormalizada` es el **default de lectura** (D-26) y es **idempotente**:
`slugify` sobre un slug no hace nada, y sobre lo viejo lo corrige. Se aplica en
**cuatro** lugares: `toPublic.ts` (la proyección pública), `filtrosActividades.ts`
(los filtros del panel), `formADocumento` (antes de escribir, por el borrador
recuperado del navegador) y `payloadDeRestauracion` (que **también** escribe el
documento). Así, un documento sin migrar se ve y se filtra bien igual.

> ⚠️ **La primera versión de esta decisión decía «los tres caminos: la proyección
> pública, el historial y el evento de Calendar», y las dos mitades estaban mal.**
> El historial **no** normalizaba —restaurar una versión vieja dejaba el documento
> internamente contradictorio, con `sede.ciudad` en texto libre y `ciudades[]` ya
> slugificado—, y el evento de Calendar sigue sin hacerlo. Lo cobraron el
> `auditor-trampas` y el `auditor-privacidad` en la misma corrida. El historial se
> arregló; el evento quedó anotado como **B-968**.

**El evento de Calendar es la excepción, y es una decisión.** `functions/` se
despliega con su propio `package.json` y no puede importar hacia arriba (D-20),
así que usa el valor crudo. Hoy es inofensivo —`etiqueta()` cae a `desSlug`, que
sobre «Mar del Plata» no cambia nada, y la provincia no aparece, igual que antes
de B-950— y se vuelve visible solo si una sede vieja tiene la ciudad con
mayúsculas irregulares.

Eso es lo que hace que `scripts/sembrar-geografia.mjs` sea **opcional**, a
diferencia de `sembrar-ciudades.mjs`, que era un paso del despliegue.

**Y no se adivina la provincia de una ciudad que no sea CABA.** Se deduce solo
cuando la ciudad es CABA —que cubre casi todo el catálogo, porque `sedeVacia()`
traía `'CABA'` cableado como default—. Para «Mar del Plata» la provincia la sabe
una persona: una tabla ciudad→provincia sería inventar el dato, y el primer error
se publicaría en el `addressLocality` del JSON-LD. Esas sedes quedan sin
provincia, el script las lista una por una, y se completan al reeditar.

### 6. Lo que costó, dicho explícito

**`eje` es una dimensión medida y `provincia` parte la serie histórica** de
`filtro_sin_resultados` (`EJES_DE_TAXONOMIA`, `src/lib/analyticsSitio.ts`). Las
filas anteriores al despliegue y las posteriores no son comparables para «qué
filtro explica los ceros».

Es el costo aceptado y no un descuido: el eje nuevo es el que más poder tiene para
dejar la lista vacía, y no medirlo dejaría el caso más probable llegando sin
`eje` — que es exactamente lo que B-798 arregló para los otros cuatro.

**`ciudades[]` perdió su ancla por valor** en el barrido de salidas públicas. Se
anclaba por valor porque su contenido no se publicaba; con la ciudad como
taxonomía, el slug **sí** se publica —es el mismo string— y es exactamente el
contenido de ese array.

**Se recuperó con B-965**, y con un arreglo mejor que el que este documento
anticipaba: el array lleva **dos** elementos, el derivado —que prueba la
derivación y se publica dentro de `sede`— y un **centinela propio**, un string que
ninguna salida puede contener nunca. El caso es real y no un artificio del
fixture: nada garantiza que `ciudades` coincida con las sedes en un instante dado
—un documento editado a mano en la consola, o sembrado por una versión anterior
del backfill, puede tenerlo desactualizado— y lo que ese campo tiene que cumplir
siempre, diga lo que diga, es no publicarse.

Las dos anclas conviven y ninguna sobra: la de valor cubre una fuga que publique
el **contenido** sin la clave (interpolado en un texto), la de clave cubre la que
publique la **clave** con contenido que ya era público.

### 7. `provincia` no tiene hub, y es una decisión

`CLASES_DE_TAXONOMIA` son tres: `tipo`, `barrio` y `ciudad`. La provincia se dice
en el renglón de lugar pero **no se enlaza**: sus 24 valores están sembrados, así
que un hub por provincia emitiría hasta 24 páginas casi todas vacías —justo lo que
`slugsConActividades` evita al exigir «con alguna publicada»— y la consulta que
ganaría («actividades literarias en Buenos Aires») la pelea mal contra la de la
ciudad, que es más específica y es la que la gente escribe.

Si alguna provincia junta volumen, se agrega ahí.

### 8. Lo que falta, y lo que la auditoría cambió

Las **guías** (librerías y lugares) se convirtieron con **B-967**, así que la
cascada es hoy la misma en las **cuatro** entidades que B-950 nombraba. Tres
cosas que ese tramo agregó y que no estaban previstas:

- **`ALIAS_DE_CABA`**, que era el nudo de la migración. El default de las guías
  era «Ciudad de Buenos Aires», que slugifica a `ciudad-de-buenos-aires` y **no**
  a `caba`: un backfill a secas habría dejado **dos** entradas para el mismo
  lugar en la taxonomía, que es exactamente el bug que la conversión vino a
  arreglar. Los cuatro alias —`caba`, `ciudad-de-buenos-aires`,
  `ciudad-autonoma-de-buenos-aires` y `capital-federal`— colapsan al slug
  canónico al leer. **«Buenos Aires» a secas no está**, y es la única omisión que
  hay que defender: es el nombre de la provincia, así que tomarlo por CABA
  convertiría una sede de La Plata en una de CABA.
- **`firestore.rules`**, que el ítem no nombraba. El `hasOnly`/`hasAll` de las dos
  guías enumera los campos del documento, así que sin `provincia` la regla
  **rechazaba** el guardado. Y el trato de los tres campos cambió: `barrio` y
  `ciudad` admiten `''` —la cascada pide **una** de las dos según la provincia— y
  la provincia se exige. Una ficha anterior se migra sola al reeditarla, porque el
  formulario la completa desde el default de lectura.
- **Un bug vivo en la búsqueda de las guías.** `searchTextDeLibreria` indexaba el
  **slug** del barrio (`villa-crespo`), y la búsqueda es un `includes` sobre el
  texto normalizado: quien escribía «villa crespo» **no encontraba nada**, porque
  el guion no coincide con el espacio. Con `ciudad` pasando a slug serían dos
  campos con el mismo problema. Ahora se indexan **las dos formas**, el slug y su
  des-slug: no hay opciones a mano en ese punto —lo llaman la proyección y
  `formALibreria`— y indexar de más no produce falsos negativos.

**Los tres auditores corrieron sobre este cambio y encontraron cinco cosas que se
arreglaron antes de cerrarlo.** Vale escribirlas porque tres de las cinco son
huecos de la red de contención, no del código:

1. **`SedeDeIndice` no llevaba `provincia`**, así que `provinciaDeSede` caía a su
   respaldo, el único chip posible era `caba`, y **el eje `ciudad` del sitio era
   inalcanzable** — o sea que la mitad no-CABA de la cascada, que es el pedido,
   no funcionaba. Nada lo veía porque los casos de `piezasDeLugar` le pasaban la
   forma de `ActividadPublica`, que sí la lleva: dos formas del mismo dato, y el
   test miraba la que andaba (la clase de B-88).
2. **`textoRedes.ts` imprimía el slug crudo de la ciudad**, o sea «Villa Crespo,
   caba» en el posteo que se copia a Instagram — la salida más irreversible de
   las 25. La suite estaba verde porque su fixture seguía usando la forma vieja.
3. **`payloadDeRestauracion` no normalizaba**, así que restaurar una versión
   anterior dejaba el documento internamente contradictorio: `sede.ciudad` en
   texto libre y `ciudades[]` ya slugificado, o sea el campo que gobierna el
   permiso diciendo una cosa y la sede diciendo otra.
4. **La quinta clase de hub entró sin barrido de centinelas.** Ahora la lista se
   compara contra `CLASES_DE_HUB`, así que la sexta no puede volver a entrar sin
   que algo se ponga en rojo.
5. **`conProvincia` borraba el barrio en toda transición hacia una provincia que
   no fuera CABA**, incluida «de Buenos Aires a Córdoba» — donde el campo ni
   siquiera está en pantalla. Ahora se limpia solo al salir de CABA.

Dos hallazgos quedaron anotados y no arreglados: **B-968** (el evento de Calendar
no normaliza, y `functions/` no puede importar hacia arriba) y **B-969** (el build
contra el emulador siembra una sola actividad y es de CABA, así que el barrido
sobre el `dist/` no ejercita nada de esto).

**Testigos:** `tests/geografia.test.ts` (40 casos, con la mutación de la regla de
CABA probada), más los casos de `tarjetaPublica`, `tarjeta-del-panel`,
`filtrosActividades`, `hubsPublicos`, `detallePublico` y
`barrido-de-salidas-publicas`.

## D-711 · El gate corre contra el emulador, así que la red de producción tiene que estar afuera del gate

**B-973.** `./scripts/verificar-todo.sh` son seis pasos mecánicos, e incluye un
build real. La suite son 5300 casos. Nada de eso podía ver que
`/opciones/provincia` no existiera en producción, y la razón no es que falten
chequeos: es que **todos miran el mismo entorno, y ese entorno está sembrado**.

`seed-emulador.mjs` lee `src/lib/opciones-base.json` y crea los 17 documentos de
`/opciones/*`. El gate, el build contra el emulador y la suite entera corren
contra esa base. Ahí la pregunta «¿existe la taxonomía nueva?» tiene respuesta
afirmativa **por construcción**, y un chequeo cuya respuesta no puede ser «no» no
es un chequeo: ocupa el lugar de la red sin ser una.

**La decisión:** la verificación vive en el workflow de deploy y **lee producción
con la credencial del build**, no en el gate. Tres consecuencias, todas
deliberadas:

1. **Se autentica igual que el build** (`FIREBASE_SERVICE_ACCOUNT` crudo, si no
   las ADC), en el mismo orden de preferencia que `src/lib/firebase-admin.ts`.
   Afirma algo sobre *la base que el build va a leer*; autenticando distinto
   podría estar mirando otro proyecto y dar verde sobre una base que no se
   publica.
2. **Aborta si ve `FIRESTORE_EMULATOR_HOST`.** Correrlo contra el emulador sería
   volver al punto ciego, esta vez con la apariencia de tener red.
3. **Va antes del build, no después.** El build **no falla** ante un vocabulario
   faltante: `contenidoDelSitio.ts` hace `snap.data()?.valores ?? []` y publica
   los chips vacíos. Verificar después sería verificar un sitio ya roto.

**Lo que NO hace: sembrar.** Sería un job desatendido escribiendo en producción, y
además **lo que falta no siempre es sembrar** — un campo mal escrito crearía el
documento equivocado en vez de mostrar el error. El chequeo nombra lo que falta y
el comando que lo arregla (`npm run opciones:sembrar:prod`); la escritura la
decide una persona.

**La asimetría del fallback, que es la causa raíz.** Los dos caminos que leen
`/opciones/*` no se comportan igual ante un documento ausente:

| Camino | Qué hace si falta | Qué se ve |
|---|---|---|
| `leerOpciones` (panel, cliente) | cae a `OPCIONES_BASE` | nada: se ve bien |
| `opcionesDeTaxonomia` (build, Admin SDK) | `?? []` | chips y desplegables públicos vacíos |

Por eso las diez taxonomías de las guías llevaban meses sin existir en producción
y nadie lo había notado: quien carga usa el panel, que tiene fallback. Lo que
estaba roto era la parte que usa la gente de afuera. **Emparejar los dos caminos
—darle fallback al build— sería tapar el síntoma**: el sitio publicaría un
vocabulario que la base no tiene, y la próxima diferencia entre el código y
producción volvería a ser invisible. La decisión es al revés: que la ausencia
duela, y que duela en el deploy y no en el formulario de un desconocido.

**Testigos:** `tests/taxonomias-en-produccion.test.ts` — ata `opciones-base.json`
a `CAMPOS_TAXONOMIA` en las dos direcciones, verifica el regex con que el script
lee el fuente, y que el workflow lo corra **sin `--informar`** y **antes** del
build.

---

## D-720 · El formato de hora es presentación, y la preferencia vive en `localStorage`

**B-889.** El pedido —«un selector de am/pm, solo en el admin», hecho dos veces—
obliga a contestar algo que el pedido no dice: **dónde se guarda esa preferencia**.
El panel no tiene perfil de usuario, así que o nacía uno, o iba al navegador.

**La decisión: `localStorage`.** No nace un perfil de usuario para esto.

Lo que la sostiene no es que sea la barata, aunque lo sea. Es que **un perfil de
usuario es una entidad con su propia gravedad**: una colección más, sus reglas,
su lectura en el arranque del panel, y la primera pregunta de «¿qué más
guardamos acá?» —que con dos roles ya existiendo (D-650, D-690) se contesta sola y
mal—. Poner ahí una preferencia de cómo se dibuja un reloj es construir el mueble
para guardar un clip.

Y hay un precedente exacto en las dos mitades del proyecto: los borradores del
panel (D-122) y los favoritos del sitio (D-630) ya viven en `localStorage`. Con
esta decisión son tres, y las tres comparten la misma definición implícita:
**`localStorage` guarda cómo esta persona usa el sitio desde este navegador;
Firestore guarda lo que el proyecto sabe.** Un formato de hora es lo primero y no
lo segundo.

**La consecuencia va dicha en la pantalla, no implícita.** Es por navegador: quien
carga desde la compu y desde el teléfono la elige dos veces, y un incógnito la
pierde. Eso es aceptable para una preferencia de presentación y sería inaceptable
para un dato; decirlo es lo que mantiene la diferencia visible.

**Lo que esta decisión NO toca, y conviene que quede fijado:** en Firestore va un
`Timestamp` y hacia Calendar va con `timeZone` explícito. El formato es
presentación. El día que alguien guarde `"7:30 PM"` como texto, eso es la trampa 1
otra vez, y ninguna preferencia de usuario lo justifica.

**Y la segunda mitad, decidida el mismo día: el control se reemplaza.** La
pregunta era si alcanzaba con un eco al lado del `datetime-local` nativo
(«19:30 → 7:30 PM») o hacía falta un control propio con AM/PM. **El dueño eligió el
control propio**, con el costo escrito a la vista y contra la recomendación.

Queda dicho porque el motivo corrige la lectura del ítem. B-889 razonaba que el
síntoma era de **lectura** —«no sé si lo que cargué es AM o PM»— y que por eso un
cartel alcanzaba. Pero el pedido, hecho dos veces, era *«un selector de am/pm»*, y
un cartel no es un selector: **quien carga quiere tipear en 12 horas**, no
confirmar que tipeó bien en 24. Con una segunda persona cargando, eso cae bajo el
criterio que el dueño ya había fijado en B-928: *«no podemos obligarlos a hacerlo
como queremos, sino ajustarnos nosotros»*. El eco no se descarta: **entra adentro
del control propio**, porque un control que dibujamos nosotros necesita confirmar
por escrito lo que quedó cargado más que uno que garantiza el navegador.

**Lo que el control propio tiene que resolver**, y es lo que lo hacía caro:

1. **Abajo de cierto ancho se sigue usando el nativo.** Hoy `datetime-local` abre
   el selector del teléfono; cuatro cajitas para tipear son peores en una pantalla
   chica. La preferencia de 12/24 es de escritorio — el mismo criterio por el que
   `/proponer` se queda con el control nativo.

   > **Al implementarlo (2026-09-18) esto quedó atado a la vista elegida y no al
   > ancho de la ventana, y es la única desviación de lo escrito acá.** El motivo
   > es que el panel **ya tiene** una elección explícita de forma —el interruptor
   > «PC / Celular» de B-814— y aquella decisión fue justamente **contra** la
   > detección: *«que no sea automatico por deteccion sino eleccion del usuario»*.
   > Un `matchMedia` acá metería las dos políticas a la vez en el mismo panel, y
   > la que ganaría en el caso raro —una notebook con la ventana a media
   > pantalla— sería la que el dueño ya había descartado. Así que la regla es
   > `formato === '12' && vista === 'pc'` (`usaControlDeHoraPropio`), y quien
   > quiera el nativo lo tiene a un interruptor de distancia: el mismo que ya
   > usa. La consecuencia visible es que el interruptor de formato queda
   > **apagado** en la vista de celular, y lo dice.
2. **Accesibilidad:** `datetime-local` es **un** campo con una etiqueta; esto son
   cuatro controles que tienen que leerse como uno solo.
3. **`min-h-touch` del §11** en las cuatro piezas.
4. **Que nadie guarde texto.** Las cuatro piezas se componen en un `Timestamp`
   antes de salir del formulario; un control propio es justamente lo que hace fácil
   caer en la trampa 1.

Aplica a los tres `datetime-local` del panel —`SesionesEditor`,
`ModalidadesEditor` y el `cierra` de `SeccionArancelInscripcion`— y **no** a los
dos `type="time"` de `FormularioPublico`.

---

## D-721 · La revisión de una propuesta se puede pisar, y no se versiona

**B-843 punto 3.** Un admin puede sobrescribir el `revision` de una propuesta
—firmándola a su nombre, que es lo que la regla exige— y el `motivo` anterior
desaparece sin rastro: `/propuestas` no tiene subcolección `versiones` y el
trigger de historial (§12) solo mira `/actividades`.

**La decisión: queda así.**

**Qué se pierde y qué no, que es lo que la hace defendible.** `/propuestas` es una
**cola de entrada**, no un registro. Lo que hay que poder reconstruir es *qué pidió
el de afuera*, y eso no se pisa nunca: `revisionValida()` acota el `update` a
`estado` + `revision`, así que el cuerpo de la propuesta es inmutable desde que
entra. Lo que se pisa es el acto administrativo interno, entre cuatro cuentas de
confianza. Y **el dato que sobrevive sí queda versionado**: la actividad que sale
de la conversión tiene el historial completo del §12. O sea que lo versionado es lo
que se publica, y lo efímero es lo que se descarta.

**La razón de privacidad, que pesa más que la de costo.** Una subcolección
`versiones` en `/propuestas` no es solo un trigger más: es **copiar datos
personales de un tercero a un lugar que no caduca**. La retención de 30 días
(B-838, B-844) está montada sobre el documento; sus versiones quedarían afuera, y
habría que construirle una segunda retención a una copia que existe solo para
auditar quién la revisó. Es un mal negocio: se duplica el dato sensible para
registrar el acto sobre el dato sensible.

**Condición de reapertura, y es la misma que la de B-28: el día que revise una
cuenta que no sea de confianza.** Con el rol `publicador` (B-888) eso dejó de ser
hipotético, pero **hoy el publicador no ve la bandeja**, así que no se cumple. Si
la bandeja se le abre, este punto se reabre **en el mismo cambio** — y lo barato
entonces no es la subcolección: es un campo `revisionesPrevias` acotado, con la
misma retención que la propuesta que lo contiene.

---

## D-722 · App Check no se exige en Storage, y sacar los bytes públicos es la precondición

**B-872**, con **B-846** y **B-222** del mismo lado. Delegada por el dueño
(«pensalo vos, yo no entiendo de eso»), así que queda el razonamiento y no solo el
veredicto.

**La decisión: `firebasestorage` se queda en `UNENFORCED`, y la pregunta abierta
—si el enforcement alcanza al GET de `?alt=media&token=`— tampoco se mide.**

**El beneficio de exigir hoy es cero, y es demostrable.** App Check sirve para una
sola cosa: frenar al cliente que no pasa por la página. Contra Storage no queda
ninguno:

| Camino que escribe en Storage | Quién es | Ya atestado por |
|---|---|---|
| `imagenes/` desde el panel | admin/publicador con sesión | reglas + Firestore `ENFORCED` |
| `propuestas/` desde `/proponer` | anónimo | la callable de **B-896**, `enforceAppCheck: true` |
| Las tres guías | anónimo | nada que subir: la ficha nace sin fotos (**D-700**) |
| build y Functions | Admin SDK | fuera de App Check por diseño |

`propuestas/` está en `create: if false` **para todo cliente**. Exigir protegería
un camino que ya no existe.

**El riesgo, en cambio, es el sitio entero.** Las tres deducciones del 2026-09-11
apuntan al mismo lado —el GET entra en la métrica, pega contra
`firebasestorage.googleapis.com`, y `Unknown origin` describe literalmente un
`<img src>`—. Si aciertan, exigir se lleva puestas todas las imágenes públicas,
`og:image` incluido: cada link compartido sin preview, con caché pegada. Es una
apuesta asimétrica en la dirección equivocada.

**Por qué tampoco se mide, que es la parte discutible.** La medición está bien
diseñada (proyecto de prueba, dos `curl`, `allow read: if true` para distinguir
quién cortó). Pero contesta una pregunta cuya respuesta **no cambia ninguna
acción**: con `200` exigir sigue sin proteger nada, y con `403` tampoco se exige.
Un experimento que no mueve ninguna decisión es trabajo con forma de rigor.

**Y la parte que esta decisión aporta de nuevo: no son dos preguntas en paralelo,
son dos escalones.** «Mirar B-872 y B-846 juntos» estaba escrito y nunca
desarrollado. El orden es: **primero sacar los bytes públicos de
`firebasestorage`** —B-846 (no acuñar tokens: `getBlob` para lo privado) y B-222
(servir lo público por dominio propio o rewrite de Hosting)—. Con eso hecho, el 99%
sin verificar desaparece solo, la métrica pasa a decir algo, y exigir se vuelve
barato y sin riesgo. Recién ahí la medición vale la pena.

Se reabre también si aparece un **segundo** camino de subida a Storage desde un
cliente no atestado. Hoy no hay ninguno, y la tabla de arriba es la prueba.

---

## D-723 · Las cuatro decisiones del §11.1 del sitio, resueltas con el mismo criterio

**`docs/12-sitio-publico.md` §11.1, decisiones 5 a 8.** Estaban abiertas desde
agosto y el dueño las delegó juntas, con el criterio explícito: *«tomá lo
recomendado, un equilibrio entre código y usabilidad»*. Se contestan en un solo
lugar porque **la instrucción era una sola**, y porque el criterio se aplica mejor
al conjunto que a cada una por separado: de las cuatro, solo una genera trabajo.

| # | Decisión | Resolución |
|---|---|---|
| 5 | Campo «acepta incorporaciones tardías» | **No** |
| 6 | ¿La descripción admite formato? | **Autolinkear las URLs, y nada más** → **B-980** |
| 7 | ¿Cuánto vive una actividad pasada en el índice? | **Para siempre, sin `noindex`** — ratifica lo construido |
| 8 | Páginas por organizador | **No ahora, y decidido cómo será: taxonomía del §4** |

**5 — el campo no entra.** Agregarlo es el recorrido completo de `campo-nuevo`
—tipo, schema, conversión form ⇄ documento, formulario, `toPublic`, ayuda,
tests— para desambiguar algo que **no se lee ambiguo en la pantalla**: el aviso
«Ya empezó — se puede entrar» ya sale bien, deducido de `inscripcion.cierra`
posterior a la primera sesión, que es la forma en que el dueño efectivamente lo
expresa. Un campo cuya única ventaja es ser más explícito **para el modelo** y no
para quien lee no paga su costo. Vuelve con un caso real donde la deducción
mienta, traído con el documento y no imaginado.

**6 — autolinkear, que es literalmente la opción del medio.** Un link pegado deja
de ser texto muerto, que es una molestia real y frecuente. Markdown acotado tocaría
el formulario, la vista previa, el JSON-LD y el evento de Calendar, y traería su
propio saneado — mucho para «se puede poner negrita». Lo que el ítem **B-980**
tiene que respetar: escapar primero y linkear después (si no, es XSS en una salida
que hoy carga gente de afuera), `rel="nofollow noopener"` (si no, el sitio reparte
autoridad de SEO a cualquiera que pegue un link), y solo `http(s)://` explícito
(adivinar dominios rompe el texto de alguien).

**7 — se ratifica lo que ya está, y cuesta cero.** El `noindex` al año resolvería
«el sitio crece en páginas muertas», que es un problema que este sitio **no
tiene**: la página de un taller que pasó ya sale del listado, de los hubs y del
sitemap a los 90 días, y sigue siendo la mejor respuesta para quien lo busca por
nombre (trampa 10). Desindexarla sería romper links de Instagram, de mails y de
grupos de WhatsApp para ganar una métrica que nadie está mirando.

**8 — no se construye, pero se cierra el camino, y eso es lo que aporta.** Es una
entidad nueva y va detrás de las que ya están pedidas (B-959, B-960). Lo valioso
de decidirla igual: el §12 la tenía frenada por «necesita decisión de modelo
primero», y esa decisión ya no tiene por qué esperar. **El día que se haga,
`organizador` se vuelve taxonomía del §4 —como `ciudad` en D-710— y no una
colección nueva.** El miedo escrito era «con texto libre serían páginas duplicadas
por cada variante de tipeo», y el patrón de taxonomía es exactamente la máquina que
ya resuelve eso: `slugify`, autocompletado contra lo existente, `usos` para ordenar
y detectar basura. Construirle una colección propia sería inventar por segunda vez
algo que el proyecto ya tiene funcionando en once campos.

**El hilo de las cuatro.** Tres dicen que no y una dice que sí a la mitad más
barata. No es conservadurismo: es que el criterio pedido —equilibrio entre código y
usabilidad— **descarta por sí solo todo lo que agranda el modelo para ganar
precisión que nadie ve en la pantalla**, y deja pasar lo que se nota al usar el
sitio. La única que se nota al usarlo es la 6.

## D-730 · El aislamiento del emulador por `projectId` cubre Firestore, y **no** cubre todo

**B-219, B-366, B-1021, B-1030, B-1111, B-1112.** Esta entrada no revisa la
decisión de B-219: la confirma y le pone el precio que faltaba escrito. Se escribe
el 2026-09-17, el día en que el tercero de sus tres bordes costó cerrar dos ítems
con la causa equivocada.

### 1. Lo que se decidió en B-219, y sigue siendo correcto

El emulador es **estado compartido de la máquina, no del checkout**: escucha en
`127.0.0.1:8080` y ahí le pega cualquier worktree. Dos checkouts corriendo `npm
test` a la vez le hablan a la misma base, y los tests de integración empiezan por
`limpiarFirestore()`, que borra la base entera.

Las dos candidatas eran **un puerto de emulador por worktree** o **un `projectId`
por worktree sobre el mismo emulador**. Se eligió la segunda, y por buenas razones:
el puerto por worktree obliga a hacer configurable el host del emulador en **código
de producción** (`firestore-client.ts` y `firebase-client.ts` lo tienen escrito) y a
coordinar cuatro puertos por checkout. Es cambiar el panel para arreglar los tests.

El `projectId` sale de un sha256 de la ruta absoluta del working-tree
(`scripts/project-id-emulador.mjs`): estable entre corridas del mismo checkout —el
emulador persiste con `--export-on-exit`— y distinto entre checkouts sin que nadie
configure nada.

**Nada de eso cambia.** Lo que sigue es el costo de haberlo elegido.

### 2. El costo: el aislamiento no es una propiedad del emulador, es una propiedad de tres endpoints

`projectId` aísla donde la **API REST del emulador está parametrizada por
proyecto**. Eso es cierto de tres operaciones de Firestore —el borrado, la carga de
reglas y los documentos— y **no es una propiedad general del emulador**. Donde el
endpoint no lleva proyecto, no hay aislamiento, y el `projectId` no ayuda ni avisa.

Hoy se conocen tres bordes. Los tres estaban documentados por separado o por
ninguno, y ninguno decía que eran el mismo:

| Borde | Qué pasa | Ítem |
|---|---|---|
| **Storage: las reglas son globales** | `/internal/setRules` no lleva proyecto: la última carga gana para todos. Dos worktrees con `storage.rules` distinto se pisan | **B-366** |
| **Auth: es de un solo proyecto** | El emulador de Auth conoce el `--project` de su arranque y nada más. El Admin SDK escribe el claim en el `projectId` del worktree y el cliente entra al del emulador | **B-1112** |
| **El `projectId` se deriva dos veces** | `tests/emulador.ts` lo deriva por su cuenta con el literal `'agenda-literaria'` como fallback, en vez de importar el derivado. Fuera de vitest se cae al proyecto compartido | **B-1111** |

### 3. Por qué esto merece una decisión y no tres ítems sueltos

Porque **los tres fallan de la misma forma, y es la peor**: no dan un error, dan un
resultado. Un rojo que no reproduce en el árbol principal, o —peor— un verde que
prueba otra cosa.

El caso de Auth es el ejemplo terminado. El síntoma es **asimétrico**: un uid
preexistente en el emulador pasa y uno nuevo no, con el mismo código. Eso costó
**dos ítems cerrados con la causa equivocada el mismo día**: B-1021 («cuatro tests
fallan desde cualquier worktree y pasan en el principal») y B-1030 («`storage.rules`
no ve el claim que llega por el registro»). Los dos se cerraron atribuyéndolo a
«artefacto de worktree», que es el nombre del síntoma y no de la causa. La causa
—Auth de un solo proyecto— la encontró quien tropezó con ella, no quien leyó el
diseño, porque **el diseño no la mencionaba**.

### 4. La regla que queda

**Antes de confiar en que dos checkouts no se pisan, preguntar si el endpoint que
usa ese test lleva `projectId`.** Si no lo lleva, el aislamiento de B-219 no aplica
ahí, por más que el `projectId` esté bien derivado.

Y al agregar un emulador nuevo o un endpoint nuevo del emulador, la pregunta es
parte de agregarlo: si no está parametrizado por proyecto, es un cuarto borde y va
a esta tabla. El costo de no escribirlo ya se midió tres veces.

### 5. Lo que no se hace

**No se vuelve a puerto-por-worktree.** Los tres bordes juntos siguen siendo más
baratos que hacer configurable el host del emulador en código de producción, que es
lo que esa alternativa pide. La salida para el día que uno de estos bordes muerda
en serio es acotada y por borde —un puerto de Storage por checkout para B-366, por
ejemplo—, no un cambio de enfoque.

---

## D-740 · Una biblioteca que presta su sala son **dos fichas**, no una con dos caras

**B-960, 2026-09-17. La decidió el dueño**, sobre las tres opciones que se le
presentaron.

> **Nació como D-730 y se renumeró el mismo día.** Dos frentes en paralelo
> tomaron «la siguiente libre» cuando la última escrita era D-723, y ninguno
> podía ver la del otro: la otra D-730 —el aislamiento del emulador por
> `projectId`— ya estaba en `main` y citada en cinco lugares, así que se movió
> ésta, que solo se citaba adentro de su propia rama. Es el mismo criterio que el
> BACKLOG usa para sus huecos de numeración: **se mueve lo que todavía no está
> escrito en otro lado**, y el salto queda dicho para que no se lea como una
> entrada perdida. D-731 a D-739 quedan de margen.
>
> **Y el hueco pareció destapar algo sin red, y no lo era** (corregido el
> 2026-09-21, al cerrar **B-1128**). Este párrafo decía que
> `tests/bloques-de-codigo-en-la-doc.test.ts` detecta dos `### B-` con el mismo
> número y que **nada detecta dos `## D-` repetidos**. Es falso: la guarda
> existe en `tests/decisiones-referenciadas.test.ts` **desde el 2026-09-03** y
> se comprobó mutando el archivo —agregar un `## D-740` de más la pone en rojo
> nombrando el número—. Si las dos D-730 hubieran llegado al archivo, el caso
> las agarraba.
>
> **Lo que falló fue el nombre del caso, no la red.** El aserto vivía dentro de
> un `it` llamado «las entradas leídas están en orden y sin repetir formatos
> raros», que no dice lo que verifica y encima promete un orden que nadie
> chequea. Dos documentos lo leyeron y concluyeron lo mismo: este párrafo y el
> ítem B-1128. Es **D-750 con el signo cambiado** —una red que verifica y no lo
> parece, en vez de una que lo parece y no verifica— y la causa es la misma:
> afirmar cobertura sin medirla. El `it` se partió en dos, cada uno nombrado por
> lo que comprueba.
>
> Lo que sí es cierto de este párrafo: el mismo día pasó **tres veces** —esta
> colisión más los dos ítems de librerías que nacieron sobre números ya ocupados
> y entraron renumerados como **B-1126** y **B-1127**— y **las tres las agarró
> alguien al integrar**. Que la red exista no quiere decir que haya sido la que
> las frenó: las tres se resolvieron antes de que el archivo las viera.
>
> Dos cosas que el ítem necesita y no son obvias:
>
> 1. **Una `D-` duplicada es peor que una `B-` duplicada**, porque una decisión
>    es lo que el **código cita**: `tests/emulador.ts` y
>    `scripts/project-id-emulador.mjs` apuntan a D-730 desde sus comentarios. Dos
>    decisiones con el mismo número hacen que un comentario del fuente mande a la
>    equivocada, y eso **no se descubre leyendo el código** — se descubre el día
>    que alguien va a buscar por qué se hizo algo y encuentra otra cosa.
> 2. **El caso que casi se cuela no fue el merge, fue la resolución.** El merge
>    da conflicto y avisa; lo que entra en verde es quedarse con los dos bloques
>    —buenos los dos, y sin pisarse en el archivo— y no renumerar. Un chequeo que
>    confíe en que el merge avisa no cubre nada: el duplicado nace **después**,
>    al resolver.

### El problema

`/opciones/tipo-lugar` ya tiene `biblioteca`, así que la institución que presta
su sala para un encuentro **ya tiene ficha** en `/guia/lugares`. Al agregar el
directorio de bibliotecas, la misma institución podía quedar cargada dos veces, y
el ítem del backlog marcaba esto como «lo único que no es copiar-y-pegar».

### Las tres opciones

| | Qué era | Qué costaba |
|---|---|---|
| **Dos fichas** ← elegida | Una como lugar (dónde hacer un evento) y otra como biblioteca (dónde sacar libros) | La misma institución aparece dos veces en la Guía y hay que cargarla dos veces |
| Una ficha con dos caras | Un documento que declara si presta sala, si presta libros, o ambas | Mezcla dos modelos con campos distintos y obliga a decidir en qué sección de la Guía aparece |
| Ninguna colección nueva | `/guia/lugares` filtrado por `tipo: biblioteca` | No entran los campos propios (asociarse, catálogo, horario de sala) y no hay directorio de bibliotecas de verdad |

### Por qué dos

**Son dos preguntas distintas de dos personas distintas.** Quien organiza busca
sala; quien lee busca catálogo. Una ficha que contesta las dos obliga a las dos a
leer la mitad que no les sirve, y obliga además a que la Guía decida en qué
sección mostrarla — una decisión que no tiene respuesta correcta.

Y lo que se compra, que es lo que más pesa: **cada colección mantiene su propia
whitelist y su propio formulario**. El § 1.2 del inventario de los PRDs prohíbe
la proyección genérica con todas las letras —«un `toPublic` genérico que proyecte
"todo menos lo prohibido" invierte el default y el primer campo nuevo sale
solo»—, y la ficha con dos caras habría sido esa generalización entrando por la
puerta del modelo en vez de por la de la proyección.

### El costo, dicho

La duplicación es real y no se esconde: hay que cargar la institución dos veces y
en la Guía aparece dos veces. El capítulo de ayuda del panel lo explica con esas
palabras, porque la primera vez que alguien vea la misma biblioteca en «Lugares»
y en «Bibliotecas» va a querer borrar una.

### Los cuatro campos que la distinguen

También los eligió el dueño el mismo día: **tipo** (taxonomía nueva
`/opciones/tipo-biblioteca`), **asociarse** (si hace falta y cuánto),
**catálogo online** y **horario de sala** —aparte del horario de atención de
B-982, porque el mostrador y la sala pueden abrir distinto—.

De los cuatro, el que tuvo decisión propia es el costo: va como **texto y no como
entero**, al revés que el precio de una suscripción. El carnet casi nunca es un
número solo («$3.000 por año, gratis para jubilados»), y como la regla 2 de
`datoConFecha.ts` (D-570) prohíbe filtrar u ordenar por un dato que envejece, el
entero no compraba nada que se pudiera usar.


---

## D-750 · Un chequeo se valida mutando **todos** sus sujetos, y el recorte abierto es la firma de que no valida nada

**B-1129, 2026-09-17. Salió de dos casos del mismo día**, encontrados por el
mismo camino: alguien fue a mirar por qué algo *debería* haber fallado y no
falló.

> **No es una decisión de producto ni de arquitectura: es una regla de método
> sobre cómo se escriben las redes de este repo.** Va acá igual porque es lo que
> el resto del repo cita cuando escribe una: el `auditor-trampas` reporta «sin
> red» y alguien la escribe, y **lo que decide si esa red sirve se estaba
> resolviendo de memoria**.

### El problema

Un test ausente se nota cuando alguien lo busca. **Una red laxa hace que nadie
lo busque nunca:** el que la lee concluye que la salida está cubierta, y el
próximo chequeo que haga falta no se escribe. El daño no es no tener guarda —
es tener una que parece guarda.

Los dos casos del 2026-09-17, los dos ya arreglados:

**Caso 1 · «cada colección abierta tiene el estado forzado en la regla»**
(`tests/escritura-anonima.integracion.test.ts`). Recortaba
`reglas.slice(indexOf('match /<x>/'))` —o sea **hasta el final del archivo**— y
preguntaba si ahí aparecía `estado ==`. Lo satisfacían tres cosas que no son «la
regla fuerza el estado»: texto de **otra** colección más abajo, un **comentario**
del propio bloque que cita `resource.data.estado == 'publicado'` para razonar
sobre él, y el `allow update`, que mira el estado por otro motivo.

**Caso 2 · el paso 8l.5 del gate de build**
(`scripts/build-contra-emulador.mjs`). Preguntaba con un `includes` sobre el
archivo entero si la ficha tenía «cargado el» en alguna parte: daba verde aunque
el monto saliera suelto en otro lugar de **esa misma página**, y no miraba ni el
listado ni el JSON.

### Las tres reglas

**1 · Medir antes de arreglar.** Sin el número de cuántos casos anteriores
habrían pasado igual, no se sabe si lo que había era una grieta o un chequeo que
nunca verificó nada — y son dos arreglos distintos. En el caso 1 el número fue
**cuatro de cinco**: mutando el validador de cada colección abierta, con la
versión vieja cuatro seguían en verde. Eso convierte «parece laxo» en «no
agarraba nada», y es lo que justifica reescribir el recorte en vez de agregarle
una condición.

**2 · La mutación corre sobre TODOS los sujetos del chequeo, no sobre uno.** El
caso 1 pasaba la mutación de `/bibliotecas` y fallaba las otras cuatro: probar
una sola habría dado por bueno el chequeo viejo. Y el detalle que explica por
qué aguantó cinco colecciones vale como regla propia — **`/bibliotecas` cayó por
ser la última del archivo**, o sea por no tener nada debajo que la tapara. Un
chequeo con recorte abierto se rompe primero en el último sujeto, que es el que
nadie prueba.

**3 · El recorte «hasta el final del archivo» es la firma.** Igual que un
`includes` sobre un archivo entero: los dos miran **un ámbito más grande que el
sujeto**, así que crecen en falsos verdes a medida que el archivo crece. Cuando
aparezca uno, la pregunta no es si hoy anda — es qué lo satisface además del
sujeto. La forma correcta está en los dos arreglos: acotar el bloque por su
límite real (`indexOf('\n    match /', desde + 1)`) o usar **ventana alrededor de
cada aparición** (160 caracteres, el criterio del paso 8j).

### Lo que esta decisión no hace

**No frena nada.** No hay red mecánica detrás: se evaluó un `it` que marcara las
dos firmas y se descartó porque los dos patrones son legítimos en muchos lugares
—la lista de congelados nacería grande— y **una guarda que parece canónica y no
lo es es exactamente el problema que esta decisión describe** (es el argumento de
B-1113). Queda como regla escrita, que se aplica al escribir y al revisar.

### Y el rastro, que es parte del hallazgo

El material de los dos casos vivió tres días en `/tmp/agenda-literaria-frentes.md`,
fuera del control de versiones. Es **B-1125** —lo que no deja rastro versionado
se pierde— aplicado a la lección sobre cómo se pierden las cosas. Se recuperó
para escribir esto, y por eso esta entrada existe.

## D-763 · El Instagram del evento de Calendar se normaliza al mostrar, y eso no reescribe nada

> **Superada en parte por B-1160 (2026-09-23).** La puerta local de `functions/calendario.js` (`cortaAlDerivar`) se sacó: el saneador ya no corta por `?`/`#` un valor pelado, así que no queda nada que la puerta tenga que frenar. El resto de la decisión —normalizar al mostrar, sin reescribir el documento— sigue igual.

**B-1145, 2026-09-22. Decisión del dueño**, tomada sobre las tres opciones que el
ítem dejó escritas y **contra la recomendación**, que era la (b).

### El problema

`functions/calendario.js` armaba el bloque «Organiza:» concatenando
`[org.nombre, org.instagram, org.web]`. El documento guarda lo que se tipeó, y
`functions/` lee el documento de Firestore **crudo** —no hay un `formADocumento`
en el medio, que es lo que distingue este caso del de B-1142—, así que una ficha
cargada antes del 2026-09-17 publicaba `https://www.instagram.com/casabrandon/`
en el calendario **público**, donde iba `@casabrandon`.

Y al medirlo apareció la otra mitad: desde B-928 el documento guarda el handle
**pelado**, sin arroba, así que el evento decía «Casa Brandon · casabrandon» para
**todas** las fichas, no solo las viejas. Es B-1141 —«la arroba faltaba»— en la
salida que B-1141 no tocó.

### Lo que se decidió, y las dos que no

**Normalizar en la Function**, importando el mismo `arrobaInstagram` que ya usan
la ficha pública, las cuatro guías y la bandeja de propuestas. Se descartaron:

- **(b) migrar los documentos** con un script. Era la recomendación —arregla ésta,
  B-1142 y B-1144 de una y deja el dato limpio en origen— y el dueño eligió no
  tomarla.
- **(c) dejarlo**, esperando que las fichas se corrijan al editarse. El calendario
  es la salida que no se puede corregir después.

### El costo que se aceptó, y que resultó no existir

La objeción que había frenado el arreglo durante B-1141 —y con la que se tomó
esta decisión— era que envolver el campo iba a actualizar de una **todos** los
eventos ya publicados con un Instagram sin migrar, «la primera vez que corra el
sync después del deploy»: el pulso de escrituras a la API y la notificación de
«evento actualizado» a quien tenga el evento agendado, que es justo lo que D-95
evita.

**Medido contra el código, no pasa, y el motivo es mecánico.** El ítem afirmaba
que la guarda compara «el payload recalculado contra el guardado». No hay payload
guardado: `mismoEvento` compara `construirEvento(antes)` contra
`construirEvento(despues)`, o sea **dos recálculos con el mismo código
desplegado**. Un cambio que normaliza los dos lados por igual es, por
construcción, invisible para el diff — `planificar(doc, doc)` devuelve `[]`. Y sin
una escritura al documento el trigger no corre, así que desplegar por sí solo no
dispara nada.

Se verificó que **ningún** camino del repo lo contradiga: el trigger
(`calendario-trigger.js`), `replanificarPorEtiquetas` (compara dos recálculos con
la misma actividad y dos juegos de etiquetas), `reconciliacion.js` y
`scripts/verificar-calendario.mjs` (solo **recrean** eventos ausentes, nunca
comparan contenido contra lo que Calendar tiene) y los ocho `onSchedule` (ninguno
toca Calendar).

**Y el reverso, que es el costo de verdad:** por lo mismo, el arreglo **no es
retroactivo**. Los eventos ya publicados conservan la URL cruda hasta que alguien
escriba ese documento por cualquier otro motivo. **El dueño lo decidió el mismo
día, con el número medido a la vista: se dejan como están** (B-1181). Lo nuevo
sale limpio desde ya, y lo viejo se corrige solo a medida que alguien edite esa
ficha.

Conviene dejarlo escrito así, con las dos mitades: **la decisión se tomó con un
costo que no era el real, y salió más barata y menos efectiva de lo que se le
presentó al dueño.** Quien la revise sabe qué compró — y sabe que la segunda
mitad se volvió a preguntar cuando se supo.

### El saneador no se reescribió: bajó a `functions/` (D-20, B-968)

`functions/` se despliega con su propio `package.json` y no puede importar `src/`,
así que la implementación pasó a `functions/handle-instagram.js` y `src/` la
reexporta — el mismo reparto que `slugify.js` y `geografia.js`. **No se escribió
un regex propio**, y no es prolijidad: la regla no es «sacar el `https://`», es el
alfabeto real de Instagram, el corte del `?igsh=…` del botón «Compartir», el orden
entre ese corte y la barra final, y el criterio de que lo no reconocido sale como
se escribió. Una sexta versión de esas cinco decisiones, con el resultado saliendo
a un calendario público, es la clase de B-88 en su peor escenario. Falta el último
tramo —que `src/lib/handle-instagram.mjs` sea la fachada de una línea— y es
**B-1180**.

### Y una excepción que esta decisión sí agrega: no toda derivación se publica

El corte por `?`/`#` se aplica hoy a **cualquier** valor y no solo a una URL de
Instagram, así que `casa#brandon` deriva a `casa` y `taller?2026` a `taller`:
**cuentas de otra persona** (B-1160). Acotarlo adentro del saneador es un cambio
de las seis salidas a la vez y no le toca a este archivo decidirlo.

Lo que sí decide este archivo es **qué hace su salida con el caso**, y no puede
ser lo mismo para todas: una ficha del sitio se corrige editándola, y un evento
del calendario ya está copiado en el dispositivo de quien se suscribió. **Una URL
cruda es fea; una arroba equivocada señala a un tercero.** Así que si derivar
descartaría texto que no viene de una URL de Instagram, el calendario publica el
crudo (`arrobaPublicable`). Con B-1160 resuelto la puerta deja de tener trabajo y
se saca **con** ese ítem, no antes.

**Dónde:** `functions/calendario.js` (el bloque «Quién» de `construirDescripcion`,
y `arrobaPublicable` arriba), `functions/handle-instagram.js`,
`tests/calendario.test.ts`.

## D-767 · El Instagram de una actividad se corrige al cargarlo, y no se frena al publicarlo

> **Nota de B-1541 (2026-09-24):** donde esta entrada dice que las cuatro guías «frenan el publicado», es más: frenan **todo guardado**. Su `superRefine` corre igual para guardar y para publicar, y `firestore.rules` rechaza la misma forma en cualquier escritura, así que allá ni un borrador se guarda. El costo aceptado es más grande de lo que se escribió, y la decisión no cambia. La tabla de los criterios está en `03-modelo-de-datos.md` § «Los campos de Instagram, campo por campo».

> **Nota de B-1190 (2026-09-24):** el aviso explícito que esta decisión dejaba pendiente ya existe — [D-900](#d-900--el-instagram-que-no-se-reconoce-se-avisa-con-un-cartel-y-el-cartel-no-frena). Sigue sin frenar nada.

> **Nota de B-1160 (2026-09-23):** el caso `casa#brandon` que esta decisión dejaba a la vista en el campo ya no se recorta — el saneador corta solo detrás de `instagram.com/`. El criterio de corregir al cargar y no frenar al publicar no cambia.

**B-1144, 2026-09-22. Decisión del dueño, contra la recomendación y con el costo
a la vista.**

El ítem que lo destapó traía la ruta ya escrita, y era la recomendación: una
regla en el `superRefine` del nivel «publicar», igual que la que ya tienen las
cuatro guías —librerías, bibliotecas, lugares, suscripciones— para su propio
campo de Instagram (`libreria-schema.ts:234`, `biblioteca-schema.ts:268`,
`lugar-schema.ts:377`, `suscripcion-literaria-schema.ts:327` y `:330`).

### La decisión

`organizador.instagram` y `tallerista.instagram` **no ganan una regla de
publicación**. En cambio, `SeccionQuien.tsx` aplica `handleInstagram` —el mismo
saneador de las cuatro guías, de la ficha pública (B-1141) y de la bandeja de
propuestas— en el `onBlur` de los dos campos: quien pega el link del perfil ve el
handle solo antes de guardar, y no lo descubre recién en la ficha pública.

**Lo que el saneador no reconoce no se toca.** «Casa Brandon / IG», un handle con
una barra adentro, un link a un posteo: el campo queda como se tipeó —recortado
igual que lo recorta el guardado, y nada más— y la actividad se publica igual.
Borrarlo sería perder la única copia de lo que alguien escribió para castigar un
formato, y dejaría a quien edita sin saber qué corregir. Es el mismo criterio que
`conHandle` al guardar y que `arrobaInstagram` al mostrar.

### Esto no inventa una regla: le pone pantalla a la que ya existía

`formADocumento` normaliza este mismo campo con este mismo saneador desde B-928
(`lib/actividades.ts`, `conHandle`). Lo guardado ya salía como handle; lo que
faltaba era **verlo antes de guardar**. Por eso la corrección vive en el
componente y no en `lib/formulario/`: la regla del modelo está escrita del otro
lado y esto es su eco. Las dos expresiones son idénticas letra por letra
—`handleInstagram(crudo) ?? crudo.trim()`— a propósito: si se separan, el campo
vuelve a mostrar algo distinto de lo que se guarda.

### El costo, dicho para que no se lea como un descuido

El Instagram de una actividad queda con un criterio **distinto** del de las
cuatro guías: ellas frenan el publicado si el campo no es un handle, éste corrige
lo que puede y deja pasar el resto. **Son dos criterios para el mismo dato en el
mismo panel**, y quien cargue en los dos lados se va a topar con los dos. El
argumento con el que el dueño la tomó: publicar una actividad no puede depender
de cómo se tipeó una cuenta de Instagram.

No es una inconsistencia que quedó. Es la decisión, y por eso está escrita acá y
repetida en el docblock del componente — los dos lugares donde alguien va a ir a
preguntar por qué. Que los tres criterios de Instagram del repo no estén juntos en
ninguna tabla es **B-1191**.

### Lo que esta decisión NO arregla

- El texto libre de este campo sigue saliendo sin filtro adicional al pie del
  posteo para redes (**B-1142**). La descripción del evento de Calendar sí quedó
  cubierta, por **D-763**, el mismo día.
- Deja a la vista —no lo crea— un bug del propio saneador: `handleInstagram`
  corta por el primer `?` o `#` sobre cualquier valor y no solo sobre los que
  traen `instagram.com/` adelante, así que `casa#brandon` se recorta a `casa`,
  que es la cuenta de otra persona (**B-1160**). Ese recorte ya ocurría al
  guardar, en silencio; ahora se ve en el campo. El arreglo va en B-1160.
- **El campo avisa por omisión, no por mensaje.** Si el saneador no reconoce el
  valor, lo único que pasa es que el campo no cambia; la ayuda lo dice, pero no
  hay un cartel. Un aviso explícito es **B-1190**, y es una decisión de UI que el
  dueño todavía no tomó — no se coló acá por la puerta de atrás.

**Dónde:** `src/components/admin/formulario/SeccionQuien.tsx`,
`tests/seccionQuien.render.test.tsx`, `src/lib/actividades.ts:197`.

## D-771 · Una mutación que queda verde no absuelve al chequeo: hay que elegir bien el sujeto

**B-1121, 2026-09-22. Salió de escribir mal la misma red dos veces seguidas**, y
las dos veces la red parecía razonable, estaba verde, y la delató una mutación
—no leerla—.

> Redactada por la sesión que hizo el trabajo y verificada al integrarla: el
> borrador citaba «§ D-100» como precedente del sujeto derivado de su fuente y
> **D-100 no habla de eso** (es la unificación de `TaxonomiaSelect` y `TagsInput`).
> La cita quedó reemplazada por el archivo donde el patrón de verdad vive. Es la
> clase que B-1170 persigue, encontrada a tiempo.

> **Como D-750, es una regla de método y no una decisión de producto.** D-750 dice
> **que** hay que mutar, y sobre todos los sujetos. Ésta dice **qué** mutar, que
> es la pregunta que aparece recién cuando uno ya está mutando y le sale verde.
> Sin esto, un verde se lee como «el chequeo agarra» cuando puede significar «la
> mutación no llegó».

### El problema

Una mutación verde tiene dos lecturas incompatibles: **el chequeo cubre el caso y
la mutación no lo rompía**, o **el chequeo no cubre nada y la mutación nunca llegó
a manifestarse**. Se parecen exactamente igual desde afuera, y la segunda es la
que importa.

El contexto: `componerVersion` (`scripts/version.mjs`) arma la cadena de versión,
`shaDeVersion` es su inverso, y hay un **segundo** lado que sabe el mismo formato
—el `sed` de `commit-base-deploy.sh`, que es bash y no puede importar el módulo—.
No se los puede unificar sin tocar el camino del deploy, así que se los **ata**
con una red que exige que los dos contesten lo mismo. Esa red se escribió mal dos
veces.

**Intento 1 · el corpus no discrimina.** La red recorría `ENTRADAS_DE_BUILD`, el
dominio completo de un build. Mutación: en el `sed`, `[0-9a-f]\{7,40\}` →
`[0-9a-f]\{6,40\}`. **Verde.** El chequeo era correcto y el corpus lo volvía ciego:
todo lo que `ENTRADAS_DE_BUILD` produce lleva un sha de **7** (`rev-parse
--short=7`), así que aflojar la cota inferior no cambia **ninguna** respuesta. La
mutación tocó código que el corpus no ejercita.

**Intento 2 · la salida colapsa dos casos distintos en uno.** Se agregaron casos
borde —seis hex, cuarenta y uno, no-hex, el sufijo sucio— y se los corrió de punta
a punta contra el `sh`. Dos mutaciones: la misma de arriba, y sacarle a la
expresión el ancla de fin (`\)$/` → `\)/`), que la haría aceptar el sufijo
`-sucio.<sello>`. **Verdes las dos.**

El motivo es el que vale: la salida del `sh` es `ANTES=<sha>`, y **«no extraje
nada» y «extraje algo que no es un commit de este repo» salen las dos como
vacío**, porque abajo de la extracción hay un `git cat-file -e` que descarta lo
segundo. Ningún sha de borde inventado existe en el repo, así que las dos
mutaciones se manifestaban en una diferencia que la salida no puede expresar. **Lo
que sostenía el chequeo no era lo que el chequeo decía mirar: era el `git cat-file`
que tenía abajo.**

El intento 2 es el peor de los dos y no por poco: el intento 1 se arregla
agregando casos, y en el intento 2 **agregar casos no alcanza nunca** — es el
canal de observación el que perdió la información, no el corpus.

### La regla

**Mutá el sujeto más chico que puedas observar directamente, y derivalo de su
fuente en vez de copiarlo.**

Tres preguntas antes de dar por buena una mutación verde:

1. **¿El corpus ejercita la región que la mutación toca?** Si la mutación afloja un
   borde (un largo, un límite, un caso raro), el corpus tiene que tener un sujeto
   **de ese borde**. El dominio «realista» casi nunca lo tiene: por definición está
   hecho de los casos que pasan.
2. **¿La salida que asierto puede expresar la diferencia que la mutación causa?**
   Si entre el sujeto y el aserto hay otra lógica —una validación, un fallback, un
   `catch`—, esa lógica puede absorber la mutación entera. Es lo que pasó acá con el
   `git cat-file`.
3. **Si la respuesta a (2) es no, bajá el sujeto.** No ensanchés el corpus: sacá lo
   de abajo del camino. Acá eso fue correr el `sed` **aislado**.

Y lo que hace que bajar el sujeto no cree una copia nueva del formato —que sería el
bug que la red viene a cerrar—: **el `sed` se lee del script con una regex sobre su
fuente, no se pega en el test.** Es el mismo movimiento que `reglasDeCache` con
`firebase.json` en `tests/verificar-produccion.test.ts`: la red deriva su sujeto
del lugar donde vive la decisión, así que no puede quedar validando una versión
vieja. El propio archivo tiene un caso que verifica que la expresión **no**
esté copiada ahí.

Con el sujeto bien elegido, las tres mutaciones dan rojo:

| mutación | intento 2 | versión final |
|---|---|---|
| el `sed` acepta seis hex (`{7,40}`→`{6,40}`) | verde | **1 rojo** |
| el `sed` pierde el ancla de fin (acepta el sufijo sucio) | verde | **2 rojos** |
| `shaDeVersion` pierde el ancla | — | **3 rojos** |

### Por qué esto es de toda red que ata dos lenguajes, y no de este caso

La frontera entre dos lenguajes es siempre **un string**, y un string no tiene
tipos que avisen que se perdió información en el camino. Un módulo y un `sh`, un
`.mjs` y una regla de Firestore, un test y un `jq`: en todos, la única manera de
comparar los dos lados es hacerlos hablar, y lo que dicen pasa antes por lo que
cada uno haga con el resultado. **Ahí es donde una mutación se puede perder sin que
nadie lo note**, y por eso la pregunta (2) se hace siempre que la red cruce un
lenguaje.

Es pariente de **D-88** —dos lados derivando el mismo valor— pero no es lo mismo:
D-88 dice qué evitar, y esto dice cómo verificar la red que se escribe cuando
evitarlo no se puede.

> **`D-88` no tenía entrada cuando esto se escribió**, y este párrafo lo decía
> para que la cita no mintiera: era la huérfana más citada del repo —dieciocho
> archivos, y catorce de ellos código—, visible con su alcance real recién desde
> que B-1147 le abrió el corpus al barrido. **Se escribió el 2026-09-24 (B-1330)**,
> reconstruida de su commit de origen y de sus citas: ver [D-88](#d-88--un-formato-o-un-valor-se-escribe-una-sola-vez-el-otro-lado-lo-importa-y-si-no-puede-queda-atado-por-un-test).

### Lo que no dice

No dice que toda mutación verde sea sospechosa. Una mutación verde sobre un sujeto
bien elegido y un corpus que lo ejercita **es información buena**: dice que ese
código no estaba haciendo falta. Lo que la regla pide es **saber cuál de las dos
cosas es**, y hoy eso se resolvía de memoria.

Tampoco dice que haya que bajar siempre al sujeto más chico. La red de punta a
punta que quedó en `commit-base-deploy.test.ts` —la que corre el `sh` entero— sigue
valiendo y no se sacó: prueba el camino completo, que es otra pregunta. Lo que se
agregó al lado es la que prueba la extracción sola. **Las dos, no una.**

## D-775 · Un chequeo de documentación compara lo que la cita afirma, no solo que el id exista — y lo compara binario

**B-1170, 2026-09-22.** Este repo tenía dos barridos de referencias cruzadas
—`items-referenciados.mjs` para los `B-`, `decisiones-referenciadas.mjs` para las
`D-`— y los dos contestan la misma pregunta: **¿el id existe?** Ninguno contesta la
que rompe cosas: **¿lo que la cita dice de ese id sigue siendo cierto?**

Una fila `| **B-nnn** | … | ⛔ acción manual del dueño |` pasa los dos barridos con
todo bien. El id tiene el formato canónico, tiene entrada en el backlog, y si la
cita fuera un enlace el ancla resolvería. Lo único falso es el **estado**, que es el
único dato de esa fila que alguien usa para decidir algo.

> **Como D-750 y D-771, es una regla de método.** D-750 dice **que** hay que mutar.
> D-771 dice **qué** mutar. Ésta dice **qué comparar** cuando el chequeo es sobre
> documentación: que un identificador resuelva no es que la afirmación alrededor del
> identificador siga viva.

### El problema, con las dos veces que se pagó

**`docs/16-analitica-del-sitio.md` marcó ocho filas como bloqueadas por B-480 —con
la frase exacta que este barrido busca— sobre algo resuelto el 2026-09-03, durante
diecinueve días.** El documento se contradecía **a tres párrafos
de distancia** —su propia cabecera decía «B-480 resuelto el 2026-09-03»— y nadie lo
vio. Peor: el frente que estaba arreglando ese archivo **propagó la redacción vieja
a filas nuevas**, porque lo razonable al escribir una fila es copiar el formato de la
de al lado. Un estado falso no se queda quieto: se reproduce.

> **Nota de redacción, y es un borde real:** esta entrada **no puede** escribir la
> frase que describe con el id real al lado, porque el propio barrido la leería como
> una afirmación viva. Pasó al escribirla. Es el mismo borde que el ejemplo de fila
> de más arriba, y la razón por la que los dos van con `B-nnn`.

Y no fue la primera vez. **B-784** existe entero por lo mismo, con el título escrito
como un parte médico: «la ficha del auditor dice que B-480 está pendiente, y ya está
hecho». Se arregló a mano y no quedó nada que impidiera la próxima — que llegó,
sobre el mismo ítem.

### Las tres decisiones, y las tres se tomaron midiendo

**1 · Se compara la afirmación de *registro*, no la prosa.** «Un emoji cerca de un
id» da **71 coincidencias** en los `.md` y **54 son historia fechada** —«✅
Construida el 2026-09-02 (B-109)»—, que **no se pudre**: fue construida ese día y lo
sigue siendo para siempre, pase lo que pase con B-109. Lo que se compara son las dos
formas con las que un documento lleva un **registro paralelo** del que el backlog ya
lleva: una **fila de tabla con columna de estado** (una celda que es *solo* el id,
una última celda que abre con emoji) y la frase **«bloqueado por» seguida de un id**,
que no cuenta una fecha sino una condición vigente. Quedan 17 afirmaciones contra
513 ítems con estado. **Y hay un borde que esta misma decisión estrenó:**
el ejemplo de fila que estos párrafos usan para explicar el corte **también se lee
como una afirmación**, porque estar dentro de backticks no lo distingue. Se escribe
con `B-nnn` y no con un id real — lo destapó el propio barrido al escribir esta
entrada, que es la primera vez que un chequeo de este repo se queja de su propia
documentación. Un chequeo con 54 falsos positivos no se lee dos veces, y un
chequeo que la gente aprende a ignorar es la otra cara de D-750.

**2 · La comparación es binaria: cerrado contra no cerrado.** El vocabulario de
«abierto» tiene cuatro emojis —`🟡` a medias, `🟠` empezado, `⛔` bloqueado, `🔵`
futuro— y elegir entre ellos es de quien escribe, no un dato: `16-analitica` dice
`🟡 construida` de B-374 y `BACKLOG.md` dice `⛔ depende de un mes de datos`, y las
dos son ciertas. Medido sobre las 5 afirmaciones con `🟡` del repo: el corte binario
reporta **1** y es verdadera; el emoji exacto habría reportado además B-374, que es
falsa. **La respuesta no era «`🟡` no se compara»: era «`🟡` se compara, y lo que se
elige es contra qué».**

**3 · Las dos direcciones se informan por separado, porque no son la misma falla.**

- **El documento se quedó atrás** (dice ⛔/🟡, el backlog dice ✅). Es B-480: el
  trabajo está hecho y el documento sigue mandando a esperar. Se arregla en el
  documento.
- **El documento va adelante** (dice ✅, el backlog lo tiene abierto). **Es la peor de
  las dos, y es la que un diseño «solo la asimétrica barata» se habría perdido**: acá
  el que miente es el **registro**, o sea la fuente de verdad, y quien busque trabajo
  en el backlog puede rehacer algo que ya está. Salió una y nadie la había visto:
  **B-481** estaba hecho desde el 2026-09-03 y el backlog decía `🔵 futuro`
  (**B-1220**).

### Lo que se decidió NO hacer, y el número

La otra mitad de la clase es «un ítem abierto cuyo trabajo ya está commiteado en
`main`» — que es como B-1112 casi se rehace. **Se midió y se descartó**: con la tanda
del 2026-09-22 en vuelo, 8 de 64 ítems abiertos tenían commits `feat/fix(B-nnn)` en
`main`, cuatro de ellos porque un frente los estaba trabajando en ese momento; con la
tanda integrada, **2 de 67, y los dos son falsos positivos** (ítems con varias
salidas de los que se hizo una). **Cero verdaderos positivos en el estado estable.**
Un chequeo rojo mientras hay una tanda abierta —rojo por razones que no son el cambio
de quien lo corre— es el modo de falla de B-180 y se aprende a saltear. Va como ítem
con el número adentro (**B-1221**), no como chequeo.

### La consecuencia

- La deuda de hoy se **congela** con el patrón de B-1100 y la lista **solo puede
  bajar**: rojo con una contradicción nueva, rojo también al cerrar una vieja sin
  sacarla de la lista.
- El barrido **informa** y el test **frena**, igual que el gemelo de los `B-`.
- **El vocabulario de emojis tiene su propia red.** `parseo.mjs` conoce cinco porque
  es lo que un **encabezado** puede llevar; este barrido conoce siete porque las
  **tablas** usan además `⛔` y `🔵`. Son dos formas distintas del archivo, no dos
  copias — pero el día que un encabezado estrene un emoji nuevo, el barrido dejaría
  de reconocerlo y **compararía menos, en silencio**. Un caso del test lee los
  encabezados del archivo y exige que el mapa los cubra. Unificarlos de verdad es
  **B-1222**.

## D-800 · El borrador del correo se copia y se pega: no hay API de Mailchimp, ni key, ni Function

**B-1230, 2026-09-23.** El panel arma el borrador del correo semanal; **mandarlo
es un gesto humano en la consola de Mailchimp**. La alternativa —llamar a su API
de campañas para crear el borrador del otro lado— pediría una API key en Secret
Manager y una Function más, y compraría con eso que no haya que apretar «pegar».

Es la continuación exacta de la decisión de **B-847**, que ya había elegido el
`<form>` pelado por sobre el embebido con JavaScript y por sobre una Function que
llamara a la API: **este repo no tiene una credencial de Mailchimp y no la va a
tener**. El precio de copiar es un gesto por semana. El de la key es una
superficie nueva, permanente, sobre el único tercero que recibe un dato de una
persona.

> **Y hay una segunda razón, que es la que la hace no revisable a la ligera:** la
> curaduría es el valor del correo. Lo que se automatiza es el bloque de datos
> —horarios, lugares, links—, que es lo aburrido y lo que se equivoca; lo que se
> escribe arriba es de quien lo manda. Un correo que sale solo es un correo que
> nadie lee. Es el mismo reparto que `textoRedes.ts` (B-95) eligió para Instagram.

## D-801 · El correo semanal se arma desde el `events.json` publicado, no desde Firestore

**B-1230, 2026-09-23.** La pantalla del panel podría leer `/actividades` —ya tiene
la sesión y las reglas— y sería peor por dos motivos, en este orden:

1. **Un correo no se despublica.** Armado desde el documento, el borrador podría
   llevar una actividad en `borrador`, el link de la reunión o las notas de
   difusión: cada campo del §5.1 volvería a estar a un `a.campo` de distancia, en
   la salida más irreversible que tiene el proyecto. Desde el índice eso es
   **imposible y no cuidadoso**: la entrada es `EntradaDeIndice`, o sea la
   frontera de D-140 que `toPublic` ya dejó pasar y que tiene auditoría propia. Lo
   que no está ahí no se puede filtrar porque no está en la mano.
2. **El correo no puede anunciar lo que el sitio no muestra.** Cada fila linkea a
   su página de detalle; desde Firestore, el borrador anunciaría lo guardado hace
   un minuto y el link daría 404 hasta el próximo build (§8). Desde el índice
   publicado, lo que se anuncia y lo que se puede abrir son por construcción la
   misma lista.

> **Es el patrón de la salida 7 en otra salida.** La cartelera deriva de la página
> de detalle en vez de derivar del documento, y por eso solo puede **sacar**
> campos. Acá pasa lo mismo un escalón más arriba, y con la consecuencia práctica
> que se ve en `tests/barrido-de-salidas-publicas.test.ts`: la lista de centinelas
> permitidos del correo es **idéntica** a la del tríptico, porque las dos salidas
> salen del mismo índice y dicen la misma fila.
>
> **El costo aceptado:** el borrador está tan fresco como el último build, de dos a
> siete minutos (§8). La pantalla lo dice con la fecha de generación en vez de
> dejarlo implícito — una actividad guardada recién no está ahí, y quien arma el
> correo tiene que saberlo antes de extrañarla.

## D-802 · El correo registra aperturas y clics, y la promesa lo dice

**DEC-14, 2026-09-23.** Decisión del dueño: «sí, necesitamos saber qué links
abre». Mailchimp trae prendidos por defecto el **píxel de apertura** y la
**reescritura de cada enlace** atada al suscriptor, y se quedan prendidos
(*Track opens* y *Track clicks* en la configuración de cada campaña).

**Lo que eso obliga a cambiar es la promesa, no el código.** Con el seguimiento
prendido, Mailchimp registra conducta de una persona identificada por su
dirección: qué correos abre y en qué actividades hace clic. La promesa
`donde-queda` de `/suscribirse` decía solo que Mailchimp recibe **la dirección**,
que es más angosta que la realidad —la clase de B-781, falsa por lo que omite—.
Ahora lo dice, y también la respuesta del correo en `/ayuda` y «Quién hace
esto» de `/apoyar`, que ponía el correo pegado a «lo único que se mide» (lo
encontró el `auditor-privacidad`). Y dice que **nosotros lo vemos**: el informe
de campaña muestra la actividad por suscriptor, no un conteo.

**Por qué no apagarlo:** es la única forma de saber si el correo le sirve a
alguien, y un canal sin esa señal no se puede mejorar. El proyecto ya eligió dos
veces decir la incomodidad en vez de esconderla —el banner de cookies (D-252) y
«tu dirección la recibe Mailchimp»—, y ésta es la tercera.

**Lo que ningún test sostiene:** que las dos casillas estén como la página dice.
Es configuración de Mailchimp, la clase del doble opt-in y de B-480. Lo que sí
queda atado es el texto: `tests/boletin-del-sitio.test.ts`,
`tests/ayuda-del-sitio.test.ts` y `tests/apoyo-del-sitio.test.ts` exigen que las
tres promesas nombren las aperturas y los clics.

**Lo que no cambia:** si se prende además el «Google Analytics link tracking»,
sus `utm_*` no llegan a GA4. Desde **D-1272** el `page_location` sí deja pasar una
pareja de campaña, pero solo de una lista cerrada, y la de Mailchimp
(`utm_medium=email`) no está; el `page_referrer` sigue recortado entero (salida 12).

---

## D-803 · Una hora de 24 tipeada en el control de 12 se interpreta, no se descarta

**B-1234.** El dueño, sobre el control de AM/PM que él mismo pidió: «escribo 20
y sigue saliendo 2». Es el desvío explícito de lo que **D-720 dejó escrito** —y
está acá, y no como un retoque silencioso, porque el criterio anterior estaba
argumentado y hay que poder leer las dos versiones seguidas.

**Lo que decía el criterio anterior**, en el docblock de `dePiezas`: «una hora
fuera de rango no se recorta ni se ajusta, porque un `23` que se convierte solo
en `11 PM` mientras alguien tipea es peor que un campo que todavía no vale». El
razonamiento era defendible —no cambiarle a nadie lo que puso— y resultó falso
por una razón que solo se ve usando el control: **el «campo que todavía no vale»
no se veía**. La cajita seguía mostrando `20`, el eco desaparecía y hacia afuera
el valor pasaba a `''`, así que lo que la persona tenía delante era un encuentro
cargado y lo que el formulario tenía era un encuentro **sin fecha**. De los tres
finales posibles —rechazar, convertir, avisar— elegía un cuarto: ninguno.

**Lo que se decide.** La cajita de la hora interpreta lo tipeado cuando los dos
dígitos están puestos: `0` y `13..23` se leen como hora de 24 y se convierten al
reloj de 12 con su meridiano (`20` → `8` + PM). La regla vive en
`horaTipeadaEn12` (`src/lib/formatoDeHora.ts`), pura y con test.

Tres bordes, y cada uno es una mitad de la decisión:

- **Espera al segundo dígito.** Con uno solo no hay nada que interpretar todavía:
  convertir el `0` de `05` en `12 AM` le comería el lugar al `5` siguiente, porque
  la cajita admite dos dígitos y nada más.
- **El meridiano solo se pisa cuando el número no es una hora de reloj.** `20` es
  PM y no tiene otra lectura; `10` sí la tiene, y quien tenía PM elegido y retipea
  la hora quiere las diez de la noche. Mudarlo a la mañana sería la misma clase de
  cambio silencioso que este ítem viene a cerrar.
- **`24..99` queda como está.** No es una hora en otro formato, es un typo, y no
  hay a qué convertirlo: el campo no compone y el schema lo cobra como fecha
  faltante, que es el comportamiento de siempre.

**`dePiezas` sigue siendo estricta**, y eso no contradice lo anterior: la
interpretación ocurre **en la entrada**, una sola vez y con el texto completo. Si
además compusiera adivinando, habría dos lugares leyendo la misma tecla y cuál
gana dependería del orden.

**Lo que no cambia:** el dato. Las cuatro piezas siguen recomponiendo el mismo
string de `datetime-local` y de ahí sale el mismo `Timestamp` (trampa 1).

---

## D-810 · El publicador crea etiquetas por una callable que verifica el array, y la regla de `/opciones` no se abre

**B-893, 2026-09-23.** Pedido del dueño: «las etiquetas nuevas entran sin
aprobar». El publicador no podía crear etiquetas en absoluto desde B-888 —el
panel no le ofrecía «Otro…» y el guardado salteaba el alta— porque
`/opciones/{campo}` es un documento compartido por todo el sitio y **las reglas
no pueden inspeccionar qué elemento del array `valores` cambió**: darle `write`
era darle «reescribir la taxonomía entera». Y `aprobada: false` sola no
alcanzaba como salvaguarda, porque la misma escritura podía pisar el resto.

**Decisión: camino 1 del ítem.** Una Cloud Function v2 `onCall`,
`crearOpcionDelPanel` (`functions/alta-de-opcion-trigger.js`), con
`enforceAppCheck: true`. Exige claim `publicador` o `admin`, valida contra una
lista blanca de campos, deriva el slug con el `slugify` compartido, y en una
transacción del Admin SDK corre la transformación del alta y **verifica el
resultado** (`cambioInesperado`) antes de escribir: lo único distinto puede ser
un elemento agregado con `aprobada: false`, `usos: 1`, `fijo: false`, `orden: 99`
y la huella de quien llama, o el `usos + 1` de uno que ya existía (con la
aprobación por reuso de B-29 cuando la tipea otra cuenta). La regla sigue en
`allow write: if esAdmin()`.

**Alternativa descartada: el camino 2** (una colección `/opciones-propuestas`,
un documento por etiqueta, verificable por reglas). Cuesta más de panel —una
bandeja en la pantalla de taxonomías y un «mover al array» del admin— y deja la
etiqueta **afuera** del desplegable de quien la creó hasta que alguien la
mueva. Con el camino 1 la etiqueta ya está en el array, marcada, y toda la
maquinaria de aprobación que existía (`estaAprobada`, `opcionesVisibles`,
`aprobarOpcion`, el contador de pendientes, `opciones:aprobar`) sirve tal cual.

**Una transformación, dos puertas.** El alta del admin (`upsertOpcion`) y la de
la callable corren el mismo `valoresConLaEtiqueta`, que se mudó a
`functions/alta-de-opcion.js` junto con `estaAprobada` y `elReusoLaAprueba`;
`huellaCreador` y `etiquetaPresentable` bajaron a `functions/` con fachadas en
`src/` (D-20). La única diferencia entre las dos puertas es `aprobada`, que la
transformación recibe **sin default** a propósito.

**La verificación mira el resultado, no la transformación.** Recalcular lo mismo
para compararlo aprobaría cualquier bug de la transformación. Por eso
`cambioInesperado` enumera lo permitido —largo, elementos ajenos idénticos,
claves exactas del nuevo— y rechaza también un documento con el slug repetido.

**No puede fallar en silencio.** El guardado del publicador llama a la callable
etiqueta por etiqueta, cada una con su `try`; lo que no se confirma sale en
`etiquetasSinRegistrar` y lo pinta el aviso de B-177, que para ese rol no ofrece
«Ir a Opciones» (no ve esa pantalla) y dice cómo reintentar.

**`PERMISOS` gana `creaEtiquetas`**, separado de `escribeTaxonomias`: el
publicador crea pero no escribe el documento. Con los dos datos en uno, un rol
futuro que no deba crear nada obligaría a elegir entre romperle el panel al
publicador o abrirle la puerta al nuevo.

**Lo que no se hizo:** los `usos` de lo que el publicador **elige** del
desplegable siguen sin contar. Es el mismo camino (la callable, verificando que
solo cambian contadores) y no entraba en el pedido.

**Frenos al volumen:** App Check, `maxInstances: 5`, 80 caracteres por etiqueta
y 25 pendientes propias por campo (`TOPE_DE_PENDIENTES_POR_CUENTA`). Sin el
último, una sesión de publicador con un script engordaría un documento que se
lee en cada formulario y en cada build hasta el límite de 1 MiB.

**Lo que ningún test en CI ejecuta:** el `onCall` en sí (el CI no levanta el
emulador de Functions, D-660). La decisión es pura (`tests/alta-de-opcion.test.ts`),
la transacción corre contra el emulador de Firestore con el Admin SDK
(`tests/alta-de-opcion.integracion.test.ts`), y lo que queda —App Check, el
orden de los portones, el nombre y la región que usa el panel— se afirma sobre el
fuente (`tests/alta-de-opcion-callable.test.ts`).


## D-811 · El reuso aprueba una etiqueta solo si quien la reusa es admin

**DEC-15, 2026-09-23.** Decisión del dueño: la recomendada. B-29 aprobaba una
etiqueta pendiente cuando la tipeaba **otra** cuenta, y se decidió con «dos
cuentas de confianza». Desde B-893 el publicador crea etiquetas (D-810), y con
esa regla dos publicadores —o una persona con dos cuentas— publicaban
vocabulario al `events.json`, a los chips y, en `tipo`, `barrio` y `ciudad`, a un
hub indexado y al sitemap, sin que lo viera nadie.

**La regla nueva:** el reuso aprueba solo si quien reusa es admin
(`elAltaLaAprueba`). La señal es `alta.aprobada`, que ya era la única diferencia
entre los dos caminos (`true` desde `upsertOpcion`, B-131; `false` desde la
callable). No hace falta guardar el rol del creador: lo que crea el admin ya nace
aprobado, así que una pendiente siempre la creó un publicador, y «una de las dos
cuentas es admin» es lo mismo que «quien reusa es admin».

**El costo aceptado:** un barrio real que tipean dos publicadores espera la
aprobación del admin. El contador de pendientes de Opciones ya lo muestra.

**Dónde vive:** en la transformación (`valoresConLaEtiqueta`) **y** en la
verificación (`cambioInesperado`): si la callable intentara escribir una
aprobación por reuso desde el alta del publicador, la verificación la rechaza.

## D-820 · La verificación de App Check es un estado del panel, con umbral, y el fallo de guardado la usa para clasificar

**B-930, 2026-09-23.** Con App Check exigido en Firestore, un navegador que no
consigue token recibe `unavailable`, lo mismo que un wifi caído, y ni el error ni
`activarAppCheck` —que a propósito no propaga nada— dejaban rastro de cuál de las
dos cosas había pasado.

1. **Pedir el token al arrancar el panel, con un umbral de 10 s.** El umbral no
   es opcional: con el script de reCAPTCHA bloqueado, el `getToken` del SDK espera
   un widget que nunca se inicializa y no rechaza jamás. Si el token llega después
   del umbral, el cartel se va.
2. **Un store de módulo** (`verificacionDelNavegador.ts`, mismo patrón que
   `formulario-sucio.ts`) y no un contexto de React, porque el dato lo consulta el
   clasificador de fallos que usan diecisiete pantallas. El store no importa
   ningún SDK, porque lo importa `analytics-eventos.ts`, que también carga el
   sitio público.
3. **Un motivo nuevo en el vocabulario cerrado (`verificacion`)**, en vez de solo
   cambiar el texto en `fallosDelPanel.ts`: cambiar solo el texto dejaba la
   métrica diciendo `red` y el cartel otra cosa (clase de B-88). Por eso
   `clasificarFalloGuardado` lee el store por defecto: los dos consumidores llaman
   sin pasar nada y no pueden separarse.
4. **Solo `sin-verificar` cambia la clasificación.** Mientras el token está en
   camino (`verificando`, como mucho diez segundos), un `unavailable` es más
   probablemente la red.
5. **`sin-clave` no avisa.** Es una configuración incompleta del deploy, y
   recargar o probar en incógnito no la resuelven; ya tiene su `console.warn`.

**Descartado:** que `activarAppCheck` tire (dejaría el login en blanco); esperar
al primer guardado para pedir el token (es tarde: la persona ya cargó media
actividad); un cartel que se pueda cerrar (mientras no hay token no funciona nada
del panel, y cerrarlo por reflejo deja a la persona frente a errores que no
entiende).

---

## D-890 · El original de una aceptada que sobra se borra en el barrido diario, no en un trigger sobre `/actividades`

**B-1370, 2026-09-24.** Cuando una propuesta con foto pasa a `aceptada` y la
actividad todavía no tiene copia, `borrarImagenAlCerrar` conserva el original
(`sin-copia`), y eso sigue siendo lo correcto. Lo que faltaba era volver a mirar
cuando la foto se sube a mano después: la aceptada no vence y ningún barrido
recorría `propuestas/`, así que la foto de un tercero quedaba para siempre. Pasó
en los dos casos de B-1322.

**Qué se borra, y qué no.** Solo el caso `con-copia-con-original`: la propuesta
está `aceptada`, su `revision.actividadId` apunta a una actividad con una imagen
propia **viva** en `imagenes/`, y el original sigue en el bucket. Es la condición
exacta con la que la transición ya borraba, evaluada después. Los demás casos
—actividad sin foto, copia rota, solo links de afuera, sin actividad— **no** se
tocan: ahí borrar puede ser perder la única copia, y eso sigue siendo la salida 3
de B-871, que espera una decisión del dueño.

**Dónde.** En `borrarPropuestasVencidas`, después de la retención y en su
`finally`. Se descartó reintentar `borrarOriginalAlAceptar` desde un trigger
sobre `/actividades` cuando la galería gana su primera imagen propia:

1. **La actividad no sabe de qué propuesta salió.** El trigger tendría que hacer
   una query inversa por `revision.actividadId` en cada escritura de cada
   actividad, para un caso que pasó dos veces.
2. **Sería el tercer `onDocumentWritten` sobre `/actividades`** (ya están el sync
   de Calendar y el historial) y otra pieza a un write-back de distancia de la
   trampa 3 (§7.1). El barrido solo borra un objeto bajo `propuestas/`: emite
   `onObjectDeleted`, que nada escucha, y no escribe ningún documento.
3. **La corrida diaria ya existe**, ya corre con `storage.objects.delete` y ya lee
   `/propuestas` con `select` acotado. Un día de demora sobre una foto que ya
   estaba duplicada no le cambia nada a nadie.

**Cómo, con lo que ya existía.** Se entra por el bucket (lista `propuestas/`,
busca de a 30 por `in` los documentos que nombran esos objetos), así que el costo
crece con los flyers vivos y no con el archivo histórico, que es lo que dejó a
`relevarFlyeresSinPlazo` fuera del camino diario (B-865). La clasificación es
`clasificarAceptadas`, **movida** del script de B-1322 a `functions/propuestas.js`
para que el informe y la Function digan lo mismo (D-88; al revés no se podía,
porque `functions/` no importa ni `scripts/` ni `src/`, D-20). El borrado es
`borrarOriginalAlAceptar`, que vuelve a verificar la copia en el documento y en
el bucket: no hay una segunda verificación. Antes, una relectura de la propuesta
con máscara exige que siga `aceptada`, con el mismo original y la misma actividad.

**Lo que no cubre.** La ventana entre esa verificación y el `delete` es de un
viaje de ida y vuelta, y Storage no tiene precondición. El peor caso es el de
siempre en ese orden: dos copias de la misma foto hasta la corrida siguiente.

---

## D-895 · Qué de `functions/` arrastra Hosting se deriva del árbol, no se enumera ni se invierte

**B-1241, 2026-09-24.** El `awk` de `que-deployar.sh` era una lista blanca dentro
de la lista negra del hosting, y se quedó corta en silencio: veía 4 de 10
archivos. Había dos salidas: derivarla de los imports, o invertirla (solo
`*-trigger.js`, `index.js` y `package*.json` no afectan).

**Se eligió derivar.** Invertir haría que `imagenes.js`, `reportes.js` y los demás
que solo usa la Function volvieran a republicar el sitio en cada cambio: un
deploy de más, inofensivo pero mentiroso, el mismo argumento de B-215.

La derivación busca **literales** de ruta relativa con `grep` y no parsea
imports: sobrar (un comentario que cite `'../../functions/x.js'`) es el error
barato, y así el `new URL(` de los alias entra aunque esté partido en líneas. Sin
`src/` a la vista, todo `functions/` cuenta. La red no es una lista que haya que
mantener: es un segundo recorrido de los imports, escrito de otra manera en
`tests/que-deployar.test.ts`, que tiene que quedar contenido en lo que el script ve.

## D-900 · El Instagram que no se reconoce se avisa con un cartel, y el cartel no frena

> **Nota de B-1541 (2026-09-24):** «las cuatro guías, que sí frenan el publicado» se lee «que frenan todo guardado»: el schema y `firestore.rules` rechazan la forma en cualquier escritura, no solo al publicar.

**B-1190, 2026-09-24. El dueño tomó la opción recomendada.**

D-767 decidió «no frenar», no «no avisar». Hasta acá, lo único que delataba un
valor que `handleInstagram` no reconoce era que el campo no cambiaba, y desde
B-1144 eso se lee al revés: con un campo que se corrige solo, «quedó como lo
pegué» parece «ya estaba bien». Y ese valor sale crudo al pie del posteo para
redes (B-1142).

**La decisión:** debajo de los dos campos de Instagram de «Quién» aparece «No lo
reconocimos como una cuenta de Instagram: se va a publicar tal cual» cuando el
valor no está vacío y `handleInstagram` devuelve `null` — la condición de
`conHandle` dada vuelta: lo que se va a guardar y publicar tal cual.

**Tres detalles que son parte de la decisión, no del estilo:**

- **No es un `error` de `Campo`.** Si lo fuera, marcaría `data-campo-con-error` y
  el scroll de B-184 lo trataría como rechazo del guardado: sería frenar por la
  puerta de atrás, que es lo que D-767 no quiere.
- **`role="status"`, no `alert`.** El cartel aparece también al abrir una
  actividad que ya lo tenía guardado, y un `alert` al montar interrumpe al lector
  de pantalla por algo que nadie acaba de hacer.
- **No aparece mientras se tipea**, por el mismo argumento por el que el saneo va
  en el `onBlur`: a medio escribir el valor todavía no es nada.

**Lo que no cambia:** el criterio distinto del de las cuatro guías, que sí frenan
el publicado, sigue siendo el costo aceptado de D-767. Que los criterios de
Instagram del repo no estén en una misma tabla sigue siendo B-1191.

**Dónde:** `src/components/admin/formulario/SeccionQuien.tsx` (`AvisoInstagram`),
`tests/seccionQuien.render.test.tsx`.

## D-910 · La marca de «publicada alguna vez» de los directorios va en el trigger de rebuild, no en una Function propia

**B-905, 2026-09-24.** B-905 pedía el trigger que prende `publicadaAlgunaVez` en
`/librerias`, y las otras tres colecciones de la Guía (`/suscripciones`,
`/lugares`, `/bibliotecas`) tenían el mismo hueco. Cada una ya tiene un
`onDocumentWritten` sobre su path: el rebuild de B-901/B-832/B-833/B-960.

**Decisión.** La marca se escribe adentro de esos cuatro handlers, antes del `if`
del rebuild y afuera de él, con `faltaMarcarPublicada` (`functions/historial.js`)
y `marcarPublicada(db, id, coleccion)` (`functions/marca-de-publicada.js`), las
mismas que usa `syncCalendar`.

**Por qué.**

- Es el patrón de B-285, que la puso en `syncCalendar`, el trigger que ya existía
  sobre `actividades/{id}`.
- Dos `onDocumentWritten` sobre el mismo path son dos handlers del mismo evento
  (B-89) y costarían dos invocaciones por escritura.
- La guarda del rebuild ya excluía el campo, así que el write-back no cuesta un
  build, y en la segunda pasada la marca ya está en `true` y no se reescribe
  (trampa 3).

**Descartado.** Cuatro Functions `marcarPublicada*` nuevas: el doble de
invocaciones y cuatro exports más en `index.js` para el mismo efecto. Y extraer el
bloque a un helper compartido: el chequeo de B-83 es textual sobre cada cuerpo y
dejaría de verlo. Por eso el bloque se repite, y el cableado por colección lo ata
`tests/directorios-publicada-alguna-vez.test.ts`.

## D-911 · `slugBloqueado` suma la marca y el estado con `||`, como la regla

**B-905, 2026-09-24.** `slugBloqueado` (`src/lib/directorios.ts`) contestaba
`publicadaAlgunaVez ?? estado === 'publicado'`, y `slugDe*Congelado`
(`firestore.rules`) contesta `marca == true || estado == 'publicado'`. La
diferencia estaba documentada como «un documento imposible» (`publicado` con la
marca en `false`). Con el trigger escrito dejó de serlo: el `create` acepta la
marca en `false`, y entre la publicación y el write-back —o si el write-back
falla— esa ficha existe.

**Decisión.** `slugBloqueado = publicadaAlgunaVez === true || estado === 'publicado'`.

**Por qué.** Con el `??` el formulario ofrecía editar el slug y la regla
rechazaba el guardado entero: el candado de verdad aguantaba, pero el panel
prometía algo que no podía cumplir. Con el `||` las dos mitades contestan lo
mismo, y falla cerrado, que es la dirección correcta cuando está en juego una URL
indexada.

## D-915 · La Guía entra al pie con una fila y al 404 sección por sección, y solo las que tienen fichas

**B-900, 2026-09-24.** El § 2.1 del inventario pedía la Guía en el pie («los
mismos destinos») y en el 404 («el 404 sugiere secciones; hay tres más»). Son
cuatro secciones, y cualquiera puede existir con cero fichas publicadas: su
listado lo dice sin mentir, pero no es una respuesta para quien acaba de caer en
un 404.

**Decisión.** El pie gana **una** fila, «Guía», a `/guia`. El 404 gana un grupo
«En la Guía» con cada sección que cumple **las dos** condiciones: `disponible` en
`DIRECTORIOS` y listado no vacío. La página recibe `fichasPorDirectorio()`, un
`Record<IdDirectorio, number>`, y no las `vistaDe*`.

**Por qué.** El pie se dibuja en todas las páginas y no puede saber si una sección
tiene fichas sin leer los datos en cada una; `/guia` siempre tiene algo que decir,
así que es el único destino de la Guía que el pie puede ofrecer sin mirar datos.
Cuatro filas serían además una segunda copia de `DIRECTORIOS`, escrita a mano. El
404 sí lee datos y aplica el mismo recorte que su tira ya aplica a los hubs
vacíos: un enlace desde una página de error tiene que llevar a algo. Los conteos
deciden y no se dicen, y un contador no puede publicar un campo de una ficha
porque no lo tiene: la lista blanca de la página crece en un símbolo que no
amplía lo que ve.

**Descartado.** Una fila por sección en el pie. Importar las cuatro `vistaDe*` en
el 404, que decide lo mismo recibiendo las fichas enteras.

## D-925 · La forma del `Organization` del sitio

**B-1122, 2026-09-24.** Va en `/contacto` (§5.5 de `12-sitio-publico.md`) y lleva
las cuatro propiedades del diseño —`name`, `url`, `logo`, `sameAs`— más un `@id`
(`{SITIO}/#organizacion`) para que un nodo futuro (`publisher`, por ejemplo) lo
cite sin repetirlo. Nada más, y cada descarte tiene motivo:

- **`logo` es `marca-512.png`, no `compartir.png`**: el `og:image` es un
  rectángulo con fondo para el preview de un chat; un logo es cuadrado y la marca
  sola. Google pide ≥112×112.
- **`sameAs` son solo perfiles externos que el sitio enlaza como propios**
  (Instagram con `rel="me"` en el pie, Cafecito en `/apoyar`). Ninguna página del
  propio sitio —es identidad, y sería circular— y tampoco el calendario público,
  que es un producto del sitio y no un perfil. Salen de `enlaces.ts`: una URL
  copiada es la que queda vieja cuando la cuenta cambia (ya pasó con Instagram).
- **Sin `funder` ni `potentialAction: DonateAction`** (B-785): el primero va al
  revés y el segundo contradiría la prosa de `/apoyar`.
- **Sin `email` ni `contactPoint`**: la casilla ya está en los `mailto:` de la
  página y el diseño no la pide; en el marcado sería una copia más para cosechar
  sin nada que un buscador use.

Vive en `contactoDelSitio.ts` y no en `identidad.ts`: aquél ya importa
`enlaces.ts`/`rutasPublicas.ts`, y meterlos en `identidad.ts` los arrastraría al
bundle del panel (B-841).

## D-930 · Convertir no escribe la actividad, pero sí marca la propuesta `en-revision`

**B-866, 2026-09-24. El dueño tomó la opción que el ítem recomendaba.**

**El problema.** D-600 decía que «Convertir» no escribe nada hasta que la
actividad se guarda. Abrir el formulario sobre una propuesta vieja no movía su
`revision.en`, y la precondición de B-864 no tenía versión nueva contra la cual
proteger: el barrido de retención (B-844) se la podía llevar con el formulario
abierto. La actividad se guardaba y la propuesta —la prueba de qué se pidió, §4.3
del PRD— desaparecía. La ventana no eran los segundos de una corrida sino todo el
tiempo que el formulario quedara abierto.

**Lo elegido: abrir la conversión de una `nueva` la pasa a `en-revision`**, que es
literalmente lo que está pasando.

| | Convertir no escribe nada (D-600 original) | **Convertir marca `en-revision`** |
|---|---|---|
| El plazo de retención | no se renueva | se renueva (`revision.en`) |
| Carrera con el barrido | la propuesta se pierde | la precondición de B-864 la salva |
| El riesgo que D-600 argumenta (una `aceptada` que apunta a una actividad inexistente) | no existe | **tampoco existe**: `en-revision` no dice que se aceptó nada |
| Conversión abandonada | nada | la propuesta queda «la estoy mirando», se ve en la bandeja y es reversible |

**Lo que D-600 protegía nunca fue «no escribir»**, sino no escribir una
**aceptación** sin la actividad detrás. La marca no toca eso, así que D-600 se
corrige de alcance y no se revierte.

**Lo que esto obliga:**

- **Solo la `nueva`.** La `en-revision` ya está ahí y `revisionValida()` exige
  mover el estado; la `rechazada` se convierte sin reabrirla, porque reabrirla
  sería una decisión que nadie tomó. Lo que queda descubierto es **B-1460**, que
  desde el mismo día se avisa en el formulario: D-945.
- **La marca no bloquea.** Si falla, la conversión sigue y el formulario lo avisa:
  cortar el trabajo del admin por una protección contra un caso raro cambia un
  riesgo chico por uno seguro.
- **La regla no cambió**: no tiene grafo de transiciones y ya aceptaba
  `nueva → en-revision → aceptada`.

## D-935 · El contador de precios para revisar muestra solo esas fichas, y no prende «Ver publicadas y descartadas»

**B-1411, 2026-09-24.** Tocar el contador cambia la lista a exactamente las fichas
con `pideRevision`, de cualquier estado. Descartado: prender la casilla, que deja
las fichas con aviso mezcladas entre todas las publicadas; y sumarlas siempre a
las pendientes, que cambia qué muestra la bandeja por defecto. El contador cuenta
sobre **todas** las fichas y no sobre las visibles: si no, contaría cero justo en
el caso de la ficha publicada, que es el que existe para atrapar. Si todas se
confirman mientras está apretado, se apaga solo, para que no quede una lista
vacía sin salida.

## D-936 · La bandeja no lee fechas: `pideRevision` llega como campo de `FichaDeDirectorio`

**B-1411, 2026-09-24.** Lo calcula cada panel al armar la lista, con el mismo
`ahora` del render. Es la regla «un control compartido recibe, no importa»:
`DirectorioPanel` sigue sin saber qué dato es cada uno (precio o costo de
asociarse). Lo mismo con `AvisoDePrecioViejo.sinFecha`: lo calcula quien llama.

## D-945 · Convertir una propuesta a punto de vencer sin marca se avisa, no se renueva

**B-1460, 2026-09-24. El dueño tomó la salida que no afloja la regla.** D-930
marca solo la `nueva`. La `en-revision` y la `rechazada` se convierten sin
moverse, así que una vieja se la puede llevar el barrido con el formulario
abierto.

| | Un «toque» que renueve `revision.en` sin mover el estado | **Avisar en el formulario** |
|---|---|---|
| La regla | se afloja el `hasAny(['estado'])` que D-600 defendió | **queda como está** |
| La ventana | se cierra | queda, pero dicha, y la cierra guardar (aunque sea en borrador) |

**Lo elegido:** si a la propuesta le queda menos de un día (`caducaEn` < 1), la
conversión suma un aviso primero en la lista.

**Por qué un día y no la semana de la ficha:** el barrido corre cada 24 horas.
Con un día entero de margen la próxima corrida no la toca, así que antes de eso el
aviso repetiría la ficha y se volvería cartel (D-273).

**Lo que esto obliga:**

- Un solo cálculo: el aviso sale de `caducaEn` y `avisoDeCaducidad`, y el test lo
  cruza contra `decidirRetencion`.
- La salida depende del estado. Las dos se salvan guardando; la `rechazada`
  además puede reabrirse. La `en-revision` no: «Rechazar» sería decidir algo para
  ganar tiempo, y borra la foto. El aviso no lo aconseja (B-1490). Desde B-1490
  la `en-revision` tiene «Volver a sin mirar» y el aviso lo ofrece: D-1000.

## D-950 · El clic del banner de ciudad: vocabulario cerrado copiado, y el handler en el componente

**B-963, 2026-09-24.** `clic_banner_ciudad` lleva un solo parámetro, `ciudad`, con
saneador `enum` sobre `CIUDADES_CON_BANNER` (`analyticsSitio.ts`), una copia de
las ciudades de `BANNERS_DE_CIUDAD`. El `onClick` vive en `BannerDeCiudad.tsx`.

- **`enum` y no `lista-slugs`:** `FORMATO_SLUG` aceptaría cualquier palabra en
  minúscula, y la ciudad válida es solo una que tenga banner. Fuera de vocabulario
  llega como `ciudad=otro`.
- **Ni destino ni nombre:** los dos son función de la ciudad (un banner por
  ciudad), y el destino es lo que «Clics salientes» apagado en GA4 (B-480) existe
  para no mandar.
- **Copia y no import:** `analyticsSitio.ts` carga en todas las páginas, e
  importarlo traería los banners y `slugDeCiudad` a cada una. La red es un test de
  igualdad en las dos direcciones.
- **Handler en el componente, al revés que el tríptico (B-601):** aquel lo pintan
  el build y la island; este lo monta solo la island, detrás de `indice`.

**Cuándo revisarlo.** Si el banner pasa a pintarse también desde el build, el
handler se muda a una prop, como el del tríptico. Si se agrega una segunda
ciudad, va también a `CIUDADES_CON_BANNER` (el test lo exige).

## D-960 · La reescritura de eventos desactualizados es un flag aparte, `--reescribir`

**B-631, 2026-09-24.** Recrear con `--reparar` un evento que Calendar dice que no
está repone algo que falta. Reescribir uno que está le cambia el título o la
descripción a quien ya lo tiene agendado, que es justo lo que D-95 evita hacer en
silencio. Colgarlo de `--reparar` haría que quien ya usaba ese flag para los
borrados empiece a reescribir eventos sin haberlo pedido. Por eso es un flag
explícito, que se decide viendo el reporte de solo lectura; con los dos flags, las
reescrituras van después de las recreaciones. Descartado: reescribir siempre que
se pase `--reparar` (el parche original del BACKLOG).

## D-965 · El campo secundario de una cáscara se colapsa a `''` en la salida, sin trimear el texto

**B-891, 2026-09-24.** En `libroPublico` y en el view-model del detalle, un
`autor` de solo espacios sale `''` y no como estaba escrito —y desde B-1530 el
evento de Calendar hace la misma pregunta—. No es trimear: el valor que tiene
texto sale tal cual (B-885), y solo cambia la respuesta a «¿hay autor?», que el
consumidor ya sabía no pintar con `''`. Descartado: recortar el texto al emitir;
el sitio y el evento de Calendar dirían cosas distintas, y la raíz —escribir
`parsed.data`— sigue siendo la decisión abierta de B-891.

## D-985 · El destino de una inscripción por DM se deriva al mostrar, y solo con esa vía

**B-1540, 2026-09-24. Opción (a) del ítem.** `inscripcion.destino` con `via: 'dm'`
es una cuenta de Instagram —la ficha pública ya lo leía así
(`accionDeInscripcion`)— pero se guardaba sin criterio y el texto para redes y el
evento de Calendar lo concatenaban crudo.

**La decisión:** las salidas lo derivan con `arrobaInstagram` al mostrar, como
D-763 hizo con el organizador en Calendar y B-1142 en el posteo. No se reescribe
el documento ni se sanea al cargar (la opción (b)).

**Por qué solo con `dm`:** el destino es polimórfico. Con WhatsApp es un teléfono,
y `1155556666` pasa el alfabeto de Instagram; con formulario puede ser
`casa.brandon`. Derivar sin mirar la vía publicaría una arroba que nadie escribió,
y en un posteo la arroba menciona y notifica a esa cuenta.

**Por qué no la (b):** sanear al cargar deja el dato limpio solo en las fichas que
se editen después, así que las salidas igual tendrían que derivar para las viejas;
y como la vía se puede cambiar después de cargar el destino, `formADocumento`
tendría que decidir sobre un par de campos.

**Costo:** ninguno en Calendar: `mismoEvento` compara dos recálculos con el mismo
código, así que el deploy no reescribe los eventos ya publicados.

## D-990 · `/guia` entró al sitemap con filas en camino, y `/proponer` no: el criterio es si la página rebota

**B-835, tajada 2 paso 13 (2026-09-11). Escrita en B-899, 2026-09-24.** `/guia`
entró al sitemap el día que nació, cuando ninguno de sus directorios existía y sus
filas decían «en camino». En esa misma tanda, `/proponer` estaba **afuera**.

**La decisión:** una página entra al sitemap si no promete nada que no cumpla, y no
depende de si su contenido ya está completo. Una fila que dice «en camino» y no
linkea no promete ningún camino. Un formulario que no puede recibir nada, sí:
`/proponer` rebotaba hasta que las reglas aceptaron escrituras anónimas, y entró el
2026-09-11 (B-896), cuando dejó de rebotar.

**Por qué no es una página vacía.** El criterio de los hubs (B-108) y de
`/mis-favoritos` (B-848) deja afuera la página que no tiene nada que decir y
compite con las que sí. `/guia` contesta una pregunta —«¿esta agenda tiene algo más
que actividades?»— y la contesta igual con cero secciones que con cuatro.

**Descartado:** esconder las filas que todavía no existían: una página con una sola
fila no se lee como un índice sino como una sección a medio hacer.

**Hoy** las cuatro filas linkean. El criterio sigue valiendo para lo que venga: las
rutas de cada directorio entran al sitemap **derivadas** de
`directoriosDisponibles()`, y no escritas a mano.

## D-991 · La bandeja de los directorios recibe las fichas: no las lee

**B-834, tajada 2 paso 12. Escrita en B-899, 2026-09-24.** `DirectorioPanel` es una
sola pantalla para los cuatro directorios. **Recibe** las fichas por props, ya
mapeadas a `FichaDeDirectorio`, y no llama a ninguna lectura de Firestore: el
`onSnapshot` y las escrituras son de la capa de cada entidad y de su panel.

**Por qué.** Es § «Un control compartido recibe, no importa» de `05-patrones.md`.
Si la bandeja llamara a `observarLibrerias()`, dejaría de ser la de los cuatro
directorios y pasaría a ser la de librerías con un `if`. Lo que cambia entre
entidades entra como función (`detalle`) y no como lista de campos. Y recibiendo,
la pantalla se monta en los tests con fichas literales, sin Firestore ni sesión.

**Lo que se desprende:** D-936 (`pideRevision` llega calculado) es este mismo
criterio aplicado a un campo. Y los botones salen de recorrer `TRANSICIONES`
(`lib/directorios.ts`), no de un `if` en el JSX.

## D-995 · «Abrir el enlace» es `click` con el botón principal o `auxclick` con el del medio, y un solo módulo lo decide

**B-1501, 2026-09-24.** Los tres eventos propios que miden un enlace
(`clic_triptico`, `clic_banner_ciudad`, `clic_inscripcion`) usan `abreElEnlace` /
`alAbrirEnlace` de `src/lib/clicQueAbre.ts`.

- **El del medio sí, el derecho no.** El derecho también dispara `auxclick`
  (`button === 2`), pero abre un menú y no el enlace. Atrás y adelante (3, 4)
  tampoco cuentan.
- **`click` exige `button === 0`**: si un navegador viejo manda `click` y
  `auxclick` por la rueda, solo pasa el segundo. Un gesto, un evento. Enter y
  ctrl/cmd-clic llegan como `click` con botón 0 y cuentan.
- **Un módulo y no tres copias**, porque dos eventos hermanos que miden con
  criterios distintos son peores que el faltante. Es puro para que lo importen el
  script liso del detalle y los dos componentes sin traer nada más.
- **No cambia dónde vive cada handler** (D-950, B-601): el tríptico sigue con la
  prop, así que el HTML del build no lleva handler, y el banner lo tiene en el
  componente.

**Cuándo revisarlo.** Si se mide un cuarto enlace, usa este módulo;
`tests/clic-que-abre.test.ts` ata a los tres de hoy.

## D-1000 · «Volver a sin mirar» es un botón aparte, y la conversión no lo hace sola

**B-1490, 2026-09-24. El dueño tomó la salida recomendada.** La `en-revision` tenía
en la bandeja un solo movimiento, «Rechazar», que decide algo y borra la foto.
Ahora tiene también «Volver a sin mirar»: `en-revision → nueva`, que firma
`revision.en` y reinicia el plazo de retención.

- **La regla no cambió**, igual que en D-930 y D-945: no tiene grafo, y la
  transición mueve el estado.
- **Es un botón, no parte de convertir.** Devolver a `nueva` al abrir la
  conversión diría lo contrario de lo que pasa; D-930 sigue marcando `en-revision`.
- **Solo la `en-revision`** (`estadoAlVolverASinMirar`): la `rechazada` ya tiene
  «Reabrir».
- **El aviso de B-1460 y el botón leen la misma función**, para que el aviso no
  ofrezca una salida que la ficha no muestra.
- Descartado: aceptar el hueco (guardar en borrador lo cierra para convertir, pero
  no para la propuesta que se mira sin convertir).

## D-975 · Un encuentro cancelado conserva su evento de Calendar: cancelar es un anuncio, borrar es una corrección

**B-98, 2026-09-24. Desvío explícito del §7.3 del `CLAUDE.md`**, aprobado por el
dueño el 2026-08-26 («sí, y con el motivo de cancelación incluido»). El §7.3 decía
«`sesion.cancelada === true` → borrar ese evento»; quien tenía ese jueves agendado
lo veía desaparecer sin aviso, en el único momento en que el dato cambia después de
que la gente lo guardó. Ahora el evento se **actualiza**: `CANCELADO — ` adelante
del `summary` y «Este encuentro se canceló. / Motivo: …» como primer bloque de la
descripción, con el resto igual debajo. Vive en `construirEvento`, así que entra al
payload de la guarda anti-loop (§7.1, D-07): cancelar, descancelar o cambiar el
motivo son un `actualizar` del mismo `eventId`. Sin cambios: despublicar borra todos
los eventos, y borrar la fila borra el suyo. Un evento cancelado **no** se borra
cuando su fecha pasa: queda como registro. Descartado: `status: 'cancelled'` de la
API de Calendar, que para quien se suscribió es lo mismo que borrarlo.

## D-976 · `motivoCancelacion`: público, solo con la cancelación, sin links y fuera del índice y del JSON-LD

**B-98, 2026-09-24.** Texto libre de hasta 200 caracteres en cada sesión.
`formADocumento` escribe `null` si el encuentro no está cancelado (el formulario
conserva lo tipeado para no perderlo en un click), así un motivo viejo no reaparece
al volver a cancelar. La regla de «hay motivo» es una sola, `motivoDeCancelacion`
(`functions/calendario.js`), importada por `toPublic` (D-20). Sale al evento y a la
página de detalle; no al `events.json`, ni a redes, ni al JSON-LD, ni a la
analítica. Con página, el schema rechaza un motivo con URL o host de videollamada:
«seguimos por Zoom» es su contenido natural y va a la primera línea del evento
público (trampa 5).

## D-977 · `debeExistir` es solo «la actividad está publicada»: un cancelado sin evento también lo recibe

**B-98, 2026-09-24.** Si se cancela con la actividad en borrador y después se
publica, o si un documento anterior a B-98 tiene un cancelado sin evento, el diff le
**crea** el evento, ya anunciado como cancelado. Descartado: «solo si ya tenía
evento», que hacía depender la respuesta de la historia del documento y no de lo que
dice, y la usan cinco consumidores. `cambiaElDestino` (historial) toma como línea de
base los eventos que **existen**, no los que deberían, para no enmascarar esas
creaciones. Antes del deploy se midió que en producción no hay ningún caso (B-1571).

## D-980 · Un ✅ cierra solo si lo dice, y con dos marcadores gana el último

**B-1550, 2026-09-24.** El estado de un encabezado del BACKLOG sale de su
**último** marcador: el archivo se actualiza agregando al final, y leer el primero
es leer la foto vieja. Y un `✅` es «hecho» solo con una palabra de cierre —hecho,
cerrado, resuelto, decidido, contestado, sin efecto—; sin ella es «empezado». La
lista es de lo que cierra y no de lo que no: una palabra nueva falla a la vista (el
ítem se queda entre lo que falta), en vez de hacerlo desaparecer como pasó con el
«✅ aprobado» de B-98. Descartado: prohibir el ✅ fuera de «hecho» (depende de
acordarse) y una lista de palabras que no cierran (falla en silencio).

## D-981 · Los ids reservados se leen del archivo de coordinación de la tanda

**B-1051, 2026-09-24.** El tablero lee la sección `## Rangos` de
`/tmp/agenda-literaria-frentes.md` (o `FRENTES=ruta`) y el próximo `B-` queda por
encima de lo reservado. Anotar la reserva en la cabecera del backlog dependía de
acordarse, y un rango escrito en prosa versionada lo lee `items-referenciados.mjs`
como citas. Si el archivo no se entiende, no se inventa: un archivo viejo que quedó
solo hace saltear números —hueco, no choque—.

## D-1005 · El mapa mira ocho semanas; el día y la franja miran todo lo que queda por venir

**B-1081, 2026-09-24.** Las tres vistas del ritmo no miran la misma ventana, a
propósito. El mapa de calor es la ventana de ocho semanas desde el lunes en curso:
contesta «qué semanas de las próximas están vacías». El día de la semana y la franja
horaria se calculan sobre **todos los encuentros por venir**: «los martes están
saturados» es una afirmación sobre la oferta y no sobre dos meses. La pantalla dice
sobre qué es cada una.

«Por venir» usa `yaPaso` de `calendarioPanel.ts` —el mismo criterio de la grilla del
mes y del «Encuentros por venir» del encabezado—, y el test ata las dos sumas a ese
número. Los días de esta semana que ya pasaron entran al mapa apagados, pero **no**
salvan a la semana de estar vacía. La sección va al final de «El catálogo» y no
arriba: los avisos siguen siendo lo accionable (B-501). Sin evento de analítica
propio (D-271).

## D-1006 · El mapa de calor es una tabla, el número va en cada celda, y el contraste se mide de las clases

**B-1081, 2026-09-24.**

1. **Una `<table>` y no una grilla de `<div>`**, con `<caption>`, `<th scope="row">`
   por semana y `<th scope="col">` por día (nombre largo para lector). Es el
   equivalente accesible sin escribir una segunda vista.
2. **El color nunca informa solo** (WCAG 1.4.1): cada celda con encuentros lleva su
   número, y la leyenda dice qué cantidades pinta cada nivel.
3. **El contraste se mide de las mismas clases que pinta la celda**, no de una lista
   copiada en el test: el acento pleno va con texto blanco (la tinta ahí da 2,57:1).
   Todo el texto atenuado de la sección es `/70`: el panel usa `/50` y `/55` en otros
   lados y sobre blanco no llegan a AA (B-1630).

## D-1010 · La dirección web de una ficha de la Guía se verifica al publicar, no se reserva al crear

**B-909, 2026-09-24.** `moverX(…, 'publicado')` relee la ficha por id y rechaza si
otra ficha con el mismo slug está o estuvo publicada (`slugBloqueado`). Por qué no
`/slugs` como D-660: una ficha de la Guía no tiene URL hasta que la publica un
admin, que sí puede consultar; el alta pública no puede participar de una reserva
—el anónimo no lee la colección (D-128), así que el choque le llegaría como un
`permission-denied` que no puede corregir—; y un índice escribible por anónimos
permite acaparar nombres. Se decide contra el documento, no contra la bandeja (la
lección de D-660). Lo que acepta: dos publicaciones simultáneas del mismo slug
pasarían (B-1640).

## D-1011 · La galería de una ficha de la Guía sale por una sola función, que controla cada fila

**B-907, 2026-09-24.** Una regla no itera `imagenes`, así que la forma de cada fila
la decide la proyección: `imagenesDeFichaPublica` (`lib/imagenesDeFicha.ts`) para
las cuatro. La URL sigue con `imagenesPublicables` + `urlSegura`; `epigrafe` sale
como texto o `''`, y `ancho`/`alto` como enteros positivos o `null`. Eran cuatro
copias idénticas; la quinta se separa sin que nada falle (la clase de B-88). No
depende de que el alta pública venga sin fotos.

## D-1015 · El índice viejo se mide desde el despacho, no desde la marca

**B-886, 2026-09-24.** El reloj de la divergencia entre el `generadoEn` del
`events.json` y `despacho.cubreHasta` corre desde `disparado` (el máximo entre
`disparado` y `cubreHasta`), con la ventana de siempre y un minuto de margen entre
el reloj del runner y el de Firestore. Si se midiera desde la marca, un dispatch
retrasado por el backoff de B-21 llegaría al build con la ventana gastada y el
chequeo avisaría durante el camino normal. Lo de antes del dispatch ya tiene su
alarma (`rebuild-agotado`). Y una edición que cancela el build en curso despacha de
nuevo: mientras el dueño edita seguido, el sitio está en camino, no roto.
Descartado: comparar el contenido de cada entrada (sería rederivar `toPublic` en una
Function, la clase de B-88) y meter `cubreHasta` en la firma del issue. El aviso no
puede nombrar qué cambio falta, solo que hay uno.

## D-1020 · El projectId del emulador tiene dos dueños: Firestore lo manda el checkout, Auth lo manda el emulador vivo

**B-1201, 2026-09-24.** B-219 deriva un `projectId` por working-tree para que un
checkout no vacíe la base de otro, y funciona porque el emulador de Firestore es
multi-proyecto. El de Auth no lo es: sirve el proyecto de su `--project` de
arranque. Los dos coincidían solo si el emulador se había levantado desde el mismo
checkout. Se decide leer el proyecto del emulador vivo, pero **solo para Auth y
solo al loguear**: `proyectoDelEmuladorDeAuth()` abre una cuenta anónima por la API
REST, lee el `aud` de su token y la borra. Firestore sigue con la base del
checkout. El emulador de Firestore no compara el `aud` con el proyecto de la base,
así que un token del proyecto A autoriza escrituras en la base B. Si la sonda falla,
cae al comportamiento anterior. El precio: todos los checkouts comparten el
namespace de Auth (B-1662).

**Medido el 2026-09-24** (B-1662): con el emulador levantado desde el árbol
principal, la sonda corrida desde un worktree devolvió el `aud` del árbol principal,
y la integración entera pasó 507/507 desde el worktree. Forzando `PROJECT_ID`, salta
la guarda de B-1112.

## D-1025 · El aviso de imágenes perdidas del historial comprueba con un `<img>`, al click, y solo las propias que hoy no están

**B-852, 2026-09-24.**

- **Con un `Image` del navegador y no con `getMetadata` de Storage.** La pregunta
  es exactamente la que va a ver la persona —¿esa `url` se dibuja o da 404?— y un
  `<img>` la contesta sin meter `firebase/storage` fuera de su dueño
  `subir-imagen.ts` (B-09/D-51) y sin regla nueva. Precio aceptado: una red caída
  se lee como «no está» y da un aviso de más; como el aviso no frena nada, cuesta
  una frase. Una espera de más de 8 s se lee como «está».
- **Al elegir restaurar, no al listar.** El historial puede tener 20 versiones
  (D-42) y casi nadie restaura la galería.
- **Solo las propias (con `storagePath`) que el documento de hoy no nombra.** Las
  que están en uso no las borró el barrido, y los links de afuera no los borra.
- **Avisa y deja seguir.** Sacar las filas rotas en silencio sería restaurar algo
  distinto de lo elegido.

## D-1030 · El cierre de una tanda mira lo que la tanda agregó, no el repo entero

**B-1090 y B-1125, 2026-09-24.** `scripts/cerrar-tanda.mjs` busca ids sin entrada
solo en los commits de `base..HEAD` y en las líneas que agrega el diff, y descarta
los que ya se citaban sin entrada en la base. El repo entero ya lo barren
`items-referenciados.mjs` y `decisiones-referenciadas.mjs`; mirarlo de nuevo haría
que el cierre saliera con 1 siempre, y un chequeo que siempre falla se aprende a
saltear (B-180). `.estado/` sigue en el `.gitignore` y el cierre lo lee solo, con la
regla del último marcador (D-980). Descartado: versionar `.estado/`, y un test
bloqueante, que estaría rojo mientras la tanda está abierta.

## D-1035 · El autolink de la descripción devuelve trozos, no HTML

**B-980, 2026-09-24.** El ítem pedía «escapar primero, linkear después» y un test
del orden. Lo más seguro es no tener orden: `enlazarDescripcion` devuelve
`{tipo:'texto'|'enlace', texto, href?}[]` y la plantilla pinta `{t.texto}` y
`<a href={t.href}>`, que Astro escapa. No hay `set:html`, así que un `<script>` en la
descripción termina como texto sin que nadie tenga que acordarse. El `rel` es
`nofollow noopener noreferrer`. La puntuación final (`.,;:!?…»` y comillas) queda
afuera del link, y un `)` o `]` final también, salvo que la URL tenga su apertura
adentro (Wikipedia).

## D-1036 · El link de la reunión pegado en la descripción se reemplaza por un aviso en la página de detalle

**B-980, 2026-09-24.** D-139 dice que el detalle nunca publica `online.url`, y la
descripción era la puerta de atrás: quien carga pega el Zoom «para que lo tengan»,
y con el autolink quedaría a un clic. `sinLinksDeReunion` cambia cada token con un
host de reunión (la lista de `HOSTS_DE_REUNION` de `schema.ts`, con esquema o sin
él) o que coincida con un `online.url` de la actividad por «[el link de la reunión
lo manda quien organiza cuando te anotás]», la frase de la ayuda del sitio. Se
aplica una vez en `detalleDeActividad`, antes de `resumenDe`, así que cubre el
cuerpo, la `meta` y el JSON-LD. La lista de hosts está copiada porque `schema.ts`
no la exporta, y un test compara las dos.

> **Corregido por B-2185 y B-2190 (2026-10-19).** Aplicarlo solo en el detalle
> dejaba dos huecos. El detalle recibe la proyección, a la que `onlinePublico` ya
> le sacó la `url` privada, así que la coincidencia exacta llegaba vacía justo con
> `urlPublica: false`: ahora sanea `toPublic`, que tiene el documento entero. Y el
> `searchText` —que es la descripción normalizada y sale entero a `/events.json`—
> no pasaba por acá: ahora lo sanea `buildSearchText`, sin el aviso.

## D-1040 · Lo que se pierde en Google se avisa en una fila propia de la barra, y no frena

**B-813, 2026-09-24.** Cuando la barra ya no tiene nada que frene, aparece una fila
gris —«Se publica igual, pero en Google sale sin …»— con la foto, quién la da, la
web del organizador y el precio, cada uno como botón a su sección.

- **Fila propia y no un consejo más de `recomendaciones`.** La barra muestra un
  solo consejo; adentro de esa lista quedaba escondido detrás del flyer justo
  cuando falta la foto.
- **Aviso, no validación** (D-440, D-900): los botones de guardar siguen
  habilitados. El monto sigue opcional (B-114).
- **Solo lo que el formulario pide** (D-273): nada de tallerista en club o
  encuentro, y nada de monto donde `admiteMonto` dice que no.
- **Las condiciones son las del tablero** (D-88), y un test ata la barra al tablero
  caso por caso.

La foto aparece a la vez en esta fila y en el consejo del flyer; se aceptó porque
cada uno nombra una pérdida distinta: el consejo, la cartelera; esta fila, Google.

## D-1045 · Un hallazgo dice si es medido o leído, y uno leído no lleva la prioridad del efecto

**B-1162, 2026-09-24.** Cada hallazgo de los tres auditores dice si es `medido`
(existe una reproducción que se nombra) o `leído` (deducido del código). Uno
`leído` no sale con la prioridad que afirma el efecto: va con la de riesgo y dice
qué medición lo subiría. Medir incluye seguir la cadena desde quién **escribe** el
dato. La red recorre las fichas en disco. Descartado: que los auditores corran
tests, que rompería su contrato de solo lectura.

## D-1046 · El fan-out del formulario tiene alarma en 45, y las dos alarmas del §1.3 tienen test

**B-1073, 2026-09-24.** El 45 es uno más que el fan-out de `AdminApp.tsx` (44), el
router del panel, y deja un 32 % de aire sobre los 34 de hoy. Cuando suene se mira
qué grupo creció; si fue lo de afuera, se muda. Tienen test las dos alarmas
(fan-out y 550 significativas): no choca con B-180 porque son cifras de **un
archivo**, y solo las mueve quien lo edita.

## D-1050 · El panel separa las pasadas en una pestaña, con el criterio de `/pasadas` y una sola diferencia

**B-101, 2026-09-24. El dueño tomó la opción recomendada.** El listado del panel se
parte en «Vigentes» y «Pasadas». Descartado un filtro más detrás del botón
«Filtros»: el punto es que lo terminado no ensucie la carga del día a día sin que
nadie tenga que acordarse de prender nada, y un filtro arranca apagado. «Ya pasó»
no se reescribe (D-88): es `tieneFuturo` negado, que termina en la misma
`proximaVentana` que decide `/pasadas`, y un test lo ata contra `pasadasDelSitio`.
La única diferencia es a propósito: **sin ninguna fecha cargada, en el panel no es
una pasada** —es un borrador a medio cargar, y archivarlo lo escondería justo
mientras se lo carga—. Nada cambia de estado. La pestaña vive en `Filtros.pestana`
para sobrevivir a ir y volver de una actividad (B-955), pero **no es un filtro**:
`filtrar` no la mira y «Limpiar filtros» no la toca.

## D-1060 · «Sin fechas cargadas», y el eje «Fechas» del panel solo en «Vigentes»

**B-1720, 2026-09-24. El dueño tomó la opción recomendada.** Desde las pestañas de
D-1050, el eje «Fechas» ofrecía opciones vacías según la pestaña. La opción pasa a
llamarse «Sin fechas cargadas» (`'sin-fechas'`) y filtra por `tieneFechas`: en
«Vigentes» el resultado no cambia. El eje entero se ofrece solo en «Vigentes»,
porque en «Pasadas» ninguna de sus opciones recorta nada. Si el filtro viene puesto
desde «Vigentes», en «Pasadas» el desplegable aparece igual, para poder sacarlo: un
filtro que recorta sin que se lo vea es lo que el número del botón existe para
evitar.

## D-1061 · La barra de guardar se entera de qué campo se está tipeando escuchando el documento

**B-1700, 2026-09-24.** La variante «(lo cargado no es una dirección)» tiene que
esperar a que se salga del campo, como el cartel del Instagram (D-900), pero la
barra no es dueña del campo. La pérdida lleva su etiqueta de mientras se tipea, y la
barra escucha en `document` el `input` y el `focusout` de ese `id`. Descartado:
subir el estado a `ActividadFormulario`, que toca tres componentes y el formulario
ya está cerca de la alarma de fan-out. El costo aceptado es el acoplamiento por
`id` (`org-web`), que cobra el test de render que tipea en el formulario montado.

## D-1065 · El panel sí atenúa con opacidades, pero su piso es AA medido contra su superficie más oscura

**B-1630, 2026-09-24.** El sitio no atenúa (D-146); el panel sí puede, pero no por
debajo de 4,5:1. El piso se mide contra **la superficie clara más oscura del
panel**: el blanco de las tarjetas, el papel del `html` y cada token que el panel
use como fondo pleno, derivados del markup y no enumerados. Por qué no solo contra
el blanco: `/60` da 4,51 sobre la tarjeta y 4,43 sobre el papel de al lado. Con esta
paleta la peor es `crema` y el piso queda en `/65` (5,10). El barrido incluye
`components/campos/`. Lo que tiene que quedar abajo a propósito va en `EXCEPCIONES`,
con su porqué, y falla si queda huérfano o si en realidad pasa. `disabled:` está
exento por WCAG 1.4.3. Descartado: un número fijo escrito a mano, que mentiría con
la primera paleta nueva.

## D-1070 · `build-contra-emulador.mjs` se parte en tres cortes, y no antes de poder correrlo

**B-1072, 2026-09-24.** Medido con significativas (B-856): 3.419 líneas, 1.962 de
código y 1.306 de prosa. No se ganó el tamaño: los pasos 8i-8l son cuatro copias
del mismo esqueleto por directorio (572 líneas de código, el 29 %), y `CENTINELA` y
las canastas viven en un módulo con efectos al cargarse, así que ningún test puede
compararlas con las del barrido de vitest —«se declara en los dos» ya falló cuatro
veces—. Los cortes: la semilla como datos puros, un verificador de directorio
parametrizado, y el barrido del paso 9 como función pura (B-1760). Descartado:
partirlo sin correrlo, porque es el paso 4 del pre-push y ya estuvo rojo por su
plomería (B-217) y verde sin mirar nada (B-960).

## D-1075 · Las cuentas de test llevan la huella del checkout en el uid y en el correo, y `tokenDe()` se niega sin ella

**B-1662, 2026-09-24.** El precio que D-1020 dejó anotado: todos los checkouts
comparten el namespace de Auth. `uidDe(base)` agrega `_<huella>` y `mailDe(base)`
agrega `+<huella>` antes de la arroba, con la misma huella que la base de Firestore
(B-219). También el correo, porque el emulador no admite dos cuentas con el mismo
(medido: `auth/email-already-exists`). Falla ruidoso en vez de agregarla solo: si
`tokenDe()` la agregara, un test que compara `createdBy` contra el literal pasaría
por el motivo equivocado. Un barrido frena un literal pasado a `entrarComo` o
`tokenDe`. Queda afuera: dos corridas del **mismo** checkout siguen compartiendo
uids, como ya compartían la base.

## D-1076 · El paso 3 del gate falla nombrando lo que hay a medias; no reusa ni levanta

**B-1661 y B-1770, 2026-09-24.** `emuladores-arriba.sh` da `arriba` solo si el hub
**lista** firestore, auth y storage (medido: el hub de un `exec --only firestore`
contesta 200 con solo firestore), y escribe `a_medias` con lo que escucha cuando no
está la tanda entera. El paso 3 no puede reusar esa parte ni levantar la suya, así
que falla diciendo qué hay. Descartado: esperar a que el puerto se libere dentro
del gate, una espera sin plazo en un hook de git.

## D-1080 · Los campos de Instagram que la guarda de Calendar vigila salen de un registro atado a la tabla de docs/03

> **Nota de B-1780 (2026-09-24):** el registro se mudó a un fixture y lo recorren las tres salidas; ver D-1110.

**B-1590, 2026-09-24.** La guarda buscaba `\.instagram\b` y B-1540 mostró el caso
que eso no ve. `CAMPOS_DE_INSTAGRAM` es la lista explícita, una entrada por fila de
la tabla, con la primera celda idéntica; cada entrada dice si sale al evento o por
qué no. El test cruza registro y tabla en las dos direcciones, y la guarda acepta
solo las formas saneadas. Vive en el test porque hoy solo lo consume esta guarda.
El costo: con vía, el ternario es la única forma aceptada.

## D-1081 · El chequeo de B-85 exige la guarda declarada del barrido, y la red solo cuenta contra un margen

**B-879, 2026-09-24. Opción recomendada.** Una función programada que escribe lo
que leyó sin transacción pasaba el chequeo por no tener `fetch`. La red de un
barrido es la corrida entera: ahora pasa solo con transacción o con la guarda
declarada y sus marcas en el fuente. Una guarda `margen` con red da rojo; una
`precondicion` pasa aunque haya red, porque cubre la ventana del documento sea cual
sea el largo de la corrida. Lo que se relaja, dicho entero: la mitad de Storage de
`borrarPropuestasVencidas` sigue sin cubrir, y un `fetch` la ensancharía sin
ponerse en rojo; la forma de cerrarlo es una guarda de `generacion`.

## D-1090 · La página de error mide su canónica, no la barra

**B-1793, 2026-09-24.** `/404.html` es la única página del sitio que se sirve para
direcciones que no son suyas. La página se declara con una prop de `Base.astro`
(`direccionAjena`) y no con una detección por pathname. La prop hace dos cosas: la
medición manda `rutaCanonica(Astro.url.pathname)`, fija en el build (`/404/`), y se
emite `<meta name="referrer" content="origin">`, porque sin eso la página siguiente
recibía la dirección como `Referer` y la mandaba como `page_referrer` (la forma de
D-253). Descartado: no medir en el 404, que pierde cuántos 404 hay; y `no-referrer`,
cuando `origin` alcanza. Un test falla si aparece otra rewrite de Hosting hacia una
página del sitio.

## D-1091 · La salida de una pasada es su tipo, y dice «Más …»

**B-1794, 2026-09-24.** Sale del view-model (`masDelTipo`), con el mismo criterio que
el segundo nivel de la miga: solo si `tipoTieneHub`. Solo en pasadas: con fechas por
venir la salida sigue siendo el mes. Dice «Más talleres» y no «Ver otros talleres»
porque el plural no trae género («otros presentaciones»). Sin equivalente por
barrio: «Dónde» ya enlaza ese hub.

## D-1095 · La miniatura del gate va en la actividad de afuera, con la huella del checkout en el nombre

**B-1790, 2026-09-24.** El gate sube `miniaturas/img_zz-gate-verificar-todo-<huella>.jpg`
y la portada de la actividad de afuera de CABA apunta a su original: es la publicada
que ningún aserto de imágenes mira. La huella es la base del checkout (B-219), porque
el bucket del emulador es de la máquina: sin ella, un gate borraría la miniatura del
otro a mitad de su build. Descartado: pasarle un bucket propio al build por el
entorno, porque una variable `PUBLIC_` llega al bundle del panel.

## D-1096 · El paso 4 reusa emuladores solo si están Firestore y Storage; un Firestore solo falla nombrándolo

**B-1790, 2026-09-24.** Reusa con `arriba` o con `a_medias=firestore,storage` (el paso
4 de otro gate). Un Firestore sin Storage, o Storage sin Firestore, falla diciendo qué
hay: levantar el que falta al lado choca con el hub del otro, que es el criterio de
D-1076.

## D-1105 · Una fila del panel que ya no rige se apaga con fondo y tinta, nunca con `opacity`; y el piso se mide también sobre los tintes

**B-1750 y B-1751, 2026-09-24.** La `opacity` de un contenedor se multiplica con la
tinta de lo de adentro (`opacity-60` × `text-tinta/65` ≈ `/39`, 2,5:1), y un barrido
por línea no puede componer el árbol: por eso no se intenta componerlo, se frena la
clase. Una fila apagada lleva `claseFilaApagada` (fondo `bg-black/[0.03]` y tinta al
70), que no se multiplica. Quedan exentos `disabled:` (WCAG 1.4.3), `opacity-0`/`-100`
y lo declarado con motivo, que falla si queda huérfano. Los tintes salen del markup y
los colores de Tailwind se leen de la paleta instalada, no se copian; cada tinte
translúcido se compone sobre la base opaca más oscura. Descartado: sumar el
`opacity-NN` de las líneas con ternario al cálculo, que adivina el árbol.

## D-1110 · El registro de campos de Instagram contesta salida por salida, y el crudo a propósito se declara

> **Nota de B-1840 (2026-09-24):** los «no sale» también se verifican; ver D-1130.

**B-1780, 2026-09-24.** D-1080 dejó el registro en el test de Calendar porque era su
único consumidor, y no lo era. Ahora vive en `tests/fixtures/campos-de-instagram.ts`
y cada fila contesta las tres salidas: sale, con qué forma saneada, o por qué no.
Una salida nueva agrega una clave y obliga a contestar todas las filas. Una lectura
sin sanear pasa solo si está declarada con su motivo, como el canal en texto de la
ficha (solo sin botón) o `difusion.arrobar` en el posteo. El costo: las formas son
regex sobre el fuente, así que una reescritura equivalente da rojo hasta que se
agregue al registro.

## D-1115 · La miga del detalle apunta al hub emitido, y «Más talleres» al ofrecido

**B-1800, 2026-09-24.** Son dos enlaces al mismo `/tipo/x` y cada uno con su corte, a
propósito. «Más talleres» es una **invitación** a ver qué más hay, y mandar a alguien
a una lista vacía es mentirle: pide que el hub se ofrezca (`hubsOfrecidos`, vía
`slugsOfrecidos`, D-88). El segundo nivel del `BreadcrumbList` no invita: **describe
dónde está la página** en la jerarquía del sitio, y un hub con `noindex` sigue siendo
su padre. Con el corte de ofrecidos, la miga de una misma pasada cambiaría de dos a
tres niveles entre builds, sobre una página que no cambió. `masDelTipo` pide además
`tipoTieneHub`, para que un llamador que cruce los flags no pueda publicar un 404.

## D-1120 · Una canasta de la Guía se compara con la proyección de su colección, no con la ficha ni con el marcado

**B-1812, 2026-09-24.** La canasta del gate es de todo el archivo, y los tres
archivos de cada colección juntos publican lo que publica la proyección. La casa de
lugares es la excepción: su par es `PERMITIDO_SIN_DIRECCION`. Los `*Pendiente` no
tienen par en vitest porque los filtra la lectura del build, no la proyección.

## D-1125 · El tinte heredado se mide con dos redes: el árbol JSX para todo el panel, el DOM para los avisos

**B-1830, 2026-09-24.** Un render de todo el panel es frágil (Firestore, sesión,
decenas de ramas), y declarar el par en cada aviso se desincroniza del markup. Por
eso: el barrido del fuente lee el árbol JSX de cada archivo con el parser de
TypeScript —cubre todo el panel sin registro, pero solo dentro de un archivo y con
clases literales—, y el render de `contraste-del-arbol.render.test.tsx` monta cada
`Aviso*.tsx` y compone sobre el DOM, que ve el tinte de otro componente; un aviso
nuevo sin montar falla. Las dos redes usan una sola mecánica, porque dos copias de
la mezcla serían dos respuestas.

## D-1130 · Un «no sale» del registro de Instagram se verifica ausente por nombre propio, o dice por qué no

**B-1840, 2026-09-24.** Un `{ porque }` era una afirmación sin chequeo propio. Ahora
elige: `ausente`, nombres que el código sin comentarios de esa salida no contiene
como palabra entera (un acceso, una clave de `pick` y una desestructuración lo
nombran igual), o `sinAusente` con el motivo. Cada nombre de `ausente` tiene que
estar en la fila, para que un renombre no deje el chequeo mirando un nombre muerto.
Lo que no se puede verificar: un atributo compartido con la primera fila, y
`contacto`, que un rótulo puede decir. Descartado: buscar solo accesos `x.nombre`,
que no ve el `pick(a, ['arrobar'])`.

## D-1135 · Un solo reloj por build, y es el `generadoEn` del índice

**B-1850, 2026-09-24.** Toda salida que decide por fecha (qué ya pasó, qué mes tiene
página, qué hub se ofrece, qué entra al sitemap) lo decide con `relojDelBuild`, no
con `new Date()`. Es el `generadoEn` del índice porque ya viaja en el `events.json` y
es el que la home usa. Tres reglas: un `Date` explícito gana; el string se lee con
`instanteDeIso`, nunca con `new Date(iso)` pelado (B-602); y si no se puede leer, el
respaldo `new Date()` se toma **una vez** y se reusa. Un reloj nuevo en
`contenidoDelSitio.ts` lo frena un chequeo de fuente, y las plantillas de mes y de
`/pasadas` usan el mismo (B-1890).

## D-1140 · Un contenedor con tinte que recibe hijos se deriva del fuente y se monta con sus hijos reales

**B-1870, 2026-09-25.** Es el otro lado de D-1125: además del aviso que cae sobre el
tinte de otro, el tinte que recibe lo de otro. Entra al registro un elemento con
fondo en reposo que no es `bg-white` pleno, o cuyo `className` llama a una prop
función (el fondo lo pone quien llama), y que tiene adentro un componente, el
`children` o una prop tipada `ReactNode`. Cada caso declara qué contenedores monta y
tiene que mostrarlos en su DOM con texto adentro. Los hijos son los de verdad y no
un `<p>` de muestra: la pregunta es qué tinta traen. Descartado: una lista escrita a
mano, que se desincroniza del markup.

## D-1145 · Un `className` se mide por combinación de ramas, no juntando todas

**B-1871, 2026-09-25.** El árbol de B-1830 juntaba las clases de todas las ramas y
por eso salteaba el elemento con fondo propio: medirlo habría cruzado las ramas de un
ternario. Ahora enumera lo que el `className` puede dar: un template es un grupo y
sus tramos fijos van en todas las combinaciones; `c ? A : B` da A o B, `a && 'x'` da
`x` o nada, y `??` y `||` dan lo de cada lado. En cada combinación, la tinta en
reposo se mide contra el fondo propio o, si no hay, contra el del ancestro. Un
identificador sigue sin resolverse (lo mide el render, D-1125), y con más de 64
combinaciones vuelve a juntar todo: son límites aceptados.

## D-1150 · El publicador con ciudad carga **solo** en su ciudad, y la frontera es la regla

**B-921, 2026-09-25.** Decisión del dueño, textual: «un publicador que tiene una
ciudad asignada debería no poder publicar fuera de esa. Puede haber publicadores
generales». `dentroDeSuCiudad()` entra en el `create` y el `update` de
`/actividades`, en la rama del publicador: con `token.ciudad` no vacío, el documento
tiene que cumplir `ciudades.hasOnly([token.ciudad])` y tener ciudad en su primera
sede (D-1154). `hasOnly` y no `in`: con «su ciudad está en la lista», una actividad de
Mar del Plata **y** Rosario pasaría. Frena también los borradores. El panel lo espeja
en `src/lib/alcanceDeCiudad.ts` para avisar **antes** de guardar con un texto que dice
qué hacer, en vez del «no tenés permiso» del servidor; el espejo nunca es más
permisivo que la regla. El admin no cambia.

## D-1151 · Una actividad solo virtual se puede cargar desde una cuenta de ciudad

**B-921, 2026-09-25.** `ciudades: []` pasa `hasOnly`. Una reunión por Meet no pasa en
ninguna ciudad, así que no pasa fuera de la suya, y negarla le sacaría a una
publicadora el club que hace por Zoom, que es el uso normal.

## D-1152 · El publicador general es el claim sin `--ciudad`: carga donde sea y ve lo suyo

**B-921, 2026-09-25.** No hay un claim nuevo. **General es dónde carga, no qué ve**:
ve y edita solo lo que creó. Abrirle el catálogo entero en lectura sería entregar el
documento crudo —link de la reunión, `difusion`, uids— de todo el sitio a una cuenta
que no es admin (D-128), y nadie lo pidió. Como olvidarse el `--ciudad` ahora le
abre el país entero, el script anuncia «publicador general» antes de escribir.

## D-1153 · Lo ya cargado fuera de la ciudad no se toca: se mantiene, pero no se muda

**B-921, 2026-09-25.** En el `update`, una edición que **no cambia** `ciudades` pasa
aunque sea de otra ciudad: lo ya cargado se puede despublicar, cancelar o corregir,
pero no mudar a una tercera ciudad. No se migra ni se borra nada. El borde: un
documento anterior a B-919 **sin** `ciudades` deja de poder editarse si es de otra
ciudad hasta que corra `npm run ciudades:sembrar:prod`.

## D-1154 · Una sede sin ciudad no pasa por virtual

**B-921, 2026-09-25.** Lo encontró el `auditor-privacidad`: fuera de CABA la ciudad
no se exige, y una presencial sin ciudad daba `ciudades: []` y pasaba como virtual.
La regla exige que la primera sede sea `null` o tenga ciudad, y el panel lo exige en
**todas** las filas, que es la dirección en la que el espejo puede ser más estricto
sin que nadie se choque con un rechazo del servidor. En CABA no molesta: la ciudad se
guarda igual aunque no se pregunte (D-710).

## D-1160 · El original de una aceptada se borra a los 30 días de aceptada; el documento sigue sin vencer

**B-871, 2026-09-25, contestada por el dueño.** El original que `borrarImagenAlCerrar`
no borró en la transición —porque no había copia verificada (`sin-copia`,
`copia-sin-objeto`, `sin-actividad`), porque el borrado falló, o porque la
propuesta ya estaba aceptada antes del deploy— se queda **30 días desde
`revision.en`** y después se borra, aunque la actividad siga sin imagen. Conservar
a propósito no es conservar para siempre: el plazo es para decidir si la foto se
usa (subirla a la actividad, y entonces B-1370 borra el original al día
siguiente). Pasado el plazo **se acepta perder la foto**. El documento no se toca:
`RETENCION_POR_ESTADO.aceptada` sigue en `null` porque el contacto sirve para
repreguntar por una actividad publicada. El reloj es `revision.en` a secas, sin
caer a `creadoEn`, y **sin fecha legible no se borra** (falla cerrado, como la
rechazada): va a `aRevisar` como `aceptada-sin-fecha-legible`. Es «el mismo plazo
que la rechazada» en número, pero es otra constante (`MARGEN_DEL_ORIGINAL_ACEPTADO_MS`),
por el criterio de `MARGEN_SIN_TOCAR_MS`: una es cuánto se guarda el documento de
una rechazada y la otra cuánto se guarda la foto de una propuesta bien cerrada.

## D-1161 · El flyer que ningún documento nombra se borra pasadas 72 horas

**B-871, 2026-09-25.** Un objeto bajo `propuestas/` sin ningún documento que lo
nombre es un `/proponer` abandonado después de subir la foto, o la mitad que
sobrevivió a un borrado cortado: la foto de una persona que nadie puede volver a
encontrar. Se borra (`sin-propuesta`) con la gracia de `MARGEN_DEL_FLYER_EN_VUELO_MS`
(72 h), que ya existía para el relevamiento y que ahora protege un borrado:
`/proponer` sube el archivo al elegirlo y escribe el documento al enviar, y nadie
deja el formulario abierto tres días. Sin fecha de creación legible se trata como
recién subido. Antes de borrar, `borrarFlyer` vuelve a preguntar si algún
documento lo nombra (`lo-nombran`), así que la carrera con un envío que llega justo
queda en un round-trip.

## D-1162 · Una sola decisión para la Function y el script, y la lectura entra por el bucket

**B-871, 2026-09-25.** El barrido de flyers corre en el `finally` de
`borrarPropuestasVencidas`, después de B-1370, y el script lo reproduce con la
misma `relevarFlyeresSinPlazo` y el mismo `borrarFlyer`: el informe en seco dice
exactamente lo que la corrida diaria va a hacer (un aserto sobre el fuente lo
ata). Para poder correr todos los días, la lectura dejó de recorrer la colección
`/propuestas` entera —la lectura que B-865 sacó del camino diario, y la razón por
la que el relevamiento corría solo a pedido—: `propuestasQueNombran` lista primero
los objetos vivos y busca, de a 30 por `in` sobre `imagen.storagePath`, solo los
documentos que los nombran, como `aceptadasConOriginalVivo` (B-1370). La decisión
es la misma porque un documento que no nombra ningún objeto vivo no cambiaba nada,
y el costo crece con los flyers vivos y no con el archivo histórico. Reemplaza a
`propuestasConFlyer`.

## D-1163 · Lo que ningún barrido va a borrar se loguea con `alerta` todos los días, y dos dueños no se resuelven

**B-871, 2026-09-25.** Cada ítem de `aRevisar` (`aceptada-sin-fecha-legible`,
`sin-fecha-legible`, `varias-propuestas`, `<estado>-sin-plazo`) sale como `warn`
con `alerta: 'flyer-de-propuesta-sin-borrar'` en cada corrida, hasta que alguien
lo arregle. Es el mismo estado del mundo que el `warn` de la transición y la
alerta de GCP ya lo toma; la diferencia es que aquél sale una vez y se pierde. La
alerta manda como mucho un mail por hora, así que un caso persistente es un
recordatorio diario y no una lluvia. `varias-propuestas` es nuevo porque el índice
pasó de un dueño por objeto a una lista: con un solo valor ganaba el último, y si
ése era una aceptada vencida se borraba el flyer que una `nueva` todavía muestra.
`/proponer` genera un uuid por flyer, así que solo pasa con un documento escrito a
mano, y por eso se pide a alguien en vez de elegir.

## D-1164 · El `warn` de la transición deja de decir «nadie la va a borrar» y pasa a decir «corre el reloj»

**B-871, 2026-09-25.** Las ocho filas de «Cuando suena
`flyer-de-propuesta-sin-borrar`» conservan su `alerta` aunque ahora haya red: lo
que la alerta avisa ya no es que la foto queda para siempre sino que **empezaron
los 30 días** para decidir si se usa. Por eso no se bajó de nivel ni se sacó el
campo. El texto del log (`…hasta el barrido de los 30 días`), el runbook, la ayuda
del panel y las acciones de `flyeres-de-propuestas-aceptadas.mjs` dicen el plazo
en vez de «borrarlo a mano». Lo manual queda para no esperar los 30 días y para
los dos caminos donde lo correcto es no borrar (`objeto-ajeno`,
`imagen-fuera-del-prefijo`).

## D-1170 · Una efeméride es una colección propia y guarda día y mes, no una fecha

**B-959, 2026-09-25.** No es un `tipo` de `/actividades`, por tres motivos: una
actividad publicada va al calendario, y separarla obligaría a meter un `if` por tipo
en `syncCalendar`; no usa nada del formulario de una actividad; y no es una fecha
sino un día del año que se repite. Guarda `dia` y `mes` como enteros y el año del
hecho aparte, opcional (`anio: number | null`): un `Timestamp` a la medianoche de
Buenos Aires es el día anterior en UTC, que es la trampa 1. No contradice el §2.2,
que habla de los encuentros de un ciclo. El ciclo es `borrador`/`publicado`, y no el
de la Guía, porque nadie de afuera propone efemérides: no hay bandeja, y la
colección no entra a `COLECCIONES_DE_DIRECTORIO` ni a su retención. La fuente es una
sola, `{ texto, url } | null`, con la URL saneada y exigida `http(s)` en la regla. No
hay sync a Calendar sobre la colección, y un test lo afirma.

## D-1171 · Las efemérides son solo del admin: el publicador no las ve

**B-959, 2026-09-25.** `get`, `list`, `create`, `update` y `delete` van todos por
`esAdmin()`. No hay lectura anónima: el sitio lee `efemerides.json`, igual que D-128
y la trampa 13. El publicador tampoco las ve: no hay «lo suyo» que gestionar, y qué
efemérides publica el sitio es una decisión editorial del dueño. Si mañana hace
falta que un publicador cargue, se abre la rama con `createdBy == uid`, como en
`/actividades`.

## D-1172 · El 29 de febrero se muestra el 28 en los años que no lo tienen

**B-959, 2026-09-25.** Sin esto, la efeméride de ese día se vería una vez cada
cuatro años. Es un pliegue de cuándo se muestra y no del dato: la página sigue
diciendo «29 de febrero», y en un año bisiesto se muestra en su día. Vive en
`efemeridesDelDia`.

## D-1173 · La efeméride de hoy la elige el navegador, con la hora de Buenos Aires

**B-959, 2026-09-25.** El contenido cambia todos los días sin que nadie edite nada, y
elegirlo en el build sería un rebuild diario para siempre. El build publica
`/efemerides.json` con todas —solo slug, título, día, mes y año— y el navegador elige
con `claveDeDia`, que usa la zona del proyecto y no el reloj del teléfono. El renglón
es un `<script>` chico y no una island, así que la home sigue sin sumar React; sale
oculto del build y solo se muestra con contenido. Sin JavaScript, si el fetch falla o
si hoy no hay ninguna, no aparece nada. Si hay varias el mismo día, muestra la del
hecho más viejo y un «N más hoy» que lleva al ancla del día en `/efemerides`.

## D-1174 · Un borrador de efeméride no cuesta un build

**B-959, 2026-09-25.** `efemerideAmeritaRebuild` devuelve `false` si el documento no
está publicado ni antes ni después del cambio: una efeméride se guarda muchas veces
mientras se escribe, y ninguna de esas escrituras toca el sitio. Publicar,
despublicar, editar una publicada y borrarla sí disparan el build. La comparación es
por los campos de la proyección más `estado`, y un test la ata a
`CAMPOS_DE_LA_PROYECCION_EFEMERIDE`. El write-back de `publicadaAlgunaVez` no cuenta
(trampa 3).

## D-1180 · El slug repetido de una efeméride se avisa en el panel, no se reserva en una transacción

**B-1943, 2026-09-25.** `slugDeEfemerideDisponible` consulta y después escribe, así
que dos admins que publican en el mismo momento con el mismo slug pasan los dos. El
build no se rompe, porque `sinSlugsRepetidos` deja una página por slug, pero la otra
quedaba publicada, sin página y sin que nadie lo supiera. Hacer la guarda
transaccional exige una colección de reservas por slug —el SDK cliente no admite
queries dentro de una transacción—, con sus reglas y su liberación al borrar: es
desproporcionado para una colección que carga un solo dueño. **Se avisa en el panel**:
la pantalla de Efemérides ya escucha la colección entera, y `partirPorSlug` es la
única implementación del reparto, que usan el build (`sinSlugsRepetidos`) y el panel
(`publicadasSinPagina`). Si cada lado ordenara por su cuenta, el aviso podría nombrar
como perdida a la que el sitio publica. La carrera sigue siendo posible pero ya no es
silenciosa; el arreglo es despublicar una. Es el criterio de D-660 para la Guía, donde
además el build falla con `SlugDeFichaRepetido`.

## D-1195 · La Guía se deriva en un archivo aparte, y la lectura se queda en el lector

**PRD 6 M-9, 2026-09-25.** Se partió `contenidoDelSitio.ts`, pero lo que pasó a
`contenidoDeLaGuia.ts` es la **derivación** (índice, vista, caminos,
`caminosDeFichas`, `fichasPorDirectorio`), no la **lectura**: `libreriasPublicadas` y
sus tres hermanas, con su `where`, su `.select()` y su proyección, siguen en
`contenidoDelSitio.ts`. B-227 hace de ese archivo el único lector de Firestore del
sitio, y lo vigila un test; mover las lecturas era abrir una segunda puerta. El
archivo nuevo importa del lector y no al revés, así que no hay ciclo. La derivación es
una sola función por paso, que recibe el `IdDirectorio`; lo que cambia por entidad vive
en un registro tipado. **La whitelist no se generaliza**: el registro solo enchufa
`fichaDe*` y `construirIndiceDe*` de cada `lib/<entidad>Publica.ts`. Las efemérides se
quedan en el lector porque no son un directorio. No quedó fachada.

## D-1196 · El esqueleto de la Guía son un componente y un hook; los campos siguen por entidad

**PRD 6 M-10, 2026-09-25.** Las cuatro fichas públicas montan `FichaDeGuia.astro`, con
dos slots para lo propio de cada entidad, y cada página conserva su `<Base>`. El
componente no ve una entidad: recibe textos, `href` ya saneados e imágenes ya
proyectadas. Costo aceptado: Astro no emite el espacio entre dos expresiones dentro de
un slot, así que entre algunos bloques desaparece un espacio que no se ve. Los cuatro
formularios del panel montan `useFichaDeDirectorio` (el ciclo de guardado, con las
funciones de cada entidad por configuración), `useEtiquetasNuevas` (las dos políticas
de alta que ya existían) y `MarcoDeFicha` (carteles, botones y pie). La galería y los
campos quedan en cada formulario.

## D-1205 · El `CLAUDE.md` dice lo vigente; el original queda en git

**PRD 6 M-16, decisión C, 2026-09-25.** Cada aviso «el bloque de abajo queda como
estaba escrito» se fundió con su bloque, y el bloque pasó a decir lo que rige hoy, con
la D que lo cambió al lado del campo o de la regla. Las decisiones cerradas del §2 no
cambian: cambia la redacción. El texto original **no** se copió a las D —D-125, D-130,
D-530 y D-710 no lo citan—, así que la fuente es `git show 55c9578:CLAUDE.md`. Contra:
quien quiera ver «qué decía antes» tiene que ir a git o a la D; a favor, un agente deja
de leer el bloque viejo y su corrección y de tener que reconciliarlos.

## D-1206 · La tabla de salidas públicas vive una sola vez, en 07-seguridad.md

**PRD 6 M-8, 2026-09-25.** La ficha del `auditor-privacidad` tenía su copia (43 KB) y
ya divergía de la de 07: faltaba la columna de tests en nueve filas (B-1950) y había
nombres de productores que solo estaban en un lado. Ahora 07 es la única tabla
—absorbió lo que tenía de más la copia— y la ficha la lee. `agentes-y-skills.test.ts`
ata 07 con el skill `campo-nuevo` y con los disparadores de la ficha, y falla si la
ficha vuelve a tener una tabla numerada.

## D-1207 · Los disparadores del auditor-privacidad van en el cuerpo de la ficha

**PRD 6, decisión B, 2026-09-25.** Las ~130 rutas iban en el `description`, que Claude
Code carga en el prompt de cada sesión (~1.170 tokens), y ya no son el mecanismo de
disparo: lo decide `/audit` (D-560). Pasan a «Los archivos que te despiertan», entre
`<!-- disparadores:inicio -->` y `<!-- disparadores:fin -->`, una ruta por línea (se
mergean mejor que una sola línea larga). `auditores-que-corresponden.mjs` lee
`description` + bloque (`declaracionDeLaFicha`); una ficha sin frontmatter válido no
declara nada. Un test exige que el `description` no vuelva a nombrar rutas. Contra:
Claude ya no despierta al auditor solo por nombre de archivo.

## D-1208 · El índice de 06-decisiones.md se genera, y el test exige que esté al día

**PRD 6 M-7, 2026-09-25.** `docs/06-decisiones-indice.md` lo escribe `npm run
decisiones:indice`, y `tests/indice-de-decisiones.test.ts` compara el archivo con lo
que produce el script. Quien agrega o renombra una D regenera el índice en el mismo
cambio. El ancla sale de `encabezadosDe` —el mismo barrido de
`anclas-referenciadas.mjs`— para que los dos no puedan derivarla distinto. Contra: en
una tanda en paralelo, el índice choca igual que 06 al integrar; se resuelve corriendo
el script después del merge, en vez de a mano.

## D-1209 · Un comentario nuevo dice el porqué vigente; la historia va a la D

**PRD 6 M-15, decisión F, 2026-09-25.** Escrita en `05-patrones.md` § Comentarios.
Rige para lo que se escribe desde el 2026-09-25 y para el comentario que se toca
porque cambió lo que explica; no se reescribe lo existente (B-78 sigue). Se mide con
el porcentaje de prosa de `10-salud-del-codigo.md` §1.6 en la próxima remedición, sin
test (B-180).

## D-1210 · El I/O de la retención va a `-firestore.js`, no al `-trigger`

**PRD 6 M-13, 2026-09-25.** El PRD decía mover al `-trigger` las funciones que reciben
`db` o `bucket`. No se hizo así porque `retencion-trigger.js` importa
`firebase-functions/v2/scheduler`, y los tests de integración importan
`borrarPropuesta`, `borrarFicha` y el resto: un test que importa un módulo con
`firebase-functions` rompe en CI (B-561, lo vigila `tests-no-importan-triggers`). Cada
ciclo queda con su decisión pura (`retencion-{propuestas,flyers,fichas}.js`) y un
`-firestore.js` al lado con el `db` inyectado y sin `firebase-admin` ni
`firebase-functions`, el precedente de `alta-de-opcion-firestore.js`. El `-trigger`
sigue siendo solo el pegamento con el reloj. `retencion.js` queda como fachada con
`export *`, y `retencion-trigger.js` importa directo de cada módulo porque el detector
de B-85 sigue los `import { … } from` y no los `export * from`.

## D-1211 · Los chequeos del gate son independientes y leen un `dist/` en memoria

**B-1960, PRD 6 M-11, 2026-09-25.** Al partir el `try` cambian dos cosas a propósito:
una excepción dentro de un chequeo es un rojo que nombra al chequeo, y los que siguen
corren igual (antes cortaba el `try` entero sin decir qué paso se había caído); y todos
los chequeos leen de la misma lista, que el script arma una sola vez con los `.html`,
`.json`, `.txt` y `.xml` de `dist/`. Los chequeos no tocan el disco, y eso permite
probar sin build que cada uno se pone rojo sobre un `dist/` vacío. El tipo del contexto
vive en `contexto.mjs` y no en el registro, porque el `import()` de un JSDoc cuenta
como arista en `salud-del-codigo.mjs` y apuntarlo al registro armaba doce ciclos.

## D-1212 · Cómo se confirma que el commit ya pasó la suite

**PRD 6 M-14, decisión D, 2026-09-25.** La verificación falla cerrada: hay que
encontrar una corrida de `push-main.yml` con `head_sha` igual a `github.sha` y, en ella,
el job «Tests y typecheck» en `success` (se mira el último intento de cada corrida, y
alcanza con una). Cualquier otra cosa es `saltear=false`. El script sale siempre con 0,
el paso lleva `continue-on-error`, y el `if` de «Tests» es `!= 'true'`: si la salida
queda vacía, la suite corre. El nombre del job está atado a `push-main.yml` por test,
porque renombrarlo fallaría cerrado pero pagaría la suite en cada rebuild.

## D-1225 · El reporte de un navegador sin verificar es una `onRequest` sin App Check, y el panel la llama con un `fetch` plano

**B-930 paso 3, 2026-09-25.** Lo que hay que reportar es que el navegador no consiguió
token de App Check, así que el endpoint no puede exigirlo. Una callable no sirve ni sin
`enforceAppCheck`: el SDK de Functions le pide el token a App Check antes de mandar, y
con el script de reCAPTCHA bloqueado ese pedido no vuelve nunca (el motivo del umbral
de D-820); el reporte se colgaría del mismo cuelgue que viene a contar. Un `fetch` con
cuerpo `text/plain` no pasa por ningún SDK y es un pedido simple, sin preflight. La URL
es la derivable de una v2 (`https://<región>-<proyecto>.cloudfunctions.net/<nombre>`),
así que no vive en ningún `.env`, y un test la ata al nombre y la región del trigger.
**Descartado:** un rewrite de Hosting a `/api/...`, porque un rewrite a una Function que
todavía no existe hace fallar el job de hosting y traba el primer push; y reusar una
Function existente, porque todas las HTTP son callables con `enforceAppCheck: true`.

## D-1226 · El endpoint no pide sesión: loguea algo que no es de nadie, y los frenos acotan el ruido

**B-930 paso 3, 2026-09-25.** El log lleva `alerta` y un `motivo` de una lista cerrada
de cuatro valores, y nada de la persona: ni uid, ni mail, ni IP, ni user agent, ni
`Origin`. Sin dato que proteger, un login del lado del servidor no protege nada, y
además exigiría un ID token que puede depender de App Check. Lo único que puede hacer
alguien que le pegue a mano es ruido, y lo acotan cinco frenos: `{motivo}` exacto (una
clave de más es un 400); solo POST con un cuerpo de hasta 200 bytes; el `Origin` de los
cuatro nombres del sitio (frena a otra página que dispare el pedido desde el navegador
de sus visitas, no a un script); hasta 5 `warn` por minuto con `maxInstances: 1`; y la
política manda como mucho un mail por hora. Aparte queda lo de la plataforma: Cloud Run
loguea cada pedido con IP y user agent, y el `warn` lleva la traza que lleva a ese
pedido; está dicho en 02-infraestructura y solo lo ve quien tiene acceso a Logging.

## D-1227 · El panel reporta una vez por carga, con sesión iniciada y pasados 20 s sin verificar, y no guarda marca en el navegador

**B-930 paso 3, 2026-09-25.** La gracia de 20 s (`GRACIA_DEL_REPORTE_MS`) es porque el
cartel sale a los 10 s y se va si el token llega tarde: un token lento no es un mail.
La sesión no es seguridad —el servidor no puede verificarla—: filtra el ruido legítimo,
como un crawler que renderiza `/admin` con reCAPTCHA bloqueado, y se pasa como un
booleano, así que el uid no llega al reporte. Sale un solo reporte por carga aunque el
estado vaya y venga. **Descartado:** una marca en `sessionStorage` para que una recarga
no vuelva a reportar; pedía una fila en el §5.1 de 07-seguridad (clase de B-821) para no
ahorrar ningún mail, porque la política ya manda como mucho uno por hora. Un test afirma
que el módulo no toca el storage.

## D-1228 · El motivo del reporte es la causa de `sin-verificar`, no el `MotivoSinAppCheck`

**B-930 paso 3, 2026-09-25.** De los motivos de `MotivoSinAppCheck`, el único que hace
aparecer el cartel es `fallo`. Lo que le sirve al triaje es por dónde se llegó a
`sin-verificar`: `no-se-activo` (falló la inicialización), `token-rechazado`
(`getToken` rechazó), `sin-respuesta` (venció el umbral: la extensión que bloquea
reCAPTCHA) y `renovacion-fallida` (una renovación a mitad de sesión, B-1250). El store
guarda la causa al entrar a `sin-verificar` y la borra al salir. El vocabulario vive dos
veces, `CausaSinVerificar` en TS y `MOTIVOS_DE_VERIFICACION` en la Function, porque son
dos runtimes, y un test con `satisfies` y `toEqual` los ata (clase de B-88).

## D-1230 · El servidor verifica `ciudades` en `syncCalendar`, no en el trigger del historial

**B-1920, 2026-09-25.** `dentroDeSuCiudad()` le cree al derivado `ciudades` porque una
regla no puede recorrer `modalidades[]` (D-1150). Un documento armado a mano con el SDK
puede declarar uno que no es el de sus filas. La verificación va en `syncCalendar` y no
en `guardarVersion`, que es un `onDocumentUpdated` y se perdería el documento que nace
mentido, justo el `create` que la regla deja pasar; es el mismo motivo por el que
`publicadaAlgunaVez` vive ahí (B-285). Va antes de los cortes tempranos del sync
(`EFECTOS_INCONDICIONALES`). La regla no cambia: la ventana entre la escritura y la
corrección existe, y lo que se cierra es que el derivado mentido dure.

## D-1231 · Se corrige y se avisa; el estado no se toca

**B-1920, 2026-09-25.** Solo avisar dejaba el derivado mentido decidiendo quién lee el
documento hasta que alguien lo arreglara; solo corregir escondía que una cuenta esquivó
la regla. Se hacen las dos cosas: `corregirCiudades` reescribe el campo en una
transacción que relee, y el `warn` con `alerta: 'ciudades-no-coinciden'` llega por la
política de GCP. **No despublica**: despublicar sería una decisión editorial tomada por
un trigger. Costo aceptado: corregir cambia quién lee el documento entero, y un
documento anterior a B-919 recibe el campo con su primera escritura.

## D-1232 · `ciudades` es campo de máquina para el historial

**B-1920, 2026-09-25.** El write-back vuelve a disparar `syncCalendar` y
`guardarVersion`; sin esta entrada en `CAMPOS_DE_MAQUINA` costaría una versión y un
rebuild por corrección (trampa 3). No se pierde nada recuperable: cuando `ciudades`
cambia de verdad cambian las filas en la misma escritura, y el campo no sale al
`events.json`. Efecto lateral: el backfill `ciudades:sembrar` deja de costar una versión
y un rebuild por actividad. `ciudades` pasa a tener dos escritores, panel y Function, que
escriben la misma derivación de las mismas filas.

## D-1233 · `ciudadesDe` vive en `functions/`, y `src/lib/ciudades.mjs` es su fachada

**B-1920, 2026-09-25.** Tres runtimes la usan —el panel, el backfill en node y la
Function—, y el tercero decide el lugar porque `functions/` no puede importar `src/`
(D-20). Tiene que ser la misma función que la del guardado: con dos, el servidor
corregiría un documento bien guardado y cada guardado mandaría un mail. Un test lo ata
por identidad. Es el reparto de `geografia.mjs` (B-968).

## D-1234 · Una fila con sede y sin ciudad no dispara la alerta

**B-1920, 2026-09-25.** `ciudadesDe` descarta las ciudades vacías (D-690), así que una
segunda fila con una dirección de otra ciudad y `ciudad: ''` da la misma lista y no
suena nada. No se avisa a propósito: fuera de CABA un admin puede cargar una sede sin
ciudad (D-1154 la exige solo en el panel del publicador), y avisar por eso sería un mail
por cada carga legítima. Queda anotado como B-2052.

## D-1250 · Los cinco derivados se corrigen en una sola escritura, y cada pregunta tiene su alerta

**B-2050, 2026-09-25.** `sede`, `modalidad`, `online` y `searchText` se verifican con la
forma de `ciudades` (D-1230, D-1231): en `syncCalendar`, antes de los cortes, se corrigen
y se avisa, y no se despublica. `corregirCiudades` se fusionó en `corregirDerivados`, una
transacción que relee y escribe los cinco, porque dos write-backs se dispararían uno al
otro y la segunda pasada vería el otro a medio corregir. Las alertas son dos porque son
dos preguntas: `ciudades-no-coinciden` es de permisos y `derivados-no-coinciden` es de
contenido. La segunda lleva solo nombres de campo: `sede` es una dirección, `searchText`
trae nombres de personas y `online` trae el link. Costo aceptado: un documento anterior
al último cambio de la fórmula del índice avisa una vez con `campos: ['searchText']` en
su primera escritura que no pase por el formulario; el runbook lo nombra.

## D-1251 · Los cuatro derivados son de máquina para el historial

**B-2050, 2026-09-25.** Entran a `CAMPOS_DE_MAQUINA` junto con `ciudades` (D-1232). Sin
eso, cada corrección dejaría una versión del documento escrito a mano. No se pierde nada
recuperable: el panel y la restauración los escriben en la misma escritura que sus
fuentes, y `camposRestaurables` ya los excluía. Efecto lateral: «Se editó:» en el
historial deja de listar Sede o «Texto de búsqueda»; lista las fuentes.

## D-1252 · El rebuild pregunta `pideRebuild`, no solo `huboCambioDeContenido`

**B-2050, 2026-09-25.** Con D-1251, la corrección dejaba de pedir rebuild, y también un
backfill que reescribiera solo un `searchText` viejo, pese a que los cuatro salen al
`events.json`. `pideRebuild` es `huboCambioDeContenido` más un cambio en esos cuatro
derivados: el historial pregunta si hay algo que recuperar, y el sitio si cambió lo que
se ve. El write-back del `calendarEventId` no toca ninguno de los dos lados (B-83), y
`ciudades` sigue sin pedir rebuild.

## D-1253 · El diff de Calendar se planifica sobre la vista derivada

**B-2050, 2026-09-25.** `planificar(conDerivados(antes), conDerivados(despues))`: el
evento se arma con la sede, la modalidad y el online de las filas, no con lo guardado.
Así la sede inventada no llega al `location` ni en la primera pasada, y la corrección no
manda un `update` a las N sesiones, porque la vista es la misma antes y después.
`conDerivados` no se escribe nunca al documento. `online` no puede abrir un link: el
corregido es el objeto de una fila, cuyo link ya publica o calla la proyección.

## D-1254 · `sede-sin-ciudad` avisa solo de publicadoras con ciudad, y solo por filas nuevas

**B-2052, 2026-09-25.** Resuelve lo que D-1234 dejó abierto. Se avisa, no se corrige: la
ciudad que falta no se deriva de nada. Solo si `updatedBy` es una cuenta con
`publicador: true` y una `ciudad` no vacía, la única cuyo panel exige la ciudad (D-1154).
El claim se lee del registro con el Admin SDK, sin caché: se consulta a lo sumo una vez
por escritura y en un caso raro. Solo cuentan las filas nuevas respecto del documento
anterior, identificadas por `id` o, sin id, por el contenido de la sede (trampa 2). El
log no lleva uid ni mail. Si `getUser` falla se avisa igual con `e.code`: un aviso que no
puede sonar es peor que uno de más.

## D-1270 · El proyecto `unidad` no sube su `testTimeout`; un barrido caro lleva su límite en el `it`

**B-2121, 2026-09-25.** Se evaluó subir a 15 s el `testTimeout` de `unidad` como red
general para los barridos del repo bajo la carga del paralelo (M-1), y se decidió que no.
De los tres casos de esta familia que pasaron los 5 s, dos eran bugs de verdad (B-2041 y
el `readdirSync` de `ciudades.test.ts`, que bajaban a `node_modules`), y el timeout fue lo
único que los mostró: con 15 s habrían quedado verdes y lentos. Además, un test colgado de
verdad tardaría el triple en fallar. El barrido caro por lo que hace, y no por un error,
lleva su límite en el `it` con el porqué al lado; el primero es `sin-comentarios` ›
«ningún identificador…», con 30 s. Costo: el próximo barrido legítimamente caro va a
fallar una vez antes de que alguien le ponga su límite, que es el momento de mirar si es
caro por lo que hace o por un bug. Queda escrito en `vitest.config.ts`.

## D-1271 · El panel le pide a GA4 `eje` y `slug`, y el desglose es el único informe con tres dimensiones

**B-798, 2026-09-25.** El dueño registró `eje` y `slug` como dimensiones personalizadas de
evento en GA4 ese día, y `customEvent:eje` y `customEvent:slug` entraron a
`DIMENSIONES_PERMITIDAS` de `functions/analitica.js`. Es una decisión de privacidad, y no
un cambio mecánico, porque esa lista blanca existe para que no entren `pageLocation` (con el
`?q=` de lo que alguien tipeó) ni la demografía. Se acepta porque `eje` es un vocabulario
cerrado del sitio y `slug` son valores con forma de slug que el sitio saca de los chips. Que
ninguno lleve el texto del buscador lo garantiza el emisor (`crudosDeFiltroSinResultados`, §7.6 de
`16-analitica-del-sitio.md`). Del lado que lee, `desgloseSinResultados`
descarta la fila cuyo eje o slugs no tienen forma de slug, porque cualquiera puede mandarle
eventos a la propiedad con el id de medición.

El informe nuevo, `sinResultados`, pide `eventName` × `eje` × `slug`, y es la excepción
nombrada al criterio de «un informe, una dimensión». El producto `eje` × `slug` **es** la
respuesta y no se re-agrega de este lado: `a-la-gorra` solo no dice qué riel lo filtró. Y
`eventName` va porque la Data API solo filtra por una dimensión pedida. Se lee solo la
ventana actual: comparar por eje con volúmenes de a decenas sería ruido.

**Forma de slug no es slug de la taxonomía**, y lo corrigió el `auditor-privacidad` sobre la
primera redacción de esta decisión: el mapa de los chips se llena desde la URL
(`desdeQuery`) sin contrastarlo contra las opciones, así que un `?barrio=lo-que-sea`
escrito a mano llega al panel. Se cerró el mismo día (B-2161): la Function lee `/opciones/*` y descarta
el slug que no es una opción **aprobada** de su eje, que es lo que el sitio ofrece como
chip (`modalidad`, que no es taxonomía, contra su enum). Si esa lectura falla, la mitad
de GA4 queda en `falla` en vez de escribir un desglose sin contrastar. Costo: una opción
borrada o renombrada después del evento se cae del desglose. El lector también exige el
vocabulario de `eje` (`EJES_DEL_SITIO`, copiado de `EJES_MEDIBLES` con un test que ata
las dos) y que un eje sin slug no traiga slug (B-2160).

Costo aceptado: hasta que la ventana de 28 días quede entera después del 2026-09-25, la
fila más alta del desglose es «Sin filtro identificado», que junta los eventos anteriores al
registro (GA4 no es retroactivo) con los ceros que ningún filtro solo explica. La pantalla
lo dice debajo de la lista.

## D-1272 · La query se sigue recortando entera, salvo la pareja de campaña de una lista cerrada

**Roadmap 3.8, decisión del dueño («sí, con lista cerrada»).** Es un desvío
explícito del punto 1 de la decisión que recortó el `page_location` («la query
entera, no un parámetro a la vez»), y se escribe como tal para que nadie lea
aquella y crea que sigue igual.

**Qué cambia:** `ubicacionAMedir` le suma a la ruta `?utm_source=F&utm_medium=M`
**solo si la pareja** está en `CAMPANAS` (`analyticsSitio.ts`): `instagram` con
`posteo`, `historia` o `bio`; `correo` con `semanal`. Todo lo demás de la query se
sigue cortando, el `page_referrer` sigue cortado entero y la página de error no
lleva campaña.

**Por qué es seguro, en tres reglas:**

1. **Parejas y no valores sueltos.** `correo`+`bio` no es ningún link que armemos,
   y con dos listas separadas pasaría.
2. **Lo que se manda sale de la lista, nunca de la barra.** `campanaDe` devuelve el
   elemento de `CAMPANAS` que coincidió, así que aflojar la comparación mañana no
   empieza a mandar lo que alguien escribió. `Object.hasOwn` y no `in`, porque con
   `in` una propiedad heredada (`toString`) tiraba y apagaba la medición.
3. **Una pareja ajena se descarta entera**, no se reemplaza por `otro`: un
   `otro` diría que alguien escribió algo, y ni eso tiene que viajar.

`tests/campanas.test.ts` lo fija con una lista de consultas hostiles —repetidas,
codificadas, heredadas, con mayúsculas— contra la propiedad «lo que se agrega es
siempre una pareja de la lista».

**Lo que no cambia de la decisión del link tracking de Mailchimp:** sus `utm_*`
(`utm_medium=email`) no están en la lista y se siguen descartando. Si Mailchimp
agregara una segunda pareja a un link que ya trae la nuestra, gana la primera
(`URLSearchParams.get`), que es la nuestra.

---

## D-1273 · El re-sync por renombre de etiqueta corta por tiempo, no por cantidad

**El costo aceptado de D-93 se calculó con 20 actividades publicadas, y el
2026-09-30 había 451.** Con 888 eventos en el calendario público, renombrar
«Arancelado» son 584 y «Taller», 314. Con el tope de 150, más de la mitad quedaba
con la etiqueta vieja hasta que alguien editara cada actividad, y solo quedaba un
`logger.error`. Lo encontró el `auditor-trampas` y se midió contra producción.

**Qué cambia:** `rebuildPorOpciones` reescribe de a uno, en orden, mientras quede
presupuesto (`aplicarConPresupuesto` en `functions/sincronizacion.js`), y el
timeout sube de 300 a 540 s, el máximo de un trigger de Firestore v2. El
presupuesto termina 90 s antes del timeout (`PRESUPUESTO_RESYNC_MS`).

**Qué no cambia:** el motivo del tope. Lo que protegía era que la corrida no
venza, porque una que vence se reintenta y vuelve a reescribir. El presupuesto de
tiempo protege lo mismo sin un número que envejece con el catálogo. Sigue siendo
secuencial, a propósito: en paralelo se llega a la cuota por minuto de Calendar.

**Qué queda afuera:** a ~200 ms por evento entran unos 2.000. Si un día se
alcanza, el log dice `se cortó por el tiempo` con cuántos faltaron, igual que
antes. Retomarlos en otra corrida pediría una marca persistente y un barrido
programado; hoy no hace falta.


---

## D-1274 · La Guía se llama «Espacios» y agrupa por para qué vas; la URL sigue en `/guia`

**Pedido del dueño (2026-10-18):** «En vez de guía llamarlo "Espacios"», con tres
grupos: espacios para comprar libros, espacios para leer, consultar o retirar
libros (bibliotecas) y espacios para hacer tu evento literario.

**Qué cambia:** todo texto visible que nombraba la sección —la pestaña, el pie,
las migas y su JSON-LD, el rótulo del 404, la ayuda del sitio y los textos del
panel— sale de `NOMBRE_DE_LA_GUIA` (`src/lib/directorios.ts`). `/guia` pinta
`GRUPOS_DE_ESPACIOS`: librerías y suscripciones en «comprar» (una suscripción
también es comprar libros), bibliotecas en «leer, consultar o retirar», lugares
en «hacer tu evento». `tests/directorios.test.ts` exige que cada directorio
esté en un grupo y en uno solo.

**Qué no cambia, a propósito:** la URL. `/guia/…` ya está compartida y en el
índice de Google; moverla a `/espacios` pide redirecciones 301 y pierde señal
(trampa 10, en su versión de sección). Tampoco el nombre en el código: «la
Guía» sigue siendo el nombre interno de los directorios. Las novedades viejas
del panel quedan como se escribieron, porque cuentan lo que pasó.

---

## D-1275 · El rebuild por contenido publica datos, nunca código

**B-2187, 2026-10-19.** `deploy.yml` —el workflow que corre con cada edición de una
actividad— hacía checkout de la punta de `main`. Como ahí corren solo los tests
puros (sin emuladores ni `tsc`), un push que `push-main.yml` había rechazado salía
igual a producción con la próxima edición; y un rebuild a mitad de `push-main`
publicaba el panel nuevo antes que las reglas nuevas, rompiendo el orden reglas →
hosting → functions.

**Qué cambia:** `deploy.yml` construye el commit que `/version.json` dice
publicado (`scripts/commit-base-deploy.sh`, el de B-205), con el último tag de
deploy de `push-main` como respaldo. Sin ninguno de los dos, no publica. El código
lo adelanta **solo** `push-main`; para republicar código a mano es
`gh workflow run push-main.yml`, no `deploy.yml`.

**El costo, dicho:** los pasos de `deploy.yml` corren los scripts del commit
publicado, así que un paso nuevo que llame a un script nuevo falla hasta que
`push-main` publique ese commit. Y no se comparte el grupo de concurrency con
`push-main`: con `cancel-in-progress` un rebuild cancelaría un deploy de código.
Queda la carrera en la que el hosting de `push-main` termina después de un rebuild
más nuevo y publica datos de unos minutos antes; la detecta
`verificarFrescuraDelSitio`.

---

## D-1276 · El índice público va en dos archivos: lo vigente y lo pasado

**B-2191, 2026-10-19, con la decisión del dueño del mismo día.** `/events.json`
llevaba todo el histórico: con 519 actividades, 382 terminadas, y la home lo
baja en cada visita. El filtro «Cuándo» de la home ofrecía todos los meses que
tuvieron actividad, también los viejos, y por eso necesitaba todo.

**Qué decidió el dueño:** la home ofrece desde **el mes pasado** en adelante; lo
anterior se busca en «Lo que ya pasó».

**Qué cambia:** `separarIndice` (`src/lib/eventsJson.ts`) parte el índice del
build: `/events.json` lleva toda actividad con alguna fecha en el mes pasado
(hora argentina, contado desde el `generadoEn`) o después, o sin fechas;
`/pasadas.json`, el resto, con la misma forma y las mismas opciones. La home
sigue haciendo **un solo pedido** (§2.5). `/pasadas` y los favoritos piden los
dos en paralelo (`pedirIndiceEntero`); `verificarFrescuraDelSitio` compara contra
la unión (`unirLecturas`), y si falta una mitad cuenta como lectura fallida, no
como atraso. El panel (aviso de duplicados, boletín) mira solo lo que viene y se
queda con `/events.json`. Las páginas que arma el build siguen usando el índice
entero.

**Qué no cambia:** las páginas de detalle, de mes y `/pasadas` existen igual; lo
que se mueve es qué JSON baja cada island.

---

## D-1277 · La huella de lo que Calendar aceptó vive aparte, y el sync que llega tarde corta

**B-2218 y B-2194, 2026-10-19.** El diff del §7.2 comparaba el evento de ahora
contra el del documento de antes de la edición. Con eso, un `update` que fallaba no
se reenviaba nunca (la edición siguiente veía antes y después iguales), y dos
guardados procesados fuera de orden podían dejar en Calendar el contenido viejo.

**Qué cambia:**

- **Una huella por sesión del último evento que Calendar aceptó**
  (`huellaDeEvento`: cyrb53 del `JSON.stringify`, la misma forma de `mismoEvento`).
  `planificar` compara contra ella cuando la tiene; sin huella, como antes. Lo que
  falla conserva la huella vieja, así que la escritura siguiente lo reenvía.
- **Vive en `actividades/{id}/sincronizacion/calendar` y no en `sesiones[]`.** En
  `sesiones[]` habría tenido el camino entero del `calendarEventId` en el panel
  —formulario, relectura antes de guardar, autoguardado, herencia por posición,
  duplicar—, o sea dos dueños del mismo campo (la clase de B-80). Aparte, el panel
  no la ve, no deja versión del historial, no está en ninguna proyección, y
  escribirla no vuelve a disparar `syncCalendar` (el trigger escucha el documento,
  no sus subcolecciones): sin riesgo de loop.
- **El sync que llegó tarde corta** (`llegoTarde`): se relee el documento antes de
  cualquier escritura propia y, si su `updateTime` ya no es el de la foto del
  evento, no se planifica —viene otra invocación con lo último—. Los efectos que
  corresponden por esa escritura (rebuild, marca de publicada, derivados) corren
  igual; se corta recién antes de planificar (B-83). Una reentrega del mismo evento
  trae el mismo `updateTime` y no corta: la idempotencia sigue siendo la del id
  derivado (B-82).

**El costo:** dos lecturas más por invocación (el documento y las huellas) y una
escritura de huellas cuando hubo operaciones.

**Lo que corrigió el `auditor-trampas` antes del push (2026-10-19):**

- **Una sesión sin huella se actualiza una vez y queda sembrada**, en vez de
  compararse contra el documento de antes. Con la comparación vieja, una actividad
  de antes de B-2218 cuya invocación se cortaba por llegar tarde perdía la edición:
  la que seguía veía antes y después iguales. El costo, dicho: la primera edición
  de cada actividad después del deploy manda un `update` por sesión, una vez.
- **Las huellas se escriben campo por campo, con `merge`**, no el mapa entero: dos
  invocaciones solapadas no se pisan lo aceptado.
- **El re-sync por renombre de etiqueta guarda sus huellas**, o cada actividad
  reenviaría todo en su próxima edición.
- **Borrar la actividad borra su documento de huellas** aunque no haya eventos que
  borrar: una subcolección no se va con el documento padre.

---

## D-1278 · Una placa por actividad y por efeméride, además de la imagen de la semana

**B-2225 y B-2226, 2026-10-21, pedido del dueño.** El roadmap 4.3 había decidido
**una sola plantilla, semanal** («Esta semana en la agenda»), con el argumento de
que el flyer del organizador ya era la imagen de cada actividad. El dueño pidió
poder generar la placa de una efeméride elegida y la de cada evento.

**Qué cambia:** la decisión del 4.3 se amplía, no se revierte. La imagen de la
semana sigue igual; se suman dos placas con la misma maquinaria —un `<canvas>` en
el navegador de quien carga, los dos formatos de Instagram, las tipografías y los
colores del sitio, y «se baja y se sube a mano»—. Lo compartido está en
`src/components/admin/placa/`; el texto de cada placa lo decide `src/lib/placas.ts`.

**Qué se mantiene para que sea aceptable:**

- **Nada se publica solo** ni pasa por el build (el renderizador en el build sigue
  descartado, 12-sitio-publico §12).
- **Una placa lleva menos que el texto para redes, nunca más** (tabla en el
  docblock de `placas.ts`, verificada con centinelas): sin el destino de la
  inscripción, sin dirección, sin notas del arancel, sin handles.
- **La foto, solo la portada propia.** El bucket tiene el CORS del sitio
  (`cors.json`); una externa contaminaría el canvas y no se podría bajar, y además
  sería la imagen de otro. Si no carga, la placa sale sin foto.
- **La dirección de la página, solo con lo guardado publicado** (B-312): en
  borrador el slug todavía se mueve.
- **Todo texto libre que se dibuja pasa por `sinLinksDeReunion`**: la placa es la
  primera salida para redes que dibuja las opciones para sumarse, y se arma del
  formulario en curso, donde la regla del schema todavía no corrió.

## D-1279 · La publicidad del sitio: slots en código, campañas en Firestore, la vigencia la decide el navegador

**B-2231, 2026-12-03, pedido del dueño.** «Vender u ofrecer por canje esos
espacios. En el admin necesitamos administrar todo eso y dejar el sitio público con
los slots disponibles. Tiene que ser escalable. Cada slot puede tener N banners,
fecha de caducidad, contar impresiones, clicks, generar reportes para cada
anunciante.»

**Qué se decidió:**

- **Banner = imagen + link**, en dos piezas (`MEDIDA_ANCHA` 2400×600 y
  `MEDIDA_COMPACTA` 1200×900, de `lib/bannerDeCiudad.ts`) con alt obligatorio. Sin
  rótulo «Publicidad» (el dueño), pero con `rel="sponsored noopener"`, porque Google
  pide marcar lo pago o canjeado y no se ve. Un marco que **no imita una tarjeta**
  (`claseMarcoDeBanner`), sin animación ni carrusel, alto reservado y `lazy`.
- **El catálogo de lugares vive en código** (`lib/publicidad/slots.ts`) y no en
  Firestore: un lugar nuevo es un cambio de marcado, y en código un test puede
  prohibir los lugares donde competiría con lo publicitado —la Guía, el detalle
  de una actividad, los formularios, `/apoyar`, el panel—. MVP: la home (después
  de la 6.ª fila; vacío, una pieza propia «¿Tu espacio acá?») y los hubs de barrio
  y ciudad (con recorte opcional; vacíos, colapsan). Los demás quedan declarados
  con `activo: false`. `/leer-cerca` no se le ofrece a un anunciante con ficha en
  Espacios.
- **El modelo es solo del admin**: `/anunciantes`, `/campanas` con las
  creatividades embebidas (como las sesiones en una actividad, §2.2) y
  `/publicidadMetricas`, que escribe solo la Function. El publicador no ve la
  pantalla ni lee nada. Las creatividades llevan `ban_<uuid>` del cliente
  (trampa 2: es la clave de sus métricas) y `desde`/`hasta` como `Timestamp` del
  principio y el final del **día argentino** (trampa 1). El estado que muestra el
  panel (programado, en el aire, vence pronto, vencido, pausado) **se calcula**, no
  se guarda: guardado mentiría desde la medianoche del vencimiento.
- **El `slug` de la campaña se acuña al crearla y la regla lo congela**: es el
  `utm_campaign` de los links ya publicados.
- **Las piezas suben por `subir-imagen.ts`** (saca el EXIF) al prefijo de siempre,
  así que el barrido de huérfanas cuenta `/campanas` como referencia: sin eso, todo
  banner se borraba a las 72 horas (la clase de B-922).
- **Al sitio sale una proyección por whitelist** con nombre neutro (`/vidriera.json`,
  para que un bloqueador no la tire por el nombre), con lo vigente y lo programado
  a 30 días. **La vigencia la decide el navegador**, no el build: un banner vencido
  desaparece a la medianoche sin esperar un rebuild.
- **La medición es propia, sin cookies ni IP ni user-agent**: impresión visible
  (50 % durante 1 s, una por banner y página), clic con `sendBeacon`, una Function
  HTTP detrás de un rewrite de Hosting. Los números se le presentan al anunciante
  como **mínimos estimados**.

**Qué se descartó:** una red de anuncios (terceros y píxeles en un sitio que dice
no tenerlos), slots administrables desde el panel (un lugar sin ranura en el
marcado es cobrar por nada), y que el build decida la vigencia (dejaría un banner
vencido en el aire hasta el próximo rebuild).

## D-1280 · El contador de los banners no pasa por el consentimiento, y el aviso lo dice

**B-2238, 2026-12-03, auditor-privacidad; el dueño eligió corregir el texto.** El
aviso de cookies decía «no se instala ninguna medición hasta que elijas» y el
contador propio de los banners (D-1279) mandaba la vista y el clic también a quien
apretó «Rechazar». Había dos salidas: atar el contador al consentimiento, o decir
la verdad sobre él.

**Qué se decidió:** el contador **queda exento** del consentimiento, y el aviso
dice «No se instala Google Analytics hasta que elijas, y se puede cambiar después.
Los banners cuentan vistas y clics sin cookies, y de eso se guarda solo el total por
banner y por día». `/apoyar` dejó de decir «lo único que se mide» y nombra los dos.
El primer borrador decía «sin cookies ni datos tuyos», y el `auditor-privacidad` lo
frenó: el registro de pedidos de Cloud Run anota la IP de cada pedido aunque el
código no la escriba, así que la frase afirma solo lo que guardamos nosotros.

**Por qué exento:** el contador no deja nada que identifique a nadie —ni cookie, ni
identificador, ni la página, ni la hora; la única marca es una clave de
`sessionStorage` que evita contar dos veces y se borra al cerrar la pestaña—, no
cruza nada entre sitios, y lo que guarda es un total por banner, lugar y día. La
IP se usa en memoria para el tope contra el inflado (B-2239) y el código **no la
escribe**; la que queda es la del registro de pedidos de la plataforma, como en
cualquier página servida.
Atarlo al consentimiento dejaría al anunciante con un número que depende de cuánta
gente acepta GA, que es justo lo que el informe no puede prometer.

**La red:** `tests/promesas-sobre-datos.test.ts` deriva la premisa del
comportamiento —manda una señal con el consentimiento en «rechazado» y mira si
sale— y, mientras salga, ninguna página del sitio puede decir «ninguna medición»,
«no se mide nada» ni «lo único que se mide». Si un día el contador pasa a esperar
el consentimiento, el caso se apaga solo.

**Qué se descartó:** condicionar el contador al consentimiento (achica y sesga el
número que se le vende al anunciante sin proteger nada que hoy quede expuesto), y
sacar la frase del aviso sin reemplazarla (el aviso es el único lugar donde quien
rechaza se entera de qué sigue contando).

## D-1281 · La prosa de las reglas vive en la doc; en `firestore.rules`, una línea con el porqué

**B-2237, 2026-12-03, revisión de arquitectura.** `firestore.rules` pesaba 207 KB y
Firestore rechaza un archivo de reglas de más de 256 KB **recién en el deploy**: los
tests contra el emulador pasan igual. Eran 2.516 líneas de comentario sobre 3.623, y
cada directorio de Espacios sumaba 25–30 KB; con ferias (B-2230) el deploy de reglas
iba a fallar.

**Qué se decidió:** todo comentario de más de tres líneas bajó, textual, a
`docs/07-seguridad.md` → «Las reglas, comentadas», por bloque de colección y con la
línea de la regla ante la que estaba. En las reglas queda su título y las D/B que
cita, y los banners de sección (`/* ══ … ══ */`) siguen siendo bloques porque los
tests recortan cada colección desde ahí. El archivo quedó en 82 KB **sin cambiar una
regla**: el código sin comentarios es idéntico, y la suite de integración contra el
emulador (702 casos) pasó igual.

**La red:** `tests/reglas-presupuesto.test.ts` mide el archivo real —falla arriba de
200 KB— y prohíbe un comentario de más de seis líneas, que avisa mucho antes que el
presupuesto. Los tests que exigían que un comentario de la regla dijera algo (el
testigo de una puerta anónima, que no hay `/versiones`) pasaron a exigírselo a la
sección de la doc, o a mirar el código.

**Qué se descartó:** partir las reglas en varios archivos (Firestore no tiene
`import`: haría falta un paso de build que las concatene, y el archivo que se
despliega dejaría de ser el que se lee) y borrar la prosa (es el registro de por qué
cada cláusula existe, y varias tienen su mutación probada escrita ahí).

## D-1290 · Un registro de directorios y una tabla de pantallas; formularios y proyecciones siguen por entidad

**B-2241, 2026-12-03, revisión de arquitectura.** Sumar emprendimientos tocó 67
archivos y 36 enumeraban los directorios a mano; ferias (B-2230) iba a repetirlo.

**Qué se decidió:**

- **`DIRECTORIOS` (`lib/directorios.ts`) es la fuente de todo lo que es lista de
  directorios**: `IdDirectorio` y `FichaDeDirectorio` se derivan de sus filas (que
  ganan `ficha`, `tituloCorto` y `fichaNueva`), y también la analítica, las
  colecciones de un anunciante, el conteo de `/guia` y la lectura del build.
- **Lo que no puede importarlo se compara por test**, no se genera:
  `functions/` (D-20), `firebase.json` y los scripts `.mjs` siguen con su lista y
  `tests/registro-de-directorios.test.ts` exige que coincida.
- **`REGISTRO_DE_VISTAS` (`lib/registroDeVistas.ts`) es la tabla de pantallas del
  panel**, pura (viaja en el chunk del login por `rolDelPanel.ts`). Una fila dice
  título, capítulo de ayuda, si tiene formulario, si usa todo el ancho, si tiene
  link por hash, si la ve el publicador y su entrada de menú. `vista.ts` declara
  `VISTA_Y_REGISTRO_COINCIDEN`, que no compila si el tipo `Vista` y el registro se
  separan.
- **Una lectura, un índice JSON y un buscador genéricos**, parametrizados por
  entidad.

**Qué no se generalizó, a propósito:** los formularios del panel, las fichas
públicas y, sobre todo, **las proyecciones**: `toPublic` por entidad es la
whitelist, y un genérico invierte el default (§ 1.2 del inventario). Tampoco el
trigger de rebuild de `functions/`: son cinco bloques cortos y su nombre es el de
la Function desplegada.

## D-1291 · El menú del panel en seis grupos, y «Para revisar» cuenta en el servidor

**B-2243, 2026-12-03, revisión de UX; el dueño aprobó la propuesta.** El menú vivía
solo en el listado (~15 botones sin orden) y las fichas de Espacios que llegaban del
público no avisaban.

**Qué se decidió:**

- **Un menú en todas las pantallas**, en seis grupos que salen de `GRUPOS_DEL_MENU`
  (`lib/registroDeVistas.ts`): Para revisar · Agenda · Espacios · Difusión ·
  Estadísticas · Cuenta. Un grupo de una sola pantalla va directo; los otros abren una
  lista. Se filtra por `puedeVer` y **toda** navegación pasa por `salirDe` (B-35).
- **Espacios es una pantalla con pestañas, pero cada pestaña sigue siendo su vista**
  (`librerias`, `lugares`…): así los links por hash y el aviso de salida del
  formulario de una ficha no cambian.
- **«Ayuda» queda a la vista al lado de «+ Nueva actividad», no adentro de Cuenta**:
  es la única entrada a la ayuda (D-61) y su capa vive dentro del botón; adentro de
  una lista que se cierra al tocar afuera, se desmontaría con la capa abierta.
- **«Para revisar» suma propuestas, fichas pendientes de cada directorio, opciones
  nuevas y banners que vencen.** Las fichas se cuentan con `getCountFromServer` (una
  consulta por directorio, al abrir el panel y al cambiar de pantalla), no bajando las
  colecciones. **«Datos que faltan» no entra al número**: saber qué le falta a una
  ficha publicada obliga a leerlas todas; se cuenta al abrir esa pantalla.
- **El aviso de guardado** dura ocho segundos, dice que el sitio tarda unos minutos
  (§8) y ofrece «Ver en el sitio» cuando la actividad quedó publicada.

**Qué se descartó:** un menú lateral (le cobra el ancho al formulario de 30+ campos,
B-620) y contar «Datos que faltan» en cada apertura del panel (cientos de lecturas por
sesión para un número que no urge).

## D-1292 · La vidriera se rehace sola cuando un banner entra a los 30 días, desde la frescura y sin un schedule nuevo

**B-2244, 2026-12-03, auditor-trampas.** `/vidriera.json` lleva lo vigente y lo
programado a `DIAS_PROGRAMADOS` (30) días; el navegador prende y apaga cada banner
por fecha (D-1279). Un banner cargado para dentro de más de 30 días no viajaba
hasta que otro cambio disparara un build, y el sitio no tiene rebuild diario: si en
esas semanas nadie tocaba nada, el banner llegaba su día y no salía.

**Qué se decidió:** `verificarFrescuraDelSitio`, que ya corre cada 30 minutos,
revisa **de paso** las campañas activas (`vigilarVidriera`, en su propio `try`,
como destrabar reportes y los latidos) y marca el rebuild con
`remarcarPorVidriera` cuando algún banner **entró a la ventana** (`desde − 30 días`)
o **venció** (`hasta`) después del último despacho (`sistema/rebuild.disparado`).
La decisión es pura (`vidrieraPideRebuild` en `functions/publicidad.js`) y tiene
test con reloj falso.

- **Contra el último despacho, no «una vez por día».** El build que sale después
  del despacho lee Firestore más tarde, así que ya incluye todo lo que cruzó antes;
  comparar contra `disparado` hace la marca idempotente sin guardar estado propio:
  una vez que el build salió, el mismo cruce no vuelve a pedir nada.
- **No marca si ya hay un build pendiente ni si el rebuild está agotado**: marcar
  rearma los intentos (`CAMPOS_REARME`), y hacerlo cada media hora anularía el
  tope de D-23 justo cuando GitHub está fallando.
- **El vencimiento también**, aunque el navegador ya apaga el banner vencido: el
  build es el que decide si un hub reserva el lugar, y sin rehacerlo la página
  guarda el hueco de un banner que ya no está. Es a lo sumo un build por banner.
- **`DIAS_PROGRAMADOS` se copia en `functions/`** (se despliega sola, D-20) y
  `tests/publicidad-vidriera.test.ts` exige que las dos copias coincidan.

**Qué se descartó:**

- **Un `onSchedule` diario propio**, que era la recomendación del ítem. Es un job
  más de Cloud Scheduler, y por encima de los tres gratis cada uno se cobra
  (B-2212); por el mismo motivo destrabar reportes (B-2205) y los latidos (B-2220)
  viven adentro de la frescura. Además, a la frescura cada 30 minutos el banner le
  llega con menos de una hora de demora, y no al día siguiente.
- **Subir `DIAS_PROGRAMADOS` al máximo**: el panel no pone tope a la fecha de
  inicio, así que no hay máximo, y cada día de más publica antes una campaña que
  todavía no salió.
- **Solo avisarlo en el formulario**: el panel ya lo dice, y avisar no lo arregla.
## D-1295 · Las ferias de libros: un directorio que carga solo el equipo, con los puestos embebidos y dos temporadas

**B-2230, 2026-11-30 (decisiones del dueño) y 2026-12-03 (implementación).** Una
feria de libros permanente (Plaza Italia, Parque Rivadavia) es un lugar con días y
puestos, no un evento con fecha.

**Qué se decidió:**

- **Un sexto directorio de la Guía**, con el registro de B-2241 (`DIRECTORIOS`), y
  `rutaSumar: null`: **no tiene formulario público**. Lo carga solo el equipo, la
  regla solo deja escribir y leer a un admin, y no hay `contactoDeQuienCargo`. La
  Feria del Libro va como actividad.
- **Los puestos embebidos en la feria**, como las sesiones de una actividad (§2.2),
  con id `pst_<uuid>` generado en el cliente (trampa 2). La regla acota la lista; el
  schema y la proyección miran cada uno (B-842).
- **Quién atiende sale público**, como «Atiende: …»: es su rol en la feria, como el
  nombre de un tallerista, y el dueño lo pidió como dato del puesto. **No** entra al
  índice de búsqueda ni al JSON-LD.
- **El WhatsApp de un puesto no sale salvo una casilla** («Es del puesto y se puede
  publicar», apagada por defecto): lo carga el equipo sobre el número de otra
  persona. Con la casilla sale como `wa.me`, nunca como número suelto (§5.1).
- **Dos temporadas: otoño-invierno del 21 de marzo al 20 de septiembre** (los
  equinoccios), primavera-verano el resto. El sitio imprime las dos y marca la
  vigente; como es estático, el navegador la recalcula con la misma función, en hora
  argentina (trampa 1).
- **Un puesto se enlaza a su ficha de librería o emprendimiento guardando el slug**
  (congelado al publicar, trampa 10), y el build lo enlaza solo si esa ficha está
  publicada — el mismo trato que `ofrecidaPor` de una suscripción.
- **La retención de la Guía no recorre las ferias** (`COLECCIONES_SOLO_DEL_PANEL`):
  sin dato de un tercero no hay nada que vencer, y una feria sin publicar es un
  borrador del equipo.

**Qué se descartó:** una colección aparte para los puestos (se editan con su feria y
se publican con ella: la misma razón por la que las sesiones no son documentos),
un horario estructurado para `openingHours` (es texto libre por temporada; un
formato inventado es peor que ninguno, B-982) y publicar el WhatsApp por defecto.

## D-1293 · `/leer-cerca` le pide los tiles a OpenStreetMap al cargar: excepción aceptada a D-254 y D-340, solo en esa ruta

**B-2244, 2026-12-03, auditor-privacidad #5.** D-254 sacó el `preconnect` a GA4 y
D-340 autoalojó las tipografías con el mismo criterio: **ninguna página le avisa a
un tercero que alguien entró antes de que esa persona haga algo**. El mapa «Leer
cerca» (B-2232) lo rompe: al cargar, la island pide los tiles a
`tile.openstreetmap.org`, que ve la IP y la zona del mapa que se mira; y al elegir
un barrio o una ciudad le pregunta a `nominatim.openstreetmap.org` dónde queda
(viaja solo el nombre de la zona, una vez por zona y visita).

**Qué se decidió: se acepta, solo en `/leer-cerca`, y no se cambia el
comportamiento.**

- **No es medición.** D-254 y D-340 cuidan la promesa de D-250 —«hasta que la
  persona decide, no se mide»— frente a infraestructura que sale **en todas las
  páginas** desde el layout. Los tiles son el contenido que la persona fue a
  buscar a esa página: sin ellos no hay mapa. Un tile es una imagen: no trae
  scripts a la página, y Leaflet viaja en el bundle propio, no desde un CDN.
- **Una sola ruta, y por su nombre.** Ninguna otra página carga Leaflet; la portada
  y los hubs enlazan a `/leer-cerca`, no lo embeben. Sumar un mapa a otra página es
  otra decisión, no esta.
- **Lo que viaja a Nominatim es el nombre de una zona pública** (un barrio o una
  ciudad del desplegable), nunca lo que la persona tipea ni su ubicación.

**Qué se descartó:** cargar el mapa recién con un botón («Ver el mapa»). Protege de
un tercero que no mide, a cambio de un toque más en la única página cuyo contenido
es el mapa. Si algún día se embebe un mapa en otra página, esa sí se carga con
botón. Tampoco se autoalojan los tiles: es un servidor de tiles propio para un
pedido de un solo dueño.

La fila 35 de `docs/07-seguridad.md` apunta acá.

## D-1296 · La CSP de contenido va en Report-Only, sin endpoint de reportes, y las alertas falsificables se aceptan

**B-2245, 2026-12-03 (pen-test).** Tres decisiones del endurecimiento, tomadas por
lo recomendado:

- **CSP en `Content-Security-Policy-Report-Only`, sin `report-uri`.** Los reportes
  se miran en la consola del navegador. Un endpoint propio sería otra entrada anónima
  que recibe URLs de páginas visitadas; uno de terceros saca un dato de navegación del
  proyecto. Se pasa a `enforce` después de mirar la consola del sitio y del panel unos
  días (B-2247, vigilado).
- **`script-src` con hashes y sin `'unsafe-inline'`.** Astro inlinea siempre cinco
  scripts de hidratación (texto fijo de su runtime); los propios dejan de inlinearse
  (`assetsInlineLimit` en `astro.config.mjs`) para no sumar un hash por componente.
  `style-src` sí lleva `'unsafe-inline'` (atributos `style`, Leaflet), e `img-src`
  lleva `https:` entero porque las imágenes `externa` de una actividad son de
  cualquier host. La tabla está en `docs/07-seguridad.md` § «Las cabeceras de
  seguridad de Hosting».
- **El aviso de «verificación del navegador» se puede falsificar y se acepta.** Lo
  peor es un mail por hora de ruido; un umbral sostenido escondería el caso real (una
  persona, un aviso). Si aparece ruido, el paso de consola está escrito
  (`docs/08-operacion.md`) y vigilado en B-2248.
  **También el mismo día, la CSP pasó a `enforce`** (B-2247): el dueño pidió
  verificar con una recorrida activa de producción en vez de esperar días mirando la
  consola. La recorrida encontró una sola violación (la prueba de `eval` de Zod 4),
  se arregló en el código y no con `'unsafe-eval'`.
  **Actualizado el mismo día:** el dueño aprobó el umbral sin esperar al ruido
  (B-2248): 3 o más avisos en 15 minutos, con los comandos de GCP en
  `docs/08-operacion.md` como acción suya.

**Descartado:** `'unsafe-inline'` en `script-src` (la CSP no frenaría la inyección,
que es para lo que existe); la CSP de Astro por `<meta>` (no admite `Report-Only` ni
`frame-ancestors`).

## D-1297 · Dos casillas internas para no arrobar al organizador o al tallerista en el texto para redes

**B-2176, 2026-12-03.** La publicadora pidió «algunos etiquetados menos»; el dueño
contestó que sí a poder sacar, en una actividad puntual, la cuenta del organizador o
del tallerista del texto para redes.

- **Dos booleanos dentro de `difusion`** (`noArrobarOrganizador`,
  `noArrobarTallerista`), no un campo nuevo de primer nivel: `difusion` ya es interno
  por definición (§3.2, §5.1) y ninguna proyección lo lee, así que el campo nace
  privado sin tocar ninguna whitelist.
- **Default apagado, y el documento viejo se lee igual** (D-26): sin el campo, el pie
  arroba a las dos cuentas como antes. No hay migración.
- **Sacan solo la cuenta derivada.** Lo escrito a mano en «Arrobar al publicar» sale
  aunque sea la misma cuenta: es un pedido explícito y la casilla dice «no arrobar al
  organizador», no «no arrobar a esta cuenta nunca».
- **La placa para Instagram no cambia**: no arroba a nadie (D-1278).
- **Duplicar las copia con la casilla «La difusión»**, que sigue naciendo apagada.

**Descartado:** una lista de «cuentas a no arrobar» (más general, pero es un segundo
campo de handles a normalizar para un caso que hoy son dos cuentas conocidas);
borrar el Instagram del organizador o del tallerista (rompe la ficha pública y el
evento de Calendar, que sí lo muestran).

## D-1298 · El tablero del catálogo lo calcula la Function de frescura con el código del panel empaquetado, y el panel lo lee de un documento

**B-379, 2026-12-03 (roadmap D5).** Antes el panel leía `/actividades` entera cada vez
que se abría Estadísticas y agrupaba en el navegador: con miles de actividades,
miles de lecturas y una pantalla lenta. Tomado lo recomendado:

- **Un documento, `sistema/estado-del-catalogo`**, con todo lo que dibuja la
  pestaña «El catálogo» (`estado`, `sedes`, `ritmo`) y los `titulos` por slug que
  usa «El sitio público». Las listas de avisos llevan solo `id` y `titulo`, para
  abrir cada actividad (el panel la lee por id al tocarla). Sin regla nueva: ya
  vale `sistema/*` → lectura admin, escritura `false`.
- **Lo recalcula `verificarFrescuraDelSitio`**, que ya corre cada 30 minutos: sin
  un job de Scheduler más (D-1292). Recalcula si hay una **marca** posterior al
  último cálculo, si cambió el día en Buenos Aires (el tablero cuenta solo lo
  actual o futuro, decisión del dueño del 2026-12-03) o si cambió la versión. La
  marca (`marcadoEn`) la escribe `syncCalendar` dentro del mismo
  `if (pideRebuild(...))` que la del rebuild: el write-back de `calendarEventId`
  no cuenta como cambio (trampa 3). El cálculo guarda `calculadoSobre` = la marca
  que leyó antes de leer la colección, así que una edición durante el cálculo no
  se pierde (la carrera de B-85).
- **Una sola implementación del cálculo, empaquetada.** `functions/` no puede
  importar `src/` (D-20), y el cálculo depende de una docena de módulos del panel.
  En vez de copiarlo a mano, `npm run generar:tablero` empaqueta
  `src/lib/tableroDelCatalogo.ts` con esbuild en
  `functions/tablero-del-catalogo.generado.js` (commiteado: el deploy no lo
  regenera), y `tests/tablero-del-catalogo.test.ts` vuelve a empaquetar y compara
  byte a byte. `esbuild` pasa a ser `devDependency` explícita (antes llegaba solo
  por Vite).
- **El panel nunca depende del documento.** Si no existe (antes de la primera
  corrida después del deploy), es de otra versión, es más viejo que 26 horas o
  vino sin tablero (no entraba en 1 MiB, ~8.000 actividades), calcula en el
  navegador como antes. Con documento muestra «Calculado hace N minutos», avisa si
  hubo cambios después y ofrece «Recalcular ahora» (lee la colección, como antes).
- **La foto mensual (`fotoDelCatalogo.ts`) queda igual**: la saca el listado del
  panel, que ya tiene la colección en memoria por su cuenta; moverla no ahorra
  nada.

**Dos ajustes del `auditor-trampas` antes del push:** si la última vez el tablero
no entraba (`tablero: null`), una marca no fuerza recálculo —una edición no lo
achica, y se leería la colección entera cada media hora para no guardar nada—:
solo el cambio de día. Y la forma del tablero quedó atada a
`VERSION_DEL_TABLERO` por un test (la lista de claves en
`tests/tablero-del-catalogo.test.ts`): cambiar la forma obliga a subir la versión.

**Costo, dicho:** abrir Estadísticas pasa de N lecturas a **una**. Del lado del
servidor, cada recálculo cuesta N: uno por día sin ediciones, y uno por cada media
hora con ediciones. Con 550 actividades son entre ~550 y unas pocas miles de
lecturas por día, chico al lado de las ~25.000 que ya lee la frescura.

**Descartado:** recalcular en cada `onDocumentWritten` (N lecturas por edición,
sin debounce); una Function nueva programada (otro job que se cobra); copiar el
cálculo a mano en `functions/` (dos «¿ya pasó?», la clase de B-88); calcularlo en
el build de Astro (el build corre solo cuando cambia algo publicado, y los
borradores también cuentan en el tablero); un contador incremental (cada aviso
depende del reloj, no solo de la escritura).

## D-1299 · El público del sitio tiene perfil y cuentas, y D-630 queda reemplazada

**B-2249, decidido por el dueño el 2026-12-03.** Diseño completo en
[`prd/07-perfil-de-usuario.md`](prd/07-perfil-de-usuario.md). **Reemplaza a
D-630** («no hay cuenta, el sitio no guarda un dato de nadie») y cambia la
promesa que sostenía B-102. Nada de esto está construido: hasta la tajada 1 del
PRD, el sitio sigue como lo describe D-630.

Lo que decidió el dueño:

- **El perfil es la home de cada persona, en una página propia** (`/mi-perfil`).
  La home pública no cambia.
- **Adentro van** los favoritos de actividades **y de Espacios**, «Mi barrio y lo
  que me gusta», «Novedades desde tu última visita» y «Mi agenda» con lo marcado
  «voy», exportable a Google Calendar y `.ics`.
- **Cuenta sin pedir nada por defecto** —login anónimo de Firebase—, y **pasar al
  teléfono con un QR o un código** que entra con ese mismo usuario.
- **Además, login con Google y con mail y contraseña**, vinculando la cuenta
  anónima sin perder lo guardado. El mail y contraseña **se le recomendó no
  hacerlo** (es el único camino que obliga a custodiar secretos y recuperación) y
  el dueño decidió hacerlo igual.

Lo que el PRD decide para poder construirlo, y que no se revisa sin motivo:

- **`/perfiles/{uid}`, un documento por persona**, que guarda slugs y nunca
  copias. No `/usuarios`, que ya es el directorio de las cuentas del equipo.
- **Nadie lee un perfil ajeno, tampoco el admin**: la regla no tiene `esAdmin()`.
  El equipo ve totales con piso de 5 en `sistema/perfiles`.
- **La cuenta anónima nace con el primer gesto que guarda, no con la visita**, y
  el SDK se importa dinámico en ese momento. La variante «recién al pasar al
  teléfono o crear cuenta» la descartó el dueño el 2026-12-04.
- **El sitio público usa una app de Firebase con nombre propio**, para que su
  sesión no se pise con la del panel en el mismo origen.
- **El traspaso al teléfono** es un código de un solo uso, de 10 minutos,
  guardado como hash, emitido por una Function con custom token, **con
  aprobación en el dispositivo que lo emitió** y **solo para perfiles sin
  cuenta**.
- **Lo que ya estaba en `localStorage` no se sube en silencio**: se pregunta una
  vez, y «dejarlo solo acá» se respeta.
- **La analítica no recibe el `uid` ni el mail**, ni nada derivado.
- **Las promesas públicas cambian en la misma tajada que el código**: el texto de
  `/mis-favoritos`, `/apoyar`, `/ayuda`, el pie, una página `/privacidad` nueva y
  `tests/promesas-sobre-datos.test.ts`.

**Descartado:** cambiar la home pública según quién entra (rompe el sitio
estático y el SEO); una subcolección por guardado (más lecturas y reglas más
largas para un documento que pesa menos de 60 KB); que el admin pueda leer
perfiles «para dar soporte» (no hay forma de verificar quién pide); el `user_id`
de GA4; emitir códigos de traspaso desde una cuenta con mail (un QR robado daría
acceso a una cuenta permanente).

**Las cinco preguntas del § 16 del PRD, respondidas por el dueño el 2026-12-04:**

1. **El perfil nace en el servidor con el primer «Guardar»**, no al pasar al
   teléfono.
2. **El responsable que nombra `/privacidad` es Gonzalo Benoffi, con contacto
   `agendaleh@gmail.com`.** La base **se inscribe** en el Registro Nacional de
   Bases de Datos (Ley 25.326) antes de la tajada 5, que es cuando se guarda un
   mail.
3. **No se pasa a Identity Platform.**
4. **La página es `/mi-perfil`.**
5. **Ningún perfil se borra por abandono**, tenga cuenta o no. Se descartó el
   borrado a los 30 días (vacíos) y a los 180 (con contenido); solo se limpian
   los usuarios anónimos de Auth sin documento y los códigos de traspaso
   vencidos. `/privacidad` dice «dura hasta que lo borres».

**Principio, del dueño el mismo día: todo tiene que ser a favor de la persona.**
Borrar la cuenta y exportar los datos son parte de la primera tajada y valen
para todos los tipos de cuenta. En la tajada 5 se suma **entrar con un link por
mail, sin contraseña**, ofrecido primero; mail y contraseña queda como
alternativa.

## D-1300 · Un emprendimiento lleva una sola imagen, su logo, y se ve en el listado

**B-2259, decidido por el dueño el 2026-12-07.** Es **una excepción a D-146** (las
filas del listado son tipográficas), acotada a `/guia/emprendimientos`:

- **La fila muestra el logo** a 56 px al lado del nombre, `loading="lazy"`, con
  `width`/`height` y `alt=""` (el nombre está al lado). Sin logo, la fila queda
  como antes. El listado de la agenda y las otras guías siguen sin imágenes.
- **Una sola imagen por emprendimiento**: `MAXIMO_IMAGENES_EMPRENDIMIENTO = 1`, en
  el schema, el editor y `firestore.rules`.
- **El logo del formulario público se pone solo** al abrir en el panel una ficha
  sin imagen (antes esperaba «Usar como foto»). Con imagen, «Usar como logo» la
  reemplaza. La copia que queda sin dueño si se cancela la barre
  `limpieza-imagenes`.

**Por qué:** en un directorio de marcas chicas el logo es lo que se reconoce, y
con el paso manual se publicaban fichas sin él.


## D-1301 · Las placas de la agenda llevan varias actividades, salen del índice publicado y el copy tiene tope de 2000

**B-2260, pedido del dueño el 2026-12-11**, con la plantilla «Próximos eventos»
(cuatro filas: el día y el título) y un copy de ejemplo. **Amplía D-1278** —que
sumó la placa de una actividad y la de una efeméride— con una tercera: **varias
actividades por placa, elegidas a mano**.

- **Una pantalla propia**, Difusión → Placas de la agenda: se eligen uno o varios
  días de los próximos 14, se marcan las actividades de esos días y salen las
  placas de a cuatro (`FILAS_POR_PLACA`), en orden de día y de hora, y el copy.
- **Sale del `events.json` publicado, como el correo (D-801)**, y no de Firestore:
  lo que se anuncia es lo que el sitio muestra, y nada de lo que el índice no lleva
  —dirección, contacto, link de la reunión— está a mano. Por eso el copy nombra al
  organizador y **no lo arroba**: los handles no están en el índice. Una actividad
  recién guardada aparece después del próximo build, y la pantalla lo dice.
- **La plantilla es la del dueño, no la identidad del sitio**: degradé, ribetes y
  tarjeta blanca con tabla azul. Se eligen el título, el color de los ribetes y el
  fondo como **dos colores (arriba y abajo)** para conservar el degradé; el mismo
  color en los dos da uno liso. Las tipografías sí son las del sitio (Public Sans
  700 con trazo, Archivo Narrow), para no bajar otra familia.
- **El copy tiene tope de 2000 caracteres** (pedido explícito; Instagram corta en
  2200, `LIMITE_DEL_POSTEO`). Si no entra, primero saca los «Organiza …» y después
  corta del final **diciendo** «…y N más», el criterio de `posteoDeLaSemana`. Se
  puede retocar en la pantalla antes de copiarlo.
- **Nada se publica solo** (D-1278): las placas se bajan como PNG y el copy se copia.
