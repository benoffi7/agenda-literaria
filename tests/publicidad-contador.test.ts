/**
 * **El contador de los banners** — B-2231, D-1279, tajada 3.
 *
 * Lo que promete el contador, sin red: un beacon repetido no suma dos veces, un
 * `Origin` ajeno o un id inexistente se descartan, un bot no cuenta, y ningún
 * documento de métricas lleva IP ni user-agent (ni ningún campo fuera de los
 * cinco declarados).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  IDS_DE_SLOT as SLOTS_DE_LA_FUNCTION,
  LARGO_MAXIMO_DEL_CUERPO,
  ORIGENES_PERMITIDOS,
  PATRON_ID_DE_BANNER as PATRON_DE_LA_FUNCTION,
  TOPE_POR_MINUTO,
  crearManejador,
  decidirSenal,
  leerSenal,
  ventanaVacia,
  vigentesDeCampanas,
} from '../functions/contador-de-vidriera.js';
import { IDS_DE_SLOT } from '@/lib/publicidad/slots';
import { PATRON_ID_DE_BANNER } from '@/lib/publicidad/rotacion';
import {
  RUTA_DE_LA_SENAL,
  cuerpoDeSenal,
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

  it('un beacon repetido no suma dos veces: una vista y un clic por banner y por página', () => {
    const enviados: string[] = [];
    const a = almacen();
    const mandar = (t: 'v' | 'c', pagina = '/') =>
      mandarSenal(t, BANNER, 'home-listado', {
        pagina,
        almacen: a,
        beacon: (url) => {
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
    const beacon = () => true;
    expect(mandarSenal('v', BANNER, 'home-listado', { pagina: '/', almacen: null, beacon })).toBe(true);
    expect(mandarSenal('v', BANNER, 'home-listado', { pagina: '/', almacen: null, beacon })).toBe(false);
  });

  it('el cuerpo lleva tres claves y ninguna identifica a nadie', () => {
    expect(Object.keys(JSON.parse(cuerpoDeSenal('v', BANNER, 'home-listado'))).sort()).toEqual(['b', 's', 't']);
  });
});
