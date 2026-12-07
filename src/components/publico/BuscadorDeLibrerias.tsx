import {
  BuscadorDeDirectorio,
  contadorDe,
  type ConfiguracionDelBuscador,
} from '@/components/publico/BuscadorDeDirectorio';
import { FichaDeLibreriaFila } from '@/components/publico/FichaDeLibreriaFila';
import {
  EJES_DE_LIBRERIA,
  fichaDeLibreria,
  type EjeDeLibreria,
  type FichaDeLibreria,
  type IndiceDeLibrerias,
  type LibreriaPublica,
} from '@/lib/libreriaPublica';

/**
 * La island de `/guia/librerias`: búsqueda por texto y la cascada de lugar
 * —provincia, y de ahí barrio o ciudad— B-831, § 4 del PRD 2, B-970. El cuerpo
 * es el genérico de los directorios (`BuscadorDeDirectorio`, B-2241); acá
 * queda solo lo que es de una librería.
 */
const CONFIG: ConfiguracionDelBuscador<
  IndiceDeLibrerias,
  LibreriaPublica,
  EjeDeLibreria,
  FichaDeLibreria
> = {
  rutaDelIndice: '/librerias.json',
  publicas: (i) => i.librerias,
  ejes: EJES_DE_LIBRERIA,
  filtros: (i, eje) => i.filtros[eje],
  tituloDelEje: { provincia: 'Provincia', barrio: 'Barrio', ciudad: 'Ciudad' },
  coincide: {
    provincia: (l, slug) => l.provincia === slug,
    barrio: (l, slug) => l.barrio === slug,
    ciudad: (l, slug) => l.ciudad === slug,
  },
  todos: 'Todos',
  ficha: (l, etiqueta) =>
    fichaDeLibreria(l, {
      etiquetaDeBarrio: etiqueta('barrio', l.barrio),
      // B-2259 — la ciudad y la provincia también: sin ellas, fuera de CABA la
      // fila decía «lomas-del-mirador · buenos-aires» al hidratar.
      etiquetaDeCiudad: etiqueta('ciudad', l.ciudad),
      etiquetaDeProvincia: etiqueta('provincia', l.provincia),
    }),
  Fila: FichaDeLibreriaFila,
  placeholder: 'Nombre, dirección o barrio',
  contar: contadorDe('librería', 'librerías', 'Ninguna librería'),
};

export function BuscadorDeLibrerias(props: { version: string; idListadoEstatico: string }) {
  return <BuscadorDeDirectorio {...props} config={CONFIG} />;
}
