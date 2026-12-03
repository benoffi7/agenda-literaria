/**
 * Reglas y escritura de `/propuestas/{id}` contra el emulador — B-830.
 *
 * ── Por qué este archivo importa más que los otros de integración ─────────
 * `/propuestas` es la colección donde va a vivir **la primera escritura anónima
 * del proyecto**, y `propuestaValida()` es lo único que va a acotar la forma de
 * un documento que escribe alguien sin login. El schema de zod no cuenta: se
 * saltea con un `curl`. Así que cada tope, cada enum y cada `null` de la regla
 * tiene su caso acá, y se prueban **contra el emulador** porque un `grep` al
 * archivo pasaría con la regla escrita mal (`'Publicado'`, `!=`, el campo
 * renombrado) — el argumento de B-218.
 *
 * ── El `create` todavía está cerrado, y los casos lo dicen ────────────────
 * Falta que App Check esté **exigiendo** (B-836a, pasos del dueño). Mientras
 * tanto la regla es `esAdmin() && propuestaValida()`, así que la validación se
 * ejercita por el camino del admin —que es un camino del PRD y no un andamio:
 * sirve para cargar lo que llega por DM— y el `describe` del final fija el
 * estado de la puerta y nombra qué hay que hacer para abrirla.
 *
 * Las reglas que se verifican son las de **este** checkout: se empujan por la
 * API del emulador en el `beforeAll` (B-174).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { entrarComo, uidDe } from './fixtures/credenciales-del-emulador';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { auth } from '@/lib/firebase-client';
import { db } from '@/lib/firestore-client';
import { formAPropuesta, propuestaVacia } from '@/lib/propuesta-schema';
import type { Propuesta, PropuestaForm } from '@/types/propuesta';
import {
  cargarReglas,
  emuladorAuthVivo,
  emuladorVivo,
  limpiarFirestore,
} from './emulador';
import { denegada } from './fixtures/rechazos-del-emulador';

const vivo = (await emuladorVivo()) && (await emuladorAuthVivo());
const REGLAS = fileURLToPath(new URL('../firestore.rules', import.meta.url));

/**
 * La sección de `/propuestas` en «Las reglas, comentadas» de `docs/07-seguridad.md`:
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

const UID = uidDe('uid_propuestas_admin');
const UID_OTRO = uidDe('uid_propuestas_admin_2');
const UID_PELADO = uidDe('uid_propuestas_sin_claim');

const form = (over: Partial<PropuestaForm> = {}): PropuestaForm => ({
  ...propuestaVacia(),
  titulo: 'Taller de crónica urbana',
  descripcion: 'Cuatro encuentros para escribir crónica, con lecturas y consignas.',
  fechas: [{ dia: '2026-10-07', desde: '19:00', hasta: '21:00' }],
  lugar: { nombre: 'Casa Brandon', direccion: 'Luis María Drago 236', barrio: 'villa-crespo' },
  organizador: { nombre: 'Casa Brandon', instagram: '@casabrandon' },
  contacto: { via: 'mail', valor: 'hola@casabrandon.test' },
  ...over,
});

/**
 * El documento tal como lo va a mandar el cliente, para poder deformarlo campo
 * por campo. `origen: 'panel'` porque el `create` de hoy es del admin, y la
 * regla exige que el origen coincida con quién escribe.
 */
const documento = (over: Record<string, unknown> = {}, f: PropuestaForm = form()) => ({
  ...formAPropuesta(f, 'panel'),
  creadoEn: serverTimestamp(),
  ...over,
});


describe.skipIf(!vivo)('propuestas contra el emulador — B-830', () => {
  beforeAll(async () => {
    await limpiarFirestore();
    // B-174 / B-219 — las reglas de este checkout, sobre la base de este
    // working-tree, que arranca sin ninguna.
    await cargarReglas(REGLAS);
    await entrarComo(UID, { admin: true });
  }, 30_000);

  describe('el camino que hoy funciona: un admin carga lo que llegó por DM', () => {
    it('crea una propuesta válida y la puede leer', async () => {
      await setDoc(doc(db(), 'propuestas', 'p_ok'), documento());
      const snap = await getDoc(doc(db(), 'propuestas', 'p_ok'));
      expect(snap.exists()).toBe(true);
      const d = snap.data() as Propuesta;
      expect(d.titulo).toBe('Taller de crónica urbana');
      // El estado y la revisión nacen como la regla exige, y salen del armado
      // puro: si `formAPropuesta` los pusiera mal, esto no se escribiría.
      expect(d.estado).toBe('nueva');
      expect(d.revision).toEqual({
        porUid: null,
        en: null,
        actividadId: null,
        motivo: null,
      });
    });

    it('acepta los opcionales en null, que es lo que una regla mal escrita rechaza de más', async () => {
      // Acceder a un campo `null` en las reglas no es `false`: es un error de
      // evaluación, y un error deniega igual. Es el mismo caso que la sugerencia
      // sin severidad de `/reportes`.
      await setDoc(
        doc(db(), 'propuestas', 'p_nulls'),
        documento(
          {},
          form({
            organizador: { nombre: 'Alguien', instagram: '' },
            arancel: { tipo: 'a-la-gorra', notas: '' },
            inscripcion: { requiere: false, comoDice: '' },
            incluyeOtro: '',
            imagenUrl: '',
          }),
        ),
      );
      const d = (await getDoc(doc(db(), 'propuestas', 'p_nulls'))).data() as Propuesta;
      expect(d.organizador.instagram).toBeNull();
      expect(d.arancel.notas).toBeNull();
      expect(d.inscripcion.comoDice).toBeNull();
      expect(d.incluyeOtro).toBeNull();
      expect(d.imagen).toBeNull();
    });

    it('una propuesta virtual va sin lugar, y la regla lo acepta', async () => {
      await setDoc(
        doc(db(), 'propuestas', 'p_virtual'),
        documento({}, form({ modalidad: 'virtual' })),
      );
      const d = (await getDoc(doc(db(), 'propuestas', 'p_virtual'))).data() as Propuesta;
      expect(d.lugar).toBeNull();
      expect(d.modalidad).toBe('virtual');
    });

    it('acepta las doce fechas y los doce «incluye», que son los topes', async () => {
      const doce = Array.from({ length: 12 }, (_, i) => ({
        dia: `2026-10-${String(i + 1).padStart(2, '0')}`,
        desde: '19:00',
        hasta: null,
      }));
      await setDoc(
        doc(db(), 'propuestas', 'p_topes'),
        documento({
          fechas: doce,
          incluye: Array.from({ length: 12 }, (_, i) => `cosa-${i}`),
        }),
      );
      const d = (await getDoc(doc(db(), 'propuestas', 'p_topes'))).data() as Propuesta;
      expect(d.fechas).toHaveLength(12);
      expect(d.incluye).toHaveLength(12);
    });
  });

  describe('la forma: lo que `propuestaValida()` rechaza', () => {
    const rechaza = async (que: string, over: Record<string, unknown>) => {
      await denegada(
        setDoc(doc(db(), 'propuestas', `p_no_${que}`), documento(over)),
        que,
      );
    };

    it('un campo de más no entra', async () => {
      // `hasOnly` — es lo que impide que alguien invente un campo y lo guarde.
      await rechaza('extra', { notaInterna: 'no publicar' });
    });

    it('un campo de menos tampoco', async () => {
      const { contacto: _, ...sinContacto } = documento();
      await denegada(
        setDoc(doc(db(), 'propuestas', 'p_no_falta'), sinContacto),
      );
    });

    it('el título fuera de 6–120', async () => {
      await rechaza('titulo_corto', { titulo: 'hola' });
      await rechaza('titulo_largo', { titulo: 'x'.repeat(121) });
    });

    it('la descripción fuera de 15–4000', async () => {
      await rechaza('desc_corta', { descripcion: 'corto' });
      await rechaza('desc_larga', { descripcion: 'x'.repeat(4001) });
    });

    it('sin fechas, o con trece', async () => {
      await rechaza('sin_fechas', { fechas: [] });
      await rechaza('trece_fechas', {
        fechas: Array.from({ length: 13 }, () => ({ dia: '2026-10-07', desde: '19:00', hasta: null })),
      });
    });

    it('las fechas que no son una lista', async () => {
      await rechaza('fechas_string', { fechas: 'el jueves' });
    });

    it('una modalidad que no es una de las tres', async () => {
      // `'hibrido'` es el valor del **modelo**, no el del formulario público: es
      // el error más probable de quien escriba el cliente mirando `Actividad`.
      await rechaza('modalidad', { modalidad: 'hibrido' });
    });

    it('un arancel que no es uno de los tres `fijo: true` (§4.2)', async () => {
      // `beca-parcial` existe en la taxonomía y **no** se ofrece en el
      // formulario público: crear una opción es escribir en `/opciones/*`, que
      // es de lectura pública y viaja al `events.json`.
      await rechaza('arancel', { arancel: { tipo: 'beca-parcial', notas: null } });
    });

    it('un contacto sin vía conocida, o demasiado corto', async () => {
      await rechaza('via', { contacto: { via: 'telepatia', valor: 'hola@test.com' } });
      await rechaza('contacto_corto', { contacto: { via: 'mail', valor: 'a' } });
    });

    it('trece «incluye»', async () => {
      await rechaza('incluye', { incluye: Array.from({ length: 13 }, (_, i) => `c-${i}`) });
    });

    it('un `incluyeOtro` de más de 200', async () => {
      await rechaza('otro_largo', { incluyeOtro: 'x'.repeat(201) });
    });

    it('una imagen con las dos claves a la vez (DEC-11)', async () => {
      // Una URL de afuera **o** un objeto del bucket, nunca las dos. Lo rechaza
      // el `hasOnly`: ninguno de los dos acepta un mapa con la clave del otro.
      await rechaza('imagen_dos', {
        imagen: { url: 'https://x.test/a.jpg', storagePath: 'propuestas/a.jpg' },
      });
    });

    it('una imagen vacía, o con la URL vacía', async () => {
      /*
       * `{}` pasa `hasOnly(['url'])` —no tiene ninguna clave de más— así que la
       * mitad que lo frena es otra: el `.get('url', '').size() >= 1`. Estos dos
       * casos existen porque ese `>= 1` se lee como un detalle y es lo único que
       * rechaza el mapa vacío **con un `false` limpio** en vez de con un error de
       * evaluación. Verificado por mutación.
       */
      await rechaza('imagen_vacia', { imagen: {} });
      await rechaza('imagen_url_vacia', { imagen: { url: '' } });
    });

    it('una imagen con una clave inventada', async () => {
      await rechaza('imagen_rara', { imagen: { ruta: 'propuestas/a.jpg' } });
    });

    it('un lugar con un campo de más', async () => {
      await rechaza('lugar_extra', {
        lugar: { nombre: 'X', direccion: 'Y', barrio: 'z', piso: '3' },
      });
    });

    /**
     * **Y con las claves de menos, que es la mitad que `hasOnly` NO frena** — lo
     * encontró el `auditor-privacidad`. Con `.get(k, '')` y solo `hasOnly`,
     * `lugar: {}` y `lugar: { barrio: 'x' }` **entraban**: el `.get()` devuelve
     * `''` y los tres asertos de tamaño pasan. El tipo declara los tres strings
     * como requeridos, así que la bandeja iba a leer `undefined`.
     */
    it('un lugar con las claves de menos, o vacío', async () => {
      await rechaza('lugar_vacio', { lugar: {} });
      await rechaza('lugar_parcial', { lugar: { barrio: 'villa-crespo' } });
    });

    /**
     * **Los cinco mapas anidados exigen todas sus claves**, y hasta este cambio
     * eso lo sostenía **el error de evaluación** y no una cláusula declarada. Los
     * casos existen para que el `hasAll` de cada uno se pueda mutar: sin ellos,
     * borrarlo dejaba la suite en verde y la regla «funcionando» por el camino
     * equivocado — que es lo que dejaba abierta la puerta a aflojarla sin querer
     * al pasar los accesos directos a `.get()`.
     *
     * El de `contacto` es el que más importa: es el mapa del dato personal del
     * tercero.
     */
    /**
     * **La clave opcional AUSENTE, que es el caso que el `hasAll` de cada mapa
     * es lo único que frena.**
     *
     * Con todo leído por `.get()` —el idiom que este archivo prescribe en
     * `esAdmin()`— un `instagram` ausente y un `instagram: null` son
     * indistinguibles para la regla, así que `organizador: { nombre: 'X' }`
     * pasaría todas las cotas. El `hasAll` es lo que lo rechaza, y estos casos
     * son los que lo hacen **mutable**: sin ellos, borrarlo dejaba la suite en
     * verde. `contacto` no está acá a propósito: sus dos claves son obligatorias
     * y las exigen sus propias cotas, así que un `hasAll` ahí no podría fallar.
     */
    it.each([
      ['organizador', { organizador: { nombre: 'Alguien' } }],
      ['arancel', { arancel: { tipo: 'gratis' } }],
      ['inscripcion', { inscripcion: { requiere: false } }],
      // `revision` no está acá: su ausencia la rechaza el centinela
      // `.get(clave, 'x')`, que no es `null`, así que no le hace falta `hasAll`.
      ['revision', { revision: { porUid: null, en: null } }],
    ])('un `%s` con una clave opcional ausente no entra', async (nombre, over) => {
      await rechaza(`falta_${nombre}`, over);
    });

    it('un `contacto` sin `valor` tampoco, y lo frena su propia cota', async () => {
      // Sin `hasAll`: `.get('valor', '')` da `''` y el `size() >= 3` lo rechaza.
      // Es la razón por la que ese mapa no lleva `hasAll` — no tendría qué frenar.
      await rechaza('falta_contacto', { contacto: { via: 'mail' } });
    });

    it.each([
      ['organizador', { organizador: { nombre: 'X', instagram: null, telefono: '+5491100000000' } }],
      ['arancel', { arancel: { tipo: 'gratis', notas: null, moneda: 'ARS' } }],
      ['inscripcion', { inscripcion: { requiere: false, comoDice: null, cupo: 20 } }],
      ['contacto', { contacto: { via: 'mail', valor: 'a@b.cd', valor2: 'otro' } }],
    ])('un `%s` con un campo de más tampoco', async (nombre, over) => {
      // El de `organizador` es el caso concreto: un `telefono` colado en el mapa
      // que la fila de `07-seguridad.md` declara interno.
      await rechaza(`extra_${nombre}`, over);
    });

    it('`incluye` tiene que ser una lista: un string de doce caracteres no es doce cosas', async () => {
      // `string.size()` existe, así que sin el `is list` un `incluye: 'no vengan'`
      // pasaba el tope de 12. `fechas is list` tenía su caso y su gemelo no.
      await rechaza('incluye_string', { incluye: 'no vengan' });
    });

    it('`inscripcion.requiere` tiene que ser un booleano', async () => {
      await rechaza('requiere_string', { inscripcion: { requiere: 'si', comoDice: null } });
      await rechaza('requiere_numero', { inscripcion: { requiere: 1, comoDice: null } });
    });

    /**
     * **`revision.motivo` y `revision.en` en null al crearse**, que solo estaban
     * probados para `porUid` y `actividadId`. El caso concreto: un anónimo
     * escribiendo `motivo: 'ya lo aprobó el equipo'`, que el panel va a mostrar
     * como si lo hubiera escrito un admin.
     */
    it('la revisión no puede nacer con un motivo ni una fecha', async () => {
      const { Timestamp } = await import('firebase/firestore');
      await rechaza('motivo', {
        revision: { porUid: null, en: null, actividadId: null, motivo: 'ya lo aprobaron' },
      });
      await rechaza('revision_en', {
        revision: {
          porUid: null,
          en: Timestamp.fromDate(new Date('2026-09-01T00:00:00Z')),
          actividadId: null,
          motivo: null,
        },
      });
    });

    /**
     * **El `storagePath` acotado a `propuestas/`** (DEC-11), y no es higiene: sin
     * esto, con la puerta abierta un anónimo manda el path del flyer de una
     * actividad **real y publicada** —que no hay que adivinar: viaja adentro de la
     * URL de descarga— y el flujo de rechazo lo **borra**. Lo encontró el
     * `auditor-privacidad`.
     */
    it('un `storagePath` que apunta afuera de `propuestas/` no entra', async () => {
      await rechaza('path_ajeno', { imagen: { storagePath: 'imagenes/img_abc123.jpg' } });
      await rechaza('path_arriba', { imagen: { storagePath: 'propuestas/../imagenes/x.jpg' } });
      await rechaza('path_raro', { imagen: { storagePath: 'propuestas/' } });
    });

    it('y uno del prefijo propio sí', async () => {
      // Control positivo: sin esto, «no entra» podría querer decir que ninguna
      // forma de `storagePath` entra, y el campo sería inútil.
      await setDoc(
        doc(db(), 'propuestas', 'p_path_ok'),
        documento({ imagen: { storagePath: 'propuestas/img_abc123.jpg' } }),
      );
      const d = (await getDoc(doc(db(), 'propuestas', 'p_path_ok'))).data() as Propuesta;
      expect(d.imagen).toEqual({ storagePath: 'propuestas/img_abc123.jpg' });
    });
  });

  describe('lo que hace que la bandeja sirva para algo', () => {
    it('la propuesta no puede nacer aceptada', async () => {
      // Es **el** caso: si el estado lo decidiera el cliente, un `curl` marca su
      // propia propuesta como aceptada y la moderación no existe (§1 del
      // `prd/README.md`).
      await denegada(
        setDoc(doc(db(), 'propuestas', 'p_aceptada'), documento({ estado: 'aceptada' })),
      );
      await denegada(
        setDoc(doc(db(), 'propuestas', 'p_revision'), documento({ estado: 'en-revision' })),
      );
    });

    it('ni con la revisión ya firmada', async () => {
      await denegada(
        setDoc(
          doc(db(), 'propuestas', 'p_firmada'),
          documento({
            revision: { porUid: UID, en: null, actividadId: 'act_1', motivo: null },
          }),
        ),
      );
    });

    it('ni antedatada: `creadoEn` es `request.time`', async () => {
      const { Timestamp } = await import('firebase/firestore');
      await denegada(
        setDoc(
          doc(db(), 'propuestas', 'p_antigua'),
          documento({ creadoEn: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')) }),
        ),
      );
    });

    it('el origen tiene que coincidir con quién escribe', async () => {
      // Un admin no puede hacer pasar su carga por una propuesta del formulario
      // público: es lo que hace que `origen` signifique algo el día que la puerta
      // se abra.
      await denegada(
        setDoc(
          doc(db(), 'propuestas', 'p_origen'),
          documento({ origen: 'formulario-publico' }),
        ),
      );
    });
  });

  describe('el único cambio que un admin puede hacer: revisarla', () => {
    beforeAll(async () => {
      await entrarComo(UID, { admin: true });
      await setDoc(doc(db(), 'propuestas', 'p_rev'), documento());
    });

    it('mueve el estado y firma la revisión', async () => {
      await updateDoc(doc(db(), 'propuestas', 'p_rev'), {
        estado: 'aceptada',
        revision: {
          porUid: UID,
          en: serverTimestamp(),
          actividadId: 'act_nueva',
          motivo: null,
        },
      });
      const d = (await getDoc(doc(db(), 'propuestas', 'p_rev'))).data() as Propuesta;
      expect(d.estado).toBe('aceptada');
      expect(d.revision.actividadId).toBe('act_nueva');
    });

    it('pero NO puede editar el contenido: la propuesta es prueba de qué se pidió', async () => {
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_rev'), { titulo: 'Otro título' }),
      );
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_rev'), {
          estado: 'rechazada',
          titulo: 'Otro título',
          revision: { porUid: UID, en: serverTimestamp(), actividadId: null, motivo: 'no' },
        }),
      );
    });

    /**
     * **La cláusula que no tenía quién la ejercite** — la señaló el
     * `auditor-trampas` sobre este mismo commit, y es la misma clase que las dos
     * cláusulas muertas de `imagenValida()`: `hasAny(['estado'])` estaba en la
     * regla y **ningún caso la podía mutar**. Los que pasan traen `estado`, y los
     * que fallan traen además una clave de contenido que ya los tira por el
     * `hasOnly` anterior — así que borrar el `hasAny` dejaba los 33 en verde.
     *
     * Lo que la cláusula impide: re-firmar la revisión **sin mover el estado**.
     * El daño es acotado —solo un admin ya autenticado— pero una regla que no se
     * puede verificar por mutación es exactamente lo que este archivo dice que
     * no quiere.
     */
    it('un update que toca solo `revision`, sin mover el estado, se rechaza', async () => {
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_rev'), {
          revision: {
            porUid: UID,
            en: serverTimestamp(),
            actividadId: 'act_otra',
            motivo: null,
          },
        }),
      );
    });

    it('ni firmar la revisión a nombre de otro admin', async () => {
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_rev'), {
          estado: 'rechazada',
          revision: { porUid: UID_OTRO, en: serverTimestamp(), actividadId: null, motivo: 'no' },
        }),
      );
    });

    /**
     * **La `revision` del update con una clave de menos**, que es donde el
     * `hasAll` de `revisionValida()` sí frena y donde el del `create` no hacía
     * falta.
     *
     * La asimetría vale la pena tenerla escrita: en el `create` los cuatro
     * campos se chequean con un default centinela (`.get(k, 'x') == null`), así
     * que la clave ausente ya no pasa; en el `update`, los dos opcionales se
     * chequean con `== null` **contra un default `null`** —porque ahí `null` es
     * un valor legítimo que un admin manda— y entonces sí hace falta declarar la
     * presencia. Verificado por mutación en los dos lados.
     */
    it('la revisión del update tampoco puede venir con claves de menos', async () => {
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_rev'), {
          estado: 'rechazada',
          revision: { porUid: UID, en: serverTimestamp() },
        }),
      );
    });

    it('ni antedatar la revisión', async () => {
      const { Timestamp } = await import('firebase/firestore');
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_rev'), {
          estado: 'rechazada',
          revision: {
            porUid: UID,
            en: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
            actividadId: null,
            motivo: 'no',
          },
        }),
      );
    });

    /**
     * **Lo que el panel escribe de verdad, contra la regla de verdad** — B-830,
     * paso 7.
     *
     * Los casos de arriba escriben literales a mano, y eso alcanza para probar la
     * regla; lo que **no** prueban es que la bandeja mande esa forma. Es la clase
     * de B-88: dos versiones del mismo objeto, una en el test y otra en el
     * código, que se separan sin que nada se ponga rojo — y acá separarse
     * significa que el panel no puede aceptar ninguna propuesta en producción,
     * con toda la suite en verde.
     *
     * Por eso este caso importa `cambioDeRevision` en lugar de calcarlo. Los tres
     * movimientos que la pantalla ofrece, los tres por el mismo constructor.
     */
    it('y lo que arma la bandeja pasa: los tres movimientos que el panel ofrece', async () => {
      const { cambioDeRevision } = await import('@/lib/bandejaDePropuestas');
      await setDoc(doc(db(), 'propuestas', 'p_panel'), documento());

      await updateDoc(
        doc(db(), 'propuestas', 'p_panel'),
        cambioDeRevision(UID, 'en-revision', serverTimestamp()),
      );
      await updateDoc(
        doc(db(), 'propuestas', 'p_panel'),
        cambioDeRevision(UID, 'rechazada', serverTimestamp(), { motivo: 'ya está en el catálogo' }),
      );
      await updateDoc(
        doc(db(), 'propuestas', 'p_panel'),
        cambioDeRevision(UID, 'aceptada', serverTimestamp(), { actividadId: 'act_de_la_bandeja' }),
      );

      const d = (await getDoc(doc(db(), 'propuestas', 'p_panel'))).data() as Propuesta;
      expect(d.estado).toBe('aceptada');
      expect(d.revision.actividadId).toBe('act_de_la_bandeja');
      expect(d.revision.porUid).toBe(UID);
      // El motivo del rechazo anterior se pisó con `null`: el constructor manda
      // los cuatro campos siempre, así que no queda un motivo colgado de un
      // estado que ya no es.
      expect(d.revision.motivo).toBeNull();
      /*
       * **Y `fotoDescartada` NO está**, que es la otra mitad de B-926: la clave
       * solo viaja cuando se descartó una foto de verdad. Una conversión normal
       * no escribe una decisión que nadie tomó.
       */
      expect(d.revision.fotoDescartada).toBeUndefined();
    });

    /**
     * **La secuencia de convertir desde B-866**, con el constructor y el
     * `estadoAlConvertir` del panel y no con literales: abrir la conversión pasa
     * la `nueva` a `en-revision`, y guardar la actividad la pasa de ahí a
     * `aceptada`. La regla no tiene grafo de transiciones, así que esto pasaba ya
     * antes del ítem; lo que el caso fija es que **siga** pasando, y que la marca
     * al abrir renueve `revision.en` —que es todo lo que B-866 compra—.
     *
     * Y la otra mitad: una segunda apertura sobre la misma propuesta no escribe,
     * porque `en-revision → en-revision` no mueve el estado y la regla lo rechaza.
     * Es el motivo por el que `estadoAlConvertir('en-revision')` es `null`.
     */
    it('B-866: abrir la conversión la marca en revisión, y guardar la acepta', async () => {
      const { cambioDeRevision, estadoAlConvertir } = await import('@/lib/bandejaDePropuestas');
      const ref = doc(db(), 'propuestas', 'p_convertir');
      await setDoc(ref, documento());

      const alAbrir = estadoAlConvertir('nueva');
      expect(alAbrir).toBe('en-revision');
      await updateDoc(ref, cambioDeRevision(UID, alAbrir!, serverTimestamp()));
      const marcada = (await getDoc(ref)).data() as Propuesta;
      expect(marcada.estado).toBe('en-revision');
      expect(marcada.revision.en).not.toBeNull();
      expect(marcada.revision.porUid).toBe(UID);

      // Una segunda apertura no tendría qué escribir, y si lo intentara rebota.
      expect(estadoAlConvertir('en-revision')).toBeNull();
      await denegada(updateDoc(ref, cambioDeRevision(UID, 'en-revision', serverTimestamp())));

      await updateDoc(
        ref,
        cambioDeRevision(UID, 'aceptada', serverTimestamp(), { actividadId: 'act_convertida' }),
      );
      const aceptada = (await getDoc(ref)).data() as Propuesta;
      expect(aceptada.estado).toBe('aceptada');
      expect(aceptada.revision.actividadId).toBe('act_convertida');
    });

    /**
     * **B-1490 — «Volver a sin mirar», contra la regla de verdad.** La regla no
     * cambió para esto: no tiene grafo de transiciones, y `en-revision → nueva`
     * mueve el estado, que es lo que `revisionValida()` exige para dejar pasar una
     * firma nueva. Lo que el caso fija es que **siga** pasando con la forma que
     * arma el panel (`estadoAlVolverASinMirar` + `cambioDeRevision`, no un
     * literal), y que la firma se renueve —que es todo lo que el botón compra: el
     * reloj de retención cuenta desde `revision.en`—.
     *
     * Y la otra mitad, la que justifica el ref del panel: un segundo clic que
     * llegara a escribir (`nueva → nueva`) no mueve el estado y rebota.
     */
    it('B-1490: una en-revision vuelve a nueva y la firma se renueva', async () => {
      const { cambioDeRevision, estadoAlVolverASinMirar } = await import('@/lib/bandejaDePropuestas');
      const ref = doc(db(), 'propuestas', 'p_volver');
      await setDoc(ref, documento());
      await updateDoc(ref, cambioDeRevision(UID, 'en-revision', serverTimestamp()));
      const mirada = (await getDoc(ref)).data() as Propuesta;
      expect(mirada.estado).toBe('en-revision');
      const firmaAnterior = (mirada.revision.en as unknown as { toMillis(): number }).toMillis();

      const destino = estadoAlVolverASinMirar('en-revision');
      expect(destino).toBe('nueva');
      await updateDoc(ref, cambioDeRevision(UID, destino!, serverTimestamp()));
      const devuelta = (await getDoc(ref)).data() as Propuesta;
      expect(devuelta.estado).toBe('nueva');
      expect(devuelta.revision.porUid).toBe(UID);
      expect(devuelta.revision.actividadId).toBeNull();
      expect(devuelta.revision.motivo).toBeNull();
      expect(
        (devuelta.revision.en as unknown as { toMillis(): number }).toMillis(),
      ).toBeGreaterThan(firmaAnterior);

      // El doble clic que el panel corta: sin mover el estado, la regla lo rechaza.
      await denegada(updateDoc(ref, cambioDeRevision(UID, 'nueva', serverTimestamp())));
    });

    /**
     * **`fotoDescartada`, las tres cosas que la regla tiene que sostener** —
     * B-926. Es el flag que autoriza al trigger a borrar el original **sin
     * verificar ninguna copia**, así que lo que pase acá es irreversible.
     */
    it('acepta el flag de foto descartada que arma la bandeja, y solo como booleano', async () => {
      const { cambioDeRevision } = await import('@/lib/bandejaDePropuestas');
      await setDoc(doc(db(), 'propuestas', 'p_descarte'), documento());

      // 1. El camino real: lo que el panel manda cuando alguien elige «No usarla».
      await updateDoc(
        doc(db(), 'propuestas', 'p_descarte'),
        cambioDeRevision(UID, 'aceptada', serverTimestamp(), {
          actividadId: 'act_sin_foto',
          fotoDescartada: true,
        }),
      );
      const d = (await getDoc(doc(db(), 'propuestas', 'p_descarte'))).data() as Propuesta;
      expect(d.revision.fotoDescartada).toBe(true);

      // 2. No es un booleano → la regla lo rechaza. El trigger lo lee con
      //    `=== true`, así que un string no borraría nada; la regla es la mitad
      //    que impide que el valor raro llegue siquiera a guardarse.
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_descarte'), {
          estado: 'rechazada',
          revision: {
            porUid: UID,
            en: serverTimestamp(),
            actividadId: null,
            motivo: null,
            fotoDescartada: 'si',
          },
        }),
      );

      // 3. Control positivo del par: el mismo update con un booleano entra.
      await updateDoc(doc(db(), 'propuestas', 'p_descarte'), {
        estado: 'rechazada',
        revision: {
          porUid: UID,
          en: serverTimestamp(),
          actividadId: null,
          motivo: null,
          fotoDescartada: false,
        },
      });
      expect(
        ((await getDoc(doc(db(), 'propuestas', 'p_descarte'))).data() as Propuesta).estado,
      ).toBe('rechazada');
    });

    it('una clave de más en `revision` sigue rechazándose', async () => {
      /*
       * El `hasOnly` creció de cuatro claves a cinco, y este caso es el que
       * impide que crecer signifique «ya no acota nada». Sin él, agregar
       * `fotoDescartada` al `hasOnly` se lee como haber abierto el mapa.
       */
      await setDoc(doc(db(), 'propuestas', 'p_clave_de_mas'), documento());
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_clave_de_mas'), {
          estado: 'en-revision',
          revision: {
            porUid: UID,
            en: serverTimestamp(),
            actividadId: null,
            motivo: null,
            inventada: true,
          },
        }),
      );
    });

    it('borrar está prohibido: rechazar es un estado, no una desaparición', async () => {
      // La borra la Function de retención a los 30 días (DEC-13), con el Admin
      // SDK, que no pasa por estas reglas.
      await denegada(deleteDoc(doc(db(), 'propuestas', 'p_rev')));
    });
  });

  describe('quién puede mirar la bandeja', () => {
    it('un anónimo no lee una propuesta: lleva el contacto de quien la cargó', async () => {
      await signOut(auth());
      await denegada(
        getDoc(doc(db(), 'propuestas', 'p_ok')),
        'un anónimo leyendo una propuesta',
      );
    });

    it('y alguien logueado sin el claim tampoco', async () => {
      await entrarComo(UID_PELADO);
      await denegada(
        getDoc(doc(db(), 'propuestas', 'p_ok')),
        'una cuenta sin el claim leyendo una propuesta',
      );
    });
  });

  /**
   * **El estado de la puerta, afirmado a propósito. Y desde el 2026-09-11 está
   * ABIERTA** (B-896, paso 2).
   *
   * Este `describe` no verifica una regla: verifica **una decisión de
   * secuencia**. El `create` anónimo es el punto entero del PRD y estuvo cerrado
   * hasta que se cumplieron las dos condiciones: App Check exigiendo en Firestore
   * (B-836a paso 6, 2026-09-10) y la subida del flyer fuera de `storage.rules`
   * (B-896 paso 1).
   *
   * **El control positivo va primero, y es el que importa.** Un `describe` de
   * puerta abierta lleno de denegaciones esperadas da verde también con la puerta
   * tapiada — es la clase de falso verde que este repo persigue, y la misma que
   * B-894 destapó hoy: lo que se apaga primero cuando algo se rompe es lo que
   * OTORGA, no lo que niega.
   */
  describe('el `create` anónimo está ABIERTO — B-896', () => {
    it('un anónimo crea una propuesta bien formada, que es el punto del PRD', async () => {
      await signOut(auth());
      await setDoc(doc(db(), 'propuestas', 'p_anon_ok'), {
        ...formAPropuesta(form(), 'formulario-publico'),
        creadoEn: serverTimestamp(),
      });
      /*
       * Y no la puede volver a leer: `read` sigue en `esAdmin()`. Mandar no es
       * ver, que es lo que separa un buzón de una bandeja.
       *
       * El rechazo estaba escrito a mano acá, mirando el `code`, porque en una
       * **lectura** denegada el emulador devuelve la traza de evaluación
       * (`false for 'get' @ L977`) y no la frase de permisos. Eso lo sabe el
       * helper compartido, que además pregunta lo que aquella copia no podía:
       * si la regla denegó o si tiró (B-1130).
       */
      await denegada(
        getDoc(doc(db(), 'propuestas', 'p_anon_ok')),
        'un anónimo pudo leer la propuesta que acaba de mandar',
      );
    });

    it('y alguien logueado sin el claim también: la puerta es la forma, no la sesión', async () => {
      await entrarComo(UID_PELADO);
      await setDoc(doc(db(), 'propuestas', 'p_pelado_ok'), {
        ...formAPropuesta(form(), 'formulario-publico'),
        creadoEn: serverTimestamp(),
      });
    });

    /*
     * Los tres negativos que siguen valiendo con la puerta abierta, y que son los
     * que hacen que abrirla no sea abrirla del todo. Cada uno es una escalada
     * distinta: mandar basura, llegar ya revisado, y hacerse pasar por el panel.
     */
    it('pero no con un documento mal formado: `propuestaValida()` sigue mandando', async () => {
      await signOut(auth());
      await denegada(
        setDoc(doc(db(), 'propuestas', 'p_anon_basura'), { hola: 'mundo' }),
      );
    });

    it('ni llegando ya revisada, que sería saltearse la bandeja entera', async () => {
      await signOut(auth());
      await denegada(
        setDoc(doc(db(), 'propuestas', 'p_anon_revisada'), {
          ...formAPropuesta(form(), 'formulario-publico'),
          creadoEn: serverTimestamp(),
          estado: 'aceptada',
        }),
      );
    });

    /**
     * **El testigo del `update`, con lo que las mutaciones dijeron de verdad.**
     *
     * Lo que está en juego es todo: con el `update` abierto, quien manda una
     * propuesta puede después aprobársela.
     *
     * Se probaron dos mutaciones y dan respuestas distintas, que es lo
     * interesante:
     *
     * - **Borrar el `esAdmin() &&` de `allow update` no abre nada**, y este caso
     *   sigue en verde con razón: `revisionValida()` **ya fija la identidad** por
     *   su cuenta (`d.revision.get('porUid','') == request.auth.uid`), y un
     *   anónimo no tiene `request.auth`. O sea que ahí el `esAdmin()` es un
     *   **segundo** candado, no el único — y quien sostiene la puerta es una
     *   cláusula que se lee como validación de forma.
     * - **Abrir la regla del todo (`allow update: if true`) sí lo pone rojo**, y
     *   con él tres casos más del archivo.
     *
     * Este caso manda una revisión **bien formada** a propósito: es lo único que
     * distingue «la regla frenó al anónimo» de «la regla frenó al documento».
     */
    it('ni corrige lo que mandó, ni con una revisión bien formada', async () => {
      await signOut(auth());
      await denegada(
        updateDoc(doc(db(), 'propuestas', 'p_anon_ok'), {
          estado: 'aceptada',
          revision: { porUid: 'uid_cualquiera', en: serverTimestamp(), actividadId: null, motivo: null },
        }),
      );
    });

    it('ni firmando `origen: \'panel\'`, que es el camino del admin', async () => {
      await signOut(auth());
      await denegada(
        setDoc(doc(db(), 'propuestas', 'p_anon_panel'), {
          ...formAPropuesta(form(), 'panel'),
          creadoEn: serverTimestamp(),
        }),
      );
    });

    /**
     * **La regla tiene que nombrar el testigo que de verdad se pone rojo**, y la
     * primera versión nombraba el que no.
     *
     * `escritura-anonima.integracion.test.ts` prueba las escrituras con un
     * documento sonda (`{ hola: 'mundo' }`), que `propuestaValida()` rechaza
     * **con la puerta abierta o cerrada**: es testigo de la **lista** de
     * colecciones, no de esta puerta. El que sí se pone rojo es el control
     * positivo de acá arriba. Lo encontró el `auditor-privacidad` cuando la
     * puerta todavía estaba cerrada, y sigue valiendo al revés: si alguien
     * volviera a cerrarla, `escritura-anonima` tampoco se pondría rojo.
     */
    it('la regla nombra el testigo correcto y las cinco capas que la sostienen', () => {
      const reglas = readFileSync(REGLAS, 'utf8');
      expect(reglas).toContain('allow create: if propuestaValida();');
      const prosa = prosaDeLasReglas('propuestas');
      expect(
        prosa,
        'la regla ya no dice qué sostiene la puerta abierta',
      ).toContain('App Check');
      expect(prosa).toContain('COLECCIONES_ABIERTAS');
      expect(prosa, 'la regla no nombra el test que se pone rojo').toContain(
        'tests/propuestas.integracion.test.ts',
      );
      expect(
        prosa,
        'la regla volvió a decir que `escritura-anonima` es el testigo de esta puerta',
      ).toContain('NO es el testigo de esta');
    });
  });
});
