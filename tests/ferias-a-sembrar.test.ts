import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  aSembrar,
  barriosQueFaltan,
  documentoDeFeria,
  ESTADO_DE_LA_SIEMBRA,
} from '../scripts/ferias-a-sembrar.mjs';
import { feriaFormSchema, feriaVacia, formAFeria } from '@/lib/feria-schema';
import type { FeriaForm } from '@/types/feria';

/**
 * **La siembra de las ocho ferias del GCBA** — B-2230.
 *
 * El script escribe con el Admin SDK, que no pasa por las reglas: lo único que
 * garantiza la forma del documento es que sea **el mismo** que arma el panel.
 * Por eso cada entrada se compara con `formAFeria` y se valida con el schema.
 */
interface Entrada {
  nombre: string;
  slug: string;
  descripcion: string;
  direccion: string;
  barrio: string;
  barrioLabel: string;
  dias: string;
  horario: { otonoInvierno: string; primaveraVerano: string };
}

const entradas = JSON.parse(
  readFileSync(new URL('../scripts/datos/ferias-gcba.json', import.meta.url), 'utf8'),
) as Entrada[];

const comoFormulario = (e: Entrada): FeriaForm => ({
  ...feriaVacia(),
  nombre: e.nombre,
  slug: e.slug,
  descripcion: e.descripcion,
  direccion: e.direccion,
  barrio: e.barrio,
  dias: e.dias,
  horario: e.horario,
});

describe('las ferias del GCBA — B-2230', () => {
  it('son las ocho de la página de la Ciudad, con slugs únicos', () => {
    expect(entradas).toHaveLength(8);
    expect(new Set(entradas.map((e) => e.slug)).size).toBe(8);
    expect(entradas.map((e) => e.slug)).toContain('plaza-italia');
  });

  it('cada una pasa el schema del panel', () => {
    for (const e of entradas) {
      const r = feriaFormSchema.safeParse(comoFormulario(e));
      expect(r.success, `${e.slug}: ${r.success ? '' : JSON.stringify(r.error.issues)}`).toBe(true);
    }
  });

  it('el documento del script es el mismo que arma el panel', () => {
    for (const e of entradas) {
      expect(documentoDeFeria(e), e.slug).toEqual(formAFeria(comoFormulario(e), ESTADO_DE_LA_SIEMBRA));
    }
  });

  it('es idempotente: lo que ya está por slug no se vuelve a escribir', () => {
    const { nuevas, yaEstan } = aSembrar(entradas, ['plaza-italia']);
    expect(nuevas).toHaveLength(7);
    expect(yaEstan.map((e) => e.slug)).toEqual(['plaza-italia']);
  });

  it('suma a la lista solo los barrios que faltan, una vez cada uno', () => {
    const faltan = barriosQueFaltan(entradas, [{ slug: 'palermo' }]);
    expect(faltan.map((b: { slug: string }) => b.slug).sort()).toEqual(
      ['caballito', 'parque-patricios', 'recoleta', 'san-nicolas'].sort(),
    );
    expect(faltan.find((b: { slug: string }) => b.slug === 'san-nicolas')?.label).toBe('San Nicolás');
  });
});
