import { useEffect, useId, useMemo, useState, type ComponentType } from 'react';
import { claseBotonBloque, claseCampo, claseEtiquetaDeCampo } from '@/components/sitio/estilos';
import { conFiltroDeGeografia, muestraEjeDeGeografia } from '@/lib/geografia.mjs';
import { normalize } from '@/lib/normalize';

/**
 * **El buscador de un directorio de la Guía, escrito una vez** — B-2241.
 *
 * Hasta B-2241 eran cinco islands —`BuscadorDeLibrerias` y sus hermanas— con el
 * mismo cuerpo copiado: el fetch del índice, sacar la lista del build, los
 * chips por eje con la cascada de geografía, el texto, el conteo. Ahora esas
 * cinco son una configuración (`ConfiguracionDelBuscador`) y esto es el cuerpo.
 * Las islands siguen siendo un archivo por directorio porque Astro no le puede
 * pasar funciones a una island: el archivo de cada una arma su configuración y
 * llama a éste.
 *
 * ── El HTML es la verdad; `/<id>.json` es el índice ──────────────────────
 * El mismo contrato que el listado de la agenda (§6.3): el build imprime
 * **todas** las fichas en el HTML, así que la página sirve completa con
 * JavaScript apagado y Google la ve entera. Esta island hace **un solo fetch**
 * del índice (§2.5) y recién cuando lo tiene saca del DOM la lista del build y
 * pasa a renderizar la suya, con el **mismo** componente de fila — por eso no
 * hay parpadeo: sin filtros, lo que aparece es idéntico a lo que había.
 *
 * Si el fetch falla (offline, CDN caída) **no se saca nada**: la lista del build
 * sigue ahí y los controles quedan deshabilitados con un aviso chico.
 *
 * ── Los chips de los ejes viajan en el JSON ──────────────────────────────
 * §4.4: «la web arma los chips de filtro recorriendo `opciones.*` — nada
 * hardcodeado». Acá es `filtros(indice, eje)`, que el build ya recortó a los
 * valores con alguna ficha publicada. La cascada de geografía (al cambiar de
 * provincia se suelta el barrio o la ciudad; `barrio` y `ciudad` se ofrecen solo
 * si la provincia elegida los subdivide) vive en `geografia.mjs` y es inocua
 * para los ejes que no son de lugar (B-970).
 *
 * ── Los filtros fijos ────────────────────────────────────────────────────
 * Lo que no es un vocabulario —la capacidad de un lugar, si una suscripción
 * manda libros, si una biblioteca pide asociarse— va como `FiltroFijo`: un
 * título, el texto de «todos» y opciones con su predicado.
 *
 * No importa nada de `components/admin/` (`tests/bundle-panel.test.ts`).
 */
export interface Chip {
  slug: string;
  label: string;
}

export interface FiltroFijo<P> {
  titulo: string;
  /** El botón que apaga el filtro: «Todos», «Todas», «Cualquiera». */
  todos: string;
  opciones: readonly { id: string; texto: string; pasa: (p: P) => boolean }[];
  /** ¿Va arriba de los ejes (`antes`) o abajo? Es el orden que cada página ya tenía. */
  posicion: 'antes' | 'despues';
}

export interface ConfiguracionDelBuscador<I, P extends { searchText: string }, E extends string, F extends { slug: string }> {
  /** `/librerias.json`: el índice que arma `src/pages/[directorio].json.ts`. */
  rutaDelIndice: string;
  /** Las fichas del índice. */
  publicas: (indice: I) => readonly P[];
  ejes: readonly E[];
  filtros: (indice: I, eje: E) => readonly Chip[];
  tituloDelEje: Record<E, string>;
  coincide: Record<E, (p: P, slug: string) => boolean>;
  /** «Todos» o «Todas», según el sustantivo del directorio. */
  todos: string;
  fijos?: readonly FiltroFijo<P>[];
  /** La ficha que pinta la fila, con las etiquetas que salen del índice. */
  ficha: (p: P, etiqueta: (eje: E, slug: string) => string | undefined) => F;
  Fila: ComponentType<{ ficha: F }>;
  placeholder: string;
  /** El rótulo del conteo: «3 librerías», «Ninguna librería con ese filtro». */
  contar: (n: number) => string;
}

interface Props {
  /**
   * La versión del build, como `?v=` del fetch. Con `no-cache` no hace falta para
   * el CDN, pero blinda contra un intermediario mal configurado que sirva el JSON
   * del build anterior contra el HTML del nuevo (§9).
   */
  version: string;
  /** El `id` de la lista que imprimió el build, para sacarla al tomar el control. */
  idListadoEstatico: string;
}

type Carga<I> = { estado: 'cargando' } | { estado: 'listo'; indice: I } | { estado: 'error' };

export function BuscadorDeDirectorio<
  I,
  P extends { searchText: string },
  E extends string,
  F extends { slug: string },
>({
  version,
  idListadoEstatico,
  config,
}: Props & { config: ConfiguracionDelBuscador<I, P, E, F> }) {
  const [carga, setCarga] = useState<Carga<I>>({ estado: 'cargando' });
  const [texto, setTexto] = useState('');
  const [elegidos, setElegidos] = useState<Partial<Record<E, string>>>({});
  /** La opción elegida de cada filtro fijo, por su título. Ausente = «todos». */
  const [fijos, setFijos] = useState<Record<string, string | undefined>>({});
  const idBusqueda = useId();
  const { rutaDelIndice } = config;

  useEffect(() => {
    let vigente = true;
    fetch(`${rutaDelIndice}?v=${encodeURIComponent(version)}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<I>;
      })
      .then((indice) => {
        if (!vigente) return;
        setCarga({ estado: 'listo', indice });
        // Recién acá se saca la lista del build: si se sacara antes, un fetch que
        // falla dejaría la página sin contenido.
        document.getElementById(idListadoEstatico)?.remove();
      })
      .catch(() => {
        if (vigente) setCarga({ estado: 'error' });
      });
    return () => {
      vigente = false;
    };
  }, [version, idListadoEstatico, rutaDelIndice]);

  const indice = carga.estado === 'listo' ? carga.indice : null;

  const fichas: F[] = useMemo(() => {
    if (!indice) return [];
    const etiquetas = new Map<string, string>(
      config.ejes.flatMap((eje) =>
        config.filtros(indice, eje).map((v) => [`${eje}|${v.slug}`, v.label] as [string, string]),
      ),
    );
    const aguja = normalize(texto).trim();
    const predicados = (config.fijos ?? []).flatMap((f) => {
      const elegida = f.opciones.find((o) => o.id === fijos[f.titulo]);
      return elegida ? [elegida.pasa] : [];
    });
    return config
      .publicas(indice)
      .filter((p) => predicados.every((pasa) => pasa(p)))
      /*
       * AND entre ejes, igual que en el riel del listado: «en Buenos Aires, en
       * Mar del Plata» es la combinación que la gente espera.
       */
      .filter((p) =>
        config.ejes.every((eje) => {
          const slug = elegidos[eje];
          return slug ? config.coincide[eje](p, slug) : true;
        }),
      )
      .filter((p) => (aguja ? p.searchText.includes(aguja) : true))
      .map((p) => config.ficha(p, (eje, slug) => etiquetas.get(`${eje}|${slug}`)));
  }, [indice, texto, elegidos, fijos, config]);

  const alternar = (eje: E, slug: string) =>
    setElegidos((prev) => conFiltroDeGeografia(prev, eje, slug) as Partial<Record<E, string>>);

  /** «Todos» es apagar el eje, y apagar la provincia arrastra su subdivisión. */
  const quitar = (eje: E) =>
    setElegidos((prev) =>
      prev[eje] === undefined
        ? prev
        : (conFiltroDeGeografia(prev, eje, prev[eje]) as Partial<Record<E, string>>),
    );

  const deshabilitado = carga.estado !== 'listo';
  const provincia = (elegidos as Partial<Record<string, string>>).provincia;

  const chip = (activo: boolean) => `${claseBotonBloque} ${activo ? 'bg-tinta text-papel' : ''}`;

  const filtrosFijos = (posicion: FiltroFijo<P>['posicion']) =>
    (config.fijos ?? [])
      .filter((f) => f.posicion === posicion)
      .map((f) => (
        <div key={f.titulo}>
          <p className={claseEtiquetaDeCampo}>{f.titulo}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={!fijos[f.titulo]}
              onClick={() => setFijos((prev) => ({ ...prev, [f.titulo]: undefined }))}
              className={chip(!fijos[f.titulo])}
            >
              {f.todos}
            </button>
            {f.opciones.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={fijos[f.titulo] === o.id}
                onClick={() =>
                  setFijos((prev) => ({
                    ...prev,
                    [f.titulo]: prev[f.titulo] === o.id ? undefined : o.id,
                  }))
                }
                className={chip(fijos[f.titulo] === o.id)}
              >
                {o.texto}
              </button>
            ))}
          </div>
        </div>
      ));

  const { Fila } = config;

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-4">
        <div>
          <label className={claseEtiquetaDeCampo} htmlFor={idBusqueda}>
            Buscar
          </label>
          <input
            id={idBusqueda}
            type="search"
            className={claseCampo}
            placeholder={config.placeholder}
            value={texto}
            disabled={deshabilitado}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>

        {indice && filtrosFijos('antes')}

        {indice &&
          /*
            Dos recortes, y el orden importa. Primero el de siempre: un eje sin
            ningún valor detrás es un chip que promete cero resultados. Y después
            el de la cascada: `barrio` y `ciudad` solo se ofrecen si la provincia
            elegida los subdivide (`geografia.mjs`).
          */
          config.ejes
            .filter(
              (eje) =>
                config.filtros(indice, eje).length > 0 &&
                muestraEjeDeGeografia(
                  eje,
                  provincia ? [provincia] : [],
                  Boolean(elegidos[eje]),
                ),
            )
            .map((eje) => (
              <div key={eje}>
                <p className={claseEtiquetaDeCampo}>{config.tituloDelEje[eje]}</p>
                <div className="flex flex-wrap gap-2">
                  {/*
                    «Todos» es un botón más y no la ausencia de botones: sin él,
                    quitar un valor elegido obliga a volver a tocar el mismo chip,
                    que es un gesto que nadie descubre.
                  */}
                  <button
                    type="button"
                    aria-pressed={!elegidos[eje]}
                    onClick={() => quitar(eje)}
                    className={chip(!elegidos[eje])}
                  >
                    {config.todos}
                  </button>
                  {config.filtros(indice, eje).map((v) => (
                    <button
                      key={v.slug}
                      type="button"
                      aria-pressed={elegidos[eje] === v.slug}
                      onClick={() => alternar(eje, v.slug)}
                      className={chip(elegidos[eje] === v.slug)}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}

        {indice && filtrosFijos('despues')}
      </div>

      {carga.estado === 'error' && (
        <p className="body-sm mt-4 text-super">
          No se pudo cargar el buscador. La lista de abajo sigue completa.
        </p>
      )}

      {indice && (
        <>
          <p className="label-caps mt-8 text-azul" aria-live="polite">
            {config.contar(fichas.length)}
          </p>
          <ul className="mt-4 flex flex-col gap-4">
            {fichas.map((f) => (
              <Fila key={f.slug} ficha={f} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** «3 librerías» / «1 librería» / «Ninguna librería con ese filtro». */
export const contadorDe =
  (singular: string, plural: string, ninguna: string) =>
  (n: number): string =>
    n === 0 ? `${ninguna} con ese filtro` : `${n} ${n === 1 ? singular : plural}`;
