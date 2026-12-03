/**
 * **La publicidad del lado de las Functions** — B-2231, D-1279.
 *
 * Puro y sin `firebase-admin`: la guarda del rebuild, (desde la tajada 3) las
 * validaciones del contador y (B-2244, D-1292) cuándo la vidriera publicada
 * quedó vieja sin que nadie toque nada. El trigger está en `publicidad-trigger.js`;
 * la vigilancia de la vidriera corre adentro de `verificarFrescuraDelSitio`.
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

/**
 * Cuántos días para adelante viaja un banner programado en `/vidriera.json`.
 * Es la misma constante que `DIAS_PROGRAMADOS` de
 * `src/lib/publicidad/vidrieraPublica.ts` —copia y no import, como la lista de
 * arriba— y `tests/publicidad-vidriera.test.ts` compara las dos.
 */
export const DIAS_PROGRAMADOS = 30;

const DIA_MS = 86_400_000;

const milis = (v) => {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v instanceof Date) return v.getTime();
  if (typeof v.toMillis === 'function') return v.toMillis();
  return null;
};

/**
 * Los instantes en que el `/vidriera.json` publicado deja de ser el que el build
 * escribiría, **sin que nadie toque nada** — B-2244, D-1292.
 *
 * Por banner al aire (campaña activa, banner sin pausar): cuando **entra a la
 * ventana** (`desde − DIAS_PROGRAMADOS`) y cuando **vence** (`hasta`). Lo demás
 * —un banner nuevo, una pausa, una edición— es una escritura de la campaña y lo
 * marca `rebuildPorPublicidad`.
 */
export const cambiosDeLaVidriera = (campanas) => {
  const instantes = [];
  for (const c of campanas ?? []) {
    if (!alAire(c)) continue;
    for (const k of c.creatividades ?? []) {
      if (!k || k.pausada) continue;
      const desde = milis(k.desde);
      const hasta = milis(k.hasta);
      if (desde == null || hasta == null) continue;
      instantes.push(desde - DIAS_PROGRAMADOS * DIA_MS, hasta);
    }
  }
  return instantes;
};

/**
 * ¿Hay que rehacer el sitio para que la vidriera se ponga al día? — D-1292.
 *
 * Sí si algún cambio de `cambiosDeLaVidriera` cayó **después del último
 * despacho** (`disparado`) y no después de `ahora`: el build que salió con ese
 * despacho leyó Firestore más tarde, así que lo de antes ya está adentro. Por eso
 * no hace falta guardar nada propio: cuando el build sale, el mismo cruce deja de
 * pedir.
 *
 * No marca con un build ya pendiente (va a salir igual) ni con el rebuild
 * agotado: marcar rearma los intentos, y hacerlo cada media hora anularía el
 * tope de D-23 justo cuando GitHub falla.
 *
 * @param {{ campanas: object[], rebuild: object | null, ahora: number }} entrada
 */
export const vidrieraPideRebuild = ({ campanas, rebuild, ahora }) => {
  if (rebuild?.pendiente === true || rebuild?.agotado === true) return false;
  const ultimo = milis(rebuild?.disparado) ?? -Infinity;
  return cambiosDeLaVidriera(campanas).some((t) => t > ultimo && t <= ahora);
};
