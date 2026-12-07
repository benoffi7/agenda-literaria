import {
  BuscadorDeDirectorio,
  contadorDe,
  type ConfiguracionDelBuscador,
} from '@/components/publico/BuscadorDeDirectorio';
import { FichaDeEmprendimientoFila } from '@/components/publico/FichaDeEmprendimientoFila';
import {
  EJES_DE_EMPRENDIMIENTO,
  fichaDeEmprendimiento,
  type EjeDeEmprendimiento,
  type EmprendimientoPublico,
  type FichaDeEmprendimiento,
  type IndiceDeEmprendimientos,
} from '@/lib/emprendimientoPublico';

/**
 * La island de `/guia/emprendimientos` — B-2229. El cuerpo es el genérico de
 * los directorios (`BuscadorDeDirectorio`, B-2241); acá queda lo propio: el
 * rubro como eje.
 */
const CONFIG: ConfiguracionDelBuscador<
  IndiceDeEmprendimientos,
  EmprendimientoPublico,
  EjeDeEmprendimiento,
  FichaDeEmprendimiento
> = {
  rutaDelIndice: '/emprendimientos.json',
  publicas: (i) => i.emprendimientos,
  ejes: EJES_DE_EMPRENDIMIENTO,
  filtros: (i, eje) => i.filtros[eje],
  tituloDelEje: {
    provincia: 'Provincia',
    barrio: 'Barrio',
    ciudad: 'Ciudad',
    'rubro-emprendimiento': 'Qué hace',
  },
  coincide: {
    provincia: (e, slug) => e.provincia === slug,
    barrio: (e, slug) => e.barrio === slug,
    ciudad: (e, slug) => e.ciudad === slug,
    'rubro-emprendimiento': (e, slug) => e.rubros.includes(slug),
  },
  todos: 'Todos',
  ficha: (e, etiqueta) =>
    fichaDeEmprendimiento(e, {
      etiquetaDeBarrio: etiqueta('barrio', e.barrio),
      // B-2259 — la ciudad y la provincia también: sin ellas, fuera de CABA la
      // fila decía «lomas-del-mirador · buenos-aires» al hidratar.
      etiquetaDeCiudad: etiqueta('ciudad', e.ciudad),
      etiquetaDeProvincia: etiqueta('provincia', e.provincia),
      etiquetasDeRubros: Object.fromEntries(
        e.rubros.map((r) => [r, etiqueta('rubro-emprendimiento', r) ?? r]),
      ),
    }),
  Fila: FichaDeEmprendimientoFila,
  placeholder: 'Nombre, dirección o barrio',
  contar: contadorDe('emprendimiento', 'emprendimientos', 'Ningún emprendimiento'),
};

export function BuscadorDeEmprendimientos(props: { version: string; idListadoEstatico: string }) {
  return <BuscadorDeDirectorio {...props} config={CONFIG} />;
}
