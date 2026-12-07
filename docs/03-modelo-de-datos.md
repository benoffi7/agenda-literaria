# Modelo de datos

La definición canónica está en el **§3 del [`CLAUDE.md`](../CLAUDE.md)** y su
traducción a TypeScript en [`src/types/actividad.ts`](../src/types/actividad.ts).
Este documento no la repite: explica cómo se usa y dónde están las trampas.

## Colecciones

| Ruta | Qué guarda | Quién escribe |
|---|---|---|
| `/actividades/{id}` | una actividad con sus N sesiones embebidas | panel (claim `admin`, o `publicador` **solo sobre las suyas** — B-888) y `syncCalendar` |
| `/actividades/{id}/versiones/{version}` | historial de versiones (§12) | `guardarVersion` y `guardarVersionAlBorrar` (Admin SDK) |
| `/actividades/{id}/sincronizacion/calendar` | `{ huellas: { [sesionId]: string }, actualizado }`: la huella del último evento que Calendar aceptó por sesión (B-2218, D-1277). Ningún cliente la lee ni la escribe | `syncCalendar` (Admin SDK) |
| `/opciones/{campo}` | taxonomías autogestionadas (§4) | panel y scripts |
| `/sistema/analitica-serie` | la serie diaria de visitas del gráfico del panel (B-2236): `{ version, generadoEn, zona, desde, hasta, dias: [{ dia: 'AAAA-MM-DD', visitas, vistas, nuevos }], actualizado }`. Solo agregados por día y solo métricas que se pueden sumar (sesiones, páginas vistas, gente nueva); sin el panel. **Acumulativa**: cada corrida pide todo desde el 2026-09-01 y lo une con lo guardado, lo nuevo gana. `hasta` es el último día pedido, para distinguir un día en cero de uno sin medir. Lectura solo admin, como todo `sistema/*` | `traerAnaliticaDelSitio`, en transacción, después del resumen y aparte de él |
| `/sistema/audiencia-del-mes` | la audiencia del último mes cerrado: `{ mes: 'AAAA-MM', personas, vistas, actualizado }` y nada más (roadmap 3.3, B-771). Documento aparte de `sistema/analitica-sitio` porque es lo único de la analítica que va a una página pública (`/anunciar`); el build lo **proyecta** (`audienciaProyectada`) | `traerAnaliticaDelSitio`, en transacción; marca el rebuild cuando cambia el mes |
| `/sistema/estado-del-catalogo` | el tablero «Estado del catálogo» ya calculado (B-379, D-1298): `{ version, calculadoEn, calculadoSobre, marcadoEn, bytes, tablero: { estado, sedes, ritmo, titulos } }`. Los avisos nombran actividades solo por `id` y `titulo`. `tablero: null` si no entraba en un documento. Lectura solo admin, como todo `sistema/*` | `syncCalendar` escribe solo `marcadoEn`; `verificarFrescuraDelSitio` recalcula el resto |
| `/sistema/rebuild` | flag de rebuild pendiente y estado de los reintentos (§8) | `syncCalendar`, `rebuildPorOpciones`, `dispararRebuild` |
| `/reportes/{id}` | bugs y sugerencias cargados desde el panel | panel (crea), `reporteAIssue` (mueve el estado) y `borrarPropuestasVencidas` (borra los resueltos a los 180 días, B-2213) |
| `/sistema/latidos` | cuándo terminó bien cada barrido diario: un campo por barrido (B-2220) | cada barrido, al terminar; lo lee `verificarFrescuraDelSitio` |
| `/propuestas/{id}` | actividades que propone alguien de afuera, antes de existir como actividad (B-830) | **va a ser** el formulario público de `/proponer` (crea) y el panel (revisa). **Hoy el `create` sigue cerrado a admin** hasta que App Check exija — B-836a |
| `/usuarios/{uid}` | el mail de cada cuenta del panel: `{ email, actualizadoEn }` y nada más (B-888) | cada cuenta el suyo, **al entrar**, con el mail de su propio ID token (`AdminApp` lo llama desde el observador de auth) |
| `/fotosDelCatalogo/{mes}` | la foto mensual del tablero: los conteos de `estadoDelCatalogo`, sin ninguna actividad nombrada (B-378) | el panel de un **admin**, la primera vez que carga el catálogo en el mes; nadie la reescribe ni la borra |
| `/slugs/{slug}` | el índice de direcciones web: `{ actividadId, porUid, creadoEn }` (B-888, D-660) | el panel, **en el mismo `writeBatch` que la actividad**; y `scripts/sembrar-slugs.mjs` con el Admin SDK, que además deja el centinela `_indice`. Qué escribir y qué borrar lo decide `scripts/slugs-a-reconciliar.mjs`, puro y testeado aparte |

`{campo}` de opciones es uno de: `arancel`, `tipo`, `barrio`, `provincia`,
`ciudad`, `plataforma`, `tags`, `incluye-actividad` — más los seis de las
suscripciones y los tres de los lugares. La lista autoritativa es
`CAMPOS_TAXONOMIA` (`src/types/actividad.ts`).

**`provincia` y `ciudad` entraron con B-950** (D-710), y con ellas la geografía
de una sede quedó entera y toda de taxonomía. Antes `barrio` era taxonomía y
`ciudad` un `<input>` de texto libre, y `provincia` no existía en ningún lado.

**`/usuarios` existe para no meterle el mail al documento de la actividad**, que
es lo que D-610 decidió que no se hace. Los dos costos que fundaron esa decisión
son del **campo en `/actividades`**, no del dato: un dato personal más del que
acordarse en cada salida pública (§5.1) y el mail copiado dentro de cada versión
del §12, o sea imborrable. Acá vive una vez, fuera de `toPublic` y fuera del
historial, y renombrar una cuenta se arregla en un lugar.

**No guarda el rol**, a propósito: el rol es el custom claim del token y ése es su
único dueño. Copiarlo sería una segunda fuente de verdad que se desincroniza en
silencio el día que el dueño cambie un claim y la persona no vuelva a entrar.

### `/slugs/{slug}` — el índice de direcciones web (B-888, D-660)

Un documento por dirección web tomada, con el id **igual al slug**. Existe porque
la regla de B-888 le rechaza al publicador la query que barría la colección
(trampa 7), y el slug único es un invariante de **todo** el catálogo: no se
verifica mirando solo lo propio. Acá la pregunta se contesta con un `get` por id.

```
/slugs/{slug}
  actividadId: string     // quién lo usa
  porUid: string          // quién lo reservó (la regla lo exige igual al del token)
  creadoEn: Timestamp     // `request.time`, así no se antedata
```

**No es un espejo del slug: es la unicidad misma.** La reserva viaja en el mismo
`writeBatch` que la actividad y `allow update: if false`, así que un slug ya
reservado hace que el batch entero se rechace — dos guardados simultáneos con el
mismo slug **ya no pasan los dos**, que es lo que sí pasaba con el barrido
(check-then-write).

Lo escriben **los cuatro lugares que escriben el slug**, y solo esos: crear,
editar cuando cambió (posible únicamente antes de publicar, trampa 10), borrar y
restaurar desde el historial. Los cuatro pasan por `src/lib/slugs.ts`.

**`/slugs/_indice` es el centinela**, y no es un documento más: lo escribe solo el
script de siembra, y mientras no está `slugLibre()` **se niega a contestar** en vez
de decir «libre» sobre una dirección ya publicada. El `_` lo hace inalcanzable
como slug —`slugify` solo produce `[a-z0-9-]`— y la regla lo exige con un
`matches`, así que ningún cliente lo puede crear.

**El nombre de la taxonomía no siempre es el del campo del documento**, y ya era
así antes de la sexta: `barrio` vive en `sede.barrio` y `plataforma` en
`online.plataforma`. `incluye-actividad` agrega el caso inverso —el documento dice
`incluye`— y es a propósito: los PRDs traen `incluye-suscripcion` e
`incluye-lugar`, y «merienda» y «proyector» no pertenecen a la misma lista
([`prd/README.md`](prd/README.md) § 3).

### `/fotosDelCatalogo/{mes}` — la foto mensual del tablero (B-378)

Un documento por mes, con id `AAAA-MM` en la hora del proyecto (trampa 1):

```
mes: string          // == el id
version: number      // VERSION_DE_FOTO: la forma de `catalogo`
tomadaEn: Timestamp  // serverTimestamp(): el primer día del mes en que un admin abrió el panel
catalogo: {...}      // EstadoDelCatalogo, con `avisos` reducido a [{ clase, cantidad }]
```

Existe porque **el tablero es una foto y no una serie**: el catálogo de un mes que
pasó no se puede reconstruir —las actividades se editan y se borran—, así que la
tendencia solo existe si se guarda a tiempo. Todavía no hay pantalla que la
dibuje; se guarda desde ya porque la foto que no se sacó no se recupera.

**La saca el panel y no una Function**, porque los números tienen que ser los del
tablero y `estadoDelCatalogo` vive en `src/` (D-20): una Function tendría que
reescribir «¿ya pasó?», que es la clase de B-88. El costo: la foto es del primer
día del mes **en que un admin abrió el panel**, no del día 1, y por eso guarda
`tomadaEn`. Solo la saca un admin (`useActividades`, con rol `admin`): un
publicador ve una parte del catálogo y sacaría la foto de esa parte. Lo decide
`src/lib/fotoDelCatalogo.ts`.

Si cambia la forma de `EstadoDelCatalogo` de un modo que un lector viejo no
entendería, sube `VERSION_DE_FOTO`: la serie va a mezclar versiones.

### `/sistema/rebuild`

Documento único. No lo lee nadie más que la Function del schedule, pero es
donde hay que mirar cuando el sitio no se actualiza
([`08-operacion.md`](08-operacion.md)).

```
pendiente: boolean        // hay cambios sin publicar
motivo: string            // "actividad abc123" / "opciones/tags"
actualizado: Timestamp    // cuándo se marcó
disparado: Timestamp      // cuándo salió el último dispatch OK
intentos: number          // fallos CONSECUTIVOS del dispatch; 0 = todo bien
ultimoError: string|null  // el error del último fallo, recortado a 300 chars
ultimoIntento: Timestamp  // de acá sale el backoff exponencial
agotado: boolean          // se rindió: no reintenta hasta un cambio nuevo
```

Los cuatro últimos son de B-13. `intentos` se resetea con un disparo exitoso o
con un cambio nuevo (D-23): un cambio nuevo merece sus propios intentos, y es
lo que hace que el lazo se recupere solo cuando el problema de fondo se arregla.

`ultimoIntento` y `disparado` se escriben como `Date` y no con
`serverTimestamp()`: la lógica del backoff lee `ultimoIntento` de vuelta para
comparar, y el sentinel de servidor no se puede comparar con nada. `actualizado`
sí usa `serverTimestamp()` porque nadie lo lee para decidir.

## Las dos representaciones de una actividad

Hay dos formas del mismo dato y conviene no confundirlas:

| | `Actividad` | `ActividadForm` |
|---|---|---|
| Dónde vive | Firestore | estado del formulario |
| Fechas | `Timestamp` | `string` de `datetime-local` |
| Campos de auditoría | sí | no |
| Definida en | `types/actividad.ts` | `types/actividad.ts` |

La conversión es en [`src/lib/actividades.ts`](../src/lib/actividades.ts):

- `formADocumento(form, uid, esNuevo)` — form → Firestore
- `documentoAForm(actividad)` — Firestore → form

El ida y vuelta está testeado (`tests/actividades.integracion.test.ts`): no debe
perder datos, y en particular no debe perder los ids de sesión.

## Sesiones — la parte delicada

```
sesiones: [{
  id: 'ses_<uuid>',       // generado en el cliente, NUNCA por índice
  inicio: Timestamp,
  fin: Timestamp,         // la duración sale de acá
  tema: string | null,    // B-2169 — con página, sin links de la reunión
  lectura: string | null, // B-2182 — con página, sin ningún link
  cancelada: boolean,
  motivoCancelacion: string | null, // B-98 — por qué se canceló; null si no está cancelado
  calendarEventId: string | null,
  comisionId: string | null,  // B-181 — de qué comisión es, o null
  horarioAConfirmar: boolean  // B-2175 — el organizador dijo el día y no la hora
}]
```

**El `tema` no puede llevar el link de una reunión** (B-2169). Sale a la página de
detalle, al JSON-LD, al texto para redes, al título y a la descripción del evento
de Calendar —`sinLinksDeReunion` sanea solo la descripción de la actividad, no la
línea «Tema: …»— y al título del `.ics`, que una vez bajado no se actualiza. Con página
(`publicado` o `cancelado`) el schema rechaza una URL o el host de una videollamada
en el tema de **cualquier** encuentro, con `MENSAJES_DE_PRIVACIDAD.temaConLink`; en
borrador no traba. La regla está en el origen y no en cada salida, para que no
deriven por separado (B-88).

**La `lectura`, tampoco, y ahí no pasa ningún link** (B-2182). Sale a la página, a
la descripción del evento público y al texto para redes. Lo natural en ese campo
es pegar el link al texto, y un PDF así publicaría lo que
`material.items[].publico: false` esconde: el link va en «Material». Con página el
schema rechaza cualquier URL o host de videollamada (`lecturaConLink`). En el
editor, el campo aparece también cuando el tipo no lo pide pero tiene algo escrito,
porque se guarda y se publica igual.

### Un encuentro sin horario (B-2175)

**`horarioAConfirmar: true` es «se sabe el día, no la hora».** `inicio` y `fin`
siguen siendo `Timestamp` —no hay una segunda forma de fecha en el modelo—, puestos
en el día entero: 00:00 y 23:59 de Buenos Aires, que es lo que escribe
`formADocumento` aunque la fila traiga otras horas. **Esas dos horas son un
relleno y ninguna salida las imprime**: lo que decide qué se muestra es el flag,
nunca la hora. El encuentro cuenta como «por venir» hasta que termina el día (el
tríptico y el correo miden por el día, `encuentroPorVenir`).

| Salida | Qué dice |
|---|---|
| tarjeta, tríptico, correo | «Horario a confirmar» (`HORARIO_A_CONFIRMAR_CORTO`) |
| página de detalle, texto para redes | «Horario a confirmar por el organizador» (`HORARIO_A_CONFIRMAR`), sin hora de fin |
| JSON-LD | `startDate`/`endDate` con **solo la fecha** (`2026-10-03`) |
| evento de Calendar, `.ics`, «Agendar en Google» | **de día completo** (`date`, fin exclusivo); la frase arriba de la descripción del evento |
| calendario del panel | `¿hora?` en la columna de la hora |

Las dos frases viven en `functions/calendario.js` (`@calendario`), con `diaEnZona`
y `diaSiguiente`, porque las comparten la Function y el sitio (D-20). En el
índice (`events.json`) el campo sale **solo cuando es `true`**, en las sesiones de
cada actividad y en el eje plano de encuentros. Un documento anterior al campo se
lee con horario (D-26).

### Un encuentro cancelado (B-98)

**Cancelar un encuentro es un anuncio, no un borrado.** Desde B-98 —desvío del
§7.3 del `CLAUDE.md`, aprobado por el dueño el 2026-08-26— el encuentro cancelado
**conserva su evento** de Calendar y su `calendarEventId`: el evento pasa a
titularse `CANCELADO — …` y lleva el motivo arriba de la descripción. Borrar la
fila del encuentro, o despublicar la actividad, siguen borrando eventos.

| Campo | Regla |
|---|---|
| `cancelada` | el encuentro no se hace. Se sigue contando para el número «Encuentro 3 de 8» (D-95) |
| `motivoCancelacion` | texto libre, público, hasta 200 caracteres. **Solo se guarda con `cancelada: true`**: `formADocumento` escribe `null` en un encuentro vivo aunque el formulario conserve lo tipeado, así un motivo viejo no reaparece al volver a cancelar. La clave se escribe siempre, como `comisionId` |

- **Qué es público.** El motivo sale al evento de Calendar y a la página de
  detalle; **no** al `events.json` (el índice proyecta de cada sesión solo
  `inicio`, `fin` y `cancelada`), ni al texto para redes, ni a la analítica (que
  conoce la ruta `sesiones.N.motivoCancelacion`, nunca el texto). La regla de
  «hay motivo» es una sola, `motivoDeCancelacion` de `functions/calendario.js`, y
  la importan el evento y `toPublic` (D-20): con el encuentro vivo, o en blanco,
  es `null`.
- **Sin links de la reunión.** Con página (`publicado` o `cancelado`) el schema
  rechaza un motivo con una URL o el host de una videollamada — es la primera
  línea del evento público (trampa 5), el mismo criterio que la etiqueta de una
  comisión. En borrador, o en un encuentro descancelado, no traba.
- **Documentos anteriores a B-98** no tienen el campo y se leen como «cancelado
  sin motivo» (`?? ''` en el formulario, D-26). Los cancelados que ya tenían el
  evento borrado quedan con `calendarEventId: null`: en la próxima edición de la
  actividad el diff les **crea** el evento, ya anunciado como cancelado
  (`debeExistir` es solo «la actividad está publicada»).
- **Las copias** —duplicar la fila, duplicar la actividad— no heredan ni la
  cancelación ni el motivo.

**El `id` es la llave de todo el sync a Calendar.** Se genera con
`nuevaSesionId()` de [`src/lib/sesiones.ts`](../src/lib/sesiones.ts) al crear la
fila del formulario.

Si se usara el índice del array, borrar la sesión 3 renumera todo y el diff
creería que cambiaron cinco encuentros en vez de uno: borraría y recrearía
eventos que la gente ya tiene agendados, perdiendo sus recordatorios y
suscripciones (trampa 2). Hay tests específicos para esto en
`tests/calendario.test.ts`.

`calendarEventId` lo escribe la Function, **y desde B-150 solo la Function**.

El panel sigue emitiendo el campo en cada guardado —tiene que emitirlo: la
escritura es un `updateDoc` que **reemplaza el array `sesiones` entero**, así que
una clave ausente adentro de cada elemento borraría el id de todas las sesiones y
la pasada siguiente del sync crearía N eventos duplicados— pero ya no emite el
valor del formulario: `actualizarActividad` **relee el documento** y
`fusionarSesiones` (`src/lib/actividades.ts`) repone los campos de máquina
emparejando por id de sesión. La lista de cuáles son se importa de `@historial`,
o sea la misma que usa el trigger del historial para decidir qué escribe la
máquina (§12, D-41): dos listas se separan sin que nada falle.

La red de abajo sigue puesta: la Function **repone** el id en cada
sincronización si el documento vino sin él (D-91, B-80). Antes de B-150 esa red
era lo único que había, y tapaba una ventana que duraba lo que tardara alguien en
guardar desde un listado refrescado antes del write-back — o sea minutos. Ahora
la ventana es la del `updateDoc` y la red cubre solo eso.

**El id del evento de Calendar se deriva del id de sesión** (`ses_<uuid>` sin el
`_` ni los guiones, `idDeEvento` en
[`functions/sincronizacion.js`](../functions/sincronizacion.js)): así una
reentrega del evento de Firestore no puede crear un segundo evento (D-90). Los
eventos creados antes de eso conservan el id que les dio Google, y se siguen
encontrando por este campo — que es, y sigue siendo, la única referencia entre
una sesión y su evento.

**Al duplicar una actividad, los ids se rehacen y `calendarEventId` vuelve a
`null`** (`src/lib/duplicar.ts`). Dos actividades con los mismos ids de sesión
harían que editar una toque los eventos de la otra: el diff del §7.2 no tiene
forma de distinguirlas.

## `comisiones` — las opciones para sumarse a un ciclo (B-181, D-530)

```
comisiones: [{
  id: 'com_<uuid>',       // generado en el cliente, NUNCA por índice
  etiqueta: string        // «Martes 19 h». Libre, no es taxonomía
}]
```

**El eje que el modelo no podía expresar.** `sesiones` es una **secuencia**: N
filas son N encuentros que pasan todos y quien se anota va a todos. Un club que
abre cuatro horarios del mismo ciclo tiene cuatro grupos de filas que son
**alternativas excluyentes** — cada persona va a una sola.

Vacío o ausente es «no tiene comisiones», que es el caso de **todas** las
actividades de hoy.

### La forma: plana, con la referencia en cada encuentro

Los encuentros **no** viven adentro de la comisión. La lista sigue siendo plana y
cada fila lleva su `comisionId`, y eso es lo que hace que el diff contra Calendar
(§7.2), los filtros, la tarjeta, «la próxima fecha» y el sitemap no se toquen. El
razonamiento completo está en **[D-530](06-decisiones.md#d-530--las-comisiones-de-un-ciclo-son-un-comisionid-en-cada-encuentro-no-encuentros-anidados)**.

### Las tres reglas que el schema exige (al publicar)

1. **La etiqueta no puede estar vacía.** Es lo único que se lee de una comisión:
   sale al título del evento y a la página.
2. **Dos comisiones no pueden llamarse igual** (comparando sin espacios ni
   mayúsculas). Ninguna salida muestra el id, así que dos «Martes 19 h» son dos
   grupos que nadie puede distinguir. **No es un `slugify`** (§4.2): esto no es
   una taxonomía que se reuse entre actividades, así que no hay nada que curar.
3. **Integridad referencial en los dos sentidos:** un `comisionId` tiene que
   existir en `comisiones`, y **si hay comisiones, todo encuentro pertenece a
   una**. Lo segundo es lo que impide el documento mitad y mitad, que multiplica
   dos dimensiones y hace ilegible la lista.

Y una cuarta, que no es de coherencia sino de privacidad: **la etiqueta no puede
llevar la dirección de una reunión**. Corre en `publicado` y en `cancelado` —los
dos estados con página indexada (B-110)—, mira hosts conocidos y no solo el
esquema, y **también tapa la puerta del historial** (`camposRestaurables` no
ofrece `comisiones` con un link sobre una actividad con página; y desde B-818 esa
puerta además valida el documento resultante contra el schema entero — D-540). El
motivo está en [`07-seguridad.md`](07-seguridad.md).

`functions/calendario.js` igual se defiende de un `comisionId` colgado
(`comisionDe` devuelve `null` y el encuentro se comporta como si no tuviera
comisión): el schema impide que el documento **nazca** así, y esa red es para el
que llegue editado a mano desde la consola. **La página, además, nunca pierde una
fila:** los grupos se filtran solo por «tiene encuentros», así que una comisión sin
nombre y los `comisionId` que no resuelven se pintan sin encabezado en vez de
desaparecer.

### Qué cambia en las salidas

| Salida | Con comisiones |
|---|---|
| evento de Calendar | el `summary` es «Club de Saer — Martes 19 h · Cap. 1-4», el encabezado de la descripción nombra la comisión y el número, y un bloque final nombra **las otras** opciones |
| el número «Encuentro 2 de 8» | se cuenta **dentro de la comisión** (D-95 sigue valiendo adentro del grupo: el cancelado se cuenta). Una comisión de una sola fecha **no** se numera |
| la **proyección** del §5.2 | viajan `comisiones` y el `comisionId` de cada sesión, con su celda en el barrido de centinelas. **Al `events.json` no llegan**: ese archivo es el índice del listado (`entradaDeIndice`), y el listado no agrupa. La proyección la lee el build de la página de detalle (§2.4) |
| página de detalle | el título pasa a «Elegí tu opción» y los encuentros se agrupan por comisión, con su encabezado |
| `rotuloCiclo` | cambia de sujeto: «2 opciones para sumarse · 2 encuentros cada una». Si las comisiones tienen distinta cantidad **no se elige un número** (ni el máximo ni el de la primera: las dos serían falsas para alguien) |
| JSON-LD | el `name` de cada `subEvent` sale de `tituloDeEvento`, **la misma función** que el `summary` del evento |

### En el panel

Se llaman **«Opciones para sumarse»** (la palabra del reporte del dueño) y viven
en la sección «Encuentros», que es donde está la pregunta «cuándo es esto». El
bloque aparece solo si la actividad es un ciclo —o si ya tiene comisiones
cargadas, para que no queden invisibles— y cada encuentro gana un desplegable.

**Borrar una comisión desengancha sus encuentros y no los borra** (`sinComision`,
`src/lib/comisiones.ts`, las dos mitades en una sola función). Son fechas
cargadas a mano.

## Fechas

**Siempre `Timestamp`, nunca strings** (trampa 1). Y siempre `timeZone`
explícito hacia Calendar (`America/Argentina/Buenos_Aires`). Es el bug clásico
de eventos corridos tres horas.

En el formulario las fechas son strings de `datetime-local` **interpretados en
hora argentina** —offset fijo `-03:00`, sin horario de verano—, no en la zona del
navegador (B-2209). La conversión de ida y vuelta está en `sesiones.ts`
(`aDatetimeLocal` / `deDatetimeLocal`) y testeada en varias zonas para que no
corra la hora.

## `tipo` único + `tags` array no es redundante

Firestore permite un solo `array-contains-any` por query. Si todo fuera a
`tags`, no se podrían cruzar dos filtros de array (§3.2).

## Taxonomías (§4)

Un patrón genérico resuelve cinco campos: desplegable enumerado + casilla
"Otro" cuyo valor se incorpora al desplegable para usos futuros.

```
/opciones/arancel
  valores: [
    { slug: 'gratis',       label: 'Gratis',           orden: 1, fijo: true,  usos: 0, aprobada: true },
    { slug: 'a-la-gorra',   label: 'A la gorra',       orden: 2, fijo: true,  usos: 0, aprobada: true },
    { slug: 'beca-parcial', label: 'Con beca parcial', orden: 9, fijo: false, usos: 3, aprobada: true },
    { slug: 'bono-social',  label: 'Bono social',      orden: 99, fijo: false, usos: 1,
      aprobada: false, huellaCreador: '3f9a1c07' }
  ]

/opciones/tipo
  valores: [
    // `tono` solo en las que alguien pintó a mano: ausente es «derivado del slug».
    { slug: 'taller', label: 'Taller', orden: 1, fijo: true, usos: 11, aprobada: true, tono: 290 },
    { slug: 'charla', label: 'Charla', orden: 5, fijo: true, usos: 1,  aprobada: true }
  ]
```

Un documento con array, no una subcolección: son pocas opciones y se leen todas
juntas para pintar el formulario en una sola lectura.

El `label` se guarda **presentable**: espacios colapsados y primera letra en
mayúscula, sin tocar el resto (D-101). El `slug` es la identidad y sale de
`slugify`; el `label` es lo que se ve.

**La actividad guarda solo el `slug`.** Renombrar el label no obliga a tocar
ningún documento de actividad — pero ver la advertencia sobre el calendario más
abajo.

### Normalización

Sin slugify, en tres meses hay "A la gorra", "a la gorra ", "A la Gorra" y
"Gorra" como cuatro opciones distintas (trampa 6).

`upsertOpcion` en [`src/lib/opciones.ts`](../src/lib/opciones.ts) resuelve el
slug **antes** de crear y reusa si ya existe. Va en transacción porque dos
guardados simultáneos con la misma etiqueta nueva se pisarían el array.

`tests/opciones.integracion.test.ts` prueba las cuatro variantes contra el
emulador y verifica que quede una sola opción.

### `fijo` y `usos`

- **`fijo: true`** protege las opciones base: no se borran ni renombran desde la
  UI. Son las que pueden estar cableadas en la lógica.
- **`usos`** ordena el desplegable por frecuencia real, mejor que alfabético, y
  sirve para detectar basura: una opción con `usos: 1` creada hace meses es casi
  seguro un typo colgado.

El orden lo calcula `ordenarValores`: primero las fijas por su `orden`, después
las creadas con "Otro" por uso descendente. **Ese orden decide cuál opción
preselecciona el formulario**, así que está fijado con tests en
`tests/opciones-orden.test.ts`.

### `tono` — el color de la categoría (D-150)

**Opcional, y ausente es el caso normal.** Es el **matiz** con el que el sitio
escribe la categoría, en grados de OKLCH: un entero de 0 a 359.

| | |
|---|---|
| Tipo | `number` opcional, entero de 0 a 359 |
| Ausente significa | **derivado del slug** (`tonoDeTipo` en `src/lib/identidad.ts`), no «sin color» |
| Quién lo escribe | el admin, desde la pantalla de Opciones (`pintarOpcion`) |
| Dónde aplica | **solo `/opciones/tipo`**: es la única lista que el sitio pinta, y `pintarOpcion` rechaza cualquier otro campo |
| Sale al `events.json` | **sí**, y solo si es elegible — ver abajo |

**Es un matiz, no un color, y esa es la decisión.** La luminosidad y el croma son
fijos para todos los tipos, así que lo único que se puede elegir es la posición en
la rueda. Eso es lo que permite **garantizar el contraste sobre los 360 valores
posibles** en vez de sobre los que alguien ya miró: el peor de los 360 da 5,90:1
sobre la más oscura de las tres superficies del sitio, contra un piso de 4,5
(`tests/color-de-tipo.test.ts`). Guardar el color entero volvería editable la
luminosidad y la garantía se perdería en el primer documento escrito a mano.

**Un valor fuera de rango, con decimales o de otro tipo se ignora al leer** y no
sale al `events.json`: `/opciones/*` se puede editar desde la consola de Firestore,
y un color ilegible no se puede colar por ninguno de los dos caminos. Todo el
razonamiento está en [D-150](06-decisiones.md).

**Se puede cambiar en una opción `fijo: true`**, y es el único campo que se puede:
los siete tipos que existen son base, así que la regla de arriba dejaría la pantalla
sin nada que configurar. Lo que `fijo` protege es la identidad —el slug, la
etiqueta—, y el matiz es presentación.

### `aprobada` y `huellaCreador`

Desde que hay **más de una cuenta con claim `admin`** cargando actividades, una
etiqueta nueva no puede aparecer sola en el desplegable de las demás (§4.3). El
número no es parte de la regla y por eso no se escribe acá: la aprobación por
reuso pide **dos cuentas distintas**, cualesquiera, y eso vale igual con dos que
con las cuatro que hay desde el 2026-09-08 (B-811). El patrón es uno solo para
los cinco campos:

| Campo | Tipo | Qué significa |
|---|---|---|
| `aprobada` | `boolean` opcional | ¿entra al desplegable de todos? Lo que crea un **admin** con "Otro" nace en `true` (D-104); lo que crea un **publicador** nace en `false` (B-893, D-810) |
| `huellaCreador` | `string` opcional | quién la creó, **como huella del uid, no como uid** |

Tres reglas, con la transformación en `functions/alta-de-opcion.js` y la
lectura en `src/lib/taxonomia.ts`:

0. **Lo del admin nace aprobado** (D-104); **lo del publicador, no** (D-810).
   La maquinaria de aprobación, que desde D-104 estaba dormida, la prende el
   publicador: su etiqueta le sirve a quien la creó (su actividad la guarda y su
   desplegable la ofrece, marcada «sin aprobar»), no le aparece a nadie más ni
   entra a los chips del sitio, y el admin la aprueba desde la pantalla de
   taxonomías. Si otra cuenta la tipea en «Otro», se aprueba sola y queda
   marcada (B-29, `aprobadaPorReuso`).
1. **`fijo: true` implica aprobada.** Las base lo están por definición.
2. **El campo ausente cuenta como aprobada** (`estaAprobada`). Los documentos
   que ya están en producción se escribieron antes de que existiera el campo, y
   `preparar-produccion.mjs` no los pisa: si la ausencia contara como
   "pendiente", opciones que hoy se usan desaparecerían del desplegable y el
   formulario mostraría el slug crudo de una actividad que ya estaba bien
   cargada. Ver [D-26](06-decisiones.md).
3. **Filtrar lo elegible no es filtrar lo resolvible.** `opcionesVisibles` decide
   qué se puede *elegir*; la etiqueta de un slug pendiente se sigue *mostrando*
   (en el formulario y en la descripción del evento), porque la actividad lo
   guardó legítimamente y el calendario es público. Ver [D-30](06-decisiones.md).

`huellaCreador` es una huella FNV-1a de 8 hex (`functions/huella.js`, con
`src/lib/huella.ts` como fachada desde B-893: la callable la calcula igual que
el panel) y no el uid:
este documento es de **lectura pública** (§5.3) y el §5.1 dice que los uids no
salen al público. La visibilidad solo necesita comparar igualdad. Ver
[D-27](06-decisiones.md) y [`07-seguridad.md`](07-seguridad.md).

### Quién escribe el array, y por qué puerta (B-893)

| Rol | Puerta | Qué verifica |
|---|---|---|
| admin | `upsertOpcion` (transacción del cliente); la regla es `allow write: if esAdmin()` | nada más que el claim: la regla no puede mirar qué elemento cambió |
| publicador | la callable `crearOpcionDelPanel` (Admin SDK, `enforceAppCheck: true`) | `cambioInesperado`: que lo único distinto del array sea **un** elemento agregado con `usos: 1`, `fijo: false`, `orden: 99`, `aprobada: false` y la huella de quien llama —o el `usos + 1` de uno que ya existía, con la aprobación de B-29 si corresponde— |

Las dos puertas corren **la misma** transformación (`valoresConLaEtiqueta`), así
que un elemento creado por una y por otra tienen la misma forma. La callable
además: acepta solo los campos del formulario de actividad que ofrecen «Otro…» o
autocompletan
(`CAMPOS_CREABLES_POR_FUNCTION`: arancel, tipo, barrio, ciudad, plataforma, tags,
incluye-actividad y organizador — **no** provincia, B-972), corta la etiqueta en 80
caracteres, frena en 25 pendientes propias por campo, y **no crea el documento**
si no existe (sembrarlo le pediría una copia de `opciones-base.json`). Escribe con
`update({ valores })`, y como `rebuildPorOpciones` es un trigger de Firestore,
dispara el rebuild igual que una escritura del panel (trampa 8).

Lo que el publicador **no** hace: contar los `usos` de lo que elige del
desplegable (`registrarUsos` se saltea para su rol, como desde B-888).

**Qué sale al `events.json`:** `slug`, `label` y —cuando está y es válido— `tono`
(§4.4). `orden`, `fijo`, `usos`, `aprobada` y `huellaCreador` **no** — la proyección
es `opcionesPublicas` en
`src/lib/toPublic.ts`, con la tabla de por qué cada uno se queda adentro en
[`07-seguridad.md`](07-seguridad.md). Está escrita desde antes de que exista el
`events.json` (B-212), para que el default no lo decida un spread.

Aprobar es una escritura más del documento, así que la autoridad es el claim
`admin` (D-28). Se hace desde la pantalla de administración de taxonomías del
panel (B-06/B-25, botón «Aprobar») o con `scripts/aprobar-opciones.mjs` — ver
[`08-operacion.md`](08-operacion.md). D-29, que decía que no había UI, quedó
superada el 2026-08-24.

### `organizador` — la taxonomía que se escribe (roadmap 1.5, B-2172)

El organizador es un valor de `/opciones/organizador`, pero en el formulario **no
es un desplegable**: «Organiza» es una caja de texto libre que autocompleta
(`TextoConSugerencias`), porque son cientos y la condición del dueño fue que se
escriba. Lo que se guarda lo decide `resolverOrganizador`
(`src/lib/formulario/organizador.ts`) **al guardar**, no al tipear —así cubre
también lo que llega de una propuesta o de un duplicado—:

- si lo escrito normaliza a una opción que existe —por su slug, o por el slug de
  su etiqueta, que es lo que queda escrito después de renombrarla—, el documento
  lleva su `slug` y su `label` como `nombre`;
- si no, lleva el slug de lo escrito y la etiqueta entra al buffer de D-02, que
  la da de alta después de escribir la actividad por la puerta de cada rol.

`formADocumento` escribe `organizador.slug` (el resuelto, o el del nombre si
nadie lo resolvió) y **no lo escribe** si no hay nombre. Los documentos anteriores
no lo tienen y se leen con `slugDeOrganizador`, que lo deriva del nombre (D-26):
no hay migración. `usosAContar` cuenta el organizador como las demás. La lista
**no es pública** (`firestore.rules`, B-2172 paso 1) y no viaja al `events.json`
(`TAXONOMIAS_FUERA_DEL_INDICE`).

**`sinPagina`** (B-2179), solo en `organizador`: la opción no tiene página
`/organiza/{slug}` aunque esté aprobada y en uso. La pone «Sacar la página» en Opciones
(`marcarSinPagina`) y sobrevive al reuso, que conserva el elemento y suma un uso; por
eso existe en lugar de borrar, que el próximo guardado deshace. Ausente es `false`.

### Advertencia: las etiquetas se ven en público

La descripción de los eventos de Calendar muestra la **etiqueta**, no el slug.
Dos consecuencias:

1. Un tag creado como "narrativa" (minúscula) aparece así en el calendario
   público. Hoy no hay normalización de mayúsculas ni UI para editar etiquetas
   — está en el [backlog](BACKLOG.md).
2. Renombrar una etiqueta **sí** actualiza los eventos ya creados desde B-04:
   `rebuildPorOpciones` compara las etiquetas de antes con las de después y, si
   alguna cambió, reescribe los eventos de las actividades publicadas que la
   usan (D-93). Antes solo marcaba el rebuild del sitio y el calendario quedaba
   con el texto anterior hasta la próxima edición de la actividad. Corta por tiempo,
   90 s antes del timeout de 540 s (D-1273): lo que sobre se pone al día con la
   próxima edición. Hasta el 2026-09-30 era un tope de 150 eventos.

## `inscripcion.completo` — «se llenó» (B-97)

Un **booleano**, no un contador de lugares: un contador queda viejo con cada
inscripción y no solo con la última, y un número viejo es peor que ninguno porque
parece fresco. Se prende cuando no entra nadie más y se apaga si se libera un lugar.

**Quién lo escribe es la parte que importa:** solo el menú «⋯» del listado, con ruta
punteada (`marcarCupoCompleto`). El formulario **no** lo escribe — `inscripcion` se
guarda por subcampos y `completo` queda afuera (`payloadDeActualizacion`)— porque con
dos escritores adentro de un objeto de contenido pasa lo de `calendarEventId` dentro
de `sesiones`: un formulario abierto desde antes de marcarlo apagaba el cartel en su
próximo guardado. Y por lo mismo entró a la lista de D-124, para que un borrador de
hace veinte días no lo pise.

Default de lectura `false`, determinístico. **No entra al `searchText`**: nadie busca
«completo» y ese campo viaja entero al `events.json`. Ver **D-127**.

## `arancel.monto` — el precio, cuando hay uno (B-114)

`arancel: { tipo, notas, monto }`, donde `monto` es **un entero en pesos o
`null`**. La moneda no es un campo: es `ARS` siempre (§14). Un campo de moneda con
un solo valor posible es una decisión que nadie tomó, y el día que haya que cobrar
en otra hay que revisar bastante más que este número.

**Para qué se agregó.** `arancel.tipo` es un slug de taxonomía, así que el `offers`
del JSON-LD podía decir «a la gorra» pero no un precio, y la regla del §5.3 era **no
emitir precio salvo `gratis`**: un `0` en un taller pago es un dato falso en un
formato que las máquinas creen. Con el monto hay tres casos y no dos — ver **D-500**.

**Un arancel que no se paga no lleva monto**, y eso lo hace cumplir el schema en
**los dos niveles** (borrador y publicado), no solo el formulario: no es
completitud, es una **contradicción**. Un borrador con «Gratis · $8.000» no está
incompleto, dice dos cosas que no pueden ser ciertas a la vez. La decide
`admiteMonto`, que es la misma función que usan el formulario (muestra el campo),
la cascada (lo limpia al cambiar de tipo), el view-model del detalle (lo ignora si
el documento lo trae igual) y la descripción del evento.

**Dónde vive esa función, y por qué no en `src/lib/`.** `admiteMonto` y
`montoLegible` están en `functions/calendario.js`: las necesitan la Function —para
la descripción del evento— y el sitio, y una Function no puede importar de `src/`
(**D-20**). `src/lib/arancel.ts` las reexporta y queda como la puerta del sitio.
`montoLegible` es **a mano y no `Intl.NumberFormat`** porque el mismo número lo
escriben tres entornos (build, Function, navegador) y `Intl` depende de la versión
de ICU del runtime.

Default de lectura `null`, y el tipo lo declara opcional (`monto?: number | null`)
para que el compilador obligue a decidirlo en cada lectura: los documentos
anteriores a B-114 no tienen la clave (**D-26**). Nada lo escribe solo, y no hay
backfill.

## `libro` — la obra que se presenta (DEC-1)

`libro: { titulo, autor } | null`. El §11 lo listaba para presentaciones y charlas
desde el principio y el §3.1 no lo tenía: hasta el 2026-08-26 se cargaba el autor en
`tallerista` y el título de la obra quedaba enterrado en la descripción, donde nada
lo puede leer.

Tres cosas que no se adivinan del tipo:

- **`autor` se llena solo cuando difiere del invitado.** En una presentación normal
  el autor es quien viene, ya cargado en `tallerista`, y la descripción del evento no
  lo repite. Se usa para una traducción, una antología, o un autor que no viene.
- **Sin título no hay libro:** el panel escribe `null`, igual que un `tallerista` sin
  nombre, y la proyección no inventa el campo (D-15).
- **Entra al `searchText`** (§6), título y autor. Encontrar la presentación buscando
  la obra era la mitad del pedido, y es lo que hace que el campo valga más que un
  párrafo en la descripción.

El default de lectura es `libroVacio()`, **una sola fábrica** para el formulario
nuevo, la lectura de todo documento anterior y el molde con el que el autoguardado
poda lo recuperado. Es determinístico a propósito: la lección de D-125. Ver **D-126**.

## `/propuestas/{id}` — lo que alguien propone (B-830)

`src/types/propuesta.ts`. Es la colección donde va a vivir **la primera escritura
anónima del proyecto**, y la forma completa está en el tipo con su docblock por
campo; acá va lo que no se lee del tipo.

**Una propuesta no es un borrador de actividad, y por eso el modelo es otro.** Es
**lo que alguien pidió**, y queda como prueba de eso: el vocabulario es más chico
y más simple —`'las-dos'` en vez de `'hibrido'`, tres aranceles en vez de la
taxonomía entera, una sola imagen— y un admin **no puede editar su contenido**. Si
hay que corregir el título, se corrige en la actividad que sale de ella. La regla
lo impone: `revisionValida()` acota el `update` a `estado` + `revision`.

| Qué | Cómo, y dónde está el motivo |
|---|---|
| Las fechas son **strings** (`'aaaa-mm-dd'`, `'hh:mm'`) | desvío del §3.2 **solo acá**: un `Timestamp` armado en el navegador de un anónimo lleva su zona horaria y no hay con qué corregirlo. **D-590** |
| El `estado` inicial y `revision` en null los fuerza **la regla** | si lo decidiera el cliente, un `curl` marca su propia propuesta como aceptada y la moderación no existe |
| `creadoEn == request.time` | el cliente no puede antedatar |
| El `origen` tiene que coincidir con **quién escribe** | una propuesta anónima no puede decir que la cargó el panel, ni al revés |
| El formulario público ofrece **solo los tres aranceles `fijo: true`** | crear una opción es escribir en `/opciones/*`, que es de lectura pública y viaja al `events.json`. El «Otro» de `incluye` es texto libre (`incluyeOtro`) que el admin decide si promueve — § 4.2 del PRD |
| `contacto` es **el primer dato personal de un tercero** que el proyecto guarda | B-102 decía que no guardaba ninguno. Se reabre a propósito: sin forma de repreguntar la bandeja no sirve. No sale a ninguna salida, tiene su fila en [`07-seguridad.md`](07-seguridad.md) y su retención a 30 días, **escrita y desplegándose con este commit**: `borrarPropuestasVencidas` borra la rechazada y su imagen a los 30 días del rechazo (DEC-13, B-838; la ventana entre «escrita» y «corriendo» está en [`07-seguridad.md`](07-seguridad.md)). **Y desde B-844** (2026-09-09) la `nueva`/`en-revision` sin tocar caduca a los **30 días de su última señal de vida** —el máximo entre `creadoEn` y `revision.en`, así que moverla de estado le renueva el plazo, y desde **B-864** eso vale también si el movimiento cae **mientras el barrido corre**: borra con precondición—, también con su imagen. La `aceptada` **no vence**, y eso es una decisión escrita (ahí el contacto sirve). Lo que conserva sin plazo es **el contacto y nada más**: la foto original se borra al aceptar, cuando la copia promovida ya la reemplaza (**B-863**, decisión del dueño del 2026-09-10) **o cuando quien revisa eligió no usarla** al convertir (**B-926**), que es el único caso en que se borra sin que exista ninguna copia — ahí la pregunta que la verificación hace ya la contestó una persona mirando la foto. Hasta ese ítem la decisión se había tomado mirando un campo y se aplicaba a dos. **Y si al aceptar la actividad todavía no tenía copia** (se guardó sin foto y el flyer se subió a mano después), el original ya no queda para siempre: `borrarPropuestasVencidas` lo borra en su corrida diaria una vez que la actividad tiene su imagen propia y viva, con la misma verificación de B-863 (**B-1370**, D-890) |
| `imagen` es **una URL de afuera o un objeto nuestro, nunca las dos** | DEC-11. El objeto vive en `propuestas/`, que no es público (`get` solo para un admin, `list` para nadie): su ciclo lo decide el estado — se promueve a `imagenes/` al convertir y el original se borra **en los tres cierres**: al rechazar, en el acto; al aceptar, después de verificar que la copia exista (**B-863**); y al descartar la foto al convertir (**B-926**), sin verificar nada porque no hay ninguna copia. Si el de la aceptada se conservó igual —sin copia, o porque el borrado falló—, se va **a los 30 días de aceptada** (**B-871**), aunque el documento no venza. Ver `08-operacion.md` § «La imagen de una propuesta» |
| `imagen` es `{ url }` **o** `{ storagePath }`, nunca las dos | DEC-11. El prefijo de Storage y su borrado son de la tajada siguiente; la **forma** ya la valida la regla |
| Borrar está **prohibido** desde el cliente | la borra la Function de retención con el Admin SDK. Rechazar es un estado, no una desaparición |

**Los topes se dicen en dos runtimes y son el mismo número** —el modelo y
`firestore.rules`— y los ata `tests/propuestas.test.ts` leyendo el archivo de
reglas, que es el patrón de `TOPE_TITULO_REPORTE` (B-364). Acá importa más que
allá: del otro lado hay un anónimo, así que el tope de la **regla** es el único
que no se saltea.

**Y lo que la regla no puede:** no itera listas, así que de `fechas` acota la
cantidad y no la forma de cada fila (**B-842**). Lo que lo hace aceptable es que
nada de una propuesta llega a una salida pública sin que un admin la convierta —
con **una excepción que hay que conocer**: para `incluye`, `actividadFormSchema`
es un `z.array(texto)`, así que el filtro contra la taxonomía lo hace la
conversión (`src/lib/propuestas.ts`) y no el schema. Sin ese filtro, un slug
inventado se publicaría des-slugueado en la ficha.

### La conversión a actividad (`src/lib/propuestas.ts`)

Es **pura**: devuelve un `ActividadForm` prellenado más una lista de **avisos**, y
no escribe nada. El orden de las dos escrituras de aceptar es de quien acepta y
está decidido en **D-600**: se crea la actividad **primero** y después se mueven
`estado` + `revision` en **una** sola escritura, porque `revisionValida()` exige
que todo update mueva el estado y porque el residuo de un fallo es asimétrico —
una actividad en borrador de más se borra en dos clics; una propuesta marcada
`aceptada` que no dice en qué actividad terminó es un dato mentiroso.

| De la propuesta | A la actividad |
|---|---|
| `modalidad: 'las-dos'` | `'hibrido'`, traducido en un solo lugar |
| `fechas[]` (strings) | `sesiones[]` con `ses_<uuid>` **nuevos** (trampa 2) y `datetime-local`; sin hora de fin, dos horas y un aviso |
| `lugar` | la **primera fila** de `modalidades`, con su cascada (B-224) |
| `incluye` | **filtrado** contra `/opciones/incluye-actividad`; lo que no está va al aviso junto con `incluyeOtro` |
| `inscripcion.requiere` | viaja; **el canal no** — `destino` es público y la propuesta solo dice cómo con sus palabras |
| `contacto` | **nada**. Es el dato personal del tercero (§5.1) |
| `estado` | **borrador** (D-17): aceptar prellena, no publica |
| `slug` | **vacío**: se arma del título y queda fijo al publicar (trampa 10) |

**Los avisos no son decoración.** Prellenar y perder son lo mismo si nadie avisa:
sin esa lista, el admin cree que el formulario trae todo lo que la persona
escribió.

## `/librerias/{id}` — el primer directorio de la Guía (B-831, B-901)

La primera colección del proyecto que **no es una actividad y llega al sitio**.
El ciclo de vida no es propio: es el de `src/lib/directorios.ts` (B-834, el motor
que van a compartir los tres directorios), con **tres** estados —`pendiente`
(inicial, lo fuerza la regla), `publicado`, `rechazado`— y una sola arista
faltante en el grafo: de `rechazado` no se publica de un saque, hay que reabrir
primero. Solo `publicado` sale al sitio.

Los campos viven en `src/types/libreria.ts` y la forma la hace cumplir
`firestore.rules` (los topes están atados por `tests/librerias.test.ts`, el patrón
de B-364):

| Campo | Qué es |
|---|---|
| `nombre`, `slug`, `descripcion` | el `slug` es **inmutable después de publicar** (trampa 10) y lo congela la regla, no la UI |
| `imagenes[]` | el **mismo** tipo `Imagen` de una actividad (D-125), con su portada, su epígrafe y su `storagePath` ⚠️ **Y una ficha que llega del formulario público nace con el array vacío** (**D-700**): lo fuerza `firestore.rules` con `d.origen == 'panel' || d.imagenes.size() == 0`, no el componente. Las fotos las pone el admin al publicarla, que es donde vive el editor de galería. |
| `direccion`, `provincia`, `barrio`, `ciudad`, `geo` | los tres de la geografía son la **misma cascada que una sede** (B-967, D-710 § 8): la provincia se exige, y se pide el barrio en CABA o la ciudad en el resto. Los tres son el mismo vocabulario que usan las actividades, que es lo que permite cruzarlas en los hubs |
| `instagram`, `whatsapp`, `web`, `mail` | los cuatro contactos **públicos**, y ése es el punto de la ficha: existe para que la gente le escriba a la librería |
| `horarios` | ⚠️ **texto libre y opcional** (B-982): «Lun a vie de 10 a 20, sábados de 10 a 14». Es el dato que más se busca después de la dirección. **Y por eso no se emite `openingHours` en el JSON-LD**: `schema.org` lo quiere en formato fijo (`Mo-Fr 10:00-20:00`) y un texto libre no valida — emitirlo mal formado haría que Google muestre un horario equivocado al costado del resultado, que es peor que no mostrar ninguno. Entra el día que el campo se estructure, y **migrarlo va a ser caro**: va a estar cargado en todas las fichas y hay que releerlo a mano |
| `contactoDeQuienCargo` | ⚠️ **interno**. Es el **segundo dato personal de un tercero** que guarda el proyecto, después del `contacto` de una propuesta. No sale a ninguna salida pública, y lo sostienen la whitelist de `src/lib/libreriaPublica.ts` y el centinela de `tests/libreria-publica.test.ts` **Y tiene plazo desde B-904/B-912/B-917**: una ficha `rechazado` se borra a los 30 días del rechazo y una `pendiente` a los 30 días sin que nadie la toque, con `borrarFichasVencidas` (`functions/retencion-trigger.js`). La `publicado` no vence, y eso es una decisión: su contacto es lo que deja avisarle a la ficha que existe o darla de baja cuando cierra. |
| `estado`, `origen`, `revision`, `creadoEn` | el ciclo de vida. `origen` dice si la cargó el panel o un formulario público, `revision` lleva el uid de quien decidió y el motivo del descarte |
| `publicadaAlgunaVez` | lo prende **el servidor** la primera vez que la ficha está `publicado` y no lo apaga nunca (B-905, `rebuildPorLibrerias`); el cliente no lo puede mover. Es lo que congela el slug después de despublicar — ver § «`publicadaAlgunaVez`» más abajo |

**Lo que esta colección no tiene y `/propuestas` sí: retención.** Una ficha
`rechazado` conserva el contacto del tercero para siempre, y por eso el `delete`
del admin está abierto — es lo único con lo que hoy se honra un «borrame». Está
anotado como **B-904**.

## `/suscripciones/{id}` — el segundo directorio de la Guía (B-832)

Las cajas y clubes por abono. Mismo ciclo de vida que `/librerias` —el de
`src/lib/directorios.ts`— y mismos campos de máquina; lo propio son los campos, y
son **el modelo más complicado de los cuatro PRDs**. El motivo está en el § 3.1
del PRD 3 y vale tenerlo escrito acá: los otros tres directorios describen **una
cosa que existe en un lugar**, y una suscripción describe **una promesa a
futuro**.

Los campos viven en `src/types/suscripcion-literaria.ts` —el sufijo `-literaria`
no es cosmético: `src/lib/suscripcion.ts` ya existe y es la página `/suscribirse`,
la del calendario público— y la forma la hace cumplir `firestore.rules`, con los
topes atados por `tests/suscripciones.test.ts`:

| Campo | Qué es |
|---|---|
| `nombre`, `slug`, `descripcion` | el `slug` es **inmutable después de publicar** (trampa 10). La descripción es **obligatoria** acá y opcional en una librería: una promesa a futuro sin descripción no dice nada |
| `imagenes[]` | el **mismo** tipo `Imagen` (D-125) ⚠️ **Y una ficha que llega del formulario público nace con el array vacío** (**D-700**): lo fuerza `firestore.rules` con `d.origen == 'panel' || d.imagenes.size() == 0`, no el componente. Las fotos las pone el admin al publicarla, que es donde vive el editor de galería. |
| `ofrecidaPor` | `{ nombre, tipo, instagram, libreriaSlug }`. El `libreriaSlug` enlaza con el PRD 2, y la ficha **solo lo linkea si esa librería está publicada** — el mismo criterio con el que una ficha de librería solo linkea el hub de barrio que existe |
| `periodicidad`, `compromisoMinimo` | la primera es slug de `/opciones/periodicidad` con default `mensual` (§ 4.1 del PRD); el segundo es **texto libre**, y es un desvío chico del PRD escrito en el tipo: lo que necesita slug es un eje de filtro, y éste no lo es |
| `incluye[]` + `incluyeOtro`, `extras[]` + `extrasOtro` | **dos vocabularios abiertos en el mismo documento**, y son distintos a propósito: «un libro por mes» es lo que incluye, «10% en el local» es un extra. Mezclarlos daría un desplegable de treinta opciones inservible |
| `envio` | `{ manda, cuantos, tematica, editoriales, sorpresa }`. **Condicional de verdad** (§11): los cuatro últimos solo valen si `manda`, y tanto el armado como la proyección los vacían si no — el par flag + dato |
| `precio` | ⚠️ `DatoConFecha<{ monto, porPeriodo }>` — **el único dato del proyecto que envejece a la vista**. Ver abajo |
| `alcance[]` | slugs de `/opciones/alcance-envio`: a dónde llega |
| `linkDeSuscripcion`, `instagram`, `whatsapp`, `mail` | los cuatro destinos **públicos**. El primero es un link a la página de cobro de un tercero (§ 7 del PRD) y admite `https:` **y solo `https:`** |
| `contactoDeQuienCargo` | ⚠️ **interno**, como en `/librerias`. La whitelist de `src/lib/suscripcionPublica.ts` y el centinela de `tests/suscripcion-publica.test.ts` **Y tiene plazo desde B-904/B-912/B-917**: una ficha `rechazado` se borra a los 30 días del rechazo y una `pendiente` a los 30 días sin que nadie la toque, con `borrarFichasVencidas` (`functions/retencion-trigger.js`). La `publicado` no vence, y eso es una decisión: su contacto es lo que deja avisarle a la ficha que existe o darla de baja cuando cierra. |
| `estado`, `origen`, `revision`, `creadoEn`, `publicadaAlgunaVez` | el ciclo de vida, igual que en `/librerias` |

### El precio, y por qué es un `DatoConFecha` y no tres campos — DEC-12

El § 3 del PRD lo dibuja como `{ monto, porPeriodo, cargadoEn }`, y lo que se
guarda es `DatoConFecha<{ monto, porPeriodo }>`. No es un capricho de forma: es lo
que el § 6 del mismo PRD pide —«un solo mecanismo compartido, eso es B-837»— y lo
que hace que las tres reglas se cumplan **por construcción** y no por disciplina:

1. la proyección pública de un `DatoConFecha` es **la frase armada** («$18.000 por
   mes · cargado el 24 de septiembre de 2026»), un solo string, así que **no hay
   pantalla que pueda mostrar el monto sin su fecha** (D-570);
2. de ahí se cae que no hay número que filtrar, ordenar ni meter en un `Offer`;
3. y `pideRevision` avisa a los 60 días en el panel.

La otra mitad la hace cumplir `firestore.rules`, y es la **única cláusula del
archivo que defiende una afirmación del sitio y no un dato privado**: `cargadoEn`
tiene que ser `request.time` o el que ya estaba, nunca uno elegido. Con una fecha
elegible, la frase entera se fabrica desde el cliente.

**Y esta colección tampoco tiene retención**, como `/librerias`: una ficha
`rechazado` conserva el contacto del tercero, el `delete` del admin está abierto
por eso, y está anotado junto con B-904.

## `/lugares/{id}` — el tercero y último directorio de la Guía (B-833)

Dónde hacer una actividad: el café que presta el salón del fondo, la librería con
una mesa larga, el centro cultural con sillas y proyector — y **la casa de
alguien**, que es lo que hace a esta colección distinta de las otras tres.

Mismo ciclo de vida que `/librerias` y `/suscripciones` —el de
`src/lib/directorios.ts`— y mismos campos de máquina. Los campos viven en
`src/types/lugar.ts` y la forma la hace cumplir `firestore.rules`, con los topes
atados por `tests/lugares.test.ts`.

| Campo | Qué es |
|---|---|
| `nombre`, `slug`, `descripcion` | el `slug` es **inmutable después de publicar** (trampa 10). La descripción es **opcional**, como en una librería: un café con su capacidad ya dice lo que hay que saber |
| `imagenes[]` | el **mismo** tipo `Imagen` (D-125) ⚠️ **Y una ficha que llega del formulario público nace con el array vacío** (**D-700**): lo fuerza `firestore.rules` con `d.origen == 'panel' || d.imagenes.size() == 0`, no el componente. Las fotos las pone el admin al publicarla, que es donde vive el editor de galería. |
| `tipo` | slug de `/opciones/tipo-lugar` — el «(por ahí poner a completar)» del pedido del dueño. **No es decorativo: decide el default de `direccionPublica`** (ver abajo) |
| `direccion`, `provincia`, `barrio`, `ciudad`, `geo` | ⚠️ la `direccion` y la `geo` **pueden no publicarse**. Los tres de la geografía son la misma cascada que una sede y una librería desde B-967 (D-710 § 8), con el mismo vocabulario que las actividades —lo que deja que los hubs crucen las tres cosas— y salen **siempre**, también para una casa: son el «más o menos por Villa Crespo» que el § 6 sí autoriza |
| `direccionPublica` | ⚠️ **el flag del § 6 del PRD 4.** Ver abajo |
| `capacidad`, `capacidadNotas` | «hasta N personas» y «sentados 20, de pie 35». Las notas existen porque **la capacidad es un dato que quien carga no sabe** (§ 9), y por eso el filtro del sitio es por rangos |
| `incluye[]` + `incluyeOtro` | slugs de `/opciones/incluye-lugar`: mesa larga, proyector, accesibilidad, se pueden vender libros |
| `condicion`, `condicionNotas`, `precio` | ⚠️ **la condición es obligatoria y el precio no**, y es el hallazgo del PRD. Ver abajo |
| `instagram`, `whatsapp`, `mail`, `web` | los cuatro destinos **públicos**. La `web` admite `http://`, al revés que el link de cobro de una suscripción: es una página institucional, no un destino de pago |
| `horarios` | ⚠️ **texto libre y opcional** (B-982), y acá el rótulo es otro: en un lugar para eventos se pregunta **cuándo se puede usar**, que no es un horario de mostrador. **No depende de `direccionPublica`**, y ésa es la decisión del campo: la calle y el número identifican una casa, *cuándo se puede usar* no — así que una casa con la dirección reservada igual puede decir cuándo está disponible, que es justamente lo que esa persona sí quiere decir. Tampoco se emite como `openingHours`, por el mismo motivo que en una librería |
| `contactoDeQuienCargo` | ⚠️ **interno**, como en las otras dos. Y acá tiene un uso propio: es por dónde se pide el permiso del § 6 **Y tiene plazo desde B-904/B-912/B-917**: una ficha `rechazado` se borra a los 30 días del rechazo y una `pendiente` a los 30 días sin que nadie la toque, con `borrarFichasVencidas` (`functions/retencion-trigger.js`). La `publicado` no vence, y eso es una decisión: su contacto es lo que deja avisarle a la ficha que existe o darla de baja cuando cierra. |
| `estado`, `origen`, `revision`, `creadoEn`, `searchText`, `publicadaAlgunaVez` | el ciclo de vida, igual que en las otras dos |

### `direccionPublica` — el par flag + dato, y el dato es la casa de alguien

**Este es el único directorio que puede publicar la dirección de la casa de una
persona** (§ 6 del PRD 4), con dos agravantes propios: **lo carga cualquiera sin
login** —nada garantiza que quien cargó la casa sea quien vive ahí— y **`geo` la
pone en un mapa**, o sea que el «más o menos por Villa Crespo» deja de ser más o
menos.

La respuesta son cuatro capas, y ninguna sola alcanza:

1. **El default lo decide el tipo, no quien carga.** `TIPOS_SIN_DIRECCION_PUBLICA`
   (`src/types/lugar.ts`) hoy tiene `casa`, y el formulario apaga la casilla sola
   al elegirlo — «un default que hay que apagar a mano es el que se olvida».
2. **El formulario público no puede prenderlo**, y eso lo fuerza
   `firestore.rules` y no el cliente (criterio 3). La cláusula mira **solo el
   origen** y no el tipo: `/opciones/tipo-lugar` es un vocabulario abierto, así
   que una lista de tipos en la regla sería una lista negra que `ph` o
   `mi-living` esquivan. Un admin sí puede prenderlo: puede haber pedido permiso
   a quien vive ahí, que es la única forma legítima — y el formulario **avisa sin
   frenar**.
3. **La proyección lo mira, en una sola función.** `dondeQueSale`
   (`src/lib/lugarPublico.ts`) decide por la dirección **y** por la `geo` juntas,
   porque unas coordenadas son la dirección con otro formato. Falla **cerrada**:
   `!== true`, así que el flag ausente quiere decir «no publicar».
4. **La proyección DERIVA el `searchText` en vez de copiarlo.** Ese campo se
   publica —viaja en `/lugares.json`— y en el documento lo escribe el cliente, así
   que copiarlo sería la puerta por la que la dirección se publicaría esquivando
   el flag, y quedaría publicada después de apagarlo porque el índice se deriva al
   escribir. `searchTextDeLugar` lo arma con los valores ya proyectados y
   `formALugar` la importa: una sola derivación (`librerias.ts` sí mete la
   dirección, y ahí es correcto: no hay flag que esquivar).

Es la **cuarta instancia** de la clase «flag booleano + dato que el flag
esconde», después de `online.urlPublica` (D-15), `material.items[].publico`
(§5.1) y `envio.manda` (B-832). Con ella la clase dejó de estar cubierta solo por
instancia: `src/lib/paresFlagDato.ts` es el registro y
`tests/clases-de-bug.test.ts` el chequeo (**B-911**).

### La condición no es un precio — § 5 del PRD 4

«No sé si todos cobran, o le dicen que tienen que consumir», preguntó el dueño, y
la respuesta del PRD es que **el precio no es un número: es una forma de
arreglo**. Un café que presta el salón si cada persona consume no está cobrando
cero ni cobrando un precio.

Así que lo obligatorio es `condicion` —slug de `/opciones/condicion-de-uso`— y el
`precio` es opcional. Es la misma estructura que el `arancel` de una actividad
(§4.1 del `CLAUDE.md`), donde `'a-la-gorra'` es opción de primera clase:
`con-consumicion` es el `a-la-gorra` de los lugares.

El `precio` es un `DatoConFecha<{ monto, porUnidad }>` (B-837), con las mismas
tres reglas y la misma cláusula de `firestore.rules` que el de una suscripción
(DEC-12): la proyección es **la frase armada**, no hay número que filtrar, y
`cargadoEn` es `request.time` o el que ya estaba. `porUnidad` es un vocabulario
**cerrado en el código** (`UNIDADES_DE_PRECIO_LUGAR`) y no una taxonomía: son
cuatro valores, no son eje de filtro, y de ellos sale la mitad de una frase
publicada.

Y **el filtro del sitio no es «hasta $X»**: son tres clases —sin costo,
consumiendo, pagando— que `claseDeCosto` deriva de la condición. Eso funciona
igual de bien con un precio de hace tres meses, que es la propiedad que hay que
buscar en todo dato que envejece.

**Y esta colección tampoco tiene retención**, como las otras dos: una ficha
`rechazado` conserva el contacto del tercero **y la dirección**, el `delete` del
admin está abierto por eso, y está anotado junto con B-904.

## `incluye` — qué se llevan (B-830)

`incluye: string[]`, slugs de `/opciones/incluye-actividad`. Pedido del dueño
para el formulario de propuestas y subido al modelo de actividad, porque si se
muestra en la ficha pública tiene que existir en `/actividades`
([`prd/01-propuestas-de-organizadores.md`](prd/01-propuestas-de-organizadores.md)
§ 5). Vocabulario base, las siete `fijo: true`: `material-de-lectura`, `libro`,
`merienda`, `cafe`, `certificado`, `grabacion`, `material-impreso`.

**No es `material`, y la distinción es lo que hace falta el campo.** `material`
son links de lectura con su `entrega` y su `publico`, pensados para el club de
lectura; «merienda» no entra ahí. Lo más cerca que había era eso, o un párrafo en
la descripción, donde nada lo puede leer.

Cuatro cosas que no se adivinan del tipo:

- **Sale a la página de detalle y a ninguna otra salida.** Está en `toPublic`
  —porque el detalle recibe una `ActividadPublica`— y **no** en el índice del
  listado: no es eje de filtro ni frase de la tarjeta. Tampoco va al evento de
  Calendar ni al texto para redes. Ver **D-580**, que es donde está el motivo de
  las dos ausencias que podrían parecer olvidos.
- **La página muestra la etiqueta, no el slug** («Merienda», no `merienda`), y la
  resuelve `detallePublico.ts` con el mismo `etiquetaDe` que `tags`.
- **No entra al `searchText`** (§6). Buscar «merienda» y que aparezcan los
  talleres que la incluyen es plausible, y hoy no se puede: el `searchText` se
  arma en el cliente al guardar y ahí solo hay slugs, no etiquetas. Queda anotado
  como lo que es —una ausencia, no una decisión cerrada— porque resolverlo pide
  meter las etiquetas al armado, que es otro cambio.
- **Es la segunda taxonomía multivalor**, y por eso el buffer de etiquetas nuevas
  del formulario dejó de ser el de `tags` para ser uno por campo
  (`MultivalorNuevos`). `tests/taxonomia.test.ts` exige que toda taxonomía esté en
  una de las dos familias: la que quede afuera tiene un «Otro» que funciona en
  pantalla y una opción que nunca se da de alta.

Default de lectura `[]`, y el tipo lo declara opcional (`incluye?: string[]`) para
que el compilador obligue a decidirlo en cada lectura: los documentos anteriores a
B-830 no tienen la clave (**D-26**). Nada lo escribe solo, y no hay backfill.

## `publicadaAlgunaVez` — «estuvo publicada alguna vez» (B-285)

Un booleano **pegajoso**: se prende y no vuelve a apagarse. Contesta la pregunta
que B-110 necesita —una actividad `cancelado` conserva su página pública **solo
si estuvo publicada**, porque publicar la de un borrador que nació y murió sin ver
la luz sería filtrar un borrador (§7.3 del diseño)— y que hasta acá se **infería**
en el build.

**Lo que reemplaza.** `estuvoPublicada` (`src/lib/contenidoDelSitio.ts`) probaba
dos cosas: que alguna sesión conserve `calendarEventId` —heurística del §7.3 que
el propio sync borra al cancelar (D-159)— y, si no, que
`/actividades/{id}/versiones` tenga una entrada con `documento.estado:
'publicado'`. Funciona y es lo que hizo posible B-110, porque el historial vale
**retroactivamente**. Lo que cuesta: una query por cancelada, y la retención de
D-42 —veinte ediciones empujan la versión publicada afuera del historial y la
página vuelve a dar 404.

**Lo escribe el trigger, nunca el panel** (decisión del dueño, 2026-09-03). Lo
prende `syncCalendar`, que es el único `onDocumentWritten` sobre
`actividades/{id}` y por lo tanto el único que ve también la actividad que **nace**
publicada. La decisión de si hay que marcarla es pura (`faltaMarcarPublicada`, en
`functions/historial.js`) y el efecto vive aparte
(`functions/marca-de-publicada.js`), por el corte del §05 y porque el chequeo de
la clase de B-83 recorre llamadas **nombradas**: con la escritura inline el
trigger quedaba fuera de esa red.

Tres cosas que no se adivinan:

- **Ausente NO significa `false`: significa «no lo sabemos».** Solo el trigger lo
  escribe, y solo lo escribe en `true`. Por eso hay **dos** funciones y no una:
  `marcadaComoPublicada` es estricta (`=== true`) y la usa el build, que si no
  sabe **cae en la inferencia de D-159**; `estuvoPublicada` aplica el default del
  panel (`?? estado === 'publicado'`). Un `?? false` haría que una cancelada de
  hace un mes pierda su página — la regresión de B-110, un 404 en una URL que
  estuvo tres semanas en Google.
- **Es campo de máquina** (`CAMPOS_DE_MAQUINA`). Sin eso el write-back contaría
  como cambio de contenido y cada publicación costaría una versión de historial y
  un rebuild del sitio de más (trampa 3), y el panel ofrecería «restaurar» un
  campo que nadie edita. Y `formADocumento` no lo emite: `actualizarActividad`
  usa `updateDoc`, que solo pisa las claves que recibe, así que el formulario no
  puede apagarlo por omisión (la clase de B-80). Un duplicado nace sin la clave y
  en `borrador`, o sea «no estuvo publicado», sin necesidad de una rama en
  `duplicar.ts`.
- **No sale a ninguna salida pública.** Es un **predicado**, como `updatedAt` en
  la ventana de 30 días del sitemap (B-109): decide si se genera la página y no se
  emite en ninguna parte. Publicarlo diría además, de una actividad en borrador,
  que alguna vez estuvo publicada.

**Cerró de paso la puerta de atrás de la trampa 10.** «El slug es inmutable
después de publicar» se preguntaba en dos lugares como `estado === 'publicado'`
—`slugBloqueado` en el formulario y `slugRestaurable` en el historial—, o sea que
bastaba despublicar para volver a editar la dirección de una URL ya indexada. Los
dos preguntan ahora `estuvoPublicada`, la misma función del trigger.

### En los cuatro directorios de la Guía (B-905)

`/librerias`, `/suscripciones`, `/lugares` y `/bibliotecas` tienen **el mismo
campo con la misma semántica**, y hasta B-905 solo tenían la mitad: el tipo lo
declaraba y la regla lo respetaba (`slugDe*Congelado` lo lee primero, y el cliente
no lo puede crear en `true` ni cambiarlo), pero **no lo escribía nadie**. O sea que
publicar → despublicar → renombrar → volver a publicar reabría la URL.

**Lo escriben los cuatro triggers de rebuild** (`functions/directorios-trigger.js`),
no cuatro Functions nuevas (D-910), y con **la misma decisión y el mismo efecto**
que `syncCalendar`: `faltaMarcarPublicada` (`functions/historial.js`) y
`marcarPublicada(db, id, coleccion)` (`functions/marca-de-publicada.js`). Una sola
implementación para las cinco colecciones.

- **La guarda anti-loop** (trampa 3) es la misma que en las actividades: el
  `update` vuelve a disparar el handler, y en esa segunda pasada la marca ya está.
  La otra mitad acá no es `CAMPOS_DE_MAQUINA` sino que el campo **no está** en
  `CAMPOS_PUBLICOS_POR_DIRECTORIO`: el write-back no dispara un segundo rebuild.
- **Va antes del rebuild y afuera de su `if`**: corresponde porque la ficha pasó a
  publicada, no porque el sitio tenga algo que rehacer (la clase de B-83).
- **Solo vale hacia adelante.** Una ficha publicada antes del deploy de B-905
  recibe la marca en su próxima escritura mientras siga publicada —la decisión se
  toma sobre el documento, no sobre la transición—; una que ya se despublicó antes
  del deploy no la recupera, porque los directorios no tienen historial del que
  inferirla (B-1420).
- **`slugBloqueado` pasó de `??` a `||`** (D-911), y ahora contesta lo mismo que la
  regla: entre la publicación y el write-back existe una ficha `publicado` con la
  marca en `false` —el `create` la acepta—, y con el `??` el formulario le dejaba
  editar el slug que la regla después rechazaba.

## `imagenes` — la galería, y el campo que reemplaza (B-167)

Era `imagenUrl: string | null`. Es `imagenes: Imagen[]`, con
`{ id, url, epigrafe, textoAlternativo?, origen, storagePath?, ancho?, alto?, portada }`.

Tres cosas que no se adivinan del tipo:

- **El `id` se genera en el cliente al crear la fila** (`nuevaImagenId()`,
  `img_<uuid>`), nunca por índice. Es la trampa 2, la misma que costó el diff de
  sesiones: borrar la segunda imagen renumera todo y cualquier cosa que compare
  por posición cree que cambiaron todas.
- **`epigrafe` es un pie de foto, no el texto alternativo.** El alternativo —lo
  que leen un lector de pantalla y Google— es `textoAlternativo`, y desde **B-301
  / D-440** es un campo propio: ver el bloque de abajo.
- **`textoAlternativo` existe solo para la portada, y es OPCIONAL.**

  > ⚠️ **Era obligatorio y dejó de serlo el 2026-09-07**, a pedido del dueño
  > («sacame lo de la descripcion obligatoria de la imagen»), cuatro días después
  > de D-440. El campo **sigue existiendo**, se guarda y se edita en la fila de la
  > portada; lo que se sacó es que bloquee el publicado.
  >
  > **El argumento es el que DEC-7a (D-125) ya había escrito y D-440 aceptó a
  > medias**: un campo obligatorio en un panel de una persona produce «foto», y un
  > alternativo de compromiso es peor que el título descriptivo que se arma solo,
  > porque suena a descripción y no lo es. Con el campo opcional, el que se
  > escriba va a ser el que alguien quiso escribir.
  >
  > **Qué se pierde, dicho una vez:** no hay imágenes sin `alt` —la página sigue
  > armando «Imagen de {título}» (D-26)— hay un `alt` **genérico**. Lo que se
  > pierde es lo que el título no dice y el flyer sí: la fecha, el precio, la
  > sede, que en un flyer viajan como texto **dentro** de la imagen.
  >
  > Y lo que el bloqueo costaba, que es lo que el dueño decidió no pagar: las 30
  > imágenes que ya están en producción no tienen el campo, así que **la próxima
  > vez que alguien publicara cualquiera de esas actividades tenía que escribirlo
  > primero**.
  >
  > Lo de abajo queda como estaba escrito.

  **(El original, de B-301 / D-440.)** DEC-7a (D-125) había decidido lo contrario a propósito: el alternativo
  salía del título de la actividad, porque un campo obligatorio por imagen en un
  panel de una persona produce «foto», que es peor que un título descriptivo. El
  desvío del dueño (2026-09-03) **le acepta el argumento y le cambia el alcance**:
  un campo, no cuatro, y en la que se comparte. Tres cosas que no se adivinan:
  - **Vive en `Imagen` y no en `Actividad`**, porque describe *esa* imagen: si la
    portada pasa a ser otra fila, el alternativo de la anterior sigue siendo
    cierto para ella. Lo que cumple «un campo solo» es el **formulario**, que lo
    muestra únicamente en la fila que `portadaDe` devuelve — la misma función que
    usa el `superRefine` para decidir a quién pedírselo, porque con dos
    derivaciones el schema lo pediría en una fila y el editor lo mostraría en otra
    (la clase de B-268 y B-341 a la vez).
  - **Se exige solo al publicar** (nivel «publicar» de D-120): un borrador con la
    imagen a medio cargar se guarda igual.
  - **Bloquea el re-publicado de lo que ya está publicado, y es deliberado.** Las
    imágenes que hoy están en producción no tienen el campo, así que la próxima vez
    que alguien publique esa actividad tiene que escribirlo. El aviso sale en la
    barra de abajo desde el principio (`faltaParaPublicar`) y el sitio no se rompe
    mientras tanto: sin el campo, la página sigue armando el `alt` con «Imagen de
    {título}», que es exactamente lo que hacía antes (D-26).
  - **Viaja en `toPublic` y todavía no llega a ninguna salida**, y hay que leerlo
    así: el `alt` de la página lo sigue armando la plantilla con el título, y el
    archivo que se sirve como `events.json` es el **índice**, que de la galería
    solo lleva la URL de la portada. La celda está permitida **por adelantado**
    —lo dejó dicho el `auditor-privacidad`— para el consumidor que falta:
    `detallePublico.ts` tiene que proyectar el campo y la plantilla usarlo, y ese
    cambio decide además el `alt` del JSON-LD y el `og:image:alt`.
- **`storagePath` nunca sale al público** (§5.1), pero **no porque sea secreto** —
  esa era la frase de la primera tajada y B-206 #1 demostró que era falsa: la URL
  de descarga lleva el path adentro, y esa URL sí se publica. Lo que se hizo en
  cambio fue volver el path **opaco**: `imagenes/img_<uuid>.jpg`, un prefijo plano
  y el nombre es el id de la fila. Queda afuera del JSON por lo que sí es —el
  handle autoritativo con el que el panel direcciona el objeto, que un consumidor
  del `events.json` no usa para nada—. Lo fija `tests/imagenes.test.ts`, y la
  decisión está en **D-131**.
- **`portada` es un flag y no una posición, y desde B-268 eso es cierto de
  verdad.** D-125 lo decidió así —«la imagen que uno quiere que aparezca al
  compartir el link no siempre es la primera que cargó»— pero la proyección de la
  página tiraba el flag y mostraba `imagenes[0]`, así que marcar la portada en el
  panel no cambiaba nada. `conPortada` sigue **sin mover la fila** (el orden del
  array es el orden de carga y es lo que respeta la galería); lo que cambió es que
  `detalleDeActividad` pone primera la marcada. Ver **B-268**.
- **`ancho` y `alto` ahora se llenan también en las externas** (B-263, D-147). Una
  imagen **propia** los traía desde que se sube —`subir-imagen.ts` los mide sobre
  los bytes—; una **externa** no los tenía nunca, porque el build no descarga las
  imágenes de afuera (DEC-7d). Desde el 2026-09-01 los mide el **panel**, en la
  vista previa del editor (`naturalWidth`/`naturalHeight`), y solo en las filas
  que esa sesión agregó o cuya dirección cambió: medir las ya guardadas
  ensuciaría el formulario apenas se abre. Sirven para reservar la caja de la
  imagen en el sitio, así que **una fila sin ellos funciona igual**, con un salto
  de layout al cargar. Los documentos anteriores no se migran.
- **`storagePath`, `ancho` y `alto` son campos de máquina** (B-206 #2). Los
  escribe la subida del panel. `formADocumento` **enumera** las claves de cada
  imagen en vez de spreadear la fila, y `functions/historial.js` los declara en
  `CAMPOS_DE_MAQUINA_IMAGEN`, para que no sea `calendarEventId` dentro de
  `sesiones` otra vez.
- **La Function de DEC-7d resultó no escribir ninguno de los tres** (B-220,
  **D-175**), y eso hay que leerlo al derecho: la protección de arriba se queda
  igual, pero **no está en uso**. La Function escribe la imagen optimizada
  **encima del original**, así que la `url`, el `storagePath` y la ruta de la
  miniatura siguen siendo válidos sin tocar el documento — es justamente lo que
  hizo viable a B-220, que estaba bloqueado en «cómo encuentro la actividad que
  referencia este objeto».

  **La consecuencia que no se adivina: `ancho` y `alto` pueden quedar viejos.** Si
  la Function reescala (solo si el lado mayor pasa de 1600 px, que hoy no le pasa a
  ninguna de las 30 de producción), el objeto queda más chico y el documento sigue
  diciendo la medida original. **No es un bug y no hay que "arreglarlo" escribiendo
  el documento**: los dos números se usan como **razón** —`proporcionDeAfiche`
  reserva la caja con `aspect-ratio`— y el reescalado conserva la proporción, así
  que `4032 / 3024` y `1600 / 1200` reservan exactamente la misma. Hay un test que
  fija que la proporción se conserva, porque de eso depende este párrafo entero.
  Si alguna vez hace falta el valor **absoluto** para algo, ahí sí hay que volver
  a mirar el write-back.

**Los documentos que ya están en producción no tienen `imagenes`.** Los lee
`imagenesDe()`, que convierte `imagenUrl` en una lista de un elemento marcada como
portada — **para siempre**, no con un script que escriba en producción. El id de
esa fila es el centinela fijo `img_legacy` y **no** un uuid nuevo: un uuid en cada
lectura hace que `huboCambioDeContenido` vea un cambio cada vez que se abre el
formulario, o sea el aviso de "cambios sin guardar" apareciendo solo y una versión
nueva en el historial por cada apertura.

`imagenUrl` sigue en el tipo, marcado `@deprecated`: los documentos viejos lo
tienen y el default lo lee. **Las escrituras nuevas no lo escriben.**

## `modalidades` — las formas de cursar, y los tres derivados (B-224)

Era `modalidad: 'presencial' | 'virtual' | 'hibrido'` con **una** `sede` y **un**
bloque `online` al lado. Es una lista:

```
modalidades: [{ id, modalidad, inicio, fin, sede, online }]
```

Cada fila es **una forma de cursar completa**, con su lugar adentro: el bloque
«Dónde» de siempre, repetido. Es lo que permite decir «los martes presencial en la
librería, los jueves por Meet», que con una sede sola no se podía. Lo pidió el
dueño así (D-130) y la UI es la misma que la de los encuentros: agregar, duplicar,
borrar, con el chasis compartido `campos/FilasEditor.tsx`.

Cuatro cosas que no se adivinan del tipo:

- **El `id` se genera en el cliente** (`nuevaModalidadId()`, `mod_<uuid>`), nunca
  por índice. Trampa 2, la misma de las sesiones y las imágenes.
- **`inicio` y `fin` son opcionales** (`Timestamp | null`) y **hoy no salen a
  ninguna salida pública**: qué significan frente a `sesiones[].inicio/fin` sigue
  sin decidir (B-224). Un campo que no sale no puede decir algo equivocado en el
  calendario de todos los suscriptos, y agregarlo después es barato.
- **`sede` y `online` de la fila se guardan solo si la modalidad los pide** (§11):
  una sede cargada en una fila que después pasó a virtual no viaja al documento.
  Lo decide `formADocumento`, no la pantalla, porque las cascadas del formulario
  no borran lo que alguien escribió.
- **`formADocumento` enumera los campos de la fila** en vez de copiarla con un
  spread. No es estilo: hasta B-224 a `sede` y `online` los cuidaba la poda de
  `autoguardado.ts`, y esa poda **deja pasar los arrays** a propósito. Al mudarlos
  adentro de `modalidades`, la enumeración pasó a ser la única red — y es más
  fuerte, porque la clave de más no llega ni siquiera a Firestore.

### La geografía de una sede — B-950, D-710

`Sede` lleva **tres** campos de lugar, y desde B-950 los tres son slugs de
taxonomía:

| Campo | Vocabulario | Cuándo se pide |
|---|---|---|
| `provincia` | `/opciones/provincia`, sembrado con las 24 jurisdicciones `fijo: true` | siempre, y **se exige al publicar** |
| `barrio` | `/opciones/barrio`, arranca vacío | solo cuando la provincia es CABA |
| `ciudad` | `/opciones/ciudad`, sembrado solo con CABA | solo cuando la provincia **no** es CABA |

La cascada es **«provincia → barrio *o* ciudad»** y no de tres niveles: CABA es
ciudad y provincia a la vez, y lo que la subdivide es el barrio. La bifurcación
la decide `subdivisionDe()` (`src/lib/geografia.mjs`) y la usan los tres lugares
donde aparece — el formulario del panel, el riel del sitio y los filtros del
panel—, para que ninguno pueda ofrecer algo que otro no entiende.

**En CABA la ciudad se guarda igual, con `'caba'`**, aunque el formulario no la
pregunte: la completa `conProvincia()`. Si quedara vacía, `ciudades[]` dejaría
fuera a todo CABA del alcance de cualquier publicador, y el eje del listado, el
banner de B-961 y el hub de ciudad dejarían de verla. Que no se **muestre** es
otra cosa, y vive en `piezasDeLugar()`.

**El índice lleva la geografía de todas las filas, no la de la sede derivada**
(B-966). `EntradaDeIndice.zonas` es `{ provincia, barrio, ciudad }`, cada una la
lista de slugs de **todas** las modalidades sin repetir. `sede` sigue siendo la
derivada y es lo que la tarjeta **muestra** —un renglón dice un lugar—; `zonas` es
lo que el riel **filtra**, porque con la derivada una actividad presencial en dos
ciudades se filtraba por una sola. Es el mismo precedente que `modalidades[]`.

**Los documentos anteriores** no tienen `provincia` y guardan la ciudad como se
tipeó. Se leen con `geografiaNormalizada()`, que es idempotente (D-26): deriva la
provincia cuando la ciudad es CABA y slugifica la ciudad. Por eso
`npm run geografia:sembrar` es **opcional** y no un paso del despliegue.

**Los cuatro derivados.** `modalidad`, `sede`, `online` y —desde B-919—
`ciudades` siguen en el documento, y no son una segunda fuente de verdad: los
escribe `formADocumento` en cada guardado, igual que `searchText`. Existen porque
hay salidas —y una regla— que solo pueden decir **una** cosa.

| Derivado | Cómo se calcula | Quién lo lee |
|---|---|---|
| `modalidad` | la **unión** de las filas: dos que difieren dan `hibrido` | el `events.json`, la analítica, el texto para redes |
| `sede` | la de la **primera fila que tenga una** | el `location` del evento (el que dibuja el mapa), el `searchText` del §6, el filtro por barrio |
| `online` | idem, con el bloque online | el texto para redes |
| `ciudades: string[]` | los **slugs de todas** las ciudades de las filas, sin repetir y sin las vacías (`ciudadesDe`, `functions/ciudades.js`; `src/lib/ciudades.mjs` es su fachada) | **una regla de Firestore**: el alcance por ciudad del rol `publicador` (B-919, D-690) — qué ve **y**, desde B-921, dónde carga (D-1150) |

**`ciudades` es el único de los cuatro que no existe para una pantalla**, y eso
explica su forma. La regla pregunta `token.ciudad in resource.data.ciudades`, y no
puede preguntar por `modalidades[].sede.ciudad` por dos motivos, cualquiera de los
dos suficiente: **una regla no puede inspeccionar adentro de un array de maps**
—es lo mismo que frenó abrir `/opciones` al publicador en B-888— y la ciudad es un
`<input>` de texto libre, no una taxonomía, así que «Mar del Plata», «mar del
plata» y « MAR DEL PLATA » son tres strings distintos.

Tres consecuencias que conviene tener juntas:

- **Todas las ciudades y no la de `sede`.** `sede` es «la primera fila que tenga
  una»; derivar de ahí dejaría la segunda ciudad fuera del alcance de su
  publicadora sin que nada falle. Es el mismo motivo por el que el `searchText`
  indexa todas las sedes.
- **El slug lo produce el `slugify` del proyecto, el mismo que el claim.** Si el
  script que escribe el claim y el panel que escribe el documento normalizaran
  distinto, el permiso no matchearía y nadie entendería por qué (clase de B-88).
  Por eso la implementación vive en `functions/slugify.js` —node no corre
  TypeScript, y las Functions no pueden importar `src/`— y `src/lib/slugify.ts`
  es su única fachada (M-18).
- **Una actividad solo virtual queda con `[]`** y no la ve ningún publicador por
  ciudad. Es correcto: no pasa en ninguna ciudad. Y por lo mismo **se puede
  cargar** desde una cuenta de ciudad (D-1151): no pasa fuera de la suya.

**Desde B-921 el campo también decide dónde se escribe** (D-1150). Una cuenta
publicadora con ciudad solo puede guardar una actividad cuyas `ciudades` sean la
suya (o ninguna): la regla pregunta
`request.resource.data.ciudades.hasOnly([token.ciudad])` en el `create` y en el
`update`. Una edición que **no cambia** `ciudades` pasa igual, así que lo que ya
estaba cargado fuera de su ciudad se sigue pudiendo mantener pero no mudar
(D-1153). Y como una presencial **sin ciudad** también da `[]`, la regla exige
además que la primera sede (`sede`) tenga ciudad, y el panel que la tengan todas
(D-1154). Como `ciudades` lo reescribe `formADocumento` en cada guardado, cambiar
la sede **es** cambiar esta lista — que es lo que hace que «mandar una propia a
otra ciudad» rebote. El límite es el de todo derivado: la regla confía en que la
lista diga la verdad sobre `modalidades`.

**Desde B-1920 el servidor lo verifica después.** `syncCalendar` recalcula
`ciudadesDe(modalidades)` en cada escritura (`ciudadesDesalineadas`) y, si no
coincide con lo guardado —un documento armado a mano con el SDK, que la regla dejó
pasar—, **corrige el campo** en una transacción que relee el documento y **avisa**
con `alerta: 'ciudades-no-coinciden'` (`docs/08-operacion.md`). **No toca
`estado`**: una actividad que corregida queda fuera de la ciudad de quien la cargó
sigue publicada, y lo decide una persona con el aviso. La regla no cambia: la
ventana entre la escritura y la corrección existe, y lo que cierra es que el
derivado mentido **no dure**. Por eso `ciudades` está en `CAMPOS_DE_MAQUINA`
(`functions/historial.js`): ese write-back no deja versión ni pide rebuild, y como
cuando cambia de verdad cambian las filas en la misma escritura, el historial no
pierde nada.

**Desde B-2050 el servidor verifica también los otros cuatro derivados** —`sede`,
`modalidad`, `online` y `searchText`—, con la misma forma. La derivación vive en
`functions/derivados.js` (y la del índice en `functions/busqueda.js`), y
`src/lib/modalidades.ts` y `src/lib/normalize.ts` son sus fachadas: tiene que ser
la misma función que la del guardado, o el servidor corregiría cada documento bien
guardado. `derivadosDesalineados` compara los cinco a la vez y `corregirDerivados`
los reescribe en **una** transacción y con **una** escritura (`ciudades`
incluido), y avisa con `alerta: 'derivados-no-coinciden'` además de la de
`ciudades` si corresponde. Tres diferencias con `ciudades`, las tres a propósito:

- **Corregir pide rebuild, y no deja versión.** `sede`, `modalidad`, `searchText`
  y el `online` (sin el link privado) salen al `events.json`. Los cinco están en
  `CAMPOS_DE_MAQUINA` para que el write-back no deje una versión de historial —la
  del documento escrito a mano, idéntico al corregido salvo por los derivados—, y
  por eso el rebuild de `syncCalendar` dejó de preguntar solo
  `huboCambioDeContenido`: pregunta `pideRebuild`, que le suma los cuatro. El
  historial pregunta si hay algo que recuperar; el sitio, si cambió lo que se ve.
- **El calendario nunca ve el derivado mentido.** El diff del §7.2 se planifica
  sobre `conDerivados(antes)` y `conDerivados(despues)`, o sea sobre la verdad de
  las filas: la `sede` inventada no llega al `location` del evento, y la corrección
  —que vuelve a disparar el trigger— no manda un `update` en falso a las N
  sesiones.
- **`online` no puede abrir el link de la reunión.** El corregido es el bloque de
  una fila, el mismo objeto, y el link de cada fila ya lo publica o lo calla la
  proyección (`modalidades[].online`). Lo único que la corrección puede hacer con
  el link es **sacar** uno que la raíz declaraba público sin que ninguna fila lo
  tuviera.

Dos consecuencias de corregir, dichas para que nadie se sorprenda:

- **Corregir cambia quién lee el documento.** La lectura del publicador por ciudad
  es `token.ciudad in resource.data.ciudades` (B-919): cuando el servidor pasa
  `['mar-del-plata']` a `['rosario']`, las cuentas de Rosario pasan a leer el
  documento **entero** y las de Mar del Plata dejan de hacerlo. Es la visibilidad
  que B-919 diseñó para el documento verdadero, no una fuga, pero la dispara una
  escritura que nadie hizo desde el panel. Lo mismo con un documento anterior a
  B-919 sin el campo: ya no espera al backfill, lo completa la primera escritura
  que pase por `syncCalendar`.
- **Una sede sin ciudad no se corrige: se avisa, y solo de quien no podía.**
  `ciudadesDe` descarta las vacías, así que una segunda fila con una dirección de
  Rosario y `ciudad: ''` da la misma lista y la regla pasa. Fuera de CABA el admin
  puede cargar una sede sin ciudad (D-1154 la exige solo en el panel del
  publicador), así que avisar siempre sería un mail por cada carga legítima. Desde
  B-2052, cuando una escritura trae una fila **nueva** así (`sedesSinCiudadNuevas`),
  `syncCalendar` lee el claim de `updatedBy` con el Admin SDK y, si es una cuenta
  publicadora **con ciudad** —la única cuyo panel no la deja—, avisa con
  `alerta: 'sede-sin-ciudad'`. No hay qué corregir: la ciudad que falta no se
  deriva de nada.

**Opcional a propósito, y con un paso de producción atrás.** Los documentos
anteriores a B-919 no lo tienen, y el default de lectura —`?? []` en el código,
`.get('ciudades', [])` en la regla— los deja exactamente como estaban, o sea fuera
del alcance de todo publicador. **Hasta que corra el backfill
(`npm run ciudades:sembrar:prod -- --aplicar --produccion`) la publicadora no ve
nada de su ciudad**, solo lo suyo. Es la dirección correcta para fallar, y es lo
mismo que ya pasó con el índice de slugs en B-888.

**No sale a ninguna salida pública**, y no hizo falta hacer nada para eso:
`toPublic` enumera campo por campo (§5.2). Tampoco revelaría nada —la ciudad ya se
publica adentro de `sede`— pero la whitelist decide, no esta frase.

La unión y no «la primera» porque lo segundo depende del orden del array —la
trampa 2 en otra forma: reordenar las filas cambiaría lo que se publica—. `sede` y
`online` sí son «la primera», porque una dirección hay que elegirla y ese orden lo
decide quien carga y se ve en pantalla; si algún día importa distinguirla, la
respuesta es un flag explícito como el `portada` de la galería.

**El filtro del panel busca por cualquiera de las filas**, no solo por la
resultante: una actividad presencial y virtual aparece bajo los tres chips, porque
las tres cosas son ciertas de ella.

**El `searchText` del §6 indexa la sede de todas las filas**, no solo la derivada:
con dos barrios, buscar por el segundo tiene que encontrar la actividad. Es la
misma fuente que usa la restauración del historial, así que el mismo documento no
puede tener un índice distinto según por dónde se escribió.

**El historial no ofrece los derivados para restaurar sueltos.** `modalidad`,
`sede`, `online`, `searchText` y `ciudades` salieron de la lista de campos
restaurables: restaurar uno por separado deja el documento contradiciéndose —una
sede que ninguna fila tiene— hasta el próximo guardado, y en el medio eso sale al
`events.json`. Restaurar `modalidades` recalcula los cuatro en la misma escritura.

**Y `ciudades` es el que más duele olvidar ahí**, porque no produce una
incoherencia visible: produce **un permiso**. Un documento restaurado diciendo que
es de una ciudad que ninguna de sus modalidades tiene entra —o desaparece— del
panel de una publicadora sin que nada en la pantalla lo explique.

**No hay migración ni lectura de compatibilidad**: no había nada en producción
cuando el campo entró (decisión del dueño, 2026-08-27), así que un documento sin
`modalidades` se lee como **cero filas** —`?? []`— y punto. Hubo una
`modalidadesDe` que sintetizaba una fila con los campos viejos, y se sacó: existía
para leer documentos que no existen, y era una rama más de las tres proyecciones
públicas sin ningún centinela que la recorriera. El razonamiento entero, con lo
que enseñó, está en D-130.

**El índice del listado (`eventsJson.ts`) lleva los valores, no las filas.** Es la
tercera proyección en serie: `modalidades: string[]` con la unión —lo único que el
filtro del sitio necesita— más la `modalidad` resultante para la tarjeta. La sede
de cada fila es del detalle, y las fechas de la ventana no salen a ninguna
salida.

## `sede.geo` — el punto exacto

```
sede: { nombre, direccion, barrio, ciudad, indicaciones, geo }
geo: { lat: number, lng: number } | null
```

Opcional y por defecto `null`. **El formulario lo captura** pegando el link de
Google Maps del lugar o un par `lat, lng` (D-46): el parseo está en
[`src/lib/coordenadas.ts`](../src/lib/coordenadas.ts), puro y testeado en
`tests/coordenadas.test.ts`.

Con `geo` cargado, `construirLinkMapa` de `functions/calendario.js` arma el link
del evento con las coordenadas; sin él, con el texto de la ubicación. Vale la
pena cargarlo donde la dirección no alcanza: una librería sin numeración clara,
un centro cultural dentro de un predio, una casa en un pasaje.

El rango lo validan las dos puntas —el parseo al pegar y `schema.ts` al
guardar—, porque un lat/lng invertido manda el evento al otro lado del mundo.
Que el punto caiga lejos de Argentina **no** bloquea: solo avisa.

`geo` es público: viaja en `events.json` dentro de la sede de cada forma de
cursar y de la sede derivada (§5.2). Es la misma información que ya publica el
evento de Calendar.

Desde B-224 `sede` vive **adentro de una fila de `modalidades`**: cada forma de
cursar tiene la suya, y la de primer nivel es la derivada.

## `/reportes/{id}` — bugs y sugerencias del panel

No está en el §3 del `CLAUDE.md`: es una colección nueva. El tipo canónico está
en [`src/types/reporte.ts`](../src/types/reporte.ts).

```
tipo: 'bug' | 'sugerencia'
titulo: string                  // 6..120, el título del issue
descripcion: string             // 15..4000
pasos: string | null            // cómo reproducirlo — solo en un bug
severidad: 'me-bloquea' | 'molesta' | 'menor' | null
actividad: { id, titulo } | null        // actividad referida
contexto: {
  versionPanel,                 // VERSION_APP del bundle que corría + fecha del build
  navegador, ventana, zonaHoraria, url,
  pantalla: 'listado' | 'nueva-actividad' | 'editar-actividad' | 'encuentros' | 'otra'
}
reportadoPor: { uid, email }    // NUNCA sale al issue (§5.1)
estado: 'pendiente' | 'enviando' | 'creado' | 'error'
intentos: number                // tope 3 (D-34)
github: { numero, url, creadoEn } | null
error: string | null
creadoEn, actualizadoEn: Timestamp
resuelto?: boolean              // B-580 — ausente o `false` = abierto. Ortogonal a `estado`.
```

**El panel solo crea, con dos excepciones acotadas.** El ciclo de vida
(`estado`, `intentos`, `github`, `error`) lo mueve la Function `reporteAIssue`
con el Admin SDK; las reglas prohíben al cliente tocarlo, y validan la forma
del documento en la creación: sin eso un reporte podría nacer "creado" y no
publicarse nunca. Las dos escrituras que sí puede hacer el panel sobre un
reporte ya creado son B-31 (reintentar un envío en `error`) y B-580 (marcar o
reabrir `resuelto`) — cada una autorizada por su propia regla
(`reintentoValido`/`resueltoValido`), que acota qué campos puede tocar esa
escritura y nada más.

**`resuelto` es del panel, no de GitHub (D-310).** Lo marca un admin a mano
cuando el problema se solucionó; no hay sync que lo derive de que el issue se
cerró en GitHub — es la misma decisión que Google Calendar en el §2.1 del
`CLAUDE.md`, aplicada acá. La pantalla de Reportes muestra solo los reportes
sin `resuelto` por defecto, con un toggle para ver también los resueltos.

**Los topes de largo están en tres lugares** —el schema de zod, las reglas y el
issue— y son los mismos a propósito: el issue es público y un reporte de 40 KB
no se revisa.

Qué sale al issue y qué no está en [`07-seguridad.md`](07-seguridad.md).

## `/bibliotecas/{id}` — el cuarto directorio (B-960)

Dónde sacar libros. Es la cuarta colección de la Guía y la que más se parece a
`/librerias`: mismo ciclo de vida (`lib/directorios.ts`), misma geografía, misma
galería, mismo `contactoDeQuienCargo` interno.

**Una biblioteca que además presta su sala tiene dos fichas** —una acá y otra en
`/lugares`—, y eso es una decisión del dueño, no un descuido: **D-740**.

### Los cuatro campos que no tiene ninguna otra ficha

| Campo | Qué es |
|---|---|
| `tipo` | Slug de `/opciones/tipo-biblioteca` (popular, municipal, provincial, nacional, universitaria, especializada, comunitaria, escolar). Opcional; es el eje de filtro propio de la sección |
| `horarioDeSala` | Texto libre, aparte de `horarios`. En una biblioteca **no son lo mismo**: el mostrador puede abrir de 9 a 20 y la sala de lectura de 14 a 19, o no existir. `''` significa «no tiene sala» tanto como «no lo dijo», y la página no lo muestra en ninguno de los dos casos |
| `catalogo` | La URL del catálogo consultable, saneada con `urlSegura` igual que `web` y **aparte** de ella: son dos destinos distintos, y muchas bibliotecas tienen el catálogo en un sistema compartido sin tener web propia |
| `asociarse` | `{ haceFalta: boolean, costo: DatoConFecha<string> \| null }` — ver abajo |

### `asociarse` — el objeto, y por qué no son dos campos

`costo` **solo tiene sentido si `haceFalta` es `true`**, y esa relación escrita
en dos campos de primer nivel se pierde: el formulario dejaría cargar un costo
sobre una biblioteca que no pide asociarse, y la ficha publicaría «no hace falta
asociarse · $3.000 por año». Es la misma razón por la que `inscripcion` de una
actividad es un objeto y no seis campos.

**No es un par flag+dato** (`lib/paresFlagDato.ts`), y conviene decirlo porque el
nombre se parece: `haceFalta` no **esconde** el costo, decide si existe. Un par
de aquel registro es un booleano que oculta un dato que existe igual —el link de
la reunión, la dirección de una casa— y su modo de falla es publicar lo que
alguien pidió no publicar. Acá no hay nada escondido.

**El costo va con `DatoConFecha` (B-837 / DEC-12)** porque es un dato que nadie
va a mantener al día y que, cuando está y ya no es cierto, es peor que ausente:
alguien va con $2.000 y el carnet sale $8.000.

**Y va como texto, no como entero** —al revés que el precio de una suscripción—
porque el carnet casi nunca es un número solo: «$3.000 por año, gratis para
jubilados», «$500 el carnet y después nada». Como la regla 2 de `datoConFecha.ts`
prohíbe filtrar u ordenar por él, el entero no compraba nada.

### Tres defensas del mismo invariante

Que no se publique un costo colgado de un «no hace falta» está escrito en los
tres lados, y cada uno cubre lo que el anterior no:

1. **El schema** (`biblioteca-schema.ts`), para quien mira la pantalla. El error
   se marca sobre `costo` —el campo que tiene el valor de más— y no sobre el flag
   que la persona dejó como quería: la lección de B-923.
2. **`asociarseValido()` en `firestore.rules`**, para el `curl`.
3. **La proyección** (`costoDeAsociarse`), para el documento que no pasó por
   ninguno de los dos —uno anterior, o escrito por un script—.

---

## `/emprendimientos/{id}` — el quinto directorio (B-2229)

Gente que hace cosas para lectores. **Es el modelo de `/librerias` con dos
diferencias** (decididas por el dueño el 2026-11-30; el detalle está en
`src/types/emprendimiento.ts`):

| Campo | Qué es |
|---|---|
| `rubros` | lista de slugs de `/opciones/rubro-emprendimiento`, **de selección múltiple** (hasta 8). Taxonomía del §4, sembrada con ocho rubros `fijo: true` (señaladores, ilustración, encuadernación, tote bags, papelería, stickers, fanzines, accesorios de lectura); el resto entra por «Otro». Puede ir vacía. La regla acota la cantidad y la proyección descarta lo que no es un slug (B-842). Las fichas de la primera hora guardaban un `rubro` suelto y se leen como lista de uno |
| `rubrosOtro` | «Otro»: lo que hace y no está en la lista, texto libre de hasta 200, o `null`. Mismo patrón que el `incluyeOtro` de un lugar. Se publica pegado a los rubros; no es un chip de filtro |
| `logoPropuesto` | **Interno.** El logo que mandaron con el formulario público: `{ storagePath }` de `propuestas/` (lo sube la callable `subirFlyerDePropuesta`), o `null`/ausente. Solo lo trae una ficha de afuera; el panel lo conserva o lo suelta (se pasa a `imagenes` solo al abrir la ficha si no tiene imagen, o con «Usar como logo» — B-2259), nunca lo cambia por otro objeto. Mientras una ficha lo nombre, el barrido de `retencion-flyers` no lo borra (`fichasQueNombran`). **Al crear, la regla exige que el objeto esté en `/subidasDePropuesta/{nombre}`** (B-2245): `{ storagePath, creadoEn }`, lo escribe solo la callable, nadie lo lee desde un cliente y el barrido de flyers lo borra a las 72 horas (`borrarSubidasVencidas`) |
| `direccion` | **`null` es «no tiene local»** (vende online). Sin dirección, `horarios` y `geo` **tienen** que ser `null`: lo exigen el schema, la regla (`formaDeEmprendimiento()`) y, además, la proyección los descarta aunque el documento los traiga |

La geografía (`provincia`, `barrio`, `ciudad`) se pide **tenga local o no**: es
«de dónde es», y es lo que lo deja aparecer en el hub de su barrio. El formulario
tiene un `tieneLocal` que no se guarda: se deriva de `direccion` al abrir la ficha.

El resto —ciclo de vida, contactos públicos, `contactoDeQuienCargo` interno,
galería, slug congelado, retención a los 30 días— es el de los otros cuatro.
**Las editoriales no van acá.**

## `/ferias/{id}` — el sexto directorio (B-2230)

Los **paseos de libros permanentes** de plazas y parques (Plaza Italia, Parque
Rivadavia, Parque Centenario). No son eventos con fecha —la Feria del Libro se
carga como actividad— sino lugares con días y horario, como una librería. El
detalle de cada campo está en `src/types/feria.ts`; lo propio respecto de los otros
cinco:

| Campo | Qué es |
|---|---|
| `direccion` | la ubicación en la plaza o el parque, texto libre («Av. Santa Fe entre Uriarte y Thames»). Obligatoria |
| `dias` | los días que abre, texto libre («Todos los días») o `null` |
| `horario` | `{ otonoInvierno, primaveraVerano }`, texto libre o `null` cada uno. Otoño-invierno va **del 21 de marzo al 20 de septiembre**; el sitio marca el que corresponde a la fecha, en hora argentina (D-1295) |
| `puestos` | **embebidos**, como las sesiones de una actividad (§2.2): `[{ id, nombre, instagram, horario, atiende, whatsapp, whatsappPublico, ficha }]`. `id` es `pst_<uuid>`, generado en el cliente al crear la fila y **nunca por índice** (trampa 2). Hasta 100 |
| `puestos[].atiende` | el nombre de quien atiende. **Público**: sale como «Atiende: …» (D-1295) |
| `puestos[].whatsapp` / `whatsappPublico` | el número, solo dígitos, y la casilla «es del puesto y se puede publicar», **apagada por defecto**. Sin la casilla el número es interno; con ella sale como `wa.me` |
| `puestos[].ficha` | `{ directorio: 'librerias' \| 'emprendimientos', slug }` o `null`: el puesto **es** esa ficha de Espacios. El build lo enlaza solo si está publicada |
| `origen` | siempre `'panel'`: **no hay formulario público** ni `contactoDeQuienCargo` |

El ciclo de vida es el de `lib/directorios.ts`: `pendiente` hace de borrador
(«sin publicar») y una feria nace publicada o sin publicar. **La retención no la
recorre** (`COLECCIONES_SOLO_DEL_PANEL`): no hay dato de un tercero que vencer. La
regla acota cuántos puestos hay pero no los mira uno por uno (B-842): eso lo hacen el
schema al guardar y la proyección al publicar.

## `/efemerides/{id}` — el dato del día (B-959)

«Hoy nació Cortázar», «se publicó *Rayuela*»: **sin lugar ni horario**. No es una
actividad —no va al calendario ni tiene sesiones— y por eso es una colección
propia y no un `tipo` más de `/actividades` (**D-1170**). La carga solo un admin
desde el panel (pantalla «Efemérides»); el `publicador` no la ve (**D-1171**).

```
titulo: string                 // 3–120. Es el renglón de la home
slug: string                   // único; inmutable desde que se publica (trampa 10)
descripcion: string            // hasta 600: el dato, no un artículo
dia: number                    // 1–31, validado contra el mes (el 29/2 existe)
mes: number                    // 1–12
anio: number | null            // el año del hecho, opcional (1–2999)
fuente: { texto, url } | null  // url '' o http(s), ya saneada con urlSegura
estado: 'borrador' | 'publicado'
publicadaAlgunaVez?: boolean   // la escribe el trigger (B-285, D-910)
createdAt, updatedAt: Timestamp   // request.time, los exige la regla
createdBy, updatedBy: string      // uid propio, lo exige la regla
```

| Pieza | Dónde |
|---|---|
| tipo y topes | `src/types/efemeride.ts` |
| validación y armado del documento | `src/lib/efemeride-schema.ts` |
| leer y escribir (solo panel) | `src/lib/efemerides.ts` |
| proyección pública (whitelist) | `src/lib/efemeridePublica.ts` |
| reglas | `firestore.rules`, sección «EFEMÉRIDES — B-959» |
| rebuild | `functions/efemerides.js` (la guarda) + `functions/efemerides-trigger.js` |

### Día y mes, no un `Timestamp`

Una efeméride **se repite todos los años**: lo que se guarda es un día del
calendario, no un instante. Guardarla como `Timestamp` a la medianoche de Buenos
Aires es el 24 a las 21:00 en UTC, y cualquier lector que se olvide de la zona la
muestra el día anterior — la trampa 1. Con dos enteros no hay zona que olvidar.
El año del hecho va aparte porque **no decide qué día se muestra**, y es opcional
porque hay efemérides sin año cierto.

Esto no contradice el §2.2 («no usar RRULE»): aquello es sobre los encuentros de
un ciclo, y acá no hay ningún evento que recurrir.

### El 29 de febrero

Es un día válido (la tabla `DIAS_POR_MES` es la de un año bisiesto) y en los años
que no lo tienen **se muestra el 28** (`efemeridesDelDia`, **D-1172**). La página
sigue diciendo «29 de febrero»: es un pliegue de cuándo se muestra, no del dato.

### Qué sale al sitio

`efemeridePublica` publica siete campos —`slug`, `titulo`, `descripcion`, `dia`,
`mes`, `anio`, `fuente`— y nada más; los uids, las fechas del documento, el
estado y la marca no salen. `/efemerides.json` lleva todavía menos (sin
descripción ni fuente): es lo que baja la home para el renglón. Las salidas son
la **31** y la **32** de `07-seguridad.md`.

### El ciclo, y por qué no es el de los directorios

`borrador` → `publicado`, ida y vuelta, y borrar. Los directorios de la Guía
tienen `pendiente`/`rechazado` porque cualquiera puede pedir un alta; acá no hay
nadie de afuera. Por lo mismo **no entra a la retención de la Guía**
(`borrarFichasVencidas`): un borrador de efeméride es trabajo del dueño, no el
contacto de un tercero, y no vence. **No hay `/versiones`**: borrar no se
recupera, y el panel lo pregunta antes.

---

## La publicidad: `/anunciantes`, `/campanas` y `/publicidadMetricas` (B-2231, D-1279)

**Las tres, solo del admin** (reglas `esAdmin()`; el publicador no ve ni la
pantalla). Los tipos están en `src/types/publicidad.ts`; lo que se decide sin red,
en `src/lib/publicidad/modelo.ts`; los lugares del sitio, en
`src/lib/publicidad/slots.ts` (catálogo en código, no en Firestore).

`/anunciantes/{id}`:

| Campo | Qué es |
|---|---|
| `nombre`, `rubro` | quién compra o canjea |
| `contacto`, `notas` | **internos**: nunca salen |
| `fichaGuia` | `{ coleccion, id }` de su ficha en Espacios, o `null`. Con ficha no se le ofrece `/leer-cerca` |

`/campanas/{id}`:

| Campo | Qué es |
|---|---|
| `nombre` | para reconocerla en el panel |
| `slug` | el `utm_campaign`. Se acuña al crear y **la regla lo congela** |
| `anuncianteId` | el id en `/anunciantes` |
| `modalidad` | `venta`, `canje` o `cortesia` |
| `valor` | `{ montoArs, referenciaArs, contraprestacion, cumplida }`: lo que se cobra, lo que vale el canje, qué se recibe y si ya se cumplió |
| `estado` | `propuesta → reservada → activa → pausada → terminada \| cancelada`. **Solo `activa` sale al aire** |
| `creatividades` | los banners, **embebidos** (hasta 24) |

Cada creatividad: `id` (`ban_<uuid>` del cliente, trampa 2), `slots` (ids del
catálogo), `segmento` (`{ barrio: [], ciudad: [] }` en slugs; vacío es «en
todos»), `desde`/`hasta` (`Timestamp` del principio y el final del día argentino,
trampa 1), `peso` (1 a 10), `pausada`, `ancha` y `compacta` (`{ url, storagePath,
ancho, alto }`, subidas por `subir-imagen.ts`), `link` (`https:`), `alt`
(obligatorio) y `utm` (si se le suma la UTM del sitio al link).

**El estado que muestra el panel se calcula, no se guarda** (`estadoDeBanner`):
programado, en el aire, vence pronto (≤ 7 días), vencido, pausado o «campaña sin
activar».

`/publicidadMetricas/{AAAA-MM-DD}_{bannerId}`: `{ dia, bannerId, campanaId,
impresiones: { slot: n }, clicks: { slot: n } }`. **La escribe solo la Function
del contador**, con `FieldValue.increment`; la regla no deja ni al admin.

## Los campos de Instagram, campo por campo (B-1191)

El mismo dato —una cuenta de Instagram— se carga en una docena de lugares del
modelo y se resuelve con **tres criterios** —corregir sin frenar, frenar, no
normalizar—, más dos campos que no tienen ninguno. Los tres criterios son
decisiones y ninguno es un resto: esta tabla existe para que el próximo campo de Instagram —una guía
nueva, un formulario público nuevo— sea una **elección** entre ellos y no una
copia del vecino que se miró primero (la clase de B-88, aplicada a un criterio).

**El saneador es uno solo**: `handleInstagram` / `arrobaInstagram`, en
`functions/handle-instagram.js`, con `src/lib/handle-instagram.mjs` y
`scripts/handle-instagram.mjs` como fachadas (B-1145, B-1180). Lo que cambia de
fila en fila no es cómo se reconoce un handle sino **qué se hace con lo que no
se reconoce**. Verificado contra el código el 2026-09-24.

| Campo | Criterio | Alfabeto | Un valor que no se reconoce… | Por qué |
|---|---|---|---|---|
| `organizador.instagram`, `tallerista.instagram` (actividad, panel) | **Corrige y no frena.** `SeccionQuien.tsx` aplica `handleInstagram(crudo) ?? crudo.trim()` en el `onBlur`; `formADocumento` (`conHandle`, `src/lib/actividades.ts`) guarda con la misma expresión. Ninguna regla del schema ni de `firestore.rules` mira el campo | el de Instagram (`[A-Za-z0-9._]{1,30}`), vía `handleInstagram` | **se guarda crudo** (recortado) y **se avisa** con un cartel debajo del campo, que no frena. Sale a la ficha pública y al evento de Calendar como se escribió, **sin arroba y sin link** (`arrobaInstagram`, `enlaceInstagram`), y al `events.json` tal como está guardado | [D-767](06-decisiones.md#d-767--el-instagram-de-una-actividad-se-corrige-al-cargarlo-y-no-se-frena-al-publicarlo): publicar una actividad no puede depender de cómo se tipeó una cuenta, y borrar lo tipeado pierde la única copia del dato. El cartel es [D-900](06-decisiones.md#d-900--el-instagram-que-no-se-reconoce-se-avisa-con-un-cartel-y-el-cartel-no-frena). Que Calendar derive al mostrar y no reescriba el documento es [D-763](06-decisiones.md#d-763--el-instagram-del-evento-de-calendar-se-normaliza-al-mostrar-y-eso-no-reescribe-nada) |
| `instagram` de las cuatro guías (`/librerias`, `/bibliotecas`, `/lugares`, `/suscripciones`) y `ofrecidaPor.instagram` de una suscripción | **Frena.** Una regla en el `superRefine` del schema de cada una (`if (v.instagram && !handleInstagram(v.instagram))`) y **la misma forma en `firestore.rules`** (`matches('^[A-Za-z0-9._]{1,30}$')`). Frena **el guardado entero** —el `safeParse` del panel corre igual para guardar que para publicar, y el formulario público no envía—, no solo el publicado | el de Instagram, en el schema **y** en la regla | **no se guarda**: «Poné el usuario de Instagram o pegá el link de su perfil». Lo que sí pasa se guarda ya normalizado (`handleInstagram(f.instagram)`), así que el documento solo tiene un handle o `null` | el valor termina en un `href` y en el `sameAs` del JSON-LD de una **página indexada**; un handle roto es un link roto, y la regla existe para el `curl` que no pasa por el schema. Es el criterio con el que nacieron las guías (B-901 en adelante); **no tiene entrada propia en `06-decisiones.md`** — D-767 lo nombra como el costo aceptado del otro |
| `organizador.instagram` de una propuesta (`/proponer`, tercero sin login) | **Corrige al guardar y no frena**, sin pantalla: `formAPropuesta` guarda `handleInstagram(crudo) ?? crudo` (`src/lib/propuesta-schema.ts`). La regla solo pide `string` de hasta 200 | el de Instagram, vía `handleInstagram` | **se guarda crudo** (recortado), sin aviso a quien propone. La bandeja lo muestra como texto; al convertir la propuesta pasa al formulario de la actividad, y ahí vale la primera fila | B-928: quien propone **no vuelve a entrar**, así que no hay a quién explicarle el formato, y borrar el dato le saca al admin justo lo que tiene que mirar |
| `difusion.arrobar[]` (actividad, interno) | **No es un campo de Instagram**, y por eso no se normaliza: texto libre de chips (`ChipsInput`, `agregarChips`), deduplicado ignorando mayúsculas y la arroba de adelante | **otro, a propósito**: `conArroba` (`src/lib/textoRedes.ts`) admite además `-`, porque la cuenta puede ser de otra red | **se guarda crudo** y sale así al pie del posteo; `conArroba` solo le agrega la `@` si parece un handle. Nunca va al sitio ni al calendario | el campo es trabajo interno del §3.2 y existe para el texto para redes. Forzar el criterio de Instagram rompería los handles de otras redes (`chips.ts`, B-133); por eso B-1142 aplicó `arrobaInstagram` **solo** a los dos campos que dicen Instagram en el nombre |
| `inscripcion.destino` con `via: 'dm'` (actividad) | **Ninguno al cargar, deriva al mostrar**: se guarda recortado (`limpiar`) y el schema solo exige que no esté vacío al publicar. Las tres salidas que lo muestran lo resuelven con el saneador: `accionDeInscripcion` (`src/lib/detallePublico.ts`) para el botón, `destinoLegible` (`src/lib/textoRedes.ts`) para el posteo y `arrobaPublicable` (`functions/calendario.js`) para el evento, **solo con `via === 'dm'`** | el de Instagram, vía `handleInstagram` / `arrobaInstagram` | se guarda crudo (recortado). La ficha no arma botón y muestra el canal como texto; el posteo y el evento lo publican **como se escribió, sin arroba**. Lo que sí se reconoce sale `@handle`, sin el `?igsh=…`. Al `events.json` va tal como está guardado | B-1540: es el criterio de D-763 (derivar al mostrar, sin reescribir el documento) extendido a un campo que no dice «instagram» en el nombre, y solo con esa vía, porque con WhatsApp o formulario un `1155556666` o un `casa.brandon` pasarían el alfabeto sin ser cuentas. D-985 |
| `contactoDeQuienCargo` (guías) y `contacto` (propuesta) con `via: 'instagram'` — **internos** | **Ninguno**: texto libre con un mínimo de largo | — | se guarda como se escribió. La bandeja de propuestas arma el link con `handleInstagram` (`enlaceDeContacto`) y, si no lo reconoce, no hay link | no es público y no es una cuenta a mostrar: es cómo escribirle a una persona. Validarlo frenaría el alta de quien no vuelve a entrar |

**La pregunta que separa las filas** es a dónde va el valor si nadie lo mira:
si termina en un `href` indexado sin que un admin lo revise, frena (las guías);
si hay alguien que lo va a leer antes —el admin que carga, la bandeja—, corrige
lo que puede y guarda el resto; si puede no ser de Instagram, no se normaliza.

**La tabla es la fuente de un registro** (B-1590, D-1080, D-1110):
`CAMPOS_DE_INSTAGRAM`, en `tests/fixtures/campos-de-instagram.ts`, tiene una entrada
por fila con la primera celda idéntica, y `tests/campos-de-instagram.test.ts` cruza
las dos. Cada entrada dice, para el evento de Calendar, el texto para redes y la
ficha pública, si el campo sale ahí y con qué forma saneada, o por qué no. Una fila
nueva pone el test en rojo hasta que se decida para cada salida.

### `difusion.noArrobarOrganizador` / `difusion.noArrobarTallerista` (B-2176, D-1297)

Dos booleanos **internos**, dentro de `difusion`, que sacan del pie del texto para
redes la cuenta de `organizador.instagram` o la de `tallerista.instagram` en **esa**
actividad. No son campos de Instagram (no guardan un handle) y por eso no están en
la tabla. Lo escrito a mano en `difusion.arrobar` sale igual: es un pedido
explícito. `formADocumento` los escribe siempre, `false` incluido; un documento
anterior se lee sin ellos y `documentoAForm` los completa con `false`, que es el
comportamiento de antes (D-26). Como todo `difusion`, no salen a ninguna salida
pública; la placa para Instagram no arroba a nadie, así que no la tocan. Duplicar
los copia con la casilla «La difusión».

Fuera de la tabla, porque no son campos del modelo: el Instagram **del sitio**
(`src/lib/contactoDelSitio.ts`, una constante) y el tapado de `@handle` de los
reportes (`HANDLE` en `functions/reportes.js`), que es un redactor con su
propio alfabeto —exige letra o `_` adelante— y no un saneador.

---

## Historial de versiones (§12)

Cada edición que pisa contenido cargado por una persona deja el documento
anterior en una subcolección:

```
/actividades/{id}/versiones/{version}
  guardadoEn: Timestamp        // el instante de la edición que pisó estos datos
  actualizadoPor: string|null  // uid de quien la hizo
  camposCambiados: string[]    // ['descripcion', 'titulo'] — qué pisó esa edición
  borrado: boolean             // true si la escribió el borrado de la actividad (B-41)
  documento: { … }             // el `before` COMPLETO, con sus Timestamp nativos
```

`documento` es el documento entero y sin proyectar, a propósito: recuperar un
campo a mano es copiar y pegar. Incluye `difusion` y `online.url`, que son
internos — la subcolección solo la lee un admin y no hay camino al `events.json`.
Ver [`07-seguridad.md`](07-seguridad.md).

**La subcolección sobrevive al documento padre, y eso ahora tiene fecha de
vencimiento** (B-89). `borrarActividad` es un `deleteDoc` y Firestore no borra
subcolecciones, así que las versiones de una actividad borrada quedaban para
siempre: basura que crece, y datos internos que sobreviven a la decisión de
borrar. Que sobrevivan un tiempo **es la feature** —es lo que hace recuperable el
borrado (B-41)—, así que no se purgan en el acto: `limpiarVersionesHuerfanas`
(`onSchedule`, cada 24 horas) las borra cuando pasaron **30 días** desde la
versión más nueva, o sea desde el borrado. Ver
[`08-operacion.md`](08-operacion.md) § «El barrido de versiones huérfanas» y
**D-361**.

`camposCambiados` está para poder elegir qué versión abrir sin revisarlas de a
una — antes desde la consola de Firestore, y desde B-40 es lo mismo que usa la
pantalla de historial del panel para no mostrar las 20 versiones abiertas de
entrada.

**Los nombres de campo de esa pantalla tienen red desde B-181.**
`HistorialActividad.tsx` traduce cada clave a su nombre de pantalla con un
diccionario escrito a mano (`sesiones` → «Encuentros»), y un campo nuevo que
nadie agregue ahí se muestra con la **clave cruda** — no falla nada, no lo ve
ningún test, y el que lo ve es el que está tratando de recuperar una descripción
que pisó. `tests/historial-actividad.render.test.tsx` lee los campos de primer
nivel de `Actividad` del propio tipo y exige que cada uno tenga entrada, con una
lista corta de exclusiones (los de auditoría y los de máquina, que el historial
no ofrece). Es un chequeo de **clase**: el campo que se agregue mañana lo pone
rojo.

### Cuándo se guarda una versión — y cuándo no

Lo escribe `guardarVersion` (`onDocumentUpdated`), que **se dispara con toda
escritura del documento**. La versión se guarda solo si cambió el *contenido
editable*: el documento menos lo que escribe la máquina (`updatedAt`,
`updatedBy`, `sesiones[].calendarEventId`).

| Escritura | ¿Versión? |
|---|---|
| Se edita cualquier campo del formulario | **sí** |
| `syncCalendar` escribe `calendarEventId` de vuelta | no |
| Se guarda el formulario sin cambiar nada | no |
| Se **crea** una actividad (incluido duplicar) | no — no hay nada anterior que perder |
| Se **borra** la actividad entera | **sí**, desde B-41: la escribe `guardarVersionAlBorrar` (`onDocumentDeleted`) con `borrado: true` |

Sin la primera exclusión, cada publicación dejaría dos versiones: la del cambio
real y la del write-back de la Function. El criterio y su fundamento están en
D-41; la retención (20 por actividad) en D-42 y la forma del id en D-43.

**El id del documento no es solo el timestamp.** Es `{ISO-8601}_{id del evento}`:
dos escrituras en el mismo milisegundo colisionarían y la segunda pisaría a la
primera. Es de ancho fijo, así que el orden lexicográfico de los ids es el orden
cronológico — de eso depende la poda.


## Campos que faltan

**`aprobada` en las opciones.** Implementado (2026-08-21), y desde el 2026-08-25
**hay UI**: la pantalla de administración de taxonomías aprueba, renombra y
borra. Ver [`04-funcionalidades.md`](04-funcionalidades.md). El script sigue
existiendo pero ya no es el único camino.

## Desvíos respecto del §3.1 del `CLAUDE.md`

El §3.1 es la decisión cerrada del dueño y no se edita desde acá. Estos son los
puntos donde el modelo implementado ya no coincide, con su motivo:

| Campo | §3.1 dice | Hoy | Por qué |
|---|---|---|---|
| `tipo` | cinco valores (`taller`, `club-lectura`, `encuentro`, `presentacion`, `charla`) | **seis**: se agregó `feria` como opción base | El primer reporte real cargado desde el panel fue justamente eso: faltaba una **categoría del dominio**, no una función del software. En el circuito literario argentino una feria del libro no es un caso raro (B-129), el mismo argumento que el §4.1 usa con «a la gorra». |
| `material.items[].tipo` | `lectura \| guia \| contexto \| autor \| otro` | **siete**: + `newsletter`, `playlist` | Cargando un club de lectura real aparecieron formatos que no entraban en ninguno (B-134). **No** se agregó `libro`: `lectura` ya es eso, y tener los dos partiría los datos existentes en dos valores que después no se pueden volver a juntar. Se cambió la etiqueta a "Libro o lectura", que es reversible. |
| `modalidad` / `sede` / `online` | un escalar y dos objetos sueltos | **`modalidades: ModalidadFila[]`**, con `sede` y `online` adentro de cada fila; los tres de primer nivel siguen existiendo como **derivados** | Pedido del dueño (B-224, D-130): una actividad puede darse presencial en una librería y virtual por Meet, y con una sede sola eso no se puede decir. Los derivados quedan porque el `location` del evento, el `searchText` y el filtro por barrio solo admiten un valor. |
| `material.items[].entrega` | `previo \| al-inscribirse \| en-el-encuentro` | **cuatro**: + `durante-el-mes` | Pedido concreto del dueño (B-134), y dice algo del dominio: la entrega no siempre es un instante, puede ser progresiva a lo largo del ciclo. Encaja con el §2.2 — ocho encuentros con su lectura cada uno. |
| `sesiones[]` / la actividad | sin ningún eje de alternativas | gana **`comisiones: Comision[]`** y un `comisionId` por sesión | Reporte del dueño (B-181, D-530): «un club de lectura puede darte 4 opciones para sumarte. Pero no son 4 encuentros, sino opciones». El §2.2 decide que un ciclo es **una** actividad con N encuentros y eso no cambia; lo que faltaba era decir que esas N filas pueden ser **grupos paralelos** en vez de una secuencia. Se llama `comisiones` y no `opciones` porque esa palabra ya es la taxonomía del §4 en todo el repo. |
| `material.items[]` | sin `id` | gana `id: string` (`mat_<uuid>`, generado en cliente) | B-342: el editor de filas dejó de operar por índice del array. No es la trampa 2 en sentido estricto —un ítem de material no sincroniza con Calendar— pero sigue la misma convención que `sesiones[].id`, `imagenes[].id` y `modalidades[].id`. Los documentos anteriores a B-342 se leen con un id determinístico por posición (`idItemMaterialMigrado`, mismo criterio que `ID_IMAGEN_MIGRADA` de D-125). |

`entrega` sigue siendo un **enum cerrado** a propósito, a diferencia de las cinco
taxonomías del §4: son momentos del ciclo de vida de la inscripción, no
vocabulario libre, y el §5.1 los usa para decidir qué se publica. Si
`material.items[].tipo` debería pasar a taxonomía abierta es una decisión
pendiente del dueño, anotada en B-134.
