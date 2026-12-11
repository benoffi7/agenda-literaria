import type { ActividadConId, ActividadForm } from '@/types/actividad';
import type { LibreriaConId } from '@/types/libreria';
import type { SuscripcionLiterariaConId } from '@/types/suscripcion-literaria';
import type { LugarConId } from '@/types/lugar';
import type { BibliotecaConId } from '@/types/biblioteca';
import type { EmprendimientoConId } from '@/types/emprendimiento';
import type { FeriaConId } from '@/types/feria';
import type { EfemerideConId } from '@/types/efemeride';
import type { AnuncianteConId, CampanaConId } from '@/types/publicidad';
import {
  esFichaDeDirectorio,
  type FichaDeDirectorio,
  type IdDirectorio,
} from '@/lib/directorios';
import { REGISTRO_DE_VISTAS, type TipoDeVista } from '@/lib/registroDeVistas';

/**
 * Las pantallas del panel, una por `tipo` (M-17). La leen el chasis
 * (`AdminApp.tsx`), que decide cuál está abierta, y el router
 * (`PantallaDelPanel.tsx`), que la monta. Es solo tipos y una función pura: no
 * arrastra nada al chunk del login (B-09, D-51).
 */
export type Vista =
  // B-2243 — la bandeja «Para revisar»: todo lo que espera una decisión.
  | { tipo: 'revisar' }
  | { tipo: 'lista' }
  | { tipo: 'nueva' }
  // Roadmap 2.8 — `sesion`: el encuentro en el que abre, cuando se llega desde
  // un recordatorio del lunes para cancelarlo o cambiarlo.
  | { tipo: 'editar'; actividad: ActividadConId; sesion?: string }
  // B-11 — la copia viaja como form, no como documento: se guarda por el camino
  // de creación, así el id, el slug y `createdAt`/`createdBy` son de la copia.
  | { tipo: 'duplicar'; copia: ActividadForm; tituloOrigen: string }
  | { tipo: 'reportes' }
  // La vista calendario es de solo lectura: enumera encuentros y, al tocar uno,
  // abre la actividad. No necesita estado propio (D-70).
  | { tipo: 'calendario' }
  // B-40 — historial de versiones de UNA actividad. Lleva la actividad y no solo
  // su id porque la comparación es contra el documento actual, y el listado ya
  // lo tiene en memoria: entrar no cuesta una lectura.
  | { tipo: 'historial'; actividad: ActividadConId }
  // B-170 — administración de las taxonomías del §4. No lleva estado: la
  // pantalla lee `/opciones/*` sola.
  | { tipo: 'taxonomias' }
  // B-370 — «Estado del catálogo», el tablero de docs/16-analitica-del-sitio.md.
  // No lleva estado: la pantalla lee `/actividades` sola, como el listado.
  | { tipo: 'estadisticas' }
  // B-830 — la bandeja de propuestas. Como `reportes`: no lleva estado, la
  // pantalla lee `/propuestas` sola.
  | { tipo: 'propuestas' }
  /*
   * B-830 — una propuesta convertida en formulario. Es `duplicar` con dos
   * diferencias, y las dos son de D-600:
   *
   *  - lleva los `avisos` de lo que la conversión **no** pudo prellenar, que se
   *    leen mientras se corrige;
   *  - y lleva `alGuardar`, el segundo movimiento: marcar la propuesta aceptada
   *    con el id de la actividad **recién cuando la actividad existe**. La
   *    función la arma la bandeja (es la que puede escribir en `/propuestas`) y
   *    viaja acá adentro por el corte del bundle: `AdminApp` está en el chunk del
   *    login y no puede importar nada que toque Firestore (B-09, D-51).
   */
  | {
      tipo: 'convertir';
      copia: ActividadForm;
      tituloOrigen: string;
      avisos: readonly string[];
      /** B-1235 — la foto que pidieron usar y no entró: la alerta del formulario. */
      imagenNoPromovida: string | null;
      alGuardar: (actividadId: string) => Promise<void>;
    }
  /*
   * **La Guía: dos vistas por directorio, derivadas del registro** — B-2241.
   * `{ tipo: 'librerias' }` es la bandeja; `{ tipo: 'libreria', ficha? }`, su
   * formulario, con la ficha que se edita o nada si es un alta. Son dos y no
   * una por el aviso de salida (B-35): `debeConfirmarSalida` pregunta por
   * `vista.tipo`, así que un formulario montado adentro de la bandeja se
   * abandonaría sin decir nada. Las dos montan el **mismo** componente, que
   * mantiene viva la suscripción a la colección al abrir y cerrar el formulario.
   *
   * Hasta B-2241 eran diez líneas, dos por directorio; ahora salen de
   * `DIRECTORIOS` y de `FichasDeDirectorio` (abajo).
   */
  | VistaDeBandeja
  | VistaDeFicha
  /*
   * B-959 — las efemérides. Dos vistas por el mismo motivo que las de la Guía
   * (el aviso de salida, B-35), montando el mismo componente para que la
   * suscripción a la colección siga viva con el formulario abierto.
   */
  | { tipo: 'efemerides' }
  | { tipo: 'efemeride'; efemeride?: EfemerideConId }
  /*
   * B-1230 — el borrador del correo semanal. No lleva estado y **no lee
   * Firestore**: se arma con el `/events.json` publicado (D-801), así que es la
   * única vista del panel que no depende de la sesión más que para llegar.
   */
  | { tipo: 'boletin' }
  // B-2260 — las placas de la agenda. Como el correo, lee el `events.json` y no lleva estado.
  | { tipo: 'placas' }
  // B-2233 — la bandeja de datos que faltan (el punto en el mapa, la foto). No
  // lleva estado: la pantalla lee las fichas publicadas sola.
  | { tipo: 'faltantes' }
  /*
   * B-2231 — la publicidad: anunciantes, campañas y sus banners. **Una sola
   * vista** con las pestañas y los formularios adentro: se entra solo desde el
   * listado y se sale por «Volver» o «Cancelar» (D-1279).
   */
  | { tipo: 'publicidad' }
  /*
   * B-2251 — el formulario de una campaña o de un anunciante. Era estado local
   * adentro de `publicidad`, así que ninguna salida avisaba de los cambios sin
   * guardar. Dos vistas que montan el mismo componente, como las efemérides:
   * la pestaña elegida y la suscripción sobreviven al abrir y cerrar.
   */
  | { tipo: 'anuncio'; editando: EdicionDePublicidad };

/** B-2251 — qué formulario de Publicidad está abierto; sin el documento, es un alta. */
export type EdicionDePublicidad =
  | { tipo: 'campana'; campana?: CampanaConId }
  | { tipo: 'anunciante'; anunciante?: AnuncianteConId };

/**
 * **La ficha que edita el formulario de cada directorio** — B-2241. Es la única
 * línea por directorio que queda en este archivo, y no se puede olvidar: el
 * tipo de abajo recorre `FichaDeDirectorio` y no compila si falta una.
 */
interface FichasDeDirectorio {
  libreria: LibreriaConId;
  suscripcion: SuscripcionLiterariaConId;
  lugar: LugarConId;
  biblioteca: BibliotecaConId;
  emprendimiento: EmprendimientoConId;
  feria: FeriaConId;
}

/** La bandeja de un directorio de la Guía. */
export type VistaDeBandeja = { tipo: IdDirectorio };

/** El formulario de una ficha de la Guía, con la ficha o nada si es un alta. */
export type VistaDeFicha = {
  [F in FichaDeDirectorio]: { tipo: F; ficha?: FichasDeDirectorio[F] };
}[FichaDeDirectorio];

/**
 * **El tipo `Vista` y el registro nombran las mismas pantallas** — B-2241.
 * Si se suma una pantalla a uno y no al otro, esta línea no compila: es lo que
 * reemplaza al chequeo que leía el fuente en `tests/rol-del-panel.test.ts`.
 */
type Iguales<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
export const VISTA_Y_REGISTRO_COINCIDEN: Iguales<Vista['tipo'], TipoDeVista> = true;

/**
 * Las pantallas a las que vuelve un formulario al guardar o cancelar: las que
 * abren uno y no llevan nada adentro. El porqué de que exista está en el
 * `volverA` de `AdminApp`. Las bandejas de la Guía entran todas (B-2241).
 */
export type DestinoDeVolver =
  | 'revisar'
  | 'lista'
  | 'calendario'
  | 'estadisticas'
  | 'propuestas'
  | 'efemerides'
  // Roadmap 2.8 — después de cancelar un encuentro desde los recordatorios, se
  // vuelve al lunes de difusión: hay más recordatorios para mirar.
  | 'boletin'
  // B-2233 — después de completar una ficha se vuelve a la lista de lo que falta.
  | 'faltantes'
  // B-2251 — de una campaña o un anunciante se vuelve a las pestañas de Publicidad.
  | 'publicidad'
  | IdDirectorio;

/**
 * El título del encabezado. **Desde B-2241 sale del registro**
 * (`REGISTRO_DE_VISTAS`); acá quedan solo las pantallas que abren un documento
 * y se titulan con su nombre. Una ficha de la Guía que ya existe se llama como
 * ella; una nueva, con el `fichaNueva` de su directorio.
 */
export const tituloDeLaVista = (vista: Vista): string => {
  switch (vista.tipo) {
    case 'editar':
      return vista.actividad.titulo;
    case 'duplicar':
      return `Copia de ${vista.tituloOrigen}`;
    case 'historial':
      return `Historial de ${vista.actividad.titulo}`;
    case 'convertir':
      return `Propuesta de ${vista.tituloOrigen}`;
    case 'efemeride':
      return vista.efemeride ? vista.efemeride.titulo : REGISTRO_DE_VISTAS.efemeride.titulo;
    case 'anuncio':
      if (vista.editando.tipo === 'campana')
        return vista.editando.campana?.nombre ?? 'Campaña nueva';
      return vista.editando.anunciante?.nombre ?? 'Anunciante nuevo';
  }
  if (esFichaDeDirectorio(vista.tipo) && 'ficha' in vista && vista.ficha) return vista.ficha.nombre;
  return REGISTRO_DE_VISTAS[vista.tipo].titulo;
};

/**
 * **Dónde está parado el calendario del panel** — pedido del dueño
 * (2026-12-05): «el volver de una actividad me va al calendario cuando debería
 * ir al día que estaba mirando».
 *
 * Vive en el chasis (`AdminApp`) y no en `CalendarioActividades` por lo mismo
 * que los filtros del listado (B-955): la vista se desmonta al abrir un
 * formulario, y su estado nacía de cero al volver. `dia` es el día al que
 * llevar la vista al montarse; se consume una vez.
 */
export interface PosicionDelCalendario {
  mes: string | null;
  modo: 'mes' | 'agenda';
  dia: string | null;
}

export const POSICION_INICIAL_DEL_CALENDARIO: PosicionDelCalendario = {
  mes: null,
  modo: 'mes',
  dia: null,
};
