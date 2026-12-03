import { encuentrosDe } from '@/lib/calendarioPanel';
import { estadoDelCatalogo, type EstadoDelCatalogo } from '@/lib/estadoDelCatalogo';
import { ritmoDelCatalogo, type RitmoDelCatalogo } from '@/lib/ritmoDelCatalogo';
import { resumenDeSedes, type ResumenDeSedes } from '@/lib/sedesRepetidas';
import type { ActividadConId } from '@/types/actividad';

/**
 * **Todo lo que la pestaña «El catálogo» dibuja, en una sola función** — B-379, D-1297.
 *
 * Es el cálculo que antes hacía `EstadisticasPanel` en tres `useMemo` sueltos, y
 * se juntó acá porque ahora lo corren **dos** lados:
 *
 *  - la Function programada (`verificarFrescuraDelSitio`), que lo guarda en
 *    `sistema/estado-del-catalogo` para que el panel lea un documento y no la
 *    colección entera;
 *  - el panel, cuando ese documento no existe todavía, es viejo, o el dueño pide
 *    «Recalcular ahora».
 *
 * **Una sola implementación**: `functions/` no puede importar `src/` (D-20), así
 * que la Function usa `functions/tablero-del-catalogo.generado.js`, que es **este
 * archivo empaquetado** con esbuild (`npm run generar:tablero`). Lo ata
 * `tests/tablero-del-catalogo.test.ts`, que vuelve a empaquetar y compara byte a
 * byte: si alguien toca el cálculo y no regenera, el test se pone rojo antes del
 * push. Dos cálculos de «¿ya pasó?» que se separan son la clase de B-88.
 *
 * Por eso este módulo tiene que seguir siendo **puro**: nada de `firebase/*`, ni
 * de `window`, ni de la hora leída adentro. El empaquetado lo verifica (falla si
 * entra un import que no resuelve en Node), y el test lo corre en Node.
 */

/**
 * La forma del documento. Sube cuando cambia la de `TableroDelCatalogo` de un modo
 * que un panel viejo no sabría dibujar: el panel solo usa un documento de **su**
 * versión, y si no coincide calcula en el navegador como antes.
 */
export const VERSION_DEL_TABLERO = 1;

export interface TituloPorSlug {
  slug: string;
  titulo: string;
}

export interface TableroDelCatalogo {
  estado: EstadoDelCatalogo;
  sedes: ResumenDeSedes;
  ritmo: RitmoDelCatalogo;
  /**
   * `slug → título`, para que «El sitio público» nombre cada página por su
   * actividad. Va en lista y no en mapa porque un slug como clave de un mapa de
   * Firestore es un nombre de campo, con sus reglas de caracteres.
   */
  titulos: TituloPorSlug[];
}

export const tableroDelCatalogo = (
  actividades: ActividadConId[],
  ahora: Date,
): TableroDelCatalogo => ({
  estado: estadoDelCatalogo(actividades, ahora),
  sedes: resumenDeSedes(actividades),
  ritmo: ritmoDelCatalogo(encuentrosDe(actividades), ahora),
  titulos: actividades.filter((a) => a.slug).map((a) => ({ slug: a.slug, titulo: a.titulo ?? '' })),
});
