import type { TemporadaFeria } from '@/types/feria';

/**
 * **La temporada de un instante, en hora argentina** — B-2230, trampa 1 del §13.
 *
 * Vive sola y sin dependencias porque la usan dos lados: el build (para marcar
 * la vigente en el HTML) y el `<script>` de la ficha de una feria, que la vuelve
 * a calcular en el navegador —un sitio estático no sabe qué día lo leen—. Si la
 * importara de `feriaPublica.ts`, la página bajaría la proyección entera.
 *
 * Se corre el instante tres horas (Argentina no tiene horario de verano desde
 * 2009) y se leen los getters `UTC`: así no interviene la zona de quien mira ni
 * la del runner del build. Sin esto, la noche del 20 de septiembre un build en
 * UTC ya diría primavera.
 *
 * Otoño-invierno va del 21 de marzo al 20 de septiembre, inclusive (D-1295).
 */
export const temporadaVigente = (instante: Date): TemporadaFeria => {
  const aca = new Date(instante.getTime() - 3 * 60 * 60 * 1000);
  const mmdd = (aca.getUTCMonth() + 1) * 100 + aca.getUTCDate();
  return mmdd >= 321 && mmdd <= 920 ? 'otonoInvierno' : 'primaveraVerano';
};
