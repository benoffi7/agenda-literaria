/**
 * **La capa de datos de `/ferias`, del lado del panel** — B-2230.
 *
 * ⚠️ **Este módulo toca Firestore, así que NO puede llegar a una página
 * pública** (`tests/bundle-panel.test.ts`). Lo que el sitio necesita de una
 * feria está en `lib/feriaPublica.ts`, que es puro.
 *
 * Es la capa de `emprendimientos.ts` con dos diferencias: **no hay alta desde
 * afuera** (todo `origen: 'panel'`), y el formulario necesita la lista de
 * librerías y emprendimientos publicados para enlazar un puesto a su ficha
 * (`fichasParaPuestos`).
 */
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firestore-client';
import { asegurarSlugPublicable, slugDeGuiaDisponible } from '@/lib/slugDeGuia';
import { formAFeria, valorDeFicha } from '@/lib/feria-schema';
import { CIUDAD_POR_DEFECTO, DIRECTORIOS_DE_PUESTO } from '@/types/feria';
import { ESTADO_INICIAL, ESTADO_PUBLICO, type EstadoDirectorio, type IdDirectorio } from '@/lib/directorios';
import { geografiaNormalizada } from '@/lib/geografia.mjs';
import type { DirectorioDePuesto, Feria, FeriaConId, FeriaForm } from '@/types/feria';

const COL = 'ferias' satisfies IdDirectorio;

/** Tope de seguridad de la lectura del panel: con ocho ferias no se alcanza. */
export const LIMITE_FERIAS = 200;

/** Escucha el directorio entero, lo último cargado primero. */
export const observarFerias = (
  cb: (ls: FeriaConId[]) => void,
  onError: (e: Error) => void,
  cuantas = LIMITE_FERIAS,
): (() => void) =>
  onSnapshot(
    query(collection(db(), COL), orderBy('creadoEn', 'desc'), limit(cuantas)),
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Feria), id: d.id }))),
    onError,
  );

/** ¿Esta dirección web está libre? La guarda de aviso del formulario (B-909). */
export const slugDeFeriaDisponible = (slug: string, idActual?: string): Promise<boolean> =>
  slugDeGuiaDisponible(COL, slug, idActual);

/** Documento → formulario. La inversa de `formAFeria`. */
export const feriaAFormulario = (f: Feria): FeriaForm => ({
  nombre: f.nombre,
  slug: f.slug,
  descripcion: f.descripcion ?? '',
  imagenes: f.imagenes ?? [],
  direccion: f.direccion ?? '',
  ...geografiaNormalizada(f),
  ciudad: geografiaNormalizada(f).ciudad || CIUDAD_POR_DEFECTO,
  geo: f.geo ? { lat: String(f.geo.lat), lng: String(f.geo.lng) } : { lat: '', lng: '' },
  dias: f.dias ?? '',
  horario: {
    otonoInvierno: f.horario?.otonoInvierno ?? '',
    primaveraVerano: f.horario?.primaveraVerano ?? '',
  },
  // El `id` de cada puesto vuelve tal cual: es lo que lo identifica (trampa 2).
  puestos: (f.puestos ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre ?? '',
    instagram: p.instagram ?? '',
    horario: p.horario ?? '',
    atiende: p.atiende ?? '',
    whatsapp: p.whatsapp ?? '',
    whatsappPublico: p.whatsappPublico === true,
    ficha: valorDeFicha(p.ficha ?? null),
  })),
});

/**
 * Alta desde el panel. `publicar` decide si nace publicada (B-983); si no,
 * queda sin publicar, que es lo que hace de borrador.
 */
export const crearFeria = async (f: FeriaForm, publicar = false): Promise<string> => {
  const ref = doc(collection(db(), COL));
  await setDoc(ref, {
    ...formAFeria(f, publicar ? ESTADO_PUBLICO : ESTADO_INICIAL),
    creadoEn: serverTimestamp(),
  });
  return ref.id;
};

/** Edición de **contenido**: no toca `estado`, `origen`, `creadoEn` ni `revision`. */
export const guardarFeria = async (id: string, f: FeriaForm): Promise<void> => {
  const { estado, origen, revision, ...contenido } = formAFeria(f);
  void estado;
  void origen;
  void revision;
  await updateDoc(doc(db(), COL, id), contenido);
};

/** Mueve el estado y **firma la revisión**, como en los otros directorios. */
export const moverFeria = async (
  id: string,
  uid: string,
  estado: EstadoDirectorio,
  motivo: string | null = null,
): Promise<void> => {
  if (estado === ESTADO_PUBLICO) await asegurarSlugPublicable(COL, id);
  await updateDoc(doc(db(), COL, id), {
    estado,
    revision: { porUid: uid, en: serverTimestamp(), motivo },
  });
};

/** Una ficha a la que se puede enlazar un puesto. */
export interface FichaEnlazable {
  directorio: DirectorioDePuesto;
  slug: string;
  nombre: string;
}

/**
 * **Las librerías y emprendimientos publicados**, para el desplegable «Está en
 * la Guía» de cada puesto. Solo los publicados: su slug ya está congelado
 * (trampa 10), así que el enlace guardado no se rompe por un cambio de nombre.
 * Una lectura suelta al abrir el formulario, con `limit` de seguridad.
 */
export const fichasParaPuestos = async (): Promise<FichaEnlazable[]> => {
  const listas = await Promise.all(
    DIRECTORIOS_DE_PUESTO.map(async (directorio) => {
      const snap = await getDocs(
        query(collection(db(), directorio), where('estado', '==', ESTADO_PUBLICO), limit(500)),
      );
      return snap.docs.map((d) => {
        const datos = d.data() as { slug?: string; nombre?: string };
        return { directorio, slug: datos.slug ?? '', nombre: datos.nombre ?? '' };
      });
    }),
  );
  return listas
    .flat()
    .filter((f) => f.slug && f.nombre)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
};
