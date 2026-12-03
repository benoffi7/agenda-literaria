/**
 * **La ranura de un banner, en el navegador** — B-2231, D-1279.
 *
 * Vanilla y chico, sin React: lo montan los hubs de barrio y ciudad —que no
 * tienen islas y no van a bajar React por un banner— y la home, desde una isla
 * que ya existe (`RanuraDeVidriera`), que le presta el elemento y no se mete
 * con lo de adentro.
 *
 * Una ranura es un elemento con `data-vidriera="<slot>"` y, si la página tiene
 * recorte, `data-eje="barrio|ciudad"` y `data-segmento="<slug>"`. Esto:
 *
 *  1. **reserva el alto** con la forma de las piezas (4:3 en el teléfono, 4:1
 *     arriba del corte), si la página no lo trajo reservado: CLS cero;
 *  2. baja `/vidriera.json` **una vez por página** y elige con `rotacion.ts`;
 *  3. pinta el banner —`<picture>` con las dos piezas, `loading="lazy"`, el link
 *     con `rel="sponsored noopener"`— o, sin banner, la pieza propia «¿Tu
 *     espacio acá?» (home) o nada (los hubs: la ranura se esconde);
 *  4. desde la tajada 3, avisa al contador (`medicion.ts`) cuando el banner se
 *     vio —la mitad, un segundo— y cuando se tocó, una vez por página. El link
 *     sigue siendo directo: el aviso va por un `fetch` con `keepalive` y no lo demora.
 *
 * **Todo con `createElement` y `textContent`, nunca `innerHTML`**: el alt y los
 * links vienen de un JSON que, aunque lo escriba el build, lo cargó una persona
 * en un formulario.
 */
import { claseMarcoDeBanner, foco } from '@/components/sitio/estilos';
import { CORTE_DE_BANNER } from '@/lib/bannerDeCiudad';
import { mandarSenal, observarVista } from '@/lib/publicidad/medicion';
import { PIEZA_PROPIA } from '@/lib/publicidad/piezaPropia';
import {
  bannersDeLaVidriera,
  elegirBanner,
  type BannerPublico,
  type RecorteDePagina,
} from '@/lib/publicidad/rotacion';
import { esIdDeSlot, slotPorId, type IdDeSlot } from '@/lib/publicidad/slots';

/** Nombre neutro: un bloqueador tira por nombre (ver `vidrieraPublica.ts`). */
export const RUTA_DE_LA_VIDRIERA = '/vidriera.json';

/** La forma reservada: la de la compacta en el teléfono, la de la ancha arriba del corte. */
export const CLASE_RESERVA = 'block w-full aspect-[4/3] sm:aspect-[4/1]';

/**
 * **La pieza propia es baja también en el teléfono** — B-2243. Con la forma de
 * la reserva (4:3) el «¿Tu espacio acá?» ocupaba ~280 px de una pantalla de
 * celular para una invitación de dos renglones. Va 4:1 en todos los anchos, con
 * un alto mínimo para que el texto entre en 360 px.
 */
export const CLASE_PIEZA_PROPIA = 'block w-full min-h-24 aspect-[4/1] py-3';

let vidriera: Promise<BannerPublico[]> | null = null;

/** Una sola bajada por página, la compartan cuantas ranuras haya. */
export const cargarVidriera = (): Promise<BannerPublico[]> => {
  vidriera ??= fetch(RUTA_DE_LA_VIDRIERA, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then(bannersDeLaVidriera)
    .catch(() => []);
  return vidriera;
};

/** Para los tests: olvidar la bajada y lo que ya salió. */
export const olvidarVidriera = (): void => {
  vidriera = null;
  yaSalieron.clear();
};

/** Lo que ya se pintó en esta página: un banner no sale dos veces. */
const yaSalieron = new Set<string>();

const elemento = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  atributos: Record<string, string> = {},
  hijos: Node[] = [],
): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
  for (const h of hijos) el.appendChild(h);
  return el;
};

const recorteDe = (el: HTMLElement): RecorteDePagina => {
  const eje = el.dataset.eje;
  const slug = el.dataset.segmento;
  return (eje === 'barrio' || eje === 'ciudad') && slug ? { eje, slug } : null;
};

/**
 * El marco de un espacio publicitario, con nombre para el lector de pantalla —
 * B-2242. Un `complementary` con `aria-label` y **sin rótulo visible**: el dueño
 * decidió que el banner no diga «Publicidad» en pantalla (B-2231), y el lector
 * igual tiene que poder saber qué es esa región y saltarla.
 */
const marcoConNombre = (hijo: Node): HTMLElement =>
  elemento(
    'div',
    { class: claseMarcoDeBanner, role: 'complementary', 'aria-label': 'Espacio publicitario' },
    [hijo],
  );

/** B-2242 — el enlace abre otra pestaña, y eso se avisa (WCAG 3.2.5). */
const avisoDePestaniaNueva = (): HTMLElement => {
  const aviso = elemento('span', { class: 'sr-only' });
  aviso.textContent = ' (se abre en una pestaña nueva)';
  return aviso;
};

/** El banner, armado nodo por nodo. */
export const nodoDeBanner = (b: BannerPublico, slot: IdDeSlot): HTMLElement => {
  const img = elemento('img', {
    src: b.compacta.src,
    alt: b.alt,
    width: String(b.compacta.ancho),
    height: String(b.compacta.alto),
    loading: 'lazy',
    decoding: 'async',
    class: 'block h-auto w-full',
  });
  const picture = elemento('picture', {}, [
    elemento('source', {
      media: CORTE_DE_BANNER,
      srcset: b.ancha.src,
      width: String(b.ancha.ancho),
      height: String(b.ancha.alto),
    }),
    img,
  ]);
  const a = elemento(
    'a',
    {
      href: b.enlaces[slot]!,
      target: '_blank',
      rel: 'sponsored noopener',
      class: `block ${foco}`,
      'data-banner': b.id,
    },
    [picture, avisoDePestaniaNueva()],
  );
  return marcoConNombre(a);
};

/** La pieza propia: el lugar vacío de la home invita a ocuparlo. */
export const nodoPropio = (): HTMLElement => {
  const titulo = elemento('span', { class: 'headline-sm text-tinta' });
  titulo.textContent = PIEZA_PROPIA.titulo;
  const texto = elemento('span', { class: 'body-md text-super' });
  texto.textContent = PIEZA_PROPIA.texto;
  const a = elemento(
    'a',
    {
      href: PIEZA_PROPIA.href,
      class:
        `${CLASE_PIEZA_PROPIA} flex flex-col items-center justify-center gap-1 sm:gap-2 ` +
        `border border-dashed border-borde px-4 text-center ${foco}`,
    },
    [titulo, texto],
  );
  return marcoConNombre(a);
};

/** El lugar reservado, antes de saber qué va. */
export const nodoReserva = (): HTMLElement =>
  elemento('div', { class: claseMarcoDeBanner, 'aria-hidden': 'true' }, [
    elemento('div', { class: CLASE_RESERVA }),
  ]);

/**
 * Monta una ranura. Devuelve con qué desmontarla (la isla de la home la desmonta
 * al refiltrar). Lo que hace es asíncrono —espera el JSON—, pero el lugar se
 * reserva en el acto.
 */
export const montarRanura = (
  el: HTMLElement,
  { ahora = () => new Date(), azar = Math.random } = {},
): (() => void) => {
  let vivo = true;
  let dejarDeMirar = () => {};
  const slot = el.dataset.vidriera;
  if (!esIdDeSlot(slot)) return () => {};
  if (!el.firstChild) el.appendChild(nodoReserva());

  void cargarVidriera().then((banners) => {
    if (!vivo) return;
    const elegido = elegirBanner(banners, {
      slot,
      recorte: recorteDe(el),
      ahora: ahora(),
      yaSalieron,
      azar: azar(),
    });
    if (elegido) {
      yaSalieron.add(elegido.id);
      const nodo = nodoDeBanner(elegido, slot);
      el.replaceChildren(nodo);
      el.dataset.mostrando = elegido.id;
      const enlace = nodo.querySelector('a');
      if (enlace) {
        dejarDeMirar = observarVista(enlace, () => mandarSenal('v', elegido.id, slot));
        enlace.addEventListener('click', () => mandarSenal('c', elegido.id, slot));
        // El botón del medio abre la pestaña con `auxclick` (el criterio de B-1501).
        enlace.addEventListener('auxclick', (e) => {
          if (e.button === 1) mandarSenal('c', elegido.id, slot);
        });
      }
    } else if (slotPorId(slot)?.vacio === 'propio') {
      el.replaceChildren(nodoPropio());
    } else {
      el.replaceChildren();
      el.hidden = true;
    }
  });

  return () => {
    vivo = false;
    dejarDeMirar();
    const id = el.dataset.mostrando;
    if (id) yaSalieron.delete(id);
  };
};

/** Las ranuras que trajo el HTML (los hubs). */
export const montarVidrieras = (raiz: ParentNode = document): void => {
  raiz.querySelectorAll<HTMLElement>('[data-vidriera]').forEach((el) => montarRanura(el));
};
