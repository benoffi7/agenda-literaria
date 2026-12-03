import { useEffect, useState } from 'react';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { db } from '@/lib/firestore-client';
import { observarPendientes } from '@/lib/bandejaDePropuestas';
import { observarCampanas } from '@/lib/publicidad/datos';
import { porVencer } from '@/lib/publicidad/ocupacion';
import { ESTADO_INICIAL, IDS_DE_DIRECTORIO, type IdDirectorio } from '@/lib/directorios';
import { usePendientesDeAprobacion } from '@/components/admin/useOpciones';
import { CONTEO_VACIO, type ConteoParaRevisar } from '@/lib/paraRevisar';

/**
 * **Lo que espera una decisión, contado** — B-2243. Lo leen el número del menú
 * («Para revisar») y la bandeja.
 *
 * ── Cuánto cuesta ────────────────────────────────────────────────────────
 * Las fichas de Espacios **no se leen**: se cuentan con `getCountFromServer`,
 * una consulta de conteo por directorio (cobra una lectura por cada mil fichas
 * contadas) en vez de bajar la colección entera. Se cuentan al abrir el panel y
 * cada vez que cambia `refrescar` —el chasis le pasa la pantalla abierta—, así
 * que al volver de decidir una ficha el número ya está al día.
 *
 * Las propuestas, las opciones nuevas y los banners por vencer **ya se
 * escuchaban** (el número de cada botón de antes), y siguen igual: las
 * propuestas con su `limit`, las opciones del registro compartido y las
 * campañas, que son pocas. «Datos que faltan» no entra al número: saber qué le
 * falta a una ficha publicada obliga a leerlas todas, y eso se hace recién al
 * abrir esa pantalla.
 */
export function useParaRevisar(refrescar: unknown): ConteoParaRevisar {
  const [propuestas, setPropuestas] = useState(0);
  const [banners, setBanners] = useState(0);
  const [fichas, setFichas] = useState<Record<IdDirectorio, number>>(CONTEO_VACIO.fichas);
  const opciones = usePendientesDeAprobacion();

  useEffect(
    () =>
      observarPendientes(
        (n) => setPropuestas(n),
        () => setPropuestas(0),
      ),
    [],
  );

  useEffect(
    () =>
      observarCampanas(
        (cs) => setBanners(porVencer(cs, new Date()).length),
        () => setBanners(0),
      ),
    [],
  );

  useEffect(() => {
    let vivo = true;
    void Promise.all(
      IDS_DE_DIRECTORIO.map(async (id) => {
        try {
          const snap = await getCountFromServer(
            query(collection(db(), id), where('estado', '==', ESTADO_INICIAL)),
          );
          return [id, snap.data().count] as const;
        } catch {
          // Un conteo que no se pudo hacer se muestra como cero: el número es
          // un aviso, y la bandeja de cada directorio sigue diciendo lo suyo.
          return [id, 0] as const;
        }
      }),
    ).then((pares) => {
      if (vivo) setFichas(Object.fromEntries(pares) as Record<IdDirectorio, number>);
    });
    return () => {
      vivo = false;
    };
  }, [refrescar]);

  return { propuestas, fichas, opciones, banners };
}
