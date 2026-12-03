/**
 * **Una feria donde cada texto es rastreable** — B-2230. El fixture del barrido
 * de `tests/feria-publica.test.ts`, con el molde de
 * `centinelas-emprendimiento.ts`.
 *
 * Tiene **dos puestos** a propósito: uno con el WhatsApp **sin** la casilla
 * marcada (el número es interno y no puede salir a ninguna parte) y otro con la
 * casilla marcada (sale, como `wa.me`). Sin el segundo, el barrido podría estar
 * en verde porque la proyección no publica ningún WhatsApp, y eso también sería
 * un error.
 */
import type { Feria } from '@/types/feria';
import { ts } from './tiempo';

/** Lo que **no puede** aparecer en ninguna salida pública. */
export const PRIVADOS_DE_FERIA = {
  /** El WhatsApp del puesto sin la casilla: interno, lo cargó el equipo. */
  whatsappOculto: '5491100009999',
  'imagenes.storagePath': 'imagenes/CENTINELA.feria.storagePath.jpg',
  'revision.porUid': 'CENTINELA.feria.revision.porUid',
  'revision.motivo': 'CENTINELA.feria.revision.motivo',
  /** Un campo que el modelo no conoce: la whitelist no lo deja pasar. */
  campoNuevo: 'CENTINELA.feria.campoNuevo',
  /** Lo mismo adentro de un puesto. */
  'puestos.campoNuevo': 'CENTINELA.feria.puesto.campoNuevo',
} as const;

/** Lo que **sí** sale, a propósito: si falta, la proyección se rompió. */
export const PUBLICOS_DE_FERIA = {
  nombre: 'CENTINELA.feria.nombre',
  direccion: 'CENTINELA.feria.direccion',
  dias: 'CENTINELA.feria.dias',
  otonoInvierno: 'CENTINELA.feria.otonoInvierno',
  primaveraVerano: 'CENTINELA.feria.primaveraVerano',
  'puesto.nombre': 'CENTINELA.feria.puesto.nombre',
  /** Público a propósito (D-1295): «Atiende: …». */
  'puesto.atiende': 'CENTINELA.feria.puesto.atiende',
  'puesto.horario': 'CENTINELA.feria.puesto.horario',
  /** El WhatsApp con la casilla marcada: sale, como `wa.me`. */
  whatsappPublico: '5491100001111',
} as const;

export const ID_PUESTO_OCULTO = 'pst_00000000-0000-4000-8000-000000000001';
export const ID_PUESTO_PUBLICO = 'pst_00000000-0000-4000-8000-000000000002';

/** Una feria publicada con los dos puestos. */
export const feriaCentinela = (): Feria =>
  ({
    nombre: PUBLICOS_DE_FERIA.nombre,
    slug: 'centinela-feria',
    descripcion: 'CENTINELA.feria.descripcion',
    imagenes: [
      {
        id: 'img_centinela_feria',
        url: 'https://centinela.imagen.example/feria.jpg',
        epigrafe: 'CENTINELA.feria.epigrafe',
        origen: 'propia',
        storagePath: PRIVADOS_DE_FERIA['imagenes.storagePath'],
        ancho: 800,
        alto: 600,
        portada: true,
      },
    ],
    direccion: PUBLICOS_DE_FERIA.direccion,
    provincia: 'caba',
    barrio: 'centinela-barrio',
    ciudad: 'caba',
    geo: { lat: -34.6, lng: -58.43 },
    dias: PUBLICOS_DE_FERIA.dias,
    horario: {
      otonoInvierno: PUBLICOS_DE_FERIA.otonoInvierno,
      primaveraVerano: PUBLICOS_DE_FERIA.primaveraVerano,
    },
    puestos: [
      {
        id: ID_PUESTO_OCULTO,
        nombre: 'CENTINELA.feria.puesto.oculto',
        instagram: 'centinela.oculto',
        horario: null,
        atiende: null,
        whatsapp: PRIVADOS_DE_FERIA.whatsappOculto,
        whatsappPublico: false,
        ficha: null,
        campoNuevo: PRIVADOS_DE_FERIA['puestos.campoNuevo'],
      } as Feria['puestos'][number],
      {
        id: ID_PUESTO_PUBLICO,
        nombre: PUBLICOS_DE_FERIA['puesto.nombre'],
        instagram: 'centinela.publico',
        horario: PUBLICOS_DE_FERIA['puesto.horario'],
        atiende: PUBLICOS_DE_FERIA['puesto.atiende'],
        whatsapp: PUBLICOS_DE_FERIA.whatsappPublico,
        whatsappPublico: true,
        ficha: { directorio: 'librerias', slug: 'centinela-libreria' },
      },
    ],
    estado: 'publicado',
    origen: 'panel',
    searchText: 'centinela feria',
    creadoEn: ts('2026-11-30T12:00:00-03:00'),
    revision: {
      porUid: PRIVADOS_DE_FERIA['revision.porUid'],
      en: ts('2026-11-30T12:00:00-03:00'),
      motivo: PRIVADOS_DE_FERIA['revision.motivo'],
    },
    publicadaAlgunaVez: true,
    campoNuevo: PRIVADOS_DE_FERIA.campoNuevo,
  }) as Feria;
