/**
 * La lectura de `sistema/estado-del-catalogo` — B-379, D-1297. Solo el acceso;
 * la interpretación es `tableroGuardado.ts`.
 *
 * `sistema/*` es `read: if esAdmin()` y `write: if false` en `firestore.rules`:
 * la escribe solo la Function (`functions/estado-del-catalogo.js`).
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firestore-client';

export const RUTA_ESTADO_DEL_CATALOGO = ['sistema', 'estado-del-catalogo'] as const;

/** Los datos crudos, o `null`. **No tira nunca**: sin documento, el panel calcula solo. */
export const leerTableroDelServidor = async (): Promise<unknown> => {
  try {
    const snap = await getDoc(doc(db(), ...RUTA_ESTADO_DEL_CATALOGO));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
};
