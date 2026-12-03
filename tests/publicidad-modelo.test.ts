/**
 * **El catálogo de lugares y las reglas de una campaña** — B-2231, D-1279.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  IDS_DE_SLOT,
  RUTAS_SIN_PUBLICIDAD,
  SLOTS,
  rutaProhibida,
} from '@/lib/publicidad/slots';
import {
  PATRON_ID_DE_BANNER,
  campanaAForm,
  campanaVacia,
  conUtm,
  creatividadVacia,
  diaArgentino,
  erroresDeCampana,
  estadoDeBanner,
  finDelDia,
  formACampana,
  inicioDelDia,
  montoDeTexto,
  motivoDeProporcion,
  nuevaCreatividadId,
  sinErrores,
  slugDeCampana,
  slotsOfrecibles,
} from '@/lib/publicidad/modelo';
import { MEDIDA_ANCHA, MEDIDA_COMPACTA } from '@/lib/bannerDeCiudad';
import type { CampanaForm, CreatividadForm } from '@/types/publicidad';

describe('el catálogo de lugares', () => {
  it('cada id del catálogo está declarado una sola vez', () => {
    expect(SLOTS.map((s) => s.id).sort()).toEqual([...IDS_DE_SLOT].sort());
  });

  it('ningún lugar cae en la Guía, el detalle, los formularios, /apoyar ni el panel', () => {
    for (const s of SLOTS) {
      for (const r of s.rutas) {
        expect(rutaProhibida(r), `${s.id} → ${r}`).toBe(false);
      }
    }
  });

  it('el chequeo de rutas prohibidas no es decorativo (control positivo)', () => {
    for (const r of [
      '/guia/librerias',
      '/guia/librerias/*',
      '/guia/emprendimientos/sumar',
      '/actividad/*',
      '/sumar',
      '/proponer',
      '/apoyar',
      '/admin',
    ]) {
      expect(rutaProhibida(r), r).toBe(true);
    }
    // La portada de la Guía sí puede llevar uno; los directorios no.
    expect(rutaProhibida('/guia')).toBe(false);
    expect(RUTAS_SIN_PUBLICIDAD).toContain('/guia/');
  });

  it('todos los lugares están prendidos (pedido del dueño, 2026-12-03)', () => {
    expect(SLOTS.filter((s) => !s.activo).map((s) => s.id)).toEqual([]);
  });

  it('/leer-cerca no se ofrece a un anunciante con ficha en Espacios', () => {
    const leerCerca = SLOTS.find((s) => s.id === 'leer-cerca')!;
    expect(leerCerca.soloSinFichaEnLaGuia).toBe(true);
    const conFicha = slotsOfrecibles({ fichaGuia: { coleccion: 'librerias', id: 'x' } });
    expect(conFicha.some((s) => s.id === 'leer-cerca')).toBe(false);
  });
});

describe('dónde se monta una ranura', () => {
  const raiz = fileURLToPath(new URL('../src/', import.meta.url));
  const archivos = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? archivos(join(dir, e.name)) : [join(dir, e.name)],
    );
  const QUE_MONTA = /data-vidriera|<Vidriera[\s/]|<RanuraDeVidriera[\s/]|montarVidrieras\(|montarRanura\(/;
  /*
   * Los únicos archivos que pueden poner un banner en una página. Uno nuevo en
   * la lista es un lugar nuevo: tiene que entrar al catálogo, y el catálogo no
   * deja rutas prohibidas. **Ninguno es de la Guía, del detalle, de un formulario
   * ni del panel**, y eso es lo que este caso fija sobre el fuente.
   */
  const PERMITIDOS = [
    'components/publico/Buscador.tsx',
    'components/publico/RanuraDeVidriera.tsx',
    'components/sitio/CuerpoDeHub.astro',
    'components/sitio/Vidriera.astro',
    'lib/publicidad/ranura.ts',
    // 2026-12-03 — el dueño prendió todos los lugares: efemérides, la portada de
    // Espacios (nunca sus directorios) y el mapa.
    'pages/efemerides/[slug].astro',
    'pages/efemerides/index.astro',
    'pages/guia/index.astro',
    'pages/leer-cerca.astro',
  ];

  it('solo la home y los hubs montan una ranura', () => {
    const montan = archivos(raiz)
      .filter((f) => /\.(tsx?|astro)$/.test(f))
      .filter((f) => QUE_MONTA.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(raiz.length).replaceAll('\\', '/'))
      .sort();
    expect(montan).toEqual([...PERMITIDOS].sort());
  });

  it('el hub monta la ranura para cada clase de hub', () => {
    const cuerpo = readFileSync(join(raiz, 'components/sitio/CuerpoDeHub.astro'), 'utf8');
    for (const clase of ['barrio', 'ciudad', 'tipo', 'gratis', 'online']) {
      expect(cuerpo).toContain(`hub.clase === '${clase}'`);
    }
    expect(cuerpo).toMatch(/:\s*null;/);
  });
});

describe('el slug de la campaña', () => {
  it('es neutro: no sale del nombre, que es interno', () => {
    const a = slugDeCampana();
    expect(a).toMatch(/^camp-[a-z0-9]{8}$/);
    expect(slugDeCampana()).not.toBe(a);
    expect(slugDeCampana.length).toBe(0);
  });
});

describe('ids, días e instantes', () => {
  it('el id de un banner es ban_<uuid> y no se repite', () => {
    const a = nuevaCreatividadId();
    const b = nuevaCreatividadId();
    expect(a).toMatch(PATRON_ID_DE_BANNER);
    expect(a).not.toBe(b);
  });

  it('desde y hasta son el día argentino entero, no el día UTC (trampa 1)', () => {
    expect(inicioDelDia('2026-12-01')!.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(finDelDia('2026-12-31')!.toISOString()).toBe('2027-01-01T02:59:59.999Z');
    expect(diaArgentino(finDelDia('2026-12-31')!)).toBe('2026-12-31');
    expect(diaArgentino(inicioDelDia('2026-12-01')!)).toBe('2026-12-01');
    expect(inicioDelDia('mañana')).toBeNull();
  });

  it('el ida y vuelta form → documento → form conserva los días', () => {
    const f: CampanaForm = {
      ...campanaVacia(),
      nombre: 'x',
      creatividades: [{ ...creatividadVacia('2026-12-01'), hasta: '2026-12-15' }],
    };
    const doc = { ...formACampana(f), slug: 'x', createdAt: new Date(), updatedAt: new Date(), createdBy: 'u', updatedBy: 'u' };
    const vuelta = campanaAForm(doc);
    expect(vuelta.creatividades[0]!.desde).toBe('2026-12-01');
    expect(vuelta.creatividades[0]!.hasta).toBe('2026-12-15');
    expect(vuelta.creatividades[0]!.id).toBe(f.creatividades[0]!.id);
  });

  it('los montos se leen como se tipean en Argentina', () => {
    expect(montoDeTexto('12.500')).toBe(12500);
    expect(montoDeTexto('$ 1.000,50')).toBe(1000.5);
    expect(montoDeTexto('')).toBeNull();
    expect(montoDeTexto('mucho')).toBeNull();
  });
});

describe('las piezas', () => {
  it('acepta las medidas pedidas y frena otra forma', () => {
    expect(motivoDeProporcion(MEDIDA_ANCHA, 'ancha')).toBeNull();
    expect(motivoDeProporcion({ ancho: 1600, alto: 400 }, 'ancha')).toBeNull();
    expect(motivoDeProporcion(MEDIDA_COMPACTA, 'compacta')).toBeNull();
    expect(motivoDeProporcion({ ancho: 1920, alto: 1080 }, 'ancha')).toMatch(/2400×600/);
    expect(motivoDeProporcion(MEDIDA_ANCHA, 'compacta')).toMatch(/1200×900/);
    expect(motivoDeProporcion({}, 'ancha')).toMatch(/medida/);
  });
});

describe('el estado que muestra la lista', () => {
  const c = { desde: inicioDelDia('2026-12-01')!, hasta: finDelDia('2026-12-31')!, pausada: false };
  const en = (iso: string) => new Date(iso);

  it('programado, en el aire, vence pronto y vencido', () => {
    expect(estadoDeBanner(c, 'activa', en('2026-11-30T12:00:00-03:00'))).toBe('programada');
    expect(estadoDeBanner(c, 'activa', en('2026-12-10T12:00:00-03:00'))).toBe('vigente');
    expect(estadoDeBanner(c, 'activa', en('2026-12-26T12:00:00-03:00'))).toBe('vence-pronto');
    expect(estadoDeBanner(c, 'activa', en('2026-12-31T23:59:00-03:00'))).toBe('vence-pronto');
    expect(estadoDeBanner(c, 'activa', en('2027-01-01T00:00:01-03:00'))).toBe('vencida');
  });

  it('pausado y campaña sin activar no salen', () => {
    const ahora = en('2026-12-10T12:00:00-03:00');
    expect(estadoDeBanner({ ...c, pausada: true }, 'activa', ahora)).toBe('pausada');
    expect(estadoDeBanner(c, 'pausada', ahora)).toBe('pausada');
    expect(estadoDeBanner(c, 'reservada', ahora)).toBe('fuera-de-aire');
  });
});

describe('el link', () => {
  it('suma la UTM del sitio', () => {
    const u = new URL(conUtm('https://libreria.example/promo', 'navidad-2026', 'hub-barrio')!);
    expect(u.searchParams.get('utm_source')).toBe('agendaleh');
    expect(u.searchParams.get('utm_medium')).toBe('banner');
    expect(u.searchParams.get('utm_campaign')).toBe('navidad-2026');
    expect(u.searchParams.get('utm_content')).toBe('hub-barrio');
  });

  it('no pisa la UTM que puso el anunciante, y no deja pasar lo que no es https', () => {
    expect(conUtm('https://x.example/?utm_source=ellos', 'c', 'home-listado')).toBe(
      'https://x.example/?utm_source=ellos',
    );
    expect(conUtm('javascript:alert(1)', 'c', 'home-listado')).toBeNull();
    expect(conUtm('http://x.example', 'c', 'home-listado')).toBeNull();
  });
});

describe('la validación de una campaña', () => {
  const banner = (over: Partial<CreatividadForm> = {}): CreatividadForm => ({
    ...creatividadVacia('2026-12-01'),
    slots: ['home-listado'],
    ancha: { url: 'u', storagePath: 's', ancho: 2400, alto: 600 },
    compacta: { url: 'u', storagePath: 's', ancho: 1200, alto: 900 },
    link: 'https://x.example',
    alt: 'Diez por ciento en diciembre',
    ...over,
  });
  const form = (over: Partial<CampanaForm> = {}): CampanaForm => ({
    ...campanaVacia(),
    nombre: 'Navidad',
    anuncianteId: 'a1',
    creatividades: [banner()],
    ...over,
  });

  it('una campaña completa pasa', () => {
    expect(sinErrores(erroresDeCampana(form(), null))).toBe(true);
  });

  it('pide alt, link https, las dos piezas y al menos un lugar', () => {
    const b = banner({ alt: '', link: 'http://x.example', ancha: null, slots: [] });
    const e = erroresDeCampana(form({ creatividades: [b] }), null).creatividades[b.id]!;
    expect(Object.keys(e).sort()).toEqual(['alt', 'ancha', 'link', 'slots']);
  });

  it('no deja un lugar que no existe', () => {
    const b = banner({ slots: ['inventado' as never] });
    expect(erroresDeCampana(form({ creatividades: [b] }), null).creatividades[b.id]!.slots).toMatch(
      /todavía no/,
    );
  });

  it('un canje dice qué se recibe a cambio, y activa pide un banner', () => {
    const e = erroresDeCampana(form({ modalidad: 'canje', estado: 'activa', creatividades: [] }), null);
    expect(e.campos.contraprestacion).toBeDefined();
    expect(e.campos.estado).toBeDefined();
  });

  it('hasta antes de desde no pasa', () => {
    const b = banner({ desde: '2026-12-10', hasta: '2026-12-01' });
    expect(erroresDeCampana(form({ creatividades: [b] }), null).creatividades[b.id]!.hasta).toBeDefined();
  });
});
