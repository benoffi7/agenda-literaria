import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';

/**
 * **Estado de una pantalla del panel que sobrevive a desmontarla** — barrido de
 * navegación del 2026-12-05 (B-2252, B-2253, B-2256).
 *
 * Es `useState` con una clave: el valor queda guardado en un store de módulo y
 * la pantalla lo recupera al volver a montarse. El caso es siempre el mismo:
 * una bandeja con un filtro o una pestaña elegida abre un formulario, el router
 * la desmonta, y al volver nacía con el valor inicial —«Solo para revisar»
 * destildado, el hueco «Foto» vuelto a «punto en el mapa»—.
 *
 * Es la versión chica de lo que hicieron B-955 (los filtros del listado) y
 * B-2250 (la posición del calendario) subiendo el estado al chasis: para un
 * valor de UI de una sola pantalla, cablear props por `AdminApp` y el router no
 * paga. Como el store de `formulario-sucio.ts`, **es de una sola pestaña**: no
 * se persiste ni viaja a Firestore, y muere al recargar. Un filtro pegado de
 * ayer es peor que ninguno (B-955).
 *
 * La clave tiene que ser única por pantalla y por cosa: `'faltantes/hueco'`,
 * `'librerias/soloRevisar'`.
 */
const recordados = new Map<string, unknown>();

export function useEstadoRecordado<T>(clave: string, inicial: T): [T, Dispatch<SetStateAction<T>>] {
  const [valor, setValor] = useState<T>(() =>
    recordados.has(clave) ? (recordados.get(clave) as T) : inicial,
  );
  const set = useCallback<Dispatch<SetStateAction<T>>>(
    (cambio) =>
      setValor((previo) => {
        const nuevo = typeof cambio === 'function' ? (cambio as (p: T) => T)(previo) : cambio;
        recordados.set(clave, nuevo);
        return nuevo;
      }),
    [clave],
  );
  return [valor, set];
}

/** Para los tests: cada caso arranca sin recuerdos. */
export const olvidarEstadosRecordados = (): void => recordados.clear();
