// Reglas de frecuencia y cálculo del progreso de cada hábito en su periodo.
// Lógica pura: recibe hábitos y registros y devuelve resultados.
import type { Habit, HabitLog, ISODate } from '../types';
import {
  addDays,
  compareDays,
  daysBetween,
  endOfMonth,
  endOfWeek,
  isoWeekday,
  localDay,
  startOfMonth,
  startOfWeek,
  type WeekStart,
} from './dates';

export type Period = { start: ISODate; end: ISODate };

export type PeriodState =
  | 'cumplido' // objetivo alcanzado
  | 'en-curso' // el periodo no ha terminado: los días que faltan no cuentan como fallo
  | 'no-cumplido' // el periodo terminó sin alcanzar el objetivo
  | 'no-toca'; // ese día no corresponde (p. ej. un hábito de lunes y jueves en martes)

export type PeriodProgress = {
  period: Period;
  value: number; // lo conseguido en el periodo
  goal: number; // lo necesario en el periodo
  unit: string; // 'veces', 'días', 'minutos'…
  state: PeriodState;
};

/** Día en que se archivó (los días a partir de ese ya no cuentan). */
function archivedDay(h: Habit): ISODate | null {
  return h.archivedAt ? localDay(new Date(h.archivedAt)) : null;
}

/** El hábito existe ese día: ya había empezado y no estaba archivado. */
export function isActiveOn(h: Habit, day: ISODate): boolean {
  if (compareDays(day, h.startDate) < 0) return false;
  const a = archivedDay(h);
  return !a || compareDays(day, a) < 0;
}

/** El hábito corresponde a ese día (para la lista de «Hoy»). */
export function isDueOn(h: Habit, day: ISODate): boolean {
  if (!isActiveOn(h, day)) return false;
  return h.frequency.kind !== 'weekdays' || h.frequency.days.includes(isoWeekday(day));
}

export function periodOf(h: Habit, day: ISODate, weekStartsOn: WeekStart): Period {
  const f = h.frequency;
  switch (f.kind) {
    case 'daily':
    case 'weekdays':
      return { start: day, end: day };
    case 'timesPerWeek':
    case 'daysPerWeek':
      return { start: startOfWeek(day, weekStartsOn), end: endOfWeek(day, weekStartsOn) };
    case 'timesPerMonth':
      return { start: startOfMonth(day), end: endOfMonth(day) };
    case 'everyNDays': {
      // Bloques fijos de n días contados desde la fecha de inicio del hábito.
      const k = Math.floor(daysBetween(h.startDate, day) / f.n);
      const start = addDays(h.startDate, k * f.n);
      return { start, end: addDays(start, f.n - 1) };
    }
  }
}

/** Objetivo completo del periodo y su unidad. */
export function fullGoal(h: Habit): { goal: number; unit: string } {
  const f = h.frequency;
  switch (f.kind) {
    case 'daily':
    case 'weekdays':
      return { goal: h.target.amount, unit: h.target.unit };
    case 'timesPerWeek':
    case 'timesPerMonth':
      return { goal: f.times, unit: 'veces' };
    case 'daysPerWeek':
      return { goal: f.days, unit: 'días' };
    case 'everyNDays':
      return { goal: 1, unit: 'veces' };
  }
}

/** Un día cuenta como hecho si se alcanza la cantidad objetivo de una vez. */
export function isDayDone(h: Habit, log: HabitLog | undefined): boolean {
  return !!log && log.amount >= h.target.amount;
}

/** Cuántas veces cuenta un registro (p. ej. 2 veces el mismo día). */
function occurrences(h: Habit, log: HabitLog): number {
  return Math.floor(log.amount / Math.max(1, h.target.amount));
}

/**
 * Progreso del hábito en el periodo que contiene `day`.
 * `logs`: registros de este hábito (cualquier fecha). `today`: hoy, para saber si
 * el periodo sigue abierto.
 */
export function progressOn(
  h: Habit,
  logs: HabitLog[],
  day: ISODate,
  today: ISODate,
  weekStartsOn: WeekStart,
): PeriodProgress {
  const period = periodOf(h, day, weekStartsOn);
  const { goal: full, unit } = fullGoal(h);

  if (h.frequency.kind === 'weekdays' && !isDueOn(h, day)) {
    return { period, value: 0, goal: full, unit, state: 'no-toca' };
  }

  // Primer periodo incompleto (el hábito empezó a mitad de semana, de mes o de bloque):
  // el objetivo se reduce en proporción a los días disponibles.
  const from = compareDays(h.startDate, period.start) > 0 ? h.startDate : period.start;
  const length = daysBetween(period.start, period.end) + 1;
  const available = daysBetween(from, period.end) + 1;
  const goal = available < length && length > 1 ? Math.max(1, Math.ceil((full * available) / length)) : full;

  const inPeriod = logs.filter(
    (l) => l.habitId === h.id && compareDays(l.date, from) >= 0 && compareDays(l.date, period.end) <= 0,
  );

  let value: number;
  switch (h.frequency.kind) {
    case 'daily':
    case 'weekdays':
      value = inPeriod.reduce((s, l) => s + l.amount, 0);
      break;
    case 'timesPerWeek':
    case 'timesPerMonth':
      value = inPeriod.reduce((s, l) => s + occurrences(h, l), 0);
      break;
    case 'daysPerWeek':
    case 'everyNDays':
      value = inPeriod.filter((l) => isDayDone(h, l)).length;
      break;
  }

  const state: PeriodState =
    value >= goal ? 'cumplido' : compareDays(today, period.end) <= 0 ? 'en-curso' : 'no-cumplido';
  return { period, value, goal, unit, state };
}

/**
 * Periodos del hábito que terminan dentro de [from, to]. Un periodo sin terminar
 * (acaba hoy o después) solo se incluye si ya está cumplido: nunca cuenta como fallo.
 */
export function periodsEndingIn(
  h: Habit,
  logs: HabitLog[],
  from: ISODate,
  to: ISODate,
  today: ISODate,
  weekStartsOn: WeekStart,
): PeriodProgress[] {
  const out: PeriodProgress[] = [];
  // Recorremos los días del rango y nos quedamos con los periodos que acaban en él.
  const seen = new Set<string>();
  for (let d = from; compareDays(d, to) <= 0; d = addDays(d, 1)) {
    if (!isActiveOn(h, d)) continue;
    const p = periodOf(h, d, weekStartsOn);
    if (compareDays(p.end, from) < 0 || compareDays(p.end, to) > 0 || seen.has(p.start)) continue;
    // Solo cuenta si el hábito seguía activo el último día del periodo (o se cumplió).
    seen.add(p.start);
    const prog = progressOn(h, logs, d, today, weekStartsOn);
    if (prog.state === 'no-toca') continue;
    if (prog.state === 'en-curso') continue;
    if (prog.state === 'no-cumplido' && !isActiveOn(h, p.end)) continue;
    out.push(prog);
  }
  return out;
}
