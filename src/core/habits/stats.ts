// Estadísticas calculadas a partir de los registros reales.
import type { Habit, HabitLog, ISODate } from '../types';
import { addDays, compareDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek, type WeekStart } from './dates';
import { isDayDone, isDueOn, periodsEndingIn } from './progress';

export type Range = { start: ISODate; end: ISODate };

export type HabitStats = { habitId: string; completed: number; evaluated: number; rate: number | null };

export type RangeStats = {
  range: Range;
  completed: number; // objetivos cumplidos
  evaluated: number; // objetivos que se podían evaluar
  rate: number | null; // porcentaje de cumplimiento (0–100), null si no hay nada que evaluar
  perHabit: HabitStats[];
};

export function weekRange(day: ISODate, weekStartsOn: WeekStart): Range {
  return { start: startOfWeek(day, weekStartsOn), end: endOfWeek(day, weekStartsOn) };
}

export function monthRange(day: ISODate): Range {
  return { start: startOfMonth(day), end: endOfMonth(day) };
}

export function previousRange(r: Range, kind: 'week' | 'month', weekStartsOn: WeekStart): Range {
  const before = addDays(r.start, -1);
  return kind === 'week' ? weekRange(before, weekStartsOn) : monthRange(before);
}

const pct = (c: number, e: number) => (e === 0 ? null : Math.round((c / e) * 100));

/**
 * Cumplimiento en un rango. Cada objetivo cuenta en el rango donde termina su periodo
 * (una semana que empieza en un mes y acaba en el siguiente cuenta en el siguiente).
 * Los periodos sin terminar solo cuentan si ya están cumplidos.
 */
export function rangeStats(
  habits: Habit[],
  logs: HabitLog[],
  range: Range,
  today: ISODate,
  weekStartsOn: WeekStart,
): RangeStats {
  const byHabit = groupLogs(logs);
  const perHabit = habits.map((h) => {
    const periods = periodsEndingIn(h, byHabit.get(h.id) ?? [], range.start, range.end, today, weekStartsOn);
    const completed = periods.filter((p) => p.state === 'cumplido').length;
    return { habitId: h.id, completed, evaluated: periods.length, rate: pct(completed, periods.length) };
  });
  const completed = perHabit.reduce((s, h) => s + h.completed, 0);
  const evaluated = perHabit.reduce((s, h) => s + h.evaluated, 0);
  return { range, completed, evaluated, rate: pct(completed, evaluated), perHabit };
}

/**
 * Evolución: cumplimiento de `count` semanas o meses seguidos que terminan en el que
 * contiene `anchor` (por defecto, hoy). El más antiguo primero.
 */
export function evolution(
  habits: Habit[],
  logs: HabitLog[],
  kind: 'week' | 'month',
  count: number,
  today: ISODate,
  weekStartsOn: WeekStart,
  anchor: ISODate = today,
): RangeStats[] {
  let r = kind === 'week' ? weekRange(anchor, weekStartsOn) : monthRange(anchor);
  const out: RangeStats[] = [];
  for (let i = 0; i < count; i++) {
    out.unshift(rangeStats(habits, logs, r, today, weekStartsOn));
    r = previousRange(r, kind, weekStartsOn);
  }
  return out;
}

export type DayEntry = { habit: Habit; log: HabitLog | undefined; done: boolean; due: boolean };

/** Lo que pasó un día concreto (para el calendario). */
export function dayDetail(habits: Habit[], logs: HabitLog[], day: ISODate): DayEntry[] {
  return habits
    .filter((h) => compareDays(day, h.startDate) >= 0)
    .map((h) => {
      const log = logs.find((l) => l.habitId === h.id && l.date === day);
      // Solo los hábitos diarios o de días concretos «tocan» un día determinado; los
      // semanales, mensuales o cada N días aparecen el día que se registran.
      const dayBased = h.frequency.kind === 'daily' || h.frequency.kind === 'weekdays';
      return { habit: h, log, done: isDayDone(h, log), due: dayBased && isDueOn(h, day) };
    })
    .filter((e) => e.due || e.log);
}

export type DayHeat = {
  done: number; // hábitos que tocaban ese día y se hicieron
  total: number; // hábitos que tocaban ese día (diarios o de días concretos)
  other: number; // registros de hábitos semanales, mensuales o cada N días
};

/** Resumen de cada día del mes para el calendario. */
export function monthHeat(habits: Habit[], logs: HabitLog[], month: ISODate): Map<ISODate, DayHeat> {
  const out = new Map<ISODate, DayHeat>();
  const end = endOfMonth(month);
  for (let d = startOfMonth(month); compareDays(d, end) <= 0; d = addDays(d, 1)) {
    const entries = dayDetail(habits, logs, d);
    out.set(d, {
      done: entries.filter((e) => e.due && e.done).length,
      total: entries.filter((e) => e.due).length,
      other: entries.filter((e) => !e.due && e.log).length,
    });
  }
  return out;
}

function groupLogs(logs: HabitLog[]): Map<string, HabitLog[]> {
  const m = new Map<string, HabitLog[]>();
  for (const l of logs) {
    const arr = m.get(l.habitId);
    if (arr) arr.push(l);
    else m.set(l.habitId, [l]);
  }
  return m;
}
