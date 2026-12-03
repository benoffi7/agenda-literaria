/**
 * **Ningún anillo de foco atenuado, y los colores del mapa se ven** — B-2242
 * (WCAG 1.4.11 y 2.4.7).
 *
 * `tests/foco-de-los-campos.test.ts` (B-2199) mira solo `claseInput`, y mientras
 * tanto tres anillos `ring-acento/40` —el gráfico de visitas, las pestañas de
 * Estadísticas y el reparto— quedaron a 1,97:1. El chequeo tenía que ser sobre
 * la clase de bug y no sobre el ejemplar: esto barre todo `src/` buscando un
 * `ring-*` o `outline-*` con opacidad (`/NN`).
 *
 * El piso no es «que dé 3:1» sino «que no haya»: una opacidad en un anillo no
 * tiene motivo en un sistema a tintas planas (`global.css`), y un `/90` que hoy
 * pasa deja de pasar con la próxima paleta sin que nadie se entere.
 *
 * Los colores de `COLOR_DEL_TIPO` del mapa de Leer cerca no son anillos, pero son
 * la otra mitad de 1.4.11: el punto del mapa y la muestra del filtro son objetos
 * gráficos que hay que distinguir del fondo. Se leen del archivo —no se copian— y
 * se miden contra el papel con piso 3:1.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AA_GRANDE, contraste, mezclar, oklchASrgb, type Srgb } from '@/lib/contraste';
import { archivosDelRepo } from './fixtures/archivos-del-repo';

const raiz = (rel: string): string => fileURLToPath(new URL(`../${rel}`, import.meta.url));

const token = (nombre: string): Srgb => {
  const css = readFileSync(raiz('src/styles/global.css'), 'utf8');
  const m = css.match(
    new RegExp(`--color-${nombre}:\\s*oklch\\(([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\)`),
  );
  expect(m, `no se encontró --color-${nombre} en global.css`).not.toBeNull();
  return oklchASrgb(Number(m![1]), Number(m![2]), Number(m![3]));
};

const hex = (h: string): Srgb => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] as const;
};

/** `ring-acento/40`, `focus:outline-tinta/50`, `ring-[#abc]/30`… */
const ANILLO_ATENUADO = /\b(?:ring|outline)-(?:[a-z][a-z0-9-]*|\[[^\]]+\])\/\d+/g;

const anillosAtenuados = (): string[] => {
  const out: string[] = [];
  for (const f of archivosDelRepo('src')) {
    if (!/\.(tsx?|astro|mjs|css)$/.test(f)) continue;
    readFileSync(raiz(f), 'utf8')
      .split('\n')
      .forEach((linea, i) => {
        for (const m of linea.matchAll(ANILLO_ATENUADO)) out.push(`${f}:${i + 1} ${m[0]}`);
      });
  }
  return out;
};

describe('los anillos de foco — B-2242', () => {
  it('ninguno lleva opacidad', () => {
    expect(anillosAtenuados()).toEqual([]);
  });

  it('el patrón detecta lo que tiene que detectar', () => {
    // Mutación por fixture: los casos que había, y uno con valor arbitrario.
    for (const c of ['focus-visible:ring-acento/40', 'focus:outline-tinta/50', 'ring-[#a7341c]/30'])
      expect(c.match(ANILLO_ATENUADO), c).not.toBeNull();
    expect('focus-visible:ring-acento ring-2 ring-offset-2'.match(ANILLO_ATENUADO)).toBeNull();
  });

  it('el anillo pleno llega a 3:1 sobre papel; el del 40 % no llegaba', () => {
    const acento = token('acento');
    const papel = token('papel');
    expect(contraste(acento, papel)).toBeGreaterThanOrEqual(AA_GRANDE);
    expect(contraste(mezclar(acento, papel, 0.4), papel)).toBeLessThan(AA_GRANDE);
  });
});

describe('los colores del mapa de Leer cerca — B-2242', () => {
  const fuente = readFileSync(raiz('src/components/publico/MapaLeerCerca.tsx'), 'utf8');
  const bloque = fuente.match(/const COLOR_DEL_TIPO[^{]*\{([^}]*)\}/);
  const colores = [...(bloque?.[1] ?? '').matchAll(/(\w+):\s*'(#[0-9a-f]{6})'/gi)];

  it('se encuentran en el archivo', () => {
    expect(bloque, 'no se encontró COLOR_DEL_TIPO en MapaLeerCerca.tsx').not.toBeNull();
    expect(colores.length).toBeGreaterThan(0);
  });

  it('cada uno llega a 3:1 contra el papel', () => {
    const papel = token('papel');
    const flojos = colores
      .map(([, tipo, c]) => ({ tipo, c, r: contraste(hex(c!), papel) }))
      .filter((x) => x.r < AA_GRANDE)
      .map((x) => `${x.tipo} ${x.c} ${x.r.toFixed(2)}:1`);
    expect(flojos).toEqual([]);
  });
});
