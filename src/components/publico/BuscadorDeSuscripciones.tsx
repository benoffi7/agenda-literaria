import {
  BuscadorDeDirectorio,
  contadorDe,
  type ConfiguracionDelBuscador,
} from '@/components/publico/BuscadorDeDirectorio';
import { FichaDeSuscripcionFila } from '@/components/publico/FichaDeSuscripcionFila';
import {
  EJES_DE_SUSCRIPCION,
  fichaDeSuscripcion,
  type EjeDeSuscripcion,
  type FichaDeSuscripcion,
  type IndiceDeSuscripciones,
} from '@/lib/suscripcionPublica';

type Suscripcion = IndiceDeSuscripciones['suscripciones'][number];

/**
 * La island de `/guia/suscripciones` — B-832. El cuerpo es el genérico de los
 * directorios (`BuscadorDeDirectorio`, B-2241); acá queda lo propio.
 *
 * «¿Manda libros?» es el primer filtro del § 5 y el único que no viene del
 * JSON: es un booleano del documento y no un vocabulario.
 */
const CONFIG: ConfiguracionDelBuscador<
  IndiceDeSuscripciones,
  Suscripcion,
  EjeDeSuscripcion,
  FichaDeSuscripcion
> = {
  rutaDelIndice: '/suscripciones.json',
  publicas: (i) => i.suscripciones,
  ejes: EJES_DE_SUSCRIPCION,
  filtros: (i, eje) => i.filtros[eje],
  tituloDelEje: {
    'perfil-editorial': 'Editoriales',
    'alcance-envio': 'A dónde llega',
    periodicidad: 'Cada cuánto',
  },
  coincide: {
    'perfil-editorial': (s, slug) => s.envio.editoriales === slug,
    'alcance-envio': (s, slug) => s.alcance.includes(slug),
    periodicidad: (s, slug) => s.periodicidad === slug,
  },
  todos: 'Todas',
  fijos: [
    {
      titulo: '¿Manda libros?',
      todos: 'Todas',
      opciones: [
        { id: 'manda', texto: 'Manda libros', pasa: (s) => s.envio.manda === true },
        { id: 'sin-envio', texto: 'Sin envío', pasa: (s) => s.envio.manda === false },
      ],
      posicion: 'antes',
    },
  ],
  ficha: (s, etiqueta) =>
    fichaDeSuscripcion(s, {
      etiqueta: (campo, slug) => etiqueta(campo as EjeDeSuscripcion, slug),
    }),
  Fila: FichaDeSuscripcionFila,
  placeholder: 'Nombre, quién la ofrece o tema',
  contar: contadorDe('suscripción', 'suscripciones', 'Ninguna suscripción'),
};

export function BuscadorDeSuscripciones(props: { version: string; idListadoEstatico: string }) {
  return <BuscadorDeDirectorio {...props} config={CONFIG} />;
}
