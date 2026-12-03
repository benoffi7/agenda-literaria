/**
 * **La publicidad contra el emulador** — B-2231, D-1279.
 *
 * Lo que las reglas prometen y el panel da por hecho:
 *
 *  - el admin carga anunciantes y campañas con la forma que escribe
 *    `lib/publicidad/datos.ts`;
 *  - **nadie más lee ni escribe**: ni un anónimo, ni una cuenta sin claim, ni el
 *    publicador (el contacto del anunciante y lo que paga son datos de un
 *    tercero, y lo comercial es del dueño);
 *  - el `slug` de la campaña no cambia (es el `utm_campaign` de los links ya
 *    publicados);
 *  - las métricas las escribe **solo** la Function: ni el admin.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { initializeApp as initAdmin, deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth } from '@/lib/firebase-client';
import { db } from '@/lib/firestore-client';
import {
  anuncianteVacio,
  campanaVacia,
  creatividadVacia,
  formAAnunciante,
  formACampana,
  slugDeCampana,
} from '@/lib/publicidad/modelo';
import type { CampanaForm } from '@/types/publicidad';
import {
  PROJECT_ID,
  cargarReglas,
  emuladorAuthVivo,
  emuladorVivo,
  limpiarFirestore,
} from './emulador';
import { entrarComo, uidDe } from './fixtures/credenciales-del-emulador';
import { denegada } from './fixtures/rechazos-del-emulador';

const vivo = (await emuladorVivo()) && (await emuladorAuthVivo());
const REGLAS = fileURLToPath(new URL('../firestore.rules', import.meta.url));

const UID = uidDe('uid_publicidad_admin');
const UID_PELADO = uidDe('uid_publicidad_sin_claim');
const UID_PUBLICADOR = uidDe('uid_publicidad_publicador');

const anunciante = (uid = UID) => ({
  ...formAAnunciante({ ...anuncianteVacio(), nombre: 'Librería del Centro', contacto: 'a@b.c' }),
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  createdBy: uid,
  updatedBy: uid,
});

const formDeCampana = (): CampanaForm => {
  const c = creatividadVacia('2026-12-01');
  return {
    ...campanaVacia(),
    nombre: 'Navidad 2026',
    anuncianteId: 'anu_1',
    estado: 'activa',
    montoArs: '50000',
    creatividades: [
      {
        ...c,
        slots: ['home-listado'],
        ancha: { url: 'https://x/a.jpg', storagePath: 'imagenes/img_a.jpg', ancho: 2400, alto: 600 },
        compacta: { url: 'https://x/b.jpg', storagePath: 'imagenes/img_b.jpg', ancho: 1200, alto: 900 },
        link: 'https://libreria.example',
        alt: 'Diez por ciento de descuento en diciembre',
      },
    ],
  };
};

const campana = (uid = UID) => ({
  ...formACampana(formDeCampana()),
  slug: slugDeCampana('Navidad 2026'),
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  createdBy: uid,
  updatedBy: uid,
});

let n = 0;
const id = (p: string) => `${p}_${Date.now()}_${n++}`;

describe.skipIf(!vivo)('publicidad contra el emulador — B-2231', () => {
  beforeAll(async () => {
    await limpiarFirestore();
    await cargarReglas(REGLAS);
    await entrarComo(UID, { admin: true });
  }, 30_000);

  describe('el admin', () => {
    it('crea y lee un anunciante y una campaña con sus banners', async () => {
      await entrarComo(UID, { admin: true });
      const a = doc(db(), 'anunciantes', id('anu'));
      await setDoc(a, anunciante());
      expect((await getDoc(a)).data()!.nombre).toBe('Librería del Centro');

      const c = doc(db(), 'campanas', id('cam'));
      await setDoc(c, campana());
      const leida = (await getDoc(c)).data()!;
      expect(leida.creatividades).toHaveLength(1);
      // Trampa 1: un Timestamp, nunca un string.
      expect(typeof leida.creatividades[0].desde.toDate).toBe('function');
      expect(leida.creatividades[0].id).toMatch(/^ban_/);
      expect((await getDocs(collection(db(), 'campanas'))).size).toBeGreaterThan(0);
    });

    it('edita una campaña sin tocar el slug, y no puede cambiarlo', async () => {
      await entrarComo(UID, { admin: true });
      const c = doc(db(), 'campanas', id('cam'));
      await setDoc(c, campana());
      await updateDoc(c, { estado: 'pausada', updatedAt: serverTimestamp(), updatedBy: UID });
      expect((await getDoc(c)).data()!.estado).toBe('pausada');
      await denegada(
        updateDoc(c, { slug: 'otro', updatedAt: serverTimestamp(), updatedBy: UID }),
        'cambiar el slug de una campaña',
      );
    });

    it('no escribe una campaña con un estado o una modalidad inventados', async () => {
      await entrarComo(UID, { admin: true });
      await denegada(
        setDoc(doc(db(), 'campanas', id('cam')), { ...campana(), estado: 'gratis' }),
        'estado inventado',
      );
      await denegada(
        setDoc(doc(db(), 'campanas', id('cam')), { ...campana(), modalidad: 'trueque' }),
        'modalidad inventada',
      );
    });

    it('lee las métricas pero no las escribe: son de la Function', async () => {
      const mid = `2026-12-01_ban_${Date.now()}`;
      const app = initAdmin({ projectId: PROJECT_ID }, `pub-${Date.now()}`);
      await getAdminFirestore(app)
        .doc(`publicidadMetricas/${mid}`)
        .set({ dia: '2026-12-01', bannerId: 'ban_x', campanaId: 'c', impresiones: {}, clicks: {} });
      await deleteAdminApp(app);

      await entrarComo(UID, { admin: true });
      expect((await getDoc(doc(db(), 'publicidadMetricas', mid))).exists()).toBe(true);
      await denegada(
        updateDoc(doc(db(), 'publicidadMetricas', mid), { 'impresiones.home-listado': 1000 }),
        'el admin inflando una métrica',
      );
    });
  });

  describe('nadie más', () => {
    const cuentas = [
      ['un anónimo', async () => signOut(auth())],
      ['una cuenta sin claim', async () => entrarComo(UID_PELADO)],
      ['el publicador', async () => entrarComo(UID_PUBLICADOR, { publicador: true, ciudad: 'caba' })],
    ] as const;

    for (const [quien, entrar] of cuentas) {
      it(`${quien} no lee ni escribe anunciantes, campañas ni métricas`, async () => {
        await entrarComo(UID, { admin: true });
        const a = doc(db(), 'anunciantes', id('anu'));
        const c = doc(db(), 'campanas', id('cam'));
        await setDoc(a, anunciante());
        await setDoc(c, campana());

        await entrar();
        const uid = auth().currentUser?.uid ?? 'nadie';
        await denegada(getDoc(a), `${quien} leyendo un anunciante`);
        await denegada(getDoc(c), `${quien} leyendo una campaña`);
        await denegada(getDocs(collection(db(), 'campanas')), `${quien} listando campañas`);
        await denegada(
          getDocs(collection(db(), 'publicidadMetricas')),
          `${quien} listando métricas`,
        );
        await denegada(
          setDoc(doc(db(), 'anunciantes', id('anu')), anunciante(uid)),
          `${quien} creando un anunciante`,
        );
        await denegada(
          setDoc(doc(db(), 'campanas', id('cam')), campana(uid)),
          `${quien} creando una campaña`,
        );
        await denegada(
          updateDoc(c, { estado: 'pausada', updatedAt: serverTimestamp(), updatedBy: uid }),
          `${quien} pausando una campaña`,
        );
      });
    }
  });
});
