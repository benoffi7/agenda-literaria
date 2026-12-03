import { useEffect, useMemo, useRef, useState } from 'react';
import {
  claseBotonBloque,
  claseCampo,
  claseEnlace,
  claseEtiquetaDeCampo,
} from '@/components/sitio/estilos';
import {
  NOMBRE_DEL_TIPO,
  NOMBRE_DEL_TIPO_UNO,
  TIPOS_DE_PUNTO,
  consultaDeZona,
  filtrarPuntos,
  zonasDelMapa,
  type PuntoDelMapa,
  type TipoDePunto,
} from '@/lib/mapaPublico';

/**
 * **«Leer cerca»** — B-2232. El mapa con OpenStreetMap, los filtros por tipo y
 * por barrio, y debajo la lista de todo lo que hay, agrupada por zona.
 *
 * ── Leaflet entra solo en esta página, y solo en el navegador ─────────────
 * Se importa adentro del efecto (`import('leaflet')`): el build renderiza el
 * componente en el servidor —la lista sale en el HTML, que es lo que indexa
 * Google— y Leaflet toca `window` al cargarse. Así la librería del mapa queda
 * en un chunk que baja solo quien abre esta ruta, como pidió el dueño.
 *
 * ── Los marcadores son círculos y no el pin de Leaflet ────────────────────
 * El pin por defecto es una imagen que Leaflet busca en una ruta que el bundler
 * no conoce, y sale roto. Un `circleMarker` es vectorial, y el color dice el
 * tipo sin necesidad de leyenda aparte: la leyenda son los propios filtros.
 */
interface Props {
  puntos: PuntoDelMapa[];
}

/** B-2243 — hasta cuántos puntos el mapa va más bajo. */
export const POCOS_PUNTOS = 5;

/**
 * El color de cada tipo, en el mapa y en el filtro. Cada uno llega a 3:1 contra
 * el papel (WCAG 1.4.11): lo mide `tests/anillos-de-foco.test.ts` — B-2242.
 */
const COLOR_DEL_TIPO: Record<TipoDePunto, string> = {
  libreria: '#b4472f',
  feria: '#a3762a',
  biblioteca: '#2f5d8a',
  emprendimiento: '#8a5a2f',
  lugar: '#4f7a3a',
  actividad: '#6b3f8a',
};

/** Buenos Aires, para cuando no hay ningún punto que encuadrar. */
const CENTRO = { lat: -34.6083, lng: -58.4371 };

/**
 * La caja de una zona según OpenStreetMap (Nominatim), o `null`. Una consulta por
 * zona y por visita, recordada en memoria: la política de uso de Nominatim pide
 * no repetir. Lo que viaja es el nombre del barrio elegido, nada del visitante
 * que el pedido de los tiles no mande ya.
 */
const cajas = new Map<string, [[number, number], [number, number]] | null>();
const cajaDeZona = async (consulta: string) => {
  if (cajas.has(consulta)) return cajas.get(consulta)!;
  let caja: [[number, number], [number, number]] | null = null;
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&q=${encodeURIComponent(consulta)}`,
      { headers: { 'Accept-Language': 'es' } },
    );
    const [primero] = (await r.json()) as { boundingbox?: string[] }[];
    const b = primero?.boundingbox?.map(Number);
    if (b && b.length === 4 && b.every(Number.isFinite)) caja = [[b[0], b[2]], [b[1], b[3]]];
  } catch {
    caja = null;
  }
  cajas.set(consulta, caja);
  return caja;
};

/**
 * B-2242 — quien pidió menos movimiento al sistema no recibe el vuelo animado ni
 * el zoom con animación (WCAG 2.3.3). Se lee al usarlo, no al cargar el módulo:
 * en el build no hay `window`.
 */
const sinMovimiento = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

const escapar = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function MapaLeerCerca({ puntos }: Props) {
  const [tipos, setTipos] = useState<Set<TipoDePunto>>(() => new Set(TIPOS_DE_PUNTO));
  const [zona, setZona] = useState('');
  // `ahora` se fija al hidratar: en el servidor no hay «ahora» del visitante, y
  // un vencido entre builds se va recién en el navegador.
  const [ahora, setAhora] = useState<number | null>(null);
  useEffect(() => setAhora(Date.now()), []);

  const zonas = useMemo(() => zonasDelMapa(puntos), [puntos]);
  const visibles = useMemo(
    () => filtrarPuntos(puntos, { tipos, zona, ahora: ahora ?? 0 }),
    [puntos, tipos, zona, ahora],
  );
  const conPunto = visibles.filter((p) => p.geo);
  // B-2243 — el barrio elegido sin ningún punto: se avisa arriba del mapa.
  const zonaSinPuntos = Boolean(zona) && !conPunto.some((p) => p.zona === zona);
  const etiquetaDeZona = zonas.find((z) => z.slug === zona)?.label ?? 'Este barrio';

  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<import('leaflet').Map | null>(null);
  const capa = useRef<import('leaflet').LayerGroup | null>(null);
  const [falloDelMapa, setFalloDelMapa] = useState(false);
  // Se prende cuando Leaflet terminó de armar el mapa: es lo que dispara el
  // primer pintado de los marcadores.
  const [listo, setListo] = useState(false);

  // Crear el mapa una vez.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const L = (await import('leaflet')).default;
        await import('leaflet/dist/leaflet.css');
        if (!vivo || !contenedor.current || mapa.current) return;
        const quieto = sinMovimiento();
        const m = L.map(contenedor.current, {
          scrollWheelZoom: false,
          // B-2242 — los controles en español: el de Leaflet viene en inglés.
          zoomControl: false,
          zoomAnimation: !quieto,
          fadeAnimation: !quieto,
          markerZoomAnimation: !quieto,
        }).setView(CENTRO, 12);
        L.control.zoom({ zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(m);
        // El botón de cerrar el popup dice «Close popup»; no hay opción para el texto.
        m.on('popupopen', (e) => {
          e.popup
            .getElement()
            ?.querySelector('.leaflet-popup-close-button')
            ?.setAttribute('aria-label', 'Cerrar');
        });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(m);
        mapa.current = m;
        capa.current = L.layerGroup().addTo(m);
        setListo(true);
      } catch {
        if (vivo) setFalloDelMapa(true);
      }
    })();
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // B-2243 — el alto cambia con la cantidad de puntos: Leaflet tiene que volver a medirse.
  const bajo = conPunto.length <= POCOS_PUNTOS;
  useEffect(() => {
    mapa.current?.invalidateSize();
  }, [bajo]);

  // Repintar los marcadores con cada filtro.
  useEffect(() => {
    void (async () => {
      const m = mapa.current;
      const c = capa.current;
      if (!listo || !m || !c) return;
      const L = (await import('leaflet')).default;
      c.clearLayers();
      for (const p of conPunto) {
        L.circleMarker([p.geo!.lat, p.geo!.lng], {
          radius: 8,
          color: '#ffffff',
          weight: 2,
          fillColor: COLOR_DEL_TIPO[p.tipo],
          fillOpacity: 0.9,
        })
          .bindPopup(
            `<strong>${escapar(p.nombre)}</strong><br>${escapar(NOMBRE_DEL_TIPO_UNO[p.tipo])}` +
              (p.detalle ? ` · ${escapar(p.detalle)}` : '') +
              // B-2242 — «Ver más» solo no dice de qué, fuera de contexto.
              `<br><a href="${escapar(p.href)}">Ver más<span class="sr-only"> sobre ${escapar(p.nombre)}</span></a>`,
          )
          .addTo(c);
      }
      // Con una zona elegida, el encuadre lo decide el efecto de la zona.
      if (!zona && conPunto.length > 0) {
        m.fitBounds(
          L.latLngBounds(conPunto.map((p) => [p.geo!.lat, p.geo!.lng] as [number, number])),
          { padding: [32, 32], maxZoom: 15, animate: !sinMovimiento() },
        );
      }
    })();
  }, [conPunto, listo]);

  // Elegir un barrio o una ciudad mueve el mapa hasta ahí, tenga o no puntos.
  useEffect(() => {
    if (!listo || !zona) return;
    let vigente = true;
    void (async () => {
      const m = mapa.current;
      const z = zonas.find((x) => x.slug === zona);
      if (!m || !z) return;
      const L = (await import('leaflet')).default;
      const caja = await cajaDeZona(consultaDeZona(z));
      if (!vigente) return;
      const propios = conPunto.filter((p) => p.zona === zona);
      // B-2242 — sin movimiento, el mapa salta al lugar en vez de volar.
      const ir = (destino: import('leaflet').LatLngBoundsExpression, padding: number) =>
        sinMovimiento()
          ? m.fitBounds(destino, { padding: [padding, padding], maxZoom: 15, animate: false })
          : m.flyToBounds(destino, { padding: [padding, padding], maxZoom: 15 });
      if (caja) {
        ir(caja, 16);
      } else if (propios.length > 0) {
        ir(L.latLngBounds(propios.map((p) => [p.geo!.lat, p.geo!.lng] as [number, number])), 32);
      }
    })();
    return () => {
      vigente = false;
    };
    // `conPunto` queda afuera a propósito: cambiar un tipo no tiene que volver a volar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zona, listo, zonas]);

  const alternar = (t: TipoDePunto) =>
    setTipos((actual) => {
      const nuevo = new Set(actual);
      if (nuevo.has(t)) nuevo.delete(t);
      else nuevo.add(t);
      return nuevo;
    });

  // La lista, agrupada por zona en el orden en que ya vienen los puntos.
  const grupos = useMemo(() => {
    const porZona = new Map<string, { label: string; puntos: PuntoDelMapa[] }>();
    for (const p of visibles) {
      const clave = p.zona;
      const g = porZona.get(clave) ?? { label: p.zonaLabel, puntos: [] };
      g.puntos.push(p);
      porZona.set(clave, g);
    }
    return [...porZona.values()];
  }, [visibles]);

  return (
    <div className="mt-8 flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div>
          <p className={claseEtiquetaDeCampo}>Qué buscás</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipos de lugar">
            {TIPOS_DE_PUNTO.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tipos.has(t)}
                onClick={() => alternar(t)}
                className={`${claseBotonBloque} ${tipos.has(t) ? 'bg-tinta text-papel' : ''}`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 border border-papel"
                  style={{ backgroundColor: COLOR_DEL_TIPO[t] }}
                />
                {NOMBRE_DEL_TIPO[t]}
              </button>
            ))}
          </div>
        </div>
        <div className="max-w-sm">
          <label className={claseEtiquetaDeCampo} htmlFor="mapa-zona">
            Barrio o ciudad
          </label>
          <select
            id="mapa-zona"
            className={claseCampo}
            value={zona}
            onChange={(e) => setZona(e.target.value)}
          >
            <option value="">Todos</option>
            {zonas.map((z) => (
              <option key={z.slug} value={z.slug}>
                {z.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/*
        B-2243 — con pocos puntos el mapa es más bajo: un mapa casi vacío
        ocupando el 60 % de la pantalla del celular tapaba la lista, que es
        donde está todo. Y si el barrio elegido no tiene ningún punto, se dice
        arriba del mapa en vez de mostrar un mapa vacío sin explicación.
      */}
      <div className="relative">
        <div
          ref={contenedor}
          className={`relative isolate z-0 w-full border border-borde bg-hondo ${
            bajo ? 'h-[35vh] min-h-[220px]' : 'h-[60vh] min-h-[320px]'
          }`}
          role="region"
          aria-label="Mapa de Leer cerca"
          aria-describedby="mapa-descripcion"
        />
        <p id="mapa-descripcion" className="sr-only">
          Los puntos del mapa están también en la lista de abajo.
        </p>
        {zonaSinPuntos && (
          <p className="body-sm absolute inset-x-2 top-2 z-10 border border-borde bg-papel px-3 py-2 text-tinta">
            {etiquetaDeZona} todavía no tiene lugares marcados en el mapa. Abajo está lo que hay.
          </p>
        )}
      </div>
      {/*
        B-2242 — el resultado de filtrar se anuncia a quien usa un lector de
        pantalla, sin volver a mostrar el conteo que el dueño sacó (2026-12-03).
      */}
      <p className="sr-only" aria-live="polite">
        {visibles.length === 0
          ? 'No hay nada con estos filtros.'
          : `${visibles.length} ${visibles.length === 1 ? 'lugar' : 'lugares'} en la lista, ${conPunto.length} en el mapa.`}
      </p>
      {falloDelMapa && (
        <p className="body-sm text-super">
          No se pudo cargar el mapa. La lista de abajo tiene todo lo mismo.
        </p>
      )}
      {/*
        Sin el conteo «N en la lista, M con su punto»: el dueño lo sacó
        (2026-12-03). Queda solo el aviso cuando los filtros no dejan nada.
      */}
      {visibles.length === 0 && <p className="body-sm text-super">No hay nada con estos filtros.</p>}

      {grupos.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h2 className="label-caps text-azul">{g.label}</h2>
          <ul className="mt-2 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.puntos.map((p) => (
              <li key={p.id} className="flex gap-2">
                {/*
                  B-2243 — la marca discreta: el cuadradito lleno es «está en el
                  mapa»; el que tiene solo el borde, no. Antes cada fila sin
                  punto decía «· sin punto en el mapa», que en un mapa casi
                  vacío era casi todas.
                */}
                <span
                  aria-hidden="true"
                  className="mt-1.5 inline-block h-3 w-3 shrink-0 border-2"
                  style={{
                    borderColor: COLOR_DEL_TIPO[p.tipo],
                    backgroundColor: p.geo ? COLOR_DEL_TIPO[p.tipo] : 'transparent',
                  }}
                />
                <span>
                  <a className={claseEnlace} href={p.href}>
                    {p.nombre}
                  </a>
                  <span className="body-sm block text-super">
                    {NOMBRE_DEL_TIPO_UNO[p.tipo]}
                    {p.detalle ? ` · ${p.detalle}` : ''}
                    {p.geo && <span className="sr-only"> · en el mapa</span>}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
