import { Campo, claseInput } from '@/components/campos/Campo';
import { FilasEditor } from '@/components/campos/FilasEditor';
import { duplicarPuesto, puestoVacio } from '@/lib/puestos';
import type { FichaEnlazable } from '@/lib/ferias';
import type { PuestoForm } from '@/types/feria';

/**
 * **Los puestos de una feria** — B-2230. Filas dinámicas sobre el mismo chasis
 * que el editor de encuentros (`FilasEditor`): agregar, duplicar y sacar, y cada
 * fila con su id `pst_<uuid>` generado al crearla (`puestoVacio`), nunca por
 * índice (trampa 2). Editar y borrar van por id.
 *
 * **El WhatsApp nace oculto.** La casilla «Se puede publicar» está apagada por
 * defecto y lo dice al lado: lo carga el equipo sobre el número de otra persona,
 * y sin la casilla no sale al sitio (`feriaPublica.ts`).
 */
interface Props {
  puestos: PuestoForm[];
  onChange: (p: PuestoForm[]) => void;
  /** Las librerías y emprendimientos publicados, para «Está en Espacios». */
  fichas: readonly FichaEnlazable[];
  errorDe: (ruta: string) => string | undefined;
}

const TEXTO_DIRECTORIO: Record<FichaEnlazable['directorio'], string> = {
  librerias: 'Librería',
  emprendimientos: 'Emprendimiento',
};

export function PuestosEditor({ puestos, onChange, fichas, errorDe }: Props) {
  return (
    <FilasEditor
      filas={puestos}
      onChange={onChange}
      singular="puesto"
      plural="puestos"
      nueva={() => puestoVacio()}
      duplicar={duplicarPuesto}
      error={errorDe('puestos')}
      etiquetaBorrar={(p, i) => `Sacar el puesto ${p.nombre || i + 1}`}
    >
      {(p, i, editar) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo
            label="Nombre del puesto"
            htmlFor={`${p.id}-nombre`}
            requerido
            error={errorDe(`puestos.${i}.nombre`)}
          >
            <input
              id={`${p.id}-nombre`}
              className={claseInput}
              maxLength={80}
              value={p.nombre}
              onChange={(e) => editar({ nombre: e.target.value })}
            />
          </Campo>

          <Campo
            label="Quién atiende"
            htmlFor={`${p.id}-atiende`}
            error={errorDe(`puestos.${i}.atiende`)}
            ayuda="Se publica: «Atiende: …»."
          >
            <input
              id={`${p.id}-atiende`}
              className={claseInput}
              maxLength={80}
              value={p.atiende}
              onChange={(e) => editar({ atiende: e.target.value })}
            />
          </Campo>

          <Campo
            label="Horario"
            htmlFor={`${p.id}-horario`}
            error={errorDe(`puestos.${i}.horario`)}
            ayuda="Si es distinto del de la feria: «Sábados y domingos»."
          >
            <input
              id={`${p.id}-horario`}
              className={claseInput}
              maxLength={120}
              value={p.horario}
              onChange={(e) => editar({ horario: e.target.value })}
            />
          </Campo>

          <Campo label="Instagram" htmlFor={`${p.id}-instagram`} error={errorDe(`puestos.${i}.instagram`)}>
            <input
              id={`${p.id}-instagram`}
              className={claseInput}
              placeholder="@usuario o el link del perfil"
              value={p.instagram}
              onChange={(e) => editar({ instagram: e.target.value })}
            />
          </Campo>

          <Campo
            label="WhatsApp"
            htmlFor={`${p.id}-whatsapp`}
            error={errorDe(`puestos.${i}.whatsapp`)}
            ayuda="Con código de país: 5491122223333."
          >
            <input
              id={`${p.id}-whatsapp`}
              className={claseInput}
              inputMode="tel"
              value={p.whatsapp}
              onChange={(e) => editar({ whatsapp: e.target.value })}
            />
          </Campo>

          <Campo label="¿Se publica el WhatsApp?" htmlFor={`${p.id}-whatsapp-publico`} comoGrupo>
            <label className="flex min-h-touch items-center gap-2 text-sm">
              <input
                id={`${p.id}-whatsapp-publico`}
                type="checkbox"
                checked={p.whatsappPublico}
                onChange={(e) => editar({ whatsappPublico: e.target.checked })}
              />
              Es del puesto y se puede publicar
            </label>
            <p className="mt-1 text-xs text-tinta/70">
              Si no la marcás, el número queda guardado para el equipo y no sale en el sitio.
            </p>
          </Campo>

          <Campo
            label="Está en Espacios"
            htmlFor={`${p.id}-ficha`}
            error={errorDe(`puestos.${i}.ficha`)}
            ayuda="Si el puesto ya tiene su ficha de librería o de emprendimiento, el sitio la enlaza."
            className="sm:col-span-2"
          >
            <select
              id={`${p.id}-ficha`}
              className={claseInput}
              value={p.ficha}
              onChange={(e) => editar({ ficha: e.target.value })}
            >
              <option value="">No tiene ficha</option>
              {fichas.map((f) => (
                <option key={`${f.directorio}:${f.slug}`} value={`${f.directorio}:${f.slug}`}>
                  {f.nombre} ({TEXTO_DIRECTORIO[f.directorio]})
                </option>
              ))}
              {/* La ficha enlazada que se bajó del sitio sigue visible para poder cambiarla. */}
              {p.ficha && !fichas.some((f) => `${f.directorio}:${f.slug}` === p.ficha) && (
                <option value={p.ficha}>{p.ficha.split(':')[1]} (ya no está publicada)</option>
              )}
            </select>
          </Campo>
        </div>
      )}
    </FilasEditor>
  );
}
