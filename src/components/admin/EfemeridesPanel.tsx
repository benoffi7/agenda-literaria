import { useEffect, useMemo, useRef, useState } from 'react';
import { claseBotonPrimario, claseBotonSecundario } from '@/components/campos/Campo';
import { EfemerideFormulario } from '@/components/admin/EfemerideFormulario';
import { medirFuncion } from '@/lib/analytics';
import { textoDeFallo } from '@/lib/fallosDelPanel';
import { fechaDeEfemeride, ordenDelAnio, publicadasSinPagina } from '@/lib/efemeridePublica';
import { filtrarEfemerides, slugDeEfemerideBloqueado } from '@/lib/efemeride-schema';
import { MESES } from '@/lib/meses';
import { PlacaDeEfemeride } from '@/components/admin/placa/PlacaDeEfemeride';
import { moverEfemeride, observarEfemerides, slugPublicable } from '@/lib/efemerides';
import { rutaDeEfemeride } from '@/lib/rutasPublicas';
import type { EfemerideConId, EstadoEfemeride } from '@/types/efemeride';
import { TIMEZONE } from '@calendario';

/**
 * **La pantalla de efemérides del panel** — B-959.
 *
 * Listar, crear, editar, publicar, despublicar y borrar. **No es una bandeja**
 * como las de la Guía (`DirectorioPanel`): acá nadie de afuera propone nada, así
 * que no hay «espera decisión» ni «descartada». Es la lista del año, ordenada
 * por mes y día, con el estado de cada una a la vista.
 *
 * Desde B-2225 se filtra por mes —arranca en el de hoy— y por texto, y cada fila
 * arma su placa para Instagram.
 *
 * Mismo reparto que `BibliotecasPanel`: el alta y la edición viven acá adentro
 * para no perder la suscripción a la colección al abrir el formulario, y son
 * **dos vistas del router** (`efemerides` / `efemeride`) para que salir con
 * cambios sin guardar pregunte (B-35, `salida-del-panel.ts`).
 */
interface Props {
  usuario: { uid: string };
  onAbrirFormulario: (efemeride?: EfemerideConId) => void;
  /** La que se está editando, o `'nueva'`. `null` = la lista. */
  editando: EfemerideConId | 'nueva' | null;
  /** Guardó. Separado de `onCancelar` por el mismo motivo que en la Guía (B-35). */
  onGuardado: () => void;
  onCancelar: () => void;
}

const TEXTO_ESTADO: Record<EstadoEfemeride, string> = {
  borrador: 'borrador',
  publicado: 'en el sitio',
};

const ESTILO_ESTADO: Record<EstadoEfemeride, string> = {
  borrador: 'bg-amber-100 text-amber-800',
  publicado: 'bg-emerald-100 text-emerald-800',
};

/** 1–12: el mes de hoy en la zona del proyecto. */
const mesDeHoy = (): number =>
  Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, month: 'numeric' }).format(new Date()),
  );

export function EfemeridesPanel({
  usuario,
  onAbrirFormulario,
  editando,
  onGuardado,
  onCancelar,
}: Props) {
  const [efemerides, setEfemerides] = useState<EfemerideConId[]>([]);
  const [fallo, setFallo] = useState<string | null>(null);
  const [moviendo, setMoviendo] = useState<string | null>(null);
  // El mes de hoy en Buenos Aires: es el que se va a querer publicar.
  const [mes, setMes] = useState<number | null>(() => mesDeHoy());
  const [texto, setTexto] = useState('');
  const [conPlaca, setConPlaca] = useState<string | null>(null);

  /*
   * `efemerides-abrir` con cuántas hay publicadas, adentro del primer snapshot y
   * no en un efecto de montaje —ése mediría antes de que Firestore conteste—.
   * Un entero y nada más: ni un título.
   */
  const medido = useRef(false);

  useEffect(
    () =>
      observarEfemerides(
        (es) => {
          setEfemerides(es);
          if (!medido.current) {
            medido.current = true;
            medirFuncion(
              'efemerides-abrir',
              undefined,
              es.filter((e) => e.estado === 'publicado').length,
            );
          }
        },
        (e) => setFallo(e.message),
      ),
    [],
  );

  const ordenadas = useMemo(() => [...efemerides].sort(ordenDelAnio), [efemerides]);
  const visibles = useMemo(
    () => filtrarEfemerides(ordenadas, { mes, texto }),
    [ordenadas, mes, texto],
  );

  /*
   * B-1943 — la guarda de publicación lee sin transacción, así que dos admins
   * que publican a la vez con el mismo link pasan los dos, y el build deja una
   * sola página. Con el mismo criterio que el build, esto nombra la que se queda
   * afuera. La lista está suscripta, así que el aviso aparece solo en las dos
   * pantallas.
   */
  const sinPagina = useMemo(
    () => publicadasSinPagina(efemerides.filter((e) => e.estado === 'publicado')),
    [efemerides],
  );

  if (editando) {
    return (
      <EfemerideFormulario
        uid={usuario.uid}
        inicial={editando === 'nueva' ? undefined : editando}
        onGuardado={onGuardado}
        onCancelar={onCancelar}
      />
    );
  }

  const mover = async (e: EfemerideConId, estado: EstadoEfemeride) => {
    setMoviendo(e.id);
    try {
      if (estado === 'publicado' && !(await slugPublicable(e.slug, e.id))) {
        setFallo(
          `El link «${e.slug}» ya es de otra efeméride publicada. Abrí ésta, cambiale el link y volvé a publicarla.`,
        );
        return;
      }
      await moverEfemeride(e.id, usuario.uid, estado);
      setFallo(null);
    } catch (err: unknown) {
      setFallo(textoDeFallo(err, { respaldo: 'No se pudo cambiar el estado de la efeméride' }));
    } finally {
      setMoviendo(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <button type="button" onClick={() => onAbrirFormulario()} className={claseBotonPrimario}>
          Cargar una efeméride
        </button>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-serif text-base font-semibold">Efemérides</h2>
        <p className="text-xs text-tinta/65">
          Una efeméride en borrador no está en el sitio. Publicarla la suma a la sección
          Efemérides y, el día que corresponde, al renglón de la home —en la próxima actualización del sitio, en unos minutos—. No
          va al calendario público.
        </p>

        {fallo && (
          <p
            role="alert"
            className="rounded-md border border-acento/30 bg-acento/5 px-3 py-2 text-sm text-acento"
          >
            {fallo}
          </p>
        )}

        {sinPagina.length > 0 && (
          <div
            role="status"
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            {sinPagina.map(({ perdida, ganadora }) => (
              <p key={perdida.id}>
                «{perdida.titulo}» está publicada pero no tiene página: su link{' '}
                {rutaDeEfemeride(perdida.slug)} también es de «{ganadora.titulo}», que es la que
                queda en el sitio. Despublicá una de las dos.
              </p>
            ))}
          </div>
        )}

        {ordenadas.length > 0 && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex flex-col gap-1 text-xs text-tinta/65">
              Mes
              <select
                value={mes ?? ''}
                onChange={(ev) => setMes(ev.target.value ? Number(ev.target.value) : null)}
                className="rounded-md border border-borde bg-white px-2 py-1.5 text-sm text-tinta"
              >
                <option value="">Todo el año</option>
                {MESES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m[0]!.toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-1 flex-col gap-1 text-xs text-tinta/65">
              Buscar
              <input
                type="search"
                value={texto}
                onChange={(ev) => setTexto(ev.target.value)}
                placeholder="Cortázar, Rayuela, poesía…"
                className="rounded-md border border-borde bg-white px-2 py-1.5 text-sm text-tinta"
              />
            </label>
            <p className="text-xs text-tinta/65 sm:pb-2">
              {visibles.length} de {ordenadas.length}
            </p>
          </div>
        )}

        {ordenadas.length > 0 && visibles.length === 0 && (
          <p className="rounded-md border border-dashed border-borde px-3 py-6 text-center text-sm text-tinta/65">
            Ninguna efeméride con ese filtro.
          </p>
        )}

        {ordenadas.length === 0 && !fallo && (
          <p className="rounded-md border border-dashed border-borde px-3 py-8 text-center text-sm text-tinta/65">
            Todavía no hay ninguna efeméride cargada.
          </p>
        )}

        <ul className="flex flex-col gap-2">
          {visibles.map((e) => (
            <li key={e.id} className="rounded-md border border-borde bg-white px-3 py-2.5">
              <div className="sm:flex sm:items-start sm:gap-3">
                <div className="min-w-0 sm:flex-1">
                  <p className="truncate font-serif font-semibold">{e.titulo}</p>
                  <p className="text-xs text-tinta/65">
                    {fechaDeEfemeride(e)}
                    {' · '}
                    {rutaDeEfemeride(e.slug)}
                    {slugDeEfemerideBloqueado(e) && ' (fijo desde que se publicó)'}
                  </p>
                </div>
                <span
                  className={`mt-2 inline-block shrink-0 rounded-full px-2 py-0.5 text-xs sm:mt-0 ${ESTILO_ESTADO[e.estado] ?? ''}`}
                >
                  {TEXTO_ESTADO[e.estado] ?? e.estado}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAbrirFormulario(e)}
                  className={`${claseBotonSecundario} shrink-0`}
                >
                  Abrir
                </button>
                <button
                  type="button"
                  disabled={moviendo === e.id}
                  onClick={() => void mover(e, e.estado === 'publicado' ? 'borrador' : 'publicado')}
                  className={`${claseBotonSecundario} shrink-0 disabled:opacity-50`}
                >
                  {moviendo === e.id
                    ? 'Guardando…'
                    : e.estado === 'publicado'
                      ? 'Despublicar'
                      : 'Publicar'}
                </button>
                <button
                  type="button"
                  aria-expanded={conPlaca === e.id}
                  onClick={() => setConPlaca(conPlaca === e.id ? null : e.id)}
                  className={`${claseBotonSecundario} shrink-0`}
                >
                  {conPlaca === e.id ? 'Cerrar la placa' : 'Placa para Instagram'}
                </button>
              </div>
              {conPlaca === e.id && (
                <div className="mt-3 border-t border-borde pt-3">
                  <PlacaDeEfemeride efemeride={e} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
