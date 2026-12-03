/**
 * **Las cabeceras de seguridad de Hosting** — B-2196.
 *
 * Hasta acá `firebase.json` solo declaraba `Cache-Control`: cualquier sitio podía
 * enmarcar `/proponer`, los `/guia/*\/sumar` o `/admin` en un iframe.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

type Regla = { source?: string; regex?: string; headers: { key: string; value: string }[] };
const reglas: Regla[] = JSON.parse(readFileSync('firebase.json', 'utf8')).hosting.headers;
const seguridad = reglas.find((r) => r.headers.some((h) => h.key === 'X-Frame-Options'));
const valor = (clave: string) => seguridad?.headers.find((h) => h.key === clave)?.value;

describe('las cabeceras de seguridad — B-2196', () => {
  it('nadie enmarca el sitio, ni el panel ni los formularios', () => {
    // Mutación probada: borrar la regla pone rojo todo el archivo.
    expect(valor('X-Frame-Options')).toBe('DENY');
    expect(valor('Content-Security-Policy')).toBe("frame-ancestors 'none'");
    expect(valor('X-Content-Type-Options')).toBe('nosniff');
    expect(valor('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });

  it('cubre todas las rutas del sitio, menos las reservadas `/__/` del login', () => {
    /*
     * El `authDomain` es `agenda-literaria.firebaseapp.com`, que es este mismo
     * sitio: `signInWithPopup` carga su `/__/auth/iframe` desde `agendaleh.ar`,
     * otro origen, y `frame-ancestors 'none'` ahí rompería el login. Hosting no
     * aplica cabeceras propias a `/__/` (medido el 2026-10-19), pero la regla lo
     * excluye igual. Va con regex y sin lookahead porque Hosting usa RE2.
     */
    const r = new RegExp(seguridad!.regex!);
    for (const ruta of ['/', '/proponer/', '/admin', '/admin/actividades', '/_astro/x.js', '/events.json'])
      expect(r.test(ruta), ruta).toBe(true);
    for (const ruta of ['/__/auth/iframe', '/__/auth/handler', '/__/firebase/init.js'])
      expect(r.test(ruta), ruta).toBe(false);
    expect(seguridad!.regex).not.toMatch(/\(\?[=!<]/);
  });
});

/**
 * **La CSP de contenido, en `Report-Only`** — B-2245.
 *
 * No bloquea nada: el navegador anota en la consola lo que una política de verdad
 * habría frenado. Esto ata la política a lo que el sitio carga, para que el día
 * que se pase a `enforce` (acción del dueño, BACKLOG) no rompa nada que ya estaba.
 */
describe('la CSP en Report-Only — B-2245', () => {
  const politica = valor('Content-Security-Policy-Report-Only') ?? '';
  const directivas = new Map(
    politica
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .filter((d) => d[0])
      .map(([nombre, ...fuentes]) => [nombre, fuentes] as const),
  );
  const fuentes = (d: string) => directivas.get(d) ?? [];

  it('existe, parte de `self` y no abre la puerta a eval ni a scripts inline', () => {
    expect(fuentes('default-src')).toEqual(["'self'"]);
    expect(politica).not.toContain('unsafe-eval');
    expect(fuentes('script-src')).toContain("'self'");
    expect(fuentes('script-src')).not.toContain("'unsafe-inline'");
    // Un comodín en `script-src` es una CSP que no frena nada.
    for (const f of fuentes('script-src')) expect(f, f).not.toMatch(/^(https?:|\*|data:|blob:)$/);
    expect(fuentes('object-src')).toEqual(["'none'"]);
    expect(fuentes('base-uri')).toEqual(["'self'"]);
  });

  it('frame-ancestors sigue en la CSP que se aplica (en Report-Only no vale)', () => {
    expect(valor('Content-Security-Policy')).toBe("frame-ancestors 'none'");
    expect(directivas.has('frame-ancestors')).toBe(false);
  });

  /*
   * Los hashes salen de `node_modules`, no de `dist/`. Un checkout con
   * `node_modules` de otro lockfile (sin `npm ci` después de un upgrade) daría un
   * rojo falso: se saltea con aviso. La red que no se saltea es la del artefacto,
   * `scripts/verificar-bundle.sh` § 6, que corre después del build.
   */
  const astroInstalado = (() => {
    try {
      return JSON.parse(readFileSync('node_modules/astro/package.json', 'utf8')).version as string;
    } catch {
      return null;
    }
  })();
  const astroDelLock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages['node_modules/astro']
    ?.version as string;
  const nodeModulesAlDia = astroInstalado === astroDelLock;
  if (!nodeModulesAlDia) {
    console.warn(
      `⚠ cabeceras-de-seguridad: node_modules tiene astro ${astroInstalado} y el lockfile ${astroDelLock}; ` +
        'se saltea el chequeo de hashes (corré `npm ci`). El gate del artefacto lo vuelve a mirar.',
    );
  }

  it.skipIf(!nodeModulesAlDia)('lleva el hash de cada script de hidratación que Astro inlinea', async () => {
    /*
     * Astro inlinea siempre el runtime de `<astro-island>` y el de cada
     * directiva `client:*` que se usa. Son texto fijo de `node_modules/astro`,
     * así que un upgrade que los cambie pone esto en rojo antes del deploy. Los
     * `<script>` propios no se inlinean (`assetsInlineLimit` de astro.config); el
     * HTML construido lo barre `scripts/verificar-bundle.sh`.
     */
    const sha = (t: string) => `'sha256-${createHash('sha256').update(t).digest('base64')}'`;
    // Desde Astro 7.4 viven en `@astrojs/runtime`; antes, adentro de `astro`.
    const dondeViven = ['node_modules/@astrojs/runtime/dist/internal', 'node_modules/astro/dist/runtime'];
    const texto = async (ruta: string) => {
      const base = dondeViven.find((d) => existsSync(`${d}/${ruta}`));
      expect(base, `no encuentro ${ruta} de Astro: ¿se mudó otra vez?`).toBeDefined();
      return (await import(pathToFileURL(`${base}/${ruta}`).href)).default as string;
    };
    const usados = new Set<string>();
    const bajo = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const r = join(dir, e.name);
        if (e.isDirectory()) bajo(r);
        else if (/\.(astro|tsx?|mdx?)$/.test(e.name))
          for (const m of readFileSync(r, 'utf8').matchAll(/client:(load|idle|visible|only|media)\b/g))
            usados.add(m[1]);
      }
    };
    bajo('src');
    expect(usados.size).toBeGreaterThan(0);
    expect(fuentes('script-src')).toContain(sha(await texto('server/astro-island.prebuilt.js')));
    for (const d of usados)
      expect(fuentes('script-src'), `client:${d}`).toContain(sha(await texto(`client/${d}.prebuilt.js`)));
  });

  it('nombra los terceros que el código de verdad usa', () => {
    const codigo = (ruta: string) => readFileSync(ruta, 'utf8');
    // GA4 del sitio (medicionSitio) y del panel.
    expect(codigo('src/lib/medicionSitio.ts')).toContain('https://www.googletagmanager.com');
    expect(fuentes('script-src')).toContain('https://www.googletagmanager.com');
    expect(fuentes('connect-src')).toContain('https://*.google-analytics.com');
    // App Check con reCAPTCHA Enterprise.
    expect(codigo('src/lib/appcheck.ts')).toContain('ReCaptchaEnterpriseProvider');
    expect(fuentes('script-src')).toContain('https://www.google.com/recaptcha/');
    expect(fuentes('frame-src')).toContain('https://www.google.com/recaptcha/');
    expect(fuentes('connect-src')).toContain('https://content-firebaseappcheck.googleapis.com');
    // Leer cerca: Nominatim por fetch y los mosaicos de OSM como imagen.
    const mapa = codigo('src/components/publico/MapaLeerCerca.tsx');
    expect(mapa).toContain('https://nominatim.openstreetmap.org');
    expect(fuentes('connect-src')).toContain('https://nominatim.openstreetmap.org');
    expect(mapa).toContain('https://tile.openstreetmap.org');
    // `https:` y no una lista: las imágenes `externa` de una actividad son de cualquier host.
    expect(fuentes('img-src')).toContain('https:');
    // Firebase: Firestore, Storage, Auth y las callables de la región del proyecto.
    for (const h of ['firestore', 'firebasestorage', 'identitytoolkit', 'securetoken'])
      expect(fuentes('connect-src'), h).toContain(`https://${h}.googleapis.com`);
    const region = /REGION = '([^']+)'/.exec(codigo('functions/despliegue.js'))![1];
    const proyecto = JSON.parse(codigo('.firebaserc')).projects.default;
    expect(fuentes('connect-src')).toContain(`https://${region}-${proyecto}.cloudfunctions.net`);
    // El login del panel: el iframe del authDomain.
    const authDomain = /PUBLIC_FIREBASE_AUTH_DOMAIN=(\S+)/.exec(codigo('.env.production'))![1];
    expect(fuentes('frame-src')).toContain(`https://${authDomain}`);
  });

  it('zod se importa de `@/lib/zod`, que apaga su prueba de `eval` — B-2247', () => {
    /*
     * Sin `jitless`, Zod 4 hace `Function('')` al validar el primer objeto: con
     * la CSP sin `'unsafe-eval'` es una violación por formulario (medida en
     * `/proponer` y `/guia/emprendimientos/sumar` el 2026-12-03).
     */
    expect(readFileSync('src/lib/zod.ts', 'utf8')).toMatch(/z\.config\(\{ jitless: true \}\)/);
    const directos: string[] = [];
    const bajo = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const r = join(dir, e.name);
        if (e.isDirectory()) bajo(r);
        else if (/\.(astro|tsx?|mjs|js)$/.test(e.name) && r !== join('src', 'lib', 'zod.ts')) {
          const texto = readFileSync(r, 'utf8');
          if (/import\s+(?!type\b)[^;]*from\s+['"]zod(\/[^'"]*)?['"]/.test(texto)) directos.push(r);
        }
      }
    };
    bajo('src');
    expect(directos).toEqual([]);
  });
});
