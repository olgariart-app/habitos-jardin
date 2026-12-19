// Estadísticas calculadas a partir de los registros reales.
import type { Habit, HabitLog, ISODate } from '../types';
import { addDays, compareDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek, type WeekStart } from './dates';
import { isActiveOn, isDayBased, isDayDone, isDueOn, periodsEndingIn, progressOn, segmentOn } from './progress';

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
      const dayBased = isDayBased(segmentOn(h, day).frequency);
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

// --- Evolución: resumen por tipo de objetivo y actividad de cada día ----------------

export type GoalGroup = 'daily' | 'weekly' | 'monthly' | 'interval';

export function groupOfKind(kind: Habit['frequency']['kind']): GoalGroup {
  switch (kind) {
    case 'daily':
    case 'weekdays':
      return 'daily';
    case 'timesPerWeek':
    case 'daysPerWeek':
      return 'weekly';
    case 'timesPerMonth':
      return 'monthly';
    case 'everyNDays':
      return 'interval';
  }
}

export type Tally = { completed: number; evaluated: number; rate: number | null };

export type PeriodSummary = {
  range: Range;
  total: Tally;
  groups: Record<GoalGroup, Tally>;
  open: boolean; // el periodo aún no ha terminado
};

/**
 * Resumen de una semana o un mes. Usa los mismos periodos que el resto de estadísticas:
 * cada objetivo cuenta una vez, en el periodo donde termina, y lo que aún no ha terminado
 * solo cuenta si ya está cumplido. En la vista semanal no entran los objetivos mensuales.
 */
export function periodSummary(
  habits: Habit[],
  logs: HabitLog[],
  range: Range,
  view: 'week' | 'month',
  today: ISODate,
  weekStartsOn: WeekStart,
): PeriodSummary {
  const byHabit = groupLogs(logs);
  const acc: Record<GoalGroup, { c: number; e: number }> = {
    daily: { c: 0, e: 0 },
    weekly: { c: 0, e: 0 },
    monthly: { c: 0, e: 0 },
    interval: { c: 0, e: 0 },
  };
  for (const h of habits) {
    for (const p of periodsEndingIn(h, byHabit.get(h.id) ?? [], range.start, range.end, today, weekStartsOn)) {
      const g = groupOfKind(p.kind);
      if (view === 'week' && g === 'monthly') continue;
      acc[g].e++;
      if (p.state === 'cumplido') acc[g].c++;
    }
  }
  const tally = (c: number, e: number): Tally => ({ completed: c, evaluated: e, rate: pct(c, e) });
  const groups = Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, tally(v.c, v.e)])) as Record<GoalGroup, Tally>;
  const c = Object.values(acc).reduce((s, v) => s + v.c, 0);
  const e = Object.values(acc).reduce((s, v) => s + v.e, 0);
  return { range, total: tally(c, e), groups, open: compareDays(range.end, today) >= 0 };
}

export type DayItem = {
  habit: Habit;
  type: 'due' | 'session'; // «due»: tocaba ese día · «session»: sesión de un objetivo semanal, mensual o cada X días
  amount: number;
  target: number;
  unit: string;
  done: boolean;
  /** Para sesiones: progreso de su periodo hasta ese día (p. ej. 2 de 3 esa semana). */
  period?: { value: number; goal: number; unit: string; kind: Habit['frequency']['kind'] };
};

export type DayActivity = {
  items: DayItem[];
  done: number;
  total: number;
  rate: number | null; // null = nada evaluable ese día (no es un fallo)
};

/**
 * Actividad de un día para el calendario. Cuentan los hábitos que tocaban ese día y,
 * además, las sesiones hechas de hábitos semanales, mensuales o cada X días (suman ese día;
 * los días sin sesión no se penalizan por ellos).
 */
export function dayActivity(
  habits: Habit[],
  logs: HabitLog[],
  day: ISODate,
  today: ISODate,
  weekStartsOn: WeekStart,
): DayActivity {
  const items: DayItem[] = [];
  if (compareDays(day, today) > 0) return { items, done: 0, total: 0, rate: null };
  for (const h of habits) {
    if (compareDays(day, h.startDate) < 0) continue;
    const seg = segmentOn(h, day);
    const log = logs.find((l) => l.habitId === h.id && l.date === day);
    const amount = log?.amount ?? 0;
    const target = seg.target.amount;
    if (isDayBased(seg.frequency)) {
      if (!isDueOn(h, day)) continue;
      items.push({ habit: h, type: 'due', amount, target, unit: seg.target.unit, done: amount >= target });
    } else if (log && isActiveOn(h, day)) {
      // Progreso del periodo contando hasta ese día (p. ej. «sesión 2 de 3»).
      const upTo = logs.filter((l) => l.habitId === h.id && compareDays(l.date, day) <= 0);
      const p = progressOn(h, upTo, day, today, weekStartsOn);
      items.push({
        habit: h,
        type: 'session',
        amount,
        target,
        unit: seg.target.unit,
        done: amount >= target,
        period: { value: p.value, goal: p.goal, unit: p.unit, kind: p.kind },
      });
    }
  }
  // Una sesión a medias (sin llegar a la cantidad) no suma ni resta ese día.
  const counted = items.filter((i) => i.type === 'due' || i.done);
  const done = counted.filter((i) => i.done).length;
  return { items, done, total: counted.length, rate: pct(done, counted.length) };
}

/** Nivel de verde del calendario: 0 = nada hecho, 1–4 = de muy claro a oscuro, null = neutro. */
export function heatLevel(rate: number | null): 0 | 1 | 2 | 3 | 4 | null {
  if (rate === null) return null;
  if (rate === 0) return 0;
  if (rate >= 100) return 4;
  if (rate >= 67) return 3;
  if (rate >= 34) return 2;
  return 1;
}

// --- Hábitos: cumplimiento diario del calendario mensual -----------------------------

/**
 * Cumplimiento de un día contando solo los hábitos diarios que tocaban (cada día o días
 * concretos). No mezcla objetivos semanales ni mensuales. `rate` null = sin objetivos ese día.
 */
export function dailyCompletion(
  habits: Habit[],
  logs: HabitLog[],
  day: ISODate,
  today: ISODate,
  weekStartsOn: WeekStart,
): { done: number; total: number; rate: number | null } {
  const due = dayActivity(habits, logs, day, today, weekStartsOn).items.filter((i) => i.type === 'due');
  const done = due.filter((i) => i.done).length;
  return { done, total: due.length, rate: pct(done, due.length) };
}

/** Tono del círculo: 'none' gris neutro (sin objetivos o sin registros), 1 claro (1–49), 2 medio (50–99), 3 oscuro (100). */
export function dotLevel(rate: number | null): 'none' | 1 | 2 | 3 {
  if (rate === null || rate === 0) return 'none';
  if (rate >= 100) return 3;
  if (rate >= 50) return 2;
  return 1;
}
