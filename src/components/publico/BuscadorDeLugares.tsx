import {
  BuscadorDeDirectorio,
  contadorDe,
  type ConfiguracionDelBuscador,
} from '@/components/publico/BuscadorDeDirectorio';
import { FichaDeLugarFila } from '@/components/publico/FichaDeLugarFila';
import {
  CLASES_DE_COSTO,
  EJES_DE_LUGAR,
  RANGOS_DE_CAPACIDAD,
  TEXTO_DE_COSTO,
  entraEnElRango,
  fichaDeLugar,
  type EjeDeLugar,
  type FichaDeLugar,
  type IndiceDeLugares,
} from '@/lib/lugarPublico';

type Lugar = IndiceDeLugares['lugares'][number];

/**
 * La island de `/guia/lugares` — B-833, B-970. El cuerpo es el genérico de los
 * directorios (`BuscadorDeDirectorio`, B-2241); acá queda lo propio: los dos
 * filtros del § 7 —la capacidad en rangos y **las tres clases de costo del
 * § 5, no un rango de precios** («el filtro que la gente quiere no es "hasta
 * $X": es "¿tengo que pagar algo?"»)— y los ejes de qué es y qué incluye.
 */
const CONFIG: ConfiguracionDelBuscador<IndiceDeLugares, Lugar, EjeDeLugar, FichaDeLugar> = {
  rutaDelIndice: '/lugares.json',
  publicas: (i) => i.lugares,
  ejes: EJES_DE_LUGAR,
  filtros: (i, eje) => i.filtros[eje],
  tituloDelEje: {
    provincia: 'Provincia',
    barrio: 'Barrio',
    ciudad: 'Ciudad',
    'incluye-lugar': 'Qué incluye',
    'tipo-lugar': 'Qué es',
  },
  coincide: {
    provincia: (l, slug) => l.donde.provincia === slug,
    barrio: (l, slug) => l.donde.barrio === slug,
    ciudad: (l, slug) => l.donde.ciudad === slug,
    'incluye-lugar': (l, slug) => l.incluye.includes(slug),
    'tipo-lugar': (l, slug) => l.tipo === slug,
  },
  todos: 'Todos',
  fijos: [
    {
      titulo: 'Para cuántas personas',
      todos: 'Cualquiera',
      opciones: RANGOS_DE_CAPACIDAD.map((r) => ({
        id: r.id,
        texto: r.label,
        pasa: (l: Lugar) => entraEnElRango(l.capacidad, r.id),
      })),
      posicion: 'antes',
    },
    {
      titulo: '¿Hay que pagar algo?',
      todos: 'Todos',
      opciones: CLASES_DE_COSTO.map((c) => ({
        id: c,
        texto: TEXTO_DE_COSTO[c],
        pasa: (l: Lugar) => l.costo === c,
      })),
      posicion: 'antes',
    },
  ],
  ficha: (l, etiqueta) =>
    fichaDeLugar(l, { etiqueta: (campo, slug) => etiqueta(campo as EjeDeLugar, slug) }),
  Fila: FichaDeLugarFila,
  placeholder: 'Nombre, barrio o qué tiene',
  contar: contadorDe('lugar', 'lugares', 'Ningún lugar'),
};

export function BuscadorDeLugares(props: { version: string; idListadoEstatico: string }) {
  return <BuscadorDeDirectorio {...props} config={CONFIG} />;
}
