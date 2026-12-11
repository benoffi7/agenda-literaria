/**
 * Contenido de la ayuda del panel (B-60, D-61, D-62).
 *
 * Hay dos personas cargando actividades: quien pidió el panel, que sabe por qué
 * cada cosa es como es, y quien no participó de ninguna de esas decisiones. Esto
 * es para la segunda.
 *
 * **Es data, no componentes.** El texto vive acá y no repartido en JSX por tres
 * archivos, por dos razones:
 *
 * 1. Se puede testear. `tests/ayuda.test.ts` exige que estén cubiertos los seis
 *    comportamientos que no se pueden deshacer, que cada sección del formulario
 *    tenga su capítulo, que el texto no tenga jerga de programación, y que cada
 *    aviso siga atado a un test de comportamiento que corre (ver abajo).
 * 2. Se puede actualizar sin leer código de UI: quien agrega una funcionalidad
 *    edita un array de textos.
 *
 * **Qué NO va acá:** la ayuda corta de un campo puntual. Eso ya vive en la prop
 * `ayuda` de `Campo` ("Es público. Usá un contacto de trabajo…"), al lado del
 * campo, que es donde sirve. Acá va el *para qué* de cada sección y lo que pasa
 * sin que se vea.
 *
 * Tono: le habla a alguien que organiza actividades literarias. Sin referencias
 * a secciones de documentos, sin nombres de archivos, sin jerga.
 *
 * ── Por qué cada aviso nombra un test (B-63) ────────────────────────────────
 *
 * Los tests de arriba verifican que el texto **esté**. Ninguno puede verificar
 * que el texto sea **cierto**: el día que cancelar un encuentro deje de sacarlo
 * del calendario, la guía va a seguir diciendo que lo saca y todo va a estar en
 * verde. Y una ayuda que miente es peor que no tener ayuda, porque la gente
 * toma decisiones que no se deshacen leyéndola.
 *
 * De ahí el campo `atadoA`: cada aviso nombra los tests de comportamiento que
 * fijan lo que afirma. No es una cita decorativa —`tests/ayuda.test.ts` abre
 * cada uno de esos archivos y exige que el `it` exista con ese nombre exacto,
 * que no esté saltado y que ninguno de sus `describe` lo apague—, así que
 * borrar, renombrar o saltear el test que sostiene un aviso pone el test de la
 * guía en rojo nombrando qué vínculo se cortó. El nombre del test **no sale a
 * la pantalla**: es data para el test, y hay un chequeo que lo verifica.
 *
 * **Lo que el vínculo NO puede verificar, y hay que saberlo:** que el `it`
 * atado afirme de verdad lo que el aviso dice. El vínculo prueba que sigue
 * habiendo un test con ese nombre corriendo; que su cuerpo no se haya vaciado
 * lo sostiene el mismo `it` (si dejara de afirmar, fallaría) y la review. Y
 * cubre un aviso por sus afirmaciones **atadas**: una frase suelta del texto,
 * sin `it` que la fije, sigue pudiendo mentir. Las que quedaron así están
 * anotadas en B-63.
 */

/** Un comportamiento que no se ve, dentro de un capítulo. */
import { DOMINIO } from '@/lib/rutasPublicas';

export interface PuntoAyuda {
  texto: string;
  /** Se destaca: equivocarse acá cuesta caro o no se deshace. */
  cuidado?: boolean;
  /**
   * Tests de comportamiento que fijan lo que este punto afirma. Opcional acá
   * —en los avisos es obligatorio—, y se verifica igual cuando está.
   */
  atadoA?: VinculoTest[];
}

/**
 * Un test de comportamiento que fija lo que la guía afirma.
 *
 * `archivo` es la ruta desde la raíz del repo y tiene que entrar en la corrida
 * de `npm test`: bajo `tests/` y terminada en `.test.ts`. Los
 * `*.integracion.test.ts` **no** sirven: se saltean solos cuando no hay
 * emuladores, así que un vínculo ahí podría estar verde sin haber corrido nada.
 *
 * `it` es el nombre exacto del `it`, tal cual está escrito en el fuente.
 */
export interface VinculoTest {
  archivo: string;
  it: string;
}

export interface CapituloAyuda {
  id: string;
  titulo: string;
  /** Una frase: para qué sirve esta parte del panel. */
  paraQue: string;
  /**
   * B-62 — **qué sale de acá**: al sitio, al calendario, a ningún lado.
   *
   * Es la parte que no se adivina mirando la pantalla, y la que el dueño pidió
   * explícitamente («qué hace la sección, qué impacto tiene y un ejemplo»). Un
   * campo con un solo trabajo y no un punto más de la lista: así hay un lugar
   * donde el impacto **tiene** que estar escrito, en vez de quedar repartido
   * entre siete puntos o no estar.
   *
   * Obligatorio en los capítulos que explican una sección del formulario —los
   * que tienen `seccionFormulario`—, que son justo los que se abren desde el «?»
   * de al lado del título mientras alguien está cargando. `tests/ayuda.test.ts`
   * lo exige.
   */
  impacto?: string;
  /**
   * B-62 — **un caso concreto**, y es la parte que resuelve el reporte que
   * agrandó el ítem.
   *
   * Un segundo admin cargando una feria no entendió el generador de encuentros:
   * «no entiendo por qué hay 2 opciones… lo estoy probando en una feria que son
   * encuentros en varios días en mismos horarios». Lo que contesta eso es «una
   * feria de tres días: Cuántos encuentros 3, Cada cuántos días 1». Una
   * definición, no.
   *
   * Obligatorio junto con `impacto`, y por el mismo motivo.
   */
  ejemplo?: string;
  puntos: PuntoAyuda[];
  /**
   * Título exacto de la sección del formulario que explica este capítulo, si
   * explica una. `tests/ayuda.test.ts` lee el formulario y falla si aparece una
   * sección sin capítulo: así una funcionalidad nueva no puede quedar sin ayuda.
   */
  seccionFormulario?: string;
}

/** Lo que se hace mal una vez y no se puede deshacer. */
export interface AvisoAyuda {
  id: string;
  titulo: string;
  texto: string;
  /**
   * Los tests de comportamiento que fijan lo que este aviso afirma.
   * **Obligatorio**: `tests/ayuda.test.ts` falla si un aviso no ata ninguno.
   */
  atadoA: VinculoTest[];
}

/**
 * Los seis avisos que abren la guía. Están arriba de todo y no colapsados a
 * propósito: son los que, si nadie los cuenta, se descubren rompiendo algo.
 */
export const AVISOS: AvisoAyuda[] = [
  {
    id: 'slug-bloqueado',
    titulo: 'La dirección web queda fija cuando publicás',
    texto:
      'Cada actividad tiene su propia dirección en el sitio, que se arma sola con el título. ' +
      'Mientras la actividad esté en borrador la podés cambiar; en el momento en que la publicás ' +
      'queda fija para siempre. Cambiarla después rompe los links que ya circularon y hace que la ' +
      'actividad desaparezca de las búsquedas de Google. Revisá el título antes de publicar, porque ' +
      'de ahí sale la dirección. Por lo mismo, una copia recién hecha no se deja publicar mientras ' +
      'siga teniendo las dos marcas que le puso el panel: el «(copia)» del título y la dirección ' +
      'que termina en «-copia». En cuanto corregís cualquiera de las dos, te deja seguir. Si tu ' +
      'actividad se llama de verdad algo que termina en esa palabra, no te frena nada.',
    atadoA: [
      // Publicada, el título cambia y la dirección no.
      { archivo: 'tests/formulario-dominio.test.ts', it: 'con el slug bloqueado el título cambia y el slug no' },
      // Y la copia no se deja publicar mientras conserve la dirección «-copia».
      { archivo: 'tests/schema.test.ts', it: 'rechaza publicar con un slug que termina en -copia' },
      { archivo: 'tests/schema.test.ts', it: 'deja GUARDAR un borrador con ese slug' },
      // B-91 — y no frena un título legítimo que termina en esa palabra, que es
      // la mitad del aviso que antes era falsa.
      {
        archivo: 'tests/schema.test.ts',
        it: 'deja publicar un título legítimo que termina en «copia» (B-91)',
      },
    ],
  },
  {
    id: 'link-reunion',
    titulo: 'El link de la reunión sale al calendario, nunca a la página de la actividad',
    texto:
      'En una actividad virtual el link se guarda siempre, pero no se publica: se lo mandás a cada ' +
      'persona cuando se inscribe. Si tildás «Publicar el link en el calendario», sale en el evento ' +
      'del calendario público —donde lo ve quien está suscripto— y en ningún otro lado. En la ' +
      'página de la actividad no sale nunca, ni tildado: esa página la indexa Google y una página ' +
      'indexada no se despublica, mientras que un evento del calendario se borra. Si la actividad ' +
      'tiene cupo, publicarlo es dejar la puerta abierta: entra cualquiera, el cupo deja de ' +
      'significar algo y alguien puede arruinar el encuentro. Tildalo solo en encuentros abiertos, ' +
      'sin inscripción ni cupo.',
    atadoA: [
      // Se guarda y no se publica, salvo que la casilla esté tildada — en el
      // evento del calendario y en el sitio, que son las dos salidas.
      { archivo: 'tests/calendario.test.ts', it: 'el default es NO publicarlo' },
      { archivo: 'tests/calendario.test.ts', it: 'publica el link SOLO si urlPublica está en true' },
      { archivo: 'tests/toPublic.test.ts', it: 'por defecto no filtra el link de la reunión, solo la plataforma' },
      { archivo: 'tests/toPublic.test.ts', it: 'publica el link si urlPublica está en true' },
      // Y la mitad que la casilla ya no promete: en la página de detalle no sale
      // ni con la casilla tildada (D-139, y el texto corregido por D-158).
      {
        archivo: 'tests/salidas/06-pagina-de-detalle.test.ts',
        it: 'con `urlPublica: true` el link de la reunión TAMPOCO sale al detalle (D-139)',
      },
    ],
  },
  {
    id: 'interno',
    titulo: 'Lo que escribís en «Difusión» no sale nunca',
    texto:
      'La sección «Difusión» —a quién arrobar, notas internas— es tu cuaderno de trabajo: no aparece ' +
      'en el sitio, ni en el calendario, ni en el evento. Lo mismo vale para el material que dejás ' +
      'sin marcar como público: de ese se ve el título y el tipo, nunca el link. Si algo no tiene ' +
      'que verlo nadie de afuera, va en uno de esos dos lugares y en ningún otro.',
    atadoA: [
      // «Difusión» no sale ni al sitio ni al evento.
      { archivo: 'tests/toPublic.test.ts', it: 'no incluye difusion' },
      { archivo: 'tests/calendario.test.ts', it: 'no publica la difusión interna' },
      // Del material sin marcar como público se ve el título, nunca el link.
      { archivo: 'tests/toPublic.test.ts', it: 'un material privado conserva título y tipo pero pierde la URL' },
      { archivo: 'tests/calendario.test.ts', it: 'un material privado conserva título pero pierde la URL' },
    ],
  },
  {
    id: 'cancelar-encuentro',
    /*
     * B-98 — este aviso decía lo contrario hasta que entró B-98: «Cancelar un
     * encuentro saca su evento del calendario y conserva el encuentro acá», y
     * era verdad. Desde B-98 el evento **se queda** y avisa, que es justo la
     * lectura que el título viejo cuidaba de no sugerir. Estaba atado a los `it`
     * que fijaban el borrado, así que el cambio lo puso en rojo en el mismo
     * commit (B-63), que es para lo que existe el vínculo.
     */
    titulo: 'Cancelar un encuentro lo anuncia en el calendario: el evento dice «CANCELADO» y por qué',
    texto:
      'Al marcar un encuentro como cancelado, su evento no desaparece: se queda en el calendario ' +
      'de quien lo tenía agendado, con «CANCELADO» adelante del título y el motivo que escribas ' +
      'arriba de la descripción. Así la gente se entera, en vez de ver un hueco. El motivo es ' +
      'público y opcional: «se pasa al jueves 12» o «por falta de inscriptos» dicen cosas muy ' +
      'distintas. En la página del sitio el encuentro se ve tachado, con el mismo motivo. Si ' +
      'destildás la cancelación, el evento vuelve a estar como antes. Borrar el encuentro, en ' +
      'cambio, sí saca su evento del calendario: cancelar es un aviso, borrar es una corrección. ' +
      'Los demás encuentros no se tocan: el que era «Encuentro 6 de 8» sigue diciendo eso.',
    atadoA: [
      // Cancelar reescribe el evento de ESE encuentro, y solo el suyo: no lo borra.
      {
        archivo: 'tests/calendario.test.ts',
        it: 'cancelar el tercero de ocho actualiza solo el suyo, y no lo borra (B-98, B-84)',
      },
      // El cancelado conserva su número, y su evento lo dice.
      { archivo: 'tests/calendario.test.ts', it: 'el cancelado conserva su número, y su evento lo dice (B-98)' },
      // Destildar la cancelación deja el evento como estaba.
      {
        archivo: 'tests/calendario.test.ts',
        it: 'descancelar vuelve a poner el evento como estaba, con el mismo id (B-98)',
      },
      // Borrar la fila sí borra el evento.
      {
        archivo: 'tests/calendario.test.ts',
        it: 'borrar la fila de un encuentro sigue borrando su evento: borrar es una corrección (B-98)',
      },
      // Y los demás no se tocan: el 6 de 8 sigue diciendo eso.
      { archivo: 'tests/calendario.test.ts', it: 'el sexto sigue siendo "Encuentro 6 de 8" después de cancelar el tercero' },
      { archivo: 'tests/calendario.test.ts', it: 'el total no cambia por cancelar, así que ningún otro evento se toca' },
    ],
  },
  {
    id: 'borrador-borra-eventos',
    titulo: 'Pasar a borrador borra todos los eventos del calendario',
    texto:
      'Una actividad publicada tiene un evento por encuentro en el calendario. Si la pasás a ' +
      'borrador, a pendiente o a cancelada, todos esos eventos se borran. Si después la volvés a ' +
      'publicar se crean de nuevo, pero son eventos nuevos: quien se los había guardado o tenía un ' +
      'recordatorio, lo pierde. Para corregir un dato no hace falta despublicar: editás, guardás, y ' +
      'el calendario se actualiza solo.',
    atadoA: [
      // Borrador y cancelada borran los eventos de todos los encuentros.
      { archivo: 'tests/calendario.test.ts', it: 'pasar a borrador borra los ocho eventos' },
      { archivo: 'tests/calendario.test.ts', it: 'cancelar la actividad borra los ocho eventos' },
      // Al republicar se crean de nuevo: son eventos nuevos, no los de antes.
      { archivo: 'tests/calendario.test.ts', it: 'republicar vuelve a crear los eventos' },
      // Y corregir un dato con la actividad publicada actualiza, no recrea.
      { archivo: 'tests/calendario.test.ts', it: 'un cambio de título también propaga a todas' },
    ],
  },
  {
    id: 'calendario-espejo',
    titulo: 'El calendario es un espejo: no se edita ahí',
    texto:
      'Todo lo que se ve en el calendario público sale de este panel. Si entrás a Google Calendar y ' +
      'cambiás a mano una hora, un título o una dirección, ese cambio se pierde la próxima vez que ' +
      'se toque la actividad acá, sin avisar. Y si borrás un encuentro desde ahí, vuelve a aparecer ' +
      'la próxima vez que guardes la actividad. Lo que haya que cambiar, se cambia en el panel.',
    atadoA: [
      /*
       * Lo que se puede atar es la mitad verificable del aviso: cuando la
       * actividad se toca acá, el evento se reescribe entero con lo que dice el
       * panel —de ahí que el cambio hecho a mano se pierda—, y un solo cambio
       * de la actividad reescribe los eventos de sus ocho encuentros.
       *
       * La frase del borrado se agregó con B-125 y también es verificable: antes
       * de eso era **falsa al revés** —un evento borrado a mano no volvía nunca,
       * porque el id colgado hacía que cada edición reintentara actualizar un
       * evento inexistente— así que el aviso decía "el calendario es un espejo"
       * mientras el espejo tenía un agujero permanente.
       *
       * La otra mitad —que nada lee de vuelta del calendario— no tiene test que
       * la fije, porque no hay código que hacerlo fallar: está anotada en B-63.
       */
      { archivo: 'tests/calendario.test.ts', it: 'un cambio de sede propaga a las ocho sesiones del ciclo' },
      { archivo: 'tests/calendario.test.ts', it: 'un cambio de título también propaga a todas' },
      {
        archivo: 'tests/sincronizacion.test.ts',
        it: 'recrea el evento que faltaba y deja su id nuevo en el documento',
      },
    ],
  },
];

/**
 * Capítulos de la guía. El orden es el del recorrido real: primero cómo llega
 * una actividad a la gente, después el listado, después el formulario en el
 * mismo orden en que aparecen sus secciones.
 */
export const CAPITULOS: CapituloAyuda[] = [
  {
    id: 'flujo',
    titulo: 'Cómo llega una actividad a la gente',
    paraQue: 'El recorrido completo, desde que la cargás hasta que alguien se anota.',
    puntos: [
      {
        texto:
          'Todo se carga una sola vez y en un solo lugar: acá. De este panel salen el calendario ' +
          'público, al que la gente se suscribe, y el sitio donde la gente busca actividades.',
      },
      {
        texto:
          'Mientras el estado sea «borrador» o «pendiente» no la ve nadie. Podés dejarla a medio ' +
          'cargar y volver mañana.',
      },
      {
        texto:
          'Cuando la publicás, en el calendario aparece un evento por encuentro, casi en el momento.',
      },
      {
        texto:
          'En el sitio tarda unos minutos: la página se rehace sola cada tanto. Si no la ves ' +
          'aparecer al instante no está mal cargada, hay que esperar un rato.',
      },
      {
        texto:
          `El sitio ya está publicado en ${DOMINIO}, y Google puede encontrarlo: cada actividad ` +
          'que publicás tiene su propia dirección, permanente, con su fecha, su lugar y cómo ' +
          'anotarse. No hay que hacer nada para que aparezca — sale sola.',
      },
      {
        texto:
          '«Guardar borrador» te pide solo el título: podés guardar una actividad a medias y ' +
          'seguirla otro día. El tipo, la descripción, quién organiza, el arancel, el lugar y los ' +
          'encuentros se piden recién al publicar, porque son los datos que salen al calendario.',
      },
      {
        texto:
          'Con «Generar N encuentros» cargás las fechas de una vez: le decís cuántos ' +
          'encuentros y cada cuántos días. Siete es una vez por semana; para días seguidos, ' +
          'como una feria de tres jornadas, va uno. Recalcula solo las fechas: los temas, las ' +
          'lecturas y las cancelaciones que ya cargaste se conservan, y los encuentros que ya ' +
          'están en el calendario se mueven de fecha en lugar de borrarse y volver a crearse.',
      },
      {
        texto:
          'Lo único que se pide siempre, también en un borrador, es la fecha y la hora de cada ' +
          'encuentro que hayas agregado. Si no querés poner fechas todavía, borrá la fila del ' +
          'encuentro y agregala cuando las sepas.',
      },
      /*
       * B-181 — las opciones para sumarse. Va acá, entre el generador y el
       * autoguardado, porque es la otra pregunta de la sección «Encuentros»:
       * cuándo es esto. Y dice explícitamente **cuándo NO usarlas**: son para el
       * ciclo que se da en varios horarios, y la mayoría no lo hace.
       */
      {
        texto:
          'Si el mismo ciclo se da en varios horarios y cada persona va a uno solo —los martes ' +
          'a las 19 o los sábados a las 11—, eso son «opciones para sumarse» y no encuentros ' +
          'distintos. Las agregás arriba de la lista, con el nombre que la gente va a leer, y ' +
          'después cada encuentro dice de qué opción es. Si el ciclo tiene un solo horario, que ' +
          'es lo normal, no hace falta ninguna.',
      },
      {
        texto:
          'Con opciones cargadas, cada evento del calendario lleva el nombre de la suya y los ' +
          'encuentros se numeran dentro de su opción: el segundo de los martes es el 2. Al ' +
          'publicar se piden dos cosas: que cada opción tenga nombre y que ningún encuentro ' +
          'quede sin opción. Si borrás una opción, sus encuentros no se borran: quedan sin ' +
          'opción y hay que asignarles otra. En el nombre de la opción **no pongas el link ' +
          'de la reunión**: ese nombre se publica en la página y en el calendario, así que con ' +
          'un link de Meet, Zoom, Teams o Jitsi adentro no se puede publicar ni cancelar. En ' +
          'un borrador sí, que es donde no sale nada. El link va donde siempre, en «Dónde».',
      },
      {
        texto:
          'Mientras completás, el formulario se va guardando solo en el dispositivo que estés ' +
          'usando. Si se cierra la pantalla o te vas sin guardar, al volver a abrir la actividad ' +
          'te ofrece seguir desde ahí, y podés descartarlo. Eso queda en ese dispositivo: si ' +
          'cargabas desde el teléfono, no lo vas a encontrar en la computadora.',
      },
      {
        texto:
          'En «Qué es» podés cargar hasta cuatro imágenes: el flyer y, si querés, fotos del ' +
          'lugar o de ediciones anteriores. Una queda marcada como portada, y esa es la que va ' +
          'arriba de la página, la que se ve al compartir el link y la que aparece en la ' +
          'cartelera. Las demás se muestran al final de la página de la actividad. Se pueden ' +
          'pegar direcciones de imágenes que ya estén en otro lado, o subir un archivo desde el ' +
          'teléfono.',
      },
      {
        texto:
          'El epígrafe es lo que se muestra debajo de la foto, y es opcional. La portada tiene ' +
          'además un campo aparte, «Qué se ve en la portada», que también es opcional: ' +
          'ese texto no se muestra en pantalla, lo lee quien usa un lector de pantalla y lo usa ' +
          'Google cuando la imagen no carga. Se pide solo en la portada, que es la que se ' +
          'comparte; las otras no lo tienen, y para ellas el epígrafe es lo único que las ' +
          'describe.',
      },
      {
        texto:
          'Ese guardado automático es de tu cuenta: si otra persona entra con la suya en la misma ' +
          'computadora, no ve lo que dejaste a medias. Y al salir de la agenda se borra, así que ' +
          'en una computadora prestada conviene salir.',
      },
      {
        texto:
          'Cuando recuperás una carga sin terminar, las casillas de «mostrar el link sin ' +
          'inscribirse» —la de la reunión y las del material— quedan destildadas, y el aviso te lo ' +
          'dice. Es a propósito: lo que quedó guardado hace tres semanas no puede publicar un link ' +
          'por su cuenta. Si querías mostrarlo, volvé a tildarlo antes de publicar.',
        cuidado: true,
      },
      {
        texto:
          'Publicar y despublicar no es gratis para la gente: cada vez que despublicás, los eventos ' +
          'se borran del calendario de quien los tenía guardados.',
        cuidado: true,
      },
    ],
  },
  {
    id: 'listado',
    titulo: 'El listado de actividades',
    paraQue: 'La pantalla de entrada: están todas, las publicadas y las que son borrador.',
    puntos: [
      {
        texto:
          'El buscador ignora acentos y mayúsculas: escribiendo «cronica» encuentra «Crónica». Busca ' +
          'en el título, la descripción, el lugar, el barrio y los nombres; no en las fechas.',
      },
      {
        texto:
          'Arriba del panel hay un interruptor «PC / Celular», y cambia cómo se dibuja el ' +
          'formulario de carga. En «PC» va en pestañas y usa todo el ancho: los campos se ' +
          'acomodan en dos o tres columnas según la pantalla. En «Celular» va todo a lo largo, ' +
          'sin pestañas, y con las secciones que se abren y cierran. No se detecta por el ' +
          'aparato a propósito: hay quien prefiere las pestañas en el teléfono y quien prefiere ' +
          'todo a lo largo en la computadora, así que lo elegís vos. Queda guardado en ese ' +
          'navegador, así que si entrás desde otro aparato lo volvés a elegir ahí.',
      },
      {
        texto:
          'Al lado hay un segundo interruptor, «24 h / AM/PM», y decide cómo tipeás las horas ' +
          'de los encuentros. En «24 h» el campo es el del navegador y las horas van de 0 a 23, ' +
          'que es como sale en Argentina. En «AM/PM» el campo se parte en cuatro: la fecha, la ' +
          'hora de 1 a 12, los minutos y un desplegable AM o PM; abajo queda escrito lo que ' +
          'entendió («miércoles, 7 de octubre, 7:30 PM»), así que se puede verificar de un ' +
          'vistazo. Si tipeás la hora como venís de cargarla, en 24, también te entiende: ' +
          'ponés 20 y queda 8 con PM. El AM/PM que elegiste solo se cambia cuando la hora no ' +
          'deja lugar a dudas: 20 es de tarde sí o sí, pero si pusiste PM y escribís 10, se ' +
          'queda en las diez de la noche. Lo que no es ninguna hora —un 25 en la hora, un 75 ' +
          'en los minutos— no se adivina: el campo te lo marca en rojo y el encuentro queda sin ' +
          'fecha hasta que lo corrijas. ' +
          'Lo que se guarda es lo mismo en los dos casos: cambia cómo se escribe, no ' +
          'qué queda. Como el de arriba, queda guardado en ese navegador y desde otro aparato ' +
          'se elige de nuevo. Con el interruptor de la izquierda en «Celular» este queda ' +
          'apagado: ahí gana el selector de hora del teléfono, que es mejor que cuatro cajitas ' +
          'en una pantalla chica.',
      },
      {
        texto:
          'Cada fila tiene «Editar» y un menú «⋯» con «Marcar cupo completo», «Duplicar», ' +
          '«Historial» y «Borrar». Están en el menú, y no como botones sueltos, para que ' +
          '«Borrar» no quede pegado a «Editar» en el teléfono.',
      },
      {
        texto:
          'A la derecha de cada fila está el estado, y debajo los carteles de lo que se sale de lo ' +
          'común: «Destacada» si la marcaste para que aparezca arriba en el sitio, «Cupo completo» ' +
          'y «Sin flyer». Solo se muestra lo excepcional a propósito: si todas las filas llevaran ' +
          'carteles, dejarían de avisar. Las etiquetas no aparecen ahí —son muchas y empujarían el ' +
          'título en el teléfono—: se encuentran con el buscador y se administran desde «Opciones».',
      },
      {
        texto:
          '«Historial» lista lo que se guardó cada vez que alguien editó esa actividad, con la ' +
          'fecha y qué campos cambió. Sirve para recuperar un dato pisado por error —una ' +
          'descripción larga que alguien borró sin querer, por ejemplo—. Restaura de a un campo, ' +
          'nunca la actividad entera: así no se pierden los cambios que se hicieron después. Solo ' +
          'ofrece los campos que hoy siguen distintos de esa versión vieja, y antes de escribir ' +
          'pide confirmación.',
      },
      {
        texto:
          'La dirección web no se puede restaurar desde el historial una vez que la actividad está ' +
          'publicada: cambiarla rompería el link que ya está compartido e indexado.',
        cuidado: true,
      },
      {
        texto:
          'Y si todavía es borrador pero esa dirección vieja hoy la está usando otra actividad, ' +
          'tampoco: quedarían dos con el mismo link y el sitio serviría una de las dos sin avisar. ' +
          'Se cambia primero desde el formulario.',
        cuidado: true,
      },
      {
        texto:
          'Y hay una cosa que te frena aunque ya estuviera de antes: un link de reunión escrito ' +
          'en el nombre de una opción para sumarse. Si pasás la actividad a publicada y ese ' +
          'nombre tiene un link, la restauración se rechaza — publicarla lo pondría en el ' +
          'calendario público, donde ese link no va nunca. Se arregla desde el formulario, ' +
          'sacando el link del nombre.',
        cuidado: true,
      },
      {
        texto:
          'Tampoco vas a ver «Modalidades» ni «Material» si esa versión los tenía con el link ' +
          'marcado como público y hoy lo tenés apagado. Restaurarlos volvería a publicar un link ' +
          'que vos despublicaste, y la fila no te lo podría avisar: dice «2 elementos», no dice ' +
          'cuál. Si querés volver a publicarlo, se hace desde el formulario, con la casilla que ' +
          'dice qué hace.',
        cuidado: true,
      },
      {
        texto:
          'Restaurar revisa antes que la actividad no quede incompleta. Si el dato viejo la ' +
          'dejaría sin algo que hace falta para publicar —restaurar «Estado: publicado» cuando ' +
          'falta el lugar, o un título de dos letras—, no lo escribe y te dice qué le falta. Lo ' +
          'que ya estaba incompleto de antes no te frena: solo frena lo que la restauración ' +
          'rompería. Lo que no revisa es que la dirección web no esté usada por otra actividad.',
      },
      {
        texto:
          'Cuando una actividad se llena, «Marcar cupo completo» lo dice en el evento del ' +
          'calendario de cada encuentro: quien ya se había suscripto al calendario se entera sin ' +
          'que le avises. Es un toque desde el listado, sin abrir el formulario. Si se libera un ' +
          'lugar, el mismo menú lo saca. En el sitio también se ve, con el cartel al lado del ' +
          'contacto de inscripción.',
      },
      {
        texto:
          'El contacto de inscripción no se esconde cuando está completo: queda a la vista con el ' +
          'cartel al lado. Siempre hay quien quiere anotarse por si se cae alguien, y esconder el ' +
          'contacto convierte una baja en un lugar que se pierde.',
      },
      {
        texto:
          'Marcar el cupo completo cambia el evento de los encuentros que ya están en el ' +
          'calendario, así que no es un cambio silencioso: es justo lo que se busca, pero conviene ' +
          'saberlo antes de tocarlo y destocarlo varias veces.',
      },
      {
        texto:
          'Duplicar sirve para el ciclo que se repite. Antes de armar la copia te pregunta qué ' +
          'copiar: viene todo tildado y destildás lo que sea de la edición anterior. Las fechas se ' +
          'corren hacia adelante en semanas enteras, así se conservan el día de la semana y la ' +
          'hora. Arranca en borrador y no manda nada al calendario hasta que la publiques.',
        atadoA: [
          {
            archivo: 'tests/duplicar.test.ts',
            it: 'el default hereda lo que hoy se copia: el modal es para desmarcar, no para armar la copia de cero',
          },
        ],
      },
      {
        texto:
          'En esa pregunta, la difusión —las notas internas y las cuentas a arrobar— viene ' +
          'destildada a propósito: es trabajo de la edición anterior y no se ve sin abrir el ' +
          'acordeón, así que antes se colaba en la copia sin que nadie la revise. Solo aparecen ' +
          'las casillas de lo que la actividad tiene cargado, y destildar algo nunca deja la copia ' +
          'sin poder guardarse.',
        atadoA: [
          {
            archivo: 'tests/duplicar.test.ts',
            it: 'la difusión no se hereda: son notas y handles de otra edición que nadie revisa',
          },
          {
            archivo: 'tests/duplicar.test.ts',
            it: 'destildar cualquier casilla deja una copia que el formulario acepta',
          },
        ],
      },
      {
        texto:
          'La copia no toca en nada al original ni a sus eventos del calendario, ni antes ni después ' +
          'de guardarla. Lo que sí hay que revisar en la copia es el título, la dirección web y las ' +
          'fechas: el aviso de arriba del formulario los nombra.',
      },
      {
        texto:
          'La copia se puede guardar como borrador tal como viene, pero no se deja publicar hasta ' +
          'que le cambies la dirección web: si se publicara con la que termina en «-copia», esa ' +
          'dirección quedaría fija para siempre.',
        cuidado: true,
      },
      {
        texto:
          'Borrar una actividad publicada borra también sus eventos del calendario, y no se puede ' +
          'deshacer desde el panel. Si la idea es sacarla de circulación pero conservarla, pasala a ' +
          'borrador. Por si acaso, al borrar queda guardada una copia de todo lo que tenía cargado: ' +
          'no la vas a ver en el panel, pero se puede recuperar pidiéndosela a quien administra el ' +
          'sistema.',
        cuidado: true,
      },
    ],
  },
  {
    id: 'calendario',
    titulo: 'La vista calendario',
    paraQue:
      'Ver los encuentros día por día y, sobre todo, saber de un pantallazo qué está viéndose ya en el calendario público y qué no.',
    puntos: [
      {
        texto:
          'Se entra desde el menú: Agenda → Calendario. El listado muestra una tarjeta por ' +
          'actividad; el calendario muestra un renglón por encuentro, así que un ciclo de ocho ' +
          'aparece ocho veces. Cada renglón dice qué encuentro es («Encuentro 3 de 8») y al ' +
          'tocarlo se abre la actividad completa, que sigue siendo la única cosa que se edita.',
      },
      {
        texto:
          'El color de cada encuentro no es el estado de la actividad: es la respuesta a «¿esto ' +
          'ya lo ve la gente?». Sale de tres cosas juntas: el estado de la actividad, si el ' +
          'encuentro está cancelado, y si su evento existe de verdad en el calendario público. ' +
          'Abajo de todo hay una lista con qué significa cada uno.',
      },
      {
        texto:
          'Si un encuentro debería estar publicado y su evento no existe, aparece un aviso rojo ' +
          'arriba de todo. Quiere decir que la publicación al calendario no llegó a correr o ' +
          'falló, y hasta ahora no había ninguna pantalla donde eso se viera: la actividad decía ' +
          '«publicado» y en el calendario no había nada. Se arregla volviendo a guardar la ' +
          'actividad.',
        cuidado: true,
      },
      {
        texto:
          'El caso opuesto también avisa: un encuentro que ya no debería estar publicado y cuyo ' +
          'evento todavía figura. Ahí la gente puede seguir viendo un encuentro cuya actividad ' +
          'pasó a borrador o se canceló. Si acabás de guardar, esperá unos segundos y refrescá: ' +
          'la publicación tarda un momento.',
        cuidado: true,
      },
      {
        texto:
          'El aviso mira todos los meses, no el que estás viendo, y trae un botón para ir al mes ' +
          'donde está el problema. La vista se abre directamente en ese mes cuando hay alguno.',
      },
      {
        texto:
          'Los encuentros cancelados de una actividad publicada se ven como «Encuentro cancelado»: ' +
          'siguen en el calendario público, con «CANCELADO» adelante del título y el motivo arriba, ' +
          'para que quien los tenía agendados se entere. Las actividades canceladas enteras, en ' +
          'cambio, ya no tienen eventos, y sus encuentros se ven en gris como registro.',
      },
      {
        texto:
          'En el teléfono no hay grilla de mes: siete columnas en una pantalla angosta no se ' +
          'leen. Se ve la agenda, que son los días con algo uno abajo del otro. En pantalla ' +
          'grande se puede elegir entre «Mes» y «Agenda».',
      },
      {
        texto:
          'Un mes sin nada lo dice, y ofrece ir al mes más cercano que tenga encuentros, así no ' +
          'hay que adivinar para qué lado apretar la flecha.',
      },
      {
        texto:
          'El calendario también muestra las fechas de cierre de inscripción, en celeste y con ' +
          'borde punteado para que no se confundan con un encuentro. Aparecen solo en las ' +
          'actividades publicadas que piden inscripción: la de un borrador no le está ' +
          'ofreciendo nada a nadie. Al tocarlas se abre la actividad, igual que con un encuentro.',
        atadoA: [
          {
            archivo: 'tests/calendarioPanel.test.ts',
            it: 'una actividad que no está publicada no aporta cierre: no invita a nadie',
          },
          {
            archivo: 'tests/calendarioPanel.test.ts',
            it: 'una fecha colgada de una inscripción que ya no se requiere no aporta cierre',
          },
        ],
      },
      {
        texto:
          'Si una inscripción ya cerró y la actividad sigue publicada, sale un aviso arriba de ' +
          'todo con el nombre y el día en que cerró. No es un error del sistema: es que el sitio ' +
          'y el evento del calendario siguen mostrando el contacto, así que alguien puede seguir ' +
          'escribiendo para anotarse. Se resuelve de una de dos formas, y las dos están bien: ' +
          'corré la fecha si todavía entra gente, o marcá «se llenó» desde el menú «⋯» del ' +
          'listado si ya no entra nadie.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/calendarioPanel.test.ts',
            it: 'el aviso junta los vencidos de TODOS los meses y dice dónde están',
          },
        ],
      },
      {
        texto:
          'Las actividades que ya marcaste como completas no entran en ese aviso: su marcador ' +
          'queda en gris y dice «Cupo completo». Es a propósito. Que una inscripción cierre ' +
          'porque se llenó es lo más normal que puede pasar, y si el aviso se encendiera también ' +
          'ahí se encendería casi siempre — y un aviso que se enciende siempre deja de leerse, ' +
          'justo cuando aparece el que sí importaba.',
        atadoA: [
          {
            archivo: 'tests/calendarioPanel.test.ts',
            it: '«se llenó» gana sobre la fecha: un cierre vencido y lleno no pide nada (D-127)',
          },
        ],
      },
      {
        texto:
          'Y un día que solo tiene un cierre de inscripción, sin ningún encuentro, se ve igual: ' +
          'era el caso más fácil de perder de vista, el de la actividad con un solo encuentro ' +
          'lejano cuya inscripción cierra la semana que viene.',
        atadoA: [
          {
            archivo: 'tests/calendarioPanel.test.ts',
            it: 'un día con un cierre y ningún encuentro APARECE en la agenda',
          },
        ],
      },
    ],
  },
  {
    id: 'orden-y-filtros',
    titulo: 'Ordenar y filtrar el listado',
    paraQue:
      'Encontrar una actividad entre muchas, y tener arriba lo que está por pasar en lugar de lo último que tocaste.',
    puntos: [
      {
        texto:
          'Arriba de la grilla hay dos pestañas: «Vigentes» y «Pasadas». Las que ya pasaron —las ' +
          'que no tienen ningún encuentro por venir— se van a «Pasadas», para que no se mezclen con ' +
          'lo que estás cargando. No se borran ni cambian de estado: siguen publicadas, con su ' +
          'página y en el archivo del sitio. Un borrador sin fechas se queda en «Vigentes». Cada ' +
          'pestaña dice cuántas tiene con tu búsqueda puesta, y en «Pasadas» lo último que pasó va ' +
          'primero.',
      },
      {
        texto:
          'Por defecto el listado ordena por lo que se viene primero: arriba está el encuentro ' +
          'más próximo. Antes ordenaba por lo último modificado, y así un borrador con el primer ' +
          'encuentro en cuatro días quedaba al fondo y no lo veía nadie.',
      },
      {
        texto:
          'Cada fila dice cuándo es su próximo encuentro, o que no le queda ninguno por venir. ' +
          'Los encuentros cancelados no cuentan como próximos.',
      },
      {
        texto:
          'El desplegable «Ordenar por» tiene además última modificación —el orden de antes— y ' +
          'título de A a Z.',
      },
      {
        texto:
          'El botón «Filtros» abre siete y, debajo, las etiquetas: estado, tipo, arancel, ' +
          'modalidad, barrio, fechas y destacada. Se cruzan entre sí y se combinan con el ' +
          'buscador. El número al lado del botón dice cuántos hay puestos, para que un filtro ' +
          'olvidado no parezca un listado vacío.',
      },
      {
        texto:
          'El de arancel es el que contesta «¿qué tengo publicado que sea gratis?». Buscarlo por ' +
          'texto no funciona: el buscador mira el título, la descripción, el lugar y los nombres, ' +
          'no el arancel. «Gratis» y «A la gorra» aparecen primero, igual que en el sitio.',
      },
      {
        texto:
          '«Con algo por venir» deja las actividades que todavía tienen un encuentro por pasar, y ' +
          '«Sin fechas cargadas», las que todavía no tienen ninguna fecha. Es la forma de encontrar ' +
          'lo que quedó sin cerrar. El filtro está solo en «Vigentes»: las que ya terminaron están en ' +
          '«Pasadas», y ahí todas tienen fechas y a ninguna le queda nada por venir.',
      },
      {
        texto:
          '«Destacada» tiene tres opciones, y la más útil es «Solo no destacadas»: sirve para ' +
          'repasar qué está publicado y todavía no marcaste. Aparece solo cuando ya destacaste ' +
          'alguna actividad.',
      },
      {
        texto:
          'Debajo de los desplegables están las etiquetas, como botones que se prenden y se ' +
          'apagan, cada uno con cuántas actividades la tienen. Podés prender varias: muestra las ' +
          'que tengan alguna de las que elegiste, no las que tengan todas. Por eso en el número ' +
          'del botón «Filtros» cuentan como una sola cosa, aunque prendas tres.',
      },
      {
        texto:
          'Los filtros de tipo y barrio ofrecen solo lo que alguna actividad usa de verdad, así ' +
          'que nunca hay una opción que devuelva cero. Y se muestran con su nombre, no con la ' +
          'forma en que se guardan.',
      },
      {
        texto:
          '«Quién la cargó» aparece cuando hay actividades de más de una cuenta y esas cuentas ' +
          'ya entraron alguna vez al panel: ahí el desplegable las lista por su mail. Filtra por ' +
          'quién la creó; quién la tocó por última vez lo dice la marca al pie de cada tarjeta.',
      },
      {
        texto:
          'Todo esto pasa con lo que el panel ya tiene cargado: filtrar y ordenar es instantáneo ' +
          'y no consulta nada.',
      },
    ],
  },
  {
    id: 'cuentas-que-solo-cargan-lo-suyo',
    titulo: 'Cuentas que solo ven lo que cargaron',
    paraQue:
      'Entender qué cambia si tu cuenta es de las que gestionan solo sus propias actividades.',
    puntos: [
      {
        texto:
          'Hay dos clases de cuenta. Una ve y toca toda la agenda. La otra gestiona solo las ' +
          'actividades que cargó ella, y las publica sin que nadie las revise antes.',
      },
      {
        texto:
          'Si tu cuenta es de las segundas, el listado y la vista calendario te muestran lo tuyo ' +
          'y nada más. No es un filtro que puedas apagar: es lo que tu cuenta puede ver.',
      },
      {
        texto:
          'De lo tuyo podés todo: cargarlo, editarlo, publicarlo, despublicarlo, volverlo a ' +
          'borrador y borrarlo. Subir fotos también.',
      },
      {
        texto:
          'Lo que no vas a ver son las pantallas compartidas: las opciones de los desplegables, ' +
          'el estado del catálogo, las propuestas que llegan de afuera, el correo semanal, los ' +
          'bugs reportados y el historial de versiones de una actividad.',
      },
      {
        texto:
          'Si te falta una opción en un desplegable, podés crearla con «Otro…», como cualquier ' +
          'cuenta. La diferencia es que la tuya queda «sin aprobar»: tu actividad la usa y a vos ' +
          'te aparece en la lista, pero nadie más la ve —ni en sus desplegables ni en los filtros ' +
          'del sitio— hasta que una cuenta de la primera clase la apruebe.',
      },
      {
        texto:
          'La primera vez que entrás, tu cuenta queda registrada con su mail. Es lo que permite ' +
          'que en el listado se lea quién cargó o cambió cada actividad, en vez de un código.',
      },
    ],
  },
  {
    /*
     * Roadmap 6.5 — lo que el dueño sabe y una cuenta nueva no: escrito antes de
     * la tercera cuenta, no después. Cada punto dice **qué se pierde** y es
     * verificable mirando el sitio o el tablero, igual que las recomendaciones del
     * formulario (B-264).
     */
    id: 'como-cargar-bien',
    titulo: 'Cómo cargar bien una actividad',
    paraQue:
      'Lo que conviene saber antes de tu primera carga: qué hace que una actividad se encuentre, se entienda y no haya que corregirla después.',
    puntos: [
      {
        texto:
          'La descripción es lo que Google muestra debajo del título, y es lo que decide si ' +
          'alguien entra. Con menos de 80 caracteres el resultado queda flaco, y el tablero la ' +
          'marca como «descripción muy corta». Dos o tres frases alcanzan: qué es, para quién y ' +
          'qué se hace en el encuentro.',
      },
      {
        texto:
          'Subí el flyer entero, sin recortarlo. El sitio lo muestra completo, así que la fecha y ' +
          'el título que están escritos adentro se leen. Sin imagen, la actividad no entra en la ' +
          'cartelera y el link se comparte sin nada que mirar.',
      },
      {
        texto:
          'Cada cosa en su campo. La cuenta de Instagram del organizador va en «Instagram», no en ' +
          '«Web»; una web es una dirección como casabrandon.com. Y si la inscripción es por ' +
          'mensaje de Instagram, elegí la vía «DM al Instagram» con la cuenta; «Formulario» es ' +
          'para el link a un formulario. Una cuenta de Instagram cargada donde va un link no lleva ' +
          'a ningún lado.',
        cuidado: true,
      },
      {
        texto:
          'El lugar se carga de arriba para abajo: primero la provincia, y después el barrio si ' +
          'es CABA o la ciudad si es otra. Es lo que hace que la actividad aparezca al filtrar por ' +
          'su zona. Si el barrio no cierra con la ciudad, el tablero lo marca como «un lugar que ' +
          'no cierra».',
      },
      {
        texto:
          'Cargá todos los encuentros con su fecha, uno por uno. «Generar N encuentros» ayuda con la ' +
          'repetición, pero cada fecha queda editable: si uno se saltea un feriado, corregilo ahí. ' +
          'Si un encuentro no se hace, marcalo cancelado en vez de borrarlo: así quien lo tenía ' +
          'agendado se entera.',
      },
      {
        texto:
          'Cuando se llenan los lugares, «Marcar cupo completo» desde el listado. El contacto de ' +
          'inscripción sigue a la vista con el cartel al lado, porque siempre hay quien quiere ' +
          'anotarse por si se cae alguien.',
      },
      {
        texto:
          'Poné etiquetas. Son las que hacen que la actividad aparezca cuando alguien filtra por ' +
          'tema; sin ellas existe en el sitio pero no se encuentra.',
      },
      {
        texto:
          'Si arriba del formulario aparece «¿Ya está cargada?», mirá el link antes de seguir: ' +
          'puede ser la misma actividad que ya cargó otra persona. Si lo es, conviene editar esa. ' +
          'Si no, seguí: el aviso no frena nada.',
      },
      {
        texto:
          'Antes de publicar, mirá «Vista previa del evento», al final del formulario: muestra el ' +
          'evento del calendario tal como va a salir, con el lugar y el link del mapa armados.',
      },
    ],
  },
  {
    id: 'librerias',
    titulo: 'Las librerías de Espacios',
    paraQue:
      'Cargar y revisar el directorio de librerías, y entender cuándo una ficha entra al sitio y cuándo no.',
    puntos: [
      {
        texto:
          'Espacios es la parte del sitio que no habla de actividades: el circuito que las rodea. ' +
          'Librerías es la primera sección, y se carga desde el menú: Espacios → pestaña «Librerías».',
      },
      {
        texto:
          'Guardar una librería no la publica. Queda esperando decisión, y recién cuando tocás ' +
          '«Publicar» entra al sitio: aparece en Espacios, en el buscador de la sección y en el ' +
          'mapa del sitio. Antes de eso no la ve nadie más que ustedes.',
      },
      {
        texto:
          'En el sitio tarda unos minutos en aparecer, como una actividad: la página se rehace ' +
          'sola cada tanto. Publicar, corregir un dato o bajarla del sitio disparan ese rehacer.',
      },
      {
        texto:
          'La dirección web de una librería queda fija desde la primera vez que se publica. ' +
          'Mientras espera decisión la podés corregir; después no, porque ese link ya está en ' +
          'Google y cambiarlo lo rompe sin avisar. Si dos librerías se llaman parecido, a la ' +
          'segunda conviene ponerle el barrio: «del-otro-lado-palermo» antes que «del-otro-lado-2».',
      },
      {
        texto:
          'Primero se elige la provincia. Si es CABA se elige el barrio, del mismo desplegable ' +
          'que usan las actividades — no es un detalle: es lo que permite que la página de un ' +
          'barrio muestre las actividades y las librerías de ahí, en vez de dos listas que no se ' +
          'conocen. Si es otra provincia se elige la ciudad de una lista en vez de escribirla, ' +
          'así «Mar del Plata» y «mar del plata» no quedan como dos lugares distintos.',
      },
      {
        texto:
          'El WhatsApp, el Instagram, el mail y la web de la librería se publican: son para que la ' +
          'gente le escriba, y ese es el punto de la ficha. El contacto del recuadro «Interno» es ' +
          'otra cosa: es por dónde repreguntarle a quien pidió el alta, y no sale nunca al sitio.',
      },
      {
        texto:
          'Una librería que cerró se baja del sitio en un paso, con «Bajar del sitio». Lo que ' +
          'descartaste no se puede publicar de un saque: hay que reabrirlo primero, para que ' +
          'alguien lo vuelva a leer antes de que entre.',
      },
      {
        texto:
          'Una librería también puede llegar sola, desde el formulario público de «Sumar una ' +
          'librería» que está en Espacios. Entra a la bandeja igual que si la hubieras cargado ' +
          'vos, esperando decisión — pero **sin ninguna foto**: quien la carga desde afuera no ' +
          'tiene el editor de galería, así que si la vas a publicar conviene agregarle una antes.',
        cuidado: true,
        /*
         * **Los vínculos van a `tests/librerias.test.ts` y no al de integración
         * ni al de render.** El de integración prueba la puerta de verdad contra
         * el emulador pero **se saltea sin emuladores**, y el de render es un
         * `.tsx` que no entra a la corrida que `ayuda.test.ts` mira: ninguno de
         * los dos puede sostener un aviso, y eso lo hace cumplir ese archivo a
         * propósito. Los dos casos de abajo son la mitad que **siempre corre**:
         * que la regla diga lo que este aviso promete.
         */
        atadoA: [
          {
            archivo: 'tests/librerias.test.ts',
            it: 'está abierto: el `create` ya no exige `esAdmin()`',
          },
          {
            archivo: 'tests/librerias.test.ts',
            it: 'y la ficha que llega de afuera nace sin fotos',
          },
        ],
      },
      {
        texto:
          'Y si nadie la mira, se borra sola: a los 30 días de descartada, o a los 30 días sin ' +
          'que la toques si quedó esperando decisión. Es el mismo plazo que una propuesta y por ' +
          'el mismo motivo — no quedarnos para siempre con el contacto de alguien de afuera. Una ' +
          'vez publicada no vence.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una rechazada hace 31 días se va, y cuenta desde el rechazo',
          },
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una pendiente que nadie tocó en 31 días se va — el caso del formulario público',
          },
        ],
      },
    ],
  },
  {
    id: 'suscripciones',
    titulo: 'Las suscripciones literarias de Espacios',
    paraQue:
      'Cargar y revisar el directorio de suscripciones —las cajas y clubes por abono— y entender ' +
      'qué pasa con el precio, que es lo único del sitio que envejece solo.',
    puntos: [
      {
        texto:
          'Es la segunda sección de Espacios, al lado de las librerías, y funciona igual: se carga ' +
          'desde el menú: Espacios → pestaña «Suscripciones», guardar no publica, y la ficha espera ' +
          'decisión hasta que toques «Publicar».',
      },
      {
        texto:
          'El precio es opcional, y si lo cargás se publica siempre con la fecha en que lo ' +
          'cargaste al lado: «$18.000 por mes · cargado el 24 de septiembre». No hay forma de ' +
          'mostrar uno sin la otra, y es a propósito: un precio de hace tres meses en este país ' +
          'ya no es cierto, y la fecha es lo que deja que quien lee decida si le cree.',
      },
      {
        texto:
          'Esa fecha se mueve sola cuando cambiás el número o el período, y no se mueve ' +
          'cuando corregís cualquier otra cosa de la ficha. Si se moviera al corregir una coma, ' +
          'el sitio estaría diciendo que el precio es más fresco de lo que es.',
      },
      {
        texto:
          'Por lo mismo, en el sitio no se puede filtrar ni ordenar por precio, y el precio ' +
          'tampoco viaja al dato que lee Google para mostrar la ficha en los resultados. ' +
          'Comparar dos precios es afirmar que son comparables, y no lo son si uno tiene una ' +
          'semana y el otro cuatro meses.',
      },
      {
        texto:
          'A los sesenta días de cargado, el panel te avisa al lado de la ficha que conviene ' +
          'revisarlo. No es un error: es que el número ya tiene edad suficiente como para ' +
          'mirarlo antes de dejarlo publicado. Si lo revisaste y sigue siendo el mismo, tocá ' +
          '«Lo revisé: sigue siendo éste»: queda el mismo precio con la fecha de hoy. No le ' +
          'cambies el número para sacar el aviso — el sitio publicaría un precio que nadie cobró. ' +
          'Arriba de la bandeja, «N precios para revisar» cuenta todos los que piden revisión ' +
          '—también los publicados, que la bandeja no muestra de entrada— y al tocarlo te deja ' +
          'solo esos.',
      },
      {
        texto:
          '«Manda libros» parte el catálogo en dos: si lo marcás aparecen los datos del envío ' +
          '—cuántos, de qué tema, de qué editoriales y si es sorpresa—, y si no lo marcás esos ' +
          'datos no se guardan ni se muestran. No dejes cargado lo que ya no manda: la ficha ' +
          'diría que envía novela negra algo que no envía nada.',
      },
      {
        texto:
          'El link para suscribirse lleva a la página de cobro de otra persona, así que la ficha ' +
          'lo dice con esas palabras: «Suscribite en la página de …». No decimos «Suscribite» a ' +
          'secas, porque eso se lee como que el proyecto respalda ese cobro, y no lo hace.',
      },
      {
        texto:
          'Si la ofrece una librería que ya está en Espacios, poné su dirección web en el campo ' +
          'de la librería: la ficha las enlaza, pero solo si esa librería está publicada. Si ' +
          'está esperando decisión, el enlace no aparece en vez de llevar a una página que no existe.',
      },
      {
        texto:
          'El WhatsApp, el Instagram y el mail de la suscripción se publican: son para que la ' +
          'gente escriba. El contacto del recuadro «Interno» es otra cosa: es por dónde ' +
          'repreguntarle a quien pidió el alta, y no sale nunca al sitio.',
      },
      {
        texto:
          'La dirección web queda fija desde la primera vez que se publica, igual que en las ' +
          'librerías: después ese enlace ya está en Google y cambiarlo lo rompe sin avisar.',
      },
      {
        texto:
          'Una suscripción también puede llegar  sola, desde el formulario público de «Sumar ' +
          'una suscripción» que está en Espacios. Entra a la bandeja igual que si la hubieras ' +
          'cargado vos, esperando decisión — pero **sin ninguna foto**: quien la carga desde ' +
          'afuera no tiene el editor de galería, así que si la vas a publicar conviene ' +
          'agregarle una antes.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/suscripciones.test.ts',
            it: 'está abierto: el `create` ya no exige `esAdmin()`',
          },
          {
            archivo: 'tests/suscripciones.test.ts',
            it: 'y la ficha que llega de afuera nace sin fotos',
          },
        ],
      },
      {
        texto:
          'Y si nadie la mira, se borra sola: a los 30 días de descartada, o a los 30 días sin ' +
          'que la toques si quedó esperando decisión. Es el mismo plazo que una propuesta y por ' +
          'el mismo motivo — no quedarnos para siempre con el contacto de alguien de afuera. Una ' +
          'vez publicada no vence.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una rechazada hace 31 días se va, y cuenta desde el rechazo',
          },
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una pendiente que nadie tocó en 31 días se va — el caso del formulario público',
          },
        ],
      },
    ],
  },
  {
    id: 'bibliotecas',
    titulo: 'Las bibliotecas',
    paraQue:
      'Cargar y revisar el directorio de bibliotecas —dónde sacar libros, con qué horario de ' +
      'sala y si hay que asociarse— y entender por qué una biblioteca puede estar cargada dos ' +
      'veces en Espacios.',
    puntos: [
      {
        texto:
          'Es la cuarta sección de Espacios y funciona igual que las otras tres: se carga desde ' +
          'el menú: Espacios → pestaña «Bibliotecas», guardar no publica, y la ficha espera decisión ' +
          'hasta que toques «Publicar».',
      },
      {
        texto:
          'Una biblioteca que presta su sala para hacer eventos va **también** en «Lugares», y ' +
          'son dos fichas distintas a propósito. Son dos preguntas de dos personas distintas: ' +
          'quien organiza busca sala y quien lee busca catálogo, y una ficha que contesta las ' +
          'dos obliga a las dos a leer la mitad que no les sirve. El costo es cargarla dos ' +
          'veces, y se aceptó sabiéndolo.',
      },
      {
        texto:
          'Los dos horarios son dos campos porque en una biblioteca no son lo mismo: el ' +
          'mostrador puede abrir de 9 a 20 para retirar y devolver, y la sala de lectura de 14 ' +
          'a 19 — o no existir. Si no tiene sala, dejá el segundo vacío.',
      },
      {
        texto:
          'El horario se escribe como quieras, igual que en las otras secciones. Eso tiene un ' +
          'costo asumido: el sitio no puede filtrar por «abierta ahora» ni decirle el horario a ' +
          'Google, porque para eso haría falta un formato fijo. Publicar un horario mal armado ' +
          'sería peor que no publicarlo.',
      },
      {
        texto:
          'El costo de asociarse se escribe como texto y no como número: el carnet casi nunca ' +
          'es un número solo («$3.000 por año, gratis para jubilados»). Por eso tampoco se ' +
          'puede filtrar ni ordenar por él, que es la misma decisión que ya rige para el precio ' +
          'de una suscripción.',
      },
      {
        texto:
          'Si cargás el costo, se publica siempre con la fecha en que lo cargaste al lado, y ' +
          'esa fecha la pone el servidor: no se tipea. Se mueve sola cuando cambiás el número, ' +
          'y no se mueve cuando corregís cualquier otra cosa de la ficha — si se moviera, el ' +
          'sitio estaría diciendo que el monto es más fresco de lo que es.',
      },
      {
        texto:
          'A los sesenta días de cargado el costo, la bandeja te avisa al lado de la ficha que ' +
          'conviene revisarlo, sin mostrar el número. Si sigue siendo el mismo, tocá «Lo revisé: ' +
          'sigue siendo éste» y queda con la fecha de hoy. Si el aviso dice que el costo no se está ' +
          'publicando, es que le falta la fecha: el mismo botón lo arregla.',
      },
      {
        texto:
          'Si marcás que **no** hace falta asociarse, el costo se borra solo. No es capricho: ' +
          'una ficha que dijera «no hace falta asociarse» y al lado un precio se estaría ' +
          'contradiciendo, y el guardado la rechaza.',
      },
      {
        texto:
          'El catálogo online es un campo aparte del sitio web, y no están duplicados: muchas ' +
          'bibliotecas tienen el catálogo en un sistema compartido y no tienen web propia. Es ' +
          'el dato que más le sirve a quien lee — poder mirar desde casa si el libro está.',
      },
      {
        texto:
          'El WhatsApp, el Instagram, el mail y la web se publican: son para que la gente ' +
          'escriba. El contacto del recuadro «Interno» es otra cosa: es por dónde repreguntarle ' +
          'a quien pidió el alta, y no sale nunca al sitio.',
      },
      {
        texto:
          'La dirección web queda fija desde la primera vez que se publica, igual que en las ' +
          'otras tres secciones: después ese enlace ya está en Google y cambiarlo lo rompe sin ' +
          'avisar.',
      },
      {
        texto:
          'Una biblioteca también puede llegar sola, desde el formulario público de «Sumar una ' +
          'biblioteca» que está en Espacios. Entra a la bandeja igual que si la hubieras cargado ' +
          'vos, esperando decisión — pero **sin ninguna foto**: quien la carga desde afuera no ' +
          'tiene el editor de galería, así que si la vas a publicar conviene agregarle una antes.',
        cuidado: true,
      },
      {
        texto:
          'Y si nadie la mira, se borra sola: a los 30 días de descartada, o a los 30 días sin ' +
          'que la toques si quedó esperando decisión. Es el mismo plazo que las otras tres y por ' +
          'el mismo motivo — no quedarnos para siempre con el contacto de alguien de afuera. Una ' +
          'vez publicada no vence.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una rechazada hace 31 días se va, y cuenta desde el rechazo',
          },
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una pendiente que nadie tocó en 31 días se va — el caso del formulario público',
          },
        ],
      },
    ],
  },
  {
    id: 'emprendimientos',
    titulo: 'Los emprendimientos',
    paraQue:
      'Cargar y revisar el directorio de emprendimientos: gente que hace cosas para lectores, ' +
      'como señaladores, ilustración, encuadernación o tote bags.',
    puntos: [
      {
        texto:
          'Es la quinta sección de Espacios y funciona igual que las otras: se carga desde el ' +
          'menú: Espacios → pestaña «Emprendimientos», guardar no publica, y la ficha espera decisión ' +
          'hasta que toques «Publicar».',
      },
      {
        texto:
          'Los rubros se eligen de una lista, y se pueden marcar varios: quien hace señaladores ' +
          'suele hacer también stickers. Lo que no está en la lista va en «Otro», en texto libre; ' +
          'si se repite, conviene sumarlo a la lista desde «Opciones».',
      },
      {
        texto:
          'El local es opcional: muchos venden solo por Instagram. Si no tiene local, la ficha ' +
          'no pide dirección ni horario y no aparece como punto en el mapa, pero sí en su barrio ' +
          'o su ciudad.',
      },
      {
        texto:
          'Las editoriales no van acá.',
      },
      {
        texto:
          'Un emprendimiento también puede llegar solo, desde el formulario público de «Sumar un ' +
          'emprendimiento» que está en Espacios. Entra a la bandeja esperando decisión, y se ' +
          'borra solo a los 30 días si nadie lo publica, igual que en las otras secciones. Si ' +
          'mandó su logo, al abrirlo se pone solo como logo de la ficha —revisalo antes de ' +
          'publicar—. Un emprendimiento lleva una sola imagen, el logo, y se ve chica al lado del ' +
          'nombre en la guía. Si la ciudad o el barrio que escribió no estaban en la lista, se ' +
          'suman al guardar: si el nombre quedó sin acentos, corregilo en Opciones.',
        cuidado: true,
      },
    ],
  },
  {
    id: 'ferias',
    titulo: 'Las ferias de libros',
    paraQue:
      'Cargar las ferias de libros de plazas y parques —Plaza Italia, Parque Rivadavia, ' +
      'Parque Centenario— con sus días, su horario y sus puestos.',
    puntos: [
      {
        texto:
          'Es la sexta sección de Espacios: menú Espacios → pestaña «Ferias». Las carga solo el ' +
          'equipo: no hay formulario en el sitio para sumar una feria ni un puesto. Podés guardarla ' +
          'sin publicar mientras la completás, o publicarla directamente.',
      },
      {
        texto:
          'El horario va en dos temporadas: otoño e invierno (del 21 de marzo al 20 de ' +
          'septiembre) y primavera y verano (el resto del año). El sitio muestra la que ' +
          'corresponde a la fecha. Los días que abre van aparte, como texto: «Todos los días».',
      },
      {
        texto:
          'Los puestos se cargan adentro de la feria, como los encuentros de una actividad: ' +
          '«+ Agregar puesto», y cada uno con su nombre, quién atiende, su horario, su Instagram ' +
          'y su WhatsApp. Si el puesto ya tiene ficha de librería o de emprendimiento, elegila en ' +
          '«Está en Espacios» y el sitio la enlaza.',
      },
      {
        texto:
          'El nombre de quien atiende se publica («Atiende: …»). El WhatsApp no: queda guardado ' +
          'para el equipo, salvo que marques «Es del puesto y se puede publicar». Marcala solo si ' +
          'la persona está de acuerdo; entonces sale como un botón para escribirle, no como número.',
        cuidado: true,
      },
      {
        texto:
          'Una plaza es espacio público: si cargás las coordenadas, la feria aparece en el mapa ' +
          '«Leer cerca». Si faltan, la feria aparece en «Datos que faltan».',
      },
      {
        texto:
          'La Feria del Libro no va acá: es un evento con fecha y se carga como actividad.',
      },
    ],
  },
  {
    id: 'para-revisar',
    titulo: 'Para revisar',
    paraQue:
      'Ver en un solo lugar todo lo que espera que decidas algo: propuestas de actividades, ' +
      'fichas de Espacios que llegaron desde el sitio, opciones nuevas de los desplegables y ' +
      'banners que están por vencer.',
    puntos: [
      {
        texto:
          'Es el primer botón del menú. El número de al lado suma todo lo que espera: si dice 0, ' +
          'no hay nada pendiente.',
      },
      {
        texto:
          'Cada fila dice cuántas hay y tiene un botón que te lleva a resolverlas. Las que están en ' +
          'cero quedan abajo, más claritas.',
      },
      {
        texto:
          '«Datos que faltan» (fichas publicadas sin punto en el mapa o sin foto) está abajo de ' +
          'todo y no suma al número: se cuenta recién cuando la abrís.',
      },
    ],
  },
  {
    id: 'placas-de-la-agenda',
    titulo: 'Las placas de la agenda',
    paraQue:
      'Armar las placas «Próximos eventos» para Instagram —cuatro actividades por placa— y el ' +
      'texto del posteo, eligiendo los días y las actividades.',
    impacto:
      'No publica nada: las placas se bajan como imagen y el texto se copia, y se suben a mano. ' +
      'Sale de lo que el sitio ya publica (el último build), así que una actividad recién ' +
      'guardada aparece cuando el sitio se rehace.',
    ejemplo:
      'El sábado tiene cuarenta actividades: elegís «sábado 12», marcás las veinte que más ' +
      'valen, y quedan cinco placas para bajar y el texto con las veinte, por horario.',
    puntos: [
      {
        texto:
          'Se abre desde el menú: Difusión → Placas de la agenda. Elegís uno o varios días ' +
          '(entre paréntesis, cuántos encuentros tiene cada uno) y aparecen sus fichas.',
      },
      {
        texto:
          'Tocar una ficha abre la actividad publicada en otra pestaña. «Va en las placas» la ' +
          'suma; entran en orden de día y de hora, de a cuatro por placa.',
        atadoA: [
          {
            archivo: 'tests/placas-de-la-agenda.test.ts',
            it: 'parte las elegidas de a cuatro, con el día y el mes',
          },
        ],
      },
      {
        texto:
          'Las «Combinaciones» cambian de una vez el degradé y los ribetes, con colores que ' +
          'combinan y un título que se lee. También podés cambiar el título y cada color a mano ' +
          '(el fondo arriba y abajo; el mismo en los dos da un fondo liso). «Volver a la ' +
          'plantilla» deja todo como era.',
        atadoA: [
          {
            archivo: 'tests/placas-de-la-agenda.test.ts',
            it: 'en todas, el título blanco se lee sobre el color de arriba y los ribetes se distinguen del fondo',
          },
        ],
      },
      {
        texto:
          'El texto para redes tiene hasta 2000 caracteres. Si no entra, primero saca los ' +
          '«Organiza …» y después corta del final y dice cuántas faltan. Lo podés retocar antes ' +
          'de copiarlo.',
        atadoA: [
          {
            archivo: 'tests/placas-de-la-agenda.test.ts',
            it: 'si no entra, saca los organizadores y después corta y lo dice',
          },
        ],
      },
    ],
  },
  {
    id: 'datos-que-faltan',
    titulo: 'Datos que faltan',
    paraQue:
      'Ver juntas las fichas ya publicadas a las que les falta el punto en el mapa, el barrio o ' +
      'la ciudad, o una foto, ' +
      'y completarlas una por una.',
    puntos: [
      {
        texto:
          'Se abre desde «Para revisar», abajo de todo. Arriba elegís qué mirar: «Punto ' +
          'en el mapa», «Barrio o ciudad» o «Foto», con cuántas faltan de cada una.',
      },
      {
        texto:
          'Tocás una fila, se abre su formulario, completás y al guardar volvés a la lista. El ' +
          'punto se copia de Google Maps: clic derecho sobre el lugar y las coordenadas.',
      },
      {
        texto:
          'Solo pide lo que se va a mostrar: un lugar que es una casa o un emprendimiento sin ' +
          'local no piden punto, y las actividades cuentan solo si son presenciales y tienen ' +
          'encuentros por venir. Es lo que llena el mapa «Leer cerca».',
      },
      {
        texto:
          'Sin barrio (en CABA) o ciudad, una ficha no aparece en «Leer cerca» aunque tenga el ' +
          'punto: la lista del mapa se agrupa por zona.',
      },
    ],
  },
  {
    id: 'publicidad',
    titulo: 'La publicidad',
    paraQue:
      'Cargar anunciantes y sus campañas —venta, canje o cortesía— con los banners que salen ' +
      'en el sitio, ver qué lugar está libre cada semana y armar el reporte de cada anunciante.',
    puntos: [
      {
        texto:
          'Se abre desde el menú: Difusión → Publicidad, y tiene cuatro pestañas: Campañas, ' +
          'Ocupación, Anunciantes y Reportes. El número del botón cuenta los banners que vencen ' +
          'en los próximos 7 días.',
      },
      {
        texto:
          'Una campaña sale en el sitio cuando está «Activa» y tiene al menos un banner. Cada ' +
          'banner lleva dos imágenes (2400×600 y 1200×900), el link y el texto alternativo.',
      },
      {
        texto:
          'Un banner vence solo a la medianoche del último día. Pausarlo o editarlo se ve en el ' +
          'sitio a los pocos minutos.',
        cuidado: true,
      },
      {
        texto:
          'El mapa «Leer cerca» solo se ofrece a anunciantes sin ficha en Espacios: un banner de ' +
          'una librería quedaría arriba de los puntos de las otras.',
      },
      {
        texto:
          'Las vistas y los clics son mínimos: lo que frena un bloqueador de anuncios no se ' +
          'cuenta. El reporte se baja en CSV o se imprime como PDF para mandárselo al anunciante.',
      },
      {
        texto:
          'Un banner nunca suma más clics que vistas en un lugar y un día: lo que sobra es tráfico ' +
          'mandado a mano y no se cuenta. Si pasó, el reporte avisa qué días; ese aviso no sale ' +
          'en la impresión.',
      },
    ],
  },
  {
    id: 'efemerides',
    titulo: 'Las efemérides',
    paraQue:
      'Cargar el dato del día —«nació Cortázar», «se publicó Rayuela»— que el sitio muestra en ' +
      'su sección de Efemérides y, el día que corresponde, en un renglón arriba de la agenda.',
    impacto:
      'Una efeméride publicada tiene su página en el sitio y aparece en el listado de ' +
      'Efemérides, que Google indexa. El día que le toca, la home la muestra en un renglón. ' +
      '**No va al calendario público**: no es una actividad y no tiene horario.',
    ejemplo:
      'Qué pasó: «Nace Julio Cortázar». Día 26, mes agosto, año 1914. Guardar y publicar: desde ' +
      'la próxima actualización del sitio (unos minutos) tiene su página, y cada 26 de agosto aparece en la home.',
    puntos: [
      {
        texto:
          'Se carga desde el menú: Agenda → Efemérides. «Guardar borrador» la deja fuera ' +
          'del sitio; «Guardar y publicar» la manda. Desde la lista se puede publicar o ' +
          'despublicar sin abrirla.',
      },
      {
        texto:
          'La lista arranca en el mes de hoy: con «Mes» elegís otro o el año entero, y «Buscar» ' +
          'encuentra por nombre o por el dato, con o sin acentos.',
        atadoA: [
          {
            archivo: 'tests/efemerides-panel.render.test.tsx',
            it: 'arranca en el mes de hoy y dice cuántas muestra',
          },
        ],
      },
      {
        texto:
          '«Placa para Instagram», en cada fila, arma la imagen de esa efeméride para el feed o ' +
          'la historia: el día, el año, cuántos años hace, qué pasó y el dato. Se baja y se sube ' +
          'a mano. En borrador sale sin la dirección de su página, que todavía no existe.',
        atadoA: [
          {
            archivo: 'tests/placas.test.ts',
            it: 'lleva la dirección de su página solo si está publicada',
          },
        ],
      },
      {
        texto:
          'Se carga el día y el mes, no una fecha: una efeméride se repite todos los años. El ' +
          'año del hecho va aparte, es opcional y no decide qué día se muestra.',
      },
      {
        texto:
          'El día se decide con la hora de Buenos Aires, no con la del teléfono de quien mira: ' +
          'alguien en Madrid a la madrugada sigue viendo la de hoy mientras acá sea hoy.',
        atadoA: [
          {
            archivo: 'tests/efemeride-publica.test.ts',
            it: 'el día se decide en Buenos Aires, no en el reloj del navegador',
          },
        ],
      },
      {
        texto:
          'Una efeméride del 29 de febrero se muestra el 28 en los años que no son bisiestos. ' +
          'Si no, aparecería una vez cada cuatro años. Su página sigue diciendo 29 de febrero.',
        atadoA: [
          {
            archivo: 'tests/efemeride-publica.test.ts',
            it: 'el 29 de febrero, en un año que no lo tiene, se muestra el 28',
          },
        ],
      },
      {
        texto:
          'Si hay más de una el mismo día, la home muestra la del hecho más viejo y un «N más» ' +
          'que lleva al listado. Si hoy no hay ninguna, el renglón no aparece.',
      },
      {
        texto:
          'El link de la efeméride queda fijo desde la primera vez que se publica, aunque ' +
          'después la despubliques: ese enlace ya puede estar en Google, y cambiarlo lo rompe ' +
          'sin avisar.',
        cuidado: true,
      },
      {
        texto:
          'Dos efemérides publicadas no pueden compartir link. Si dos personas publican a la vez ' +
          'con el mismo, el sitio se queda con una sola página —la primera del año— y la lista ' +
          'te avisa cuál quedó afuera. Despublicá una de las dos.',
        atadoA: [
          {
            archivo: 'tests/efemerides-panel.render.test.tsx',
            it: 'dos publicadas con el mismo link: nombra la que quedó sin página y la que se quedó el link',
          },
        ],
      },
      {
        texto:
          'Borrar no se puede deshacer, y si estaba publicada su página deja de existir en la ' +
          'próxima actualización del sitio. Para sacarla del sitio sin perderla, despublicala.',
        cuidado: true,
      },
    ],
  },
  {
    id: 'lugares',
    titulo: 'Los lugares para hacer eventos',
    paraQue:
      'Cargar y revisar el directorio de lugares —cafés, librerías, centros culturales y casas ' +
      'que prestan o alquilan su espacio— y entender qué pasa con la dirección, que es el dato ' +
      'más delicado que carga el panel.',
    puntos: [
      {
        texto:
          'Es la tercera sección de Espacios y funciona igual que las otras dos: se carga desde ' +
          'el menú: Espacios → pestaña «Lugares», guardar no publica, y la ficha espera decisión hasta ' +
          'que toques «Publicar».',
      },
      {
        texto:
          'Si el lugar es una casa, la dirección no se publica: en el sitio sale solo el barrio ' +
          '—o la ciudad, fuera de CABA—, ' +
          'y quien quiera ir la pide escribiendo. La casilla «Publicar la dirección» se apaga ' +
          'sola cuando elegís «Casa». Podés volver a prenderla —el panel te avisa, no te frena— ' +
          'y hacelo solo si quien vive ahí lo pidió: la dirección de una casa es el dato con el ' +
          'que se llega a la puerta de alguien, y la puede haber cargado un tercero.',
      },
      {
        texto:
          'Lo mismo vale para las coordenadas: si la dirección no se publica, el mapa tampoco. ' +
          'Unas coordenadas son la dirección escrita de otra forma.',
      },
      {
        texto:
          'La dirección tampoco entra al buscador del sitio, ni cuando sí se publica. Es para ' +
          'que apagar la casilla alcance de verdad: si la dirección estuviera en el índice de ' +
          'búsqueda, seguiría estando ahí después de apagarla.',
      },
      {
        texto:
          'Cómo se usa el lugar es obligatorio y el precio no. Es a propósito: mucha gente no ' +
          'cobra, o pide que se consuma algo, y eso no es un número. En el sitio se filtra por ' +
          'tres opciones —sin costo, consumiendo, pagando— y no por precio.',
      },
      {
        texto:
          'Si cargás un precio, se publica siempre con la fecha en que lo cargaste al lado, ' +
          'igual que en las suscripciones. Esa fecha se mueve sola cuando cambiás el número o la ' +
          'unidad, y no se mueve cuando corregís cualquier otra cosa de la ficha.',
      },
      {
        texto:
          'La capacidad se filtra por rangos —hasta 10, 10 a 25, 25 a 50, más de 50— y no por ' +
          'un número exacto: nadie sabe cuántas personas entran, y la respuesta cambia si están ' +
          'sentadas o de pie. Para eso está el campo de notas al lado.',
      },
      {
        texto:
          'El WhatsApp, el Instagram, el mail y la web del lugar se publican: son para que la ' +
          'gente escriba. El contacto del recuadro «Interno» es otra cosa: es por dónde ' +
          'repreguntarle a quien pidió el alta, y no sale nunca al sitio. Ahí también es donde ' +
          'se pide el permiso para publicar la dirección de una casa.',
      },
      {
        texto:
          'La dirección web queda fija desde la primera vez que se publica, igual que en las ' +
          'otras dos secciones: después ese enlace ya está en Google y cambiarlo lo rompe sin ' +
          'avisar.',
      },
      {
        texto:
          'Un lugar también puede llegar solo sola, desde el formulario público de «Sumar ' +
          'un lugar» que está en Espacios. Entra a la bandeja igual que si la hubieras ' +
          'cargado vos, esperando decisión — pero **sin ninguna foto**: quien la carga desde ' +
          'afuera no tiene el editor de galería, así que si la vas a publicar conviene ' +
          'agregarle una antes. También llega sin la dirección exacta publicada: ese dato se guarda para que vos sepas de qué lugar se trata, y la ficha muestra el barrio. Prender la dirección es una decisión tuya, y conviene pedirle permiso primero a quien vive o trabaja ahí.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/lugares.test.ts',
            it: 'está abierto: el `create` ya no exige `esAdmin()`',
          },
          {
            archivo: 'tests/lugares.test.ts',
            it: 'y la ficha que llega de afuera nace sin fotos',
          },
        ],
      },
      {
        texto:
          'Y si nadie la mira, se borra sola: a los 30 días de descartada, o a los 30 días sin ' +
          'que la toques si quedó esperando decisión. Es el mismo plazo que una propuesta y por ' +
          'el mismo motivo — no quedarnos para siempre con el contacto de alguien de afuera. Una ' +
          'vez publicada no vence.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una rechazada hace 31 días se va, y cuenta desde el rechazo',
          },
          {
            archivo: 'tests/retencion-de-guias.test.ts',
            it: 'una pendiente que nadie tocó en 31 días se va — el caso del formulario público',
          },
        ],
      },
    ],
  },
  {
    id: 'correo',
    titulo: 'El correo semanal',
    paraQue:
      'Armar el correo de la semana sin copiar horarios y links a mano de otra pestaña.',
    puntos: [
      {
        texto:
          'El «Correo semanal» del menú (Difusión) arma el borrador de los siete días que vienen, ' +
          'contados desde hoy: el asunto, el texto que se ve en la bandeja antes de abrir, la ' +
          'lista de lo que hay agrupada por día, y el cuerpo en dos versiones para copiar.',
      },
      {
        texto:
          'No manda nada. Lo que hace es dejarlo listo para pegar en Mailchimp, que es donde ' +
          'está la lista de quienes se anotaron. Qué sale, cuándo sale y qué escribís arriba lo ' +
          'seguís decidiendo vos: esto te ahorra la parte aburrida, que es la que se equivoca.',
      },
      {
        texto:
          'Sale de lo que el sitio ya publica, no de lo que está guardado. Una actividad que ' +
          'cargaste recién no aparece hasta que el sitio se rehace, unos minutos después, y la ' +
          'pantalla te dice de cuándo es lo que estás viendo. Es a propósito: así el correo ' +
          'nunca anuncia algo cuyo link todavía no funciona.',
      },
      {
        texto:
          'Si en esos siete días no hay ningún encuentro publicado, te lo dice en vez de armar ' +
          'un correo vacío. Es lo que la página de «Suscribirse» promete: la semana que no hay ' +
          'nada que valga la pena, no sale.',
        atadoA: [
          {
            archivo: 'tests/boletin-semanal.test.ts',
            it: 'devuelve `null` cuando no hay nada en la ventana, y no un correo vacío',
          },
        ],
      },
      {
        texto:
          'Copiá las dos versiones del cuerpo, no una sola: la de HTML es la que se ve con los ' +
          'títulos y los links, y la de texto plano es la que le llega a quien tiene las ' +
          'imágenes apagadas. Si no pegás la segunda, Mailchimp arma una sola y le salen los ' +
          'links repetidos.',
      },
    ],
  },
  {
    id: 'propuestas',
    titulo: 'Las propuestas que llegan de afuera',
    paraQue:
      'Revisar lo que proponen otras personas y convertir en actividad lo que sirva, sin volver a cargarlo de cero.',
    puntos: [
      {
        texto:
          '«Para revisar» → Propuestas abre la bandeja, y el número de «Para revisar» suma cuántas ' +
          'están esperando que alguien las mire. Arranca mostrando solo esas: las que ya ' +
          'aceptaste o rechazaste aparecen tildando «Ver aceptadas y rechazadas».',
      },
      {
        texto:
          'Nada de lo que está en la bandeja se ve en el sitio. Una propuesta no se publica: se ' +
          'convierte en actividad, y la actividad se publica como cualquier otra, con el mismo ' +
          'formulario y las mismas revisiones de siempre.',
      },
      {
        texto:
          '«Convertir en actividad» abre el formulario de siempre con lo que la persona escribió ' +
          'ya puesto: título, descripción, encuentros, lugar, arancel. Queda en borrador, así ' +
          'que guardar no publica nada.',
        atadoA: [
          {
            archivo: 'tests/propuestas-conversion.test.ts',
            it: 'la actividad nace borrador: aceptar prellena, no publica (D-17)',
          },
        ],
      },
      {
        texto:
          'Si mandaron una foto, la vas a ver en la ficha y se copia sola a la actividad al ' +
          'convertirla, ya sin los datos ocultos que traía. Nadie más que ustedes la puede ver ' +
          'mientras esté en la bandeja.',
      },
      {
        texto:
          'Los encuentros que salen de una propuesta son nuevos y todavía no están en el ' +
          'calendario, igual que en una copia. Si algún encuentro venía sin hora de fin, queda ' +
          'con dos horas y el aviso de arriba del formulario lo dice para que lo revises.',
        atadoA: [
          {
            archivo: 'tests/propuestas-conversion.test.ts',
            it: 'sin hora de fin, suma las horas por defecto y cruza la medianoche bien',
          },
          {
            archivo: 'tests/propuestas-conversion.test.ts',
            it: 'las horas por defecto están declaradas y se avisan, no se esconden',
          },
        ],
      },
      {
        texto:
          'La propuesta se marca aceptada sola cuando guardás la actividad, no antes. Si esa ' +
          'segunda parte falla, el panel avisa arriba: la actividad quedó creada y la propuesta ' +
          'sigue en la bandeja, así que hay que cerrarla a mano para no cargarla dos veces.',
        cuidado: true,
      },
      {
        texto:
          'La forma de contactar a quien propuso —mail, WhatsApp o Instagram— se ve en la ficha ' +
          'y no sale a ninguna parte: no viaja al formulario, no va al sitio y no va al ' +
          'calendario. Es para repreguntar lo que falte.',
        atadoA: [
          {
            archivo: 'tests/propuestas-conversion.test.ts',
            it: 'el contacto de quien propuso no está en ninguna parte del formulario',
          },
        ],
      },
      {
        texto:
          'No se puede corregir lo que dice una propuesta, y es a propósito: queda como prueba ' +
          'de qué te pidieron. Lo que haya que arreglar se arregla en la actividad que sale de ' +
          'ella.',
      },
      {
        texto:
          'Rechazar pide un motivo, opcional, que no ve nadie más que ustedes. La imagen que ' +
          'hayan mandado se borra en ese mismo momento, así que si después la reabrís, la foto ' +
          'ya no está. El resto de la propuesta queda 30 días y se borra sola: es lo que evita ' +
          'quedarnos con el teléfono de alguien para siempre.',
        cuidado: true,
        /*
         * El vínculo lo pidió el `auditor-privacidad`: es el único punto de este
         * capítulo que promete un **borrado**, y los puntos —a diferencia de los
         * avisos— no tienen el `atadoA` obligatorio, así que la omisión habría
         * pasado en verde. Los dos casos que lo sostienen: que el plazo sea el que
         * dice, y que la rechazada vencida entre de verdad a la lista de borrado.
         */
        atadoA: [
          { archivo: 'tests/retencion.test.ts', it: 'y por default son los 30 días que contestó DEC-13' },
          { archivo: 'tests/retencion.test.ts', it: 'una rechazada hace más de 30 días se borra' },
          {
            archivo: 'tests/propuestas-imagen.test.ts',
            it: 'rechazar borra la imagen, y solo en la transición',
          },
        ],
      },
      {
        texto:
          'Y una propuesta que queda ahí sin que la toques se borra sola a los 30 días, con su ' +
          'imagen — el mismo plazo que la rechazada, contado distinto: desde la última vez que ' +
          'alguien la movió de estado. Marcarla «la estoy mirando» le renueva el plazo, y ' +
          'también devolverla con «Volver a sin mirar» o reabrir una rechazada; abrirla para ' +
          'leerla, no. «Volver a sin mirar» no decide nada ni toca la foto: es la forma de ' +
          'ganar tiempo sin rechazarla. La última semana la ficha ' +
          'dice cuántos días quedan. Ojo con eso: si la bandeja pasa un mes sin mirarse, una ' +
          'propuesta se puede borrar sin que nadie la haya abierto nunca. Las que aceptaste no ' +
          'se borran: ahí el contacto sirve, porque la actividad existe y puede haber que ' +
          'repreguntar.',
        cuidado: true,
        /*
         * Mismo motivo que el punto de arriba: promete un **borrado**, así que va
         * atado. Los tres casos son las tres mitades de la promesa — el plazo, el
         * reloj («mirarla le renueva»), y que la aceptada quede afuera.
         */
        atadoA: [
          {
            archivo: 'tests/retencion.test.ts',
            it: 'una `nueva` que nadie miró en 30 días se borra, contada desde que llegó',
          },
          {
            archivo: 'tests/retencion.test.ts',
            it: 'una que un admin miró ayer NO se borra, aunque haya llegado hace tres meses',
          },
          {
            archivo: 'tests/retencion.test.ts',
            it: 'la aceptada NO vence, ni con todas las fechas vencidas: ahí el contacto sirve',
          },
        ],
      },
      {
        /*
         * **B-863.** El punto de arriba decía «las que aceptaste no se borran» y
         * eso era cierto del documento y **falso de la intención**: la decisión
         * de no hacerlas caducar se tomó por el contacto, y arrastraba también la
         * foto de un tercero sin fecha de vencimiento. Ahora son dos cosas
         * distintas y hay que decirlo separado, porque la consecuencia visible
         * —reabrir una aceptada no trae la foto— aparece meses después.
         */
        texto:
          'De una que aceptaste sí se borra una cosa: la foto original que mandaron. Cuando ' +
          'guardás la actividad, la copia que quedó en su galería la reemplaza y el original se ' +
          'va, así que si después reabrís esa propuesta la foto ya no está —igual que con una ' +
          'rechazada—. Se borra recién al guardar, no al apretar «Convertir»: si abandonás el ' +
          'formulario a mitad de camino, la propuesta se queda con su foto y podés volver a ' +
          'intentarlo. Y si la actividad terminó sin ninguna imagen propia **sin que vos lo ' +
          'decidieras**, el original no se borra en el momento: tenés **30 días desde que la ' +
          'aceptaste** para subir la foto a la actividad. Pasado ese plazo el original se borra ' +
          'igual, aunque la actividad siga sin foto.',
        cuidado: true,
        /*
         * Los tres casos son las tres mitades de lo que promete el punto: que
         * aceptar borre, que el borrado ocurra **después** de verificar la copia
         * (o sea después de guardar), y que sin copia no borre. Van a los casos
         * **puros** y no al de integración —que es el que mira el ciclo entero,
         * `la aceptada conserva el contacto pero no la foto original`— porque un
         * test de integración se saltea sin emuladores y no puede sostener un
         * aviso: es la regla que `tests/ayuda.test.ts` hace cumplir.
         */
        atadoA: [
          {
            archivo: 'tests/propuestas-imagen.test.ts',
            it: 'aceptar también borra el original, y lleva el id de la actividad para verificar',
          },
          {
            archivo: 'tests/propuestas-imagen.test.ts',
            it: 'primero pregunta si la copia está, y recién entonces borra el original',
          },
          {
            archivo: 'tests/propuestas-imagen.test.ts',
            it: 'sin copia en la actividad no borra nada, que es el lado barato de equivocarse',
          },
          // B-871 — y lo que se conservó se borra igual a los 30 días.
          {
            archivo: 'tests/retencion.test.ts',
            it: 'el original de una aceptada se borra a los 30 días de aceptada, contados desde la aceptación',
          },
          {
            archivo: 'tests/retencion.test.ts',
            it: 'y un día antes no: son 30 días para decidir si la foto se usa',
          },
        ],
      },
      {
        /*
         * **B-926.** El punto de arriba explica qué pasa con la foto; éste
         * explica la decisión que ahora se puede tomar sobre ella, que antes no
         * existía: la conversión promovía la foto sola y no había dónde decir
         * que no.
         */
        texto:
          'Cuando convertís una propuesta que trajo foto, el panel te pregunta primero si la ' +
          'actividad se queda con ella. Si decís que no, **el original se borra y no se puede ' +
          'recuperar**: por eso, si la querés guardar, bajala antes con el botón que está al ' +
          'lado de la miniatura. Y si lo que querés es otra foto, decí que no y subila desde el ' +
          'formulario, que se abre a continuación.',
        cuidado: true,
        /*
         * **Tres casos: dos del mecanismo y uno de la pantalla.**
         *
         * El tercero estuvo sin citar hasta B-1131: `tests/ayuda.test.ts` pedía
         * que el archivo terminara en `.test.ts` y el de render termina en
         * `.render.test.tsx`, que el config corre igual. O sea que **la promesa
         * más fuerte de esta pantalla era justo la que no se podía atar a su
         * prueba**. Hoy los sufijos salen del `include` del config, así que el
         * caso de render entra como cualquier otro.
         */
        atadoA: [
          {
            archivo: 'tests/propuestas-imagen.test.ts',
            it: 'una aceptada con la foto descartada borra el original, sin actividad ni copia',
          },
          {
            archivo: 'tests/propuestas-imagen.test.ts',
            it: 'un `fotoDescartada` que no es exactamente `true` NO autoriza el borrado',
          },
          {
            archivo: 'tests/propuestas-panel.render.test.tsx',
            it: 'y el aviso dice que se borra, antes de que alguien lo elija',
          },
        ],
      },
      {
        /*
         * **B-926 (b).** Vale decirlo porque el comportamiento anterior era un
         * error que se manifestaba como un formulario que no guardaba, y quien
         * lo sufrió va a buscar acá si se arregló.
         */
        texto:
          'Y el link de la ficha viene armado del título, así que el formulario abre listo para ' +
          'guardar. Antes llegaba vacío y había que tocarle una letra al título para que ' +
          'apareciera. Revisalo igual antes de publicar: después de publicar queda fijo.',
        atadoA: [
          {
            archivo: 'tests/propuestas-conversion.test.ts',
            it: 'el slug se prellena del título, y queda editable hasta publicar (B-926)',
          },
        ],
      },
      {
        texto:
          'De «qué se llevan», entra lo que ya está en la lista de opciones. Lo que la persona ' +
          'escribió y no está aparece en el aviso de arriba del formulario, para que decidas vos ' +
          'si merece sumarse a la lista.',
        atadoA: [
          {
            archivo: 'tests/propuestas-conversion.test.ts',
            it: 'los slugs conocidos pasan y los inventados no',
          },
        ],
      },
    ],
  },
  {
    id: 'opciones-de-los-desplegables',
    titulo: 'Las opciones de los desplegables',
    paraQue:
      'Arreglar una opción mal escrita, borrar una que sobra, y aprobar las que cargó otro admin — sin tocar ninguna actividad.',
    puntos: [
      {
        texto:
          'Cuenta → «Opciones de los desplegables» abre las cinco listas que se administran solas: ' +
          'arancel, tipo, barrio, plataforma y etiquetas. Al lado de cada valor dice cuántas ' +
          'actividades lo usan.',
      },
      {
        texto:
          'Renombrar cambia solo cómo se lee. La actividad guarda un código interno, no el ' +
          'texto, así que cambiarle el nombre a «A la gorra» no obliga a editar las veinte ' +
          'actividades que la usan: se ven todas con el nombre nuevo en el momento.',
      },
      {
        texto:
          'Por eso mismo, renombrar NO sirve para arreglar una opción cargada por error. Si ' +
          'escribiste «Villa Crepso» y renombrás a «Villa Crespo», las actividades siguen ' +
          'apuntando al código viejo. Para eso hay que borrar la mala y volver a elegir la ' +
          'buena en cada actividad.',
      },
      {
        texto:
          'Borrar una opción no toca las actividades que la usan: quedan apuntando a algo que ya ' +
          'no está en la lista, y se ven con el nombre deducido del código. Si la opción está en ' +
          'uso, el panel avisa cuántas actividades son antes de dejarte borrar.',
      },
      {
        texto:
          'Las opciones base —«Gratis», «A la gorra», «Arancelado» y las demás que vienen de ' +
          'fábrica— no se pueden renombrar ni borrar. Suelen estar cableadas en la lógica del ' +
          'sitio, así que cambiarlas rompería más de lo que arregla.',
      },
      {
        texto:
          'Los tipos de actividad tienen además un botón «Color», que decide con qué tinta ' +
          'escribe el sitio esa categoría: en el listado y en la ficha de cada actividad, que ' +
          'llevan la misma etiqueta del mismo color. Es la única cosa que se puede cambiar de ' +
          'una opción base: «Taller» y «Charla» no se pueden renombrar ni borrar, pero sí ' +
          'pintar.',
      },
      {
        texto:
          'Los doce colores que ofrece son todos los que hay, y es a propósito: cualquiera de ' +
          'ellos se lee bien sobre el fondo del sitio. Por eso no hay un selector de color libre ' +
          '— con uno se podría elegir un amarillo con el que el nombre de la categoría no se lea.',
      },
      {
        texto:
          'Si no elegís ninguno, el color sale del nombre interno del tipo. Eso vale también ' +
          'para un tipo que crees vos con «Otro»: nace con su propio color en vez de nacer sin ' +
          'color. «Automático» vuelve a ese estado.',
      },
      {
        texto:
          'Cuando haya más de un admin cargando, las opciones que cree cada uno van a esperar ' +
          'una aprobación y el botón «Opciones» va a mostrar cuántas hay pendientes. Hoy nacen ' +
          'aprobadas: son todas tuyas.',
      },
      {
        texto:
          'Si una opción está esperando aprobación y la otra cuenta escribe esa misma palabra, ' +
          'se aprueba sola: que dos personas la escriban por separado es buena señal de que la ' +
          'palabra existe. Queda marcada «la usaron dos cuentas», para que se note que no la ' +
          'revisó nadie — si las dos repitieron el mismo error de tipeo, se renombra o se borra ' +
          'como cualquier otra.',
      },
      {
        texto:
          'Los organizadores aprobados tienen una página pública con todo lo que organizan, ' +
          'que se enlaza desde cada actividad suya y Google puede encontrar. Si una persona pide ' +
          'que saquen la suya, usá «Sacar la página»: queda en la lista, sus actividades la ' +
          'siguen nombrando y la página desaparece en unos minutos. No la borres para eso: ' +
          'borrada, vuelve a la lista —y con ella la página— la próxima vez que alguien guarde ' +
          'una actividad suya. Borrar es para lo que no es un organizador de verdad («A conf», ' +
          '«Buscando»), y ahí hay que corregir también esas actividades.',
        cuidado: true,
      },
    ],
  },
  {
    id: 'el-formulario-en-pestanias',
    titulo: 'El formulario está en pestañas',
    paraQue:
      'Cargar una actividad son treinta y pico de campos. Con el interruptor en «PC» están repartidos en nueve pestañas, así que en la pantalla hay una parte a la vez y no todo de arrastre.',
    puntos: [
      {
        texto:
          'Arriba hay una fila de solapas: Qué es, Encuentros, Dónde, Quién, Arancel e ' +
          'inscripción, Material, Opcional, Difusión y Vista previa. La fila queda pegada arriba, ' +
          'así que se cambia de sección sin volver al principio.',
      },
      {
        texto:
          'Lo que cargás no se pierde al cambiar de pestaña: es un solo formulario y se guarda ' +
          'todo junto, con los botones de abajo. Podés ir y venir todas las veces que quieras.',
      },
      {
        texto:
          'Si a una pestaña le falta algo para publicar, la solapa lo dice con un número al lado ' +
          'del nombre. Es la forma de saber qué falta sin abrir las nueve.',
      },
      {
        texto:
          'Y cuando la barra de abajo nombra una sección que falta, tocarla te lleva ahí: cambia ' +
          'de pestaña y baja hasta el campo.',
      },
      {
        texto:
          'Desde el teléfono la fila de solapas se corre para el costado en vez de partirse en ' +
          'tres renglones: así cada solapa queda siempre en el mismo lugar.',
      },
      {
        texto:
          'Todo esto es la vista «PC». Con el interruptor de arriba en «Celular» no hay pestañas: ' +
          'las nueve secciones quedan una debajo de la otra, para recorrerlas con el pulgar. Lo que ' +
          'cargaste no se pierde al cambiar de vista.',
      },
    ],
  },
  {
    id: 'que-es',
    titulo: 'Qué es',
    seccionFormulario: 'Qué es',
    paraQue: 'El tipo, el título, la descripción y el flyer. Va primero porque el resto del formulario se acomoda a lo que elijas acá.',
    impacto:
      'Todo lo de acá es público: el título y la descripción salen a la página de la actividad, al ' +
      'listado del sitio y a la descripción de cada evento del calendario. El tipo decide en qué ' +
      'filtro aparece y de qué color se pinta la categoría. El flyer es lo que se ve en la ' +
      'cartelera y lo que se muestra cuando alguien comparte el link por WhatsApp.',
    ejemplo:
      'Un taller de crónica: tipo «Taller», título «Taller de crónica urbana», y en la descripción ' +
      'qué se va a escribir y para quién es. El título es de donde sale la dirección web, así que ' +
      'conviene dejarlo como va a quedar antes de publicar.',
    puntos: [
      {
        texto:
          'El tipo decide qué campos aparecen en las otras pestañas: un taller pide tallerista, una ' +
          'presentación o una charla piden autor invitado, un club de lectura abre la sección de ' +
          'material. Por eso «Qué es» es la primera: lo que elijas acá cambia el resto.',
      },
      {
        texto:
          'Elegir «club de lectura» además marca solo «es un ciclo» y «tiene material», porque casi ' +
          'siempre es así. Si esta vez no lo es, destildalos.',
      },
      {
        texto:
          'Una «feria» también nace marcada como ciclo, porque suele durar varios días: cargá un ' +
          'encuentro por jornada. No pide tallerista ni abre material.',
      },
      {
        texto:
          'La dirección web se va armando sola con el título mientras la actividad no esté ' +
          'publicada, y se puede editar a mano. Al publicar queda fija.',
        cuidado: true,
      },
      {
        texto:
          'La descripción es lo que la gente lee en el sitio y en el evento del calendario. Conviene ' +
          'que diga qué se hace, para quién es y qué se lleva.',
      },
      {
        texto:
          '«Qué se llevan» es para eso último, y en chips en vez de en prosa: material de lectura, ' +
          'libro, merienda, café, certificado. Enter o coma para agregar, y si lo que necesitás no ' +
          'está en la lista escribilo y se suma para la próxima. Sale en la página de la actividad, ' +
          'debajo del material.',
      },
      {
        texto:
          'Lo que cargues en «Qué se llevan» **no** va al calendario ni al texto para redes, y ' +
          'tampoco se puede filtrar por eso en el sitio. Es a propósito: el evento del calendario ' +
          'dice cuándo y dónde, y un filtro más en el listado angosta los que sí se usan. Si en ' +
          'algún momento hace falta filtrar por «con merienda», se agrega.',
      },
      {
        texto:
          'El estado es el interruptor de todo: «borrador» y «pendiente» no se ven en ningún lado, ' +
          '«publicado» sale al sitio y al calendario, «cancelado» saca los eventos del calendario ' +
          'pero conserva la actividad acá.',
        cuidado: true,
      },
      {
        texto:
          'Y si la actividad ya había estado publicada, «cancelado» tampoco borra su página del ' +
          'sitio: la página queda, con el aviso de que se canceló arriba de todo y sin el botón ' +
          'para anotarse, y las fechas siguen a la vista. Deja de aparecer en el listado, en la ' +
          'búsqueda y en la cartelera, así que solo la ve quien todavía tiene el link. Es a ' +
          'propósito: ese link circuló por Instagram y por WhatsApp, y quien lo abre tiene que ' +
          'encontrar la respuesta a «¿se hace o no se hace?» y no una página de error. Una ' +
          'actividad que nunca se publicó y se pasa directo a cancelada no genera ninguna página.',
        cuidado: true,
        atadoA: [
          // La franja de la cancelada, con su texto propio y con prioridad sobre
          // los otros avisos; y que la página exista solo si estuvo publicada.
          {
            archivo: 'tests/detallePublico.test.ts',
            it: 'la franja lo dice, y con su propio texto: no es «se cancelaron los encuentros»',
          },
          {
            archivo: 'tests/detallePublico.test.ts',
            it: 'sin CTA: ni el botón ni el canal en texto',
          },
          {
            archivo: 'tests/cartelera.test.ts',
            it: 'una actividad CANCELADA no entra, aunque tenga flyer y fecha por venir — B-110',
          },
        ],
      },
      {
        texto:
          'El flyer no es obligatorio, pero es lo que más cambia: con imagen la actividad entra ' +
          'en la cartelera del sitio, que es la página donde están todos los flyers uno al lado ' +
          'del otro, y el link se comparte con algo para mirar. Sin imagen la actividad se ' +
          'publica igual, pero en la cartelera no está.',
      },
      {
        texto:
          'Si cargaste una imagen, conviene describirla: es «Qué se ve en la portada», y aparece ' +
          'debajo del epígrafe en la fila de la portada. No frena la publicación —se puede ' +
          'publicar sin ella— y vale la pena igual: vacía, el sitio dice «Imagen de» y el ' +
          'título, que no describe nada.',
      },
      {
        texto:
          'Se pueden cargar hasta cuatro imágenes: pegando la dirección de una que ya está en ' +
          'otro sitio, o subiendo un archivo tuyo con «Subir una imagen». Las dos conviven en la ' +
          'misma lista y se ven igual en el sitio.',
      },
      {
        texto:
          'Para subir: JPG o PNG, hasta 3 MB cada una y hasta cuatro por actividad. Una foto ' +
          'sacada con el celular sin recortar casi siempre pasa los 3 MB; si el panel la ' +
          'rechaza, te dice cuánto pesa y cuánto es el máximo.',
      },
      {
        texto:
          'Al subir una foto se le quitan los datos ocultos que traen las fotos, entre ellos ' +
          'el lugar exacto donde se sacó. Si el taller es en una casa, esa dirección no se ' +
          'publica sin que nadie se dé cuenta.',
        cuidado: true,
      },
      {
        texto:
          'Unos segundos después de subirla, el servidor la vuelve a guardar más liviana, así ' +
          'que el archivo que se publica no es exactamente el que elegiste. Casi nunca se nota: ' +
          'los flyers que salen de Instagram quedan igual, y los que sí bajan mucho son los ' +
          'PNG, que suelen pesar diez veces más de lo necesario. El máximo de 3 MB para subir ' +
          'no cambia, así que si una foto no entra, hay que recortarla igual.',
      },
      {
        texto:
          '«Portada» es la que va arriba de la página, la que se ve al compartir el link y la ' +
          'que va a la cartelera. Es una sola: elegir otra desmarca la anterior.',
      },
      {
        texto:
          'Las que no son la portada se muestran al final de la página de la actividad, en una ' +
          'tira, en el orden en que las cargaste. En la cartelera va solo la portada: si fueran ' +
          'las cuatro, la pared de flyers pasaría a ser un álbum de fotos.',
      },
      {
        texto:
          'La portada se describe con su propio campo, «Qué se ve en la portada». Contá qué se ' +
          've, no repitas el título: «Flyer con la fecha y el lugar», «Retrato de la autora». Si ' +
          'lo dejás vacío se publica igual, y el sitio dice «Imagen de» y el título, que no ' +
          'describe nada.',
      },
      {
        texto:
          'Las otras no tienen ese campo, y es a propósito: cuatro campos obligatorios se ' +
          'llenarían con «foto», que es peor que nada. Para ellas el epígrafe es lo único que ' +
          'las describe, así que cuando cargás más de una conviene ponerles uno.',
      },
      {
        texto:
          'Las imágenes se muestran enteras y nunca recortadas, así que un flyer vertical se ve ' +
          'completo: el título y la fecha que están escritos adentro no se pierden. Lo único que ' +
          'se limita es el alto, para que la ficha de la actividad no quede fuera de la pantalla.',
      },
    ],
  },
  {
    id: 'encuentros',
    titulo: 'Encuentros',
    seccionFormulario: 'Encuentros',
    paraQue: 'Las fechas. Un ciclo de ocho encuentros es una sola actividad con ocho encuentros, no ocho actividades.',
    impacto:
      'Cada encuentro que cargues acá es un evento en el calendario público, con su fecha, su hora ' +
      'y su tema. Si cancelás uno, ese evento se borra del calendario de todos los que estaban ' +
      'suscriptos. Las fechas también deciden si la actividad aparece como lo que se viene o si ya ' +
      'pasó.',
    ejemplo:
      'Una feria de tres días seguidos: «Cuántos encuentros» 3 y «Cada cuántos días» 1. Un club de ' +
      'lectura de ocho martes: 8 y 7. Después se corrige a mano el que caiga en un feriado — el ' +
      'generador pone las fechas parejas y vos las movés.',
    puntos: [
      {
        texto:
          'Cargado así, en el sitio aparece una sola tarjeta y, si cambia el lugar, se corrige una ' +
          'vez y se actualizan los ocho eventos del calendario.',
      },
      {
        texto:
          'La duración de cada encuentro sale de su hora de inicio y de fin, y puede ser distinta ' +
          'en cada uno.',
      },
      {
        texto:
          '«Generar encuentros» toma la fecha y la duración del primero y arma la serie cada tantos ' +
          'días. Recalcula solo las fechas: el tema, la lectura y la cancelación de cada encuentro ' +
          'se conservan, así que si el ciclo se corre una semana no hay que volver a tipear las ocho ' +
          'lecturas. Un encuentro que antes no existía nace limpio.',
        atadoA: [
          /*
           * Este punto decía «borra los temas y las lecturas», y era cierto
           * hasta B-176. El código pasó a conservarlos y el texto se quedó
           * mintiendo en la dirección más cara —que es la que hace que nadie
           * apriete el botón—, sin que nada fallara: es el caso que B-63 dice
           * que no se puede ver, encontrado en la guía y no en un cartel.
           */
          { archivo: 'tests/sesiones.test.ts', it: 'regenerar conserva el tema, la lectura y la cancelación de cada fila' },
          { archivo: 'tests/sesiones.test.ts', it: 'y las fechas sí se recalculan: es lo único que el generador pisa' },
          { archivo: 'tests/sesiones.test.ts', it: 'pero una fila que no existía antes nace limpia' },
        ],
      },
      {
        texto:
          'Si los encuentros ya están en el calendario, generarlos de nuevo los mueve de día en ' +
          'lugar de borrarlos y volver a crearlos: quien se suscribió los conserva, con sus ' +
          'recordatorios. Si pedís menos de los que hay, los últimos sí se borran del calendario.',
        atadoA: [
          { archivo: 'tests/sesiones.test.ts', it: 'la fila de cada posición hereda el id y su evento de calendario' },
          { archivo: 'tests/sesiones.test.ts', it: 'generar de menos deja afuera las últimas, no las primeras' },
          { archivo: 'tests/calendario.test.ts', it: 'correr la fecha de un encuentro actualiza solo ese' },
        ],
      },
      {
        texto:
          'Después de generarlos, cada fecha se edita por separado: los ciclos siempre tienen un ' +
          'feriado en el medio o una semana que se corre.',
      },
      {
        texto:
          'El tema y la lectura de cada encuentro salen en el evento de ese día, junto con la ' +
          'posición en el ciclo («Encuentro 3 de 8»). El número sale del orden de las fechas y ' +
          'cuenta también los cancelados: cancelar uno no renumera a los demás.',
      },
      {
        texto:
          'Si el organizador dijo el día pero no la hora —pasa con las ferias—, tildá «Horario a ' +
          'confirmar por el organizador» en ese encuentro: se carga solo el día. El sitio dice ' +
          '«Horario a confirmar por el organizador» donde iría la hora, y en el calendario queda ' +
          'como un evento de todo el día. Cuando sepas la hora, destildalo y cargala.',
        atadoA: [
          { archivo: 'tests/horario-a-confirmar.test.ts', it: 'tildar la casilla conserva el día y pone el día entero' },
          { archivo: 'tests/horario-a-confirmar.test.ts', it: 'es de día completo, con el fin exclusivo, y dice la frase arriba de la descripción' },
          { archivo: 'tests/horario-a-confirmar.test.ts', it: 'la página dice la frase entera, sin hora de fin' },
        ],
      },
      {
        texto:
          'Marcar un encuentro como cancelado no lo saca del calendario: su evento pasa a decir ' +
          '«CANCELADO» y, si lo escribís, el motivo, que es público. Borrarlo, en cambio, lo saca ' +
          'del calendario y de acá.',
        cuidado: true,
      },
    ],
  },
  {
    id: 'donde',
    titulo: 'Dónde',
    seccionFormulario: 'Dónde',
    paraQue:
      'Una fila por forma de cursar. Cada una puede ser presencial, virtual o las dos, y trae su ' +
      'propia dirección o plataforma.',
    impacto:
      'El lugar sale a la página de la actividad y al evento del calendario, y de la dirección sale ' +
      'el mapa que abre quien va. El link de la reunión es la excepción: se guarda pero no se ' +
      'publica, salvo que tildes la casilla, y en ese caso sale solo al calendario.',
    ejemplo:
      'Un taller que se da en la librería los martes y por Meet los jueves: dos filas. La primera ' +
      'presencial, con la dirección; la segunda virtual, con la plataforma. En una sola fila ' +
      '«Presencial y virtual» se cargan las dos cosas juntas: es el caso del encuentro que se puede ' +
      'seguir online.',
    puntos: [
      {
        texto:
          'Podés agregar más de una forma de cursar, igual que agregás encuentros. Sirve cuando la ' +
          'misma actividad se da presencial en un lugar y virtual por otro lado: cada fila lleva su ' +
          'dirección o su plataforma, así nadie tiene que adivinar cuál es cuál.',
      },
      {
        texto:
          'La provincia se elige primero, y de ella depende lo que aparece abajo: con CABA se ' +
          'despliegan los barrios, y con cualquier otra provincia, las ciudades. Es obligatoria ' +
          'para publicar, y no por prolijidad: es el primer filtro de lugar del sitio, así que una ' +
          'actividad sin provincia no aparece cuando alguien busca por dónde queda.',
      },
      {
        texto:
          'La ciudad se elige de una lista y ya no se escribe suelta. Si la tuya no está, la ' +
          'agregás con «Otro…» una vez y queda disponible para siempre: así «Mar del Plata» y «mar ' +
          'del plata» no terminan siendo dos lugares distintos que se filtran por separado.',
      },
      {
        /*
         * B-921 — dónde puede cargar una cuenta de una ciudad (D-1150). Le habla
         * a quien carga, que es la que ve el aviso: el admin no tiene ciudad.
         */
        texto:
          'Si tu cuenta es de una ciudad, las actividades que cargás tienen que ser de esa ciudad, ' +
          'con la ciudad elegida en cada sede: apenas elegís una sede en otra —o dejás una sin ' +
          'ciudad—, arriba del formulario aparece un aviso y no se puede guardar. Una actividad solo virtual sí se puede cargar, porque no pasa en ninguna ' +
          'ciudad. Lo que ya habías cargado en otra ciudad no se toca: lo seguís pudiendo editar, ' +
          'pero no mudar a otra ciudad más. Si tu cuenta no tiene ciudad, cargás en cualquiera.',
        atadoA: [
          {
            archivo: 'tests/alcance-de-ciudad.test.ts',
            it: 'crear fuera de su ciudad devuelve `fuera-de-ciudad` y no toca ningún puerto',
          },
          {
            archivo: 'tests/alcance-de-ciudad.test.ts',
            it: 'una actividad solo virtual no queda fuera de ninguna ciudad (D-1151)',
          },
          {
            archivo: 'tests/alcance-de-ciudad.test.ts',
            it: 'una presencial sin ciudad, de una cuenta con ciudad, no se guarda como si fuera virtual (D-1154)',
          },
          {
            archivo: 'tests/alcance-de-ciudad.test.ts',
            it: 'lo ya cargado en otra ciudad se mantiene si no se mueve, y no se muda (D-1153)',
          },
          {
            archivo: 'tests/aviso-fuera-de-su-ciudad.render.test.tsx',
            it: 'aparece apenas la sede es de otra ciudad, con las dos ciudades nombradas',
          },
        ],
      },
      {
        texto:
          'Si cambiás la provincia, el barrio se borra. Es a propósito: los barrios son de CABA, y ' +
          'uno de CABA en un lugar de otra provincia haría que la actividad apareciera filtrada en ' +
          'un lugar donde no pasa. La ciudad, en cambio, se conserva si ya la habías cargado.',
      },
      {
        texto:
          'El «desde» y el «hasta» de cada forma de cursar son opcionales y hoy no se publican en ' +
          'ningún lado: quedan guardados acá para vos. Todavía está por decidirse qué dicen frente ' +
          'a las fechas de los encuentros, y hasta entonces no salen ni al sitio ni al calendario.',
      },
      {
        texto:
          'Si cambiás una fila de presencial a virtual, la dirección que habías cargado se queda en ' +
          'pantalla pero no se guarda ni se publica: se guarda solo el lugar que corresponde a ' +
          'lo que elegiste. Así podés volver atrás sin perder lo escrito.',
      },
      {
        texto:
          'La dirección viaja completa al calendario —lugar, calle, barrio, ciudad— para que Google ' +
          'pueda dibujar el mapa. Con la calle sola el mapa puede caer en otra ciudad, así que vale ' +
          'la pena completar el barrio.',
      },
      {
        texto:
          '«Cómo llegar» (timbre, piso, referencias) sí es público: sale en el sitio y en el evento ' +
          'del calendario. No pongas ahí nada que no quieras que se vea.',
      },
      {
        texto:
          'El link de la reunión se guarda pero no se publica, salvo que tildes la casilla que está ' +
          'debajo. Con cupo, publicarlo deja entrar a cualquiera.',
        cuidado: true,
      },
      {
        texto:
          'Si el lugar es difícil de encontrar —una librería sin número claro, un centro cultural ' +
          'dentro de un predio, una casa en un pasaje— podés marcar el punto exacto: buscalo en ' +
          'Google Maps y pegá el link en el campo del punto en el mapa. Con eso el evento abre el ' +
          'mapa en el lugar y no donde Google adivine.',
      },
      {
        texto:
          'Los links cortos de Maps (los que empiezan con «maps.app.goo.gl») no sirven: no traen la ' +
          'ubicación adentro. Si pegás uno, aparece un botón «Abrir el link» que lo abre en otra ' +
          'pestaña: de ahí copiás el link largo de la barra de direcciones y lo pegás acá. La otra ' +
          'salida es hacer clic derecho sobre el punto en el mapa y pegar los dos números que ' +
          'copia Google.',
      },
      {
        texto:
          'El punto en el mapa es opcional y se puede quitar. Para confirmar que quedó bien, la ' +
          'vista previa del final del formulario muestra la ubicación y el link del mapa tal como ' +
          'van a salir.',
      },
      {
        texto:
          'En «presencial y virtual» se piden las dos cosas en esa misma fila: la gente que va y la ' +
          'que se conecta se anotan igual.',
      },
      {
        texto:
          'El evento del calendario nombra todas las formas de cursar, una por una y con su lugar. ' +
          'La dirección que dibuja el mapa es la de la primera fila que tenga lugar, porque el mapa ' +
          'admite una sola: si querés que sea otra, movela arriba.',
      },
    ],
  },
  {
    id: 'quien',
    titulo: 'Quién',
    seccionFormulario: 'Quién',
    paraQue: 'Quién organiza y quién está adelante. Todo esto es público.',
    impacto:
      'Sale entero al sitio y al evento del calendario: el nombre de quien organiza, el de quien ' +
      'está adelante y sus cuentas de Instagram, que se publican como link. No pongas acá nada que ' +
      'no quieras que se vea.',
    ejemplo:
      'Un club en un centro cultural: organiza «Casa Brandon», y adelante está la persona que ' +
      'coordina, con su Instagram y dos líneas de bio. En una presentación, adelante va el autor ' +
      'invitado.',
    puntos: [
      {
        texto:
          'El organizador es la casa, la librería, la editorial o la persona que convoca. El ' +
          'tallerista —o el autor invitado, en una presentación o una charla— es quien da la ' +
          'actividad. Pueden ser la misma persona: entonces va en los dos lados.',
      },
      {
        texto:
          'El organizador se escribe y el campo te sugiere los que ya están cargados. Si aparece, ' +
          'elegilo: así todas sus actividades quedan juntas. Si abajo dice que es nuevo, se suma a ' +
          'la lista al guardar; fijate antes que no esté escrito de otra forma. Si escribís algo ' +
          'que no es un organizador —«A conf», una cuenta de Instagram, el barrio—, el campo ' +
          'te avisa: no frena el guardado, pero así sale en el sitio. Y si es uno que ya cargaste ' +
          'antes, su Instagram y su web se completan solos, sin pisar lo que ya escribiste; si ' +
          'abriste una actividad que ya lo tenía, abajo te los ofrece y «Completar» los pone.',
      },
      {
        texto:
          'La bio sale completa en el sitio y en el evento del calendario. Dos o tres líneas ' +
          'alcanzan; es una presentación, no un curriculum.',
      },
      {
        texto:
          'En una presentación o una charla se carga además el libro que se presenta. Va en su ' +
          'propio campo y no dentro de la descripción: así se puede mostrar aparte, y alguien que ' +
          'busca el título del libro encuentra la actividad. El autor del libro se llena solo ' +
          'cuando es distinto de la persona invitada —una traducción, una antología, un autor que ' +
          'no viene—; si el autor es quien viene, alcanza con cargarlo arriba. El título y el ' +
          'autor salen en el sitio y en el evento del calendario.',
      },
      {
        texto:
          'En Instagram podés escribir la cuenta con o sin arroba, o pegar el link del perfil: al ' +
          'salir del campo queda «casabrandon». Si lo que pusiste no parece una cuenta —un link a ' +
          'un posteo, «Casa Brandon / IG»—, abajo del campo aparece un aviso: la actividad se ' +
          'publica igual, pero ese texto sale tal cual, sin link. Revisalo antes de publicar.',
      },
    ],
  },
  {
    id: 'arancel',
    titulo: 'Arancel e inscripción',
    seccionFormulario: 'Arancel e inscripción',
    paraQue: 'Cuánto sale y por dónde se anota la gente.',
    impacto:
      'El arancel sale al sitio como una etiqueta —«Gratis», «A la gorra»— y, si cargás el monto, ' +
      'con el precio al lado. Es uno de los filtros con los que la gente busca. El canal de inscripción sale al sitio y al calendario: el mail, ' +
      'el teléfono o el arroba que pongas ahí queda público y lo pueden levantar los robots, así ' +
      'que usá uno de trabajo.',
    ejemplo:
      'Un taller a la gorra al que se anotan por mensaje: arancel «A la gorra», por dónde «DM al ' +
      'Instagram», y en el destino la cuenta. Si además tiene cupo, el número va en «cupo» y el día ' +
      'que se llene lo marcás desde el listado, sin abrir el formulario.',
    puntos: [
      {
        texto:
          'Si el arancel se paga, aparece el campo «Monto». Es opcional: cargalo en pesos y sin ' +
          'centavos —15000— y se publica como «$15.000», pegado al arancel, en el listado, en la ' +
          'página de la actividad, en el evento del calendario y en el texto para redes. Google ' +
          'además lo muestra como precio en el resultado de búsqueda.',
      },
      {
        texto:
          'Con «Gratis» o «A la gorra» el campo no aparece: no hay precio que publicar. Y si ' +
          'cargaste un monto y después cambiás el arancel a uno de esos dos, el monto se borra ' +
          'solo — así no queda un número escondido que después frene el guardado.',
      },
      {
        texto:
          'El arancel no viene elegido a propósito. Si viniera puesto en «Gratis» y alguna vez nadie ' +
          'lo corrigiera, un taller pago se publicaría como gratuito y la gente llegaría esperando ' +
          'no pagar.',
      },
      {
        texto:
          '«A la gorra» es una opción como cualquier otra, no un caso raro: en el circuito literario ' +
          'es la mitad de los casos.',
      },
      {
        texto:
          'Lo que no entra en la lista va en las notas: «dos cuotas», «incluye el material», ' +
          '«descuento para estudiantes». Se publica tal cual.',
      },
      {
        texto:
          'El destino de la inscripción es público, y lo leen también los robots que juntan ' +
          'direcciones y teléfonos. Usá un contacto de trabajo, no el teléfono personal.',
        cuidado: true,
      },
      {
        texto:
          'La fecha de cierre es informativa: pasada esa fecha el sitio muestra la inscripción como ' +
          'cerrada, pero no se apaga nada solo ni se avisa a nadie.',
      },
      {
        texto:
          'El cupo se carga una vez y no se vuelve a mirar solo: que se hayan anotado doce de doce ' +
          'no lo sabe nadie más que vos. Para eso está «Marcar cupo completo» en el menú «⋯» del ' +
          'listado; acá abajo aparece un aviso cuando está marcada, pero se prende y se apaga ' +
          'desde el listado.',
      },
    ],
  },
  {
    id: 'material',
    titulo: 'Material',
    seccionFormulario: 'Material',
    paraQue: 'Lecturas, guías y contexto. Aparece sobre todo en los clubes de lectura.',
    impacto:
      'Los títulos del material salen siempre —al sitio y al evento del calendario— y los links ' +
      'solo si tildás «público». Lo que no es público se ve como el título y cuándo llega, sin el ' +
      'link: así se puede contar qué incluye sin regalar el archivo.',
    ejemplo:
      'Un club de lectura: la novela del mes como lectura, con entrega «al inscribirse» y sin ' +
      'tildar público —el link se lo mandás a quien se anota—; y una playlist con entrega «previo ' +
      'al encuentro», esa sí pública.',
    puntos: [
      {
        texto:
          'Cada ítem dice cuándo se entrega: antes del encuentro, al inscribirse, durante el mes o ' +
          'en el encuentro mismo. Eso también se publica, así que la gente sabe qué esperar. Un ítem ' +
          'cargado como «Otro» sale con el título y el momento, sin la palabra «Otro».',
      },
      {
        texto:
          'La casilla «público» de cada ítem decide si el link se ve sin inscribirse. Destildada, ' +
          'afuera se ve el título y el tipo del material, nunca el link.',
        cuidado: true,
      },
      {
        texto:
          'Por eso es el lugar del archivo de la lectura: dejándolo privado podés anunciar que hay ' +
          'material sin regalarlo.',
      },
    ],
  },
  {
    id: 'opcional',
    titulo: 'Opcional',
    seccionFormulario: 'Opcional',
    paraQue: 'Etiquetas y destacado. Nada de esto es obligatorio, pero las etiquetas son las que hacen que la gente encuentre la actividad. Las imágenes se mudaron a «Qué es».',
    impacto:
      'Las etiquetas salen al sitio y son con las que la gente filtra: una actividad sin etiquetas ' +
      'se encuentra solo buscándola por su nombre. «Destacada» la hace aparecer arriba en el sitio, ' +
      'y desde el listado del panel se ve cuáles marcaste.',
    ejemplo:
      'Un taller de escritura de no ficción: etiquetas «crónica», «no ficción» y «principiantes». ' +
      'Destacada, la del mes que querés empujar — si están todas destacadas, ninguna lo está.',
    puntos: [
      {
        texto:
          'Las etiquetas son los filtros del sitio. Pocas y repetidas filtran bien; muchas e ' +
          'inventadas no filtran nada. Tres bien puestas alcanzan.',
      },
      {
        texto:
          'Escribí la etiqueta como querés que se lea, con la mayúscula donde va: se muestra tal ' +
          'cual en el sitio y en el calendario.',
      },
      { texto: '«Destacar» es para que la actividad salga en la portada del sitio.' },
    ],
  },
  {
    id: 'listas',
    titulo: 'Las listas que crecen solas',
    paraQue: 'Cómo funcionan los desplegables de tipo, barrio, arancel, plataforma y etiquetas, que aprenden lo que vas cargando.',
    puntos: [
      {
        texto:
          'Si lo que necesitás no está en la lista, lo escribís y queda agregado para la próxima. No ' +
          'hay que pedirle a nadie que lo agregue.',
      },
      {
        texto:
          'Antes de crear una opción nueva, mirá lo que aparece mientras escribís: si tipeás «gor» y ' +
          'aparece «A la gorra», usá esa. Así no terminan cuatro versiones de lo mismo en los ' +
          'filtros del sitio.',
      },
      {
        texto:
          'Si lo que escribís es una manera distinta de escribir algo que ya existe, el panel avisa ' +
          'que va a usar la opción que ya está en lugar de crear otra.',
      },
      {
        texto:
          'Las opciones nuevas se guardan cuando guardás la actividad, no cuando las escribís: si ' +
          'abandonás el formulario a mitad de camino, no queda nada dando vueltas.',
      },
      {
        // B-177 — esto no se adivina mirando la pantalla: son **dos** escrituras,
        // primero la actividad y después la opción nueva, y la segunda puede
        // fallar sola. Hasta que existió el aviso, el guardado se veía perfecto.
        texto:
          'Son dos pasos, primero la actividad y después la opción nueva, así que muy de vez en ' +
          'cuando la actividad se guarda bien y la opción no llega a la lista. Cuando pasa, el ' +
          'panel te avisa arriba y te dice cuál: la actividad quedó igual con esa opción, lo ' +
          'único que falta es agregarla a la lista para la próxima. Se arregla eligiéndola otra ' +
          'vez y guardando, o creándola en «Opciones».',
        atadoA: [
          {
            archivo: 'tests/formulario-dominio.test.ts',
            it: 'si falla el registro de la etiqueta, el guardado igual es ok',
          },
          {
            archivo: 'tests/senales-del-guardado.test.ts',
            it: 'el formulario le pasa las etiquetas a quien sobrevive al guardado',
          },
        ],
      },
      {
        texto:
          'Las opciones de fábrica (los tipos de actividad, «Gratis», «A la gorra») no se pueden ' +
          'borrar ni renombrar desde acá.',
      },
    ],
  },
  {
    id: 'difusion',
    titulo: 'Difusión',
    seccionFormulario: 'Difusión',
    paraQue: 'Tu cuaderno de trabajo. Es la única parte del formulario que no sale a ningún lado.',
    impacto:
      'Nada. Es la única parte del formulario que no sale al sitio, ni al calendario, ni al texto ' +
      'para redes: se guarda para vos y para la otra cuenta.',
    ejemplo:
      'Las cuentas a arrobar cuando publiques el posteo —la del centro cultural, la de quien da el ' +
      'taller—, y en las notas lo que haga falta acordarse: «falta confirmar la sala», «el flyer lo ' +
      'manda ella el lunes».',
    puntos: [
      {
        texto:
          '«Arrobar al publicar» es la lista de cuentas para etiquetar cuando subas el posteo a las ' +
          'redes. Queda anotada acá; no se publica sola en ninguna parte.',
      },
      {
        texto:
          'El texto para publicar suma solo, al final, la cuenta de Instagram del organizador y la ' +
          'del tallerista. Si en esta actividad no querés etiquetar a alguno, tildá «No arrobar al ' +
          'organizador» o «No arrobar al tallerista». Lo que escribas en «Arrobar al publicar» sale ' +
          'igual.',
      },
      {
        texto:
          'Las notas internas son para vos y para la otra persona que carga: «confirmar con la ' +
          'librería», «pedir fotos», «el año pasado vinieron doce».',
      },
      {
        texto:
          'Si dudás de dónde poner algo que no tiene que verse, la respuesta es acá.',
      },
    ],
  },
  {
    id: 'texto-para-redes',
    titulo: 'Texto para publicar',
    seccionFormulario: 'Texto para publicar',
    paraQue: 'El posteo armado con lo que ya cargaste, para copiar y pegar.',
    impacto:
      'Nada por su cuenta: es un texto armado con lo que ya cargaste, para que lo copies. Lo que ' +
      'publiques con eso sale porque lo pegaste vos, no porque el panel lo mande a ningún lado.',
    ejemplo:
      'Terminás de cargar el ciclo, abrís esta sección, tocás «Copiar» en la variante «anuncio» y ' +
      'lo pegás en Instagram. Antes de cada encuentro, la variante «recordatorio» trae ese ' +
      'encuentro solo, con su tema.',
    puntos: [
      {
        texto:
          '«Anuncio» trae todas las fechas del ciclo: es para cuando abre la inscripción. ' +
          '«Recordatorio» trae solo el próximo encuentro, con su tema y su lectura: es para el ' +
          'día antes.',
      },
      {
        texto:
          'Los handles del final salen de «Arrobar al publicar», más el Instagram del ' +
          'organizador y el de quien está al frente. La misma cuenta escrita distinto ' +
          '—«@CasaBrandon», «casabrandon»— sale una sola vez.',
        atadoA: [
          {
            archivo: 'tests/textoRedes.test.ts',
            it: 'la misma cuenta escrita distinto sale una sola vez (B-133)',
          },
        ],
      },
      {
        texto:
          'El link de la reunión no sale nunca, ni con «Publicar el link» tildado: en el ' +
          'calendario vos decidís, pero un posteo se copia y no se despublica. Las notas ' +
          'internas de Difusión tampoco salen.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/textoRedes.test.ts',
            it: 'el link de la reunión no sale, ni con `urlPublica: true` (§5.1, trampa 5)',
          },
        ],
      },
      {
        texto:
          'Si marcaste «Cupo completo», el texto lo dice arriba y deja igual el contacto de ' +
          'inscripción: siempre hay quien quiere anotarse por si se cae alguien.',
        atadoA: [
          {
            archivo: 'tests/textoRedes.test.ts',
            it: 'el cupo completo no esconde el canal, va arriba y con el paréntesis (D-127)',
          },
        ],
      },
      {
        texto:
          '«Armar la placa para Instagram», debajo del texto, dibuja la imagen del posteo: la ' +
          'fecha, el lugar, el arancel y cómo inscribirse, con la portada si es una foto que ' +
          'subiste al panel (una foto de otro sitio no se puede usar). Se baja y se sube a mano.',
      },
      {
        texto:
          'Con las casillas de «Qué lleva la placa» sacás las filas que no querés —la foto, ' +
          'quién lo da, cuándo, dónde, el arancel, la inscripción o la dirección de la página—. ' +
          'El tipo y el título van siempre. Tu elección queda guardada en este navegador para ' +
          'las próximas placas.',
        atadoA: [
          {
            archivo: 'tests/placa-de-actividad.render.test.tsx',
            it: 'arranca con todas tildadas, y sacar una queda recordado',
          },
        ],
      },
      {
        texto:
          'La placa no lleva el número, el mail ni la cuenta de inscripción —dice solo por dónde—, ' +
          'ni la dirección exacta, ni las notas del arancel: una imagen se comparte sin el texto ' +
          'y no se despublica. Esos datos van en el texto de arriba.',
        cuidado: true,
        atadoA: [
          {
            archivo: 'tests/placas.test.ts',
            it: 'no lleva el destino de la inscripción ni la dirección, aunque el texto sí',
          },
        ],
      },
      {
        texto:
          'El texto no lleva la descripción ni un link a la actividad: la prosa es tuya, y la ' +
          'página del sitio todavía no existe. Lo que se automatiza es el bloque de datos, que ' +
          'es lo que se copia mal.',
      },
    ],
  },
  {
    id: 'vista-previa',
    titulo: 'Vista previa del evento',
    seccionFormulario: 'Vista previa del evento',
    paraQue: 'Ver el evento del calendario antes de publicarlo. Es el último paso, y el más barato.',
    impacto:
      'Nada: es una vista, no escribe nada. Muestra el evento del calendario tal como va a quedar ' +
      'cuando publiques, con el título, la descripción, el lugar y el link del mapa armados.',
    ejemplo:
      'Antes de pasar la actividad a «publicado», abrís esta sección y leés el evento como lo va a ' +
      'leer quien esté suscripto al calendario. Es donde se nota la dirección incompleta o la ' +
      'descripción que quedó a medias.',
    puntos: [
      {
        texto:
          'Elegís un encuentro y ves el título, la ubicación y el texto completo del evento, tal ' +
          'como los va a ver cualquiera que esté suscrito al calendario.',
      },
      {
        texto:
          'No es una aproximación: lo arma exactamente lo mismo que publica el evento. Si el link de ' +
          'la reunión no aparece ahí, no se publica; si aparece, se publica.',
      },
      {
        texto:
          'Cuando avisa en rojo que el link de la reunión va a salir publicado, es literal. Si no ' +
          'era la idea, destildá la casilla de la sección «Dónde».',
        cuidado: true,
      },
      {
        texto:
          'Si la actividad está en borrador, te muestra cómo quedaría y aclara que hoy ese evento ' +
          'no existe en el calendario. Si el encuentro está cancelado, te muestra el evento tal ' +
          'como lo ve la gente: con «CANCELADO» y el motivo.',
      },
      {
        texto:
          'Corregir acá no toca el calendario. Corregir después de publicar sí, y la gente lo ve.',
      },
    ],
  },
  {
    id: 'version',
    titulo: 'Cuando el panel se actualiza',
    paraQue: 'Qué significa el aviso amarillo de arriba, que aparece cuando el panel cambió mientras lo tenías abierto.',
    puntos: [
      {
        texto:
          'El panel se mejora seguido. Si lo dejás abierto en una pestaña, esa pestaña se queda con ' +
          'la versión de cuando la abriste.',
      },
      {
        texto:
          'Si no estás cargando nada, el panel se pone al día solo y no te avisa: no hay nada que ' +
          'decidir.',
      },
      {
        texto:
          'Si estás en medio de un formulario, no se actualiza solo: te avisa arriba y espera. ' +
          'Actualizar en ese momento borraría lo que estás cargando. Guardá, y ahí se pone al día ' +
          'sin preguntarte.',
        cuidado: true,
      },
      {
        texto:
          'El aviso no tiene botón para cerrarlo, a propósito: si se pudiera cerrar de un toque, se ' +
          'cerraría sin leerlo. Se va cuando el problema se resolvió.',
      },
      {
        texto:
          'Los dos códigos que muestra el aviso son las versiones: la que estás usando y la ' +
          'publicada. Si algo anda mal y lo contás, copialos: dicen exactamente con qué panel ' +
          'estabas trabajando.',
      },
      {
        texto:
          'Si el aviso dice que actualizar no alcanzó, cerrá la pestaña y volvé a abrirla.',
      },
    ],
  },
  {
    id: 'novedades',
    titulo: 'Qué hay de nuevo',
    paraQue: 'Cómo enterarte de lo que cambió en el panel sin que nadie te lo cuente.',
    puntos: [
      {
        texto:
          'La pestaña «Novedades», acá al lado, lista lo que se fue agregando: lo más nuevo arriba, ' +
          'en orden.',
      },
      {
        texto:
          'Cuando hay algo que todavía no viste, el botón «Ayuda» del menú muestra un número. ' +
          'Al abrir las novedades el número desaparece.',
      },
      {
        texto:
          'Cada novedad dice qué podés hacer ahora que antes no podías, y dónde está en el panel.',
      },
      {
        texto:
          'Lo visto se recuerda en el navegador que estés usando: si entrás desde el teléfono y ' +
          'desde la computadora, cada uno lleva su cuenta.',
      },
    ],
  },
  {
    id: 'telefono',
    titulo: 'Cargar desde el teléfono',
    paraQue: 'El panel se usa igual desde un teléfono; hay un par de cosas que están puestas para eso.',
    puntos: [
      {
        texto:
          'Los botones de guardar están siempre abajo, en una barra fija: no hay que volver al final ' +
          'del formulario para guardar.',
      },
      {
        texto:
          'Cuando algo está mal cargado, esa barra nombra lo que falta —los campos si son pocos, ' +
          'las secciones con su cuenta si son muchos— y tocando un nombre te lleva ahí: cambia a ' +
          'la pestaña de esa sección y baja hasta el campo. El detalle también está al lado de ' +
          'cada campo, en rojo.',
      },
      {
        texto:
          'Si la actividad se puede guardar pero todavía no está para publicarse, la misma barra ' +
          'lo avisa en gris. Eso no frena el guardado: es para que no te enteres de lo que falta ' +
          'el día que quieras publicarla.',
      },
      {
        texto:
          'Cuando ya no falta nada para publicar, la barra puede avisarte en gris lo que Google ' +
          'no va a mostrar de la actividad: la foto, quién la da, la web del organizador o el ' +
          'precio. Se publica igual; es para que sepas qué se pierde. Tocando cada dato te ' +
          'lleva a donde se carga.',
      },
      {
        texto:
          'Las secciones «Material», «Opcional» y «Difusión» arrancan cerradas para que el ' +
          'formulario no sea infinito. Se abren tocando el título, y la que abras o cierres ' +
          'queda así para la próxima.',
      },
    ],
  },
];

/**
 * B-62 — el capítulo que explica **esta** sección del formulario, o `null`.
 *
 * La guía se abre desde el encabezado y muestra desplegado el capítulo de la
 * pantalla en la que estás, y eso alcanzaba mientras la unidad fuera la pantalla.
 * No lo es: la duda aparece mirando «Difusión», no pensando en abrir la ayuda.
 * Con esto, el «?» de al lado de cada título abre la guía **en ese capítulo**.
 *
 * Se busca por el **título de la sección** y no por un id nuevo a propósito:
 * `seccionFormulario` ya es exactamente ese vínculo, y `tests/ayuda.test.ts` ya
 * exige que ninguna sección del formulario se quede sin capítulo. Un id aparte
 * sería una segunda lista que mantener de acuerdo con la primera, que es la
 * clase de B-75.
 */
export const capituloDeSeccion = (tituloDeSeccion: string): CapituloAyuda | null =>
  CAPITULOS.find((c) => c.seccionFormulario === tituloDeSeccion) ?? null;

/** Capítulo por el que conviene abrir la guía según desde dónde se la pidió. */
export const CAPITULO_POR_CONTEXTO = {
  lista: 'listado',
  formulario: 'flujo',
  calendario: 'calendario',
  propuestas: 'propuestas',
  // B-901 — la Guía. Es la única pantalla del panel cuyo contenido **no es una
  // actividad**, así que abrir la ayuda en «Cómo llega una actividad a la gente»
  // sería mandar a leer lo que no se está mirando (era B-795 con otra cara).
  librerias: 'librerias',
  // B-832 — la segunda pantalla de la Guía. Mismo motivo que la de librerías:
  // abrir la ayuda en «Cómo llega una actividad a la gente» sería mandar a leer
  // lo que no se está mirando (era B-795 con otra cara).
  suscripciones: 'suscripciones',
  // B-833 — la tercera pantalla de la Guía. Mismo motivo que las otras dos.
  lugares: 'lugares',
  // B-960 — la cuarta pantalla de la Guía. Mismo motivo que las otras tres.
  bibliotecas: 'bibliotecas',
  // B-2229 — la quinta pantalla de la Guía.
  emprendimientos: 'emprendimientos',
  // B-2230 — la sexta pantalla de la Guía.
  ferias: 'ferias',
  // B-959 — las efemérides. Tampoco son una actividad: abrir la ayuda en el
  // flujo de carga sería mandar a leer lo que no se está mirando.
  efemerides: 'efemerides',
  // 2026-12-03 — las dos pantallas nuevas tienen su capítulo.
  faltantes: 'datos-que-faltan',
  publicidad: 'publicidad',
  // B-2243 — la bandeja «Para revisar».
  revisar: 'para-revisar',
  // B-2260 — las placas de la agenda.
  placas: 'placas-de-la-agenda',
} as const;

export type ContextoAyuda = keyof typeof CAPITULO_POR_CONTEXTO;
