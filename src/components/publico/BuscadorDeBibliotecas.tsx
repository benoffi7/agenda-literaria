import {
  BuscadorDeDirectorio,
  contadorDe,
  type ConfiguracionDelBuscador,
} from '@/components/publico/BuscadorDeDirectorio';
import { FichaDeBibliotecaFila } from '@/components/publico/FichaDeBibliotecaFila';
import {
  EJES_DE_BIBLIOTECA,
  fichaDeBiblioteca,
  type BibliotecaPublica,
  type EjeDeBiblioteca,
  type FichaDeBiblioteca,
  type IndiceDeBibliotecas,
} from '@/lib/bibliotecaPublica';

/**
 * La island de `/guia/bibliotecas` — B-960. El cuerpo es el genérico de los
 * directorios (`BuscadorDeDirectorio`, B-2241); acá queda lo propio: el tipo
 * de biblioteca como eje y el filtro de asociarse.
 *
 * El de asociarse es **un solo botón** y no un par «sí/no»: la pregunta real es
 * «¿puedo llevarme un libro sin trámite?», y el caso contrario —«mostrame solo
 * las que piden carnet»— no se lo hace nadie.
 */
const CONFIG: ConfiguracionDelBuscador<
  IndiceDeBibliotecas,
  BibliotecaPublica,
  EjeDeBiblioteca,
  FichaDeBiblioteca
> = {
  rutaDelIndice: '/bibliotecas.json',
  publicas: (i) => i.bibliotecas,
  ejes: EJES_DE_BIBLIOTECA,
  filtros: (i, eje) => i.filtros[eje],
  tituloDelEje: {
    provincia: 'Provincia',
    barrio: 'Barrio',
    ciudad: 'Ciudad',
    'tipo-biblioteca': 'Qué biblioteca',
  },
  coincide: {
    provincia: (b, slug) => b.provincia === slug,
    barrio: (b, slug) => b.barrio === slug,
    ciudad: (b, slug) => b.ciudad === slug,
    'tipo-biblioteca': (b, slug) => b.tipo === slug,
  },
  todos: 'Todas',
  fijos: [
    {
      titulo: 'Para llevarse libros',
      todos: 'Todas',
      opciones: [
        { id: 'asociarse', texto: 'Hay que asociarse', pasa: (b) => b.asociarse.haceFalta },
      ],
      posicion: 'despues',
    },
  ],
  ficha: (b, etiqueta) =>
    fichaDeBiblioteca(b, {
      etiquetaDeBarrio: etiqueta('barrio', b.barrio),
      // B-2259 — la ciudad y la provincia también: sin ellas, fuera de CABA la
      // fila decía «lomas-del-mirador · buenos-aires» al hidratar.
      etiquetaDeCiudad: etiqueta('ciudad', b.ciudad),
      etiquetaDeProvincia: etiqueta('provincia', b.provincia),
      etiquetaDeTipo: etiqueta('tipo-biblioteca', b.tipo),
    }),
  Fila: FichaDeBibliotecaFila,
  placeholder: 'Nombre, dirección o barrio',
  contar: contadorDe('biblioteca', 'bibliotecas', 'Ninguna biblioteca'),
};

export function BuscadorDeBibliotecas(props: { version: string; idListadoEstatico: string }) {
  return <BuscadorDeDirectorio {...props} config={CONFIG} />;
}
