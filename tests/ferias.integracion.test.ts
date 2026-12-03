/**
 * **`/ferias` contra el emulador** — B-2230.
 *
 * Lo que la regla promete y un test de texto no puede probar: que solo un
 * admin escribe y lee, que no hay `create` anónimo (las ferias las carga el
 * equipo), que el slug se congela al publicar (trampa 10) y que la lista de
 * puestos tiene tope (B-842: la regla no itera, pero cuenta).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { signOut } from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { entrarComo, uidDe } from './fixtures/credenciales-del-emulador';
import { auth } from '@/lib/firebase-client';
import { db } from '@/lib/firestore-client';
import { feriaVacia, formAFeria } from '@/lib/feria-schema';
import { moverFeria } from '@/lib/ferias';
import { puestoVacio } from '@/lib/puestos';
import { MAX_PUESTOS_FERIA, type FeriaForm } from '@/types/feria';
import { cargarReglas, emuladorAuthVivo, emuladorVivo, limpiarFirestore } from './emulador';
import { denegada } from './fixtures/rechazos-del-emulador';

const vivo = (await emuladorVivo()) && (await emuladorAuthVivo());
const REGLAS = fileURLToPath(new URL('../firestore.rules', import.meta.url));

const UID = uidDe('uid_ferias_admin');
const UID_PUBLICADOR = uidDe('uid_ferias_publicador');

const form = (over: Partial<FeriaForm> = {}): FeriaForm => ({
  ...feriaVacia(),
  nombre: 'Feria de Parque Centenario',
  direccion: 'Franklin y Leopoldo Marechal',
  barrio: 'caballito',
  dias: 'Todos los días',
  horario: { otonoInvierno: 'De 10 a 18', primaveraVerano: 'De 10 a 20' },
  puestos: [{ ...puestoVacio(), nombre: 'Libros de Marta', atiende: 'Marta', whatsapp: '5491122223333' }],
  ...over,
});

const documento = (over: Record<string, unknown> = {}, f: FeriaForm = form()) => ({
  ...formAFeria(f),
  creadoEn: serverTimestamp(),
  ...over,
});

describe.skipIf(!vivo)('ferias contra el emulador — B-2230', () => {
  beforeAll(async () => {
    await limpiarFirestore();
    await cargarReglas(REGLAS);
    await entrarComo(UID, { admin: true });
  }, 30_000);

  it('un admin crea una feria sin publicar y la lee', async () => {
    await setDoc(doc(db(), 'ferias', 'f_ok'), documento());
    const snap = await getDoc(doc(db(), 'ferias', 'f_ok'));
    expect(snap.data()?.puestos).toHaveLength(1);
  });

  it('y la puede crear ya publicada', async () => {
    await setDoc(doc(db(), 'ferias', 'f_publicada'), documento({ estado: 'publicado' }, form({ nombre: 'Feria de Plaza Italia' })));
  });

  it('pero no con otro origen ni con la revisión firmada de antemano', async () => {
    await denegada(setDoc(doc(db(), 'ferias', 'f_origen'), documento({ origen: 'formulario-publico' })));
    await denegada(
      setDoc(doc(db(), 'ferias', 'f_revision'), documento({ revision: { porUid: UID, en: null, motivo: null } })),
    );
  });

  it('un campo que el modelo no conoce no entra', async () => {
    await denegada(setDoc(doc(db(), 'ferias', 'f_campo'), documento({ contactoDeQuienCargo: null })));
  });

  it('la lista de puestos tiene tope', async () => {
    const muchos = Array.from({ length: MAX_PUESTOS_FERIA + 1 }, () => ({ ...puestoVacio(), nombre: 'P' }));
    await denegada(setDoc(doc(db(), 'ferias', 'f_tope'), documento({}, form({ puestos: muchos }))));
  });

  it('nadie de afuera crea, lee ni lista: no hay formulario público', async () => {
    await signOut(auth());
    await denegada(setDoc(doc(db(), 'ferias', 'f_anonima'), documento()), 'create anónimo');
    await denegada(getDoc(doc(db(), 'ferias', 'f_publicada')), 'get anónimo');
    await denegada(getDocs(collection(db(), 'ferias')), 'list anónimo');
    await entrarComo(UID, { admin: true });
  });

  it('un publicador no lee, no edita y no borra', async () => {
    await entrarComo(UID_PUBLICADOR, { publicador: true });
    await denegada(getDoc(doc(db(), 'ferias', 'f_ok')), 'get publicador');
    await denegada(updateDoc(doc(db(), 'ferias', 'f_ok'), { dias: 'Nunca' }));
    await denegada(deleteDoc(doc(db(), 'ferias', 'f_ok')));
    await entrarComo(UID, { admin: true });
  });

  it('publicar firma la revisión, y después el slug queda fijo — trampa 10', async () => {
    await moverFeria('f_ok', UID, 'publicado');
    expect((await getDoc(doc(db(), 'ferias', 'f_ok'))).data()?.estado).toBe('publicado');
    await denegada(updateDoc(doc(db(), 'ferias', 'f_ok'), { slug: 'otra-direccion' }));
    // Editar los puestos sí se puede.
    await updateDoc(doc(db(), 'ferias', 'f_ok'), { puestos: [] });
  });
});
