/**
 * Empaqueta `src/lib/tableroDelCatalogo.ts` en `functions/tablero-del-catalogo.generado.js`
 * — B-379, D-1297.
 *
 * `functions/` se despliega con su propio `package.json` y no puede importar
 * `src/` (D-20). El cálculo del tablero depende de una docena de módulos de
 * `src/lib/` (`tieneFuturo`, `faltaElFlyer`, `encuentrosDe`…), y reescribirlo
 * del lado de la Function serían dos cálculos de «¿ya pasó?»: la clase de B-88.
 * Así que la Function corre **el mismo código**, empaquetado.
 *
 * El archivo generado se commitea (el deploy de Functions no corre este script)
 * y `tests/tablero-del-catalogo.test.ts` vuelve a empaquetar y compara byte a
 * byte. Uso: `npm run generar:tablero`.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const raiz = fileURLToPath(new URL('..', import.meta.url));

export const SALIDA = 'functions/tablero-del-catalogo.generado.js';

const CABECERA =
  '// GENERADO por `npm run generar:tablero` desde src/lib/tableroDelCatalogo.ts — no editar a mano.\n' +
  '// B-379, D-1297. Lo ata tests/tablero-del-catalogo.test.ts.\n' +
  '// @ts-nocheck — el tipado vive en el .ts de origen.\n';

/** El bundle, como texto. No escribe nada: el test lo usa para comparar. */
export const empaquetarTablero = async () => {
  const r = await build({
    absWorkingDir: raiz,
    entryPoints: ['src/lib/tableroDelCatalogo.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    tsconfig: 'tsconfig.json',
    legalComments: 'none',
    banner: { js: CABECERA },
    write: false,
    logLevel: 'silent',
  });
  return r.outputFiles[0].text;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL(`../${SALIDA}`, import.meta.url), await empaquetarTablero());
  console.log(`escrito ${SALIDA}`);
}
