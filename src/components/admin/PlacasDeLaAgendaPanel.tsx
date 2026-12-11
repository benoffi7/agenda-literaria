/**
 * **Placas de la agenda** — B-2260, D-1301.
 *
 * Elegir días, elegir actividades de esos días, y bajar las placas con la
 * plantilla «Próximos eventos» —cuatro por placa— más el copy del posteo. El
 * criterio vive en `lib/placasDeLaAgenda.ts` y el dibujo en
 * `placa/dibujarPlacaDeLaAgenda.ts`; acá solo se elige.
 *
 * Como el correo semanal (D-801), **se arma con el `events.json` publicado** y
 * no con Firestore: lo que se anuncia es lo que el sitio muestra, y nada que no
 * sea público está a mano. Y como todas las imágenes del panel, no sube nada:
 * se baja y se sube a mano.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  claseBotonChip,
  claseBotonChipActivo,
  claseBotonSecundario,
  claseBotonTinta,
  claseInput,
} from '@/components/campos/Campo';
import { bajarComoPng } from '@/components/admin/placa/lienzo';
import {
  ALTO,
  ANCHO,
  dibujarPlacaDeLaAgenda,
  type OpcionesDePlaca,
} from '@/components/admin/placa/dibujarPlacaDeLaAgenda';
import type { Indice } from '@/lib/eventsJson';
import { fechaCompleta, hora } from '@/lib/fechasPublicas';
import { mapaDeEtiquetas } from '@/lib/listadoPublico';
import {
  COLORES_POR_DEFECTO,
  LIMITE_DEL_COPY,
  PRESETS_DE_COLOR,
  TITULO_POR_DEFECTO,
  copyDeLaAgenda,
  diasParaElegir,
  fichasDeLosDias,
  placasDe,
  presetDe,
  type ColoresDePlaca,
  type FichaDeLaAgenda,
  type FilaDePlaca,
} from '@/lib/placasDeLaAgenda';

type Carga = { estado: 'cargando' } | { estado: 'listo'; indice: Indice } | { estado: 'error' };

const claseCaja = 'rounded-md border border-borde bg-white px-3 py-2 text-sm';

function Ficha({
  ficha,
  elegida,
  onAlternar,
}: {
  ficha: FichaDeLaAgenda;
  elegida: boolean;
  onAlternar: () => void;
}) {
  return (
    <li
      className={`flex flex-col gap-2 rounded-md border bg-white p-3 text-sm ${elegida ? 'border-tinta ring-2 ring-tinta' : 'border-borde'}`}
    >
      {/* Tocar la ficha abre la actividad publicada, en otra pestaña: la selección no se pierde. */}
      <a href={ficha.ruta} target="_blank" rel="noopener noreferrer" className="flex flex-col gap-1 hover:underline">
        <span className="text-xs uppercase tracking-wide text-tinta/65">
          {ficha.tipoEtiqueta}
          {ficha.destacada && ' · Recomendada'}
        </span>
        <span className="font-semibold leading-snug">{ficha.titulo}</span>
        <span className="text-xs text-tinta/80">{ficha.horario}</span>
        {ficha.lugar && <span className="text-xs text-tinta/80">{ficha.lugar}</span>}
        {(ficha.arancel || ficha.organizador) && (
          <span className="text-xs text-tinta/65">
            {[ficha.arancel, ficha.organizador && `Organiza ${ficha.organizador}`].filter(Boolean).join(' · ')}
          </span>
        )}
      </a>
      <label className="mt-auto flex items-center gap-2 text-xs font-medium">
        <input type="checkbox" checked={elegida} onChange={onAlternar} />
        Va en las placas
      </label>
    </li>
  );
}

function Placa({ filas, opciones, numero }: { filas: FilaDePlaca[]; opciones: OpcionesDePlaca; numero: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lista, setLista] = useState(false);

  useEffect(() => {
    let vivo = true;
    setLista(false);
    if (canvas.current) void dibujarPlacaDeLaAgenda(canvas.current, filas, opciones).then(() => vivo && setLista(true));
    return () => {
      vivo = false;
    };
  }, [filas, opciones]);

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvas}
        width={ANCHO}
        height={ALTO}
        data-placa={numero}
        className="w-full border border-borde"
        aria-label={`Placa ${numero}: ${filas.map((f) => f.titulo).join(', ')}`}
      />
      <button
        type="button"
        disabled={!lista}
        className={`${claseBotonSecundario} disabled:opacity-50`}
        onClick={() => canvas.current && bajarComoPng(canvas.current, `placa-${numero}.png`)}
      >
        Bajar la placa {numero}
      </button>
    </div>
  );
}

function Copy({ generado, faltan }: { generado: string; faltan: number }) {
  // Se puede retocar; si cambia lo elegido, vuelve a armarse.
  const [texto, setTexto] = useState(generado);
  const [copia, setCopia] = useState<'nada' | 'copiado' | 'manual'>('nada');
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setTexto(generado), [generado]);
  useEffect(() => setCopia('nada'), [texto]);

  const copiar = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('sin portapapeles');
      await navigator.clipboard.writeText(texto);
      setCopia('copiado');
    } catch {
      area.current?.focus();
      area.current?.select();
      setCopia('manual');
    }
  };

  const pasado = texto.length > LIMITE_DEL_COPY;
  return (
    <section className="flex flex-col gap-2 border-t border-borde pt-6">
      <h2 className="font-serif text-lg font-semibold">4. El copy para redes</h2>
      <p className="text-xs text-tinta/65">
        Con las mismas actividades que las placas, por día, y los hashtags al final. Hasta {LIMITE_DEL_COPY}{' '}
        caracteres: si no entra, primero saca los «Organiza» y después corta del final y lo dice. Lo podés
        retocar acá antes de copiarlo.
      </p>
      {faltan > 0 && (
        <p className="text-xs text-amber-900">
          {faltan === 1 ? 'Una actividad no entró' : `${faltan} actividades no entraron`} en el copy: quedó «…y{' '}
          {faltan} más».
        </p>
      )}
      <textarea
        ref={area}
        aria-label="El copy para redes"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={18}
        className="w-full min-w-0 rounded-md border border-borde bg-papel px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={claseBotonSecundario} onClick={copiar}>
          Copiar
        </button>
        {texto !== generado && (
          <button type="button" className={claseBotonSecundario} onClick={() => setTexto(generado)}>
            Volver al armado
          </button>
        )}
        <p aria-live="polite" className={`text-xs ${pasado ? 'text-acento' : 'text-tinta/65'}`}>
          {copia === 'copiado' && 'Copiado.'}
          {copia === 'manual' && 'No pude usar el portapapeles: quedó seleccionado, copialo con Ctrl+C (⌘+C en Mac).'}
          {copia === 'nada' && `${texto.length} de ${LIMITE_DEL_COPY} caracteres${pasado ? ': se pasa' : ''}`}
        </p>
      </div>
    </section>
  );
}

export function PlacasDeLaAgendaPanel() {
  const [carga, setCarga] = useState<Carga>({ estado: 'cargando' });
  const [dias, setDias] = useState<string[]>([]);
  const [elegidas, setElegidas] = useState<Set<string>>(new Set());
  const [titulo, setTitulo] = useState<string>(TITULO_POR_DEFECTO);
  const [colores, setColores] = useState<ColoresDePlaca>({ ...COLORES_POR_DEFECTO });

  useEffect(() => {
    let vigente = true;
    // Sin caché, como el correo: lo que se quiere es el último build.
    fetch(`/events.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Indice>;
      })
      .then((indice) => vigente && setCarga({ estado: 'listo', indice }))
      .catch(() => vigente && setCarga({ estado: 'error' }));
    return () => {
      vigente = false;
    };
  }, []);

  // El reloj se lee acá y entra como parámetro: el módulo puro no llama a `Date.now()`.
  const ahora = useMemo(() => new Date(), []);
  const etiquetas = useMemo(
    () => (carga.estado === 'listo' ? mapaDeEtiquetas(carga.indice.opciones) : {}),
    [carga],
  );
  const opcionesDeDias = useMemo(
    () => (carga.estado === 'listo' ? diasParaElegir(carga.indice, ahora) : []),
    [carga, ahora],
  );
  const fichas = useMemo(
    () => (carga.estado === 'listo' ? fichasDeLosDias(carga.indice, dias, ahora, etiquetas) : []),
    [carga, dias, ahora, etiquetas],
  );
  const seleccion = useMemo(() => fichas.filter((f) => elegidas.has(f.clave)), [fichas, elegidas]);
  const placas = useMemo(() => placasDe(seleccion), [seleccion]);
  const copy = useMemo(() => copyDeLaAgenda(seleccion), [seleccion]);
  const opciones = useMemo<OpcionesDePlaca>(() => ({ titulo, ...colores }), [titulo, colores]);

  const alternarDia = useCallback(
    (clave: string) => setDias((ds) => (ds.includes(clave) ? ds.filter((d) => d !== clave) : [...ds, clave].sort())),
    [],
  );
  const alternarFicha = useCallback(
    (clave: string) =>
      setElegidas((s) => {
        const otra = new Set(s);
        if (otra.has(clave)) otra.delete(clave);
        else otra.add(clave);
        return otra;
      }),
    [],
  );

  const bajarTodas = () => {
    document.querySelectorAll<HTMLCanvasElement>('canvas[data-placa]').forEach((c) => {
      bajarComoPng(c, `placa-${c.dataset.placa}.png`);
    });
  };

  if (carga.estado === 'cargando') {
    return <p className="p-8 text-sm text-tinta/65">Leyendo lo que hay publicado…</p>;
  }
  if (carga.estado === 'error') {
    return (
      <p role="alert" className={`${claseCaja} border-acento/30 bg-acento/5 text-acento`}>
        No pude leer lo que hay publicado en el sitio. Probá de nuevo en un rato: las placas se arman con{' '}
        <code>/events.json</code>, que se rehace con cada build.
      </p>
    );
  }

  const generadoEn = new Date(carga.indice.generadoEn);

  return (
    <div className="flex flex-col gap-6">
      <p className={`${claseCaja} text-tinta/65`}>
        Esto se arma con lo que el sitio <strong>ya publica</strong>, del último build ({fechaCompleta(generadoEn)},{' '}
        {hora(generadoEn)}). Una actividad que guardaste recién aparece cuando el sitio se rehace.
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-lg font-semibold">1. Los días</h2>
        <p className="text-xs text-tinta/65">Elegí uno o varios. Entre paréntesis, cuántos encuentros hay.</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Días">
          {opcionesDeDias.map((d) => (
            <button
              key={d.clave}
              type="button"
              aria-pressed={dias.includes(d.clave)}
              disabled={d.cantidad === 0}
              onClick={() => alternarDia(d.clave)}
              className={`${dias.includes(d.clave) ? claseBotonChipActivo : claseBotonChip} disabled:opacity-40`}
            >
              {d.rotulo} ({d.cantidad})
            </button>
          ))}
        </div>
      </section>

      {dias.length > 0 && (
        <section className="flex flex-col gap-2 border-t border-borde pt-6">
          <h2 className="font-serif text-lg font-semibold">2. Las actividades</h2>
          <p className="text-xs text-tinta/65">
            Tocá una ficha para ver la actividad en otra pestaña; marcá «Va en las placas» en las que querés.
            Entran {seleccion.length === 0 ? 'en el orden del día' : `${seleccion.length}, en ${placas.length} ${placas.length === 1 ? 'placa' : 'placas'}`}.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={claseBotonSecundario}
              onClick={() => setElegidas(new Set(fichas.map((f) => f.clave)))}
            >
              Elegir todas
            </button>
            <button type="button" className={claseBotonSecundario} onClick={() => setElegidas(new Set())}>
              Ninguna
            </button>
          </div>
          {fichas.length === 0 ? (
            <p className="text-sm text-tinta/65">No hay encuentros publicados en esos días.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {fichas.map((f) => (
                <Ficha key={f.clave} ficha={f} elegida={elegidas.has(f.clave)} onAlternar={() => alternarFicha(f.clave)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {seleccion.length > 0 && (
        <>
          <section className="flex flex-col gap-3 border-t border-borde pt-6">
            <h2 className="font-serif text-lg font-semibold">3. Las placas</h2>
            <div className="flex flex-col gap-1">
              <p className="text-sm">Combinaciones</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Combinaciones de colores">
                {PRESETS_DE_COLOR.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={presetDe(colores) === p.id}
                    onClick={() => setColores({ ribetes: p.ribetes, fondoArriba: p.fondoArriba, fondoAbajo: p.fondoAbajo })}
                    className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs ${presetDe(colores) === p.id ? 'border-tinta ring-2 ring-tinta' : 'border-borde'}`}
                  >
                    <span
                      aria-hidden="true"
                      className="relative h-8 w-6 rounded-sm"
                      style={{ background: `linear-gradient(${p.fondoArriba}, ${p.fondoAbajo})` }}
                    >
                      <span
                        className="absolute -top-1 -right-1 h-3 w-3 rounded-full border border-white"
                        style={{ background: p.ribetes }}
                      />
                    </span>
                    {p.nombre}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm">
                Título
                <input
                  type="text"
                  value={titulo}
                  maxLength={40}
                  onChange={(e) => setTitulo(e.target.value)}
                  className={claseInput}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Ribetes
                <input
                  type="color"
                  value={colores.ribetes}
                  onChange={(e) => setColores((c) => ({ ...c, ribetes: e.target.value }))}
                  className="h-10 w-16"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Fondo arriba
                <input
                  type="color"
                  value={colores.fondoArriba}
                  onChange={(e) => setColores((c) => ({ ...c, fondoArriba: e.target.value }))}
                  className="h-10 w-16"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Fondo abajo
                <input
                  type="color"
                  value={colores.fondoAbajo}
                  onChange={(e) => setColores((c) => ({ ...c, fondoAbajo: e.target.value }))}
                  className="h-10 w-16"
                />
              </label>
              <button
                type="button"
                className={claseBotonSecundario}
                onClick={() => {
                  setColores({ ...COLORES_POR_DEFECTO });
                  setTitulo(TITULO_POR_DEFECTO);
                }}
              >
                Volver a la plantilla
              </button>
            </div>
            <p className="text-xs text-tinta/65">
              Para un fondo liso, poné el mismo color arriba y abajo. Cada placa lleva hasta cuatro actividades.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {placas.map((filas, i) => (
                <Placa key={i} numero={i + 1} filas={filas} opciones={opciones} />
              ))}
            </div>
            {placas.length > 1 && (
              <div>
                <button type="button" className={claseBotonTinta} onClick={bajarTodas}>
                  Bajar las {placas.length} placas
                </button>
              </div>
            )}
          </section>

          <Copy generado={copy.texto} faltan={copy.faltan} />
        </>
      )}
    </div>
  );
}
