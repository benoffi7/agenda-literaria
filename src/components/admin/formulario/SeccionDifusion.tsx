/**
 * §3.2 — trabajo interno: no sale al sitio público ni al calendario (§5.1).
 */
import { Seccion } from '@/components/admin/campos-del-panel';
import { Campo, claseInput } from '@/components/campos/Campo';
import { ChipsInput } from '@/components/campos/ChipsInput';
import type { PropsSeccion } from '@/components/admin/formulario/PropsSeccion';

type Props = Pick<PropsSeccion, 'form' | 'set'> & {
  /**
   * B-184 — sube cuando la barra manda a un campo de esta sección: arranca
   * cerrada, y un error adentro de un acordeón cerrado no se ve en ninguna
   * parte de la pantalla.
   */
  pedidoDeApertura?: number;
};

export function SeccionDifusion({ form, set, pedidoDeApertura }: Props) {
  return (
    <Seccion
      ancla="difusion"
      pedidoDeApertura={pedidoDeApertura}
      titulo="Difusión"
      conAyuda
      descripcion="Uso interno. Nunca sale al sitio público ni al calendario."
      colapsable
      abiertaPorDefecto={false}
      insignia="interno"
    >
      <div className="grid gap-4">
        <Campo
          label="Arrobar al publicar"
          htmlFor="difusion-arrobar"
          ayuda="Enter o coma para agregar. Backspace borra el último."
        >
          <ChipsInput
            id="difusion-arrobar"
            value={form.difusion.arrobar}
            onChange={(arrobar) => set('difusion', { ...form.difusion, arrobar })}
            placeholder="@casabrandon"
            etiquetaQuitar={(h) => `Dejar de arrobar a ${h}`}
          />
        </Campo>
        {/*
          B-2176 (D-1297) — el pie del texto para redes suma solo las cuentas
          del organizador y del tallerista; estas casillas las sacan en esta
          actividad. La del tallerista aparece solo si hay tallerista.
        */}
        <fieldset className="grid min-w-0 gap-1">
          <legend className="mb-1 text-sm font-medium">En el texto para redes</legend>
          <label className="flex min-h-touch items-center gap-2 text-base sm:text-sm">
            <input
              type="checkbox"
              checked={form.difusion.noArrobarOrganizador ?? false}
              onChange={(e) =>
                set('difusion', { ...form.difusion, noArrobarOrganizador: e.target.checked })
              }
            />
            No arrobar al organizador
          </label>
          {form.tallerista && (
            <label className="flex min-h-touch items-center gap-2 text-base sm:text-sm">
              <input
                type="checkbox"
                checked={form.difusion.noArrobarTallerista ?? false}
                onChange={(e) =>
                  set('difusion', { ...form.difusion, noArrobarTallerista: e.target.checked })
                }
              />
              No arrobar al tallerista
            </label>
          )}
        </fieldset>
        <Campo label="Notas internas" htmlFor="difusion-notas">
          <textarea
            id="difusion-notas"
            className={`${claseInput} min-h-20`}
            value={form.difusion.notas}
            onChange={(e) => set('difusion', { ...form.difusion, notas: e.target.value })}
          />
        </Campo>
      </div>
    </Seccion>
  );
}
