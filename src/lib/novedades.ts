/**
 * Historial de novedades del panel (B-61, D-63, D-64).
 *
 * **No es el changelog.** `docs/CHANGELOG.md` es técnico: habla de decisiones,
 * de trampas y de por qué se eligió un enfoque, y le sirve a quien programa.
 * Esto es lo mismo contado de otra manera: *qué podés hacer ahora que antes no
 * podías*, en el idioma de quien carga actividades. Existe porque hay una
 * segunda persona cargando actividades que no participó de ninguna decisión y
 * que, sin esto, se entera de lo nuevo solo si alguien se lo cuenta.
 *
 * **Por qué vive en el repo y no en la base de datos** (D-63): una novedad
 * existe *porque se publicó código*. No hay ningún caso en que haga falta
 * anunciar algo sin haber desplegado nada, así que "editable sin deploy" no
 * compra nada — y sí cuesta: reglas nuevas, una pantalla para editar que nadie
 * va a construir, y un paso manual después del deploy que se olvida. Acá, en
 * cambio, la novedad entra en el mismo commit que la funcionalidad y se revisa
 * junto con el código.
 *
 * **Cómo se agrega una entrada** (30 segundos, y es la regla de proceso de
 * `docs/05-patrones.md`): al terminar un cambio que se note al usar el panel,
 * agregar un objeto arriba del array, y su id arriba de `NOVEDADES_IDS` en
 * `novedadesIds.ts` (B-1961). Si el cambio no se nota al
 * usar el panel, no va: esta lista no es un registro de trabajo.
 */

import { PROMESA_DEL_BORRADOR } from '@/lib/carga-diferida';
import { nombreDeMes } from '@/lib/meses';
import { DOMINIO } from '@/lib/rutasPublicas';
import { CLAVE_VISTO } from '@/lib/novedadesIds';

export { CLAVE_VISTO, leerVisto } from '@/lib/novedadesIds';

export interface Novedad {
  /**
   * Id estable y único. **No se reusa ni se renombra:** es la marca de "hasta
   * acá leí" que queda guardada en el navegador de cada persona.
   */
  id: string;
  /** `AAAA-MM-DD`. Solo para mostrar; el orden lo da el array. */
  fecha: string;
  /** Qué podés hacer ahora que antes no podías. En una línea. */
  titulo: string;
  /** Dos o tres frases. Si no entra en eso, es la guía y no una novedad. */
  detalle: string;
  /** Dónde está en el panel, para poder ir a mirarlo. */
  donde?: string;
  /**
   * Versión del panel en la que salió, si se sabe (B-64).
   *
   * Sirve para un reporte de bug: "esto empezó a pasar con la versión en la que
   * salió tal cosa". Es el **número de `package.json`** —la parte semver, sin el
   * `+<sha>` que le agrega el build—, porque quien escribe la entrada no puede
   * saber contra qué commit se va a publicar, pero sí en qué release entra.
   *
   * Opcional y no obligatoria a propósito: las entradas anteriores al versionado
   * no la tienen y nunca la van a tener. `tests/novedades.test.ts` verifica la
   * forma de las que sí están, no que estén.
   */
  version?: string;
}

/**
 * Lo más nuevo arriba. El orden del array es el orden en que se muestran y el
 * que decide qué está sin leer, así que **las entradas nuevas van primero**.
 */
export const NOVEDADES: Novedad[] = [
  {
    id: 'placas-combinaciones-de-colores',
    fecha: '2026-12-11',
    version: '1.11.0',
    titulo: 'Combinaciones de colores para las placas',
    detalle: 'Ocho combinaciones de fondo y ribetes que combinan entre sí: Atardecer, Mar, Bosque, Frambuesa, Noche, Terracota, Lavanda y Limón. Un toque y las placas cambian; después podés retocar cada color.',
    donde: 'Difusión → Placas de la agenda.',
  },
  {
    id: 'placas-de-la-agenda',
    fecha: '2026-12-11',
    version: '1.11.0',
    titulo: 'Las placas «Próximos eventos», armadas solas',
    detalle: 'Elegís uno o varios días, marcás las actividades que querés y salen las placas de a cuatro, listas para bajar, con el texto del posteo y sus hashtags. Podés cambiar el título y los colores.',
    donde: 'Difusión → Placas de la agenda.',
  },
  {
    id: 'emprendimientos-con-logo',
    fecha: '2026-12-07',
    version: '1.11.0',
    titulo: 'Los emprendimientos muestran su logo',
    detalle: 'Cada emprendimiento lleva una sola imagen, su logo, y se ve al lado del nombre en la guía. El que mandan desde el formulario público se pone solo al abrir la ficha: revisalo y guardá. Si la ciudad que escribieron no estaba en la lista, se suma al guardar.',
    donde: 'Espacios → Emprendimientos.',
  },
  {
    id: 'contacto-del-organizador-solo',
    fecha: '2026-12-06',
    version: '1.11.0',
    titulo: 'El contacto del organizador se completa solo',
    detalle: 'Al elegir un organizador que ya cargaste, su Instagram y su web se completan con los de sus otras actividades. Solo si estaban vacíos, y te avisa abajo para que lo revises.',
    donde: 'Una actividad → Quién.',
  },
  {
    id: 'link-de-la-actividad-en-la-barra',
    fecha: '2026-12-05',
    version: '1.11.0',
    titulo: 'El link de la actividad abierta, en la barra',
    detalle: 'Con una actividad abierta, la dirección del navegador es el link a esa actividad: copiala para mandársela a alguien. Y en el Boletín, los recordatorios que ya armaste siguen ahí cuando volvés de un encuentro.',
    donde: 'Agenda → una actividad; Difusión → Boletín.',
  },
  {
    id: 'volver-al-mismo-lugar',
    fecha: '2026-12-05',
    version: '1.11.0',
    titulo: 'Al volver de editar, la lista queda donde estabas',
    detalle: 'Si bajaste hasta una actividad o una ficha, la abriste y después guardaste o cancelaste, la lista vuelve a ese mismo lugar en vez de arrancar arriba de todo.',
    donde: 'Todo el panel.',
  },
  {
    id: 'espacios-recuerda-filtros',
    fecha: '2026-12-05',
    version: '1.11.0',
    titulo: 'Espacios y «Datos que faltan» recuerdan lo que elegiste',
    detalle: 'Si en una bandeja de Espacios tenías puesto «Solo para revisar» o «Ver publicadas y descartadas», o en «Datos que faltan» elegiste «Foto», al editar una ficha y volver lo encontrás igual.',
    donde: 'Espacios y Para revisar → Datos que faltan.',
  },
  {
    id: 'volver-a-para-revisar',
    fecha: '2026-12-05',
    version: '1.11.0',
    titulo: '«Volver» te devuelve a «Para revisar»',
    detalle: 'Si entrás a una bandeja de Espacios, a Opciones o a Publicidad desde «Para revisar», «Volver» te lleva de nuevo ahí y no al listado de actividades.',
    donde: 'Para revisar.',
  },
  {
    id: 'publicidad-avisa-al-salir',
    fecha: '2026-12-05',
    version: '1.11.0',
    titulo: 'Publicidad ya no pierde lo que estabas cargando',
    detalle: 'Si salís de una campaña o de un anunciante con cambios sin guardar, el panel te pregunta antes, como en el resto de los formularios. Y «Volver» te deja en Publicidad, en la pestaña donde estabas.',
    donde: 'Difusión → Publicidad.',
  },
  {
    id: 'calendario-abre-en-pestania-nueva',
    fecha: '2026-12-05',
    version: '1.11.0',
    titulo: 'El calendario abre cada actividad en una pestaña nueva',
    detalle:
      'Tocar un encuentro o un cierre de inscripción abre la actividad en otra pestaña, y el ' +
      'calendario queda donde estabas. Y si volvés desde la actividad, el calendario te deja en ' +
      'el día que estabas mirando.',
    donde: 'Agenda → Calendario.',
  },
  {
    id: 'tablero-calculado-en-el-servidor',
    fecha: '2026-12-03',
    titulo: 'Estadísticas abre al toque',
    detalle:
      'El estado del catálogo ya no se calcula leyendo todas las actividades cada vez: lo ' +
      'prepara el servidor cada media hora si hubo cambios. Arriba dice hace cuánto se ' +
      'calculó, y «Recalcular ahora» lo actualiza al instante si lo necesitás.',
    donde: 'Estadísticas → El catálogo.',
  },
  {
    id: 'no-arrobar-en-redes',
    fecha: '2026-12-03',
    titulo: 'Podés sacar del texto para redes la cuenta del organizador o del tallerista',
    detalle:
      'El texto para publicar etiqueta solo al organizador y al tallerista. Si en una actividad ' +
      'no querés arrobar a alguno, tildá la casilla y su cuenta deja de salir al final del texto. ' +
      'Lo que cargues en «Arrobar al publicar» sale igual.',
    donde: 'Formulario de la actividad → Difusión → «En el texto para redes».',
  },
  {
    id: 'ferias-de-libros',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'Espacios suma las ferias de libros, con sus puestos',
    detalle:
      'Las ferias de plazas y parques —Plaza Italia, Parque Rivadavia, Parque Centenario— tienen ' +
      'su sección. Cada una lleva los días, el horario de otoño-invierno y el de primavera-verano ' +
      '(el sitio muestra el que toca), y sus puestos con quién atiende. El WhatsApp de un puesto ' +
      'no se publica salvo que marques que se puede.',
    donde: 'Espacios → pestaña «Ferias».',
  },
  {
    id: 'datos-que-faltan-zona',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: '«Datos que faltan» también pide el barrio o la ciudad',
    detalle:
      'Una ficha sin barrio ni ciudad no aparece en el mapa «Leer cerca», aunque tenga el ' +
      'punto: ahora la lista la muestra en «Barrio o ciudad». Y «Volver» desde esa pantalla ' +
      'te lleva a «Para revisar» si llegaste desde ahí.',
    donde: 'Para revisar → Datos que faltan.',
  },
  {
    id: 'menu-del-panel',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'Un menú en todas las pantallas, y «Para revisar»',
    detalle:
      'Arriba hay un menú en seis grupos —Para revisar, Agenda, Espacios (con una pestaña por ' +
      'sección), Difusión, Estadísticas y Cuenta— que se ve en todas las pantallas. «Para ' +
      'revisar» suma en un número las propuestas, las fichas de Espacios que llegaron del ' +
      'sitio, las opciones nuevas y los banners que vencen.',
    donde: 'Arriba de todo, en cualquier pantalla del panel.',
  },
  {
    id: 'panel-a-todo-el-ancho',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'En la computadora, el panel usa todo el ancho',
    detalle:
      'En vista «PC», todas las pantallas del panel se estiran al ancho de la pantalla en vez ' +
      'de quedar en una columna angosta, y los botones de arriba bajan a otra línea cuando no ' +
      'entran. En vista «Celular» no cambia nada.',
    donde: 'Todo el panel, en vista PC.',
  },
  {
    id: 'link-por-seccion',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'Cada sección tiene su link',
    detalle:
      'Al entrar a una sección (Estadísticas, Publicidad, Espacios…) la dirección del ' +
      'navegador cambia: copiala de la barra y mandala. Quien la abre ' +
      'llega directo ahí después de iniciar sesión. En Estadísticas el link recuerda también ' +
      'la pestaña («El sitio público»).',
    donde: 'La barra de direcciones del navegador, en cualquier sección que no sea el listado.',
  },
  {
    id: 'ocupacion-de-publicidad',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'La ocupación de los lugares, y qué vence pronto',
    detalle:
      'Semana por semana, si cada lugar está libre, parcial o lleno, con lo reservado aparte: ' +
      'lo que hay que mirar antes de vender un espacio. El botón Publicidad muestra cuántos ' +
      'banners vencen en los próximos 7 días.',
    donde: 'Publicidad → Ocupación (solo administración).',
  },
  {
    id: 'reporte-de-publicidad',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'El reporte para cada anunciante',
    detalle:
      'Elegís el anunciante y las fechas y ves cuántas veces se vio y se tocó cada banner, ' +
      'en total y por lugar. Se baja en CSV o se imprime para mandárselo. Son números mínimos: ' +
      'lo que frena un bloqueador no se cuenta.',
    donde: 'Publicidad → Reportes (solo administración).',
  },
  {
    id: 'banners-en-el-sitio',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'Los banners ya salen en el sitio',
    detalle:
      'Lo que cargás en Publicidad aparece en el listado de la home y en las páginas de cada ' +
      'barrio y ciudad. Un banner vence solo a la medianoche de su último día; pausarlo o ' +
      'editarlo se ve en el sitio a los pocos minutos.',
    donde: 'Publicidad → Campañas (solo administración).',
  },
  {
    id: 'publicidad',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'Una sección para la publicidad del sitio',
    detalle:
      'Cargás anunciantes y campañas —venta, canje o cortesía— con sus banners: dónde sale ' +
      'cada uno, desde y hasta qué día y las dos imágenes, con vista previa. La lista te dice ' +
      'cuáles están en el aire y cuáles vencen pronto, y se pausan en un clic.',
    donde: 'El botón «Publicidad» del listado (solo administración).',
  },
  {
    id: 'visitas-en-el-tiempo',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'Las visitas al sitio, en un gráfico',
    detalle:
      'Una línea con las visitas, las páginas vistas o la gente nueva, por día, por semana ' +
      'o por mes, de la última semana hasta todo lo que se midió desde septiembre. Pasando ' +
      'el mouse ves el número de cada punto, y abajo está la tabla con todos.',
    donde: 'Estadísticas → «El sitio público», arriba de todo.',
  },
  {
    id: 'datos-que-faltan',
    fecha: '2026-12-03',
    version: '1.11.0',
    titulo: 'Una lista de lo que les falta a las fichas',
    detalle:
      'Las fichas publicadas sin punto en el mapa o sin foto, juntas: librerías, ' +
      'bibliotecas, lugares, emprendimientos y las sedes de las actividades presenciales ' +
      'que vienen. Tocás una, la completás y al guardar volvés a la lista. Es lo que va a ' +
      'llenar el mapa.',
    donde: 'El botón «Datos que faltan» del listado.',
  },
  {
    id: 'guia-de-emprendimientos',
    fecha: '2026-11-30',
    version: '1.11.0',
    titulo: 'Espacios suma una sección nueva: emprendimientos',
    detalle:
      'Gente que hace cosas para lectores: señaladores, ilustración, encuadernación, tote ' +
      'bags. Cada ficha tiene sus rubros —se pueden marcar varios—, de una lista que vas ' +
      'agrandando con «Otro». ' +
      'El local es opcional: si vende solo por Instagram, no pide dirección ni horario. Las ' +
      'editoriales no van acá. También se pueden sumar solos desde el sitio, y esperan tu ' +
      'decisión.',
    donde: 'El botón «Emprendimientos» del listado. En el sitio, la pestaña «Espacios».',
  },
  {
    id: 'placa-configurable',
    fecha: '2026-10-21',
    version: '1.11.0',
    titulo: 'Elegís qué lleva la placa de una actividad',
    detalle:
      'Arriba de la vista previa hay una casilla por fila —la foto, quién lo da, cuándo, ' +
      'dónde, el arancel, la inscripción y la dirección— para sacar lo que no quieras. Tu ' +
      'elección queda para las próximas placas.',
    donde: 'En el formulario de la actividad, sección «Texto para publicar», al armar la placa.',
  },
  {
    id: 'placa-de-actividad',
    fecha: '2026-10-21',
    version: '1.11.0',
    titulo: 'La placa para Instagram de cada actividad',
    detalle:
      'Debajo del texto para publicar, un botón arma la imagen del posteo con la fecha, el ' +
      'lugar, el arancel y cómo inscribirse, y la portada si es una foto que subiste. Sale ' +
      'para el feed o para la historia, y se baja para subirla.',
    donde: 'En el formulario de la actividad, sección «Texto para publicar».',
  },
  {
    id: 'placa-de-efemeride',
    fecha: '2026-10-21',
    version: '1.11.0',
    titulo: 'La placa de cada efeméride, y la lista por mes',
    detalle:
      'Cada efeméride arma su imagen para Instagram con el día, cuántos años hace y el dato. ' +
      'La lista arranca en el mes de hoy y tiene un buscador.',
    donde: 'En «Efemérides», el botón «Placa para Instagram» de cada fila.',
  },
  {
    id: 'encuentro-de-mas-de-una-semana',
    fecha: '2026-10-19',
    version: '1.11.0',
    titulo: 'El formulario avisa si un encuentro dura más de una semana',
    detalle:
      'Casi siempre es un año mal escrito en la fecha de fin, y en el calendario público ' +
      'quedaba un evento que no termina nunca. Si de verdad dura varios días, cargalo como ' +
      'un encuentro por día.',
    donde: 'En el formulario, al cargar el horario de un encuentro.',
  },
  {
    id: 'la-guia-se-llama-espacios',
    fecha: '2026-10-19',
    version: '1.11.0',
    titulo: 'La Guía ahora se llama «Espacios»',
    detalle:
      'En el sitio la pestaña dice «Espacios» y la página agrupa las secciones en tres: ' +
      'para comprar libros, para leer, consultar o retirar libros, y para hacer tu evento ' +
      'literario. Las direcciones no cambiaron: los enlaces que ya compartiste siguen andando.',
    donde: 'En el sitio, la pestaña «Espacios».',
  },
  {
    id: 'cancelar-desde-recordatorios',
    fecha: '2026-10-06',
    version: '1.11.0',
    titulo: 'Cancelar o mover un encuentro desde los recordatorios del lunes',
    detalle:
      'Cada encuentro de la semana tiene «Cancelar o cambiar»: abre la actividad parada en ' +
      'ese encuentro, para cancelarlo con su motivo o correrle la fecha. Al guardar, volvés ' +
      'al correo.',
    donde: 'Correo semanal → «Los recordatorios, día por día».',
  },
  {
    id: 'contacto-del-organizador',
    fecha: '2026-10-06',
    version: '1.11.0',
    titulo: 'El organizador trae su Instagram y su web de antes',
    detalle:
      'Si elegís un organizador que ya cargaste, debajo aparecen el Instagram y la web que ' +
      'dicen sus otras actividades. «Completar» los pone en los campos vacíos: no hay que ' +
      'volver a tipearlos.',
    donde: 'Al cargar una actividad → «Quién» → debajo de «Organizador».',
  },
  {
    id: 'organizador-de-relleno',
    fecha: '2026-10-06',
    version: '1.11.0',
    titulo: 'El organizador avisa si lo escrito no es un organizador',
    detalle:
      'Si en «Organizador» queda «A conf», una cuenta de Instagram o el barrio, el campo lo ' +
      'dice ahí mismo y qué hacer. No frena el guardado: un borrador puede no saber todavía ' +
      'quién organiza.',
    donde: 'Al cargar una actividad → «Quién» → «Organizador».',
  },
  {
    id: 'imagen-de-la-semana',
    fecha: '2026-10-06',
    version: '1.11.0',
    titulo: 'La imagen de la semana para Instagram, lista para bajar',
    detalle:
      'Al lado del posteo de la semana hay una imagen con los encuentros, para el feed o para ' +
      'la historia, con los colores y las letras de la agenda. Se baja y se sube a mano: ' +
      'ya no hace falta armarla en Canva.',
    donde: 'Correo de la semana → Para redes → «Imagen de la semana».',
  },
  {
    id: 'se-miran-y-no-generan-mensajes',
    fecha: '2026-10-06',
    version: '1.11.0',
    titulo: 'Qué actividades se miran mucho y casi no reciben consultas',
    detalle:
      'El tablero compara las actividades entre sí: cuántas veces tocaron «inscribirse» por ' +
      'cada vez que alguien abrió la página. Las de arriba de la lista son las que conviene ' +
      'revisar: la descripción, el precio o cómo anotarse.',
    donde: 'Estadísticas → El sitio público → «Se miran y casi no generan mensajes».',
  },
  {
    id: 'sacar-la-pagina-de-un-organizador',
    fecha: '2026-09-30',
    version: '1.11.0',
    titulo: 'Se le puede sacar la página a un organizador sin borrarlo',
    detalle:
      'Si alguien pide que saquen su página del sitio, «Sacar la página» la apaga para siempre: ' +
      'el organizador sigue en la lista y en sus actividades. Borrarlo no alcanzaba, porque ' +
      'volvía la próxima vez que se guardaba una de sus actividades.',
    donde: 'Opciones → Organizador → «Sacar la página».',
  },
  {
    id: 'pagina-de-organizador',
    fecha: '2026-09-29',
    version: '1.11.0',
    titulo: 'Cada organizador tiene su página en el sitio',
    detalle:
      'Lo que organiza cada casa, lo que viene y lo que ya pasó, en una página que se enlaza ' +
      'desde sus actividades. Existe solo para los organizadores aprobados de la lista: uno ' +
      'que no es un organizador de verdad se borra de la lista y deja de tener página.',
    donde: 'En el sitio: «Todo lo de…» debajo de «Organiza». En el panel: Opciones → Organizador.',
  },
  {
    id: 'horario-a-confirmar',
    fecha: '2026-09-29',
    version: '1.11.0',
    titulo: 'Un encuentro se puede cargar sin hora: «Horario a confirmar por el organizador»',
    detalle:
      'Para las ferias y todo lo que se anuncia con el día y sin la hora. Tildás la casilla en ' +
      'el encuentro y se carga solo el día: el sitio dice «Horario a confirmar por el ' +
      'organizador» y en el calendario queda como un evento de todo el día. Cuando sepas la ' +
      'hora, la destildás y la cargás.',
    donde: 'Formulario → Encuentros, en cada encuentro.',
  },
  {
    id: 'organizador-autocompleta',
    fecha: '2026-09-29',
    version: '1.11.0',
    titulo: 'El organizador te sugiere los que ya están cargados',
    detalle:
      'Mientras escribís el organizador aparecen los que ya existen, y abajo te dice si lo que ' +
      'escribiste ya está en la lista o es nuevo. Elegir el que ya está hace que todas sus ' +
      'actividades queden juntas.',
    donde: 'Al cargar una actividad → «Quién» → «Organizador».',
  },
  {
    id: 'como-cargar-bien',
    fecha: '2026-09-28',
    version: '1.11.0',
    titulo: 'Nueva sección de ayuda: cómo cargar bien una actividad',
    detalle:
      'Lo que conviene saber antes de cargar: qué hace que una actividad se encuentre en Google ' +
      'y en los filtros, por qué el flyer entero, dónde va cada contacto y qué hacer cuando se ' +
      'llena o se cancela un encuentro. Sirve sobre todo si tu cuenta es nueva.',
    donde: 'Ayuda → «Cómo cargar bien una actividad».',
  },
  {
    id: 'lunes-de-difusion',
    fecha: '2026-09-28',
    version: '1.11.0',
    titulo: 'El correo, el posteo de la semana y los recordatorios, en una sola pantalla',
    detalle:
      'Abajo del correo semanal ahora está «Para redes»: el posteo «Esta semana en la agenda» ' +
      'listo para copiar, y cada encuentro de la semana con un botón que arma su recordatorio ' +
      'para publicar el día antes, con los arrobados. Es lo mismo que da el formulario de cada ' +
      'actividad, sin tener que abrirlas de a una.',
    donde: 'Correo → «Para redes».',
  },
  {
    id: 'correo-arranca-por-destacadas',
    fecha: '2026-09-28',
    version: '1.11.0',
    titulo: 'El correo semanal arranca por las destacadas',
    detalle:
      'Arriba del correo va «Recomendadas de la semana»: hasta tres actividades marcadas ' +
      '«Destacada» que tengan un encuentro en los siete días. Para elegir qué va ahí, marcá ' +
      '«Destacada» en el formulario de la actividad. Sin ninguna, el correo sale como siempre.',
    donde: 'Correo → «Lo que va a decir».',
  },
  {
    id: 'filtro-posibles-duplicados',
    fecha: '2026-09-28',
    version: '1.11.0',
    titulo: 'Un filtro para ver de una vez las que parecen duplicadas',
    detalle:
      'En los filtros del listado, «Posibles duplicados» → «Solo las que se parecen a otra» ' +
      'muestra las actividades que tienen una parecida el mismo día, borradores incluidos. ' +
      'Con el orden «Próxima fecha» cada par queda cerca: si son la misma, dejá una.',
    donde: 'Listado de actividades → Filtros.',
  },
  {
    id: 'posible-duplicado',
    fecha: '2026-09-28',
    version: '1.11.0',
    titulo: 'El formulario avisa si la actividad ya parece estar cargada',
    detalle:
      'Si ya hay una actividad publicada el mismo día con un título parecido, o en el mismo ' +
      'lugar y a la misma hora, arriba del formulario aparece «¿Ya está cargada?» con el link ' +
      'para mirarla. Si es la misma, conviene editar esa en vez de cargar otra. No frena nada: ' +
      'si no es la misma, seguí.',
    donde: 'Formulario de una actividad, arriba de todo.',
  },
  {
    id: 'lugar-que-no-cierra',
    fecha: '2026-09-28',
    version: '1.11.0',
    titulo: 'El tablero avisa cuando el lugar de una actividad no cierra',
    detalle:
      'Si el barrio, la ciudad y la provincia de una actividad publicada se contradicen —una ' +
      'provincia cargada como barrio, o un barrio porteño con una ciudad de afuera—, aparece en ' +
      'el aviso «Publicadas con un lugar que no cierra». El sitio muestra ese lugar mal y la ' +
      'actividad no sale al filtrar por el lugar de verdad. Tocá el título para corregirla.',
    donde: 'Estadísticas → «El catálogo».',
  },
  {
    id: 'web-organizador-detecta-instagram-y-mail',
    fecha: '2026-09-28',
    version: '1.11.0',
    titulo: 'El aviso de «la web no enlaza» ahora agarra más casos',
    detalle:
      'Si en la web del organizador quedó cargada una cuenta de Instagram o un mail en vez de ' +
      'una dirección, el panel lo detecta: al tipear aparece «no es una dirección» y, si ya está ' +
      'publicada, la actividad entra en el aviso del tablero. Antes esos casos pasaban sin avisar ' +
      'y el sitio los publicaba como un link que no llevaba a ningún lado.',
    donde: 'Formulario, sección «Quién» — y en Estadísticas → «El catálogo».',
  },
  {
    id: 'filtros-sin-resultados-cual',
    fecha: '2026-09-25',
    version: '1.11.0',
    titulo: 'Ya podés ver qué filtro deja la agenda vacía',
    detalle:
      'En «Filtros que no encuentran nada», «Ver qué filtro fue» lista qué filtros y qué ' +
      'opciones buscó la gente sin encontrar nada: es lo que conviene salir a cargar. Empezó ' +
      'a medirse el 25 de septiembre, así que al principio casi todo va a figurar como «Sin ' +
      'filtro identificado».',
    donde: 'Estadísticas → El sitio público → Para mejorar el sitio.',
  },
  {
    id: 'efemerides',
    fecha: '2026-09-25',
    version: '1.11.0',
    titulo: 'Podés cargar efemérides, y la de hoy aparece arriba de la agenda',
    detalle:
      'El dato del día —«nació Cortázar», «se publicó Rayuela»—, sin lugar ni horario y sin ir ' +
      'al calendario. Cargás el día, el mes y, si querés, el año y la fuente. «Guardar borrador» ' +
      'la deja fuera del sitio; «Guardar y publicar» le da su página en la sección Efemérides y, ' +
      'cada año ese día, un renglón arriba de la agenda. El link queda fijo desde que se publica.',
    donde: 'El botón «Efemérides» del listado. En el sitio, la sección Efemérides (enlace en el pie).',
  },
  {
    id: 'publicador-carga-en-su-ciudad',
    fecha: '2026-09-25',
    version: '1.11.0',
    titulo: 'Si tu cuenta es de una ciudad, cargás actividades de esa ciudad',
    detalle:
      'Apenas elegís una sede en otra ciudad, o dejás una sede sin ciudad, arriba del ' +
      'formulario aparece un aviso y no se puede guardar. Las actividades solo virtuales se ' +
      'cargan igual. Lo que ya habías cargado en otra ciudad lo seguís pudiendo editar, pero no ' +
      'mudar. Si tu cuenta no tiene ciudad, cargás en cualquiera.',
    donde: 'En el formulario de una actividad, sección Dónde.',
  },
  {
    id: 'cancelar-encuentro-avisa',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Cancelar un encuentro ahora avisa en el calendario, con el motivo',
    detalle:
      'Al tildar «Cancelado», el evento ya no desaparece del calendario de quien lo tenía ' +
      'agendado: pasa a decir «CANCELADO» y, si escribís el motivo, lo muestra arriba. En la ' +
      'página el encuentro se ve tachado con el mismo motivo. Borrar el encuentro sí lo saca.',
    donde: 'En el formulario, sección Encuentros: la casilla «Cancelado» de cada encuentro.',
  },
  {
    id: 'que-se-pierde-en-google',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'La barra de guardar te dice qué no va a mostrar Google',
    detalle:
      'Cuando una actividad ya está para publicarse, la barra de abajo te avisa si en Google va ' +
      'a salir sin foto, sin quién la da, sin la web del organizador o sin precio. No frena nada: ' +
      'se publica igual. Tocando cada dato vas directo al campo.',
    donde: 'En el formulario de una actividad, en la barra de guardar.',
  },
  {
    id: 'pestana-pasadas',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Las actividades que ya pasaron tienen su pestaña',
    detalle:
      'El listado se parte en «Vigentes» y «Pasadas»: lo que ya terminó deja de mezclarse con lo ' +
      'que estás cargando. No se borra ni cambia de estado; sigue publicado y en el archivo del ' +
      'sitio. Cada pestaña dice cuántas tiene, y si buscás algo que está en la otra, te avisa.',
    donde: 'En Actividades, arriba de la grilla.',
  },
  {
    id: 'historial-avisa-imagenes-borradas',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Restaurar imágenes desde el historial te avisa si alguna ya no está',
    detalle:
      'Si una versión vieja trae imágenes que se borraron después de sacarlas de la galería, ' +
      'al tocar «Restaurar» la confirmación te dice cuántas faltan antes de seguir. Podés ' +
      'restaurar igual: esas vuelven como imagen rota y las sacás o volvés a subir desde ' +
      '«Flyer e imágenes».',
    donde: 'En el historial de una actividad, al restaurar «Imágenes».',
  },
  {
    id: 'ritmo-del-catalogo',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'El tablero muestra qué semanas están vacías',
    detalle:
      'Al final de «El catálogo» hay un mapa de las próximas ocho semanas: cada casillero dice ' +
      'cuántos encuentros hay ese día, y arriba se lee qué semanas no tienen nada. Al lado, qué ' +
      'días de la semana y qué franjas —mañana, tarde o noche— están más cargados.',
    donde: 'Estadísticas → El catálogo, abajo de todo.',
  },
  {
    id: 'volver-a-sin-mirar',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Una propuesta que estabas mirando puede volver a «sin mirar»',
    detalle:
      'Si marcaste una propuesta como «la estoy mirando» y todavía no la decidiste, «Volver a sin ' +
      'mirar» la devuelve a la bandeja y le reinicia el plazo, sin rechazarla ni tocar su foto. ' +
      'Es también lo que te sugiere el aviso cuando convertís una que se borra esta noche.',
    donde: 'En Propuestas, en la ficha de una que estás mirando.',
  },
  {
    id: 'precios-para-revisar',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Los precios para revisar ya no se esconden',
    detalle:
      'Arriba de la bandeja aparece cuántos precios conviene revisar, contando también las fichas ' +
      'publicadas; al tocarlo te muestra solo esas. Las bibliotecas ahora también avisan cuando el ' +
      'costo de asociarse tiene más de sesenta días, con el botón para confirmarlo, y si a un precio ' +
      'le falta la fecha el aviso lo dice: no se está publicando.',
    donde: 'Guía → Bibliotecas, Suscripciones y Lugares, arriba de la lista y al lado de cada ficha.',
  },
  {
    id: 'convertir-una-que-vence-avisa',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Convertir una propuesta que se borra esta noche te avisa',
    detalle:
      'Si convertís una propuesta que ya estabas mirando, o una rechazada, y se borra esta noche ' +
      'de la bandeja, el formulario te avisa arriba: guardala pronto, aunque sea como borrador.',
    donde: 'En Propuestas, al tocar «Convertir en actividad».',
  },
  {
    id: 'convertir-marca-en-revision',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Convertir una propuesta la marca como que la estás mirando',
    detalle:
      'Al abrir la conversión de una propuesta sin mirar, pasa sola a «la estoy mirando» y su plazo ' +
      'en la bandeja vuelve a contar desde cero, así no se borra mientras cargás la actividad.',
    donde: 'En Propuestas, al tocar «Convertir en actividad».',
  },
  {
    id: 'precio-revisado',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'Podés decir que un precio sigue vigente',
    detalle:
      'Cuando el panel te avisa que conviene revisar el precio de una suscripción o de un lugar, ' +
      'ahora hay un botón al lado: si sigue siendo el mismo, lo tocás y queda con la fecha de hoy, ' +
      'sin cambiarle el número.',
    donde: 'Guía → Suscripciones y Lugares, al lado del aviso de los sesenta días.',
  },
  {
    id: 'instagram-que-no-reconocemos-se-avisa',
    fecha: '2026-09-24',
    version: '1.11.0',
    titulo: 'El campo de Instagram avisa cuando no reconoce la cuenta',
    detalle:
      'Si en el Instagram del organizador o de quien está adelante ponés algo que no parece una ' +
      'cuenta —un link a un posteo, «Casa Brandon / IG»—, al salir del campo aparece un aviso ' +
      'abajo. No frena nada: la actividad se publica igual, pero ese texto sale tal cual.',
    donde: 'Formulario de la actividad, sección «Quién».',
  },
  {
    id: 'publicador-crea-etiquetas',
    fecha: '2026-09-23',
    version: '1.11.0',
    titulo: 'Las cuentas que cargan solo lo suyo ya pueden crear opciones con «Otro…»',
    detalle:
      'Si te falta un barrio, un arancel o una etiqueta, escribila en «Otro…». Queda «sin aprobar»: ' +
      'tu actividad la usa y a vos te aparece, pero nadie más la ve hasta que la aprueben desde Opciones.',
    donde: 'Formulario de la actividad, cualquier desplegable con «Otro…»',
  },
  {
    id: 'el-panel-avisa-si-no-pudo-verificar-tu-navegador',
    fecha: '2026-09-23',
    version: '1.11.0',
    titulo: 'El panel avisa cuando no pudo verificar tu navegador',
    detalle:
      'Para frenar a los robots, el panel verifica tu navegador al entrar. Si no ' +
      'puede —una extensión que lo bloquea, la red de una oficina—, antes te decía ' +
      '«se cortó la conexión» recién al guardar. Ahora lo avisa apenas entrás, con ' +
      'tres cosas para probar en orden, y el error al guardar ya no lo confunde con ' +
      'la falta de internet.',
    donde: 'Arriba de todo, solo cuando pasa. Si no lo ves, está todo bien.',
  },
  {
    id: 'el-correo-semanal-se-arma-solo',
    fecha: '2026-09-23',
    version: '1.11.0',
    titulo: 'El correo de la semana se arma solo',
    detalle:
      'Un botón nuevo, «Correo», arma el borrador de los siete días que vienen: ' +
      'el asunto, la lista agrupada por día y dos cajas para copiar y pegar en ' +
      'Mailchimp. Sale de lo que el sitio ya publica, así que lo que guardaste ' +
      'recién aparece cuando el sitio se rehace. No manda nada: qué sale y ' +
      'cuándo lo seguís decidiendo vos.',
    donde: 'En el encabezado del listado, al lado de «Opciones» y «Estadísticas».',
  },
  {
    id: 'la-hora-en-am-pm-entiende-las-24',
    fecha: '2026-09-23',
    version: '1.11.0',
    titulo: 'En AM/PM ya podés escribir la hora como venís de cargarla',
    detalle:
      'Con el interruptor en «AM/PM», escribir 20 en la hora deja 8 con PM, en ' +
      'vez de quedarse sin fecha sin avisarte. Si ya elegiste AM o PM, se ' +
      'respeta: solo cambia cuando la hora no deja lugar a dudas, como 20 o 13.',
    donde: 'En «Encuentros», en el inicio y el fin de cada encuentro.',
  },
  {
    id: 'ya-se-pueden-anotar-al-correo',
    fecha: '2026-09-23',
    version: '1.11.0',
    titulo: 'La gente ya se puede anotar al correo',
    detalle:
      'La página «Suscribirse» del sitio tenía la sección para dejar el mail ' +
      'construida y apagada, esperando que existiera la lista. Ya existe, así ' +
      'que la sección se ve y la gente se puede anotar. Llega un mail de ' +
      'confirmación: hasta que no lo confirman, no quedan anotados.',
    donde: 'En el sitio, en «Suscribirse», debajo de las formas de sumarlo al calendario.',
  },
  {
    id: 'el-instagram-se-prolija-al-salir-del-campo',
    fecha: '2026-09-22',
    version: '1.11.0',
    titulo: 'El Instagram se prolija solo al salir del campo',
    detalle:
      'Pegá el link del perfil —el que copia el botón «Compartir» de Instagram, ' +
      'con todo lo que le cuelga— y al salir del campo queda solo el usuario, ' +
      '«casabrandon». Antes ese acomodo pasaba en silencio recién al guardar. Si ' +
      'ponés algo que no se reconoce como una cuenta, queda tal cual y se publica ' +
      'igual: nada te frena.',
    donde: 'En «Quién», en el Instagram del organizador y en el de quien está adelante.',
  },
  {
    id: 'las-horas-se-cargan-en-am-pm',
    fecha: '2026-09-18',
    version: '1.11.0',
    titulo: 'Las horas se pueden cargar en AM/PM',
    detalle:
      'Arriba del panel hay un interruptor nuevo, «24 h / AM/PM». En «AM/PM» el ' +
      'campo de cada encuentro se parte en cuatro —fecha, hora de 1 a 12, ' +
      'minutos y AM o PM— y abajo queda escrito lo que entendió, para ' +
      'verificarlo de un vistazo. Lo que se guarda es lo mismo: cambia cómo se ' +
      'escribe, no qué queda. Se recuerda en ese navegador.',
    donde: 'Arriba de todo, al lado del interruptor «PC / Celular».',
  },
  {
    id: 'la-miniatura-abre-la-imagen-entera',
    fecha: '2026-09-18',
    version: '1.11.0',
    titulo: 'Tocar una imagen la abre entera en otra pestaña',
    detalle:
      'La vista previa del formulario es chica: sirve para reconocer cuál es, no ' +
      'para mirarla. Ahora tocándola se abre en otra pestaña, en su tamaño real, ' +
      'sin perder lo que estabas cargando.',
    donde: 'En «Flyer e imágenes», tocando la vista previa de cualquier imagen.',
  },
  {
    id: 'los-carteles-de-error-hablan-en-castellano',
    fecha: '2026-09-18',
    version: '1.11.0',
    titulo: 'Los avisos de error dicen qué pasó y qué hacer',
    detalle:
      'Cuando se cortaba la conexión, el panel mostraba el mensaje del servidor ' +
      'en inglés, hablando de «documents». Ahora dice qué pasó y qué hacer: si ' +
      'se cortó la red, que no se guardó nada y que lo que escribiste sigue ahí; ' +
      'si se venció la sesión, que entres de nuevo. Los avisos que ya estaban en ' +
      'castellano no cambian: ésos nombran el dato y dicen qué corregir.',
    donde: 'En el cartel rojo de cualquier pantalla del panel.',
  },
  {
    id: 'decidir-la-foto-al-convertir',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'Decidir qué pasa con la foto al convertir una propuesta',
    detalle:
      'Antes la foto que mandaron se usaba sola y no había dónde decir que no. ' +
      'Ahora el panel pregunta primero, y podés bajarla al disco desde la misma ' +
      'pantalla — es el único momento en que esa foto existe: al aceptar o al ' +
      'rechazar se borra. Si elegís no usarla, se borra y no se recupera.',
    donde: 'En Propuestas, al tocar «Convertir en actividad» de una que trajo foto.',
  },
  {
    id: 'link-de-la-ficha-prellenado-al-convertir',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'El link de la ficha ya viene armado al convertir una propuesta',
    detalle:
      'Antes el formulario abría con ese campo vacío y el guardado no pasaba: ' +
      'había que tocarle una letra al título para que apareciera. Ahora sale del ' +
      'título y se puede editar hasta publicar.',
    donde: 'En Propuestas, al convertir.',
  },
  {
    id: 'guia-de-bibliotecas',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'La Guía suma su cuarta sección: bibliotecas',
    detalle:
      'Populares, barriales, especializadas: qué tipo son, si tienen catálogo en línea y si ' +
      'hay que asociarse y cuánto sale. Tienen DOS horarios y no es un descuido: el del ' +
      'mostrador y el de la sala de lectura casi nunca son el mismo. Y una biblioteca que ' +
      'además presta su sala va DOS veces, una acá y otra en «Lugares»: son dos preguntas ' +
      'de dos personas distintas.',
    donde: 'El botón «Bibliotecas» del listado. En el sitio, la pestaña «Guía».',
  },
  {
    id: 'horario-de-atencion-en-la-guia',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'Cargar el horario de una librería o un lugar',
    detalle:
      'Se escribe como quieras: «Lun a vie de 10 a 20, sábados de 10 a 14». Sale ' +
      'en la ficha, debajo de la dirección. En un lugar para eventos el campo ' +
      'pregunta cuándo se puede usar, que no es lo mismo que un horario de ' +
      'mostrador.',
    donde: 'En el formulario de una librería o un lugar, abajo de la dirección.',
  },
  {
    id: 'guardar-y-publicar-en-la-guia',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'Publicar una ficha de la Guía sin pasar por la bandeja',
    detalle:
      'Al cargar una librería, un lugar o una suscripción desde el panel ahora ' +
      'hay dos botones: «Guardar y publicar», que la manda al sitio de una, y ' +
      '«Guardar sin publicar», para dejarla a medio cargar sin que se vea. Antes ' +
      'siempre quedaba esperando y había que publicarla aparte.',
    donde: 'Al final del formulario de una librería, un lugar o una suscripción.',
  },
  {
    id: 'cupo-completo-en-el-formulario',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'Marcar «cupo completo» sin salir del formulario',
    detalle:
      'Antes solo se podía desde el «⋯» del listado. Ahora también hay una ' +
      'casilla en Arancel e inscripción, así no tenés que salir de la actividad ' +
      'que estás editando. El «⋯» sigue estando, que es lo práctico cuando te ' +
      'enterás desde el teléfono.',
    donde: 'En Arancel e inscripción, abajo de «Requiere inscripción previa».',
  },
  {
    id: 'ver-en-el-sitio-desde-el-panel',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'Ir a ver la actividad publicada, desde el panel',
    detalle:
      'En el «⋯» de cada tarjeta publicada hay una opción para abrir su página ' +
      'en el sitio, y el mismo enlace está abajo de la vista previa. Se abre en ' +
      'otra pestaña, así no perdés lo que estés editando. Ojo: si la acabás de ' +
      'publicar, la página tarda unos minutos en aparecer.',
    donde: 'En el «⋯» de cada tarjeta del listado, y al final de Vista previa.',
  },
  {
    id: 'encuentros-sin-fecha-precargada',
    fecha: '2026-09-17',
    version: '1.11.0',
    titulo: 'Los encuentros nuevos ya no vienen con la fecha de hoy',
    detalle:
      'Antes, cada encuentro que agregabas nacía con la fecha y la hora en que ' +
      'apretabas el botón, y había que borrarlas. Ahora nace vacío. Duplicar un ' +
      'encuentro y generar varios de una siguen proponiendo la fecha, porque ahí ' +
      'salen de una que vos elegiste.',
    donde: 'En Encuentros, al agregar uno nuevo.',
  },
  {
    id: 'sede-ahora-es-lugar',
    fecha: '2026-09-16',
    version: '1.11.0',
    titulo: 'El campo que decía «Sede» ahora dice «Lugar»',
    detalle:
      'Es el mismo campo de siempre —dónde se hace la actividad—, con otro nombre: «sede» es una ' +
      'palabra nuestra y no la que usa quien organiza. Una casa, un bar o una librería no tienen ' +
      'sede. Cambia en el formulario y en el historial de cambios.',
    donde: 'La sección «Dónde» del formulario de una actividad, y su historial.',
  },
  {
    id: 'geografia-en-cascada-en-la-guia',
    fecha: '2026-09-16',
    version: '1.11.0',
    titulo: 'Las librerías y los lugares también piden la provincia',
    detalle:
      'En el formulario de una librería y el de un lugar —el del panel y el que usa cualquiera ' +
      'desde «Sumar»— ahora se elige primero la provincia, igual que en una actividad. Si es ' +
      'CABA se elige el barrio; si es otra, la ciudad de una lista. La ciudad dejó de escribirse ' +
      'a mano, así que «Mar del Plata» y «mar del plata» ya no son dos lugares distintos.',
    donde: 'El formulario de una librería y el de un lugar.',
  },
  {
    id: 'geografia-en-cascada',
    fecha: '2026-09-16',
    // Misma que las de abajo: `package.json` sigue en 1.10.0, así que 1.11.0
    // todavía no salió y las tres entran en el mismo release.
    version: '1.11.0',
    titulo: 'Ahora se carga la provincia, y el barrio o la ciudad se eligen de una lista',
    detalle:
      'En «Dónde» aparece primero la provincia. Si elegís CABA, abajo se despliegan los ' +
      'barrios; si elegís cualquier otra, las ciudades. La ciudad dejó de escribirse a mano, ' +
      'así que «Mar del Plata» y «mar del plata» ya no son dos lugares distintos. En el ' +
      'listado hay filtros nuevos por provincia y ciudad, y la tarjeta de cada actividad dice ' +
      'dónde queda: en CABA el barrio, y afuera la ciudad y la provincia.',
    donde: 'La sección «Dónde» del formulario, y los filtros del listado.',
  },
  {
    id: 'publicador-ve-su-ciudad',
    fecha: '2026-09-14',
    /*
     * La misma que la entrada de abajo, y no la siguiente: `package.json` sigue
     * en 1.10.0, así que 1.11.0 **todavía no salió** y las dos cosas entran en el
     * mismo release. El campo es «en qué release entra», no «cuántas novedades
     * hubo».
     */
    version: '1.11.0',
    titulo: 'Una cuenta acotada ahora ve también lo que pasa en su ciudad',
    detalle:
      'Además de las actividades que cargó, en su listado aparecen las de su ciudad aunque las ' +
      'haya cargado otra persona. Esas se pueden mirar enteras pero no cambiar: la fila dice ' +
      '«Solo lectura» y el botón dice «Ver». Lo suyo sigue igual que antes, con todo habilitado.',
    donde: 'El listado y la vista de calendario.',
  },
  {
    id: 'guia-de-lugares',
    fecha: '2026-09-11',
    version: '1.11.0',
    titulo: 'La Guía está completa: ya se pueden cargar lugares para hacer eventos',
    detalle:
      'Cafés, librerías, centros culturales y casas que prestan o alquilan su espacio: para ' +
      'cuántas personas, qué incluye y en qué condiciones. Hay una cosa que conviene mirar antes ' +
      'de publicar: si el lugar es una casa, la dirección NO se publica —solo el barrio— y la ' +
      'casilla se apaga sola. Para publicarla hace falta que quien vive ahí lo pida.',
    donde: 'El botón «Lugares» del listado. En el sitio, la pestaña «Guía».',
  },
  {
    id: 'guia-de-suscripciones',
    fecha: '2026-09-11',
    version: '1.10.0',
    titulo: 'La Guía tiene su segunda sección: suscripciones literarias',
    detalle:
      'Las cajas y clubes por abono: qué incluye cada uno, cada cuánto llega y a dónde envía. ' +
      'Se cargan como las librerías —guardar no publica— y tienen algo propio: el precio se ' +
      'publica con la fecha en que lo cargaste al lado, porque uno de hace tres meses ya no es ' +
      'cierto. Si cambiás el número, la fecha se actualiza sola.',
    donde: 'El botón «Suscripciones» del listado. En el sitio, la pestaña «Guía».',
  },
  {
    id: 'guia-de-librerias',
    fecha: '2026-09-11',
    version: '1.10.0',
    titulo: 'Hay una Guía, y la primera sección son las librerías',
    detalle:
      'La Guía es la parte del sitio que no habla de actividades: el circuito que las rodea. ' +
      'Desde ahora podés cargar librerías con su dirección, su barrio, sus fotos y por dónde ' +
      'contactarlas, y decidir cuáles entran al sitio. Guardar no publica: cada ficha espera ' +
      'decisión hasta que toques «Publicar», igual que una propuesta. Y la dirección web de una ' +
      'librería queda fija desde la primera vez que se publica.',
    donde: 'El botón «Librerías» del listado. En el sitio, la pestaña «Guía».',
  },
  {
    // El id es nuevo y no reusa el de B-130 («quien-cargo-cada-actividad», más
    // abajo): la marca de «hasta acá leí» es por id, así que reusar uno haría
    // que quien ya leyó aquella novedad no vea ésta.
    id: 'mail-de-quien-cargo-cada-actividad',
    fecha: '2026-09-11',
    version: '1.10.0',
    titulo: 'El listado dice qué cuenta cargó o cambió cada actividad, con su mail',
    detalle:
      'Antes la marca decía «La cargó otra cuenta» y no cuál, porque el panel no tenía los ' +
      'mails. Ahora los tiene: cada cuenta queda registrada la primera vez que entra, así que ' +
      'la marca dice el mail —y también avisa cuando algo que cargaste vos lo cambió otra ' +
      'persona, que antes no se veía en ninguna parte. Y hay un filtro nuevo para ver solo lo ' +
      'que cargó una cuenta.',
    donde: 'El listado: la marca al pie de cada tarjeta, y «Filtros» → «Quién la cargó».',
  },
  {
    id: 'fotos-de-google-photos-ya-suben',
    fecha: '2026-09-10',
    version: '1.10.0',
    titulo: 'Las fotos que antes se rechazaban «por datos ocultos» ya suben',
    detalle:
      'Algunas fotos —sobre todo las que salen de Google Fotos— traen adentro una firma que no ' +
      'sabíamos sacar, y el panel las rechazaba pidiéndote que las abrieras en el editor del ' +
      'teléfono. No era culpa de tu teléfono: ahora esa firma se saca sola, como el resto de ' +
      'los datos ocultos. Los colores de la foto no cambian, que era lo que había que cuidar.',
    donde: 'Cualquier formulario con foto: la galería de una actividad y la propuesta.',
  },
  {
    id: 'propuestas-avisan-antes-de-borrarse',
    fecha: '2026-09-09',
    version: '1.10.0',
    titulo: 'Una propuesta que nadie mira avisa antes de borrarse sola',
    detalle:
      'Si una propuesta queda sin que nadie la toque, se borra sola a los 30 días, con su foto: ' +
      'antes nos quedábamos con el mail o el WhatsApp de esa persona para siempre. Es el mismo ' +
      'plazo que la rechazada, contado desde la última vez que alguien la movió: marcarla «la ' +
      'estoy mirando» o reabrirla se lo renueva; abrirla para leerla, no. La última semana la ' +
      'ficha dice cuántos días quedan. Las que aceptaste no se borran.',
    donde: 'Listado → «Propuestas», en la ficha de cada una.',
  },
  {
    id: 'como-se-ve-en-google',
    fecha: '2026-09-09',
    version: '1.10.0',
    titulo: 'El tablero te dice cuánto del catálogo sale lindo en Google',
    detalle:
      'En «Estadísticas» → «El catálogo» hay un bloque nuevo: cuántas publicadas dicen quién ' +
      'la da, cuántas tienen la web del organizador y cuántas de las aranceladas tienen el ' +
      'monto. Ninguna es obligatoria: con foto, nombre y precio Google muestra un evento y no ' +
      'un link, nada más. Y hay un aviso nuevo para la web del organizador cargada pero mal ' +
      'escrita: así no enlaza en ningún lado y antes no se notaba.',
    donde: 'Estadísticas → «El catálogo».',
  },
  {
    /*
     * Entrada aparte y no una frase más en la de la bandeja: son dos cosas que se
     * usan en momentos distintos —una es «hay una pantalla nueva», la otra es
     * «esto le pasa a la foto»— y el tope de largo del detalle está justamente
     * para que una entrada no se convierta en un capítulo. Las dos salen en la
     * misma versión.
     */
    id: 'foto-de-la-propuesta',
    fecha: '2026-09-09',
    version: '1.10.0',
    titulo: 'La foto que mandan se ve en la bandeja y se copia sola a la actividad',
    detalle:
      'Si quien propone mandó un flyer, lo ves en la ficha —solo vos, no es público— y al ' +
      'convertirla se copia solo a la galería de la actividad, ya sin los datos ocultos que ' +
      'traía. Si la rechazás, la foto se borra en ese momento: reabrirla después no la trae de ' +
      'vuelta. El resto de la propuesta se borra sola a los 30 días.',
    donde: 'Listado → «Propuestas», en la ficha de cada una.',
  },
  {
    id: 'bandeja-de-propuestas',
    fecha: '2026-09-09',
    version: '1.10.0',
    titulo: 'Hay una bandeja para lo que proponen de afuera',
    detalle:
      'El botón «Propuestas» del listado abre lo que llega de otras personas, con el número de ' +
      'las que están esperando. «Convertir en actividad» abre el formulario de siempre ya ' +
      'cargado con lo que escribieron, en borrador: revisás, corregís y publicás como cualquier ' +
      'otra. Nada de la bandeja se ve en el sitio, y la forma de contactarlos queda solo ahí.',
    donde: 'Listado → «Propuestas», arriba a la derecha.',
  },
  {
    id: 'que-se-llevan',
    fecha: '2026-09-09',
    version: '1.10.0',
    titulo: 'Podés decir qué se llevan: material, merienda, certificado',
    detalle:
      'En «Qué es» hay un campo nuevo, «Qué se llevan», con las opciones más comunes ya ' +
      'cargadas: material de lectura, libro, merienda, café, certificado, grabación, material ' +
      'impreso. Si falta alguna, escribila y queda para la próxima. Sale en la página de la ' +
      'actividad, debajo del material — no en el calendario ni en el texto para redes.',
    donde: 'Formulario → «Qué es», abajo de la descripción.',
  },
  {
    id: 'vista-pc-o-celular',
    fecha: '2026-09-08',
    version: '1.10.0',
    titulo: 'Elegís si el formulario va en pestañas o todo a lo largo',
    detalle:
      'Arriba del panel hay un interruptor «PC / Celular». En «PC» el formulario va en pestañas ' +
      'y usa todo el ancho de la pantalla; en «Celular» va todo a lo largo, sin pestañas, para ' +
      'recorrerlo con el pulgar. No se detecta solo: lo elegís vos, y queda elegido para la ' +
      'próxima vez.',
    donde: 'Arriba del panel, al lado de «Reportar algo».',
  },
  {
    id: 'historial-no-reenciende-links',
    fecha: '2026-09-08',
    version: '1.10.0',
    titulo: 'El historial ya no vuelve a publicar un link que apagaste',
    detalle:
      'Si una versión vieja tenía el link de la reunión —o un material— marcado como público y ' +
      'hoy lo tenés apagado, «Modalidades» y «Material» no se ofrecen para restaurar. La fila ' +
      'no podía avisarte: dice «2 elementos». Volver a publicarlo se hace desde el formulario, ' +
      'donde está la casilla que dice qué hace.',
    donde: 'Menú «⋯» de cada fila del listado → «Historial».',
  },
  {
    id: 'historial-no-publica-a-ciegas',
    fecha: '2026-09-08',
    version: '1.10.0',
    titulo: 'El historial ya no puede publicar una actividad a medio cargar',
    detalle:
      'Restaurar un dato viejo revisa antes que la actividad no quede incompleta. Si lo que ' +
      'traés de vuelta la dejaría sin algo que hace falta para publicar —restaurar «Estado: ' +
      'publicado» cuando falta la sede, por ejemplo—, no lo escribe y te dice qué le falta. En ' +
      'la guía está qué frena y qué no.',
    donde: 'Menú «⋯» de cada fila del listado → «Historial».',
  },
  {
    id: 'opciones-para-sumarse',
    fecha: '2026-09-08',
    version: '1.10.0',
    titulo: 'Un ciclo puede tener varias opciones de horario',
    detalle:
      'Si el mismo club se da los martes y los jueves y cada persona va a uno solo, ahora se ' +
      'carga así: en «Encuentros» agregás las opciones («Martes 19 h») y cada encuentro dice de ' +
      'cuál es. La página los muestra agrupados, cada evento del calendario lleva el nombre de ' +
      'su opción, y los encuentros se numeran dentro de la suya: el segundo de los martes es el ' +
      '2, no el 3.',
    donde: 'Pestaña «Encuentros», arriba de la lista. Aparece cuando tildás «es un ciclo».',
  },
  {
    id: 'recargar-cuando-algo-no-carga',
    fecha: '2026-09-07',
    version: '1.9.0',
    titulo: 'Si algo del panel no carga, ahora te dice que recargues',
    /*
     * **La frase del borrador va acotada, y usa la constante** — lo cobró el
     * `auditor-privacidad` sobre la primera versión de esta entrada, que decía «en
     * cualquier parte del panel… lo que estabas cargando no se pierde». El
     * autoguardado existe **solo cargando una actividad**: el formulario de
     * **reportes** no lo tiene, y es el origen de B-191 («reporté algo y todo lo
     * que escribí se borró»). Prometerlo en general es falso justo ahí.
     *
     * Y se **importa** en vez de repetirse: dos derivaciones del mismo texto es la
     * clase de B-88, y la copia de acá no la alcanzaría ninguno de los dos tests
     * que cuidan la promesa.
     */
    detalle:
      'Cuando dejás el panel abierto y mientras tanto se publica una versión nueva, algunas ' +
      'partes pueden dejar de cargar —subir una imagen, por ejemplo— porque el navegador tiene ' +
      'la página vieja. Antes decía «no se pudo subir la imagen, volvé a intentar», que no ' +
      'servía: ahora te lo explica y te pone un botón para recargar. Si estabas cargando una ' +
      'actividad:' +
      PROMESA_DEL_BORRADOR,
    donde: 'En cualquier parte del panel, y en el aviso de arriba cuando hay una versión nueva.',
  },
  {
    id: 'monto-del-arancel',
    fecha: '2026-09-07',
    version: '1.9.0',
    titulo: 'Podés cargar el precio del arancel',
    detalle:
      'Cuando el arancel se paga aparece un campo «Monto». Cargalo en pesos y sin centavos ' +
      '(15000) y se publica como «$15.000» al lado del arancel: en el listado, en la página de ' +
      'la actividad, en el evento del calendario y en el texto para redes. Google también lo ' +
      'muestra como precio en el resultado de búsqueda. Es opcional, y con «Gratis» o «A la ' +
      'gorra» no aparece.',
    donde: 'Formulario, pestaña «Arancel e inscripción».',
  },
  {
    id: 'formulario-en-pestanias',
    fecha: '2026-09-07',
    version: '1.9.0',
    titulo: 'El formulario de carga ahora está en pestañas',
    detalle:
      'Era una sola columna muy larga: ahora arriba hay nueve solapas —Qué es, Encuentros, Dónde, ' +
      'Quién, Arancel e inscripción, Material, Opcional, Difusión y Vista previa— y se ve una a la ' +
      'vez. No se pierde nada al cambiar de pestaña: se guarda todo junto con los botones de ' +
      'abajo, que siguen fijos. Y si a una pestaña le falta algo para publicar, la solapa lo dice ' +
      'con un número al lado del nombre.',
    donde: 'Formulario de carga, la fila de solapas de arriba.',
  },
  {
    id: 'filtros-de-etiquetas-y-destacadas',
    fecha: '2026-09-07',
    version: '1.9.0',
    titulo: 'Podés filtrar el listado por etiquetas y por destacadas',
    detalle:
      'Abriendo «Filtros» hay dos cosas nuevas. «Destacada» tiene tres opciones, y la más útil es ' +
      '«Solo no destacadas»: sirve para repasar qué está publicado y todavía no destacaste. Y ' +
      'abajo aparecen las etiquetas como botones, con cuántas actividades tiene cada una: podés ' +
      'prender varias a la vez y muestra las que tengan alguna de ellas.',
    donde: 'La pantalla de Actividades, detrás del botón «Filtros».',
  },
  {
    id: 'aviso-foto-rotada',
    fecha: '2026-09-07',
    version: '1.9.0',
    titulo: 'El panel te avisa si una foto viene rotada',
    detalle:
      'Las fotos sacadas con el teléfono de costado traen adentro una marca que dice para qué ' +
      'lado va, y el sitio no la usa: se publican como las vio la cámara. Ahora, si subís una ' +
      'que trae esa marca, el panel te lo dice ahí mismo, debajo de la fila. No es un error y la ' +
      'foto se sube igual: la foto se publica tal cual la ves en el panel, así que si quedó ' +
      'acostada, rotala en el teléfono y volvé a subirla.',
    donde: 'Formulario, sección «Qué es» — el cargador de imágenes, debajo de la fila que subiste.',
  },
  {
    id: 'describir-la-portada-ya-no-frena',
    fecha: '2026-09-07',
    version: '1.9.0',
    titulo: 'Describir la portada volvió a ser opcional',
    detalle:
      'El campo «Qué se ve en la portada» sigue estando y conviene completarlo —lo lee quien usa ' +
      'un lector de pantalla— pero ya no te frena para publicar. Si lo dejás vacío, la página ' +
      'usa «Imagen de» más el título, como antes. Reemplaza a la novedad de tres días atrás, que ' +
      'decía que hacía falta.',
    donde: 'Formulario, sección «Qué es» — la fila de la portada, en el cargador de imágenes.',
  },
  {
    id: 'slug-fijo-para-siempre',
    fecha: '2026-09-04',
    version: '1.9.0',
    titulo: 'La dirección web queda fija desde la primera vez que se publica',
    detalle:
      'Antes, si pasabas una actividad publicada a borrador, la dirección volvía a ser ' +
      'editable — y cambiarla rompía el link que ya estaba en Instagram y en Google. Ahora ' +
      'queda fija desde la primera publicación, aunque después la despubliques, y el ' +
      '«Historial» tampoco la ofrece para restaurar. Una actividad que nunca se publicó se ' +
      'sigue pudiendo cambiar sin problema.',
    donde: 'Formulario, sección «Qué es» — el campo de la dirección web.',
  },
  {
    id: 'describir-la-portada',
    fecha: '2026-09-04',
    version: '1.9.0',
    /*
     * **Quedó falsa tres días después y no se reescribe: se reenvía.** El
     * 2026-09-07 el dueño sacó el bloqueo, y hay una entrada nueva arriba que lo
     * dice. Esta lista es un historial —el `id` es la marca de «hasta acá leí» de
     * cada navegador—, así que reescribir una entrada vieja le cambiaría el pasado
     * a quien ya la leyó. Lo único que se le agrega es el aviso al final del
     * `detalle`, y a cambio se le saca la frase que explicaba **cuándo** era
     * obligatorio, que es la que describe una regla que ya no existe. El tope de
     * 420 caracteres del propio `tests/novedades.test.ts` forzó elegir una de las
     * dos, y se quedó la vigente.
     */
    titulo: 'La portada ahora se describe a mano, y hace falta para publicar',
    detalle:
      'Debajo del epígrafe de la portada hay un campo nuevo: «Qué se ve en la portada». Ese ' +
      'texto no se muestra en pantalla — lo lee quien usa un lector de pantalla y lo usa Google ' +
      'cuando la imagen no carga. Antes se usaba el título de la actividad, que casi nunca ' +
      'describe la imagen. Se pide solo en la portada, no en las otras tres. ' +
      '(07/09: el campo sigue estando, pero ya no hace falta para publicar.)',
    donde: 'Formulario, sección «Qué es» — la fila de la portada, en el cargador de imágenes.',
  },
  {
    id: 'listado-en-grilla',
    fecha: '2026-09-03',
    version: '1.9.0',
    titulo: 'El listado ahora usa toda la pantalla, con las actividades en tarjetas',
    detalle:
      'Antes las actividades salían una debajo de la otra en una columna angosta, así que en una ' +
      'computadora se veían seis y había que bajar mucho. Ahora se acomodan en tarjetas, de dos a ' +
      'cuatro por fila según lo ancha que sea la pantalla. En el teléfono se ve igual que antes. Y ' +
      'cada tarjeta dice dos cosas nuevas: si es presencial o virtual, y el arancel — que se podían ' +
      'filtrar pero después no se veían.',
    donde: 'La pantalla de Actividades, la primera que se abre.',
  },
  {
    id: 'copia-con-titulo-legitimo-se-publica',
    fecha: '2026-09-03',
    titulo: 'Un título que termina en «copia» ya se puede publicar',
    detalle:
      'Si tu actividad se llama de verdad algo que termina en esa palabra —«Taller de copia»— antes ' +
      'el panel te la frenaba igual que a una copia recién hecha, y no había forma de seguir salvo ' +
      'cambiarle el título. Ahora distingue: solo frena mientras la actividad todavía tenga las dos ' +
      'marcas que le pone duplicar, el «(copia)» del título y la dirección terminada en «-copia».',
    donde: 'Formulario, al pasar una actividad a «publicado».',
  },
  {
    id: 'taxonomia-aprobada-por-reuso',
    fecha: '2026-09-03',
    titulo: 'Si la otra cuenta escribe una etiqueta que estaba esperando, queda aprobada',
    detalle:
      'Que dos personas escriban la misma palabra por separado es buena señal de que la palabra ' +
      'existe. Ahora esa etiqueta se aprueba sola y queda marcada «la usaron las dos cuentas», para ' +
      'que se note que no la revisó nadie: si las dos repitieron el mismo error de tipeo, se ' +
      'renombra o se borra igual que cualquier otra. Y hay un botón «Ya la miré» para confirmarla.',
    donde: 'Panel → Opciones.',
  },
  {
    id: 'estadisticas-sedes-repetidas',
    fecha: '2026-09-03',
    titulo: 'El catálogo te dice si estás repitiendo sedes',
    detalle:
      'Un número nuevo cuenta cuántas de las actividades con lugar cargado están en una sede que ' +
      'también usa otra, y nombra las tres más repetidas. Sirve para decidir algo que estaba ' +
      'trabado por falta de dato: si conviene poder reusar una sede en vez de volver a cargarla ' +
      'entera cada vez.',
    donde: 'Panel → Estadísticas → El catálogo.',
  },
  {
    id: 'ayuda-por-seccion-del-formulario',
    fecha: '2026-09-03',
    titulo: 'Cada sección del formulario tiene su «?» al lado del título',
    detalle:
      'Antes la ayuda se abría desde el botón del encabezado y había que buscar el capítulo. Ahora ' +
      'cada sección tiene un «?» que abre la guía justo en lo suyo. Y esos capítulos ahora dicen ' +
      'tres cosas: para qué es la sección, qué sale de ahí al sitio y al calendario, y un ejemplo ' +
      'concreto — como cargar una feria de tres días seguidos.',
    donde: 'Formulario, al lado del título de cada sección.',
  },
  {
    id: 'calendario-y-tablero-mas-anchos',
    fecha: '2026-09-03',
    titulo: 'El calendario y las estadísticas usan toda la pantalla',
    detalle:
      'En una computadora, esas dos pantallas quedaban encajadas en una columna angosta: el mes ' +
      'no entraba y los números había que mirarlos de a uno. Ahora se ensanchan y los bloques se ' +
      'acomodan de a dos. El formulario y el listado no cambian: ahí una columna angosta se lee ' +
      'mejor. En el teléfono no cambia nada.',
    donde: 'Panel → Calendario, y Panel → Estadísticas.',
  },
  {
    id: 'destacada-se-ve-en-el-listado',
    fecha: '2026-09-03',
    titulo: 'El listado ahora te dice cuáles marcaste como destacadas',
    detalle:
      '«Destacada» se prende en el acordeón «Opcional» del formulario y decide que la actividad ' +
      'aparezca arriba en el sitio, pero desde el listado no había forma de saber cuáles lo ' +
      'estaban: había que abrirlas de a una. Ahora la fila lo dice, al lado de «Cupo completo» y ' +
      '«Sin flyer».',
    donde: 'Panel → Listado, a la derecha de cada fila.',
  },
  {
    id: 'una-sola-forma-de-nombrar-las-modalidades',
    fecha: '2026-09-03',
    titulo: 'El formulario y los filtros llaman igual a las formas de cursar',
    detalle:
      'En el formulario, la opción que decía «Híbrido» ahora dice «Presencial y virtual», que es ' +
      'como ya la nombraban el filtro del listado, el sitio y el evento del calendario. Es el mismo ' +
      'valor de siempre: no hay que volver a cargar nada.',
    donde: 'Formulario, sección «Dónde» — el desplegable de cada forma de cursar.',
  },
  {
    id: 'abrir-link-corto-de-maps',
    fecha: '2026-09-03',
    titulo: 'El link corto de Maps ahora se abre desde el mismo campo',
    detalle:
      'Cuando pegás el link del botón «Compartir» de Maps (el que empieza con maps.app.goo.gl), ' +
      'el panel te sigue diciendo que no trae la ubicación adentro — pero ahora aparece al lado un ' +
      'botón «Abrir el link» que lo abre en otra pestaña. De ahí copiás el link largo de la barra ' +
      'de direcciones y lo pegás. Antes había que abrirlo a mano.',
    donde: 'Formulario, sección «Dónde» — el campo del punto exacto en el mapa.',
  },
  {
    id: 'motivo-al-fallar-una-imagen',
    fecha: '2026-09-03',
    version: '1.8.0',
    titulo: 'Si una imagen no se puede subir, ahora te dice por qué',
    detalle:
      'Antes, cuando fallaba subir una imagen, siempre decía «fijate la conexión» —aunque el ' +
      'problema fuera otro—. Ahora distingue: si venció la sesión te dice que vuelvas a entrar, ' +
      'si se llenó el espacio lo dice, y si es un corte de conexión también. Con un código raro, ' +
      'lo muestra para que lo puedas reportar.',
    donde: 'Formulario, sección «Qué es» — el cargador de imágenes.',
  },
  {
    id: 'reportes-solo-abiertos',
    fecha: '2026-09-03',
    version: '1.7.0',
    titulo: 'La pantalla de Reportes ahora muestra solo los abiertos',
    detalle:
      'Antes quedaban ahí todos los reportes que se cargaron alguna vez. Cada uno tiene un botón ' +
      '«Marcar resuelto» — y «Reabrir» si te equivocaste — que lo saca de la lista. Si necesitás ' +
      'ver los que ya se resolvieron, activá «Ver resueltos» arriba de la lista.',
    donde: 'Panel → Reportar algo → Últimos reportes.',
  },
  {
    id: 'historial-restaurar-campo',
    fecha: '2026-09-03',
    version: '1.7.0',
    titulo: 'Podés recuperar un campo que se pisó por error, desde «Historial»',
    detalle:
      'Cada edición que cambia algo en una actividad queda guardada. Si alguien pisó una ' +
      'descripción larga sin querer, entrá al menú «⋯» de esa actividad, elegí «Historial» y ' +
      'restaurá el campo que quieras: no hace falta volver todo el formulario para atrás, solo lo ' +
      'que se perdió. Antes de traerlo de vuelta te lo confirma.',
    donde: 'Panel → Listado → menú «⋯» de una actividad → Historial.',
  },
  {
    id: 'tablero-con-pestanias',
    fecha: '2026-09-03',
    version: '1.6.0',
    titulo: 'El tablero de estadísticas ahora tiene pestañas, y una sobre el sitio público',
    detalle:
      'Antes era una sola página larga. Ahora se divide en dos: «El catálogo», con lo que ya ' +
      'mirabas —qué conviene revisar, qué está publicado y qué falta—, y «El sitio público», ' +
      'nueva, para ver cómo se usa la web. Esa segunda todavía no muestra números: la medición ' +
      'empezó hace pocos días y hay que esperar a que se junten datos.',
    donde: 'Panel → Estadísticas.',
  },
  {
    id: 'plataforma-a-confirmar',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'Si todavía no sabés por dónde va a ser el encuentro virtual, ya podés decirlo',
    detalle:
      'La plataforma era obligatoria para lo virtual, y a veces todavía no está decidido si va a ' +
      'ser Zoom, Meet u otra. Ahora el desplegable tiene una opción «A confirmar»: el sitio publica ' +
      '"Online, plataforma a confirmar" en vez de inventar un nombre.',
    donde: 'Formulario, sección «Dónde», campo Plataforma.',
  },
  {
    id: 'material-duplicar-y-contador',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'El material ahora se puede duplicar, y te dice cuántos cargaste',
    detalle:
      'La sección de material no tenía botón «Duplicar» ni contador, a diferencia del resto de las ' +
      'listas del formulario (encuentros, formas de cursar). Ahora sí: para un club de lectura con ' +
      'ocho lecturas parecidas, duplicar una fila y cambiar el título es más rápido que cargarla de cero.',
    donde: 'Formulario, sección «Material».',
  },
  {
    id: 'errores-de-galeria-y-encuentros-al-lado',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'El flyer y los encuentros también te marcan el error en la fila',
    detalle:
      'Misma mejora que ya tenía el material (más abajo): si una imagen quedó con una dirección ' +
      'inválida, o un encuentro con la fecha vacía, ahora se marca en rojo al lado del campo y no ' +
      'solo en la barra de abajo, y al intentar guardar te lleva hasta ahí.',
    donde: 'Formulario, secciones «Qué es» (el flyer) y «Encuentros».',
  },
  {
    id: 'evento-borrado-a-mano-vuelve',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'Si borrás un encuentro desde Google Calendar, vuelve al guardar la actividad',
    detalle:
      'El calendario es un espejo de lo que cargás acá, así que borrar un encuentro allá no era ' +
      'una forma de sacarlo — pero hasta ahora ese encuentro quedaba afuera del calendario para ' +
      'siempre, incluso después de editar la actividad. Ahora vuelve solo en el próximo guardado, ' +
      'con sus recordatorios. Para saltear un encuentro de verdad, marcalo como cancelado acá.',
    donde: 'No hay nada que hacer en el panel: pasa al guardar la actividad.',
  },
  {
    id: 'errores-del-material-al-lado',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'El material que falta ahora te lo marca en la fila, no solo abajo',
    detalle:
      'Si cargaste dos lecturas y una quedó sin título, antes la barra de abajo decía «Título del ' +
      'material» y no decía cuál de las dos. Ahora queda marcado en rojo al lado del campo, como ' +
      'el resto del formulario, y al intentar guardar te lleva hasta ahí.',
    donde: 'Formulario, sección «Material».',
  },
  {
    id: 'aviso-de-opcion-que-no-quedo',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'Si una opción nueva no llega a la lista, ahora te enterás',
    detalle:
      'Cuando escribís una opción que no existía —un barrio, un arancel, una etiqueta— se guarda ' +
      'en un segundo paso, después de la actividad, y ese paso puede fallar solo. Hasta ahora el ' +
      'guardado se veía perfecto igual. Ahora aparece un aviso arriba que dice qué opción no ' +
      'quedó, con un botón para ir a «Opciones» y crearla en un clic.',
    donde: 'Arriba del listado, al volver de guardar una actividad.',
  },
  {
    id: 'coordenadas-con-coma',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'Pegar coordenadas con coma ya te dice qué corregir',
    detalle:
      'Si pegabas «-34,5989, -58,4392» —con coma en lugar de punto, que es como las copia una ' +
      'computadora en español— el campo respondía que no parecía un link ni un par de ' +
      'coordenadas, y no era cierto. Ahora dice que el problema es la coma y te muestra cómo se ' +
      'escribe. Se sigue rechazando: con comas no se sabe si son dos números o cuatro.',
    donde: 'Formulario, sección «Dónde» — «Punto exacto en el mapa».',  },
  {
    id: 'las-imagenes-se-alivianan-solas',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'Ya no hace falta alivianar una imagen antes de subirla',
    detalle:
      'Cuando subís un archivo tuyo, unos segundos después el servidor lo vuelve a guardar más ' +
      'liviano y le prepara una versión chica para la cartelera. El que más cambia es el PNG: uno ' +
      'de los que ya estaban cargados pesaba treinta veces más de lo necesario. Los flyers que ' +
      'salen de Instagram quedan igual, porque ya vienen bien.',
    donde: 'Formulario, sección «Qué es» — el cargador de imágenes. No hay nada que tocar.',
  },
  {
    id: 'las-demas-imagenes-se-ven',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'Si cargás más de una imagen, ahora se ven todas',
    detalle:
      'La página de la actividad mostraba solo la portada, así que la segunda y la tercera no ' +
      'aparecían en ninguna parte. Ahora salen al final de la página, enteras y sin recortar. ' +
      'La portada no cambió: sigue arriba, y sigue siendo la del preview del link y la de la ' +
      'cartelera. A las otras solo las describe el epígrafe que les pongas.',
    donde: 'Formulario, sección «Qué es» — el cargador de imágenes.',
  },
  {
    id: 'sitio-con-dominio-propio',
    fecha: '2026-09-02',
    version: '1.6.0',
    titulo: 'El sitio ya tiene dirección propia, y Google puede encontrarlo',
    detalle:
      `La agenda vive en ${DOMINIO}. Cada actividad que publicás tiene ahí su propia página, ` +
      'con una dirección permanente que podés pegar en Instagram o mandar por WhatsApp: el ' +
      'preview sale con el flyer, el título y la fecha. Y hay una página nueva con todo lo que ' +
      'ya pasó, así que una actividad vieja nunca queda sin dirección.',
    donde: `En ${DOMINIO}. No hay nada que hacer en el panel: sale sola al publicar.`,
  },
  {
    id: 'cancelada-conserva-pagina',
    fecha: '2026-09-01',
    version: '1.6.0',
    titulo: 'Cancelar una actividad que ya se había publicado ya no borra su página',
    detalle:
      'Antes, cancelar una actividad publicada hacía que su página diera error para quien ' +
      'todavía tuviera el link. Ahora la página queda, con el aviso de que se canceló arriba de ' +
      'todo, sin el botón para anotarse y con las fechas a la vista. Sale del listado, de la ' +
      'búsqueda y de la cartelera: solo la ve quien ya tenía el link.',
    donde: 'Al poner el estado en «Cancelada», en la sección «Qué es».',
  },
  {
    id: 'link-reunion-dice-el-calendario',
    fecha: '2026-09-01',
    version: '1.6.0',
    titulo: 'La casilla del link de la reunión ahora dice a dónde sale de verdad',
    detalle:
      'Decía «Publicar el link en el sitio» y en la página de la actividad el link nunca ' +
      'apareció: esa página la indexa Google y una página indexada ya no se puede despublicar. ' +
      'Donde sí sale, y siempre salió, es en el evento del calendario público, y en ningún otro ' +
      'lado. La casilla ahora lo dice así. No cambió nada de lo que pasa al tildarla.',
    donde: 'Sección «Dónde», debajo del link del encuentro.',
  },
  {
    id: 'flyer-y-cartelera',
    fecha: '2026-09-01',
    version: '1.6.0',
    titulo: 'El flyer sale entero, y ahora hay una cartelera con todos',
    detalle:
      'La imagen de la actividad se muestra completa: antes se recortaba arriba y abajo, que es ' +
      'donde suelen estar el título y la fecha del flyer. Y el sitio tiene una página nueva, la ' +
      'cartelera, con los flyers de todo lo que viene, uno al lado del otro. La actividad que no ' +
      'tenga imagen se publica igual, pero ahí no aparece.',
    donde: 'Formulario, sección «Qué es» — el cargador de imágenes se mudó ahí',
  },
  {
    id: 'color-por-tipo-de-actividad',
    fecha: '2026-09-01',
    version: '1.6.0',
    titulo: 'Elegís de qué color escribe el sitio cada tipo de actividad',
    detalle:
      'En «Opciones», cada tipo de actividad tiene ahora un botón «Color» con doce tintas. El ' +
      'color se ve en el sitio, en la cajita que abre cada fila del listado, así que un taller y ' +
      'un club de lectura se distinguen de un vistazo. Si no elegís nada, sale solo del nombre ' +
      'del tipo.',
    donde: 'Botón «Opciones» arriba del listado, en «Tipo de actividad»',
  },
  {
    id: 'filtro-de-arancel-en-el-listado',
    fecha: '2026-09-01',
    version: '1.6.0',
    titulo: 'Podés filtrar el listado por arancel, y encontrar las gratis de una',
    detalle:
      'El botón «Filtros» tiene un desplegable nuevo de arancel, al lado de «Tipo». Contesta «¿qué ' +
      'tengo publicado que sea gratis?», que el buscador no podía: el arancel no es parte del texto ' +
      'que busca. «Gratis» y «A la gorra» aparecen primero, igual que en el sitio.',
    donde: 'Listado, botón «Filtros»',  },
  {
    id: 'varias-formas-de-cursar',
    fecha: '2026-08-28',
    version: '1.5.0',
    titulo: 'Una actividad puede tener varias formas de cursar, cada una con su lugar',
    detalle:
      '«Dónde» ahora es una lista, igual que los encuentros: agregás una fila por cada forma de ' +
      'cursar y cada una lleva su propia dirección o plataforma. Sirve para el club que se da ' +
      'presencial en la librería y también por videollamada. Cada fila tiene además un «desde» y ' +
      'un «hasta» opcionales, que por ahora quedan guardados para vos y no se publican.',
    donde: 'Formulario, sección «Dónde»',
  },
  {
    id: 'subir-imagenes-propias',
    fecha: '2026-08-28',
    version: '1.5.0',
    titulo: 'Ya podés subir tus propias imágenes, no solo pegar un link',
    detalle:
      'En «Opcional» hay un botón «Subir una imagen» al lado del campo donde se pega la ' +
      'dirección. Las dos formas conviven en la misma lista: JPG o PNG, hasta 3 MB cada una ' +
      'y hasta cuatro por actividad, y si el archivo pesa de más el panel te dice cuánto ' +
      'pesa y cuánto es el máximo. A las fotos se les quitan los datos ocultos que traen ' +
      '—entre ellos el lugar donde se sacaron— antes de subirlas.',
    donde: 'Formulario de actividad → sección «Opcional» → Imágenes',
  },
  {
    id: 'cierres-de-inscripcion-en-el-calendario',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'El calendario te avisa de las inscripciones que cierran',
    detalle:
      'La fecha de cierre aparece como un marcador en su día, en celeste y con borde punteado, ' +
      'así no se confunde con un encuentro. Y si una inscripción ya cerró y la actividad sigue ' +
      'publicada, sale un aviso arriba con el nombre y el día. Lo que marcaste como completo no ' +
      'aparece en ese aviso, porque no hay nada que hacer.',
    donde: 'Listado de actividades → botón «Calendario»',
  },
  {
    id: 'texto-para-redes',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'Ya no hace falta escribir el posteo a mano',
    detalle:
      'La sección «Texto para publicar» arma el texto con lo que cargaste y al final arroba a ' +
      'las cuentas de «Arrobar al publicar», más el Instagram del organizador y de quien está al ' +
      'frente, sin repetir la misma cuenta escrita distinto. Hay dos versiones: «Anuncio», con ' +
      'todas las fechas, y «Recordatorio», con el próximo encuentro. El link de la reunión no ' +
      'sale nunca.',
    donde: 'Formulario, sección «Texto para publicar»',
  },
  {
    id: 'correr-la-fecha-de-un-encuentro',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'Correr un encuentro de fecha ya no pide pelear con el almanaque',
    detalle:
      'Cada encuentro tiene cuatro botones —un día o una semana, adelante o atrás— que mueven el ' +
      'inicio y el fin juntos. Y si escribís la fecha a mano, abajo dice en qué día de la semana ' +
      'cae y cuánto dura, que era lo único que había que ir a mirar al calendario. Cambiar el ' +
      'inicio ya no obliga a corregir el fin.',
    donde: 'Formulario, sección «Encuentros»',
  },
  {
    id: 'duplicar-elegir-que-se-copia',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'Al duplicar podés elegir qué se copia',
    detalle:
      '«Duplicar» ahora pregunta antes: viene todo tildado, como hasta ahora, y destildás lo que ' +
      'sea de la edición anterior. Las notas internas de difusión y las cuentas a arrobar vienen ' +
      'destildadas: son trabajo de la otra edición y no se ven sin abrir el acordeón. Solo ' +
      'aparecen las casillas de lo que la actividad tiene cargado.',
    donde: 'Listado, menú «⋯» → «Duplicar»',
  },
  {
    id: 'cupo-completo',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'Ahora podés avisar que una actividad se llenó',
    detalle:
      'En el menú «⋯» del listado hay «Marcar cupo completo»: lo dice en el evento del calendario ' +
      'de cada encuentro, así que quien ya se había suscripto se entera sin que le avises. Es un ' +
      'toque, sin abrir el formulario. El contacto de inscripción no se esconde: queda a la vista ' +
      'con el cartel al lado, porque siempre hay quien quiere anotarse por si se cae alguien.',
    donde: 'Listado de actividades, menú «⋯» de cada fila',
  },
  {
    id: 'libro-presentado',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'En una presentación o una charla ya se carga el libro',
    detalle:
      'El título de la obra tiene su propio campo, así que no hace falta meterlo en la ' +
      'descripción: se muestra aparte, sale en el evento del calendario y quien busque el nombre ' +
      'del libro encuentra la actividad. El autor se completa solo si es distinto de la persona ' +
      'invitada.',
    donde: 'Formulario, sección «Quién»',
  },
  {
    id: 'galeria-de-imagenes',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'Una actividad puede tener varias imágenes',
    detalle:
      'Hasta cuatro, cada una con un epígrafe opcional, y una marcada como portada: esa es la que ' +
      'se ve al compartir el link. Se pegan direcciones de imágenes que ya estén publicadas en ' +
      'otro lado y se ven al momento de pegarlas. Subir fotos desde el dispositivo todavía no ' +
      'está.',
    donde: 'Formulario, sección «Opcional»',
  },
  {
    id: 'regenerar-no-borra-los-temas',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'Regenerar las fechas ya no borra los temas ni las lecturas',
    detalle:
      '«Generar N encuentros» recalcula solo las fechas: los temas, las lecturas y las ' +
      'cancelaciones que hayas cargado se conservan. Antes había que volver a tipear todo, que en ' +
      'un club de ocho encuentros era lo más caro de rehacer.',
    donde: 'Formulario, sección «Encuentros»',
  },
  {
    id: 'generador-dice-que-es-cada-campo',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'El generador de encuentros dice qué es cada campo',
    detalle:
      'Los dos campos de «Generar N encuentros» ahora se llaman «Cuántos encuentros» y «Cada ' +
      'cuántos días», y el texto de al lado aclara que 7 es una vez por semana y que para días ' +
      'seguidos —una feria de varias jornadas— va 1.',
    donde: 'Formulario, sección «Encuentros», botón «Generar N encuentros…»',
  },
  {
    id: 'tipo-libreria-a-la-calle',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'Hay un tipo nuevo: «Librería a la calle»',
    detalle:
      'Para cuando una librería saca los libros a la vereda, se instala en un bar o hace algo en ' +
      'la calle. Como «Feria», viene marcada como ciclo: cargá un encuentro por jornada.',
    donde: 'Formulario, campo «Tipo de actividad»',
  },
  {
    id: 'vista-previa-abierta',
    fecha: '2026-08-27',
    version: '1.3.0',
    titulo: 'La vista previa del evento está a la vista',
    detalle:
      'La sección del final del formulario arranca abierta: ahí se ve el título, la ubicación y ' +
      'el texto completo del evento tal como lo va a ver quien esté suscrito al calendario. Si la ' +
      'cerrás, queda cerrada la próxima vez.',
    donde: 'Formulario, sección «Vista previa del evento»',
  },
  {
    id: 'autoguardado-del-formulario',
    fecha: '2026-08-26',
    version: '1.2.0',
    titulo: 'El formulario se guarda solo mientras lo completás',
    detalle:
      'Lo que vas escribiendo queda guardado cada pocos segundos en el dispositivo que estés ' +
      'usando. Si se cierra la pantalla o te vas sin guardar, al volver a abrir la actividad te ' +
      'ofrece seguir desde ahí, con la fecha de lo último que quedó. Es de tu cuenta y se borra ' +
      'al salir. Al recuperarlo, las casillas que muestran un link quedan destildadas.',
    donde: 'Formulario de una actividad, en un aviso arriba de todo',
  },
  {
    id: 'borrador-sin-completar-todo',
    fecha: '2026-08-26',
    version: '1.2.0',
    titulo: 'Guardar borrador ya no te pide completar todo',
    detalle:
      'Ahora alcanza con el título para guardar una actividad a medias y seguirla otro día: el ' +
      'tipo, la descripción, quién la organiza, el arancel, la sede y los encuentros se piden ' +
      'recién cuando la publicás, que es cuando sale al calendario. Lo único que se sigue ' +
      'pidiendo siempre es la fecha de cada encuentro que hayas cargado.',
    donde: 'Botón «Guardar borrador», abajo del formulario',
  },
  {
    id: 'la-barra-dice-que-falta',
    fecha: '2026-08-26',
    version: '1.2.0',
    titulo: 'Cuando falta algo, la barra dice qué y te lleva hasta ahí',
    detalle:
      'Antes decía cuántos campos faltaban; ahora los nombra, y si son muchos nombra las ' +
      'secciones con la cantidad de cada una. Tocando un nombre se abre la sección —incluso si ' +
      'estaba cerrada— y baja hasta el campo. Y si el borrador se puede guardar pero le falta ' +
      'algo para publicarse, la barra lo avisa en gris sin frenar el guardado.',
    donde: 'Barra de abajo del formulario',
  },
  {
    id: 'etiquetas-nacen-aprobadas',
    fecha: '2026-08-25',
    version: '1.1.0',
    titulo: 'Una etiqueta nueva que creás ya la puede usar la otra cuenta enseguida',
    detalle:
      'Esto cambia lo que decía la novedad «Una etiqueta nueva que creás no le aparece a la otra ' +
      'persona hasta revisarla»: ya no hay que revisar nada. Lo que cargás con «Otro…» —un barrio, ' +
      'un arancel, una etiqueta— queda disponible para las dos cuentas en el momento. La revisión ' +
      'sigue existiendo por dentro para el día en que cargue gente de afuera; hoy no molesta a nadie.',
    donde: 'En cualquier desplegable con la opción «Otro…».',
  },
  {
    id: 'tipo-feria',
    fecha: '2026-08-25',
    version: '1.1.0',
    titulo: '«Feria» ya está en la lista de tipos de actividad',
    detalle:
      'Antes había que cargarla con «Otro…» y acordarse de tildar «es un ciclo» a mano. Ahora está ' +
      'entre las opciones de siempre y, al elegirla, nace marcada como ciclo: una feria dura varios ' +
      'días, así que va un encuentro por jornada. No pide tallerista ni abre la sección de material.',
    donde: 'Campo «Tipo», en la sección «Qué es».',
  },
  {
    id: 'material-mas-formatos',
    fecha: '2026-08-25',
    version: '1.1.0',
    titulo: 'El material acepta «durante el mes», newsletter y playlist',
    detalle:
      'La entrega ya no tiene que ser un instante: «Durante el mes» es para la lectura que se va ' +
      'repartiendo a lo largo del ciclo. Y se sumaron dos formatos que antes no entraban en ningún ' +
      'lado, newsletter y playlist. «Lectura» ahora se lee «Libro o lectura», que es lo mismo de ' +
      'siempre con el nombre más claro. Y en el evento, un ítem cargado como «Otro» ya no arrastra ' +
      'la palabra «Otro»: queda el título y cuándo llega.',
    donde: 'Sección «Material», en cada fila.',
  },
  {
    id: 'quien-cargo-cada-actividad',
    fecha: '2026-08-25',
    version: '1.1.0',
    titulo: 'El listado te dice cuáles cargó la otra cuenta',
    detalle:
      'Sí, en el panel se ven las actividades de las dos cuentas: es una sola agenda. Lo que faltaba ' +
      'era poder distinguirlas, y ahora las que no cargaste vos dicen «La cargó otra cuenta» debajo ' +
      'de la fecha. Lo tuyo no lleva marca, a propósito: si todo estuviera marcado, la marca no ' +
      'avisaría de nada.',
    donde: 'Debajo de la fecha, en cada fila del listado.',
  },
  {
    id: 'arrobar-varios-handles',
    fecha: '2026-08-25',
    version: '1.1.0',
    titulo: 'Ahora sí podés arrobar a más de una cuenta',
    detalle:
      'El campo «Arrobar al publicar» se comía la coma justo al escribirla, así que no había ' +
      'forma de cargar un segundo handle, y Enter intentaba guardar la actividad. Ahora cada ' +
      'cuenta queda como una etiqueta: Enter o coma la agrega, Backspace borra la última, y ' +
      'podés pegar una lista entera de una vez. La misma cuenta escrita distinto no entra dos ' +
      'veces.',
    donde: 'Sección «Difusión», campo «Arrobar al publicar».',
  },
  {
    id: 'desplegables-sin-slug-crudo',
    fecha: '2026-08-25',
    version: '1.1.0',
    titulo: 'Los desplegables ya no muestran el nombre en minúscula con guiones',
    detalle:
      'Al cargar un barrio o un lugar nuevo, el desplegable mostraba «villa-crespo (nueva)» en ' +
      'lugar de «Villa Crespo». Pasaba también al reabrir una actividad cuya etiqueta no había ' +
      'llegado a registrarse. Ahora se lee igual que en el evento del calendario.',
    donde: 'Cualquier desplegable con «Otro…»: arancel, tipo, barrio y plataforma.',
  },
  {
    id: 'administrar-las-opciones',
    fecha: '2026-08-25',
    version: '1.1.0',
    titulo: 'Ya podés arreglar, borrar y ordenar las opciones de los desplegables',
    detalle:
      'El botón «Opciones» abre las cinco listas que crecen solas —arancel, tipo, barrio, ' +
      'plataforma y etiquetas— con cuántas actividades usan cada una. Ahí podés renombrar una ' +
      'mal escrita o borrar la que sobra, sin tocar ninguna actividad. Ojo: renombrar cambia ' +
      'solo cómo se lee, así que NO corrige un typo ya guardado; para eso hay que borrar la ' +
      'mala y volver a elegir.',
    donde: 'Botón «Opciones», arriba del listado de actividades.',
  },
  {
    id: 'regenerar-encuentros-conserva-el-calendario',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'Volver a generar los encuentros ya no borra los eventos del calendario',
    detalle:
      'Si el ciclo se corre una semana, ahora podés volver a generar las fechas sin perder nada ' +
      'del calendario: los encuentros que ya estaban publicados se mueven de día en lugar de ' +
      'borrarse y crearse de nuevo, así que quien se suscribió los conserva con sus ' +
      'recordatorios. Los temas y las lecturas se siguen borrando, eso no cambió.',
    donde: 'Botón «Generar N encuentros…», en la sección Encuentros.',
  },
  {
    id: 'reintentar-reporte-fallido',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'Un reporte que no se pudo publicar ahora lo podés reintentar vos',
    detalle:
      'Cuando un bug o una sugerencia queda como «no se pudo publicar», aparece un botón para ' +
      'volver a intentarlo, sin pedirle nada a nadie. Conviene esperar un rato si acaba de ' +
      'fallar: casi siempre es algo que se está arreglando del otro lado.',
    donde: 'En «Reportar algo», en la lista de últimos reportes.',
  },
  {
    id: 'menu-y-ayuda-con-teclado',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'El menú «⋯» de cada actividad y la ayuda se manejan con el teclado',
    detalle:
      'En el menú de cada fila podés bajar y subir con las flechas y salir con Escape, y al ' +
      'salir volvés al mismo lugar del listado en vez de empezar de nuevo. La ventana de ayuda ' +
      'ya no te deja escaparte con Tab hacia el formulario de atrás.',
    donde: 'El botón «⋯» de cada actividad del listado, y el botón «Ayuda» del encabezado.',
  },
  {
    id: 'aviso-al-salir-sin-guardar',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'Si te vas de una actividad a medio cargar, ahora el panel te pregunta',
    detalle:
      'Antes, tocar «Volver», «Reportar algo», «Salir» o «Cancelar» con la actividad a medio ' +
      'llenar la descartaba sin decir nada, y cerrar la pestaña también. Ahora pregunta antes, ' +
      'y solo cuando hay algo escrito que se perdería.',
    donde: 'En cualquier botón que te saque del formulario, y al cerrar la pestaña.',
  },
  {
    id: 'destacar-llega-al-sitio',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'Destacar una actividad, o cambiarle la imagen, ahora sí se ve en el sitio',
    detalle:
      'Antes, los cambios que no tocan el calendario —destacar en la portada, la imagen, el ' +
      'título para buscar— se guardaban bien pero el sitio no se rehacía, así que no se veían ' +
      'hasta que editabas otra cosa. Ahora cualquier cambio que hagas pide la actualización del ' +
      'sitio, que tarda unos minutos.',
    donde: 'Casilla «Destacar en la portada» y campo de imagen, en el formulario.',
  },
  {
    id: 'sin-encuentros-duplicados',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'El calendario público ya no puede quedarse con dos veces el mismo encuentro',
    detalle:
      'Había dos formas de que un encuentro terminara publicado dos veces: editar una actividad ' +
      'justo después de publicarla, y un reintento interno del sistema. Las dos están cerradas. ' +
      'Si en el calendario ves un encuentro repetido de antes, hay que borrarlo a mano una vez.',
    donde: 'En el calendario público, y en la vista «Calendario» del panel.',
  },
  {
    id: 'cancelar-no-renumera',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'Cancelar un encuentro ya no le cambia el nombre a los demás',
    detalle:
      'Antes, cancelar el tercero de ocho hacía que el sexto pasara a decir «Encuentro 5 de 7» en ' +
      'el calendario de todos los que lo tenían agendado, sin que nada hubiera cambiado para ' +
      'ellos. Ahora cada encuentro conserva su número y en la serie queda un hueco, que es la ' +
      'forma de ver que ese día se canceló.',
    donde: 'Al tildar «cancelado» en un encuentro de un ciclo.',
  },
  {
    id: 'calendario-en-curso',
    fecha: '2026-08-24',
    version: '1.1.0',
    titulo: 'Una actividad que está empezando ahora ya no se te esconde en la lista',
    detalle:
      'Antes, un taller de 19 a 21 desaparecía de "lo que se viene" a las 19:01, justo cuando ' +
      'alguien podía necesitar abrirlo. Ahora sigue contando como próximo hasta que termina de ' +
      'verdad.',
    donde: 'En la lista, en el orden y en el filtro «con algo por venir».',
  },
  {
    id: 'vista-calendario',
    fecha: '2026-08-22',
    version: '1.1.0',
    titulo: 'Hay una vista calendario que te dice qué está publicado de verdad',
    detalle:
      'Muestra los encuentros día por día y, con un color por encuentro, si la gente ya lo ve en ' +
      'el calendario público. Lo más útil: avisa cuando un encuentro debería estar publicado y su ' +
      'evento no existe, algo que antes no se veía en ninguna pantalla. En el teléfono se ve como ' +
      'agenda, no como grilla.',
    donde: 'Botón «Calendario», arriba a la derecha del listado.',
  },
  {
    id: 'orden-y-filtros-del-listado',
    fecha: '2026-08-22',
    version: '1.1.0',
    titulo: 'El listado arranca por lo que se viene, y se puede filtrar',
    detalle:
      'Arriba está la actividad con el encuentro más próximo, no la última que tocaste, y cada ' +
      'fila dice cuándo es. Con el botón «Filtros» podés cruzar estado, tipo, modalidad, barrio y ' +
      'si le queda algo por venir. El orden de antes sigue disponible en «Ordenar por».',
    donde: 'En el listado de actividades.',
  },
  {
    id: 'version-en-el-pie',
    fecha: '2026-08-22',
    version: '1.0.1',
    titulo: 'Abajo de todo siempre dice qué versión del panel estás usando',
    detalle:
      'Y si hay una más nueva publicada, te lo avisa ahí con un botón para actualizar. ' +
      'Sirve para cuando algo no funciona: con ese número se puede saber exactamente qué ' +
      'versión estabas usando.',
    donde: 'Al pie de cualquier pantalla del panel.',
  },
  {
    id: 'medicion-del-uso',
    fecha: '2026-08-21',
    version: '1.0.0',
    titulo: 'El panel mide cómo se usa, para encontrar lo que molesta',
    detalle:
      'Queda registrado en qué pantalla se trabaja, qué campos dan error al guardar y cuánto ' +
      'tarda una carga. Es para descubrir qué está mal hecho antes de que alguien se enoje. ' +
      'No se guarda nada de lo que escribís, ni tu mail, ni quién sos: solo qué campo falló y ' +
      'cuántas veces. Te lo contamos porque corresponde, no porque haga falta tu permiso ' +
      'técnico.',
    donde: 'No se ve en ninguna pantalla: pasa de fondo.',
  },
  {
    id: 'reportar-desde-el-panel',
    fecha: '2026-08-21',
    version: '1.0.0',
    titulo: 'Podés reportar un problema o pedir algo sin salir del panel',
    detalle:
      'Cargás el problema y llega directo a la lista de pendientes del proyecto. Queda con la ' +
      'versión del panel que estabas usando, así se puede reproducir. Ojo: por ahora la ' +
      'respuesta no vuelve al panel, así que si es urgente, avisá también por otro lado.',
    donde: 'Botón «Reportar algo», arriba a la derecha.',
  },
  {
    id: 'historial-de-cambios',
    fecha: '2026-08-21',
    version: '1.0.0',
    titulo: 'Si pisás una descripción larga, ya no se pierde',
    detalle:
      'Cada vez que se edita una actividad se guarda cómo estaba antes. Se conservan las ' +
      'últimas veinte. Todavía no hay pantalla para verlas, así que si necesitás recuperar ' +
      'algo, pedilo: el dato está guardado.',
    donde: 'No se ve en ninguna pantalla todavía.',
  },
  {
    id: 'etiquetas-a-revisar',
    fecha: '2026-08-21',
    version: '1.0.0',
    titulo: 'Una etiqueta nueva que creás no le aparece a la otra persona hasta revisarla',
    detalle:
      'Cuando usás «Otro…» para agregar un barrio, un arancel o un tag, lo podés usar enseguida ' +
      'y queda marcado «(sin aprobar)». La otra cuenta no lo ve en su desplegable hasta que se ' +
      'revise. Es para que la lista no se llene de variantes de lo mismo escritas distinto.',
    donde: 'En cualquier desplegable con la opción «Otro…».',
  },
  {
    id: 'ayuda-y-novedades',
    fecha: '2026-08-21',
    titulo: 'Hay una guía del panel adentro del panel, y esta lista de novedades',
    detalle:
      'La guía explica para qué sirve cada sección y, sobre todo, las cosas que no se ven: qué ' +
      'queda fijo al publicar, qué se publica y qué no, qué pasa cuando cancelás un encuentro. ' +
      'Y esta lista te va a ir contando lo que cambie, así no hace falta que nadie te lo cuente.',
    donde: 'Botón «Ayuda», arriba a la derecha, en cualquier pantalla.',
  },
  {
    id: 'aviso-version-nueva',
    fecha: '2026-08-21',
    titulo: 'El panel te avisa cuando se actualizó mientras lo tenías abierto',
    detalle:
      'Si no estás cargando nada, se pone al día solo y no te molesta. Si estás en medio de un ' +
      'formulario, no se actualiza: te avisa arriba y espera a que guardes, porque actualizar en ' +
      'ese momento te borraría el trabajo.',
    donde: 'Aviso amarillo fijo arriba, cuando corresponde.',
  },
  {
    id: 'coordenadas-sede',
    fecha: '2026-08-21',
    titulo: 'Podés marcar el punto exacto del lugar en el mapa',
    detalle:
      'Buscás el lugar en Google Maps, pegás el link, y el evento del calendario abre el mapa ' +
      'justo ahí en vez de hacer que Google adivine por la dirección. Sirve para las librerías sin ' +
      'número claro y los lugares dentro de un predio. Los links cortos «maps.app.goo.gl» no ' +
      'sirven: hay que abrirlos y pegar el largo.',
    donde: 'Sección «Dónde», debajo de «Cómo llegar».',
  },
  {
    id: 'slug-copia-no-publica',
    fecha: '2026-08-21',
    titulo: 'Una copia ya no se puede publicar con la dirección web «-copia»',
    detalle:
      'La dirección web queda fija para siempre en el momento de publicar. Antes se podía publicar ' +
      'una copia sin corregirla y quedaba «…-copia» a la vista, sin arreglo. Ahora el panel no te ' +
      'deja publicar hasta que la cambies. Guardarla como borrador sigue funcionando igual.',
  },
  {
    id: 'vista-previa-evento',
    fecha: '2026-08-21',
    titulo: 'Podés ver cómo va a quedar el evento antes de publicarlo',
    detalle:
      'Elegís un encuentro y ves el título, la ubicación y el texto completo del evento, tal como ' +
      'los va a ver cualquiera que esté suscrito al calendario. No es una aproximación: si el link ' +
      'de la reunión no aparece ahí, no se publica.',
    donde: 'Última sección del formulario: «Vista previa del evento».',
  },
  {
    id: 'duplicar-actividad',
    fecha: '2026-08-21',
    titulo: 'Podés duplicar una actividad entera',
    detalle:
      'El ciclo del año pasado con otras fechas ya no se carga de cero: la copia trae los 30 y ' +
      'pico de campos, corre las fechas hacia adelante conservando el día de la semana y la hora, y ' +
      'arranca como borrador sin tocar el calendario ni el original. Revisá título, dirección web y ' +
      'fechas antes de publicar.',
    donde: 'Menú «⋯» de cada fila del listado.',
  },
  {
    id: 'arancel-obliga-elegir',
    fecha: '2026-08-21',
    titulo: 'El arancel ahora te obliga a elegir',
    detalle:
      'Antes venía puesto en «Gratis». Un taller pago que nadie corregía se publicaba como ' +
      'gratuito y la gente llegaba esperando no pagar. Ahora hay que elegirlo a mano: es un clic ' +
      'más por actividad.',
    donde: 'Sección «Arancel e inscripción».',
  },
  {
    id: 'link-reunion-casilla',
    fecha: '2026-08-21',
    titulo: 'La casilla «publicar el link de la reunión» ahora hace lo que dice',
    detalle:
      'Antes el link nunca se publicaba, la tildaras o no. Ahora, tildada, el link sale en el sitio ' +
      'y en el evento del calendario. Dejala destildada salvo que sea un encuentro abierto sin ' +
      'cupo: un link de reunión público lo puede usar cualquiera.',
    donde: 'Sección «Dónde», debajo del link del encuentro.',
  },
  {
    id: 'evento-completo',
    fecha: '2026-08-21',
    titulo: 'El evento del calendario ahora lleva toda la información que cargás',
    detalle:
      'Antes llevaba solo el título, la descripción y la calle. Ahora lleva la modalidad, la sede ' +
      'con el «cómo llegar» y el link al mapa, el arancel con sus notas, la inscripción, el ' +
      'material, el organizador y la bio. Sigue sin llevar tus notas internas, los links del ' +
      'material privado ni el link de la reunión (salvo que lo tildes).',
  },
  {
    id: 'mapa-direccion',
    fecha: '2026-08-21',
    titulo: 'La dirección del evento ahora abre bien el mapa',
    detalle:
      'Se mandaba solo la calle, sin barrio ni ciudad, y el mapa del evento podía aparecer en otra ' +
      'ciudad o no aparecer. Ahora va la dirección completa.',
  },
  {
    id: 'formulario-telefono',
    fecha: '2026-08-21',
    titulo: 'El formulario se puede cargar desde el teléfono',
    detalle:
      'Los campos ya no hacen zoom en el iPhone al tocarlos, los botones de guardar están siempre ' +
      'abajo a la vista, y lo que no entra a lo ancho se acomoda en una columna.',
  },
  {
    id: 'desplegables-placeholder',
    fecha: '2026-08-21',
    titulo: 'Los desplegables ya no parecen elegidos cuando no lo están',
    detalle:
      'El texto de ejemplo se veía igual a una opción ya elegida, así que al guardar saltaba «Elegí ' +
      'el arancel» sobre un formulario que parecía completo. Ahora los desplegables piden ' +
      'explícitamente que elijas.',
  },
];

/**
 * Novedades que esta persona todavía no vio.
 *
 * - Sin marca guardada (primera vez, o navegador nuevo) → todas son nuevas. Es
 *   lo que queremos: la primera vez el badge invita a leer la lista completa.
 * - Con una marca que ya no existe en la lista → **ninguna**. Es el lado
 *   prudente del error: si alguien borra una entrada vieja que era la marca de
 *   otra persona, preferimos no avisar de nada antes que gritarle "12
 *   novedades" a quien ya las leyó. Un aviso falso repetido se aprende a
 *   ignorar, y ahí el mecanismo entero deja de servir.
 */
export function novedadesNoLeidas(lista: Novedad[], visto: string | null): Novedad[] {
  if (!visto) return lista;
  const i = lista.findIndex((n) => n.id === visto);
  return i === -1 ? [] : lista.slice(0, i);
}

/**
 * Guarda hasta dónde leyó. Si el navegador no deja guardar, no pasa nada grave:
 * el badge va a volver a aparecer en la próxima visita. Preferimos eso a que
 * el panel se caiga por una novedad.
 */
export function guardarVisto(id: string): void {
  try {
    window.localStorage.setItem(CLAVE_VISTO, id);
  } catch {
    // Sin lugar donde guardar; el aviso reaparece y no se rompe nada.
  }
}

/**
 * `'2026-08-21'` → `'21 de agosto de 2026'`.
 *
 * Se formatea con las partes del texto y **no** con `new Date(...)`: esa cadena
 * se interpreta como medianoche UTC y, mostrada en la zona del proyecto, retro-
 * cede un día — el 21 se ve como 20. Es la misma trampa de los eventos corridos
 * tres horas, en chiquito.
 */
export function fechaLegible(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  const nombre = nombreDeMes(mes!);
  if (!anio || !dia || !nombre) return fecha;
  return `${Number(dia)} de ${nombre} de ${anio}`;
}
