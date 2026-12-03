/**
 * **`/vidriera.json`: lo único de la publicidad que sale al sitio** — B-2231,
 * D-1279. Es la salida 36 de `docs/07-seguridad.md`.
 *
 * Un módulo puro, como `toPublic.ts`: lo usan el build (para escribir el JSON y
 * para decidir si un hub reserva el lugar) y el navegador (para volver a validar
 * lo que bajó). **Es una whitelist**: cada campo de `BannerPublico` está escrito
 * a mano, sin spread, y lo que no está acá no sale. Quedan afuera, a propósito:
 *
 * | Lo que no sale | Por qué |
 * |---|---|
 * | el anunciante (`anuncianteId`, su nombre, su contacto) | es un tercero; el banner ya dice lo que quiere decir |
 * | `valor`, `modalidad`, `notas`, `nombre` de la campaña | lo comercial es del panel |
 * | `storagePath` de las piezas | el path del bucket no le sirve a nadie de afuera (§5.1, como las imágenes) |
 * | `createdBy`/`updatedBy` | uids |
 *
 * **El nombre es neutro a propósito**: un bloqueador de anuncios tira por nombre
 * (`ads.json`, `/banner/`, `publicidad`), y con eso caería también la pieza
 * propia de la home. No es para esconderle nada a nadie: el link lleva
 * `rel="sponsored"`.
 *
 * **Qué banners entran:** los de una campaña `activa`, sin pausar, que no
 * vencieron y que empiezan dentro de los próximos `DIAS_PROGRAMADOS` días. Los
 * programados viajan para que **el navegador** los prenda a la medianoche sin
 * esperar un rebuild, igual que apaga los vencidos (`rotacion.ts`).
 */
import { urlSegura } from '@/lib/enlaceSeguro';
import { aDate, conUtm } from '@/lib/publicidad/modelo';
import {
  PATRON_ID_DE_BANNER,
  esHttps,
  esImagenDelBucket,
  type BannerPublico,
  type PiezaPublica,
} from '@/lib/publicidad/rotacion';
import { esIdDeSlot, slotPorId, type IdDeSlot } from '@/lib/publicidad/slots';
import type { Campana, PiezaDeBanner } from '@/types/publicidad';

export type { BannerPublico, PiezaPublica };

/** Cuántos días para adelante viaja un banner programado. */
export const DIAS_PROGRAMADOS = 30;

export interface Vidriera {
  generadoEn: string;
  banners: BannerPublico[];
}

/** Los campos de `/campanas` que el build pide (`.select`): ni el valor ni el anunciante. */
export const CAMPOS_DE_LA_VIDRIERA = ['slug', 'estado', 'creatividades'] as const;

const piezaPublica = (p: PiezaDeBanner | null | undefined): PiezaPublica | null =>
  p &&
  esImagenDelBucket(p.url) &&
  Number.isInteger(p.ancho) &&
  Number.isInteger(p.alto) &&
  p.ancho > 0 &&
  p.alto > 0
    ? { src: p.url, ancho: p.ancho, alto: p.alto }
    : null;

const slugs = (xs: unknown): string[] =>
  Array.isArray(xs)
    ? xs.filter((x): x is string => typeof x === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(x))
    : [];

/**
 * Los banners de una campaña que pueden salir, proyectados. Un banner con algo
 * que no cierra (sin alt, link que no es `https:`, pieza sin medida) **se
 * descarta** en vez de tirar: un documento raro no apaga el build.
 */
export const bannersDeCampana = (
  c: Pick<Campana, 'slug' | 'estado' | 'creatividades'>,
  ahora: Date,
): BannerPublico[] => {
  if (c.estado !== 'activa') return [];
  const tope = ahora.getTime() + DIAS_PROGRAMADOS * 86_400_000;
  const salen: BannerPublico[] = [];
  for (const k of c.creatividades ?? []) {
    if (!k || k.pausada) continue;
    if (typeof k.id !== 'string' || !PATRON_ID_DE_BANNER.test(k.id)) continue;
    const desde = aDate(k.desde);
    const hasta = aDate(k.hasta);
    if (!desde || !hasta || hasta.getTime() < ahora.getTime() || desde.getTime() > tope) continue;
    const slots = (k.slots ?? []).filter((s) => esIdDeSlot(s) && slotPorId(s)?.activo);
    if (slots.length === 0) continue;
    const ancha = piezaPublica(k.ancha);
    const compacta = piezaPublica(k.compacta);
    const alt = typeof k.alt === 'string' ? k.alt.trim().slice(0, 200) : '';
    if (!ancha || !compacta || !alt) continue;
    const enlaces: Partial<Record<IdDeSlot, string>> = {};
    for (const s of slots) {
      const href = k.utm ? conUtm(k.link, c.slug, s) : urlSegura(k.link);
      if (href && esHttps(href)) enlaces[s] = href;
    }
    if (Object.keys(enlaces).length !== slots.length) continue;
    salen.push({
      id: k.id,
      slots,
      segmento: { barrio: slugs(k.segmento?.barrio), ciudad: slugs(k.segmento?.ciudad) },
      desde: desde.toISOString(),
      hasta: hasta.toISOString(),
      peso: Math.min(10, Math.max(1, Math.round(Number(k.peso) || 1))),
      enlaces,
      alt,
      ancha,
      compacta,
    });
  }
  return salen;
};

export const construirVidriera = (
  campanas: readonly Pick<Campana, 'slug' | 'estado' | 'creatividades'>[],
  ahora: Date,
): Vidriera => ({
  generadoEn: ahora.toISOString(),
  banners: campanas.flatMap((c) => bannersDeCampana(c, ahora)),
});
