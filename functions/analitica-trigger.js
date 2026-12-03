/**
 * La Function que trae los números del sitio público al panel — **B-374** (GA4)
 * y **B-373** (Search Console). La lógica pura está en `analitica.js`; acá vive
 * lo que necesita red, credenciales y Firestore.
 *
 * ── Por qué un `onSchedule` que escribe Firestore, y no un `onCall` ────────
 *
 * El §9.1 del diseño lista, para leer GA4 desde el panel, «un `onCall` con
 * verificación del claim `admin`» **más** «un documento de caché en Firestore
 * con su invalidación». Son dos piezas para el mismo fin, y con una alcanza:
 * si el resultado se cachea igual, el `onCall` solo agrega una superficie de
 * autenticación nueva que hay que escribir, testear y no equivocar.
 *
 * Es el mismo razonamiento —y textualmente el mismo— con el que
 * `reportes-trigger.js` eligió trigger sobre `onCall`: **la autorización ya la
 * hacen las reglas de Firestore**, `sistema/{doc}` es `read: if esAdmin()` /
 * `write: if false`, o sea que el panel lee con el permiso que ya tiene y nadie
 * más puede leer ni escribir. Y `reconciliacion.js` dejó escrito el criterio
 * general: no se agrega «un `onCall` nuevo (superficie de auth de más) cuando
 * la vía ya sancionada por la arquitectura alcanza».
 *
 * Lo que se pierde, dicho de frente: el panel **no** puede pedir «recalculá
 * ahora». Ve el resumen de la última corrida. No es una pérdida real: los
 * informes de GA4 tardan de 24 a 48 h y Search Console de 2 a 3 días, así que
 * un botón de refrescar traería exactamente el mismo número, y una vez por día
 * es más seguido de lo que los datos cambian.
 *
 * ── Y por qué diario y no cada hora ────────────────────────────────────────
 * La ventana es de 28 días con un día de retraso (`RETRASO`), así que el número
 * cambia una vez por día. Correr cada hora consumiría cuota de la Data API
 * —que se cuenta por propiedad y por día— para reescribir el mismo documento.
 *
 * ── Qué NO hace, a propósito ───────────────────────────────────────────────
 * No escribe nada si las dos mitades fallan: **el documento anterior es mejor
 * que un documento en blanco**. Un tablero que se vacía porque una credencial
 * venció hace media hora es peor que uno que dice «esto es de ayer».
 */
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions/v2';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { GoogleAuth } from 'google-auth-library';
// B-2206 — los dos clientes que se usan, no `googleapis` entero.
import { analyticsdata } from '@googleapis/analyticsdata';
import { searchconsole } from '@googleapis/searchconsole';
import { marcarRebuild } from './marca-de-rebuild.js';
import {
  MOTIVOS_SIN_CONFIGURAR,
  RETRASO,
  audienciaDelMes,
  documentoDeAnalitica,
  documentoDeSerie,
  mesCerrado,
  pedidoDelMes,
  pedidoPrimerDia,
  pedidoSerieDiaria,
  pedidosGa4,
  pedidosSearchConsole,
  resumenGa4,
  CAMPO_DE_EJE,
  vocabularioDelDesglose,
  resumenSearchConsole,
  serieDiaria,
  sumarDias,
  claveDeDia,
  unirSerie,
  ventanas,
} from './analitica.js';

/**
 * Las opciones van explícitas y no por el `setGlobalOptions` de `index.js`, por
 * el mismo motivo que en `reportes-trigger.js`: en ESM los imports corren antes
 * que el cuerpo del módulo que importa, así que cuando este archivo define la
 * Function el `setGlobalOptions()` todavía no se ejecutó y el endpoint quedaría
 * sin región ni service account.
 *
 * **La service account es la misma que ya existe** (`calendar-sync@`) y no una
 * nueva. El §9.1 pedía «+1 identidad», y no hace falta: esta identidad ya es la
 * que el proyecto autoriza a mano en consolas de Google (así se comparte el
 * calendario), así que sumarle dos permisos de lectura es un paso de consola
 * menos y una identidad menos que rotar. Los dos permisos que hay que darle
 * están en el runbook del §9.4 de `docs/16-analitica-del-sitio.md`.
 */
const OPCIONES = {
  schedule: 'every day 07:00',
  timeZone: 'America/Argentina/Buenos_Aires',
  region: 'southamerica-east1',
  maxInstances: 1,
  // B-2235 — el default de 60 s no alcanza si un informe se reintenta: son
  // cuatro tandas en serie de hasta 20 s cada pedido, y cada uno puede ir dos
  // veces. Una corrida normal tarda 12-20 s.
  timeoutSeconds: 300,
  serviceAccount: 'calendar-sync@agenda-literaria.iam.gserviceaccount.com',
};

/** El documento que lee el panel. Uno solo: es una foto, no una serie (B-378). */
const DOC = 'sistema/analitica-sitio';

/**
 * Roadmap 3.3, B-771 — **la audiencia del último mes cerrado**, en un documento
 * propio: es lo único de la analítica que va a una página pública (`/anunciar`),
 * y por eso no vive dentro de `sistema/analitica-sitio`, que lee el panel. Dos
 * números y el mes (`audienciaDelMes`). El build lo lee con el Admin SDK.
 */
const DOC_AUDIENCIA = 'sistema/audiencia-del-mes';

/**
 * B-2236 — **la serie diaria de visitas**, que dibuja el gráfico de líneas de la
 * pestaña «El sitio público». Documento propio: el de arriba es una foto que se
 * reescribe entera, éste crece día a día (`unirSerie`).
 */
const DOC_SERIE = 'sistema/analitica-serie';

/**
 * Escribe la audiencia si cambió, y **marca el rebuild cuando cambia el mes**:
 * sin eso `/anunciar` seguiría diciendo «en septiembre» hasta que alguien edite
 * algo en noviembre. Dentro del mismo mes GA4 a veces corrige un número de días
 * atrás; eso se guarda pero no rebuildea: lo toma el próximo build.
 *
 * **En transacción** (la clase de B-85): leer para decidir y escribir después, con
 * dos corridas solapadas, podría pisar un mes más nuevo con uno más viejo. Es un
 * documento chico y una vez por día; la transacción no cuesta nada.
 *
 * Nunca tira: un fallo acá no puede llevarse la analítica del panel.
 */
const guardarAudiencia = async (db, audiencia) => {
  try {
    const ref = db.doc(DOC_AUDIENCIA);
    const cambioElMes = await db.runTransaction(async (tx) => {
      const antes = (await tx.get(ref)).data();
      const igual =
        antes?.mes === audiencia.mes &&
        antes?.personas === audiencia.personas &&
        antes?.vistas === audiencia.vistas;
      if (igual) return false;
      tx.set(ref, { ...audiencia, actualizado: FieldValue.serverTimestamp() });
      return antes?.mes !== audiencia.mes;
    });
    if (cambioElMes) await marcarRebuild(db, DOC_AUDIENCIA);
  } catch (e) {
    logger.error('no se pudo guardar la audiencia del mes', {
      alerta: 'analitica-sitio-audiencia',
      error: e?.message,
    });
  }
};

/**
 * Trae la serie diaria entera y la une con la guardada — B-2236.
 *
 * **Después del resumen y aparte de él**, con su propio `try`: si este informe
 * falla, el resumen del día ya se escribió y la serie se queda como estaba
 * (le faltará un día, que mañana vuelve a pedirse entero). Nunca tira.
 *
 * **En transacción** (la clase de B-85): leer lo guardado para unirlo y
 * escribir después, con dos corridas solapadas, podría pisar la serie con una
 * versión más corta.
 */
const actualizarSerie = async (ahora) => {
  if (!GA4_PROPERTY_ID) return;
  try {
    const { ga4 } = await clientes();
    const respuesta = await informe(ga4, `properties/${GA4_PROPERTY_ID}`, pedidoSerieDiaria(ahora));
    const nueva = serieDiaria(respuesta);
    const db = getFirestore();
    const ref = db.doc(DOC_SERIE);
    const total = await db.runTransaction(async (tx) => {
      const antes = (await tx.get(ref)).data();
      const dias = unirSerie(antes?.dias, nueva);
      /*
       * Una respuesta vacía sin error no avanza `hasta` (lo cobró el
       * `auditor-trampas`): con una serie guardada, que GA4 no devuelva ni una
       * fila es casi seguro una falla, y avanzar `hasta` haría que el panel
       * dibuje como «cero medido» días que no se midieron.
       */
      const hasta =
        nueva.length === 0 && typeof antes?.hasta === 'string'
          ? antes.hasta
          : sumarDias(claveDeDia(ahora), -RETRASO.ga4);
      tx.set(ref, {
        ...documentoDeSerie({
          dias,
          hasta,
          generadoEn: ahora.toISOString(),
        }),
        actualizado: FieldValue.serverTimestamp(),
      });
      return dias.length;
    });
    logger.info('serie diaria de visitas actualizada', {
      dias: total,
      filasDeHoy: nueva.length,
    });
  } catch (e) {
    logger.error('no se pudo actualizar la serie diaria de visitas', {
      alerta: 'analitica-sitio-serie',
      error: e?.message,
      codigo: e?.code ?? e?.response?.status ?? null,
      detalle: e?.response?.data ?? null,
    });
  }
};

/**
 * La propiedad de GA4 y el sitio de Search Console, por entorno.
 *
 * **El `propertyId` NO es el `G-…`.** El measurement id (`G-9CFMHSSGRC`) es lo
 * que va en el tag del navegador; la Data API pide el **id numérico de la
 * propiedad** (`properties/123456789`), que es otro número y está en otra
 * pantalla de la consola. Confundirlos devuelve un 403 que no dice cuál de los
 * dos está mal, y es el primer lugar donde se traba este ítem.
 *
 * `SEARCH_CONSOLE_SITE` es la propiedad tal cual la registró el dueño: para un
 * dominio verificado por DNS es `sc-domain:agendaleh.ar`, y para un prefijo de
 * URL es `https://agendaleh.ar/` **con la barra final**. No son intercambiables
 * y la API devuelve 403 con la que no es.
 */
const GA4_PROPERTY_ID = process.env.GA4_PROPERTY_ID;
const SEARCH_CONSOLE_SITE = process.env.SEARCH_CONSOLE_SITE;

/** Timeout de cada llamada. Sin esto un socket colgado se come la invocación. */
const TIMEOUT_MS = 20_000;

/**
 * §2.6 — la Function **corre como** la service account y toma el token de las
 * credenciales de su propio runtime, sin una key que guardar ni rotar. Es el
 * mismo desvío deliberado que `index.js` documenta para Calendar.
 *
 * Los dos scopes son de **solo lectura** y no hay ninguno de escritura: esta
 * Function no puede tocar la configuración de GA4 ni de Search Console ni con
 * un bug.
 */
const SCOPES = [
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/webmasters.readonly',
];

let _clientes = null;
const clientes = async () => {
  if (_clientes) return _clientes;
  const auth = new GoogleAuth({ scopes: SCOPES });
  // Cast de tipos nada más: `getClient()` se tipa `AnyAuthClient` (incluye el `AuthClient` base, que
  // analyticsdata y searchconsole no listan), pero en runtime es un cliente que esas librerías aceptan.
  const authClient = /** @type {any} */ (await auth.getClient());
  _clientes = {
    ga4: analyticsdata({ version: 'v1beta', auth: authClient }),
    searchConsole: searchconsole({ version: 'v1', auth: authClient }),
  };
  return _clientes;
};

/**
 * Ejecuta los seis informes de una ventana, en paralelo.
 *
 * Seis y no trece: el paralelismo se corta acá a propósito, porque la cuota de
 * la Data API es de 10 pedidos concurrentes por propiedad. Ver el comentario de
 * `leerGa4`.
 */
/**
 * Un informe de la Data API, **con un reintento** si no contestó a tiempo o
 * devolvió un 5xx — B-2235. La Data API a veces tarda más de `TIMEOUT_MS` en
 * un pedido que el resto de los días contesta en segundos: pasó el 2026-11-09,
 * el 2026-11-13 y el 2026-12-02, las tres veces `TimeoutError` y las tres con
 * la corrida siguiente en verde. Sin el reintento, cada una dejaba la mitad de
 * GA4 en `falla` por un día y disparaba la alerta del mail.
 *
 * Un 4xx no se reintenta: un 403 o un 400 van a dar lo mismo la segunda vez.
 */
const PAUSA_REINTENTO_MS = 3_000;
const esPasajero = (e) =>
  e?.name === 'TimeoutError' || e?.code === 'TimeoutError' ||
  Number(e?.response?.status ?? e?.code) >= 500;

const informe = async (ga4, property, requestBody) => {
  const pedir = () =>
    ga4.properties
      .runReport({ property, requestBody }, { timeout: TIMEOUT_MS })
      .then((r) => r.data);
  try {
    return await pedir();
  } catch (e) {
    if (!esPasajero(e)) throw e;
    logger.warn('un informe de GA4 no contestó; se reintenta una vez', {
      error: e?.message,
      codigo: e?.code ?? e?.response?.status ?? null,
    });
    await new Promise((r) => setTimeout(r, PAUSA_REINTENTO_MS));
    return pedir();
  }
};

const informesDe = async (ga4, property, ventana) => {
  const pedidos = pedidosGa4(ventana);
  const nombres = Object.keys(pedidos);
  const respuestas = await Promise.all(
    nombres.map((n) => informe(ga4, property, pedidos[n])),
  );
  return Object.fromEntries(nombres.map((n, i) => [n, respuestas[i]]));
};

const leerGa4 = async (ahora) => {
  if (!GA4_PROPERTY_ID) {
    return { ok: false, motivo: MOTIVOS_SIN_CONFIGURAR.ga4 };
  }
  const property = `properties/${GA4_PROPERTY_ID}`;
  const v = ventanas(ahora, RETRASO.ga4);
  try {
    const { ga4 } = await clientes();
    /*
     * ── Las tres tandas van EN SERIE, y no es prolijidad ───────────────────
     *
     * Son dieciséis informes: siete por ventana (el séptimo, `conversion`, es de
     * la 3.2), dos ventanas, el del primer día y el del mes cerrado (3.3). La Data API tiene una cuota de **10 pedidos concurrentes por
     * propiedad**, así que lanzarlos todos juntos con un `Promise.all` se pasa
     * por uno y devuelve `RESOURCE_EXHAUSTED`. Y lo peor no es que falle: es
     * que fallaría **de a ratos**, según cuáles terminen primero, dejando el
     * documento con los números de ayer sin un motivo que se entienda.
     *
     * En serie el pico es de siete concurrentes, con margen. El costo son tres
     * round trips en vez de uno, en una Function que corre una vez por día.
     */
    const actual = await informesDe(ga4, property, v.actual);
    const anterior = await informesDe(ga4, property, v.anterior);
    const primerDia = await informe(ga4, property, pedidoPrimerDia(ahora));
    // Roadmap 3.3 — el último mes cerrado, para `/anunciar`. Un pedido chico más,
    // en la misma tanda serie: la cuota de concurrencia no se mueve.
    const mes = mesCerrado(ahora);
    const delMes = await informe(ga4, property, pedidoDelMes(mes));
    /*
     * Las taxonomías contra las que se contrasta el desglose de
     * `filtro_sin_resultados` — B-2161. Seis documentos chicos en una sola
     * lectura, una vez por día. Van dentro de este `try`: si Firestore no
     * contesta, la mitad de GA4 queda en `falla` con el motivo, en vez de
     * escribir un desglose sin contrastar.
     */
    const db = getFirestore();
    const campos = [...new Set(Object.values(CAMPO_DE_EJE))];
    const snaps = await db.getAll(...campos.map((c) => db.doc(`opciones/${c}`)));
    const vocabulario = vocabularioDelDesglose(
      Object.fromEntries(campos.map((c, i) => [c, snaps[i]?.data()])),
    );
    return {
      ok: true,
      resumen: resumenGa4({ actual, anterior, primerDia, ventana: v.actual, vocabulario }),
      audiencia: audienciaDelMes(delMes, mes),
    };
  } catch (e) {
    /*
     * La respuesta cruda va **al log y no al documento**: el panel lee ese
     * documento, y volcarle el cuerpo de un error de Google es la clase de fuga
     * que el `auditor-privacidad` busca. Al log sí, porque un 403 de la Data
     * API sin el cuerpo no distingue «la property no existe» de «la service
     * account no tiene acceso», que son dos pasos de consola distintos.
     */
    logger.error('falló la lectura de GA4', {
      alerta: 'analitica-sitio-ga4',
      error: e?.message,
      codigo: e?.code ?? e?.response?.status ?? null,
      detalle: e?.response?.data ?? null,
    });
    return { ok: false, motivo: e?.message ?? String(e) };
  }
};

const leerSearchConsole = async (ahora) => {
  if (!SEARCH_CONSOLE_SITE) {
    return { ok: false, motivo: MOTIVOS_SIN_CONFIGURAR.searchConsole };
  }
  const v = ventanas(ahora, RETRASO.searchConsole);
  try {
    /*
     * **Adentro del `try`, y no arriba.** `pedidosSearchConsole` puede tirar
     * —su lista blanca de dimensiones lo hace—, y afuera esa excepción escapaba
     * de esta función, reventaba el `Promise.all` de abajo y abortaba la corrida
     * entera. El docblock de la lista blanca promete que «el trigger la atrapa y
     * la mitad queda en `falla` con el motivo»: era cierto para GA4 (que arma
     * sus pedidos adentro de `informesDe`) y falso acá. Lo señaló el
     * `auditor-privacidad`. Falla cerrada en los dos casos, pero un modo de
     * falla que no es el documentado es un modo de falla que nadie va a
     * reconocer.
     */
    const pedidos = pedidosSearchConsole(v.actual);
    const { searchConsole } = await clientes();
    const [busquedas, paginas] = await Promise.all(
      ['busquedas', 'paginas'].map((n) =>
        searchConsole.searchanalytics
          .query(
            { siteUrl: SEARCH_CONSOLE_SITE, requestBody: pedidos[n] },
            { timeout: TIMEOUT_MS },
          )
          .then((r) => r.data),
      ),
    );
    return {
      ok: true,
      resumen: resumenSearchConsole({ busquedas, paginas, ventana: v.actual }),
    };
  } catch (e) {
    logger.error('falló la lectura de Search Console', {
      alerta: 'analitica-sitio-search-console',
      error: e?.message,
      codigo: e?.code ?? e?.response?.status ?? null,
      detalle: e?.response?.data ?? null,
    });
    return { ok: false, motivo: e?.message ?? String(e) };
  }
};

export const traerAnaliticaDelSitio = onSchedule(OPCIONES, async () => {
  const ahora = new Date();

  // Las dos en paralelo y con `Promise.all` sobre resultados que **nunca
  // rechazan** (cada lectura atrapa lo suyo): un `Promise.all` de promesas que
  // pueden rechazar tiraría la primera y dejaría la otra mitad sin escribir,
  // que es justamente lo que el docblock de `documentoDeAnalitica` evita.
  const [ga4, searchConsole] = await Promise.all([leerGa4(ahora), leerSearchConsole(ahora)]);

  if (!ga4.ok && !searchConsole.ok) {
    // El documento anterior es mejor que uno en blanco: un tablero que se vacía
    // porque una credencial venció es peor que uno que dice «esto es de ayer».
    logger.error('las dos fuentes de analítica fallaron: no se toca el documento', {
      alerta: 'analitica-sitio-sin-fuentes',
      ga4: ga4.motivo,
      searchConsole: searchConsole.motivo,
    });
    return;
  }

  await getFirestore()
    .doc(DOC)
    .set(
      {
        ...documentoDeAnalitica({ ga4, searchConsole, generadoEn: ahora.toISOString() }),
        // El sello del servidor, al lado del ISO: el ISO es el que la pantalla
        // muestra y el `serverTimestamp` es el que ordena, sin depender del
        // reloj de la instancia.
        actualizado: FieldValue.serverTimestamp(),
      },
      /*
       * **Sin `merge`, a propósito.** Es una foto completa, no un parche: con
       * `merge` una fila que hoy no viene (un canal que dejó de aparecer, o la
       * mitad que pasó a `falla`) quedaría con el valor de ayer mezclado con
       * los de hoy, y nadie podría notarlo mirando la pantalla. Es la clase de
       * bug de B-580 al revés: acá el dueño del documento es uno solo y escribe
       * todo o nada.
       *
       * La excepción es lo que este `set` no puede saber: si una mitad falló,
       * su rama dice `estado: 'falla'` con el motivo, así que la pantalla
       * muestra la mitad buena y explica la otra — no hereda un número viejo
       * haciéndolo pasar por nuevo.
       */
      { merge: false },
    );

  if (ga4.ok && ga4.audiencia) await guardarAudiencia(getFirestore(), ga4.audiencia);
  // B-2236 — la serie del gráfico, en serie con lo anterior: no suma concurrencia
  // a la cuota de la Data API.
  await actualizarSerie(ahora);

  logger.info('analítica del sitio actualizada', {
    ga4: ga4.ok ? 'ok' : 'falla',
    searchConsole: searchConsole.ok ? 'ok' : 'falla',
  });
});
