/** Pedido del dueño (2026-12-03): un link por sección del panel. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { VISTAS_CON_ENLACE, hashDeVista, vistaDelHash } from '@/lib/enlaceDelPanel';
import { PANTALLAS_DEL_PANEL } from '@/lib/rolDelPanel';

describe('enlaceDelPanel', () => {
  it('lee la pantalla y la sub-pestaña del hash', () => {
    expect(vistaDelHash('#estadisticas')).toEqual({ tipo: 'estadisticas', sub: '' });
    expect(vistaDelHash('#estadisticas/sitio-publico')).toEqual({ tipo: 'estadisticas', sub: 'sitio-publico' });
  });

  it('un hash que no es una pantalla con link no abre nada', () => {
    for (const h of ['', '#', '#editar', '#nueva', '#inventada', '#lista']) {
      expect(vistaDelHash(h), h).toBeNull();
    }
  });

  it('el listado no lleva hash y un formulario no lo toca', () => {
    expect(hashDeVista('lista')).toBe('');
    expect(hashDeVista('editar')).toBeNull();
    expect(hashDeVista('libreria')).toBeNull();
    expect(hashDeVista('estadisticas', 'sitio-publico')).toBe('#estadisticas/sitio-publico');
  });

  it('cada pantalla con link existe en el panel', () => {
    for (const v of VISTAS_CON_ENLACE) {
      expect(PANTALLAS_DEL_PANEL as readonly string[], v).toContain(v);
    }
  });

  it('el panel abre el link solo si el rol lo ve', () => {
    const app = readFileSync(new URL('../src/components/admin/AdminApp.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/pedida && puedeVer\(rol, pedida\.tipo\)/);
  });
});
