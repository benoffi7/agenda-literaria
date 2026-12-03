import { useEffect, useRef, useState } from 'react';
import { Campo, claseInput } from '@/components/campos/Campo';
import { conProvincia, subdivisionDe } from '@/lib/geografia.mjs';
import { claseBotonPrimario, claseBotonSecundario, claseEnlace, claseRotulo } from '@/components/sitio/estilos';
import { CampoTrampa, Gracias, useAltaPublica } from '@/components/publico/altaPublica';
import { CampoDeEtiquetas, CampoDeTaxonomia } from '@/components/publico/camposDeTaxonomia';
import type { OpcionOfrecida } from '@/components/publico/camposDeTaxonomia';
import { emprendimientoPublicoFormSchema, emprendimientoVacio } from '@/lib/emprendimiento-schema';
import {
  TOPE_CONTACTO_EMPRENDIMIENTO,
  TOPE_DESCRIPCION_EMPRENDIMIENTO,
  TOPE_DIRECCION_EMPRENDIMIENTO,
  TOPE_HORARIOS_EMPRENDIMIENTO,
  TOPE_RUBROS_OTRO_EMPRENDIMIENTO,
  TOPE_MAIL_EMPRENDIMIENTO,
  TOPE_NOMBRE_EMPRENDIMIENTO,
  TOPE_WEB_EMPRENDIMIENTO,
  VIAS_CONTACTO_EMPRENDIMIENTO,
  ASUNTO_EMPRENDEDORES,
  MAIL_EMPRENDEDORES,
  MAIL_EMPRENDEDORES_HREF,
} from '@/types/emprendimiento';
import type { EmprendimientoForm, ViaContactoEmprendimiento } from '@/types/emprendimiento';

/**
 * **El formulario público de un emprendimiento** — `/guia/emprendimientos/sumar`, § 5 del
 * PRD 2.
 *
 * Es «el mismo formulario con dos configuraciones» y ésta es la de afuera: los
 * siete campos de la ficha más el contacto interno, **sin** `geo`, **sin** el
 * `slug` —lo deriva el admin del nombre— y **sin** la gestión. El tipo es uno
 * solo (`EmprendimientoForm`) y los schemas son dos con una regla de diferencia.
 *
 * ── El logo, y solo el logo (pedido del dueño, 2026-11-30) ────────────────
 * La galería sigue naciendo vacía desde afuera —lo **fuerza la regla**
 * (`d.origen == 'panel' || d.imagenes.size() == 0`)— y el logo va aparte, en
 * `logoPropuesto`. Sube **al elegir el archivo** por la misma callable que el
 * flyer de `/proponer` (`subirFlyerPorCallable`: App Check y saneado en el
 * servidor), y el documento guarda solo el `storagePath`. El admin lo pasa a la
 * galería con «Usar como foto». Antes de esto, desde la decisión del 2026-09-15,
 * el formulario no pedía ninguna foto (B-924).
 *
 * ── Lo que este componente NO decide ─────────────────────────────────────
 * Ni la validación (`emprendimientoPublicoFormSchema`), ni el armado del documento
 * (`formAEmprendimiento`), ni el ciclo de vida (`lib/directorios.ts`), ni las dos
 * capas anti-abuso del navegador (`altaPublica.tsx`). Acá hay campos y nada más
 * — el mismo reparto que `EmprendimientoFormulario` tiene del lado del panel.
 *
 * ── Por qué no importa nada de `admin/` ──────────────────────────────────
 * Porque arrastraría la medición del panel —que no tiene portón de
 * consentimiento (D-250)— a una página pública, y con `TaxonomiaSelect` además
 * Firebase entero al árbol estático. `campos/Campo` sí se puede: es genérico
 * desde B-827. Lo hace cumplir `tests/panel-fuera-del-sitio.test.ts`.
 */
interface Props {
  /**
   * Los barrios que **ya existen**, leídos en el build y pasados como prop.
   *
   * No se leen en el navegador a propósito: `/opciones/*` es de lectura pública,
   * pero pedirlos en runtime obligaría a inicializar Firestore —y con él App
   * Check— al **abrir** la página, que es justo lo que este formulario evita
   * (el motivo entero está en `lib/enviar-ficha.ts`). El build ya los lee y el
   * sitio se rebuildea cuando cambian (§4.4), así que la lista viaja al día.
   */
  barriosOfrecidos: readonly OpcionOfrecida[];
  /**
   * Las provincias y las ciudades, con el mismo reparto — B-967. Las provincias
   * vienen sembradas (`PROVINCIAS`), las ciudades crecen con el uso igual que los
   * barrios.
   */
  provinciasOfrecidas: readonly OpcionOfrecida[];
  ciudadesOfrecidas: readonly OpcionOfrecida[];
  /** B-2229 — los rubros. El vocabulario propio de esta entidad. */
  rubrosOfrecidos: readonly OpcionOfrecida[];
}

const TEXTO_VIA: Record<ViaContactoEmprendimiento, string> = {
  mail: 'Mail',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
};

const PLACEHOLDER_VIA: Record<ViaContactoEmprendimiento, string> = {
  mail: 'vos@ejemplo.com',
  whatsapp: '+54 9 11 …',
  instagram: '@tucuenta',
};

export function SumarEmprendimiento({
  barriosOfrecidos,
  provinciasOfrecidas,
  ciudadesOfrecidas,
  rubrosOfrecidos,
}: Props) {
  /*
   * El logo ya subido: el `storagePath` que devolvió la callable, el nombre del
   * archivo y —B-2243— una miniatura local para que se vea qué se subió.
   */
  const [logo, setLogo] = useState<{ path: string; nombre: string; vista: string } | null>(
    null,
  );
  /*
   * B-2242 — el foco no se pierde ni al subir ni al quitar. Al subir, el campo de
   * archivo se oculta y el foco va a «Quitar»; al quitar, vuelve al campo. El
   * `<input>` **no se desmonta**: oculto sigue siendo el mismo nodo, así que al
   * volver no hay que buscarlo, y su valor se limpia para que elegir de nuevo el
   * mismo archivo dispare el cambio.
   */
  const quitarLogo = useRef<HTMLButtonElement>(null);
  const inputLogo = useRef<HTMLInputElement>(null);
  const huboLogo = useRef(false);
  useEffect(() => {
    if (logo) quitarLogo.current?.focus();
    else if (huboLogo.current) {
      if (inputLogo.current) inputLogo.current.value = '';
      inputLogo.current?.focus();
    }
    huboLogo.current = logo !== null;
  }, [logo]);
  useEffect(
    () => () => {
      if (logo) URL.revokeObjectURL(logo.vista);
    },
    [logo],
  );
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [falloLogo, setFalloLogo] = useState<string | null>(null);

  const alElegirLogo = async (archivo: File | undefined) => {
    // Sin `disabled` mientras sube (B-2242): deshabilitar el campo enfocado tira el foco.
    if (!archivo || subiendoLogo) return;
    setSubiendoLogo(true);
    setFalloLogo(null);
    try {
      // `import()`: App Check y Storage entran al elegir el archivo, no al abrir la página.
      const { subirImagenDePropuesta } = await import('@/lib/enviar-propuesta');
      const path = await subirImagenDePropuesta(archivo);
      setLogo({ path, nombre: archivo.name, vista: URL.createObjectURL(archivo) });
    } catch {
      /*
       * B-2243 — sin el error técnico crudo («storage/unauthorized…»): lo que
       * la persona puede hacer es probar con otro archivo o mandar sin logo.
       */
      setFalloLogo(
        'No pudimos subir ese logo. Probá con un JPG o un PNG de menos de 3 MB, o mandá la ' +
          'ficha sin logo: lo podés sumar después por mail.',
      );
    } finally {
      setSubiendoLogo(false);
    }
  };

  const alta = useAltaPublica<EmprendimientoForm>({
    inicial: emprendimientoVacio,
    schema: emprendimientoPublicoFormSchema,
    enviar: async (f) => {
      // `import()` y no un import de arriba: es lo que hace que App Check entre
      // en el submit y no al abrir la página. Ver `lib/enviar-ficha.ts`.
      const { enviarEmprendimiento } = await import('@/lib/enviar-ficha');
      return enviarEmprendimiento(f, logo?.path ?? null);
    },
    textoDeFallo:
      'No pudimos recibir el emprendimiento. Lo que escribiste sigue acá: probá de nuevo en un ' +
      'rato, o escribinos y la cargamos nosotros.',
  });

  const { form, set, errorDe } = alta;

  if (alta.listo) {
    return (
      <Gracias titulo="Gracias, lo recibimos">
        <p className="body-lectura mt-3 max-w-[65ch] text-super">
          Lo vamos a mirar y, si entra en Espacios, lo publicamos nosotros. Si falta algún dato te
          escribimos por donde nos dijiste.
        </p>
        <p className="body-lectura mt-3 max-w-[65ch] text-super">
          Dudas, modificaciones, o si querés agregar más información o productos: mandanos un mail
          a{' '}
          <a className={claseEnlace} href={MAIL_EMPRENDEDORES_HREF}>
            {MAIL_EMPRENDEDORES}
          </a>{' '}
          con el asunto «{ASUNTO_EMPRENDEDORES}».
        </p>
      </Gracias>
    );
  }

  return (
    <form onSubmit={alta.onSubmit} className="mt-10 flex flex-col gap-6" noValidate>
      <CampoTrampa id="lib-pub-web" trampa={alta.trampa} />

      <Campo label="¿Cómo se llama?" htmlFor="lib-pub-nombre" requerido error={errorDe('nombre')}>
        <input
          id="lib-pub-nombre"
          className={claseInput}
          maxLength={TOPE_NOMBRE_EMPRENDIMIENTO}
          value={form.nombre}
          onChange={(e) => set('nombre', e.target.value)}
          placeholder="Señaladores La Hoja"
        />
      </Campo>

      <Campo
        label="Qué hacés, y qué lo hace distinto"
        htmlFor="lib-pub-descripcion"
        error={errorDe('descripcion')}
        ayuda="Qué hacés y con qué: si es a mano, si es por encargo, si hacés envíos."
      >
        <textarea
          id="lib-pub-descripcion"
          className={claseInput}
          rows={4}
          maxLength={TOPE_DESCRIPCION_EMPRENDIMIENTO}
          value={form.descripcion}
          onChange={(e) => set('descripcion', e.target.value)}
        />
      </Campo>

      <div className="grid gap-6 sm:grid-cols-2">
        <Campo
          label="Qué hacés"
          htmlFor="emp-pub-rubros"
          comoGrupo
          error={errorDe('rubros')}
          className="sm:col-span-2"
        >
          <CampoDeEtiquetas
            id="emp-pub-rubros"
            opciones={rubrosOfrecidos}
            value={form.rubros}
            onChange={(v) => set('rubros', v)}
          />
        </Campo>

        <Campo
          label="Otro"
          htmlFor="emp-pub-rubros-otro"
          error={errorDe('rubrosOtro')}
          ayuda="Si hacés algo que no está en la lista, contalo acá."
          className="sm:col-span-2"
        >
          <input
            id="emp-pub-rubros-otro"
            className={claseInput}
            maxLength={TOPE_RUBROS_OTRO_EMPRENDIMIENTO}
            value={form.rubrosOtro}
            onChange={(e) => set('rubrosOtro', e.target.value)}
          />
        </Campo>

        {/* B-2229 — el local es opcional: muchos venden solo por Instagram. */}
        <Campo label="Local" htmlFor="emp-pub-local" comoGrupo>
          <label className="flex min-h-touch items-center gap-2 text-sm">
            <input
              id="emp-pub-local"
              type="checkbox"
              checked={form.tieneLocal}
              onChange={(e) => set('tieneLocal', e.target.checked)}
            />
            Tengo local a la calle
          </label>
        </Campo>

        {form.tieneLocal && (
          <>
            <Campo
              label="Dirección del local"
              htmlFor="lib-pub-direccion"
              requerido
              error={errorDe('direccion')}
            >
              <input
                id="lib-pub-direccion"
                className={claseInput}
                maxLength={TOPE_DIRECCION_EMPRENDIMIENTO}
                value={form.direccion}
                onChange={(e) => set('direccion', e.target.value)}
                placeholder="Thames 1762"
              />
            </Campo>

            <Campo label="Horario del local" htmlFor="lib-pub-horarios" error={errorDe('horarios')}>
              <input
                id="lib-pub-horarios"
                className={claseInput}
                maxLength={TOPE_HORARIOS_EMPRENDIMIENTO}
                value={form.horarios}
                onChange={(e) => set('horarios', e.target.value)}
                placeholder="Lun a vie de 10 a 20, sábados de 10 a 14"
              />
            </Campo>
          </>
        )}

        {/*
          B-967 — la misma cascada del panel y del riel, con la misma
          `subdivisionDe`. Acá «Otro…» **no da de alta** la etiqueta —un anónimo no
          escribe en `/opciones/*`, que es un documento compartido por todo el
          sitio— pero existe igual, por lo mismo que en el barrio: la lista puede
          no tener la ciudad de quien carga, y un desplegable cerrado dejaría el
          formulario inguardable.
        */}
        <Campo
          label="Provincia"
          htmlFor="lib-pub-provincia"
          requerido
          error={errorDe('provincia')}
        >
          <CampoDeTaxonomia
            id="lib-pub-provincia"
            opciones={provinciasOfrecidas}
            value={form.provincia}
            onChange={(v) => {
              const geo = conProvincia(
                { provincia: form.provincia, barrio: form.barrio, ciudad: form.ciudad },
                v,
              );
              set('provincia', geo.provincia);
              set('barrio', geo.barrio);
              set('ciudad', geo.ciudad);
            }}
            placeholder="Elegí la provincia"
          />
        </Campo>

        {subdivisionDe(form.provincia) === 'barrio' ? (
          <Campo
            label="Barrio"
            htmlFor="lib-pub-barrio"
            error={errorDe('barrio')}
            ayuda={
              barriosOfrecidos.length > 0
                ? 'Si no está en la lista, elegí «Otro…» y escribilo.'
                : undefined
            }
          >
            <CampoDeTaxonomia
              id="lib-pub-barrio"
              opciones={barriosOfrecidos}
              value={form.barrio}
              onChange={(v) => set('barrio', v)}
              placeholder="Elegí el barrio"
            />
          </Campo>
        ) : (
          <Campo
            label="Ciudad"
            htmlFor="lib-pub-ciudad"
            error={errorDe('ciudad')}
            ayuda={
              form.provincia
                ? 'Si no está en la lista, elegí «Otro…» y escribila.'
                : 'Elegí primero la provincia.'
            }
          >
            <CampoDeTaxonomia
              id="lib-pub-ciudad"
              opciones={ciudadesOfrecidas}
              value={form.ciudad}
              onChange={(v) => set('ciudad', v)}
              placeholder="Elegí la ciudad"
            />
          </Campo>
        )}
      </div>

      <fieldset className="min-w-0">
        <legend className={claseRotulo}>Por dónde te encuentran</legend>
        <p className="body-sm mt-1 max-w-[65ch] text-super">
          Lo que pongas acá <strong>se publica en la ficha</strong>. Con uno alcanza.
        </p>
        <div className="mt-3 grid gap-6 sm:grid-cols-2">
          <Campo label="Instagram" htmlFor="lib-pub-instagram" error={errorDe('instagram')}>
            <input
              id="lib-pub-instagram"
              className={claseInput}
              placeholder="@tuemprendimiento o el link del perfil"
              value={form.instagram}
              onChange={(e) => set('instagram', e.target.value)}
            />
          </Campo>

          {/*
            **El cartel del WhatsApp, y no es decorativo**: es el criterio de
            aceptación 4 del PRD. El §5.1 del `CLAUDE.md` advierte que un número
            personal publicado queda expuesto a bots. Acá el número es de trabajo
            —es un emprendimiento— pero eso solo es cierto si quien lo carga sabe que
            se publica, y de este lado del formulario puede estar cargándolo
            alguien que no lo pensó.
          */}
          <Campo
            label="WhatsApp"
            htmlFor="lib-pub-whatsapp"
            error={errorDe('whatsapp')}
            ayuda="Este número se publica en el sitio."
          >
            <input
              id="lib-pub-whatsapp"
              className={claseInput}
              inputMode="tel"
              value={form.whatsapp}
              onChange={(e) => set('whatsapp', e.target.value)}
            />
          </Campo>

          <Campo label="Sitio web" htmlFor="lib-pub-web-sitio" error={errorDe('web')}>
            <input
              id="lib-pub-web-sitio"
              className={claseInput}
              maxLength={TOPE_WEB_EMPRENDIMIENTO}
              placeholder="https://…"
              value={form.web}
              onChange={(e) => set('web', e.target.value)}
            />
          </Campo>

          <Campo label="Mail" htmlFor="lib-pub-mail" error={errorDe('mail')}>
            <input
              id="lib-pub-mail"
              className={claseInput}
              type="email"
              maxLength={TOPE_MAIL_EMPRENDIMIENTO}
              value={form.mail}
              onChange={(e) => set('mail', e.target.value)}
            />
          </Campo>
        </div>
      </fieldset>

      <Campo
        label="Logo"
        htmlFor="emp-pub-logo"
        error={falloLogo ?? undefined}
        ayuda="Opcional. Un JPG o un PNG de hasta 3 MB."
      >
        <div className="flex flex-col gap-2">
          <input
            ref={inputLogo}
            id="emp-pub-logo"
            type="file"
            accept="image/jpeg,image/png"
            className={claseInput}
            hidden={logo !== null}
            aria-disabled={subiendoLogo || undefined}
            onChange={(e) => void alElegirLogo(e.target.files?.[0])}
          />
          {/* B-2242 — «Subiendo…» y «Subiste…» se anuncian: el foco está en otro lado. */}
          <p aria-live="polite" className="body-sm text-super empty:hidden">
            {subiendoLogo ? 'Subiendo…' : logo ? `Subiste «${logo.nombre}».` : ''}
          </p>
          {logo && (
            <div className="flex flex-wrap items-center gap-3">
              <img
                src={logo.vista}
                alt={`El logo que subiste: ${logo.nombre}`}
                className="h-16 w-16 border border-borde object-contain"
              />
              <button
                ref={quitarLogo}
                type="button"
                className={claseBotonSecundario}
                onClick={() => setLogo(null)}
              >
                Quitar
              </button>
            </div>
          )}
        </div>
      </Campo>

      {/*
        **El contacto de quien manda la ficha: interno, no sale nunca.** Es el
        segundo dato personal de un tercero que el proyecto guarda, y la
        proyección pública (`lib/emprendimientoPublico.ts`) no lo lleva — lo afirma un
        centinela en `tests/emprendimiento-publico.test.ts`. Se dice acá arriba del
        campo por lo mismo que se dice lo contrario en el del WhatsApp: quien
        carga tiene que saber qué pasa con cada dato que escribe.

        Y es **obligatorio** de este lado y opcional del de adentro: quien carga
        desde afuera no vuelve a entrar, así que si la ficha llega incompleta la
        única salida sería descartarla. Eso lo decide `emprendimientoPublicoFormSchema`.
      */}
      <fieldset className="min-w-0">
        <legend className={claseRotulo}>Cómo te escribimos</legend>
        <p className="body-sm mt-1 max-w-[65ch] text-super">
          Esto <strong>no se publica</strong>: es para contactarte por consultas sobre la
          publicación.
        </p>
        <div className="mt-3 grid gap-6 sm:grid-cols-2">
          <Campo label="Por dónde" htmlFor="lib-pub-contacto-via">
            <select
              id="lib-pub-contacto-via"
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
            label="Tu contacto"
            htmlFor="lib-pub-contacto-valor"
            requerido
            error={errorDe('contactoDeQuienCargo.valor')}
          >
            <input
              id="lib-pub-contacto-valor"
              className={claseInput}
              maxLength={TOPE_CONTACTO_EMPRENDIMIENTO}
              placeholder={PLACEHOLDER_VIA[form.contactoDeQuienCargo.via]}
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

      {alta.fallo && (
        <p className="body-md text-acento" role="alert">
          {alta.fallo}
        </p>
      )}

      <div>
        <button
          type="submit"
          className={claseBotonPrimario}
          disabled={alta.enviando || subiendoLogo}
        >
          {alta.enviando ? 'Mandando…' : 'Mandar el emprendimiento'}
        </button>
      </div>
    </form>
  );
}
