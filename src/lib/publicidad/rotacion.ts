/**
 * **Qué banner se ve, decidido en el navegador** — B-2231, D-1279.
 *
 * El sitio es estático, y un banner tiene fecha de vencimiento: si lo decidiera
 * el build, uno vencido quedaría en el aire hasta el próximo rebuild. Así que el
 * build publica lo vigente **y lo programado** (`vidrieraPublica.ts`) y esto
 * elige, con el reloj de quien mira:
 *
 *  1. **por fecha**: `desde ≤ ahora ≤ hasta`, comparando **instantes**. Los dos
 *     vienen del día argentino entero (`inicioDelDia`/`finDelDia`), así que la
 *     zona del navegador no interviene (trampa 1): un teléfono en Madrid ve
 *     vencer el banner a la medianoche de Buenos Aires, igual que todos;
 *  2. **por lugar y recorte**: el slot de la ranura, y el barrio o la ciudad de la
 *     página si el banner está recortado;
 *  3. **por peso**: entre los que quedan, uno al azar, con probabilidad
 *     proporcional a su peso;
 *  4. **sin repetir** en la página: los que ya salieron en otra ranura se
 *     excluyen.
 *
 * Es puro y chico a propósito: lo baja toda persona que entra a la home, así que
 * no importa nada pesado (ni `modelo.ts`, que arrastra el panel).
 */
import { esIdDeSlot, type IdDeSlot } from '@/lib/publicidad/slots';

/** El formato de un id de banner: `ban_<uuid>`. Lo comparten el panel, el build y la Function. */
export const PATRON_ID_DE_BANNER = /^ban_[A-Za-z0-9-]{8,64}$/;

export interface PiezaPublica {
  src: string;
  ancho: number;
  alto: number;
}

export interface BannerPublico {
  /** `ban_<uuid>`: la clave de sus métricas. */
  id: string;
  slots: IdDeSlot[];
  segmento: { barrio: string[]; ciudad: string[] };
  /** ISO en UTC: el navegador compara instantes, no días (trampa 1). */
  desde: string;
  hasta: string;
  peso: number;
  /** El link ya armado para cada lugar (la UTM cambia de `utm_content`). */
  enlaces: Partial<Record<IdDeSlot, string>>;
  alt: string;
  ancha: PiezaPublica;
  compacta: PiezaPublica;
}

export const esHttps = (s: unknown): s is string =>
  typeof s === 'string' && /^https:\/\/[^\s"'<>]+$/.test(s);

/**
 * **Las piezas solo pueden venir del bucket del proyecto.** Una imagen de otro
 * host haría de píxel: ese servidor recibiría la IP y el navegador de quien mira
 * la página (lo pidió el `auditor-privacidad`). El panel sube siempre ahí
 * (`subir-imagen.ts`); esto frena una URL cargada a mano por otra vía.
 *
 * **Y del bucket de este proyecto, no de cualquiera de Google** (B-2244): los dos
 * hosts sirven los buckets de todo el mundo, así que mirar solo el host dejaba
 * pasar `/v0/b/<bucket-ajeno>/…`, que es un píxel igual de bueno. Se exige el
 * nombre del bucket en el lugar del path donde cada host lo pone.
 */
const BUCKET: string =
  import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'agenda-literaria.firebasestorage.app';

const PREFIJO_DEL_BUCKET: Record<string, string> = {
  'firebasestorage.googleapis.com': `/v0/b/${BUCKET}/`,
  'storage.googleapis.com': `/${BUCKET}/`,
};

export const esImagenDelBucket = (s: unknown): s is string => {
  if (!esHttps(s)) return false;
  try {
    const u = new URL(s);
    const prefijo = PREFIJO_DEL_BUCKET[u.hostname];
    return !!prefijo && u.pathname.startsWith(prefijo);
  } catch {
    return false;
  }
};

/**
 * Lo que bajó el navegador, validado de vuelta. El JSON lo escribe el build,
 * pero lo que se pinta **no confía** en el archivo: una entrada con un link que
 * no es `https:` o un id raro se descarta antes de llegar al DOM.
 */
export const bannersDeLaVidriera = (json: unknown): BannerPublico[] => {
  const crudos = (json as { banners?: unknown } | null)?.banners;
  if (!Array.isArray(crudos)) return [];
  return crudos.filter((b): b is BannerPublico => {
    if (!b || typeof b !== 'object') return false;
    const x = b as Partial<BannerPublico>;
    return (
      typeof x.id === 'string' &&
      PATRON_ID_DE_BANNER.test(x.id) &&
      Array.isArray(x.slots) &&
      x.slots.length > 0 &&
      x.slots.every(esIdDeSlot) &&
      typeof x.desde === 'string' &&
      typeof x.hasta === 'string' &&
      !Number.isNaN(Date.parse(x.desde)) &&
      !Number.isNaN(Date.parse(x.hasta)) &&
      typeof x.peso === 'number' &&
      x.peso > 0 &&
      typeof x.alt === 'string' &&
      x.alt.length > 0 &&
      !!x.enlaces &&
      x.slots.every((s) => esHttps(x.enlaces![s])) &&
      !!x.ancha &&
      esImagenDelBucket(x.ancha.src) &&
      !!x.compacta &&
      esImagenDelBucket(x.compacta.src) &&
      !!x.segmento &&
      Array.isArray(x.segmento.barrio) &&
      Array.isArray(x.segmento.ciudad)
    );
  });
};

/** El recorte de la página: el barrio de `/barrio/palermo`, la ciudad de `/ciudad/rosario`. */
export type RecorteDePagina = { eje: 'barrio' | 'ciudad'; slug: string } | null;

/** ¿Este banner puede salir en esta ranura, ahora? */
export const sirveAhora = (
  b: BannerPublico,
  slot: IdDeSlot,
  recorte: RecorteDePagina,
  ahora: Date,
): boolean => {
  const t = ahora.getTime();
  if (Date.parse(b.desde) > t || Date.parse(b.hasta) < t) return false;
  if (!b.slots.includes(slot)) return false;
  if (recorte) {
    const lista = b.segmento[recorte.eje];
    if (lista.length > 0 && !lista.includes(recorte.slug)) return false;
  }
  return true;
};

/**
 * Uno, con probabilidad proporcional al peso. `azar` es un número en [0, 1):
 * entra por parámetro para que el test pueda fijarlo.
 */
export const elegirPorPeso = <T extends { peso: number }>(
  candidatos: readonly T[],
  azar: number,
): T | null => {
  const total = candidatos.reduce((s, c) => s + c.peso, 0);
  if (total <= 0) return null;
  let r = azar * total;
  for (const c of candidatos) {
    r -= c.peso;
    if (r < 0) return c;
  }
  return candidatos[candidatos.length - 1] ?? null;
};

export const elegirBanner = (
  banners: readonly BannerPublico[],
  {
    slot,
    recorte,
    ahora,
    yaSalieron,
    azar,
  }: {
    slot: IdDeSlot;
    recorte: RecorteDePagina;
    ahora: Date;
    /** Los ids que ya se pintaron en esta página. */
    yaSalieron: ReadonlySet<string>;
    azar: number;
  },
): BannerPublico | null =>
  elegirPorPeso(
    banners.filter((b) => !yaSalieron.has(b.id) && sirveAhora(b, slot, recorte, ahora)),
    azar,
  );
