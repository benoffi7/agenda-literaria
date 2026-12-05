import { ImagenDeLaSemana } from '@/components/admin/ImagenDeLaSemana';
import { useEffect, useMemo, useRef, useState } from 'react';
import { claseBotonSecundario } from '@/components/campos/Campo';
import {
  boletinSemanal,
  htmlDelBoletin,
  metadatosDe,
  metadatosDeDestacada,
  TITULO_DE_DESTACADAS,
  textoPlanoDelBoletin,
  type Boletin,
} from '@/lib/boletinSemanal';
import { mapaDeEtiquetas } from '@/lib/listadoPublico';
import {
  LIMITE_DEL_POSTEO,
  posteoDeLaSemana,
  recordatorioDeEncuentro,
  recordatoriosDeLaSemana,
  type EncuentroARecordar,
} from '@/lib/difusionDeLaSemana';
import { leerActividad } from '@/lib/actividades';
import type { ActividadConId } from '@/types/actividad';
import { useLabelsTaxonomia } from '@/components/admin/useOpciones';
import type { ActividadParaRedes } from '@/lib/textoRedes';
import { fechaCompleta, hora } from '@/lib/fechasPublicas';
import { RUTA_SUSCRIBIRSE } from '@/lib/rutasPublicas';
import { LISTA_DE_CORREO } from '@/lib/enlaces';
import type { Indice } from '@/lib/eventsJson';
import { useEstadoRecordado } from '@/components/admin/useEstadoRecordado';

/**
 * **El borrador del correo semanal** — B-1230.
 *
 * Todo el criterio vive en `src/lib/boletinSemanal.ts`, que es puro y está
 * testeado: acá adentro no se decide qué entra ni cómo se escribe. Es la misma
 * división que `TextoRedes` (B-95) y por el mismo motivo — las reglas del §5.1
 * no pueden vivir en un `.tsx`, donde ningún test las puede ejecutar.
 *
 * ── Por qué esta pantalla lee el sitio y no Firestore ─────────────────────
 * Es **D-801**, y es la decisión que hace que esta pantalla sea la única del
 * panel que no toca la base. El borrador se arma desde `/events.json`, que es lo
 * que el sitio publica: lo que se anuncia y lo que se puede abrir son por
 * construcción la misma lista, y ningún campo del §5.1 está en la mano de este
 * módulo. El costo es que el borrador está tan fresco como el último build (§8),
 * y por eso la pantalla **dice de cuándo es** en vez de dejarlo implícito.
 *
 * ── Y por qué no manda nada ───────────────────────────────────────────────
 * **D-800.** Se copia y se pega en Mailchimp. La continuación exacta de B-847:
 * este repo no tiene una credencial de Mailchimp y no la va a tener.
 */

/** El estado de la lectura del índice publicado. */
type Carga =
  | { estado: 'cargando' }
  | { estado: 'listo'; indice: Indice }
  | { estado: 'error' };

const claseCaja = 'rounded-md border border-borde bg-white px-3 py-2 text-sm';

/**
 * Una caja de texto de solo lectura con su botón de copiar.
 *
 * **El botón degrada**, igual que el de `TextoRedes`: `navigator.clipboard` no
 * existe en un contexto no seguro y puede fallar aunque exista. Cuando eso pasa
 * se selecciona el texto y se dice qué hacer — lo que no puede pasar es que el
 * trabajo quede inalcanzable porque el navegador no colaboró.
 */
function ParaCopiar({
  etiqueta,
  ayuda,
  texto,
  filas,
}: {
  etiqueta: string;
  ayuda: string;
  texto: string;
  filas: number;
}) {
  const [copia, setCopia] = useState<'nada' | 'copiado' | 'manual'>('nada');
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setCopia('nada'), [texto]);

  const copiar = async () => {
    if (!texto) return;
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

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-serif text-base font-semibold">{etiqueta}</h2>
      <p className="text-xs text-tinta/65">{ayuda}</p>
      <textarea
        ref={area}
        readOnly
        aria-label={etiqueta}
        value={texto}
        rows={filas}
        className="w-full min-w-0 rounded-md border border-borde bg-papel px-3 py-2 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={claseBotonSecundario} onClick={copiar}>
          Copiar
        </button>
        <p aria-live="polite" className="text-xs text-tinta/65">
          {copia === 'copiado' && 'Copiado.'}
          {copia === 'manual' &&
            'No pude usar el portapapeles: quedó seleccionado, copialo con Ctrl+C (⌘+C en Mac).'}
          {copia === 'nada' && `${texto.length} caracteres`}
        </p>
      </div>
    </section>
  );
}

/** La vista previa de las filas, para revisar antes de copiar. */
function VistaPrevia({ boletin }: { boletin: Boletin }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-serif text-base font-semibold">Lo que va a decir</h2>
      {/*
        Roadmap 4.2 — las recomendadas salen de lo marcado «Destacada» en cada
        actividad. Si no aparece ninguna, es que ninguna destacada tiene un
        encuentro esta semana: se marca desde el formulario, no desde acá.
      */}
      {boletin.destacadas.length > 0 ? (
        <div className="flex flex-col gap-1">
          <h3 className="border-b-2 border-tinta pb-1 text-xs font-bold tracking-wider text-tinta uppercase">
            {TITULO_DE_DESTACADAS}
          </h3>
          <ul className="flex flex-col gap-2 py-1">
            {boletin.destacadas.map((e) => (
              <li key={e.clave}>
                <a href={e.url} target="_blank" rel="noreferrer" className="text-sm font-semibold">
                  {e.titulo}
                </a>
                <p className="text-xs text-tinta/65">{metadatosDeDestacada(e)}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-tinta/65">
          Ninguna actividad destacada tiene encuentros esta semana, así que el correo no
          lleva el bloque de recomendadas. Se marca «Destacada» desde el formulario de cada
          una.
        </p>
      )}
      {boletin.dias.map((dia) => (
        <div key={dia.clave} className="flex flex-col gap-1">
          <h3 className="border-b border-borde pb-1 text-xs font-bold tracking-wider text-tinta/70 uppercase">
            {dia.rotulo}
          </h3>
          <ul className="flex flex-col gap-2 py-1">
            {dia.encuentros.map((e) => (
              <li key={e.clave}>
                <a href={e.url} target="_blank" rel="noreferrer" className="text-sm font-semibold">
                  {e.titulo}
                </a>
                {/*
                  `metadatosDe` y no los cuatro campos unidos acá: esta pantalla
                  existe para **revisar la fila antes de mandarla**, así que tiene
                  que imprimir exactamente la que sale. Copiada, el día que la fila
                  del correo cambie se aprobaría una que no es (D-20).
                */}
                <p className="text-xs text-tinta/65">{metadatosDe(e)}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/**
 * Roadmap 4.1 — el recordatorio de un encuentro, **a pedido**: se lee esa
 * actividad de la base recién cuando se toca el botón, porque el texto necesita
 * los handles a etiquetar y el canal de inscripción, que el índice no trae. El
 * texto lo arma `recordatorioDeEncuentro`, que es la función del formulario.
 */
export function Recordatorio({
  e,
  idDe,
  onEditar,
}: {
  e: EncuentroARecordar;
  idDe: (slug: string) => string | null;
  /** Roadmap 2.8 — abre la actividad en el formulario, en este encuentro. */
  onEditar?: (a: ActividadConId, sesion: string) => void;
}) {
  const labels = useLabelsTaxonomia();
  /*
   * B-2256 — el texto ya armado se recuerda: «Cancelar o cambiar» abre el
   * formulario y desmonta el boletín, y al volver había que armarlo de nuevo.
   * Solo el texto listo, no el estado: un «cargando» recordado de una pantalla
   * que se desmontó a mitad de la lectura quedaría colgado para siempre.
   */
  const [textoRecordado, recordarTexto] = useEstadoRecordado<string | null>(
    `boletin/${e.clave}`,
    null,
  );
  const [estado, setEstado] = useState<
    { tipo: 'nada' } | { tipo: 'cargando' } | { tipo: 'listo'; texto: string } | { tipo: 'error'; motivo: string }
  >(() => (textoRecordado ? { tipo: 'listo', texto: textoRecordado } : { tipo: 'nada' }));

  const armar = async () => {
    const id = idDe(e.slug);
    if (!id) return setEstado({ tipo: 'error', motivo: 'No encontré esa actividad en el índice publicado.' });
    setEstado({ tipo: 'cargando' });
    try {
      const actividad = await leerActividad(id);
      if (!actividad) return setEstado({ tipo: 'error', motivo: 'Esa actividad ya no está en la base.' });
      const r = recordatorioDeEncuentro(actividad as unknown as ActividadParaRedes, e.sesionId, labels, e.slug);
      setEstado(r.ok ? { tipo: 'listo', texto: r.texto } : { tipo: 'error', motivo: r.motivo });
      if (r.ok) recordarTexto(r.texto);
    } catch {
      setEstado({ tipo: 'error', motivo: 'No pude leer la actividad. Probá de nuevo.' });
    }
  };

  /*
   * Roadmap 2.8 — «Cancelar o cambiar»: el lunes es cuando uno se entera de que
   * algo se movió. **Abre el formulario en este encuentro** y no escribe nada desde
   * acá: cancelar (con su motivo, B-98) o mover la fecha pasa por el guardado de
   * siempre, con todas sus guardas. Un segundo camino de escritura sería la clase
   * de bug que el repo evita.
   */
  const editar = async () => {
    const id = idDe(e.slug);
    if (!id || !onEditar) return setEstado({ tipo: 'error', motivo: 'No encontré esa actividad en el índice publicado.' });
    try {
      const actividad = await leerActividad(id);
      if (!actividad) return setEstado({ tipo: 'error', motivo: 'Esa actividad ya no está en la base.' });
      onEditar(actividad, e.sesionId);
    } catch {
      setEstado({ tipo: 'error', motivo: 'No pude leer la actividad. Probá de nuevo.' });
    }
  };

  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm">
          <span className="font-semibold">{e.titulo}</span>
          <span className="block text-xs text-tinta/65">{e.detalle}</span>
        </span>
        <span className="flex flex-wrap gap-2">
          {estado.tipo !== 'listo' && (
            <button type="button" className={claseBotonSecundario} onClick={armar} disabled={estado.tipo === 'cargando'}>
              {estado.tipo === 'cargando' ? 'Armando…' : 'Armar recordatorio'}
            </button>
          )}
          {onEditar && (
            <button type="button" className={claseBotonSecundario} onClick={() => void editar()}>
              Cancelar o cambiar
            </button>
          )}
        </span>
      </div>
      {estado.tipo === 'error' && <p className="text-xs text-acento">{estado.motivo}</p>}
      {estado.tipo === 'listo' && (
        <ParaCopiar
          etiqueta={`Recordatorio de «${e.titulo}»`}
          ayuda="Para publicar el día antes. Es el mismo texto que da el formulario de la actividad, con los arrobados."
          texto={estado.texto}
          filas={8}
        />
      )}
    </li>
  );
}

export function BoletinPanel({
  onEditar,
}: {
  /** Roadmap 2.8 — abre una actividad en el formulario, en el encuentro dado. */
  onEditar?: (a: ActividadConId, sesion: string) => void;
} = {}) {
  const [carga, setCarga] = useState<Carga>({ estado: 'cargando' });

  useEffect(() => {
    let vigente = true;
    /*
     * `cache: 'no-store'` y una query única: el `events.json` lo cachea el CDN
     * con la versión del build como clave, y acá no hay versión que pasar —lo
     * que se quiere es justamente el último. Un borrador armado sobre un índice
     * cacheado de hace dos días anunciaría la semana pasada.
     */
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

  // El reloj se lee acá y entra como parámetro (`docs/05-patrones.md`): el módulo
  // puro no llama a `Date.now()`, así que sus tests no dependen de qué día es hoy.
  const boletin = useMemo(
    () =>
      carga.estado === 'listo'
        ? boletinSemanal(carga.indice, new Date(), mapaDeEtiquetas(carga.indice.opciones))
        : null,
    [carga],
  );

  if (carga.estado === 'cargando') {
    return <p className="p-8 text-sm text-tinta/65">Leyendo lo que hay publicado…</p>;
  }

  if (carga.estado === 'error') {
    return (
      <p role="alert" className={`${claseCaja} border-acento/30 bg-acento/5 text-acento`}>
        No pude leer lo que hay publicado en el sitio. Probá de nuevo en un rato: el borrador se
        arma con <code>/events.json</code>, que se rehace con cada build.
      </p>
    );
  }

  const generadoEn = new Date(carga.indice.generadoEn);

  return (
    <div className="flex flex-col gap-6">
      <p className={`${claseCaja} text-tinta/65`}>
        Esto se arma con lo que el sitio <strong>ya publica</strong>, del último build (
        {fechaCompleta(generadoEn)}, {hora(generadoEn)}). Una actividad que guardaste recién todavía
        no está acá: aparece cuando el sitio se rehace, que tarda unos minutos.
      </p>

      {LISTA_DE_CORREO === null && (
        <p className={`${claseCaja} border-amber-300 bg-amber-50 text-amber-900`}>
          <strong>La lista de correo todavía no existe</strong>, así que la sección para anotarse no
          se dibuja en <a href={RUTA_SUSCRIBIRSE}>/suscribirse</a> y no hay a quién mandarle esto.
          Los pasos para crearla están en la documentación de operación, en «El correo
          semanal».
        </p>
      )}

      {boletin === null ? (
        <p className={`${claseCaja} text-tinta/65`}>
          <strong>Esta semana no hay ningún encuentro publicado</strong>, así que no hay correo que
          mandar. Es lo que <a href={RUTA_SUSCRIBIRSE}>/suscribirse</a> promete: la semana que no
          hay nada que valga la pena, no sale.
        </p>
      ) : (
        <>
          <ParaCopiar
            etiqueta="Asunto"
            ayuda="Va en «Subject» de la campaña. Dice el número porque es lo que hace que se abra."
            texto={boletin.asunto}
            filas={1}
          />
          <ParaCopiar
            etiqueta="Vista previa"
            ayuda="El texto que se ve al lado del asunto en la bandeja, antes de abrir («Preview text»)."
            texto={boletin.preencabezado}
            filas={2}
          />

          <VistaPrevia boletin={boletin} />

          <ParaCopiar
            etiqueta="El cuerpo, en HTML"
            ayuda="Pegalo en un bloque de código de la campaña. Los estilos van adentro de cada etiqueta a propósito: Gmail borra las hojas de estilo."
            texto={htmlDelBoletin(boletin)}
            filas={16}
          />
          <ParaCopiar
            etiqueta="El cuerpo, en texto plano"
            ayuda="Va en la pestaña de texto plano. Si no se pega, Mailchimp arma una sola y le salen los links repetidos."
            texto={textoPlanoDelBoletin(boletin)}
            filas={16}
          />

          {/*
            Roadmap 4.1 — «el lunes de difusión»: el posteo de la semana y los
            recordatorios, en la misma pantalla que el correo. Todo sale del mismo
            borrador, o sea del índice publicado (D-801).
          */}
          <section className="flex flex-col gap-3 border-t border-borde pt-6">
            <h2 className="font-serif text-lg font-semibold">Para redes</h2>
            <ParaCopiar
              etiqueta="Posteo de la semana"
              ayuda={`«Esta semana en la agenda», con las mismas filas que el correo. Si no entra en los ${LIMITE_DEL_POSTEO} caracteres de Instagram, se corta al final y lo dice.`}
              texto={posteoDeLaSemana(boletin)}
              filas={12}
            />
            {/* Roadmap 4.3 — la misma semana, como imagen para el feed o la historia. */}
            <ImagenDeLaSemana boletin={boletin} />
            <h3 className="font-serif text-base font-semibold">Recordatorios, día por día</h3>
            <p className="text-xs text-tinta/65">
              Para publicar el día antes de cada encuentro. «Armar recordatorio» lee esa actividad y
              arma el mismo texto que da su formulario, con los arrobados.
            </p>
            {recordatoriosDeLaSemana(boletin).map((d) => (
              <div key={d.dia} className="flex flex-col gap-2">
                <h4 className="border-b border-borde pb-1 text-xs font-bold tracking-wider text-tinta/70 uppercase">
                  {d.rotulo}
                </h4>
                <ul className="flex flex-col gap-3">
                  {d.encuentros.map((e) => (
                    <Recordatorio
                      key={e.clave}
                      e={e}
                      idDe={(slug) => carga.indice.actividades.find((a) => a.slug === slug)?.id ?? null}
                      onEditar={onEditar}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <p className={`${claseCaja} text-tinta/65`}>
            Esto es un borrador: la curaduría es tuya. Sacá lo que no quieras, cambiá el orden,
            escribí arriba de todo lo que quieras contar. Lo que se arma solo es la parte aburrida —
            los horarios, los lugares y los links, que es donde se cuelan los errores.
          </p>
        </>
      )}
    </div>
  );
}
