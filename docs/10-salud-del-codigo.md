# Salud del código

Diagnóstico medido, no una lista de buenas intenciones. Todo número de acá salió
de contar el árbol real. **Se remidió todo el 2026-09-09** (B-849) sobre
`410a924`, y antes el 2026-09-03 (B-311) sobre `4f51092`: no hay ningún número
heredado sin volver a contarlo, que es la única forma de que la comparación
signifique algo.

> 📐 **Desde B-849, cada cifra dice también con qué comando se produjo.** Eso fue
> lo que faltó la pasada anterior: el documento decía «medido» sin decir cómo, así
> que remedir obligaba a reconstruir el criterio antes de poder comparar nada. Los
> comandos de esta pasada son cinco, y el §1 entero sale de uno solo:
>
> | Qué | Comando |
> |---|---|
> | §0, §1.1, §1.2, §1.4, §1.5 y §1.6 | `node scripts/salud-del-codigo.mjs` |
> | El conteo de la suite (§1.1, §6.1) | `npm test`, con los emuladores arriba |
> | Los que se saltean sin emuladores (§6.1) | `npm test` con los `*_EMULATOR_HOST` apuntando a un puerto muerto |
> | El type checker (§6.1) | `npx tsc --noEmit` |
> | Dependencias (§6.2) | `npm audit --omit=dev`, `npm audit` y `npm outdated` |
>
> Y **la medición vieja no se borra: baja a su fila con su fecha.** Un número sin
> fecha no se puede comparar con nada; uno viejo con fecha sigue sirviendo, que es
> el criterio con el que se remidió el «Problema 1» en B-806.

> ✅ **Y desde esta pasada, recontar es un comando.** `node scripts/salud-del-codigo.mjs`
> imprime el §1.1, el §1.2, el §1.4, el §1.5 y el §1.6 en markdown, listos para
> pegar; con `--json`, para otro programa. La metodología de abajo **es la del
> script**, no una descripción de al lado que puede separarse: `tests/salud-del-codigo.test.ts`
> verifica que el documento y la herramienta declaren el mismo criterio.
>
> El motivo por el que hacía falta: entre el 2026-08-27 y el 2026-09-03 el §1.1
> declaraba **111** archivos de producción mientras el árbol tenía **180**. No fue
> desidia — el documento prohíbe estimar, y remedir a mano son un par de horas, así
> que en la práctica no se remedía. **Lo caro nunca fue el juicio; era contar.**
>
> **Lo que el script NO hace, a propósito:** no escribe este documento y no
> decide nada. Qué significa que una cifra se movió, qué entra en «lo que está
> bien» y qué problema abrió o cerró sigue siendo trabajo de quien remide. Y **no
> hay ningún test que compare estas cifras contra el árbol**: se moverían con cada
> commit de cualquier otro frente, y un chequeo que se pone rojo por trabajo ajeno
> es el que enseña a saltearse los chequeos (B-180). Lo que sí está atado es lo
> discreto — los ciclos, los archivos que las tablas nombran, y que el criterio no
> se separe de la herramienta.

Metodología, que es la que aplica `scripts/salud-del-codigo.mjs`:

- **Corpus:** `git ls-files` filtrado a `.ts`, `.tsx`, `.js`, `.mjs` y `.astro`.
- **Áreas:** `src/`, `functions/` y `scripts/` son producción; `tests/` va aparte
  y no suma al total.
- **LOC:** líneas del archivo, como `wc -l`.
- **Significativas:** sin líneas en blanco y sin líneas de comentario. Una línea
  con código *y* comentario al final cuenta como significativa: lo que se mide es
  cuánta línea es **solo** prosa.
- **Grafo de imports:** resuelve `@/`, los alias a `functions/` que declara
  `astro.config.mjs` —hoy `@calendario`, `@historial` y `@png-chunks-seguros`, y
  se leen de ahí en vez de listarse— y los relativos; incluye los `import()`
  diferidos. `node_modules` queda afuera, `react` incluido.
- **Fan-in:** consumidores **de producción**; `tests/` no cuenta.
- **Ciclos:** DFS. El script los busca sobre el grafo **completo** —es lo que
  imprime el §1.5— y `tests/salud-del-codigo.test.ts` los afirma sobre el
  **estático**, o sea sin las aristas de `import()` diferido. No es una
  inconsistencia y el §1.5 la explica: un `import()` diferido no puede cerrar un
  ciclo de inicialización, así que la propiedad que se puede exigir en verde es
  la del grafo estático, y la del completo es un dato que se lee.

> ⚠️ **Las cifras de 2026-08-27 se midieron a mano y su criterio no está escrito.**
> Donde una columna «antes» difiere de la de hoy por poco, parte de la diferencia
> puede ser de criterio y no del árbol. De esta pasada en adelante el criterio es
> el del script, así que las comparaciones futuras sí son limpias. Es el mismo
> argumento que B-201 puso para el §1.3 y la razón por la que este documento
> prefiere un número viejo a uno estimado: el viejo, al menos, se sabe viejo.

**Qué NO es este documento:** no propone cambiar ninguna decisión del
[`CLAUDE.md`](../CLAUDE.md). El panel es un monolito en `/admin` por decisión
(§2.3) y Firestore es la única fuente de verdad (§2.1). Ver
[Qué no hay que tocar](#4-qué-no-hay-que-tocar).

---

## 0. Qué cambió, en dos números

| | `13b9baa` | 2026-08-27 | 2026-09-03 | 2026-09-09 (`410a924`) | Hoy (2026-09-17, `f80f935`) |
|---|---:|---:|---:|---:|---:|
| Concentración en los 15 archivos más grandes | 41,7 % | 40,6 % | 30,9 % | 26,6 % | **22,3 %** |
| El archivo más grande, sobre el total | — | 5,6 % | 3,3 % | 2,9 % | **3,1 %** |
| Líneas de test por línea de código testeable | 1,14 | 1,45 | 1,62 | 1,69 | **1,56** |
| Código de producción | 14.865 LOC | 20.611 LOC | 41.388 LOC | 63.983 LOC | **95.868 LOC** (+50 %) |
| Archivos de producción | — | 111 | 180 | 254 | **342** |
| Ciclos de import | 0 | 0 | 0 | 1 diferido · 0 estáticos | **1 diferido · 0 estáticos** |

Las cinco columnas salen del mismo lugar: la de hoy, entera, de
`node scripts/salud-del-codigo.mjs` (que además imprime sobre qué commit midió,
y por eso el encabezado lo lleva).

**El código creció otro 50 % en ocho días y la concentración cayó otros cuatro
puntos.** Es la cuarta medición seguida que dice lo mismo, y ya no sorprende: lo
que entra sigue entrando con la forma que el repo ya tenía, y los quince de arriba
pesan menos sobre un denominador que no para de crecer.

**Pero dos filas cambiaron de signo por primera vez, y son las dos que importan.**

1. **El ratio de tests bajó** — 1,14 → 1,45 → 1,62 → 1,69 → **1,56**. Es la
   primera caída en cinco mediciones, y venía anunciada: este documento lo llamó
   «el número más difícil de sostener de los cuatro» tres veces seguidas. No dice
   que se hayan borrado tests (`tests/` pasó de 74.497 a 103.074 LOC): dice que
   el código testeable creció más rápido que ellos, 43.961 → 65.886 LOC, un 50 %
   contra un 38 %. Es la primera vez que el numerador pierde la carrera.
2. **El archivo más grande subió** — 2,9 % → **3,1 %**, después de dos bajadas.
   Y el que encabeza ya no es código del producto sino
   `scripts/build-contra-emulador.mjs`, el gate de build: 2.977 LOC, casi el
   doble de las 1.611 de la medición anterior. La concentración del conjunto
   sigue cayendo mientras **un** archivo se despega, que es exactamente la forma
   que el §1.2 mira.

**Lo que no cambió es la última fila.** El ciclo diferido que apareció el
2026-09-09 sigue siendo el mismo y sigue siendo el único: los estáticos siguen en
cero. Desde esta pasada eso ya no depende de que alguien vuelva a correr el
script — `tests/salud-del-codigo.test.ts` compara los ciclos del grafo **completo**
contra los declarados en el §1.5, que es el chequeo que esa sección pedía y que
B-849 dejó sin escribir.

**Y hay un segundo movimiento que ninguna de estas filas muestra:** el archivo que
el §1.3 vigila hace cinco mediciones —`ActividadFormulario.tsx`— **pasó el umbral
que este documento tenía escrito**: 727 LOC contra las 550 que la propia sección
fijaba como línea de alarma. Es la primera vez que pasa, y no se ve en el §0
porque el §0 mide la forma del conjunto, no la de un archivo. Mirarlo es **B-856**;
remedirlo no alcanza.

**Y B-856 lo miró: el que estaba mal era el umbral.** De las 727 líneas, **324
son prosa** y solo **372 son código** —de las 314 que sumó desde la medición
anterior, 198 son comentario—, así que el archivo que cruzó las 550 tiene menos
de la mitad del código que tenía el mismo archivo hipertrofiado de agosto (780
significativas contra 407). El umbral se recalibró: **la alarma pasa a ser 550
líneas significativas y no 550 `wc -l`**, con el razonamiento y la serie medida
en el §1.3. No se partió nada.

**Y el umbral recalibrado aguantó la pasada siguiente, que es la primera prueba
que tiene.** Al 2026-09-17 el archivo son **828 `wc -l`** —cien más— pero
**397 significativas**, o sea que sumó 101 líneas de las cuales 74 son prosa. Con
el umbral viejo estaría 278 líneas pasado de largo; con el que B-856 dejó
escrito, sigue 153 por debajo. La serie completa está en el §1.3.

> **La lectura del 2026-09-03 (B-311), que esta pasada confirma en vez de
> corregir:**
>
> **El código se duplicó en siete días y la concentración cayó diez puntos.** Es la
> misma conclusión que la medición anterior, en un régimen más violento: la forma no
> se movió porque lo que entró entró con la forma que ya tenía el repo. La lectura
> correcta de la caída **no** es que se partieron archivos grandes —`ayuda.ts` creció
> de 1.153 a 1.354 LOC— sino que nacieron muchos archivos medianos, así que los
> quince de arriba pesan menos sobre un denominador que se duplicó.

**Y por eso el porcentaje de concentración es, como el puesto del §1.3, una cifra
que se mueve sola.** Las tres que hay que seguir son las de la derecha de la
tabla: LOC de producción, ratio de tests y ciclos. Las dos primeras son
denominador y numerador de la salud que este documento sabe medir; la tercera es
la única que es una propiedad y no una foto — y es la única con test
(`tests/salud-del-codigo.test.ts`), que desde el 2026-09-09 hay que leer con el
matiz del §1.5: lo que el test afirma es **cero ciclos estáticos**, y el diferido
que apareció se declara acá — desde el 2026-09-17 el test también lo compara
contra lo declarado, así que si nace otro o desaparece éste hay rojo.

El ratio de tests subió de 1,45 a 1,62 mientras el código se duplicaba, y a 1,69
en la pasada siguiente: tres mediciones seguidas en las que los tests crecieron
más rápido que lo que verifican. **El 2026-09-17 se dio vuelta y bajó a 1,56**,
que es el movimiento más importante de esta pasada. Sigue siendo el número más
difícil de sostener de los cuatro, y ahora además es el único que empeoró.

Lo que **sí** empeoró está abajo y es todo del mismo tipo: el método de
verificación de los `.tsx`, que no se arregla creciendo prolijo — y el ratio que
baja es la primera vez que el §0 lo ve desde afuera.

---

## 0.1 Cuánto cuesta un directorio nuevo de Espacios — B-2241 (2026-12-03)

La revisión de arquitectura del 2026-12-03 midió que **sumar emprendimientos tocó
67 archivos** (`307a3eb5`) y que **36 archivos enumeraban los directorios a mano**.
B-2241 los bajó con tres piezas, antes de ferias (B-2230):

1. **`DIRECTORIOS` es la fuente** (`src/lib/directorios.ts`): `IdDirectorio`,
   `FichaDeDirectorio`, la analítica (`<id>-abrir`, `<ficha>-guardar`), las
   colecciones de un anunciante y el conteo de `/guia` se derivan de ahí. Lo que no
   puede importarlo —`functions/`, `firebase.json`, `scripts/resumen-de-la-bandeja.mjs`—
   lo compara `tests/registro-de-directorios.test.ts` y queda en rojo nombrando el
   archivo.
2. **`REGISTRO_DE_VISTAS`** (`src/lib/registroDeVistas.ts`): una fila por pantalla
   del panel (título, ayuda, formulario, ancho, link, rol, menú). Permisos, aviso de
   salida, ancho, links por hash, capítulo de ayuda y menú se leen de ahí; las dos
   pantallas de cada directorio se derivan de `DIRECTORIOS`. Las cinco bandejas se
   montan desde una rama del router (`PANELES_DE_DIRECTORIO`).
3. **Lectura, índice y buscador genéricos**: `fichasPublicadas` en
   `contenidoDelSitio.ts` (el `where`, el `.select()` y el descarte del slug raro
   escritos una vez), `src/pages/[directorio].json.ts` (una página para los cinco
   índices) y `BuscadorDeDirectorio.tsx` (cada buscador es una configuración de ~50
   líneas). **No** se generalizaron formularios, fichas ni proyecciones: la
   whitelist por entidad es la seguridad (§ 1.2 del inventario).

**Los archivos existentes que un sexto directorio tiene que tocar**, contados sobre
el árbol (sin docs, que van igual):

| | Antes de B-2241 | Después |
|---|---:|---:|
| Registro, rutas, lectura y view-model (`directorios.ts`, `rutasPublicas.ts`, `contenidoDelSitio.ts`, `contenidoDeLaGuia.ts`) | 4 | 4 |
| Panel: chasis, router, vistas, diferidas, rol, salida, ancho, links, analítica | 9 | 2 (`diferidas.tsx`, la línea de `vista.ts`) |
| Publicidad (colecciones de un anunciante y su texto) | 2 | 0 |
| Ayuda y novedades (`ayuda.ts`, `novedades.ts`, `novedadesIds.ts`) | 3 | 3 |
| Sitemap y mapa (`sitemap.ts`, `mapaPublico.ts`, `MapaLeerCerca.tsx`, `leer-cerca.astro`, `datosFaltantes.ts`, `DatosFaltantesPanel.tsx`) — solo si va al mapa | 6 | 6 |
| Lo que no importa el registro (`firestore.rules`, tres de `functions/`, `firebase.json`, el script de la bandeja) | 6 | 6 |
| Tests que enumeraban pantallas (`titulo-de-la-vista`, `salida-del-panel`, `rol-del-panel`) | 3 | 0 |
| **Existentes** | **33** | **21** |
| Nuevos: índice JSON y cuerpo del buscador | 2 (uno de ~250 líneas) | 1 (la configuración, ~50 líneas) |

Con los ~12 archivos propios de la entidad (tipo, schema, proyección, capa del
panel, formulario, bandeja, fila, dos páginas y sus tests), **ferias queda en ~34
archivos de código contra ~48 antes**, más la documentación —unos 25 si no va al
mapa—. El costo que queda es el que tiene que quedar: la proyección, la regla y el
formulario de cada entidad.

**Medido con ferias (B-2230, 2026-12-03): 31 archivos existentes y 16 nuevos de
código**, sin docs ni tests. Los diez de más contra la estimación no son el
registro: son lo que ferias tiene y los otros no —la retención que la saltea
(`retencion-trigger.js`), la siembra (`package.json`), el gate del build con su
canasta (`semilla.mjs`, `barrido.mjs`, `08-directorios.mjs`), `rutaSumar: null` en
el sitemap y en el cierre de `/guia`, y «Datos que faltan» en la pantalla que abre
cada ficha (`PantallaDelPanel.tsx`)—.

## 1. Los números

### 1.1 Tamaño

Medido el **2026-09-17** sobre `f80f935` con `node scripts/salud-del-codigo.mjs`
(la tabla es su salida, pegada).

| Área | Archivos | LOC | Significativas |
|---|---:|---:|---:|
| `src/` | 269 | 76.287 | 36.787 |
| `functions/` | 42 | 10.727 | 3.629 |
| `scripts/` | 31 | 8.854 | 4.586 |
| **Código (total)** | **342** | **95.868** | **45.002** |
| `tests/` | 233 | 103.074 | 57.648 |

`tests/` son **217 archivos de test** más 15 fixtures y el helper del emulador
(`tests/emulador.ts`) — la resta se hace con
`git ls-files tests/ | grep -vE '\.test\.(ts|tsx)$'`, y el mismo 217 lo confirma
`npx vitest list --filesOnly | wc -l`, que colecta sin correr.

**El conteo de casos de la suite vive en un solo lugar de este documento, y es el
§6.1.** Antes estaba acá *y* allá, y el 2026-09-09 las dos copias quedaron
distintas —4.044 contra 3.968— por dos commits del mismo día que remidieron por
separado; quién tenía razón era imposible de decidir leyendo, porque ninguna de
las dos decía sobre qué árbol se había contado. La regla nueva es la de B-662
aplicada acá: **el conteo se escribe una vez**, y todo lo demás apunta a esa
línea en vez de repetirla. `tests/salud-del-codigo.test.ts` lo hace cumplir.

Relación tests / código testeable (`.ts`/`.js`/`.mjs`, sin `.tsx` ni `.astro`:
65.886 LOC): **1,56 líneas de test por línea de código**, contra 1,69, 1,62, 1,45
y 1,14 en las cuatro mediciones anteriores. **Bajó por primera vez**: `tests/`
sumó 28.577 LOC (+38 %) y el código testeable sumó 21.925 (+50 %).

> **La medición anterior — 2026-09-09, `410a924`** (la tabla, del script; el
> conteo de la suite, de `npm test`):
>
> | Área | Archivos | LOC | Significativas |
> |---|---:|---:|---:|
> | `src/` | 201 | 53.117 | 27.126 |
> | `functions/` | 32 | 6.047 | 2.243 |
> | `scripts/` | 21 | 4.819 | 2.603 |
> | **Código (total)** | **254** | **63.983** | **31.972** |
> | `tests/` | 190 | 74.497 | 42.543 |
>
> `tests/` eran 179 archivos de test más 10 fixtures y el helper del emulador.
> Relación tests / código testeable (43.961 LOC): **1,69**, la cuarta suba
> seguida.

> **Y la de antes — 2026-09-03, `4f51092`** (el conteo de la suite, a mano;
> el resto, del script):
>
> | Área | Archivos | LOC | Significativas |
> |---|---:|---:|---:|
> | `src/` | 155 | 35.763 | 19.717 |
> | `functions/` | 15 | 3.494 | 1.425 |
> | `scripts/` | 10 | 2.131 | 1.268 |
> | **Código (total)** | **180** | **41.388** | **22.410** |
> | `tests/` | 125 | 45.096 | 27.315 |
>
> `tests/` eran 118 archivos de test más 6 de fixtures y el helper del emulador.
> La suite corría **2.637 casos** (2.632 verdes, 5 salteados), y de los 118
> archivos había 2 que se salteaban enteros sin un `dist/` construido. Relación
> tests / código testeable (27.890 LOC): **1,62**.

### 1.2 Concentración

Medido el **2026-09-17** sobre `f80f935` con `node scripts/salud-del-codigo.mjs`.

Los quince archivos más grandes son el **22,3 %** del código (antes: 26,6 %,
30,9 %, 40,6 % y 41,7 %). El más grande es el **3,1 %** (antes: 2,9 %, 3,3 % y
5,6 %) — y es la primera vez que esa segunda cifra **sube**.

| LOC | Archivo | Qué es |
|---:|---|---|
| 2.977 | `scripts/build-contra-emulador.mjs` | el gate de build (B-217) |
| 2.240 | `src/lib/ayuda.ts` | **texto** de la guía del panel |
| 1.972 | `src/lib/detallePublico.ts` | el view-model de la página de detalle (D-140) |
| 1.845 | `src/lib/contenidoDelSitio.ts` | qué documentos lee el build |
| 1.428 | `src/lib/novedades.ts` | **texto** del historial de cambios |
| 1.392 | `src/pages/actividad/[slug].astro` | la plantilla del detalle |
| 1.260 | `functions/retencion.js` | el borrado por retención de propuestas (DEC-13) |
| 1.220 | `src/components/admin/EstadisticasPanel.tsx` | el tablero del catálogo |
| 1.073 | `src/lib/historial.ts` | el historial de versiones, puro |
| 1.043 | `src/components/admin/AdminApp.tsx` | router del panel |
| 1.014 | `src/lib/analytics-eventos.ts` | vocabulario de eventos + sanitizado |
| 1.002 | `src/lib/schema.ts` | la validación del formulario (zod) |
| 966 | `src/lib/listadoPublico.ts` | el listado, puro |
| 963 | `src/components/publico/Buscador.tsx` | la island de filtros |
| 961 | `src/lib/lugarPublico.ts` | la proyección pública de un lugar (B-833) |

**Trece de los quince ya estaban, y la lectura de siempre —la concentración cae
porque nacen medianos, no porque se parta nada— sigue siendo la correcta para
catorce de ellos.** El decimoquinto puesto volvió a subir, de 770 a 961 LOC, y
eso es lo que sacó de la lista a `functions/calendario.js` (882, hoy 18º) y a
`src/types/actividad.ts` (913, 16º): los dos **crecieron** y quedaron afuera
igual. Los dos que entraron son `functions/retencion.js` —la retención de
propuestas de DEC-13, que nació con datos personales de terceros y por eso
lleva su propio reloj— y `src/lib/lugarPublico.ts`, la tercera proyección
pública del directorio.

**Lo que sí hay que mirar es la cima, porque cambió de naturaleza.**
`scripts/build-contra-emulador.mjs` pasó de 1.611 a **2.977 LOC** —casi el
doble— y con eso se despegó: es el 3,1 % del código él solo, contra el 2,2 %
del segundo. Es la primera vez que el archivo más grande del repo **no es
código del producto** sino el gate que lo verifica. No entra en la fila de «qué
no hay que tocar» de `ayuda.ts` —eso es copy— ni en la de `detallePublico.ts`
—eso es una frontera de privacidad deliberada—: es un script de verificación
que creció 1.366 líneas en ocho días, y conviene decidir en la próxima pasada
si eso es un barrido que se ganó el tamaño o un archivo que hay que partir.
Queda anotado como **B-1072**, sin diagnóstico: medirlo no alcanza, igual que
no alcanzaba con el formulario del §1.3.

> ⚖️ **B-1072 se decidió el 2026-09-24 (D-1070): se parte, y no se ganó el
> tamaño.** Medido sobre `5087879` con el mismo criterio de B-856 —significativas
> y no `wc -l`—, que es lo primero que había que descartar: el formulario resultó
> ser prosa, y este archivo **no**.
>
> | Tramo | `wc -l` | Código | Prosa |
> |---|---:|---:|---:|
> | Todo el archivo | 3.419 | **1.962** | 1.306 |
> | Constantes, `CENTINELA`, canastas y fixtures | 871 | 283 | 560 |
> | Emulador (init, limpieza) y siembra | 517 | 335 | 161 |
> | Build y pasos 1-7 (el `events.json`, la cancelada, el sitemap) | 539 | 378 | 132 |
> | Paso 8, la galería | 223 | 149 | 65 |
> | **Pasos 8i-8l, los cuatro directorios de la Guía** | **794** | **572** | 185 |
> | Paso 8m (B-1572), 9 (el barrido del `dist/`), 10 (SEO) y cierre | 354 | 226 | 106 |
>
> La serie es 989 → 1.611 → 2.977 → 3.419. Con 1.962 líneas de código está 3,5
> veces por encima de la alarma que el §1.3 usa para el formulario, así que el
> argumento de B-856 no le aplica. Y hay dos motivos que pesan más que el tamaño:
>
> 1. **El mismo esqueleto se repite por colección.** Los pasos 8i-8l son cuatro
>    copias de «leer el índice, está la publicada, no está la pendiente, existe la
>    ficha, lleva su JSON-LD, la pendiente no tiene página, el sitemap la ofrece y
>    a la otra no» con una particularidad cada una. Son el 29 % del código, y el
>    quinto directorio vendría con la quinta copia.
> 2. **Los datos del gate no se pueden importar.** `CENTINELA` y las canastas
>    viven en un módulo con efectos al cargarse (`initializeApp`, `process.exit`),
>    así que ningún test puede compararlas con las de
>    `tests/barrido-de-salidas-publicas.test.ts`. La regla «un campo nuevo se
>    declara en los dos barridos» se sostiene de memoria: falló con B-99, con
>    `comisionId`, con `incluyeSlug` y con el monto, y B-1572 volvió a agregar un
>    campo a mano en los dos.
>
> **La partición no se hizo en este cambio.** Es el paso 4 del pre-push, y este
> gate solo se verifica corriéndolo contra el emulador. Una partición que no
> se corrió es la forma en que este archivo ya estuvo rojo por su propia
> plomería (B-217) o verde sin mirar nada (B-960). La forma de los tres cortes
> y cómo verificarlos quedaron en **B-1760**, y la simetría que el primer corte
> hace posible, en **B-1761**.

> ✂️ **B-1760 lo partió el 2026-09-24, en los tres cortes de D-1070.** Medido sobre
> `e043631` con `contarLineas` (significativas, el criterio de B-856):
>
> | Archivo | `wc -l` | Código | Prosa |
> |---|---:|---:|---:|
> | `scripts/build-contra-emulador.mjs` — siembra, buildea y afirma | 1.810 | **1.145** | 594 |
> | `scripts/gate-build/semilla.mjs` — datos puros: centinelas, canastas, fixtures | 1.356 | 568 | 742 |
> | `scripts/gate-build/directorio.mjs` — el verificador de los pasos 8i-8l | 156 | 74 | 70 |
> | `scripts/gate-build/barrido.mjs` — el paso 9 como función pura | 153 | 89 | 54 |
> | **Los cuatro** | 3.475 | **1.876** | 1.460 |
>
> El código total bajó de 1.962 a 1.876 **habiendo sumado** la miniatura de
> B-1790; lo que se fue son las cuatro copias del esqueleto de los directorios
> (572 líneas → un verificador de 74 más lo propio de cada colección). La prosa
> subió porque se movió con su código. El script sigue siendo el cuarto del
> repo, pero ya no es un solo módulo con efectos: la semilla la importan
> `tests/gate-build.test.ts` y el barrido de vitest, que desde B-1761 compara sus
> canastas en vez de recordarlas. Cada corte se verificó con el paso 4 contra el
> emulador —las mismas trece líneas ✓ antes y después— y con una fuga inyectada
> a mano en cada una de las ocho canastas, que el paso 9 nombró una por una.

> **La medición anterior — 2026-09-09, `410a924`.** Los quince eran el **26,6 %**
> del código y el mayor el **2,9 %**:
>
> | LOC | Archivo |
> |---:|---|
> | 1.827 | `src/lib/detallePublico.ts` |
> | 1.784 | `src/lib/ayuda.ts` |
> | 1.611 | `scripts/build-contra-emulador.mjs` |
> | 1.284 | `src/pages/actividad/[slug].astro` |
> | 1.222 | `src/lib/novedades.ts` |
> | 1.160 | `src/components/admin/EstadisticasPanel.tsx` |
> | 1.117 | `src/lib/contenidoDelSitio.ts` |
> | 969 | `src/lib/historial.ts` |
> | 968 | `src/lib/schema.ts` |
> | 959 | `src/lib/analytics-eventos.ts` |
> | 910 | `src/components/publico/Buscador.tsx` |
> | 863 | `src/lib/listadoPublico.ts` |
> | 797 | `src/components/admin/AdminApp.tsx` |
> | 787 | `functions/calendario.js` |
> | 770 | `src/types/actividad.ts` |
>
> Su lectura: **doce de los quince ya estaban en la lista anterior, y a los tres
> que salieron no los sacó ningún saneamiento** — `calendarioPanel.ts` (742) y
> `hubsPublicos.ts` (723) estaban igual que seis días antes y
> `CalendarioActividades.tsx` había perdido doce líneas (740 → 728). Quedaron
> abajo del corte porque **el decimoquinto puesto subió de 549 a 770 LOC**. La
> cima cambió de manos —`detallePublico.ts` pasó a `ayuda.ts` por 43 líneas— y
> **los dos seguían siendo los dos archivos que este documento dice que no hay
> que partir**: uno es texto de usuario, el otro es la frontera de privacidad que
> D-140 puso a propósito entre Firestore y la plantilla.
>
> De los tres que entraban, `historial.ts` y `schema.ts` son lógica pura del
> modelo, que es donde este repo prefiere que esté el volumen.
> `src/types/actividad.ts` era el caso raro: entraba a la lista de los más
> grandes siendo además el módulo **más importado** del repo (56 consumidores,
> §1.4) y con fan-out **0**. Un archivo grande con fan-in altísimo sería el peor
> olor posible si tuviera comportamiento; son tipos, así que no lo es. (Al
> 2026-09-17 es el más importado por lejos —80— y salió de esta lista sin
> encoger.)
>
> **Y el que ya no hay que mirar es `functions/index.js`.** Esta sección lo
> señalaba como «el punto de concentración del Problema 3» con 542 LOC: hoy son
> **48** (`wc -l functions/index.js`), porque B-77 lo partió en piezas puras, de
> infraestructura y de trigger. El Problema 3 quedó cerrado por aquella medición
> y se anotó allá.

> **Y la de antes — 2026-09-03, `4f51092`.** Los quince eran el **30,9 %**
> del código y el mayor el **3,3 %**:
>
> | LOC | Archivo |
> |---:|---|
> | 1.354 | `src/lib/ayuda.ts` |
> | 1.307 | `src/lib/detallePublico.ts` |
> | 1.070 | `src/pages/actividad/[slug].astro` |
> | 989 | `scripts/build-contra-emulador.mjs` |
> | 963 | `src/lib/contenidoDelSitio.ts` |
> | 903 | `src/lib/novedades.ts` |
> | 820 | `src/lib/analytics-eventos.ts` |
> | 743 | `src/components/publico/Buscador.tsx` |
> | 742 | `src/lib/calendarioPanel.ts` |
> | 740 | `src/components/admin/CalendarioActividades.tsx` |
> | 723 | `src/lib/hubsPublicos.ts` |
> | 701 | `src/lib/listadoPublico.ts` |
> | 593 | `src/components/admin/EstadisticasPanel.tsx` |
> | 580 | `functions/calendario.js` |
> | 549 | `src/components/admin/AdminApp.tsx` |
>
> Su lectura, que sigue valiendo: **nueve de los quince nacieron con el sitio
> público o crecieron con él**, y ese era todo el contenido de la caída del
> 40,6 % al 30,9 % — no se partió nada, se agregó mucho.

### 1.3 El formulario, cinco mediciones después

Es el que más conviene seguir, porque es el que ya se hipertrofió una vez.

> ⚠️ **El primer criterio de este bloque —«LOC es `wc -l`; las significativas del
> §1.1 no se usan acá»— lo reemplazó B-856**, y es justamente lo que se cambió:
> ver el bloque ⚖️ debajo de la tabla. El resto del bloque sigue vigente y queda
> como estaba escrito, para que la decisión de B-856 se lea contra su original.

> ✅ **Esta sección se remidió el 2026-09-02 (B-201) y es la única del documento
> con números de hoy.** El resto sigue siendo del 2026-08-27, con el aviso del
> encabezado. Se remidió sola porque era el único número que el backlog pedía
> recontar, y porque el criterio del conteo cabe en tres líneas — que es la
> condición que B-201 ponía para no inventarlo:
>
> - **LOC:** líneas del archivo (`wc -l`), igual que el resto del documento. La
>   columna «significativas» del §1.1 es otra medida y no se usa acá.
> - **Fan-out:** módulos distintos que el archivo importa, contando solo los del
>   proyecto —`@/`, `@calendario`, `@historial` y los relativos— y no los paquetes
>   de `node_modules`. `react` queda afuera, como en el grafo del §1.4. No hay
>   ningún `import()` diferido en este archivo.
> - **Puesto:** su lugar en la lista de archivos de producción ordenada por LOC,
>   sobre el mismo corpus del §1.1 (`git ls-files` filtrado a `.ts`, `.tsx`,
>   `.js`, `.mjs` y `.astro`, sin `tests/`) — hoy **156** archivos.

| | Antes del saneamiento | `13b9baa` | 2026-08-27 | 2026-09-02 | 2026-09-03 | 2026-09-09 | 2026-09-17 (`f80f935`) | Hoy (2026-09-24, `dd0f2ae`) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `ActividadFormulario.tsx` | 858 LOC | 258 | 379 | 376 | 413 | 727 | 828 | **894** |
| — de eso, significativas | 780 | — | — | — | — | 372 | 397 | **424** |
| Su fan-out | 12 | 19 | 25 | 26 | 24 | 27 | 32 | **34** |
| Su puesto en la lista | 1º | 15º | 14º | 28º | 28º | 18º | 20º | **20º** (de 380) |

> 📏 **La columna del 2026-09-24 la imprime el script**, no se contó a mano:
> `node scripts/salud-del-codigo.mjs` tiene desde B-1073 una sección «1.3 El
> formulario» con esta fila, la razón «significativas por import» y las dos
> alarmas al lado. Si alguna está pasada, lo dice con un 🚨.

**La columna del 2026-09-17 es la primera prueba del umbral que B-856
recalibró, y lo pasa.** El archivo sumó 101 `wc -l` y solo 25 significativas: de
las cien líneas nuevas, tres cuartas partes son prosa. Con el umbral viejo
—550 `wc -l`— estaría 278 líneas pasado y habría que abrir un ítem; con el
umbral que la propia sección dejó escrito —550 **significativas**— está 153 por
debajo y sigue sin haber nada que partir. Es exactamente la distinción que B-856
argumentó, midiéndose sobre un árbol que en ocho días creció un 50 %.

**Lo que sí se movió es el fan-out: 27 → 32.** Es el número de esta tabla que
viene subiendo sin pausa desde el saneamiento (12 → 19 → 25 → 26 → 24 → 27 →
32), y el único que no tiene umbral escrito. La fila de LOC tiene su alarma
calibrada; ésta no, y es la que mide de cuántas piezas depende el formulario.
Queda anotado como **B-1073**.

> ⚖️ **B-1073 — el fan-out tiene alarma, y es 45.** Medido el **2026-09-24**
> sobre `dd0f2ae` con `scripts/salud-del-codigo.mjs`: **34** módulos del
> proyecto. (El ítem dice «fan-in» en el título; lo que la tabla mide y lo que
> subió es el **fan-out**: de cuántos módulos depende el formulario. Su fan-in es
> **1**, `AdminApp.tsx`.)
>
> **Primero: qué son esos 34.** Se reparten en cuatro grupos, y no pesan igual:
>
> | Grupo | Módulos | Qué los hace crecer |
> |---|---:|---|
> | Las piezas de la pantalla — `src/components/admin/formulario/`: diez secciones, la fila de solapas, la barra y el aviso del borrador | 13 | Una pestaña o una sección nueva, que es una decisión de producto (D-490) y no deriva |
> | La lógica del formulario — `src/lib/formulario/` | 9 | Sacar lógica del compositor: es el saneamiento funcionando |
> | Sus hooks — `useAutoguardado`, `useFormularioSucio`, `useMedicionFormulario` | 3 | Lo mismo, con estado de React |
> | **Lo de afuera** — `actividades`, `schema`, `types/actividad`, `comisiones`, `formatoDeHora`, `fallosDelPanel`, `rolDelPanel`, `vistaDelPanel` y `@historial` | 9 | **Que el formulario sepa algo del panel o del modelo que no pasa por `lib/formulario/`** |
>
> Los tres primeros —25 de 34— son el formulario componiéndose a sí mismo, y
> subieron porque el saneamiento hizo exactamente eso: el archivo hipertrofiado
> de 2026-08-21 importaba **17** módulos y tenía **46** significativas por cada
> uno; el de hoy importa 34 y tiene **12,5**. Un fan-out que sube mientras la
> razón baja es lógica **saliendo** del compositor, no entrando. Por eso el
> número solo no alarmaba nada, y por eso B-856 lo dejó como lectura.
>
> **Segundo: contra qué se ancla.** El otro archivo del panel con fan-out alto es
> `AdminApp.tsx`, con **44**, y es alto por diseño: es el router, importa cada
> pantalla del panel. **Un formulario que depende de más piezas que el panel
> entero ya no compone una pantalla** — es el mismo síntoma que la hipertrofia,
> por el otro lado: en vez de saberlo todo adentro, lo sabe todo importado.
>
> **La decisión:**
>
> - 🚨 **La alarma del fan-out es 45**, uno más que el router de hoy. Deja
>   **11** de aire sobre 34 —el 32 %, el mismo orden que el 35 % que B-856 le dejó
>   a las significativas—. Al ritmo del último mes (25 → 34 entre el 2026-08-27 y
>   hoy, uno cada tres días) llega en unas cinco semanas, y eso es a propósito: el
>   ítem existe porque sube sin pausa, y una alarma que no suena nunca no es
>   alarma.
> - 🔍 **Cuando suene, lo que se mira es qué grupo creció**, no el total. Si
>   creció «lo de afuera», el formulario está aprendiendo del panel sin pasar por
>   `lib/formulario/`, y el arreglo es mudar ese conocimiento a un módulo del
>   formulario. Si crecieron los otros tres, es composición: se recalibra con el
>   porqué escrito acá, como hizo B-856. **Lo que no se hace es subir el número
>   para que pase.**
> - 📖 **La razón «significativas por import» sigue siendo la lectura** de B-856:
>   subiendo con el fan-out quieto es lógica entrando, y se mira aunque ninguna
>   alarma suene. El script la imprime.
>
> **Y ahora tiene red, las dos alarmas.** `tests/salud-del-codigo.test.ts` afirma
> que el formulario está en o debajo de las dos, y que este documento escribe los
> mismos números que `UMBRALES_DEL_FORMULARIO` en el script. **No contradice la
> regla de B-180** que deja las cifras de este documento sin test: esas se mueven
> con el trabajo de cualquiera, y éstas son de **un archivo** — solo las mueve
> quien edita `ActividadFormulario.tsx`, así que el rojo es de quien acaba de
> escribir el import, como el de un ciclo. La alarma de B-856 no tenía red por
> la misma omisión, y entra en el mismo chequeo.

La fila «significativas» tiene huecos a propósito: las mediciones del 2026-08-27
al 2026-09-03 se hicieron con el criterio viejo —`wc -l` y nada más— y estimarlas
hacia atrás sería exactamente lo que el encabezado de este documento prohíbe. La
columna «antes del saneamiento» sí la tiene porque B-856 la contó.

> ⚖️ **B-856 — se miró el archivo, y el que estaba mal era el umbral. La unidad,
> no el número.** Medido el **2026-09-11** sobre `8482a13`, con
> `ActividadFormulario.tsx` **byte por byte igual** al de la columna de hoy
> (`410a924`): remedirlo no era el trabajo, decidir sí. **Este bloque reemplaza
> el umbral de los dos bloques de abajo**, que quedan como estaban escritos.
>
> **Primero: qué ocupa esas 727 líneas.** Con el criterio de «significativas» del
> §1.1 —sin blancas y sin líneas de comentario— pero contando también el
> `{/* … */}` de JSX, que el contador del script no reconoce (ver el aviso del
> final de este bloque):
>
> | Región | Líneas | Prosa | Código |
> |---|---:|---:|---:|
> | Imports | 59 | 4 | 55 |
> | `Props` — ocho props, cada uno con su docblock | 61 | 49 | 11 |
> | Estado, hooks y setters | 125 | 70 | 44 |
> | Derivados (`useMemo`) y efectos | 159 | 108 | 43 |
> | `guardar()` | 79 | 28 | 47 |
> | JSX — los dos avisos de origen | 88 | 24 | 61 |
> | JSX — solapas, mapa de secciones y barra | 156 | 41 | 111 |
> | **Total** | **727** | **324** | **372** |
>
> **324 de las 727 líneas son prosa: el 44,6 %.** No es una anomalía de este
> archivo —`src/` entero está en **46,9 %** con el mismo contador— y no es deuda:
> la prosa explicativa es una decisión del repo
> ([`docs/05-patrones.md`](05-patrones.md)), y acá es donde viven las respuestas a
> «por qué los nueve paneles se quedan montados», «por qué el `setTimeout` antes
> del scroll» y «por qué el efecto recorre las secciones al revés». Borrarla
> bajaría el número y subiría el costo de tocar el archivo.
>
> **Segundo: cómo creció.** De las **314** líneas que sumó desde la medición del
> 2026-09-03, **198 —el 63 %— son comentario**:
>
> | Commit | Fecha | LOC | Prosa | Código | Fan-out |
> |---|---|---:|---:|---:|---:|
> | `df7c2d2` | 2026-09-03 | 413 | 126 | 253 | 26 |
> | `5b236c2` | 2026-09-07 · las pestañas (D-490) | 568 | 229 | 310 | 29 |
> | `0263ece` | 2026-09-08 · las dos formas (B-814) | 659 | 290 | 340 | 31 |
> | `5f1f2a8` | 2026-09-09 | 727 | 324 | 372 | 31 |
>
> **El commit que cruzó el umbral lo cruzó con dos tercios de prosa.** D-490 sumó
> 155 líneas —103 de comentario, 57 de código y 5 blancas menos— y dejó el archivo
> en 568 `wc -l`; en código eran **310**, ni cerca de 550. Las otras dos cifras
> crecieron mucho menos que el `wc -l`: **código +47 %** y **fan-out +19 %**,
> contra **+76 %** de LOC. La hipótesis de B-849 —«no se volvió un módulo que sabe
> de todo»— se confirma, y con más margen del que el ítem tenía: el fan-out real
> es 31 y no 27 (el instrumento pierde cuatro imports, abajo), así que el contraste
> se mide contra un numerador más grande y aun así el LOC crece cuatro veces más
> rápido que los módulos que el archivo conoce.
>
> **Tercero: contra qué se compara.** La hipertrofia de este archivo está en el
> repo y se puede medir, que es lo que vuelve esta decisión un cálculo y no una
> opinión:
>
> | | `af90b4e` · la hipertrofia | `13b9baa` | `e8fc462` · 2026-08-27 | `df7c2d2` · 2026-09-03 | `5f1f2a8` · hoy |
> |---|---:|---:|---:|---:|---:|
> | LOC | 858 | 258 | 379 | 413 | **727** |
> | Significativas | 780 | 202 | 270 | 270 | **407** |
> | Prosa | 7 % | 16 % | 25 % | 31 % | **45 %** |
> | Fan-out | 17 | 19 | 25 | 26 | **31** |
> | Significativas por import | 46 | 11 | 11 | 10 | **13** |
>
> (La fila de fan-out está **recontada** con el mismo criterio en las cinco
> columnas, por eso la primera dice 17 donde la tabla de arriba dice 12: aquélla
> se contó a mano en su momento.)
>
> **El archivo hipertrofiado y el de hoy se parecen en `wc -l` y en nada más.**
> 858 contra 727 son 131 líneas de diferencia; 780 significativas contra 407 es
> otro archivo. Y la última fila lo dice de una sola vez: el de 2026-08-21 tenía
> **46 líneas de código por cada módulo que importaba**, el de hoy tiene **13**,
> que es donde estuvo parado desde el saneamiento. Eso es un compositor.
>
> **La decisión, entonces: se recalibra el umbral y lo que cambia es la unidad.**
> El «550» se escribió el 2026-08-27 (`b3e5291`) sobre un archivo que era **25 %
> prosa**; hoy es **45 %**, así que el mismo número mide una cosa distinta de la
> que medía. El umbral nuevo:
>
> - 🚨 **La alarma es 550 líneas significativas**, no 550 `wc -l`. Hoy: **407**.
>   El número no se toca a propósito: queda entre el compositor de hoy (**407**)
>   y la hipertrofia medida (**780**), con un 35 % de aire por arriba y un 30 %
>   por abajo. Es menos aire del que el 550 tenía el día que se escribió (45 %
>   sobre 379 LOC), y eso es deliberado: entonces el ancla era el archivo de ese
>   día, ahora es la hipertrofia, que es la que el umbral tiene que atrapar. Lo
>   que se corrige es qué se cuenta, no cuánto se tolera.
> - 📖 **El LOC sigue en la tabla y deja de ser la alarma.** Es la única cifra
>   comparable con las cinco mediciones anteriores y no se pierde. Lo que no puede
>   es disparar sola, porque en este repo casi la mitad de un archivo es
>   explicación y la explicación no es deuda.
> - 🔍 **El fan-out deja de ser término de la alarma y pasa a ser la lectura.** El
>   umbral viejo era una conjunción —«550 LOC **con** fan-out 30»— y se dio por
>   cruzado leyendo solo la mitad izquierda, con el fan-out en 27. Con el conteo
>   corregido son **31**: la mitad derecha también «cruzó», y sigue sin querer
>   decir nada sola, porque un compositor que compone más importa más. Lo que se
>   lee es la **razón** de la última fila: significativas subiendo con el fan-out
>   quieto es lógica entrando al compositor, y **ése** es el caso que hay que
>   mirar aunque el absoluto no llegue a 550.
>
> **Se reproduce así**, porque `--json` da el LOC por archivo pero no las
> significativas:
>
> ```
> node --input-type=module -e "
> import { contarLineas } from './scripts/salud-del-codigo.mjs';
> import { readFileSync } from 'node:fs';
> console.log(contarLineas(readFileSync('src/components/admin/ActividadFormulario.tsx', 'utf8')));
> "
> ```
>
> **Y lo que se descartó, que es la otra mitad de la decisión.** La salida
> alternativa era partir las pestañas en componentes propios, y no se hace porque
> **ya están partidas**: las nueve secciones son nueve archivos en
> `src/components/admin/formulario/` desde B-79, la fila de solapas es
> `src/components/admin/formulario/PestaniasFormulario.tsx`, y el registro que las
> deriva es `src/lib/formulario/pestanias.ts`. Ocho de las nueve pestañas tienen
> **una** sección, así que un `PanelQueEs` sería un envoltorio de `SeccionQueEs`:
> nueve archivos nuevos, más líneas en total y ni una responsabilidad movida.
>
> Lo que queda en el compositor no es una pestaña, es **el cableado**, y ese no
> puede bajar: `form` es un solo objeto y las cascadas cruzan secciones
> —`cambiarTipo` decide qué muestran «Encuentros», «Quién» y «Material»—,
> `faltantesPorPestania` necesita las nueve para pintar el número de cada solapa,
> `irASeccion` escribe `aperturas` de cualquier sección desde la barra de abajo, y
> el buffer de etiquetas nuevas lo **escriben** cuatro pestañas y lo **leen** otras
> dos. Cualquier reparto por pestaña obliga a subir el estado de nuevo. La única
> alternativa real sería una bolsa de props o un contexto, y eso cambia nueve
> listas de props tipadas por una implícita y tira el `Record<IdSeccion, ReactNode>`
> que hoy **no compila** si una sección del registro se queda sin cuerpo — la red
> que el propio archivo documenta y la que evita mandar la barra a una pestaña
> vacía.
>
> ✅ **Las dos cosas de abajo ya están arregladas — B-877 y B-878, 2026-09-17
> sobre `ea325da`.** El bloque original queda como estaba escrito (para que se
> lea contra el hallazgo), y acá va la verificación de cada arreglo, con caso de
> control probado por mutación en `tests/salud-del-codigo.test.ts` para los dos.
>
> - **B-878 — `contarLineas` ya reconoce `{/* … */}`.** El fix es tratar una
>   línea que empieza con `{/*` igual que una que empieza con `/*` (abre bloque
>   si no cierra en la misma línea). `ActividadFormulario.tsx` **hoy** (creció
>   desde el `727` de esta sección: son **828** `wc -l` sobre `ea325da`) mide
>   **397 significativas** con el contador corregido contra **455** que daba el
>   contador viejo sobre el mismo archivo de hoy — **58 líneas de sobrecuento**,
>   consistente con el sesgo que este bloque ya había medido. El **372** de este
>   bloque no es comparable contra el 397 de hoy: son dos versiones distintas del
>   archivo, no la misma medición repetida — ver la nota de alcance más abajo.
>   Reproducido con:
>   ```
>   node --input-type=module -e "
>   import { contarLineas } from './scripts/salud-del-codigo.mjs';
>   import { readFileSync } from 'node:fs';
>   console.log(contarLineas(readFileSync('src/components/admin/ActividadFormulario.tsx', 'utf8')));
>   "
>   ```
> - **B-877 — el regex `IMPORTS` ya no exige una sola línea.** El fix es sacar el
>   `\n` de la clase negada del primer alternativo. **Verificado sobre el árbol
>   de hoy y no copiado del hallazgo:** con el regex corregido, el grafo completo
>   tiene **1.987 aristas** contra **1.695** que daba el regex viejo sobre el
>   mismo árbol — **292 aristas recuperadas en 211 de los 572 archivos del
>   corpus** (`tests/` incluido; solo en los 341 de producción: **154 aristas en
>   102 archivos**). Los **234 en 180 archivos** de este bloque son la misma
>   medida sobre el árbol de entonces (180 archivos de producción); el número
>   crece porque el corpus casi se duplicó, no porque el arreglo cambió. **Los
>   ciclos siguen en cero en el grafo estático y uno en el completo** — el mismo
>   diferido que describe el §1.5, sin ninguno nuevo:
>   ```
>   node --input-type=module -e "
>   import { grafo, grafoEstatico, ciclos } from './scripts/salud-del-codigo.mjs';
>   console.log(ciclos(grafo()).length, ciclos(grafoEstatico()).length);
>   "
>   ```
>
> **Lo que esto no es: una remedición de §0, §1.1, §1.2, §1.4 o §1.6.** El árbol
> pasó de **254 a 341 archivos de producción** (63.983 → **94.925 LOC**) entre el
> `410a924` de la última pasada y `ea325da` de hoy, por seis días de trabajo de
> otros frentes — ajeno a estos dos ítems y fuera del alcance de un P2/P3. Esas
> tablas quedan con la fecha que tienen; remedirlas es trabajo de una pasada
> completa como B-849, y se reporta como pendiente.
>
> ⚠️ **Dos cosas que esta pasada encontró en el instrumento y no arregló**
> (`scripts/` quedaba fuera del alcance de B-856; van al BACKLOG):
>
> 1. **`contarLineas` no reconoce `{/* … */}` como comentario.** Una línea de
>    comentario JSX empieza con `{` y no con `/*`, así que cae en el `else` y
>    cuenta como significativa. Para este archivo son **407** donde las de verdad
>    son **372**, y el sesgo va en el lado seguro: la alarma queda conservadora.
>    Afecta a todo `.tsx` y `.astro`, o sea también al §1.1 y al §1.6.
> 2. **El regex `IMPORTS` del grafo exige que `import … from` entre en una sola
>    línea** (`[^'"\n]*?`), así que pierde todo import multilínea: **234 aristas a
>    módulos del proyecto en 180 archivos del corpus**, cuatro de ellas en este —de
>    ahí el fan-out 27 contra 31—. Toca el fan-out del §1.3, el acoplamiento del
>    §1.4 y los ciclos del §1.5. **Se recalculó el §1.5 con el grafo completo y
>    siguen siendo cero ciclos estáticos**, así que la propiedad aguanta; lo que no
>    aguanta es la idea de que se estaba verificando sobre el grafo entero.

> 🔴 **La columna de hoy pasó el umbral que esta sección tenía escrito, y es la
> primera vez en cinco mediciones.** El umbral era «550 LOC con fan-out 30 ya no
> sería un composer»: hoy son **727 LOC con fan-out 27**, medidos con
> `node scripts/salud-del-codigo.mjs --json` sobre `410a924` —el LOC y el fan-out
> salen del mismo objeto que el §1.1 y el §1.4, y el puesto es su índice en el
> ranking de los 254 archivos de producción—.
>
> **Y el crecimiento tiene autor conocido, que es lo que hay que mirar antes de
> reaccionar.** Contando el archivo commit por commit
> (`git show <commit>:src/components/admin/ActividadFormulario.tsx | wc -l`):
>
> | Commit | Fecha | LOC | Qué entró |
> |---|---|---:|---|
> | `4f51092` | 2026-09-03 | 413 | la medición anterior |
> | `5b236c2` | 2026-09-07 | 568 | el formulario en pestañas (D-490) |
> | `0263ece` | 2026-09-08 | 659 | B-814, el formulario con dos formas |
> | `410a924` | 2026-09-09 | 727 | hoy |
>
> O sea: **el archivo cruzó las 550 líneas el 2026-09-07** y siguió. No son
> quince commits de goteo, son dos cambios grandes de estructura del propio
> formulario — el que decide cómo se reparte en pantalla y el que le da dos
> formas—, así que la pregunta no es «quién dejó crecer esto» sino si esas dos
> responsabilidades son del compositor o de dos archivos.
>
> **Lo que esta sección puede afirmar y lo que no.** Puede afirmar que el umbral
> se pasó, porque lo medía. **No** puede afirmar que el archivo se hipertrofió:
> el fan-out creció mucho menos que el LOC (24 → 27 contra 413 → 727), que es la
> forma de un compositor que compone más cosas y no la de uno que se llenó de
> lógica. La lectura la tiene que hacer alguien mirando el archivo, y eso es
> trabajo de un ítem propio y no de una remedición — se reportó al cerrar B-849.

> **La columna de hoy la midió `scripts/salud-del-codigo.mjs`** (B-311), con el
> criterio de arriba ya escrito adentro. Las anteriores se contaron a mano, así
> que parte de la diferencia de fan-out (26 → 24) puede ser de criterio y no del
> archivo. **Lo que no es de criterio es el LOC:** +37 líneas en un día, contra
> −3 en los seis anteriores. El umbral escrito sigue siendo 550 con fan-out 30 y
> sigue lejos, pero es la primera medición en la que el archivo vuelve a subir
> con ganas — vale mirarlo en la próxima pasada antes que después.
>
> El puesto no se movió, y eso es coherente con lo que la propia sección dice de
> él: no significa nada por sí solo. Catorce archivos nuevos le pasaron por
> arriba en agosto y esta vez pasaron otros tantos, así que el archivo creció un
> 10 % y quedó en el mismo lugar.
>
> **Y el 2026-09-09 el puesto volvió a subir (28º → 18º) sin que eso agregue
> información**, que es la demostración final de por qué esta fila se mira
> última: el archivo casi duplicó su tamaño *y* diez archivos que estaban arriba
> se quedaron quietos. Las dos cosas empujan en la misma dirección y el número no
> distingue cuál pesó.

> **Y el análisis del 2026-09-03, que quedó atrás en la cifra y no en el
> razonamiento:**

**El número que se venía mirando dejó de subir, y el que se movió no dice lo que
parece.** El razonamiento de las mediciones anteriores sigue siendo correcto
—fan-out alto con LOC bajo es un composer, y la señal de alarma sería fan-out
alto **con LOC alto**—, y en seis días el archivo perdió 3 líneas y ganó un
import: 376 LOC con fan-out 26 sigue siendo un composer. El umbral escrito
entonces no se movió: 550 con fan-out 30 ya no lo sería.

**El salto de 14º a 28º no es que el formulario se encogiera, es que el sitio
público nació.** Catorce archivos le pasaron por arriba sin que él cambiara, y
se reparten en tres grupos:

- **Seis nacieron con el sitio**, todos el 2026-08-28 o después:
  `detallePublico.ts` (1.124), `actividad/[slug].astro` (945),
  `listadoPublico.ts` (701), `contenidoDelSitio.ts` (686), `Buscador.tsx` (514)
  y `ayudaDelSitio.ts` (413).
- **Uno nació el mismo día de la medición y no llegó a contarse:**
  `build-contra-emulador.mjs` (949), el gate de build. El §1.1 le da a
  `scripts/` **5 archivos y 515 LOC en total**, así que este archivo —que hoy
  solo él son 949— entró después de ese conteo.
- **Siete ya estaban y crecieron:** `toPublic.ts` (514, y era el ejemplo del §2
  de una proyección sin consumidor), `TaxonomiasPanel.tsx`, `actividades.ts`,
  `schema.ts`, `ListaActividades.tsx`, `imagenes-archivo.ts` y `opciones.ts`.

Es el recordatorio de por qué el puesto es la peor de las tres cifras para
seguir un archivo —depende enteramente de lo que hagan los demás, así que baja
sin que nadie toque el archivo y sube sin que nadie lo arregle— y por qué se
mira junto a las otras dos. Las que hay que seguir son LOC y fan-out.

**Y esa conclusión es la que hizo que el 2026-09-09 se viera el problema al
primer vistazo:** de las dos cifras que había que seguir, una se disparó. Si la
sección hubiera seguido el puesto, el salto de 28º a 18º se habría leído como
«otros crecieron menos», que es lo contrario de lo que pasó.

### 1.4 Acoplamiento

Fan-in, contando solo consumidores de producción. Medido el **2026-09-09** sobre
`410a924` con `node scripts/salud-del-codigo.mjs`.

| Consumidores | Módulo | Fan-out |
|---:|---|---:|
| 56 | `src/types/actividad.ts` | **0** |
| 27 | `src/components/campos/Campo.tsx` | **0** |
| 24 | `src/lib/identidad.ts` | 1 |
| 21 | `src/lib/sesiones.ts` | 1 |
| 20 | `src/lib/rutasPublicas.ts` | **0** |
| 19 | `functions/calendario.js` | **0** |
| 18 | `src/components/sitio/estilos.ts` | **0** |
| 17 | `src/layouts/Base.astro` | 5 |
| 14 | `src/components/admin/campos-del-panel.tsx` | 6 |
| 14 | `src/lib/contenidoDelSitio.ts` | 12 |

**Los cuellos de botella siguen siendo hojas: cinco de los diez tienen fan-out
0**, y son los mismos cinco de la medición anterior, todos con más consumidores.
La tabla casi no se movió, que en el eje de acoplamiento es la noticia — el
código creció 55 % y no apareció ningún god object.

**Los dos que entraron son los dos que hay que mirar, y por motivos opuestos:**

- `src/components/admin/campos-del-panel.tsx` (14 in / 6 out) **nació con B-841**
  y es exactamente lo que ese cambio quiso: la capa fina que ata los controles
  genéricos de `campos/` a lo del panel —la medición, las opciones, la ayuda— y
  que un formulario público **no** importa. Que aparezca acá con fan-in 14 es la
  prueba de que los quince usos migraron a ella. Es también uno de los tres
  archivos del ciclo del §1.5.
- `src/lib/contenidoDelSitio.ts` (14 in / 12 out) es **el segundo módulo con
  fan-in alto y fan-out no trivial**, después de `Base.astro`. No es un god
  object: es lo que el build lee de Firestore, así que depender de doce cosas es
  su trabajo, igual que le pasaba a `actividades.ts`. Pero es la primera vez que
  un módulo con esa forma llega a los primeros diez, y conviene volver a mirarlo
  en la próxima pasada — si el fan-out sigue subiendo con el fan-in, esa es la
  forma que este documento busca.

`src/components/campos/Seccion.tsx` salió de la lista y no porque encogiera:
pasó de **13 consumidores a 1**, y ese uno es `campos-del-panel.tsx`. El fan-in
se mudó a la capa nueva, no se perdió — es el mismo movimiento visto desde el
otro lado. (`src/lib/imagenes.ts` también tiene 14 y quedó afuera solo por el
corte en diez: son tres empatados y entran dos.)

> **La medición anterior — 2026-09-03, `4f51092`:**
>
> | Consumidores | Módulo | Fan-out |
> |---:|---|---:|
> | 44 | `src/types/actividad.ts` | **0** |
> | 23 | `src/components/campos/Campo.tsx` | **0** |
> | 19 | `src/lib/identidad.ts` | 1 |
> | 18 | `src/lib/sesiones.ts` | 1 |
> | 16 | `src/lib/rutasPublicas.ts` | **0** |
> | 15 | `functions/calendario.js` | **0** |
> | 15 | `src/components/sitio/estilos.ts` | **0** |
> | 13 | `src/components/campos/Seccion.tsx` | 2 |
> | 13 | `src/layouts/Base.astro` | 5 |
> | 13 | `src/lib/imagenes.ts` | 1 |
>
> Su lectura: **los cuellos de botella siguen siendo hojas, y el sitio público
> nació con la misma forma** — los cuatro módulos que entraron eran los cuatro
> del sitio (`identidad.ts`, `rutasPublicas.ts`, `estilos.ts`, `imagenes.ts`) y
> tres tenían fan-out **0**. `src/layouts/Base.astro` era el único con fan-in
> alto y fan-out no trivial (13 in / 5 out), que es lo que un layout es.
> `src/lib/actividades.ts`, el único que en la medición previa se acercaba, había
> salido de los diez: no encogió, lo pasaron.

### 1.5 Ciclos

**Cero en el grafo estático y uno en el completo**, sobre 254 archivos de
producción, medido el **2026-09-09** sobre `410a924` con
`node scripts/salud-del-codigo.mjs` (el §1.5 de su salida). En las tres
mediciones anteriores era cero en los dos.

El que hay: una cadena de tres archivos del panel.

    src/components/admin/campos-del-panel.tsx
      → src/components/admin/ayuda/AyudaDeSeccion.tsx
      → src/components/admin/ayuda/CentroAyuda.tsx
      → src/components/admin/campos-del-panel.tsx

**La arista del medio es un `import()` diferido, y eso es todo el asunto.**
`AyudaDeSeccion` monta la capa de ayuda con
`lazy(() => import('@/components/admin/ayuda/CentroAyuda'))`, así que
`CentroAyuda` **no se evalúa** cuando se evalúa `AyudaDeSeccion`: se resuelve
recién cuando alguien toca el «?» de una sección. Las otras dos aristas sí son
estáticas: `campos-del-panel` importa `AyudaDeSeccion` para poder ofrecer el «?»,
y `CentroAyuda` importa `Seccion` de `campos-del-panel` porque pinta cada
capítulo de la guía con el mismo acordeón que el formulario.

**Por qué se declara en vez de arreglarse:**

1. **Un `import()` diferido no puede cerrar un ciclo de inicialización.** Ningún
   módulo ve al otro a medio construir, que es el daño que «ciclo de imports»
   nombra. Por eso `tests/salud-del-codigo.test.ts` corre el DFS sobre el grafo
   **estático** y sigue en verde: no está tapando nada, está afirmando la
   propiedad que se puede afirmar. El razonamiento largo vive en `grafoEstatico`,
   en `scripts/salud-del-codigo.mjs`.
2. **Romperlo empeora el código.** La única forma de cortar la arista de vuelta
   es que `CentroAyuda` importe `campos/Seccion` directo — y entonces tiene que
   atarle la medición del panel él mismo (`medirSeccion`), o dejar de medir esos
   acordeones sin decirlo. O sea: un **segundo** lugar donde se hace el amarre
   del panel, que es exactamente la duplicación que `campos-del-panel.tsx` existe
   para que no haya (B-841, y el patrón «un control compartido recibe, no
   importa» de [`05-patrones.md`](05-patrones.md)). Se cambiaría un ciclo inocuo
   por una copia de la que sí se paga.
3. **El día que deje de ser diferido, el test se pone rojo solo.** Si alguien
   convierte ese `lazy(import())` en un `import` estático —por prolijidad, o
   porque «total ya se usa siempre»—, la arista entra al grafo estático, el ciclo
   se cierra de verdad y `salud-del-codigo.test.ts` lo nombra entero. La guarda
   está puesta donde el error se comete.

**Y no nació con B-841, aunque el ítem que lo trajo (B-849) diga eso.** Nació el
**2026-09-07 con B-62**, el «?» por sección, y entonces la cadena era
`campos/Seccion.tsx → AyudaDeSeccion → import(CentroAyuda) → campos/Seccion.tsx`
—se verifica con `git show 177c81d^:src/components/admin/ayuda/CentroAyuda.tsx`,
que ya importaba `Seccion`—. Lo que hizo B-841 fue **renombrar un nodo**: `Seccion`
dejó de ser el archivo genérico y pasó a ser el de la capa del panel. El ciclo es
el mismo, con otra dirección impresa. El dato importa porque explica por qué no
había ningún rojo: el `grafoEstatico` que lo vuelve inocuo se escribió el mismo
2026-09-07, al integrar B-62, y esta cadena es el caso que su docblock describe.

> ✅ **Lo que esta sección dejaba sin atar, ya está atado — B-1070
> (2026-09-17).** Decía, para que no se leyera como un olvido: «nada verifica que
> este ciclo diferido siga siendo **el único**, ni que siga existiendo. Si mañana
> nace otro `lazy(import())` circular, lo va a decir el script y no un rojo; y si
> alguien rompe éste, esta sección queda vieja sin que nada avise. El chequeo que
> faltaría es comparar los ciclos del grafo **completo** contra los declarados
> acá, y sería legítimo por el mismo criterio que el otro —es discreto y no se
> mueve por trabajo ajeno: un ciclo diferido lo introduce el `import()` que
> alguien acaba de escribir—. No se escribió en esta pasada porque el alcance de
> B-849 era medir y declarar, no tocar la red; quedó reportado.»
>
> Ese chequeo es hoy `it('los ciclos del grafo completo son exactamente los
> declarados')` en `tests/salud-del-codigo.test.ts`, y **el bloque indentado de
> arriba es su entrada**: lo lee de ahí, canoniza la rotación —el DFS arranca por
> donde le toca— y compara. Si nace otro ciclo diferido hay rojo; si éste
> desaparece, también, que era la mitad que ningún script iba a avisar. Mutación
> probada: sacar una de las tres rutas del bloque de arriba.

**Lo que este documento venía diciendo del ciclo y sigue valiendo.**
`tests/salud-del-codigo.test.ts` es el único chequeo que se puede atar a este
documento sin romper la regla de B-180, porque un ciclo **estático** no aparece
por trabajo ajeno: lo introduce el import que alguien acaba de escribir, y el
rojo nombra la cadena entera. Las cifras de tamaño y prosa, en cambio, se mueven
con cada commit de cualquiera, y ahí un chequeo sería el gate que falla por su
propia plomería.

> **La medición anterior, que decía cero en los dos grafos:**
>
> **2026-09-03 (`4f51092`) — cero**, en 180 archivos de producción. DFS sobre el
> grafo completo, `import()` diferidos incluidos.
>
> Se había vuelto a medir después de B-224, con tres módulos nuevos
> (`lib/modalidades.ts`, `ModalidadesEditor.tsx`, `campos/FilasEditor.tsx`), y
> seguía en **cero**. Hubo un ciclo a punto de nacer y está anotado en el fuente:
> `modalidadVacia` necesita `sedeVacia`/`onlineVacio`, así que **vive en
> `formulario/estadoInicial.ts` y no en `lib/modalidades.ts`** —que es el módulo
> del que `estadoInicial` importa—. `cascadas.ts` la reexporta para que quien
> busca las cascadas la encuentre donde espera.

### 1.6 Prosa

Medido el **2026-09-09** sobre `410a924` con `node scripts/salud-del-codigo.mjs`.

| Área | Comentarios / LOC | 2026-09-03 | 2026-08-27 |
|---|---:|---:|---:|
| `functions/` | **56,4 %** | 51,5 % | 44,8 % |
| `src/lib/` sin `ayuda.ts` ni `novedades.ts` | **56,2 %** | 50,8 % | 43,6 % |
| `src/lib/` | **51,7 %** | 46,3 % | 37,1 % |
| `src/` | **43,6 %** | 39,0 % | — |
| `scripts/` | **38,8 %** | 32,9 % | 31,5 % |
| `tests/` | **34,4 %** | 30,4 % | 20,2 % |
| `src/components/` | **29,6 %** | 25,9 % | 19,3 % |

**Las siete áreas subieron otra vez, todas, por tercera medición seguida.** Y las
dos de arriba pasaron el 56 %: en `functions/` y en la lógica de `src/lib/` hay
hoy más líneas de prosa que de código. La conclusión de B-78 no cambia —es
deliberado y no hay que bajarlo—, pero la cifra ya está en el punto en que
conviene volver a leerla y no solo medirla, que es lo que hizo la pasada anterior
con el barrido de abajo.

El número de `src/lib/` **sigue subiendo** al sacar los dos archivos de copy
(51,7 % → 56,2 %), por el mismo motivo de siempre: son texto de usuario y casi no
llevan comentarios.

─── **Lo que sigue es la lectura del 2026-09-03 (B-311)**, que esta pasada no
remidió y que sigue siendo la explicación de por qué el número sube. Sus cifras
son las de esa fecha. ───

**Subieron las seis áreas, y la que más subió es `tests/` (20,2 % → 30,4 %).** Esa
es la que dice qué está pasando: los tests que este repo escribió en la última
semana son los de clase —los que explican qué bug los hizo nacer, qué mutación se
probó y qué los haría pasar— y ese docblock es la mitad del valor del chequeo. No
es prosa que sobre; es la que hace que un `it.fails` signifique algo dentro de
seis meses.

**Y este número no dice cuánta de esa prosa envejeció.** Para eso hay que leerla,
y el 2026-09-03 se leyó: los 11 archivos de mayor proporción de `src/lib/` más
otros nueve, buscando tres cosas —prosa que afirma algo que el código ya no hace,
prosa duplicada, y relato de tickets que dejó de explicar la forma actual.

**El resultado es el que sostiene la política, no el que la cuestiona:**

| Lo que se buscó | Lo que se encontró |
|---|---|
| Referencias muertas (archivos, funciones, tests que la prosa nombra y no existen) | **cero**, en un barrido mecánico sobre todo `src/lib/` |
| Relato de tickets que ya no explica la forma actual | **cero** que pase el filtro. Los cuatro candidatos evaluados trabajan — el de `identidad.ts` (D-141 → D-146 → D-150, el color que se fue y volvió) es el caso de libro: sin él, «la paleta es limitada» parece seguir vigente y alguien vuelve a sacar el color |
| Un bloque de comentario pegado dos veces, textual | **uno**, en `tarjetaPublica.ts`, del último commit |
| Premisas temporales congeladas | **cinco** — la clase más cara, y la única que vale arreglar |
| Contadores desincronizados entre archivos vecinos | **tres** |

**La clase que importa es la segunda, y no es «prosa de más».** Son comentarios
que sostienen una decisión **vigente** sobre un hecho que dejó de ser cierto:
«no hay testing-library y no se va a instalar» (la instaló B-08, el mismo ticket
que el comentario cita), «el `events.json` todavía no está escrito» (existe, y
consume esa misma función), «el sitio público está congelado y el dominio no está
elegido» (está publicado en `agendaleh.ar`), «el sitemap no lleva `lastmod`» (lo
lleva desde B-112, y lo dice el encabezado del mismo archivo). El daño no es el
volumen: es que **el lector descuenta una decisión buena por una premisa falsa**.

La lista completa, con `archivo:línea` y la corrección propuesta, está en el
reporte del frente. Ninguna se aplicó acá porque `src/**` tenía cuatro frentes
escribiendo.

**Conclusión de B-78, y no cambia:** el 46 % —hoy 51,7 %— es deliberado y no hay
que bajarlo. Ver la fila de `ayuda.ts` y `novedades.ts` en «Qué no hay que
tocar», que además **contradice la propuesta del propio ítem** de mudar el
contenido a una carpeta aparte.

**Lo que esta pasada (2026-09-09) agrega sobre el barrido de prosa es una sola
cosa, y es un pendiente:** ese barrido se hizo sobre el árbol del 2026-09-03, que
tenía 41.388 LOC de producción. Hoy hay 63.983 y la proporción de prosa subió en
las siete áreas, así que **más de un tercio del texto explicativo del repo nunca
se leyó buscando premisas congeladas**. No se hizo acá porque leer 22.000 líneas
nuevas no es una remedición; se reportó al cerrar B-849.

---

## 2. Los problemas reales

De los cinco del diagnóstico anterior, **tres cerraron** el 2026-09-03 (la tabla
de acá abajo, con la numeración de aquel diagnóstico). Y la remedición del
**2026-09-09** (B-849) cerró **dos de los cuatro problemas de esta sección**: el
**Problema 3** (`functions/index.js`, partido por B-77 — hoy 48 LOC) y el
**Problema 4** (las dependencias sin camino de parche — Astro saltó a 7.3.1).
Los dos quedan abajo con su verificación y su fecha, y el planteo original
intacto. **Queda abierto el Problema 1**, el de método, que en esta pasada volvió
a empeorar de denominador.

Las tres del 2026-09-03:

| | Problema | Cómo cerró |
|---|---|---|
| 2 | `npx tsc --noEmit` en rojo en cualquier checkout limpio | B-173 — `scripts/verificar-todo.sh` corre `astro sync` antes del `tsc`. Verificado: sale limpio |
| 3 | De las trampas del §13, la 7 sin ningún test | B-172 — cerrada, **en el segundo intento**: el primero daba verde por el motivo equivocado y lo cazó el `auditor-trampas`. Ver abajo |
| 5 | Dos vocabularios para «modalidad» | sigue abierto (B-175), pero su entrada de backlog tenía pegado por error el cierre de B-79 y **se leía como cerrada**. Corregido |

Y apareció uno que no era de forma sino de contenido, que es el que importa de
esta medición:

### Problema 0 · Lo que ninguna métrica de este documento podía ver

**`firestore.rules` entregaba el documento crudo de toda actividad publicada a
cualquiera** (B-208, D-128). Reproducido contra el emulador: volvían el link de la
reunión, la `difusion`, la URL del material privado, los uids, el
`calendarEventId` y el `storagePath` — la lista completa del §5.1, salteando
`toPublic`. Y era explotable en producción: el repo es público y
`.env.production` está versionado con el `projectId` y la API key.

Aparte, **`docs/02-infraestructura.md` publicaba los uids y los mails de las dos
cuentas admin** en un repo público, y los mismos dos valores estaban como
centinelas en `tests/fixtures/formulario.ts` — el dato que no puede salir, en el
archivo que verifica que no sale (B-209).

**Por qué está en este documento y no solo en el backlog:** los dos pasaron por
debajo de todo lo que este archivo mide. Cero ciclos, fan-in en hojas,
concentración estable, 1,45 de ratio de tests, y una fuga abierta. Ninguna
métrica de forma la iba a encontrar, y **el test que la fijaba estaba en verde** —
`it('un anónimo lee lo publicado')`, correcto respecto de su especificación,
certificando una fuga porque lo que estaba mal era la especificación.

La conclusión operativa no es "hay que medir más cosas": es que **la salud de
forma y la corrección son ejes independientes**, y este documento solo habla del
primero. Los auditores existen para el segundo, y esta vez encontraron lo que
1.390 tests no (la suite de entonces; el conteo de hoy está en el §6.1 y el
argumento no cambia con él — son los mismos ejes).

> 🔁 **Esta línea llevaba su propio conteo y era la segunda copia viva del
> documento — B-1071.** Decía «al 2026-09-09 son 3.968 casos en 178 archivos»
> mientras el §1.1 decía «4.044 casos en 179 archivos» del mismo día: dos
> commits de esa jornada remidieron por separado, ninguno dejó escrito sobre qué
> árbol contó, y nadie las reconcilió. Las dos eran ciertas al escribirse y las
> dos quedaron viejas. El número no aportaba nada acá —el argumento es que la
> forma y la corrección son ejes independientes, y eso no depende del tamaño de
> la suite—, así que se reemplazó por el puntero. `tests/salud-del-codigo.test.ts`
> ahora exige que la copia viva sea **una**.

### Problema 1 · 61 componentes y 15.378 LOC de `.tsx` con dieciocho tests de render

**Seguía siendo el hueco de método, y creció otra vez: eran 34 archivos y 5.355
LOC, después 39 y 7.045, después 48 y 9.962, después 60 y 14.678, y al cierre de
B-849 —el mismo 2026-09-09, unas horas más tarde— son 61 y 15.378.**

> ⚠️ **La premisa de este problema cambió a medias — ver B-08 en
> [`BACKLOG.md`](BACKLOG.md), «camino propuesto, decisión del dueño».**
> `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`
> y `jsdom` **sí están** en las dependencias desde entonces, y
> `vitest.config.ts` monta jsdom para un patrón (`*.render.test.tsx`,
> `environmentMatchGlobs`) — ya no es cierto que «no hay forma de que existan».
> Lo que **no** cambió es el alcance: el relevamiento de B-08 mostró que de los
> candidatos reales, la mayoría es una pregunta pura que no necesita DOM (y ya
> está cubierta) o algo que jsdom no puede medir (el scroll, sin layout real).
> El primer caso genuino fue `MenuAcciones` (cierre por clic afuera, por
> `Escape`, foco devuelto), con `tests/menu-acciones.render.test.tsx`.
>
> **Remedido el 2026-09-03 (B-311), y la excepción angosta creció sola a
> cuatro:** además de `menu-acciones`, entonces había `historial-actividad`,
> `reportes-panel` y `estadisticas-pestanias`. Eran 21 casos de render sobre 2.637
> de la suite. El denominador, en cambio, creció de 39 a 48 componentes y de 7.045
> a 9.962 LOC.
>
> **Remedido otra vez el 2026-09-09 (B-806), y ahora son diecisiete.** El párrafo
> de arriba decía «cuatro» y ya estaba viejo: los `*.render.test.tsx` del árbol
> son `ayuda-de-seccion`, `buscador-de-pasadas`, `campo-asociado`,
> `campos-del-panel`, `comisiones`, `estadisticas-pestanias`, `filtros-del-panel`,
> `formulario-apilado`, `formulario-en-pestanias`, `historial-actividad`,
> `lista-actividades`, `menu-acciones`, `propuestas-panel`, `reportes-panel`,
> `si-no-carga`, `texto-alternativo` y `visor-de-galeria`. Son **155 casos de
> render** —`npx vitest list 'render.test' | wc -l`, que colecta sin correr— sobre
> los **3.968 que la suite corre en verde** en **178 archivos**, y el denominador
> pasó a **60 componentes y 14.678 LOC** de `.tsx`.
>
> Los dos números no salen del mismo comando y conviene que se sepa: `vitest list`
> colecta **3.995**, veintisiete más, porque incluye lo que la corrida saltea. El
> denominador que se usa acá es el de la corrida, que es el que las otras
> mediciones de este documento venían usando.
>
> **La política sigue sin ampliarse, y ése sigue siendo el punto.** Que hayan
> nacido trece más sin que nadie tocara el criterio es la señal de que el de B-08
> estaba bien puesto: se usan donde el cableado de DOM **es** la pregunta, y no se
> derramaron al resto. Lo que no cambió es la otra mitad — **el hueco se agranda
> más rápido de lo que se cubre**, que es exactamente lo que este problema viene
> diciendo desde cuatro mediciones.
>
> ⚠️ Y la razón por la que este número llegó viejo dos veces está en el propio
> documento: **nada lo ata**, y a propósito. Un test que lo fijara se pondría rojo
> con cada render test que agregue cualquiera (B-180). Se remide corriendo
> `ls tests/*.render.test.tsx` y `npx vitest list`.
>
> 🔁 **Recontado el mismo 2026-09-09, unas horas y seis commits después, al
> cerrar B-849** — y las cinco cifras se movieron, que es la mejor demostración
> posible de por qué esto no se ata con un test:
>
> | | B-806 (mañana) | B-849 (tarde, `410a924`) | Comando |
> |---|---:|---:|---|
> | Componentes `.tsx` | 60 | **61** | `node scripts/salud-del-codigo.mjs --json` |
> | LOC de esos `.tsx` | 14.678 | **15.378** | ídem |
> | Archivos de render test | 17 | **18** | `ls tests/*.render.test.tsx` |
> | Casos de render | 155 | **164** | `npx vitest list 'render.test' \| wc -l` |
> | Casos de la suite | 3.968 | **4.044** | `npm test` |
>
> El que entró es `tests/proponer.render.test.tsx`, el formulario público de
> `/proponer` — y es de manual para la política de B-08: sube una imagen, tiene
> honeypot y tiempo mínimo, o sea que **el cableado de DOM es la pregunta**.
> La proporción no mejoró: el denominador subió 700 LOC en el mismo rato.

Antes de B-08, estaba confirmado que no había forma de que existieran render
tests: no había `@testing-library/*`, ni `jsdom`, ni `happy-dom` en las
dependencias, y `vitest.config.ts` fijaba `environment: 'node'` sin excepción.
Ese razonamiento —el texto que sigue— se escribió con esa restricción vigente.

Lo que hay en su lugar, medido: **73 de los 118 archivos de test usan
`readFileSync`** para verificar leyendo el fuente con expresiones regulares (eran
32 de 59). Más de la mitad de la suite, y la proporción no se movió: 54 % antes,
62 % hoy. **Al 2026-09-09 son 116 de 179** —`grep -l readFileSync tests/*.ts
tests/*.tsx | wc -l`— o sea **65 %**: tres mediciones y la proporción solo sube.

No todos esos 73 son el problema —leer el fuente es el enfoque **correcto** para
verificar el grafo de imports del bundle, que un workflow parsee, o que un mapa de
documentación diga la verdad—, pero sí lo es cada vez que la pregunta era "¿este
componente hace lo que corresponde?". Ese enfoque ya falló de tres maneras
distintas en dos días, todas de la misma familia —un chequeo que lee el fuente y
cree haber encontrado lo que buscaba—:

1. el extractor de mapas no saltaba la anotación de tipo, así que un mapa anotado
   salía **vacío** y el error decía "el panel no sabe decir «previo»" sobre un
   mapa que lo dice;
2. cruzaba saltos de línea, así que una **mención** del nombre en un comentario
   enganchaba con el `= {` del mapa siguiente y se leía el mapa equivocado;
3. B-79 movió los mapas de archivo y el chequeo se quedó midiendo un archivo que
   ya no los tiene — verde para su `it`, y su `it.fails` vecino fallando **por el
   motivo equivocado**, que es el punto ciego de B-171.

Ninguna de las tres habría existido con un test que monta el componente. **Es
B-08**, y el motivo por el que estaba postergado —escribir tests contra el `.tsx`
de 858 líneas era escribirlos dos veces— dejó de aplicar hace cuarenta commits.

**El costo de seguir postergándolo tiene dos casos concretos del mismo día**, y
son las dos caras del mismo método:

1. **Lo que no vio.** B-210: la trampa de foco estaba copiada verbatim en dos
   diálogos y una copia tenía un arreglo que la otra no. Un test de componente que
   abra la capa y tabule lo encuentra en tres líneas; leyendo el fuente con regex,
   no lo vio nadie por semanas.
2. **Lo que frenó de más.** Arreglar B-210 —mover el cableado a un hook, que es
   una mejora sin cambio de comportamiento— **puso cuatro `it` en rojo**, porque
   buscaban `e.key==='Escape'` y `alCancelar=useRef(onCancelar)` *dentro de un
   `.tsx` puntual*. Es la cuarta vez que un chequeo así mide un archivo que ya no
   tiene lo que busca.

El segundo es el que conviene mirar, porque es el más caro y el menos visible: un
test que se rompe cuando el código mejora **cobra un impuesto a cada refactor**, y
ese impuesto se paga en refactors que no se hacen. Los cuatro se reescribieron
como propiedad («ninguna capa tiene cableado propio») en vez de repuntarlos al
archivo nuevo, que habría sido el mismo chequeo frágil con otra ruta.

### Problema 2 · La automatización que se escribe y no se adopta — ✅ cerrado (B-211)

Cerró el mismo día que se midió, y la forma en que estaba mal es lo que vale
guardar.

`const ts = (iso) => ...` —el doble de `Timestamp`, o sea el corazón de la trampa
1 del §13— estaba definido **13 veces en 4 formas distintas**, y dos de esas
formas **mentían**: `seconds: 0` para cualquier fecha. Estaba duplicado incluso
**entre los dos fixtures**, con una forma distinta cada uno.

**Lo que hacía que fuera un problema y no una molestia:** era exactamente la
clase que hizo nacer `tests/fixtures/ciclo.ts` y `invariantes-de-ciclo.test.ts`
—«un fixture que no ejercita el caso central del dominio», que había aparecido
cuatro veces— y que el skill `automatizar` lleva adentro como calibración. La
clase volvió con otra cara: no era que el fixture no ejercitara el caso, era que
había trece fixtures y no se parecían entre sí.

**O sea: la automatización se había escrito y no se había adoptado.** Es un modo
de falla distinto del que se atajó, y **no tenía red** — cosa que se ve mejor
ahora que está cerrado: unificar sin dejar guarda habría dejado el mismo hueco,
porque escribir el catorceavo `ts()` cuesta cinco segundos, menos que buscar
dónde vive el bueno.

La red es la clase de B-211 en `clases-de-bug.test.ts`, y busca la **forma**
(`toDate` y `toMillis` juntos) en vez del nombre: así también caza al que se
llame `stamp` o `t`. La adopción de `tests/fixtures/` pasó de **7 archivos sobre
59** a **16 sobre 60**.

Lo que **sigue abierto** de este frente es la otra mitad, y es B-215: siete
archivos definen su propio builder de actividad con cuatro firmas distintas
mientras `actividadCentinela` existe y lo usa uno solo. La misma historia, sin el
agravante de que alguna copia mienta.

### Problema 3 · `functions/index.js`, 516 LOC, el último punto de concentración — ✅ cerrado (verificado el 2026-09-09)

> ✅ **Cerrado, y el que lo cerró fue B-77 partiendo el archivo.** Al remedir para
> B-849: `wc -l functions/index.js` da **48**. El archivo quedó en lo que su
> propio docblock dice —init del Admin SDK y re-exports— y las seis
> responsabilidades que tenía se repartieron en piezas puras (`calendario.js`,
> `sincronizacion.js`, `rebuild.js`, `historial.js`), de infraestructura
> (`despliegue.js`, `etiquetas.js`, `github.js`, `marca-de-rebuild.js`,
> `calendario-api.js`) y de trigger (`functions/calendario-trigger.js` y los
> demás `*-trigger.js`). `functions/` pasó de 15 archivos a **32** y de 3.494 LOC
> a **6.047**, o sea que no encogió: se ordenó.
>
> **Y el punto de concentración se movió, no desapareció.** El archivo más grande
> de `functions/` es hoy `functions/calendario.js` con **787 LOC** (§1.2), que es
> el diff de sesiones — puro, sin red, con test, y la pieza que
> [`05-patrones.md`](05-patrones.md) usa de ejemplo de por qué se aísla. Un
> archivo grande en ese lugar no es el problema que este ítem nombraba.

El diagnóstico de la medición anterior, para que se lea contra su original: era
el archivo de código más grande que no es copy, B-77 ya le había sacado todo lo
que se podía volver puro, y lo que quedaba era I/O, que vive legítimamente en el
archivo del trigger. La pregunta de si los tres triggers deberían ser tres
archivos tenía la misma respuesta honesta: hoy no duele, y el `package.json`
propio de `functions/` hace que partirlo más agregue paths sin resolver nada. Se
anotó, y terminó haciéndose.

### Problema 4 · Dependencias sin camino de parche en la mayor instalada — ✅ cerrado (verificado el 2026-09-09)

> ✅ **Cerrado: el salto de mayor se hizo.** Astro está en **7.3.1** (era 5.18.2,
> dos mayores atrás) y con él se fueron los dos avisos que no tenían parche:
> `sharp` y `esbuild` ya no aparecen en `npm audit --omit=dev`. Lo que hay hoy en
> producción son **2 altas nuevas** —`js-yaml` y `svgo`— y las dos se cierran con
> `npm audit fix`, sin breaking. O sea que el problema que este ítem nombraba
> —«no hay camino de parche»— dejó de existir: hay camino y es un comando.
>
> El detalle, con la tabla y la lectura contra este proyecto, está en el §6.2.
> **La lección del ítem sí se conserva** y no cerró con él: la ventana barata
> para subir de mayor era antes de B-01, se dejó pasar, y el salto terminó
> haciéndose con el sitio público publicado. Lo que lo hizo posible con confianza
> fue la red que el propio ítem señalaba —`scripts/build-contra-emulador.mjs`,
> que afirma sobre el HTML construido de verdad—.

El planteo original, del 2026-09-03:


`npm audit --omit=dev`: 2 altas en producción, ocho avisos de Astro (5.18.2) más
`sharp`. **Ninguno explotable hoy** —verificado feature por feature: no se usa
`define:vars`, `transition:*`, `server:defer`, spread props, slots con nombre ni
`set:html`, y `output: 'static'`—, pero **no hay parche en la 5.x**: todas las
versiones corregidas son ≥6. Es B-214, y lo que importa es el momento: la
recomendación era subir **antes** de B-01, «cuando el blast radius son tres
páginas», y **ese momento pasó** — el sitio público está publicado y son ocho
páginas más los cuatro endpoints. El ítem no cambia de prioridad por eso (sigue
sin nada explotable), pero la ventana barata se cerró. Lo que sí hay ahora y no
había entonces es la red para subir de mayor con confianza:
`scripts/build-contra-emulador.mjs` afirma sobre el HTML construido de verdad.

---

## 3. Lo que está bien

Un diagnóstico que solo encuentra problemas no se puede calibrar.

1. **Cero ciclos de import estáticos** en 254 archivos, después de que el código
   creciera otro 55 %. Y desde B-311 es el único número de acá que **no puede
   volver a envejecer**: `tests/salud-del-codigo.test.ts` corre el mismo DFS en
   cada corrida. El 2026-09-09 apareció **un ciclo diferido** —inocuo por
   construcción, declarado en el §1.5 con qué lo volvería un problema—, y que el
   test no se pusiera rojo por él es lo correcto y no un agujero: es la
   diferencia entre un ciclo de inicialización y una arista que se resuelve
   cuando alguien hace clic.

2. **Los cuellos de botella siguen siendo hojas**, tres mediciones seguidas: cinco
   de los diez módulos más importados tienen fan-out **0**, y son los mismos
   cinco de la medición anterior con más consumidores cada uno. El sitio público
   nació con esa forma sin que nadie lo pidiera, y la capa que B-841 metió en el
   medio (`campos-del-panel.tsx`) entró a la tabla sin romperla.

3. **La forma resistió un crecimiento del 101 %, y después otro del 55 %.** Es el
   hallazgo principal de las dos últimas mediciones y es fácil de pasar por alto
   porque no es un número que sube: la concentración cayó del 40,6 % al 30,9 % y
   de ahí al **26,6 %**, y los ciclos estáticos siguen en cero mientras el
   denominador pasaba de 20.611 a 41.388 y a **63.983 LOC**, con cuatro y cinco
   frentes escribiendo en paralelo. **Eso último es lo que hace que valga la pena
   decirlo:** la forma aguantó no un crecimiento ordenado sino uno concurrente,
   que es el régimen en el que se rompe.

4. **La duplicación más peligrosa sigue prevenida por construcción.**
   `functions/calendario.js` se comparte por el alias `@calendario` (D-20) en vez
   de copiarse, y el alias apunta a **un archivo** y no a `functions/*`
   justamente para no invitar a arrastrar `firebase-admin` al bundle.

5. **El corte del bundle sigue en pie**, y su test mejoró: `bundle-panel.test.ts`
   ahora recorre el **grafo de imports** desde la entrada de la island en vez de
   una lista de nombres, con un control positivo (siguiendo los `import()`, el SDK
   sí aparece). Sin ese control, el verde no probaría nada.

6. **Los chequeos que se autoverifican funcionaron, y se los vio funcionar.** Al
   cerrar la trampa 7 en esta misma corrida, `mapa-de-trampas.test.ts` se puso
   **rojo solo** para avisar que `docs/15-mapa-de-trampas.md` seguía declarándola
   sin red. Un documento que rompe el CI cuando deja de ser cierto es la única
   clase de documento que no envejece.

7. **El proceso aprende de sus accidentes, y quedó escrito.**
   `tests/sin-marcadores-de-conflicto.test.ts` nació de marcadores commiteados que
   sobrevivieron dos commits. `tests/invariantes-de-ciclo.test.ts` nació de la
   misma clase apareciendo cuatro veces. `tests/sin-datos-personales.test.ts`
   nació de B-209. El skill `automatizar` lleva los casos adentro como
   calibración.

8. **El barrido de salidas públicas le sacó trabajo a un auditor**, que es la
   forma correcta de que crezca la red: `barrido-de-salidas-publicas.test.ts`
   (B-196) cubrió lo que la ficha del `auditor-privacidad` describía como "tu
   hueco", y esa celda pasó a decir "no lo reportes".

9. **Cero `TODO`/`FIXME`/`HACK`/`XXX`** en todo el código, reverificado el
   2026-09-09 sobre los 254 archivos de producción. Lo que está pendiente está en
   el backlog con prioridad, no marcado en un margen. (El barrido mecánico da
   tres coincidencias y las tres son la palabra española «todo» en mayúsculas
   dentro de una frase: hay que mirarlas, no contarlas.)

---

## 4. Qué no hay que tocar

Estas cosas parecen problemas si se las mira solo con métricas.

| Cosa | Por qué se deja | Referencia |
|---|---|---|
| **El panel como monolito en `/admin`** | Decisión cerrada: un repo, un Hosting target, un deploy. El bundle pesado ya está aislado (D-51). | `CLAUDE.md` §2.3 |
| **Firestore como única fuente de verdad** | Decisión cerrada. Nada de sync bidireccional. | `CLAUDE.md` §2.1 |
| **`ayuda.ts` y `novedades.ts` como los archivos más grandes** | Son **texto de usuario**, no lógica. Un archivo de copy grande no es deuda; partirlo agregaría paths para que la copy viva en cinco lugares. **Esto contradice la propuesta de B-78** de mudarlos a una carpeta de contenido aparte, y la contradicción se resolvió el 2026-09-03 a favor de esta fila: el propio ítem dice que es cosmético y que «no cambia comportamiento ni destraba nada», y a cambio movería dos archivos que la doc, los tests y dos reglas de proceso de `05-patrones.md` nombran por su ruta. **Y no bajaría el número que el ítem cita:** son copy y casi no llevan comentarios, así que sacarlos de `src/lib/` *sube* la proporción de prosa (§1.6 lo mide en las dos direcciones). Lo que sí valía de B-78 —leer la prosa y ver cuánta envejeció— se hizo, y está en el §1.6. | §1.2, §1.6, B-78 |
| **`CAMPOS_VALIDABLES` como constante a mano** | Derivarla en runtime metía zod (68 kB) en el chunk inicial. La garantía vive en un test que la deriva del schema. | D-60, D-98 |
| **La copia de `CAMPOS_TAXONOMIA` en `functions/index.js`** | `functions/` se despliega con su propio `package.json` y no puede importar hacia arriba. Si molesta, la respuesta es un test que compare las dos listas, no un import imposible. | D-20 |
| **`ETIQUETA_ENTREGA` duplicado entre panel y evento** | El panel capitaliza («Al inscribirse»), el evento va en minúscula a mitad de frase. Unificarlos haría que un cambio de copy del panel cambie lo que se publica. Lo que **sí** se unificó es `ETIQUETA_TIPO_MATERIAL`, que son sustantivos. | §5.1, B-134 |
| **`TaxonomiaSelect`, `TagsInput` y `ChipsInput` como tres componentes** | Tres widgets distintos. Se comparte la lógica pura, no el markup — y reusar el de taxonomía para «arrobar» habría metido handles de Instagram en `/opciones/tags`. **El barrido de duplicación de esta medición los marca: son un falso positivo conocido.** | D-116, B-215 |
| **~~`toPublic.ts` con fan-in de producción 0~~ — ya no aplica** | Era cierto hasta `1.4.0`: la medición lo marcaba y la respuesta era «es la pieza del sitio público, que todavía no existe». **B-106 lo estrenó**: hoy lo importan `src/lib/eventsJson.ts` y `src/pages/events.json.ts` en producción. Se deja la fila tachada y no borrada porque el falso positivo va a volver con cada proyección nueva que nazca antes que su consumidor — le pasó a `eventsJson.ts` en el mismo commit (B-218). | B-01, B-106, B-218 |
| **La tabla de privacidad del posteo, que vive en el docblock de `textoRedes.ts` y no en `07-seguridad.md`** | Es la autoritativa y se apunta a ella. Dos copias de una tabla de privacidad es el problema que D-20 evita en otro lado, y la copia que envejece siempre es la del documento. | §5.1 |
| **`src/lib/` plano** | Cero ciclos y los módulos más importados son hojas. La excepción es `src/lib/formulario/`, que existe porque los módulos que salieron del `.tsx` son un grupo con sentido. | §1.4 |
| **Algolia / Typesense, microservicios, librería de formularios, state manager** | Evaluados y descartados. Son cuatro cuentas cargando actividades literarias (dos hasta el 2026-09-08) — el argumento no depende del número exacto sino del orden de magnitud, y sigue siendo el mismo. | §2.5, D-01 |

---

## 5. Resumen en una línea

**La forma aguantó que el código se duplicara, y después que creciera otro 55 %,
y el problema que quedó no es de forma.** La medición del 2026-08-27 encontró una fuga de privacidad abierta en
producción (B-208) que ninguna métrica de este documento podía ver y que un test
en verde estaba certificando — la lección es que la salud de forma y la corrección
son ejes independientes, y este archivo solo mide el primero.

**Y la remedición del 2026-09-03 (B-311) agregó una segunda lección, sobre el
documento y no sobre el código:** el eje que este archivo mide no se estaba
midiendo. Entre las dos pasadas el §1.1 declaró 111 archivos mientras el árbol
tenía 180, y no fue por descuido: el documento prohíbe estimar y contar a mano
son un par de horas. **Un diagnóstico que solo se puede producir a mano es un
diagnóstico que se produce una vez.** Por eso ahora hay
`scripts/salud-del-codigo.mjs`, y por eso lo único que se ató con un test es lo
discreto — atar las cifras habría puesto el gate en rojo por trabajo ajeno, que es
el modo de falla de B-180.

Del eje de forma, lo que queda es **el método, no la estructura**: al 2026-09-09,
**61 componentes y 15.378 LOC** de `.tsx` con **dieciocho** archivos de render
test encima (B-08; la cifra escrita en esta línea el 2026-09-03 era «48 y 9.962
con cuatro», se remidió cerrando **B-806** —«60 y 14.678 con diecisiete»— y se
volvió a recontar el mismo día cerrando **B-849**). El denominador creció más
rápido que la cobertura, cuatro mediciones seguidas. Y hay dos pruebas de lo que
eso cuesta — **no vio** un bug que estaba a la vista (B-210) y **frenó** el
refactor que lo arregló, poniendo cuatro `it` en rojo por mejorar el código.

Los tres P1 que esta medición abrió se cerraron el mismo día: B-210 (el cableado
de capa modal, ahora compartido), B-211 (los trece `ts()`, ahora uno con guarda) y
B-212 (la proyección de `/opciones/*`, escrita antes de su consumidor). Queda
chico y nombrado. Al 2026-09-02 se cerraron tres de esos seis: el saneador campo
por campo (**B-137** — hoy va en un punto de paso único sobre la salida armada,
D-197), los `.env` sin gate (**B-213** — `tests/env-versionados.test.ts`) y la
mitad de la duplicación menor (**B-215** — `MESES` unificado en
`src/lib/meses.ts`; siguen abiertos el `useEffect` de carga y la adopción de
`tests/fixtures/`).

De los tres que quedaban abiertos, **Astro sin parche en la 5.x (B-214) cerró**:
el 2026-09-09 el proyecto está en Astro **7.3.1** y las dos altas que quedan en
producción se cierran con `npm audit fix` (§6.2). Siguen abiertos los dos
vocabularios para «modalidad» (B-175) y la prosa que pertenece al CHANGELOG
(B-78).

**Y la remedición del 2026-09-09 (B-849) agrega la tercera lección, que es sobre
qué se puede atar y qué no.** El repo estrenó su primer ciclo de imports y el
test siguió en verde **con razón**: el ciclo lo cierra un `import()` diferido, que
no puede romper una inicialización. Eso es exactamente lo que el chequeo tenía que
hacer —afirmar la propiedad, no el dibujo del grafo—, pero significa que el
script reporta algo que ningún rojo va a contar. La respuesta no fue relajar el
test ni romper el ciclo a la fuerza: fue **declararlo con su motivo** (§1.5),
que es lo mismo que este documento hace con `ayuda.ts` o con la copia de
`CAMPOS_TAXONOMIA` — un hallazgo explicado deja de ser un hallazgo cada vez que
alguien vuelve a correr el script.

Nada de eso bloquea el sitio público. B-208 sí lo habría hecho, y ese es el
argumento para correr los auditores antes de construirlo y no después.

---

## 6. Chequeo de salud

**Esto no es la medición del documento**, que vive en el §1: es el estado
verificado de las cosas que se pueden romper **sin que ninguna métrica de forma
se mueva** —la suite, el type checker, las dependencias, la basura acumulada en
la raíz—. Se corre junto con la remedición y queda fechado, como todo acá. Hay
tres pasadas: la del **2026-09-17** (B-1010), la del **2026-09-09** (B-849) y la
del **2026-09-03** (B-311), que se conserva completa al final.

### 6.1 La suite y el type checker

**Acá vive el conteo de casos de la suite, y es el único lugar del documento que
lo escribe** — todo lo demás apunta a esta sección. La regla nace de B-1071: el
2026-09-09 hubo dos copias vivas con dos cifras distintas y ninguna forma de
decidir cuál valía. `tests/salud-del-codigo.test.ts` la hace cumplir.

**Pasada del 2026-09-17 (B-1010), sobre `f80f935`:**

| | Comando | Resultado |
|---|---|---|
| Archivos de test | `npx vitest list --filesOnly \| wc -l` | **217** |
| Casos colectados | `npx vitest list \| wc -l` | **5.394 casos en 217 archivos** |
| Type checker | `npx tsc --noEmit` | ✅ **0 errores** |
| Casos que pasan / se saltean | `npm test`, con los emuladores arriba | ⏳ **a confirmar en la corrida de cierre** |

**Los dos primeros se colectan sin correr nada, y eso es a propósito en esta
pasada:** se remidió con cinco frentes escribiendo en paralelo y la suite se
corre **una sola vez** sobre el árbol integrado, así que un `npm test` acá
habría medido un árbol que ya no existe al integrar — que es literalmente la
falla que este ítem viene a arreglar. `vitest list` colecta los archivos y los
casos sin ejecutar ninguno.

**Y colectar no es lo mismo que correr**, con la diferencia escrita desde B-806:
`vitest list` cuenta también lo que la corrida saltea (el 2026-09-09 eran 3.995
colectados contra 3.968 verdes). O sea que **5.394 es el total** y el reparto
entre verdes y salteados es lo que queda pendiente.

> **La pasada anterior — 2026-09-09 (B-849), sobre `410a924`: verde los dos.**
>
> | | Comando | Resultado |
> |---|---|---|
> | Type checker | `npx tsc --noEmit` | ✅ **0 errores** sobre `410a924` |
> | Suite, con emuladores | `npm test` | ✅ **4.044 casos en 179 archivos, todos pasando y ninguno salteado** |
> | Suite, sin emuladores | `npm test` con los `*_EMULATOR_HOST` a un puerto muerto | ✅ **3.834 pasan, 210 se saltean**, ninguno falla |

**Nada estaba roto en `main` el 2026-09-09.** Dos aclaraciones sobre cómo se
midió entonces, porque las dos cambian qué significa el verde:

- **El `tsc` se corrió sobre el árbol committeado, no sobre el directorio.** En
  el working tree daba 7 errores, todos en un archivo que **otro frente estaba
  editando en ese momento** (`tests/contacto-del-sitio.test.ts`, sin commitear).
  Para medir el repo y no el trabajo en curso de otro, se exportó `HEAD` a un
  directorio aparte (`git archive HEAD | tar -x -C …`, con `node_modules`
  enlazado y un `npx astro sync` antes del `tsc`, que es lo que B-173 dejó
  escrito). Ahí sale **limpio**. Los 7 errores se le reportaron a ese frente.
- **La suite se corrió con `dist/` construido y los emuladores arriba**, que es
  la única combinación en la que **no se saltea nada**. Es la diferencia con la
  pasada anterior, donde 5 casos se salteaban igual — el §1.1 de entonces se los
  atribuye a la falta de un `dist/`.

> **Esta tabla es una foto del 2026-09-09 y ya no cuenta lo de hoy** (B-2216). El
> 2026-10-19, sin emuladores, se saltean 29 archivos enteros —todos los
> `*.integracion.test.ts`— más los tres parciales de abajo. En vez de mantener la
> lista a mano, se saca así: `npx vitest run 2>&1 | grep -E "skipped|↓"`, y con
> `EXIGIR_EMULADOR=1` dentro de `firebase emulators:exec` (lo que hace el hook) no
> se saltea ninguno. Se deja la tabla por el razonamiento de los parciales.

El desglose de los 210 que se saltean sin emuladores —**15 archivos**, doce
enteros y tres parciales—, en la foto del 2026-09-09:

| Archivo | Se saltean |
|---|---|
| `tests/propuestas.integracion.test.ts` | 51 de 51 |
| `tests/actividades.integracion.test.ts` | 25 de 25 |
| `tests/escritura-anonima.integracion.test.ts` | 25 de 25 |
| `tests/opciones.integracion.test.ts` | 24 de 24 |
| `tests/storage-reglas.integracion.test.ts` | 18 de 18 |
| `tests/sitio-publico.integracion.test.ts` | 14 de 14 |
| `tests/reportes.integracion.test.ts` | 14 de 14 |
| `tests/reportes-resuelto.integracion.test.ts` | 10 de 10 |
| `tests/reportes-reintento.integracion.test.ts` | 7 de 7 |
| `tests/sistema.integracion.test.ts` | 6 de 6 |
| `tests/retencion.integracion.test.ts` | 5 de 5 |
| `tests/miniaturas-storage.integracion.test.ts` | 3 de 3 |
| `tests/events-json-endpoint.integracion.test.ts` | 4 de 6 |
| `tests/emulador-aislado.test.ts` | 2 de 14 |
| `tests/limpieza-versiones.test.ts` | 2 de 12 |

Los tres parciales son correctos y no un olvido: en `events-json-endpoint` las
dos ramas de credenciales no necesitan emulador, en `emulador-aislado` doce de
los catorce chequeos son sobre la configuración y no sobre el emulador, y en
`limpieza-versiones` los diez restantes son sobre lógica pura. Con
`EXIGIR_EMULADOR=1` —como los corre el CI— ninguno de los 210 se saltea en
silencio.

> ✅ **El número viejo que este §6.1 dejaba afuera ya no está (B-858).**
> `docs/README.md` llevaba «**107** de esos tests … repartidos en **9** archivos»
> —contra los **210 en 15** de esta tabla— y no en un párrafo cualquiera: en una
> **copia duplicada** del paso «Correr los tests», al lado de la copia que explica
> que ese número no se escribe justamente porque en un merge el paso llegó a estar
> tres veces con tres cifras distintas. La copia se fue; la que quedó no escribe
> ningún número y manda acá para el desglose. **La guarda de B-662 no lo veía** por
> la negrita de markdown y por el «de esos» del medio: se ensanchó en el mismo
> cambio.

### 6.2 Dependencias (2026-09-09): 2 altas en producción, las dos con parche

`npm audit --omit=dev`, sin actualizar nada. **La novedad es que el Problema 4 de
este documento cerró:** Astro pasó de 5.18.2 a **7.3.1**, o sea que el salto de
dos mayores que bloqueaba todo se hizo, y con él desaparecieron los avisos de
`sharp` y `esbuild` que no tenían camino de parche.

| Paquete | Severidad | Qué es | Camino de parche |
|---|---|---|---|
| `js-yaml` 4.0.0–4.3.1 | **alta** | `maxTotalMergeKeys` no limita el uso de CPU con merges vacíos | `npm audit fix`, sin breaking |
| `svgo` 4.0.0–4.0.2 | **alta** | `removeScripts` deja pasar links ejecutables y HTML en `foreignObject` | `npm audit fix`, sin breaking |

Las dos, leídas contra este proyecto: **las trae Astro** (`npm ls js-yaml svgo
--omit=dev`) y las dos corren **en el build**, sobre contenido propio —la config
y los SVG del repo—, no sobre nada que mande un visitante. El sitio que se
publica es estático. Así que ninguna es explotable hoy **y** las dos se cierran
con un comando, que es la diferencia con la foto anterior.

**No se corrió el `npm audit fix` acá, y es la misma razón de la vez pasada:**
toca `package-lock.json`, que es de todos los frentes, y en medio de una tanda un
lock reescrito es un conflicto garantizado. Queda para cuando la tanda cierre.

> **Hecho el 2026-09-17, cuando la tanda cerró.** `js-yaml` quedó en **4.3.2** y
> `svgo` en **4.1.0**, y `npm audit --omit=dev` da **0 vulnerabilidades**. Se
> corrió antes de abrir los worktrees de la tanda siguiente, a propósito, por el
> mismo motivo que lo frenó acá: el lock es de todos y `node_modules` es un
> symlink al del árbol principal.
>
> **Y la frase de arriba es el ítem, no el rastro.** «Queda para cuando la tanda
> cierre» escrito en un documento no lo ve nadie: el 2026-09-03 la misma frase
> dejó pendiente el `npm audit fix` de `uuid` —anotado en `.estado/salud.md`, un
> directorio que está en el `.gitignore`— y **nunca se hizo**; se cerró de
> casualidad, catorce días después, cuando el salto a `astro@7.3.1` se llevó
> puesta esa rama de dependencias. Un pendiente que no es un `B-` no existe.

Contando también `devDependencies` son **23** (21 moderadas, 2 altas). Esa cuenta
es la que hay que ignorar para decidir: una vulnerabilidad en una herramienta de
build no está expuesta a nadie.

Lo demás atrasado, para que quede el número (`npm outdated`): `astro` 7.3.1 →
7.3.2, `firebase` 11.10.0 → 12.19.0, `firebase-admin` 13.10.0 → 14.3.0,
`typescript` 5.9.3 → 7.0.2, `vitest` 3.2.7 → 5.0.0, `zod` 3.25.76 → 4.6.1,
`google-auth-library` 10.9.1 → 11.0.2, `react` y `react-dom` 19.2.8 → 19.3.0.
Ninguno urgente, y ninguno bloquea a otro — que era lo que pasaba antes.

> **Actualizado el 2026-10-20 (B-2208):** `firebase` 12.19, `firebase-admin` 14,
> `vitest` 5, `zod` 4, `google-auth-library` 11, `@astrojs/react` 7 y los parches
> de `astro` y `react` ya están subidos. **El 2026-12-03** subió `firebase` a 13.4
> —las 4 altas de `@grpc/grpc-js` siguen, porque `@firebase/firestore` todavía fija
> la 1.9— y `typescript` a 6.0.3. La 7 queda vigilada: no trae la API de JavaScript
> que usan `@astrojs/check` y dos tests.

### 6.3 Lo que la pasada anterior dejó cerrado, reverificado

- **Los worktrees:** `git worktree list` devuelve **uno** (el principal) y
  `git branch --list 'worktree-agent-*'` devuelve **16**. Igual que el 2026-09-08:
  las ramas siguen ahí, son refs baratas, y borrarlas sigue sin urgir.
- **La basura de la raíz** no volvió, con **una excepción que además corrige lo
  que el chequeo anterior dio por hecho**: `firestore-debug.log` sigue ignorado y
  `.tmp-msg.txt` sigue dado de baja, pero **la línea `.mdd/` nunca se sacó del
  `.gitignore` y el directorio está de vuelta**. El commit `861f0fd` dice «se
  saca la línea y se borra el directorio» y su diff hace otra cosa: **la mueve**
  de la sección de worktrees a la de estado compartido (`git show 861f0fd --
  .gitignore` lo muestra en dos líneas, un `-` y un `+`). Y el directorio existe
  otra vez, con el mismo `state.json` en `phase: "IDLE"` — lo recreó el hook
  ajeno tres minutos **antes** de ese commit, que es exactamente lo que el propio
  mensaje decía que iba a pasar si la línea quedaba. Este repo sigue sin usar
  MDD: el proceso es el del [`CLAUDE.md`](../CLAUDE.md). No se tocó acá —el
  `.gitignore` es de todos los frentes— y quedó reportado al cerrar B-849.

### 6.4 El chequeo del 2026-09-03, completo

**No era una remedición del documento:** los §1 a §5 seguían esperando la pasada
propia, que terminó siendo la de B-849. Esta sección era el mismo chequeo de
arriba, medido el **2026-09-03** después de frenar la tanda de seis frentes del
2026-09-02, y con los otros dos frentes escribiendo en paralelo — así que los
números de la suite incluyen su trabajo en curso.

#### La suite y el type checker: verde los dos

| | Resultado |
|---|---|
| `npx tsc --noEmit` | ✅ **0 errores** |
| `npm test` (con emuladores arriba) | ✅ **2.637 tests en 118 archivos, todos pasando** |
| `npm test` (sin emuladores) | ✅ **2.530 pasan, 107 se saltean**, ninguno falla |

**Nada estaba roto en `main`**, ni por los frentes en paralelo ni de antes. No
hubo que arreglar nada acá.

El desglose de los 107 que se saltean sin emuladores, medido apuntando las
variables `*_EMULATOR_HOST` a un puerto muerto —**sin bajar los emuladores que
estaba usando otro frente**, que es la única forma de medirlo durante una tanda—:
**9 archivos**, siete enteros y dos parciales.

| Archivo | Se saltean |
|---|---|
| `tests/actividades.integracion.test.ts` | 23 de 23 |
| `tests/opciones.integracion.test.ts` | 21 de 21 |
| `tests/sitio-publico.integracion.test.ts` | 14 de 14 |
| `tests/reportes.integracion.test.ts` | 14 de 14 |
| `tests/storage-reglas.integracion.test.ts` | 12 de 12 |
| `tests/reportes-resuelto.integracion.test.ts` | 10 de 10 |
| `tests/reportes-reintento.integracion.test.ts` | 7 de 7 |
| `tests/events-json-endpoint.integracion.test.ts` | 4 de 6 |
| `tests/emulador-aislado.test.ts` | 2 de 13 |

Los dos parciales son correctos y no un olvido: en `events-json-endpoint` las
dos ramas de credenciales no necesitan emulador, y en `emulador-aislado` once de
los trece chequeos son sobre la configuración, no sobre el emulador. Con
`EXIGIR_EMULADOR=1` —como los corre el CI— ninguno de los 107 se saltea en
silencio.

#### Dependencias: 5 vulnerabilidades en producción, ninguna accionable sin romper

`npm audit --omit=dev`, sin actualizar nada. **Reportado, no tocado**: las tres
que importan piden un salto mayor de Astro y eso no es un cambio de higiene.

| Paquete | Severidad | Qué es | Camino de parche |
|---|---|---|---|
| `sharp` <0.35.0 | **alta** | vulnerabilidades heredadas de libvips (CVE-2026-33327/33328/35590/35591) | solo con `astro@7.3.1` — **breaking** |
| `esbuild` 0.27.3–0.28.0 | baja | lectura de archivo arbitraria con el dev server **en Windows** | solo con `astro@7.3.1` — **breaking** |
| `uuid` <11.1.1 (vía `gaxios`) | moderada | falta chequeo de límites de buffer en v3/v5/v6 cuando se pasa `buf` | `npm audit fix`, sin breaking |

Las tres, leídas contra este proyecto:

- **`esbuild` no aplica.** El aviso es del dev server en Windows; acá el dev
  server corre local en macOS y el build de CI es Linux. No hay superficie.
- **`sharp` es la única que vale mirar**, y es la que menos urge: `sharp` solo
  corre en la Function de imágenes (`functions/imagenes.js`) sobre archivos que
  ya subió un admin autenticado. No procesa nada que llegue de un anónimo.

  > **Dejó de ser cierto con B-896, y se corrigió con B-2189 (2026-10-19).**
  > `subirFlyerDePropuesta` decodifica el flyer de cualquiera que pase App Check, y
  > `optimizarImagen` lo que sube un publicador. `functions/` está en `sharp`
  > 0.35.5 (sin las CVE de libvips/libheif de la 0.34) y todo `sharp()` sobre bytes
  > de afuera lleva `OPCIONES_DE_SHARP`, con un tope de 64 MP: el flyer más grande
  > se rechaza al leer la cabecera, antes de decodificar.
- **`uuid` se arregla sin romper nada** y es la única de las tres que se puede
  cerrar con un `npm audit fix`. No se hizo acá a propósito: toca
  `package-lock.json`, que es de todos los frentes, y en medio de una tanda un
  lock reescrito es un conflicto garantizado. **Queda para cuando la tanda
  cierre.**

Contando también `devDependencies` son **18** (1 baja, 15 moderadas, 2 altas).
Esa cuenta es la que hay que ignorar para decidir: una vulnerabilidad en una
herramienta de build no está expuesta a nadie.

**Esto confirma el Problema 4 de este documento** («dependencias sin camino de
parche en la mayor instalada») con un caso nuevo: Astro está en 5.18.2 y la
última es 7.3.1, dos mayores atrás, y ese atraso es lo que bloquea a `sharp` y a
`esbuild`. No es que falte correr un comando: falta decidir el salto.

Lo demás atrasado, para que quede el número: `@astrojs/react` 4.4.2 → 6.0.5,
`firebase` 11.10.0 → 12.18.0, `firebase-admin` 13.10.0 → 14.3.0, `typescript`
5.9.3 → 7.0.2, `vitest` 3.2.7 → 5.0.0, `zod` 3.25.76 → 4.5.4. Todos saltos
mayores; ninguno urgente.

#### La basura de la raíz, sacada

Tres cosas que estaban en la raíz sin que nadie las hubiera decidido, resueltas
el mismo día. El detalle de cada una está en el commit `861f0fd`; en una línea:

- **`firestore-debug.log`, 12 MB** — sin trackear y ya ignorado. Borrado del
  disco, sin tocar el historial. Vuelve a aparecer en cada corrida del emulador,
  y está bien que vuelva.
- **`.tmp-msg.txt`** — **estaba trackeado**: el borrador del mensaje de commit
  se coló al índice en f163e2b. Dado de baja con `git rm` (un commit más, el
  historial intacto) y agregado al `.gitignore` para que no vuelva.
- **La línea `.mdd/` del `.gitignore`** — la puso un hook ajeno. Este repo **no
  usa MDD**: el proceso es el del `CLAUDE.md`. Línea sacada y directorio borrado.
  ⚠️ **Esto último no fue cierto y se descubrió el 2026-09-09: la línea se movió
  de sección en vez de borrarse, y el directorio volvió antes del commit.** Ver
  el §6.3.

#### Y los 33 worktrees

El hallazgo más grande del día no es de código: eran **33 worktrees** en
`.claude/worktrees/` de los que nadie sabía qué contenían, con un frente que
había quedado con 14 archivos sin commitear.

**Cerrado el 2026-09-08: quedan cero.** Tuvo su propio archivo
(`17-worktrees-pendientes.md`), que era temporal y decía «se borra cuando la tabla
quede vacía» — así que se borró, y el rastro quedó en el CHANGELOG. El inventario
sirvió para lo que existía: de los 33 no había **ninguno** con commits fuera de
`main`, y el único con trabajo de verdad se rescató en `71f34d0`, cuyo contenido
después entró a `main` por su propio frente.

Lo que queda son **16 ramas** `worktree-agent-*` sin working copy: son refs
baratas, todas con su tip ya en `main` salvo la del rescate. Borrarlas es una línea
y no urge.
