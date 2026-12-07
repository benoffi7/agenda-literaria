/**
 * Reglas y escritura de `/emprendimientos/{id}` contra el emulador — B-831, PRD 2.
 *
 * ── Por qué este archivo es el que importa de esta tajada ─────────────────
 * `/emprendimientos` es la **segunda** colección que va a aceptar una escritura
 * anónima, y `formaDeEmprendimiento()` es lo único que va a acotar un documento que
 * escribe alguien sin login. El schema de zod no cuenta: se saltea con un
 * `curl`. Así que cada tope, cada enum y cada `null` de la regla tiene su caso
 * acá, y se prueban **contra el emulador** porque un `grep` al archivo pasaría
 * con la regla escrita mal (`'Publicado'`, `!=`, el campo renombrado) — el
 * argumento de B-218.
 *
 * ── Y por qué hay tantos controles POSITIVOS ──────────────────────────────
 * Porque una denegación es lo que devuelve también un emulador que no está, una
 * base sin reglas o un `projectId` equivocado. **B-894 fue exactamente eso**: el
 * emulador de CI corría en otro proyecto que los tests, y el desajuste apagó
 * *solo* lo que las reglas otorgan — todo lo que niegan siguió en verde. Cada
 * `describe` de acá abre o cierra con el caso que tiene que **funcionar**.
 *
 * ── El `create` anónimo todavía está cerrado, y los casos lo dicen ────────
 * Lo bloquea **B-872** (App Check sin exigir en Storage), no la falta de código.
 * Mientras tanto la regla es `esAdmin() && emprendimientoValido()`, así que la
 * validación se ejercita por el camino del admin —que es la tercera puerta del
 * § 1 del PRD y no un andamio— y el `describe` del final fija el estado de la
 * puerta y nombra qué hay que hacer para abrirla.
 *
 * Las reglas que se verifican son las de **este** checkout: se empujan por la
 * API del emulador en el `beforeAll` (B-174).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { entrarComo, uidDe } from './fixtures/credenciales-del-emulador';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { initializeApp as initAdmin, deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import type { Firestore as FirestoreAdmin } from 'firebase-admin/firestore';
import { signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth } from '@/lib/firebase-client';
import { db } from '@/lib/firestore-client';
import { formAEmprendimiento, emprendimientoVacio } from '@/lib/emprendimiento-schema';
import { moverEmprendimiento } from '@/lib/emprendimientos';
import type { Emprendimiento, EmprendimientoForm } from '@/types/emprendimiento';
import {
  PROJECT_ID,
  cargarReglas,
  emuladorAuthVivo,
  emuladorVivo,
  limpiarFirestore,
} from './emulador';
import { denegada, denegadaOReglaQueTira } from './fixtures/rechazos-del-emulador';

const vivo = (await emuladorVivo()) && (await emuladorAuthVivo());
const REGLAS = fileURLToPath(new URL('../firestore.rules', import.meta.url));

/**
 * La sección de `/emprendimientos` en «Las reglas, comentadas» de `docs/07-seguridad.md`:
 * desde B-2237 la prosa de las reglas vive ahí, y lo que se exige que **diga**
 * se exige a la doc; lo que se exige que **haga**, a las reglas.
 */
const prosaDeLasReglas = (col: string): string => {
  const doc = readFileSync(fileURLToPath(new URL('../docs/07-seguridad.md', import.meta.url)), 'utf8');
  const desde = doc.indexOf(`### \`/${col}/{id}\``, doc.indexOf('## Las reglas, comentadas'));
  if (desde < 0) throw new Error(`no está la sección de /${col} en «Las reglas, comentadas»`);
  const hasta = doc.indexOf('\n### ', desde + 1);
  return doc.slice(desde, hasta < 0 ? undefined : hasta);
};

const UID = uidDe('uid_emprendimientos_admin');
const UID_OTRO = uidDe('uid_emprendimientos_admin_2');
const UID_PELADO = uidDe('uid_emprendimientos_sin_claim');
const UID_PUBLICADOR = uidDe('uid_emprendimientos_publicador');

/** El Admin SDK, para sembrar lo que ningún cliente puede escribir. */
const conAdminSdk = async (fn: (db: FirestoreAdmin) => Promise<void>) => {
  const app = initAdmin({ projectId: PROJECT_ID }, `l-sdk-${Date.now()}-${Math.random()}`);
  await fn(getAdminFirestore(app));
  await deleteAdminApp(app);
};

const form = (over: Partial<EmprendimientoForm> = {}): EmprendimientoForm => ({
  ...emprendimientoVacio(),
  nombre: 'Emprendimiento Del Otro Lado',
  descripcion: 'Señaladores ilustrados a mano y encuadernación artesanal.',
  rubros: ['senaladores', 'stickers'],
  tieneLocal: true,
  direccion: 'Thames 1762',
  barrio: 'villa-crespo',
  instagram: '@delotrolado',
  whatsapp: '+54 9 11 2222-3333',
  web: 'delotrolado.test',
  mail: 'hola@delotrolado.test',
  contactoDeQuienCargo: { via: 'mail', valor: 'quien.cargo@delotrolado.test' },
  ...over,
});

/**
 * El documento tal como lo va a mandar el cliente, para poder deformarlo campo
 * por campo. `origen: 'panel'` porque el `create` de hoy es del admin, y la
 * regla exige que el origen coincida con quién escribe.
 */
const documento = (over: Record<string, unknown> = {}, f: EmprendimientoForm = form()) => ({
  ...formAEmprendimiento(f, 'panel'),
  creadoEn: serverTimestamp(),
  ...over,
});


/*
 * El helper que afirma «la regla corrió y denegó» —y no «la regla explotó»—
 * vive en `fixtures/rechazos-del-emulador.ts` (B-1130). Acá había una copia que
 * miraba solo el `code`; el porqué de cada decisión, y los mensajes medidos que
 * la sostienen, están en su docblock.
 */

describe.skipIf(!vivo)('emprendimientos contra el emulador — B-831', () => {
  beforeAll(async () => {
    await limpiarFirestore();
    // B-174 / B-219 — las reglas de este checkout, sobre la base de este
    // working-tree, que arranca sin ninguna.
    await cargarReglas(REGLAS);
    await entrarComo(UID, { admin: true });
  }, 30_000);

  describe('el camino que hoy funciona: un admin carga un emprendimiento', () => {
    it('crea una ficha válida y la puede leer', async () => {
      await setDoc(doc(db(), 'emprendimientos', 'l_ok'), documento());
      const snap = await getDoc(doc(db(), 'emprendimientos', 'l_ok'));
      expect(snap.exists()).toBe(true);
      const d = snap.data() as Emprendimiento;
      expect(d.nombre).toBe('Emprendimiento Del Otro Lado');
      // El slug sale derivado del nombre, y es el que va a estar en la URL para
      // siempre (trampa 10).
      expect(d.slug).toBe('emprendimiento-del-otro-lado');
      // El estado y la revisión nacen como la regla exige, y salen del armado
      // puro: si `formAEmprendimiento` los pusiera mal, esto no se escribiría.
      expect(d.estado).toBe('pendiente');
      expect(d.revision).toEqual({ porUid: null, en: null, motivo: null });
      // Los cuatro contactos públicos se guardan **normalizados**, que es lo que
      // la ficha va a publicar: el handle sin arroba y el teléfono sin signos.
      expect(d.instagram).toBe('delotrolado');
      expect(d.whatsapp).toBe('5491122223333');
      expect(d.web).toBe('https://delotrolado.test/');
    });

    it('acepta los opcionales en null, que es lo que una regla mal escrita rechaza de más', async () => {
      // Un emprendimiento sin descripción, sin redes y cargada por un admin (o sea sin
      // nadie a quien repreguntarle) es una ficha perfectamente válida.
      await setDoc(
        doc(db(), 'emprendimientos', 'l_nulls'),
        documento(
          {},
          form({
            descripcion: '',
            instagram: '',
            whatsapp: '',
            web: '',
            mail: '',
            contactoDeQuienCargo: { via: 'mail', valor: '' },
          }),
        ),
      );
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_nulls'))).data() as Emprendimiento;
      expect(d.descripcion).toBeNull();
      expect(d.instagram).toBeNull();
      expect(d.whatsapp).toBeNull();
      expect(d.web).toBeNull();
      expect(d.mail).toBeNull();
      expect(d.contactoDeQuienCargo).toBeNull();
      expect(d.geo).toBeNull();
    });

    // B-2259 — una sola imagen, el logo: es el tope.
    it('acepta la geo y una imagen, que son los topes', async () => {
      await setDoc(
        doc(db(), 'emprendimientos', 'l_topes'),
        documento(
          {},
          form({
            geo: { lat: '-34.5983', lng: '-58.4375' },
            imagenes: Array.from({ length: 1 }, (_, i) => ({
              id: `img_${i}`,
              url: `https://x.test/${i}.jpg`,
              epigrafe: '',
              origen: 'externa' as const,
              portada: i === 0,
            })),
          }),
        ),
      );
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_topes'))).data() as Emprendimiento;
      expect(d.geo).toEqual({ lat: -34.5983, lng: -58.4375 });
      expect(d.imagenes).toHaveLength(1);
    });
  });

  describe('la forma: lo que `formaDeEmprendimiento()` rechaza', () => {
    const rechaza = async (que: string, over: Record<string, unknown>) => {
      await denegada(
        setDoc(doc(db(), 'emprendimientos', `l_no_${que}`), documento(over)),
        que,
      );
    };

    /**
     * El control positivo del helper de arriba — B-967. Sin él, un caso que
     * afirma «esto **sí** se acepta» tendría que escribirse a mano cada vez, y
     * lo que se prueba de una regla que acota es tanto lo que rechaza como lo que
     * deja pasar.
     */
    const acepta = async (que: string, over: Record<string, unknown>) => {
      await expect(
        setDoc(doc(db(), 'emprendimientos', `l_si_${que}`), documento(over)),
        que,
      ).resolves.toBeUndefined();
    };

    it('un campo de más no entra', async () => {
      // `hasOnly` — es lo que impide que alguien invente un campo y lo guarde.
      await rechaza('extra', { notaInterna: 'no publicar' });
      // B-2259 — dos imágenes ya no entran: un emprendimiento lleva solo su logo.
      await rechaza('dos_imagenes', {
        imagenes: [0, 1].map((i) => ({
          id: `img_${i}`,
          url: `https://x.test/${i}.jpg`,
          epigrafe: '',
          origen: 'externa',
          portada: i === 0,
        })),
      });
    });

    it('un campo de menos tampoco, incluidos los que pueden ser null', async () => {
      // Los siete nullables se leen con `.get(clave, null)`, así que ausente y
      // `null` son indistinguibles: el `hasAll` es lo único que los exige, y
      // estos casos son los que lo hacen mutable.
      for (const campo of ['nombre', 'web', 'geo', 'contactoDeQuienCargo', 'searchText']) {
        const d = documento() as Record<string, unknown>;
        delete d[campo];
        await denegada(
          setDoc(doc(db(), 'emprendimientos', `l_falta_${campo}`), d),
          `sin ${campo}`,
        );
      }
    });

    it('el nombre fuera de 2–80', async () => {
      await rechaza('nombre_corto', { nombre: 'x' });
      await rechaza('nombre_largo', { nombre: 'x'.repeat(81) });
    });

    it('un slug vacío, con mayúsculas o con espacios — trampa 10', async () => {
      // El slug **es** la URL pública: lo que no sea el alfabeto de `slugify` no
      // puede entrar, porque después queda congelado.
      await rechaza('slug_vacio', { slug: '' });
      await rechaza('slug_mayus', { slug: 'Emprendimiento-Del-Otro-Lado' });
      await rechaza('slug_espacio', { slug: 'emprendimiento del otro lado' });
      await rechaza('slug_guion', { slug: '-emprendimiento-' });
      await rechaza('slug_largo', { slug: `a${'-b'.repeat(60)}` });
    });

    it('una descripción de más de 1000', async () => {
      await rechaza('desc_larga', { descripcion: 'x'.repeat(1001) });
    });

    it('la dirección fuera de 4–160', async () => {
      await rechaza('dir_corta', { direccion: 'abc' });
      await rechaza('dir_larga', { direccion: 'x'.repeat(161) });
    });

    /*
     * B-2229 — el local es opcional, y sin local no puede haber horario ni
     * punto: contradicen al dato de al lado.
     *
     * MUTACIÓN PROBADA: sacar `d.get('horarios', null) == null` de la rama sin
     * dirección deja el segundo caso en verde y este test en rojo.
     */
    it('sin local: se acepta sin dirección, pero no con horario ni punto colgados', async () => {
      await acepta('sin_local', { direccion: null, horarios: null, geo: null });
      await rechaza('sin_local_horario', { direccion: null, horarios: 'Lun a vie', geo: null });
      await rechaza('sin_local_geo', {
        direccion: null,
        horarios: null,
        geo: { lat: -34.6, lng: -58.4 },
      });
    });

    it('los rubros son una lista de hasta 8, o vacía', async () => {
      await acepta('rubros_vacio', { rubros: [] });
      await rechaza('rubros_no_lista', { rubros: 'senaladores' });
      await rechaza('rubros_nueve', { rubros: Array.from({ length: 9 }, (_, i) => `r${i}`) });
    });

    it('un barrio que no es un slug de `/opciones/barrio`', async () => {
      // §4.2 — con otro alfabeto, el hub de barrio no cruza el emprendimiento con las
      // actividades de ahí, que es el § 2 entero del PRD.
      await rechaza('barrio_mayus', { barrio: 'Villa Crespo' });
      await rechaza('barrio_acento', { barrio: 'núñez' });
    });

    /**
     * **B-967 — el barrio y la ciudad admiten `''`, la provincia no.**
     *
     * La cascada pide **una** de las dos según la provincia: en CABA el barrio y
     * afuera la ciudad. Exigir las dos haría inguardable media taxonomía — una
     * emprendimiento de Mar del Plata no tiene barrio, y una de Boedo no necesita que
     * le vuelvan a preguntar la ciudad.
     *
     * La provincia sí se exige, y es el mismo criterio que en una sede: es el
     * primer nivel, así que sin ella la ficha no aparece bajo ningún filtro de
     * lugar.
     */
    it('el barrio y la ciudad pueden ir vacíos —la cascada pide una de las dos—', async () => {
      await acepta('barrio_vacio', { barrio: '' });
      await acepta('ciudad_vacia', { ciudad: '' });
    });

    it('pero la provincia no, y tampoco si no es un slug', async () => {
      await rechaza('provincia_vacia', { provincia: '' });
      await rechaza('provincia_mayus', { provincia: 'Buenos Aires' });
    });

    it('una ciudad que no es un slug, o larguísima', async () => {
      await rechaza('ciudad_mayus', { ciudad: 'Mar del Plata' });
      await rechaza('ciudad_larga', { ciudad: 'x'.repeat(81) });
    });

    it('las imágenes que no son una lista, o son cinco', async () => {
      const imagen = (i: number) => ({
        id: `img_${i}`,
        url: `https://x.test/${i}.jpg`,
        epigrafe: '',
        origen: 'externa',
        portada: i === 0,
      });
      await rechaza('imagenes_string', { imagenes: 'una foto' });
      await rechaza('imagenes_cinco', { imagenes: Array.from({ length: 5 }, (_, i) => imagen(i)) });
    });

    it('una geo rota: clave de más, valor que no es número, o fuera de rango', async () => {
      await rechaza('geo_extra', { geo: { lat: -34.6, lng: -58.4, alt: 25 } });
      await rechaza('geo_parcial', { geo: { lat: -34.6 } });
      /*
       * **Éste no es un rechazo: es la regla explotando, y está decidido así.**
       * `geoDeEmprendimientoValida()` no lleva `is number` a propósito —su docblock lo
       * argumenta: una cláusula que no puede fallar se lee como load-bearing— y
       * se apoya en que un string no se puede comparar con `>=`. La traza lo
       * dice (`any >= constraint`), así que el caso va con el helper que lo
       * admite, y queda visible que la denegación viene del error y no del
       * rango (B-1130).
       */
      await denegadaOReglaQueTira(
        setDoc(doc(db(), 'emprendimientos', 'l_no_geo_string'), documento({ geo: { lat: '-34.6', lng: '-58.4' } })),
        'geo_string',
      );
      // Los cuatro bordes, y no solo dos: con `lat: 200` sola, el piso (`>= -90`)
      // no tiene quién lo mute y se lee como load-bearing sin poder fallar.
      await rechaza('geo_lat_alta', { geo: { lat: 200, lng: -58.4 } });
      await rechaza('geo_lat_baja', { geo: { lat: -200, lng: -58.4 } });
      await rechaza('geo_lng_alta', { geo: { lat: -34.6, lng: 200 } });
      await rechaza('geo_lng_baja', { geo: { lat: -34.6, lng: -200 } });
    });

    it('un Instagram que no es un handle: la barra manda a otra cuenta', async () => {
      await rechaza('ig_barra', { instagram: 'delotrolado/otra' });
      await rechaza('ig_arroba', { instagram: '@delotrolado' });
      await rechaza('ig_largo', { instagram: 'x'.repeat(31) });
    });

    it('un WhatsApp que no son 8–15 dígitos: de ahí sale un `wa.me`', async () => {
      await rechaza('wa_signos', { whatsapp: '+54 9 11 2222-3333' });
      await rechaza('wa_corto', { whatsapp: '1122' });
      await rechaza('wa_largo', { whatsapp: '1'.repeat(16) });
    });

    it('una web sin esquema, o con uno que no es http(s)', async () => {
      // `javascript:` en un `href` de una página **indexada**. Sin esta cláusula
      // la defensa la estaría poniendo el consumidor y no el dato.
      await rechaza('web_js', { web: 'javascript:alert(1)' });
      await rechaza('web_data', { web: 'data:text/html,<script>x</script>' });
      await rechaza('web_pelada', { web: 'delotrolado.test' });
      await rechaza('web_larga', { web: `https://x.test/${'a'.repeat(500)}` });
    });

    it('un mail demasiado corto o demasiado largo', async () => {
      await rechaza('mail_corto', { mail: 'a' });
      await rechaza('mail_largo', { mail: `${'x'.repeat(200)}@t.test` });
    });

    it('un `contactoDeQuienCargo` con una vía inventada, un campo de más o un valor corto', async () => {
      await rechaza('cqc_via', { contactoDeQuienCargo: { via: 'telepatia', valor: 'a@b.cd' } });
      await rechaza('cqc_extra', {
        contactoDeQuienCargo: { via: 'mail', valor: 'a@b.cd', nombre: 'Ana' },
      });
      await rechaza('cqc_corto', { contactoDeQuienCargo: { via: 'mail', valor: 'a' } });
      await rechaza('cqc_largo', {
        contactoDeQuienCargo: { via: 'mail', valor: 'x'.repeat(201) },
      });
    });

    it('un estado o un origen que no son del vocabulario', async () => {
      // `'borrador'` y `'cancelado'` son los de una **actividad**: es el error
      // más probable de quien escriba el cliente mirando el otro modelo.
      await rechaza('estado_borrador', { estado: 'borrador' });
      await rechaza('origen_raro', { origen: 'importado' });
    });

    it('un `searchText` de más de 2000: es un campo derivado que nadie mira', async () => {
      await rechaza('search_largo', { searchText: 'x'.repeat(2001) });
    });

    it('una revisión con una clave de más, o de menos', async () => {
      await rechaza('rev_extra', {
        revision: { porUid: null, en: null, motivo: null, actividadId: null },
      });
      await rechaza('rev_falta', { revision: { porUid: null, en: null } });
    });
  });

  describe('lo que hace que la bandeja sirva para algo', () => {
    /**
     * **B-983 — un admin cargando desde el panel SÍ puede nacer publicada.**
     *
     * El argumento de la regla («si el estado lo decidiera el cliente, un `curl`
     * publica su propia emprendimiento») es **sobre el anónimo**. Para `origen ==
     * 'panel'`, que la regla ata a `esAdmin()`, no hay tercero que revisar: quien
     * carga es el revisor. Y no da poder nuevo — ese admin ya podía publicarla
     * desde la bandeja con un `update`.
     *
     * Es el control **positivo** del caso de abajo, que es el que importa.
     */
    it('un admin desde el panel puede crearla ya publicada (B-983)', async () => {
      await setDoc(doc(db(), 'emprendimientos', 'l_nace_publicada'), documento({ estado: 'publicado' }));
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_nace_publicada'))).data() as Emprendimiento;
      expect(d.estado).toBe('publicado');
    });

    it('la ficha no puede nacer descartada', async () => {
      // Nadie nace rechazado: `rechazado` es el resultado de una revisión, y la
      // revisión tiene que estar sin firmar al crear (los casos de arriba).
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_rechazada'), documento({ estado: 'rechazado' })),
      );
    });

    /**
     * **Y ésta es la mitad que B-983 NO tocó, que es la que sostiene la bandeja.**
     *
     * Una ficha que dice venir del formulario público no puede nacer publicada, y
     * acá se prueba por los dos lados a la vez: como admin el `origen` no le
     * cierra (un admin no puede hacer pasar su carga por una de afuera), y sin
     * sesión tampoco, que es el `curl` del argumento original.
     *
     * MUTACIÓN PROBADA: sacarle el `&& d.origen == 'panel' && esAdmin()` a la
     * cláusula del estado deja este caso en rojo.
     */
    it('pero una que dice venir del formulario público, no — ni anónima', async () => {
      await denegada(
        setDoc(
          doc(db(), 'emprendimientos', 'l_publica_desde_afuera'),
          documento({ estado: 'publicado', origen: 'formulario-publico' }),
        ),
      );

      await signOut(auth());
      await denegada(
        setDoc(
          doc(db(), 'emprendimientos', 'l_publica_anonima'),
          documento({ estado: 'publicado', origen: 'formulario-publico' }),
        ),
      );
      await entrarComo(UID, { admin: true });
    });

    /**
     * **Los tres campos de la revisión, uno por uno**, y no los tres juntos en un
     * caso: con un documento que trae los tres mal, cualquiera de las tres
     * cláusulas lo rechaza y las otras dos se vuelven inmutables — se leen como
     * load-bearing y borrarlas deja la suite en verde. Lo delató la verificación
     * por mutación.
     */
    it.each([
      ['porUid', { porUid: UID, en: null, motivo: null }],
      ['motivo', { porUid: null, en: null, motivo: 'ya lo revisaron' }],
    ])('ni con la revisión ya firmada: `%s`', async (campo, revision) => {
      await denegada(
        setDoc(doc(db(), 'emprendimientos', `l_firmada_${campo}`), documento({ revision })),
        campo,
      );
    });

    it('ni con la fecha de revisión puesta', async () => {
      const { Timestamp } = await import('firebase/firestore');
      await denegada(
        setDoc(
          doc(db(), 'emprendimientos', 'l_firmada_en'),
          documento({
            revision: {
              porUid: null,
              en: Timestamp.fromDate(new Date('2026-09-01T00:00:00Z')),
              motivo: null,
            },
          }),
        ),
      );
    });

    it('ni antedatada: `creadoEn` es `request.time`', async () => {
      const { Timestamp } = await import('firebase/firestore');
      await denegada(
        setDoc(
          doc(db(), 'emprendimientos', 'l_antigua'),
          documento({ creadoEn: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')) }),
        ),
      );
    });

    it('ni marcada como que ya estuvo publicada: nacería con el slug congelado', async () => {
      // Trampa 10 al revés: la marca la escribe un trigger, y una ficha que nace
      // con ella nace con el candado del lado de afuera.
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_marcada'), documento({ publicadaAlgunaVez: true })),
      );
    });

    it('el origen tiene que coincidir con quién escribe', async () => {
      // Un admin no puede hacer pasar su carga por una ficha del formulario
      // público: es lo que hace que `origen` signifique algo el día que la puerta
      // se abra.
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_origen'), documento({ origen: 'formulario-publico' })),
      );
    });
  });

  describe('lo que un admin SÍ puede cambiarle: es una ficha de catálogo, no una propuesta', () => {
    beforeAll(async () => {
      await entrarComo(UID, { admin: true });
      await setDoc(doc(db(), 'emprendimientos', 'l_edit'), documento());
    });

    it('corrige el contenido y mueve el estado, firmando la revisión', async () => {
      // Control positivo, y es el que B-894 apagaba: completar y corregir una
      // ficha **es** el trabajo de la bandeja (§ 5 del PRD), al revés que una
      // propuesta, que queda como prueba de qué se pidió.
      const corregida = formAEmprendimiento(
        form({ nombre: 'Emprendimiento del Otro Lado', direccion: 'Thames 1762, PB' }),
        'panel',
      );
      await updateDoc(doc(db(), 'emprendimientos', 'l_edit'), {
        ...corregida,
        estado: 'publicado',
        revision: { porUid: UID, en: serverTimestamp(), motivo: null },
      });
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_edit'))).data() as Emprendimiento;
      expect(d.direccion).toBe('Thames 1762, PB');
      expect(d.estado).toBe('publicado');
      expect(d.revision.porUid).toBe(UID);
    });

    it('pero NO puede cambiarle la dirección web una vez publicada — trampa 10', async () => {
      // La ficha quedó `publicado` en el caso anterior. Cambiar el slug ahora es
      // un 404 sin aviso y el SEO perdido.
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_edit'), { slug: 'del-otro-lado' }),
      );
    });

    it('y sí puede mientras espera decisión, que es el trabajo de la bandeja', async () => {
      // Control positivo del caso anterior: sin esto, «no se puede cambiar»
      // podría querer decir que el slug no se puede tocar nunca, y corregirle la
      // dirección al nombre que llegó mal escrito es justamente para lo que está
      // la bandeja.
      await setDoc(doc(db(), 'emprendimientos', 'l_slug'), documento());
      await updateDoc(doc(db(), 'emprendimientos', 'l_slug'), { slug: 'del-otro-lado' });
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_slug'))).data() as Emprendimiento;
      expect(d.slug).toBe('del-otro-lado');
    });

    /**
     * **El vocabulario de estados, en el `update`** — que es el único lugar donde
     * esa cláusula puede fallar: en el `create` el estado ya está forzado a
     * `'pendiente'`, así que sin este caso el `in [...]` se leía como
     * load-bearing y borrarlo dejaba la suite en verde.
     *
     * Lo que impide es concreto: un estado inventado rompe el
     * `where('estado','==','publicado')` del build —la ficha no se publica y
     * nadie se entera— y deja la bandeja mostrando una fila que ningún botón
     * puede mover.
     */
    it('ni ponerle un estado que no es del vocabulario del motor', async () => {
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_slug'), {
          estado: 'cancelado',
          revision: { porUid: UID, en: serverTimestamp(), motivo: null },
        }),
      );
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_slug'), {
          estado: 'borrador',
          revision: { porUid: UID, en: serverTimestamp(), motivo: null },
        }),
      );
    });

    it('ni cambiar de cuándo es la ficha ni por dónde entró', async () => {
      const { Timestamp } = await import('firebase/firestore');
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_slug'), { origen: 'formulario-publico' }),
      );
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_slug'), {
          creadoEn: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
        }),
      );
    });

    it('ni firmar la revisión a nombre de otro admin, ni antedatarla', async () => {
      const { Timestamp } = await import('firebase/firestore');
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_slug'), {
          estado: 'rechazado',
          revision: { porUid: UID_OTRO, en: serverTimestamp(), motivo: 'no' },
        }),
      );
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_slug'), {
          estado: 'rechazado',
          revision: {
            porUid: UID,
            en: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
            motivo: 'no',
          },
        }),
      );
    });

    /**
     * **La revisión del update con una clave de menos**, que es donde el `hasAll`
     * de `formaDeEmprendimiento()` frena de verdad.
     *
     * En el `create` no hace falta —los tres campos se chequean contra un
     * centinela que no es `null`, así que la clave ausente ya no pasa—; en el
     * `update`, `motivo` se chequea con `== null` **contra un default `null`**,
     * porque ahí `null` es un valor legítimo que un admin manda. Sin este caso el
     * `hasAll` era inmutable: borrarlo dejaba la suite en verde, y el documento
     * podía quedar sin la clave que el tipo declara.
     */
    it('la revisión del update tampoco puede venir con claves de menos', async () => {
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_slug'), {
          estado: 'rechazado',
          revision: { porUid: UID, en: serverTimestamp() },
        }),
      );
    });

    it('y puede corregir un typo sin refirmar la revisión', async () => {
      // Control positivo de la cláusula condicionada: la firma se exige **solo
      // si `revision` está en el diff**. Exigirla siempre obligaría a refirmar en
      // cada corrección, y entonces la firma dejaría de significar «quién la
      // revisó».
      await updateDoc(doc(db(), 'emprendimientos', 'l_slug'), { direccion: 'Thames 1764' });
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_slug'))).data() as Emprendimiento;
      expect(d.direccion).toBe('Thames 1764');
      expect(d.revision.porUid).toBeNull();
    });

    /**
     * **La arista que le falta al grafo de `TRANSICIONES`**, y es toda la razón
     * por la que ese grafo existe: publicar de un saque lo que ya se descartó
     * mete al sitio una ficha **sin que nadie la haya vuelto a leer**.
     */
    it('no puede publicar de un saque una ficha descartada', async () => {
      await setDoc(doc(db(), 'emprendimientos', 'l_desc'), documento());
      await updateDoc(doc(db(), 'emprendimientos', 'l_desc'), {
        estado: 'rechazado',
        revision: { porUid: UID, en: serverTimestamp(), motivo: 'ya cerró' },
      });
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_desc'), {
          estado: 'publicado',
          revision: { porUid: UID, en: serverTimestamp(), motivo: null },
        }),
      );
    });

    it('pero sí reabrirla y publicarla desde ahí: dos clicks y un estado en el medio', async () => {
      // Control positivo del anterior: si «no se puede» valiera para las dos
      // aristas, una ficha descartada por error quedaría muerta para siempre.
      await updateDoc(doc(db(), 'emprendimientos', 'l_desc'), {
        estado: 'pendiente',
        revision: { porUid: UID, en: serverTimestamp(), motivo: null },
      });
      await updateDoc(doc(db(), 'emprendimientos', 'l_desc'), {
        estado: 'publicado',
        revision: { porUid: UID, en: serverTimestamp(), motivo: null },
      });
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_desc'))).data() as Emprendimiento;
      expect(d.estado).toBe('publicado');
    });

    /**
     * **La marca de la trampa 10 no la mueve un cliente** — la escribe un trigger
     * con el Admin SDK, que no pasa por estas reglas.
     *
     * Se siembra con el Admin SDK porque ningún cliente la puede crear (el
     * `create` la exige en `false`), que es justamente la propiedad que se está
     * verificando.
     */
    it('no puede bajar la marca de «estuvo publicada», ni con la ficha en pendiente', async () => {
      await conAdminSdk(async (adm) => {
        await adm.doc('emprendimientos/l_marca').set({
          ...formAEmprendimiento(form(), 'panel'),
          creadoEn: new Date(),
          publicadaAlgunaVez: true,
        });
      });
      // Con la marca puesta el slug está congelado aunque el estado sea
      // `pendiente`: es la puerta de atrás del candado (publicar, despublicar,
      // renombrar) y esto es lo que la cierra.
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_marca'), { slug: 'otra-direccion' }),
      );
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_marca'), { publicadaAlgunaVez: false }),
      );
      // Y con la marca puesta el resto se sigue pudiendo editar: lo que se
      // congela es la dirección web, no la ficha.
      await updateDoc(doc(db(), 'emprendimientos', 'l_marca'), { direccion: 'Thames 1766' });
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_marca'))).data() as Emprendimiento;
      expect(d.direccion).toBe('Thames 1766');
      expect(d.publicadaAlgunaVez).toBe(true);
    });

    it('borrar sí lo puede un admin: es lo único con lo que hoy se honra un «borrame»', async () => {
      // Al revés que `/propuestas`, donde lo borra la Function de retención
      // (DEC-13). Acá esa Function todavía no existe, así que una ficha
      // descartada conserva el contacto de quien la cargó para siempre.
      await setDoc(doc(db(), 'emprendimientos', 'l_borrar'), documento());
      await deleteDoc(doc(db(), 'emprendimientos', 'l_borrar'));
      expect((await getDoc(doc(db(), 'emprendimientos', 'l_borrar'))).exists()).toBe(false);
    });
  });

  /**
   * **B-909 — el slug se verifica al publicar, con las reglas de verdad.**
   *
   * `asegurarSlugPublicable` (`lib/slugDeGuia.ts`) hace un `get` por id y una
   * query por `slug`. El test unitario (`tests/slug-de-guia.test.ts`) fija la
   * decisión con un doble; éste fija que las dos lecturas **las autoriza** la
   * regla para un admin —sin el control positivo, una regla que las cortara se
   * leería como «había un choque»—.
   */
  describe('dos fichas publicadas no comparten dirección web — B-909', () => {
    const SLUG = 'la-misma-direccion-b909';

    it('con otra pendiente del mismo slug, publicar funciona: gana la primera que sale', async () => {
      await setDoc(doc(db(), 'emprendimientos', 'l_b909_a'), documento({ slug: SLUG }));
      await setDoc(doc(db(), 'emprendimientos', 'l_b909_b'), documento({ slug: SLUG }));
      await moverEmprendimiento('l_b909_a', UID, 'publicado');
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_b909_a'))).data() as Emprendimiento;
      expect(d.estado).toBe('publicado');
    });

    it('con la otra ya publicada, la segunda no sale y el panel dice por qué', async () => {
      await expect(moverEmprendimiento('l_b909_b', UID, 'publicado')).rejects.toThrow(
        /ya es de otra ficha publicada/,
      );
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_b909_b'))).data() as Emprendimiento;
      expect(d.estado).toBe('pendiente');
    });

    it('y cambiándole la dirección, sale', async () => {
      await updateDoc(doc(db(), 'emprendimientos', 'l_b909_b'), { slug: `${SLUG}-2` });
      await moverEmprendimiento('l_b909_b', UID, 'publicado');
      const d = (await getDoc(doc(db(), 'emprendimientos', 'l_b909_b'))).data() as Emprendimiento;
      expect(d.estado).toBe('publicado');
    });
  });

  /**
   * **`get` y `list` son dos permisos distintos, y se prueban por separado.**
   *
   * `read` incluye `list` (trampa 13): un `list` abierto no entrega un
   * documento, entrega el directorio entero de una sentada —las pendientes, las
   * descartadas y todos los contactos internos— y un id impredecible no protege
   * nada si te dan la lista.
   */
  describe('quién puede mirar el directorio', () => {
    it('un admin lee por id y lista: sin esto, el panel no existe', async () => {
      // El control positivo va **primero**: todo lo que sigue es una denegación,
      // y una denegación la devuelve también un emulador mal apuntado (B-894).
      await entrarComo(UID, { admin: true });
      expect((await getDoc(doc(db(), 'emprendimientos', 'l_ok'))).exists()).toBe(true);
      expect((await getDocs(collection(db(), 'emprendimientos'))).empty).toBe(false);
    });

    it('un anónimo no lee una ficha por id: lleva el contacto de quien la cargó', async () => {
      await signOut(auth());
      await denegada(getDoc(doc(db(), 'emprendimientos', 'l_ok')), 'get anónimo');
    });

    it('ni lista la colección — trampa 13', async () => {
      await denegada(getDocs(collection(db(), 'emprendimientos')), 'list anónimo');
    });

    it('y alguien logueado sin claim tampoco, ni por id ni listando', async () => {
      // «No está logueado» no es la defensa: cualquiera puede crear una cuenta
      // con la API key web, que es pública por diseño. La defensa es el claim.
      await entrarComo(UID_PELADO);
      await denegada(getDoc(doc(db(), 'emprendimientos', 'l_ok')), 'get sin claim');
      await denegada(getDocs(collection(db(), 'emprendimientos')), 'list sin claim');
    });

    /**
     * **El publicador no tiene nada acá, y es una decisión escrita** (B-888).
     *
     * El rol contesta «¿de quién es este documento?», y un emprendimiento no tiene
     * dueño del panel: es la ficha de un tercero, con su contacto adentro, y
     * decidir qué entra al catálogo es justamente la autoridad que este rol no
     * tiene.
     */
    it('un publicador no lee, no lista, no edita y no borra', async () => {
      await entrarComo(UID_PUBLICADOR, { publicador: true });
      await denegada(getDoc(doc(db(), 'emprendimientos', 'l_ok')), 'get publicador');
      await denegada(getDocs(collection(db(), 'emprendimientos')), 'list publicador');
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_ok'), { direccion: 'Otra 123' }),
      );
      await denegada(deleteDoc(doc(db(), 'emprendimientos', 'l_ok')));
    });

    /**
     * **Pero SÍ puede proponer, como cualquiera** — y el caso cambió de forma el
     * 2026-09-15, con el `create` público abierto.
     *
     * Antes este renglón estaba adentro del caso de arriba y afirmaba que el rol
     * «no escribe» nada. Eso dejó de ser cierto y **es correcto que lo haya
     * dejado de ser**: el `create` público está abierto para todo el mundo, y un
     * publicador es una persona más. Lo que el rol no tiene sigue intacto —no ve
     * la bandeja, no edita, no borra, no publica—, que es donde está la autoridad
     * que no se le dio.
     *
     * Va como caso propio y no como una línea suelta por lo que pasó en
     * `/propuestas` (B-896): sin un control positivo que lo diga, «el publicador
     * no toca `/emprendimientos`» se lee como una propiedad de la regla, y pasó a ser
     * falso.
     */
    it('pero sí puede proponer una, como cualquiera — y no puede decir que vino del panel', async () => {
      await entrarComo(UID_PUBLICADOR, { publicador: true });
      await expect(
        setDoc(doc(db(), 'emprendimientos', 'l_pub_ok'), {
          ...formAEmprendimiento(form(), 'formulario-publico'),
          creadoEn: serverTimestamp(),
        }),
      ).resolves.toBeUndefined();
      // Y la otra mitad de la cláusula de `origen`: no es admin, así que la rama
      // del panel no es suya.
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_pub_panel'), documento({ origen: 'panel' })),
      );
    });

    it('y su sesión está viva, que es lo que hace que lo de arriba signifique algo', async () => {
      // El control positivo del caso anterior: `/opciones/{campo}` es
      // `allow read: if true` (§4.4). Si esto fallara, las cinco denegaciones de
      // arriba estarían midiendo una sesión rota y no una regla — que es
      // exactamente lo que pasó en B-894.
      await expect(getDoc(doc(db(), 'opciones', 'barrio'))).resolves.toBeDefined();
    });
  });

  /**
   * **El `create` anónimo, abierto el 2026-09-15.**
   *
   * Este `describe` decía lo contrario —«TODAVÍA está cerrado — B-872»— y sus
   * casos se pusieron en rojo con el cambio, que es exactamente para lo que
   * estaban escritos: abrir la puerta tenía que ser un diff visible en un test.
   *
   * **Y el bloqueo que nombraban no era el real.** Culpaban a B-872 —App Check
   * sin exigir en Storage— porque el formulario subía una foto. La salida fue
   * sacar los bytes del camino: la ficha que llega de afuera **nace sin fotos**
   * (decisión del dueño), así que este camino no toca Storage en absoluto.
   */
  describe('el `create` anónimo está abierto — /guia/emprendimientos/sumar', () => {
    it('un anónimo crea la ficha que el formulario manda', async () => {
      // El control positivo, y es el que hace que las negaciones de abajo
      // signifiquen algo: si esto fallara, «no puede nacer publicada» pasaría
      // porque no puede nacer, y no por la cláusula que se quiere probar.
      await signOut(auth());
      await expect(
        setDoc(doc(db(), 'emprendimientos', 'l_anon'), {
          ...formAEmprendimiento(form(), 'formulario-publico'),
          creadoEn: serverTimestamp(),
        }),
      ).resolves.toBeUndefined();
    });

    it('y alguien logueado sin el claim también — mandar no requiere cuenta ni la excluye', async () => {
      // `!esAdmin()` y no `request.auth == null`: crear una cuenta está al
      // alcance de cualquiera con la API key pública, así que «no está logueado»
      // nunca fue la defensa.
      await entrarComo(UID_PELADO);
      await expect(
        setDoc(doc(db(), 'emprendimientos', 'l_anon2'), {
          ...formAEmprendimiento(form(), 'formulario-publico'),
          creadoEn: serverTimestamp(),
        }),
      ).resolves.toBeUndefined();
    });

    it('pero NO puede nacer publicada — abrir la escritura no es abrir la publicación', async () => {
      // Sin esta cláusula un `curl` publica su propia emprendimiento y la bandeja no
      // sirve para nada (§1 del `prd/README.md`).
      await signOut(auth());
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_anon_pub'), {
          ...formAEmprendimiento(form(), 'formulario-publico'),
          estado: 'publicado',
          creadoEn: serverTimestamp(),
        }),
      );
    });

    it('ni revisada, ni marcada como ya publicada alguna vez', async () => {
      await signOut(auth());
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_anon_rev'), {
          ...formAEmprendimiento(form(), 'formulario-publico'),
          revision: { porUid: 'uid_admin', en: serverTimestamp(), motivo: null },
          creadoEn: serverTimestamp(),
        }),
      );
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_anon_marca'), {
          ...formAEmprendimiento(form(), 'formulario-publico'),
          // La marca de la trampa 10: nacer con el slug congelado es nacer con
          // el candado del lado de afuera.
          publicadaAlgunaVez: true,
          creadoEn: serverTimestamp(),
        }),
      );
    });

    it('ni decir que vino del panel', async () => {
      await signOut(auth());
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_anon_panel'), documento({ origen: 'panel' })),
      );
    });

    it('ni traer fotos — la ficha que llega de afuera nace con la galería vacía', async () => {
      /*
       * La cláusula que hace que esta puerta sea chica. Sin ella, abrir el
       * `create` anónimo arrastra un `imagenValida()` por entidad (hoy
       * `formaDeEmprendimiento` solo acota `is list` y el tope, no la forma de cada
       * elemento — es B-907), el prefijo en `storage.rules`, la callable de
       * B-896 generalizada y la limpieza del objeto huérfano.
       *
       * Mutación: borrar `&& (d.origen == 'panel' || d.imagenes.size() == 0)` de
       * `emprendimientoValido()`. Este caso se pone rojo y ningún otro se mueve.
       */
      await signOut(auth());
      await denegada(
        setDoc(doc(db(), 'emprendimientos', 'l_anon_foto'), {
          ...formAEmprendimiento(
            form({
              imagenes: [
                {
                  id: 'img_1',
                  url: 'https://ejemplo.test/frente.jpg',
                  epigrafe: '',
                  origen: 'externa',
                  portada: true,
                },
              ],
            }),
            'formulario-publico',
          ),
          creadoEn: serverTimestamp(),
        }),
      );
    });

    it('un admin SÍ puede cargarla con fotos desde el panel — el control negativo de la cláusula', async () => {
      /*
       * Es lo que impide que la cláusula de arriba se lea como «nadie puede
       * cargar fotos»: el editor de galería del panel sigue funcionando igual.
       * Sin este caso, `d.imagenes.size() == 0` a secas —sin la rama del
       * origen— pasaría los cinco casos anteriores.
       */
      await entrarComo(UID, { admin: true });
      await expect(
        setDoc(
          doc(db(), 'emprendimientos', 'l_admin_foto'),
          documento(
            {},
            form({
              imagenes: [
                {
                  id: 'img_2',
                  url: 'https://ejemplo.test/frente.jpg',
                  epigrafe: '',
                  origen: 'externa',
                  portada: true,
                },
              ],
            }),
          ),
        ),
      ).resolves.toBeUndefined();
    });

    /*
     * **El logo** (pedido del dueño, 2026-11-30): va aparte de la galería, en
     * `logoPropuesto`, y solo como un `storagePath` de `propuestas/` — adonde
     * escribe la callable con App Check.
     */
    describe('el logo que manda el formulario público', () => {
      const anonConLogo = (logoPropuesto: unknown) => ({
        ...formAEmprendimiento(form(), 'formulario-publico'),
        logoPropuesto,
        creadoEn: serverTimestamp(),
      });

      /** Lo que escribe la callable al subir (B-2245): sin esto, el logo no entra. */
      const registrarSubida = (nombre: string) =>
        conAdminSdk(async (adminDb) => {
          await adminDb
            .doc(`subidasDePropuesta/${nombre}`)
            .set({ storagePath: `propuestas/${nombre}`, creadoEn: new Date() });
        });

      it('un anónimo lo manda con el path que devolvió la callable', async () => {
        await registrarSubida('flyer_abc-123.jpg');
        await signOut(auth());
        await expect(
          setDoc(
            doc(db(), 'emprendimientos', 'l_anon_logo'),
            anonConLogo({ storagePath: 'propuestas/flyer_abc-123.jpg' }),
          ),
        ).resolves.toBeUndefined();
      });

      it('pero no con un path que la callable no registró, aunque tenga la forma — B-2245', async () => {
        await signOut(auth());
        await denegada(
          setDoc(
            doc(db(), 'emprendimientos', 'l_anon_logo_ajeno'),
            anonConLogo({ storagePath: 'propuestas/prop_de-otra-persona.jpg' }),
          ),
        );
      });

      it('y el registro de subidas no lo lee ni lo escribe ningún cliente — B-2245', async () => {
        await registrarSubida('prop_visible.jpg');
        await signOut(auth());
        await denegada(getDoc(doc(db(), 'subidasDePropuesta', 'prop_visible.jpg')), 'get anónimo');
        await denegada(
          setDoc(doc(db(), 'subidasDePropuesta', 'prop_inventada.jpg'), {
            storagePath: 'propuestas/prop_inventada.jpg',
            creadoEn: serverTimestamp(),
          }),
          'create anónimo',
        );
        await entrarComo(UID, { admin: true });
        await denegada(getDoc(doc(db(), 'subidasDePropuesta', 'prop_visible.jpg')), 'get de un admin');
      });

      it.each([
        ['la foto de otra ficha', { storagePath: 'imagenes/img_abc.jpg' }],
        ['un path anidado', { storagePath: 'propuestas/a/b.jpg' }],
        ['una extensión que no es de imagen', { storagePath: 'propuestas/x.svg' }],
        ['una URL de afuera', { url: 'https://ejemplo.test/logo.png' }],
        ['una clave de más', { storagePath: 'propuestas/x.jpg', otro: 1 }],
      ])('pero no %s', async (_caso, logo) => {
        await signOut(auth());
        await denegada(setDoc(doc(db(), 'emprendimientos', 'l_anon_logo_mal'), anonConLogo(logo)));
      });

      it('desde el panel no nace con logo: el admin sube directo a la galería', async () => {
        await entrarComo(UID, { admin: true });
        await denegada(
          setDoc(
            doc(db(), 'emprendimientos', 'l_panel_logo'),
            documento({ logoPropuesto: { storagePath: 'propuestas/x.jpg' } }),
          ),
        );
      });

      it('el admin lo conserva o lo suelta, pero no lo cambia por otro objeto', async () => {
        await entrarComo(UID, { admin: true });
        const ref = doc(db(), 'emprendimientos', 'l_anon_logo');
        await expect(updateDoc(ref, { descripcion: 'Editada' })).resolves.toBeUndefined();
        await denegada(updateDoc(ref, { logoPropuesto: { storagePath: 'propuestas/otro.jpg' } }));
        await expect(updateDoc(ref, { logoPropuesto: null })).resolves.toBeUndefined();
      });
    });

    it('y leer, editar o borrar sigue siendo de un admin: mandar no es ver', async () => {
      // Lo que separa un buzón de una bandeja, y es lo que hace que abrir el
      // `create` no abra el directorio entero con los contactos adentro.
      await signOut(auth());
      await denegada(getDoc(doc(db(), 'emprendimientos', 'l_anon')), 'get anónimo');
      await denegada(getDocs(collection(db(), 'emprendimientos')), 'list anónimo');
      await denegada(
        updateDoc(doc(db(), 'emprendimientos', 'l_anon'), { direccion: 'Otra 123' }),
      );
      await denegada(deleteDoc(doc(db(), 'emprendimientos', 'l_anon')));
    });

    it('la regla dice que la puerta está abierta y nombra sus testigos', () => {
      const reglas = readFileSync(REGLAS, 'utf8');
      expect(reglas).toContain('allow create: if emprendimientoValido();');
      // Y que ya no cuente el cuento viejo: el bloqueo era otro.
      expect(reglas, 'la regla sigue diciendo que la puerta está cerrada').not.toContain(
        'allow create: if esAdmin() && emprendimientoValido();',
      );
      const prosa = prosaDeLasReglas('emprendimientos');
      expect(prosa).toContain('tests/emprendimientos.integracion.test.ts');
      expect(prosa).toContain('COLECCIONES_ABIERTAS');
    });
  });
});
