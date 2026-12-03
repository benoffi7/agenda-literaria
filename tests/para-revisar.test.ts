import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DIRECTORIOS, IDS_DE_DIRECTORIO } from '@/lib/directorios';
import { CONTEO_VACIO, filasParaRevisar, totalParaRevisar } from '@/lib/paraRevisar';
import { sinComentarios } from '../scripts/sin-comentarios.mjs';

/** **«Para revisar»: un solo número con todo lo que espera** — B-2243. */
describe('el número de «Para revisar»', () => {
  it('suma propuestas, fichas de cada directorio, opciones y banners', () => {
    const fichas = Object.fromEntries(IDS_DE_DIRECTORIO.map((id) => [id, 1])) as typeof CONTEO_VACIO.fichas;
    expect(totalParaRevisar({ propuestas: 2, fichas, opciones: 3, banners: 4 })).toBe(
      2 + IDS_DE_DIRECTORIO.length + 3 + 4,
    );
    expect(totalParaRevisar(CONTEO_VACIO)).toBe(0);
  });

  it('tiene una fila por directorio, derivada del registro', () => {
    const destinos = filasParaRevisar(CONTEO_VACIO).map((f) => f.destino);
    for (const d of DIRECTORIOS) expect(destinos).toContain(d.id);
    expect(destinos).toEqual(expect.arrayContaining(['propuestas', 'taxonomias', 'publicidad']));
  });

  it('dice qué hacer, en singular y en plural', () => {
    const [propuestas] = filasParaRevisar(CONTEO_VACIO);
    expect(propuestas!.detalle(1)).toBe('1 propuesta espera que la conviertas o la descartes.');
    expect(propuestas!.detalle(3)).toBe('3 propuestas esperan que las conviertas o las descartes.');
    expect(propuestas!.detalle(0)).toBe('No hay propuestas esperando.');
  });

  it('las fichas se cuentan en el servidor, no bajando la colección entera', () => {
    const hook = sinComentarios(
      readFileSync(`${process.cwd()}/src/components/admin/useParaRevisar.ts`, 'utf8'),
    );
    expect(hook).toContain('getCountFromServer(');
    expect(hook).toContain('IDS_DE_DIRECTORIO.map');
    expect(hook).not.toMatch(/\bgetDocs\(/);
  });
});
