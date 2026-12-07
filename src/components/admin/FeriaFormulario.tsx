import { useEffect, useState } from 'react';
import { Campo, claseInput } from '@/components/campos/Campo';
import { TaxonomiaSelect } from '@/components/admin/campos-del-panel';
import { CoordenadasSede } from '@/components/admin/CoordenadasSede';
import { GaleriaEditor } from '@/components/admin/GaleriaEditor';
import { PuestosEditor } from '@/components/admin/PuestosEditor';
import {
  MarcoDeFicha,
  useEtiquetasNuevas,
  useEtiquetasQueLlegaron,
  useFichaDeDirectorio,
} from '@/components/admin/useFichaDeDirectorio';
import { conProvincia, subdivisionDe } from '@/lib/geografia.mjs';
import { feriaFormSchema, feriaVacia, slugDeFeria } from '@/lib/feria-schema';
import {
  crearFeria,
  feriaAFormulario,
  fichasParaPuestos,
  guardarFeria,
  slugDeFeriaDisponible,
  type FichaEnlazable,
} from '@/lib/ferias';
import { RANGO_DE_TEMPORADA, TITULO_DE_TEMPORADA } from '@/lib/feriaPublica';
import { TEMPORADAS_FERIA, type FeriaConId, type FeriaForm } from '@/types/feria';

/**
 * **El formulario de una feria de libros** — B-2230. Lo usa solo el equipo:
 * no hay formulario público.
 *
 * Es el de un emprendimiento sin contacto interno ni rubros, con lo propio de
 * una feria: **los días, el horario de las dos temporadas y los puestos**, que
 * se gestionan acá mismo con `PuestosEditor` (como los encuentros de una
 * actividad). Lo que no decide este componente: la validación
 * (`feria-schema.ts`), el armado del documento (`formAFeria`) y la escritura
 * (`lib/ferias.ts`).
 */
interface Props {
  uid: string;
  inicial?: FeriaConId;
  onGuardado: () => void;
  onCancelar: () => void;
}

export function FeriaFormulario({ uid, inicial, onGuardado, onCancelar }: Props) {
  const { recordar, registrarTodas } = useEtiquetasNuevas();
  // B-2259 — la ciudad o el barrio que llegó de afuera sin estar en la lista.
  useEtiquetasQueLlegaron(
    { barrio: inicial?.barrio ?? '', ciudad: inicial?.ciudad ?? '' },
    recordar,
    uid,
  );
  const { form, set, errorDe, fallo, aviso, guardando, slugResultante, congelado, guardar } =
    useFichaDeDirectorio<FeriaForm, FeriaConId>({
      inicial,
      vacia: feriaVacia,
      aFormulario: feriaAFormulario,
      schema: feriaFormSchema,
      slugDe: slugDeFeria,
      slugDisponible: slugDeFeriaDisponible,
      slugTomado: 'Ya hay otra feria con esta dirección web.',
      crear: crearFeria,
      guardarExistente: (id, f) => guardarFeria(id, f),
      medicion: 'feria-guardar',
      respaldo: 'No se pudo guardar la feria',
      registrarEtiquetas: () => registrarTodas(uid),
      onGuardado,
    });

  /* Las fichas a las que se puede enlazar un puesto. Si la lectura falla, el
     desplegable ofrece solo «No tiene ficha» y el resto del formulario sigue. */
  const [fichas, setFichas] = useState<FichaEnlazable[]>([]);
  useEffect(() => {
    let vivo = true;
    fichasParaPuestos()
      .then((ls) => vivo && setFichas(ls))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <MarcoDeFicha
      esAlta={!inicial}
      fallo={fallo}
      aviso={aviso}
      guardando={guardando}
      guardar={guardar}
      onCancelar={onCancelar}
      pie={{
        alCrear: 'Sin publicar queda guardada en la lista de ferias, y no se ve en el sitio.',
        alEditar: 'Editar no cambia si está publicada o no. Eso se mueve desde la lista de ferias.',
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Nombre" htmlFor="feria-nombre" requerido error={errorDe('nombre')}>
          <input
            id="feria-nombre"
            className={claseInput}
            maxLength={80}
            placeholder="Feria de Parque Centenario"
            value={form.nombre}
            onChange={(e) => set('nombre', e.target.value)}
          />
        </Campo>

        <Campo
          label="Link de la ficha"
          htmlFor="feria-slug"
          error={errorDe('slug')}
          ayuda={
            congelado
              ? `Fija desde que se publicó: /${form.slug}. Cambiarla rompería el link que ya está en Google.`
              : `Queda en /guia/ferias/${slugResultante || '…'}. Si lo dejás vacío sale del nombre.`
          }
        >
          <input
            id="feria-slug"
            className={claseInput}
            maxLength={120}
            disabled={congelado}
            placeholder={slugResultante}
            value={form.slug}
            onChange={(e) => set('slug', e.target.value)}
          />
        </Campo>

        <Campo
          label="Descripción"
          htmlFor="feria-descripcion"
          error={errorDe('descripcion')}
          className="sm:col-span-2"
        >
          <textarea
            id="feria-descripcion"
            className={claseInput}
            rows={3}
            maxLength={1000}
            value={form.descripcion}
            onChange={(e) => set('descripcion', e.target.value)}
          />
        </Campo>

        <Campo
          label="Dónde queda"
          htmlFor="feria-direccion"
          requerido
          error={errorDe('direccion')}
          ayuda="La ubicación en la plaza o el parque: «Av. Santa Fe entre Uriarte y Thames»."
          className="sm:col-span-2"
        >
          <input
            id="feria-direccion"
            className={claseInput}
            maxLength={160}
            value={form.direccion}
            onChange={(e) => set('direccion', e.target.value)}
          />
        </Campo>

        <Campo label="Provincia" htmlFor="feria-provincia" requerido error={errorDe('provincia')}>
          <TaxonomiaSelect
            campo="provincia"
            permitirOtro={false}
            uid={uid}
            id="feria-provincia"
            value={form.provincia}
            onChange={(v, label) => {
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
          <Campo label="Barrio" htmlFor="feria-barrio" error={errorDe('barrio')}>
            <TaxonomiaSelect
              campo="barrio"
              uid={uid}
              id="feria-barrio"
              value={form.barrio}
              onChange={(v, label) => {
                set('barrio', v);
                recordar('barrio', label);
              }}
              placeholder="Elegí el barrio"
            />
          </Campo>
        ) : (
          <Campo
            label="Ciudad"
            htmlFor="feria-ciudad"
            error={errorDe('ciudad')}
            ayuda={form.provincia ? undefined : 'Elegí primero la provincia.'}
          >
            <TaxonomiaSelect
              campo="ciudad"
              uid={uid}
              id="feria-ciudad"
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

        <Campo
          label="Coordenadas"
          htmlFor="feria-geo"
          comoGrupo
          error={errorDe('geo.lat') ?? errorDe('geo.lng') ?? errorDe('geo')}
          ayuda="Pegalas desde Google Maps. Una plaza es espacio público: el punto sale en el mapa."
          className="sm:col-span-2"
        >
          <CoordenadasSede
            id="feria-geo"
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

        <Campo
          label="Qué días abre"
          htmlFor="feria-dias"
          error={errorDe('dias')}
          ayuda="Como quieras: «Todos los días», «De lunes a sábado»."
          className="sm:col-span-2"
        >
          <input
            id="feria-dias"
            className={claseInput}
            maxLength={120}
            value={form.dias}
            onChange={(e) => set('dias', e.target.value)}
          />
        </Campo>

        {/*
          Las dos temporadas: el sitio muestra la que corresponde a la fecha
          (D-1295). El rango va en la ayuda para que se cargue sin adivinar.
        */}
        {TEMPORADAS_FERIA.map((t) => (
          <Campo
            key={t}
            label={`Horario de ${TITULO_DE_TEMPORADA[t].toLowerCase()}`}
            htmlFor={`feria-horario-${t}`}
            error={errorDe(`horario.${t}`)}
            ayuda={`Va ${RANGO_DE_TEMPORADA[t]}. Por ejemplo: «De 10 a 18».`}
          >
            <input
              id={`feria-horario-${t}`}
              className={claseInput}
              maxLength={120}
              value={form.horario[t]}
              onChange={(e) => set('horario', { ...form.horario, [t]: e.target.value })}
            />
          </Campo>
        ))}
      </div>

      <Campo label="Puestos" htmlFor="feria-puestos" comoGrupo>
        <PuestosEditor
          puestos={form.puestos}
          onChange={(p) => set('puestos', p)}
          fichas={fichas}
          errorDe={errorDe}
        />
      </Campo>

      <Campo label="Fotos" htmlFor="feria-imagenes" comoGrupo error={errorDe('imagenes')}>
        <GaleriaEditor
          imagenes={form.imagenes}
          onChange={(imagenes) => set('imagenes', imagenes)}
          tituloActividad={form.nombre}
          errorDe={errorDe}
        />
      </Campo>
    </MarcoDeFicha>
  );
}
