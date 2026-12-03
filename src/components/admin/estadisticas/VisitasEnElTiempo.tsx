import {
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { claseBotonChip, claseBotonChipActivo } from '@/components/campos/Campo';
import {
  GRANULARIDADES,
  METRICAS_DE_SERIE,
  RANGOS,
  fechaLarga,
  granularidadesDelRango,
  limitesDelRango,
  marcasDelEje,
  puntosDeLaSerie,
  type Granularidad,
  type MetricaDeSerie,
  type RangoDeSerie,
  type SerieDelSitio,
} from '@/lib/serieDelSitio';

/**
 * «Las visitas en el tiempo» — el gráfico de líneas de la pestaña «El sitio
 * público» (B-2236). Lo pidió el dueño: «gráficos lineales con las visitas
 * diarias, filtros por día, por semana, por mes, históricos».
 *
 * **SVG propio y sin librería**, como `Reparto.tsx`: es una línea, un eje y un
 * tooltip, y una librería de gráficos sería el módulo más pesado del panel para
 * dibujar eso. Todo lo que decide qué número va en qué punto está en
 * `lib/serieDelSitio.ts`, que es puro y tiene su test; acá se dibuja.
 *
 * Las decisiones de presentación:
 *
 * 1. **El SVG se estira** (`preserveAspectRatio="none"`) y la línea no se
 *    deforma porque lleva `vector-effect: non-scaling-stroke`. Lo que no se
 *    puede estirar —los números de los ejes, los puntos, el tooltip— es HTML
 *    posicionado en porcentajes encima. Así el gráfico ocupa el ancho que le
 *    den, sin medir el contenedor.
 * 2. **Una sola serie, un solo eje.** Las tres métricas no van juntas: tienen
 *    escalas distintas (las páginas vistas triplican las visitas) y dos ejes son
 *    el error clásico. Se elige cuál mirar.
 * 3. **El color nunca es lo único**: el título dice qué es la línea, el tooltip
 *    dice el número y la fecha en palabras, y la tabla de abajo tiene todos los
 *    números para quien no ve el gráfico.
 * 4. **El tramo incompleto se dice**: una semana o un mes a medias suma menos
 *    días, y su punto va hueco para que la caída final no se lea como una caída.
 */

const ALTO = 240;
const ANCHO = 1000;
const MAX_ETIQUETAS = 7;
const MAX_PUNTOS_CON_MARCA = 31;

const numero = (n: number) => n.toLocaleString('es-AR');

export function VisitasEnElTiempo({ serie }: { serie: SerieDelSitio | null }) {
  const idTitulo = useId();
  const [rango, setRango] = useState<RangoDeSerie>('30d');
  const [granularidadElegida, setGranularidad] = useState<Granularidad>('dia');
  const [metrica, setMetrica] = useState<MetricaDeSerie>('visitas');
  const [activo, setActivo] = useState<number | null>(null);

  // Una granularidad que el rango no admite (por mes en 7 días) cae a «por día».
  const permitidas = granularidadesDelRango(rango);
  const granularidad = permitidas.includes(granularidadElegida) ? granularidadElegida : 'dia';

  const puntos = useMemo(
    () => (serie ? puntosDeLaSerie(serie, { rango, granularidad, metrica }) : []),
    [serie, rango, granularidad, metrica],
  );

  if (!serie) {
    return (
      <section aria-labelledby={idTitulo}>
        <h3 id={idTitulo} className="text-xs font-semibold uppercase tracking-wide text-tinta/65">
          Las visitas en el tiempo
        </h3>
        <p className="mt-1 text-sm text-tinta/65">
          Todavía no hay serie de visitas por día. La arma la lectura de Google Analytics de cada
          mañana, con todo el histórico desde que el sitio mide: aparece después de la próxima
          corrida.
        </p>
      </section>
    );
  }

  const info = METRICAS_DE_SERIE.find((m) => m.clave === metrica)!;
  const limites = limitesDelRango(serie, rango);
  const total = puntos.reduce((s, p) => s + p.valor, 0);
  const marcas = marcasDelEje(Math.max(0, ...puntos.map((p) => p.valor)));
  const techo = marcas.at(-1) || 1;
  const n = puntos.length;
  const xDe = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100); // en %
  const yDe = (v: number) => 100 - (v / techo) * 100; // en %
  const recorrido = puntos
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${(xDe(i) / 100) * ANCHO},${(yDe(p.valor) / 100) * ALTO}`)
    .join(' ');
  const paso = Math.max(1, Math.ceil(n / MAX_ETIQUETAS));
  // Cada `paso` puntos y el último siempre; la anterior al último se saca si quedaría pegada.
  const conEtiqueta = puntos.map(
    (_, i) => i === n - 1 || (i % paso === 0 && n - 1 - i >= paso * 0.6),
  );
  const hayParciales = puntos.some((p) => p.parcial);
  const dias = Math.round((Date.parse(limites.hasta) - Date.parse(limites.desde)) / 86_400_000) + 1;
  const sel = activo !== null && activo < n ? puntos[activo]! : null;

  const alMover = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    if (caja.width <= 0 || n === 0) return;
    const f = (e.clientX - caja.left) / caja.width;
    setActivo(Math.min(n - 1, Math.max(0, Math.round(f * (n - 1)))));
  };
  const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (n === 0) return;
    let i: number | null = null;
    if (e.key === 'ArrowRight') i = activo === null ? n - 1 : Math.min(n - 1, activo + 1);
    else if (e.key === 'ArrowLeft') i = activo === null ? n - 1 : Math.max(0, activo - 1);
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = n - 1;
    else if (e.key === 'Escape') {
      setActivo(null);
      return;
    }
    if (i === null) return;
    e.preventDefault();
    setActivo(i);
  };

  const unidad = granularidad === 'dia' ? 'día' : granularidad === 'semana' ? 'semana' : 'mes';
  const nombreDelRango = RANGOS.find((r) => r.clave === rango)!.nombre.toLowerCase();

  return (
    <section aria-labelledby={idTitulo} className="min-w-0 border border-borde bg-white px-3 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id={idTitulo} className="text-xs font-semibold uppercase tracking-wide text-tinta/65">
          Las visitas en el tiempo
        </h3>
        <p className="text-xs text-tinta/65">
          Hay datos desde el {fechaLarga(serie.desde)} · último día medido: el{' '}
          {fechaLarga(serie.hasta)}
        </p>
      </div>

      {/* Los filtros en una fila arriba del gráfico: qué, cuánto tiempo y de a cuánto. */}
      <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
        <Grupo etiqueta="Qué mirar">
          {METRICAS_DE_SERIE.map((m) => (
            <Opcion
              key={m.clave}
              activa={m.clave === metrica}
              onClick={() => setMetrica(m.clave)}
              texto={m.nombre}
            />
          ))}
        </Grupo>
        <Grupo etiqueta="Período">
          {RANGOS.map((r) => (
            <Opcion
              key={r.clave}
              activa={r.clave === rango}
              onClick={() => {
                setRango(r.clave);
                setActivo(null);
              }}
              texto={r.nombre}
            />
          ))}
        </Grupo>
        <Grupo etiqueta="Agrupado">
          {GRANULARIDADES.map((g) => (
            <Opcion
              key={g.clave}
              activa={g.clave === granularidad}
              deshabilitada={!permitidas.includes(g.clave)}
              onClick={() => {
                setGranularidad(g.clave);
                setActivo(null);
              }}
              texto={g.nombre}
            />
          ))}
        </Grupo>
      </div>

      <p className="mt-3 text-sm">
        <strong className="text-2xl font-semibold tabular-nums">{numero(total)}</strong>{' '}
        <span className="text-tinta/80">
          {info.nombre.toLowerCase()}{' '}
          {rango === 'todo' ? 'en todo el histórico' : `en ${nombreDelRango}`}
          {dias > 1 && ` · ${numero(Math.round(total / dias))} por día en promedio`}
        </span>
      </p>
      <p className="mt-0.5 text-xs text-tinta/65">
        {info.nombre}: {info.detalle}. De Google Analytics, sin contar el panel.
      </p>

      {/* ── El gráfico ─────────────────────────────────────────────── */}
      <div className="mt-4 flex gap-2">
        {/* El eje vertical: HTML, para que los números no se estiren con el SVG. */}
        <div
          aria-hidden="true"
          className="relative w-12 shrink-0 text-right text-xs tabular-nums text-tinta/65"
          style={{ height: ALTO }}
        >
          {marcas.map((m) => (
            <span
              key={m}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${yDe(m)}%` }}
            >
              {numero(m)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          {/*
            B-2242: `group` con `aria-roledescription`, no `img`. Un `img` es una hoja
            para el lector de pantalla —lo de adentro no existe—, así que el anuncio
            del punto activo que vivía acá no se oía nunca. El anuncio va afuera, en
            un `aria-live` propio.
          */}
          <div
            role="group"
            aria-roledescription="gráfico"
            aria-label={`${info.nombre} por ${unidad}, ${nombreDelRango}: ${numero(total)} en total. Los números están en la tabla de abajo; con las flechas se recorre punto por punto.`}
            tabIndex={0}
            className="relative cursor-crosshair touch-pan-y focus:outline-none focus-visible:ring-2 focus-visible:ring-acento"
            style={{ height: ALTO }}
            onPointerMove={alMover}
            onPointerDown={alMover}
            onPointerLeave={() => setActivo(null)}
            onKeyDown={alTecla}
            onBlur={() => setActivo(null)}
          >
            <svg
              viewBox={`0 0 ${ANCHO} ${ALTO}`}
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              {/* La grilla: recesiva, una línea por marca del eje. */}
              {marcas.map((m) => (
                <line
                  key={m}
                  x1={0}
                  x2={ANCHO}
                  y1={(yDe(m) / 100) * ALTO}
                  y2={(yDe(m) / 100) * ALTO}
                  className={m === 0 ? 'stroke-tinta/40' : 'stroke-borde'}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {sel && (
                <line
                  x1={(xDe(activo!) / 100) * ANCHO}
                  x2={(xDe(activo!) / 100) * ANCHO}
                  y1={0}
                  y2={ALTO}
                  className="stroke-tinta/40"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {n > 1 && (
                <path
                  d={recorrido}
                  fill="none"
                  className="stroke-acento"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            {/* Los puntos: HTML, para que sean círculos y no elipses estiradas. */}
            {puntos.map((p, i) =>
              n <= MAX_PUNTOS_CON_MARCA || p.parcial || i === activo ? (
                <span
                  key={p.clave}
                  aria-hidden="true"
                  data-parcial={p.parcial || undefined}
                  className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-acento ${
                    p.parcial ? 'bg-white' : 'bg-acento'
                  } ${i === activo ? 'h-3 w-3' : 'h-2 w-2'}`}
                  style={{ left: `${xDe(i)}%`, top: `${yDe(p.valor)}%` }}
                />
              ) : null,
            )}
            {sel && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 z-10 max-w-[16rem] border border-tinta bg-white px-2 py-1.5 text-xs"
                style={
                  xDe(activo!) > 60
                    ? { right: `${100 - xDe(activo!)}%`, marginRight: 8 }
                    : { left: `${xDe(activo!)}%`, marginLeft: 8 }
                }
              >
                <p className="text-tinta/80">{sel.titulo}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {numero(sel.valor)} {info.nombre.toLowerCase()}
                </p>
              </div>
            )}
          </div>
          {/* Lo que dice el tooltip, para quien no lo ve: afuera del gráfico. */}
          <p className="sr-only" aria-live="polite">
            {sel ? `${sel.titulo}: ${numero(sel.valor)} ${info.nombre.toLowerCase()}` : ''}
          </p>
          {/* El eje horizontal: unas pocas fechas, nunca una por punto. */}
          <div aria-hidden="true" className="relative mt-1 h-4 text-xs tabular-nums text-tinta/65">
            {puntos.map((p, i) =>
              conEtiqueta[i] ? (
                <span
                  key={p.clave}
                  className={`absolute whitespace-nowrap ${
                    n === 1
                      ? '-translate-x-1/2'
                      : i === 0
                        ? ''
                        : i === n - 1
                          ? '-translate-x-full'
                          : '-translate-x-1/2'
                  }`}
                  style={{ left: `${xDe(i)}%` }}
                >
                  {p.etiqueta}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
      {hayParciales && (
        <p className="mt-2 text-xs text-tinta/65">
          Los puntos huecos son {granularidad === 'semana' ? 'semanas' : 'meses'} que el período
          corta o que todavía no terminaron: suman menos días.
        </p>
      )}

      {/* La vista de tabla: todos los números, para quien no ve el gráfico. */}
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-tinta/80">
          Ver los números
        </summary>
        <div className="mt-2 max-h-80 overflow-auto">
          <table className="w-full border border-borde text-sm">
            <thead>
              <tr className="border-b border-borde text-xs uppercase tracking-wide text-tinta/65">
                <th className="px-2 py-1.5 text-left font-semibold">
                  {granularidad === 'dia' ? 'Día' : granularidad === 'semana' ? 'Semana' : 'Mes'}
                </th>
                <th className="px-2 py-1.5 text-right font-semibold">{info.nombre}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {[...puntos].reverse().map((p) => (
                <tr key={p.clave}>
                  <td className="px-2 py-1.5">{p.titulo}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{numero(p.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Grupo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs font-medium text-tinta/65">{etiqueta}</span>
      {children}
    </div>
  );
}

function Opcion({
  activa,
  deshabilitada = false,
  onClick,
  texto,
}: {
  activa: boolean;
  deshabilitada?: boolean;
  onClick: () => void;
  texto: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      disabled={deshabilitada}
      title={deshabilitada ? 'Con este período sería un solo punto' : undefined}
      onClick={onClick}
      className={`${activa ? claseBotonChipActivo : claseBotonChip} disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {texto}
    </button>
  );
}
