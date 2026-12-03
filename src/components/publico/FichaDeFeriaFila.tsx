import { claseBloque, claseEnlace, claseRotulo } from '@/components/sitio/estilos';
import type { FichaDeFeria } from '@/lib/feriaPublica';

/**
 * Una feria en el listado de `/guia/ferias` — B-2230. La misma fila la pinta el
 * build y la island después de hidratar con `/ferias.json` (el criterio de
 * `FichaDeEmprendimientoFila`). Sin imágenes y sin puestos: en el listado se
 * recorre el nombre, la zona y los días; los puestos están en la ficha.
 *
 * Es puro: recibe la ficha ya armada por `feriaPublica.ts`.
 */
export function FichaDeFeriaFila({ ficha }: { ficha: FichaDeFeria }) {
  const puestos = ficha.puestos.length;
  return (
    <li className={`flex min-w-0 flex-col p-5 sm:p-6 ${claseBloque}`}>
      <p className={claseRotulo}>
        {[
          ...ficha.zona.map((p) => p.texto),
          puestos > 0 ? `${puestos} ${puestos === 1 ? 'puesto' : 'puestos'}` : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>

      <h2 className="headline-sm mt-1 text-tinta">
        <a className={claseEnlace} href={ficha.ruta}>
          {ficha.nombre}
        </a>
      </h2>

      <p className="body-sm mt-1 text-super">{ficha.direccion}</p>

      {ficha.dias && <p className="body-sm mt-1 text-super">{ficha.dias}</p>}

      {ficha.descripcion && (
        <p className="body-md mt-3 max-w-[65ch] text-super">{ficha.descripcion}</p>
      )}
    </li>
  );
}
