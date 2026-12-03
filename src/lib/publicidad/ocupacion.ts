/**
 * **La grilla de ocupación de los lugares** — B-2231, D-1279, tajada 5.
 *
 * Por semana y por lugar activo: cuántos banners **activos** se cruzan con esa
 * semana (los que rotan ahí) y, aparte, cuántos de campañas **reservadas** (lo
 * prometido que todavía no sale). Es lo que se mira antes de venderle un lugar a
 * alguien: si ya está lleno, rotar uno más le baja la exposición a todos.
 *
 * `CAPACIDAD_POR_LUGAR` es una decisión de producto, no técnica: con más de
 * cuatro banners rotando en el mismo lugar, cada uno sale menos de una de cada
 * cuatro veces. Se puede vender igual; la grilla lo avisa.
 *
 * También el **aviso de vencimiento**: los banners en el aire que vencen dentro
 * de `DIAS_DE_AVISO` días, que el panel muestra como badge.
 */
import { aDate, estadoDeBanner, inicioDelDia, sumarDias, diaArgentino } from '@/lib/publicidad/modelo';
import { SLOTS_ACTIVOS, type IdDeSlot } from '@/lib/publicidad/slots';
import type { CampanaConId, Creatividad } from '@/types/publicidad';

export const CAPACIDAD_POR_LUGAR = 4;

export type NivelDeOcupacion = 'libre' | 'parcial' | 'lleno';

export interface CeldaDeOcupacion {
  activos: number;
  reservados: number;
  nivel: NivelDeOcupacion;
}

export interface SemanaDeOcupacion {
  /** El lunes de la semana, `AAAA-MM-DD`. */
  desde: string;
  /** El domingo. */
  hasta: string;
  celdas: Record<IdDeSlot, CeldaDeOcupacion>;
}

export const nivelDe = (n: number): NivelDeOcupacion =>
  n === 0 ? 'libre' : n >= CAPACIDAD_POR_LUGAR ? 'lleno' : 'parcial';

/** El lunes de la semana argentina de un día. */
export const lunesDe = (dia: string): string => {
  const [a, m, d] = dia.split('-').map(Number);
  const dow = new Date(Date.UTC(a!, m! - 1, d!, 12)).getUTCDay();
  return sumarDias(dia, -((dow + 6) % 7));
};

const seCruza = (k: Pick<Creatividad, 'desde' | 'hasta'>, desde: Date, hasta: Date) => {
  const a = aDate(k.desde);
  const b = aDate(k.hasta);
  return !!a && !!b && a.getTime() <= hasta.getTime() && b.getTime() >= desde.getTime();
};

export const ocupacion = (
  campanas: readonly CampanaConId[],
  ahora: Date,
  semanas = 8,
): SemanaDeOcupacion[] => {
  const primero = lunesDe(diaArgentino(ahora));
  return Array.from({ length: semanas }, (_, i) => {
    const desde = sumarDias(primero, i * 7);
    const hasta = sumarDias(desde, 6);
    const ini = inicioDelDia(desde)!;
    const fin = new Date(inicioDelDia(sumarDias(hasta, 1))!.getTime() - 1);
    const celdas = {} as Record<IdDeSlot, CeldaDeOcupacion>;
    for (const s of SLOTS_ACTIVOS) {
      let activos = 0;
      let reservados = 0;
      for (const c of campanas) {
        if (c.estado !== 'activa' && c.estado !== 'reservada') continue;
        for (const k of c.creatividades ?? []) {
          if (k.pausada || !k.slots?.includes(s.id) || !seCruza(k, ini, fin)) continue;
          if (c.estado === 'activa') activos++;
          else reservados++;
        }
      }
      celdas[s.id] = { activos, reservados, nivel: nivelDe(activos + reservados) };
    }
    return { desde, hasta, celdas };
  });
};

/** Los banners en el aire que vencen dentro de los próximos días: el badge. */
export const porVencer = (campanas: readonly CampanaConId[], ahora: Date) =>
  campanas.flatMap((c) =>
    (c.creatividades ?? [])
      .filter((k) => estadoDeBanner(k, c.estado, ahora) === 'vence-pronto')
      .map((k) => ({ campana: c, banner: k })),
  );
