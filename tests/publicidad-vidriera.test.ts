/**
 * **`/vidriera.json` y la rotación en el navegador** — B-2231, D-1279.
 *
 * Tres cosas que esta salida promete:
 *
 *  1. **la proyección es una whitelist**: nada del anunciante, del valor ni de
 *     los uids llega al JSON (barrido de centinelas, con control negativo);
 *  2. **un banner vencido desaparece sin rebuild**: el mismo JSON, con el reloj
 *     corrido, deja de elegirlo (el reloj falso es el `ahora` del parámetro);
 *  3. la rotación respeta lugar, recorte, peso y no repite en la página.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { sinComentarios } from '../scripts/sin-comentarios.mjs';
import { construirVidriera, CAMPOS_DE_LA_VIDRIERA, DIAS_PROGRAMADOS } from '@/lib/publicidad/vidrieraPublica';
import { bannersDeLaVidriera, elegirBanner, elegirPorPeso, esImagenDelBucket } from '@/lib/publicidad/rotacion';
import { finDelDia, inicioDelDia } from '@/lib/publicidad/modelo';
import {
  campanaAmeritaRebuild,
  CAMPOS_DE_LA_VIDRIERA as CAMPOS_DE_LA_FUNCTION,
  DIAS_PROGRAMADOS as DIAS_DE_LA_FUNCTION,
  vidrieraPideRebuild,
} from '../functions/publicidad.js';
import type { Campana, Creatividad } from '@/types/publicidad';

const raiz = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

const banner = (over: Partial<Creatividad> = {}): Creatividad => ({
  id: 'ban_11111111-aaaa',
  slots: ['home-listado', 'hub-barrio'],
  segmento: { barrio: [], ciudad: [] },
  desde: inicioDelDia('2026-12-01')!,
  hasta: finDelDia('2026-12-31')!,
  peso: 5,
  pausada: false,
  ancha: { url: 'https://firebasestorage.googleapis.com/v0/b/agenda-literaria.firebasestorage.app/o/a.jpg', storagePath: 'imagenes/img_CENTINELA_PATH.jpg', ancho: 2400, alto: 600 },
  compacta: { url: 'https://firebasestorage.googleapis.com/v0/b/agenda-literaria.firebasestorage.app/o/b.jpg', storagePath: 'imagenes/img_CENTINELA_PATH2.jpg', ancho: 1200, alto: 900 },
  link: 'https://libreria.example/promo',
  alt: 'Diez por ciento en diciembre',
  utm: true,
  ...over,
});

const campana = (over: Partial<Campana> = {}): Campana => ({
  nombre: 'CENTINELA_NOMBRE_CAMPANA',
  slug: 'navidad-2026',
  anuncianteId: 'CENTINELA_ANUNCIANTE',
  modalidad: 'canje',
  valor: { montoArs: 987654, referenciaArs: 123456, contraprestacion: 'CENTINELA_CANJE', cumplida: false },
  estado: 'activa',
  notas: 'CENTINELA_NOTAS',
  creatividades: [banner()],
  createdAt: new Date(),
  updatedAt: new Date(),
  createdBy: 'CENTINELA_UID',
  updatedBy: 'CENTINELA_UID',
  ...over,
});

const DIA_10 = new Date('2026-12-10T12:00:00-03:00');

describe('la proyección es una whitelist', () => {
  const CENTINELAS = [
    'CENTINELA_NOMBRE_CAMPANA',
    'CENTINELA_ANUNCIANTE',
    'CENTINELA_CANJE',
    'CENTINELA_NOTAS',
    'CENTINELA_UID',
    'CENTINELA_PATH',
    '987654',
    '123456',
    'canje',
  ];

  it('el nombre de la campaña no sale, ni como slug ni como utm_campaign (§5.1)', () => {
    const json = JSON.stringify(
      construirVidriera([campana({ nombre: 'Cafe Centinela canje', slug: 'camp-1a2b3c4d' })], DIA_10),
    );
    expect(json.toLowerCase()).not.toContain('centinela');
    expect(json).toContain('utm_campaign=camp-1a2b3c4d');
  });

  it('ningún centinela llega al JSON', () => {
    const json = JSON.stringify(construirVidriera([campana()], DIA_10));
    for (const c of CENTINELAS) expect(json, c).not.toContain(c);
  });

  it('control negativo: el documento entero sí los tiene', () => {
    const json = JSON.stringify(campana());
    for (const c of CENTINELAS) expect(json, c).toContain(c);
  });

  it('el build pide solo tres campos, y la Function usa la misma lista', () => {
    expect([...CAMPOS_DE_LA_VIDRIERA]).toEqual(['slug', 'estado', 'creatividades']);
    expect(CAMPOS_DE_LA_FUNCTION).toEqual([...CAMPOS_DE_LA_VIDRIERA]);
  });

  it('cada link lleva la UTM de su lugar y sale con https', () => {
    const [b] = construirVidriera([campana()], DIA_10).banners;
    expect(new URL(b!.enlaces['home-listado']!).searchParams.get('utm_content')).toBe('home-listado');
    expect(new URL(b!.enlaces['hub-barrio']!).searchParams.get('utm_content')).toBe('hub-barrio');
    expect(new URL(b!.enlaces['hub-barrio']!).searchParams.get('utm_campaign')).toBe('navidad-2026');
  });

  it('sin UTM, el link sale como se cargó', () => {
    const [b] = construirVidriera([campana({ creatividades: [banner({ utm: false })] })], DIA_10).banners;
    expect(b!.enlaces['home-listado']).toBe('https://libreria.example/promo');
  });

  it('afuera: lo que no está activo, lo pausado, lo vencido y lo que empieza en más de 30 días', () => {
    expect(construirVidriera([campana({ estado: 'reservada' })], DIA_10).banners).toEqual([]);
    expect(construirVidriera([campana({ estado: 'pausada' })], DIA_10).banners).toEqual([]);
    expect(construirVidriera([campana({ creatividades: [banner({ pausada: true })] })], DIA_10).banners).toEqual([]);
    expect(construirVidriera([campana()], new Date('2027-01-02T12:00:00-03:00')).banners).toEqual([]);
    const lejos = banner({ desde: inicioDelDia('2027-03-01')!, hasta: finDelDia('2027-03-31')! });
    expect(construirVidriera([campana({ creatividades: [lejos] })], DIA_10).banners).toEqual([]);
    expect(DIAS_PROGRAMADOS).toBe(30);
  });

  it('adentro: lo programado dentro de 30 días, para que el navegador lo prenda solo', () => {
    const pronto = banner({ desde: inicioDelDia('2026-12-20')! });
    expect(construirVidriera([campana({ creatividades: [pronto] })], DIA_10).banners).toHaveLength(1);
  });

  it('un banner que no cierra se descarta en vez de romper el build', () => {
    const rotos = [
      banner({ alt: '' }),
      banner({ link: 'javascript:alert(1)' }),
      banner({ ancha: null }),
      banner({ id: '3' }),
      banner({ slots: ['inventado' as never] }),
      // Una imagen de otro host haría de píxel.
      banner({ ancha: { url: 'https://tercero.example/p.gif', storagePath: '', ancho: 2400, alto: 600 } }),
    ];
    expect(construirVidriera([campana({ creatividades: rotos })], DIA_10).banners).toEqual([]);
  });

  it('la pieza tiene que ser del bucket del proyecto, no de cualquiera de Google — B-2244', () => {
    const B = 'agenda-literaria.firebasestorage.app';
    // El positivo: las dos formas en que Google sirve el bucket propio.
    expect(esImagenDelBucket(`https://firebasestorage.googleapis.com/v0/b/${B}/o/a.jpg?alt=media`)).toBe(true);
    expect(esImagenDelBucket(`https://storage.googleapis.com/${B}/imagenes/a.jpg`)).toBe(true);
    // Los mismos hosts con un bucket ajeno hacen de píxel igual que un tercero.
    for (const ajena of [
      'https://firebasestorage.googleapis.com/v0/b/otro-proyecto.appspot.com/o/p.gif',
      'https://storage.googleapis.com/otro-bucket/p.gif',
      `https://firebasestorage.googleapis.com/v0/b/${B}-falso/o/p.gif`,
      `https://storage.googleapis.com/${B}.falso/p.gif`,
      `https://firebasestorage.googleapis.com/${B}/o/p.gif`,
      `https://tercero.example/v0/b/${B}/o/p.gif`,
    ]) {
      expect(esImagenDelBucket(ajena), ajena).toBe(false);
    }
    const ajena = banner({
      ancha: { url: 'https://firebasestorage.googleapis.com/v0/b/otro/o/p.gif', storagePath: '', ancho: 2400, alto: 600 },
    });
    expect(construirVidriera([campana({ creatividades: [ajena] })], DIA_10).banners).toEqual([]);
  });
});

describe('la rotación, con el reloj de quien mira', () => {
  const json = JSON.parse(JSON.stringify(construirVidriera([campana()], DIA_10)));
  const banners = bannersDeLaVidriera(json);
  const pedir = (ahora: Date, over: Partial<Parameters<typeof elegirBanner>[1]> = {}) =>
    elegirBanner(banners, {
      slot: 'home-listado',
      recorte: null,
      ahora,
      yaSalieron: new Set(),
      azar: 0.5,
      ...over,
    });

  it('un vencido desaparece sin rebuild: el mismo JSON, otro reloj', () => {
    expect(pedir(new Date('2026-12-31T23:59:00-03:00'))?.id).toBe('ban_11111111-aaaa');
    // Un minuto después de la medianoche argentina, el mismo archivo ya no lo da.
    expect(pedir(new Date('2027-01-01T00:01:00-03:00'))).toBeNull();
  });

  it('un programado se prende solo a la medianoche argentina', () => {
    expect(pedir(new Date('2026-11-30T23:59:00-03:00'))).toBeNull();
    expect(pedir(new Date('2026-12-01T00:00:00-03:00'))?.id).toBe('ban_11111111-aaaa');
  });

  it('respeta el lugar, el recorte y lo que ya salió en la página', () => {
    expect(pedir(DIA_10, { slot: 'hub-ciudad' })).toBeNull();
    const recortado = bannersDeLaVidriera(
      JSON.parse(
        JSON.stringify(
          construirVidriera(
            [campana({ creatividades: [banner({ segmento: { barrio: ['palermo'], ciudad: [] } })] })],
            DIA_10,
          ),
        ),
      ),
    );
    const en = (slug: string) =>
      elegirBanner(recortado, {
        slot: 'hub-barrio',
        recorte: { eje: 'barrio', slug },
        ahora: DIA_10,
        yaSalieron: new Set(),
        azar: 0,
      });
    expect(en('palermo')).not.toBeNull();
    expect(en('boedo')).toBeNull();
    expect(pedir(DIA_10, { yaSalieron: new Set(['ban_11111111-aaaa']) })).toBeNull();
  });

  it('el peso reparte proporcional', () => {
    const cs = [
      { id: 'a', peso: 1 },
      { id: 'b', peso: 3 },
    ];
    expect(elegirPorPeso(cs, 0)!.id).toBe('a');
    expect(elegirPorPeso(cs, 0.24)!.id).toBe('a');
    expect(elegirPorPeso(cs, 0.26)!.id).toBe('b');
    expect(elegirPorPeso(cs, 0.99)!.id).toBe('b');
    expect(elegirPorPeso([], 0.5)).toBeNull();
  });

  it('lo que bajó se vuelve a validar: un link que no es https no llega al DOM', () => {
    const malo = JSON.parse(JSON.stringify(json));
    malo.banners[0].enlaces['home-listado'] = 'javascript:alert(1)';
    expect(bannersDeLaVidriera(malo)).toEqual([]);
    expect(bannersDeLaVidriera(null)).toEqual([]);
    expect(bannersDeLaVidriera({ banners: 'x' })).toEqual([]);
  });
});

describe('el rebuild', () => {
  it('pausar, editar un banner o activar rebuildean; lo comercial no', () => {
    const a = campana();
    expect(campanaAmeritaRebuild(a, { ...a, estado: 'pausada' })).toBe(true);
    expect(campanaAmeritaRebuild(a, { ...a, creatividades: [banner({ peso: 9 })] })).toBe(true);
    expect(campanaAmeritaRebuild(a, { ...a, notas: 'otra', valor: { ...a.valor, cumplida: true } })).toBe(false);
    expect(campanaAmeritaRebuild({ ...a, estado: 'propuesta' }, { ...a, estado: 'reservada' })).toBe(false);
    expect(campanaAmeritaRebuild(null, a)).toBe(true);
    expect(campanaAmeritaRebuild(a, null)).toBe(true);
  });

  it('el trigger está exportado y escucha /campanas', () => {
    const index = readFileSync(raiz('functions/index.js'), 'utf8');
    expect(index).toContain("export { rebuildPorPublicidad } from './publicidad-trigger.js';");
    expect(readFileSync(raiz('functions/publicidad-trigger.js'), 'utf8')).toContain("document: 'campanas/{id}'");
  });
});

describe('el marcado del banner', () => {
  const ranura = sinComentarios(readFileSync(raiz('src/lib/publicidad/ranura.ts'), 'utf8'));

  it('el link lleva sponsored y noopener, la imagen es lazy, y no se usa innerHTML', () => {
    expect(ranura).toContain("rel: 'sponsored noopener'");
    expect(ranura).toContain("loading: 'lazy'");
    expect(ranura).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML/);
  });

  it('el JSON se sirve sin caché', () => {
    const firebase = JSON.parse(readFileSync(raiz('firebase.json'), 'utf8'));
    const regla = firebase.hosting.headers.find((h: { source?: string }) => h.source === '/vidriera.json');
    expect(regla?.headers).toContainEqual({ key: 'Cache-Control', value: 'no-cache' });
  });
});

/**
 * B-2244, D-1292 — un banner programado a más de 30 días no está en el JSON, y
 * el sitio no se rehace solo. La frescura (cada 30 minutos) pregunta esto con el
 * reloj de la corrida; acá el reloj es falso.
 */
describe('la vidriera se rehace cuando un banner entra a la ventana o vence — D-1292', () => {
  const DIA = 86_400_000;
  // Arranca el 1 de marzo: entra a la ventana de 30 días el 30 de enero.
  const lejos = banner({ desde: inicioDelDia('2027-03-01')!, hasta: finDelDia('2027-03-31')! });
  const entra = inicioDelDia('2027-03-01')!.getTime() - 30 * DIA;
  const vence = finDelDia('2027-03-31')!.getTime();
  const campanas = [campana({ creatividades: [lejos] })];
  const despachado = (ms: number) => ({ pendiente: false, agotado: false, disparado: new Date(ms) });

  it('la copia de functions/ dice los mismos días que el build', () => {
    expect(DIAS_DE_LA_FUNCTION).toBe(DIAS_PROGRAMADOS);
  });

  it('el build de antes no lo trae, y el de después del cruce sí', () => {
    expect(construirVidriera(campanas, new Date(entra - 1)).banners).toEqual([]);
    expect(construirVidriera(campanas, new Date(entra + 1)).banners).toHaveLength(1);
  });

  it('pide el rebuild una vez cruzada la entrada, si el último despacho fue antes', () => {
    const rebuild = despachado(entra - 10 * DIA);
    expect(vidrieraPideRebuild({ campanas, rebuild, ahora: entra - 1 })).toBe(false);
    expect(vidrieraPideRebuild({ campanas, rebuild, ahora: entra + 1 })).toBe(true);
  });

  it('y deja de pedirlo cuando sale el despacho siguiente: un build por cruce', () => {
    expect(vidrieraPideRebuild({ campanas, rebuild: despachado(entra + 5 * 60_000), ahora: entra + 3_600_000 })).toBe(false);
  });

  it('el vencimiento también pide, para que el hub deje de reservar el lugar', () => {
    const rebuild = despachado(vence - DIA);
    expect(vidrieraPideRebuild({ campanas, rebuild, ahora: vence + 1 })).toBe(true);
  });

  it('no marca con un build pendiente ni con el rebuild agotado', () => {
    const ahora = entra + 1;
    const viejo = entra - DIA;
    expect(vidrieraPideRebuild({ campanas, rebuild: { ...despachado(viejo), pendiente: true }, ahora })).toBe(false);
    expect(vidrieraPideRebuild({ campanas, rebuild: { ...despachado(viejo), agotado: true }, ahora })).toBe(false);
  });

  it('lo que no está al aire no pide nada: campaña sin activar o banner pausado', () => {
    const rebuild = despachado(entra - DIA);
    const ahora = entra + 1;
    expect(vidrieraPideRebuild({ campanas: [campana({ estado: 'reservada', creatividades: [lejos] })], rebuild, ahora })).toBe(false);
    expect(
      vidrieraPideRebuild({ campanas: [campana({ creatividades: [{ ...lejos, pausada: true }] })], rebuild, ahora }),
    ).toBe(false);
  });

  it('lee las fechas como Timestamp de Firestore, que es como llegan a la Function', () => {
    const ts = (d: Date) => ({ toMillis: () => d.getTime() });
    const comoFirestore = [campana({ creatividades: [{ ...lejos, desde: ts(lejos.desde as Date), hasta: ts(lejos.hasta as Date) } as never] })];
    expect(vidrieraPideRebuild({ campanas: comoFirestore, rebuild: despachado(entra - DIA), ahora: entra + 1 })).toBe(true);
  });

  it('la frescura la consulta y marca con su propio nombre, no con marcarRebuild', () => {
    const src = sinComentarios(readFileSync(raiz('functions/frescura-trigger.js'), 'utf8'));
    expect(src).toMatch(/vidrieraPideRebuild\(/);
    expect(src).toMatch(/await vigilarVidriera\(db, ahora\)/);
    expect(src).toMatch(/remarcarPorVidriera\(db\)/);
  });
});
