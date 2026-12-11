/**
 * **El dibujo de una placa de la agenda** — B-2260, D-1301.
 *
 * La plantilla «Próximos eventos» que pasó el dueño: fondo degradé con una
 * grilla tenue, formas de color en los bordes (los «ribetes»), el título en
 * blanco, una tarjeta blanca con una tabla de hasta cuatro filas —el día a la
 * izquierda, el título a la derecha— y el logo en un círculo abajo a la
 * derecha. Los colores del fondo y de los ribetes, y el título, los elige quien
 * la arma; el resto es fijo.
 *
 * Las tipografías son las del sitio (`lienzo.ts`): el título y los números van
 * en Public Sans 700 con un trazo del mismo color, que es lo que da el peso de
 * la plantilla sin bajar otra familia.
 */
import { partirEnLineas } from '@/lib/imagenDeLaSemana';
import type { FilaDePlaca } from '@/lib/placasDeLaAgenda';
import { DOMINIO } from '@/lib/rutasPublicas';
import { cargarFuentes, cargarImagen } from '@/components/admin/placa/lienzo';

export const ANCHO = 1080;
export const ALTO = 1350;

/** El azul de la tabla y del pie, fijo como en la plantilla. */
const TINTA = '#2e3f94';

export interface OpcionesDePlaca {
  titulo: string;
  ribetes: string;
  fondoArriba: string;
  fondoAbajo: string;
}

const LOGO = '/marca-512.png';

/** Escribe con un trazo del mismo color encima: más peso que el 700 de la fuente. */
const escribirGrueso = (ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, trazo: number) => {
  ctx.lineWidth = trazo;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ctx.fillStyle as string;
  ctx.strokeText(texto, x, y);
  ctx.fillText(texto, x, y);
};

const fondo = (ctx: CanvasRenderingContext2D, o: OpcionesDePlaca) => {
  const degradado = ctx.createLinearGradient(0, 0, 0, ALTO);
  degradado.addColorStop(0, o.fondoArriba);
  degradado.addColorStop(1, o.fondoAbajo);
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, ANCHO, ALTO);

  // La grilla tenue.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = 0; x < ANCHO; x += 90) ctx.fillRect(x, 0, 2, ALTO);
  for (let y = 0; y < ALTO; y += 90) ctx.fillRect(0, y, ANCHO, 2);
};

/** Las formas de los bordes, en el color de los ribetes. */
const ribetes = (ctx: CanvasRenderingContext2D, color: string) => {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  // Arriba a la izquierda: dos curvas gruesas que se cruzan.
  ctx.save();
  ctx.translate(-60, -60);
  ctx.lineWidth = 58;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M30 0 C40 140 110 230 250 240 M250 240 C230 330 160 380 40 400'));
  ctx.stroke(new Path2D('M250 240 C300 160 320 90 300 0'));
  ctx.restore();

  // Arriba a la derecha: el asterisco de rayos.
  ctx.save();
  ctx.translate(870, -30);
  for (let a = 0; a <= 150; a += 30) {
    ctx.save();
    ctx.translate(140, 87);
    ctx.rotate(((a + 15) * Math.PI) / 180);
    ctx.fillRect(0, -17, 120, 34);
    ctx.restore();
  }
  ctx.restore();

  // A la derecha, detrás de la tarjeta: la ola.
  ctx.save();
  ctx.translate(920, 420);
  ctx.fill(new Path2D('M200 0 C80 30 40 120 60 210 C80 300 170 330 170 420 C170 470 140 500 110 520 L200 520Z'));
  ctx.restore();

  // Abajo a la izquierda: tres medialunas.
  ctx.save();
  ctx.translate(-10, 1150);
  ctx.fill(new Path2D('M0 40 A70 80 0 0 1 120 200 L0 200Z M80 30 A90 90 0 0 1 200 200 L100 200Z M170 60 A70 70 0 0 1 250 200 L180 200Z'));
  ctx.restore();

  // Abajo, detrás del logo: el arco.
  ctx.save();
  ctx.translate(560, 1180);
  ctx.fill(new Path2D('M20 170 C20 80 80 20 160 20 L300 20 L300 110 L170 110 C140 110 115 135 115 170Z'));
  ctx.restore();

  ctx.restore();
};

/** El título en dos renglones como mucho; si no entra, achica la letra. */
const titulo = (ctx: CanvasRenderingContext2D, texto: string) => {
  const x = 148;
  const ancho = ANCHO - x - 60;
  const mayus = texto.trim().toUpperCase() || ' ';
  let tamanio = 134;
  let lineas: string[] = [];
  for (; tamanio >= 60; tamanio -= 6) {
    ctx.font = `700 ${tamanio}px "Public Sans"`;
    lineas = partirEnLineas(mayus, ancho, (t) => ctx.measureText(t).width, 3);
    if (lineas.length <= 2 && lineas.every((l) => ctx.measureText(l).width <= ancho)) break;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'alphabetic';
  const interlineado = tamanio * 0.86;
  // Las líneas se apoyan sobre el borde de la tarjeta, como en la plantilla.
  const base = 400 - 52 - (lineas.length - 1) * interlineado;
  lineas.slice(0, 2).forEach((l, i) => escribirGrueso(ctx, l, x, base + i * interlineado, tamanio / 24));
};

const tarjeta = (ctx: CanvasRenderingContext2D, filas: readonly FilaDePlaca[]) => {
  const x = 77;
  const y = 414;
  ctx.save();
  ctx.shadowColor = 'rgba(90,40,20,0.35)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 30;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, 929, 762);
  ctx.restore();

  const tx = 108;
  const ty = 470;
  const anchoTabla = 864;
  const altoFila = 149;
  const columnaDia = 120;

  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 2;
  filas.forEach((f, i) => {
    const fy = ty + i * altoFila;
    ctx.strokeRect(tx, fy, anchoTabla, altoFila);
    ctx.beginPath();
    ctx.moveTo(tx + columnaDia, fy);
    ctx.lineTo(tx + columnaDia, fy + altoFila);
    ctx.stroke();

    ctx.fillStyle = TINTA;
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 72px "Public Sans"';
    escribirGrueso(ctx, f.dia, tx + 20, fy + 82, 3);
    ctx.font = '700 44px "Public Sans"';
    escribirGrueso(ctx, f.mes.toUpperCase(), tx + 22, fy + 128, 2);

    ctx.font = '700 44px "Archivo Narrow"';
    const anchoTexto = anchoTabla - columnaDia - 48;
    const lineas = partirEnLineas(f.titulo.toUpperCase(), anchoTexto, (t) => ctx.measureText(t).width, 3);
    const interlineado = 40;
    const alto = lineas.length * interlineado;
    let ly = fy + (altoFila - alto) / 2 + 33;
    for (const l of lineas) {
      escribirGrueso(ctx, l, tx + columnaDia + 24, ly, 1.5);
      ly += interlineado;
    }
  });

  ctx.fillStyle = TINTA;
  ctx.font = '700 31px "Public Sans"';
  escribirGrueso(ctx, 'MÁS INFORMACIÓN', tx, y + 762 - 66, 1);
  ctx.font = '400 31px "Public Sans"';
  ctx.fillText(DOMINIO.toUpperCase(), tx, y + 762 - 22);
};

const logo = async (ctx: CanvasRenderingContext2D) => {
  const cx = 921;
  const cy = 1180;
  ctx.beginPath();
  ctx.arc(cx, cy, 144, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#111111';
  ctx.stroke();
  const img = await cargarImagen(LOGO);
  if (img) ctx.drawImage(img, cx - 120, cy - 120, 240, 240);
};

export const dibujarPlacaDeLaAgenda = async (
  canvas: HTMLCanvasElement,
  filas: readonly FilaDePlaca[],
  opciones: OpcionesDePlaca,
): Promise<void> => {
  await cargarFuentes();
  canvas.width = ANCHO;
  canvas.height = ALTO;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  fondo(ctx, opciones);
  ribetes(ctx, opciones.ribetes);
  titulo(ctx, opciones.titulo);
  tarjeta(ctx, filas);
  await logo(ctx);
};
