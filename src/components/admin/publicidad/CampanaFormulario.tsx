import { useMemo, useState } from 'react';
import { useFormularioSucio } from '@/components/admin/useFormularioSucio';
import { irAlPrimerError, textoDeFaltantes } from '@/components/publico/primerError';
import {
  Campo,
  claseBotonPrimario,
  claseBotonSecundario,
  claseInput,
} from '@/components/campos/Campo';
import { textoDeFallo } from '@/lib/fallosDelPanel';
import { MENSAJE_PESTANIA_VIEJA, esFalloDeCarga } from '@/lib/carga-diferida';
import { nuevaImagenId } from '@/lib/imagenes';
import {
  campanaAForm,
  campanaVacia,
  creatividadVacia,
  diaArgentino,
  erroresDeCampana,
  motivoDeProporcion,
  nuevaCreatividadId,
  piezaDeSubida,
  sinErrores,
  slotsOfrecibles,
  type TipoDePieza,
} from '@/lib/publicidad/modelo';
import { borrarCampana, crearCampana, guardarCampana } from '@/lib/publicidad/datos';
import { slotPorId } from '@/lib/publicidad/slots';
import { useOpciones } from '@/components/admin/useOpciones';
import { MarcoDeBanner } from '@/components/admin/publicidad/MarcoDeBanner';
import {
  ESTADOS_DE_CAMPANA,
  MODALIDADES_DE_CAMPANA,
  type AnuncianteConId,
  type CampanaConId,
  type CampanaForm,
  type CreatividadForm,
  type EstadoDeCampana,
  type ModalidadDeCampana,
} from '@/types/publicidad';

/**
 * **El formulario de una campaña, con sus banners** — B-2231, D-1279.
 *
 * Los banners son filas embebidas, como las sesiones de una actividad: se
 * agregan, se duplican y se quitan, y cada una nace con su `ban_<uuid>` (trampa
 * 2). Las dos piezas suben por `subir-imagen.ts`, que es el que saca el EXIF; acá
 * se mira además que tengan la forma de `MEDIDA_ANCHA`/`MEDIDA_COMPACTA`.
 */

export const TEXTO_MODALIDAD: Record<ModalidadDeCampana, string> = {
  venta: 'Venta',
  canje: 'Canje',
  cortesia: 'Cortesía',
};

export const TEXTO_ESTADO_CAMPANA: Record<EstadoDeCampana, string> = {
  propuesta: 'Propuesta',
  reservada: 'Reservada',
  activa: 'Activa',
  pausada: 'Pausada',
  terminada: 'Terminada',
  cancelada: 'Cancelada',
};

interface Props {
  uid: string;
  inicial?: CampanaConId;
  anunciantes: AnuncianteConId[];
  /** Guardó o borró: vuelve a la bandeja sin preguntar. */
  onGuardado: () => void;
  /** «Cancelar»: pasa por el aviso de cambios sin guardar (B-2251). */
  onCancelar: () => void;
}

/**
 * **Elegir barrios o ciudades de la lista** — B-2243. Los elegidos se ven como
 * chips con «Quitar»; el desplegable ofrece los que faltan, con su nombre y no
 * con su slug. Lo que se guarda sigue siendo el slug, que es lo que el sitio
 * compara.
 */
function SelectorDeZonas({
  id,
  campo,
  titulo,
  vacio,
  elegidos,
  onCambio,
}: {
  id: string;
  campo: 'barrio' | 'ciudad';
  titulo: string;
  vacio: string;
  elegidos: readonly string[];
  onCambio: (slugs: string[]) => void;
}) {
  const { valores } = useOpciones(campo);
  const etiqueta = (slug: string) => valores.find((v) => v.slug === slug)?.label ?? slug;
  const disponibles = valores.filter((v) => !elegidos.includes(v.slug));
  return (
    <Campo label={titulo} htmlFor={id} ayuda={elegidos.length === 0 ? vacio : undefined}>
      {elegidos.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`${titulo}: elegidos`}>
          {elegidos.map((slug) => (
            <li
              key={slug}
              className="flex items-center gap-1 rounded-full border border-borde bg-white px-3 py-1 text-xs"
            >
              {etiqueta(slug)}
              <button
                type="button"
                className="rounded px-1 text-tinta/70 hover:text-acento"
                aria-label={`Quitar ${etiqueta(slug)}`}
                onClick={() => onCambio(elegidos.filter((x) => x !== slug))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <select
        id={id}
        className={claseInput}
        value=""
        onChange={(e) => {
          if (e.target.value) onCambio([...elegidos, e.target.value]);
        }}
      >
        <option value="">{campo === 'barrio' ? 'Sumar un barrio…' : 'Sumar una ciudad…'}</option>
        {disponibles.map((v) => (
          <option key={v.slug} value={v.slug}>
            {v.label}
          </option>
        ))}
      </select>
    </Campo>
  );
}

export function CampanaFormulario({ uid, inicial, anunciantes, onGuardado, onCancelar }: Props) {
  const [f, setF] = useState<CampanaForm>(() => (inicial ? campanaAForm(inicial) : campanaVacia()));
  // B-2251 — sin esto, ninguna salida avisaba de lo cargado (B-35).
  useFormularioSucio(f);
  const [intento, setIntento] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const anunciante = anunciantes.find((a) => a.id === f.anuncianteId) ?? null;
  const errores = useMemo(() => erroresDeCampana(f, anunciante), [f, anunciante]);
  const ver = (e?: string) => (intento ? e : undefined);

  const set = <K extends keyof CampanaForm>(k: K, v: CampanaForm[K]) => setF((x) => ({ ...x, [k]: v }));
  const setBanner = (id: string, cambio: Partial<CreatividadForm>) =>
    setF((x) => ({
      ...x,
      creatividades: x.creatividades.map((c) => (c.id === id ? { ...c, ...cambio } : c)),
    }));

  const guardar = async () => {
    setIntento(true);
    if (!sinErrores(errores)) {
      setFallo('Hay campos para corregir: están marcados abajo.');
      // Como los formularios públicos (B-2243): nombrar lo que falta y llevar al
      // primero. Después del render, que es cuando los campos ya están marcados.
      setTimeout(() => setFallo(textoDeFaltantes(irAlPrimerError(document.body))), 0);
      return;
    }
    setGuardando(true);
    try {
      if (inicial) await guardarCampana(inicial.id, f, uid);
      else await crearCampana(f, uid);
      onGuardado();
    } catch (e) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudo guardar la campaña' }));
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    if (!inicial) return;
    if (!confirm(`¿Borrar «${inicial.nombre}»? Se borran también sus banners, y no se recupera.`))
      return;
    try {
      await borrarCampana(inicial.id);
      onGuardado();
    } catch (e) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudo borrar la campaña' }));
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-serif text-lg font-semibold">
        {inicial ? inicial.nombre : 'Campaña nueva'}
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Nombre" htmlFor="cam-nombre" requerido error={ver(errores.campos.nombre)}
          ayuda={
            inicial
              ? `Para reconocerla en el panel; no se ve en el sitio. En los links va como «${inicial.slug}».`
              : 'Para reconocerla en el panel; no se ve en el sitio. Los links llevan un código propio.'
          }>
          <input id="cam-nombre" className={claseInput} value={f.nombre}
            onChange={(e) => set('nombre', e.target.value)} />
        </Campo>
        <Campo label="Anunciante" htmlFor="cam-anunciante" requerido
          error={ver(errores.campos.anuncianteId)}>
          <select id="cam-anunciante" className={claseInput} value={f.anuncianteId}
            onChange={(e) => set('anuncianteId', e.target.value)}>
            <option value="">Elegí…</option>
            {anunciantes.map((a) => (
              <option key={a.id} value={a.id}>{a.nombre}</option>
            ))}
          </select>
        </Campo>
        <Campo label="Modalidad" htmlFor="cam-modalidad">
          <select id="cam-modalidad" className={claseInput} value={f.modalidad}
            onChange={(e) => set('modalidad', e.target.value as ModalidadDeCampana)}>
            {MODALIDADES_DE_CAMPANA.map((m) => (
              <option key={m} value={m}>{TEXTO_MODALIDAD[m]}</option>
            ))}
          </select>
        </Campo>
        <Campo label="Estado" htmlFor="cam-estado" error={ver(errores.campos.estado)}
          ayuda="Solo una campaña activa sale en el sitio. Reservada ocupa lugar en la grilla.">
          <select id="cam-estado" className={claseInput} value={f.estado}
            onChange={(e) => set('estado', e.target.value as EstadoDeCampana)}>
            {ESTADOS_DE_CAMPANA.map((s) => (
              <option key={s} value={s}>{TEXTO_ESTADO_CAMPANA[s]}</option>
            ))}
          </select>
        </Campo>
        {f.modalidad === 'venta' && (
          <Campo label="Monto (ARS)" htmlFor="cam-monto" error={ver(errores.campos.montoArs)}>
            <input id="cam-monto" inputMode="decimal" className={claseInput} value={f.montoArs}
              onChange={(e) => set('montoArs', e.target.value)} />
          </Campo>
        )}
        {f.modalidad === 'canje' && (
          <>
            <Campo label="Valor de referencia (ARS)" htmlFor="cam-ref"
              error={ver(errores.campos.referenciaArs)}
              ayuda="Cuánto vale lo canjeado, para comparar campañas.">
              <input id="cam-ref" inputMode="decimal" className={claseInput} value={f.referenciaArs}
                onChange={(e) => set('referenciaArs', e.target.value)} />
            </Campo>
            <Campo label="Qué se recibe a cambio" htmlFor="cam-contra" requerido
              error={ver(errores.campos.contraprestacion)}>
              <input id="cam-contra" className={claseInput} value={f.contraprestacion}
                onChange={(e) => set('contraprestacion', e.target.value)} />
            </Campo>
          </>
        )}
        {f.modalidad !== 'cortesia' && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.cumplida}
              onChange={(e) => set('cumplida', e.target.checked)} />
            {f.modalidad === 'venta' ? 'Ya se cobró' : 'Ya se recibió el canje'}
          </label>
        )}
        <Campo label="Notas internas" htmlFor="cam-notas" className="sm:col-span-2"
          error={ver(errores.campos.notas)}>
          <textarea id="cam-notas" rows={2} className={claseInput} value={f.notas}
            onChange={(e) => set('notas', e.target.value)} />
        </Campo>
      </div>

      <section className="flex flex-col gap-3">
        <h3 className="font-serif text-base font-semibold">Banners</h3>
        {intento && errores.campos.creatividades && (
          <p role="alert" className="text-xs font-medium text-acento">{errores.campos.creatividades}</p>
        )}
        {f.creatividades.map((c) => (
          <EditorDeBanner
            key={c.id}
            banner={c}
            anunciante={anunciante}
            errores={intento ? (errores.creatividades[c.id] ?? {}) : {}}
            onCambio={(cambio) => setBanner(c.id, cambio)}
            onDuplicar={() =>
              setF((x) => ({
                ...x,
                creatividades: [...x.creatividades, { ...c, id: nuevaCreatividadId() }],
              }))
            }
            onQuitar={() =>
              setF((x) => ({ ...x, creatividades: x.creatividades.filter((k) => k.id !== c.id) }))
            }
          />
        ))}
        <div>
          <button type="button" className={claseBotonSecundario}
            onClick={() =>
              setF((x) => ({
                ...x,
                creatividades: [...x.creatividades, creatividadVacia(diaArgentino(new Date()))],
              }))
            }>
            Agregar un banner
          </button>
        </div>
      </section>

      {fallo && (
        <p role="alert" className="rounded-md border border-acento/30 bg-acento/5 px-3 py-2 text-sm text-acento">
          {fallo}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={guardando} onClick={() => void guardar()}
          className={claseBotonPrimario}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onCancelar} className={claseBotonSecundario}>
          Cancelar
        </button>
        {inicial && (
          <button type="button" onClick={() => void borrar()} className={`${claseBotonSecundario} ml-auto`}>
            Borrar la campaña
          </button>
        )}
      </div>
    </div>
  );
}

interface PropsBanner {
  banner: CreatividadForm;
  anunciante: AnuncianteConId | null;
  errores: Partial<Record<keyof CreatividadForm, string>>;
  onCambio: (c: Partial<CreatividadForm>) => void;
  onDuplicar: () => void;
  onQuitar: () => void;
}

function EditorDeBanner({ banner: c, anunciante, errores, onCambio, onDuplicar, onQuitar }: PropsBanner) {
  const [subiendo, setSubiendo] = useState<TipoDePieza | null>(null);
  const [falloSubida, setFalloSubida] = useState<string | null>(null);
  const [vista, setVista] = useState<'escritorio' | 'telefono'>('escritorio');
  const ofrecibles = slotsOfrecibles(anunciante);
  const conSegmento = (eje: 'barrio' | 'ciudad') =>
    c.slots.some((s) => slotPorId(s)?.segmento === eje);

  const subir = async (tipo: TipoDePieza, archivo: File | undefined) => {
    // B-2242 — una subida a la vez, pero sin `disabled`: deshabilitar el campo que
    // tiene el foco lo tira al `body` y quien usa teclado tiene que volver a buscarlo.
    if (!archivo || subiendo !== null) return;
    setSubiendo(tipo);
    setFalloSubida(null);
    try {
      let subirImagen: typeof import('@/lib/subir-imagen').subirImagen;
      try {
        ({ subirImagen } = await import('@/lib/subir-imagen'));
      } catch (e) {
        if (!esFalloDeCarga(e)) throw e;
        setFalloSubida(MENSAJE_PESTANIA_VIEJA);
        return;
      }
      const { imagen } = await subirImagen(archivo, nuevaImagenId());
      const pieza = piezaDeSubida(imagen);
      const motivo = motivoDeProporcion(pieza, tipo);
      if (motivo) {
        setFalloSubida(motivo);
        return;
      }
      onCambio({ [tipo]: pieza });
    } catch (e) {
      setFalloSubida(e instanceof Error ? e.message : 'No se pudo subir la imagen.');
    } finally {
      setSubiendo(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-md border border-borde bg-white p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Dónde sale" htmlFor={`${c.id}-slots`} comoGrupo requerido error={errores.slots}>
          {ofrecibles.map((s) => (
            <label key={s.id} className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={c.slots.includes(s.id)}
                onChange={(e) =>
                  onCambio({
                    slots: e.target.checked ? [...c.slots, s.id] : c.slots.filter((x) => x !== s.id),
                  })
                } />
              <span>
                {s.nombre}
                <span className="block text-xs text-tinta/65">{s.descripcion}</span>
              </span>
            </label>
          ))}
        </Campo>
        <div className="flex flex-col gap-3">
          {/*
            B-2243 — se eligen de la lista de barrios y ciudades, no se tipean
            slugs: «villa-crespo» escrito a mano con un error no recortaba nada
            y no avisaba.
          */}
          {conSegmento('barrio') && (
            <SelectorDeZonas
              id={`${c.id}-barrios`}
              campo="barrio"
              titulo="Solo en estos barrios"
              vacio="Ninguno elegido: sale en todos los barrios."
              elegidos={c.segmentoBarrio}
              onCambio={(segmentoBarrio) => onCambio({ segmentoBarrio })}
            />
          )}
          {conSegmento('ciudad') && (
            <SelectorDeZonas
              id={`${c.id}-ciudades`}
              campo="ciudad"
              titulo="Solo en estas ciudades"
              vacio="Ninguna elegida: sale en todas las ciudades."
              elegidos={c.segmentoCiudad}
              onCambio={(segmentoCiudad) => onCambio({ segmentoCiudad })}
            />
          )}
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Desde" htmlFor={`${c.id}-desde`} requerido error={errores.desde}
              ayuda="Hasta 30 días antes ya viaja en el archivo público del sitio, aunque no se vea.">
              <input id={`${c.id}-desde`} type="date" className={claseInput} value={c.desde}
                onChange={(e) => onCambio({ desde: e.target.value })} />
            </Campo>
            <Campo label="Hasta (inclusive)" htmlFor={`${c.id}-hasta`} requerido error={errores.hasta}>
              <input id={`${c.id}-hasta`} type="date" className={claseInput} value={c.hasta}
                onChange={(e) => onCambio({ hasta: e.target.value })} />
            </Campo>
          </div>
          <Campo label="Peso en la rotación (1 a 10)" htmlFor={`${c.id}-peso`} error={errores.peso}
            ayuda="Con dos banners en el mismo lugar, uno de peso 6 sale el doble que uno de 3.">
            <input id={`${c.id}-peso`} type="number" min={1} max={10} className={claseInput}
              value={c.peso} onChange={(e) => onCambio({ peso: Number(e.target.value) })} />
          </Campo>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Campo label="Link" htmlFor={`${c.id}-link`} requerido error={errores.link}>
          <input id={`${c.id}-link`} type="url" className={claseInput} value={c.link}
            placeholder="https://…" onChange={(e) => onCambio({ link: e.target.value })} />
        </Campo>
        <Campo label="Texto alternativo" htmlFor={`${c.id}-alt`} requerido error={errores.alt}
          ayuda="Lo que se lee en la imagen, para quien no la ve.">
          <input id={`${c.id}-alt`} className={claseInput} value={c.alt}
            onChange={(e) => onCambio({ alt: e.target.value })} />
        </Campo>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={c.utm} onChange={(e) => onCambio({ utm: e.target.checked })} />
          Sumarle al link la marca del sitio (UTM), para que el anunciante vea las visitas
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={c.pausada}
            onChange={(e) => onCambio({ pausada: e.target.checked })} />
          Pausado
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(['ancha', 'compacta'] as const).map((tipo) => (
          <Campo key={tipo} htmlFor={`${c.id}-${tipo}`} requerido error={errores[tipo]}
            label={tipo === 'ancha' ? 'Imagen para computadora (2400×600)' : 'Imagen para teléfono (1200×900)'}
            ayuda="JPG o PNG. Se le sacan los datos ocultos al subirla.">
            <input id={`${c.id}-${tipo}`} type="file" accept="image/jpeg,image/png"
              aria-disabled={subiendo !== null || undefined}
              onChange={(e) => void subir(tipo, e.target.files?.[0])} />
            {/* B-2242 — se anuncia: quien usa lector no ve aparecer el texto. */}
            <p aria-live="polite" className="text-xs text-tinta/65 empty:hidden">
              {subiendo === tipo
                ? 'Subiendo…'
                : c[tipo]
                  ? `Cargada: ${c[tipo]!.ancho}×${c[tipo]!.alto}`
                  : ''}
            </p>
          </Campo>
        ))}
      </div>
      {falloSubida && (
        <p role="alert" className="text-xs font-medium text-acento">{falloSubida}</p>
      )}

      {(c.ancha || c.compacta) && (
        <div className="flex flex-col gap-2">
          {/* B-2242 — un grupo con nombre, y botones con el blanco táctil de 44px. */}
          <div role="group" aria-label="Vista previa" className="flex items-center gap-2 text-xs">
            <span aria-hidden="true">Vista previa:</span>
            {(['escritorio', 'telefono'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={vista === v}
                onClick={() => setVista(v)}
                className={`min-h-touch rounded px-3 ${vista === v ? 'bg-tinta text-white' : 'border border-borde'}`}>
                {v === 'escritorio' ? 'Computadora' : 'Teléfono'}
              </button>
            ))}
          </div>
          <div className={vista === 'telefono' ? 'w-[360px] max-w-full' : 'w-full'}>
            <MarcoDeBanner
              pieza={vista === 'telefono' ? c.compacta : c.ancha}
              alt={c.alt}
            />
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={onDuplicar} className={claseBotonSecundario}>Duplicar</button>
        <button type="button" onClick={onQuitar} className={claseBotonSecundario}>Quitar</button>
      </div>
    </div>
  );
}
