#!/usr/bin/env node
/**
 * **Siembra las ocho ferias de libros del GCBA** — B-2230.
 *
 *   npm run ferias:sembrar                        # informar (no escribe), en el emulador
 *   npm run ferias:sembrar -- --aplicar           # escribe, en el emulador
 *   npm run ferias:sembrar:prod                   # informar (no escribe), en producción
 *   npm run ferias:sembrar:prod -- --aplicar      # escribe, en producción
 *
 * Lee `scripts/datos/ferias-gcba.json` y escribe en `/ferias` las que no estén
 * (por slug), **publicadas**, sin coordenadas y sin puestos. Si falta algún
 * barrio en `/opciones/barrio`, lo agrega con su etiqueta (§4.2: por slug, sin
 * duplicar).
 *
 * **Idempotente**: una feria cuyo slug ya está no se toca. `publicadaAlgunaVez`
 * no se escribe: la pone el trigger (`rebuildPorFerias`), que además marca el
 * rebuild del sitio.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { aSembrar, barriosQueFaltan, documentoDeFeria } from './ferias-a-sembrar.mjs';

const aplicar = process.argv.includes('--aplicar');
const produccion = process.argv.includes('--produccion');
const enEmulador = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

// Falla cerrado en las dos direcciones (§«Idempotencia en los scripts», B-630).
if (produccion && enEmulador) {
  console.error('`--produccion` con FIRESTORE_EMULATOR_HOST seteado. Elegí uno. Abortando.');
  process.exit(1);
}
if (!produccion && !enEmulador) {
  console.error(
    'Sin FIRESTORE_EMULATOR_HOST y sin `--produccion`: no está claro contra qué base es.\n' +
      'Usá `npm run ferias:sembrar` (emulador) o `npm run ferias:sembrar:prod`.',
  );
  process.exit(1);
}

const projectId = process.env.PUBLIC_FIREBASE_PROJECT_ID ?? 'agenda-literaria';
initializeApp(enEmulador ? { projectId } : { credential: applicationDefault(), projectId });
const db = getFirestore();

const entradas = JSON.parse(readFileSync(new URL('./datos/ferias-gcba.json', import.meta.url), 'utf8'));

console.log(enEmulador ? `Objetivo: EMULADOR (${process.env.FIRESTORE_EMULATOR_HOST})` : `Objetivo: PRODUCCIÓN (${projectId})`);
console.log(aplicar ? 'Modo: escribe\n' : 'Modo: informar (no escribe)\n');

const existentes = await db.collection('ferias').select('slug').get();
const { nuevas, yaEstan } = aSembrar(
  entradas,
  existentes.docs.map((d) => d.get('slug')),
);
const refBarrios = db.doc('opciones/barrio');
const valores = (await refBarrios.get()).data()?.valores ?? [];
const barrios = barriosQueFaltan(nuevas, valores);

console.log(`En el archivo: ${entradas.length}`);
console.log(`Ya en la base (no se tocan): ${yaEstan.length}`);
console.log(`A escribir: ${nuevas.length}`);
for (const e of nuevas) console.log(`  + ${e.nombre} (/guia/ferias/${e.slug}/)`);
if (barrios.length) console.log(`Barrios que se suman a la lista: ${barrios.map((b) => b.label).join(', ')}`);

if (!aplicar) {
  console.log('\nCorré de nuevo con --aplicar para escribirlo de verdad.');
  process.exit(0);
}

if (barrios.length) {
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(refBarrios);
    const actuales = snap.data()?.valores ?? [];
    const faltan = barriosQueFaltan(nuevas, actuales);
    const sumados = [
      ...actuales,
      ...faltan.map(({ slug, label }) => ({ slug, label, orden: 99, fijo: false, usos: 1, aprobada: true })),
    ];
    if (snap.exists) tx.update(refBarrios, { valores: sumados });
    else tx.set(refBarrios, { valores: sumados });
  });
}

const batch = db.batch();
for (const e of nuevas) {
  batch.set(db.collection('ferias').doc(), {
    ...documentoDeFeria(e),
    creadoEn: FieldValue.serverTimestamp(),
  });
}
await batch.commit();

console.log(`\nListo. Escritas ${nuevas.length}. El sitio las muestra después del próximo build.`);
process.exit(0);
