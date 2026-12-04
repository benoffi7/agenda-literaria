# PRD 7 · «Mi perfil» — la home de cada lector, `/mi-perfil`

**Estado:** escrito el 2026-12-04, sin construir. Backlog: **B-2249** (P2).
**Decisión que lo habilita:** **D-1299** (2026-12-03), que **reemplaza a D-630**.
**Depende de:** App Check exigido en Firestore (B-836, ya está) y de cuatro
acciones del dueño en la consola (§14).

> **Este PRD revierte una promesa pública.** Desde el 2026-09-09 el sitio dice
> «no hace falta ninguna cuenta, no lo vemos nosotros» (D-630) y B-102 sostenía
> que «el sistema no guarda ni un dato personal de un tercero». Con el perfil,
> **el sitio pasa a guardar datos de sus lectores en el servidor**. No es un
> detalle de implementación: es lo primero que hay que cambiar, y va en la
> tajada 1 junto con el código, no después (§4).

---

## 1 · Qué es

Una página propia de cada persona, **`/mi-perfil`**, que es *su* home del sitio.
**La home pública no cambia**: sigue siendo la misma para todos, estática e
indexada.

Las decisiones del dueño (2026-12-03), que este PRD diseña y no discute:

| # | Decisión |
|---|---|
| 1 | El perfil es **la home del usuario**, una página propia. No toca la home pública |
| 2 | Adentro van: **favoritos también de Espacios** (librerías, bibliotecas, lugares, emprendimientos, suscripciones, ferias), **«Mi barrio y lo que me gusta»**, **«Novedades desde tu última visita»** y **«Mi agenda»** con lo marcado «voy», exportable a Google Calendar / `.ics` |
| 3 | **Cuenta sin pedir nada por defecto** (login anónimo de Firebase) y **pasar al teléfono con un QR o un código**. Además, **login con Google y con mail y contraseña**, vinculando la cuenta anónima sin perder lo guardado. El mail y contraseña se hace aunque la recomendación fue no hacerlo |
| 4 | **Revierte D-630**, y hay que decirlo y cambiar cada promesa pública que lo afirmaba |

Tres puertas, ninguna nueva en la barra de pestañas:

| Puerta | Dónde |
|---|---|
| El perfil | `/mi-perfil` — `noindex`, fuera del sitemap, island `client:only` |
| La entrada | un control aparte a la derecha de la barra, **«Mi perfil · 3»**, también en mobile. No es la décima pestaña: es de la persona, no una sección |
| La política | `/privacidad` — página nueva, indexada, la primera del sitio (§4) |

`/mis-favoritos` deja de existir como página y **redirige a
`/mi-perfil#favoritos`** (301 en Hosting; la URL nunca se indexó).

## 2 · El problema, como pasa hoy

Desde B-848 se puede guardar una actividad y una búsqueda, y todo vive en el
`localStorage` de ese navegador. Eso tiene cuatro techos, y los cuatro los dice
la propia pantalla de `/mis-favoritos`:

1. **No viaja.** Lo que se guarda en la computadora no está en el teléfono, que
   es donde la persona está parada el día del encuentro.
2. **Se pierde.** Borrar los datos del sitio, cambiar de navegador o que Safari
   limpie el almacenamiento a los siete días sin visita se lleva todo.
3. **Solo actividades.** `TIPOS_GUARDABLES = ['actividad']`: una librería o una
   feria no se pueden guardar, y la Guía ya es la mitad del sitio.
4. **Guardar no es ir.** No hay diferencia entre «me interesa» y «voy», así que
   no hay agenda propia ni nada que exportar de una vez.

Y hay un quinto que no es de la persona sino del proyecto: **el sitio no tiene
forma de darle a alguien una razón para volver** que no sea el correo semanal.

## 3 · Alcance

### Adentro

- Guardar **actividades y los seis tipos de Espacios**, con el mismo botón.
- **«Voy»** como estado distinto de «Guardar», y **Mi agenda** con eso.
- **Preferencias**: barrios, ciudades y tipos de actividad.
- **Novedades desde tu última visita**, calculadas en el navegador.
- **Seguir** a un organizador o a un Espacio (entra con el perfil base — §13, idea 1).
- **Cuenta de este dispositivo** (anónima), **pasar al teléfono**, **Google**,
  **mail y contraseña**, vinculación y fusión.
- **Borrar todo y exportar todo**, desde el propio perfil.
- La **migración** de lo que hoy está en `localStorage`.
- Los **textos públicos** que cambian y `/privacidad`.

### Afuera de este PRD, a propósito

- **Inscribirse desde el sitio.** «Voy» es un recordatorio propio: el sitio sigue
  sin tomar inscripciones, y la pantalla lo dice cada vez.
- **Cualquier cosa pública de un lector**: nombre visible, foto, perfil que otro
  pueda abrir, seguidores entre personas, reseñas, comentarios.
- **Mails salientes que no sean los de la cuenta** (verificación y recuperación).
  Los recordatorios son la tajada 6 y tienen su propio consentimiento.
- **Cuentas de organizador** (roadmap D4): es otro problema, con permisos de
  escritura sobre el catálogo. El perfil no da ningún permiso sobre nada público.
- **Push web y recomendaciones algorítmicas.**

## 4 · Lo que se revierte: D-630, B-102 y cada promesa pública

**D-630 queda reemplazada por D-1299**, no borrada: su razonamiento («sin cuenta
no hay nada que guardar de nuestro lado») era correcto para lo que se pedía en
septiembre y es justamente lo que este PRD deja de tener gratis. Lo que se pierde
está en §15; acá va lo que hay que reescribir.

**La regla para los textos nuevos es la que ya rige (B-781): nada de negaciones
absolutas.** Cada frase dice qué se guarda, dónde y cómo se borra, y se puede
desmentir mirando el código.

| Dónde | Qué dice hoy | Qué pasa a decir |
|---|---|---|
| **`/mis-favoritos`** (`src/pages/mis-favoritos.astro`) y la nota al lado del botón (`#nota-favorito`) | «Todo esto vive **en este navegador** y en ningún lado del servidor: no hace falta ninguna cuenta, no lo vemos nosotros, no viaja a tu teléfono ni a otra computadora, y se va si borrás los datos del sitio.» | «Lo que guardás queda en **tu perfil**, que al principio es solo de este dispositivo: no te pedimos nombre ni mail. Se guarda en nuestro servidor, atado a un identificador que no dice quién sos, para que no se pierda y puedas pasarlo a tu teléfono. No se publica ni se comparte, y lo borrás entero desde Mi perfil.» |
| **`/apoyar`** (`QUIEN_LA_HACE`, `src/lib/apoyoDelSitio.ts`) | «…no vendo datos de nadie: acá no hay cuenta que abrir.» | «…no vendo datos de nadie. Si querés podés abrir un perfil para guardar lo que te interesa —sin nombre ni mail, o con tu cuenta—; qué se guarda y cómo se borra está en Privacidad.» |
| **`/ayuda`** (`src/lib/ayudaDelSitio.ts`, «¿Me puedo anotar desde acá?») | «Esta agenda no toma inscripciones, no cobra y no te pedimos ni guardamos datos para anotarte…» | **La frase sigue siendo verdad y se queda**, con una oración más: «Marcar “Voy” en tu perfil es un recordatorio tuyo: no le avisa a nadie ni te anota.» Y `/ayuda` gana una sección **«Mi perfil»** con cinco preguntas: qué es, qué se guarda, cómo paso al teléfono, cómo lo borro, qué diferencia hay entre «este dispositivo» y «tu cuenta» |
| **Aviso de cookies** (`src/components/sitio/AvisoDeCookies.astro`) | Habla solo de Google Analytics y del contador de banners | **No cambia de tema ni suma una casilla**: el perfil no es medición y no se crea por visitar (§5.1). Gana un enlace a «Privacidad». El consentimiento del perfil es el aviso en el lugar del primer guardado |
| **Pie de página** (`PieDePagina.astro`) | No hay «Privacidad» porque la página no existe, y el comentario lo dice | Gana **«Privacidad»**, que ahora existe. El comentario del archivo se actualiza |
| **`/privacidad`** | No existe | **Página nueva** — el texto base está abajo |
| **`docs/07-seguridad.md`** | Salida 19: «No proyecta ningún documento y no manda nada a ninguna parte… no hay Firestore» | Se reescribe: el perfil lee y escribe `/perfiles/{uid}` con la sesión de la persona; `/perfiles` entra a la tabla de lo que **nunca** sale (§7.3) y la nota de B-102 suma el segundo dato personal de un tercero que el proyecto guarda (el primero fue `propuestas[].contacto`, B-830) |
| **`tests/promesas-sobre-datos.test.ts`** | Barre negaciones absolutas | El barrido sigue igual y **gana tres casos**: (a) ningún archivo barrido dice «en este navegador» / «en ningún lado del servidor» / «no hay cuenta» / «sin cuenta» como afirmación sobre lo guardado; (b) toda pantalla que ofrece «Guardar» o «Voy» tiene a la vista la frase del servidor o un enlace a `/privacidad`; (c) `/privacidad` nombra cada campo de `CAMPOS_DEL_PERFIL` (§7.1) — si el modelo gana un campo y la política no, el test se pone rojo |

### El texto de `/privacidad`, afirmado y acotado

Corto, en segunda persona, sin la palabra «anónimo» en la interfaz (se dice
«este dispositivo» y «tu cuenta»). La base:

> **Qué guardamos si usás Mi perfil.** Lo que marcás (actividades, espacios y
> búsquedas guardadas, y a qué decís «voy»), a quién seguís, los barrios y tipos
> de actividad que elegís, y la fecha de tu última visita. Nada más.
>
> **A nombre de quién.** Si no creaste una cuenta, queda atado a un
> identificador de tu dispositivo que no dice quién sos. Si entraste con Google o
> con tu mail, además guardamos ese mail, y nada más de tu cuenta de Google.
>
> **Quién lo ve.** Vos. No se publica, no se comparte ni se vende, y el equipo
> de la agenda no tiene una pantalla para mirar perfiles. Vemos totales: cuántos
> perfiles hay y cuántas veces se guardó cada actividad.
>
> **Cuánto dura.** Hasta que lo borres. No borramos perfiles por falta de uso,
> tengan cuenta o no.
>
> **Cómo lo borrás o te lo llevás.** Desde Mi perfil → «Tus datos»: «Descargar
> todo» y «Borrar mi perfil». Borrar es inmediato y no se puede deshacer.
>
> **La medición es otra cosa.** Google Analytics se usa solo si lo aceptás y no
> sabe nada de tu perfil: no le mandamos tu identificador ni tu mail.

La política nombra además **al responsable, Gonzalo Benoffi, y el mail de
contacto, `agendaleh@gmail.com`** (§16, pregunta 2), a Google como proveedor (Firebase), y qué pasa con el correo semanal
(Mailchimp, lista aparte, sin relación con el perfil).

## 5 · Cuentas

### 5.1 · «Este dispositivo»: la cuenta anónima, y cuándo nace

**La cuenta anónima se crea con el primer gesto que guarda** —el primer
«Guardar», «Voy», «Seguir» o chip de preferencia—, **no al visitar el sitio**.
Tres motivos, y cualquiera alcanza:

- **Promesa.** Quien solo lee la agenda sigue sin dejar nada: el aviso de cookies
  no tiene que cambiar y la frase «sin cuenta» sigue siendo cierta para la
  mayoría de las visitas.
- **Costo.** Una cuenta por visitante son miles de usuarios abandonados por mes,
  un token de App Check por cada uno (que es lo único que se cobra, §9) y
  documentos que, como no se borran por abandono (§8), se acumulan sin techo.
- **Peso.** Auth y Firestore se importan **dinámico** en ese momento o al abrir
  `/mi-perfil`. La home y las fichas no cargan un byte del SDK (§10).

En ese primer gesto la respuesta aparece **en el lugar** (`aria-live`, sin toast
ni modal): «Guardado en tu perfil de este dispositivo. Queda en nuestro
servidor, sin tu nombre ni tu mail. [Qué guardamos]». Se muestra una vez.

> **Variante conservadora, evaluada y descartada por el dueño el 2026-12-04**
> (§16, pregunta 1). Era que nada subiera al servidor hasta que la persona
> pidiera «pasar al teléfono» o «crear cuenta». **El perfil nace con el primer
> «Guardar».** El disparador sigue en una constante, porque no cuesta nada.

### 5.2 · Sesión separada de la del panel

El panel y el sitio público viven en el mismo origen y en el mismo proyecto de
Firebase. Si comparten la instancia del SDK, comparten la sesión: el dueño
logueado en el panel aparecería en `/mi-perfil` con su cuenta de admin, y
«Cerrar sesión» en el perfil lo sacaría del panel. Peor: un `signInAnonymously`
mal ubicado **reemplazaría la sesión del admin**.

**El sitio público usa una app de Firebase con nombre propio**
(`initializeApp(config, 'publico')`), que guarda su sesión en otra clave. Son dos
sesiones que no se tocan. Es una decisión de este PRD y va en la tajada 1 con su
test: ningún módulo del sitio público importa `auth()` del panel.

Los usuarios del público y los del equipo comparten el mismo directorio de
Firebase Auth. No es un problema —todo permiso del panel depende de un custom
claim que el público no tiene, y `/usuarios/{uid}` exige `esDelPanel()`— pero
obliga a dos cosas: **la colección nueva no puede llamarse `/usuarios`** (ya es
el directorio del equipo; se llama `/perfiles`), y el script de claims nunca
opera por patrón sobre «todos los usuarios».

### 5.3 · Pasar al teléfono (QR o código) — sin abrir un agujero

El flujo, desde la computadora (y también al revés, desde el teléfono):

1. «Pasar a mi teléfono» → la callable **`emitirCodigoDeTraspaso`** (exige
   sesión y App Check) genera un código, guarda **su hash** en
   `/traspasos/{hash}` con `{ uid, vence, estado: 'emitido', intentos: 0 }` y
   devuelve el código en claro **una sola vez**.
2. La pantalla muestra el QR —generado **en el navegador**, con una librería
   cargada a demanda; el código nunca viaja a un servicio de QR de terceros— y
   **el mismo código escrito**, siempre, en dos bloques (`K7QF-2MXD`). La
   alternativa escrita no es un extra: es lo que cumple WCAG 3.3.8 y lo que usa
   quien tiene la cámara rota. Hay «Generar otro», que invalida el anterior.
3. El teléfono abre `/mi-perfil#traer=…` (el código va en el **fragmento**, que
   no llega al servidor ni a la analítica) o lo tipea. Llama a
   **`canjearCodigoDeTraspaso`** (App Check; no exige sesión), que deja el
   traspaso en `esperando` y le devuelve un **número de dos cifras**.
4. La computadora, que sigue con el QR abierto, muestra: «Un dispositivo quiere
   traer tu perfil. ¿Ves el **47** en su pantalla?» → **Sí, es mi teléfono** /
   **No fui yo**.
5. Recién con el «Sí», la Function emite un **custom token** para ese `uid` y el
   teléfono entra con `signInWithCustomToken`. Antes de traer nada muestra el
   resumen («3 favoritas · 2 en tu agenda») y, si el teléfono ya tenía cosas
   propias, las **une** (§5.5).

Las propiedades de seguridad, que son criterios de aceptación:

| Propiedad | Cómo |
|---|---|
| **Un solo uso** | el canje es una transacción: pasa a `esperando` una vez; un segundo canje del mismo código falla |
| **Vence** | 10 minutos desde la emisión; la Function compara contra la hora del servidor. Un barrido borra los vencidos |
| **No se puede adivinar** | 8 caracteres de un alfabeto de 32 sin ambiguos (40 bits), 5 intentos fallidos por emisor y el código se anula. La callable no puede limitar por IP, así que el límite va por emisor y por App Check |
| **Lo guardado no sirve para entrar** | en Firestore queda el hash, no el código. `/traspasos` es `allow read, write: if false`: solo lo tocan las Functions |
| **Solo para perfiles sin cuenta** | **una cuenta con Google o con mail no puede emitir un código**: en el teléfono entra con su login, que para eso está. Un QR robado nunca da acceso a un mail ni a una cuenta permanente |
| **Aprobación en el emisor** | paso 4. Es lo que cierra el caso de la foto |

**¿Y si alguien le saca una foto al QR?** Sin el paso 4, quien lo escanee
primero dentro de los 10 minutos se queda con una sesión del perfil: ve los
favoritos y —lo que importa— **la agenda, o sea dónde va a estar esa persona y
cuándo**. Con el paso 4 la foto sola no alcanza: el dueño del perfil ve un
pedido que no hizo, con un número que no coincide con nada que tenga en la mano,
y lo rechaza. Lo que queda es el caso de alguien que **convence** a la persona de
apretar «Sí» (ingeniería social), y para ese hay una salida después del hecho:
«Tus datos» → **«Cerrar las otras sesiones»**, una callable que revoca los
tokens del `uid` y le devuelve al que la llamó un custom token nuevo —sin eso,
revocar dejaría afuera también al dueño, porque una cuenta anónima no tiene con
qué volver a entrar—.

El perfil guarda `traspasos: number` y `ultimoTraspasoEn`, y `/mi-perfil` lo
dice: «Este perfil está en 2 dispositivos».

### 5.4 · Google, link por mail, y mail y contraseña

Se ofrecen en un solo lugar, **«Tus datos»**, y **nunca en un modal**. Una
invitación en línea aparece una sola vez, después del tercer guardado o del
primer «Voy», y al final del traspaso: «¿Querés que no dependa de este
dispositivo? Creá tu cuenta».

**Vincular conserva el `uid`**: `linkWithPopup` (Google) o `linkWithCredential`
(mail). El documento del perfil no se mueve ni se copia; solo deja de ser
anónimo. Si el mail o la cuenta de Google **ya tiene un perfil**
(`credential-already-in-use`), la pantalla ofrece «Entrar y sumar lo de este
dispositivo» y corre la fusión del §5.5.

**Link por mail, sin contraseña** (pedido del dueño el 2026-12-04, D-1299). La
persona escribe su mail y le llega un enlace que la deja adentro: no tiene que
inventar ni recordar un secreto. Es el proveedor «Mail» de Firebase Auth en su
modo de enlace (`sendSignInLinkToEmail` + `isSignInWithEmailLink`, y
`EmailAuthProvider.credentialWithLink` para vincular el anónimo conservando el
`uid`); **no pide Identity Platform**. Reglas:

- **Es la opción que se ofrece primero** entre las de mail; la contraseña queda
  como alternativa para quien la prefiera.
- El mail usado en el enlace **queda verificado** por haberlo abierto.
- El mail se guarda en `localStorage` solo mientras se espera el enlace. Si se
  abre en otro dispositivo, la pantalla pide el mail de nuevo antes de entrar
  (lo recomienda Firebase: evita que un enlace reenviado entre a otra sesión).
- El enlace es de un solo uso y vence (lo fija Firebase). La URL de vuelta es
  `/mi-perfil`, que **limpia los parámetros** apenas los lee, como con el código
  de traspaso: GA4 nunca los ve.
- Mensaje neutro, igual que la contraseña: «Si es tu mail, te llega un enlace en
  unos minutos. Mirá también en spam».
- Una cuenta puede tener las dos (enlace y contraseña); la persona entra con la
  que quiera.

De Google se guarda **el mail y nada más**: ni nombre ni foto se copian al
perfil ni se muestran. El perfil no tiene nombre visible porque no hay nadie que
lo vea.

**Mail y contraseña** — lo que hay que cerrar para que no sea el eslabón flojo:

| Riesgo | Qué se hace |
|---|---|
| **Mail ajeno o mal tipeado** | `sendEmailVerification` al crear. Sin verificar se puede guardar y usar el perfil; **no** recibe ningún mail que no sea de la cuenta, y el perfil lo dice («Confirmá tu mail para no perder el acceso»). No se borra por eso: ningún perfil se borra por abandono (§8) |
| **Contraseña débil** | mínimo **10 caracteres**, sin reglas de composición (longitud antes que símbolos). Se valida en el cliente y —si la consola lo permite— con la política de contraseñas de Firebase Auth, que es la que no se puede saltear con un `curl` (sin Identity Platform, §16 pregunta 3: la que dé Firebase Auth tal como está). Se rechazan las obvias: el propio mail, «agendaleh», una lista corta de las más usadas |
| **Enumeración de mails** | activar la **protección contra enumeración** de Firebase Auth. Los mensajes son neutros: «Si ese mail tiene cuenta, te mandamos un enlace», nunca «ese mail no existe» |
| **Fuerza bruta** | el límite propio de Firebase Auth por cuenta y por IP (`too-many-requests`), que no se configura pero existe. La pantalla lo traduce: «Demasiados intentos. Probá en unos minutos o recuperá tu contraseña» |
| **Recuperación** | `sendPasswordResetEmail`, con la plantilla **en castellano** y el remitente del proyecto. El enlace vence (lo fija Firebase). Cambiar la contraseña cierra las otras sesiones |
| **Sesión abierta en una máquina compartida** | «Cerrar sesión» **limpia lo local** (incluida la copia en `localStorage`). Sin cuenta no hay «cerrar sesión» —no habría forma de volver—: hay «Borrar lo guardado en este dispositivo», con su advertencia |
| **Operaciones sensibles** | borrar la cuenta y cambiar el mail piden reautenticar si la sesión es vieja (lo exige Firebase y la pantalla lo acompaña) |
| **App Check en Auth** | hoy **no se exige** en `identitytoolkit` (está en versión preliminar, B-836). No se cambia en este PRD: lo que protege el perfil son las reglas y App Check en Firestore y en las callables |

Por qué se recomendó no hacerlo, para que conste y no para reabrirlo: es el
único camino que le pide a la persona inventar un secreto y al
proyecto custodiar la recuperación, con mails transaccionales que hoy no existen.
El dueño decidió hacerlo igual (D-1299) y la tabla de arriba es el costo.

### 5.5 · Fusión: unión, nunca reemplazo

Pasa en tres momentos: traer el perfil al teléfono que ya tenía cosas, entrar a
una cuenta existente desde un dispositivo con perfil propio, y la migración del
`localStorage` (§6). La regla es una sola:

- **Unión por `tipo:slug`.** Si está en los dos, gana el `guardadoEn` más viejo y
  `voy` es verdadero si lo era en cualquiera.
- **Preferencias**: unión de barrios, ciudades y tipos.
- **`ultimaVisitaEn`**: la más reciente.
- Antes de aplicar, **resumen**: «Vas a sumar 3 favoritas y 1 de tu agenda». Y
  **«Deshacer»** durante esa sesión, que vuelve al estado anterior guardado en
  memoria.
- El perfil anónimo que quedó vacío de dueño se borra **después** de confirmada
  la escritura de la unión, nunca antes.

Es una función pura (`unirPerfiles(a, b)`), conmutativa e idempotente, con test
de propiedades: unir dos veces da lo mismo que una.

## 6 · Migración de lo que hoy vive en `localStorage`

Hoy hay `agenda:favoritos` (`{ v, tipo, slug, guardadoEn }`) y `agenda:busquedas`
(`{ v, nombre, url, guardadoEn }`, máximo 20). **No se pierde nada, y no se sube
nada sin avisar.**

1. **`localStorage` no se elimina: pasa a ser la copia local.** El perfil es
   *local primero*: el botón responde contra la copia local y sincroniza detrás.
   Es lo que hace que guardar funcione sin red y que la migración no tenga un
   momento de riesgo.
2. **A quien ya tiene cosas guardadas se le pregunta una vez.** Se le prometió
   por escrito que eso no salía de su navegador, así que no se sube en silencio.
   En `/mi-perfil` y al lado del botón: «Tenés 4 guardadas en este navegador.
   Ahora podés tenerlas en tu perfil y pasarlas al teléfono. [Pasarlas a mi
   perfil] [Dejarlas solo acá]».
3. **«Dejarlas solo acá» se respeta**: queda una marca local y todo sigue como
   hoy, sin cuenta, hasta que la persona cambie de idea desde «Tus datos».
4. **La subida es la fusión del §5.5**, así que es idempotente: cortarse a la
   mitad y repetir no duplica. La marca `agenda:perfil` (`{ v, migradoEn }`) se
   escribe **después** de que Firestore confirme.
5. Los `guardadoEn` originales se conservan. La forma `{ v, tipo, slug }` ya
   preveía más tipos y versión (D-630 lo dejó listo): no hay conversión, solo
   se amplía `TIPOS_GUARDABLES`.
6. `src/lib/guardadosDelSitio.ts` ya separa la forma de lo guardado del acceso
   al almacén **por puerto**: el perfil es un segundo puerto, no una reescritura.

## 7 · Modelo de datos

### 7.1 · `/perfiles/{uid}` — un documento por persona

Un solo documento y no una subcolección por guardado. Abrir el perfil cuesta
**una lectura**, exportar y borrar son una operación, y la regla valida el
documento entero. Con los topes de abajo pesa menos de 60 KB contra el límite de
1 MiB.

```ts
// src/types/perfil.ts  (nuevo)

export interface Perfil {
  v: 1;

  // ── lo marcado ────────────────────────────────────────────────────────────
  // Mapa y no array: dos dispositivos escribiendo a la vez tocan claves
  // distintas (`guardados.actividad__taller-de-cuento`) y no se pisan.
  guardados: Record<string, Guardado>;       // clave `tipo__slug` — tope 300
  busquedas: BusquedaGuardada[];             // la forma de hoy — tope 20
  seguidos: Record<string, { desde: Timestamp }>;   // `organizador__slug`, `libreria__slug`… — tope 100

  // ── «Mi barrio y lo que me gusta» ─────────────────────────────────────────
  preferencias: {
    provincias: string[];    // slugs de /opciones/provincia
    barrios: string[];       // slugs de /opciones/barrio
    ciudades: string[];      // slugs de /opciones/ciudad
    tipos: string[];         // slugs de /opciones/tipo
    aranceles: string[];     // slugs de /opciones/arancel — «solo gratis y a la gorra»
  };

  // ── visitas ───────────────────────────────────────────────────────────────
  ultimaVisitaEn: Timestamp;        // se escribe a lo sumo una vez por día
  visitaAnteriorEn: Timestamp | null;   // contra ésta se calculan las novedades

  // ── meta ──────────────────────────────────────────────────────────────────
  conCuenta: boolean;               // false = «este dispositivo»
  traspasos: number;
  ultimoTraspasoEn: Timestamp | null;
  creadoEn: Timestamp;
  actualizadoEn: Timestamp;         // == request.time, lo exige la regla
}

export interface Guardado {
  tipo: TipoGuardable;     // 'actividad' | 'libreria' | 'biblioteca' | 'lugar'
                           // | 'emprendimiento' | 'suscripcion' | 'feria'
  slug: string;
  guardadoEn: Timestamp;
  voy: boolean;            // solo actividades
  comisionId: string | null;   // en un ciclo con «opciones para sumarse» (D-530), cuál
}
```

`CAMPOS_DEL_PERFIL` es la lista de estos campos, exportada, y es la que cruzan el
exportador, la regla, `/privacidad` y su test (§4).

**El perfil guarda slugs, nunca copias.** El título, la fecha y la sede salen del
`events.json` y de los JSON de la Guía que el navegador ya baja. Dos
consecuencias buenas: lo guardado nunca queda desactualizado, y una actividad que
se despublica **desaparece del perfil sin que nadie la borre** (queda la clave,
que el perfil muestra como «Ya no está publicada» con un botón para quitarla).

### 7.2 · Lo que no se guarda nunca

| No se guarda | Por qué |
|---|---|
| Nombre, foto, teléfono, fecha de nacimiento, género | no hay nadie que los vea ni función que los use |
| **Ubicación** (coordenadas del «Leer cerca») | se usa en el navegador y se descarta. La preferencia es un barrio elegido a mano, no un punto |
| **Historial de navegación**: qué fichas abrió, qué buscó sin guardar | es lo que convierte un perfil en vigilancia |
| IP, user agent, modelo de dispositivo | el traspaso no los necesita: aprueba la persona, no una huella |
| El **código** de traspaso | solo su hash, 10 minutos |
| El mail en `/perfiles` | vive en Firebase Auth, que es donde se verifica y se borra. El documento no lo duplica |
| El id de Google Analytics, o cualquier cruce con él | §11 |

### 7.3 · Reglas de Firestore

```js
match /perfiles/{uid} {
  // Cada uno lo suyo, y **nadie más — tampoco el admin**. No hay `esAdmin()`
  // acá, a propósito: el equipo no lee perfiles (PRD 7 §11).
  allow get: if request.auth != null && request.auth.uid == uid;
  allow list: if false;
  allow create, update: if request.auth != null && request.auth.uid == uid
                        && perfilValido();
  allow delete: if request.auth != null && request.auth.uid == uid;
}

// Los códigos de traspaso: solo las Functions, con el Admin SDK.
match /traspasos/{hash} {
  allow read, write: if false;
}
```

`perfilValido()` hace lo que una regla puede hacer barato: `keys().hasOnly(…)`
con la lista de campos, `v == 1`, los topes (`guardados.size() <= 300`,
`busquedas.size() <= 20`, `seguidos.size() <= 100`, cada lista de preferencias
`<= 60`), `actualizadoEn == request.time` y que `creadoEn` no cambie en un
`update`. **No valida el contenido de cada entrada del mapa**: las reglas no
iteran. No hace falta, porque nada de lo que hay en un perfil se muestra a otra
persona ni entra a una salida pública; el único que puede ensuciarlo es su dueño
y el daño máximo son 1 MiB propios.

**Presupuesto de `firestore.rules`.** Hoy pesa ~85 KB contra el presupuesto de
200 KB que vigila `tests/reglas-presupuesto.test.ts`. Los dos `match` y
`perfilValido()` son unas 40 líneas: **menos de 3 KB con sus comentarios** (el
test también limita los comentarios a 6 líneas). No hay que partir nada.

**Trampa 7 del `CLAUDE.md`:** `allow get` con condición sobre el **id** del
documento y `list` cerrado. El cliente lee siempre por ruta
(`doc('perfiles', uid)`), nunca por query, así que no hay consulta que rechazar.

**El build no lee `/perfiles`.** Ninguna proyección, ningún JSON, ninguna
página. Va con test: `src/lib/firebase-admin.ts` y los `*.json.ts` no nombran la
colección.

### 7.4 · Los totales, que es lo único que ve el equipo

`sistema/perfiles` — escrito una vez por día por una Function programada:

```ts
{
  calculadoEn: Timestamp,
  total: number, conCuenta: number, sinCuenta: number,
  conAlgoGuardado: number, conVoy: number, conPreferencias: number,
  guardadosPorSlug: Record<string, number>,   // solo los que tienen 5 o más
  seguidoresPorSlug: Record<string, number>,  // ídem
}
```

**Piso de 5**: un conteo de 1 o 2 sobre una actividad chica de un barrio chico
describe a alguien. Por debajo del piso el número no se escribe.

## 8 · No se borran perfiles por abandono

**Decidido por el dueño el 2026-12-04** (§16, pregunta 5): un perfil no se borra
por falta de uso, tenga cuenta o no. Lo borra la persona, desde «Tus datos». El
diseño anterior borraba a los 30 días los vacíos y a los 180 los que tenían algo;
quedó descartado.

Lo único que se limpia **no es un perfil**. Una Function programada diaria,
**`barrerAnonimosSinPerfil`**, con su latido en `sistema/latidos` como los demás
barridos (B-2220):

| Qué | Cuándo se borra | Qué se borra |
|---|---|---|
| Usuario anónimo de Auth **sin documento** (se creó y falló la primera escritura) | 7 días | usuario de Auth |
| Códigos de traspaso (tajada 4) | al vencer | documento |

Corta por tiempo y por lote, como los otros barridos, y es idempotente.

**Lo que cuesta:** los perfiles huérfanos —Safari borra la sesión a los 7 días
sin visita (§15)— y los de abuso quedan en Firestore. Pesan menos de 60 KB y
`sistema/perfiles` los cuenta; si algún día el volumen lo pide, se revisa con
números, no antes.

## 9 · Cuotas y costo

Con el diseño de §5.1 y §7.1, **por persona con perfil y por día de uso**: 1
lectura (abrir), 1 a 3 escrituras (lo que marque, más la visita, a lo sumo una
por día).

| Usuarios con perfil activos por día | Lecturas / día | Escrituras / día | ¿Dentro del nivel gratuito de Firestore? (50.000 / 20.000 por día) |
|---|---|---|---|
| 100 | ~100 | ~300 | sí, con dos órdenes de magnitud de aire |
| 1.000 | ~1.000 | ~3.000 | sí |
| 5.000 | ~5.000 | ~15.000 | sí, y es donde las escrituras empiezan a mirarse |
| 20.000 | ~20.000 | ~60.000 | no: ~40.000 escrituras pagas por día, del orden de **USD 2 por mes** |

- **Firebase Auth**: anónimo, Google y mail/contraseña no se cobran (el que se
  cobra es SMS, que no se usa).
- **Functions**: las tres callables y los dos barridos son miles de invocaciones
  por mes en el peor caso; dentro del nivel gratuito.
- **reCAPTCHA Enterprise (App Check) es la línea que sí se mueve.** Cada sesión
  que toca Firestore pide un token, y hoy el sitio público casi no los pide (solo
  los formularios). Con 3.000 personas que abren su perfil 4 veces por mes son
  12.000 evaluaciones contra las 10.000 gratuitas: **centavos a pocos dólares**.
  Dos palancas: subir la vida del token de App Check (de 1 hora a 1 día o más) y
  que el SDK no se cargue fuera de `/mi-perfil` o de un gesto de guardado.
- **El abuso**: un script que crea perfiles anónimos en loop. Lo frenan App Check
  exigido en Firestore, el tope de 1 MiB por documento y el budget alert de USD 5/mes, que **hay que revisar al salir la tajada
  1** (§14).

## 10 · El sitio estático no cambia

- `/mi-perfil` es una página estática con **una island `client:only`**. El HTML
  que sale del build es el mismo para todos; lo personal lo pinta el navegador.
- **Nada del perfil entra al build ni a los JSON públicos.** No hay rebuild por
  un guardado: `sistema/rebuild` no se toca.
- **`noindex`** y fuera del sitemap, como hoy `/mis-favoritos`.
- **Auth y Firestore se importan dinámico**, al primer gesto que guarda o al
  abrir `/mi-perfil`. En la home, las fichas y la Guía, el botón «Guardar» pesa
  lo que pesa hoy. Se usa **Firestore Lite** (sin escucha en tiempo real, mucho
  más liviano): el perfil se relee al abrir y al volver a la pestaña, que alcanza
  para dos dispositivos de una misma persona.
- El contador de «Mi perfil · 3» sale de la **copia local**, con ancho reservado
  para que la barra no salte, y no espera a la red.
- `scripts/verificar-bundle.sh` gana un chequeo: el chunk de Auth/Firestore del
  público **no** está en el grafo de entrada de la home ni de la ficha.
- La CSP, que **ya bloquea** desde B-2247, tiene que admitir `identitytoolkit` y
  `securetoken` desde el sitio público, que hoy solo los usa el panel.

### La página

Orden de las secciones, de arriba abajo. Una sección sin contenido **no se
dibuja**:

1. **Mi agenda** — lo marcado «Voy», cronológico, con «Llevar a mi calendario».
2. **Novedades desde tu última visita** — primero **los cambios en lo guardado**
   (se canceló, cambió la fecha o la sede), después lo nuevo según preferencias.
3. **Para vos** — lo próximo según barrios y tipos, con los chips editables ahí.
4. **Favoritos** — pestañas «Actividades» / «Espacios»; las vencidas dicen «Pasó».
5. **Siguiendo** — organizadores y Espacios, con lo último de cada uno.
6. **Búsquedas guardadas.**
7. **Tu perfil y tus datos** — dispositivos, cuenta, descargar, borrar.

En mobile, una columna con un índice de anclas arriba; en escritorio, dos
columnas (agenda y novedades a la izquierda, el resto a la derecha). **Primera
visita**: un solo bloque, «Elegí tus barrios y lo que te gusta», en la página y
no en un modal, dos pasos de chips que salen de `opciones.*` del `events.json`,
salteable, y que guarda con cada toque.

### Los botones

**De texto, no corazones: «Guardar» y «Voy».** Los dos con `aria-pressed`, la
respuesta en el lugar con `aria-live="polite"`, sin toast.

- «Voy» implica «Guardar».
- En un ciclo con «opciones para sumarse» (D-530), «Voy» pregunta **a cuál**.
- En una actividad con inscripción: «Esto es tu recordatorio. Para anotarte,
  escribile al organizador», con el enlace de inscripción al lado.
- El mismo «Guardar» aparece en la tarjeta del listado (`FilaDeActividad.tsx`,
  que hoy no lo tiene) y en la ficha de cada Espacio.

### Mi agenda y la exportación

- Las sesiones salen del `events.json`: «Voy» a un ciclo son sus N encuentros (o
  los de la opción elegida), en orden, con los cancelados tachados y su motivo.
- **`.ics` de toda la agenda**, generado en el navegador (un `Blob`): el sitio ya
  sabe armar el de un encuentro (`[encuentro].ics.ts`) y el de la agenda reusa el
  mismo armado. Con `TZID=America/Argentina/Buenos_Aires` (trampa 1).
- **Google Calendar**: por encuentro, con el enlace que ya existe
  (`agendarEncuentro.ts`). Google no acepta varios eventos en un enlace, así que
  «toda la agenda» es el `.ics`, y la pantalla lo dice.
- **Un calendario suscribible** (una URL que se actualiza sola) queda afuera:
  necesita una URL secreta por persona servida por una Function, y es una
  capacidad que se filtra con solo compartirla (la clase de B-846). Ver §13.

### Novedades desde tu última visita

Se calculan **en el navegador**, cruzando `visitaAnteriorEn` con datos que ya son
públicos: el `creadoEn` de cada actividad (que `toPublic` publica recortado al
día) y el estado de lo guardado. No hay Function, ni consulta, ni un «feed» por
persona en el servidor.

- **Cambios en lo guardado**: cancelada, fecha o sede distintas. Para detectarlo
  el perfil guarda **en la copia local** una huella corta de cada guardado (fecha
  del próximo encuentro, sede, cancelada) y la compara al abrir.
- **Lo nuevo**: actividades con `creadoEn` posterior a la visita anterior que
  cruzan con las preferencias o con alguien seguido.
- Para los Espacios hace falta que su JSON público lleve la fecha de publicación
  recortada al día, que hoy la proyección **no** publica: es un campo nuevo en
  cada whitelist, con su motivo, y se decide en la tajada 2.
- `ultimaVisitaEn` se mueve **al salir** de `/mi-perfil` o al día siguiente, no
  al entrar: si no, las novedades se borran solas al mirarlas.

### Accesibilidad y mobile

- Todo el flujo de traspaso se puede hacer **sin cámara y sin arrastrar**: código
  escrito, pegable, con `autocomplete="one-time-code"` e `inputmode` adecuado.
- Ningún paso de login exige recordar o transcribir algo sin alternativa (WCAG
  3.3.8): el gestor de contraseñas funciona (`autocomplete="current-password"` /
  `new-password`), y se puede pegar.
- Objetivos táctiles de 44 px; los chips de preferencias son `button` con
  `aria-pressed`, no `div`.
- Los cambios de estado se anuncian; el foco vuelve al botón que abrió cada
  panel; nada depende solo del color (una cancelada dice «Cancelada»).
- `prefers-reduced-motion` respetado; sin red, la página abre con la copia local
  y dice «Sin conexión: lo que marques se guarda cuando vuelva».
- Los mensajes de error de cuenta son frases enteras en castellano, nunca el
  código de Firebase.

## 11 · Derechos de la persona, y qué ve el equipo

**Principio del dueño (2026-12-04): todo es a favor de la persona.** Ante cualquier
duda de diseño gana lo que le da más control a quien usa el perfil: borrar la
cuenta y llevarse los datos están siempre a mano, sin pedirle nada a nadie, y
valen igual con cuenta del dispositivo, con Google o con mail.

| Derecho | Cómo |
|---|---|
| **Saber** qué se guarda | `/privacidad`, enlazada desde el pie, el aviso de cookies, el primer guardado y «Tus datos» |
| **Llevárselo** | «Descargar todo»: un JSON generado en el navegador con el documento entero y, aparte, la agenda en `.ics`. Incluye los títulos resueltos para que se pueda leer |
| **Corregirlo** | todo es editable en el perfil: quitar un guardado, cambiar preferencias, cambiar el mail |
| **Borrarlo** | «Borrar mi perfil»: ofrece antes bajar la agenda, confirma con un botón explícito («Sí, borrar todo»), reautentica si hace falta. Borra el documento, el usuario de Auth, los traspasos y la copia local. **Inmediato e irreversible** |
| **Que no quede en un backup para siempre** | los respaldos de Firestore tienen su retención; `/privacidad` dice el plazo real, que hay que leer de la configuración vigente al escribirla |
| **Que el borrado no dependa del navegador** | una callable **`borrarMiPerfil`** hace las tres cosas del lado del servidor, en orden, y es idempotente: si el navegador se cierra a la mitad, repetir termina el trabajo |

**Lo que ve el equipo: nada personal.**

- El panel **no tiene pantalla de perfiles**, ni buscador de usuarios, ni «ver
  como». La regla no le da lectura al admin (§7.3).
- Ve `sistema/perfiles`: totales y conteos con piso de 5.
- El dueño del proyecto puede, como en cualquier proyecto de Firebase, abrir la
  consola. `/privacidad` no promete que es técnicamente imposible: promete que
  no hay herramienta para hacerlo y que no se hace.
- **No hay soporte por perfil**: «no puedo entrar» se resuelve con recuperar la
  contraseña o con otro perfil. No se «busca la cuenta» de nadie a pedido, porque
  no hay forma de verificar que quien pide es el dueño.

**La analítica no se mezcla con la identidad.**

- **Nunca** `user_id` de GA4, ni el `uid`, ni el mail, ni un hash de ninguno.
- Los eventos del perfil (`perfil_creado`, `guardado`, `voy`, `traspaso_hecho`,
  `cuenta_vinculada`, `agenda_exportada`, `perfil_borrado`) entran a
  `EVENTOS_SITIO` **sin parámetros que identifiquen** y **solo con
  consentimiento**, como los otros (D-250).
- El código de traspaso va en el fragmento de la URL, que GA4 no recibe; aun así
  `/mi-perfil` limpia el fragmento apenas lo lee.
- Los números del perfil que no dependen del consentimiento salen de
  `sistema/perfiles`, no de GA4. Con test: ningún llamado a `medirSitio` recibe
  algo que salga de `auth` ni de `/perfiles`.

## 12 · Métricas de éxito

| Métrica | Qué mide | De dónde sale | Objetivo a 60 días (a calibrar con el primer mes) |
|---|---|---|---|
| **Activación** | de quienes crean perfil, cuántos guardan 3 cosas o siguen a alguien en 7 días | `sistema/perfiles` | 40 % |
| **Escalón de identidad — la central** | de los perfiles de «este dispositivo», cuántos pasan a Google, mail o al teléfono | `sistema/perfiles` | 25 % |
| **Adopción** | perfiles con algo guardado sobre visitantes recurrentes | `sistema/perfiles` / GA4 | 10 % de los recurrentes |
| **Retención a 4 semanas** | vuelven al sitio con perfil vs. sin perfil | GA4 (agregado, con consentimiento) | más alta con perfil; si no, el perfil no cumple |
| **Agenda** | perfiles con algún «Voy», y exportaciones | `sistema/perfiles`, evento | 30 % de los perfiles con «Voy» |
| **Migración** | de quienes tenían `localStorage`, cuántos aceptan pasarlo | evento | más del 50 %; menos es que el texto asusta |
| **Contramétrica: costo** | factura de Firebase y reCAPTCHA | consola | dentro del budget alert |
| **Contramétrica: carga** | horas del dueño en pedidos de cuenta, y pedidos de borrado por mail | a mano | cerca de cero: el perfil se autogestiona o está mal hecho |
| **Contramétrica: confianza** | rechazos del aviso del primer guardado y respuestas negativas | evento, correo | sin un salto contra hoy |

**Qué haría frenar:** que el escalón de identidad quede debajo del 5 % a 60 días
(nadie pasa del dispositivo: mail y contraseña no pagan su costo y la tajada 5 se
congela), o que la retención con perfil no supere a la de sin perfil.

## 13 · Más funcionalidades, exploradas y priorizadas

Pensadas para quien lee y para quien escribe. **Costo**: S (días), M (una o dos
semanas), L (más). **Privacidad**: qué dato nuevo aparece o a quién se le muestra.

| # | Idea | Valor | Costo | Riesgo de privacidad | Veredicto |
|---|---|---|---|---|---|
| 1 | **Seguir a un organizador, una librería o un Espacio** y ver lo nuevo de ellos en la home personal | Alto. Es la razón más concreta para volver, y usa datos que ya son públicos (`/organiza/…`, las fichas de la Guía) | S | Bajo. Es un slug más en el perfil. Al organizador, a lo sumo, **la cantidad** con piso de 5; nunca quién | **Hacerla — con el perfil base (tajada 2)** |
| 2 | **«Voy con alguien»**: un botón que arma el mensaje de WhatsApp con el título, la fecha y el enlace | Medio-alto. Las actividades literarias se van de a dos, y es difusión gratis | S | Nulo. No guarda a quién se le mandó: abre `wa.me` con el texto y nada más | **Hacerla — con la agenda (tajada 3)** |
| 3 | **Aviso de cambios en lo guardado** (se canceló, cambió la fecha o la sede) dentro del perfil | Alto. Es la falla que más enoja: ir a algo que se suspendió | S en la página | Bajo: la comparación es local | **Hacerla — ya está en «Novedades» (tajada 2)**. Por mail, con la idea 4 |
| 4 | **Recordatorio por mail**: 24 h antes de lo marcado «Voy», y «mañana cierra la inscripción» | Alto. Es lo que justifica dejar un mail | M: un proveedor de envío transaccional, una Function programada, plantillas y la baja con un clic | **Medio.** Es el primer mail que el proyecto manda por su cuenta: consentimiento aparte y explícito, solo a mails verificados, separado de la lista de Mailchimp. Alarma si las bajas pasan el 1 % | **Hacerla — inmediatamente después (tajada 6)** |
| 5 | **Beneficios de anunciantes para quien tiene perfil** (códigos de descuento de librerías en canje) | Alto para el proyecto: une el perfil con los ingresos y se vende con la primera campaña (roadmap A3) | M | Medio. Se cuentan **códigos revelados por anunciante**, nunca quién los reveló; el anunciante no recibe ningún dato de la persona | **Hacerla — después de los recordatorios (tajada 6)**, cuando haya un anunciante que lo pida |
| 6 | **Página pública «Qué se lee en los clubes»**, con las lecturas de las sesiones | Alto, y **no depende del perfil**: es SEO propio con un dato que ya se carga (`sesiones[].lectura`) | M | Nulo: es dato del catálogo, ya público | **Hacerla, pero como ítem propio**, fuera de este PRD. «Quiero leer esto» en el perfil, después |
| 7 | **Lista compartible por enlace**: «mis planes de diciembre», solo lectura, `noindex` | Medio. Quien arma planes para un grupo | M | **Medio-alto.** Es la primera cosa de un lector que otro puede abrir: opt-in por lista, sin nombre, sin la agenda entera, enlace revocable, y nunca «Voy» (dice dónde vas a estar) | **Después.** Antes hay que ver si «Voy con alguien» ya cubre el caso |
| 8 | **«Ya fui» e historial privado**, y de ahí «mi año literario» en diciembre | Medio. Lindo, y sirve para «el taller que hice el año pasado» | S el historial, M el resumen | Medio: el historial de dónde estuvo alguien es más sensible que su agenda futura. Privado, borrable, y nunca compartido por defecto | **Después** el historial (sale casi gratis: lo marcado «Voy» que ya pasó). «Mi año literario» solo si hay un año de datos |
| 9 | **«Avisame cuando vuelva»** un taller o un ciclo que ya pasó | Medio-alto para talleres con cupo | M, y depende de que el catálogo sepa que dos ediciones son la misma (hoy no lo sabe) | Bajo | **Después** — «seguir al organizador» cubre el 80 % sin modelo nuevo |
| 10 | **Sugerencias por cercanía** cruzando con «Leer cerca» | Medio | S si usa el barrio elegido; L si usa ubicación real | **Alto con coordenadas** guardadas; bajo con el barrio | **Hacer la versión barrio** (es «Para vos»). **Nunca** guardar la ubicación |
| 11 | **Resumen personal semanal por mail** | Medio | M | Medio, y compite con el correo curado, que es lo que el proyecto hace mejor (D-800) | **Después**, y solo si el correo por ciudad (roadmap D2) no lo resuelve |
| 12 | **Métricas agregadas para organizadores**: «23 personas guardaron tu taller» | Alto para vender y para fidelizar organizadores | S (ya está en `sistema/perfiles`) | Medio: piso de 5 y nunca por sesión | **Después**, cuando haya volumen para que el número no sea triste |
| 13 | **Convocatorias y concursos** con fecha de cierre, guardables | Alto para quien escribe | L: es una entidad nueva del catálogo, no una función del perfil | Bajo | **Después, como PRD propio** |
| 14 | **Reseñas, comentarios, puntajes** | Bajo. Suena a comunidad y es moderación, con nombres propios de talleristas adentro | L, y no termina nunca | **Alto**: contenido de terceros sobre personas | **Nunca** |
| 15 | **Perfiles públicos de lectores**, seguidores entre personas, gamificación | Bajo. No es una red social y no hay equipo para moderarla | L | Alto | **Nunca** |
| 16 | **Inscripción o confirmación de asistencia dentro del sitio** | Tentador | L | **Alto**: el sitio pasaría a guardar datos de asistentes para terceros, que es lo que B-102 decidió no hacer | **Nunca** en el perfil. Si algún día se quiere, es otro producto |
| 17 | **Notificaciones push web** y **recomendaciones algorítmicas** | Bajo. iOS las complica, y con este catálogo «lo de tu barrio» ya es la recomendación | M / L | Medio | **Nunca** por ahora |

**Lo recomendado, en orden:** 1 y 3 con el perfil base, 2 con la agenda, 4 y 5
inmediatamente después, y 6 por separado porque no necesita perfil.

## 14 · Tajadas, cada una publicable sola

Cada tajada termina con la documentación, la ayuda y el CHANGELOG al día.

### Tajada 1 · El perfil de este dispositivo (M–L)

La base, y la única que cambia promesas. **No sale sin sus textos.**

- App de Firebase `'publico'`, `asegurarPerfil()`, `/perfiles/{uid}` y sus reglas.
- «Guardar» en actividades **y en los seis tipos de Espacios**, en ficha y tarjeta.
- `/mi-perfil` con Favoritos, Búsquedas y «Tus datos»; el control en la barra;
  `/mis-favoritos` redirige.
- Migración del `localStorage` (§6).
- `/privacidad`, los cuatro textos de §4, el pie, y los tres casos nuevos del test.
- «Descargar todo» y «Borrar mi perfil»; `barrerAnonimosSinPerfil` (§8);
  `sistema/perfiles`.

Criterios de aceptación:

1. Visitar cualquier página **sin tocar «Guardar»** no crea un usuario de Auth ni
   carga el SDK. Con test sobre el bundle y con el emulador.
2. Un usuario lee y escribe **solo** `/perfiles/{su uid}`. Otro usuario, un
   anónimo sin sesión **y un admin** reciben `permission-denied`. Emulador.
3. `list` sobre `/perfiles` está cerrado para todos. Emulador.
4. Un documento con un campo fuera de la lista, o con 301 guardados, se rechaza.
5. Quien tenía favoritos en `localStorage` los ve en su perfil después de
   aceptar, con sus fechas, **sin duplicados aunque repita**. Quien elige «solo
   acá» no genera ninguna escritura en Firestore.
6. Ningún archivo barrido afirma «en este navegador», «en ningún lado del
   servidor» ni «no hay cuenta» sobre lo guardado. `/privacidad` nombra cada
   campo de `CAMPOS_DEL_PERFIL`.
7. «Borrar mi perfil» no deja documento, ni usuario de Auth, ni copia local.
   Repetirlo no falla.
8. El build no nombra `/perfiles`; ningún JSON público cambia.
9. La sesión del panel y la del público son independientes: cerrar una no cierra
   la otra, y crear un perfil con el panel abierto no toca la sesión del admin.
10. `firestore.rules` sigue dentro del presupuesto.
11. Ningún evento de analítica lleva `uid`, mail ni nada derivado.

### Tajada 2 · «Mi barrio y lo que me gusta», novedades y seguir (M)

- El alta de preferencias en la página, «Para vos», «Novedades desde tu última
  visita» (cambios en lo guardado + lo nuevo), y «Seguir» (idea 1).

Criterios: los chips salen de `opciones.*` y no hay ninguno hardcodeado; una
actividad guardada que se cancela aparece primera en Novedades; mirar las
novedades no las borra hasta salir; sin preferencias ni seguidos la sección no se
dibuja; la ubicación del navegador no se pide salvo que se toque su botón y no se
guarda.

### Tajada 3 · Mi agenda (M)

- «Voy», la elección de opción en ciclos, la agenda cronológica, el `.ics`
  entero, los enlaces a Google Calendar y «Voy con alguien» (idea 2).

Criterios: el `.ics` abre en Google Calendar, Apple Calendar y Outlook con la
hora correcta (trampa 1); una sesión cancelada sale marcada y con su motivo; un
encuentro con horario a confirmar sale como día entero; «Voy» en una actividad
con inscripción muestra el texto del recordatorio y el enlace; «Voy con alguien»
no escribe nada en Firestore.

### Tajada 4 · Pasar al teléfono (M)

- `emitirCodigoDeTraspaso`, `canjearCodigoDeTraspaso`, la aprobación en el
  emisor, la fusión con resumen y «Deshacer», «Cerrar las otras sesiones».

Criterios: los seis de la tabla de §5.3, cada uno con test en el emulador (un
código no sirve dos veces; vencido no sirve; sin aprobación no hay token; cinco
intentos lo anulan; una cuenta permanente no puede emitir; `/traspasos` no se lee
desde ningún cliente). Más: el flujo completo se puede hacer sin cámara, y un
teléfono con cosas propias las conserva después de traer el perfil.

### Tajada 5 · Tu cuenta: Google, link por mail, y mail y contraseña (M–L)

- Link por mail sin contraseña (§5.4), ofrecido primero entre las de mail.
- Vinculación, entrada desde un dispositivo nuevo, verificación, recuperación,
  cambio de mail y de contraseña, plantillas de mail en castellano.

Criterios: vincular conserva el `uid` y todo lo guardado; entrar a una cuenta
existente desde un dispositivo con perfil propio **une** y lo muestra antes;
una contraseña de 9 caracteres se rechaza; los mensajes no revelan si un mail
tiene cuenta; el mail sin verificar no recibe nada que no sea de la cuenta;
cerrar sesión limpia la copia local; una cuenta permanente no puede emitir un
código de traspaso; entrar con el link desde otro dispositivo pide el mail de
nuevo, y el enlace no queda en la URL ni llega a GA4.

### Tajada 6 · Recordatorios y beneficios (M cada uno)

Las ideas 4 y 5, cada una con su ítem de backlog cuando llegue el momento. No
son parte del perfil base y **no salen sin un consentimiento propio**.

### Acciones del dueño en la consola

| Cuándo | Qué |
|---|---|
| Antes de la tajada 1 | Activar el proveedor **Anónimo** en Firebase Auth. Revisar el **budget alert** y la vida del token de App Check |
| Antes de la tajada 1 | Responsable de `/privacidad`: **Gonzalo Benoffi**, contacto **`agendaleh@gmail.com`** (decidido) |
| Antes de la tajada 4 | Darle a la cuenta de servicio de las Functions el permiso para **firmar custom tokens** (`iam.serviceAccountTokenCreator` sobre sí misma) |
| Antes de la tajada 5 | **Inscribir la base** en el Registro Nacional de Bases de Datos (Ley 25.326, Agencia de Acceso a la Información Pública), con el procedimiento vigente a la vista (§16, pregunta 2). `/privacidad` lo menciona una vez hecho |
| Antes de la tajada 5 | Activar **Mail/contraseña**, la **protección contra enumeración**, las plantillas en castellano y —si se quiere remitente propio— los registros DNS del dominio |

## 15 · El contra, y los riesgos

**El contra mayor: se cambia una promesa que era el diferencial.** «Acá no hay
cuenta que abrir» estaba en `/apoyar` como argumento. A partir de la tajada 1 el
proyecto custodia datos de lectores —qué les interesa, dónde viven más o menos,
y a dónde van a ir—, con una sola persona detrás. Todo el §11 existe para que esa
custodia sea lo más chica posible, pero no la hace cero.

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| **La promesa rota se lee como traición** por quien ya usaba favoritos | media | alto | §6: se pregunta, no se sube en silencio; «solo acá» existe y se respeta; los textos cambian el mismo día |
| **Una fuga de `/perfiles`** (regla mal escrita) expone agendas: dónde va a estar alguien | baja | muy alto | regla por `uid` sin excepción de admin, `list` cerrado, tests de emulador en el pre-push, `auditor-privacidad` sobre cada cambio de regla. Y el perfil no guarda nombre: lo expuesto serían slugs atados a un id opaco, salvo para las cuentas con mail |
| **El QR como puerta de entrada** | baja | alto | §5.3: un uso, 10 minutos, aprobación en el emisor, solo perfiles sin cuenta |
| **Mail y contraseña trae soporte** que hoy no existe («no me llega el mail», «me olvidé») | alta | medio (horas del dueño) | recuperación autogestionada, sin soporte por perfil (§11), y la métrica de carga como freno |
| **Los mails de verificación caen en spam** con el remitente por defecto | media | medio | remitente con dominio propio antes de la tajada 5 |
| **Abuso: creación masiva de perfiles** | media | bajo-medio (costo) | App Check, topes, budget alert. Sin borrado por abandono (§8), los perfiles basura quedan: se miden en `sistema/perfiles` |
| **Peso del SDK** degrada las páginas que posicionan | media | alto (el SEO es requisito) | import dinámico, Firestore Lite, chequeo de bundle como gate |
| **Safari borra el almacenamiento** a los 7 días sin visita y con él la sesión anónima: el perfil queda huérfano en el servidor | alta en iOS | medio | es **el** argumento para invitar a crear cuenta o pasar al teléfono; la invitación lo dice. El huérfano queda en el servidor: no se borra por abandono (§8) |
| **Dos sesiones en el mismo origen** (panel y público) se pisan | media si no se hace nada | alto | app con nombre propio (§5.2), con test |
| **Menores**: hay talleres para adolescentes | baja | medio | el perfil no pide edad ni nombre; `/privacidad` dice que la cuenta con mail es para mayores de 13 (§16, pregunta 2) |
| **Se construye todo y nadie pasa del dispositivo** | media | medio (trabajo tirado en la tajada 5) | las tajadas están ordenadas para medir el escalón de identidad **antes** de construir mail y contraseña |

## 16 · Preguntas para el dueño — respondidas el 2026-12-04

| # | Pregunta | Respuesta del dueño |
|---|---|---|
| 1 | ¿El perfil se crea en el servidor con el primer «Guardar», o recién al pedir «pasar al teléfono» o «crear cuenta»? | **Con el primer «Guardar»** (§5.1) |
| 2 | ¿Quién figura como responsable de los datos en `/privacidad`, con qué mail, y se inscribe la base ante la autoridad de protección de datos personales? | Responsable: **Gonzalo Benoffi**. Contacto: **`agendaleh@gmail.com`**. **La base se inscribe** en el registro de la Ley 25.326 **antes de la tajada 5**, que es cuando se guarda un mail |
| 3 | ¿Se pasa el proyecto a Identity Platform? | **No.** La política de contraseñas es la del cliente más la que dé Firebase Auth sin actualizar |
| 4 | ¿`/mi-perfil` o `/mi-agenda`? | **`/mi-perfil`** |
| 5 | ¿Seis meses de inactividad para borrar un perfil sin cuenta? | **No se borra.** Ningún perfil se borra por abandono (§8) |
