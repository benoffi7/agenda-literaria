/**
 * **El tablero «Estado del catálogo» calculado en el servidor** — B-379, D-1298.
 *
 * Antes el panel leía `/actividades` entera cada vez que se abría Estadísticas y
 * agrupaba en el navegador: con miles de actividades son miles de lecturas y una
 * pantalla que tarda en abrir (roadmap D5). Ahora `verificarFrescuraDelSitio`
 * guarda el resultado en `sistema/estado-del-catalogo` y el panel lee **un**
 * documento.
 *
 * ── Cuándo se recalcula ─────────────────────────────────────────────────────
 * El debounce es el mismo de §8: `syncCalendar` no calcula nada, solo **marca**
 * (`marcadoEn`), y la corrida programada —cada 30 minutos, sin un job de
 * Scheduler más (D-1292)— recalcula si hay marca nueva. Cinco ediciones seguidas
 * cuestan un cálculo, no cinco. Y aunque nada cambie se recalcula una vez por
 * día, porque el tablero cuenta solo lo actual o futuro (decisión del dueño,
 * 2026-12-03): «lo que se viene en 30 días» se mueve solo con el reloj.
 *
 * ── La marca no pisa un cambio que llegó durante el cálculo ────────────────
 * Es la carrera de B-85 con otra cara. El cálculo guarda `calculadoSobre` = el
 * `marcadoEn` que leyó **antes** de leer la colección; una marca que llega
 * mientras calcula deja `marcadoEn` más nuevo y la corrida siguiente vuelve a
 * calcular. Nadie baja un booleano.
 *
 * ── La guarda anti-loop (trampa 3) ──────────────────────────────────────────
 * Este documento vive en `/sistema`, así que escribirlo no dispara ningún
 * trigger. La guarda que importa es la de la **marca**: cuelga de `pideRebuild`,
 * el mismo criterio que `marcarRebuild`, que ignora lo que escribe la máquina
 * (el `calendarEventId` de vuelta, la marca de publicada). Sin eso, cada sync
 * pediría un recálculo.
 *
 * Este módulo es puro: el `db` lo recibe quien lo llama.
 */
import { FieldValue } from 'firebase-admin/firestore';
import { conReintentos } from './marca-de-rebuild.js';
import { VERSION_DEL_TABLERO, tableroDelCatalogo } from './tablero-del-catalogo.generado.js';

export const DOC_ESTADO_DEL_CATALOGO = 'sistema/estado-del-catalogo';

export { VERSION_DEL_TABLERO };

/**
 * El techo del documento. Firestore corta en 1 MiB; con ~100 bytes por actividad
 * en `titulos` eso son unas 8.000. Pasado este número no se guarda el tablero y
 * el panel calcula en el navegador, como antes: mejor lento que roto.
 */
export const BYTES_MAXIMOS = 900_000;

const ZONA = 'America/Argentina/Buenos_Aires';

const MS_POR_HORA = 60 * 60 * 1000;

/** Aunque nada cambie, a lo sumo esto entre dos cálculos. */
export const HORAS_MAXIMAS = 24;

const aMs = (v) => {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  if (v instanceof Date) return v.getTime();
  if (typeof v.toMillis === 'function') return v.toMillis();
  return null;
};

/** `'AAAA-MM-DD'` en la hora del proyecto (trampa 1). */
const diaEnZona = (ms) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    dateStyle: 'short',
  }).format(new Date(ms));

/**
 * ¿Hay que recalcular? Sí si no hay cálculo, si es de otra versión, si hubo una
 * marca después del último, o si cambió el día en Buenos Aires (o pasaron
 * `HORAS_MAXIMAS`): las ventanas del tablero se cuentan en días.
 */
export const debeRecalcular = (guardado, ahora) => {
  const calculadoEn = aMs(guardado?.calculadoEn);
  if (calculadoEn == null || guardado?.version !== VERSION_DEL_TABLERO) return true;
  const marcadoEn = aMs(guardado?.marcadoEn);
  const calculadoSobre = aMs(guardado?.calculadoSobre);
  // Si la última vez no entraba (`tablero: null`), una edición no lo va a achicar:
  // recalcular por cada marca sería leer la colección entera cada media hora para
  // volver a no guardar nada. Solo el cambio de día.
  const marcaNueva = marcadoEn != null && (calculadoSobre == null || marcadoEn > calculadoSobre);
  if (marcaNueva && guardado?.tablero !== null) return true;
  if (ahora - calculadoEn >= HORAS_MAXIMAS * MS_POR_HORA) return true;
  return diaEnZona(ahora) !== diaEnZona(calculadoEn);
};

/**
 * Lo que se guarda. El `JSON` de ida y vuelta saca los `undefined` (el Admin SDK
 * los rechaza) y de paso mide el tamaño. `null` si no entra.
 */
export const documentoDelTablero = (actividades, ahora, calculadoSobre) => {
  const tablero = JSON.parse(JSON.stringify(tableroDelCatalogo(actividades, new Date(ahora))));
  const bytes = JSON.stringify(tablero).length;
  if (bytes > BYTES_MAXIMOS) return { bytes, documento: null };
  return {
    bytes,
    documento: {
      version: VERSION_DEL_TABLERO,
      calculadoEn: new Date(ahora),
      calculadoSobre: calculadoSobre ?? null,
      tablero,
    },
  };
};

/**
 * La marca: «cambió una actividad, el tablero quedó viejo». La llama
 * `syncCalendar`, con la misma condición que `marcarRebuild`.
 */
export const marcarEstadoDelCatalogo = (db, opciones) =>
  conReintentos(
    () =>
      db
        .doc(DOC_ESTADO_DEL_CATALOGO)
        .set({ marcadoEn: FieldValue.serverTimestamp() }, { merge: true }),
    opciones,
  );

/**
 * El paso de la corrida programada. Una lectura si no hay nada que hacer; si hay,
 * una por actividad y una escritura. Devuelve qué hizo, para el log y los tests.
 */
export const recalcularEstadoDelCatalogo = async (db, ahora) => {
  const ref = db.doc(DOC_ESTADO_DEL_CATALOGO);
  const snap = await ref.get();
  const guardado = snap.exists ? snap.data() : null;
  if (!debeRecalcular(guardado, ahora)) return { hecho: 'al-dia' };
  const marcadoEn = guardado?.marcadoEn ?? null;
  const lista = await db.collection('actividades').get();
  const actividades = lista.docs.map((d) => ({ id: d.id, ...d.data() }));
  const { bytes, documento } = documentoDelTablero(actividades, ahora, marcadoEn);
  if (!documento) {
    // Sin tablero guardado el panel calcula en el navegador; se deja la marca de
    // cuándo se intentó para no reintentar cada media hora en vano.
    await ref.set(
      {
        version: VERSION_DEL_TABLERO,
        calculadoEn: new Date(ahora),
        calculadoSobre: marcadoEn,
        tablero: null,
        bytes,
      },
      {
        mergeFields: ['version', 'calculadoEn', 'calculadoSobre', 'tablero', 'bytes'],
      },
    );
    return {
      hecho: 'demasiado-grande',
      bytes,
      actividades: actividades.length,
    };
  }
  await ref.set(
    { ...documento, bytes },
    {
      mergeFields: ['version', 'calculadoEn', 'calculadoSobre', 'tablero', 'bytes'],
    },
  );
  return { hecho: 'recalculado', bytes, actividades: actividades.length };
};
