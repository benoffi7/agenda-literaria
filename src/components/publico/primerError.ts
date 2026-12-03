/**
 * **Llevar a la persona al primer campo con error, y decirle qué falta** —
 * B-2243 (revisión de UX) y B-2242 (accesibilidad), 2026-12-03.
 *
 * Los formularios públicos decían «Faltan algunas cosas. Están marcadas abajo.»
 * con el mensaje **abajo de todo**, al lado del botón: quien no veía los campos
 * marcados más arriba no sabía qué arreglar, y con un lector de pantalla el foco
 * se quedaba en el botón. Ahora el mensaje nombra los campos y la página baja
 * (o sube) hasta el primero, con el foco adentro.
 *
 * Lee el DOM y no el schema a propósito: el nombre que hay que decir es el
 * **rótulo que la persona ve** («¿Cómo se llama?»), no la ruta del campo
 * (`nombre`), y lo único que conoce los dos es el `Campo` ya dibujado, que marca
 * con `data-campo-con-error` al que tiene un error.
 */

/** «Faltan algunas cosas: Nombre, Barrio y Mail.» — puro, lo prueba su test. */
export const textoDeFaltantes = (rotulos: readonly string[]): string => {
  const limpios = [...new Set(rotulos.map((r) => r.replace(/\s*\*$/, '').trim()).filter(Boolean))];
  if (limpios.length === 0) return 'Faltan algunas cosas. Están marcadas en rojo.';
  const lista =
    limpios.length === 1
      ? limpios[0]
      : `${limpios.slice(0, -1).join(', ')} y ${limpios[limpios.length - 1]}`;
  return `Falta completar o corregir: ${lista}. Te llevamos al primero.`;
};

/** Los rótulos de los campos marcados con error, en orden de aparición. */
export const rotulosConError = (formulario: ParentNode): string[] =>
  [...formulario.querySelectorAll<HTMLElement>('[data-campo-con-error]')].map((campo) => {
    const rotulo = campo.querySelector('label, [id$="-rotulo"]');
    return rotulo?.textContent ?? '';
  });

/**
 * Lleva la vista y el foco al primer campo con error. Devuelve los rótulos de
 * todos, para el mensaje. Sin formulario (tests sin DOM) no hace nada.
 */
export const irAlPrimerError = (formulario: HTMLElement | null): string[] => {
  if (!formulario) return [];
  const primero = formulario.querySelector<HTMLElement>('[data-campo-con-error]');
  if (primero) {
    primero.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    const control = primero.querySelector<HTMLElement>(
      'input:not([type="hidden"]), select, textarea, button',
    );
    control?.focus({ preventScroll: true });
  }
  return rotulosConError(formulario);
};
