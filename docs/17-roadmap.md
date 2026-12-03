# Roadmap de Agenda LEH

**Documento vivo, al 2026-12-03.** Tres horizontes: **Ahora** (lo de este mes),
**Próximo** (enero a marzo de 2027) y **Después** (vale la pena, y espera una
condición escrita). Cada ítem dice por qué, cómo se sabe que funcionó, cuánto
cuesta y de qué depende. Lo que se construye se anota en el
[BACKLOG](BACKLOG.md); esto ordena, no es la lista de tareas.

**Cómo se mantiene.** Al cerrar un ítem se borra de acá (queda en el CHANGELOG) y
se sube el siguiente. Una vez por mes se revisa «Después» contra sus condiciones.
Si un horizonte no entra en una pantalla y media, sobra algo.

**Esfuerzo:** **S** = medio día a un día · **M** = dos a cinco días · **L** = una
semana o más. «Dueño» = lo hace el dueño, no el código.

> **El roadmap de septiembre está archivado tal cual** en
> [`historico/17-roadmap-2026-09.md`](historico/17-roadmap-2026-09.md): 39
> propuestas: 34 hechas, una descartada y cuatro que pasan acá. Las citas «roadmap 3.2», «roadmap 2.1», etc. del código,
> del CHANGELOG y del BACKLOG usan **su** numeración, y ahí siguen valiendo. Los
> ítems de acá se citan por letra: A1, P2, D3.

## Dónde estamos

Desde septiembre se hizo casi todo lo propuesto: la Guía «Espacios» con **seis**
secciones (las ferias, B-2230), el mapa «Leer cerca», «Datos que faltan», la
publicidad propia completa (B-2231, B-2239, B-2244), el gráfico de visitas
(B-2236), el menú del panel con «Para revisar» (B-2243), la accesibilidad WCAG 2.2
AA (B-2242) y las reglas de Firestore de vuelta bajo su tope de tamaño (B-2237).
**No queda ningún P0 ni P1 abierto.** Lo que sigue es menos construir y más usar
lo construido: que los organizadores carguen solos, que la publicidad se venda y
que el dato publicado esté limpio.

---

## Ahora — diciembre de 2026

### A1 · Mandarles el resumen a los cinco organizadores que más publican · S (dueño)

- **Por qué:** es la forma más barata de que quien más carga empiece a cargar
  directo, y el primer paso de algo que se pueda ofrecer. Estaba vencido: la
  decisión era esperar tres meses de datos, y se cumplieron.
- **Métrica:** de los cinco, cuántos contestan y cuántos mandan una propuesta por
  `/proponer` en los 30 días siguientes. Meta: dos.
- **Cómo:** `npm run organizadores:resumen:prod` arma los borradores (solo lee, no
  manda); el dueño los revisa y los manda a mano. Ver
  [`08-operacion.md`](08-operacion.md) § «El resumen para organizadores».
- **Depende de:** nada. Si uno de los cinco aparece partido en dos nombres,
  juntarlo antes (B-2178, P4).

### A2 · Limpiar el dato que el tablero ya marca · S (dueño)

- **Por qué:** son errores ya públicos: un encuentro de Tertulias Fanzineras que
  termina en el año 4050 (B-2221, un evento de dos mil años en el calendario), once
  pares que parecen duplicados (B-2167), un barrio sobrante (B-2166), dos destinos
  de inscripción rotos (B-2168) y los puntos del mapa de las ocho ferias (B-2230).
- **Métrica:** «Datos para revisar» sin avisos sobre publicadas, el filtro de
  posibles duplicados sin pares que sean el mismo, y las ocho ferias en el mapa.
- **Depende de:** nada; todo está en «Pendiente de acción manual» del BACKLOG con
  el paso exacto.

### A3 · Vender la primera campaña de publicidad · S (dueño)

- **Por qué:** la publicidad está completa (anunciantes, campañas, todos los
  lugares, contador sin cookies, reportes); falta que entre la primera venta, que
  es lo que dice si el sitio se puede sostener solo.
- **Métrica:** una campaña de tipo «venta» (no cortesía ni canje) activa antes del
  31 de enero, y su reporte mandado al anunciante.
- **Depende de:** nada. `/anunciar` ya muestra la audiencia del último mes.

### A4 · Endurecimiento que dejó el pen-test · M

- **Por qué:** lo último de las revisiones del 2026-12-03 (B-2245): CSP en modo
  report-only, el logo de una propuesta atado a su subida, `npm audit` en
  `functions/`.
- **Métrica:** una semana de CSP report-only sin reportes de lo propio, y después
  exigirla; cero altas en `npm audit` de `functions/`.
- **Depende de:** nada; está en curso.

---

## Próximo — enero a marzo de 2027

### P1 · El resumen mensual por organizador, si A1 funcionó · M–L

- **Por qué:** si los organizadores contestan, mandarlo todos los meses a mano no
  escala; si no contestan, no vale construirlo.
- **Métrica:** la misma de A1, sostenida tres meses.
- **Cómo:** hoy la analítica guarda solo el top 10 de páginas; un resumen honesto
  por organizador pide guardar las vistas de **cada** actividad por mes. Se manda
  revisado por el dueño, no solo.
- **Depende de:** A1 con al menos dos respuestas, y una decisión del dueño sobre
  mandar números a terceros todos los meses.

### P2 · Dibujar la serie del catálogo · S

- **Por qué:** con tres fotos mensuales (octubre, noviembre, diciembre) ya hay
  tendencia: publicadas por mes y % gratis (B-2164).
- **Métrica:** el gráfico en «El catálogo», con la fecha de cada foto.
- **Depende de:** que exista la foto de diciembre (la saca el panel al abrirse).

### P3 · Firebase 13 en el panel · S–M

- **Por qué:** se lleva las cuatro alertas altas de `@grpc/grpc-js` que quedan
  (B-2208). TypeScript 7 sigue trabado por `@astrojs/check`.
- **Métrica:** `npm audit` de la raíz sin altas; login y guardado confirmados.
- **Depende de:** que la 13 tenga parches publicados.
- **Estado (2026-12-03):** subido a la 13.4 (B-2208). Las cuatro altas **no** se
  fueron: `@firebase/firestore` sigue fijando `@grpc/grpc-js` en la 1.9, que en el
  navegador no se usa. Falta que el dueño confirme login y guardado. TypeScript
  quedó en la 6, vigilado hasta que `@astrojs/check` acepte la 7.

### P4 · Juntar los organizadores dudosos · S (dueño + script)

- **Por qué:** una casa con dos nombres son dos páginas `/organiza/…` y dos
  resúmenes partidos (B-2178). El script ya existe.
- **Métrica:** la tabla local sin grupos «a averiguar».
- **Depende de:** que el dueño decida los grupos que quedan.

---

## Después — con su condición

| # | Qué | Por qué | Se retoma cuando | Esfuerzo |
|---|---|---|---|---|
| D1 | **El correo semanal sale solo** desde un feed (ex 4.5) | que la semana ocupada salga igual | haya **dos semanas sin correo en un mes**. Revisado el 2026-12-03: sigue a mano (D-800, la curaduría es lo que vale); los envíos viven en Mailchimp y no hay evidencia de semanas salteadas. Si se hace: «sale solo si nadie lo mandó antes del jueves» | M |
| D2 | **Un correo por ciudad** (ex 4.6) | que Mar del Plata no reciba Palermo | haya **dos ciudades con semana propia** de actividades | M |
| D3 | **Datos abiertos** (ex 6.4): una página con licencia para el `events.json` | que medios y bibliotecas citen la agenda | **alguien pida reusar** los datos, o el formato quede quieto seis meses | S |
| D4 | **Que los organizadores carguen con cuenta propia** | menos trabajo de carga del equipo | un organizador mande **cuatro o más propuestas por mes** (sale de A1/P1) | M |
| D5 | **El tablero agrega en el servidor** (B-379) | que no agrupe miles en el navegador | el catálogo pase las **3.000 actividades** o el tablero tarde en abrir | M — ✅ hecho (2026-12-03, adelantado: D-1298) |
| D6 | **Imágenes por dominio propio y App Check en Storage** (B-222, B-846) | egreso y portabilidad; cerrar la URL portadora de los flyers privados | el egreso de Storage **aparezca en la factura** o la bandeja tenga volumen | L |

## Lo que no se hace

Lo descartado con motivo sigue en el roadmap de septiembre (§ «Lo que no
propongo» de cada eje): publicar en Instagram por la API de Meta, mapas de calor,
estadísticas de Mailchimp en el panel, una red de anuncios. Nada de eso cambió.
