import { useState } from 'react';
import { textoDeFallo } from '@/lib/fallosDelPanel';
import {
  claseBotonFila,
  claseBotonSecundario,
  claseBotonTinta,
  claseInput,
} from '@/components/campos/Campo';
import {
  pendientesDe,
  useTodasLasOpciones,
} from '@/components/admin/useOpciones';
import {
  CAMPO_CON_COLOR,
  CAMPO_CON_PAGINA,
  aprobarOpcion,
  marcarSinPagina,
  borrarOpcion,
  estaAprobada,
  pintarOpcion,
  renombrarOpcion,
} from '@/lib/opciones';
import {
  TINTAS_DE_TIPO,
  colorDeTipo,
  colorDelTono,
  esTonoElegible,
} from '@/lib/identidad';
import { etiquetaPresentable } from '@/lib/taxonomia';
// D-20 — el mismo des-slug que usa la descripción del evento público: lo que se
// avisa antes de borrar tiene que decir exactamente lo que se va a ver.
import { desSlug } from '@calendario';
import { CAMPOS_TAXONOMIA, type CampoTaxonomia, type ValorOpcion } from '@/types/actividad';

/** Cómo se llama cada taxonomía para quien la administra, no en jerga del modelo. */
const TITULO: Record<CampoTaxonomia, string> = {
  arancel: 'Arancel',
  tipo: 'Tipo de actividad',
  barrio: 'Barrios',
  // B-950 — las dos de la geografía. `provincia` se siembra con las 24
  // jurisdicciones y las 24 son `fijo: true`, así que esta pantalla la muestra
  // pero no deja borrar ninguna: lo que se administra de ella es el orden y, si
  // alguna vez hiciera falta, la etiqueta.
  provincia: 'Provincias',
  ciudad: 'Ciudades',
  organizador: 'Organizadores',
  plataforma: 'Plataformas',
  tags: 'Etiquetas',
  'incluye-actividad': 'Qué se llevan',
  // B-832 — los seis de las suscripciones literarias. El título dice **de qué
  // pantalla son**, porque esta lista ya no es solo de actividades y quien la
  // administra tiene que poder ubicar cada vocabulario sin abrirlo.
  periodicidad: 'Suscripciones · cada cuánto',
  'tipo-oferente': 'Suscripciones · quién la ofrece',
  'perfil-editorial': 'Suscripciones · qué editoriales',
  'incluye-suscripcion': 'Suscripciones · qué incluye',
  'extras-suscripcion': 'Suscripciones · extras',
  'alcance-envio': 'Suscripciones · a dónde llega',
  // B-833 — los tres de los lugares para eventos.
  'tipo-lugar': 'Lugares · qué es el lugar',
  'incluye-lugar': 'Lugares · qué incluye',
  'condicion-de-uso': 'Lugares · cómo se usa',
  // B-960 — la única de las bibliotecas: de los cuatro campos propios, el tipo
  // es el único que es eje de filtro.
  'tipo-biblioteca': 'Bibliotecas · qué biblioteca es',
  'rubro-emprendimiento': 'Emprendimientos · qué hacen',
};

const DONDE: Record<CampoTaxonomia, string> = {
  arancel: 'Se elige en «Arancel e inscripción».',
  tipo: 'Es lo primero que se elige al cargar una actividad, y su color es el que el sitio le pone a la categoría.',
  barrio:
    'Se elige en «Dónde» cuando la provincia es CABA, y viaja al evento del calendario.',
  provincia: 'Se elige en «Dónde», y es lo primero de la cascada: de ella depende si después se pide el barrio o la ciudad.',
  ciudad: 'Se elige en «Dónde» cuando la provincia no es CABA. Es uno de los filtros del sitio.',
  organizador:
    'Se escribe en «Quién» y el panel sugiere los que ya existen. Cada uno tiene su página en el sitio (/organiza/…): renombrarlo acá cambia el nombre en todas.',
  plataforma: 'Se elige en «Dónde» cuando la actividad es virtual.',
  tags: 'Se escriben en «Opcional». Son los filtros del sitio público.',
  'incluye-actividad':
    'Se elige en «Qué es». Sale en la página de la actividad; no es filtro ni va al calendario.',
  periodicidad:
    'Se elige al cargar una suscripción, y arranca en «Mensual». Es uno de los filtros de Espacios.',
  'tipo-oferente': 'Se elige al cargar una suscripción: quién la ofrece. No es filtro.',
  'perfil-editorial':
    'Se elige al cargar una suscripción que manda libros. Es uno de los filtros de Espacios.',
  'incluye-suscripcion': 'Qué te llega con la suscripción. Sale en la ficha; no es filtro.',
  'extras-suscripcion': 'Qué te llega además. Sale en la ficha; no es filtro.',
  'alcance-envio': 'A dónde llega la suscripción. Es uno de los filtros de Espacios.',
  'tipo-lugar':
    'Se elige al cargar un lugar. Es uno de los filtros de Espacios, y además decide si la ' +
    'dirección se publica: «Casa» arranca sin publicarla.',
  'incluye-lugar': 'Qué tiene el lugar (mesa, proyector, patio). Es uno de los filtros de Espacios.',
  'condicion-de-uso':
    'Cómo se usa el lugar: gratis, con consumición, alquiler. En el sitio se agrupa en tres ' +
    'opciones —sin costo, consumiendo, pagando— y no hay filtro por precio.',
  'tipo-biblioteca':
    'Qué biblioteca es: popular, municipal, provincial, nacional, universitaria, ' +
    'especializada, comunitaria o escolar. Es uno de los filtros de Espacios, y se ' +
    'elige al cargar la ficha.',  'rubro-emprendimiento':
    'Qué hace un emprendimiento: señaladores, ilustración, encuadernación, tote bags. ' +
    'Es uno de los filtros de Espacios, y se elige al cargar la ficha.',
};

/**
 * Cómo se llama el matiz guardado, para poder decirlo en texto y no solo en color
 * (D-150). Un tono que no está entre los doce que ofrece el selector —guardado a
 * mano, o sobreviviente de una lista anterior— se nombra por su número antes que
 * mentir con el nombre del vecino.
 */
const nombreDelTono = (tono: number): string =>
  TINTAS_DE_TIPO.find((t) => t.tono === tono)?.nombre ?? `matiz ${tono}`;

/**
 * §4.3 · B-06 — pantalla para administrar las taxonomías autogestionadas.
 *
 * El §4.3 dice dos cosas que hasta ahora no tenían dónde pasar: que las
 * opciones creadas con "Otro" **son editables y borrables**, y que `usos` sirve
 * para "detectar basura: una opción con `usos: 1` creada hace meses es casi
 * seguro un typo colgado". Sin esta pantalla, lo primero no se podía hacer y lo
 * segundo no se podía ni mirar: había que abrir la consola de Firestore.
 *
 * Tres reglas que se ven en la pantalla:
 *
 * - las opciones **base** (`fijo: true`) no se pueden renombrar ni borrar. Son
 *   las que puede haber cableadas en la lógica; la guarda de verdad está en
 *   `opciones.ts`, acá solo no se ofrecen los botones;
 * - **renombrar no cambia el slug** (§4.1), así que las actividades que ya la
 *   usan no se desconectan. Es también el arreglo de las etiquetas que quedaron
 *   guardadas en minúscula (B-05);
 * - **borrar no toca las actividades**: la que la tenga guardada sigue
 *   mostrando la etiqueta des-slugueada (D-11). Por eso borrar algo con usos se
 *   confirma aparte;
 * - **el color de un tipo de actividad sí se elige, incluso en las base**
 *   (D-150). Es la única acción que una opción `fijo` acepta, y tiene que serlo:
 *   los siete tipos que existen son base, así que la regla de arriba aplicada al
 *   color dejaría la pantalla sin nada que configurar. Lo que se ofrece es una
 *   **banda de matices**, no un selector de color: así ninguna elección posible
 *   puede dejar el nombre de la categoría ilegible.
 *
 * Es autocontenida a propósito: no sabe nada del router del panel, así que
 * montarla es una línea en `AdminApp` (B-170).
 */
export function TaxonomiasPanel() {
  const { porCampo, cargando } = useTodasLasOpciones();
  const [fallo, setFallo] = useState<string | null>(null);
  /** Qué fila está en modo renombre: `campo/slug`. */
  const [editando, setEditando] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  /** Qué fila está esperando la confirmación de borrado. */
  const [confirmando, setConfirmando] = useState<string | null>(null);
  /** Qué fila tiene abierto el selector de color (D-150). */
  const [pintando, setPintando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const pendientes = CAMPOS_TAXONOMIA.reduce(
    (total, campo) => total + pendientesDe(porCampo[campo]).length,
    0,
  );

  /** Toda escritura pasa por acá: un solo lugar donde mostrar el fallo. */
  const correr = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    setFallo(null);
    try {
      await accion();
      setEditando(null);
      setConfirmando(null);
      setPintando(null);
      setTexto('');
    } catch (e) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudo guardar el cambio.' }));
    } finally {
      setOcupado(false);
    }
  };

  const fila = (campo: CampoTaxonomia, v: ValorOpcion) => {
    const clave = `${campo}/${v.slug}`;
    const pendiente = !estaAprobada(v);
    // §4.3 — la señal de basura: creada con "Otro" y sin uso real todavía.
    const sospechosa = !v.fijo && v.usos <= 1;
    /*
     * D-150 — el color se administra **solo para `tipo`**, que es la única
     * taxonomía que el sitio pinta. Ofrecerlo en «Barrios» sería una pantalla de
     * configuración que no configura nada.
     *
     * Y se ofrece **también para las opciones base**, que es lo contrario de lo
     * que hace el resto de la fila: los siete tipos que existen son `fijo: true`,
     * así que sin esto el color no se podría elegir para ninguno de los que hay.
     * Lo que `fijo` protege es la identidad —el slug cableado, la etiqueta con la
     * que se la reconoce—, y el matiz no es identidad (ver `pintarOpcion`).
     */
    const pintable = campo === CAMPO_CON_COLOR;
    const propio = esTonoElegible(v.tono);

    return (
      <li key={v.slug} className="rounded-md border border-borde bg-white px-3 py-2.5">
        <div className="sm:flex sm:items-baseline sm:gap-3">
          <div className="min-w-0 sm:flex-1">
            <p className="font-serif font-semibold">
              {pintable && (
                /*
                  La muestra. `aria-hidden` porque lo que dice el color ya lo dice
                  el texto de abajo («Color: Petróleo» / «Color automático»): un
                  cuadradito sin nombre anunciado como imagen es ruido.
                */
                <span
                  aria-hidden="true"
                  className="mr-2 inline-block h-3 w-3 align-middle"
                  style={{ backgroundColor: colorDeTipo(v.slug, v.tono) }}
                />
              )}
              {v.label}
              {v.fijo && (
                <span
                  className="ml-2 rounded-full bg-tinta/8 px-2 py-0.5 text-xs font-sans font-normal text-tinta/65"
                  title="Opción base: puede estar cableada en la lógica del panel o del sitio"
                >
                  base
                </span>
              )}
              {pendiente && (
                <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-sans font-normal text-amber-800">
                  sin aprobar
                </span>
              )}
              {/*
                B-29 — la marca es la mitad que hace segura la auto-aprobación:
                sin ella, «la aprobó el reuso» es indistinguible de «la miró una
                persona», y el contra que el ítem nombra —que las dos repitan el
                mismo typo— no se podría revisar por ningún lado. Con la marca, la
                fila queda igual que cualquier otra: se puede renombrar o borrar.
              */}
              {v.aprobadaPorReuso === true && (
                <span
                  className="ml-2 rounded-full bg-tinta/8 px-2 py-0.5 text-xs font-sans font-normal text-tinta/65"
                  /*
                    **«dos cuentas distintas» y no «las dos»** — B-811. El rótulo se
                    escribió cuando había exactamente dos admins; desde el
                    2026-09-08 hay cuatro, y «las dos» dejó de nombrar a nadie en
                    particular. La regla no cambió —la escribieron **dos cuentas
                    distintas**, cualesquiera— y es esa la que hay que leer.
                  */
                  title="Quedó aprobada sola porque la escribieron dos cuentas distintas. Nadie la revisó: si es un typo repetido, se puede renombrar o borrar."
                >
                  la usaron dos cuentas
                </span>
              )}
              {campo === CAMPO_CON_PAGINA && v.sinPagina === true && (
                <span
                  className="ml-2 rounded-full bg-tinta/8 px-2 py-0.5 text-xs font-sans font-normal text-tinta/65"
                  title="No tiene página en el sitio, aunque tenga actividades publicadas. Sus actividades lo siguen nombrando."
                >
                  sin página
                </span>
              )}
            </p>
            <p className="text-xs text-tinta/65">
              <code>{v.slug}</code> · {v.usos === 1 ? '1 uso' : `${v.usos} usos`}
              {sospechosa && ' · casi sin usar, puede ser un typo'}
              {pintable &&
                (propio
                  ? ` · color ${nombreDelTono(v.tono!)}`
                  : ' · color automático')}
            </p>
          </div>

          {/*
            §4.3 — a una opción base no se le ofrece ninguna acción **de
            identidad**. El color sí (D-150): ver la nota de `pintable`.
          */}
          {(!v.fijo || pintable) && editando !== clave && confirmando !== clave && (
            <div className="mt-2 flex flex-wrap gap-2 sm:mt-0 sm:shrink-0">
              {pintable && (
                <button
                  type="button"
                  className={claseBotonFila}
                  disabled={ocupado}
                  aria-expanded={pintando === clave}
                  onClick={() => {
                    setPintando(pintando === clave ? null : clave);
                    setFallo(null);
                  }}
                >
                  Color
                </button>
              )}
              {/*
                B-29 — el botón aparece también sobre una etiqueta que ya está
                aprobada, si la aprobó el reuso: ahí no aprueba, **confirma**. Es
                lo que cierra el círculo de la marca — dice «nadie la miró», así
                que tiene que haber una forma de mirarla. Sin esto la marca era
                irreversible y una etiqueta revisada iba a seguir diciendo que
                nadie la revisó.
              */}
              {!v.fijo && (pendiente || v.aprobadaPorReuso === true) && (
                <button
                  type="button"
                  className={claseBotonFila}
                  disabled={ocupado}
                  onClick={() => void correr(() => aprobarOpcion(campo, v.slug))}
                >
                  {pendiente ? 'Aprobar' : 'Ya la miré'}
                </button>
              )}
              {/*
                B-2179 — sacarle la página a un organizador **sin borrarlo**:
                borrarlo no dura, el próximo guardado lo recrea. Es lo que se usa
                cuando una persona pide que saquen la suya.
              */}
              {campo === CAMPO_CON_PAGINA && !v.fijo && (
                <button
                  type="button"
                  className={claseBotonFila}
                  disabled={ocupado}
                  onClick={() => void correr(() => marcarSinPagina(campo, v.slug, !v.sinPagina))}
                >
                  {v.sinPagina ? 'Devolver la página' : 'Sacar la página'}
                </button>
              )}
              {!v.fijo && (
                <button
                  type="button"
                  className={claseBotonFila}
                  disabled={ocupado}
                  onClick={() => {
                    setEditando(clave);
                    setTexto(v.label);
                    setFallo(null);
                  }}
                >
                  Renombrar
                </button>
              )}
              {!v.fijo && (
                <button
                  type="button"
                  className={claseBotonFila}
                  disabled={ocupado}
                  onClick={() => {
                    setConfirmando(clave);
                    setFallo(null);
                  }}
                >
                  Borrar
                </button>
              )}
            </div>
          )}
        </div>

        {editando === clave && (
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              autoFocus
              className={claseInput}
              value={texto}
              enterKeyHint="done"
              autoCapitalize="sentences"
              aria-label={`Nueva etiqueta para ${v.label}`}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void correr(() => renombrarOpcion(campo, v.slug, texto));
                }
                if (e.key === 'Escape') setEditando(null);
              }}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className={`${claseBotonTinta} flex-1 sm:flex-none`}
                disabled={ocupado || !etiquetaPresentable(texto)}
                onClick={() => void correr(() => renombrarOpcion(campo, v.slug, texto))}
              >
                Guardar
              </button>
              <button
                type="button"
                className={`${claseBotonSecundario} flex-1 sm:flex-none`}
                onClick={() => setEditando(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {editando === clave && (
          <p className="mt-1 text-xs text-tinta/65">
            Cambia solo cómo se ve. Las actividades que ya la usan la siguen usando, y su
            dirección en el sitio no se mueve.
          </p>
        )}

        {pintando === clave && (
          /*
            El selector: **doce matices con nombre y el automático**, y ningún
            control de color libre.

            Es la decisión de fondo de D-150 y no una simplificación: un selector
            de color deja elegir la luminosidad, y ahí se pierde la garantía de que
            el nombre de la categoría se lea. Ofreciendo la banda —luminosidad y
            croma fijos, varía el matiz— **cualquier cosa que se pueda elegir
            pasa AA**, así que no hay forma de guardar algo ilegible ni un error
            que explicar después. La guarda numérica sigue estando en
            `pintarOpcion`, por si algún día la banda se afloja.
          */
          <div className="mt-2 rounded-md border border-borde bg-tinta/3 px-3 py-2">
            <p className="text-xs text-tinta/65">
              Con qué color escribe el sitio esta categoría. Todos se leen bien sobre el
              fondo del sitio; el automático sale del nombre de la categoría.
            </p>
            <div
              role="group"
              aria-label={`Color de ${v.label}`}
              className="mt-2 flex flex-wrap gap-1.5"
            >
              {TINTAS_DE_TIPO.map((t) => (
                <button
                  key={t.tono}
                  type="button"
                  title={t.nombre}
                  aria-label={t.nombre}
                  aria-pressed={v.tono === t.tono}
                  disabled={ocupado}
                  onClick={() => void correr(() => pintarOpcion(campo, v.slug, t.tono))}
                  className={`h-8 w-8 border-2 ${
                    v.tono === t.tono ? 'border-tinta' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: colorDelTono(t.tono) }}
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className={claseBotonFila}
                aria-pressed={!propio}
                disabled={ocupado || !propio}
                onClick={() => void correr(() => pintarOpcion(campo, v.slug, null))}
              >
                Automático
              </button>
              <button
                type="button"
                className={claseBotonSecundario}
                onClick={() => setPintando(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {confirmando === clave && (
          <div className="mt-2 rounded-md border border-acento/30 bg-acento/5 px-3 py-2">
            <p className="text-sm">
              ¿Borrar «{v.label}»?
              {v.usos > 0 && (
                <>
                  {' '}
                  Se usó {v.usos === 1 ? 'una vez' : `${v.usos} veces`}: las actividades que la
                  tengan cargada van a mostrar «{desSlug(v.slug)}» en el sitio y en el
                  calendario.
                </>
              )}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className={claseBotonTinta}
                disabled={ocupado}
                onClick={() => void correr(() => borrarOpcion(campo, v.slug))}
              >
                Sí, borrar
              </button>
              <button
                type="button"
                className={claseBotonSecundario}
                onClick={() => setConfirmando(null)}
              >
                No
              </button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-base font-semibold">Etiquetas y desplegables</h2>
        <p className="text-xs text-tinta/65">
          Todo lo que se elige de una lista al cargar una actividad se administra acá: se puede
          corregir cómo se escribe una etiqueta y borrar las que sobran. Las marcadas
          «base» son parte del panel y no se tocan.
        </p>

        {/* §4.3 · B-26 — que haya algo esperando validación no puede ser invisible. */}
        {pendientes > 0 && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {pendientes === 1
              ? 'Hay 1 etiqueta esperando aprobación: la otra cuenta todavía no la ve en sus listas.'
              : `Hay ${pendientes} etiquetas esperando aprobación: la otra cuenta todavía no las ve en sus listas.`}
          </p>
        )}

        {fallo && (
          <p className="rounded-md border border-acento/30 bg-acento/5 px-3 py-2 text-sm text-acento">
            {fallo}
          </p>
        )}
      </section>

      {CAMPOS_TAXONOMIA.map((campo) => {
        const valores = porCampo[campo];
        return (
          <section key={campo} className="flex flex-col gap-2">
            <div>
              <h3 className="font-serif text-base font-semibold">{TITULO[campo]}</h3>
              <p className="text-xs text-tinta/65">{DONDE[campo]}</p>
            </div>

            {valores.length === 0 ? (
              <p className="rounded-md border border-dashed border-borde px-3 py-6 text-center text-sm text-tinta/65">
                {cargando
                  ? 'Cargando…'
                  : 'Todavía no hay ninguna. Se crean solas al escribirlas en el formulario.'}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">{valores.map((v) => fila(campo, v))}</ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
