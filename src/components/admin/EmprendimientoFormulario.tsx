import { MAXIMO_IMAGENES_EMPRENDIMIENTO } from '@/lib/imagenes';
import { Campo, claseInput } from '@/components/campos/Campo';
import { TagsInput, TaxonomiaSelect } from '@/components/admin/campos-del-panel';
import { CoordenadasSede } from '@/components/admin/CoordenadasSede';
import { useRef, useState } from 'react';
import { GaleriaEditor } from '@/components/admin/GaleriaEditor';
import { LogoPropuesto } from '@/components/admin/LogoPropuesto';
import {
  MarcoDeFicha,
  useEtiquetasNuevas,
  useEtiquetasQueLlegaron,
  useFichaDeDirectorio,
} from '@/components/admin/useFichaDeDirectorio';
import { conProvincia, subdivisionDe } from '@/lib/geografia.mjs';
import { emprendimientoFormSchema, emprendimientoVacio, slugDeEmprendimiento } from '@/lib/emprendimiento-schema';
import {
  crearEmprendimiento,
  guardarEmprendimiento,
  emprendimientoAFormulario,
  slugDeEmprendimientoDisponible,
} from '@/lib/emprendimientos';
import { VIAS_CONTACTO_EMPRENDIMIENTO } from '@/types/emprendimiento';
import type { EmprendimientoConId, EmprendimientoForm, ViaContactoEmprendimiento } from '@/types/emprendimiento';

/** Cómo se lee cada canal en el desplegable. El modelo guarda el slug. */
const TEXTO_VIA: Record<ViaContactoEmprendimiento, string> = {
  mail: 'Mail',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
};

/**
 * **El formulario de un emprendimiento, del lado del panel** — B-901, tajada 2 paso 14.
 *
 * Es la **tercera puerta** del § 1 del PRD («el formulario de admin: el dueño,
 * logueado»), y hoy la única abierta: el `create` público de `/guia/emprendimientos/sumar`
 * sigue cerrado por B-872 y esa tajada es otra (`firestore.rules` lo deja escrito
 * con los cuatro pasos para abrirlo).
 *
 * ── El mismo formulario con dos configuraciones, no dos formularios ───────
 * § 5 del PRD. Lo que existe hoy es la configuración de admin: todos los campos,
 * incluidos los tres que el público no va a ver (`slug`, `geo` y la gestión). La
 * diferencia entre las dos es qué se **pinta**, no qué existe, y por eso el tipo
 * es uno solo (`EmprendimientoForm`) y los schemas son dos con una regla de diferencia
 * (`emprendimientoFormSchema` / `emprendimientoPublicoFormSchema`).
 *
 * ── Lo que este componente no decide ─────────────────────────────────────
 * Ni la validación (`lib/emprendimiento-schema.ts`), ni el armado del documento
 * (`formAEmprendimiento`), ni el ciclo de vida (`lib/directorios.ts`), ni la escritura
 * (`lib/emprendimientos.ts`). Acá hay pantalla y nada más — el mismo reparto que
 * `PropuestasPanel` tiene con `bandejaDePropuestas.ts`.
 *
 * ── Reusa lo que ya está construido, y no es poco ─────────────────────────
 * `GaleriaEditor` (la subida, el recorte, el saneo de metadatos y la Function de
 * optimización, B-167/B-220), `CoordenadasSede`, `TaxonomiaSelect` con el
 * desplegable de barrio —**el mismo `/opciones/barrio` que usan las
 * actividades**, que es lo que deja cruzarlas en el hub— y `Campo`. Ni una línea
 * nueva de ninguna de esas cuatro cosas.
 *
 * ── La dirección web se congela al publicar — trampa 10 ──────────────────
 * `slugBloqueado` apaga el campo **y lo explica**: un campo deshabilitado sin
 * motivo es lo que hace que alguien lo intente cambiar por la consola. La mitad
 * que lo impide de verdad es `slugDeEmprendimientoCongelado` en `firestore.rules`.
 */
interface Props {
  uid: string;
  /** La ficha que se edita. Sin ella, es un alta. */
  inicial?: EmprendimientoConId;
  onGuardado: () => void;
  onCancelar: () => void;
}


export function EmprendimientoFormulario({ uid, inicial, onGuardado, onCancelar }: Props) {
  const { recordar, recordarMultivalor, registrarTodas } = useEtiquetasNuevas();
  // B-2259 — la ciudad o el barrio que llegó de afuera sin estar en la lista.
  useEtiquetasQueLlegaron(
    { barrio: inicial?.barrio ?? '', ciudad: inicial?.ciudad ?? '' },
    recordar,
    uid,
  );
  /*
   * El logo que mandaron desde el formulario público. Al usarlo pasa a la
   * galería y la ficha lo suelta al guardar (`soltarLogo`). Un ref además del
   * estado: el guardado lo lee en el momento, no en el render que armó el hook.
   */
  const [logoPendiente, setLogoPendiente] = useState(inicial?.logoPropuesto?.storagePath ?? null);
  const soltarLogo = useRef(false);
  const sinImagenAlAbrir = useRef((inicial?.imagenes ?? []).length === 0);
  const { form, set, errorDe, fallo, aviso, guardando, slugResultante, congelado, guardar } =
    useFichaDeDirectorio<EmprendimientoForm, EmprendimientoConId>({
      inicial,
      vacia: emprendimientoVacio,
      aFormulario: emprendimientoAFormulario,
      schema: emprendimientoFormSchema,
      slugDe: slugDeEmprendimiento,
      slugDisponible: slugDeEmprendimientoDisponible,
      slugTomado: 'Ya hay otro emprendimiento con esta dirección web.',
      crear: crearEmprendimiento,
      guardarExistente: (id, f) => guardarEmprendimiento(id, f, { soltarLogo: soltarLogo.current }),
      medicion: 'emprendimiento-guardar',
      respaldo: 'No se pudo guardar el emprendimiento',
      /*
       * La provincia entra aunque sus 24 valores estén sembrados `fijo: true`:
       * el control ofrece «Otro…» mientras la cuenta pueda escribir
       * `/opciones/*`, así que tirar el label sería B-914 esperando a que alguien
       * lo use.
       */
      /*
       * `registrarTodas` y no `registrarUnaPorUna`: los rubros son de selección
       * múltiple, y el que da de alta varias de una vez es éste, como en lugares.
       */
      registrarEtiquetas: () => registrarTodas(uid),
      onGuardado,
    });

  return (
    <MarcoDeFicha
      esAlta={!inicial}
      fallo={fallo}
      aviso={aviso}
      guardando={guardando}
      guardar={guardar}
      onCancelar={onCancelar}
      pie={{
        alCrear: 'Sin publicar queda esperando en la lista de emprendimientos, y no se ve en el sitio.',
        alEditar:
          'Editar no cambia si está publicado o no. Eso se mueve desde la lista de emprendimientos.',
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Nombre" htmlFor="lib-nombre" requerido error={errorDe('nombre')}>
          <input
            id="lib-nombre"
            className={claseInput}
            maxLength={80}
            value={form.nombre}
            onChange={(e) => set('nombre', e.target.value)}
          />
        </Campo>

        {/*
          B-981 — **«Link de la ficha» y no «Dirección web».**

          Lo reportó el dueño cargando un emprendimiento desde el panel: «lugar para
          página web 2 veces». No estaba duplicado — este campo es el **slug** y
          más abajo está el **sitio web de el emprendimiento**, pero los dos se
          llamaban casi igual. Y en emprendimientos y lugares hay además un
          «Dirección», que es la de la calle: tres rótulos peleando por la misma
          palabra.

          El rótulo dice ahora de qué link se trata, que es lo que la ayuda de
          abajo ya explicaba y el título contradecía.
        */}
        <Campo
          label="Link de la ficha"
          htmlFor="lib-slug"
          error={errorDe('slug')}
          ayuda={
            congelado
              ? `Fija desde que se publicó: /${form.slug}. Cambiarla rompería el link que ya está en Google.`
              : `Queda en /guia/emprendimientos/${slugResultante || '…'}. Si lo dejás vacío sale del nombre.`
          }
        >
          <input
            id="lib-slug"
            className={claseInput}
            maxLength={120}
            disabled={congelado}
            placeholder={slugResultante}
            value={form.slug}
            onChange={(e) => set('slug', e.target.value)}
          />
        </Campo>

        <Campo
          label="Qué hace, qué lo hace distinto"
          htmlFor="lib-descripcion"
          error={errorDe('descripcion')}
          className="sm:col-span-2"
        >
          <textarea
            id="lib-descripcion"
            className={claseInput}
            rows={4}
            maxLength={1000}
            value={form.descripcion}
            onChange={(e) => set('descripcion', e.target.value)}
          />
        </Campo>

        {/*
          B-2229 — **los rubros**, la taxonomía propia de esta entidad: «los tipos
          de merch que estén normalizados y vamos agregando». De selección múltiple,
          con el mismo control y el mismo «Otro» que el `incluye` de un lugar.
        */}
        <Campo
          label="Qué hace"
          htmlFor="emp-rubros"
          comoGrupo
          error={errorDe('rubros')}
          className="sm:col-span-2"
        >
          <TagsInput
            campo="rubro-emprendimiento"
            uid={uid}
            id="emp-rubros"
            value={form.rubros}
            onChange={(slugs, nuevos) => {
              set('rubros', slugs);
              recordarMultivalor('rubro-emprendimiento', nuevos);
            }}
          />
        </Campo>

        <Campo
          label="Otro"
          htmlFor="emp-rubros-otro"
          error={errorDe('rubrosOtro')}
          ayuda="Lo que hace y no está en la lista, en una línea."
          className="sm:col-span-2"
        >
          <input
            id="emp-rubros-otro"
            className={claseInput}
            maxLength={200}
            value={form.rubrosOtro}
            onChange={(e) => set('rubrosOtro', e.target.value)}
          />
        </Campo>

        {/*
          B-2229 — **el local es opcional**: muchos venden solo por Instagram. Sin
          local no se pide dirección, horario ni coordenadas, y lo que haya
          quedado tipeado no se guarda (`formAEmprendimiento`).
        */}
        <Campo label="Local" htmlFor="emp-local" comoGrupo>
          <label className="flex min-h-touch items-center gap-2 text-sm">
            <input
              id="emp-local"
              type="checkbox"
              checked={form.tieneLocal}
              onChange={(e) => set('tieneLocal', e.target.checked)}
            />
            Tiene local a la calle
          </label>
        </Campo>

        {form.tieneLocal && (
          <>
            <Campo label="Dirección del local" htmlFor="lib-direccion" requerido error={errorDe('direccion')}>
              <input
                id="lib-direccion"
                className={claseInput}
                maxLength={160}
                value={form.direccion}
                onChange={(e) => set('direccion', e.target.value)}
              />
            </Campo>

            <Campo
              label="Horario del local"
              htmlFor="lib-horarios"
              error={errorDe('horarios')}
              ayuda="Como quieras: «Lun a vie de 10 a 20, sábados de 10 a 14»."
            >
              <input
                id="lib-horarios"
                className={claseInput}
                maxLength={200}
                placeholder="Lun a vie de 10 a 20, sábados de 10 a 14"
                value={form.horarios}
                onChange={(e) => set('horarios', e.target.value)}
              />
            </Campo>
          </>
        )}

        {/*
          **La misma cascada que una sede** — B-967, D-710. Provincia primero, y de
          ahí barrio (CABA) o ciudad (el resto), con la misma `subdivisionDe` que
          usan el editor de modalidades y el riel del sitio.

          Los tres vocabularios son **los mismos que usan las actividades** (§ 2 del
          PRD): un emprendimiento en Palermo y un taller en Palermo comparten slug, que
          es lo que deja mostrar las dos cosas en el hub de barrio. Por eso van
          controles de taxonomía y no inputs libres.
        */}
        <Campo label="Provincia" htmlFor="lib-provincia" requerido error={errorDe('provincia')}>
          <TaxonomiaSelect
            campo="provincia"
            /*
             * B-972 — **sin «Otro», porque las provincias son 24 y no se
             * agregan.** Es el único vocabulario cerrado de los tres: el barrio
             * y la ciudad se llenan escribiendo, y la provincia no tiene nada
             * que llenar. Dejar el botón ofrecía inventarse una —de ahí salió
             * `'cordoba-capital'`— y el `.refine(esProvincia)` del schema la
             * rechaza al guardar, o sea un camino que la UI ofrece y la
             * validación corta. Mejor no ofrecerlo.
             */
            permitirOtro={false}
            uid={uid}
            id="lib-provincia"
            value={form.provincia}
            onChange={(v, label) => {
              // `conProvincia` arrastra los otros dos: CABA completa la ciudad
              // sola, salir de CABA limpia el barrio. Es regla del modelo y por
              // eso vive en `lib/geografia.mjs`, no acá.
              const geo = conProvincia(
                { provincia: form.provincia, barrio: form.barrio, ciudad: form.ciudad },
                v,
              );
              set('provincia', geo.provincia);
              set('barrio', geo.barrio);
              set('ciudad', geo.ciudad);
              recordar('provincia', label);
            }}
            placeholder="Elegí la provincia"
          />
        </Campo>

        {subdivisionDe(form.provincia) === 'barrio' ? (
          <Campo label="Barrio" htmlFor="lib-barrio" error={errorDe('barrio')}>
            <TaxonomiaSelect
              campo="barrio"
              uid={uid}
              id="lib-barrio"
              value={form.barrio}
              onChange={(v, label) => {
                set('barrio', v);
                // El segundo argumento es el label a persistir, y tirarlo era B-914.
                recordar('barrio', label);
              }}
              placeholder="Elegí el barrio"
            />
          </Campo>
        ) : (
          <Campo
            label="Ciudad"
            htmlFor="lib-ciudad"
            error={errorDe('ciudad')}
            ayuda={form.provincia ? undefined : 'Elegí primero la provincia.'}
          >
            <TaxonomiaSelect
              campo="ciudad"
              uid={uid}
              id="lib-ciudad"
              value={form.ciudad}
              deshabilitado={!form.provincia}
              onChange={(v, label) => {
                set('ciudad', v);
                recordar('ciudad', label);
              }}
              placeholder="Elegí o agregá la ciudad"
            />
          </Campo>
        )}

        {form.tieneLocal && (
          <Campo
            label="Coordenadas"
            htmlFor="lib-geo"
            comoGrupo
            error={errorDe('geo.lat') ?? errorDe('geo.lng') ?? errorDe('geo')}
            className="sm:col-span-2"
          >
            <CoordenadasSede
              id="lib-geo"
              geo={
                form.geo.lat && form.geo.lng
                  ? { lat: Number(form.geo.lat), lng: Number(form.geo.lng) }
                  : null
              }
              onChange={(g) =>
                set('geo', g ? { lat: String(g.lat), lng: String(g.lng) } : { lat: '', lng: '' })
              }
            />
          </Campo>
        )}

        <Campo label="Instagram" htmlFor="lib-instagram" error={errorDe('instagram')}>
          <input
            id="lib-instagram"
            className={claseInput}
            placeholder="@casabrandon o el link del perfil"
            value={form.instagram}
            onChange={(e) => set('instagram', e.target.value)}
          />
        </Campo>

        {/*
          **El cartel del WhatsApp, y no es decorativo**: es el criterio de
          aceptación 4 del PRD. El §5.1 del `CLAUDE.md` advierte que un número
          personal publicado queda expuesto a bots; acá el número es de trabajo,
          pero solo si quien lo carga sabe que se publica. En el formulario del
          panel lo carga el dueño sobre el número de otra persona, así que decirlo
          importa igual o más.
        */}
        <Campo
          label="WhatsApp"
          htmlFor="lib-whatsapp"
          error={errorDe('whatsapp')}
          ayuda="Este número se publica en el sitio."
        >
          <input
            id="lib-whatsapp"
            className={claseInput}
            inputMode="tel"
            value={form.whatsapp}
            onChange={(e) => set('whatsapp', e.target.value)}
          />
        </Campo>

        <Campo label="Sitio web" htmlFor="lib-web" error={errorDe('web')}>
          <input
            id="lib-web"
            className={claseInput}
            placeholder="https://…"
            value={form.web}
            onChange={(e) => set('web', e.target.value)}
          />
        </Campo>

        <Campo label="Mail" htmlFor="lib-mail" error={errorDe('mail')}>
          <input
            id="lib-mail"
            className={claseInput}
            type="email"
            value={form.mail}
            onChange={(e) => set('mail', e.target.value)}
          />
        </Campo>
      </div>

      {logoPendiente && (
        <Campo
          label="Logo que mandaron"
          htmlFor="emp-logo-propuesto"
          comoGrupo
          ayuda={
            form.imagenes.length === 0
              ? 'Llegó con el formulario público y se pone solo como logo de la ficha.'
              : 'Llegó con el formulario público. «Usar como logo» reemplaza la imagen de la ficha.'
          }
        >
          {/*
            B-2259 — sin imagen en la ficha, el logo se pone solo; con una, el
            botón la reemplaza (un emprendimiento lleva una sola).
          */}
          <LogoPropuesto
            storagePath={logoPendiente}
            automatico={sinImagenAlAbrir.current}
            onUsar={(imagen) => {
              set('imagenes', [{ ...imagen, portada: true }]);
              soltarLogo.current = true;
              setLogoPendiente(null);
            }}
          />
        </Campo>
      )}

      <Campo
        label="Logo"
        htmlFor="lib-imagenes"
        comoGrupo
        error={errorDe('imagenes')}
        ayuda="Una sola imagen: se ve chica al lado del nombre en la guía y en la ficha."
      >
        <GaleriaEditor
          imagenes={form.imagenes}
          onChange={(imagenes) => set('imagenes', imagenes)}
          tituloActividad={form.nombre}
          errorDe={errorDe}
          maximo={MAXIMO_IMAGENES_EMPRENDIMIENTO}
        />
      </Campo>

      {/*
        **El contacto de quien pidió el alta: interno, no sale nunca.** Es el
        segundo dato personal de un tercero que el proyecto guarda, y la
        proyección pública (`lib/emprendimientoPublico.ts`) no lo lleva, y lo afirma un
        centinela en `tests/emprendimiento-publico.test.ts` (el barrido de **esta**
        colección; el de la actividad es otro archivo y otro fixture). Se dice acá
        arriba del campo por lo mismo que se dice lo contrario en el del WhatsApp:
        quien carga tiene que saber qué pasa con cada dato que escribe.
      */}
      <fieldset className="rounded-md border border-borde p-4">
        <legend className="px-1 text-xs text-tinta/65">
          Interno — no se publica. Es por dónde repreguntarle a quien pidió el alta.
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Por dónde" htmlFor="lib-contacto-via">
            <select
              id="lib-contacto-via"
              className={claseInput}
              value={form.contactoDeQuienCargo.via}
              onChange={(e) =>
                set('contactoDeQuienCargo', {
                  ...form.contactoDeQuienCargo,
                  via: e.target.value as ViaContactoEmprendimiento,
                })
              }
            >
              {VIAS_CONTACTO_EMPRENDIMIENTO.map((v) => (
                <option key={v} value={v}>
                  {TEXTO_VIA[v]}
                </option>
              ))}
            </select>
          </Campo>
          <Campo
            label="Contacto"
            htmlFor="lib-contacto-valor"
            error={errorDe('contactoDeQuienCargo.valor')}
          >
            <input
              id="lib-contacto-valor"
              className={claseInput}
              maxLength={200}
              value={form.contactoDeQuienCargo.valor}
              onChange={(e) =>
                set('contactoDeQuienCargo', {
                  ...form.contactoDeQuienCargo,
                  valor: e.target.value,
                })
              }
            />
          </Campo>
        </div>
      </fieldset>
    </MarcoDeFicha>
  );
}
