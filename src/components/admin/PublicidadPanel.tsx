import { useEffect, useMemo, useState } from 'react';
import { useFormularioSucio } from '@/components/admin/useFormularioSucio';
import type { EdicionDePublicidad } from '@/components/admin/pantallas/vista';
import {
  Campo,
  claseBotonPrimario,
  claseBotonSecundario,
  claseInput,
} from '@/components/campos/Campo';
import {
  CampanaFormulario,
  TEXTO_ESTADO_CAMPANA,
  TEXTO_MODALIDAD,
} from '@/components/admin/publicidad/CampanaFormulario';
import { ReportePublicidad } from '@/components/admin/publicidad/ReportePublicidad';
import { OcupacionPublicidad } from '@/components/admin/publicidad/OcupacionPublicidad';
import { Pestanias } from '@/components/admin/Pestanias';
import { porVencer } from '@/lib/publicidad/ocupacion';
import { textoDeFallo } from '@/lib/fallosDelPanel';
import {
  TEXTO_ESTADO_DE_BANNER,
  aDate,
  anuncianteAForm,
  anuncianteVacio,
  diaArgentino,
  erroresDeAnunciante,
  estadoDeBanner,
  type EstadoDeBanner,
} from '@/lib/publicidad/modelo';
import {
  borrarAnunciante,
  crearAnunciante,
  guardarAnunciante,
  listarFichas,
  moverCampana,
  observarAnunciantes,
  observarCampanas,
  pausarBanner,
} from '@/lib/publicidad/datos';
import { slotPorId } from '@/lib/publicidad/slots';
import { DIRECTORIOS } from '@/lib/directorios';
import {
  COLECCIONES_DE_FICHA,
  type AnuncianteConId,
  type AnuncianteForm,
  type CampanaConId,
  type ColeccionDeFicha,
} from '@/types/publicidad';

/**
 * **La sección «Publicidad» del panel** — B-2231, D-1279. Solo del admin.
 *
 * Son **dos** vistas del router que montan este mismo componente: `publicidad`,
 * con sus pestañas, y `anuncio`, con el formulario de una campaña o de un
 * anunciante (B-2251). Hasta B-2251 era una sola y el formulario era estado
 * local, con la idea de que solo se salía por «Volver»; desde que el menú está
 * en todas las pantallas (B-2243) eso dejó de ser cierto, y lo cargado se perdía
 * sin el aviso de cambios sin guardar (B-35). Montar el mismo componente en las
 * dos es lo que mantiene la pestaña elegida y la suscripción al volver.
 *
 * Lee `/anunciantes` y `/campanas` con `onSnapshot`, como las pantallas de la
 * Guía: con dos admins mirando, lo que uno pausa se ve pausado en la pantalla
 * del otro.
 */

interface Props {
  usuario: { uid: string };
  /** El formulario abierto, o `null` con la bandeja a la vista (B-2251). */
  editando: EdicionDePublicidad | null;
  onAbrirFormulario: (e: EdicionDePublicidad) => void;
  /** Guardó o borró: vuelve a la bandeja sin preguntar. */
  onGuardado: () => void;
  /** «Cancelar»: pasa por el aviso de cambios sin guardar. */
  onCancelar: () => void;
}

type Pestania = 'campanas' | 'ocupacion' | 'anunciantes' | 'reportes';

const PESTANIAS_DE_PUBLICIDAD = [
  ['campanas', 'Campañas'],
  ['ocupacion', 'Ocupación'],
  ['anunciantes', 'Anunciantes'],
  ['reportes', 'Reportes'],
] as const satisfies readonly (readonly [Pestania, string])[];

const ESTILO_ESTADO_DE_BANNER: Record<EstadoDeBanner, string> = {
  'fuera-de-aire': 'bg-black/[0.05] text-tinta/70',
  pausada: 'bg-black/[0.05] text-tinta/70',
  programada: 'bg-sky-100 text-sky-900',
  vigente: 'bg-emerald-100 text-emerald-800',
  'vence-pronto': 'bg-amber-100 text-amber-900',
  vencida: 'bg-black/[0.05] text-tinta/70',
};

const fecha = (x: unknown): string => {
  const d = aDate(x as Date);
  if (!d) return '—';
  const [a, m, dia] = diaArgentino(d).split('-');
  return `${dia}/${m}/${a}`;
};

export function PublicidadPanel({
  usuario,
  editando,
  onAbrirFormulario,
  onGuardado,
  onCancelar,
}: Props) {
  const [pestania, setPestania] = useState<Pestania>('campanas');
  const [anunciantes, setAnunciantes] = useState<AnuncianteConId[]>([]);
  const [campanas, setCampanas] = useState<CampanaConId[]>([]);
  const [fallo, setFallo] = useState<string | null>(null);
  const [moviendo, setMoviendo] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => observarAnunciantes(setAnunciantes, (e) => setFallo(e.message)), []);
  useEffect(() => observarCampanas(setCampanas, (e) => setFallo(e.message)), []);
  // El estado calculado depende del reloj: con la pantalla abierta toda la
  // tarde, un banner que vence a la medianoche tiene que verse vencido.
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const porId = useMemo(() => new Map(anunciantes.map((a) => [a.id, a])), [anunciantes]);
  const ordenadas = useMemo(
    () =>
      [...campanas].sort(
        (a, b) =>
          Number(b.estado === 'activa') - Number(a.estado === 'activa') ||
          a.nombre.localeCompare(b.nombre, 'es'),
      ),
    [campanas],
  );
  const ordenados = useMemo(
    () => [...anunciantes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [anunciantes],
  );

  if (editando?.tipo === 'campana') {
    return (
      <CampanaFormulario
        uid={usuario.uid}
        inicial={editando.campana}
        anunciantes={ordenados}
        onGuardado={onGuardado}
        onCancelar={onCancelar}
      />
    );
  }
  if (editando?.tipo === 'anunciante') {
    return (
      <AnuncianteFormulario
        uid={usuario.uid}
        inicial={editando.anunciante}
        campanas={campanas.filter((c) => c.anuncianteId === editando.anunciante?.id).length}
        onGuardado={onGuardado}
        onCancelar={onCancelar}
      />
    );
  }

  const conMovimiento = async (clave: string, fn: () => Promise<unknown>) => {
    setMoviendo(clave);
    try {
      await fn();
      setFallo(null);
    } catch (e) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudo guardar el cambio' }));
    } finally {
      setMoviendo(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Pestanias
        etiqueta="Publicidad"
        pestanias={PESTANIAS_DE_PUBLICIDAD}
        actual={pestania}
        irA={setPestania}
      >
        {fallo && (
          <p
            role="alert"
            className="rounded-md border border-acento/30 bg-acento/5 px-3 py-2 text-sm text-acento"
          >
            {fallo}
          </p>
        )}

        {pestania === 'campanas' && (
          <section className="flex flex-col gap-3">
            <p className="text-xs text-tinta/65">
              Una campaña es el acuerdo con un anunciante; sus banners son las piezas que salen en el
              sitio. Solo sale lo de una campaña activa, entre sus fechas. Pausar o reanudar se ve en
              el sitio al rato, sin esperar nada más.
            </p>
            {porVencer(campanas, ahora).length > 0 && (
              <div
                role="status"
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
              >
                {porVencer(campanas, ahora).map(({ campana, banner }) => (
                  <p key={banner.id}>
                    «{banner.alt}» de {campana.nombre} vence el {fecha(banner.hasta)}.
                  </p>
                ))}
              </div>
            )}
            <div>
              <button
                type="button"
                disabled={anunciantes.length === 0}
                onClick={() => onAbrirFormulario({ tipo: 'campana' })}
                className={claseBotonPrimario}
              >
                Cargar una campaña
              </button>
              {anunciantes.length === 0 && (
                <span className="ml-2 text-xs text-tinta/65">
                  Primero cargá un anunciante, en la otra pestaña.
                </span>
              )}
            </div>

            {ordenadas.length === 0 && !fallo && (
              <p className="rounded-md border border-dashed border-borde px-3 py-8 text-center text-sm text-tinta/65">
                Todavía no hay ninguna campaña.
              </p>
            )}

            <ul className="flex flex-col gap-3">
              {ordenadas.map((c) => (
                <li key={c.id} className="rounded-md border border-borde bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-serif font-semibold">{c.nombre}</p>
                      <p className="text-xs text-tinta/65">
                        {porId.get(c.anuncianteId)?.nombre ?? 'Anunciante borrado'}
                        {' · '}
                        {TEXTO_MODALIDAD[c.modalidad] ?? c.modalidad}
                        {' · '}
                        {c.creatividades.length === 1
                          ? '1 banner'
                          : `${c.creatividades.length} banners`}
                      </p>
                    </div>
                    <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-xs">
                      {TEXTO_ESTADO_CAMPANA[c.estado] ?? c.estado}
                    </span>
                  </div>

                  {c.creatividades.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {c.creatividades.map((k) => {
                        const estado = estadoDeBanner(k, c.estado, ahora);
                        return (
                          <li
                            key={k.id}
                            className="flex flex-wrap items-center gap-2 border-t border-borde pt-1.5 text-xs"
                          >
                            {k.compacta && (
                              <img
                                src={k.compacta.url}
                                alt=""
                                width={48}
                                height={36}
                                className="h-9 w-12 object-cover"
                              />
                            )}
                            <span className="min-w-0 flex-1">
                              {k.slots.map((s) => slotPorId(s)?.nombre ?? s).join(', ')}
                              {' · '}
                              {fecha(k.desde)} al {fecha(k.hasta)}
                              {' · peso '}
                              {k.peso}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 ${ESTILO_ESTADO_DE_BANNER[estado]}`}
                            >
                              {TEXTO_ESTADO_DE_BANNER[estado]}
                            </span>
                            <button
                              type="button"
                              disabled={moviendo === k.id}
                              onClick={() =>
                                void conMovimiento(k.id, () =>
                                  pausarBanner(c, k.id, !k.pausada, usuario.uid),
                                )
                              }
                              className="rounded border border-borde px-2 py-0.5 disabled:opacity-50"
                            >
                              {k.pausada ? 'Reanudar' : 'Pausar'}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onAbrirFormulario({ tipo: 'campana', campana: c })}
                      className={claseBotonSecundario}
                    >
                      Abrir
                    </button>
                    {(c.estado === 'activa' || c.estado === 'pausada') && (
                      <button
                        type="button"
                        disabled={moviendo === c.id}
                        onClick={() =>
                          void conMovimiento(c.id, () =>
                            moverCampana(
                              c.id,
                              c.estado === 'activa' ? 'pausada' : 'activa',
                              usuario.uid,
                            ),
                          )
                        }
                        className={`${claseBotonSecundario} disabled:opacity-50`}
                      >
                        {c.estado === 'activa' ? 'Pausar la campaña' : 'Reanudar la campaña'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {pestania === 'ocupacion' && <OcupacionPublicidad campanas={campanas} />}

        {pestania === 'reportes' && (
          <ReportePublicidad anunciantes={ordenados} campanas={campanas} />
        )}

        {pestania === 'anunciantes' && (
          <section className="flex flex-col gap-3">
            <p className="text-xs text-tinta/65">
              Quién compra o canjea un espacio. Nada de esto sale en el sitio: ni el nombre, ni el
              contacto, ni lo que se acordó.
            </p>
            <div>
              <button
                type="button"
                onClick={() => onAbrirFormulario({ tipo: 'anunciante' })}
                className={claseBotonPrimario}
              >
                Cargar un anunciante
              </button>
            </div>
            {ordenados.length === 0 && !fallo && (
              <p className="rounded-md border border-dashed border-borde px-3 py-8 text-center text-sm text-tinta/65">
                Todavía no hay ningún anunciante.
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {ordenados.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-borde bg-white px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-serif font-semibold">{a.nombre}</p>
                    <p className="text-xs text-tinta/65">
                      {a.rubro || 'Sin rubro'}
                      {a.fichaGuia ? ' · con ficha en Espacios' : ''}
                      {' · '}
                      {campanas.filter((c) => c.anuncianteId === a.id).length} campañas
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAbrirFormulario({ tipo: 'anunciante', anunciante: a })}
                    className={claseBotonSecundario}
                  >
                    Abrir
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Pestanias>
    </div>
  );
}

/** B-2241 — el nombre de cada colección sale del registro de directorios. */
const TEXTO_COLECCION = Object.fromEntries(
  DIRECTORIOS.map((d) => [d.id, d.tituloCorto]),
) as Record<ColeccionDeFicha, string>;

function AnuncianteFormulario({
  uid,
  inicial,
  campanas,
  onGuardado,
  onCancelar,
}: {
  uid: string;
  inicial?: AnuncianteConId;
  campanas: number;
  onGuardado: () => void;
  onCancelar: () => void;
}) {
  const [f, setF] = useState<AnuncianteForm>(() =>
    inicial ? anuncianteAForm(inicial) : anuncianteVacio(),
  );
  // B-2251 — sin esto, ninguna salida avisaba de lo cargado (B-35).
  useFormularioSucio(f);
  const [intento, setIntento] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [fichas, setFichas] = useState<{ id: string; nombre: string }[]>([]);
  const errores = erroresDeAnunciante(f);
  const ver = (e?: string) => (intento ? e : undefined);
  const set = <K extends keyof AnuncianteForm>(k: K, v: AnuncianteForm[K]) =>
    setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!f.fichaColeccion) return setFichas([]);
    let vivo = true;
    listarFichas(f.fichaColeccion)
      .then((xs) => vivo && setFichas(xs))
      .catch((e) => vivo && setFallo(textoDeFallo(e, { respaldo: 'No se pudieron leer las fichas' })));
    return () => {
      vivo = false;
    };
  }, [f.fichaColeccion]);

  const guardar = async () => {
    setIntento(true);
    if (Object.keys(errores).length > 0) return;
    setGuardando(true);
    try {
      if (inicial) await guardarAnunciante(inicial.id, f, uid);
      else await crearAnunciante(f, uid);
      onGuardado();
    } catch (e) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudo guardar el anunciante' }));
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    if (!inicial) return;
    if (campanas > 0) {
      setFallo('Tiene campañas cargadas: borralas o pasalas a otro anunciante antes.');
      return;
    }
    if (!confirm(`¿Borrar a «${inicial.nombre}»? No se recupera.`)) return;
    try {
      await borrarAnunciante(inicial.id);
      onGuardado();
    } catch (e) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudo borrar el anunciante' }));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-serif text-lg font-semibold">
        {inicial ? inicial.nombre : 'Anunciante nuevo'}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Nombre" htmlFor="anu-nombre" requerido error={ver(errores.nombre)}>
          <input id="anu-nombre" className={claseInput} value={f.nombre}
            onChange={(e) => set('nombre', e.target.value)} />
        </Campo>
        <Campo label="Rubro" htmlFor="anu-rubro" error={ver(errores.rubro)}
          ayuda="Librería, café, editorial…">
          <input id="anu-rubro" className={claseInput} value={f.rubro}
            onChange={(e) => set('rubro', e.target.value)} />
        </Campo>
        <Campo label="Contacto" htmlFor="anu-contacto" error={ver(errores.contacto)}
          ayuda="Mail, teléfono, a quién hablarle. Es interno.">
          <input id="anu-contacto" className={claseInput} value={f.contacto}
            onChange={(e) => set('contacto', e.target.value)} />
        </Campo>
        <Campo label="Su ficha en Espacios" htmlFor="anu-ficha" error={ver(errores.fichaId)}
          ayuda="Si tiene. Con ficha no puede salir en el mapa de Leer cerca.">
          <div className="flex gap-2">
            <select id="anu-ficha" className={claseInput} value={f.fichaColeccion}
              onChange={(e) =>
                setF((x) => ({ ...x, fichaColeccion: e.target.value as ColeccionDeFicha | '', fichaId: '' }))
              }>
              <option value="">No tiene</option>
              {COLECCIONES_DE_FICHA.map((c) => (
                <option key={c} value={c}>{TEXTO_COLECCION[c]}</option>
              ))}
            </select>
            {f.fichaColeccion && (
              <select aria-label="Ficha" className={claseInput} value={f.fichaId}
                onChange={(e) => set('fichaId', e.target.value)}>
                <option value="">Elegí…</option>
                {fichas.map((x) => (
                  <option key={x.id} value={x.id}>{x.nombre}</option>
                ))}
              </select>
            )}
          </div>
        </Campo>
        <Campo label="Notas" htmlFor="anu-notas" className="sm:col-span-2" error={ver(errores.notas)}>
          <textarea id="anu-notas" rows={3} className={claseInput} value={f.notas}
            onChange={(e) => set('notas', e.target.value)} />
        </Campo>
      </div>
      {fallo && (
        <p role="alert" className="rounded-md border border-acento/30 bg-acento/5 px-3 py-2 text-sm text-acento">
          {fallo}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={guardando} onClick={() => void guardar()} className={claseBotonPrimario}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onCancelar} className={claseBotonSecundario}>Cancelar</button>
        {inicial && (
          <button type="button" onClick={() => void borrar()} className={`${claseBotonSecundario} ml-auto`}>
            Borrar
          </button>
        )}
      </div>
    </div>
  );
}
