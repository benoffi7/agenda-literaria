/**
 * **Las placas de la agenda: varias actividades por imagen, y su copy** — B-2260, D-1301.
 *
 * Pedido del dueño el 2026-12-11: elegir uno o varios días, elegir de esos días
 * las actividades que valen la pena, y bajar las placas con la plantilla de
 * «Próximos eventos» (cuatro filas por placa: el día y el título) más el texto
 * para pegar en el posteo. Hasta ahora se hacía a mano, y un sábado con cuarenta
 * actividades no se hace a mano.
 *
 * Es la tercera hermana de la imagen de la semana (`imagenDeLaSemana.ts`) y de
 * las placas de una actividad (`placas.ts`), y como la del correo sale **del
 * `events.json` publicado** (D-801): lo que se anuncia es lo que el sitio
 * muestra, y nada de lo que no es público puede entrar, porque no está en el
 * índice — ni la dirección, ni el contacto, ni el link de la reunión.
 *
 * Este módulo es la parte pura: qué fichas hay en los días elegidos, qué filas
 * lleva cada placa y qué dice el copy. El dibujo vive en
 * `components/admin/placa/dibujarPlacaDeLaAgenda.ts`.
 */
import { HORARIO_A_CONFIRMAR_CORTO } from '@calendario';
import { claveDeDia, diaDesplazado, encuentroPorVenir, fechaLargaDeDia, hora } from '@/lib/fechasPublicas';
import { etiquetaDe, type MapaDeEtiquetas } from '@/lib/listadoPublico';
import { DOMINIO, rutaDeDetalle } from '@/lib/rutasPublicas';
import { instanteDeIso } from '@/lib/sesiones';
import { arancelDeTarjeta, lugarDeTarjeta } from '@/lib/tarjetaPublica';
import type { EntradaDeIndice, Indice } from '@/lib/eventsJson';

/** Cuántas actividades entran en una placa: las cuatro filas de la plantilla. */
export const FILAS_POR_PLACA = 4;

/** Cuántos días, desde hoy, se ofrecen para elegir. */
export const DIAS_PARA_ELEGIR = 14;

/** El tope del copy que pidió el dueño; Instagram corta en 2200, esto deja aire. */
export const LIMITE_DEL_COPY = 2000;

export const TITULO_POR_DEFECTO = 'Próximos eventos';

export interface ColoresDePlaca {
  ribetes: string;
  fondoArriba: string;
  fondoAbajo: string;
}

/**
 * **Combinaciones listas** — B-2262, pedido del dueño el 2026-12-11. La primera
 * es la plantilla tal como la pasó. En todas, el color de arriba es oscuro —el
 * título va en blanco encima, `tests/placas-de-la-agenda.test.ts` exige el
 * contraste— y los ribetes contrastan con los dos extremos del degradé.
 */
export const PRESETS_DE_COLOR: readonly ({ id: string; nombre: string } & ColoresDePlaca)[] = [
  { id: 'atardecer', nombre: 'Atardecer', fondoArriba: '#7a2c9e', fondoAbajo: '#f7d23a', ribetes: '#ff7a1f' },
  { id: 'mar', nombre: 'Mar', fondoArriba: '#12355b', fondoAbajo: '#2ec4b6', ribetes: '#ffbf3f' },
  { id: 'bosque', nombre: 'Bosque', fondoArriba: '#1f4d3a', fondoAbajo: '#a7c957', ribetes: '#f28f3b' },
  { id: 'frambuesa', nombre: 'Frambuesa', fondoArriba: '#8e1b4f', fondoAbajo: '#ffb3c6', ribetes: '#ffd23f' },
  { id: 'noche', nombre: 'Noche', fondoArriba: '#1b1b3a', fondoAbajo: '#6c63ff', ribetes: '#ff6fb5' },
  { id: 'terracota', nombre: 'Terracota', fondoArriba: '#6b2414', fondoAbajo: '#e9b872', ribetes: '#3f9c86' },
  { id: 'lavanda', nombre: 'Lavanda', fondoArriba: '#4b3f8c', fondoAbajo: '#e6c8f0', ribetes: '#ff8a5b' },
  { id: 'limon', nombre: 'Limón', fondoArriba: '#0f5257', fondoAbajo: '#f6e27f', ribetes: '#ff6b6b' },
];

/** Los colores de la plantilla tal como la pasó el dueño: el primer preset. */
export const COLORES_POR_DEFECTO: ColoresDePlaca = {
  ribetes: '#ff7a1f',
  fondoArriba: '#7a2c9e',
  fondoAbajo: '#f7d23a',
};

/** El preset que coincide con estos colores, o `null` si están retocados a mano. */
export const presetDe = (c: ColoresDePlaca): string | null =>
  PRESETS_DE_COLOR.find(
    (p) =>
      p.ribetes === c.ribetes.toLowerCase() &&
      p.fondoArriba === c.fondoArriba.toLowerCase() &&
      p.fondoAbajo === c.fondoAbajo.toLowerCase(),
  )?.id ?? null;

/** Un encuentro de los días elegidos, ya resuelto en strings para la ficha y el copy. */
export interface FichaDeLaAgenda {
  /** `slug#sesionId` — identifica la fila: dos opciones para sumarse pueden empezar a la misma hora (D-530). */
  clave: string;
  slug: string;
  /** `2026-12-12`. */
  dia: string;
  /** Para ordenar. */
  instante: number;
  titulo: string;
  tipo: string;
  tipoEtiqueta: string;
  /** `18 a 20`, `18:30 a 19:30`, `Desde las 19` o `Horario a confirmar`. */
  horario: string;
  /** `Casa Brandon · Boedo`, `Online por Zoom`. */
  lugar: string;
  virtual: boolean;
  /** `Gratis`, `Arancelado · $15.000`, o `''`. */
  arancel: string;
  /** El nombre como lo publica el sitio, o `''` si no hay uno que se pueda leer. */
  organizador: string;
  /** La ruta de su página, para abrirla en una pestaña nueva. */
  ruta: string;
  destacada: boolean;
  /** `true` si la provincia de alguna de sus sedes es CABA: suma `#buenosaires`. */
  enCaba: boolean;
}

/** `18:00` → `18`; `18:30` queda. */
const horaCorta = (d: Date): string => hora(d).replace(/^0(?=\d)/, '').replace(/:00$/, '');

/** El fin del encuentro: el índice de encuentros no lo trae, la sesión de la actividad sí. */
const finDe = (entrada: EntradaDeIndice, inicio: string): Date | null =>
  instanteDeIso(entrada.sesiones.find((s) => s.inicio === inicio)?.fin);

export const horarioDe = (inicio: Date, fin: Date | null, aConfirmar: boolean): string => {
  if (aConfirmar) return HORARIO_A_CONFIRMAR_CORTO;
  if (!fin || fin.getTime() <= inicio.getTime()) return horaCorta(inicio);
  if (claveDeDia(fin) !== claveDeDia(inicio)) return `Desde las ${horaCorta(inicio)}`;
  return `${horaCorta(inicio)} a ${horaCorta(fin)}`;
};

/** Un nombre de organizador que se pueda imprimir: «--» o «__» no son un nombre. */
const organizadorLegible = (nombre: string): string => (/[\p{L}\p{N}]/u.test(nombre) ? nombre.trim() : '');

/** Los días que se ofrecen para elegir, desde hoy, con cuántos encuentros tiene cada uno. */
export const diasParaElegir = (
  indice: Indice,
  ahora: Date,
): { clave: string; rotulo: string; cantidad: number }[] => {
  const hoy = claveDeDia(ahora);
  const claves = Array.from({ length: DIAS_PARA_ELEGIR }, (_, i) => diaDesplazado(hoy, i));
  const cuenta = new Map<string, number>();
  for (const e of indice.encuentros) {
    const d = instanteDeIso(e.inicio);
    if (!d || !encuentroPorVenir(d, e.horarioAConfirmar === true, ahora)) continue;
    const clave = claveDeDia(d);
    cuenta.set(clave, (cuenta.get(clave) ?? 0) + 1);
  }
  return claves.map((clave) => ({ clave, rotulo: fechaLargaDeDia(clave), cantidad: cuenta.get(clave) ?? 0 }));
};

/**
 * Las fichas de los días elegidos, en orden de día y de hora. Las destacadas no
 * suben: el orden es el del día, y elegir es de quien arma el posteo.
 */
export const fichasDeLosDias = (
  indice: Indice,
  dias: readonly string[],
  ahora: Date,
  etiquetas: MapaDeEtiquetas,
): FichaDeLaAgenda[] => {
  const elegidos = new Set(dias);
  const porSlug = new Map(indice.actividades.map((a) => [a.slug, a]));
  const fichas: FichaDeLaAgenda[] = [];
  for (const e of indice.encuentros) {
    const inicio = instanteDeIso(e.inicio);
    const aConfirmar = e.horarioAConfirmar === true;
    if (!inicio || !encuentroPorVenir(inicio, aConfirmar, ahora)) continue;
    const dia = claveDeDia(inicio);
    if (!elegidos.has(dia)) continue;
    // Mismo criterio que el correo: un encuentro sin su actividad no tiene título ni página.
    const entrada = porSlug.get(e.slug);
    if (!entrada) continue;
    fichas.push({
      clave: `${e.slug}#${e.sesionId}`,
      slug: e.slug,
      dia,
      instante: inicio.getTime(),
      titulo: entrada.titulo,
      tipo: entrada.tipo,
      tipoEtiqueta: etiquetaDe(etiquetas, 'tipo', entrada.tipo),
      horario: horarioDe(inicio, finDe(entrada, e.inicio), aConfirmar),
      lugar: lugarDeTarjeta(entrada, etiquetas),
      virtual: entrada.modalidad === 'virtual',
      arancel: arancelDeTarjeta(entrada, etiquetas).texto,
      organizador: organizadorLegible(entrada.organizador),
      ruta: rutaDeDetalle(entrada.slug),
      destacada: entrada.destacado === true,
      enCaba: entrada.zonas?.provincia?.includes('caba') ?? false,
    });
  }
  return fichas.sort((a, b) => a.instante - b.instante || a.titulo.localeCompare(b.titulo, 'es'));
};

// ─────────────────────────────────────────────────────────────────
// Las placas
// ─────────────────────────────────────────────────────────────────

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export interface FilaDePlaca {
  /** `12`. */
  dia: string;
  /** `Dic`. */
  mes: string;
  titulo: string;
}

/** `2026-12-12` → `{ dia: '12', mes: 'Dic' }`, sin pasar por un `Date`: la clave ya es del día en Buenos Aires. */
export const diaYMesDeClave = (clave: string): { dia: string; mes: string } => ({
  dia: String(Number(clave.slice(8, 10))),
  mes: MESES[Number(clave.slice(5, 7)) - 1] ?? '',
});

/** Las fichas elegidas, de a `FILAS_POR_PLACA` por placa, en el orden en que llegan. */
export const placasDe = (fichas: readonly FichaDeLaAgenda[]): FilaDePlaca[][] => {
  const placas: FilaDePlaca[][] = [];
  fichas.forEach((f, i) => {
    if (i % FILAS_POR_PLACA === 0) placas.push([]);
    placas[placas.length - 1]!.push({ ...diaYMesDeClave(f.dia), titulo: f.titulo });
  });
  return placas;
};

// ─────────────────────────────────────────────────────────────────
// El copy
// ─────────────────────────────────────────────────────────────────

const EMOJI_POR_TIPO: Record<string, string> = {
  taller: '✍️',
  'club-lectura': '📚',
  presentacion: '🎤',
  charla: '🗣️',
  encuentro: '☕',
  festival: '🎉',
  feria: '📖',
  aniversario: '🎂',
  exposicion: '🖼️',
  seminario: '🎓',
  clase: '🎓',
};

const PLURAL_POR_TIPO: Record<string, string> = {
  taller: 'talleres',
  'club-lectura': 'clubes de lectura',
  presentacion: 'presentaciones',
  charla: 'charlas',
  encuentro: 'encuentros',
  festival: 'festivales',
  feria: 'ferias',
  seminario: 'seminarios',
  clase: 'clases',
  exposicion: 'muestras',
};

const HASHTAG_POR_TIPO: Record<string, string> = {
  taller: '#talleresdeescritura',
  'club-lectura': '#clubdelectura',
  presentacion: '#presentaciondelibros',
  feria: '#feriadelibros',
  festival: '#festivalliterario',
};

/** El reloj que marca esa hora (🕕 a las seis, 🕡 a las seis y media); sin hora, ninguno. */
const reloj = (horario: string): string => {
  const m = /^(?:Desde las )?(\d{1,2})(?::(\d{2}))?/.exec(horario);
  if (!m) return '';
  const h = Number(m[1]) % 12 || 12;
  const media = Number(m[2] ?? 0) >= 30;
  return String.fromCodePoint((media ? 0x1f55c : 0x1f550) + h - 1);
};

/** `sábado 12 de diciembre` → `sábado 12`. */
const diaCorto = (clave: string): string => fechaLargaDeDia(clave).split(' ').slice(0, 2).join(' ');

const enumerar = (partes: string[]): string =>
  partes.length <= 1 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;

/** `del sábado 12`, `del sábado 12 y el domingo 13`, `del sábado 12 al martes 15`. */
export const cuandoDelCopy = (dias: readonly string[]): string => {
  const unicos = [...new Set(dias)].sort();
  if (unicos.length === 0) return '';
  if (unicos.length === 1) return `del ${diaCorto(unicos[0]!)}`;
  const seguidos = unicos.every((d, i) => i === 0 || diaDesplazado(unicos[i - 1]!, 1) === d);
  if (seguidos && unicos.length > 2) return `del ${diaCorto(unicos[0]!)} al ${diaCorto(unicos[unicos.length - 1]!)}`;
  return `del ${enumerar(unicos.map(diaCorto)).replace(/ y (?=\S+ \d+$)/, ' y el ')}`;
};

export const hashtagsDe = (fichas: readonly FichaDeLaAgenda[]): string[] => {
  const tipos = [...new Set(fichas.map((f) => HASHTAG_POR_TIPO[f.tipo]).filter((h): h is string => !!h))];
  return [
    '#agendaliteraria',
    ...tipos,
    '#literaturaargentina',
    ...(fichas.some((f) => f.enCaba) ? ['#buenosaires'] : []),
    '#planesculturales',
  ];
};

const introDe = (fichas: readonly FichaDeLaAgenda[]): string => {
  const plurales = [...new Set(fichas.map((f) => PLURAL_POR_TIPO[f.tipo]).filter((p): p is string => !!p))];
  if (plurales.length === 0) return 'Elegí el tuyo 👇';
  const otros = fichas.some((f) => !PLURAL_POR_TIPO[f.tipo]);
  const lista = otros ? `${plurales.join(', ')} y mucho más` : enumerar(plurales);
  return `Hay ${lista}. Elegí el tuyo 👇`;
};

const bloqueDe = (f: FichaDeLaAgenda, conOrganizador: boolean): string => {
  const datos = [
    [reloj(f.horario), f.horario].filter(Boolean).join(' '),
    // En una caption cada carácter cuenta, y así lo escribe todo el mundo.
    f.lugar ? `${f.virtual ? '💻' : '📍'} ${f.lugar.replace('Ciudad Autónoma de Buenos Aires', 'CABA')}` : '',
    f.arancel,
  ].filter(Boolean);
  return [
    `${EMOJI_POR_TIPO[f.tipo] ?? '✨'} ${f.titulo}`,
    datos.join(' · '),
    ...(conOrganizador && f.organizador ? [`Organiza ${f.organizador}`] : []),
  ].join('\n');
};

export interface CopyDeLaAgenda {
  texto: string;
  /** Las elegidas que no entraron en el tope y quedaron como «…y N más». */
  faltan: number;
}

/**
 * El texto del posteo, con el formato del que pasó el dueño: un renglón por día,
 * cada actividad con su horario, su lugar y su arancel, y los hashtags al final.
 *
 * **Si no entra en `LIMITE_DEL_COPY`**, primero se sacan los «Organiza …», y si
 * todavía no entra se cortan actividades del final y lo dice («…y N más»):
 * cortar sin decirlo publicaría un día que parece completo y no lo es (el mismo
 * criterio que `posteoDeLaSemana`).
 */
export const copyDeLaAgenda = (fichas: readonly FichaDeLaAgenda[]): CopyDeLaAgenda => {
  if (fichas.length === 0) return { texto: '', faltan: 0 };
  const dias = [...new Set(fichas.map((f) => f.dia))].sort();
  const variosDias = dias.length > 1;

  const armar = (cuantas: number, conOrganizador: boolean): string => {
    const usadas = fichas.slice(0, cuantas);
    const faltan = fichas.length - cuantas;
    const cuerpo = dias.flatMap((dia) => {
      const delDia = usadas.filter((f) => f.dia === dia);
      if (delDia.length === 0) return [];
      const { dia: n } = diaYMesDeClave(dia);
      const rotulo = `🗓️ ${diaCorto(dia).split(' ')[0]!.toUpperCase()} ${n}/${Number(dia.slice(5, 7))}`;
      return [...(variosDias ? [rotulo, ''] : []), ...delDia.flatMap((f) => [bloqueDe(f, conOrganizador), ''])];
    });
    return [
      `📚 Agenda literaria ${cuandoDelCopy(dias)} 📚`,
      introDe(fichas),
      '',
      ...cuerpo,
      ...(faltan > 0 ? [`…y ${faltan} más en ${DOMINIO}`, ''] : []),
      `👉 Toda la info, las inscripciones y muchas más actividades en ${DOMINIO} (link en la bio)`,
      '',
      'Guardá este posteo y compartilo con quien quieras llevar 💌',
      '',
      hashtagsDe(fichas).join(' '),
    ].join('\n');
  };

  for (const conOrganizador of [true, false]) {
    const texto = armar(fichas.length, conOrganizador);
    if (texto.length <= LIMITE_DEL_COPY) return { texto, faltan: 0 };
  }
  let cuantas = fichas.length - 1;
  while (cuantas > 1 && armar(cuantas, false).length > LIMITE_DEL_COPY) cuantas -= 1;
  return { texto: armar(cuantas, false), faltan: fichas.length - cuantas };
};
