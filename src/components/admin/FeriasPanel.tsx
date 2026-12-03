import { useEffect, useRef, useState } from 'react';
import { textoDeFallo } from '@/lib/fallosDelPanel';
import { claseBotonPrimario } from '@/components/campos/Campo';
import { DirectorioPanel, type FichaDeDirectorio } from '@/components/admin/DirectorioPanel';
import { FeriaFormulario } from '@/components/admin/FeriaFormulario';
import { medirFuncion } from '@/lib/analytics';
import { esPendienteDeRevision, type EstadoDirectorio } from '@/lib/directorios';
import { moverFeria, observarFerias } from '@/lib/ferias';
import type { FeriaConId } from '@/types/feria';

/**
 * **La pantalla de ferias del panel** — B-2230. El mismo pegamento que la de
 * emprendimientos: la lista genérica (`DirectorioPanel`), el formulario propio
 * (`FeriaFormulario`, con los puestos adentro) y la capa de datos
 * (`lib/ferias.ts`). Acá no llega nada de afuera: lo que está «sin publicar» es
 * lo que el equipo guardó sin terminar.
 */
interface Props {
  usuario: { uid: string };
  onAbrirFormulario: (ficha?: FeriaConId) => void;
  editando: FeriaConId | 'nueva' | null;
  onGuardado: () => void;
  onCancelar: () => void;
}

export function FeriasPanel({ usuario, onAbrirFormulario, editando, onGuardado, onCancelar }: Props) {
  const [ferias, setFerias] = useState<FeriaConId[]>([]);
  const [fallo, setFallo] = useState<string | null>(null);
  const medido = useRef(false);

  useEffect(
    () =>
      observarFerias(
        (ls) => {
          setFerias(ls);
          if (!medido.current) {
            medido.current = true;
            medirFuncion('ferias-abrir', undefined, ls.filter(esPendienteDeRevision).length);
          }
        },
        (e) => setFallo(e.message),
      ),
    [],
  );

  if (editando) {
    return (
      <FeriaFormulario
        uid={usuario.uid}
        inicial={editando === 'nueva' ? undefined : editando}
        onGuardado={onGuardado}
        onCancelar={onCancelar}
      />
    );
  }

  const fichas: FichaDeDirectorio[] = ferias.map((f) => ({
    id: f.id,
    nombre: f.nombre,
    slug: f.slug,
    estado: f.estado,
    origen: f.origen,
    publicadaAlgunaVez: f.publicadaAlgunaVez,
  }));

  const porId = new Map(ferias.map((f) => [f.id, f]));

  const mover = async (ficha: FichaDeDirectorio, estado: EstadoDirectorio) => {
    try {
      await moverFeria(ficha.id, usuario.uid, estado);
      setFallo(null);
    } catch (e: unknown) {
      setFallo(textoDeFallo(e, { respaldo: 'No se pudo mover la feria' }));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <button type="button" onClick={() => onAbrirFormulario()} className={claseBotonPrimario}>
          Cargar una feria
        </button>
      </div>

      <DirectorioPanel
        directorio="ferias"
        fichas={fichas}
        fallo={fallo}
        onMover={mover}
        onEditar={(f) => {
          const feria = porId.get(f.id);
          if (feria) onAbrirFormulario(feria);
        }}
        detalle={(f) => {
          const feria = porId.get(f.id);
          if (!feria) return null;
          const puestos = feria.puestos?.length ?? 0;
          return (
            <>
              {feria.direccion}
              {` · ${puestos} ${puestos === 1 ? 'puesto' : 'puestos'}`}
            </>
          );
        }}
      />
    </div>
  );
}
