/**
 * **La vidriera trae el banner del gate** — B-2231. Control positivo del
 * barrido: si `/vidriera.json` saliera vacío (un `where` o un `.select` roto en
 * `vidrieraDelSitio`), el paso 9 pasaría en verde sin haber mirado nada. Lo
 * pidió el `auditor-privacidad`.
 */
import { ID_BANNER_DEL_GATE } from '../semilla.mjs';

export const nombre = 'la vidriera';

/** @param {import('../contexto.mjs').Contexto} ctx */
export const chequear = async (ctx) => {
  const vidriera = JSON.parse((await ctx.leer('vidriera.json')) || '{}');
  const ids = (vidriera.banners ?? []).map((b) => b.id);
  if (!ids.includes(ID_BANNER_DEL_GATE)) {
    ctx.fallo(
      `dist/vidriera.json no trae el banner del gate (${ID_BANNER_DEL_GATE}; trae ${ids.length}).\n` +
        '  El build no leyó /campanas, así que el barrido de sus centinelas no probó nada.',
    );
  }
};
