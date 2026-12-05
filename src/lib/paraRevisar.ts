import { DIRECTORIOS, IDS_DE_DIRECTORIO, type IdDirectorio } from '@/lib/directorios';
import type { TipoDeVista } from '@/lib/registroDeVistas';

/**
 * **«Para revisar»: lo que espera una decisión, en un solo número** — B-2243.
 *
 * La revisión de UX del 2026-12-03 encontró que las fichas de Espacios que
 * llegan del público no avisaban: no había contador, y una librería podía
 * esperar semanas sin que nadie entrara a esa bandeja. Esto junta todo lo que
 * espera a alguien —propuestas, fichas de cada directorio, opciones nuevas y
 * banners que vencen— en una bandeja con **un** número en el menú.
 *
 * Es puro: los números los trae `useParaRevisar` (`components/admin/`), que es
 * el que toca Firestore. Lo prueba `tests/para-revisar.test.ts`.
 */
export interface ConteoParaRevisar {
  /** Propuestas de actividad nuevas o en revisión. */
  propuestas: number;
  /** Fichas pendientes de cada directorio de Espacios. */
  fichas: Record<IdDirectorio, number>;
  /** Opciones de los desplegables que alguien creó y esperan aprobación. */
  opciones: number;
  /** Banners que vencen en los próximos 7 días. */
  banners: number;
}

export const CONTEO_VACIO: ConteoParaRevisar = {
  propuestas: 0,
  fichas: Object.fromEntries(IDS_DE_DIRECTORIO.map((id) => [id, 0])) as Record<IdDirectorio, number>,
  opciones: 0,
  banners: 0,
};

/** El número del menú: todo lo que espera, sumado. */
export const totalParaRevisar = (c: ConteoParaRevisar): number =>
  c.propuestas +
  IDS_DE_DIRECTORIO.reduce((s, id) => s + (c.fichas[id] ?? 0), 0) +
  c.opciones +
  c.banners;

export interface FilaParaRevisar {
  /** A qué pantalla lleva. */
  destino: TipoDeVista;
  /** Qué es, en plural y sin número: «Propuestas de actividades». */
  titulo: string;
  /** Cuántas hay, y qué quiere decir el número, en una frase. */
  detalle: (n: number) => string;
  cuantas: number;
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/**
 * Las filas de la bandeja, en el orden en que conviene atenderlas: lo que llegó
 * de afuera primero (alguien está esperando una respuesta), después lo interno.
 * Las fichas de Espacios salen del registro de directorios: un directorio nuevo
 * aparece solo.
 */
export const filasParaRevisar = (c: ConteoParaRevisar): FilaParaRevisar[] => [
  {
    destino: 'propuestas',
    titulo: 'Propuestas de actividades',
    detalle: (n) =>
      n === 0
        ? 'No hay propuestas esperando.'
        : n === 1
          ? '1 propuesta espera que la conviertas o la descartes.'
          : `${n} propuestas esperan que las conviertas o las descartes.`,
    cuantas: c.propuestas,
  },
  ...DIRECTORIOS.map((d) => ({
    destino: d.id as TipoDeVista,
    titulo: d.tituloCorto,
    detalle: (n: number) =>
      n === 0
        ? 'Nada pendiente.'
        : n === 1
          ? '1 ficha espera que la publiques o la descartes.'
          : `${n} fichas esperan que las publiques o las descartes.`,
    cuantas: c.fichas[d.id] ?? 0,
  })),
  {
    destino: 'taxonomias',
    titulo: 'Opciones nuevas de los desplegables',
    detalle: (n) =>
      n === 0
        ? 'No hay opciones nuevas.'
        : n === 1
          ? '1 opción nueva espera que la apruebes.'
          : `${n} opciones nuevas esperan que las apruebes.`,
    cuantas: c.opciones,
  },
  {
    destino: 'publicidad',
    titulo: 'Banners que vencen',
    detalle: (n) =>
      n === 0
        ? 'Ningún banner vence en los próximos 7 días.'
        : `${n} ${plural(n, 'banner vence', 'banners vencen')} en los próximos 7 días.`,
    cuantas: c.banners,
  },
];

/**
 * **Las pantallas a las que lleva «Para revisar»** — B-2254. Salen de las mismas
 * filas, así que un destino nuevo trae su «Volver» solo. `pantallaDeVolver` las
 * usa para devolver a «Para revisar» a quien llegó desde ahí: antes solo
 * volvían las que lo declaraban como padre (`dentroDe`), y Librerías, Opciones
 * o Publicidad abiertas desde la bandeja mandaban al listado.
 */
export const DESTINOS_DE_PARA_REVISAR: ReadonlySet<TipoDeVista> = new Set(
  filasParaRevisar({ propuestas: 0, fichas: {} as Record<IdDirectorio, number>, opciones: 0, banners: 0 }).map(
    (f) => f.destino,
  ),
);

