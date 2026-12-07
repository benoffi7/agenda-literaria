import {
  BuscadorDeDirectorio,
  contadorDe,
  type ConfiguracionDelBuscador,
} from '@/components/publico/BuscadorDeDirectorio';
import { FichaDeFeriaFila } from '@/components/publico/FichaDeFeriaFila';
import {
  EJES_DE_FERIA,
  fichaDeFeria,
  type EjeDeFeria,
  type FeriaPublica,
  type FichaDeFeria,
  type IndiceDeFerias,
} from '@/lib/feriaPublica';

/**
 * La island de `/guia/ferias` — B-2230. El cuerpo es el genérico de los
 * directorios (`BuscadorDeDirectorio`, B-2241); los ejes son los de la
 * geografía y la búsqueda encuentra también los nombres de los puestos.
 */
const CONFIG: ConfiguracionDelBuscador<IndiceDeFerias, FeriaPublica, EjeDeFeria, FichaDeFeria> = {
  rutaDelIndice: '/ferias.json',
  publicas: (i) => i.ferias,
  ejes: EJES_DE_FERIA,
  filtros: (i, eje) => i.filtros[eje],
  tituloDelEje: {
    provincia: 'Provincia',
    barrio: 'Barrio',
    ciudad: 'Ciudad',
  },
  coincide: {
    provincia: (f, slug) => f.provincia === slug,
    barrio: (f, slug) => f.barrio === slug,
    ciudad: (f, slug) => f.ciudad === slug,
  },
  todos: 'Todas',
  ficha: (f, etiqueta) =>
    fichaDeFeria(f, {
      etiquetaDeBarrio: etiqueta('barrio', f.barrio),
      // B-2259 — la ciudad y la provincia también: sin ellas, fuera de CABA la
      // fila decía «lomas-del-mirador · buenos-aires» al hidratar.
      etiquetaDeCiudad: etiqueta('ciudad', f.ciudad),
      etiquetaDeProvincia: etiqueta('provincia', f.provincia),
    }),
  Fila: FichaDeFeriaFila,
  placeholder: 'Feria, puesto o barrio',
  contar: contadorDe('feria', 'ferias', 'Ninguna feria'),
};

export function BuscadorDeFerias(props: { version: string; idListadoEstatico: string }) {
  return <BuscadorDeDirectorio {...props} config={CONFIG} />;
}
