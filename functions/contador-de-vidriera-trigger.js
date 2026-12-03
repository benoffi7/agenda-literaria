/**
 * **El contador de los banners, expuesto** — B-2231, D-1279, tajada 3.
 *
 * La segunda `onRequest` pública del proyecto. Se llega por un rewrite de
 * Hosting (`/senal` en `firebase.json`), así que el navegador le habla al mismo
 * origen del sitio y un bloqueador no la reconoce por el dominio de las
 * Functions. Todo lo que decide está en `contador-de-vidriera.js`, puro.
 *
 * **Sin `cors`**: con el rewrite el pedido es del mismo origen, y el `Origin`
 * que manda el navegador se compara igual contra `ORIGENES_PERMITIDOS`. Abrirle
 * CORS sería invitar a que otro sitio la llame.
 *
 * **`maxInstances: 2`**: el tope por minuto es por instancia, así que pocas
 * instancias es lo que hace que el tope signifique algo. Si un día la home
 * tiene el tráfico para saturar dos, se sube con el número en la mano.
 *
 * Lee `/campanas` (las activas, solo `creatividades`) cada pocos minutos para
 * validar los ids, y escribe `/publicidadMetricas/*` con `FieldValue.increment`.
 * No escribe en `/campanas`, así que no dispara el rebuild ni a sí misma.
 */
import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { CUENTA_DE_SERVICIO, REGION } from './despliegue.js';
import { crearManejador } from './contador-de-vidriera.js';

export const contarVidriera = onRequest(
  {
    region: REGION,
    serviceAccount: CUENTA_DE_SERVICIO,
    invoker: 'public',
    maxInstances: 2,
    memory: '256MiB',
    timeoutSeconds: 10,
  },
  crearManejador({
    leerCampanas: async () => {
      const snap = await getFirestore()
        .collection('campanas')
        .where('estado', '==', 'activa')
        .select('estado', 'creatividades')
        .get();
      return snap.docs.map((d) => ({ id: d.id, datos: d.data() }));
    },
    volcar: (id, escritura) =>
      getFirestore().doc(`publicidadMetricas/${id}`).set(escritura, { merge: true }),
    incrementar: (n) => FieldValue.increment(n),
    avisar: (mensaje, campos) => logger.warn(mensaje, campos),
  }),
);
