#!/usr/bin/env node
/**
 * **El resumen para los cinco organizadores que más publican** — roadmap 3.9,
 * B-2246.
 *
 *   npm run organizadores:resumen                       # contra el emulador
 *   npm run organizadores:resumen:prod                  # contra producción (solo lee)
 *   npm run organizadores:resumen:prod -- --tope=8      # los ocho primeros
 *
 * La decisión del roadmap de septiembre fue «a los tres meses de datos, a mano y
 * con los cinco que más cargan, antes de automatizar nada». Esto es el «a mano»:
 * arma **borradores de mail en texto plano** para que el dueño los lea, los
 * corrija y los mande él. **No manda nada** y no escribe en la base.
 *
 * ── Qué cuenta ──────────────────────────────────────────────────────────────
 * La ventana son los **últimos tres meses** hasta hoy. De cada organizador:
 *
 * - **actividades**: publicadas, con al menos un encuentro no cancelado en la
 *   ventana;
 * - **encuentros**: los no cancelados de esas actividades que cayeron en la
 *   ventana;
 * - **por venir**: sus publicadas con algún encuentro no cancelado después de hoy.
 *
 * El organizador es el de `slugDeOrganizador` (`functions/organizador.js`): el
 * mismo que arma `/organiza/{slug}`, así que las variantes de tipeo se juntan y
 * los nombres distintos de una misma casa no (eso es B-2178). Las actividades sin
 * organizador no entran.
 *
 * ── Las vistas: solo lo que la analítica guardó ─────────────────────────────
 * La analítica no guarda vistas por página de cada actividad
 * (`docs/16-analitica-del-sitio.md`): `sistema/analitica-sitio` tiene las **diez
 * páginas más vistas de los últimos 28 días** (`ga4.paginas`) y nada más fino.
 * Así que el borrador menciona vistas **solo** de una actividad que esté en ese
 * top, con su número y su ventana; de las demás no dice nada. No se estima, no se
 * reparte y no se inventa: un número que el organizador reenvía tiene que ser
 * verdad. Son agregados de GA4, sin ningún dato de una persona.
 *
 * ── Dónde queda, y por qué ahí ──────────────────────────────────────────────
 * En `.estado/resumen-para-organizadores.txt`, que git ignora. Los borradores
 * llevan nombres de organizadores —muchos son personas— y el repo es público.
 * La consola dice solo cuántos y dónde, por si alguna vez se corre donde el log
 * se comparte. Del organizador se usa lo que ya es público en su ficha (nombre,
 * Instagram, web); nunca `difusion`, uids ni el link de una reunión.
 *
 * ── Solo lectura, y con guarda de entorno ───────────────────────────────────
 * Hace únicamente `get()`. Aun así, apuntar a producción pide `--produccion`
 * explícito: sin el host del emulador y sin el flag, aborta (§«Idempotencia en
 * los scripts» de `05-patrones.md`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { slugDeOrganizador, nombreDeOrganizador } from '../functions/organizador.js';
import { handleInstagram } from './handle-instagram.mjs';

export const SITIO = 'https://agendaleh.ar';
export const TOPE_POR_DEFECTO = 5;
export const MESES_DE_VENTANA = 3;
/** Cuántos títulos se listan en un borrador antes de resumir «y N más». */
export const TITULOS_A_LISTAR = 8;
const ZONA = 'America/Argentina/Buenos_Aires';

/** Igual que `estaAprobada` de `functions/alta-de-opcion.js` (§4.3). */
const estaAprobada = (v) => Boolean(v?.fijo) || (v?.aprobada ?? true);

/** `Timestamp` del Admin SDK, `Date` o nada → `Date | null`. */
const aFecha = (x) => {
  if (!x) return null;
  if (x instanceof Date) return Number.isNaN(x.getTime()) ? null : x;
  if (typeof x.toDate === 'function') return x.toDate();
  return null;
};

/** El mismo día, `meses` meses antes. */
export const desdeDeLaVentana = (ahora, meses = MESES_DE_VENTANA) => {
  const d = new Date(ahora.getTime());
  d.setMonth(d.getMonth() - meses);
  return d;
};

const fechaLarga = (d) =>
  new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', timeZone: ZONA }).format(d);

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Una línea: un título con saltos escribiría renglones falsos en el mail. */
const enUnaLinea = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/**
 * Las vistas que la analítica guardó, por slug de actividad: solo las páginas de
 * detalle que entraron al top de `ga4.paginas`. Si la mitad de GA4 falló o no
 * hay documento, el mapa queda vacío y el borrador no habla de vistas.
 *
 * @param {any} analitica  el documento `sistema/analitica-sitio`, o `null`
 * @returns {{ porSlug: Map<string, number>, ventana: { desde: string, hasta: string } | null }}
 */
export const vistasGuardadas = (analitica) => {
  const ga4 = analitica?.ga4;
  const porSlug = new Map();
  if (ga4?.estado !== 'ok' || !Array.isArray(ga4.paginas)) return { porSlug, ventana: null };
  for (const fila of ga4.paginas) {
    const ruta = typeof fila?.clave === 'string' ? fila.clave : '';
    const m = /^\/actividad\/([a-z0-9-]+)\/?$/.exec(ruta);
    const valor = Number(fila?.valor);
    if (!m || !Number.isFinite(valor) || valor <= 0) continue;
    porSlug.set(m[1], (porSlug.get(m[1]) ?? 0) + valor);
  }
  const v = ga4.ventana;
  const ventana =
    typeof v?.desde === 'string' && typeof v?.hasta === 'string'
      ? { desde: v.desde, hasta: v.hasta }
      : null;
  return { porSlug, ventana };
};

/**
 * El ranking y los borradores. Puro: recibe lo leído y devuelve el texto.
 *
 * @param {{
 *   actividades: any[],
 *   opcionesOrganizador?: any[],
 *   analitica?: any,
 *   ahora: Date,
 *   tope?: number,
 * }} entrada
 */
export const resumenesParaOrganizadores = ({
  actividades,
  opcionesOrganizador = [],
  analitica = null,
  ahora,
  tope = TOPE_POR_DEFECTO,
}) => {
  const desde = desdeDeLaVentana(ahora);
  const opciones = new Map(opcionesOrganizador.map((o) => [o.slug, o]));
  const etiquetaDe = (slug) => opciones.get(slug)?.label ?? null;
  const { porSlug: vistas, ventana: ventanaDeVistas } = vistasGuardadas(analitica);

  /** slug → acumulado del organizador. */
  const porOrganizador = new Map();
  let sinOrganizador = 0;

  for (const a of actividades) {
    if (a?.estado !== 'publicado') continue;
    const slug = slugDeOrganizador(a.organizador);
    const sesiones = (Array.isArray(a.sesiones) ? a.sesiones : []).filter((s) => !s?.cancelada);
    const inicios = sesiones.map((s) => aFecha(s?.inicio)).filter(Boolean);
    const enVentana = inicios.filter((d) => d >= desde && d <= ahora).length;
    const porVenir = inicios.some((d) => d > ahora);
    if (enVentana === 0 && !porVenir) continue;
    if (!slug) {
      if (enVentana > 0) sinOrganizador += 1;
      continue;
    }

    const o = porOrganizador.get(slug) ?? {
      slug,
      nombre: nombreDeOrganizador(a.organizador, etiquetaDe),
      instagrams: new Set(),
      webs: new Set(),
      actividades: [],
      encuentros: 0,
      porVenir: 0,
    };
    // Todos los contactos distintos y no el primero: dos homónimos comparten slug,
    // y el encabezado tiene que decirlo antes de que el dueño mande el mail.
    const ig = handleInstagram(a.organizador?.instagram ?? '');
    if (ig) o.instagrams.add(ig);
    const web = enUnaLinea(a.organizador?.web);
    if (web) o.webs.add(web);
    if (enVentana > 0) {
      o.actividades.push({
        titulo: enUnaLinea(a.titulo) || 'Sin título',
        slug: a.slug,
        encuentros: enVentana,
        vistas: typeof a.slug === 'string' ? (vistas.get(a.slug) ?? null) : null,
      });
      o.encuentros += enVentana;
    }
    if (porVenir) o.porVenir += 1;
    porOrganizador.set(slug, o);
  }

  const ranking = [...porOrganizador.values()]
    .filter((o) => o.actividades.length > 0)
    .sort(
      (x, y) =>
        y.actividades.length - x.actividades.length ||
        y.encuentros - x.encuentros ||
        x.nombre.localeCompare(y.nombre, 'es'),
    )
    .slice(0, tope);

  const conPagina = (slug) => {
    const op = opciones.get(slug);
    return Boolean(op) && estaAprobada(op) && !op.sinPagina;
  };

  const borradores = ranking.map((o) => ({
    ...o,
    pagina: conPagina(o.slug) ? `${SITIO}/organiza/${o.slug}/` : null,
    texto: borrador(o, { desde, ahora, ventanaDeVistas, pagina: conPagina(o.slug) }),
  }));

  return { desde, hasta: ahora, sinOrganizador, hayVistas: vistas.size > 0, borradores };
};

const fechaIso = (iso) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : fechaLarga(d);
};

/** El texto del mail, en voseo y en texto plano. */
const borrador = (o, { desde, ahora, ventanaDeVistas, pagina }) => {
  const n = o.actividades.length;
  const lineas = [
    `Asunto: Tus actividades en Agenda LEH, del ${fechaLarga(desde)} al ${fechaLarga(ahora)}`,
    '',
    `Hola, ${o.nombre}:`,
    '',
    `Te escribo desde Agenda LEH (${SITIO.replace('https://', '')}), la agenda de actividades ` +
      'literarias, para contarte lo tuyo que pasó por la agenda en los últimos tres meses.',
    '',
    `Del ${fechaLarga(desde)} al ${fechaLarga(ahora)} publicamos ` +
      `${plural(n, 'actividad tuya', 'actividades tuyas')}, con ` +
      `${plural(o.encuentros, 'encuentro', 'encuentros')} en esas fechas:`,
    '',
  ];
  for (const a of o.actividades.slice(0, TITULOS_A_LISTAR)) {
    const link = typeof a.slug === 'string' && a.slug ? ` — ${SITIO}/actividad/${a.slug}/` : '';
    lineas.push(`  · ${a.titulo} (${plural(a.encuentros, 'encuentro', 'encuentros')})${link}`);
  }
  if (n > TITULOS_A_LISTAR) lineas.push(`  · y ${n - TITULOS_A_LISTAR} más`);

  const vistas = o.actividades.filter((a) => a.vistas !== null);
  if (vistas.length > 0 && ventanaDeVistas) {
    lineas.push('');
    const rango = `del ${fechaIso(ventanaDeVistas.desde)} al ${fechaIso(ventanaDeVistas.hasta)}`;
    for (const a of vistas) {
      lineas.push(
        `«${a.titulo}» estuvo entre las diez páginas más vistas de todo el sitio ${rango}, ` +
          `con ${plural(a.vistas, 'vista', 'vistas')}.`,
      );
    }
  }

  if (o.porVenir > 0) {
    lineas.push('', `Y ya tenés ${plural(o.porVenir, 'actividad', 'actividades')} por venir en la agenda.`);
  }
  if (pagina) {
    lineas.push('', `Todo lo tuyo está junto en ${SITIO}/organiza/${o.slug}/`);
  }
  lineas.push(
    '',
    'Si querés, lo próximo lo podés cargar vos directamente: en ' +
      `${SITIO}/proponer/ completás la actividad (con el flyer) y nosotros la revisamos ` +
      'y la publicamos. Así sale con tus datos tal cual y apenas la anunciás.',
    '',
    'Gracias por todo lo que hacés por la lectura.',
    '',
    '[tu firma]',
  );
  return lineas.join('\n');
};

/** El archivo entero: una nota para el dueño y un bloque por organizador. */
export const textoDelArchivo = (resumen) => {
  const partes = [
    'RESUMEN PARA ORGANIZADORES — borradores para mandar a mano',
    `Ventana: del ${fechaLarga(resumen.desde)} al ${fechaLarga(resumen.hasta)}.`,
    resumen.hayVistas
      ? 'Vistas: solo de las actividades que entraron al top 10 de páginas de los últimos 28 días (lo único que guarda la analítica).'
      : 'Vistas: la analítica guardada no tiene ninguna de estas páginas en su top 10, así que los borradores no hablan de vistas.',
    resumen.sinOrganizador > 0
      ? `Quedaron afuera ${plural(resumen.sinOrganizador, 'actividad publicada sin organizador', 'actividades publicadas sin organizador')}.`
      : '',
    'Revisá cada borrador antes de mandarlo: que bajo cada nombre haya un solo organizador (dos homónimos se juntan; una casa con dos nombres queda partida, B-2178) y que el texto suene a vos.',
    '',
  ].filter((l, i, arr) => l !== '' || i === arr.length - 1);
  if (resumen.borradores.length === 0) {
    partes.push('No hay organizadores con actividades publicadas en la ventana.');
  }
  for (const [i, b] of resumen.borradores.entries()) {
    const contacto = [
      ...[...b.instagrams].map((h) => `Instagram @${h}`),
      ...[...b.webs].map((w) => `web ${w}`),
    ];
    const distintos = b.instagrams.size > 1 || b.webs.size > 1;
    partes.push(
      '='.repeat(72),
      `${i + 1}. ${b.nombre} — ${plural(b.actividades.length, 'actividad', 'actividades')}, ` +
        `${plural(b.encuentros, 'encuentro', 'encuentros')}`,
      `   Contacto en su ficha: ${contacto.length ? contacto.join(' · ') : 'no tiene cargado; buscalo a mano'}`,
      ...(distintos
        ? [`   OJO: ${contacto.length} contactos distintos bajo este nombre; puede ser más de un organizador.`]
        : []),
      '='.repeat(72),
      '',
      b.texto,
      '',
    );
  }
  return partes.join('\n');
};

const valorDe = (flag) => {
  const a = process.argv.find((x) => x.startsWith(`${flag}=`));
  return a ? a.slice(flag.length + 1) : null;
};

const main = async () => {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');

  const enEmulador = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
  if (!enEmulador && !process.argv.includes('--produccion')) {
    console.error(
      'Sin FIRESTORE_EMULATOR_HOST esto apunta a PRODUCCIÓN, y eso se pide explícito:\n' +
        '  npm run organizadores:resumen:prod\n' +
        'Para el emulador: npm run organizadores:resumen',
    );
    process.exit(1);
  }
  const tope = Number(valorDe('--tope') ?? TOPE_POR_DEFECTO);
  if (!Number.isInteger(tope) || tope < 1) {
    console.error('--tope tiene que ser un entero positivo.');
    process.exit(1);
  }

  const projectId = process.env.PUBLIC_FIREBASE_PROJECT_ID ?? 'agenda-literaria';
  initializeApp(enEmulador ? { projectId } : { credential: applicationDefault(), projectId });
  console.log(
    enEmulador
      ? `Objetivo: EMULADOR (${process.env.FIRESTORE_EMULATOR_HOST}, ${projectId})`
      : `Objetivo: PRODUCCIÓN (${projectId})`,
  );
  console.log('Modo:     solo lectura, no manda nada\n');

  const db = getFirestore();
  // Solo los campos que el resumen usa: ni `difusion`, ni el link de la reunión,
  // ni uids llegan a la memoria de este proceso.
  const [snap, opciones, analitica] = await Promise.all([
    db
      .collection('actividades')
      .where('estado', '==', 'publicado')
      .select('estado', 'titulo', 'slug', 'organizador', 'sesiones')
      .get(),
    db.doc('opciones/organizador').get(),
    db.doc('sistema/analitica-sitio').get(),
  ]);

  const resumen = resumenesParaOrganizadores({
    actividades: snap.docs.map((d) => d.data()),
    opcionesOrganizador: opciones.data()?.valores ?? [],
    analitica: analitica.exists ? analitica.data() : null,
    ahora: new Date(),
    tope,
  });

  const salida = fileURLToPath(new URL('../.estado/resumen-para-organizadores.txt', import.meta.url));
  mkdirSync(fileURLToPath(new URL('../.estado/', import.meta.url)), { recursive: true });
  writeFileSync(salida, textoDelArchivo(resumen));

  console.log(`Publicadas leídas: ${snap.size}`);
  console.log(`Borradores: ${resumen.borradores.length} (tope ${tope})`);
  console.log(`Vistas guardadas que se pudieron usar: ${resumen.hayVistas ? 'sí, del top 10' : 'ninguna'}`);
  console.log(`\nLos borradores están en ${salida}`);
  console.log('Ese archivo no se versiona: lleva nombres de organizadores.');
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main();
}
