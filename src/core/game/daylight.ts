// Ciclo de día y noche: cuánta luz de día hay a una hora (de 0 = noche a 1 = día). Se calcula
// siempre con la hora del dispositivo, así funciona aunque la app haya estado cerrada; no hay
// ningún reloj en marcha. Solo cambia el aspecto: no influye en los cultivos ni en nada más.
import { DAYLIGHT, type DaylightConfig } from './catalog/daylight';

const hoursOf = (d: Date) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 + d.getMilliseconds() / 3_600_000;

/** Distancia en horas de `h` a `edge`, en un reloj de 24 h (entre -12 y 12). */
function around(h: number, edge: number): number {
  let x = h - edge;
  if (x > 12) x -= 24;
  if (x < -12) x += 24;
  return x;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Luz de día (0–1) a esa hora. Amanecer y anochecer duran `fadeMinutes`, centrados en la hora
 * de empezar el día y la noche: con el horario por defecto, a las 07:00 está a medias y a las
 * 07:30 ya es de día del todo; a las 19:00 está a medias y a las 19:30 ya es de noche.
 */
export function daylightAt(date: Date, cfg: DaylightConfig = DAYLIGHT): number {
  const h = hoursOf(date);
  const half = cfg.fadeMinutes / 120; // media transición, en horas
  const dawn = around(h, cfg.dayStart);
  if (Math.abs(dawn) < half) return smooth((dawn + half) / (2 * half));
  const dusk = around(h, cfg.nightStart);
  if (Math.abs(dusk) < half) return 1 - smooth((dusk + half) / (2 * half));
  // Fuera de las transiciones: de día entre el amanecer y el anochecer.
  const sinceDawn = (h - cfg.dayStart + 24) % 24;
  const dayLength = (cfg.nightStart - cfg.dayStart + 24) % 24;
  return sinceDawn < dayLength ? 1 : 0;
}

export type DayPhase = 'dia' | 'noche' | 'amanecer' | 'anochecer';

export function dayPhaseAt(date: Date, cfg: DaylightConfig = DAYLIGHT): DayPhase {
  const half = cfg.fadeMinutes / 120;
  const h = hoursOf(date);
  if (Math.abs(around(h, cfg.dayStart)) < half) return 'amanecer';
  if (Math.abs(around(h, cfg.nightStart)) < half) return 'anochecer';
  return daylightAt(date, cfg) >= 0.5 ? 'dia' : 'noche';
}

/** Cada cuánto se vuelve a calcular la luz durante el amanecer o el anochecer. */
export const FADE_STEP_MS = 60_000;

/**
 * Cuándo hay que volver a calcular la luz: durante una transición, dentro de un minuto (así el
 * cambio es progresivo, unos 60 pasos suaves); fuera de ella, justo cuando empiece la siguiente.
 * Así no hay ningún bucle comprobando la hora.
 */
export function nextDaylightChange(date: Date, cfg: DaylightConfig = DAYLIGHT): Date {
  const half = cfg.fadeMinutes / 120;
  const h = hoursOf(date);
  if (Math.abs(around(h, cfg.dayStart)) < half || Math.abs(around(h, cfg.nightStart)) < half) return new Date(date.getTime() + FADE_STEP_MS);
  const untilStart = (edge: number) => {
    const start = (edge - half + 24) % 24;
    return ((start - h + 24) % 24) * 3_600_000;
  };
  const ms = Math.min(untilStart(cfg.dayStart), untilStart(cfg.nightStart));
  return new Date(date.getTime() + Math.max(1000, Math.ceil(ms)));
}
