/** Pedido del dueño (2026-12-03): un link por sección del panel. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  VISTAS_CON_ENLACE,
  actividadDelHash,
  hashDeActividad,
  hashDeVista,
  vistaDelHash,
} from '@/lib/enlaceDelPanel';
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

  // Pedido del dueño (2026-12-05): el calendario abre la actividad en otra pestaña.
  it('el link a una actividad lleva el id y, si viene del calendario, el día', () => {
    expect(hashDeActividad('abc123')).toBe('#actividad/abc123');
    expect(hashDeActividad('abc123', '2026-12-09')).toBe('#actividad/abc123/2026-12-09');
    expect(hashDeActividad('abc123', 'cualquiera')).toBe('#actividad/abc123');
    expect(actividadDelHash('#actividad/abc123')).toEqual({ id: 'abc123', dia: null });
    expect(actividadDelHash('#actividad/abc123/2026-12-09')).toEqual({ id: 'abc123', dia: '2026-12-09' });
    expect(actividadDelHash(hashDeActividad('a b/c', '2026-01-02'))).toEqual({ id: 'a b/c', dia: '2026-01-02' });
  });

  it('un hash de actividad mal formado no abre nada, y no es una pantalla', () => {
    for (const h of ['#actividad', '#actividad/', '#actividad/x/no-es-dia', '#actividad/x/2026-12-09/y', '#actividad/%E0%A4%A']) {
      expect(actividadDelHash(h), h).toBeNull();
    }
    expect(vistaDelHash('#actividad/abc123')).toBeNull();
  });

  it('B-2256 — con una actividad abierta la barra dice cuál, y pegar su link la abre', () => {
    const app = readFileSync(new URL('../src/components/admin/AdminApp.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/escribirHash\(hashDeActividad\(vista\.actividad\.id\)\)/);
    // El listener de la barra entiende el link de actividad, y sale por el aviso.
    expect(app).toMatch(/salirDe\(\(\) => abrirActividadDelHash\(actividadPedida, anteriorHash\)\)/);
  });

  it('B-2256 — Estadísticas cambia de pestaña si se pega el link de otra', () => {
    const panel = readFileSync(new URL('../src/components/admin/EstadisticasPanel.tsx', import.meta.url), 'utf8');
    expect(panel).toMatch(/addEventListener\?\.\('hashchange'/);
  });
});

