import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  AVISO_CAMBIOS_SIN_GUARDAR,
  VISTAS_CON_FORMULARIO,
  debeConfirmarSalida,
  tieneFormulario,
} from '@/lib/salida-del-panel';

/**
 * B-35 — salir del panel con cambios sin guardar.
 *
 * La regla es pura y se testea directo. Lo que **no** se puede testear así es el
 * cableado —el panel no tiene tests de componentes (`docs/05-patrones.md`)— y es
 * justo la mitad que se rompe sola: agregar un botón de salida nuevo y olvidarse
 * del aviso no falla en ninguna parte. De ahí el último bloque, que lee
 * `AdminApp.tsx` como texto y cuenta las salidas.
 */

const fuente = (rel: string): string =>
  readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');

describe('cuándo preguntar antes de salir (B-35)', () => {
  it('en toda vista con formulario, si hay cambios', () => {
    // Sin número en el nombre y recorriendo la lista: eran tres hasta B-830, que
    // sumó `convertir`. Un nombre que cuenta envejece con el primer agregado.
    for (const vista of VISTAS_CON_FORMULARIO) {
      expect(debeConfirmarSalida(vista, true)).toBe(true);
    }
  });

  it('nunca si no hay cambios: un aviso vacío se aprende a ignorar', () => {
    for (const vista of VISTAS_CON_FORMULARIO) {
      expect(debeConfirmarSalida(vista, false)).toBe(false);
    }
  });

  it('nunca desde una vista sin formulario, aunque el store haya quedado sucio', () => {
    // El escenario es un formulario que se desmontó sin pasar por su cleanup:
    // sin este chequeo, todos los botones del listado empezarían a preguntar.
    for (const vista of ['lista', 'reportes', 'calendario']) {
      expect(debeConfirmarSalida(vista, true)).toBe(false);
    }
  });

  it('una vista que no existe no cuenta como formulario', () => {
    expect(tieneFormulario('inventada')).toBe(false);
  });

  it('el aviso dice qué se pierde, no solo que hay cambios', () => {
    // La pregunta se contesta en dos segundos: "hay cambios sin guardar" no
    // alcanza para decidir, "se pierden" sí.
    expect(AVISO_CAMBIOS_SIN_GUARDAR).toMatch(/pierden/);
  });
});

describe('todas las salidas del panel pasan por el aviso (B-35)', () => {
  // M-17 — las salidas del encabezado viven en el chasis y los «Cancelar» de
  // cada formulario en el router de pantallas: se cuentan las de los dos.
  const ADMIN_APP = [
    fuente('components/admin/AdminApp.tsx'),
    fuente('components/admin/pantallas/PantallaDelPanel.tsx'),
  ].join('\n');

  it('los once caminos que abandonan un formulario están envueltos en salirDe', () => {
    /*
     * Uno por camino: "← Volver", "Reportar algo", "Salir", el "Cancelar" del
     * formulario de actividad, el del de librería (**B-901**), el del de
     * suscripción (**B-832**), el del de lugar (**B-833**) y el del de
     * biblioteca (**B-960**), el de emprendimiento (**B-2229**), el de efeméride (**B-959**) y el de pegar otro link de sección en la barra (`hashchange`, 2026-12-03). "Calendario", "Opciones", "Estadísticas",
     * "Propuestas" y las cuatro secciones de la Guía solo se ofrecen desde el
     * listado, donde no hay nada que perder.
     *
     * B-2241 — las cinco bandejas de la Guía se montan desde **una** rama
     * del router, así que sus cinco «Cancelar» son un solo `salirDe`.
     * B-2243 — el menú está en todas las pantallas, así que **toda** su
     * navegación pasa por uno solo (`irA`), y «+ Nueva actividad» por otro.
     * Quedan ocho usos (Volver, el menú, + Nueva actividad, Salir, el
     * hashchange, el formulario de actividad, el de efeméride y el de la Guía)
     * más la definición.
     *
     * B-2251 — el «Cancelar» de Publicidad (campaña y anunciante, una sola rama)
     * suma el noveno: hasta ahí su formulario era estado local y no avisaba.
     * B-2256 — y el décimo es pegar el link de otra actividad en la barra.
     *
     * MUTACIÓN PROBADA: sacarle el `salirDe` al `onCancelar` de la bandeja de
     * la Guía deja este caso en rojo.
     */
    expect([...ADMIN_APP.matchAll(/salirDe\(/g)]).toHaveLength(11); // 10 usos + la definición
  });

  it('la salida del formulario respeta a dónde volver', () => {
    expect(ADMIN_APP).toContain('setVista(destinoDeVolver())');
  });

  it('cerrar la pestaña también avisa', () => {
    expect(ADMIN_APP).toContain("'beforeunload'");
    // Sin `returnValue` Chrome ignora el `preventDefault()` y cierra igual.
    expect(ADMIN_APP).toContain('e.returnValue');
  });

  it('guardar no pregunta nada', () => {
    // `onGuardado` no lleva `salirDe`: no quedó nada sin guardar.
    expect(ADMIN_APP).not.toMatch(/onGuardado=\{\(\) => salirDe/);
  });
});

describe('B-2251 · los formularios de Publicidad avisan al salir', () => {
  it('son su propia vista con formulario, y marcan lo cargado', () => {
    expect(debeConfirmarSalida('anuncio', true)).toBe(true);
    expect(debeConfirmarSalida('publicidad', true)).toBe(false);
    for (const f of [
      'components/admin/PublicidadPanel.tsx',
      'components/admin/publicidad/CampanaFormulario.tsx',
    ]) {
      expect(fuente(f), f).toMatch(/useFormularioSucio\(f\)/);
    }
  });
});

