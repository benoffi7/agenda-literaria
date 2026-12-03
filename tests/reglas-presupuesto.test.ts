/**
 * **`firestore.rules` entra en el límite de Firestore** — B-2237.
 *
 * Firestore rechaza un archivo de reglas de más de 256 KB, y el rechazo llega
 * recién en el deploy: los tests contra el emulador pasan igual. El archivo
 * creció de 146 KB a 207 KB entre septiembre y diciembre de 2026, casi todo
 * comentario, y cada directorio de Espacios sumaba 25–30 KB. La prosa larga se
 * bajó a `docs/07-seguridad.md` («Las reglas, comentadas»); este caso es lo que
 * impide volver a acercarse al borde sin enterarse.
 *
 * Mide el archivo real, en bytes (UTF-8: las tildes cuentan doble), que es lo
 * que mide Firestore.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const raiz = (rel: string) => fileURLToPath(new URL(`../${rel}`, import.meta.url));

/** El límite de Firestore para un archivo de reglas. */
const LIMITE_DE_FIRESTORE = 256 * 1024;

/**
 * El presupuesto: 200 KB, con 56 KB de margen hasta el límite. Pasarlo no es
 * subir el número: es bajar prosa a la doc, que es donde va (B-2237).
 */
export const PRESUPUESTO_DE_REGLAS = 200 * 1024;

/** Un comentario de más de estas líneas es prosa, y va a la doc. */
const LINEAS_MAXIMAS_DE_UN_COMENTARIO = 6;

describe('el tamaño de firestore.rules — B-2237', () => {
  const reglas = readFileSync(raiz('firestore.rules'));

  it('pesa menos que el presupuesto, que a su vez está por debajo del límite de Firestore', () => {
    expect(PRESUPUESTO_DE_REGLAS).toBeLessThan(LIMITE_DE_FIRESTORE);
    expect(
      reglas.byteLength,
      `firestore.rules pesa ${(reglas.byteLength / 1024).toFixed(1)} KB y el presupuesto es ` +
        `${PRESUPUESTO_DE_REGLAS / 1024} KB (Firestore rechaza más de 256 KB en el deploy): ` +
        'bajá la prosa a docs/07-seguridad.md, «Las reglas, comentadas»',
    ).toBeLessThan(PRESUPUESTO_DE_REGLAS);
  });

  it('ningún comentario de las reglas es un ensayo: la prosa larga vive en la doc', () => {
    /*
     * El presupuesto avisa tarde —cuando ya hay 200 KB—; esto avisa en el
     * comentario que lo empieza a llenar. Cuenta grupos de líneas de comentario
     * seguidas.
     */
    const lineas = reglas.toString('utf8').split('\n');
    const largos: string[] = [];
    let desde = -1;
    let enBloque = false;
    lineas.forEach((l, i) => {
      const s = l.trim();
      const esComentario = enBloque || s.startsWith('//') || s.startsWith('/*');
      if (s.startsWith('/*') && !s.includes('*/')) enBloque = true;
      else if (enBloque && s.includes('*/')) enBloque = false;
      if (esComentario && desde < 0) desde = i;
      if (!esComentario && desde >= 0) {
        if (i - desde > LINEAS_MAXIMAS_DE_UN_COMENTARIO) largos.push(`línea ${desde + 1} (${i - desde} líneas)`);
        desde = -1;
      }
    });
    // Un comentario al final del archivo no tiene código después que lo cierre.
    if (desde >= 0 && lineas.length - desde > LINEAS_MAXIMAS_DE_UN_COMENTARIO) {
      largos.push(`línea ${desde + 1} (${lineas.length - desde} líneas)`);
    }
    expect(largos, 'bajá estos comentarios a docs/07-seguridad.md, «Las reglas, comentadas»').toEqual([]);
  });

  it('y la doc tiene la sección a la que apuntan los comentarios', () => {
    const doc = readFileSync(raiz('docs/07-seguridad.md'), 'utf8');
    expect(doc).toMatch(/^## Las reglas, comentadas/m);
    const punteros = reglas.toString('utf8').match(/«Las reglas, comentadas»/g) ?? [];
    expect(punteros.length).toBeGreaterThan(50);
  });
});
