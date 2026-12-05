import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DIRECTORIOS } from '@/lib/directorios';
import { CAPITULO_POR_CONTEXTO } from '@/lib/ayuda';
import {
  GRUPOS_DEL_MENU,
  REGISTRO_DE_VISTAS,
  TIPOS_DE_VISTA,
  contextoDeAyuda,
  pantallaDeVolver,
  tiposDeVistaQue,
} from '@/lib/registroDeVistas';
import { VISTAS_CON_FORMULARIO } from '@/lib/salida-del-panel';
import { VISTAS_CON_ENLACE } from '@/lib/enlaceDelPanel';
import { PERMISOS } from '@/lib/rolDelPanel';
import { sinComentarios } from '../scripts/sin-comentarios.mjs';
import { DESTINOS_DE_PARA_REVISAR } from '@/lib/paraRevisar';

/**
 * **El registro de pantallas del panel** — B-2241. Una fila por pantalla, y
 * las de cada directorio de la Guía derivadas de `DIRECTORIOS`.
 */
const fuente = (rel: string) => readFileSync(`${process.cwd()}/${rel}`, 'utf8');

describe('las pantallas de la Guía salen del registro de directorios', () => {
  it.each(DIRECTORIOS.map((d) => [d.id, d] as const))('%s: bandeja con menú y link, ficha con formulario', (_id, d) => {
    const bandeja = REGISTRO_DE_VISTAS[d.id];
    const ficha = REGISTRO_DE_VISTAS[d.ficha];
    expect(bandeja.menu).toEqual({ grupo: 'espacios', etiqueta: d.tituloCorto });
    expect(bandeja.enlace).toBe(true);
    expect(bandeja.volverA).toBe(true);
    expect(ficha.formulario).toBe(true);
    expect(ficha.titulo).toBe(d.fichaNueva);
    // La ayuda abre en el capítulo del directorio, desde la bandeja y desde el formulario.
    expect(contextoDeAyuda(d.id)).toBe(d.id);
    expect(contextoDeAyuda(d.ficha)).toBe(d.id);
    expect(CAPITULO_POR_CONTEXTO).toHaveProperty(d.id);
    // Y ninguna de las dos la ve el publicador: las reglas se las cierran.
    expect(PERMISOS.publicador.pantallas).not.toContain(d.id);
    expect(PERMISOS.publicador.pantallas).not.toContain(d.ficha);
  });
});

describe('el registro reemplaza las listas sueltas', () => {
  it('formulario, link y permiso se leen de la misma fila', () => {
    expect(VISTAS_CON_FORMULARIO).toEqual(tiposDeVistaQue((v) => v.formulario));
    expect(VISTAS_CON_ENLACE).toEqual(tiposDeVistaQue((v) => v.enlace));
    // Control positivo: las de actividad siguen siendo formularios.
    for (const t of ['nueva', 'editar', 'duplicar', 'convertir', 'efemeride'] as const) {
      expect(VISTAS_CON_FORMULARIO).toContain(t);
    }
  });

  it('la ayuda abre donde abría el ternario de `AdminApp` (el mismo capítulo)', () => {
    const casos: [string, string][] = [
      ['lista', 'lista'],
      ['calendario', 'calendario'],
      ['propuestas', 'propuestas'],
      ['efemerides', 'efemerides'],
      ['efemeride', 'efemerides'],
      ['faltantes', 'faltantes'],
      ['publicidad', 'publicidad'],
      ['taxonomias', 'lista'],
      ['estadisticas', 'lista'],
      ['nueva', 'formulario'],
      ['editar', 'formulario'],
      ['historial', 'formulario'],
    ];
    for (const [tipo, contexto] of casos) expect(contextoDeAyuda(tipo), tipo).toBe(contexto);
  });

  it('`AdminApp` ya no tiene el ternario ni un botón por pantalla', () => {
    const app = sinComentarios(fuente('src/components/admin/AdminApp.tsx'));
    expect(app).toContain('contextoDeAyuda(vista.tipo)');
    expect(app).not.toMatch(/vista\.tipo === 'librerias' \|\| vista\.tipo === 'libreria'/);
    expect(app).not.toContain("setVista({ tipo: 'emprendimientos' })");
  });

  it('el router monta las bandejas de la Guía desde una sola rama', () => {
    const router = sinComentarios(fuente('src/components/admin/pantallas/PantallaDelPanel.tsx'));
    expect(router).toContain('PANELES_DE_DIRECTORIO[directorio.id]');
    for (const d of DIRECTORIOS) expect(router).not.toContain(`vista.tipo === '${d.id}'`);
  });

  it('cada entrada del menú cae en uno de los seis grupos', () => {
    const grupos = new Set(GRUPOS_DEL_MENU.map((g) => g.id));
    for (const t of TIPOS_DE_VISTA) {
      const menu = REGISTRO_DE_VISTAS[t].menu;
      if (menu) expect(grupos.has(menu.grupo), `${t} → ${menu.grupo}`).toBe(true);
    }
  });
});

describe('«← Volver» desde una pantalla sin formulario — B-2244', () => {
  it('desde «Datos que faltan» y «Propuestas» vuelve a «Para revisar» si se vino de ahí', () => {
    expect(pantallaDeVolver('faltantes', 'revisar', DESTINOS_DE_PARA_REVISAR)).toBe('revisar');
    expect(pantallaDeVolver('propuestas', 'revisar', DESTINOS_DE_PARA_REVISAR)).toBe('revisar');
  });

  it('B-2254 — y desde toda pantalla a la que lleva «Para revisar»', () => {
    for (const t of ['librerias', 'taxonomias', 'publicidad']) {
      expect(pantallaDeVolver(t, 'revisar', DESTINOS_DE_PARA_REVISAR), t).toBe('revisar');
      expect(pantallaDeVolver(t, null, DESTINOS_DE_PARA_REVISAR), t).toBe('lista');
    }
  });

  it('con un link directo, o viniendo de otra pantalla, vuelve al listado como antes', () => {
    expect(pantallaDeVolver('faltantes', null, DESTINOS_DE_PARA_REVISAR)).toBe('lista');
    expect(pantallaDeVolver('faltantes', 'calendario', DESTINOS_DE_PARA_REVISAR)).toBe('lista');
    expect(pantallaDeVolver('calendario', 'revisar', DESTINOS_DE_PARA_REVISAR)).toBe('lista');
  });

  it('el chasis lo usa con la pantalla sin formulario anterior', () => {
    const app = sinComentarios(fuente('src/components/admin/AdminApp.tsx'));
    expect(app).toMatch(/pantallaDeVolver\(vista\.tipo, recorrido\.current\.previa, DESTINOS_DE_PARA_REVISAR\)/);
    expect(app).toMatch(/if \(tieneFormulario\(vista\.tipo\)\) return;/);
  });
});
