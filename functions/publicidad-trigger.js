/**
 * **El rebuild cuando cambia una campaña** — B-2231, D-1279, trampa 8.
 *
 * El sitio es estático: un banner nuevo, editado o pausado no cambia
 * `/vidriera.json` hasta que el build vuelve a correr. **El vencimiento no pasa
 * por acá**: lo decide el navegador (`src/lib/publicidad/rotacion.ts`), así que un
 * banner que vence a la medianoche desaparece aunque nadie toque nada.
 *
 * La forma es la de `efemerides-trigger.js`, copiada y no compartida por el
 * motivo que se escribe allá: el chequeo de la clase de B-83 es textual sobre el
 * cuerpo de cada trigger. El motivo lleva **solo el id**: el nombre de la campaña
 * es comercial.
 *
 * `/anunciantes` no tiene trigger: nada del anunciante sale al sitio.
 */
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions/v2';
import { getFirestore } from 'firebase-admin/firestore';
import { OPCIONES_BASE } from './despliegue.js';
import { campanaAmeritaRebuild } from './publicidad.js';
import { marcarRebuild } from './marca-de-rebuild.js';

export const rebuildPorPublicidad = onDocumentWritten(
  {
    // Explícitas y no heredadas del `setGlobalOptions` de `index.js` — D-35.
    ...OPCIONES_BASE,
    document: 'campanas/{id}',
  },
  async (event) => {
    const antes = event.data?.before?.data() ?? null;
    const despues = event.data?.after?.data() ?? null;
    const { id } = event.params;

    if (campanaAmeritaRebuild(antes, despues)) {
      await marcarRebuild(getFirestore(), `campana ${id}`);
    } else {
      logger.debug('cambio de campaña sin efecto en el sitio: no se rebuildea', { id });
    }
  },
);
