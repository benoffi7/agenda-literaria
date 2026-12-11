# Funcionalidades

Lo que el sistema hace hoy. Lo que falta está en [`BACKLOG.md`](BACKLOG.md).

## Panel de admin — `/admin`

### Acceso, y los dos roles (B-888)

Login con Google. Sin uno de los dos custom claims —`admin` o `publicador`— el
panel muestra una pantalla de "sin permisos" con el uid y el comando para
otorgarlo.

Las reglas de Firestore rechazan la escritura del lado del servidor de todas
formas: la pantalla solo evita mostrar un panel inútil.

**`admin`** ve y toca toda la agenda. **`publicador`** gestiona **solo las
actividades que él creó** —incluido su estado, o sea que publica sin que nadie
revise— y, desde B-919, **ve en solo lectura las de su ciudad**. La frontera son
las reglas (`07-seguridad.md` § «Los dos roles del panel»); lo que el panel hace es
no ofrecer lo que va a ser rechazado:

| Qué | Con el rol acotado |
|---|---|
| Listado y vista calendario | Lo suyo **más lo de su ciudad**. **No es un filtro**: son **dos** consultas —`where('createdBy','==',uid)` y `where('ciudades','array-contains',ciudad)`— unidas en memoria, porque la regla es una disyunción y una query que no la satisface entera se rechaza completa (trampa 7); la pantalla quedaría rota, no acotada |
| Una actividad de su ciudad que cargó otra cuenta | **Se mira y no se toca.** La fila dice «Solo lectura», el botón dice «Ver» en vez de «Editar» y no tiene menú de acciones; el formulario se abre con todos los campos apagados y sin los botones de guardar. Es lo que la regla permite: `read` sí, `update` y `delete` no |
| Opciones de los desplegables, estado del catálogo, propuestas, reportar algo, historial de una actividad, las cinco secciones de Espacios (librerías, suscripciones, lugares, bibliotecas, emprendimientos), datos que faltan y publicidad | No aparecen. Las cinco pantallas que sí ve están escritas una por una en `PERMISOS`: listado, calendario, y el formulario en sus tres formas |
| «Otro…» en los desplegables de taxonomía | No aparece: crear una etiqueta cambia lo que ve todo el sitio, y `/opciones/*` es de admin. Elegir de la lista sí |
| Subir la imagen de su actividad | Sí. Lo único que no puede es **pisar** un objeto que ya existe, ni borrar ni enumerar el prefijo |
| La dirección web única | La verifica igual, contra el índice `/slugs` (D-660): un `get` por id en vez del barrido del catálogo |

Quién ve qué está en una tabla pura, `PERMISOS` de
[`src/lib/rolDelPanel.ts`](../src/lib/rolDelPanel.ts), y una pantalla nueva
**arranca cerrada**: `tests/rol-del-panel.test.ts` deriva la lista de vistas del
tipo `Vista` del panel (`src/components/admin/pantallas/vista.ts`, el que
comparten `AdminApp` y el router de pantallas) y se pone en rojo si alguna no
decidió quién la ve.

**Cada cuenta se registra al entrar** (`/usuarios`, D-650), con el mail de su
propio ID token. Es lo que le da nombre a las dos cosas de abajo.

### El menú del panel y «Para revisar» (B-2243)

**El menú se ve en todas las pantallas**, arriba de todo, en seis grupos que salen de
`GRUPOS_DEL_MENU` (`src/lib/registroDeVistas.ts`) y se filtran por rol (`puedeVer`):

| Grupo | Qué tiene | Quién lo ve |
|---|---|---|
| **Para revisar** | la bandeja de todo lo que espera una decisión, con un solo número | admin |
| **Agenda** | Actividades, Calendario, Efemérides | los dos (el publicador, sin Efemérides) |
| **Espacios** | una pantalla con una pestaña por directorio (`PestaniasDeEspacios`) | admin |
| **Difusión** | Correo semanal, Publicidad | admin |
| **Estadísticas** | el tablero | admin |
| **Cuenta** | Opciones de los desplegables y Reportar algo (admin), vista PC/celular, formato de hora, mail, versión y Salir | los dos |

«+ Nueva actividad» y «Ayuda» quedan siempre a la vista a la derecha. En la PC es una
fila; en el celular la misma fila se parte en renglones y las listas se abren debajo.
Toda navegación del menú pasa por `salirDe` (B-35): irse por el menú desde un
formulario con cambios avisa igual que «Volver». Cada pestaña de Espacios sigue siendo
su propia pantalla, así que `/admin#lugares` abre esa pestaña.

**«Para revisar»** (`RevisarPanel`, `src/lib/paraRevisar.ts`): una fila por cosa que
espera —propuestas, las fichas pendientes de cada directorio de Espacios, opciones
nuevas de los desplegables y banners que vencen en 7 días—, con su número y un botón
para resolverla. El número del menú las suma. **Las fichas se cuentan con
`getCountFromServer`** (una consulta de conteo por directorio, al abrir el panel y al
cambiar de pantalla), no bajando las colecciones. «Datos que faltan» va abajo y sin
número: contarlo obliga a leer todas las fichas publicadas, y se hace al abrirla. Desde
«Datos que faltan» y «Propuestas», **«← Volver» lleva a «Para revisar»** si se llegó
desde ahí (`pantallaDeVolver` en `src/lib/registroDeVistas.ts`, B-2244); con un link
directo vuelve al listado.

**El aviso de guardado**: al guardar una actividad, una ficha o una efeméride aparece
abajo, por ocho segundos, «Guardado. Sale en el sitio en unos minutos», con «Ver en el
sitio» si la actividad quedó publicada.

**Accesibilidad** (B-2242): el menú es `<nav aria-label="Secciones del panel">`, la
pantalla va en `<main>`, al cambiar de pantalla el foco va al título y la pestaña del
navegador dice «<pantalla> · Panel · …».

### Listado

Búsqueda por `searchText`, que ignora acentos y mayúsculas (§6) — la misma
normalización que va a usar el sitio público.

**Es una grilla de tarjetas y no una lista de filas** (B-620). Una columna
en el teléfono; de `md` en adelante se abren columnas, y son **2 / 3 / 4** en
`md`-`lg` / `xl` / `2xl`. Antes era una columna angosta en cualquier pantalla, así
que en un monitor de 1920px el panel mostraba seis actividades y había que
scrollear veinte veces para ver cuarenta — que es justo lo que un listado existe
para evitar. El ancho del panel también pasó a decidirse **por vista**: el listado
usa la pantalla completa y las pantallas de lectura —historial, reportes,
opciones, propuestas— se quedan en el ancho de siempre. El motivo de cada
exclusión está en el docblock de
[`src/lib/anchoDelPanel.ts`](../src/lib/anchoDelPanel.ts) y la decisión completa en
**D-330** ([`06-decisiones.md`](06-decisiones.md)).

**La lista de las que usan todo el ancho creció desde entonces, y hoy son tres.**
El tablero «Estado del catálogo» entró con B-621 —un tablero de gráficos es el
caso puro de lo que se recorre de un barrido— y la grilla del mes el 2026-09-07,
por pedido del dueño mirando el panel publicado: en 896px daba celdas de 120px.
Las dos habían quedado afuera con un motivo escrito («ensanchar cada una es un
cambio visual propio»), y la advertencia sigue valiendo para el calendario:
**entrar a esa lista es una línea, repartir la grilla por dentro es el trabajo
real**, y eso todavía no está hecho. El formulario tampoco es ya una exclusión
fija: desde B-814 su ancho depende de la forma elegida (ver «Dos formas del
formulario, y las elige quien carga»).
**La marca de autoría dice el mail** (B-888). Hasta la tajada 2 decía «La cargó
otra cuenta» y no cuál, porque el panel solo tenía uids; con `/usuarios` dice
`La cargó fulano@…`, y además avisa `La cambió fulano@…` cuando algo que cargaste
vos lo tocó otra persona por última vez — un dato que el historial guardaba desde
siempre y que el listado no mostraba. Con el directorio todavía vacío vuelve al
texto de antes, que es el default que preserva lo anterior. Lo propio y sin tocar
por nadie **sigue sin marca**: si todo llevara marca, la marca dejaría de avisar.

Y los filtros ganan **«Quién la cargó»** (B-888), el tercer descarte de D-74 que
se da vuelta: estaba afuera porque el dato era un uid y el §5.1 los mantiene
afuera de lo que se muestre, y ahora lo que se muestra es el mail (el uid se queda
del lado de adentro, como `value` del `<option>`). Aparece solo cuando hay
actividades de más de una cuenta **y** esas cuentas ya entraron al panel; con el
rol acotado no aparece nunca, sin necesidad de una rama por rol, porque su listado
ya trae una sola.

Y **«Posibles duplicados»** (roadmap 5.4, pedido del dueño el 2026-09-28): «Solo las
que se parecen a otra» deja las actividades que tienen una pareja el mismo día
—título parecido, o el mismo lugar y hora con alguna palabra en común—. Es **la
misma regla** que el aviso «¿Ya está cargada?» del formulario (`seParecen`, en
`formulario/duplicados.ts`), pero acá compara contra el catálogo **entero** que el
listado ya tiene en memoria, borradores incluidos, sin pedir nada: el formulario
no tiene esa lista y por eso usa el `events.json`. Se calcula sobre todo el
catálogo y no sobre lo que dejaron los demás filtros, así que filtrar además por
«Borrador» muestra el borrador que duplica algo publicado. Las canceladas quedan
afuera. Siempre está a la vista, a diferencia de «Destacada».

Cada fila dice además cuándo es su próximo encuentro y lleva hasta tres marcas
más: **«Cupo completo»** (B-97), **«Destacada»** (B-622) y **«Sin flyer»**
(B-264), esta última solo en las **publicadas** que no tienen imagen — una
publicada sin flyer ya está afuera de la cartelera, un borrador todavía no.
«Destacada», en cambio, se marca también en un borrador: destacar es deliberado y
conviene poder revisarlo **antes** de publicar.

**Cuáles son y por qué no hay más, en `src/lib/tarjetaDelPanel.ts`.** La regla es
que solo se marca lo excepcional —poco frecuente, que cambie lo que se ve afuera, y
que no se pueda leer de otra cosa que ya esté en la fila—, y por eso **las
etiquetas no están** (decisión del dueño, B-622): son muchas y de largo variable,
casi toda actividad tiene, y ya se encuentran con el buscador y se administran
desde «Opciones». La decisión vive en un módulo puro y no en el JSX, que es cómo
`destacado` se quedó sin mostrar durante meses.

Y, **si la cargó otra cuenta, lo marca**
(B-130). Lo propio no lleva marca: si todo lleva marca, la
marca deja de avisar. No se muestra un nombre porque `createdBy` es un uid y no hay
nombre que mostrar sin ir a buscarlo, **y se decidió que siga así con cuatro
cuentas** (D-610): lo que la marca contesta es «¿esto lo cargué yo?», que es la
pregunta que se reportó, y eso no se degrada con la cantidad — dice «*otra*
cuenta», indefinido, no «la otra». Lo que caducó con la tercera cuenta fue un
efecto de al lado, no el requerimiento. Y «quién tocó qué» ya lo contesta el
historial (§12), que guarda `updatedBy` en **cada** escritura (B-179).

Cada tarjeta dice, de arriba abajo: el **badge de estado** con las marcas al lado,
el **título** (hasta dos renglones, no cortado con puntos suspensivos), **tipo y
cantidad de encuentros**, **modalidad y barrio**, el **arancel** —con el acento
cuando no se paga, el mismo criterio que la fila del sitio— y, al pie, **cuándo es
su próximo encuentro**.

**La modalidad y el arancel son nuevos de B-620**, y no son un adorno: los dos
eran ejes de filtro y no aparecían en el resultado, o sea que se podía filtrar por
«Gratis» y después no ver cuál de las tarjetas era la gratuita. La modalidad es la
**resultante** de las filas de «Dónde» (B-224), la misma derivación que usa el
`events.json`: con una fila presencial y otra virtual dice «Presencial y virtual».

Las marcas son hasta dos: **«Cupo completo»** (B-97) y **«Sin flyer»** (B-264),
esta última solo en las **publicadas** que no tienen imagen — una publicada sin
flyer ya está afuera de la cartelera, un borrador todavía no. Y, **si la cargó la
otra cuenta, lo marca** (B-130), en su propio renglón y en la tinta más apagada:
dice de quién es, no algo que haya que atender. Lo propio no lleva marca: si todo
lleva marca, la marca deja de avisar. No se muestra un nombre porque `createdBy` es un uid y no hay nombre que mostrar sin ir a buscarlo. **Y se decidió que siga así con cuatro cuentas** (D-610): lo que la marca contesta es «¿esto lo cargué yo?», que es la pregunta que se reportó, y eso no se degrada con la cantidad de cuentas — dice «*otra* cuenta», indefinido, no «la otra». Lo que caducó con la tercera cuenta fue un efecto de al lado, no el requerimiento. Y «quién tocó qué» ya lo contesta el historial (§12), que guarda `updatedBy` en **cada** escritura y no solo en la creación (B-179, D-610).

**Qué dice cada tarjeta se decide afuera del componente**, en
[`src/lib/tarjetaDelPanel.ts`](../src/lib/tarjetaDelPanel.ts), puro y con sus
tests — el mismo corte que `tarjetaPublica.ts` hace del otro lado y por el mismo
motivo (§05, «Lógica pura separada de la infraestructura»). El chequeo de clase de
`tests/tarjeta-del-panel.test.ts` deriva los campos del view-model del fuente y
exige que la tarjeta pinte cada uno, así que un dato nuevo no puede quedarse
afuera de la pantalla en silencio.

Acciones por tarjeta: **Editar** como botón, y un menú "⋯" con **Duplicar**,
**Historial** y **Borrar**. Van en un menú porque tres botones en fila en 360px dan blancos
táctiles de ~100px y se erra el toque (D-19). Los dos controles van al pie de la
tarjeta, separados por una regla, y en ese orden en el recorrido del teclado: la
acción principal no puede quedar detrás del menú.

El menú implementa el patrón de menú de ARIA (B-14): se abre con ↓ o ↑ cayendo en
el primero o en el último ítem, se recorre con las flechas dando la vuelta, con
`Home`/`End` va a los extremos, y al cerrarse con `Escape` **devuelve el foco al
"⋯"** — sin eso había que re-tabular el listado entero para volver a la fila.

Arriba de la grilla, las pestañas **Vigentes** y **Pasadas** separan lo que ya
terminó (B-101, D-1050): no son un filtro y no cuentan en el número del botón.
**Ordenar y filtrar** viven detrás del botón «Filtros», con el número de puestos al
lado. Son **siete desplegables más el eje de etiquetas**: estado, tipo, **arancel**,
modalidad, barrio, fechas y **destacada**, más los **chips de etiquetas** debajo de
la grilla — todos cruzados entre sí y con el buscador. El de arancel lo agregó **B-272** revirtiendo **D-74**,
que lo había descartado a propósito: la pregunta que contesta no es «¿cuál era?»
—esa la cubre el buscador— sino «¿qué tengo publicado que sea gratis?», que es de
repaso y que el buscador no puede contestar porque el arancel no está en el
`searchText`. El motivo completo, y qué se paga por revertir una decisión escrita,
en [D-152](06-decisiones.md).

Los desplegables de tipo, arancel y barrio ofrecen **solo los valores que alguna
actividad usa**, así que ninguno devuelve cero, y el de arancel pone **primero lo
que no se paga** — con el mismo comparador que los chips del sitio (D-151), para que
«Gratis» no quede arriba en una pantalla y abajo en la otra.

**Los dos últimos los agregó B-274** (D-480), revirtiendo los otros dos descartes de
D-74. Acá el motivo es distinto del de B-272: los dos argumentos de D-74 **habían
caducado** —a `tags` le faltaba la curación de la lista, que B-05 y B-06 ya
trajeron; a `destacado` le faltaba alguien que consumiera el booleano, y hoy la fila
del listado pinta «Destacada»—. Un descarte que sobrevive a su razón es peor que una
decisión equivocada, porque nadie lo vuelve a mirar.

- **Destacada** tiene tres valores, y el tercero es el que faltaba: «Solo no
  destacadas» contesta «¿qué publiqué que todavía no destaqué?». Solo aparece si hay
  alguna destacada, como el barrio y el arancel.
- **Las etiquetas son chips y no un desplegable**, porque una actividad tiene varias:
  se prenden y se apagan, cada uno trae **su número**, y adentro del eje se suman con
  «o» —dos etiquetas muestran las que tengan alguna de las dos—. El número se cuenta
  con los demás filtros puestos y este eje no, que es lo que permite elegir la
  segunda. En el botón «Filtros» cuentan como **uno**: la segunda etiqueta ensancha
  el resultado, no lo recorta.

### Duplicar una actividad

Abre el formulario precargado con una copia del original, para editar y guardar
como actividad **nueva**. El caso es el ciclo del año anterior con otras fechas:
son 30+ campos que no hay que volver a cargar.

Lo que la copia **no** hereda:

| Qué | Por qué |
|---|---|
| los ids de sesión | son la llave del diff a Calendar (§7.2). Compartirlos haría que editar una actividad toque los eventos de la otra |
| `calendarEventId` | queda `null`: los eventos del original existen, los de la copia no |
| el slug | se propone `…-copia` y queda editable — es inmutable después de publicar (trampa 10) |
| el estado | arranca en `borrador`: duplicar no publica ni manda nada al calendario |
| `createdAt` / `createdBy` | son de la copia, no del original |
| los encuentros cancelados | vuelven a estar activos: una cancelación es una excepción del ciclo viejo |

| las comisiones | se copian con **ids nuevos** y cada encuentro queda apuntando a la comisión que le corresponde de la copia (B-181). Compartir el id no rompería el calendario —las comisiones no sincronizan nada— pero dejaría dos actividades cuyos encuentros apuntan al mismo grupo, y borrar una comisión en el original desengancharía los de la copia |

**Las fechas se corren en semanas enteras** hacia adelante, hasta después del
último encuentro del original (y siempre en el futuro). Así se conservan el día
de semana, la hora, las duraciones y los huecos irregulares del ciclo, y solo
hay que ajustar las excepciones nuevas. También se corre el cierre de
inscripción. El detalle y las alternativas descartadas están en D-17.

El formulario avisa arriba que es una copia y nombra los tres campos a revisar
antes de publicar: título, slug y fechas.

### Formulario

30+ campos organizados en secciones, **condicional por tipo** (§11). Se elige el
tipo primero y el resto se adapta:

| Campo | Aparece en |
|---|---|
| `material` | club de lectura (abierto por defecto), o si se tilda |
| `tallerista` | taller |
| autor invitado | presentación, charla — el mismo campo, con otro label |
| `libro` (obra y su autor) | presentación, charla — y en cualquier actividad que ya lo tenga cargado (DEC-1, D-126) |
| `sede` | presencial, híbrido |
| `online` | virtual, híbrido |

Y dos cascadas que marcan casillas solas, porque casi siempre es así: **club de
lectura** prende «es un ciclo» y «tiene material»; **feria** prende «es un ciclo»
y nada más —una feria del libro dura varios días, así que es una actividad con N
encuentros (§2.2), uno por jornada, pero no tiene quien la dé (B-129)—. Las dos
se pueden destildar.

Desde el 2026-08-25 el formulario **no es un solo archivo**: son diez componentes
de sección más los módulos de dominio puros de `lib/formulario/` (`estadoInicial`,
`cascadas`, `condicionales`, `etiquetas`, `guardar`, `chips`, `autoria`,
`camposFaltantes`, `autoguardado`, `borradoresDelNavegador`), y lo que quedó en el
`.tsx` es el armado. El conteo de líneas vive en
[`10-salud-del-codigo.md`](10-salud-del-codigo.md) §1.3 y quedó viejo: es **B-201**.

**Desde B-927 el campo del nombre del lugar dice «Lugar» y no «Sede».** Es solo la
etiqueta —en el formulario y en el historial—: «sede» es una palabra nuestra y una
casa, un bar o una librería no tienen sede. El campo sigue llamándose `sede` en el
modelo y en todas las salidas.

Secciones: Qué es · Encuentros · Dónde · Quién · Arancel e inscripción ·
Material · Opcional · Difusión · Texto para publicar · Vista previa del evento.
Desde B-184 cada una tiene un ancla propia para que el mensaje de campos faltantes
pueda llevar hasta el campo.

**Desde el 2026-09-07 son pestañas y no una sola columna** (D-490, pedido del
dueño: «quedó muy largo. Que sean tabs y con la barra de guardar siempre visible
como ahora»). Nueve solapas: una por sección, con los nombres de arriba, salvo la
última —«Vista previa»— que junta las dos que no tienen campos que cargar. La
barra de guardar sigue fija abajo.

**Desde B-814 esto describe la vista «PC», que es una de dos.** Con el interruptor
de la cabecera en «Celular» no hay pestañas: las nueve secciones van una debajo de
la otra, como antes de D-490. Todo lo que sigue en esta sección —las solapas, el
contador de faltantes por solapa— es de la vista «PC»; lo que valen las dos está
en [«Dos formas del formulario»](#dos-formas-del-formulario-y-las-elige-quien-carga),
más abajo.

Dos cosas que sostienen el rediseño, y las dos son la misma:

- **cada solapa dice cuántos campos le faltan para publicar.** Con todo apilado un
  campo pendiente se encontraba scrolleando; con nueve pestañas, ocho están fuera
  de la pantalla;
- **el enlace de la barra cambia de pestaña** antes de llevar al campo. Sin eso, un
  campo que falta para publicar y vive en otra solapa no está en ninguna parte de
  la pantalla — el mismo problema que B-184 resolvió cuando el campo estaba dentro
  de un acordeón cerrado.

Los acordeones de adentro **siguen existiendo pero ya casi no trabajan**: al entrar
a una pestaña de una sola sección, esa sección se abre. Donde el acordeón sigue
sirviendo es en la única solapa que tiene dos, «Vista previa»: cerrar el texto para
Instagram para ver el evento del calendario es una preferencia legítima, y es la
que B-193 recuerda.

**Si una parte del panel no llega, lo dice y ofrece recargar** (B-805). Vale para
las **diez** puertas de carga diferida que tiene el panel: las ocho vistas, la
subida de imágenes y el centro de ayuda. Una pestaña que quedó abierta desde antes
de una actualización apunta a archivos que el deploy ya borró: hasta el 2026-09-07
eso daba «no se pudo subir la imagen, volvé a intentar» —que manda a repetir lo
único que no puede funcionar— o directamente **dejaba el panel en blanco** al abrir
una vista. Hoy el mensaje nombra las dos causas posibles (la conexión o la pestaña
vieja) y trae el botón para recargar ahí mismo.

**La frase «lo que cargaste queda guardado» se dice en dos lugares y no en el
resto**: subiendo una imagen —que es adentro del formulario de actividad— y en el
aviso de «hay una versión nueva» cuando hay un formulario de actividad a medio
cargar. El autoguardado existe **ahí** y no en el formulario de reportes, así que
prometerlo en general sería falso justo donde más duele (es el origen de B-191). Y
se dice solo si el navegador de verdad tiene dónde guardar: en modo privado o con
la cuota llena no guarda nada.

Tampoco promete que te lo vaya a **ofrecer** al volver, aunque sea lo normal: eso
depende de la versión que cargue la próxima vez, y si el formulario cambió de forma
el borrador viejo se descarta a propósito.

Y el aviso de «hay una versión nueva» dejó de decir que recargar destruye el
trabajo, que era falso desde que existe el borrador local y era lo que hacía que
nadie recargara.

**El cargador de imágenes vive en «Qué es» desde el 2026-09-01** (B-264). Estaba en
«Opcional» —un acordeón cerrado y llamado literalmente así— y el resultado era
medible: 2 actividades con imagen sobre 42 publicadas. En «Opcional» quedaron las
etiquetas y «destacar».

**El arancel puede llevar el monto desde el 2026-09-07** (B-114, D-500). Es
opcional y **aparece solo si el arancel lo admite**: con «Gratis» sería una
contradicción y con «A la gorra» no hay precio que publicar, que en este circuito
es la mitad de los casos. Se carga en pesos y sin centavos, y se publica pegado a
la etiqueta —«Arancelado · $15.000»— en la tarjeta del listado, en la página de
detalle, en la descripción del evento de Calendar y en el texto para redes. En los
datos estructurados va sin formato, que es lo que Google muestra como precio en el
resultado enriquecido.

Cambiar el tipo de arancel a uno que no se paga **borra el monto solo**: si no, el
guardado se rechazaría por un campo que ya no está en la pantalla.

**Material** (§3.1) tiene siete formatos —libro o lectura, guía, contexto, sobre
el autor, newsletter, playlist, otro— y cuatro momentos de entrega: previo al
encuentro, al inscribirse, **durante el mes** y en el encuentro. «Durante el mes»
salió de cargar un club de lectura real (B-134) y dice algo del dominio: la
entrega no siempre es un instante, puede ser progresiva a lo largo del ciclo.

**Desde el 2026-09-02 (B-342) usa el mismo chasis que Encuentros y Dónde**
(`campos/FilasEditor.tsx`): Agregar, Duplicar, Borrar, contador y estado vacío
son iguales en las tres listas, y cada ítem tiene su `id` de cliente (no la
trampa 2 en sentido estricto —no sincroniza con Calendar— pero la misma familia:
evita que borrar una fila mueva el foco a la de al lado). El error de una fila
puntual (por ejemplo, un ítem sin título) se marca al lado del campo desde
B-197; la galería y los encuentros ganaron lo mismo el mismo día (B-341, B-343).

**Difusión → «Arrobar al publicar»** es una lista de chips: Enter o coma agrega,
Backspace borra la última, y se puede pegar una lista entera. Antes era un
`<input>` que hacía `join`/`split` en cada tecla, así que **la coma se borraba
sola en el momento de escribirla** y no había forma de cargar un segundo handle
(B-133). El espacio no separa, porque hay nombres con espacios. La misma cuenta
escrita distinto —`@CasaBrandon`, `casabrandon`— no entra dos veces, aunque se
guarda tal como se escribió: ver D-116 para por qué esto no es `TagsInput`.

Debajo, **«En el texto para redes»** tiene dos casillas (B-2176, D-1297): «No
arrobar al organizador» y «No arrobar al tallerista» (ésta solo si hay
tallerista). Sacan esa cuenta del pie del texto para publicar en esta actividad;
lo cargado en «Arrobar al publicar» sale igual. Nacen apagadas.

**Comportamientos no obvios:**

- El **slug** se deriva del título y queda **bloqueado** una vez publicada la
  actividad: cambiarlo rompe la URL y el SEO (trampa 10).
- Elegir **club de lectura** activa "es ciclo" y "tiene material", porque es
  casi siempre así.
- **«Qué se llevan»** (`incluye`, B-830) está en «Qué es», al lado del flyer, y
  **no en «Opcional»**: es información que alguien necesita para decidir si va, y
  un campo en una sección cerrada por defecto es un campo que queda vacío — la
  lección de B-264. Es el mismo widget de chips que los tags, con siete opciones
  base y «Otro». Sale a la página de la actividad y **a ninguna otra salida**:
  ni al listado, ni al calendario, ni al texto para redes (**D-580**).
- `tipo` y `plataforma` **preseleccionan la primera opción**. `arancel` **no**:
  obliga a elegir, porque su default sería "Gratis" y un taller pago sin
  corregir se publicaría como gratuito (D-16). `barrio` y `tags` arrancan
  vacíos porque no tienen opciones base.
- El checkbox **"publicar el link de la reunión"** sí tiene efecto: con él
  tildado, la URL sale en el `events.json` y en la descripción del evento.
  Arranca destildado y advierte sobre el zoombombing (D-15).
- El **punto exacto en el mapa** (`sede.geo`) es opcional: se pega el link de
  Google Maps del lugar —o un par `lat, lng`— y con eso el link del evento
  apunta al punto en vez de hacer que Google adivine por la dirección (D-46).
  Se aplica al pegar, sin apretar nada. Los links cortos `maps.app.goo.gl` no
  traen coordenadas y el campo lo dice; desde **B-45** además aparece un botón
  **«Abrir el link»** que lo abre en otra pestaña, para copiar de ahí el link
  largo. El redirect no se puede seguir desde el navegador —CORS, y la respuesta
  de un redirect manual es opaca—, así que lo sigue el navegador abriéndolo; la
  Function que lo resolvería sola es un fetcher de URLs arbitrarias y necesita su
  propio diseño de seguridad, así que sigue pendiente. El `href` no sale del
  portapapeles: lo sanea `linkCortoParaAbrir`, que fuerza `https` y verifica
  **host y camino** contra una lista blanca derivada de un solo lugar. Un
  punto lejos de Argentina no bloquea: avisa. Se puede quitar y volver a
  "sin coordenadas". Para confirmar que se cargó bien: el campo muestra la
  coordenada con un link al mapa, y la **vista previa del evento** muestra la
  ubicación y el link de Maps tal como van a salir.
  Un par con **coma decimal** ("-34,5989, -58,4392" — lo que copia una máquina
  configurada en español) tiene desde B-55 su propio mensaje: se sigue rechazando
  —con comas no se distingue si son dos números o cuatro— pero el campo dice que
  el problema es la coma y muestra la forma que sí funciona. Antes caía en «no
  parece un link ni un par de coordenadas», que era falso.
  **Los cuatro modos de fallo se miden** (B-55, `09-analitica.md`). Lo que ese
  número decidía —si vale la pena resolver los links cortos o alcanza con explicar
  mejor el campo— quedó **resuelto por el medio** en B-45: el campo no los
  resuelve solo, pero ofrece el botón que los abre, que es lo que el mensaje ya
  pedía hacer a mano. La medición sigue sirviendo para lo que queda: si aun así el
  link corto es la mitad de los fallos, ahí sí se justifica la Function.
- **«Organiza» autocompleta** contra la lista de organizadores (roadmap 1.5,
  B-2172): se escribe libre, sugiere mientras se tipea, y debajo avisa si lo
  escrito ya está en la lista —«casa brandon» es «Casa Brandon», y se usa ésa— o
  si es nuevo, en cuyo caso se suma a la lista al guardar. Lo nuevo de un
  publicador entra sin aprobar, como cualquier etiqueta suya (D-810).
  **Y avisa del relleno** (2026-10-06): «A conf», una cuenta de Instagram, el barrio o
  la ciudad, o un nombre con un `|` muestran un cartel debajo del campo con qué hacer
  (`avisoDelFormulario`, la misma regla que el aviso del tablero). No frena el guardado.
  **Y completa su contacto** (roadmap 2.6, B-2258): al elegir un organizador que ya
  existe, su Instagram y su web de las otras actividades **se completan solos** en los
  campos vacíos, con el aviso «Completamos su contacto…»; si el nombre sigue cambiando,
  lo completado se borra. Con el organizador con el que se abrió la actividad no se
  completa nada solo —abrir no ensucia el formulario—: ahí debajo dice «Sus otras
  actividades dicen …» con un botón **Completar**. Nunca pisa lo escrito. Lee
  las actividades una vez por sesión y a pedido, con la misma `listarActividades` del
  listado (respeta lo que cada rol puede ver), y elige con `contactoDeOrganizador`, la
  regla de la página del organizador.
- El **Instagram del organizador y de quien está adelante se prolija solo**: se
  pega el link del perfil —o lo que copia el botón «Compartir» de Instagram, con
  el `?igsh=` y todo— y al salir del campo queda el usuario solo, «casabrandon»
  (B-1144, D-767). No es una regla nueva: `formADocumento` lo normalizaba con el
  mismo saneador desde B-928, en silencio y recién al guardar; lo que cambió es
  que **se ve antes**. Lo que no se puede reconocer como una cuenta se deja tal
  cual y **se publica igual** — a diferencia de las cuatro guías, que ahí frenan
  el publicado. Son dos criterios para el mismo dato en el mismo panel, y el costo
  está aceptado y escrito en D-767.
- **Guardar borrador pide lo mínimo: título y dirección web.** Nada más. Todo lo
  demás —tipo, descripción, organizador, arancel, encuentros, sede— se exige
  **al publicar**, que es lo que sale al sitio y al calendario (B-183, D-120).
  Lo que sigue bloqueando en los dos niveles es lo que haría ilegible el
  documento: la fecha de cada encuentro cargado y su identificador interno
  (trampas 1 y 2).
- **La barra de abajo dice qué falta, y lleva hasta ahí.** Con pocos campos los
  nombra («Falta completar: Título, Arancel»); con muchos nombra las secciones
  con su cuenta («Dónde (2), Arancel e inscripción (1)»). Cada nombre es un
  botón: **cambia a la pestaña de esa sección** (D-490), la abre si estaba cerrada
  y scrollea hasta el campo, que es lo que faltaba —un campo rechazado que no está
  en la pantalla no está en ninguna parte (B-184, D-121)—. Cuando el borrador se puede
  guardar pero le falta algo para publicar, la misma barra lo dice en gris: es
  aviso, no bloqueo. Y **un tercer nivel, abajo de ese** (B-264): lo que conviene
  tener y no frena nada. Hoy hay uno solo —el flyer— y está redactado al revés
  que los otros dos: dice **qué se pierde** («sin imagen no entra en la cartelera
  y el link se comparte sin nada que mirar»), no qué falta.
- **«¿Ya está cargada?»: el formulario avisa un posible duplicado** (roadmap 5.4).
  Si hay una actividad **publicada el mismo día** con un título parecido —o en el
  mismo lugar, a la misma hora y con alguna palabra del título en común, o **del mismo
  organizador a la misma hora** (roadmap 2.7, 2026-10-06: la forma de los pares de
  B-2167, cargados con el título escrito distinto)—, arriba del
  formulario aparece «¿Ya está cargada? Se parece a…» con el link a la otra en el
  sitio, en otra pestaña. **Nunca frena**: dos clubes pueden leer el mismo libro el
  mismo sábado. Compara contra el `events.json` publicado —no contra la base, para no
  leer la colección entera en cada formulario—, así que solo ve lo publicado, con el
  atraso del rebuild, y lo vuelve a pedir cada 15 minutos. Para que no salte todos los sábados, el título se compara sin
  las palabras que no distinguen nada en el circuito («club», «lectura», «feria»,
  los meses, los días, las fechas y el `@handle`). La regla es
  `src/lib/formulario/duplicados.ts`; medida contra el catálogo del 2026-09-28 avisa
  en 11 pares de 415 actividades, casi todos duplicados de verdad (**B-2167**).
- **El formulario se guarda solo en el navegador mientras se escribe**, y al
  abrirlo ofrece lo que haya quedado sin guardar, con la fecha y un botón para
  descartarlo. No toca la base: es del dispositivo donde se estaba cargando, se
  borra al guardar bien, **se borra al cerrar sesión** y vence al mes (B-191,
  D-122). Es por cuenta y por formulario: la carga nueva y una copia no comparten
  el suyo.
- **Recuperar un borrador no vuelve a tildar las casillas que publican un link.**
  Si el borrador tenía tildado «mostrar el link sin inscribirse» —de la reunión o
  de un material—, al recuperarlo queda destildado y el aviso lo dice. Un valor de
  hace tres semanas aplicado sobre lo de hoy no puede publicar un link solo
  (D-124, trampa 5).
- **Una actividad tiene una galería de imágenes, no una sola** (B-167): hasta
  cuatro, cada una con su epígrafe opcional y una marcada como portada, que es la
  que va a aparecer al compartir el link. El texto que leen un lector de pantalla y
  Google sale del **título de la actividad**, no del epígrafe (D-125).
- **Las imágenes entran de dos maneras, y conviven** (DEC-7c): pegando la dirección
  de una que está en otro sitio —se ve al momento de pegarla— o **subiendo un
  archivo propio**, que va a Firebase Storage. Para subir: JPG o PNG, hasta 3 MB,
  con el rechazo diciendo cuánto pesa el archivo y cuánto es el máximo. **Al subir
  se le quitan los metadatos**, y eso no es cosmético: una foto de celular lleva las
  coordenadas del lugar donde se sacó, y muchos talleres pasan en casas particulares
  (D-131). **Se sacan con lista blanca en los dos formatos** —los chunks del PNG
  desde B-323 y los segmentos APPn del JPEG desde **B-869** (D-620)—: se conserva
  lo que cambia cómo se ve la imagen (densidad, perfil de color) y se tira todo el
  resto, incluido lo que nadie enumeró. Antes el JPEG iba por lista negra, y por
  eso una foto exportada de Google Fotos se **rechazaba** con un mensaje que le
  echaba la culpa al teléfono.
- **Y después de subirla, el servidor la optimiza sola** (B-220, **D-175**). No se
  ve ni se elige: unos segundos después de subir, una Function le vuelve a sacar
  los metadatos —esta vez del lado que no se puede saltear—, la recomprime si eso
  ahorra algo, y le deriva una miniatura para la cartelera. Tres cosas que conviene
  saber porque no se adivinan mirando la pantalla:
  - **Un PNG se convierte a JPEG**, si no tiene transparencia. Es de lejos el
    cambio más grande: el PNG más pesado del sitio pasó de 1091 KB a **34 KB**, y
    la página más pesada de 3226 KB a **184 KB**.
  - **Un JPEG que ya está bien comprimido se deja tal cual.** Medido: 29 de las 30
    imágenes de producción no ganan nada recomprimidas, y dos incluso pesarían más.
    No se pierde calidad para no ahorrar nada.
  - **El archivo publicado no es byte por byte el que se subió.** Lo dice la ayuda
    del panel; el tope de 3 MB al subir **no cambia**, así que conviene seguir
    recortando antes.
  Lo que **no** cambió: las imágenes de otros sitios no se tocan ni se descargan
  (DEC-7d). Y sigue habiendo un paso manual pendiente para las 30 que ya estaban en
  el bucket antes de la Function: `scripts/optimizar-imagenes.mjs`.
- **Si la foto trae la marca de rotación del teléfono, el panel avisa al subirla**
  (B-324). **No la rota**: se publica tal cual se la ve en el panel en ese momento.
  No es un error —la subida sale bien igual— sino el dato en el único momento en
  que darla vuelta cuesta un minuto y no una reedición: el aviso dice «rotala en
  el teléfono y volvé a subirla».

  Se lee del archivo **antes** de sacarle los metadatos, que es lo que hace que el
  aviso pueda existir: la marca vive adentro del bloque que se tira. Y el uso se
  mide (`imagen-rotada`, con el número de orientación como valor), porque es lo que
  va a decir si avisar alcanzó o si hay que rotar de verdad.

- **Duplicar no copia las imágenes subidas al panel**, solo las que son un link a
  otro sitio: la copia y el original compartirían el mismo archivo, y borrar una le
  rompería las imágenes a la otra. Lo dice la letra chica del modal de duplicar.
- **No se puede publicar con el slug propuesto para una copia** (`…-copia`).
  Guardarlo como borrador sí, porque la copia nace justamente con ese slug: el
  bloqueo es solo al publicar, porque ahí el slug queda fijo para siempre
  (trampa 10).

  **Desde B-91 la condición mira el par título+slug y no el slug solo**, que es
  como `duplicar` escribe la marca: en las dos puntas a la vez. Antes se adivinaba
  del texto del slug, así que una actividad legítima cuyo título terminara en esa
  palabra —«Taller de copia»— quedaba **imposible de publicar**, con un mensaje
  que hablaba de un sufijo que nadie había puesto. Ahora esa se publica sin
  problema, y la copia recién hecha sigue frenada.
- Las etiquetas creadas con "Otro" se persisten **en el submit**, no al
  tipearlas: abandonar el formulario no debe dejar basura en la taxonomía.
- **Y si esa persistencia falla, ahora se ve** (B-177, D-187). Son dos
  escrituras: primero la actividad, después la etiqueta nueva (D-111). La segunda
  puede fallar sola, y hasta acá el guardado se veía **exactamente igual** que uno
  perfecto. Al volver del formulario aparece una franja arriba que **nombra la
  etiqueta** que no quedó —no "alguna etiqueta", que con cinco campos de taxonomía
  no es accionable— y lleva a «Opciones», donde se crea en un clic. La actividad
  quedó guardada con ella igual: lo único que se pierde es la escritura del
  nombre, que el sitio y el calendario deducen del valor y pueden capitalizar
  distinto (D-11).
- **Cada campo de una fila de material marca su propio error** (B-197). Era la
  única familia de campos del formulario que no lo hacía: el editor recibía un
  solo error, el de la lista, así que con dos filas cargadas y una sin título el
  mensaje de la barra decía «Título del material» y no decía cuál de las dos.
  Ahora la fila lo marca en rojo, y el scroll de B-184 cae en el campo y no en el
  principio de la sección.

### Editor de sesiones

Filas dinámicas: agregar, duplicar, borrar, ordenar por fecha. Cada fila con su
`id` uuid generado al crearse.

**"Generar N encuentros"** toma la fecha y duración del primer encuentro y crea N
filas cada X días. Reemplaza la lista actual y las fechas quedan **editables una
por una**: los ciclos siempre tienen excepciones (un feriado, una semana que se
corre).

**«Horario a confirmar por el organizador»** (B-2175): una casilla por encuentro
para lo que se anuncia con el día y sin la hora —las ferias, sobre todo—. Tildada,
la fila pide solo el **día** y guarda el día entero (00:00 a 23:59 de Buenos
Aires); destildada, el inicio queda en ese día a las 00:00 y el fin vacío, para
que se cargue la hora de verdad. El sitio dice «Horario a confirmar por el
organizador» (en la tarjeta y el tríptico, «Horario a confirmar») donde iría la
hora; el JSON-LD lleva solo la fecha; el evento de Calendar, el `.ics` y el link
«Agendar» son de **día completo**; el texto para redes y el calendario del panel
tampoco imprimen la medianoche. Duplicar la fila y «Generar N encuentros» copian
la casilla del encuentro base, y una fila nueva la hereda de la anterior.

Marcar un encuentro como cancelado **no lo borra del calendario** (B-98, desvío
del §7.3): su evento queda en el calendario de quien lo tenía agendado, titulado
«CANCELADO — …» y con el motivo arriba de la descripción. Al tildar «Cancelado»
aparece el campo **Motivo (opcional)**, que es público —sale en el calendario y
en la página— y no acepta links de la reunión. Destildar la cancelación deja el
evento como estaba, con el mismo id; **borrar** la fila, en cambio, sí borra su
evento: cancelar es un aviso, borrar es una corrección. **No renumera a los
demás:** el número del evento cuenta también los cancelados (D-95), así que el
que decía "Encuentro 6 de 8" sigue diciéndolo y su evento no se toca.

### Editor de modalidades (B-224)

**«Dónde» es una lista, con la misma interfaz que los encuentros.** Cada fila es
una forma de cursar completa: el selector presencial / virtual / **«presencial y
virtual»** —así se lee desde B-175, con el mismo vocabulario que el listado, el
sitio y el evento; antes el formulario era el único que decía «híbrido»— y, según
lo que se elija, la sede o los datos de la reunión — o los dos. Así una actividad
puede darse presencial en una librería **y** virtual por Meet, que con una sede
sola no se podía decir.

Cada fila lleva además **desde cuándo y hasta cuándo** rige, las dos opcionales.
Hoy esas fechas **se guardan y no se publican en ningún lado**: qué significan
frente a las fechas de los encuentros es una decisión pendiente del dueño (B-224),
y hasta que se resuelva no salen ni al sitio ni al calendario. El resto de la fila
—la modalidad y su lugar— sí sale como siempre.

Agregar, duplicar y borrar funcionan igual que en los encuentros: el chasis es el
mismo componente (`campos/FilasEditor.tsx`), extraído para que un arreglo en uno
no haya que acordarse de aplicarlo en el otro.

**La plataforma tiene una opción «A confirmar» (B-190, D-231)**, para cuando
todavía no se decidió Zoom, Meet u otra: es una opción base más de la
taxonomía del §4, no un caso especial del formulario. El sitio público la
detecta por el **slug**, nunca por el label, y publica "Online, plataforma a
confirmar" sin inventar un nombre en el JSON-LD.

Lo que se publica cuando hay varias filas: el `events.json` lleva **la lista
entera**, el evento de Calendar nombra cada forma de cursar con su lugar, y el
filtro de modalidad del listado encuentra la actividad por **cualquiera** de
ellas. Los detalles y los tres campos derivados están en
[`03-modelo-de-datos.md`](03-modelo-de-datos.md) y en D-130.

### Vista previa del evento de Calendar

Última sección del formulario, colapsada. Se elige un encuentro y se ve cómo va
a quedar su evento: **título**, **ubicación** y **descripción completa**.

Lo arma `construirEvento` de `functions/calendario.js`, la misma función que
publica el evento (D-20): lo que se ve es exactamente lo que va a ver la gente,
con las reglas de privacidad del §5.1 incluidas — el link de la reunión solo si
se tildó "publicar el link", la difusión interna nunca, la URL del material
privado tampoco.

Tres avisos, porque son las cosas que se pasan por alto:

- **El link de la reunión va a salir** (`urlPublica` tildado): aviso destacado,
  porque el calendario es público (D-15, trampa 5).
- **El link no sale:** nota al pie de que se envía a quienes se inscriban.
- **La actividad no está publicada:** ese evento hoy no existe en el calendario
  (§7.3); la vista previa muestra cómo quedaría. Un encuentro **cancelado** de una
  publicada no avisa nada: su evento existe, y la vista previa lo muestra tal como
  lo ve la gente, con «CANCELADO» y el motivo (B-98).

Las etiquetas de taxonomía se resuelven con las opciones que el panel ya tiene
cargadas, incluidas las que se acaban de crear con "Otro" y todavía no están en
`/opciones/*` (se persisten en el submit, D-02).

Mientras haya un encuentro con la fecha incompleta la vista previa lo dice, en
lugar de mostrar un evento a medias.

### Taxonomías con autocompletado

El campo "Otro" es un input con autocompletado contra la lista existente. Si se
escribe "gor" y aparece "A la gorra", el 90% de los duplicados no llega a nacer
(§4.2). Si lo tipeado normaliza a un slug que ya existe, avisa que va a reusar
esa opción en lugar de crear una nueva.

El desplegable y el input de etiquetas usan **la misma** lógica (D-100): buscar
sin acentos ni mayúsculas y a mitad de palabra, reusar por slug, y mostrar a la
derecha de cada sugerencia cuántas veces se usó. La única diferencia visible es
que el desplegable, al entrar a "Otro", ya muestra las primeras opciones sin que
haya que escribir nada; el input de etiquetas no despliega nada hasta que se
escribe, para no tapar el formulario.

Una etiqueta nueva se guarda **presentable**: espacios de más colapsados y la
primera letra en mayúscula, sin tocar el resto (D-101). "narrativa" se guarda
"Narrativa"; "Villa Crespo" y "Club de lectura" quedan como se escribieron.

### Aprobación de etiquetas nuevas (§4.3)

Hay dos cuentas cargando actividades, así que una etiqueta que inventa una no
aparece sola en el desplegable de la otra:

| Quién | Qué ve de una opción recién creada |
|---|---|
| quien la creó | la ve y la puede elegir, marcada **"(sin aprobar)"** |
| otra cuenta | no la ve en el desplegable ni en las sugerencias |
| otra cuenta, editando una actividad que ya la usa | ve su etiqueta con "(sin aprobar)" y el valor no se pierde |
| el sitio público y el calendario | la etiqueta se muestra normal (no el slug) |

Lo que **no** cambia: la actividad se guarda con ese slug sin ninguna fricción,
y la etiqueta se sigue resolviendo en todas las salidas (una opción pendiente en
el evento de Calendar dice "Con beca parcial", no "con-beca-parcial").

Si alguien tipea en "Otro" una etiqueta que ya existe como pendiente de la otra
cuenta, el formulario avisa y **reusa** ese slug: la deduplicación del §4.2 gana
sobre la visibilidad.

**Y desde B-29 ese reuso además la aprueba**, decisión del dueño: que dos personas
escriban la misma palabra por separado es la mejor señal automática de que la
palabra existe, y hasta acá esa etiqueta quedaba en el peor estado posible —dos la
usan y ninguna la ve en su desplegable—. No se aprueba sola si no se sabe de quién
era (los documentos anteriores a que existiera la huella) ni si la reusa quien la
creó: la señal es *dos personas*, no *dos veces*.

Queda **marcada** «la usaron dos cuentas» en la pantalla de taxonomías, y eso
es lo que hace que aprobar sin revisión sea seguro: el contra —que las dos repitan
el mismo error de tipeo— se corrige renombrando o borrando, como cualquier otra. La
marca se limpia sola al renombrarla, y hay un botón **«Ya la miré»** para
confirmarla sin cambiarle nada. Aprobar es también **publicar**: la etiqueta entra
al `events.json` y a los chips del sitio aunque solo la usen borradores.

Las opciones base (`fijo: true`) están aprobadas por definición, y **las que ya
estaban cargadas antes de que existiera el campo siguen visibles** (D-26).

**Desde el 2026-08-24 esto está dormido:** por decisión del dueño las opciones
nuevas **nacen aprobadas** (D-104), así que la tabla de arriba describe la
maquinaria —que sigue entera y probada— y no lo que pasa hoy. Lo único que puede
estar pendiente es lo que se creó antes de esa decisión. Volver a prenderla es un
`false` en `upsertOpcion`.

Aprobar es una tarea de mantenimiento, no de carga: se hace desde la pantalla de
taxonomías (abajo) o con `scripts/aprobar-opciones.mjs`
(ver [`08-operacion.md`](08-operacion.md)).

### Administración de taxonomías

Pantalla propia con las cinco listas —arancel, tipo, barrios, plataformas y
etiquetas— y, por cada opción, su etiqueta, su slug, cuántas veces se usó y si
está aprobada. Es donde el §4.3 se vuelve accionable (D-102):

| Acción | Qué hace | Sobre qué |
|---|---|---|
| **Renombrar** | corrige cómo se ve la etiqueta, **sin mover el slug** | las creadas con "Otro" |
| **Borrar** | la saca de las listas | las creadas con "Otro" |
| **Aprobar** | la hace visible para las demás cuentas | las que quedaron pendientes |
| **Color** | elige con qué matiz escribe el sitio esa categoría | **los tipos de actividad, incluidas las base** |

Las opciones **base** están marcadas y no tienen acciones de identidad: son las que
puede haber cableadas en la lógica (§4.3). **El color es la excepción, y tiene que
serlo** (D-150): los siete tipos que existen son base, así que la regla dejaría la
pantalla sin nada que configurar. Lo que `fijo` protege es la identidad —el slug, la
etiqueta—, y el matiz es presentación.

**El selector ofrece doce matices con nombre, y no un color libre.** No es una
simplificación: con luminosidad y croma fijos, *cualquier cosa que se pueda elegir*
pasa AA sobre las tres superficies del sitio, así que no hay forma de guardar un
color con el que el nombre de la categoría no se lea — ni error que explicar
después. Al lado de cada tipo hay una muestra del color y la línea dice cuál es
(«color Petróleo», «color automático»).

**Sin elegir nada, el color se deriva del nombre interno del tipo.** Un tipo creado
desde «Otro» nace con color propio en vez de nacer sin color, que es el modo de
falla silencioso que el §4 tiene en todos lados. «Automático» vuelve a ese estado.

El color se ve en **la cajita de la categoría de cada fila del listado público** y,
desde B-273 (**D-153**), también en **la cajita de la cabecera de la página de
detalle**: es la misma pieza en las dos pantallas y con el mismo matiz, que es lo
que hace que quien llega desde la agenda reconozca dónde cayó. Hasta B-273 el
detalle la pintaba en azul tinta fijo y la cajita saltaba de color al navegar.

Dos avisos que la pantalla da porque son las consecuencias que no se adivinan:

- una opción creada con "Otro" y **casi sin usar** se marca "puede ser un typo",
  que es la señal de basura del §4.3;
- **borrar algo que está en uso** se confirma aparte, diciendo con qué texto van
  a quedar las actividades que la usan (el des-slug de D-11, calculado con la
  misma función que arma el evento público).

**Se abre con el botón «Opciones»** arriba del listado, que lleva al lado el
contador de opciones pendientes de aprobar (B-26).

Ese contador es un componente propio y **diferido**, y no una llamada al hook en
la cabecera, por una razón concreta: `usePendientesDeAprobacion` importa
Firestore, y la cabecera se renderiza en `AdminApp`, que está en el chunk inicial
—el que se baja para mostrar "Entrar con Google"—. Llamarlo desde ahí habría
arrastrado el SDK a ese chunk y deshecho el corte de B-09/D-51 **sin que nada
falle**: el panel seguiría funcionando, solo tardaría el doble en aparecer. Ese
error ya se cometió tres veces en este repo.

Y una advertencia que la guía repite porque se paga caro: **renombrar no arregla
un typo ya guardado.** La actividad guarda el slug, no el texto, así que
renombrar «Villa Crepso» a «Villa Crespo» deja las actividades apuntando al slug
viejo. Para eso hay que borrar la mala y volver a elegir la buena en cada
actividad.

### Mobile y tablet

El formulario es usable en teléfono:

- Campos a 16px hasta `sm`. **iOS Safari hace zoom sobre la página** al enfocar
  un input de menos de 16px y después no vuelve solo.
- `viewport-fit=cover` con `env(safe-area-inset-*)` en la barra fija de
  acciones, que si no queda debajo de la barra de gestos del iPhone.
- Blancos táctiles de 44px, solo cuando el puntero es grueso (`pointer: coarse`).
- Lo que no cabe en 360px pasa a columna.
- Teclados por campo: numérico en cupo, de URL en los links, sin autocapitalizar
  ni autocorregir en slug, handles y URLs.

Y en la otra punta, **el escritorio también es un caso** (B-620): el listado abre
columnas y usa el ancho de la pantalla, y con él el tablero y la grilla del mes
(B-621), mientras las pantallas de lectura se quedan en el ancho de lectura. Las
dos mitades son la misma idea —el ancho lo decide lo que se está haciendo— y la
tabla de qué pantalla usa cuál está en
[`src/lib/anchoDelPanel.ts`](../src/lib/anchoDelPanel.ts). El formulario es el
caso aparte: desde B-814 su ancho sale de la forma elegida, no de esta tabla.

### La versión está siempre a la vista

Al pie de las tres pantallas del panel —login, "sin permisos" y el panel mismo—
está la versión que está corriendo. Si hay una publicada distinta, lo dice y
ofrece un botón para actualizar; si el panel ya se va a recargar solo, no ofrece
el botón, porque viviría un segundo.

Si no se pudo leer `/version.json` dice **"no se pudo verificar"** en lugar de
insinuar que está al día: el caso en que ese dato importa es justamente cuando
algo falla.

Para qué sirve tenerla siempre visible: es el dato que hace accionable un
reporte. El formulario de reportes ya la manda solo, pero cuando el problema se
cuenta por WhatsApp o de palabra, tiene que poder leerse de algún lado.

### Versión y actualización automática

El panel sabe qué versión está corriendo y detecta cuando la publicada es otra.

- La versión se estampa en el build: `0.1.0+a1b2c3d` (versión del
  `package.json` + SHA corto del commit). Viaja dentro del bundle, así que
  identifica al JS que está corriendo en esa pestaña.
- `/version.json` dice cuál es la publicada. Se sirve sin cachear.
- El panel lo consulta al abrirse, **al volver a la pestaña** y cada 15 minutos
  si está a la vista, con un piso de un chequeo por minuto.

Qué hace cuando no coinciden:

| Situación | Qué pasa |
|---|---|
| No hay un formulario a medio cargar | recarga sola, sin preguntar |
| El formulario tiene cambios sin guardar | **no recarga**: aviso fijo arriba, sin botón de cerrar, que pide guardar primero |
| Se guarda el formulario con el aviso puesto | ya no hay nada que perder → recarga sola |
| Ya recargó por esa versión y sigue sin coincidir | avisa que recargar no alcanzó, en vez de entrar en loop de recargas |

El aviso muestra las dos versiones (`corriendo → publicada`): es lo que hay que
copiar en un reporte de bug.

Recargar mientras alguien completa los 30+ campos le borra varios minutos de
trabajo, y eso es peor que tener el JS viejo. De ahí que el único caso en que el
panel no decide solo sea ese.

### «No pudimos verificar tu navegador» (B-930)

Desde el 2026-09-10 App Check está exigido en Firestore: un navegador que no
consigue el token de reCAPTCHA **no puede leer ni guardar nada**, y el SDK lo
cuenta como un corte de conexión. El panel lo dice en dos lugares:

- **Al entrar.** El token se pide apenas arranca el panel, no en el primer
  guardado. Si falla, o no vuelve en diez segundos, aparece un cartel arriba
  —en el login, en «Sin permisos» y en el panel— con el triaje en tres pasos:
  recargar; probar en una ventana de incógnito sin extensiones; probar con otro
  navegador o con datos móviles. No se cierra: se va solo si el token termina
  llegando.
- **Al guardar.** El cartel rojo distingue «se cortó la conexión» (esperar y
  reintentar) de «no pudimos verificar tu navegador» (esperar no sirve). Es el
  mismo error del SDK (`unavailable`); lo que los separa es si el token llegó.

**Y el dueño se entera** (paso 3). Si el cartel sigue puesto veinte segundos con
una sesión iniciada, el panel manda una vez por carga el motivo —solo eso, sin
nada de la persona— a la Function `reportarVerificacionDelNavegador`, y la alerta
de GCP lo convierte en mail. La persona no ve nada distinto. Qué hacer con el
mail: [`08-operacion.md`](08-operacion.md) § «Un navegador del panel sin
verificar».

Con emuladores App Check no se activa, así que el cartel no puede aparecer (ni el
reporte salir). El mecanismo y el triaje completo están en
[`02-infraestructura.md`](02-infraestructura.md) § «Qué pasa si se cae».

### Ayuda y novedades del panel

**Cada pantalla del panel tiene su link** (`/admin#estadisticas`,
`/admin#estadisticas/sitio-publico`, `#publicidad`, `#faltantes`…): la barra de
direcciones cambia al moverse y se copia de ahí. Quien lo abre entra a esa sección
después de iniciar sesión, si su rol la puede ver; si no, cae en el listado. Los
formularios no tienen link, salvo **el de una actividad**
(`/admin#actividad/<id>`, con el día del calendario opcional:
`#actividad/<id>/2026-12-09`), que es como el calendario abre cada actividad en
una **pestaña nueva** (B-2250). Si el link trae el día, «Volver» lleva al
calendario parado en ese día; si la actividad no existe o la cuenta no la puede
leer, se queda en el listado. Con una actividad abierta la barra muestra su link,
y pegar el de otra con el panel abierto la abre, pasando por el aviso de cambios
sin guardar; pegar el de otra pestaña de Estadísticas estando ahí, también
(B-2256).

**Volver deja donde se estaba** (barrido de navegación, 2026-12-05): al volver de
un formulario la lista restaura su scroll (`useScrollDelPanel`, B-2255); los
filtros de las bandejas de Espacios, el hueco de «Datos que faltan» y los textos
de recordatorio ya armados del Boletín se recuerdan mientras dure la pestaña
(`useEstadoRecordado`, B-2252, B-2253, B-2256); la pestaña de Publicidad sobrevive
a abrir una campaña, que es su propia vista con aviso de salida (B-2251); y
«Volver» desde una pantalla abierta en «Para revisar» vuelve ahí (B-2254). La lista de pantallas y la lectura del hash viven en
`src/lib/enlaceDelPanel.ts`.

El calendario recuerda **el mes, el modo (mes o agenda) y el día** que se estaba
mirando: esa posición vive en el chasis (`PosicionDelCalendario`) y no en la
vista, que se desmonta al abrir un formulario (B-2250).

Botón **"Ayuda"** en el encabezado, visible en todas las pantallas. Abre una
capa —no una vista del router (D-61)— con dos pestañas: **Guía** y
**Novedades**. Al ser una capa, se puede consultar desde el formulario sin
desmontarlo y sin perder lo cargado.

En mobile ocupa la pantalla completa con su propio scroll y su safe-area; desde
`sm` es un cuadro centrado. Cierra con "Cerrar", con `Escape` y con un click en
el fondo. Mientras está abierta, el `body` no scrollea.

Con teclado, la capa **cicla el Tab sobre sus propios controles** y al cerrarse
devuelve el foco a lo que estaba enfocado antes de abrirla (B-64). Antes se salía
con Tab hacia el formulario de atrás, que sigue montado y tapado.

**Guía** — el contenido vive en [`src/lib/ayuda.ts`](../src/lib/ayuda.ts) como
data tipada, no repartido en JSX (D-62):

- Arriba y sin colapsar, los **seis avisos de lo que no se puede deshacer**: la
  dirección web que queda fija al publicar, el link de la reunión que solo se
  publica si se tilda la casilla, lo que es interno y nunca sale, cancelar un
  encuentro, pasar a borrador (borra todos los eventos) y el calendario como
  espejo de solo lectura.
- Después, un **capítulo por sección del formulario** (con el mismo título) más
  cuatro que no son secciones: el recorrido de una actividad hasta la gente, el
  listado, las listas que crecen con "Otro", el aviso de versión nueva, las
  novedades y la carga desde el teléfono. Cada capítulo dice **para qué** sirve
  la sección y lista los comportamientos que no se ven; los puntos marcados como
  "cuidado" llevan una barra de acento.
- Los capítulos de una sección del formulario tienen además **tres partes
  obligatorias** (B-62, pedido del dueño después de un caso real): el *para qué*,
  **qué sale de ahí** —al sitio, al calendario, a ningún lado— y **un ejemplo
  concreto**. El ejemplo es la parte que resuelve la duda que motivó el ítem:
  «una feria de tres días seguidos: Cuántos encuentros 3 y Cada cuántos días 1»
  contesta lo que una definición no. `tests/ayuda.test.ts` exige las tres.
- El capítulo que aparece desplegado depende de desde dónde se abrió: del
  listado abre "El listado de actividades"; del formulario, "Cómo llega una
  actividad a la gente".
- **Cada sección del formulario tiene su propio «?», y la capa scrollea hasta su
  capítulo** (B-62 lo abría, **B-795** hace que se llegue). El título de la
  sección viaja hasta la capa —no el id del capítulo, porque quien lo pasa está
  adentro del formulario y no puede importar la guía sin traerse sus ~25 kB al
  chunk inicial— y la resolución la hace la capa, que ya la cargó.

  **Abrir el capítulo no alcanzaba.** La capa arranca scrolleada arriba, y arriba
  están los seis avisos de «Lo que no se puede deshacer» más los capítulos
  anteriores colapsados: con diez capítulos, el de «Difusión» quedaba a dos
  pantallas. Se veía siempre lo mismo, así que la lectura razonable era que todos
  los «?» del formulario iban al mismo lugar — y así lo reportó el dueño.

  **Abierta desde el botón «Ayuda» del encabezado no se scrollea**, y es a
  propósito: ahí no se pidió una sección, y el lugar correcto es arriba, donde
  están los avisos. Las dos direcciones están fijadas en
  `tests/ayuda-de-seccion.render.test.ts`, que monta la capa de verdad porque lo
  que hay que verificar es qué elemento recibe el scroll.

**No duplica la ayuda de campo.** Los textos cortos de un campo puntual siguen
en la prop `ayuda` de `Campo`, al lado del campo. La guía es el *para qué* y lo
que no se ve.

**Novedades** — [`src/lib/novedades.ts`](../src/lib/novedades.ts), en el repo y
desplegado con el build (D-63). Es el changelog traducido a "qué podés hacer
ahora que antes no podías": lo más nuevo arriba, con la fecha, dos frases y
dónde está en el panel. No es `CHANGELOG.md`, que es técnico y no le sirve a
quien carga actividades.

Lo no leído se marca por navegador (D-64): se guarda el id de la última novedad
vista y el botón "Ayuda" muestra un número con las posteriores. Sin marca
guardada (primera vez, navegador nuevo) **todo cuenta como nuevo**, que es la
invitación a leer la lista completa. Con una marca que ya no existe en la lista,
no avisa nada: preferimos perder un aviso antes que gritar novedades ya leídas.

El aviso es solo ese número. No hay ventana que se abra sola ni cartel que haya
que cerrar: se apaga al abrir la pestaña de novedades una vez. Si el navegador
no permite guardar datos (ventana privada), el número reaparece en la próxima
visita y nada se rompe.

El número se cuenta sobre [`src/lib/novedadesIds.ts`](../src/lib/novedadesIds.ts),
que son solo los ids en el mismo orden, y no sobre `novedades.ts`: el botón está
en el chunk inicial del panel —se ve antes del login— y el texto de las
novedades (~21 KB gzip) solo hace falta al abrir la capa, que es diferida
(B-1961). Por eso **una novedad nueva suma su id también arriba de
`NOVEDADES_IDS`**; `tests/novedadesIds.test.ts` falla nombrando el que falta, y
`tests/bundle-panel.test.ts` falla si `novedades.ts` vuelve al chunk inicial.

**Quién lo mantiene:** la regla de proceso está en
[`05-patrones.md`](05-patrones.md) — un cambio que se nota al usar el panel
entra en `novedades.ts`, y un comportamiento que no se adivina entra en
`ayuda.ts`, en el mismo commit. `tests/ayuda.test.ts` falla si el formulario
tiene una sección sin capítulo, así que una sección nueva no puede quedar sin
ayuda.

### Reportar bugs y sugerencias

Botón "Reportar algo" en el encabezado del panel. El formulario pide:

| Campo | Detalle |
|---|---|
| Tipo | "Algo no funciona" o "Se me ocurre algo". Ordena el resto del formulario |
| En una línea | el título del issue |
| Qué pasó / la idea | el cuerpo |
| Cómo se repite | opcional, solo en un bug |
| Cuánto molesta | solo en un bug: me bloquea / molesta / es un detalle |
| Dónde estabas | se pregunta, no se deduce: el problema suele pasar en la pantalla anterior |
| Actividad | opcional, para referenciar una actividad concreta |

Además se manda solo, sin preguntar: navegador, tamaño de ventana, ruta, **zona
horaria** (sin la zona un bug de fechas no se diagnostica — trampa 1) y la
**versión del bundle** que estaba corriendo (`VERSION_APP`, `0.1.0+<sha>` más la
fecha del build): con ese string el dueño rebuildea el código exacto contra el
que se reportó, y si el árbol estaba sucio al buildear la versión lo dice.

**Qué pasa después.** El panel escribe en `/reportes/{id}` y la Cloud Function
`reporteAIssue` crea un issue en `benoffi7/agenda-literaria` con el PAT en
Secret Manager: el token nunca está en el panel (§5.4). El número de issue vuelve
al documento y aparece en la lista "Últimos reportes" un segundo después, sin
recargar.

Estados que muestra la lista: *guardado, creando el issue…* → *en GitHub* (con
link al issue) o *no se pudo publicar* (con el motivo). El reporte queda guardado
en Firestore pase lo que pase con GitHub (D-31).

**Reintentar (B-31).** Un reporte en *no se pudo publicar* tiene un botón
**Reintentar**: lo vuelve a poner en cola y la Function lo toma de nuevo, con los
intentos a cero. La lista se mueve sola de un estado al otro. Conviene arreglar
antes la causa —token vencido, permiso, repo mal escrito— o vuelve a fallar.
Solo aparece en ese estado: en cualquier otro el reporte está en cola, en vuelo o
ya publicado, y "reintentar" significaría un segundo issue del mismo reporte
(D-101).

**Solo se muestran los abiertos (B-580).** La lista "Últimos reportes" arranca
mostrando solo los que no se marcaron resueltos; un toggle **«Ver resueltos»**
los vuelve a traer sin ocultar los abiertos. Cada reporte tiene su botón
**Marcar resuelto**, que pasa a **Reabrir** una vez tildado — no depende del
estado de envío a GitHub: se puede cerrar un reporte que todavía está en cola.
`resuelto` lo decide un admin a mano, nunca se deriva de que el issue se haya
cerrado en GitHub (D-310): esa sync se evaluó y se descartó (B-30).

**El repo es público, así que el issue también.** El formulario lo dice, el issue
**no** lleva el mail ni el uid de quien reportó (D-32), el texto libre pasa por un
filtro que tapa mails, links de reunión, **teléfonos y handles** (D-33, y las dos
últimas desde B-843: son las otras dos vías de contacto de una propuesta, y la
bandeja vive al lado de este botón), y el título de la actividad
referida se copia solo si ya está publicada. El detalle sin recortar y quién lo
cargó quedan en Firestore.

**Limitación:** las respuestas del dueño se leen en GitHub. El panel todavía no
las trae de vuelta (B-30), y tanto el formulario como la lista lo aclaran.

### El correo semanal — «Correo» (B-1230)

Botón **«Correo»** en el encabezado del listado, al lado de «Opciones» y
«Estadísticas», y **solo para el admin** (`PERMISOS` de
[`src/lib/rolDelPanel.ts`](../src/lib/rolDelPanel.ts)): mandar el correo es decidir
qué se le anuncia a la lista entera, y esa autoridad es la que el publicador no
tiene. La vista se titula **«Correo semanal»**.

**Qué hace.** Arma el borrador del correo de los **siete días corridos desde hoy** y
lo deja listo para pegar en Mailchimp: el asunto (que dice el número de encuentros,
porque es lo que hace que se abra), el texto de vista previa de la bandeja, la lista
de lo que va a decir —agrupada por día, con el horario, la categoría, el lugar y el
arancel de cada encuentro— y **dos cajas para copiar**: el cuerpo en HTML y el
cuerpo en texto plano.

**Arranca por las recomendadas** (roadmap 4.2). Arriba de los días va un bloque
«Recomendadas de la semana» con hasta **tres** actividades marcadas «Destacada» que
tengan un encuentro en los siete días, en orden de fecha y con el día adelante. Ese
encuentro sale de la lista por día para no decirlo dos veces; si la destacada tiene
otro esa semana, sigue en su día, y las destacadas que no entran en las tres siguen
en el suyo. El texto de vista previa de la bandeja arranca por ellas. Sin ninguna
destacada con fecha en la semana, el correo es el de siempre y la vista previa lo
dice. **Lo que decide qué va arriba es la marca «Destacada» de cada actividad**, la
misma que usa el sitio: se elige desde el formulario, no desde el correo.

**Y lo de redes, en la misma pantalla** (roadmap 4.1, «el lunes de difusión»). Abajo
del correo, un bloque «Para redes» con:

- **el posteo de la semana** —«Esta semana en la agenda: N encuentros»—, con las
  mismas filas que el correo, las recomendadas arriba y la agenda al final. Sale del
  mismo borrador, o sea del índice publicado, y **no lee la base** (D-801). Si no
  entra en los 2200 caracteres de Instagram se corta al final y dice «…y N más en la
  agenda»;
- **la imagen de la semana** (roadmap 4.3), para el feed (1080 × 1350, hasta 4
  encuentros) o la historia (1080 × 1920, hasta 7): «Esta semana en la agenda», el
  rango, una fila por encuentro con día, hora, título y lugar, y `agendaleh.ar`. Se
  dibuja en un `<canvas>` del navegador con las tipografías del sitio y los colores
  leídos de sus variables CSS, y se baja como PNG para subirla a mano; no se publica
  sola. Si sobran, entran primero las recomendadas; lo que no entra se dice («y N más
  en la agenda»), contado sobre lo que se dibujó. Qué entra y cómo se parten los
  títulos: `lib/imagenDeLaSemana.ts`. Desde D-1278 hay además una placa por
  actividad y una por efeméride, con las mismas piezas (ver «Las placas para
  Instagram»);
- **los recordatorios, día por día**: cada encuentro de la semana con un botón
  «Armar recordatorio» que lee **esa** actividad y arma el mismo texto que da su
  formulario —con los arrobados y el canal de inscripción—, para el encuentro de ese
  día aunque sea el tercero de un ciclo. La lista sale del índice; el texto, de
  `construirTextoRedes`. Lo arma `src/lib/difusionDeLaSemana.ts`. Al lado, «Cancelar o
  cambiar» abre el formulario de esa actividad en ese encuentro —la sección
  «Encuentros», con el foco en su fecha— y al guardar vuelve al correo (roadmap 2.8):
  no escribe nada por su cuenta, cancelar pasa por el guardado de siempre;

**Siete días corridos y no la semana calendario.** Un correo que sale el miércoles y
abarca de lunes a domingo habla de dos días que ya pasaron y calla los dos
siguientes. Es la misma decisión que el tríptico de la home tomó con sus ventanas
(B-600).

**No manda nada** (**D-800**). Se copia y se pega: este repo no tiene una credencial
de Mailchimp y no la va a tener, que es la continuación exacta de la decisión de
B-847 sobre el formulario de alta. Y la curaduría sigue siendo de quien escribe —
lo que se automatiza es el bloque de datos, que es lo aburrido y lo que se equivoca.

**Es la única pantalla del panel que no lee Firestore.** El borrador se arma con el
`/events.json` publicado (**D-801**), o sea lo que el sitio ya muestra: lo que se
anuncia y lo que se puede abrir son por construcción la misma lista, y ningún campo
del §5.1 está en la mano del módulo. El costo es que el borrador está tan fresco
como el último build, de dos a siete minutos (§8), y la pantalla **lo dice** con la
fecha de generación: una actividad guardada recién todavía no está ahí.

**Cuando no hay nada, no hay borrador.** Si en los siete días no hay un solo
encuentro publicado, la pantalla lo dice en vez de mostrar un correo vacío — que es
lo que [`/suscribirse`](../src/lib/boletinDelSitio.ts) promete en HTML indexado: la
semana que no hay nada que valga la pena, no sale.

**Avisaba que todavía no había a quién mandárselo** mientras `LISTA_DE_CORREO`
fuera `null`. Desde **B-1231** la lista existe y ese aviso quedó dormido: la
condición (`LISTA_DE_CORREO === null`, `src/components/admin/BoletinPanel.tsx`) no
se cumple más. **No se borró** — es lo que tiene que volver a aparecer el día que
la cuenta de Mailchimp cambie y la constante vuelva a `null`, que es el mismo
motivo por el que el orden de B-780 quedó escrito y no solo ejecutado.

### El tablero — «Estado del catálogo» (B-370)

> **Solo lo actual o futuro** (decisión del dueño, 2026-12-03): «lo que pasó ya no
> sirve arreglarlo». Todo el tablero —los números de arriba, los porcentajes, los
> repartos y los avisos— cuenta las actividades con algún encuentro por venir (o
> sin encuentros cargados todavía). Las publicadas de siempre quedan solo como
> cifra de contexto (`publicadas.historicas`). Afecta también a la foto mensual del
> catálogo desde diciembre de 2026: la serie anterior contaba todo.

Botón **«Estadísticas»** en el encabezado del listado, al lado de «Opciones» y
«Propuestas», y **solo para el admin**: el publicador no lo ve (`PERMISOS` de
[`src/lib/rolDelPanel.ts`](../src/lib/rolDelPanel.ts)), y no es solo una decisión
de pantalla — la segunda pestaña lee `/sistema/*`, que su rol tiene cerrado. El
botón dice «Estadísticas» y la vista se titula **«Estado del catálogo»**: el
nombre largo es el que dice de qué se trata, y es el que usa esta sección.

**Por qué el tablero arranca por el catálogo y no por las visitas.** El pedido era
«una opción para ver estadísticas del sitio», y el hecho que lo reordenó es que el
sitio público no medía nada: no había una sola visita que mostrar. Lo que sí había
era el catálogo, y agrupado contesta tres de las diez preguntas de
[`16-analitica-del-sitio.md`](16-analitica-del-sitio.md) —qué se ofrece, qué de eso
no se puede usar, y qué está incompleto—, que son justo las que se convierten en
trabajo del día siguiente. El criterio completo está en el § 8 de ese documento.

Va a **todo ancho** (B-621), como el listado y el calendario: un tablero de
gráficos es el caso puro de lo que se recorre de un barrido. La tabla de qué
pantalla usa cuál ancho está en
[`src/lib/anchoDelPanel.ts`](../src/lib/anchoDelPanel.ts).

**Dos pestañas, y no una página larga** (B-501, B-502, **D-271**): «El catálogo»
—lo que hay cargado, que se mide desde el primer día— y «El sitio público» —cómo
se usa, que durante un mes no tuvo un solo número—. Apiladas competían por el
primer scroll. Son pestañas de verdad y no rutas: el tablero es un island
`client:only`, así que sobra JavaScript para el patrón de pestañas de WAI-ARIA con
activación automática —las flechas mueven el foco **y** cambian de pestaña en el
mismo gesto, `Home`/`End` van a los extremos, y Tab entra una sola vez, a la
activa—. Es la misma familia que el menú del listado y que la capa de ayuda.

#### La pestaña «El catálogo»

**No agrega ninguna consulta.** Lee el catálogo con la misma `listarActividades()`
que usa el listado y lo agrupa en memoria; no hay una colección de agregados ni un
contador que mantener. El cálculo entero es puro y vive en
[`src/lib/estadoDelCatalogo.ts`](../src/lib/estadoDelCatalogo.ts) — la pantalla
solo acomoda, que es el mismo corte que `tarjetaDelPanel.ts` hace del listado.
**El reloj se congela al montar**, así que «lo que queda por pasar» no puede
cambiar entre dos renders del mismo tablero.

**Y no mide a nadie.** Nada de esta pestaña sale del navegador del admin, y la
pantalla lo dice en su primera línea. Lo único que se mide es que el tablero se
abrió — ver «Analítica del panel», más abajo.

Con el catálogo vacío no dibuja nada: dice que cuando haya actividades va a
aparecer qué se está ofreciendo y qué le falta.

**Arriba, cuatro números**: actividades, publicadas, encuentros por venir y
encuentros **en los próximos 30 días**. Los encuentros son los que de verdad
pueden pasar: no cuentan los cancelados ni los de una actividad cancelada.

**Después, los avisos, y van primero porque son lo accionable.** Un tablero que
abre con gráficos y esconde «hay tres publicadas a las que no se puede entrar»
tiene el orden al revés. Son siete clases, ordenadas **por gravedad y no por
cantidad** —arriba lo que le hace perder algo a alguien de afuera, abajo lo que
nos hace perder algo a nosotros— y solo aparece la que tiene al menos una
actividad:

| Aviso | Qué cuesta que pase |
|---|---|
| Publicadas con la inscripción ya cerrada y encuentros por venir | el sitio las sigue ofreciendo: alguien va a escribir y no va a poder entrar. **Estar completa no cuenta** como inscripción cerrada — mostrar el canal con el cupo lleno es lo que B-97 decidió, porque siempre hay lista de espera y las bajas existen |
| Publicadas con un lugar que no cierra (roadmap 5.3) | el barrio, la ciudad y la provincia se contradicen —una provincia como barrio, CABA con otra ciudad, un barrio cargado fuera de CABA—: el sitio muestra un lugar equivocado y la actividad no aparece al filtrar por el de verdad. Mira **cada** fila de «Dónde» y solo las que tienen fecha por venir (B-1124: lo pasado no se corrige). **No** señala lo incompleto —una sede porteña sin barrio—, que no contradice nada. La regla es `geografiaQueNoCierra` (`geografia.mjs`) |
| Publicadas con un organizador que no es un organizador (B-2178) | «A conf», «Buscando», una cuenta de Instagram (`@…`), el barrio o la ciudad de su propia sede, o un nombre con caracteres que no van (`\|`): la ficha no dice quién la hace y el organizador sale con página propia. Solo las que tienen fecha por venir. La regla es `organizadorDeRelleno` (`src/lib/organizadorDeRelleno.ts`), una lista cerrada a propósito: no adivina un nombre cortado |
| Publicadas sin imagen | no aparecen en la cartelera, y el link compartido sale con la imagen genérica del sitio |
| Publicadas sin etiquetas | están en el sitio pero no se encuentran filtrando por etiqueta |
| Publicadas con una descripción muy corta | menos de **80 caracteres**: el resultado en Google queda flaco, y es lo que decide el clic |
| Publicadas con una web del organizador que no enlaza (B-813) | está cargada **y no sirve**: la página la muestra como texto, el JSON-LD no emite `organizer.url` y el texto para redes tampoco la enlaza. `organizador.web` es texto libre, así que nada lo frena en la carga |
| Sin publicar y sin tocarse hace más de **30 días** | es trabajo ya hecho que no está rindiendo: publicalo o descartalo |

Cada aviso trae **la lista de las actividades señaladas, por título y en orden
alfabético**, y cada título es un botón que abre esa actividad en el formulario; al
salir se vuelve **al tablero y no al listado**, porque lo más probable es que haya
más de un aviso para atender en la misma sentada. Un aviso sin salida no se
atiende. Desde `xl` los avisos se reparten en dos columnas (B-621): a 1600px en una
sola, la tarjeta queda con más blanco que texto.

**No hay un aviso de «ya pasó y sigue publicada»**, y no es un olvido: se probó, se
reformuló y se sacó del todo (**D-273**). Listaba toda publicada sin fecha futura,
o sea el archivo entero, que sólo crece; para la mayoría no hay ninguna acción, y
el caso que sí la tiene —un ciclo que vuelve y necesita fechas nuevas— no se
distingue del resto con los datos que hay. Lo que quedó es la cobertura «con
encuentros por venir», que dice lo mismo sin crecer.

**«Lo que se publica, completo o no»** — cuatro coberturas sobre las publicadas,
cada una con su número, su porcentaje, una barra decorativa y, cuando falta alguna,
qué se pierde: con imagen, con etiquetas, con descripción suficiente y con
encuentros por venir.

**«Lo que Google puede mostrar»** (B-813) va debajo de esas cuatro, y **son
proporciones y no coberturas** — la distinción es si hay una acción pendiente
detrás: «8 de 20 sin imagen» la tiene, «12 de 20 piden inscripción» no. Son tres
—dicen quién la da, con web del organizador, y aranceladas con el monto cargado— y
salieron de los cuatro avisos del informe «Eventos» de Search Console que **no**
eran un defecto del markup: el código los emite cuando el dato está cargado
(B-731), así que lo que falta es la carga. Listarlos como pendientes sería **D-273
otra vez** — 65 de 68 publicadas sin tallerista no es una lista de trabajo, es el
catálogo con otro nombre, y casi ninguna entrada tiene algo que hacer (un club de
lectura no tiene tallerista, la mitad de los organizadores del circuito no tiene
web, y una arancelada «a convenir» es legítima, porque B-114 dejó el monto opcional
a propósito). Son **tres y no cuatro** porque la imagen ya es la primera cobertura
de arriba, y repetirla sería una segunda derivación de la misma pregunta. La del
monto **se reparte sobre las que admiten monto**, no sobre todas las publicadas:
gratis y a la gorra no lo llevan, así que contarlas como «sin precio» sería el
denominador equivocado.

**Las tres de inscripción** (B-703) cierran el bloque, y solo si alguna publicada
la pide: cuántas piden, cuántas de ésas declaran cupo y cuántas están completas.
**Tampoco son un gráfico**: son tres preguntas de sí/no independientes y no las
partes de un todo — una torta sobre ellas sumaría porcentajes que se solapan (una
actividad puede estar en las tres) y dibujaría más de una vuelta.

**«Qué hay cargado» — cuatro repartos, cada uno con torta o lista** (B-700, B-701,
B-702): por estado, por tipo, por arancel y por barrio. El toggle es por reparto y
**se recuerda en el navegador** (`agenda:grafico:*`), porque la preferencia es de
quien mira: alguien que lee con lector de pantalla no quiere elegir «lista» cuatro
veces cada vez que abre el tablero. Lo que se guarda es el nombre del reparto y la
palabra `torta` o `lista` — una marca, no contenido (§5.1), y por eso sin la huella
del admin en la clave.

- **La lista no es un modo degradado de la torta: es su alternativa accesible.**
  Un `<svg>` de cuñas no lo lee un lector de pantalla ni se puede copiar, y la
  lista contesta mejor «cuántas exactamente», que es lo que un tablero de
  programación pregunta más seguido. La torta contesta la otra: la proporción de un
  vistazo. Como ninguna gana siempre, se elige.
- **De los cuatro, el de barrio es el único que arranca en lista** (la torta
  sigue a un clic): el circuito porteño tiene veinte barrios, así que la torta
  mostraría «las cinco primeras y el resto», que contesta menos que la lista
  entera. Cuenta **solo lo presencial**, sale de todas
  las filas de «Dónde» —no del `sede` derivado, que es «la primera fila que tenga
  sede»— y una actividad en dos barrios cuenta en los dos, pero una sola vez por
  barrio aunque tenga dos filas ahí.
- **Cada reparto dice sobre qué todo reparte**, siempre, y es obligatorio por firma
  del componente: «sobre 47 formas de cursar ofrecidas», no «sobre 40 actividades».

**«Por forma de cursar» va abajo y también arranca en lista** (B-224). Es el único
reparto donde una actividad cuenta en más de una tajada —cuenta en **cada** forma
que ofrece, así que las cantidades suman más que el total— y una torta que dibuja
«47 formas» al lado de tres que dibujan «40 actividades» invita a compararlas, que
es justo lo que no se puede hacer; la lista dice el número sin sugerir esa
comparación. El toggle está igual, como en todos: lo que cambia es con qué abre. Al lado, en una frase: cuántos ciclos, cuántas actividades
sueltas y cuántos encuentros cargados en total. **Ciclos contra sueltas se queda
como frase y no pasa a gráfico**: son dos categorías, y una torta de dos cuñas no
dice nada que «12 ciclos y 28 sueltas» no diga mejor y en menos lugar.

**La torta está dibujada a mano**, en
[`src/lib/tortaDelPanel.ts`](../src/lib/tortaDelPanel.ts), y no con una librería:
el panel tiene un corte de bundle que se sostiene sobre el grafo de imports (B-09) y
una librería de gráficos son 50-200 kB para dibujar cinco cuñas, que acá son veinte
líneas de aritmética —y testeables, que es lo que ninguna librería da—. Es el mismo
precedente que la flecha del `select`, que es un triángulo de tres bordes y no un
paquete de iconos. Lo que el módulo decide:

| Qué | Cómo |
|---|---|
| El todo | **la suma de las tajadas, nunca «la cantidad de actividades»** — la función que arma las cuñas no recibe ningún total, así que no hay forma de pasarle uno equivocado y dibujar 117 % de circunferencia |
| La cola | **con siete categorías o más** se dibujan las cinco primeras y el resto se junta en **«Otras N»**, conservando la suma: a partir de la sexta cuña la etiqueta ya no entra al lado y el ojo deja de comparar áreas. Con seis se dibujan las seis — solo agrupa si la cola tiene al menos dos, porque esconderle el nombre a una sola no gana ni una cuña de legibilidad, y el catálogo chico de seis barrios es el caso más frecuente |
| El orden | por cantidad, y alfabético para desempatar, **calculado ahí y no heredado del reparto**: sin el desempate, dos categorías con la misma cantidad quedan en el orden en que llegaron y la torta se reordena sola entre dos recargas |
| El color | de `colorDeTipo` (**D-150**) para todos los repartos y no solo el de tipo: es la misma función que pinta la categoría en el sitio público, con su piso de contraste ya verificado, así que el mismo valor se ve igual en las dos puntas. «Otras N» va con una tinta con nombre, porque no es una categoría sino la ausencia de una |
| El porcentaje | `<1 %` y no `0 %` para una tajada que existe: redondear a cero una categoría con actividades adentro es afirmar que no tiene ninguna |

La torta lleva `role="img"` con el reparto entero escrito en el `aria-label`, así
que no es un callejón sin salida para un lector de pantalla ni antes de tocar el
toggle, y las cuñas van separadas por un filete del color del papel — dos barrios
con matices derivados de slugs parecidos pueden caer a pocos grados uno del otro.

#### La pestaña «El sitio público»

**Arriba de todo, «Las visitas en el tiempo»** (B-2236): un gráfico de líneas con
tres selectores en una fila —qué mirar (visitas, páginas vistas o gente nueva),
el período (7, 30 o 90 días, 12 meses o todo el histórico) y de a cuánto (por día,
por semana de lunes a domingo, o por mes)—, el total del período con su promedio por
día, el número de cada punto al pasar el mouse o con las flechas del teclado, y
«Ver los números» con la tabla entera. Una semana o un mes que el período corta, o
que todavía no terminó, va con el punto hueco: suma menos días. «Por mes» no se
ofrece en 7 días ni en 30, porque sería uno o dos puntos. No hay «personas por
semana»: sumar las personas de cada día cuenta dos veces a quien vuelve, así que la
serie guarda solo lo que se puede sumar. Los datos son de `/sistema/analitica-serie`
(una lectura más, en paralelo con el resumen, al abrir la pestaña); sin serie, el
gráfico dice que aparece después de la próxima corrida. Es SVG propio, sin librería,
y la lógica de rango y agrupación vive pura en `src/lib/serieDelSitio.ts`.

Lo que se lee acá lo escribe una Cloud Function una vez por día en
`/sistema/analitica-sitio` (B-374, B-373); el panel hace **una** lectura, y la hace
**al abrir la pestaña**, no al montar el tablero: la pestaña por defecto es la del
catálogo y la mayoría de las visitas no la necesita. Una vez pedida queda, porque el
documento no cambia hasta el día siguiente. Un fallo de red o un permiso denegado se
leen igual que «todavía no hay documento»: esta pestaña no puede romper el panel.

**Nació como andamiaje honesto, y esa decisión no cambió** (**D-272**): cuando no
hay datos, no se inventa ninguno. Lo que sí cambió cuando la Function existió es
que ahora dice **por qué** está vacía — cuatro situaciones con cuatro acciones
distintas, y por fuente (Google Analytics y Search Console van por separado):

| Situación | Qué dice |
|---|---|
| Nunca llegó un resumen | la lectura corre una vez por día; si la función se acaba de desplegar, aparece mañana |
| Falta un paso de consola | **cuál** falta, y que los pasos están en `16-analitica-del-sitio.md` |
| La fuente devolvió un error | el motivo, y en la tinta de acento |
| Contestó y todavía no hay volumen | los números están en cero de verdad, no falta nada |

Un «no hay datos» sin decir por qué obliga a adivinar entre desplegar una Function,
cargar una variable de entorno, revisar un permiso y esperar. Al pie, cuándo se
calculó el resumen.

Con números, la pestaña muestra tres bloques:

- **«Para ofrecer a un anunciante»** — visitas, personas y vistas de página, más
  las tres que sumó B-800: gente nueva, cuánto se quedan y sesiones con
  interacción. Cada una con su variación contra los 28 días anteriores, o **«sin
  comparación todavía»** cuando no hay ventana anterior con qué comparar — que no
  es lo mismo que «0 %», y es el estado del primer mes entero de medición. Las tres
  de B-800 se dibujan **una por una**: una propiedad de GA4 puede contestar las
  primeras y no éstas, y en ese caso la fila no aparece, en vez de mostrar un cero
  que no midió nada. Debajo, tres rankings con la misma barra del catálogo: las
  páginas más vistas, de dónde entra la gente y con qué aparato.
- **«Para mejorar el sitio»** — los eventos propios del sitio, uno por fila, con su
  nombre en castellano y qué mide cada uno. **Un cero se escribe, no se esconde**:
  «cero clics de inscripción» es un dato, y una fila ausente se confunde con un
  enganche roto. Cuando todavía no hay datos, las filas se derivan del
  **vocabulario real de eventos** y no de una lista escrita al lado, así que el
  evento que se agregue mañana no puede aparecer en la pantalla con datos y faltar
  en la vacía.
- **«Se miran y casi no generan mensajes»** (roadmap 3.2) — las actividades con más
  vistas y menos clics en «inscribirse», **comparadas entre sí**: clics por vista de
  cada una contra la mediana de las demás, solo entre las que tienen 30 vistas o más
  en los 28 días, y nada si son menos de tres (la pantalla dice cuántas hay). Las
  que quedan por debajo de la mitad de la mediana van marcadas: ahí conviene revisar
  la descripción, el precio o cómo anotarse. **Cada actividad se nombra por su
  título** y no por su ruta (2026-10-06, `tituloDeRuta`, con la lista que el panel ya
  cargó), igual que «Las páginas más vistas». Sale de un informe de GA4 más
  (`conversion`: página × evento, solo `/actividad/…`); la cuenta la hace
  `comparacionDeConversion`.
- **«¿Google nos encuentra?»** (B-373) — de Search Console, que no usa cookies ni
  JavaScript. Dice los clics y las apariciones **sumando las diez búsquedas más
  frecuentes, no todo el sitio**, y lo aclara en la misma frase; debajo, dos tablas
  con clics, apariciones, CTR y posición: con qué se nos busca y qué páginas
  rankean. Cada tabla scrollea sola, porque una consulta larga o una URL entera
  empujarían el ancho del panel entero en el teléfono.

**La fila de «filtros que no encuentran nada» dice cuántas veces y, desplegada, cuál
filtro fue** (B-798, D-1271). «Ver qué filtro fue» lista hasta diez combinaciones de
filtro y opción, de más a menos veces, con el nombre del filtro en castellano («Arancel
· a-la-gorra», «Texto del buscador») y nunca lo que alguien tipeó. Solo aparecen
opciones que existen en el sitio: una escrita a mano en la URL no llega (B-2161). «Sin filtro
identificado» junta los ceros que ningún filtro solo explica con los eventos de antes
del 2026-09-25, cuando se registraron las dimensiones en GA4, y la pantalla lo aclara.
Un documento del resumen sin desglose deja la fila como antes, sin desplegable.

**Arriba de los números ya no hay ningún párrafo explicativo**, y también es de
B-798: la pestaña llegó a tener cuatro —de qué es, desde cuándo hay datos, de dónde
salen y cuándo se recalculó— y los sacó el dueño el 2026-09-07 mirando la pantalla
publicada. El nombre de la pestaña ya dice de qué es, y una explicación de la
pantalla que se está mirando envejece mal: la lee cien veces la misma persona, que
después de la primera ya sabe. Nada de lo que calificaba esos números se perdió — la
comparación que no se puede hacer sigue diciendo «sin comparación todavía», los
cuatro estados vacíos siguen abajo, y el «desde cuándo» sigue en el dato.

#### Cuándo pasan las cosas

Al final de «El catálogo» (B-1081, sobre B-704, B-705 y B-706,
[`src/lib/ritmoDelCatalogo.ts`](../src/lib/ritmoDelCatalogo.ts) y
`src/components/admin/estadisticas/Ritmo.tsx`), la pregunta que un listado no
contesta nunca: **cuándo**. Un mapa de calor de las ocho semanas que arrancan el
lunes en curso —una tabla de siete columnas, porque **los huecos son el dato**—, con
el número escrito en cada casillero, los días de esta semana que ya pasaron apagados
y hoy recuadrado; arriba, en texto, cuántos días no tienen nada y qué semanas quedan
sin nada por venir. Al lado, el reparto por día de la semana y por franja horaria
—mañana, tarde y noche, con los cortes del circuito: un taller de las 19 es de
noche— sobre **todos** los encuentros por venir, que suman exactamente el número del
encabezado.

Cuentan los mismos encuentros que la grilla del mes: ni cancelados ni de una
actividad cancelada, y los borradores sí, porque ocupan una fecha. Con un máximo de
uno o dos por día no hay escala —el color dice solo si hay o no hay, y la pantalla lo
aclara—, y sin encuentros en la ventana no se dibuja una grilla de ceros. La tabla es
también el equivalente para un lector de pantalla: encabezados de fila y de columna,
y cada celda dicha en palabras (D-1005, D-1006).

### La bandeja de propuestas

Botón **«Propuestas»** en el encabezado del listado, con el número de las que
esperan decisión al lado (B-830, paso 7 de la tajada 1). Es la contracara del
formulario público `/proponer`, que **ya está escrito y todavía no se anuncia**
(paso 9, ver más abajo): hoy la colección `/propuestas` solo la puede escribir un
admin, porque la escritura anónima espera que App Check esté exigiendo (B-836a).

El aviso «¿Ya está cargada?» (roadmap 5.4) también sale al convertir una propuesta:
convertir abre el mismo formulario, así que si la propuesta se parece a algo ya
publicado el mismo día, el aviso aparece antes de guardar.

> ⚠️ **Eso ya no es así desde el 2026-09-11 (B-896), y la mitad del flyer nunca
> lo fue del todo.** El `create` anónimo de `/propuestas` en Firestore se abrió
> con App Check exigido en `firestore.googleapis.com` (paso 2). El flyer **no**
> espera a nada: no va a Storage desde el navegador sino a la callable
> `subirFlyerDePropuesta`, y `storage.rules` para `propuestas/` quedó en
> `create: if false` (paso 1) — ver «Proponer una actividad» más abajo. El
> párrafo queda como estaba escrito. B-908.

Cada propuesta se muestra entera —lo que escribieron, las fechas, el lugar, el
arancel, qué se llevan— y con **el contacto de quien la mandó arriba de todo**,
que es lo que hace que la bandeja sirva: sin forma de repreguntar, la mitad de las
propuestas quedan a medias. Ese contacto es interno, no viaja a ninguna salida y
no entra al formulario de actividad.

**Los cuatro movimientos posibles, y son solo cuatro:**

| Acción | Qué hace |
|---|---|
| **Convertir en actividad** | abre el formulario de siempre prellenado, en borrador |
| **La estoy mirando** | la marca `en-revision` para que el otro admin no la duplique |
| **Rechazar** | pide un motivo interno, opcional |
| **Reabrir** | vuelve una rechazada a la cola |

**No se puede editar el contenido de una propuesta**, y es a propósito: queda como
prueba de qué se pidió (§4.3 del PRD). Lo que haya que corregir se corrige en la
actividad que sale de ella. La regla lo hace cumplir (`revisionValida()` acota el
update a `estado` + `revision`) y la pantalla ni siquiera lo ofrece.

**Convertir es prellenar, no importar.** La conversión es una función pura
(`src/lib/propuestas.ts`): traduce el vocabulario del formulario público al del
modelo —«las dos» es `hibrido`, el lugar es la primera fila de modalidades—,
genera un `ses_<uuid>` por fecha (trampa 2), y **no inventa un slug** (trampa 10).
Lo que no se puede prellenar se avisa arriba del formulario: la hora de fin que
falta queda en dos horas, el canal de inscripción no se adivina, y los «qué se
llevan» que no están en la taxonomía se listan para que el admin decida si
merecen entrar.

**Aceptar son dos escrituras en un orden que es una decisión** (**D-600**): se
crea la actividad **primero** y después la propuesta pasa a `aceptada` con el id
de esa actividad, en una sola escritura. Si esa segunda mitad falla, el panel lo
dice arriba: la actividad quedó creada y la propuesta sigue en la bandeja, así que
hay que cerrarla a mano o se convierte dos veces.

**La imagen que mandan (DEC-11, paso 8) ya está**: la bandeja **muestra el
flyer** —solo un admin puede verlo, y nadie puede enumerar el prefijo—, al
convertir se copia sola a la galería de la actividad ya sin los datos ocultos que
traía, y el original **se borra en los tres cierres**: al rechazar, en el acto; al
aceptar (**B-863**, 2026-09-10), cuando la actividad se guardó y la copia
promovida ya lo reemplaza; y al **descartar** la foto al convertir (**B-926**),
en el acto y sin verificar ninguna copia. Descartar es una opción de la pantalla
de conversión, al lado de un botón para bajar la imagen antes de decidir: el
botón de descarte **no se dibuja** hasta que la miniatura se pudo mostrar, para
que nadie descarte una foto que no llegó a ver. Reabrir una cerrada —rechazada o aceptada— no la trae
de vuelta, y la pantalla lo dice.

**El formulario público `/proponer` ya está escrito (paso 9), y todavía no se
anuncia.** La página existe, valida, sube el flyer y escribe en `/propuestas`; lo
que falta no es código sino que **App Check esté exigiendo** (B-836a), porque hasta
entonces la escritura anónima sigue cerrada y el formulario **no puede recibir nada
de nadie sin el claim `admin`**. Por eso no está en el sitemap ni enlazada desde el
encabezado: indexar una página cuyo formulario rebota es prometer lo que no se
cumple. Anunciarla son tres líneas —la ruta al sitemap, el enlace, y borrar los dos
`esAdmin() &&`— y es el último paso de B-836a. Ver «Proponer una actividad» más
abajo. *(Superado: `/proponer` está abierto y anunciado desde B-896, y los
«dos `esAdmin() &&`» ya no son dos — el de Firestore se borró y el de Storage se
reemplazó por un `if false`, porque el flyer entra por una callable y no por las
reglas. B-908.)* **La retención a 30 días sí** (DEC-13, **B-838**, paso 11, adelantado): una rechazada
se borra sola, con su imagen — ver `08-operacion.md` § «La retención de
propuestas». **Y desde B-844 hay un segundo plazo**: la `nueva` o la
`en-revision` que nadie toca se borra a los **30 días de su última señal de
vida** —el mismo número que la rechazada, contado distinto: el máximo entre
`creadoEn` y `revision.en`, así que moverla de estado le renueva el plazo—,
también con su imagen. La `aceptada` **no vence**: ahí el
contacto sirve, porque la actividad existe y puede haber que repreguntar — pero
eso vale para **el contacto y no para la foto**, que es lo que corrigió B-863: el
original se borra al aceptar y lo que queda sin plazo es el documento. La
ficha avisa «Se borra en N días» durante la última semana, y no antes —el
precedente es **D-273**—. Ese aviso es la mitigación de lo que 30 días vuelve
real: una propuesta puede caducar **antes de que nadie la haya abierto** si la
bandeja pasó un mes sin mirarse.

La bandeja sigue **sin ofrecer cargar una propuesta a mano** aunque la regla lo
permita, y **desde B-844 ya no es por privacidad**. El motivo era que guardar el
WhatsApp de un tercero antes de que exista lo que lo borra es guardar un dato
personal sin fecha de vencimiento (decisión del dueño, B-843 punto 1); una
propuesta cargada a mano nace `nueva`, y `nueva` ahora caduca. Lo que falta es
solo la pantalla: nadie la construyó.

### La Guía: la pestaña, `/guia` y la bandeja de los directorios (B-834, B-835)

**En el sitio**, la barra tiene **una** pestaña «Guía», la tercera, después de
«Agenda» y «Cartelera»: las tres primeras son las formas de buscar algo. Hay una
pestaña y no cuatro porque los directorios viven bajo `/guia/*` (decisión del
dueño, 2026-09-08). Desde B-900 también se llega por una fila del pie.

`/guia` es el índice: una fila por directorio, que sale de `DIRECTORIOS`
(`src/lib/directorios.ts`). Una fila con `disponible: false` muestra el título sin
enlace y el rótulo «En camino». Hoy las cuatro linkean. Sumar un directorio es una
entrada en `DIRECTORIOS`, y con ella aparecen solas la fila, el título del panel y
la URL del sitemap (D-990).

**En el panel**, cada directorio tiene su botón en el listado, solo para el admin,
y todos abren la **misma bandeja** (`DirectorioPanel`): la lista de fichas, un
filtro que arranca mostrando lo que espera decisión, el contador de precios para
revisar (B-1411) y los botones que mueven el estado, sacados de recorrer
`TRANSICIONES`. La bandeja **no edita** el contenido y **recibe** las fichas en vez
de leerlas (D-991). Los estados son tres: `pendiente`, `publicado` y `rechazado`.

### Librerías — el primer directorio de la Guía (B-901)

Botón «Librerías» en el listado, **solo para el admin**: el publicador no la ve, y
es la misma decisión que ya tomaron las reglas —las cinco cláusulas de
`/librerias` se quedan en `esAdmin()` porque una ficha de directorio no tiene
«dueño» que recortar, decidir qué entra al catálogo es autoridad que ese rol no
tiene, y el documento lleva el contacto de un tercero (B-888)—.

La pantalla es la **bandeja genérica** (`DirectorioPanel`, B-834) con los datos de
esta entidad: escucha `/librerias` en vivo, arranca mostrando lo que espera
decisión, y los botones salen del grafo de transiciones y no de un `if`. Por eso
una ficha descartada no ofrece «Publicar»: hay que reabrirla, o sea volver a
mirarla. «Bajar del sitio» sí es un paso solo.

**Guardar no publica**, y el formulario lo dice: el estado lo mueve la bandeja.
`LibreriaFormulario` pide nombre, dirección, **la geografía en cascada**,
coordenadas, la galería (el mismo editor, con su subida y su optimización) y los
cuatro contactos públicos.

**Los cuatro formularios de la Guía comparten el esqueleto** (M-10): el estado,
el aviso de cambios sin guardar, la validación, la guarda del slug, crear o
guardar, la medición y el alta de etiquetas nuevas viven en
`useFichaDeDirectorio` y `useEtiquetasNuevas`, y los carteles y los botones en
`MarcoDeFicha` (`src/components/admin/useFichaDeDirectorio.tsx`). Cada formulario
pone sus campos y le pasa sus funciones de `lib/<entidad>.ts`.

**La cascada es la misma que la de una actividad desde B-967** (D-710): primero la
provincia y después el barrio —el mismo desplegable que usan las actividades— o la
ciudad, según cuál sea. Vale para los **cuatro** formularios de las guías: los dos
del panel y los dos públicos de `/guia/*/sumar`. Los tres campos son slugs de
taxonomía y el mismo vocabulario que las actividades, que es lo que permite que un
hub cruce las tres cosas. La provincia se exige; la subdivisión no, porque se pide
**una** de las dos. El del WhatsApp lleva
el cartel «este número se publica en el sitio», que es criterio de aceptación del
PRD; el recuadro «Interno» de abajo dice lo contrario sobre el contacto de quien
pidió el alta, que no sale nunca.

**La dirección web queda fija desde la primera vez que se publica** (trampa 10).
Mientras la ficha espera decisión se puede corregir —es el trabajo de la
bandeja—; después el campo se apaga y explica por qué.

#### Y desde el 2026-09-15 también entra por afuera — `/guia/librerias/sumar`

Es «el mismo formulario con dos configuraciones» del § 5 del PRD, y ésta es la de
afuera: los campos de la ficha más el contacto interno, **sin** `geo`, **sin** el
`slug` —lo deriva el admin del nombre— y **sin** la gestión. Entra a la misma
bandeja, en `pendiente`, con `origen: 'formulario-publico'`, que es lo que la
bandeja muestra para saber cuánto hay que revisar.

**Llega sin fotos, y eso es una decisión** (**D-700**): la ficha que viene de
afuera nace con la galería vacía y lo **fuerza la regla**, no el componente. Las
agrega el admin al publicarla, donde está el editor de galería. Es lo que hace
que abrir el `create` anónimo no arrastre `storage.rules`, la callable de B-896 ni
el objeto huérfano.

Las defensas son las mismas que `/proponer` —App Check exigiendo en Firestore, la
validación de la regla, los topes, el honeypot y el tiempo mínimo de tipeo, y la
bandeja— menos una que acá no hace falta: **no toca Storage**. El barrio se ofrece
con lo que ya existe en `/opciones/barrio` más un «Otro…» que **no da de alta la
etiqueta** —un anónimo no escribe en un documento compartido por todo el sitio
(B-893)—: lo que se tipea viaja slugueado adentro de la ficha y el admin decide.

Y el contacto de quien la carga es **obligatorio** de este lado y opcional del
otro: quien carga desde afuera no vuelve a entrar, así que sin contacto la única
salida sería descartar la ficha. Se borra a los 30 días si al final no entra
(B-904).

### Suscripciones literarias — el segundo directorio de la Guía (B-832)

Botón «Suscripciones» en el listado, al lado de «Librerías» y **solo para el
admin**, por los mismos tres motivos. La pantalla es otra vez la bandeja genérica
con los datos de esta entidad, y eso es lo que el paso 12 quería probar: sumar un
directorio es un archivo de pantalla y su formulario.

**Lo propio de esta pantalla es el precio.** El formulario pide el monto y a qué
período corresponde, y **no tiene campo de fecha**: la fecha la pone quien guarda,
con el reloj del servidor, y se mueve **solo si el número o el período cambiaron**
—corregir una coma de la descripción no la toca—. En la bandeja, cada ficha
muestra el precio como se va a publicar («$18.000 por mes · cargado el 24 de
septiembre») y, a los **60 días**, un aviso de que conviene revisarlo. Es la
tercera regla de DEC-12, con el patrón del badge de pendientes: un número al lado
de la ficha, no un mail. Al lado del aviso va el botón **«Lo revisé: sigue siendo
éste»** (B-913), que refecha el precio con el reloj del servidor sin tocar el
número; la bandeja de lugares tiene el mismo.

El resto del formulario es el modelo más largo de los tres directorios: quién la
ofrece —con la dirección web de su librería, si es una de la Guía—, cada cuánto
llega, qué incluye, los extras, a dónde llega, la galería y los cuatro destinos
públicos. **«Manda libros» es un condicional de verdad** (§11): si no está
marcado, los cuatro campos del envío no se muestran **ni se guardan**, y si
quedaron cargados el formulario avisa en vez de dejar la ficha diciendo dos cosas
a la vez.

El link para suscribirse lleva a **la página de cobro de otra persona**, así que
tiene que empezar con `https://` —la regla lo exige, no solo el formulario— y la
ficha lo publica diciendo a dónde va: «Suscribite en la página de …». Un botón que
dijera «Suscribite» a secas se lee como que el proyecto respalda ese cobro.

#### Y desde el 2026-09-15 también entra por afuera — `/guia/suscripciones/sumar`

Lo mismo que en librerías (arriba), con lo propio de esta entidad: los seis
vocabularios y el **precio**, que se pide y cuya fecha no. Quien la carga ve, en
pantalla y no en un comentario, que el monto se publica **con la fecha al lado**;
la fecha la estampa la regla con `request.time`, así que no se puede elegir.

Queda afuera el enlace a la ficha de una librería de la Guía
(`ofrecidaPor.libreriaSlug`): exige saber la dirección web de **otra** ficha de
este sitio, y mal completado produce un enlace a una página que no existe. Lo
pone el admin al revisar.

### Lugares para eventos — el tercer directorio de la Guía (B-833)

Botón «Lugares» en el listado, al lado de «Suscripciones» y **solo para el
admin**, por los mismos tres motivos más uno propio: decidir si la dirección de
una casa se publica es exactamente la clase de autoridad que el rol publicador no
tiene. La pantalla es otra vez la bandeja genérica con los datos de esta entidad
—el tercer archivo de pantalla seguido, que es lo que el paso 12 quería probar—.

⚠️ **Lo propio de esta pantalla es la casilla de la dirección.** Elegir «Casa»
como tipo de lugar **apaga la casilla en el acto** y el cartel de al lado cambia:
«es un domicilio particular: la dirección no se publica; para publicarla hace
falta que quien vive ahí lo pida». Se puede volver a prender —un admin puede tener
ese permiso, y es la única forma legítima— y ahí aparece un segundo cartel que lo
dice con todas las letras: **avisa y no frena**, porque una decisión que alguien
tiene derecho a tomar se señala, no se bloquea. El formulario público no va a
poder prenderla **con ningún tipo de lugar**, y eso lo fuerza la regla.

Lo mismo vale para las coordenadas, que siguen la misma casilla: unas coordenadas
son la dirección escrita de otra forma. Y la dirección **no entra al buscador del
sitio**, ni cuando sí se publica: si estuviera en el índice de búsqueda, seguiría
estando ahí después de apagar la casilla.

En la bandeja, cada ficha dice en qué barrio está, para cuántos es, el precio como
se va a publicar y —lo que hay que mirar dos veces— **si publica la dirección o
no**. Se dice en los dos sentidos a propósito: «sin dirección publicada» no es un
error, es lo que corresponde para una casa.

El resto del formulario es lo que el dueño pidió: qué es el lugar, dónde queda,
para cuántas personas —con un campo de aclaraciones al lado, porque «¿cuántos
entran?» tiene respuestas distintas si están sentados o de pie—, qué incluye, cómo
se usa y los cuatro destinos públicos. **La condición es obligatoria y el precio
no**, que es el hallazgo del § 5 del PRD: mucha gente no cobra, o pide que se
consuma algo, y eso no es un número. El precio, si está, se publica con su fecha de
carga al lado y con el aviso de los 60 días, igual que el de una suscripción.

#### Y desde el 2026-09-15 también entra por afuera — `/guia/lugares/sumar` (B-915)

Cierra el criterio 11 del PRD, y es el formulario público con **la diferencia más
grande** respecto de su versión de panel: acá `direccionPublica` **no es una
casilla**. Arranca apagada, no se muestra, y la pantalla dice con esas palabras
que la dirección exacta no se publica — antes de que el campo aparezca.

Son tres capas y ninguna reemplaza a otra: el componente arranca con el flag
apagado (que además es lo que hace que la dirección sea **opcional** de este lado
—con el default del panel el schema la exigiría, o sea que la página pediría como
obligatorio el dato más sensible del proyecto para después no publicarlo—),
`formALugar` lo fuerza cuando el origen es el formulario público, y
`firestore.rules` lo impide de verdad. La regla **no mira el `tipo`**: es un
vocabulario abierto que acepta «Otro», así que `mi-living` o `casa-de-familia`
pasarían cualquier lista negra.

Prender el flag es una acción de admin, y es la única forma legítima: alguien
pidió permiso a quien vive ahí. Por eso el contacto interno importa más acá que en
los otros dos — es por dónde se pide ese permiso.

El recíproco está escrito: `/anunciar` linkea a esta página, que es la mitad que
B-915 dejaba a medias.

### Proponer una actividad — `/proponer` (B-830, paso 9)

El único formulario del sitio público, y la única página que escribe en Firestore
desde el navegador de quien la visita. Pide once cosas —qué es, de qué se trata,
cuándo (hasta 12 fechas), cómo es, dónde, quién organiza, cuánto sale, si hay que
anotarse, qué se llevan, el flyer y **por dónde escribirle a quien propone**— y
nada de eso se publica: cae en la bandeja.

**Las cuatro capas contra el abuso, y qué hace cada una.** Ninguna alcanza sola:

| Capa | Qué frena | Dónde |
|---|---|---|
| **App Check** | un script | se activa **en el submit**, no al abrir la página. Lo exigen **dos** servicios distintos: Firestore para la propuesta (en la consola, `ENFORCED`) y la callable del flyer (`enforceAppCheck: true`, por función) |
| **La regla de Firestore** | la forma, no el volumen — es la que un `curl` no se saltea | `firestore.rules` |
| **Honeypot y tiempo mínimo** | lo automático y torpe, que es la mayoría | el componente |
| **La bandeja** | el humano insistente: alguien mira y borra | el panel |

**El flyer no pasa por `storage.rules`** (B-896 paso 1): lo recibe la callable
`subirFlyerDePropuesta`, que valida la atestación, **lo vuelve a sanear del lado
del servidor** —el saneado del cliente se saltea abriendo la consola del
navegador— y lo escribe con el Admin SDK. El `create` de `propuestas/` en
Storage está en `if false` para todo cliente, y no a la espera de App Check:
exigirlo en `firebasestorage` rompería las lecturas públicas de las imágenes del
sitio (B-872), porque el enforcement es por servicio y no por path.

**Que App Check se active en el submit y no al abrir es una decisión, no una
optimización.** El módulo que habla con Firebase entra por `import()` adentro del
handler, así que el desafío de reCAPTCHA —un tercero de Google, con cuota
facturable por visitante— carga cuando la persona **decide mandar** algo y no
cuando pasa a mirar. `tests/panel-fuera-del-sitio.test.ts` lo hace cumplir: desde
esta página, Firebase es inalcanzable **de forma estática**.

**La página dice qué se hace con el dato antes de pedirlo** (§7 del PRD): para qué
se usa el contacto, quién lo ve y cuánto se guarda, cada una con su contraparte en
el código —`allow read: if esAdmin()`, la ausencia de proyección pública, y
`borrarPropuestasVencidas`—. Y las dos trampas **no se notan**: cuando el campo
oculto viene lleno o el envío llega en menos de cinco segundos, la pantalla dice
gracias y no se escribe nada. Decirle a un bot que lo agarraron es enseñarle qué
corregir.

**Las opciones de «qué se llevan» se leen en el build**, no en el navegador: pedir
`/opciones/*` en runtime obligaría a inicializar Firestore —y con él App Check— al
abrir la página. El build ya las lee para el `events.json` y el sitio se rebuildea
cuando cambian (§4.4).

### Bibliotecas — el cuarto directorio de la Guía (B-960)

Dónde sacar libros. Pantalla propia en el panel («Bibliotecas» desde el
listado), bandeja genérica de `DirectorioPanel`, formulario propio y formulario
público en `/guia/bibliotecas/sumar`.

**Una biblioteca que además presta su sala tiene dos fichas** —una acá y otra en
«Lugares»—, y es una decisión del dueño (**D-740**): son dos preguntas de dos
personas distintas, y una ficha que contesta las dos obliga a las dos a leer la
mitad que no les sirve. El capítulo de ayuda del panel lo explica, porque la
primera vez que alguien vea la misma institución en las dos secciones va a querer
borrar una.

Lo que la distingue de una librería son cuatro campos: el **tipo**
(`/opciones/tipo-biblioteca`), los **dos horarios** —mostrador y sala de lectura,
que en una biblioteca no son lo mismo—, el **catálogo online** y **si hay que
asociarse y cuánto sale**.

#### El costo de asociarse

Va con `DatoConFecha` (B-837 / DEC-12), así que **se publica siempre con la fecha
en que se cargó al lado** y esa fecha la pone el servidor: quien carga no elige
qué fecha aparece junto al monto. Se mueve sola cuando el número cambia y no se
mueve cuando se corrige cualquier otra cosa de la ficha — si se moviera, el sitio
diría que el monto es más fresco de lo que es.

**Es texto y no un número**, al revés que el precio de una suscripción: el carnet
casi nunca es un número solo («$3.000 por año, gratis para jubilados»). Y como un
dato con fecha no entra a ningún filtro ni a ningún orden (regla 2 de
`datoConFecha.ts`), el entero no compraba nada.

Si se marca que **no** hace falta asociarse, el costo se borra solo: una ficha que
dijera «no hace falta asociarse» con un precio al lado se estaría contradiciendo,
y el guardado la rechaza en los tres niveles (schema, regla y proyección).

#### La retención entró sola

`borrarFichasVencidas` deriva su lista de `COLECCIONES_DE_DIRECTORIO`, así que la
cuarta colección entró al barrido sin escribir una línea —B-904 lo había dejado
así a propósito— y sus 25 casos pasaron sin tocarlos. Lo que sí hubo que escribir
a mano es el trigger de rebuild: `onDocumentWritten` no matchea un comodín en el
segmento de colección.

### Emprendimientos — el quinto directorio de la Guía (B-2229)

Gente que hace cosas para lectores: señaladores, ilustración, encuadernación, tote
bags. Pantalla propia en el panel («Emprendimientos» desde el listado), la bandeja
genérica de `DirectorioPanel`, formulario propio y formulario público en
`/guia/emprendimientos/sumar`. En `/guia` va en su propio grupo, «Cosas hechas
para lectores»: no venden libros, así que no entran en «Espacios para comprar
libros».

- **Los rubros** son una taxonomía de selección múltiple
  (`/opciones/rubro-emprendimiento`) con «Otro» en el panel; en el formulario público el «Otro» no da de alta la opción, como en
  los demás directorios. Es un filtro del listado («Qué hace»).
- **El local es opcional.** Una casilla «Tiene local a la calle» muestra
  dirección, horario y coordenadas; sin ella la ficha dice «Vende online» y el
  JSON-LD es una `Organization` sin `streetAddress` en vez de un `Store`.
- **Una sola imagen, el logo** (B-2259, D-1300): se ve chica (56 px) al lado del
  nombre en el listado —la única fila de la Guía con imagen— y es la portada de la
  ficha. El logo que llega del formulario público se pone solo al abrir la ficha
  en el panel si no tiene imagen; si tiene, «Usar como logo» la reemplaza.
- **La ciudad o el barrio que llegó de afuera sin estar en la lista se da de alta
  al guardar** (B-2259, también en librerías, bibliotecas y ferias), con una
  etiqueta adivinada del slug (`etiquetaDesdeSlug`): sin acentos, se corrige en
  Opciones sin tocar la ficha.
- `/emprendimientos.json` es su índice propio, como los otros cuatro; el trigger
  `rebuildPorEmprendimientos` rehace el sitio y escribe la marca de B-905.

### Ferias de libros — el sexto directorio de la Guía (B-2230)

Los paseos de libros de plazas y parques, con sus puestos. Pestaña «Ferias» en
Espacios, la lista genérica de `DirectorioPanel` y un formulario propio
(`FeriaFormulario`) que **gestiona los puestos adentro** con `PuestosEditor` (sobre
`FilasEditor`, el chasis del editor de encuentros): agregar, duplicar y sacar, cada
fila con su id `pst_<uuid>`. En `/guia` va en «Espacios para comprar libros».

- **Las carga solo el equipo.** No hay `/guia/ferias/sumar`, ni bandeja de
  propuestas, ni `create` anónimo: `rutaSumar` es `null` en el registro y el cierre de
  `/guia` no la ofrece. Al crear, «Guardar sin publicar» o «Publicar».
- **El horario de dos temporadas.** La ficha imprime las dos con su rango y marca
  «Ahora» en la que toca: el build con su fecha, y un `<script>` chico la recalcula en
  el navegador con `temporadaVigente` (`lib/temporadaDeFeria.ts`, hora argentina).
  Sin JavaScript (o para un buscador) queda la marca del último build: si pasa un
  equinoccio sin rebuild, dice la temporada anterior hasta el próximo. Se acepta: las
  dos temporadas se imprimen siempre con su rango.
- **Cada puesto**: nombre, quién atiende (sale como «Atiende: …»), horario,
  Instagram, WhatsApp **oculto salvo la casilla** («Es del puesto y se puede
  publicar»), y «Está en Espacios» para enlazarlo a una librería o un emprendimiento
  publicado (la lista sale de `fichasParaPuestos`).
- `/ferias.json` es su índice (filtros por la geografía; la búsqueda encuentra
  también los nombres de los puestos), la ficha emite un `Place` con los puestos como
  `containsPlace`, y el trigger `rebuildPorFerias` rehace el sitio. **Va al mapa «Leer
  cerca»** siempre que tenga punto (una plaza es espacio público) y, sin punto, a
  «Datos que faltan».
- **La siembra**: `scripts/sembrar-ferias.mjs` escribe las ocho ferias del GCBA de
  `scripts/datos/ferias-gcba.json`, publicadas, sin coordenadas ni puestos.
  Idempotente por slug.

### Datos que faltan — la bandeja de huecos (B-2233)

Pantalla del panel («Datos que faltan» desde el listado, solo el admin) que junta
las fichas **publicadas** a las que les falta el **punto en el mapa**, el
**barrio o la ciudad** (B-2244) o la **foto**, con un botón por hueco y cuántas hay de cada uno. Tocar una fila abre
su formulario con `volverA` en esta pantalla, así que al guardar se vuelve a la
lista. Se lee una vez al abrir (no es una suscripción).

Qué cuenta como hueco lo decide `src/lib/datosFaltantes.ts`, con una regla:
**solo lo que se mostraría si estuviera.** Un lugar sin dirección pública (la
casa de alguien) y un emprendimiento sin local no piden punto; las actividades
entran solo por el punto, y solo si son presenciales, tienen un encuentro por
venir y una sede con dirección. Las suscripciones no entran. Es la base del mapa
(B-2232).

**La zona (barrio o ciudad) es un hueco desde B-2244** porque `/leer-cerca` agrupa
por zona y saca lo que no la tiene: una ficha con punto y sin barrio ni ciudad
desaparecía del mapa sin que nada lo dijera. Se pide a lo mismo que el mapa lista
—librerías, bibliotecas, lugares (también la casa de alguien, que sale por su
zona), emprendimientos con local y las sedes de una actividad presencial y
próxima, tengan dirección o no—.

### Publicidad — anunciantes, campañas y banners (B-2231, D-1279)

Pantalla del panel («Publicidad» desde el listado, **solo el admin**) con cuatro
pestañas:

- **Campañas**: cada una con su anunciante, modalidad (venta, canje, cortesía),
  estado y sus banners. Cada banner muestra dónde sale, sus fechas, su peso y su
  **estado calculado** —programado, en el aire, vence pronto (≤ 7 días), vencido,
  pausado o «campaña sin activar»—, con **Pausar/Reanudar en un clic**; la campaña
  entera también se pausa en un clic.
- **Anunciantes**: nombre, rubro, contacto interno, notas y, si tiene, su ficha en
  Espacios (con ficha no se le ofrece el mapa de `/leer-cerca`).
- **Ocupación** (tajada 5): ocho semanas por cada lugar activo, con cuántos
  banners activos se cruzan con cada una y los de campañas **reservadas** aparte;
  libre, parcial o lleno (`CAPACIDAD_POR_LUGAR` = 4 rotando juntos,
  `lib/publicidad/ocupacion.ts`). Es lo que se mira antes de vender un lugar.
- **El aviso de vencimiento** (tajada 5): el botón «Publicidad» del listado lleva
  un badge con los banners en el aire que vencen en los próximos 7 días
  (`PublicidadBadge`, diferido), y la pestaña Campañas los nombra arriba.
- **Reportes** (tajada 4): se elige el anunciante y el rango (por defecto los
  últimos 30 días) y se leen sus `/publicidadMetricas` (índice `campanaId` +
  `dia`). Muestra vistas, clics y CTR en total y por campaña, banner y lugar, con
  la aclaración de que son **mínimos estimados** (`lib/publicidad/reporte.ts`).
  **Bajar CSV** (con `;`, BOM y sin fórmulas: una celda que empieza con `=` sale
  escapada) e **Imprimir o guardar como PDF**: la hoja de impresión esconde todo
  el panel menos el reporte.

El formulario de una campaña lleva el valor (monto, o valor de referencia y qué se
recibe en un canje, y si ya se cumplió) y el **editor de banners**: filas que se
agregan, duplican y quitan, cada una con sus lugares (los del catálogo
`lib/publicidad/slots.ts` que están activos), el recorte por barrio o ciudad, las
fechas (día argentino entero), el peso de 1 a 10, el link (`https:`), el texto
alternativo obligatorio, la UTM del sitio y las dos piezas. Las piezas suben por
`subir-imagen.ts` (sin EXIF) y se rechazan si no tienen la forma de 2400×600 o
1200×900; la **vista previa** muestra cada una en computadora y teléfono con el
mismo marco que el sitio.


Los lugares con recorte (barrio, ciudad) se acotan eligiendo de la lista de barrios o
ciudades de las opciones (B-2243), no tipeando slugs: lo guardado sigue siendo el slug.

Accesibilidad (B-2242): en el sitio, cada banner (y el espacio propio que invita a
ocuparlo) es una región `complementary` llamada «Espacio publicitario» —**sin rótulo
visible**, como decidió el dueño en B-2231— y su enlace dice en `sr-only` que se abre
en una pestaña nueva (`lib/publicidad/ranura.ts`). En el panel, las cuatro pestañas
tienen el patrón completo (`Pestanias.tsx`), la grilla de Ocupación tiene `caption` y
la semana como encabezado de fila, el nombre del anunciante del reporte es un `h2`, y
los botones de la vista previa tienen 44px y forman un grupo con nombre.
### Leer cerca — el mapa del sitio público (B-2232)

`/leer-cerca` (pestaña «Leer cerca» del encabezado, en el sitemap) muestra
librerías, bibliotecas, lugares, emprendimientos con local y las actividades
presenciales que todavía no pasaron, con filtros por tipo y por barrio o ciudad. Lo
que tiene coordenadas va al mapa (Leaflet + tiles de OpenStreetMap, cargados solo en
esta ruta); todo aparece en la lista de abajo, agrupado por zona. Elegir un barrio
lleva el mapa hasta ahí aunque no tenga puntos (le pregunta a Nominatim dónde queda).
Una ficha sin barrio ni ciudad no aparece, y un lugar que es una casa sale solo por
su barrio. Los puntos salen de las proyecciones públicas en `src/lib/mapaPublico.ts`
(salida 35 de `07-seguridad.md`). Es también un lugar de publicidad, solo para
anunciantes sin ficha en Espacios (D-1279).

Desde B-2243: con cinco puntos o menos el mapa es más bajo (35 % de la pantalla en vez
de 60 %); si el barrio elegido no tiene ningún punto, un aviso arriba del mapa lo dice;
en la lista, el cuadradito lleno marca lo que está en el mapa (ya no dice «sin punto en
el mapa» en cada fila), y el resultado de filtrar se anuncia a los lectores de
pantalla. En el celular, «Leer cerca» está a la vista en la barra y la cartelera pasó
a «Más» (en la PC el orden no cambia).

Desde B-2242: con «reducir movimiento» del sistema el mapa no vuela ni anima el zoom,
salta; la región se llama «Mapa de Leer cerca» y le dice al lector de pantalla que los
puntos están también en la lista; los controles de Leaflet van en español («Acercar»,
«Alejar», «Cerrar») y el «Ver más» de cada globo lleva el nombre del lugar en
`sr-only`.

### Efemérides — el dato del día (B-959)

«Hoy nació Cortázar»: sin lugar ni horario, y **no va al calendario público**.
Pantalla propia en el panel («Efemérides» desde el listado, solo para el admin —
D-1171), con la lista del año ordenada por mes y día, el estado de cada una a la
vista y los botones «Abrir» y «Publicar»/«Despublicar». El formulario tiene siete
campos: qué pasó, día, mes, año del hecho (opcional), el link, el dato en dos o
tres oraciones y la fuente (opcional, con su link). «Guardar borrador» la deja
fuera del sitio y «Guardar y publicar» la manda; «Borrar» pregunta antes, porque
no hay historial.

**En el sitio** (decisión del dueño del 2026-09-25): la sección `/efemerides` con
una página por efeméride —contenido indexable de long tail que el sitio no
tenía— y **un renglón en la home con la de hoy**, que elige el navegador con la
hora de Buenos Aires a partir de `/efemerides.json` (D-1173). La página de mes
(`/agenda/{aaaa-mm}`) quedó afuera por ahora.

**Por qué no es un `tipo` de actividad**: una actividad publicada va al
calendario, no tiene nada del formulario de una actividad, y sobre todo **no es
una fecha sino un día y un mes** que se repite todos los años (D-1170). Por eso
es una colección propia, con el patrón de los directorios —proyección whitelist
propia, JSON estático, páginas SSG— pero sin su bandeja: nadie de afuera propone
efemérides. El modelo está en [`03-modelo-de-datos.md`](03-modelo-de-datos.md)
§ «`/efemerides/{id}`».

**El rebuild** lo marca `rebuildPorEfemerides` (`functions/efemerides-trigger.js`)
**solo cuando el cambio toca algo publicado** —publicar, despublicar, editar o
borrar una publicada—: un borrador se guarda muchas veces mientras se escribe, y
ninguna de esas escrituras cambia el sitio (D-1174).

**La carga inicial** (B-2224): las 296 efemérides con día y mes del relevamiento
del dueño entran de una con `npm run efemerides:importar:prod` (ver
[`08-operacion.md`](08-operacion.md#importar-las-efemérides-del-relevamiento-b-2224)).
Las de fecha discutida llegan como borrador.

**El link repetido** (B-1943): el formulario y el botón «Publicar» consultan antes
de escribir que ninguna otra efeméride publicada use el mismo link, pero la
consulta no es transaccional, así que dos admins que publican **en el mismo
momento** con el mismo link pasan los dos. El build no se rompe —deja una sola
página por link, la primera en el orden del año (`sinSlugsRepetidos`)— y la
pantalla lo dice: un aviso arriba de la lista nombra la publicada que quedó sin
página y la que se quedó el link, con el mismo reparto que usa el build
(`publicadasSinPagina`). Como la lista está suscripta, aparece en las dos
pantallas sin recargar. Se arregla despublicando una de las dos.

### Las placas para Instagram (B-2225, B-2226, D-1278)

Pedido del dueño del 2026-10-21: además de la imagen de la semana, la placa de
una efeméride elegida y la de cada evento. Las tres se dibujan igual —un
`<canvas>` en el navegador de quien carga, feed (1080 × 1350) o historia
(1080 × 1920), las tipografías y los colores del sitio— y se bajan como PNG para
subirlas a mano: **nada se publica solo**. Lo compartido vive en
`src/components/admin/placa/`; el texto de cada placa, en `src/lib/placas.ts`.

- **La de una efeméride**: el botón «Placa para Instagram» de cada fila de la
  lista. «Un día como hoy», el día y el mes, el año con cuántos años hace, qué pasó
  y el dato, con las líneas que entren. Si la placa sobra, el contenido se centra.
  La dirección de su página va solo si está publicada.
- **La de una actividad**: «Armar la placa para Instagram», debajo del texto en
  «Texto para publicar». Se arma con el formulario en curso, por `formADocumento`
  como el texto. Lleva el tipo y cuántos encuentros, el título, quién lo da, y en
  filas: cuándo, dónde, arancel e inscripción. **Cuándo** se resume: hasta tres
  fechas van una por línea; un ciclo del mismo día y la misma hora dice «Los
  jueves · 19:00 / Del 5/11 al 24/12»; si no hay patrón, las dos primeras y «y N
  fechas más»; con opciones para sumarse, las opciones. Las canceladas no se
  anuncian. Una fila que no entra entera no se dibuja, y las que siguen tampoco
  (en el feed con foto suele quedar afuera la inscripción; en la historia entra).
- **Qué filas lleva se elige** (B-2227): casillas para la foto, quién lo da,
  cuándo, dónde, arancel, inscripción y la dirección de la página; el tipo y el
  título van siempre. La elección se recuerda en el navegador de quien carga
  (`agenda:campos-de-la-placa`, una marca: solo nombres de la lista cerrada). Elegir
  solo saca: lo que la tabla de privacidad deja afuera no tiene casilla.
- **La foto es la portada, solo si es propia.** El bucket tiene el CORS del sitio;
  una externa no se puede leer del canvas, y si la foto no carga la placa sale sin
  ella.
- **Lleva menos que el texto para redes**: no lleva el número, el mail ni la cuenta
  de inscripción, ni la dirección exacta, ni las notas del arancel, ni los handles.
  La tabla está en el docblock de `placas.ts` y la verifica `tests/placas.test.ts`
  con los centinelas del formulario lleno.

### Las placas de la agenda (B-2260, D-1301)

Difusión → **Placas de la agenda**: las placas «Próximos eventos» con varias
actividades cada una, y el copy del posteo. Pedido del dueño del 2026-12-11, para
un sábado con cuarenta actividades que no se arma a mano.

- **Días**: los próximos 14, con cuántos encuentros tiene cada uno; se eligen uno o
  varios. **Fichas**: cada encuentro de esos días con tipo, título, horario
  («18 a 20», «Desde las 19», «Horario a confirmar»), lugar, arancel y
  organizador. Tocar la ficha abre la página pública en otra pestaña; la casilla
  «Va en las placas» la elige.
- **Placas**: 1080 × 1350, de a cuatro, en orden de día y de hora; cada fila dice
  el día, el mes y el título. Se cambian el título (se achica si no entra en dos
  renglones), el color de los ribetes y el fondo arriba y abajo, a mano o con una
  de las ocho **combinaciones** (`PRESETS_DE_COLOR`, B-2262: Atardecer —la
  plantilla—, Mar, Bosque, Frambuesa, Noche, Terracota, Lavanda y Limón). En todas
  el color de arriba es oscuro, porque el título va en blanco encima; el test exige
  contraste 4.5 para el título y 1.5 entre los ribetes y el fondo. Se bajan de a una
  o todas juntas. El dibujo está en
  `src/components/admin/placa/dibujarPlacaDeLaAgenda.ts`.
- **Copy**: un renglón por día si hay varios, cada actividad con su emoji, el reloj
  de su hora, el lugar y el arancel, «Organiza …», la agenda y los hashtags (los
  fijos más los del tipo: `#clubdelectura`, `#talleresdeescritura`…, y
  `#buenosaires` si alguna es de CABA). Hasta 2000 caracteres: si no entra, saca
  los «Organiza» y después corta del final diciendo cuántas faltan. Se puede
  retocar antes de copiar.
- **Sale del `events.json` publicado**, como el correo (D-801), así que no lleva
  nada que el sitio no publique; los organizadores se nombran, no se arroban. Todo
  el criterio está en `src/lib/placasDeLaAgenda.ts` y lo fijan
  `tests/placas-de-la-agenda.test.ts` y su `.render.test.tsx`.

**La lista de efemérides se filtra** desde B-2225: arranca en el mes de hoy (hora
de Buenos Aires), con «Todo el año» en el mismo desplegable y un buscador que
compara sin acentos contra el título y el dato (`filtrarEfemerides`). Con la
importación de B-2224 pasa de unas pocas a casi trescientas.

## Dos formas del formulario, y las elige quien carga

El interruptor **«PC / Celular»** de la cabecera del panel (B-814, D-550) decide
cómo se dibuja el formulario de carga. **No se detecta por el aparato**: es
elección, y esa es la decisión del pedido, no un atajo de implementación.

| | «PC» (el default) | «Celular» |
|---|---|---|
| Secciones | una pestaña a la vez | las nueve a lo largo |
| Ancho | todo el de la pantalla, con tope de 100rem | el de lectura, como el resto del panel |
| Columnas | dos, y tres cuando el contenedor pasa 64rem | una |
| Acordeones | la pestaña activa abre su sección | los de antes de D-490, con su memoria (B-193) |
| «Falta completar: Dónde (2)» | cambia de pestaña y hace foco | scrollea hasta la sección |

La elección se recuerda en el navegador (`agenda:vista-del-panel`) y es una
**marca**, no contenido: clave fija, sin la huella del uid — la distinción está en
[`07-seguridad.md`](07-seguridad.md) → «El borrador autoguardado tampoco es una
salida».

**Por qué existen las dos.** Las pestañas son D-490 y resolvieron un problema
medido («quedó muy largo»), pero en 390px las nueve solapas no entran en una fila:
la tira scrollea horizontal y «¿en qué pestaña estaba el arancel?» se contesta
buscando. El dueño carga desde el teléfono —de ahí salieron B-186, B-204 y media
docena de reportes— así que la forma de antes de D-490 no era peor: era otra, y
seguía siendo la buena para el pulgar. Ninguna gana siempre, que es la condición
para que se elija en vez de decidirse.

**El ancho revisa D-330** y el razonamiento está en D-550: el argumento de B-620
—«un formulario de 30+ campos a 1900px»— sigue valiendo, y por eso la vista
«celular» vuelve al ancho de lectura; lo que cambió es que con pestañas lo que se
pinta son seis campos y no treinta.

## El formato de hora, al lado del mismo interruptor

Junto al de arriba hay un segundo interruptor, **«24 h / AM/PM»** (B-889,
**D-720**), y decide cómo se **tipea** la hora en los tres campos de fecha y hora
del panel: el inicio y el fin de cada encuentro, la ventana de cada forma de
cursar y el cierre de la inscripción.

**Existe porque el control nativo no deja elegir.** Un `<input
type="datetime-local">` dibuja 24 horas o AM/PM según el idioma del sistema
operativo, sin que la página tenga nada que ver: en `es-AR` sale en 24. Así que
ofrecer el formato no era cambiar una opción, era **reemplazar el control** — la
cara de las dos alternativas que se presentaron, y la que el dueño eligió sobre
un cartel de lectura al lado del nativo. El pedido, hecho dos veces, era «un
selector de am/pm», y un cartel no es un selector.

| | «24 h» (el default) | «AM/PM» |
|---|---|---|
| Control | el `datetime-local` del navegador | cuatro piezas: fecha, hora de 1 a 12, minutos y AM/PM |
| Debajo | nada | el **eco**: lo que quedó cargado, en palabras («miércoles, 7 de octubre, 7:30 PM») |
| En la vista «Celular» | igual | el interruptor queda **apagado**, y dice por qué: gana el selector del teléfono |

**Lo que se guarda no cambia en ninguno de los dos.** Las cuatro piezas se
recomponen en el mismo string que el formulario ya manejaba, y de ahí sale el
mismo `Timestamp` de siempre (trampa 1). Esa composición vive en
`src/lib/formatoDeHora.ts`, pura y con test, y no adentro del JSX: con un control
propio, escribir texto donde va un `Timestamp` deja de ser difícil.

Y **una hora de 24 tipeada acá se entiende**: `20` queda `8` con el desplegable
en PM (B-1234, **D-803**). Quien usa el panel viene de cargar en 24 horas, así
que lo tipea de memoria. Hasta ese ítem el segundo dígito sacaba la hora de rango
y el campo **se vaciaba entero en silencio** —la cajita seguía mostrando `20`, el
eco desaparecía, y lo que se guardaba era un encuentro sin fecha—, que es el
reporte con el que el dueño lo encontró: «escribo 20 y sigue saliendo 2». La
conversión espera a que estén los dos dígitos, y el AM/PM elegido **solo se pisa
cuando el número no es una hora de reloj**: `20` es PM y no tiene otra lectura,
pero `10` con PM puesto son las diez de la noche y se queda así. Lo que no es
ninguna hora —un `25`— queda tal cual y el campo sigue sin valer, que es lo que
el schema lee como «falta».

La elección se recuerda en el navegador (`agenda:formato-de-hora`), con la misma
consecuencia que la de arriba: es por navegador y no por persona, y eso se dice
en pantalla.

**Por qué queda atado a la vista y no al ancho de la ventana.** D-720 decía
«abajo de cierto ancho se sigue usando el nativo» y al implementarlo quedó
`formato === '12' && vista === 'pc'`. El motivo está en la decisión misma: el
panel **ya tiene** la elección explícita de forma del interruptor de arriba, y
B-814 la decidió contra la detección. Un `matchMedia` acá metería las dos
políticas a la vez en el mismo panel, y en el caso raro —una notebook con la
ventana a media pantalla— ganaría la que ya se había descartado. El detalle está
en [`06-decisiones.md`](06-decisiones.md) → D-720.

## Analítica del panel

El panel está instrumentado para encontrar **fricción**, no para contar visitas:
dónde se abandona una carga, qué campos fallan validación y con qué frecuencia,
cuánto tarda una carga completa, qué funciones se usan de verdad, y mobile
contra escritorio.

Son **ocho eventos** con nombres estables, documentados uno por uno en
[`09-analitica.md`](09-analitica.md) — ese documento es la referencia, porque el
valor de esto aparece meses después y nadie se acuerda qué medía cada nombre.

Lo que hay que saber sin abrirlo:

- **No sale contenido ni datos personales.** Ni títulos, ni descripciones, ni
  mails de inscripción, ni links de reunión, ni handles, ni direcciones, ni
  uids, ni el mail de quien está logueado. Se mide *que* un campo falló
  validación y *cuál* campo, nunca qué se escribió (ver
  [`07-seguridad.md`](07-seguridad.md)).
- **No se mide en desarrollo.** Con `PUBLIC_USE_EMULATORS=true` no sale nada, y
  los tests corren con ese flag.
- **Un fallo de analítica no rompe el panel.** El SDK entra por un `import()`
  diferido: si lo bloquea un ad blocker o falla la red, el formulario sigue
  funcionando igual.
- **Las dos personas se distinguen por un identificador aleatorio** del
  navegador, no por el uid ni por el mail.
- Los datos se ven en GA4, pero **hay que registrar los parámetros como
  dimensiones personalizadas** antes de que aparezcan en los informes, y los
  informes tardan 24-48 h. Los pasos están en
  [`09-analitica.md`](09-analitica.md).


## Sync a Google Calendar

Automático: cualquier escritura en `/actividades/{id}` dispara `syncCalendar`.

| Qué pasa en el panel | Qué pasa en el calendario |
|---|---|
| Se publica una actividad | un evento por sesión; las canceladas nacen anunciadas como «CANCELADO — …» (B-98) |
| Se corre la fecha de un encuentro | se actualiza **solo** ese evento |
| Se cambia la sede o el título | se actualizan **todos** los eventos del ciclo |
| Se borra un encuentro | se borra su evento, y los demás se **actualizan**: el ciclo cambió de largo, así que el "de 8" de los otros pasó a ser falso (B-160) |
| Se cancela un encuentro | se **actualiza** su evento —«CANCELADO — » en el título, el motivo arriba de la descripción— y **ningún otro se toca** (B-98, B-84, D-95). Antes de B-98 se borraba, y quien lo tenía agendado lo veía desaparecer sin aviso |
| Se descancela, o se cambia el motivo | se actualiza **solo** ese evento, con el mismo id |
| Pasa a borrador, pendiente o cancelado | se borran todos sus eventos |
| Se borra la actividad | se borran todos sus eventos |
| Se vuelve a publicar | se crean de nuevo |
| Alguien **borra un evento a mano** en Google Calendar | vuelve en la próxima escritura de la actividad: el sync lo recrea (B-125, D-191). Antes el id colgado hacía que cada edición reintentara actualizar un evento inexistente, así que el encuentro se perdía para siempre |

**Sin editar nada, la vista calendario del panel puede seguir mintiendo un
rato** (D-71): compara el `calendarEventId` guardado contra lo que *debería*
existir, no contra lo que Calendar tiene de verdad, así que un borrado a mano
recién se repara en la próxima edición de esa actividad. `npm run
calendario:verificar` (B-125, D-293) le pregunta a la API de Calendar
directamente y, con `--reparar`, recrea lo que encuentra borrado — ver
[`08-operacion.md`](08-operacion.md) § "Verificar contra Calendar de verdad".

### Qué lleva el evento

**Título:** el de la actividad, más el tema del encuentro si tiene.

**Ubicación:** sede, calle, barrio, ciudad y país, para que Google pueda
geolocalizar. Mandar solo la calle no alcanza. Con varias formas de cursar es la
**sede principal** —la de la primera fila que tenga una—, porque el campo que
dibuja el mapa admite una sola dirección; las demás salen en la descripción.

**Mapa:** si la sede tiene coordenadas cargadas (`sede.geo`), el link de la
descripción apunta al punto exacto; si no, a la búsqueda por el texto de la
ubicación (D-10, D-46).

**Descripción:** todo lo cargado en el formulario que sea publicable —
posición en el ciclo ("Encuentro 3 de 8", contando también los encuentros
cancelados: D-95, con la **misma cuenta** que el "3 de 8" de la vista
calendario del panel —que la importa de `@calendario`, D-190— y **mostrada solo
cuando el evento también la muestra**: `esCiclo` tildado y ≥ 2 sesiones, la
misma puerta de los dos lados desde D-292), descripción, tema
y lectura del encuentro, **una entrada por
forma de cursar** con su modalidad y su lugar (sede con "cómo llegar" y link a
Google Maps, o plataforma), arancel con notas,
inscripción con vía, cupo y cierre, material, organizador, tallerista con bio,
y tags.

Cada línea de material es `- <título> (<formato>, <entrega>)`, y el formato
**`otro` no se nombra** (B-182): "Otro" no informa nada al lado del título, y es
el formato donde cae todo lo que no entra en los demás, así que la mitad de las
líneas decían lo mismo. La entrega sí queda: no está en el título. En el
desplegable del panel «Otro» sigue estando, que es otra cosa — ahí hay que poder
elegirlo.

**Lo que nunca lleva** (§5.1): la difusión interna, la URL del material privado,
los uids. El link de la reunión solo si se tildó "publicar el link" en esa
actividad. Ver [`07-seguridad.md`](07-seguridad.md).

## Trigger de rebuild

Con SSG una actividad nueva no existe hasta que se rebuildea (§8). El lazo es:

1. `syncCalendar` y `rebuildPorOpciones` escriben
   `sistema/rebuild.pendiente = true` con el motivo. `syncCalendar` lo marca
   **antes** de hablar con Calendar y por haber cambiado el contenido editable
   de la actividad, no por haber generado operaciones de calendario (B-83,
   D-92): `destacado` y las `imagenes` van al sitio y no al evento. (El ejemplo
   se escribió cuando la imagen era el campo único `imagenUrl`, que dejó de
   existir con D-125 — B-223.)
2. `dispararRebuild` (schedule cada 5 minutos) ve el flag y manda un
   `repository_dispatch` con `event_type: rebuild` a `benoffi7/agenda-literaria`.
3. `.github/workflows/deploy.yml` corre los tests, buildea el sitio y lo
   despliega a Firebase Hosting.
4. Con el dispatch aceptado, el flag baja a `false`.

**El debounce vive en el paso 2:** cinco ediciones seguidas marcan el mismo
documento cinco veces y disparan un solo build. Latencia resultante: ~2-7
minutos, más lo que tarde el workflow.

El workflow también corre a mano desde la pestaña Actions
(`workflow_dispatch`), que es la forma de probarlo y de republicar después de un
cambio de código: no se dispara con el push a `main`.

### Qué pasa si el dispatch falla

El flag queda en `true` y el schedule reintenta con backoff exponencial: a los
5, 10, 20 y 40 minutos del fallo anterior. A los 5 intentos (~75 minutos) se
rinde, para no golpear la API de GitHub cada 5 minutos indefinidamente.

Todo queda en `sistema/rebuild`:

| Campo | Qué dice |
|---|---|
| `intentos` | fallos consecutivos del dispatch |
| `ultimoError` | el error del último fallo (`HTTP 401 Bad credentials`, un timeout…) |
| `ultimoIntento` | cuándo se intentó por última vez — de acá sale el backoff |
| `agotado` | `true` si se agotaron los intentos y dejó de reintentar |

Al agotarse se loguea un `error` (una vez, no uno cada 5 minutos). El contador
se resetea de dos maneras: un disparo exitoso, o **un cambio nuevo** — editar
cualquier actividad rearma los intentos, así que el lazo se recupera solo
cuando el problema de fondo se resuelve.

**Desplegado y verificado de punta a punta desde el 2026-08-25 (B-20).** El PAT de
GitHub en Secret Manager y el secret de deploy ya están creados, y el lazo se
probó disparando un `repository_dispatch` a mano: corrió el workflow y publicó.
[`08-operacion.md`](08-operacion.md) es ahora el runbook para rearmarlo en un
proyecto nuevo o para rotar el PAT, no la lista de lo que falta.

## Sitio público — el listado, el detalle y la cartelera

Construido en **B-227**, el primer frente del diseño de
[`12-sitio-publico.md`](12-sitio-publico.md).

**Desde B-109 el sitio es indexable.** El dominio existe —`agendaleh.ar`, D-165—
y con él llegaron `site` en la config, el `canonical` absoluto y el Open Graph de
todas las páginas, las URLs del JSON-LD, `sitemap.xml`, `robots.txt` y el archivo
`/pasadas`. **Desde B-107 (2026-09-02)** el detalle lleva además un
`BreadcrumbList` (Agenda → Tipo → título, o Agenda → título si el tipo no tiene
hub — B-108) y la home y los cinco hubs llevan un `CollectionPage` con
`ItemList`, ambos con una sola función compartida (`migasDeDetalle` y
`coleccionSchema`) entre las cinco páginas que los usan. **Desde B-112
(2026-09-03)** el sitemap lleva además el `lastmod` de cada actividad, recortado
al día. Lo que sigue faltando del §5.1 del diseño son las cinco imágenes de Open
Graph por tipo (**B-291**). El rebuild automático anda desde el 2026-08-25
(**B-20**).

### El aviso de cookies (B-376, D-250)

En **todas** las páginas del sitio público (nunca en `/admin`) aparece, hasta
que se decide, una franja abajo con «Aceptar» o «Rechazar», los dos botones del
mismo tamaño. **Rechazar no manda nada**: el tag de analítica (GA4, **B-372**)
no se carga hasta que alguien acepta, y quien rechaza no descarga ni un byte de
`gtag.js`. La decisión se guarda en el navegador de quien visita —nunca en
Firestore— y se puede revisar después con el botón «Cookies» que queda en una
esquina. Arquitectura completa en
[`16-analitica-del-sitio.md`](16-analitica-del-sitio.md) §7.

### La home — `/`

#### El tríptico «¿Qué hay ahora?» (B-600, D-320, D-470)

Arriba del buscador y a todo el ancho, la home abre con tres paneles —**Hoy ·
Este finde · Esta semana**— con **dos** encuentros de cada ventana, sorteados:
hora, título, lugar, la categoría en la tinta de su tipo (D-150) y el arancel, y
toda la fila es un link a la página de la actividad. Al pie, «+N más» lleva al
listado de abajo filtrado por los días de esa ventana.

> Los rótulos eran **Hoy · Mañana · Este finde** y el tope era de cuatro filas
> fijas por hora hasta **B-791**, que también convirtió el pie en enlace. Los tres
> cambios los pidió el dueño mirando el sitio publicado; qué se conservó de D-320
> y qué no está en **D-470**.

Contesta la pregunta que el listado no contesta de un vistazo. El listado
ordena por próxima fecha de la **actividad** (§2.2 del `CLAUDE.md`: un club de
ocho encuentros es una tarjeta), así que «¿qué hay el sábado?» —que es una
pregunta sobre el **encuentro**— obligaba a abrir tarjetas. Sale del eje plano
de encuentros que **B-99** ya metía en el `events.json`, sin ningún dato nuevo.

| Panel | Qué agarra |
|---|---|
| **Hoy** | lo que **queda** de hoy — se mira el inicio, no el fin, así que lo que arrancó hace diez minutos ya no está acá (sigue en el listado) |
| **Este finde** / **El finde que viene** | el sábado y el domingo, **menos** hoy. Sin días —hoy es domingo, o el sábado ya se lo llevó «Hoy» y el domingo también— salta al finde siguiente y el rótulo lo dice (D-320) |
| **Esta semana** | los días que faltan hasta el domingo, **menos** los que ya contaron los otros dos. Un domingo queda vacía y el panel no se dibuja |

**Las tres ventanas son disjuntas**, que es lo que sigue vivo de D-320: el mismo
encuentro repetido en dos columnas pegadas se lee como un error de software. Los
rótulos de ahora están **anidados** («hoy» está dentro de «esta semana»), así que
la disjunción la sostiene la resta, y lo que impide que «Esta semana» mienta son
**los días escritos al lado del rótulo** («Esta semana · mar 15 sep a vie 18
sep»).

**Dos filas por panel, y sorteadas** (D-470). Con dos de cinco, un orden fijo
condena a las otras tres a no aparecer nunca; el sorteo usa una **semilla derivada
de los días de la ventana**, así que el build y la island sortean igual —la página
no cambia sola delante de quien la lee— y **rota una vez por día**, no en cada
rebuild.

- **No responde a los filtros.** Contesta una pregunta fija: un panel que dice
  «Hoy» y esconde media programación porque quedó puesto un chip de barrio
  miente con el rótulo puesto.
- **Lo pintan el build y la island**, con el mismo componente y el mismo módulo
  puro. Pesa más que en el listado: «Hoy» envejece de un día para el otro sin
  que cambie ningún dato. Cada panel **escribe los días que abarca** («Hoy ·
  vie 3 sep»), que es lo único que queda en pie con JavaScript apagado y lo que
  impide que el rótulo mienta sin que se note.
- **Tope de dos filas** por panel; lo que sobra se dice en palabras («+4 más
  hoy») y **es un enlace** al listado de abajo con `?cuando=` en los días de la
  ventana. El día sigue sin ser una página del sitio (§2.3) — el pie usa el
  **filtro**, así que no agrega ni una URL indexable (D-470).
- **Un panel vacío no se dibuja**, y la sección entera desaparece si no queda
  ninguno. Lo decidió el dueño mirando el sitio publicado; el argumento contrario
  —«el sábado está libre» es información— está escrito al lado del original en
  D-320.
- **El sello** («Actualizado: vie 3 sep») dice de qué día es la página que se
  está mirando: el sitio es estático y se rehace con unos minutos de latencia.
  **Sin la hora desde B-792** —publicaba, con cinco minutos de precisión, cuándo
  fue la última escritura del panel—; la latencia la explica `/ayuda`.

El cálculo está en [`src/lib/ahoraPublico.ts`](../src/lib/ahoraPublico.ts), puro y
testeado; el markup en
[`src/components/publico/PanelesDeAhora.tsx`](../src/components/publico/PanelesDeAhora.tsx),
que no formatea una fecha, no decide una frase y no lee ninguna `EntradaDeIndice`.

#### El listado

El build imprime en HTML **todas** las actividades vigentes, con su tarjeta,
agrupadas por mes y ordenadas por próxima fecha. Eso es lo que ve Google y lo que
ve alguien con JavaScript apagado.

> ⚠️ **La grilla de tarjetas de B-247 se retiró el 2026-08-31 — ver D-146.** El
> listado es ahora una lista de **filas** sin ninguna imagen. Lo de abajo describe
> lo que dice cada entrada, que no cambió; lo que cambió es la forma.

Desde **B-260** (D-146) el listado son **filas cronológicas**, no tarjetas:
«separadas por una regla fina», sobre la grilla de 12 columnas del sistema visual.
En escritorio, la fecha y el tipo en las columnas 1-3, el título y los metadatos en
4-9 y el arancel en 10-12; en el teléfono son dos —el bloque de fecha y el resto—.
A igual ancho entran tres veces más actividades, que es la densidad que el sistema
pide como principio.

**La fila.** A la izquierda el **bloque de fecha**: un rectángulo de tinta plena con
el día calado en el color del papel —el gesto central del sistema, y la misma pieza
que abre cada encuentro en la página de detalle— con el tipo de actividad al lado, en
una cajita con borde, **en la tinta de su categoría** (D-150). A la derecha, en este
orden, el título, una
línea de metadatos (hora · lugar · cómo se cursa), el ciclo y el aviso de
inscripción. El arancel cierra la fila, alineado a la derecha. Es el orden en que se
decide: cuándo, qué es, dónde y cuánto sale.

**El listado no tiene imágenes** — ni foto real ni portada generada (D-146). Es una
decisión de forma, no la ausencia de una portada: la página no pide un solo byte de
imagen, que es la mejora de rendimiento más grande del rediseño. La foto **sí** sigue
en la página de detalle, cuando la actividad tiene una — y desde **B-296** son todas
las que tenga, no solo la portada.

Lo que la tarjeta tiene que decir bien es del dominio, y sale de
`src/lib/tarjetaPublica.ts`, que es puro y testeado:

| Caso | Qué dice |
|---|---|
| un ciclo | «Ciclo de 4 encuentros · empieza el 9 de septiembre», y el verbo cambia con el reloj de quien mira: «empezó» si ya arrancó, «terminó» si pasó |
| «a la gorra» | con el acento y con peso, igual que «gratis». Es la mitad de los casos del circuito y no entra en el binario gratis/pago (§4.1 del `CLAUDE.md`) |
| inscripción cerrada | «Las inscripciones cerraron», calculado con el reloj de quien mira y no con el del build (B-111) |
| cupo completo | «Cupo completo · consultá por lista de espera» — pero **después** de «cerraron»: con la inscripción cerrada, la lista de espera no va a ningún lado |
| cómo se cursa | de `modalidades[]` y no del escalar (B-224): una presencial que además es online dice «y online» |
| destacada | un rótulo en versalitas sobre el título |
| la fecha | en tres piezas (`bloqueDeFecha`), para que el bloque las pinte a dos cuerpos: el día grande y el resto en versalitas |

Encima va una island de React (`client:load`) que hace **un solo fetch** de
`/events.json` y filtra, busca y ordena **en memoria** (§2.5). Cuando el índice
llega, la island **saca del DOM los dos bloques del build** —la lista y el
tríptico— y renderiza los suyos con los mismos componentes (`FilaDeActividad` y
`PanelesDeAhora`) — una sola definición del markup, y como el estado
inicial es el del build, no hay parpadeo. Si el fetch falla, la lista del build se
queda donde está, los controles quedan deshabilitados y hay un aviso chico: nunca
una pantalla vacía.

| Control | Qué hace |
|---|---|
| **Buscar** | contra `searchText`, con el `normalize` del §6: acentos y mayúsculas dan igual. Dos palabras se exigen **las dos** |
| **Cuándo** | Próximas (default) · Este mes · Próximos 3 meses · cada mes con actividad **desde el mes pasado**; lo anterior vive en «Lo que ya pasó» (D-1276) |
| **Filtros** (colapsados, con el número de puestos al lado) | tipo, **arancel**, cómo se cursa, **provincia** y —según cuál se elija— **barrio** (CABA) o **ciudad** (el resto), y temas; más «solo con inscripción abierta» y «solo ciclos / solo encuentros únicos». **La geografía es una cascada de dos niveles desde B-950** (D-710) y no una lista plana: sin provincia elegida no se ofrece ninguna de las dos, porque con los treinta y pico de barrios cargados un riel de chips deja de servir. La excepción: un eje con valores puestos se muestra igual aunque la cascada no lo abra, para que un enlace compartido (`?barrio=boedo`) no deje un filtro aplicado sin control para sacarlo |
| **Ordenar por** | Próximas primero (default) · Recién agregadas · Título (**D-137**) |

Los chips **no tienen nada cableado**: salen de `opciones.*` del propio
`events.json` (§4.4), con el número de actividades de cada uno, y el que daría cero
no se muestra. AND entre grupos, OR adentro de cada grupo.

**El arancel es el segundo eje, y adentro «Gratis» y «A la gorra» van primero**
(B-271, **D-151**). Los chips se ordenan por cantidad, y con 33 arancelados contra 8
gratis el que la gente busca quedaba tapado por el que más aparece; y el eje, tercero
detrás de «Cómo se cursa», caía abajo del corte del panel de `65svh` en el teléfono.
El filtro estaba y funcionaba: lo que no se podía era encontrarlo.

**La cajita de la categoría lleva el color de su tipo** (B-270, **D-150**), derivado
del nombre interno o elegido desde Opciones. Es lo único de color variable de la
página: el resto sigue siendo la paleta de tres tintas del sistema. Desde B-273
(**D-153**) la cabecera del detalle lleva **el mismo** color, y lo lleva al revés
—tinta plena con el texto calado—, que es un par de contraste distinto y medido
aparte.

Todo lo puesto viaja en la **query string**
(`/?q=cronica&tipo=taller&barrio=boedo`), para poder compartir un filtro por
WhatsApp y para que volver desde una página de detalle recupere lo que estaba
filtrado.

Cuando no queda nada, la pantalla vacía **dice qué filtro sacar** — y el que ofrece
lo probó primero: sugerir «sacá el barrio» cuando sacarlo tampoco alcanza es peor
que no sugerir nada.

**En el teléfono los controles no se comen la pantalla** (D-143): arriba quedan el
buscador y una fila con «Filtros (N)» y el orden; «Cuándo» vive adentro del panel; el
panel abierto está topeado a `65svh` con scroll propio y cierra desde abajo con «Ver N
actividades». Y **desde B-238** (2026-09-03) es la **hoja inferior** de verdad que
pide el §8: una capa modal con trampa de foco, cierre con `Escape`, cierre tocando el
fondo, y `pushState` para que el botón atrás del teléfono la cierre en vez de sacar a
la persona del sitio — las cuatro cosas por el mismo cableado que ya usan las dos
capas del panel (`useCapaModal`, `src/lib/capaModal.ts`).

**Accesibilidad:** link «Saltar al listado» como primer elemento enfocable, un solo
`h1`, los meses como `h2`, los chips como `<button aria-pressed>` dentro de
`fieldset`/`legend` y navegables con las flechas (la misma aritmética de `foco.ts`
que usa el panel), el contador de resultados en un `aria-live="polite"`, foco
visible en todo, blancos táctiles de 44px y `prefers-reduced-motion` respetado.
`tests/listado-del-sitio.test.ts` fija lo que se puede leer del markup —que ningún
`div` lleve `onClick`, que nadie apague el anillo de foco, que la portada no aporte
nombre accesible— además del contraste.

**Al pie de la home van dos cosas más, y en este orden** (B-113 y B-231).

Primero la tira **«Explorá por»** (`ExploraPor.astro`, **B-108**), que **reemplazó**
a la tira «La agenda mes por mes» que había puesto B-113: los meses son ahora
**un grupo más** de esta tira, junto con los hubs de tipo, de barrio y los dos
temáticos (`/online`, `/gratis`). El §4.1 del diseño los dibuja justo así, en una
sola fila («Online · Gratis · Septiembre · Octubre»), porque para quien mira son
la misma pregunta — «qué otras formas hay de recorrer esto» — y dos tiras
seguidas con el mismo aspecto se leerían como una repetida.

Sin esta tira los hubs y las páginas de mes serían URLs indexadas **sin un solo
enlace interno**, y una página así vale casi nada para un buscador aunque
responda (el mismo argumento con el que el §2.1 del diseño justifica
`/pasadas`). Quién decide qué grupos aparecen es `exploracionDeLaHome`
(`src/lib/hubsPublicos.ts`), no la plantilla: llega ya armada, sin los hubs
vacíos y sin los meses vencidos. Los meses incluyen el **mes en curso** además de
los siguientes, por lo mismo de siempre: su página se genera igual, y dejarla
afuera de la tira sería generar una página a la que nada apunta. El mes vencido
no se enlaza nunca: existe para quien tenga la URL, no para mandarle gente.

Después, el bloque corto de `/suscribirse` (`SuscribirseResumen`): el botón de
Google y un enlace a la página entera. Va ahí porque es donde la decisión se toma
—quien ya vio que hay actividades y no quiere perdérselas—; entrar a una página
aparte para suscribirse lo hace quien ya decidió. Tres detalles que no se ven:
va **fuera** del contenedor que la island reemplaza al hidratar (adentro lo vería
solo quien tiene JavaScript apagado), aparece **también con el listado vacío o
filtrado a cero**, que es cuando más sirve —la alternativa que se ofrece hoy es
«volvé en unos días», que le deja el trabajo a quien llega—, y su encabezado
cuelga del `h1` de la página sin saltear un nivel.

### El detalle — `/actividad/{slug}`

Una página estática por actividad publicada —y por cada cancelada que llegó a
estarlo (**B-110**)—, **con cero JavaScript**. Es la que recibe el tráfico: la mayoría cae acá desde Google o desde un link de Instagram, y
tiene una sola pregunta — ¿esto me sirve y todavía puedo entrar?

**Arriba va la portada**, si hay imagen, **entera y sin recortar** — con la
proporción de esa imagen y el alto topeado en 70 % de la pantalla (**D-147**). Hasta
el 2026-09-01 iba recortada a `--aspect-portada` (16/9) con `object-cover`, y como
los flyers reales son verticales eso dejaba afuera el **51 %** de la imagen: el
título y la fecha, que en un flyer están tipografiados adentro del JPEG. Lo que el
§4.3 del diseño quería evitar —que un flyer empuje la fecha fuera de la pantalla— lo
resuelve el tope de alto y no la proporción fija (**D-144**, corregido por D-147).
Sin imagen no hay hueco: la ficha es lo primero.

**En la ficha, «Dónde» lleva la dirección, y la dirección es el link al mapa**
(pedido del dueño, 2026-09-29): «Mandolina · Belgrano» y abajo «Manuel Ugarte
2439», que abre Google Maps. Si hay coordenadas y no dirección, dice «Ver en el
mapa». Solo con un único lugar: con dos sedes no se sabe a cuál lleva, y cada una
conserva su «Ver en el mapa» en «Cómo se cursa». El link es el mismo `sede.mapa` de
allá (`construirLinkMapa`, el del evento de Calendar), así que no hay un segundo
armador (`mapaDeFicha` en `detallePublico.ts`).

**Desde B-321, la portada también pide la miniatura de 480px (B-220) como
candidato chico de `srcset`, con el original como candidato grande y como
`src`.** En un teléfono, donde la portada se pinta a ~343px CSS, eso baja el
archivo de 480px en vez del de 1600px — y en una pantalla de alta densidad el
navegador elige solo el original, porque la densidad de la miniatura queda por
debajo de lo que el dispositivo pide: nunca se ve borrosa (ver B-321 en
`docs/BACKLOG.md` para el porqué completo).

**Arriba va una sola imagen: la portada.** Una actividad puede tener hasta cuatro
(DEC-7b) y las demás salen **al final del contenido** — ver «Las demás imágenes»
más abajo. Hasta el 2026-09-02 no salían a ninguna parte (**B-296**).

Antes que nada, si corresponde, **un solo aviso**: se canceló, ya pasó, la inscripción
cerró o el cupo está completo. Los cuatro pueden valer a la vez y mostrarlos apilados
es la forma de que no se lea ninguno, así que la prioridad —del más irreversible al
menos— la decide el view-model y no una plantilla encadenando condiciones. Cerró un
bug: una actividad con **todos** los encuentros cancelados decía «ya pasó» (**B-254**).

**Una actividad cancelada no devuelve 404 si llegó a publicarse** (**B-110**, §7.3
del diseño). La página se conserva, con la franja «Esta actividad se canceló»
arriba de todo —por delante de cualquier otro aviso, porque es la única que
contesta la pregunta con la que se entra desde un link de hace tres semanas—, sin
botón ni canal de inscripción, con las **fechas intactas** y `eventStatus:
EventCancelled` en el JSON-LD, sin `offers`. No entra al `events.json`, ni al
listado, ni a la cartelera: existe solo para quien tiene el link.

«Estuvo publicada alguna vez» no es un campo del modelo. Se prueba primero por que
alguna sesión conserve `calendarEventId` —la heurística que propone el §7.3— y,
como el propio sync la borra al cancelar, en la práctica se resuelve leyendo
`/actividades/{id}/versiones`: si hay una versión con `estado: 'publicado'`, la
actividad estuvo pública. Ver **D-159**.

Después va «la ficha» —cuándo, dónde, cuánto, cómo me anoto— y el botón, con el
verbo de la vía real: «Escribir por WhatsApp» a un `wa.me` con mensaje precargado,
«Mandar un mail» a un `mailto:` con asunto, «Escribir por Instagram», «Anotarme en
el formulario». Si el destino no sirve para esa vía no hay botón y el canal se
muestra como texto: un botón que no lleva a ningún lado es peor que ninguno. Sin
inscripción dice «Entrada libre». Con la actividad pasada tampoco hay botón — **el
CTA se decide por fecha y no por `abierta`**, que sin fecha de cierre queda en true
para siempre y mostraría «Anotate» en un taller de hace un año.

**En el teléfono ese es el único CTA de la pantalla, y está siempre a mano**: de `sm`
para abajo el botón del flujo no se pinta y el mismo enlace vive en una barra fija
abajo, **sin una línea de JavaScript** (**D-145**, que cierra la mitad «CTA fijo» de
B-238). Uno y solo uno por pantalla: dos enlaces al mismo lugar hacen que quien
escucha la página oiga el mismo botón dos veces.

Después: la descripción completa respetando los saltos de línea, la lista de
encuentros con su tema y su lectura —los pasados atenuados, los cancelados tachados
y con su motivo al lado (B-98),
el próximo marcado, y el título **sin repetir la cuenta** que la ficha ya dio
(**B-258**)—, quién lo da con su bio, el material, cada forma de cursar con su sede y
su link al mapa, y quién organiza.

**Las demás imágenes** (**B-296**, **D-168**). Al final del contenido, antes del
colofón de quién organiza, una tira con las imágenes que no son la portada: dos
columnas —tres en escritorio cuando son tres—, cada una entera y con **su** propia
proporción, diferidas (`loading="lazy"`) y con la caja reservada para que no salte
nada al cargar. **Con una sola imagen la sección no existe**, y ese es el caso del
87 % de las actividades que tienen imagen (26 de 30, medido el 2026-09-02).

Va al final y no debajo de la portada por tres motivos que apuntan al mismo lugar:
la pregunta de la página se contesta arriba, `loading="lazy"` solo sirve si las
imágenes están de verdad abajo del pliegue, y las secundarias son de apoyo — el
afiche es la portada.

**El texto alternativo de las secundarias está vacío a propósito**, y el
encabezado dice cuántas hay: «Dos imágenes más». DEC-7a deriva el texto
alternativo del título de la actividad, y repetido en tres imágenes es peor que no
tenerlo — un lector de pantalla anuncia tres veces lo mismo y no distingue
ninguna. El **epígrafe**, cuando está cargado, es el pie de **su** imagen y es lo
único que la describe. Toda la discusión, con las cuatro salidas que se evaluaron
y los pesos medidos, en **D-168**.

**Sin lightbox:** la tira no lleva enlaces ni JavaScript, y no agrega ninguna
parada al orden de tabulación.

**SEO:** `<title>` con el título de la actividad primero y el barrio adentro, `meta
description` con el resumen, y datos estructurados de `schema.org` — un `Event`
para una fecha suelta y un `EventSeries` con un `subEvent` por encuentro para un
ciclo, con las fechas en offset de Buenos Aires y los cancelados marcados sin
perder su fecha original. Con `arancel: gratis` se emite `price: "0"`; con
cualquier otro **no se emite precio**, porque el arancel es un slug y no un monto.

**Lo que la página NO muestra**, y es decisión y no olvido: el link de la reunión,
ni siquiera con la casilla tildada (**D-139**). Desde **B-240** / **D-158** la
casilla lo dice: se llama «Publicar el link en el evento del calendario», porque
ese —y el `events.json`— es el único lugar a donde sale.

### Los hubs — `/tipo/{slug}`, `/barrio/{slug}`, `/ciudad/{slug}`, `/online`, `/gratis` (B-108, B-951)

Cinco clases de página, un solo componente (`CuerpoDeHub.astro` +
`src/lib/hubsPublicos.ts`), **cero JavaScript** y **cero lecturas nuevas** de
Firestore: salen del mismo índice memoizado que ya arman la home y
`events.json`. Capturan las búsquedas que un filtro no puede ganar porque no
tiene URL, `<title>` ni `h1` — «taller de escritura villa crespo», «taller de
escritura en Mar del Plata», «club de lectura online», «actividades literarias
gratis» — (§2.1 del diseño).

**La clase de ciudad es de B-951 y solo pudo existir después de B-950.** Un hub
de taxonomía se emite únicamente para las opciones **aprobadas** con actividad
publicada, y mientras `ciudad` fue un `<input>` de texto libre no tenía
aprobación: habría sido una URL indexada por cada string tipeado. **No hay hub de
provincia**, y es una decisión: sus 24 valores están sembrados, así que emitiría
hasta 24 páginas casi todas vacías, y la consulta que ganaría la pelea mal contra
la de la ciudad. La provincia se dice en el renglón de lugar y no se enlaza.

**Un hub es el filtro de la home hecho página.** `/tipo/taller` aplica el mismo
`filtrarPublico` que el chip «Taller», con el mismo `cuando` por defecto
(«próximas»); los dos temáticos aplican **dos valores a la vez** del filtro que
ya existe — `/online` es `modalidad ∈ {virtual, hibrido}`, `/gratis` es
`arancel ∈ {gratis, a-la-gorra}` — así que no hay una segunda implementación del
filtrado que pueda divergir de la de la home (la clase de bug de B-88).

| | |
|---|---|
| `/tipo/{slug}`, `/barrio/{slug}`, `/ciudad/{slug}` | Uno por cada slug de `/opciones/{tipo,barrio,ciudad}` que tenga **al menos una actividad publicada** (vigente o pasada). Como una actividad publicada no sale nunca del índice (queda en `/pasadas`), el conjunto de hubs emitidos **solo puede crecer**: un hub que existió una vez no se vuelve un 404 |
| `/online`, `/gratis` | Siempre existen, incluso sin nada vigente — son secciones fijas del sitio y no un valor de taxonomía que puede quedar sin uso |
| slug de la URL | siempre el **slug** de la taxonomía, nunca el label (§4.1, trampa 10): el label se puede renombrar y una URL no |
| sin nada vigente | la página **no se borra**: se genera con un aviso («Ahora no hay talleres con fecha próxima») y sale con `noindex`, fuera del sitemap — un 404 sobre una URL indexada es peor que una página honesta y vacía |

**`noindex` y "está en el sitemap" son las dos mitades de la misma señal, nunca
una sin la otra** (`esIndexable`, fijado en las dos direcciones por
`tests/hubsPublicos.test.ts`): los dos temáticos son siempre indexables, los de
tipo y barrio lo son si tienen algo vigente.

Cada hub lleva un `<h1>`, una `meta description` con hasta tres títulos reales y
un párrafo de contexto — escrito a mano para los cinco tipos y los dos
temáticos, autogenerado con el nombre del barrio para los de barrio. El «buscar
dentro» que pide el §4.4 del diseño no necesita una island propia: es el chip
del filtro ya preaplicado, con un link `?tipo=taller` a la home para sacarlo.

La navegación entre hubs —y hacia los meses— es la tira **«Explorá por»**, ver
más abajo.

### `/organiza/{slug}` — todo lo de un organizador (roadmap 1.5, B-2172)

Una página por organizador: **lo que viene** y, abajo, **lo que ya pasó**. La
enlaza el «Todo lo de…» del bloque «Organiza» del detalle de cada actividad suya, y
solo si la página existe. **No es un hub**: no es un chip del filtro de la home,
muestra también el pasado y no entra en «Explorá por» (serían cientos). Vive en
`src/lib/organizadorPublico.ts` + `src/pages/organiza/[slug].astro`.

| | |
|---|---|
| cuándo existe | la opción de `/opciones/organizador` está **aprobada** y tiene al menos una actividad publicada, vigente o pasada. Un organizador tipeado y sin aprobar no tiene página; **«Sacar la página» en Opciones** la apaga para siempre (`sinPagina`, B-2179): es lo que se usa si una persona lo pide. Borrar la opción también la saca, pero dura hasta que alguien guarde una actividad con ese nombre —el alta la recrea—; sirve para el relleno de B-2178 si además se corrigen sus actividades |
| sitemap e indexación | si tiene algo por venir. Con solo pasado se emite con `noindex` y fuera del sitemap: el mismo par que los hubs |
| el nombre | el que muestra el detalle (la etiqueta de la opción), leído de la entrada del índice y no de la lista, que es privada |
| Instagram y web | desde el 2026-10-06, debajo del título: los de sus actividades publicadas (el más repetido, comparando el handle normalizado), **solo si se pueden enlazar con seguridad** (`enlaceInstagram`, `urlSegura`, los del detalle). Es lo mismo que el bloque «Organiza» de cada actividad ya publica (`contactoDeOrganizador`) |
| la URL | el slug de la opción, nunca el nombre (trampa 10) |

**«Quién organiza» (`/organiza/`, 2026-10-06)** es el índice: todas las páginas de
organizador en orden alfabético, cada una con cuántas actividades tiene por venir
(`indiceDeOrganizadores`). Se enlaza desde el pie y desde cada página de organizador;
se genera siempre (el enlace del pie no puede dar 404) y entra al sitemap solo si
alguna página de organizador se ofrece, si no lleva `noindex`.

La lista de organizadores no viaja en el índice: la lee el build
(`contenidoDelSitio`) y la reciben `caminosDeOrganizador`, el sitemap y el detalle.

### `/cartelera` — la pared de afiches (B-265)

Todos los flyers de lo que está por pasar, grandes, uno al lado del otro, cada uno
enlazando a su actividad. **Cero JavaScript**, como la página de detalle.

Es la página que le da sentido a cargar el flyer, y la otra mitad de B-264: el
panel dice «sin imagen no entra en la cartelera», y esto es la cartelera.

**Una pared, no un carrusel.** Nada avanza solo — «en continuado» quiere decir que
no termina, no que se mueva—, así que tampoco hay animación que reducir para quien
pidió `prefers-reduced-motion`. Son **columnas de CSS** y no una grilla: una grilla
alinea filas y con afiches de altos distintos cada fila deja huecos debajo de los
más bajos.

**El número de columnas está atado a la cantidad**, y eso resuelve el caso de
pocos: con ≤2 afiches va **una** columna con tope de ancho —hoy, dos flyers
grandes uno abajo del otro—, con ≤5 van dos y de ahí en más tres. Con **cero** no
se dibuja una grilla vacía: se dice qué es la página y se manda a la agenda.

Qué entra: **una imagen por actividad** (la portada, que es el flag de «esta es la
que quiero que se vea al compartir») y **solo lo que todavía va a pasar**, la misma
regla que la home. Ordenado por fecha próxima, con desempate por título.

Eso **no cambió con B-296**: la pared sigue mostrando una sola por actividad. Las
demás se ven en la página de la actividad, que es donde tiene sentido mirarlas; una
pared con las cuatro deja de ser una pared de flyers y pasa a ser un álbum.

Cada afiche lleva al pie una regla fina y tres líneas —tipo y fecha, título,
lugar— y el epígrafe si lo hay. El bloque entero es el enlace.

Los detalles y las alternativas descartadas están en **D-148**; el peso medido, en
**D-149** y **B-266**.

**Desde B-320, cada afiche pide la miniatura de 480px (B-220) y no el original**,
y **desde D-210 solo si el build la confirmó contra Storage**
(`urlDeMiniaturaSiExiste` + `miniaturasConocidas()`), nunca derivada a ciegas. El
`<img>` lleva `srcset` con la miniatura como candidato chico y el original como
grande, y el original queda siempre en `src`. Si la miniatura todavía no está
confirmada, el `srcset` sale **sin ese candidato**: un candidato que da 404
**rompe** la imagen, no degrada al `src` (B-1791 corrigió este párrafo, que decía
lo contrario). Recorrer la pared entera pasa de 3518,5 KB a 1032,4 KB (−71 %) con
las 30 imágenes de producción, y con eso **B-266 queda resuelto del todo**.

### `/agenda/{aaaa-mm}` — qué hay en un mes (B-113)

Una página por mes, con **cero JavaScript** como el detalle y la cartelera, y
**cero lecturas nuevas** de Firestore: sale del mismo índice memoizado que ya
arman la home y el `events.json`.

Es la sección más acotada del sitio, y las cuatro condiciones son del §2.2 del
diseño:

| Condición | Por qué |
|---|---|
| solo el mes en curso y los siguientes | un archivo de meses viejos es trabajo de `/pasadas`, no de acá |
| solo meses con **3 o más** actividades | con menos, la página es un casi-duplicado de la home compitiendo en Google con la página de detalle de cada una: resta en vez de sumar |
| no va en la navegación | se llega desde la tira de la home |
| cuando el mes termina, la URL no se rompe | se emite **una última vez**, con un aviso, una salida y `noindex`. Nunca un 404 sobre una URL que estuvo indexada |

El horizonte hacia adelante **sale de los datos** y no de un número de meses: un
ciclo cargado para marzo del año que viene tiene su página. Un horizonte fijo
—«los próximos seis»— la dejaría afuera en silencio.

**Un ciclo que cruza dos meses aparece en los dos**, con la fila recalculada para
cada uno (§7.5): el bloque de fecha muestra un encuentro de *ese* mes, el orden
sale de las fechas de *ese* mes, y el subtítulo dice cuántos caen ahí. Lo que **no**
se recorta es el total: «Ciclo de 8 encuentros · 4 en septiembre, del 3 al 24».
Decir «Ciclo de 4 encuentros» en septiembre cuando son ocho no sería un recorte,
sería información falsa sobre lo que alguien está por decidir.

El título y la bajada cambian de verbo cuando el mes pasó («Qué hubo en agosto de
2026»), por lo mismo que la tarjeta dice «empezó» y no «empieza» (§7.2).

Lo que falta: el enlace desde la página de detalle («más en septiembre» del §2.2)
es **B-280**. El aviso del mes vencido ya apunta a `/pasadas` —**B-281**, cerrado
con B-109— y «sale del sitemap» dejó de ser un `noindex` como sustituto: el
sitemap existe y la vencida no entra, así que las dos mitades del §2.2 están
puestas. Los desvíos que quedan están en **D-155**.

### `/pasadas` — el archivo (B-109)

Todo lo publicado que ya pasó, agrupado por mes y **de lo más reciente a lo más
antiguo**, con cero JavaScript y cero lecturas nuevas de Firestore.

**No es una sección más: es lo que hace que ninguna página de detalle quede
huérfana** (§2.1 del diseño). Una actividad que pasó sale del listado, de los
hubs y de las páginas de mes, y su entrada del sitemap **se acaba a los 90
días**: a partir de ahí ésta es la única página del sitio que la enlaza, y una
página sin links internos vale casi nada para un buscador aunque responda.

Para quien entra hace otro trabajo, y es el que explica la cabecera: casi todo el
circuito literario es cíclico, así que la respuesta a «llegué tarde» no es un
cartel de error sino **a quién seguir** — «muchas de estas actividades se
repiten: si te interesa una, seguí a quien la organiza».

| | |
|---|---|
| qué entra | todo lo **publicado** que ya pasó, para siempre. «Pasó» es la misma definición del filtro «Cuándo» de la home (`estadoDe`), no una segunda |
| qué **no** entra | las canceladas (§7.3: no son algo a lo que se pueda ir). No hace falta filtrarlas: la página recibe `EntradaDeIndice[]` y una cancelada nunca entra al índice |
| el invariante | **la home y `/pasadas` parten en dos las publicadas**: ninguna en las dos, ninguna en ninguna. Es lo que fija `tests/pasadas.test.ts`, y la forma de que no aparezca una página huérfana sin que nada lo diga |
| cómo se llega | desde el pie de **todas** las páginas y desde el aviso de un mes vencido (que hasta B-109 mandaba a la home — **B-281**) |

Dos desvíos del §4.5, los dos en **D-167**: no tiene buscador —la island filtra
lo vigente y enseñarle un modo nuevo es un cambio de la island, **B-292**— y las
filas **no van atenuadas**, porque el sistema visual prohíbe las opacidades
(B-235) y la fila ya distingue una pasada por la tinta del bloque de fecha.

### `sitemap.xml` y `robots.txt` (B-109)

Dos endpoints estáticos escritos a mano, **no `@astrojs/sitemap`**: las reglas de
qué entra son propias, y el integrador armaría el sitemap **de lo que hay en
`dist/`** — donde están, a propósito, todas las páginas que no tienen que estar en
el sitemap.

| Qué | Entra al sitemap |
|---|---|
| las páginas fijas (`/`, `/cartelera`, `/pasadas`, `/suscribirse`, `/ayuda`, `/contacto`, `/anunciar`) | siempre |
| una publicada con fechas por venir | siempre |
| una publicada que ya pasó | hasta **90 días** después de su última fecha |
| una cancelada que estuvo publicada | hasta **30 días** después de su última edición |
| un mes | solo si tiene 3 o más actividades **y no venció** |
| `/admin`, `/events.json`, `/version.json` | nunca |

**Salir del sitemap no es dejar de existir.** Las tres páginas que salen siguen
respondiendo: la de una pasada porque está linkeada de Instagram y de grupos de
WhatsApp (trampa 10) y sigue en `/pasadas` para siempre; la de una cancelada
porque existe para quien tiene el link y para que Google pueda tachar el
resultado que ya indexó; la de un mes vencido porque su URL estuvo indexada.
Nunca un 404 sobre algo que estuvo publicado.

**`lastmod`, desde B-112 (2026-09-03), y solo para las actividades.** Sale de
`updatedAt`, recortado al día (D-138) — la fecha del build en las N entradas era
la alternativa descartada, porque le enseña a Google que nuestras fechas mienten
(cada rebuild por una coma diría que cambiaron todas). Los hubs, los meses y el
resto de `RUTAS_FIJAS` siguen sin `lastmod`: no tienen una fecha de edición
propia que declarar.

El `robots.txt` bloquea `/admin` y anuncia el sitemap. **El `Disallow` no
reemplaza al `noindex` de la página**: un `Disallow` impide el rastreo y por eso
mismo impide *leer* el `noindex`, así que Google puede listar una URL bloqueada
si alguien la enlaza. Son dos mitades de cosas distintas y están las dos. Los
endpoints de datos **no** se bloquean: son públicos y se sirven igual, y una línea
de `robots.txt` que no protege nada es una línea que hay que mantener.

### `/events.json`

El índice que la island filtra (B-106). El build lo arma leyendo Firestore con el
Admin SDK y sale como archivo estático.

**Desde D-1276 va en dos archivos:** `/events.json` (lo que termina desde el mes
pasado, o no tiene fechas) y `/pasadas.json` (el resto), con la misma forma y las
mismas opciones; los parte `separarIndice` en `eventsJson.ts`. La home baja solo el
primero; `/pasadas` y los favoritos, los dos (`src/lib/indiceEntero.ts`).

Desde B-227 los tres artefactos del build —el índice, el HTML de la home y cada
página de detalle— salen de **una sola lectura**, en
`src/lib/contenidoDelSitio.ts`. Ahí vive también el
`where('estado','==','publicado')` del §5.3, que antes estaba en el endpoint: con
tres consumidores, tenerlo tres veces era tener dos copias que se pueden olvidar de
actualizar. **Un borrador no entra al índice ni genera página.**

Tres cosas del índice que conviene saber antes de consumirlo:

- **Recorta más que `toPublic`.** No lleva `descripcion` (va un `resumen` de ~160
  caracteres), ni `inscripcion.destino`, ni la dirección o las indicaciones de la
  sede, ni el material, ni el tema y la lectura de cada encuentro, ni la bio del
  tallerista. Todo eso vive en el HTML del detalle. El motivo principal no es el
  peso: es que servir el mail de inscripción en el índice lo entrega **en lote y en
  un solo GET**.
- **Lleva `cierraEn` y no `abierta`** (B-111): el booleano se calcula con el reloj
  del build y se congela hasta el rebuild siguiente.
- **Las opciones de taxonomía viajan en el mismo archivo** (§4.4), así que los chips
  de filtro no tienen nada cableado. Desde B-270 una opción puede llevar además
  `tono`, el matiz de la categoría, **solo si alguien lo eligió a mano y solo si es
  un entero de 0 a 359**: el caso normal es que no esté, porque el color se deriva
  del slug con la misma función en el build y en el cliente. Publicar el derivado
  sería mandar en cada build un número que el consumidor ya calcula (**D-150**).
- **Y desde B-227 lleva `creadoEn`**, la fecha de alta con precisión de día: es la
  clave del orden «Recién agregadas» y lo único que se agregó a la frontera de
  privacidad (**D-138**). La hora no sale, y `updatedAt` tampoco.

`toPublic.ts` (la frontera de privacidad) y `normalize.ts` (la búsqueda) ya estaban
escritos y testeados: eso es lo que hizo que esta pieza fuera corta.

### `/ayuda` y `/contacto` — las dos páginas de texto (B-232)

Las primeras dos páginas del sitio público terminadas. No leen `events.json` ni
Firestore: son texto, y por eso pudieron escribirse antes que el listado.

**`/ayuda`** le habla a **quien busca una actividad**, no a quien la carga — la guía
del panel es otra cosa y vive adentro del panel. 22 preguntas en cinco
grupos, todas abiertas, con un ancla estable cada una (`/ayuda#a-la-gorra`) para
poder mandar el link de una respuesta suelta. Contesta, entre otras: que esto **no
es una plataforma de inscripción**, qué es cada tipo de actividad, qué quiere decir
«a la gorra», por qué un ciclo es una tarjeta y no ocho, y **por qué el link de la
reunión no está publicado** (§5.1, trampa 5).

**Desde B-902 la Guía tiene su propia pregunta**, «¿Esto solo tiene actividades?»,
justo después de «¿Qué es esto?» (ancla `/ayuda#la-guia`). Antes era el tercer
párrafo de esa primera respuesta, y por contabilidad: la vigesimosegunda pregunta
obligaba a corregir los conteos de la doc. Las secciones que nombra **no están
escritas**: salen de `directoriosDisponibles()`, las mismas que linkea `/guia` y en
el mismo orden. El párrafo viejo no las enumeraba para no llevar una cuenta más, y
aun así había quedado corto: decía tres cuando B-960 ya había sumado bibliotecas.
Enlaza `/guia` y no cada sección.

**`/contacto`** son dos `mailto:` con el asunto ya puesto, que es lo que permite
separar una sugerencia de un error en la bandeja sin abrirlos. Cada motivo dice qué
conviene contar, y la página cierra con qué pasa después: lo lee una persona y puede
demorar.

**Y desde B-839 ofrece un tercer canal: el DM de Instagram**, pedido del dueño. En
este circuito el DM es **el canal real** —se anuncia por Instagram y se responde por
Instagram— y pedirle a alguien que abra el mail para avisar que una fecha cambió es
pedirle que use nuestro canal y no el suyo. El handle ya estaba en el chrome, pero
como **identidad** («seguinos») y no como forma de escribirnos.

Va en su **propia sección y no como un tercer bloque**, y el motivo es el mismo que
tiene escrito el asunto comercial de B-770: `MOTIVOS_DE_CONTACTO` es la lista de
**motivos** —por qué escribís— y la página deriva sus bloques recorriéndola, así que
un tercero le pondría una tarjeta más a una página cuya forma es «una elección entre
dos» (B-253). Instagram no es un motivo, es un **canal**: contesta «por dónde». Y
encima **un DM no tiene asunto**, que es justamente lo único que esos dos bloques
comparten.

La sección dice también por qué el mail sigue siendo la primera opción, y eso no es
letra chica: un DM no llega con asunto y **se pierde entre las solicitudes de
mensaje** de una cuenta que no te sigue. Decirlo es lo que evita que el canal cómodo
se coma al que deja rastro.

Tres cosas que no se ven mirando las páginas:

- **El contenido es data, no marcado** (`src/lib/ayudaDelSitio.ts`,
  `src/lib/contactoDelSitio.ts`), y lo que se puede derivar se deriva: el glosario de
  tipos y el de aranceles salen de `opciones-base.json`, los motivos salen de
  `MOTIVOS_DE_CONTACTO`. Agregar una categoría base deja la ayuda incompleta y el
  test la nombra. Ver **D-135**.
- **Nada de `mailto:` escrito a mano.** La dirección y los asuntos salen de
  `enlaces.ts` (B-228); el test falla si aparecen en el marcado de una página.
- **Sin acordeón y sin JavaScript.** Ver **D-136**.
### `/suscribirse` — llevarse la agenda al calendario propio (B-230)

La segunda página del sitio público. Explica cómo suscribirse al Google Calendar
del proyecto, que es un **espejo de solo lectura** de lo que se carga en el panel
(§2.1): un evento por encuentro, y quien se suscribe recibe los cambios sin hacer
nada.

Cuatro caminos, cada uno con su botón y sus pasos:

| Camino | Adónde va | Por qué está |
|---|---|---|
| **Google Calendar** | el `cid` en base64 que arma `enlaces.ts` | es el calendario de quien usa Gmail o Android |
| **iPhone, iPad y Mac** | el mismo calendario con esquema `webcal:` | **abre la aplicación Calendario**; con un `.ics` común el teléfono descarga un archivo que hay que ir a buscar a Archivos, y eso copia las fechas una vez en lugar de suscribirse |
| **Outlook, Thunderbird y el resto** | la dirección pública del `.ics`, escrita y con botón de copiar | el paso que se falla es encontrar la opción que la acepta, así que los pasos nombran el menú de cada programa |
| **Solo mirarlo** | el calendario en la web de Google | mirar sin suscribirse es un caso real, y decirlo evita que alguien crea que se suscribió |

Y una sección de **lo que el calendario no hace**, que son las tres sorpresas que
se descubren tarde: no inscribe (cada actividad se anota por su canal), casi nunca
trae el link de la reunión —salvo que quien organiza haya elegido publicarlo, D-15—,
y lo que pasa al cancelar: desde B-98 un **encuentro** cancelado se queda en el
calendario con «CANCELADO» y el motivo, y lo que se borra es una **actividad**
cancelada entera.
Las tres se verifican contra `functions/calendario.js`, no solo contra el texto: si
el comportamiento cambia, el test de la página se pone en rojo (ver D-133).

**Y desde B-847 hay una quinta forma, que no es un calendario: el correo.** Una
sección con un campo de mail y cinco frases al lado, entre la letra chica y el
bloque de Instagram. Es la otra manera de la misma intención —que no se te pase
nada— para quien no vive en el calendario pero abre el mail.

| | |
|---|---|
| Qué llega | una selección hecha a mano, «para todos los gustos y modalidades»: la línea editorial que pidió el dueño |
| Cada cuánto | **semanal, y la semana que no haya nada no sale**. Se pidió «al menos una vez por semana» y se escribió así a propósito: un piso se incumple con una sola semana floja, y esto es texto de una página indexada (ver el §5 de [`07-seguridad.md`](07-seguridad.md)) |
| Quién lo manda | la casilla del proyecto, interpolada de `CONTACTO` y no escrita a mano — esa cuenta ya cambió una vez (B-839) |
| Cómo se anota | un `<form method="post">` que postea **directo** a Mailchimp, en una pestaña nueva. **Ningún script de tercero**: el embebido de Mailchimp carga `mc-validate.js` en el load y eso rompe D-254 |
| Dónde queda la dirección | en Mailchimp, y la página lo dice con todas las letras. Es lo único que el sitio público le manda a un tercero |
| Cómo se sale | el enlace de baja de cada envío, más el mail de confirmación del alta (doble opt-in) |

**Publicado el 2026-09-23** (B-1231): la audience existe, `LISTA_DE_CORREO`
(`src/lib/enlaces.ts`) tiene los cuatro valores y la sección se dibuja. Con ella
el `<title>` y la `meta description` de la página pasaron a nombrar **las dos**
cosas que ofrece —hasta ese día hablaban solo del calendario, y era cierto—.

**Estuvo construido y apagado dos semanas, y eso fue a propósito.** Con
`LISTA_DE_CORREO` en `null` la sección **no se dibujaba**: no había formulario y
no había ninguna promesa publicada. Es el orden de B-780 —no publicar apuntando a
un destino de tercero que todavía no existe— y acá el costo de saltearlo era
peor, porque un `u`/`id` inventado postea igual contra una lista que puede ser de
otro. Los pasos de la consola quedaron escritos en
[`08-operacion.md`](08-operacion.md) § «El correo semanal».

Cierra con dónde seguir el proyecto: Instagram.

**Todo el texto vive en `src/lib/suscripcion.ts`** y ninguna dirección se escribe en
el markup: salen todas de `src/lib/enlaces.ts` (B-228). El motivo está en D-133.

`src/components/sitio/SuscribirseResumen.astro` —el bloque corto, el botón de
Google más un enlace a esta página— **está cableado en la home desde B-231**
(2026-09-01), abajo del listado. Ver la sección de la home y **D-134**.
### Los banners del sitio (B-2231, D-1279)

Las campañas que se cargan en el panel salen en el sitio por **`/vidriera.json`**
(nombre neutro, para que un bloqueador no lo tire por el nombre): lo arma el build
con los banners de las campañas **activas**, sin pausar, que no vencieron y que
empiezan dentro de los próximos 30 días (`lib/publicidad/vidrieraPublica.ts`, una
whitelist). Un banner programado para más adelante entra solo: la frescura
(`verificarFrescuraDelSitio`, cada 30 minutos) rehace el sitio cuando un banner entra
a esa ventana o vence (D-1292, B-2244). **Qué banner se ve lo decide el navegador** con el reloj de quien mira
(`lib/publicidad/rotacion.ts`): por fecha —el día argentino entero, así que un
banner vence a la medianoche aunque no haya rebuild—, por lugar, por el recorte de
barrio o ciudad, y por peso, sin repetir en la página. Lo pinta un script vanilla
chico (`lib/publicidad/ranura.ts`): `<picture>` con las dos piezas, `lazy`, el link
con `rel="sponsored noopener"` y la UTM del sitio, en un marco hundido que no imita
una tarjeta. Sin rótulo «Publicidad» (decisión del dueño).

| Lugar | Dónde | Vacío |
|---|---|---|
| `home-listado` | el listado de la home, después de la 6.ª fila (con menos no sale) | la pieza propia «¿Tu espacio acá?» → `/anunciar` |
| `hub-barrio` / `hub-ciudad` | `/barrio/*` y `/ciudad/*`, después del listado, con recorte opcional | nada: si el build no tiene ningún banner para ese lugar y recorte no sale ni el lugar ni el script; si los que había vencieron, el script esconde la ranura |

El alto se reserva con la forma de las piezas (4:3 en el teléfono, 4:1 arriba de
`CORTE_DE_BANNER`), así que el listado no salta cuando llega el banner. Crear,
editar o pausar una campaña activa marca el rebuild (`rebuildPorPublicidad`); el
vencimiento no lo necesita. Los demás lugares del catálogo están declarados y
apagados hasta que su página tenga la ranura.

### `/anunciar` — la sección comercial (B-770, D-450)

La página que le ofrece **espacio en el sitio** a cafés, librerías y espacios
culturales, y **la única del sitio cuyo lector no es quien busca una actividad**.
Su acción es un `mailto:` con el asunto «Publicidad en la agenda», que sale de
`enlaces.ts` como los otros dos (B-228). No hay formulario, no hay alta de cuenta
y —esto fue instrucción del dueño— **no hay planes ni precios**: una tabla de
«Básico / Pro / Premium» le saca la negociación de las manos a quien tiene que
negociar, y habría que inventar los tres nombres y los tres números.

Cuatro argumentos de «por qué acá», y los cuatro se verifican abriendo el sitio:
el público de esta agenda y el de un café literario **son el mismo**, se llega
buscando —una página propia por actividad, en el sitemap y con los datos escritos
para que Google los entienda—, está cargado a mano y solo de Argentina, y no hay
una red de anuncios ni un píxel de seguimiento.

**Desde B-2231 (D-1279) la página dice qué se ofrece** (`QUE_SE_OFRECE` en
`comercialDelSitio.ts`): un banner propio —imagen y link, dos formatos—, dónde
sale (los lugares activos del catálogo de `lib/publicidad/slots.ts`, **derivados**
desde B-2244 con `textoDeLugares`, que nombra cada uno como dice
`LUGAR_PARA_ANUNCIANTES`; nunca en la ficha de otra librería ni en una actividad), con fechas, por venta o canje, y con un informe de
vistas y clics que son mínimos (el contador propio, sin cookies). Antes decía que no
había un solo anuncio; con el primer banner posible esa frase dejó de ser cierta y
se sacó en el mismo cambio.

Esa última frase decía «ni un script de un tercero» y **el `auditor-privacidad`
la frenó**: es falsa —las tipografías salen de `fonts.googleapis.com` (B-481) y
`gtag.js` de `googletagmanager.com` con consentimiento (B-372)— y el banner de la
**misma** página dice que usamos Google Analytics. Es la misma clase que el
número inventado, así que quedó con la misma red: el test prohíbe negar un
tercero que el sitio sí tiene.

Y una sección de **lo que todavía no te podemos decir**, que es la que la hace
defendible: no hay números de audiencia porque la medición arrancó el 2026-09-03
(B-372, B-373), no hay lista de precios, y no va a haber una red de anuncios en
el medio. Decirlo es mejor que callarlo: en una página comercial el silencio
también engaña, porque quien lee supone que la lista existe y que se la van a
mandar.

Dos cosas que no se ven mirando la página:

- **El chequeo es de la clase, no de la instancia.**
  `tests/comercial-del-sitio.test.ts` barre el texto buscando **la forma** de una
  cifra de audiencia —dos dígitos o más cerca de «visitas», «personas»,
  «lectores»— y una lista de palabras de volumen («miles», «cientos», «masivo»).
  Un número inventado se ve perfectamente bien en pantalla y suena mejor que la
  verdad; es la misma regla de D-138 y D-272 —mejor un dato ausente que uno que
  miente— entrando por la puerta que ninguna proyección cubre, que es el texto
  libre. Cuando **B-374** traiga datos reales, el chequeo se revisa con los
  números en la mano (**B-771**).
- **Lo primero que dice es que publicar es gratis**, con el enlace a `/contacto`.
  La mitad de los espacios que la van a leer **organizan** actividades
  literarias, y sin esa línea la sección convierte un pedido gratuito en una
  consulta comercial.

**Entra al sitemap y no lleva `noindex`** (quiere ser encontrada, por otra
búsqueda que las actividades) y **su entrada es el pie, no el encabezado**: la
barra de arriba es para quien vino por una actividad. Ofrecer espacio y *servir*
un anuncio siguen siendo dos cosas distintas — la segunda es **B-377**.

### La Guía en el pie y en el `/404` (B-900)

Las dos salidas del circuito que el § 2.1 del inventario
(`docs/prd/05-inventario-de-archivos.md`) listaba y la tajada 2 dejó afuera por
propiedad de archivos.

- **El pie gana una fila, «Guía», y no cuatro.** El inventario le pide al pie «los
  mismos destinos» que al encabezado, y el encabezado tiene una sola pestaña. Las
  secciones las lista `/guia`, que es donde se deriva cuáles existen, y `/guia`
  siempre tiene algo que decir —por eso está en el sitemap desde el día uno—, así
  que es el único destino de la Guía que el pie puede ofrecer en todas las páginas
  sin mirar los datos.
- **El `/404` sugiere sección por sección, y solo las que tienen algo.** La tira
  «Explorá por» gana un último grupo, «En la Guía», con cada sección que cumple las
  dos condiciones: existe (`disponible` en `DIRECTORIOS`, el flag que también la
  hace linkeable en `/guia` y la mete en el sitemap) y **su listado no está vacío**.
  Es el mismo recorte con el que la tira ya deja afuera los hubs vacíos: un enlace
  desde una página de error tiene que llevar a algo. La página recibe del lector
  **cuántas** fichas tiene cada sección (`fichasPorDirectorio`), no las fichas, y
  el grupo lo arma `grupoDeLaGuia` en `src/lib/noEncontrado.ts`, que es puro y se
  prueba sin Firestore. Ninguna cifra se publica: los conteos deciden, no se dicen.

### `/guia/librerias` y `/guia/librerias/{slug}` — el directorio de librerías (B-901)

La primera sección de la Guía que deja de decir «en camino». Y la primera parte
del sitio que **no habla de actividades**, que es el contra que el PRD 2 nombra:
un directorio vacío es peor que no tenerlo, y eso no lo arregla el código —se
arregla cargando librerías—. Lo que sí hace el código es no fingir: con cero
fichas la página dice qué va a haber y manda a `/contacto`.

**El listado** imprime **todas** las fichas publicadas en el HTML del build, así
que se ve completo con JavaScript apagado y Google la ve entera; una island
(`BuscadorDeLibrerias`) hace **un solo fetch** de `/librerias.json` y recién
entonces saca esa lista del DOM y renderiza la suya con el **mismo** componente de
fila — el mismo contrato que el listado principal, y por eso no parpadea. Dos
filtros y no seis: **dónde queda** y texto. Los chips salen del JSON y están
recortados a los valores que alguna librería usa, porque un chip que promete cero
resultados es ruido.

**«Dónde queda» es la misma cascada que el riel del listado, desde B-970**: primero
`provincia`, y de lo que se elija ahí depende si abajo se ofrece `barrio` (CABA) o
`ciudad` (las otras 23). Antes el único eje era **barrio**, y eso dejaba
inencontrable por lugar a toda ficha fuera de CABA: la cascada del formulario
permitía cargar una librería en Mar del Plata desde B-967 y el buscador después no
sabía traerla. Sigue habiendo dos chips en pantalla a la vez, porque la cascada
oculta la subdivisión que no aplica; y al cambiar de provincia **se suelta la
subdivisión de antes**, que si no deja un filtro de barrio porteño colgado bajo una
provincia sin barrios, con cero resultados y sin motivo visible.

**El JSON es propio y no viaja en `events.json`**: aquél lo baja toda persona que
abre la agenda, y sumarle un catálogo que la mayoría no va a mirar le cobra el
peso a la mayoría. Es la misma lógica con la que el panel se corta del bundle
público.

**La ficha** es HTML sin JavaScript: la dirección con el barrio —linkeado al hub
**solo si ese hub existe**—, el **horario de atención** pegado abajo cuando se
cargó (B-982: contesta la misma pregunta que la dirección, «¿voy o no voy
ahora?»), todas las imágenes (el criterio de B-296, no solo la portada), los
cuatro contactos como `href` ya saneados, y el JSON-LD `BookStore` +
`BreadcrumbList`, que es el SEO de la sección entera.

**El horario se muestra y no entra al JSON-LD**, y el motivo cambió con B-982:
antes era que no se pedían horarios; ahora se piden, como **texto libre**. Lo que
`schema.org/openingHours` quiere es un formato fijo (`Mo-Fr 10:00-20:00`), y un
texto libre no valida: emitirlo mal formado haría que Google muestre un horario
equivocado al costado del resultado, que es peor que no mostrar ninguno. Entra el
día que el campo se estructure.

El listado no tiene imágenes, por lo mismo que el de la agenda: lo que se recorre
en un directorio es el nombre y el barrio, y una tira de fotos lo convierte en una
pared —que es `/cartelera`, la página de al lado—.

### `/guia/suscripciones` y `/guia/suscripciones/{slug}` — el directorio de suscripciones (B-832)

La segunda sección de la Guía, calcada de la de librerías: el listado imprime
todas las fichas publicadas en el HTML del build y una island hace **un solo
fetch** de `/suscripciones.json` para filtrar en memoria, con el mismo componente
de fila y sin parpadeo.

**Cuatro filtros y en este orden**, que es el del § 5 del PRD: «¿manda libros?»
—que parte el catálogo en dos mundos y es el único que no sale de una taxonomía,
porque es un booleano—, editoriales, alcance y periodicidad. **Sin filtro de
precio y sin orden por precio**, y eso no se sostiene con disciplina: la ficha
pública trae el precio como **una frase** y no como número, así que no hay nada
que comparar (DEC-12, D-570). Comparar dos precios afirma que son comparables, y
no lo son si uno tiene una semana y otro cuatro meses.

**La ficha** es HTML sin JavaScript: qué incluye, qué manda —cuántos libros, de
qué tema, de qué editoriales, si es sorpresa—, los extras, a dónde llega, el
precio con su fecha de carga pegada, la acción que nombra a quién le estás
comprando, los tres contactos y la galería completa. Si la ofrece una librería que
ya está en la Guía, la enlaza — **solo si esa librería está publicada**, por lo
mismo que la ficha de una librería solo linkea el hub de barrio que existe.

El marcado estructurado es `Product` + `Offer` + `BreadcrumbList`, y el `Offer`
**no lleva el precio**: ver [D-670](06-decisiones.md).

### `/guia/lugares` y `/guia/lugares/{slug}` — el directorio de lugares (B-833)

La tercera y última sección de la Guía. Con ella, ninguna fila de `/guia` dice ya
«en camino». El listado imprime todas las fichas publicadas en el HTML del build y
una island hace **un solo fetch** de `/lugares.json` para filtrar en memoria, con
el mismo componente de fila y sin parpadeo.

**Los filtros, en este orden**, que es el del § 7 del PRD por utilidad real
—más la geografía que B-970 le agregó adelante—:

1. **capacidad, en rangos** —hasta 10 · 10 a 25 · 25 a 50 · más de 50— y no un
   input numérico: «somos 20» es la primera pregunta, y los rangos toleran que la
   capacidad esté aproximada. Un lugar de 25 entra en los dos rangos vecinos a
   propósito, y uno **sin capacidad cargada no entra en ninguno**: meterlo en
   todos afirmaría que entran 50 personas sin que nadie lo haya dicho;
2. **¿hay que pagar algo?**, en tres clases —sin costo, consumiendo, pagando— y
   **no un «hasta $X»**. Es el § 5 del PRD, y de paso es la mitigación del § 9: un
   slider de precio empuja esta sección hacia la inmobiliaria de salones que el
   proyecto no quiere ser;
3. **dónde queda**, que desde **B-970** es la misma cascada de dos niveles que el
   riel del listado: `provincia` primero y, según cuál se elija, `barrio` (CABA) o
   `ciudad` (las otras 23). Hasta ahí el único eje era el barrio, y con eso un
   lugar de Rosario —que la cascada del formulario deja cargar desde B-967— no
   aparecía bajo **ningún** filtro de dónde queda. Al cambiar de provincia se
   suelta la subdivisión de antes: si no, queda un filtro invisible con cero
   resultados;
4. **qué incluye**, el que más ayuda con proyector y accesibilidad;
5. **tipo de lugar**, último: suena importante y filtra poco.

**La ficha** es HTML sin JavaScript: dónde queda, para cuántas personas, qué
incluye, la condición con sus notas, el precio con su fecha de carga pegada, los
cuatro contactos y la galería completa. El barrio enlaza su hub **solo si ese hub
existe**, por lo mismo que en los otros dos directorios.

⚠️ **Y la dirección sale solo si `direccionPublica`** (§ 6 del PRD 4). Para una
casa la ficha muestra el barrio y una frase que lo dice sin que se lea como un
dato faltante: «la dirección no se publica: escribile y te la pasa». Lo mismo con
el mapa —unas coordenadas son la dirección con otro formato— y con el JSON-LD,
que no lleva `address` ni `geo` (criterio 5: es el camino que se filtra sin que
nadie lo vea, porque nadie lee el JSON-LD al revisar una ficha).

El marcado estructurado es `Place` + `BreadcrumbList`, con la capacidad y lo que
incluye. **No es un `LocalBusiness` ni un `EventVenue`**, y **no lleva
`priceRange`**: ver [D-680](06-decisiones.md).

### `/mis-favoritos` — lo que cada persona guardó (B-848)

Un «usuario» en el sitio público **sin login, sin cuenta y sin ningún dato del
lado nuestro**: todo lo que se guarda vive en el `localStorage` del navegador de
quien lo guardó. Tres cosas se pueden hacer.

| Qué | Dónde se hace | Dónde se ve |
|---|---|---|
| marcar y desmarcar una actividad | el botón «Guardar en mis favoritos» de la ficha, en `/actividad/{slug}` | `/mis-favoritos` |
| guardar una búsqueda con un nombre | «Guardar esta búsqueda», al pie del riel de filtros de la home, y **solo con filtros puestos** | `/mis-favoritos` |
| ver lo guardado y sacarlo | — | `/mis-favoritos`, con un «Quitar» por fila |

**Guardar un filtro es guardar una URL con un nombre.** Los filtros del listado
ya viajan en la query string, así que lo que se guarda es exactamente la
dirección que se ve en la barra — la misma que se comparte por WhatsApp. No hay
una segunda serialización que pueda desincronizarse.

**Lo guardado lleva el tipo y la versión desde el día uno**
(`{ v, tipo, slug, guardadoEn }`), aunque hoy la única entidad del sitio sea la
actividad. El motivo no es prolijidad: son datos que **no podemos ver ni
migrar**, así que el día que la forma cambie, lo guardado no se convierte solo —
o se pierde, o hay que leerlo con un default para siempre. La llave es
**tipo + slug**, y funciona porque el slug es inmutable después de publicar
(trampa 10): un favorito sobrevive a que le cambien el título, la sede o la
fecha.

Cuatro comportamientos que no se adivinan mirando la pantalla:

- **La actividad que ya pasó sigue siendo favorita y no se esconde** — decisión
  del dueño. No se atenúa (el sistema visual prohíbe las opacidades, D-146 /
  D-167): la fila ya distingue una pasada por la tinta del bloque de fecha **y
  por la palabra** «Pasó», que es lo que pide la regla de que el color nunca sea
  la única señal.
- **Un favorito cuyo slug ya no está en la agenda se muestra igual**, con su
  botón para sacarlo. Puede haberse despublicado o borrado; hacerlo desaparecer
  sería borrarle a alguien algo que guardó sin decirle nada.
- **Hay tope de 20 búsquedas guardadas y ninguno de favoritos**, y la asimetría
  es a propósito: una lista de veinte filas ya no sirve para elegir, y una
  colección de favoritos sí puede ser larga. Al llegar al tope **se rechaza con
  un mensaje**; nunca se descarta la más vieja, porque un dato que vive solo en
  el navegador de alguien no se puede devolver.
- **Si el navegador no deja guardar** —ventana privada, almacenamiento del sitio
  bloqueado, cuota llena— el botón vuelve solo al estado anterior en vez de
  quedar prendido sobre nada. La página se dibuja bien sin nada guardado, que es
  el caso normal de la primera visita.

**No se indexa y no está en el sitemap**, y no es un olvido: para Google —que
llega sin nada guardado— la página está siempre vacía. Va con `noindex` y **sin**
`Disallow`, porque un `Disallow` impide leer el `noindex`. Se enlaza desde el pie
y no desde el encabezado, el mismo criterio de `/pasadas` y `/anunciar`.

La página **lo dice en pantalla, arriba y no en letra chica**: lo guardado es de
ese navegador, no viaja al teléfono ni a otra computadora, y se va si se borran
los datos del sitio. Es parte de la funcionalidad y no una advertencia legal — es
también lo que la convierte en la **salida pública 19** de
[`07-seguridad.md`](07-seguridad.md), numerada por la promesa y no por la
proyección.

## Historial de versiones

Cada vez que una edición pisa algo que cargó una persona, `guardarVersion`
(`onDocumentUpdated`) deja el documento anterior en
`/actividades/{id}/versiones/{version}`. Antes de esto, **pisar una descripción
larga la perdía para siempre**.

| Qué pasa en el panel | Qué pasa en el historial |
|---|---|
| Se edita cualquier campo y se guarda | queda una versión con el documento anterior |
| Se guarda sin haber cambiado nada | nada: no se pisó nada |
| El sync escribe `calendarEventId` de vuelta | nada: no lo tipeó una persona |
| Se crea una actividad, o se duplica una | nada: no hay documento anterior |
| Se borra la actividad entera | queda una versión con `borrado: true` y el documento completo (B-41) |

Se conservan las **últimas 20 versiones** por actividad; al pasarse, se borra la
más vieja (D-42).

**Hay pantalla** desde el 2026-08-24 (B-40): en el menú «⋯» de cada fila del
listado, «Historial». Muestra las versiones de esa actividad, qué campos pisó
cada edición y permite restaurar.

### Qué no se puede restaurar, y quién lo frena

La restauración escribe con un `updateDoc` directo, así que **es la única puerta
del panel al documento que no venía del formulario**. Lo que la limita, en tres
capas:

| Capa | Qué frena | Cuándo se ve |
|---|---|---|
| `camposRestaurables` — no ofrece la fila | la dirección web si la actividad estuvo publicada (trampa 10, B-285); los cuatro derivados de `modalidades` sueltos (B-224); un campo que **no existía** en esa versión (B-167); el nombre de una opción con un link de reunión sobre una con página (B-181); las `modalidades` o el `material` que **estrenarían** un link de publicación que hoy no sale (**B-819**) | la fila no aparece |
| `issuesDeRestauracion` — valida el documento resultante (**B-818**, D-540) | cualquier regla del schema que la restauración **rompería**: restaurar «publicado» sobre una incompleta, un título de dos letras, una inscripción sin destino | al apretar «Restaurar», con el mensaje de qué rompería |
| `slugDisponible` — la unicidad, que es una query (**B-820**) | que el slug de la versión ya lo use **otra** actividad | al apretar «Restaurar», con el mensaje de cambiarlo desde el formulario |

**La fila de B-819 mide lo que sale, no el flag,** y eso costó un P0 de la
auditoría de cierre: la primera versión definía «hoy ya sale» como
`urlPublica === true`, y los tres productores lo definen como `flag && url`. Con
`{urlPublica: true, url: ''}` —el estado que queda cuando alguien borra el link
apurado para cortar un zoombombing, porque el input y la casilla son
independientes— la guarda leía «ya publicado» y dejaba pasar la restauración, que
reescribía la URL. El predicado ahora se **importa** de `toPublic.ts`, del lado del
productor, y un test de clase rechaza cualquier copia local.

**La tercera existe porque el formulario no deja guardar una sola cosa, deja de
guardar dos** (B-820): lo que rechaza el schema, y lo que rechaza `slugDisponible`.
La segunda capa cubre solo la primera, porque el schema es **puro** y la unicidad es
una query. El camino que quedaba abierto: una actividad que nunca se publicó
—habilitada a restaurar su slug, y es correcto por la trampa 10— recupera el slug
viejo que en el medio otra actividad reusó, y quedan dos documentos con la misma
dirección; si las dos se publican, `getStaticPaths` colisiona y la URL sirve el
contenido de una de las dos sin que nada avise. Va **última** de todas, porque es
la única que cuesta una lectura: si el schema o las tres puntuales ya rechazaron, no
se paga.

La segunda capa es la que cierra **«Restaurar → Estado»**, que hasta B-818
escribía `estado: 'publicado'` salteando el nivel entero de publicar y salía al
sitio solo, porque la escritura marca rebuild.

**Solo bloquean los rechazos nuevos**: una actividad que hoy ya no pasa el nivel
largo —porque se publicó antes de que existiera la regla que ahora la rechaza— no
queda con la pantalla tapiada, que es justo la pantalla a la que se va cuando algo
está roto. Y las dos capas conviven a propósito: la primera nombra su problema
mejor, y hay un caso —`imagenes: null` sobre una versión anterior a la galería—
que el schema **no puede ver**, porque lo lee con el default que cae al
`imagenUrl` viejo. El razonamiento completo está en
[`06-decisiones.md`](06-decisiones.md) → D-540.

Se carga **diferida** (`import()`), no en el chunk inicial del panel: es la vista
menos usada —recuperar un campo pisado es una operación rara— así que es justo la
que no tiene por qué viajar en lo que se baja para mostrar "Entrar con Google"
(B-09, D-51).

La comparación entre una versión guardada y el documento actual usa **la misma
función** que decide qué se guarda, importada por el alias `@historial`. Duplicarla
habría creado dos ideas distintas de "qué campos escribe la máquina"
(`calendarEventId`, `updatedAt`), que es el acuerdo que D-41 evita mantener a
mano.

**Borrar una actividad sí guarda versión** (B-41, D-94): `guardarVersionAlBorrar`
(`onDocumentDeleted`) escribe el documento completo con `borrado: true`, así que
una actividad borrada por error se puede volver a cargar copiando y pegando desde
la consola. **Limitación que queda:** el documento padre ya no existe, así que
esa subcolección es alcanzable por path pero invisible desde el panel — y la
actividad se recrea con otro id (B-89).
