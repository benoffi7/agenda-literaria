/**
 * **El registro de las pantallas del panel** — B-2241.
 *
 * Hasta acá cada pregunta sobre una pantalla tenía su propia lista escrita a
 * mano en su propio archivo: quién la ve (`rolDelPanel.ts`), si tiene
 * formulario que avisar al salir (`salida-del-panel.ts`), si usa todo el ancho
 * (`anchoDelPanel.ts`), si tiene link por hash (`enlaceDelPanel.ts`), qué
 * capítulo de la ayuda abre (un ternario de quince ramas en `AdminApp.tsx`) y
 * qué botón tiene en el encabezado (quince botones copiados). Sumar
 * emprendimientos tocó todas. Ahora es **una fila por pantalla**, acá, y esos
 * archivos la leen.
 *
 * Las de los directorios de la Guía **no se escriben**: salen de `DIRECTORIOS`
 * (`lib/directorios.ts`) —la bandeja con el `id` del directorio, el formulario
 * con su `ficha`—, así que un directorio nuevo aparece en el panel con su menú,
 * su link, su ayuda y su permiso sin tocar este archivo.
 *
 * ── Es puro, y no por prolijidad ──────────────────────────────────────────
 * Lo importa `rolDelPanel.ts`, que viaja en el chunk de la pantalla de login
 * (B-09, D-51): nada de Firestore ni de React. Qué **componente** monta cada
 * pantalla sigue en `components/admin/pantallas/`, porque eso sí es React.
 */
import { DIRECTORIOS, type FichaDeDirectorio, type IdDirectorio } from '@/lib/directorios';
import type { ContextoAyuda } from '@/lib/ayuda';

/**
 * **Los seis grupos del menú del panel** — B-2243, propuesta de la revisión de
 * UX del 2026-12-03. Agrupan por qué vas a hacer, no por qué colección es.
 */
export const GRUPOS_DEL_MENU = [
  // `directo`: un botón que va a la primera pantalla del grupo, sin abrir lista.
  { id: 'revisar', titulo: 'Para revisar', directo: true },
  { id: 'agenda', titulo: 'Agenda', directo: false },
  // Espacios es una pantalla con pestañas, una por directorio (`PestaniasDeEspacios`).
  { id: 'espacios', titulo: 'Espacios', directo: true },
  { id: 'difusion', titulo: 'Difusión', directo: false },
  { id: 'estadisticas', titulo: 'Estadísticas', directo: true },
  { id: 'cuenta', titulo: 'Cuenta', directo: false },
] as const;
export type GrupoDelMenu = (typeof GRUPOS_DEL_MENU)[number]['id'];

export interface DefinicionDeVista {
  /**
   * El título del encabezado. Las pantallas que abren un documento (editar una
   * actividad, una ficha que ya existe) lo arman con su nombre en
   * `tituloDeLaVista`; esto es el de cuando no hay documento.
   */
  titulo: string;
  /** El capítulo de la ayuda por el que abre «Ayuda» en esta pantalla. */
  ayuda: ContextoAyuda;
  /** ¿Tiene un formulario cuya salida avisa si quedaron cambios sin guardar? (B-35) */
  formulario: boolean;
  /** ¿Usa todo el ancho también en vista celular? (B-620) */
  aTodoAncho: boolean;
  /** ¿Se puede abrir con un link `/admin#<tipo>`? Solo las que no necesitan un documento. */
  enlace: boolean;
  /** ¿La ve el publicador? El admin las ve todas (B-888). */
  publicador: boolean;
  /** ¿Un formulario abierto desde acá vuelve acá al guardar o cancelar? */
  volverA: boolean;
  /** Su entrada en el menú, si tiene. Las de un documento se abren desde adentro de otra. */
  menu: { grupo: GrupoDelMenu; etiqueta: string } | null;
  /**
   * El grupo del menú que se marca mientras está abierta, si no tiene entrada
   * propia: el formulario de una actividad marca «Agenda»; una propuesta,
   * «Para revisar».
   */
  dentroDe: GrupoDelMenu | null;
}

const NADA: DefinicionDeVista = {
  titulo: '',
  ayuda: 'formulario',
  formulario: false,
  aTodoAncho: false,
  enlace: false,
  publicador: false,
  volverA: false,
  menu: null,
  dentroDe: null,
};

const vista = (d: Partial<DefinicionDeVista> & Pick<DefinicionDeVista, 'titulo'>) => ({
  ...NADA,
  ...d,
});

/** Las pantallas que no son de un directorio, en el orden en que aparecen en el menú. */
const VISTAS_FIJAS = {
  // B-2243 — la bandeja de todo lo que espera una decisión, con un solo número.
  revisar: vista({
    titulo: 'Para revisar',
    ayuda: 'revisar',
    enlace: true,
    volverA: true,
    menu: { grupo: 'revisar', etiqueta: 'Para revisar' },
  }),
  lista: vista({
    titulo: 'Actividades',
    ayuda: 'lista',
    aTodoAncho: true,
    publicador: true,
    volverA: true,
    menu: { grupo: 'agenda', etiqueta: 'Actividades' },
  }),
  calendario: vista({
    titulo: 'Calendario',
    ayuda: 'calendario',
    aTodoAncho: true,
    enlace: true,
    publicador: true,
    volverA: true,
    menu: { grupo: 'agenda', etiqueta: 'Calendario' },
  }),
  efemerides: vista({
    titulo: 'Efemérides',
    ayuda: 'efemerides',
    enlace: true,
    volverA: true,
    menu: { grupo: 'agenda', etiqueta: 'Efemérides' },
  }),
  propuestas: vista({
    titulo: 'Propuestas',
    ayuda: 'propuestas',
    enlace: true,
    volverA: true,
    // B-2243 — se llega desde «Para revisar», que es la que lleva el número.
    dentroDe: 'revisar',
  }),
  faltantes: vista({
    titulo: 'Datos que faltan',
    ayuda: 'faltantes',
    enlace: true,
    volverA: true,
    dentroDe: 'revisar',
  }),
  boletin: vista({
    titulo: 'Correo semanal',
    ayuda: 'formulario',
    enlace: true,
    volverA: true,
    menu: { grupo: 'difusion', etiqueta: 'Correo semanal' },
  }),
  // B-2260 — elegir días y actividades, bajar las placas «Próximos eventos» y su copy.
  placas: vista({
    titulo: 'Placas de la agenda',
    ayuda: 'placas',
    aTodoAncho: true,
    enlace: true,
    menu: { grupo: 'difusion', etiqueta: 'Placas de la agenda' },
  }),
  publicidad: vista({
    titulo: 'Publicidad',
    ayuda: 'publicidad',
    enlace: true,
    volverA: true,
    menu: { grupo: 'difusion', etiqueta: 'Publicidad' },
  }),
  estadisticas: vista({
    titulo: 'Estado del catálogo',
    ayuda: 'lista',
    aTodoAncho: true,
    enlace: true,
    volverA: true,
    menu: { grupo: 'estadisticas', etiqueta: 'Estadísticas' },
  }),
  taxonomias: vista({
    titulo: 'Opciones de los desplegables',
    ayuda: 'lista',
    enlace: true,
    menu: { grupo: 'cuenta', etiqueta: 'Opciones de los desplegables' },
  }),
  reportes: vista({
    titulo: 'Bugs y sugerencias',
    ayuda: 'formulario',
    enlace: true,
    menu: { grupo: 'cuenta', etiqueta: 'Reportar algo' },
  }),
  nueva: vista({ titulo: 'Nueva actividad', formulario: true, publicador: true, dentroDe: 'agenda' }),
  editar: vista({ titulo: 'Editar actividad', formulario: true, publicador: true, dentroDe: 'agenda' }),
  duplicar: vista({
    titulo: 'Copia de una actividad',
    formulario: true,
    publicador: true,
    dentroDe: 'agenda',
  }),
  convertir: vista({ titulo: 'Propuesta', formulario: true, dentroDe: 'revisar' }),
  historial: vista({ titulo: 'Historial', dentroDe: 'agenda' }),
  efemeride: vista({
    titulo: 'Efeméride nueva',
    ayuda: 'efemerides',
    formulario: true,
    dentroDe: 'agenda',
  }),
  // B-2251 — el formulario de una campaña o un anunciante.
  anuncio: vista({
    titulo: 'Publicidad',
    ayuda: 'publicidad',
    formulario: true,
    dentroDe: 'difusion',
  }),
} as const satisfies Record<string, DefinicionDeVista>;

export type TipoDeVistaFija = keyof typeof VISTAS_FIJAS;

/** El tipo de toda pantalla del panel: las fijas, más la bandeja y el formulario de cada directorio. */
export type TipoDeVista = TipoDeVistaFija | IdDirectorio | FichaDeDirectorio;

/**
 * Las dos pantallas de cada directorio, derivadas del registro. La ayuda es la
 * del directorio y **tiene** que existir: `d.id` se tipa como `ContextoAyuda`,
 * así que un directorio sin capítulo de ayuda no compila.
 */
const vistasDeDirectorio = (): [TipoDeVista, DefinicionDeVista][] =>
  DIRECTORIOS.flatMap((d) => {
    const ayuda: ContextoAyuda = d.id;
    return [
      [
        d.id,
        vista({
          titulo: d.tituloCorto,
          ayuda,
          enlace: true,
          volverA: true,
          menu: { grupo: 'espacios', etiqueta: d.tituloCorto },
        }),
      ],
      [d.ficha, vista({ titulo: d.fichaNueva, ayuda, formulario: true, dentroDe: 'espacios' })],
    ];
  });

/**
 * **Todas las pantallas del panel.** El orden es el del menú: primero lo que
 * espera una decisión, después la agenda, Espacios, la difusión, los números y
 * la cuenta. Lo recorren el menú, los permisos y los links.
 */
export const REGISTRO_DE_VISTAS: Readonly<Record<TipoDeVista, DefinicionDeVista>> = (() => {
  const { revisar, propuestas, faltantes, lista, calendario, efemerides, ...resto } = VISTAS_FIJAS;
  return Object.fromEntries([
    ['revisar', revisar],
    ['propuestas', propuestas],
    ['faltantes', faltantes],
    ['lista', lista],
    ['calendario', calendario],
    ['efemerides', efemerides],
    ...vistasDeDirectorio(),
    ...Object.entries(resto),
  ]) as Record<TipoDeVista, DefinicionDeVista>;
})();

/** Los tipos, en el orden del registro. */
export const TIPOS_DE_VISTA = Object.keys(REGISTRO_DE_VISTAS) as TipoDeVista[];

/** ¿Este texto es una pantalla del panel? */
export const esTipoDeVista = (t: string): t is TipoDeVista =>
  Object.prototype.hasOwnProperty.call(REGISTRO_DE_VISTAS, t);

/** La fila de una pantalla, o `undefined` si no existe. */
export const definicionDeVista = (t: string): DefinicionDeVista | undefined =>
  esTipoDeVista(t) ? REGISTRO_DE_VISTAS[t] : undefined;

/** Los tipos que cumplen una condición, en el orden del registro. */
export const tiposDeVistaQue = (
  condicion: (d: DefinicionDeVista) => boolean,
): TipoDeVista[] => TIPOS_DE_VISTA.filter((t) => condicion(REGISTRO_DE_VISTAS[t]));

/** El capítulo de la ayuda de una pantalla. Reemplaza el ternario de `AdminApp` (B-2241). */
export const contextoDeAyuda = (tipo: string): ContextoAyuda =>
  definicionDeVista(tipo)?.ayuda ?? 'formulario';

/** El grupo del menú que se marca con esta pantalla abierta (B-2243). */
export const grupoDeLaVista = (tipo: string): GrupoDelMenu | null => {
  const d = definicionDeVista(tipo);
  return d?.menu?.grupo ?? d?.dentroDe ?? null;
};

/**
 * **A dónde lleva «← Volver» desde una pantalla sin formulario** — B-2244.
 *
 * Al listado de actividades, salvo que la pantalla viva adentro de otra
 * (`dentroDe`) **y se haya llegado desde esa**: «Datos que faltan» y
 * «Propuestas» se abren desde «Para revisar», y volver al listado ahí era
 * perder el lugar. Un link directo a `/admin#faltantes` no vino de ningún lado
 * y vuelve al listado, como antes.
 *
 * `vieneDe` es la pantalla sin formulario que estaba abierta antes de ésta —
 * los formularios del medio no cuentan: abrir una ficha desde «Datos que
 * faltan» y volver no cambia de dónde se llegó a la bandeja—.
 */
export const pantallaDeVolver = (
  tipo: string,
  vieneDe: string | null,
  /**
   * B-2254 — las pantallas a las que lleva «Para revisar»
   * (`DESTINOS_DE_PARA_REVISAR`). Entra por parámetro y no por import:
   * `paraRevisar.ts` ya importa los tipos de este archivo, y el ciclo lo frena
   * `tests/salud-del-codigo.test.ts` (B-311).
   */
  destinosDeParaRevisar: ReadonlySet<string>,
): TipoDeVista => {
  const padre = definicionDeVista(tipo)?.dentroDe;
  if (padre && vieneDe === padre && esTipoDeVista(vieneDe)) return vieneDe;
  // B-2254 — y toda pantalla a la que lleva «Para revisar», si se vino de ahí.
  if (vieneDe === 'revisar' && destinosDeParaRevisar.has(tipo)) return 'revisar';
  return 'lista';
};

/**
 * Las pantallas que van en las pestañas de Espacios: las bandejas de cada
 * directorio, en el orden del registro (B-2243).
 */
export const PESTANIAS_DE_ESPACIOS: readonly IdDirectorio[] = DIRECTORIOS.map((d) => d.id);
