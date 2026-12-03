/**
 * **`zod`, configurado una vez** — B-2247.
 *
 * Zod 4 prueba `Function('')` la primera vez que valida un objeto, para decidir si
 * puede compilar el validador. Con la CSP sin `'unsafe-eval'` (`firebase.json`) esa
 * prueba es una violación en la consola de cada formulario público, aunque Zod la
 * atrape y siga sin compilar. `jitless: true` saltea la prueba: valida igual, sin
 * `eval`. Por eso el código importa `z` de acá y no de `'zod'` (lo ata
 * `tests/cabeceras-de-seguridad.test.ts`); los `import type` pueden seguir directos.
 */
import { z } from 'zod';

z.config({ jitless: true });

export { z };
