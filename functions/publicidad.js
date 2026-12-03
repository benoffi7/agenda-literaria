/**
 * **La publicidad del lado de las Functions** — B-2231, D-1279.
 *
 * Puro y sin `firebase-admin`: la guarda del rebuild y (desde la tajada 3) las
 * validaciones del contador. El trigger está en `publicidad-trigger.js`.
 */

/**
 * Los campos de `/campanas` que el build proyecta a `/vidriera.json`. Es la
 * misma lista que `CAMPOS_DE_LA_VIDRIERA` de `src/lib/publicidad/vidrieraPublica.ts`
 * —una copia y no un import, porque `functions/` se despliega sola—, y
 * `tests/publicidad-vidriera.test.ts` compara las dos.
 */
export const CAMPOS_DE_LA_VIDRIERA = ['slug', 'estado', 'creatividades'];

const ESTADO_AL_AIRE = 'activa';

const alAire = (c) => c?.estado === ESTADO_AL_AIRE;

/**
 * ¿Este cambio de una campaña cambia lo que publica el sitio?
 *
 * Solo si estaba activa o pasó a estarlo, y algo de lo que se proyecta cambió:
 * renombrar la campaña, corregir el valor o marcar el canje como cumplido no
 * tocan la vidriera y no gastan un build. Pausar sí (el estado cambia), y editar
 * un banner también.
 */
export const campanaAmeritaRebuild = (antes, despues) => {
  if (!alAire(antes) && !alAire(despues)) return false;
  if (!antes || !despues) return true;
  return CAMPOS_DE_LA_VIDRIERA.some(
    (c) => JSON.stringify(antes[c]) !== JSON.stringify(despues[c]),
  );
};
