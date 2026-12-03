/**
 * **Leer y escribir la publicidad, del lado del panel** — B-2231, D-1279.
 *
 * ⚠️ Toca Firestore, así que **no puede llegar a una página pública** (el mismo
 * corte que `efemerides.ts` y `efemeridePublica.ts`). Acá no se decide nada: lo
 * que se escribe sale de `formACampana` y `formAAnunciante` (`modelo.ts`).
 *
 * Las firmas son las de todo el panel: `createdAt`/`updatedAt` con
 * `serverTimestamp()` porque la regla exige `request.time`, y
 * `createdBy`/`updatedBy` con el uid propio. Los `Date` de `desde`/`hasta` los
 * convierte el SDK a `Timestamp` al escribir (trampa 1: nunca un string).
 */
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  limit,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firestore-client';
import { formAAnunciante, formACampana, slugDeCampana } from '@/lib/publicidad/modelo';
import type {
  Anunciante,
  AnuncianteConId,
  AnuncianteForm,
  Campana,
  CampanaConId,
  CampanaForm,
  ColeccionDeFicha,
  EstadoDeCampana,
} from '@/types/publicidad';

export const COL_ANUNCIANTES = 'anunciantes';
export const COL_CAMPANAS = 'campanas';

/** Tope holgado: existe para que una colección que crece no baje entera sin límite. */
const LIMITE = 500;

export const observarAnunciantes = (
  cb: (xs: AnuncianteConId[]) => void,
  onError: (e: Error) => void,
): (() => void) =>
  onSnapshot(
    query(collection(db(), COL_ANUNCIANTES), limit(LIMITE)),
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Anunciante), id: d.id }))),
    onError,
  );

export const observarCampanas = (
  cb: (xs: CampanaConId[]) => void,
  onError: (e: Error) => void,
): (() => void) =>
  onSnapshot(
    query(collection(db(), COL_CAMPANAS), limit(LIMITE)),
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Campana), id: d.id }))),
    onError,
  );

export const crearAnunciante = async (f: AnuncianteForm, uid: string): Promise<string> => {
  const ref = doc(collection(db(), COL_ANUNCIANTES));
  await setDoc(ref, {
    ...formAAnunciante(f),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: uid,
    updatedBy: uid,
  });
  return ref.id;
};

export const guardarAnunciante = async (id: string, f: AnuncianteForm, uid: string) =>
  updateDoc(doc(db(), COL_ANUNCIANTES, id), {
    ...formAAnunciante(f),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

export const borrarAnunciante = (id: string) => deleteDoc(doc(db(), COL_ANUNCIANTES, id));

export const crearCampana = async (f: CampanaForm, uid: string): Promise<string> => {
  const ref = doc(collection(db(), COL_CAMPANAS));
  await setDoc(ref, {
    ...formACampana(f),
    slug: slugDeCampana(f.nombre),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: uid,
    updatedBy: uid,
  });
  return ref.id;
};

/** Edición: sin `slug` ni `createdAt`/`createdBy`, que la regla exige intactos. */
export const guardarCampana = async (id: string, f: CampanaForm, uid: string) =>
  updateDoc(doc(db(), COL_CAMPANAS, id), {
    ...formACampana(f),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

/** Pausar o reanudar la campaña entera, o cambiarle el estado: una escritura. */
export const moverCampana = (id: string, estado: EstadoDeCampana, uid: string) =>
  updateDoc(doc(db(), COL_CAMPANAS, id), {
    estado,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

/**
 * Pausar o reanudar **un** banner. Reescribe el array entero —las reglas no
 * pueden tocar un elemento— pero desde el documento que la pantalla ya tiene, con
 * solo ese `pausada` cambiado.
 */
export const pausarBanner = (campana: CampanaConId, bannerId: string, pausada: boolean, uid: string) =>
  updateDoc(doc(db(), COL_CAMPANAS, campana.id), {
    creatividades: campana.creatividades.map((c) =>
      c.id === bannerId ? { ...c, pausada } : c,
    ),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  });

export const borrarCampana = (id: string) => deleteDoc(doc(db(), COL_CAMPANAS, id));

/**
 * Las fichas de una colección de Espacios, para elegir la del anunciante. Solo
 * el nombre: es un desplegable.
 */
export const listarFichas = async (
  coleccion: ColeccionDeFicha,
): Promise<{ id: string; nombre: string }[]> => {
  const snap = await getDocs(query(collection(db(), coleccion), limit(1000)));
  return snap.docs
    .map((d) => ({ id: d.id, nombre: String(d.data().nombre ?? d.id) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
};
