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
 * bots y se olvida en la misma línea; la IP se usa **en memoria** para el tope
 * (B-2239) y tampoco se escribe ni se loguea. Por eso los números se le presentan al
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
 *  - **un tope por IP y por minuto** (B-2239), **en memoria y nunca escrito**: un
 *    `Map` cuyas entradas viven un minuto. Es lo que impide que un solo script
 *    infle los números o llene el tope global y tape las señales de los demás;
 *  - **un tope por minuto por instancia**, y `maxInstances` bajo en el trigger,
 *    como última red. Ninguno impide un inflado distribuido —sin identificar a
 *    nadie no hay cómo—, y por eso el reporte dice «mínimos estimados» y además
 *    acota los clics a las vistas (`src/lib/publicidad/reporte.ts`).
 *
 * ── Que no se pierdan sumas — B-2239 ──────────────────────────────────────
 * Lo acumulado se vuelca cada `INTERVALO_DE_VOLCADO_MS` (dentro de un pedido, o
 * con un temporizador si no llega otro) y **se borra de la memoria recién cuando
 * la escritura de ese documento confirmó**: lo que falla vuelve a lo pendiente y
 * sale en el volcado siguiente. El trigger vuelca además al recibir `SIGTERM`.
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

/**
 * Señales por minuto que acepta **una IP** (B-2239). Una página con dos banners
 * a la vista manda dos vistas y quizá un clic; 30 por minuto es una persona
 * recorriendo el sitio muy rápido, o varias detrás de la misma red. Lo de más se
 * descarta en silencio, como el tope global.
 */
export const TOPE_POR_IP_POR_MINUTO = 30;

/**
 * Cuántas IP se recuerdan como mucho. Pasado eso se borran las vencidas, y si
 * igual no alcanza, se vacía: la memoria del contador no puede crecer con un
 * ataque. Vaciar deja pasar a las IP de ese minuto, que es preferible a tirar la
 * instancia.
 */
export const MAXIMO_DE_IPS_EN_MEMORIA = 20_000;

/** Si leer las campañas falla, cada cuánto se reintenta (B-2239). */
export const REINTENTO_DE_LA_LISTA_MS = 30_000;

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
 * **El tope por IP, en memoria** (B-2239). `admite(ip, ahora)` cuenta y contesta
 * en el mismo paso. Las entradas viven `MINUTO_MS` desde su primera señal; nada
 * de esto se escribe, se loguea ni sale de la instancia. Sin IP (un pedido raro)
 * se admite: el tope global sigue mirando.
 */
export const crearTopePorIp = ({
  tope = TOPE_POR_IP_POR_MINUTO,
  maximo = MAXIMO_DE_IPS_EN_MEMORIA,
} = {}) => {
  const ventanas = new Map();
  const purgar = (ahora) => {
    for (const [ip, v] of ventanas) if (ahora - v.inicio >= MINUTO_MS) ventanas.delete(ip);
  };
  return {
    admite(ip, ahora) {
      if (typeof ip !== 'string' || ip === '') return true;
      let v = ventanas.get(ip);
      if (!v || ahora - v.inicio >= MINUTO_MS) {
        if (!v && ventanas.size >= maximo) {
          purgar(ahora);
          if (ventanas.size >= maximo) ventanas.clear();
        }
        v = { inicio: ahora, cuenta: 0 };
        ventanas.set(ip, v);
      }
      if (v.cuenta >= tope) return false;
      v.cuenta += 1;
      return true;
    },
    purgar,
    get tamano() {
      return ventanas.size;
    },
  };
};

/**
 * La IP de quien manda, para el tope y nada más. Detrás del rewrite de Hosting
 * la IP del pedido es la de la CDN; la del navegador llega en
 * `fastly-client-ip`, que la CDN pisa siempre. Sin ese header (un pedido directo
 * a la URL de la Function) se usa la del pedido.
 *
 * **Se puede falsificar** en un pedido directo a la URL de la Function, que no
 * pasa por la CDN. Para eso está `ipDeLaRed`.
 */
export const ipDelPedido = (req) => {
  const h = req.get ? req.get('fastly-client-ip') : req.headers?.['fastly-client-ip'];
  if (typeof h === 'string' && h.trim()) return h.trim();
  return typeof req.ip === 'string' ? req.ip : '';
};

/**
 * La IP que vio el balanceador de Google: el **anteúltimo** valor de
 * `x-forwarded-for`, que agrega él (el último es el propio balanceador). Lo que
 * mande el cliente queda a la izquierda, así que no se puede falsificar. Por
 * Hosting es la IP del nodo de la CDN —muchas personas detrás—, y por eso su
 * tope es más alto; en un pedido directo es la de quien manda de verdad.
 */
export const ipDeLaRed = (req) => {
  const h = req.get ? req.get('x-forwarded-for') : req.headers?.['x-forwarded-for'];
  const saltos = typeof h === 'string' ? h.split(',').map((x) => x.trim()).filter(Boolean) : [];
  if (saltos.length >= 2) return saltos[saltos.length - 2];
  return typeof req.ip === 'string' ? req.ip : '';
};

/** Señales por minuto desde un mismo salto de red (un nodo de la CDN, o un script directo). */
export const TOPE_POR_RED_POR_MINUTO = 600;

/**
 * ¿El pedido viene del sitio? El `Origin` de la lista, o —si el navegador lo
 * mandó como `null` o no lo mandó, que es lo que algunos hacen con
 * `referrerPolicy: 'no-referrer'`— un `Sec-Fetch-Site: same-origin`, que una
 * página de otro sitio no puede falsificar.
 */
export const vieneDelSitio = (origen, sitio) =>
  (typeof origen === 'string' && ORIGENES_PERMITIDOS.includes(origen)) ||
  ((!origen || origen === 'null') && sitio === 'same-origin');

/**
 * La decisión entera, pura: qué contestar y qué sumar. `vigentes` ya viene
 * resuelto (lo trae el manejador, con su caché).
 */
export const decidirSenal = ({
  metodo,
  origen,
  sitio,
  ua,
  cuerpo,
  ahora,
  ventana,
  vigentes,
  admiteIp = () => true,
}) => {
  const nada = (estado) => ({ estado, suma: null, ventana });
  if (metodo !== 'POST') return nada(405);
  if (!vieneDelSitio(origen, sitio)) return nada(403);
  if (typeof cuerpo !== 'string') return nada(400);
  if (Buffer.byteLength(cuerpo, 'utf8') > LARGO_MAXIMO_DEL_CUERPO) return nada(413);
  const senal = leerSenal(cuerpo);
  if (!senal) return nada(400);
  // Desde acá todo es 204: a quien manda no se le dice por qué no contó.
  if (esBot(ua)) return nada(204);
  const vigente = esDeUnVigente(senal, vigentes, ahora);
  if (!vigente) return nada(204);
  // El tope por IP va antes que el global: así un solo script no lo llena.
  if (!admiteIp()) return nada(204);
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

/** Vuelve a sumar en `pendientes` lo que no se pudo escribir. */
const devolver = (pendientes, id, p) => {
  const previo = pendientes.get(id);
  if (!previo) {
    pendientes.set(id, p);
    return;
  }
  for (const campo of ['impresiones', 'clicks']) {
    for (const [slot, n] of Object.entries(p[campo])) {
      previo[campo][slot] = (previo[campo][slot] ?? 0) + n;
    }
  }
};

/**
 * El manejador, con sus efectos inyectados: `leerCampanas()` devuelve
 * `[{ id, datos }]` de las activas, y `volcar(id, escritura)` escribe un
 * documento con `merge`. Lo acumulado se vuelca dentro del pedido cuando pasó el
 * intervalo —una Function de segunda generación no garantiza CPU fuera del
 * pedido—, y si no llega otro pedido lo intenta un temporizador. Lo que se manda
 * a escribir sale de `pendientes` y **vuelve si la escritura falla**: nada se
 * pierde por un error de Firestore (B-2239).
 *
 * El manejador expone `volcarPendientes()`, que el trigger llama al recibir
 * `SIGTERM`.
 */
export const crearManejador = ({
  leerCampanas,
  volcar,
  incrementar,
  avisar = (_mensaje, _campos) => {},
  ahora = () => Date.now(),
  programar = (fn, ms) => {
    const t = setTimeout(fn, ms);
    t.unref?.();
    return t;
  },
  topePorIp = crearTopePorIp(),
  topePorRed = crearTopePorIp({ tope: TOPE_POR_RED_POR_MINUTO }),
}) => {
  let ventana = ventanaVacia();
  let vigentes = new Map();
  let leidaEn = -Infinity;
  let proximaLectura = -Infinity;
  let volcadoEn = 0;
  let enCurso = null;
  let temporizador = null;
  const pendientes = new Map();

  const vigentesAl = async (t) => {
    if (t >= proximaLectura) {
      try {
        vigentes = vigentesDeCampanas(await leerCampanas());
        leidaEn = t;
        proximaLectura = t + VIGENCIA_DE_LA_LISTA_MS;
      } catch (e) {
        // Reintento espaciado: sin esto, cada señal volvía a leer `/campanas`.
        proximaLectura = t + REINTENTO_DE_LA_LISTA_MS;
        avisar('no se pudo leer la lista de banners vigentes', {
          error: e?.message,
          ultimaLecturaBuena: Number.isFinite(leidaEn) ? new Date(leidaEn).toISOString() : null,
        });
      }
    }
    return vigentes;
  };

  const volcarPendientes = async () => {
    if (enCurso) return enCurso;
    if (pendientes.size === 0) return undefined;
    const lote = [...pendientes.entries()];
    pendientes.clear();
    volcadoEn = ahora();
    enCurso = (async () => {
      const resultados = await Promise.allSettled(
        lote.map(([id, p]) => volcar(id, escrituraDe(p, incrementar))),
      );
      let fallidos = 0;
      resultados.forEach((r, i) => {
        if (r.status === 'rejected') {
          fallidos += 1;
          devolver(pendientes, lote[i][0], lote[i][1]);
        }
      });
      if (fallidos > 0) {
        const error = resultados.find((r) => r.status === 'rejected')?.reason;
        avisar('no se pudieron volcar los contadores de la vidriera', {
          error: error?.message,
          fallidos,
        });
      }
    })().finally(() => {
      enCurso = null;
    });
    return enCurso;
  };

  const programarVolcado = () => {
    if (temporizador !== null) return;
    temporizador = programar(() => {
      temporizador = null;
      volcarPendientes().catch(() => {});
    }, INTERVALO_DE_VOLCADO_MS);
  };

  const manejar = async (req, res) => {
    const t = ahora();
    const metodo = req.method;
    const origen = req.get ? req.get('origin') : req.headers?.origin;
    const sitio = req.get ? req.get('sec-fetch-site') : req.headers?.['sec-fetch-site'];
    const ua = req.get ? req.get('user-agent') : req.headers?.['user-agent'];
    const cuerpo = cuerpoComoTexto(req);
    // La lista solo se pide si el pedido pasó lo barato: un POST ajeno no cuesta una lectura.
    const barato = metodo === 'POST' && vieneDelSitio(origen, sitio);
    const d = decidirSenal({
      metodo,
      origen,
      sitio,
      ua,
      cuerpo,
      ahora: t,
      ventana,
      vigentes: barato ? await vigentesAl(t) : vigentes,
      admiteIp: () => topePorRed.admite(ipDeLaRed(req), t) && topePorIp.admite(ipDelPedido(req), t),
    });
    ventana = d.ventana;
    if (d.suma) acumular(pendientes, d.suma);
    if (pendientes.size > 0) {
      if (t - volcadoEn >= INTERVALO_DE_VOLCADO_MS) await volcarPendientes();
      else programarVolcado();
    }
    res.status(d.estado).end();
  };
  manejar.volcarPendientes = volcarPendientes;
  return manejar;
};
