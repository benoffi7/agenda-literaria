/**
 * **El contador de los banners** — B-2231, D-1279, tajada 3.
 *
 * Lo que promete el contador, sin red: una señal repetida no suma dos veces, un
 * `Origin` ajeno o un id inexistente se descartan, un bot no cuenta, y ningún
 * documento de métricas lleva IP ni user-agent (ni ningún campo fuera de los
 * cinco declarados).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IDS_DE_SLOT as SLOTS_DE_LA_FUNCTION,
  INTERVALO_DE_VOLCADO_MS,
  LARGO_MAXIMO_DEL_CUERPO,
  ORIGENES_PERMITIDOS,
  PATRON_ID_DE_BANNER as PATRON_DE_LA_FUNCTION,
  REINTENTO_DE_LA_LISTA_MS,
  TOPE_POR_IP_POR_MINUTO,
  TOPE_POR_MINUTO,
  crearManejador,
  crearTopePorIp,
  ipDelPedido,
  decidirSenal,
  leerSenal,
  ventanaVacia,
  vigentesDeCampanas,
} from '../functions/contador-de-vidriera.js';
import { IDS_DE_SLOT } from '@/lib/publicidad/slots';
import { PATRON_ID_DE_BANNER } from '@/lib/publicidad/rotacion';
import {
  OPCIONES_DE_LA_SENAL,
  RUTA_DE_LA_SENAL,
  cuerpoDeSenal,
  enviarSenal,
  mandarSenal,
  olvidarSenales,
  type Almacen,
} from '@/lib/publicidad/medicion';

const raiz = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

const BANNER = 'ban_11111111-aaaa';
const AHORA = Date.parse('2026-12-10T15:00:00Z');
const ORIGEN = ORIGENES_PERMITIDOS[0]!;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';

const campanas = () => [
  {
    id: 'cam_1',
    datos: {
      estado: 'activa',
      creatividades: [
        {
          id: BANNER,
          slots: ['home-listado'],
          pausada: false,
          desde: new Date('2026-12-01T03:00:00Z'),
          hasta: new Date('2027-01-01T02:59:59.999Z'),
        },
      ],
    },
  },
];

type Decision = { estado: number; suma: Record<string, unknown> | null; ventana: unknown };
const decidirSuelto = decidirSenal as unknown as (x: Record<string, unknown>) => Decision;
const decidir = (over: Record<string, unknown> = {}): Decision =>
  decidirSuelto({
    metodo: 'POST',
    origen: ORIGEN,
    ua: UA,
    cuerpo: cuerpoDeSenal('v', BANNER, 'home-listado'),
    ahora: AHORA,
    ventana: ventanaVacia(),
    vigentes: vigentesDeCampanas(campanas()),
    ...over,
  });

describe('las dos copias coinciden con el sitio', () => {
  it('los lugares y el patrón del id son los mismos que los del sitio', () => {
    expect([...SLOTS_DE_LA_FUNCTION]).toEqual([...IDS_DE_SLOT]);
    expect(PATRON_DE_LA_FUNCTION.source).toBe(PATRON_ID_DE_BANNER.source);
  });

  it('el cuerpo que arma el navegador es el que el contador acepta', () => {
    expect(leerSenal(cuerpoDeSenal('c', BANNER, 'hub-barrio'))).toEqual({
      tipo: 'c',
      bannerId: BANNER,
      slot: 'hub-barrio',
    });
    expect(Buffer.byteLength(cuerpoDeSenal('v', `ban_${'a'.repeat(64)}`, 'guia-portada'))).toBeLessThan(
      LARGO_MAXIMO_DEL_CUERPO,
    );
  });

  it('la ruta del navegador es la del rewrite de Hosting a la Function', () => {
    const firebase = JSON.parse(readFileSync(raiz('firebase.json'), 'utf8'));
    const rewrite = firebase.hosting.rewrites.find((r: { source: string }) => r.source === RUTA_DE_LA_SENAL);
    expect(rewrite?.function).toEqual({ functionId: 'contarVidriera', region: 'southamerica-east1' });
    const index = readFileSync(raiz('functions/index.js'), 'utf8');
    expect(index).toContain("export { contarVidriera } from './contador-de-vidriera-trigger.js';");
  });
});

describe('lo que el contador descarta', () => {
  it('cuenta lo que tiene que contar (control positivo)', () => {
    const d = decidir();
    expect(d.estado).toBe(204);
    expect(d.suma).toMatchObject({
      id: `2026-12-10_${BANNER}`,
      campanaId: 'cam_1',
      campo: 'impresiones',
      slot: 'home-listado',
    });
  });

  it('un Origin ajeno o ninguno', () => {
    expect(decidir({ origen: 'https://otro.example' })).toMatchObject({ estado: 403, suma: null });
    expect(decidir({ origen: undefined })).toMatchObject({ estado: 403, suma: null });
  });

  it('un id que no es de un banner vigente, o de otro lugar', () => {
    expect(decidir({ cuerpo: cuerpoDeSenal('v', 'ban_99999999-zzzz', 'home-listado') }).suma).toBeNull();
    expect(decidir({ cuerpo: cuerpoDeSenal('v', BANNER, 'hub-ciudad') }).suma).toBeNull();
    expect(decidir({ ahora: Date.parse('2027-01-02T12:00:00Z') }).suma).toBeNull();
  });

  it('un esquema que no cierra: claves de más, tipo raro, cuerpo largo', () => {
    expect(decidir({ cuerpo: '{"t":"v","b":"ban_11111111-aaaa","s":"home-listado","ip":"1.2.3.4"}' }).estado).toBe(400);
    expect(decidir({ cuerpo: '{"t":"x","b":"ban_11111111-aaaa","s":"home-listado"}' }).estado).toBe(400);
    expect(decidir({ cuerpo: 'x'.repeat(LARGO_MAXIMO_DEL_CUERPO + 1) }).estado).toBe(413);
    expect(decidir({ metodo: 'GET' }).estado).toBe(405);
  });

  it('un bot no cuenta', () => {
    expect(decidir({ ua: 'Googlebot/2.1 (+http://www.google.com/bot.html)' }).suma).toBeNull();
    expect(decidir({ ua: 'HeadlessChrome/120' }).suma).toBeNull();
    expect(decidir({ ua: '' }).suma).toBeNull();
  });

  it('el tope por minuto corta lo que sobra', () => {
    const lleno = { inicio: AHORA, cuenta: TOPE_POR_MINUTO };
    expect(decidir({ ventana: lleno }).suma).toBeNull();
  });
});

describe('lo que se escribe', () => {
  const pedido = (cuerpo: string, ua = UA) => ({
    method: 'POST',
    get: (h: string) => (h === 'origin' ? ORIGEN : h === 'user-agent' ? ua : undefined),
    rawBody: Buffer.from(cuerpo),
  });
  const respuesta = () => ({ status: () => ({ end: () => {} }) });

  it('acumula con increment, y ningún documento lleva IP, user-agent ni nada fuera de lo declarado', async () => {
    const escrito: Record<string, Record<string, unknown>> = {};
    let t = AHORA;
    const manejar = (crearManejador as unknown as (x: Record<string, unknown>) => (q: never, r: never) => Promise<void>)({
      leerCampanas: async () => campanas(),
      volcar: async (id: string, e: Record<string, unknown>) => {
        escrito[id] = e;
      },
      incrementar: (n: number) => ({ incremento: n }) as never,
      ahora: () => t,
    });
    await manejar(pedido(cuerpoDeSenal('v', BANNER, 'home-listado')) as never, respuesta() as never);
    t += 1000;
    await manejar(pedido(cuerpoDeSenal('c', BANNER, 'home-listado')) as never, respuesta() as never);
    t += 6000;
    await manejar(pedido(cuerpoDeSenal('v', BANNER, 'home-listado')) as never, respuesta() as never);

    const docs = Object.values(escrito);
    expect(docs.length).toBeGreaterThan(0);
    for (const d of docs) {
      expect(Object.keys(d).sort()).toEqual(['bannerId', 'campanaId', 'clicks', 'dia', 'impresiones']);
      const json = JSON.stringify(d);
      expect(json).not.toContain('Mozilla');
      expect(json).not.toContain(ORIGEN);
    }
    // El primero se volcó solo; el clic y la segunda vista, juntos en el segundo volcado.
    expect(escrito[`2026-12-10_${BANNER}`]).toMatchObject({
      impresiones: { 'home-listado': { incremento: 1 } },
      clicks: { 'home-listado': { incremento: 1 } },
    });
  });
});

describe('el navegador no manda dos veces la misma señal', () => {
  const almacen = (): Almacen & { datos: Map<string, string> } => {
    const datos = new Map<string, string>();
    return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v) };
  };
  beforeEach(() => olvidarSenales());

  it('una señal repetida no suma dos veces: una vista y un clic por banner y por página', () => {
    const enviados: string[] = [];
    const a = almacen();
    const mandar = (t: 'v' | 'c', pagina = '/') =>
      mandarSenal(t, BANNER, 'home-listado', {
        pagina,
        almacen: a,
        enviar: (url) => {
          enviados.push(url);
          return true;
        },
      });
    expect(mandar('v')).toBe(true);
    expect(mandar('v')).toBe(false);
    expect(mandar('c')).toBe(true);
    expect(mandar('c')).toBe(false);
    expect(mandar('v', '/barrio/palermo/')).toBe(true);
    expect(enviados).toEqual([RUTA_DE_LA_SENAL, RUTA_DE_LA_SENAL, RUTA_DE_LA_SENAL]);
  });

  it('sin almacén usable, recuerda en memoria', () => {
    const enviar = () => true;
    expect(mandarSenal('v', BANNER, 'home-listado', { pagina: '/', almacen: null, enviar })).toBe(true);
    expect(mandarSenal('v', BANNER, 'home-listado', { pagina: '/', almacen: null, enviar })).toBe(false);
  });

  it('el cuerpo lleva tres claves y ninguna identifica a nadie', () => {
    expect(Object.keys(JSON.parse(cuerpoDeSenal('v', BANNER, 'home-listado'))).sort()).toEqual(['b', 's', 't']);
  });
});

// ───────────────────────────────────────────────────────────────────────────
// B-2239 — inflado, pérdidas y fallas silenciosas
// ───────────────────────────────────────────────────────────────────────────

type Manejar = ((q: never, r: never) => Promise<void>) & { volcarPendientes: () => Promise<void> };
const armar = (x: Record<string, unknown>) =>
  (crearManejador as unknown as (x: Record<string, unknown>) => Manejar)({
    leerCampanas: async () => campanas(),
    volcar: async () => {},
    incrementar: (n: number) => n as never,
    programar: () => 0,
    ...x,
  });
const pedidoDe = (
  cuerpo: string,
  {
    ip = '203.0.113.7',
    origen = ORIGEN as string | undefined,
    sitio = undefined as string | undefined,
  } = {},
) => ({
  method: 'POST',
  ip: '10.0.0.1',
  get: (h: string) =>
    h === 'origin'
      ? origen
      : h === 'user-agent'
        ? UA
        : h === 'fastly-client-ip'
          ? ip
          : h === 'sec-fetch-site'
            ? sitio
            : undefined,
  rawBody: Buffer.from(cuerpo),
});
const res204 = { status: () => ({ end: () => {} }) };

describe('el tope por IP — B-2239', () => {
  it('una IP no pasa el tope en un minuto, y otra IP sigue contando', () => {
    const tope = crearTopePorIp({ tope: 3 });
    expect([1, 2, 3, 4].map(() => tope.admite('1.1.1.1', AHORA))).toEqual([true, true, true, false]);
    expect(tope.admite('2.2.2.2', AHORA)).toBe(true);
    // Pasado el minuto, vuelve a contar.
    expect(tope.admite('1.1.1.1', AHORA + 60_000)).toBe(true);
  });

  it('la memoria tiene techo: pasado el máximo, se borran las vencidas o se vacía', () => {
    const tope = crearTopePorIp({ tope: 1, maximo: 3 });
    for (const ip of ['a', 'b', 'c']) tope.admite(ip, AHORA);
    expect(tope.tamano).toBe(3);
    tope.admite('d', AHORA + 61_000);
    expect(tope.tamano).toBe(1);
    for (const ip of ['e', 'f', 'g', 'h']) tope.admite(ip, AHORA + 61_000);
    expect(tope.tamano).toBeLessThanOrEqual(3);
  });

  it('un script desde una IP no llena el tope global ni tapa a los demás', async () => {
    const escrito: Record<string, { impresiones: Record<string, number> }> = {};
    const manejar = armar({
      volcar: async (id: string, e: { impresiones: Record<string, number> }) => {
        escrito[id] = e;
      },
      ahora: () => AHORA + 1,
    });
    for (let i = 0; i < TOPE_POR_IP_POR_MINUTO * 3; i++) {
      await manejar(
        pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado'), { ip: '198.51.100.9' }) as never,
        res204 as never,
      );
    }
    await manejar(
      pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado'), { ip: '203.0.113.50' }) as never,
      res204 as never,
    );
    await manejar.volcarPendientes();
    // El primer pedido se volcó solo; los demás, con `volcarPendientes`.
    const total = Object.values(escrito).length;
    expect(total).toBe(1);
    const sumado = escrito[`2026-12-10_${BANNER}`]!.impresiones['home-listado']!;
    expect(sumado).toBeLessThanOrEqual(TOPE_POR_IP_POR_MINUTO + 1);
  });

  it('la IP sale de `fastly-client-ip` y nunca se escribe ni se avisa', async () => {
    expect(ipDelPedido(pedidoDe('x'))).toBe('203.0.113.7');
    expect(ipDelPedido({ ip: '10.0.0.1', get: () => undefined })).toBe('10.0.0.1');
    const salida: string[] = [];
    const manejar = armar({
      volcar: async (id: string, e: unknown) => void salida.push(id, JSON.stringify(e)),
      avisar: (m: string, c: unknown) => void salida.push(m, JSON.stringify(c)),
      leerCampanas: async () => {
        throw new Error('falla a propósito');
      },
      ahora: () => AHORA,
    });
    await manejar(pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado')) as never, res204 as never);
    await manejar.volcarPendientes();
    expect(salida.length).toBeGreaterThan(0);
    expect(salida.join(' ')).not.toMatch(/203\.0\.113\.7|10\.0\.0\.1/);
  });

  it('un pedido directo que inventa `fastly-client-ip` lo frena el tope por salto de red', async () => {
    const { ipDeLaRed, TOPE_POR_RED_POR_MINUTO } = await import('../functions/contador-de-vidriera.js');
    // El cliente pone lo que quiera a la izquierda; el anteúltimo lo agrega Google.
    const xff = (v: string) => ({ get: (h: string) => (h === 'x-forwarded-for' ? v : undefined) });
    expect(ipDeLaRed(xff('6.6.6.6, 198.51.100.4, 35.191.0.1'))).toBe('198.51.100.4');
    let sumadas = 0;
    const manejar = armar({
      volcar: async (_id: string, e: { impresiones: Record<string, number> }) => {
        sumadas += e.impresiones['home-listado'] ?? 0;
      },
      ahora: () => AHORA,
    });
    for (let i = 0; i < TOPE_POR_RED_POR_MINUTO + 50; i++) {
      const p = pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado'), { ip: `inventada-${i}` });
      const get = p.get;
      const directo = {
        ...p,
        get: (h: string) => (h === 'x-forwarded-for' ? `${i}.0.0.1, 198.51.100.4, 35.191.0.1` : get(h)),
      };
      await manejar(directo as never, res204 as never);
    }
    await manejar.volcarPendientes();
    expect(sumadas).toBe(TOPE_POR_RED_POR_MINUTO);
  });

  it('el código del contador usa la IP solo para el tope', () => {
    const fuente = readFileSync(raiz('functions/contador-de-vidriera.js'), 'utf8');
    // Una sola llamada, adentro de `admite`.
    expect([...fuente.matchAll(/ipDelPedido\(/g)]).toHaveLength(1);
    expect(fuente).toMatch(/topePorIp\.admite\(ipDelPedido\(req\), t\)/);
  });
});

describe('no se pierden sumas — B-2239', () => {
  it('si la escritura falla, lo pendiente vuelve y sale en el volcado siguiente', async () => {
    let falla = true;
    const escrito: Record<string, number>[] = [];
    let t = AHORA;
    const manejar = armar({
      volcar: async (_id: string, e: { impresiones: Record<string, number> }) => {
        if (falla) throw new Error('UNAVAILABLE');
        escrito.push(e.impresiones);
      },
      ahora: () => t,
    });
    await manejar(pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado')) as never, res204 as never);
    expect(escrito).toEqual([]);
    falla = false;
    t += 1000;
    await manejar(
      pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado'), { ip: '203.0.113.8' }) as never,
      res204 as never,
    );
    await manejar.volcarPendientes();
    expect(escrito).toEqual([{ 'home-listado': 2 }]);
  });

  it('sin otro pedido, un temporizador vuelca lo acumulado', async () => {
    const programados: (() => void)[] = [];
    const escrito: unknown[] = [];
    let t = AHORA;
    const manejar = armar({
      volcar: async (_id: string, e: unknown) => void escrito.push(e),
      programar: (fn: () => void, ms: number) => {
        expect(ms).toBe(INTERVALO_DE_VOLCADO_MS);
        programados.push(fn);
        return 0;
      },
      ahora: () => t,
    });
    await manejar(pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado')) as never, res204 as never);
    t += 1000;
    await manejar(pedidoDe(cuerpoDeSenal('c', BANNER, 'home-listado')) as never, res204 as never);
    expect(escrito).toHaveLength(1);
    expect(programados).toHaveLength(1);
    programados[0]!();
    await manejar.volcarPendientes();
    expect(escrito).toHaveLength(2);
  });

  it('el trigger vuelca al recibir SIGTERM', () => {
    const fuente = readFileSync(raiz('functions/contador-de-vidriera-trigger.js'), 'utf8');
    expect(fuente).toMatch(/process\.once\('SIGTERM'[\s\S]*?volcarPendientes\(\)/);
  });
});

describe('si leer las campañas falla, se reintenta espaciado — B-2239', () => {
  it('una lectura por intervalo de reintento, no una por señal', async () => {
    let lecturas = 0;
    let falla = true;
    let t = AHORA;
    const avisos: string[] = [];
    const manejar = armar({
      leerCampanas: async () => {
        lecturas += 1;
        if (falla) throw new Error('DEADLINE_EXCEEDED');
        return campanas();
      },
      avisar: (m: string) => void avisos.push(m),
      ahora: () => t,
    });
    for (let i = 0; i < 10; i++) {
      t += 1000;
      await manejar(
        pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado'), { ip: `198.51.100.${i}` }) as never,
        res204 as never,
      );
    }
    expect(lecturas).toBe(1);
    expect(avisos).toEqual(['no se pudo leer la lista de banners vigentes']);
    falla = false;
    t += REINTENTO_DE_LA_LISTA_MS;
    await manejar(
      pedidoDe(cuerpoDeSenal('v', BANNER, 'home-listado'), { ip: '198.51.100.99' }) as never,
      res204 as never,
    );
    expect(lecturas).toBe(2);
  });
});

describe('el origen: la lista, o Sec-Fetch-Site same-origin — B-2239', () => {
  it('un Origin null del propio sitio cuenta; uno null de otro sitio, no', () => {
    expect(decidir({ origen: 'null', sitio: 'same-origin' }).suma).not.toBeNull();
    expect(decidir({ origen: undefined, sitio: 'same-origin' }).suma).not.toBeNull();
    expect(decidir({ origen: 'null', sitio: 'cross-site' }).estado).toBe(403);
    expect(decidir({ origen: 'https://otro.example', sitio: 'same-origin' }).estado).toBe(403);
  });
});

describe('la señal sale sin Referer ni credenciales — B-2239', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fetch con keepalive, no-referrer, sin credenciales y cuerpo de texto (sin preflight)', () => {
    const llamadas: [string, RequestInit][] = [];
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      llamadas.push([url, init]);
      return Promise.resolve(new Response(null, { status: 204 }));
    });
    expect(enviarSenal(RUTA_DE_LA_SENAL, cuerpoDeSenal('v', BANNER, 'home-listado'))).toBe(true);
    const [url, init] = llamadas[0]!;
    expect(url).toBe('/senal');
    expect(init).toMatchObject({
      method: 'POST',
      keepalive: true,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    });
    expect(typeof init.body).toBe('string');
    // Ni headers propios (un Content-Type JSON pediría preflight) ni un `mode`
    // que haga que el navegador mande `Origin: null`.
    expect(init.headers).toBeUndefined();
    expect(init.mode).toBeUndefined();
    expect(OPCIONES_DE_LA_SENAL).not.toHaveProperty('headers');
  });

  it('sin fetch no manda nada, y un error de red no sale', () => {
    vi.stubGlobal('fetch', undefined);
    expect(enviarSenal('/senal', '{}')).toBe(false);
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    expect(enviarSenal('/senal', '{}')).toBe(true);
  });

  it('la señal no usa sendBeacon, que manda la URL entera de la página', () => {
    const fuente = readFileSync(raiz('src/lib/publicidad/medicion.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    expect(fuente).not.toMatch(/sendBeacon/);
  });
});
