# Infraestructura — inventario

Estado real al 2026-08-25, relevado con `gcloud` y `firebase`, no de memoria.
Para re-relevarlo, ver los comandos al final.

## Proyecto

| | |
|---|---|
| Project ID | `agenda-literaria` |
| Número | `1038157194972` |
| Plan | **Blaze** (facturación habilitada) |
| Cuenta de facturación | en la consola de Facturación — no se versiona |
| Dueño | la cuenta admin principal — ver `--listar` más abajo |
| Consola | https://console.firebase.google.com/project/agenda-literaria |

El número de cuenta de facturación y el mail del dueño salieron de esta tabla
por el mismo motivo que los uids de más abajo: el repo es público (§5.1, D-57).
El Project ID y el número de proyecto se quedan — son públicos por diseño, van
en el bundle del panel.

El plan Blaze es obligatorio (§2.3): en Spark las Cloud Functions no hacen
llamadas de red salientes, ni siquiera a APIs de Google, así que el sync a
Calendar no funcionaría.

### Budget alert

USD 5/mes con avisos al 50%, 90% y 100%. Lo pide el §2.3 al pasar a Blaze.

Además hay una política de limpieza en Artifact Registry
(`southamerica-east1/gcf-artifacts`) que borra las imágenes de contenedor de más
de 1 día: sin eso las imágenes de cada deploy acumulan cargo de storage.

## Firestore

| | |
|---|---|
| Base | `(default)` |
| Modo | Native |
| Región | **`southamerica-east1`** (São Paulo) — regional |
| Free tier | sí |
| Respaldo | `diario 7d` — un respaldo por día, cada uno se guarda 7 días (roadmap 5.1, 2026-09-28) |
| Protección contra borrado | `activada` — la base no se puede borrar sin apagarla antes (2026-09-28) |

**La región es irreversible** para la base `(default)`. Se eligió São Paulo por
cercanía a Argentina (~30 ms vs ~150 ms desde EEUU) y porque las Functions viven
en la misma región: cada operación del diff de Calendar es un round trip.

Reglas en `firestore.rules`, índices en `firestore.indexes.json`. Se despliegan
con `firebase deploy --only firestore:rules,firestore:indexes`.

### El respaldo de la base (roadmap 5.1)

Hasta el 2026-09-28 **no había ninguno**: la base es la única fuente de verdad
(§2.1) —el calendario es espejo y el sitio se reconstruye desde ella— y el
historial por actividad (§12) cubre la edición pisada, no el borrado masivo, el
script mal corrido o la cuenta comprometida.

Es el **respaldo programado de Firestore**, no una exportación a un bucket: no
hay Function, ni bucket, ni regla de vencimiento que mantener, y el vencimiento
lo aplica Firestore. Se creó con:

```bash
gcloud firestore backups schedules create --database='(default)' \
  --recurrence=daily --retention=7d --project agenda-literaria
gcloud firestore databases update --database='(default)' \
  --delete-protection --project agenda-literaria
```

**Por qué 7 días y no los 30 que decía el roadmap.** El respaldo guarda también
los datos personales que el sitio promete borrar a los 30 días (el contacto de
quien propone una actividad o una ficha de la Guía, 07-seguridad.md). Las dos
retenciones **se suman**: un contacto borrado el día 30 sigue en el respaldo de la
víspera hasta que ese respaldo vence. Con 30 días de respaldo la promesa pasaba a
ser «60»; con 7 es «a los 30 días de la base, y una semana más en el respaldo»,
que es lo que dice 07-seguridad.md. Una semana alcanza para lo que el respaldo
tiene que cubrir, que se nota en el día: un borrado, un backfill que salió mal.

**Restaurar** no pisa la base: crea una **base nueva** con el contenido del
respaldo, y de ahí se copia lo que haga falta.

```bash
gcloud firestore backups list --project agenda-literaria --format='table(name,snapshotTime,state)'
gcloud firestore databases restore --project agenda-literaria \
  --source-backup=projects/agenda-literaria/locations/southamerica-east1/backups/<ID> \
  --destination-database=restaurada-<fecha>
# … copiar lo necesario, y borrar la base restaurada: es otra copia de los datos personales.
# Nace con la protección contra borrado de la original, así que primero se saca:
gcloud firestore databases update --database=restaurada-<fecha> --no-delete-protection --project agenda-literaria
gcloud firestore databases delete --database=restaurada-<fecha> --project agenda-literaria
```

La base restaurada **no tiene las reglas de `firestore.rules`** hasta que se le
desplieguen, y nada del proyecto la lee; pero es una copia más de los datos
personales, así que se borra al terminar. **Probado el 2026-09-30 (B-2162):** el respaldo de las 04:36 UTC restauró en
**13 min 37 s**, con las mismas diez colecciones. Tenía 470 actividades contra 477
de la base viva, y las 7 que faltaban eran exactamente las creadas después del
respaldo. Tres cosas que no dicen los comandos:

- **el progreso miente**: `gcloud firestore operations list` dijo 30 % durante casi
  todo el proceso, y la operación terminó bien. Hay que esperar `done: True`;
- **la base restaurada nace con la protección contra borrado** de la original, así
  que para borrarla hay que sacársela primero;
- **después de `done`, una consulta con filtro todavía puede fallar** con
  `Cannot serve requests when the database is undergoing a restore`, mientras se
  arman los índices. Los conteos sin filtro ya andaban.

**Costo:** el almacenamiento del respaldo se cobra por GiB y la base pesa pocos
MB: centavos por mes, dentro del budget alert. Restaurar se cobra por GiB leído.

`relevar-infra.sh` compara el programa y la protección contra las dos filas de la
tabla de arriba: un programa borrado desde la consola no rompe ningún deploy, así
que es justo lo que nadie notaría.

## Cloud Storage

| | |
|---|---|
| Bucket | `agenda-literaria.firebasestorage.app` (el default del proyecto) |
| Declarado en | `PUBLIC_FIREBASE_STORAGE_BUCKET`, en los tres `.env.*` |
| Reglas | `storage.rules` — **desplegadas y funcionando** (ver abajo) |
| Prefijos en uso | `imagenes/img_<uuid>.{jpg,png}` (la galería de B-167), `miniaturas/img_<uuid>.jpg` (B-220, D-175) y `propuestas/prop_<uuid>.jpg` (el flyer de una propuesta, DEC-11 / B-830) |
| CORS | `cors.json` — `GET`/`HEAD` desde los cuatro orígenes del sitio. **Aplicado a mano el 2026-09-23** (B-1235a): es config del bucket, no viaja con ningún deploy. Se verifica con `npm run cors:verificar` (B-1321); ver `08-operacion.md` § «El CORS del bucket» |

**Lo que hay ahí son las imágenes propias de la galería** (B-167, DEC-7c):
las que se suben desde el panel, en oposición a las externas, que son una URL de
otro sitio y no pasan por acá. **Y, en `propuestas/`, el flyer que manda un
tercero con su propuesta**, que vive hasta que la propuesta se cierra (DEC-11;
`08-operacion.md` § «La imagen de una propuesta»). Es la que necesita el CORS:
al convertirla, el panel la baja con `fetch` para subirla a `imagenes/`.

**El bucket estaba en la config del SDK desde el primer día y nunca se usó.** Antes
de desplegar las reglas hay que confirmar que exista de verdad: si el proyecto
nunca inicializó Storage, se hace una vez desde la consola de Firebase, que ahí
pide la región (conviene `southamerica-east1`, al lado de Firestore y las
Functions — las imágenes las sirve el CDN, pero el egreso interregional no).

Se despliegan con `firebase deploy --only storage`, que es un target **aparte** de
`firestore:rules`. `scripts/que-deployar.sh` lo decide en su propia línea; ver
`08-operacion.md` § «Reglas de Storage».

**Están desplegadas — verificado contra producción el 2026-09-02**, y la doc
decía lo contrario. Las dos mitades se comprobaron sin credenciales, porque las dos
son observables desde afuera:

- un objeto de `imagenes/` responde **200** a un `GET` anónimo, así que
  `allow get: if true` está activo;
- `GET /v0/b/<bucket>/o?prefix=imagenes/` anónimo responde **403**, así que
  `allow list: if esAdmin()` también. La trampa 13 está cerrada en producción y
  no solo en el emulador.

**Y un dato que cambia cómo hay que leer las URLs de descarga:** el mismo objeto
responde 200 **con** su token, **sin** token y con un token inventado. O sea que
el `?token=` de `getDownloadURL()` **no protege nada** mientras la regla sea
pública — lo que autoriza es la regla. Es lo que B-206 #1 ya había decidido
(«el token deja de ser lo que protege el objeto»), ahora medido; y es lo que
permite que el sitio **derive** la URL de la miniatura sin conocer su token
(D-175).

**Lo que estas reglas hacen** (DEC-7b): lectura pública bajo `imagenes/` —son
imágenes que van al sitio y a `og:image`—, escritura solo con el claim `admin`, y
un tope de 3 MB y de tipo (`image/jpeg`, `image/png`) verificado del lado del
servidor porque el cliente se puede saltear. Lo que **no** pueden hacer es contar
las imágenes de una actividad: ese tope vive en el schema.

**`miniaturas/` es su hermano, no su hijo** (B-220, D-175): `allow get: if true`,
`allow list: if esAdmin()` y `allow write: if false` — ahí escribe solo la
Function, con el Admin SDK, que pasa por encima de las reglas. Anidarlo bajo
`imagenes/` habría obligado a escribir `{ruta=**}`, y ése es el patrón con el que
la trampa 13 se reabre.

## Authentication

| | |
|---|---|
| Proveedor | Google (habilitado) |
| Una cuenta por email | sí (`allowDuplicateEmails: false`) |
| Dominios autorizados | `agenda-literaria.firebaseapp.com`, `agenda-literaria.web.app`. **Ojo:** el panel se entra por `agendaleh.ar/admin`, y el login de Auth funciona porque Firebase agrega solo el dominio propio al agregarlo en Hosting; si algún día un login falla con `auth/unauthorized-domain`, es acá donde se agrega |

**Habilitar el proveedor Google requiere la consola.** Por API pide un
`client_id` que no existe hasta que el toggle de Firebase auto-crea el OAuth
client. No es automatizable con las credenciales del proyecto.

### Cuentas con claim `admin` o `publicador`

**Hay dos roles desde B-888**, y son **excluyentes**: `admin` ve y toca todo,
`publicador` gestiona solo las actividades que él creó (y las publica sin
revisión). La frontera completa está en `07-seguridad.md` § «Los dos roles del
panel». Que no se puedan acumular no depende de acordarse: `setCustomUserClaims`
**reemplaza el objeto de claims entero**, así que dar un rol saca el otro en la
misma llamada — y las reglas además tratan un token con los dos como publicador.

```sh
npm run admin:claim:prod -- <email>                  # admin
npm run admin:claim:prod -- --publicador <email>     # publicador general: carga en cualquier
                                                     # ciudad, ve solo lo suyo
npm run admin:claim:prod -- --publicador --ciudad "Mar del Plata" <email>
                                                     # publicador de esa ciudad: carga solo
                                                     # ahí (B-921), y ve (solo lee) lo de ahí
npm run admin:claim:prod -- --quitar <email>         # sin rol
npm run admin:claim:prod -- --ver <email>            # solo lee: rol y ciudad (B-2051)
```

**`--ciudad` es el alcance por ciudad de B-919 (D-690)**, y es un tercer claim
—`{ publicador: true, ciudad: 'mar-del-plata' }`— y no un rol nuevo. Es
**opcional** y solo tiene sentido con `--publicador`: agrega un alcance de
**lectura** sobre lo que otras cuentas cargaron en esa ciudad, sin tocar nada de
lo que puede escribir. El script la slugifica con el `slugify` del proyecto —el
mismo con el que el panel escribe `ciudades` en cada actividad—, así que se
escribe como se escriba.

> ⚠️ **Antes de dar un claim con `--ciudad`, correr el backfill**
> (`npm run ciudades:sembrar:prod -- --aplicar --produccion`, en
> `08-operacion.md`). Los documentos anteriores a B-919 no tienen `ciudades` y la
> regla los deja afuera: sin el backfill, la cuenta ve solo lo suyo.

El claim entra al token **en el próximo login**: hay que salir y volver a entrar
en `/admin`. Y con Google la cuenta **nace en el primer login**, así que para una
cuenta nueva el orden es entrar una vez (va a ver «sin permisos», eso está bien) y
recién después correr el comando.

**Admins: son cuatro** desde el 2026-09-08 — eran dos hasta esa fecha, y varios argumentos
del repo todavía razonan sobre dos: está anotado en **B-811**. Los mails y los uids
no se listan acá: este repo es público (§5.1,
D-57 — uid y mail de admin no salen ni crudos ni hasheados, y esta tabla los
publicaba mapeados uno contra otro, con el cartel de que son exactamente las
cuentas que pueden escribir todo). Para verlas:

```sh
node scripts/preparar-produccion.mjs --listar
```

o la consola de Firebase → Authentication. Un uid no es una credencial, pero es
la mitad del trabajo de un ataque dirigido, y publicarlo es irreversible.

Las cuentas se crearon con el Admin SDK **antes** del primer login, para dejar
el claim listo. Como hay una cuenta por email, al entrar con Google Firebase
linkea el proveedor a la cuenta existente y conserva el uid, así que el claim
sobrevive.

Para agregar otro admin: `node scripts/preparar-produccion.mjs <email>`.

**El registro de mails va a vivir en `/usuarios/{uid}`, no acá** (B-888), y cada
cuenta lo escribe sola al entrar con el mail de su propio token — es lo que le va
a permitir al panel mostrar «la cargó fulano@…» en vez de un uid. **Hoy la
colección está vacía en producción**: B-888 entregó la frontera (reglas + el
módulo que la escribe) y el panel que la llama es la tajada 2. Este documento
sigue sin listar mails ni uids: los publica el repo y esta sección es pública.

## App Check — cableado y **exigido en Firestore** desde el 2026-09-10 (B-836)

| | |
|---|---|
| Estado | 🟢 **exigido en Firestore** (`firestore.googleapis.com` en `ENFORCED` el 2026-09-10 17:42 UTC), con el panel verificado inmediatamente después: entra, lee y guarda. `identitytoolkit` (Auth) **no se exige** —está en versión preliminar y si algo sale mal el que no puede entrar al panel es el dueño— y `firebasestorage` **tampoco todavía**: su métrica marcaba 1% verificado y hay que entender ese 99% antes de tocarlo (**B-872**) |
| Proveedor | **reCAPTCHA Enterprise**, clave score-based. **No es reCAPTCHA v3 clásico**, y no son intercambiables: cada uno valida contra un servicio distinto, así que con `ReCaptchaV3Provider` el token se rechazaría. Los otros dos proveedores (App Attest, Play Integrity) son de apps nativas |
| Clave de sitio | `PUBLIC_RECAPTCHA_SITE_KEY`, versionada en `.env.production`. **Pública por diseño**, como la API key web: el navegador la necesita para pedir el desafío. Con App Check **no hay clave privada de reCAPTCHA de este lado** — el *assessment* lo hace Firebase con las credenciales del proyecto—, así que no hay secreto que se pueda filtrar por acá |
| Dónde se activa | `src/lib/appcheck.ts`, llamado desde `app()` de `src/lib/firebase-client.ts`. Ahí y no en cada consumidor: `app()` es el borde por el que pasan todos (auth, Firestore, Storage) antes de su primera petición, y es lo que garantiza el orden sin que cada módulo nuevo se acuerde |
| Para qué hace falta | los cuatro formularios públicos de [`prd/`](prd/README.md) abren la primera escritura anónima del proyecto. Un formulario público sin login **es un endpoint de escritura a Firestore**: sin App Check, un script llena la bandeja y la factura (el plan es Blaze) |
| Qué protege | Firestore (exigido en la consola) y la callable `subirFlyerDePropuesta` (exigido por función, fila siguiente). **Cloud Storage no**, y ya no está previsto: esta fila decía «Firestore y Cloud Storage», porque DEC-11 deja subir la imagen, pero desde B-896 el flyer no se sube a Storage desde el navegador —`storage.rules` tiene `create: if false` en `propuestas/`— y exigir App Check en `firebasestorage` rompería las lecturas públicas de las imágenes (B-872) |
| Cloud Functions (`cloudfunctions`) | 🟢 **exigido en `subirFlyerDePropuesta`** con `enforceAppCheck: true` (`functions/flyer-de-propuesta-trigger.js`, B-896 paso 1). **No hace falta ponerlo en `ENFORCED` en la consola**, y es el punto: la opción es **por función** y la Function rechaza sola la llamada sin token válido, así que exigir acá no toca ningún otro servicio ni ninguna lectura de imagen. Es lo que hace que el flyer quede atestado sin pagar el costo de exigir en Storage |
| Qué **no** protege | el build con el Admin SDK, ni las Functions que no son callables (los triggers de Firestore y Storage y las programadas): no reciben pedidos de un navegador, así que no hay token que mirar. **Ni `reportarVerificacionDelNavegador`**, la única HTTP, que existe justamente para cuando no hay token (D-1225) |
| Costo | Enterprise tiene **su propia cuota facturable** arriba del free tier, aparte de Firebase. Entra en el budget alert del §2.3 — y el volumen esperado de un formulario público es chico, pero el de un script que lo abusa no |
| Que el **artefacto publicado** lo lleve | `scripts/verificar-bundle.sh`, gate bloqueante de los dos workflows y paso 5 de `verificar-todo.sh` (**B-868**). Verifica sobre `dist/` que la clave de `.env.production` esté en un chunk, que viaje a `activarAppCheck` con `usarEmuladores` en falso, y que el proveedor sea el de Enterprise. Antes nada lo sostenía: `tests/appcheck.test.ts` mira el **fuente** y el gate solo buscaba el Admin SDK, así que un bundle sin clave —o con el proveedor cambiado— pasaba verde de punta a punta |
| **Dominios permitidos** | ⬜ **sin verificar.** Es la configuración de la que depende que App Check sirva para algo, y no está en el repo — ver abajo |

**Registrar la app requiere la consola**, como el proveedor de Auth: hay que
crear la clave de sitio de reCAPTCHA Enterprise, y esa clave no existe hasta que
alguien la crea. Los pasos que quedan viven en «Pendiente de acción manual del
dueño» del [`BACKLOG.md`](BACKLOG.md#pendiente-de-acción-manual-del-dueño) —
**B-836a**.

### El orden importa, y equivocarse deja el panel afuera

App Check tiene dos interruptores separados y **el segundo rompe cosas si se toca
antes de tiempo**: registrar la app (empieza a *medir* tokens) y **exigir**
(*enforce*, empieza a *rechazar* lo que no trae token). Entre los dos hay que
pasar por el cliente:

1. ~~**Consola:** crear la clave de sitio de reCAPTCHA Enterprise y registrar la
   app web~~ — **hecho el 2026-09-09**. Queda en modo «no exigido», o sea que nada
   cambia todavía.
2. ~~**Código:** inicializar App Check en el cliente **antes** de la primera
   llamada a Firestore~~ — **hecho el 2026-09-09** (`src/lib/appcheck.ts`). Falta
   **publicar**: mientras no se deployee, la consola no puede ver nada.
3. **Verificar en la consola** que las peticiones verificadas llegan. Es el único
   paso que dice si el 2 quedó bien, y el que no se puede saltear.
4. ~~**Recién ahí, exigir.**~~ — **hecho para Firestore el 2026-09-10**, y solo
   para Firestore (ver el Estado, arriba). Si se exige antes de que el cliente
   mande tokens, **el panel deja de poder escribir**: sus peticiones tampoco
   traen token, y las reglas ni se evalúan. Y a partir de acá el que tiene que
   mandar tokens es **el bundle publicado**, no el fuente — que es lo que hizo
   falta atar con un gate (B-868, fila «Que el artefacto publicado lo lleve»).

**El paso 5 que estaba escrito acá —el token de debug para los emuladores— no
existe, y es mejor así.** Los emuladores **no verifican** App Check, así que
`appcheck.ts` simplemente **no lo activa** cuando `PUBLIC_USE_EMULATORS=true`.
Con eso la suite de integración no depende de un tercero para poder correr, que
es lo que un token de debug hubiera dejado a medias.

### Lo que **no** va, aunque la consola lo muestre

Al crear la clave, Google ofrece la integración *genérica* de reCAPTCHA: cargar
`https://www.google.com/recaptcha/enterprise.js` en el `<head>` y llamar
`grecaptcha.enterprise.execute()` a mano. **Esa no es la integración de App
Check.** El SDK carga el script y ejecuta el desafío por su cuenta a partir de la
clave; las dos integraciones juntas se pelean por el mismo widget, y el síntoma
no es un error sino un comportamiento raro. Lo prohíbe `tests/appcheck.test.ts`,
que barre el markup buscando el script y el `grecaptcha` a mano.

### Los dominios permitidos, que es de lo que depende que esto sirva

**La clave de sitio es pública y viaja en el bundle**, así que lo único que impide
que alguien la use desde su propia página es la **lista de dominios permitidos**
de la clave, en la consola de reCAPTCHA Enterprise. Sin esa restricción, un script
toma la clave del `dist/`, ejecuta el desafío desde donde quiera y consigue tokens
válidos: la capa que B-836 agrega para los cuatro formularios públicos deja de
frenar «al script que no pasa por la página», que es literalmente lo único que
hace. Y consume la cuota facturable de Enterprise mientras lo hace.

Lo señaló el `auditor-privacidad` sobre B-836a, y es la clase de B-773/B-480:
**configuración y no código, así que ningún test la sostiene**, con una afirmación
de esta misma página colgada de que esté bien puesta. Verificarlo es del dueño:

```sh
gcloud recaptcha keys describe <clave> --project agenda-literaria
```

y mirar `webSettings.allowedDomains`.

> ✅ **Verificado y corregido el 2026-09-10, y estaba mal.** La lista tenía
> `agendaleh.ar` y `agendaleh.com.ar` — los dos nombres propios— y **le faltaban
> los dos de Firebase Hosting**. Eso importa porque esta misma página dice que
> `agenda-literaria.web.app` «no se apaga nunca» y sirve el mismo HTML: con el
> enforcement puesto, entrar al panel por esa URL habría dejado de poder escribir.
> Y habría fallado **mal**, porque `activarAppCheck` no propaga la excepción: el
> síntoma es «el panel no guarda», no «App Check te rechazó».
>
> Hoy la lista es `agendaleh.ar`, `agendaleh.com.ar`, `agenda-literaria.web.app` y
> `agenda-literaria.firebaseapp.com`, con `allowAllDomains: false` e
> `integrationType: SCORE`.
>
> **Los dos de Firebase van con el nombre completo del sitio y nunca `web.app`
> pelado:** gcloud permite automáticamente todos los subdominios de un dominio de
> la lista, así que `web.app` habilitaría la clave para **cualquier** sitio de
> Firebase Hosting del mundo — el agujero exacto que esta lista existe para tapar.
>
> Y se corrige con `--web`, que el mensaje de error no dice y el ejemplo de la
> ayuda sí: `gcloud recaptcha keys update <clave> --project agenda-literaria --web
> --domains=…`. **`--domains` reemplaza la lista entera**, así que van los cuatro y
> no solo los que faltan.

### Qué pasa si se cae

reCAPTCHA es un servicio de Google fuera del proyecto. Si no responde, el SDK no
consigue token y **con enforcement activo la escritura se rechaza**: el formulario
público deja de aceptar propuestas y el panel deja de guardar. No hay
degradación parcial ni cola local — el modo de falla es «no se puede escribir».
Del lado de operación, **desde el paso 3 de B-930 hay alerta**: el panel reporta
el navegador sin verificar a `reportarVerificacionDelNavegador` y el mail llega
por la política de las `alerta` (§ «El reporte al servidor», abajo). Lo que no
avisa es el formulario público: `/proponer` no reporta nada.

**Lo que el SDK dice no es lo que pasó.** Firestore no informa que le faltó el
token: acumula fallos de canal, se declara offline, y el error es el mismo
`unavailable` de un wifi caído («Failed to get document because the client is
offline»). Y no hace falta que reCAPTCHA se caiga: una extensión que bloquea
`www.google.com/recaptcha/…`, la red de quien carga o un score bajo
(`integrationType: SCORE` — una VPN o un navegador muy blindado pueden quedarse
sin token siendo una persona de verdad) producen lo mismo, **a esa persona y no a
vos**, en la misma versión del panel.

**Desde B-930 el panel lo cuenta** (`src/lib/verificacionDelNavegador.ts`):

- **Pide el token al arrancar** (`verificarNavegadorAlArrancar` en
  `firebase-client.ts`, llamado por `AdminApp`), no en el primer guardado. Si
  `getToken` rechaza, o no vuelve en `UMBRAL_VERIFICACION_MS` (diez segundos),
  el estado pasa a `sin-verificar` y aparece el cartel **«No pudimos verificar tu
  navegador»** con los tres primeros pasos del triaje de abajo. El umbral no es
  un adorno: con el script de reCAPTCHA bloqueado, `getToken` **no rechaza
  nunca** — el SDK espera a un widget que no se inicializa. Si el token llega
  tarde, el cartel se va.
- **Y sigue mirando después del primero (B-1250).** El token se renueva solo
  toda la tarde (`isTokenAutoRefreshEnabled`), y una renovación que fallaba a
  media sesión —cambió la red, una VPN, una extensión que se activó— dejaba el
  estado en `verificado`: el guardado volvía a decir «se cortó la conexión».
  Ahora `activarAppCheck` se suscribe con `onTokenChanged(appCheck, siguiente,
  error)` y cada aviso va al mismo store (`registrarEventoDeToken`): un error con
  el navegador `verificado` lo pasa a `sin-verificar` y aparece el cartel; un
  token bueno después lo vuelve a `verificado` y el cartel se va. **No parpadea
  con las renovaciones normales**: un token nuevo con el estado ya en
  `verificado` no avisa a nadie, y el SDK no manda `error` mientras quede un
  token válido —si la renovación falla con el anterior vigente, el oyente recibe
  ese token y el SDK reintenta con backoff—; el error llega recién cuando no hay
  ninguno válido, que es cuando Firestore empieza a fallar de verdad. En el
  sitio público, que también activa App Check pero nunca pide verificar, el
  store está en `no-aplica` y los avisos no lo mueven. La suscripción no pide
  nada a la red (el SDK ya tiene su oyente interno y el refresco andando), y el
  import de `firebase/app-check` sigue siendo estático y el mismo.
- **El fallo de guardado lo distingue.** `clasificarFalloGuardado` manda
  `unavailable`/`deadline-exceeded` con el navegador sin verificar al motivo
  `verificacion` en vez de `red`, y el cartel rojo dice «no es la conexión:
  esperar no lo arregla» en vez de «se cortó la conexión». La métrica
  `guardado_fallido` lleva el mismo motivo ([`09-analitica.md`](09-analitica.md)).
- **Nada de esto tira.** `activarAppCheck` sigue sin propagar la excepción y la
  verificación tampoco: un fallo de App Check no puede dejar el login en blanco.
- **Con emuladores, fuera del navegador o sin clave de sitio no se avisa.** Los
  dos primeros son caminos deliberados; `sin-clave` es una configuración
  incompleta del deploy, y el triaje de la persona no la resuelve (ya tiene su
  `console.warn`).

### El reporte al servidor — B-930 paso 3

El cartel se lo dice a la persona; **esto se lo dice al dueño**. Si el navegador
sigue `sin-verificar` veinte segundos (`GRACIA_DEL_REPORTE_MS`) con una sesión
iniciada, **con la pestaña a la vista y en línea** (B-2181: oculta o sin red, la
gracia no corre, y al volver arranca entera), `src/lib/reporteDeVerificacion.ts` manda **el motivo y nada más** a la
Function `reportarVerificacionDelNavegador`, que lo loguea con
`alerta: 'verificacion-del-navegador'`. La política de GCP de las `alerta`
([`08-operacion.md`](08-operacion.md) § «La alerta de todas las `alerta`») manda
el mail sin tocar la consola. Qué hacer cuando llega: `08-operacion.md` § «Un
navegador del panel sin verificar».

| | |
|---|---|
| Endpoint | `https://southamerica-east1-agenda-literaria.cloudfunctions.net/reportarVerificacionDelNavegador` — la URL derivable de una v2, que sale de región, proyecto y nombre (`urlDelReporte`), así que no vive en ningún `.env` |
| Cuerpo | `{"motivo": …}` con uno de cuatro: `no-se-activo`, `token-rechazado`, `sin-respuesta`, `renovacion-fallida` (`MOTIVOS_DE_VERIFICACION`). Cualquier otra clave o valor es un 400 |
| Qué se loguea | la `alerta` y el `motivo`. **Ni uid, ni mail, ni IP, ni user agent, ni `Origin`** |
| Sin App Check | a propósito: lo que reporta es que no hay token (**D-1225**). Tampoco es una callable, porque el SDK de Functions pide el token antes de mandar y con reCAPTCHA bloqueado ese pedido no vuelve |
| Frenos | solo `POST`; cuerpo de a lo sumo 200 bytes; `Origin` de los cuatro nombres del sitio (los mismos de la clave de reCAPTCHA, `ORIGENES_PERMITIDOS`); tope de 5 logs por minuto por instancia con `maxInstances: 1`; y la política manda como mucho un mail por hora (**D-1226**) |
| Cuándo reporta el panel | una vez por carga del panel (sin marca en el navegador: una recarga vuelve a reportar, y la política igual manda un mail por hora), con sesión iniciada, y solo si el estado dura la gracia: un token que llega a los doce segundos no es un mail (**D-1227**) |

**Un dominio nuevo del sitio va en `ORIGENES_PERMITIDOS`** además de en la clave
de reCAPTCHA. Sin lo primero, ese dominio reporta y la Function lo descarta con
un 403 que nadie lee.

**Lo que la plataforma loguea igual, y hay que decirlo sin suavizar.** Cloud Run
escribe su propio log de **cada** pedido (`run.googleapis.com/requests`) con la IP
y el user agent —también de los rechazados y de los que pasan el tope—, igual que
para las dos callables: eso no lo decide la Function y vive los 30 días de
retención por defecto. El `jsonPayload` del `warn` no los lleva, **pero lleva la
traza del pedido** (`logging.googleapis.com/trace`, que agrega `firebase-functions`
solo), así que desde el log de la alerta se llega en un clic al pedido con la IP y
el user agent de quien carga. Con dos personas cargando, eso la identifica. Lo
ve solo quien tiene acceso a Logging del proyecto, que es el dueño. Y el tope por
minuto frena los `warn` y el mail, **no** los pedidos: un script que le pega igual
genera ese log de plataforma.

**Triaje cuando le pasa a otra persona**, en orden de lo que más descarta por
minuto. Los tres primeros son los que el cartel le muestra, así que casi siempre
llega resuelto:

1. **Recargar.** Si vuelve a andar, fue transitorio: red o un token que no llegó
   una vez.
2. **Ventana de incógnito, sin extensiones.** Si ahí anda, es una extensión
   bloqueando reCAPTCHA. Es el caso más común.
3. **Otro navegador, o el celular con datos móviles.** Si con datos anda y con su
   wifi no, es la red —oficina, VPN, portal cautivo—.
4. **Si falla en las tres**, mirar la consola: la petición a
   `firebaseappcheck.googleapis.com/…/exchangeRecaptchaEnterpriseToken`. 403 es
   token rechazado; bloqueada o fallida es extensión o red.

Para probar el enforcement desde afuera, sin consola: una lectura anónima de
`opciones/tipo` devuelve `403 PERMISSION_DENIED` aunque la regla diga
`allow read: if true` — lo que deniega está **arriba** de las reglas.

```sh
curl -s "https://firestore.googleapis.com/v1/projects/agenda-literaria/databases/(default)/documents/opciones/tipo?key=$PUBLIC_FIREBASE_API_KEY"
```

**La salida de emergencia**: poner Cloud Firestore en `Unenforced` en la consola
destraba el panel en el acto — pero abre también las escrituras anónimas de
`/proponer` y de las guías, que es la capa que las sostiene. Es una decisión con
costo, no un botón de reinicio.

Eso **ya es el presente para Firestore**. Hasta el 2026-09-10 un fallo de
reCAPTCHA no rompía nada —`activarAppCheck` no propaga la excepción y la
autorización la seguían dando las reglas (§5.3)—; con el paso 4 hecho, una
escritura sin token se rechaza. **Y lo mismo la subida del flyer de `/proponer`**:
la callable exige el token, así que sin reCAPTCHA no entra ninguna imagen.
Para Storage sigue valiendo lo anterior, porque `firebasestorage` no se exige —
y hoy no hay ninguna escritura de cliente a Storage que no sea del panel.

Es la razón por la que App Check **no reemplaza** a las otras cuatro capas de
B-836 (validación en la regla, topes de tamaño y forma, honeypot, barrido
programado): es la que frena al script que no pasa por la página, y es la única de
las cinco que depende de un tercero.

## Hosting

| | |
|---|---|
| Site | `agenda-literaria` |
| **URL canónica** | **https://agendaleh.ar** — la decisión del dueño (**D-165**), y la única aparición del dominio en el repo: `SITIO`, en `src/lib/rutasPublicas.ts` |
| Alias | `https://agendaleh.com.ar` (sirve el mismo contenido; **falta el 301**, es acción del dueño — ver [`08-operacion.md`](08-operacion.md) § «El dominio») y `https://agenda-literaria.web.app`, el nombre de Firebase, que **no se apaga nunca** |
| Panel | https://agendaleh.ar/admin |
| Origen | `dist/` (build de Astro) |

**Los tres nombres sirven el mismo HTML**, y lo que evita que eso sea contenido
duplicado es el `canonical` **absoluto** que ese HTML lleva (B-109): apunta al
canónico incluso cuando lo sirve un alias. Un canonical relativo se resolvería
contra el host que lo sirvió y diría que la página buena es la del espejo.

**Firebase agrega la barra final con un 301**: `/cartelera` redirige a
`/cartelera/`. Por eso la canónica y el sitemap la llevan (`rutaCanonica`) —
apuntar a una redirección es un aviso en Search Console y una URL menos
rastreada. Que los `href` internos la paguen es una deuda chica: **B-293**.

Rewrite de `/admin/**` a `/admin/index.html` para el router propio de la SPA.

**Cabeceras de seguridad** en toda ruta menos `/__/` (B-2196): ver
[`07-seguridad.md`](07-seguridad.md) § «Las cabeceras de seguridad de Hosting».

**Cabeceras de cache declaradas en `firebase.json`** (D-38), no el default:

| Recurso | `Cache-Control` |
|---|---|
| `/_astro/**` (assets con hash) | `public, max-age=31536000, immutable` |
| `/version.json` | `no-store, max-age=0` |
| toda ruta sin extensión (`regex` `^[^.]*$`: `/cartelera/`, `/actividad/{slug}/`, `/admin`…), `**/*.html`, `/` | `no-cache` |
| los `*.json` de índice, `/sitemap.xml`, `/robots.txt`, `**/*.ics` | `no-cache` |

Es lo que hace que un panel abierto pueda actualizarse: con el HTML cacheado,
recargar vuelve a pedir los mismos assets viejos.

**La regla `regex` es la que hace el trabajo** (B-2188). Hosting compara el
`source` contra la **URL pedida**, no contra el archivo que sirve: `/cartelera/`
no termina en `.html`, así que `**/*.html` no la tocaba y hasta el 2026-10-19
todo menos la home salía con el `max-age=3600` por defecto —una cancelación
tardaba hasta una hora más en verse—. `scripts/verificar-produccion.mjs` la
verifica pidiendo las URLs de `MUESTRAS_DE_REGEX`. Verificarlas después de cada
deploy con los `curl` de [`08-operacion.md`](08-operacion.md).

## Cloud Functions (v2)

Todas en `southamerica-east1`, Node 22, `maxInstances: 5` (`reporteAIssue`, 3;
`verificarFrescuraDelSitio` y `reportarVerificacionDelNavegador`, 1). **Son diecinueve** (la última, `reportarVerificacionDelNavegador`, de B-930), y el reparto entre ACTIVE y «sin
desplegar» de esta línea **no está relevado**: ver el aviso de abajo.

> ⚠️ **Esta línea necesita un re-relevamiento, y lo dice en vez de reafirmar
> fechas viejas** (2026-09-15, lo cobró el `auditor-documentacion`). Decía «diez
> ACTIVE y seis escritas sin desplegar», con `rebuildPorLibrerias`,
> `rebuildPorSuscripciones` y `rebuildPorLugares` fechadas «sin desplegar
> todavía (2026-09-11)» **pese a varios pushes a `main` que tocaron
> `functions/` desde entonces** — o sea que casi con seguridad están ACTIVE y
> nadie miró. Es exactamente la cicatriz que los dos avisos siguientes
> describen, por tercera vez.
>
> No se corrige a mano: se corre
> `gcloud functions list --project agenda-literaria --regions southamerica-east1`
> y se actualiza la tabla con la fecha del relevamiento. Mientras tanto, la
> columna de estado de las filas sin fecha reciente se lee como «lo que se
> escribió el día que se agregó», no como el estado de hoy.

> Esta línea decía «son ocho, y las ocho están ACTIVE» y ya era falsa cuando el
> relevamiento de abajo encontró diez. **Es la misma cicatriz que el aviso
> siguiente describe**: el encabezado de una tabla envejece aparte de la tabla.

> **Rerelevado contra GCP el 2026-09-07**, y la tabla estaba mal otra vez:
> `gcloud functions list --project agenda-literaria --regions southamerica-east1`
> devuelve **diez** Functions, todas desplegadas — incluidas
> `limpiarVersionesHuerfanas`, que esta tabla declaraba «escrita, sin desplegar»,
> y `traerAnaliticaDelSitio`, que no estaba en la tabla. Es **la misma cicatriz
> que el aviso de abajo describe**, una vuelta más: desde D-132 el CI despliega
> Functions solo, así que una fila que dice «sin desplegar» envejece sin que nadie
> la toque.
>
> **Y esta tabla no puede tener test**: es el estado de un sistema remoto, y el CI
> no tiene —ni tiene que tener— credenciales para preguntárselo. Lo único que la
> sostiene es **la fecha del relevamiento**, que por eso va escrita arriba y en
> cada fila. Si la fecha es vieja, la tabla es una hipótesis.

> **Estado relevado contra GCP el 2026-09-03**, no deducido del árbol:
> `gcloud functions list --project agenda-literaria --format='value(name,updateTime)'`.
> Las ocho de entonces tenían `updateTime` de ese día — siete a las 16:14 (el job «Cloud
> Functions» de `push-main.yml`, que despliega sin filtro) y
> `limpiarImagenesHuerfanas` a las 16:37. Antes de este relevamiento esta tabla
> decía que `syncCalendar` y `rebuildPorOpciones` «hay que redesplegar» y que
> `limpiarImagenesHuerfanas` estaba «sin desplegar»: las tres afirmaciones eran
> de antes de **D-132** (2026-08-28), que le dio a `deploy-ci@` los roles para
> desplegar Functions desde CI. Desde entonces cada push que toca `functions/`
> las redespliega solas, y nadie volvió a mirar la tabla.


| Función | Trigger | Estado |
|---|---|---|
| `syncCalendar` | `onDocumentWritten actividades/{id}` | ACTIVE — al día. Redesplegada por CI el 2026-09-03 16:14; los cambios de B-80/B-82/B-83 están vivos. Desde **D-1277** (B-2218) relee el documento antes de escribir (`llegoTarde`) y compara contra las huellas de `actividades/{id}/sincronizacion/calendar`, que escribe con merge: dos lecturas y una escritura más por sync |
| `rebuildPorOpciones` | `onDocumentWritten opciones/{campo}` | ACTIVE — al día. Redesplegada por CI el 2026-09-03 16:14; el cambio de B-04 está vivo. **D-1273 le sube el timeout a 540 s**, desplegado por CI el 2026-09-30 21:18 UTC y verificado con `gcloud functions describe` (`timeoutSeconds: 540`) |
| `rebuildPorLibrerias` | `onDocumentWritten librerias/{id}` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «escrita, sin desplegar todavía»). Lo que sigue es de cuando se escribió: (B-901, 2026-09-11). La misma forma que `rebuildPorOpciones`, para el primer directorio de la Guía: marca `sistema/rebuild.pendiente` cuando cambia un campo que el sitio **publica** (`cambioAmeritaRebuild`, `functions/directorios.js`) y no cuando solo cambia el contacto interno o el motivo de una revisión. Sin IAM nuevo: usa `marcarRebuild`, la misma escritura que ya hacen `rebuildPorOpciones` y `dispararRebuild`. El push a `main` la despliega sola |
| `rebuildPorSuscripciones` | `onDocumentWritten suscripciones/{id}` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «escrita, sin desplegar todavía»). Lo que sigue es de cuando se escribió: (B-832, 2026-09-11). El hermano de la de arriba para el segundo directorio de la Guía. Una Function por colección porque Firestore no matchea un comodín en el segmento de colección; la **decisión** de si corresponde rebuildear sí es compartida (`cambioAmeritaRebuild`, ahora con la lista de campos publicados **por colección**). Sin IAM nuevo. El push a `main` la despliega sola |
| `rebuildPorLugares` | `onDocumentWritten lugares/{id}` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «escrita, sin desplegar todavía»). Lo que sigue es de cuando se escribió: (B-833, 2026-09-11). La tercera y última de la familia, para el directorio de lugares de la Guía. Acá el rebuild hace además algo que en los otros dos no: **es lo que vuelve efectivo apagar `direccionPublica`** — sin él, alguien baja la casilla en el panel, el sitio estático no se rehace y la dirección de una casa sigue publicada (§ 6 del PRD 4, trampa 8 con el dato más sensible del proyecto adentro). Sin IAM nuevo. El push a `main` la despliega sola |
| `rebuildPorEfemerides` | `onDocumentWritten efemerides/{id}` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «escrita, sin desplegar todavía»). Lo que sigue es de cuando se escribió: (B-959, 2026-09-25). El único trigger de `/efemerides` —no hay sync a Calendar para ellas, D-1170—: marca `sistema/rebuild.pendiente` cuando el cambio toca algo **publicado** (`efemerideAmeritaRebuild`, `functions/efemerides.js`; un borrador no cuesta un build, D-1174) y prende `publicadaAlgunaVez` la primera vez que se publica, con la misma guarda anti-loop que los directorios. Sin IAM nuevo. El push a `main` la despliega sola |
| `rebuildPorPublicidad` | `onDocumentWritten campanas/{id}` | **Escrita (B-2231, D-1279), la despliega CI con el push.** Marca el rebuild cuando una campaña activa (o que deja de serlo) cambia algo de lo que proyecta `/vidriera.json`: `slug`, `estado` o `creatividades`. Lo comercial (valor, notas, nombre) no gasta un build. El vencimiento de un banner no pasa por acá: lo decide el navegador |
| `rebuildPorBibliotecas` | `onDocumentWritten bibliotecas/{id}` | ACTIVE — **faltaba en esta tabla**, agregada el 2026-09-28 (B-960). La cuarta de la familia de los directorios de la Guía, en `functions/directorios-trigger.js` |
| `guardarVersion` | `onDocumentUpdated actividades/{id}` | ACTIVE |
| `guardarVersionAlBorrar` | `onDocumentDeleted actividades/{id}` | ACTIVE — desplegada a mano el 2026-08-25 |
| `dispararRebuild` | `onSchedule every 5 minutes` | ACTIVE — lazo del §8 verificado de punta a punta el 2026-08-25 |
| `reporteAIssue` | `onDocumentWritten reportes/{id}` | ACTIVE — 9 issues creados |
| `optimizarImagen` | `onObjectFinalized` (bucket entero) | ACTIVE — desplegada y barrida el 2026-09-03 (B-220, D-175). Ver `08-operacion.md` § «Estado: desplegada y barrida el 2026-09-03» |
| `limpiarImagenesHuerfanas` | `onSchedule every 24 hours` | ACTIVE — desplegada el 2026-09-03 16:37 (041ab45), B-221 cerrado. El IAM que pedía era el mismo de `optimizarImagen` y no hacía falta nada nuevo: `roles/storage.objectUser` ya incluye `storage.objects.delete`. Ver `08-operacion.md` § «El barrido de huérfanas» |
| `limpiarVersionesHuerfanas` | `onSchedule every 24 hours` | ACTIVE — **desplegada**, relevado el 2026-09-07 (la tabla decía «escrita, sin desplegar» y era de antes de D-132). Sin IAM nuevo: corre con `calendar-sync@` y solo necesita `datastore.user`, que ya tiene. Desde B-630 tiene **script en seco**: `scripts/limpiar-versiones-huerfanas.mjs`. Ver `08-operacion.md` § «El barrido de versiones huérfanas» |
| `borrarPropuestasVencidas` | `onSchedule every 24 hours` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «escrita, sin desplegar todavía»). Lo que sigue es de cuando se escribió: (B-838, DEC-13, 2026-09-09) — el push a `main` la despliega sola (`push-main.yml` ve el cambio en `functions/`), así que esta celda pasa a ACTIVE con la próxima corrida; hasta entonces el panel promete un borrado que no corre, y eso está dicho en `07-seguridad.md`. Borra la propuesta rechazada hace más de 30 días **y su imagen**, y desde **B-844** (2026-09-09) también la `nueva`/`en-revision` sin tocar hace más de 30 días (el mismo número que la rechazada, contado desde su última señal de vida); la `aceptada` no vence. Sin IAM nuevo: `calendar-sync@` ya tiene `datastore.user` y el `storage.objects.delete` que usa `limpiarImagenesHuerfanas`. Desde **B-864** no borra a ciegas: borra con precondición sobre la versión que leyó (`delete({ lastUpdateTime })`) más una relectura de metadata antes de tocar Storage, así que una propuesta que un admin toca mientras la corrida está en curso sobrevive entera. Tiene **script en seco**: `scripts/borrar-propuestas-vencidas.mjs`, verificado a mano contra el emulador —incluida la carrera—. Desde **B-1370** (D-890) la misma corrida hace además un segundo barrido, en su `finally`: borra el original de una propuesta `aceptada` cuando su actividad **ya tiene** una imagen propia viva (la foto se subió a mano después de aceptar), y solo ese caso. Y desde **B-871** (salida 3, D-1160/D-1161) un tercero, también en el `finally`: lista los objetos de `propuestas/`, busca los documentos que los nombran y borra el original de una `aceptada` **a los 30 días de aceptada** y el objeto que **ningún** documento nombra pasadas 72 horas; lo que ningún barrido va a borrar lo loguea todos los días con `alerta: "flyer-de-propuesta-sin-borrar"`. Mismo IAM. **Entra en vigor con el deploy de Functions.** Desde **B-2213** la misma corrida borra además los `/reportes` resueltos hace más de 180 días (`barrerReportesResueltos`), y como todo barrido diario anota su latido (B-2220). Ver `08-operacion.md` § «La retención de propuestas», § «El original que sobra cuando la foto llega después» y § «Flyers de propuestas: el barrido de B-871» |
| `borrarFichasVencidas` | `onSchedule every 24 hours` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «sin relevar contra GCP»). Lo que sigue es de cuando se escribió: (B-904/B-912/B-917, 2026-09-15) — el push a `main` la despliega sola. Borra las fichas vencidas de las **tres** guías, recorriendo `COLECCIONES_DE_DIRECTORIO` (`functions/directorios.js`), así que la cuarta guía entra sola: la `rechazado` a los 30 días del rechazo, la `pendiente` a los 30 días sin que nadie la toque, y la `publicado` no vence. **Sin IAM nuevo y sin Storage**: necesita `datastore.user` —que `calendar-sync@` ya tiene— y nada más, porque las fotos de una ficha viven en `imagenes/` y las levanta `limpiarImagenesHuerfanas` (desde **B-922**, que es el cambio que lo hizo cierto). Borra con precondición sobre la versión que leyó, como su vecina, y acá la ventana queda cubierta **entera**: sin objeto que borrar no existe el final `la-tocaron-tarde`. ⚠️ Cada corrida que borre algo dispara el trigger de rebuild de su colección, aunque la ficha nunca haya estado publicada — ver `08-operacion.md` § «`borrarFichasVencidas`». Ver también `07-seguridad.md` § «Las cinco escrituras anónimas» |
| `borrarImagenAlCerrar` | `onDocumentWritten propuestas/{id}` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «escrita, sin desplegar todavía»). Lo que sigue es de cuando se escribió: (B-830 paso 8, DEC-11, 2026-09-09; ampliada por **B-863**, 2026-09-10) — **cerrar** una propuesta borra la foto que mandó el tercero: al **rechazarla**, en el acto; al **aceptarla**, después de verificar que la copia promovida a `imagenes/` existe (en el documento de la actividad y en el bucket). Es un solo trigger y no dos porque dos `onDocumentWritten` sobre el mismo path serían dos handlers peleándose el mismo objeto (B-89). Lee `/actividades` con `fieldMask: ['imagenes']`, así que además de `storage.objects.delete` necesita el `datastore.user` que `calendar-sync@` ya tiene. La despliega CI en el push, como su vecina. **Se llamaba `borrarImagenAlRechazar`**: si llegó a desplegarse con ese nombre hay que borrar la vieja a mano — ver el aviso de `08-operacion.md` § «La imagen de una propuesta» |
| `verificarFrescuraDelSitio` | `onSchedule every 30 minutes` | ACTIVE — **desplegada**, relevado el 2026-09-28 con `relevar-infra.sh` (la tabla decía «escrita, sin desplegar todavía»). **Desde B-379 (D-1298, 2026-12-03) recalcula además el tablero «Estado del catálogo»** en `sistema/estado-del-catalogo` cuando hay una marca nueva o cambió el día (lee `/actividades` entera solo esas veces), con `timeoutSeconds: 300`. **Desde B-2244 (D-1292) revisa además las campañas activas** y marca el rebuild (`remarcarPorVidriera`, motivo `vidriera`) cuando un banner entró a la ventana de 30 días de `/vidriera.json` o venció después del último despacho. Lo que sigue es de cuando se escribió: (B-882, 2026-09-11) — el chequeo de frescura: pide `https://agendaleh.ar/events.json` **y `/pasadas.json`** (D-1276) y compara el **conjunto de slugs** que publican juntos contra el de las actividades `publicado` de Firestore. Y, desde B-886, el `generadoEn` del índice contra `despacho.cubreHasta` de `sistema/rebuild`, que es lo que ve la edición de una actividad ya listada. Si hay una diferencia más vieja que la ventana de 40 minutos, abre un issue con la etiqueta `frescura` y loguea `alerta: 'sitio-atrasado'`. Escribe `sistema/frescura`. Sin IAM nuevo: corre con `calendar-sync@`, que ya tiene `datastore.user`, y usa el `GITHUB_TOKEN` que ya existe. Lo único que hace falta del lado del dueño es **crear las dos etiquetas** del repo y que la salida a internet esté (Blaze). Desde **B-2220** también avisa `barrido-sin-correr` si un barrido diario no anotó su latido en `sistema/latidos` en 48 h (`08-operacion.md` § «Cuando suena `barrido-sin-correr`»). Ver § «El chequeo de frescura» más abajo |
| `reportarVerificacionDelNavegador` | `onRequest` (HTTP, `invoker: 'public'`) | ACTIVE — **desplegada**, relevado el 2026-09-25 con el `curl` de `08-operacion.md` § «Un navegador del panel sin verificar»: `204` con `access-control-allow-origin`, y el `WARNING` en Logging (B-930 paso 3). **La primera `onRequest` del proyecto**: el panel le manda el motivo de un navegador que no consiguió token de App Check y ella loguea `logger.warn` con `alerta: 'verificacion-del-navegador'`. Sin `enforceAppCheck` (D-1225), `maxInstances: 1`, CORS solo para los cuatro nombres del sitio. **Sin IAM nuevo**: no toca Firestore ni ninguna API; el `allUsers` como invocador lo pone el deploy, y `deploy-ci@` puede porque tiene `run.admin`. El push a `main` la despliega sola. Ver § «El reporte al servidor» arriba |
| `contarVidriera` | `onRequest` (HTTP, `invoker: 'public'`, `maxInstances: 2`, sin CORS) | **Escrita (B-2231, D-1279), la despliega CI con el push.** El contador de los banners: recibe `{t, b, s}` por `sendBeacon`, valida `Origin`, esquema, tamaño, que el banner esté vigente en ese lugar (relee las campañas activas cada 5 min) y descarta bots; acumula en memoria y vuelca a `/publicidadMetricas/{día}_{banner}` con `FieldValue.increment` cada 5 s como mucho. No guarda IP, user-agent ni página. Se llega por el rewrite `/senal` de Hosting (`firebase.json`), que entró en un segundo push, cuando la Function ya estaba desplegada: un rewrite a una Function que no existe hace fallar el deploy de Hosting |
| `subirFlyerDePropuesta` | `onCall` | ACTIVE — **faltaba en esta tabla**, agregada el 2026-09-28 (B-896). La subida anónima del flyer de una propuesta, saneado del lado del servidor; `functions/flyer-de-propuesta-trigger.js` |
| `crearOpcionDelPanel` | `onCall` | ACTIVE — **faltaba en esta tabla**, agregada el 2026-09-28 (B-893, D-810). El alta de una opción de taxonomía desde el panel del publicador; `functions/alta-de-opcion-trigger.js` |
| `traerAnaliticaDelSitio` | `onSchedule every day 07:00` | ACTIVE — **faltaba en esta tabla**, agregada el 2026-09-07. Lee GA4 y Search Console con `calendar-sync@` y escribe `sistema/analitica-sitio`. Desde B-2161 (2026-09-25) lee además seis documentos de `/opciones/*` por corrida, para contrastar el desglose de `filtro_sin_resultados`: sin IAM nuevo, porque `calendar-sync@` ya tiene `datastore.user`. `sistema/analitica-sitio` es de donde lee la pestaña «El sitio público» del panel. Los cuatro pasos de consola quedaron hechos el 2026-09-07 y se verificó forzando una corrida: el log dice `analítica del sitio actualizada` (B-790, `16-analitica-del-sitio.md` §9.4) |

`rebuildPorOpciones` lleva `timeoutSeconds: 540` (`TIMEOUT_RESYNC_S`) porque desde
B-04 no solo marca el rebuild: al renombrar una etiqueta reescribe los eventos de
todas las actividades publicadas, que son N round trips a Calendar. Desde D-1273
corta por **tiempo** (`PRESUPUESTO_RESYNC_MS`, 90 s antes del timeout) y no por
un tope de 150 eventos. Hasta el 2026-09-30 el timeout era de 300 s. **Las demás las declara explícitas en su propio trigger**
(`functions/opciones-trigger.js`), igual que el resto de las Functions desde
B-77: ya nada hereda del `setGlobalOptions` de `index.js`, porque los imports de
ESM se evalúan antes del cuerpo del importador y ninguna Function definida en
otro módulo lo alcanza (D-35). Hasta B-77 esta Function vivía en `index.js` y sí
lo heredaba; el `__endpoint` desplegado quedó idéntico.

`guardarVersionAlBorrar` vive en el mismo archivo que `guardarVersion` y comparte
sus opciones, así que no necesita IAM nuevo: es una Function más en el mismo
deploy.

`guardarVersion` (§12, D-41) declara `region`, `maxInstances` y `serviceAccount`
**en su propio trigger** y no los hereda del `setGlobalOptions` de `index.js`:
vive en `functions/historial-trigger.js`, y los imports de ESM se evalúan antes
del cuerpo del importador, así que cuando se define, `setGlobalOptions` todavía
no corrió. Heredarlas la dejaría en `us-central1` con la SA por defecto.

Reusa `calendar-sync@` a propósito: es la única SA del proyecto que ya tiene los
roles que un trigger de Firestore v2 necesita y hay que otorgar a mano (ver
abajo). Una SA propia sin permiso de Calendar sería más prolijo —no necesita
tocar Calendar— pero es trabajo de IAM antes de poder desplegar.

**Relevado contra el proyecto el 2026-08-25** (`gcloud functions list`,
`gcloud secrets list`), porque los párrafos de abajo decían lo contrario y llevaban
días desactualizados. Lo que estaba mal, y en los dos casos hacia el mismo lado —la
doc creía que faltaba trabajo que ya estaba hecho:

- `guardarVersion`, `dispararRebuild` y `reporteAIssue` figuraban como "escritas,
  sin desplegar" y están **ACTIVE**. `reporteAIssue` lleva **nueve issues creados**
  desde el panel, que es la prueba más dura posible.
- El secreto `GITHUB_TOKEN` figuraba como "falta crearlo" y **existe desde el
  2026-08-21**, o sea desde antes de que se escribiera que faltaba.
- `guardarVersionAlBorrar` era la única de la tabla que la doc tenía bien… y se
  desplegó a mano ese mismo día, después de este relevo. **Las seis Functions del
  proyecto están ACTIVE**, por primera vez. *(Seis eran las de ese día; hoy son
  ocho — ver la tabla y el relevo del 2026-09-03 más arriba. Este bloque queda
  fechado a propósito: es el registro de ese relevamiento, no el estado de hoy.)*

Consecuencia para B-20: **los cinco pasos están hechos** desde el 2026-08-25. Un
push a `main` publica el sitio y el panel solo. Lo que sigue sin funcionar es el
rebuild por editar una actividad, que estaba cortado por **B-188** y quedó
arreglado y verificado el mismo día.

Y una que apareció al relevarlo: `dispararRebuild` estaba **corriendo cada 5
minutos** mandando su `repository_dispatch` a un `deploy.yml` que **no arrancaba**
(B-188) — el lazo del §8 prendido de punta a punta menos en el último eslabón, y en
silencio, porque la Function no tiene forma de enterarse. **Arreglado y verificado el
2026-08-25**: mandando a mano el mismo `event_type: 'rebuild'` que manda la Function,
«Build y deploy del sitio» arrancó, imprimió el motivo del `client_payload` y publicó
`1.1.0+ad973b8`.

`reporteAIssue` está desplegada y funcionando: el PAT existe en Secret Manager y
los reportes del panel llegan como issues con la etiqueta `reporte-panel`. Las opciones (región, service account, `secrets`) van
**explícitas en su propia definición** y no en el `setGlobalOptions()` de
`index.js` — en ESM el import corre antes y las opciones globales llegarían tarde
(D-35).

### El chequeo de frescura — B-882

`verificarFrescuraDelSitio` (`functions/frescura-trigger.js`, lógica pura en
`functions/frescura.js`) es la pieza que contesta, cada media hora, **la pregunta
del producto**: ¿lo que está publicado aparece en el sitio?

El 2026-09-11 el dueño cargó ocho actividades, las publicó y ninguna apareció: el
rebuild venía fallando desde el día anterior —ocho corridas rojas seguidas, todas
en el paso `Tests`, que corre **antes** del build— y el único que se enteró fue
él, mirando el sitio. Ninguna alarma existente podía verlo: los ocho
`repository_dispatch` salieron bien, así que `alerta: 'rebuild-agotado'` (B-21)
nunca se disparó y `sistema/rebuild.pendiente` decía que estaba todo al día
(B-884).

**Mide el efecto y no el mecanismo**, que es lo que lo diferencia de las otras
medidas: con una sola medición quedan cubiertos el workflow roto, la marca de
rebuild perdida, un deploy que sube sin el índice, el CDN sirviendo una copia
vieja y las causas que todavía no conocemos. Es complementario de **B-883** (que
abre un issue cuando el workflow falla): aquél vigila un eslabón y sabe por qué
falló; éste vigila la promesa entera y no sabe por qué.

| | |
|---|---|
| **Qué compara** | el **conjunto de slugs** de las actividades `publicado` en Firestore contra el de la **unión de `events.json` y `pasadas.json`** (D-1276), en las dos direcciones. Si falta una mitad es lectura fallida (`sin-lectura`), no atraso. **No el conteo**: dos diferencias que se cancelan dan el mismo número. Y, desde **B-886**, el `generadoEn` del índice contra `despacho.cubreHasta` de `sistema/rebuild` — ver abajo |
| **Contra qué URL** | `https://agendaleh.ar/events.json` y `/pasadas.json`, **las mismas que pide el público y sin parámetro que esquive la cache**: si el CDN devuelve una copia vieja, eso *es* la divergencia |
| **Ventana** | 40 minutos = 5 (debounce del §8) + 15 (`timeout-minutes` del workflow) + 15 (otro build: el dispatch que llega con uno en curso espera a que termine, `cancel-in-progress: false` desde B-2211) + 5 (propagación de Hosting). Cada sumando está anclado a un número que vive en otro archivo, y `tests/frescura.test.ts` se pone rojo si alguno deja de coincidir |
| **Cómo avisa** | issue en el repo con la etiqueta `frescura` + `logger.error` con `alerta: 'sitio-atrasado'`. Uno por divergencia distinta, con reaviso a las 24 h. **No cierra issues** |
| **Qué sale al issue** | solo **slugs** (por lista blanca de forma) y **conteos**. La antigüedad va en **tramos gruesos** y no en minutos: el issue lleva su `created_at` público, así que el minuto exacto reconstruiría el `updatedAt` de un documento (§5, D-138). El detalle de un error de lectura tampoco sale: el aviso lleva un motivo de vocabulario cerrado y el texto crudo se queda en el log |
| **Si no puede leer el índice** | no grita: `estado: 'sin-lectura'` y contador. Recién con **4 fallas seguidas** (2 h) abre un issue, y de otra cosa (`alerta: 'sitio-sin-indice'`) |
| **Qué escribe** | `sistema/frescura` — un solo documento que dice, ahora mismo, si el sitio está al día y desde cuándo no |
| **Costo** | una lectura de Firestore por actividad publicada, 48 veces por día (~4.800 con 100 actividades), dentro de la cuota gratuita |

**La edición de una actividad ya listada — B-886.** El conjunto de slugs no la
ve: el slug es inmutable después de publicar (trampa 10), así que cambiar el
título deja los dos conjuntos idénticos. Compararla por contenido pediría
rederivar `toPublic` dentro de una Cloud Function, que es la duplicación de
derivaciones que `05-patrones.md` prohíbe, y eso **sigue sin hacerse**. Lo que se
compara son **dos marcas del pipeline** (`compararMarcas` en
`functions/frescura.js`):

| | |
|---|---|
| **La comparación** | `generadoEn` del `events.json` vivo (el de `pasadas.json` no se mira) contra `despacho.cubreHasta` de `sistema/rebuild` (B-884). `generadoEn` lo estampa el build **al arrancar**, antes de leer Firestore, así que `generadoEn >= cubreHasta` alcanza para afirmar que el build contiene el último cambio despachado. Si no, hay un cambio —una edición, una etiqueta de `/opciones/*`, cualquiera que no mueva la lista de slugs— que el sitio no tiene |
| **Desde cuándo corre el reloj** | desde `disparado`, **no** desde la marca. Un dispatch que salió tarde (GitHub caído, el backoff de B-21) llegaría al build con la ventana ya gastada y avisaría durante su camino normal; lo de antes del dispatch ya tiene su alarma (`rebuild-agotado`). Y una edición que llega con un build en curso despacha de nuevo —el nuevo espera, B-2211— y el reloj vuelve a cero |
| **Ventana** | la misma de 40 minutos. Desde el dispatch sobra: incluye el debounce, que a esa altura ya pasó |
| **Dos relojes** | `generadoEn` es del runner y `cubreHasta` de Firestore: un minuto de margen (`MARGEN_DE_RELOJ_MS`). Solo puede dejar escapar un caso de un minuto que no existe —entre la marca y el build que la cubre están siempre el tick, la cola del runner y el paso `Tests`—; nunca avisar de más |
| **Sin ancla** | sin `despacho` (un `sistema/rebuild` anterior a B-884) o sin `generadoEn` legible (un build de dev lo deja vacío) el estado es `sin-ancla`: **«no sé», no «al día»**. No avisa |
| **Qué avisa** | entra al mismo veredicto y al mismo issue, con la firma `~indice` —sin marca de tiempo: si la llevara, cada edición hecha con el build roto abriría otro issue y pediría otro build—. **No nombra la actividad**, porque no sabe cuál es, y no publica ninguna de las dos marcas: `cubreHasta` es un `updatedAt` con otro nombre (D-138) |
| **Qué escribe** | `sistema/frescura.marcas` = `{ estado, edadMs, cubreHastaMs, disparadoMs }`. De `sistema/rebuild` lee solo `despacho` y `disparado` (`fieldMask`), y lo lee **después** del índice, como el resto de Firestore |

`sistema/frescura` lo pueden leer los admins (`match /sistema/{doc}` con
`read: if esAdmin()`), así que el panel podría mostrarlo sin reglas nuevas. Todavía
no lo muestra.

> **`vistas` se guarda como lista y no como mapa**, y eso no es estilo: el
> documento se escribe con `set(..., { merge: true })`, y el merge de Firestore es
> **profundo sobre los mapas** —una clave que deja de venir no se borra—. Como
> mapa, el registro acumulaba para siempre el slug de todo lo que alguna vez
> divergió, hasta el tope de 1 MB del documento; pasado eso la transacción empieza
> a fallar y **la alarma se muere en silencio**, que es el modo de falla que este
> chequeo existe para cerrar. Lo encontró el `auditor-privacidad`.

### Variables de entorno y secretos


En `functions/.env`, versionado (nada de esto es secreto):

| Variable | Valor |
|---|---|
| `GOOGLE_CALENDAR_ID` | el id del calendario público |
| `GITHUB_REPO` | `benoffi7/agenda-literaria` |
| `GA4_PROPERTY_ID` | el id **numérico** de la propiedad de GA4 (no el `G-…`) — B-374 |
| `SEARCH_CONSOLE_SITE` | `sc-domain:agendaleh.ar` — B-373 |
| `SITIO_PUBLICO` | `https://agendaleh.ar` — el origen que `verificarFrescuraDelSitio` consulta (B-882) |

Las tres últimas filas **faltaban o son nuevas**: `GA4_PROPERTY_ID` y
`SEARCH_CONSOLE_SITE` existen desde el 2026-09-07 y esta tabla no las tenía.

`SITIO_PUBLICO` es el dominio otra vez, y eso es a propósito: `functions/` es
otro paquete y **no puede importar `src/lib/rutasPublicas.ts`**, que es donde
D-165 puso la única aparición del dominio del lado del sitio. Es la misma razón
por la que `SEARCH_CONSOLE_SITE` ya lo tenía escrito. Si el dominio cambia,
cambian los dos.

### Secretos (Secret Manager)

| Secreto | Lo usa | Estado |
|---|---|---|
| `GITHUB_TOKEN` | `reporteAIssue` (issues de reportes), `dispararRebuild` (§8) y `verificarFrescuraDelSitio` (los avisos de frescura, B-882) | **existe** desde el 2026-08-21 |

El PAT nunca va a `functions/.env` ni al repo (§5.4). El valor se resuelve en
runtime con `defineSecret(...).value()`, así que tampoco queda en el artefacto
del deploy. Los comandos para crearlo y dar el permiso están en
[`08-operacion.md`](08-operacion.md).

`defineSecret` es lo que monta el secreto en el runtime de la Function: leerlo
de `process.env` sin declararlo daba `undefined` en producción. La service
account de la Function necesita `roles/secretmanager.secretAccessor` sobre ese
secreto, y la API `secretmanager.googleapis.com` habilitada.

### Secrets de GitHub Actions

| Secret | Para qué | Estado |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | JSON de la key con que el workflow lee Firestore en build time (§2.4) y despliega Hosting | **existe** desde el 2026-08-25 |

Es la única key de service account del proyecto, y existe porque un runner de
GitHub no tiene ADC. Nunca va al repo (§5.4): vive en los secrets de GitHub y
solo se materializa en la memoria del runner.

**Fue el único bloqueante para que un push publique algo**, y ya está resuelto. El
primer push del repo pasó el gate entero y murió con `Error: Input required and not
supplied: firebaseServiceAccount`; con el secret cargado, la corrida del 2026-08-25
18:04 publicó `1.1.0+675d9e5` desde CI. El deploy a mano
(§"Deploy a mano" de [`08-operacion.md`](08-operacion.md)) queda como salida de
emergencia, no como el camino normal.


## Service accounts

| Email | Para qué |
|---|---|
| `calendar-sync@…` | **identidad de las Functions.** Es la cuenta con la que se comparte el calendario. La usan también `guardarVersion` y `guardarVersionAlBorrar`, que no tocan Calendar. |
| `deploy-ci@…` | Identidad del workflow de Actions: leer Firestore en build time, desplegar Hosting y las reglas. Creada el 2026-08-25; **la única key del proyecto** es la suya, y vive solo en los secrets de GitHub. |

| `firebase-adminsdk-fbsvc@…` | default del Admin SDK, sin uso propio |
| `1038157194972-compute@…` | default de Compute, sin uso propio |
| `agenda-literaria@appspot…` | default de App Engine, sin uso propio |

### Roles de `calendar-sync@`

```
roles/datastore.user           escribir el calendarEventId de vuelta y las versiones (§12)
roles/logging.logWriter        logs
roles/eventarc.eventReceiver   recibir el trigger de Firestore
roles/run.invoker              ser invocada como servicio de Cloud Run
roles/artifactregistry.reader  leer su propia imagen al arrancar
```

**Falta uno más desde B-2052, y lo necesita `syncCalendar`:**
`roles/firebaseauth.viewer`, para leer el custom claim de quien escribió una fila
con sede y sin ciudad (`getAuth().getUser(uid)`, `functions/claims-de-cuenta.js`).
Es de solo lectura sobre las cuentas; lo otorga el dueño (D-119):

```bash
gcloud projects add-iam-policy-binding agenda-literaria \
  --member="serviceAccount:calendar-sync@agenda-literaria.iam.gserviceaccount.com" \
  --role="roles/firebaseauth.viewer" --condition=None
```

`--condition=None` hace falta porque la política del proyecto ya tiene bindings con
condición, y sin él gcloud se niega en modo no interactivo.

✅ **Otorgado el 2026-09-25** por el dueño: `calendar-sync@` figura con
`roles/firebaseauth.viewer` en la política del proyecto.

Sin él el aviso no se apaga: suena `sede-sin-ciudad` con el código del error cada
vez que aparece una fila así (docs/08-operacion.md § «Cuando suena
`sede-sin-ciudad`»).

**Falta uno, y lo necesita `optimizarImagen`** (B-220, D-175): ningún rol de
Storage está en esa lista, así que hoy la Function no podría ni bajar la imagen
que la disparó. Hace falta `roles/storage.objectUser` **sobre el bucket** (no
sobre el proyecto; `objectAdmin` agregaría el IAM por objeto, que es un canal que
`storage.rules` no audita y que la Function no usa), más un binding de `roles/pubsub.publisher` para el service
agent de Cloud Storage —que es de Google y no nuestro, y es el requisito que
sorprende: los triggers de Storage v2 llegan por Eventarc y Eventarc los recibe
de una notificación de Pub/Sub—. Los comandos exactos están en
`08-operacion.md`; **los otorga el dueño**, porque `deploy-ci@` no tiene
`setIamPolicy` y darle eso sería casi ejecución arbitraria (D-119).

**Los últimos tres hay que otorgarlos a mano.** La service account por defecto
de Compute los trae de fábrica; una propia no. Es la causa de que el primer
deploy de Functions falle con `eventarc.events.receiveEvent denied`.

Cuando se despliegue `reporteAIssue` hay que sumarle
`roles/secretmanager.secretAccessor` sobre el secreto `GITHUB_TOKEN`: la Function
corre con esta misma identidad (se reusa a propósito — una service account nueva
necesitaría otra vez los tres roles que la default de Compute trae de fábrica,
que es lo que ya hizo fallar dos deploys — D-06, D-35).

Al desplegar `dispararRebuild` hay que sumarle
`roles/secretmanager.secretAccessor` **sobre el secreto `GITHUB_TOKEN`**, no
sobre el proyecto entero: es el único secreto que la Function necesita leer.

### Roles de `deploy-ci@`

```
roles/datastore.viewer                     leer Firestore en build time (§2.4); lee TODO,
                                           /propuestas y el contacto de las fichas incluidos,
                                           y desde el roadmap 2.1 lo usa el resumen diario
                                           (resumen-diario.yml) para los títulos de la bandeja
roles/firebasehosting.admin                desplegar el sitio y el panel
roles/serviceusage.serviceUsageConsumer    el chequeo de "¿está la API habilitada?"
roles/firebaserules.admin                  desplegar firestore.rules y storage.rules
roles/datastore.indexAdmin                 desplegar firestore.indexes.json
roles/firebase.developAdmin                leer la config del proyecto (buckets, apps), y
                                           desde D-210 listar `miniaturas/` en Storage
                                           desde el build (`adminBucket()`): este rol ya
                                           incluía storage.objects.list y .get, así que
                                           no se otorgó nada nuevo para esa lectura
roles/secretmanager.viewer                 resolver los secrets que las Functions declaran
roles/cloudfunctions.developer             desplegar las Functions
roles/run.admin                            el servicio de Cloud Run que hay abajo de cada v2
roles/cloudbuild.builds.editor             el build que empaqueta el código de la Function
roles/artifactregistry.writer              guardar la imagen que ese build produce
roles/cloudscheduler.admin                 el job de onSchedule del rebuild (§8)
roles/iam.serviceAccountUser               actuar como las tres cuentas de runtime
```

Ese último es sobre **cuentas**, no sobre el proyecto: `calendar-sync@`,
`agenda-literaria@appspot` y `1038157194972-compute@developer`. Es lo que habilita
desplegar código que después corre con la identidad de esas cuentas.

**Esta lista era de tres roles hasta el 2026-08-28, y crecer así fue una decisión,
no un descuido.** Está en **D-132**, que revierte a D-119. El resumen: con tres
roles, dos de los seis jobs de `push-main.yml` no podían terminar bien nunca, y uno
de ellos bloqueaba la publicación del panel (era B-194). Se eligió pagar el radio de
la key a cambio de que el deploy sea una cosa sola y reproducible.

**Lo que la key puede hacer hoy si se filtra.** Conviene tenerlo escrito sin
suavizar, porque es lo que cambió:

| Puede | Cómo |
|---|---|
| Hacer legible todo Firestore | `firebaserules.admin` reescribe `firestore.rules` |
| Hacer legible todo Storage | el mismo rol cubre `storage.rules` |
| **Leer, reemplazar o borrar cualquier objeto del bucket**, sin tocar las reglas | `firebase.developAdmin` incluye `storage.objects.*` — no solo `list`/`get`, también `create`, `delete` y `update` |
| Desplegar código arbitrario | `cloudfunctions.developer` + `run.admin` + `iam.serviceAccountUser` |
| Correr ese código como `calendar-sync@` | `iam.serviceAccountUser` sobre esa cuenta |
| Reemplazar el sitio publicado | `firebasehosting.admin` |

La fila de Storage **se agregó con D-210**, y conviene decir por qué no estaba:
hasta entonces nadie había mirado qué trae `firebase.developAdmin` más allá de
«leer la config del proyecto», y la tabla describía un camino **indirecto**
—reescribir `storage.rules`— para algo que la key puede hacer **directo**. Es la
forma exacta del drift que D-132 vino a frenar: nombrar una capacidad a medias.
La lista de permisos se verifica con
`gcloud iam roles describe roles/firebase.developAdmin | grep '^- storage.objects'`.

No puede, todavía: **leer** el contenido de los secrets (`secretmanager.viewer` ve
los metadatos, no las versiones), **escribir** datos en Firestore directamente
(`datastore.viewer` es de lectura; para escribir tendría que reescribir las reglas
primero, que es la primera fila) ni tocar IAM.

**Nada en CI protege contra esto.** Los tests de reglas corren antes del deploy en
el workflow, pero quien tiene la key no pasa por el workflow. La única contención
real es que la key exista en un solo lugar —un secret de Actions del repo— y el
runbook de rotación de [`08-operacion.md`](08-operacion.md). Si se filtra, el orden
es: rotar la key, **redesplegar `firestore.rules` y `storage.rules` desde el repo**,
y recién después mirar qué se tocó.

Verificar la lista contra la realidad, que es de dónde salió esta tabla:

```bash
gcloud projects get-iam-policy agenda-literaria --flatten="bindings[].members" \
  --filter="bindings.members:deploy-ci@agenda-literaria.iam.gserviceaccount.com" \
  --format="value(bindings.role)"
```

**La lista de acá y la de [`07-seguridad.md`](07-seguridad.md) § "La key" tienen que
decir lo mismo**, y lo ata `tests/roles-deploy-ci.test.ts`. Ese test además exige
que, mientras haya un rol de escritura en la lista, el documento de seguridad **no**
afirme que el daño se limita a leer: es la afirmación que estuvo mintiendo una hora
el 2026-08-25, y el test existe para que no vuelva a poder.


## Google Calendar

| | |
|---|---|
| Calendar ID | `68e6037bad1570002e484be4a5a21b6dd052afadef1af6c4cb99946b0d2aaea3@group.calendar.google.com` |
| Compartido con | `calendar-sync@agenda-literaria.iam.gserviceaccount.com` |
| Permiso | Realizar cambios en los eventos |

La URL privada del ICS (`.../private-.../basic.ics`) **es un secreto**: quien la
tenga lee el calendario entero. No está en el repo y no debe estarlo. Sirve para
verificar el contenido real del calendario desde la línea de comandos.

La API key del proyecto **no** sirve para leer Calendar: las browser keys de
Firebase tienen ese método bloqueado.

## Mailchimp — la lista del correo (B-847)

**Es el único servicio de tercero con una cuenta propia además de Google y
GitHub, y el único que recibe un dato de una persona.** No tiene credencial en
este repo y no la va a tener: el alta es un `<form method="post">` que el
navegador de quien se anota postea **directo** a Mailchimp, así que no hay API
key, no hay Secret Manager y no hay Function. Lo único que vive de este lado son
cuatro valores públicos que viajan escritos en el HTML del formulario.

| | |
|---|---|
| Cuenta | la del proyecto, con `agendaleh@gmail.com` como remitente |
| Qué recibe | la dirección de mail de quien se anota, y nada más |
| Dónde se escribe acá | `LISTA_DE_CORREO` en `src/lib/enlaces.ts` — los cuatro valores del formulario embebido (`cuenta`, `centro`, `u`, `id`) |
| Plan | el gratis, mientras la lista sea chica. Está dicho en `/apoyar`, que enumera lo que cuesta |
| Estado al 2026-09-23 | **la lista existe y el alta está publicada** (B-1231): la audience es `agendaleh` en el centro `us14`, `LISTA_DE_CORREO` tiene los cuatro valores y la sección de `/suscribirse` se dibuja. Verificado sobre el `dist/`: el `action` apunta a nuestra cuenta y el campo trampa que deriva el código coincide **carácter por carácter** con el que publica Mailchimp —que es lo que confirma que los dos ids están bien copiados: con uno mal, Mailchimp descartaría el alta en silencio— |

**Lo que hubo que hacer en la consola de Mailchimp, en este orden** — es trabajo
de consola y no de código, y queda escrito porque es lo que hay que rehacer el
día que la cuenta cambie (los pasos 2 y 3 **no** los sostiene ningún test):

1. Crear la cuenta y la **audience** (la lista).
2. **Prender el doble opt-in** en los ajustes de la audience. Es lo que la
   página promete —«hasta que no lo confirmes no quedás anotado»— y **ningún
   test de este repo lo puede verificar**: es la misma clase que los ajustes de
   GA4 que B-480 apagó a mano. Si alguien lo apaga, la página miente en
   silencio.
3. Poner `agendaleh@gmail.com` como remitente (*from*) de la audience, que es la
   casilla que el sitio ya usa y la que la página dice que manda.
4. Verificar el dominio del remitente si Mailchimp lo pide, para que el correo
   no caiga en spam.
5. Abrir «Signup forms → Embedded form», copiar del `action` y del marcado los
   cuatro valores (`<cuenta>.<centro>.list-manage.com`, `u`, `id`) y ponerlos en
   `LISTA_DE_CORREO`. **Del embebido no se copia nada más**: su `<script>` de
   `chimpstatic.com` es justo lo que este diseño evita (D-254).
6. Rebuild del sitio. Recién ahí aparece la sección.

## APIs habilitadas relevantes

```
firestore, identitytoolkit, securetoken      panel y auth
firebasehosting, firebaserules               sitio y reglas
cloudfunctions, run, eventarc, pubsub        Functions v2
cloudbuild, artifactregistry                 build de las Functions
cloudscheduler                               para dispararRebuild (paso 5)
calendar-json                                sync a Calendar
secretmanager                                el PAT de GitHub — habilitada (2026-08-21)
cloudbilling, billingbudgets                 budget alert
firebaseappcheck                             App Check — registrada 2026-09-09; Firestore EXIGIDO 2026-09-10
recaptchaenterprise                          el proveedor de App Check (B-836)
```

`secretmanager.googleapis.com` está habilitada desde el 2026-08-21, junto con la
creación del secreto `GITHUB_TOKEN`. Se sabe sin mirar la consola: `reporteAIssue`
lleva nueve issues creados, y sin la API y el secreto no podría crear ninguno.

Hay muchas más habilitadas por defecto (BigQuery, Dataplex, etc.) que el
proyecto no usa. No molestan y desactivarlas no aporta.

## Dependencias del entorno local

| | |
|---|---|
| Node | **22.12+** — lo exige Astro 7 (`engines`), no cualquier 22 |
| **JDK 21+** | los emuladores lo exigen |
| `firebase-tools` | **lo trae `npm ci`** (devDependency) — ya no hay que instalarlo a mano |
| `gcloud` | autenticado, con ADC |

**El piso de Node se apretó con B-214, y decir «22» ya no alcanza.** Astro 7
declara `engines.node: >=22.12.0` —igual que Astro 6, así que el piso subió en
el primer salto y no en el segundo—, o sea que una máquina en 22.0–22.11 deja de
poder buildear. Los cuatro workflows no hubo que tocarlos: `node-version: '22'`
en `setup-node` resuelve a la **última** 22.x, muy por encima del piso.

**Ojo con Java.** En la máquina de desarrollo el JDK por defecto es el 17 que
trae Android Studio, y los emuladores fallan con
`no longer supports Java version before 21`. El script `npm run emu` apunta a
`openjdk@21` de Homebrew sin tocar el `JAVA_HOME` global, para no romper
Android Studio.

**Ojo con el puerto 5000.** En macOS lo escucha `ControlCenter` —el receptor de
AirPlay—, y `npm run emu` levanta **todos** los emuladores de `firebase.json`:
si uno no consigue su puerto, se cae la tanda entera y con ella todos los tests
de integración, aunque el que falló sea Hosting, que ningún test usa. Por eso el
emulador de Hosting escucha en el **5002** (B-1200), y
`tests/puertos-del-emulador.test.ts` frena que un emulador vuelva al 5000 o al
7000, los dos de AirPlay. Si el síntoma vuelve con otro puerto,
`lsof -nP -iTCP:<puerto> -sTCP:LISTEN` dice quién lo tiene.

Los scripts contra producción usan las **Application Default Credentials** de
gcloud, así que no hay ninguna service account key en disco.

**`firebase-tools` pasó a ser una `devDependency`** y no un requisito del entorno
(B-187). Era global, y `npx firebase` en esta máquina resolvía ese global: los
workflows usan el mismo comando y en un runner sin instalación global cortaban con
`npm error could not determine executable to run`. Un requisito del entorno que
solo existe en una máquina es un requisito que CI descubre por su cuenta. Ahora el
gate de pre-push y los workflows corren el **mismo** binario, que es lo que hace
que "verde local" signifique algo.

## Re-relevar el inventario

**Un comando** (B-123):

```bash
./scripts/relevar-infra.sh
```

Consulta el proyecto y **compara contra lo que este documento afirma**, en lugar de
imprimir una lista para leer a ojo. Sale con 1 y nombra cada divergencia; con
`--crudo` imprime solo el estado. Compara tres cosas —el estado de las Functions, los
roles de `deploy-ci@` y la existencia de los secretos— porque son las tres que
mintieron el 2026-08-25. Desde el 2026-09-28 compara también el respaldo de la base
y su protección contra borrado (roadmap 5.1). El resto se sigue mirando con los comandos de abajo:
automatizar la comparación de todo pedía parsear prosa, y un comparador que se
equivoca leyendo la doc es peor que ninguno.

La decisión vive en `scripts/comparar-infra.sh`, separada de la consulta, y tiene
catorce tests (`tests/comparar-infra.test.ts`): consultar `gcloud` necesita credenciales
que un agente no debe tener (§5.4), comparar dos listas de texto no. Es el mismo corte
que `que-deployar.sh`.

Para los secrets de GitHub hace falta la cuenta con permiso sobre el repo:

```bash
export GH_TOKEN=$(gh auth token --user benoffi7)
```

Sin eso, el script avisa y deja esa comparación **sin verificar** en lugar de
reportarla como faltante: "no pude ver" y "no existe" no son lo mismo, y la primera
vez que un chequeo grita en falso se lo empieza a ignorar.

### Los comandos, uno por uno

```bash
gcloud services list --enabled --project agenda-literaria
gcloud iam service-accounts list --project agenda-literaria
gcloud functions list --project agenda-literaria
gcloud firestore databases list --project agenda-literaria
firebase hosting:sites:list --project agenda-literaria

# Roles de una service account
gcloud projects get-iam-policy agenda-literaria \
  --flatten="bindings[].members" \
  --filter="bindings.members:calendar-sync@agenda-literaria.iam.gserviceaccount.com" \
  --format="value(bindings.role)"
```

Las APIs de Identity Toolkit y Cloud Billing necesitan el header
`x-goog-user-project: agenda-literaria` cuando se las llama con ADC de usuario,
si no devuelven 403 por falta de quota project.
