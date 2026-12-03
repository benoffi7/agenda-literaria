import type { PuestoForm } from '@/types/feria';

/**
 * **Los puestos de una feria** — B-2230.
 *
 * Trampa 2 del §13: el id del puesto se genera **al crear la fila** del
 * formulario, nunca por índice del array. Con el índice, sacar el tercer puesto
 * renumera los que siguen, y React reusa el estado de una fila en la de al lado.
 * Mismo patrón y mismo fallback que `nuevaSesionId()`.
 */
export const nuevoPuestoId = (): string => {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `pst_${uuid}`;
};

/** Un puesto nuevo, vacío. El WhatsApp nace **sin publicar** (B-2230). */
export const puestoVacio = (): PuestoForm => ({
  id: nuevoPuestoId(),
  nombre: '',
  instagram: '',
  horario: '',
  atiende: '',
  whatsapp: '',
  whatsappPublico: false,
  ficha: '',
});

/**
 * Duplica un puesto **con id nuevo**: copiar el id sería tener dos filas con el
 * mismo, que es la trampa 2 por la puerta de al lado. **Y sin los datos de la
 * persona**: copiar la casilla del WhatsApp copiaría también su permiso de
 * publicarse (la clase de B-819), y el número nuevo saldría sin que nadie lo
 * decida. Quién atiende y el número se cargan de nuevo.
 */
export const duplicarPuesto = (p: PuestoForm): PuestoForm => ({
  ...p,
  id: nuevoPuestoId(),
  atiende: '',
  whatsapp: '',
  whatsappPublico: false,
});

/**
 * El patrón del id: el mismo lo valida el schema al guardar y lo filtra la
 * proyección pública. Admite el uuid y el fallback de `nuevoPuestoId`.
 */
export const RE_ID_PUESTO = /^pst_[A-Za-z0-9-]{8,64}$/;
