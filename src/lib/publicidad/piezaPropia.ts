/**
 * **La pieza propia del lugar vacío de la home** — B-2231, D-1279.
 *
 * Cuando no hay ningún banner vigente para `home-listado`, el lugar no queda en
 * blanco ni colapsa (saltaría el listado justo donde se está leyendo): invita a
 * ocuparlo y lleva a `/anunciar`. Es un enlace interno, sin `sponsored`.
 *
 * El texto vive acá y no en el script para que el barrido de promesas
 * (`tests/promesas-sobre-datos.test.ts`) lo pueda leer con los demás textos de lo
 * comercial: no dice cuánta gente lo ve, ni que sea gratis.
 */
import { RUTA_ANUNCIAR } from '@/lib/rutasPublicas';

export const PIEZA_PROPIA = {
  titulo: '¿Tu espacio acá?',
  texto: 'Librerías, cafés y espacios culturales pueden aparecer en esta agenda.',
  href: RUTA_ANUNCIAR,
} as const;
