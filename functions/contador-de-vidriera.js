/**
 * **El contador de los banners** — B-2231, D-1279, tajada 3.
 *
 * Cuenta **impresiones visibles** y **clics** de cada banner, por día argentino y
 * por lugar, y los acumula en `/publicidadMetricas/{AAAA-MM-DD}_{bannerId}`. Es
 * lo que alimenta el reporte de cada anunciante.
 *
 * ── Qué NO se guarda, y es la mitad del diseño ────────────────────────────
 * Ni una cookie, ni la IP, ni el user-agent, ni la página, ni la hora: el
 * documento lleva **contadores agregados** por día, banner y lugar, y nada que
 * permita separar una visita de otra. El user-agent se **lee** para descartar
 * bots y se olvida en la misma línea. Por eso los números se le presentan al
 * anunciante como **mínimos estimados**: lo que un bloqueador frena, lo que se
 * pierde si una instancia muere con la cuenta en memoria y lo que el navegador
 * no llega a mandar queda afuera, y nunca se cuenta de más a propósito.
 *
 * ── Las guardas, tomadas de `verificacion-del-navegador.js` ───────────────
 * Es la segunda `onRequest` pública del proyecto y repite las de la primera:
 *
 *  - **esquema cerrado**: exactamente `{ t, b, s }`, con `t` en `v`/`c`, `b` un id
 *    de banner y `s` un lugar del catálogo; cualquier otra cosa es un 400;
 *  - **tamaño máximo** del cuerpo, en bytes;
 *  - **`Origin` limitado** a los dominios del sitio (`ORIGENES_PERMITIDOS`, la
 *    misma lista, importada y no copiada);
 *  - **el id tiene que ser de un banner vigente** en ese lugar: se valida contra
 *    las campañas activas, que se releen cada `VIGENCIA_DE_LA_LISTA_MS`;
 *  - **sin bots**: un user-agent de rastreador no cuenta;
 *  - **un tope por minuto por instancia**, y `maxInstances` bajo en el trigger:
 *    acotan lo que alguien puede inflar mandando beacons a mano. No lo impiden —
 *    sin identificar a nadie no hay cómo—, y por eso el reporte dice «mínimos
 *    estimados» y no promete exactitud.
 *
 * Todo lo que decide es puro y se prueba sin red; el `onRequest` y la lectura de
 * las campañas están en `contador-de-vidriera-trigger.js`.
 */
import { claveDeDia } from './analitica.js';
import { ORIGENES_PERMITIDOS } from './verificacion-del-navegador.js';

export { ORIGENES_PERMITIDOS };

/** Las dos señales: `v` es una impresión visible, `c` un clic. */
export const TIPOS_DE_SENAL = Object.freeze({ v: 'impresiones', c: 'clicks' });

/**
 * Los lugares del catálogo. Una copia de `IDS_DE_SLOT` de
 * `src/lib/publicidad/slots.ts` —`functions/` se despliega sola—, y
 * `tests/publicidad-contador.test.ts` compara las dos.
 */
export const IDS_DE_SLOT = Object.freeze([
  'home-listado',
  'hub-barrio',
  'hub-ciudad',
  'hub-tipo',
  'hub-gratis',
  'hub-online',
  'efemerides',
  'guia-portada',
  'leer-cerca',
]);

/** El mismo patrón que `PATRON_ID_DE_BANNER` del sitio (atado por test). */
export const PATRON_ID_DE_BANNER = /^ban_[A-Za-z0-9-]{8,64}$/;

/** Un cuerpo `{"t":"v","b":"ban_<uuid>","s":"home-listado"}` mide ~70 bytes. */
export const LARGO_MAXIMO_DEL_CUERPO = 160;

/** Señales por minuto que acepta una instancia. Lo de más se descarta en silencio. */
export const TOPE_POR_MINUTO = 1200;

/** Cada cuánto se relee la lista de banners vigentes. */
export const VIGENCIA_DE_LA_LISTA_MS = 5 * 60_000;

/** Cada cuánto, como mucho, se vuelca lo acumulado a Firestore. */
export const INTERVALO_DE_VOLCADO_MS = 5_000;

/**
 * Un margen sobre `hasta`: un banner que se pintó a las 23:59 y se vio a las
 * 00:00:30 cuenta. Sin esto, la última impresión de cada campaña se perdería.
 */
export const MARGEN_DE_VIGENCIA_MS = 10 * 60_000;

const MINUTO_MS = 60_000;

/**
 * Lo que no es una persona mirando. No apunta a ser completo —un bot que se
 * disfraza de navegador pasa igual—: saca a los rastreadores que se anuncian,
 * que son la mayoría del tráfico automático de un sitio como éste.
 */
export const PATRON_DE_BOT =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse|pagespeed|preview|python|curl|wget|httpclient|axios|node-fetch|go-http/i;

export const esBot = (ua) => typeof ua !== 'string' || ua.trim() === '' || PATRON_DE_BOT.test(ua);

/** El cuerpo, leído con esquema cerrado. `null` si sobra o falta algo. */
export const leerSenal = (crudo) => {
  if (typeof crudo !== 'string') return null;
  let d;
  try {
    d = JSON.parse(crudo);
  } catch {
    return null;
  }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const claves = Object.keys(d).sort();
  if (claves.length !== 3 || claves.join(',') !== 'b,s,t') return null;
  if (!Object.hasOwn(TIPOS_DE_SENAL, d.t)) return null;
  if (typeof d.b !== 'string' || !PATRON_ID_DE_BANNER.test(d.b)) return null;
  if (!IDS_DE_SLOT.includes(d.s)) return null;
  return { tipo: d.t, bannerId: d.b, slot: d.s };
};

/**
 * Los banners vigentes, armados desde las campañas activas: `bannerId →
 * { campanaId, slots, desde, hasta }`. Una campaña rara no tira: se saltea.
 */
export const vigentesDeCampanas = (campanas) => {
  const mapa = new Map();
  for (const { id, datos } of campanas) {
    if (datos?.estado !== 'activa') continue;
    for (const k of datos.creatividades ?? []) {
      if (!k || typeof k.id !== 'string' || k.pausada) continue;
      const desde = k.desde?.toDate ? k.desde.toDate() : k.desde;
      const hasta = k.hasta?.toDate ? k.hasta.toDate() : k.hasta;
      if (!(desde instanceof Date) || !(hasta instanceof Date)) continue;
      mapa.set(k.id, {
        campanaId: id,
        slots: new Set(Array.isArray(k.slots) ? k.slots : []),
        desde: desde.getTime(),
        hasta: hasta.getTime(),
      });
    }
  }
  return mapa;
};

/** ¿La señal es de un banner que podía estar en ese lugar en este momento? */
export const esDeUnVigente = (senal, vigentes, ahora) => {
  const v = vigentes.get(senal.bannerId);
  if (!v || !v.slots.has(senal.slot)) return null;
  if (ahora < v.desde - MARGEN_DE_VIGENCIA_MS || ahora > v.hasta + MARGEN_DE_VIGENCIA_MS) return null;
  return v;
};

export const ventanaVacia = () => ({ inicio: 0, cuenta: 0 });

/**
 * La decisión entera, pura: qué contestar y qué sumar. `vigentes` ya viene
 * resuelto (lo trae el manejador, con su caché).
 */
export const decidirSenal = ({ metodo, origen, ua, cuerpo, ahora, ventana, vigentes }) => {
  const nada = (estado) => ({ estado, suma: null, ventana });
  if (metodo !== 'POST') return nada(405);
  if (!origen || !ORIGENES_PERMITIDOS.includes(origen)) return nada(403);
  if (typeof cuerpo !== 'string') return nada(400);
  if (Buffer.byteLength(cuerpo, 'utf8') > LARGO_MAXIMO_DEL_CUERPO) return nada(413);
  const senal = leerSenal(cuerpo);
  if (!senal) return nada(400);
  // Desde acá todo es 204: a quien manda no se le dice por qué no contó.
  if (esBot(ua)) return nada(204);
  const vigente = esDeUnVigente(senal, vigentes, ahora);
  if (!vigente) return nada(204);
  const v = ahora - ventana.inicio < MINUTO_MS ? ventana : { inicio: ahora, cuenta: 0 };
  if (v.cuenta >= TOPE_POR_MINUTO) return { estado: 204, suma: null, ventana: v };
  return {
    estado: 204,
    suma: {
      id: `${claveDeDia(new Date(ahora))}_${senal.bannerId}`,
      dia: claveDeDia(new Date(ahora)),
      bannerId: senal.bannerId,
      campanaId: vigente.campanaId,
      campo: TIPOS_DE_SENAL[senal.tipo],
      slot: senal.slot,
    },
    ventana: { inicio: v.inicio, cuenta: v.cuenta + 1 },
  };
};

/**
 * Lo acumulado en memoria hasta el próximo volcado: `id → { dia, bannerId,
 * campanaId, impresiones: {slot: n}, clicks: {slot: n} }`.
 */
export const acumular = (pendientes, suma) => {
  const previo = pendientes.get(suma.id) ?? {
    dia: suma.dia,
    bannerId: suma.bannerId,
    campanaId: suma.campanaId,
    impresiones: {},
    clicks: {},
  };
  previo[suma.campo][suma.slot] = (previo[suma.campo][suma.slot] ?? 0) + 1;
  pendientes.set(suma.id, previo);
  return pendientes;
};

/**
 * Lo que se escribe por documento: los tres datos fijos y un `increment` por
 * contador. `incrementar` es `FieldValue.increment`, inyectado para el test.
 * **Ningún campo más**: es lo que `tests/publicidad-contador.test.ts` barre.
 */
export const escrituraDe = (p, incrementar) => {
  const conIncremento = (m) =>
    Object.fromEntries(Object.entries(m).map(([slot, n]) => [slot, incrementar(n)]));
  return {
    dia: p.dia,
    bannerId: p.bannerId,
    campanaId: p.campanaId,
    impresiones: conIncremento(p.impresiones),
    clicks: conIncremento(p.clicks),
  };
};

const cuerpoComoTexto = (req) => {
  if (req.rawBody && typeof req.rawBody.length === 'number') {
    return Buffer.from(req.rawBody).toString('utf8');
  }
  if (typeof req.body === 'string') return req.body;
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  return undefined;
};

/**
 * El manejador, con sus efectos inyectados: `leerCampanas()` devuelve
 * `[{ id, datos }]` de las activas, y `volcar(id, escritura)` escribe un
 * documento con `merge`. Lo acumulado se vuelca dentro del pedido, no después
 * de contestar: una Function de segunda generación no garantiza CPU fuera del
 * pedido.
 */
export const crearManejador = ({
  leerCampanas,
  volcar,
  incrementar,
  avisar = (_mensaje, _campos) => {},
  ahora = () => Date.now(),
}) => {
  let ventana = ventanaVacia();
  let vigentes = new Map();
  let leidaEn = -Infinity;
  let volcadoEn = 0;
  const pendientes = new Map();

  const vigentesAl = async (t) => {
    if (t - leidaEn >= VIGENCIA_DE_LA_LISTA_MS) {
      try {
        vigentes = vigentesDeCampanas(await leerCampanas());
        leidaEn = t;
      } catch (e) {
        avisar('no se pudo leer la lista de banners vigentes', { error: e?.message });
      }
    }
    return vigentes;
  };

  return async (req, res) => {
    const t = ahora();
    const metodo = req.method;
    const origen = req.get ? req.get('origin') : req.headers?.origin;
    const ua = req.get ? req.get('user-agent') : req.headers?.['user-agent'];
    const cuerpo = cuerpoComoTexto(req);
    // La lista solo se pide si el pedido pasó lo barato: un POST ajeno no cuesta una lectura.
    const barato = metodo === 'POST' && origen && ORIGENES_PERMITIDOS.includes(origen);
    const d = decidirSenal({
      metodo,
      origen,
      ua,
      cuerpo,
      ahora: t,
      ventana,
      vigentes: barato ? await vigentesAl(t) : vigentes,
    });
    ventana = d.ventana;
    if (d.suma) acumular(pendientes, d.suma);
    if (pendientes.size > 0 && t - volcadoEn >= INTERVALO_DE_VOLCADO_MS) {
      const lote = [...pendientes.entries()];
      pendientes.clear();
      volcadoEn = t;
      try {
        await Promise.all(lote.map(([id, p]) => volcar(id, escrituraDe(p, incrementar))));
      } catch (e) {
        avisar('no se pudieron volcar los contadores de la vidriera', { error: e?.message });
      }
    }
    res.status(d.estado).end();
  };
};
