import type { ReactNode } from 'react';
import { directorioPorId, type IdDirectorio } from '@/lib/directorios';
import { PESTANIAS_DE_ESPACIOS } from '@/lib/registroDeVistas';
import { Pestanias } from './Pestanias';

/**
 * **Espacios: una pantalla con una pestaña por directorio** — B-2243.
 *
 * Cada pestaña sigue siendo **su propia pantalla del router** (`librerias`,
 * `lugares`…), así que los links por hash (`/admin#lugares`) siguen abriendo
 * cada una, y el formulario de una ficha sigue siendo su propia vista con el
 * aviso de salida (B-35). Lo que cambia es que se ven juntas: el menú dice
 * «Espacios» una vez y adentro se pasa de una a otra.
 *
 * El patrón es el completo de WAI-ARIA APG, como `EstadisticasPanel`: `tablist`,
 * `tab` con `aria-selected` y `aria-controls`, foco itinerante (solo la activa
 * entra con Tab) y flechas, Inicio y Fin con activación automática; desde B-2242
 * vive en `Pestanias`, que comparte con Publicidad. Las pestañas salen de
 * `DIRECTORIOS`: un directorio nuevo aparece solo.
 */
interface Props {
  actual: IdDirectorio;
  irA: (id: IdDirectorio) => void;
  children: ReactNode;
  /** B-2252 — con el formulario de una ficha abierto: sin pestañas, sin remontar la bandeja. */
  oculta?: boolean;
}

export function PestaniasDeEspacios({ actual, irA, children, oculta }: Props) {
  const pestanias = PESTANIAS_DE_ESPACIOS.map(
    (id) => [id, directorioPorId(id)?.tituloCorto ?? id] as const,
  );
  return (
    <Pestanias
      etiqueta="Secciones de Espacios"
      pestanias={pestanias}
      actual={actual}
      irA={irA}
      oculta={oculta}
    >
      {children}
    </Pestanias>
  );
}
