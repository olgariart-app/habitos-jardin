// Reglas de frecuencia y cálculo del progreso de cada hábito en su periodo.
// Lógica pura: recibe hábitos y registros y devuelve resultados.
//
// Un hábito puede haber cambiado de regla con el tiempo (`pastRules`): cada tramo de
// tiempo se calcula con la regla que tenía entonces. Los días en pausa, los archivados
// y los anteriores al inicio no cuentan.
import type { Frequency, Habit, HabitLog, ISODate, Target } from '../types';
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
  | 'no-toca'; // ese día no corresponde (otro día de la semana, pausa, antes del inicio…)

export type PeriodProgress = {
  period: Period;
  value: number; // lo conseguido en el periodo
  goal: number; // lo necesario en el periodo
  unit: string; // 'veces', 'días', 'minutos'…
  state: PeriodState;
  /** El periodo quedó cortado por una pausa, un archivo o un cambio de regla. */
  interrupted: boolean;
  /** Tipo de frecuencia con la que se evaluó este periodo. */
  kind: Frequency['kind'];
};

/** Tramo de tiempo en el que el hábito tuvo una misma regla. */
export type Segment = { start: ISODate; end: ISODate | null; frequency: Frequency; target: Target };

/** Día en que se archivó (los días a partir de ese ya no cuentan). */
function archivedDay(h: Habit): ISODate | null {
  return h.archivedAt ? localDay(new Date(h.archivedAt)) : null;
}

export function segmentsOf(h: Habit): Segment[] {
  const out: Segment[] = [];
  let start = h.startDate;
  const past = [...(h.pastRules ?? [])].sort((a, b) => compareDays(a.until, b.until));
  for (const r of past) {
    if (compareDays(r.until, start) < 0) continue;
    out.push({ start, end: r.until, frequency: r.frequency, target: r.target });
    start = addDays(r.until, 1);
  }
  out.push({ start, end: null, frequency: h.frequency, target: h.target });
  return out;
}

/** Tramo (regla) que se aplica ese día. */
export function segmentOn(h: Habit, day: ISODate): Segment {
  const segs = segmentsOf(h);
  for (let i = segs.length - 1; i >= 0; i--) if (compareDays(day, segs[i].start) >= 0) return segs[i];
  return segs[0];
}

/** El hábito con la regla (frecuencia y objetivo) que tenía ese día. */
export function habitOn(h: Habit, day: ISODate): Habit {
  const s = segmentOn(h, day);
  return s.frequency === h.frequency && s.target === h.target ? h : { ...h, frequency: s.frequency, target: s.target };
}

export function isPausedOn(h: Habit, day: ISODate): boolean {
  return (h.pauses ?? []).some((p) => compareDays(day, p.from) >= 0 && (p.to === null || compareDays(day, p.to) <= 0));
}

/** Pausa abierta (sin fecha de fin), si la hay. */
export function openPause(h: Habit) {
  return (h.pauses ?? []).find((p) => p.to === null) ?? null;
}

/** El hábito existe ese día: ya había empezado, no estaba archivado ni en pausa. */
export function isActiveOn(h: Habit, day: ISODate): boolean {
  if (compareDays(day, h.startDate) < 0) return false;
  const a = archivedDay(h);
  if (a && compareDays(day, a) >= 0) return false;
  return !isPausedOn(h, day);
}

function activeInSegment(h: Habit, s: Segment, day: ISODate): boolean {
  return compareDays(day, s.start) >= 0 && (s.end === null || compareDays(day, s.end) <= 0) && isActiveOn(h, day);
}

/** El hábito corresponde a ese día (para la lista de «Hoy»). */
export function isDueOn(h: Habit, day: ISODate): boolean {
  if (!isActiveOn(h, day)) return false;
  const f = segmentOn(h, day).frequency;
  return f.kind !== 'weekdays' || f.days.includes(isoWeekday(day));
}

/** ¿Es un hábito «del día» (diario o de días concretos)? */
export function isDayBased(f: Frequency): boolean {
  return f.kind === 'daily' || f.kind === 'weekdays';
}

function periodFor(f: Frequency, anchor: ISODate, day: ISODate, weekStartsOn: WeekStart): Period {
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
      // Bloques fijos de n días contados desde el inicio del hábito (o de su regla actual).
      const k = Math.floor(daysBetween(anchor, day) / f.n);
      const start = addDays(anchor, k * f.n);
      return { start, end: addDays(start, f.n - 1) };
    }
  }
}

export function periodOf(h: Habit, day: ISODate, weekStartsOn: WeekStart): Period {
  const s = segmentOn(h, day);
  return periodFor(s.frequency, s.start, day, weekStartsOn);
}

function goalFor(f: Frequency, t: Target): { goal: number; unit: string } {
  switch (f.kind) {
    case 'daily':
    case 'weekdays':
      return { goal: t.amount, unit: t.unit };
    case 'timesPerWeek':
    case 'timesPerMonth':
      return { goal: f.times, unit: 'veces' };
    case 'daysPerWeek':
      return { goal: f.days, unit: 'días' };
    case 'everyNDays':
      return { goal: 1, unit: 'veces' };
  }
}

/** Objetivo completo del periodo actual y su unidad. */
export function fullGoal(h: Habit): { goal: number; unit: string } {
  return goalFor(h.frequency, h.target);
}

/** Un día cuenta como hecho si se alcanza la cantidad objetivo (la de ese día). */
export function isDayDone(h: Habit, log: HabitLog | undefined): boolean {
  return !!log && log.amount >= segmentOn(h, log.date).target.amount;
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
  const s = segmentOn(h, day);
  const f = s.frequency;
  const period = periodFor(f, s.start, day, weekStartsOn);
  const { goal: full, unit } = goalFor(f, s.target);

  if (f.kind === 'weekdays' && !f.days.includes(isoWeekday(day))) {
    return { period, value: 0, goal: full, unit, state: 'no-toca', interrupted: false, kind: f.kind };
  }

  // Días del periodo en que el hábito estaba activo con esta regla.
  const active = new Set<ISODate>();
  let interrupted = false;
  for (let d = period.start; compareDays(d, period.end) <= 0; d = addDays(d, 1)) {
    if (activeInSegment(h, s, d)) active.add(d);
    else if (compareDays(d, s.start) >= 0) interrupted = true; // pausa, archivo o fin de la regla
  }
  if (active.size === 0) return { period, value: 0, goal: full, unit, state: 'no-toca', interrupted: true, kind: f.kind };

  // Periodo incompleto (empezó a mitad, pausa…): el objetivo se reduce en proporción.
  const length = daysBetween(period.start, period.end) + 1;
  const goal = active.size < length ? Math.max(1, Math.ceil((full * active.size) / length)) : full;

  const inPeriod = logs.filter((l) => l.habitId === h.id && active.has(l.date));
  const per = Math.max(1, s.target.amount);
  let value: number;
  switch (f.kind) {
    case 'daily':
    case 'weekdays':
      value = inPeriod.reduce((sum, l) => sum + l.amount, 0);
      break;
    case 'timesPerWeek':
    case 'timesPerMonth':
      value = inPeriod.reduce((sum, l) => sum + Math.floor(l.amount / per), 0);
      break;
    case 'daysPerWeek':
    case 'everyNDays':
      value = inPeriod.filter((l) => l.amount >= s.target.amount).length;
      break;
  }

  const state: PeriodState =
    value >= goal ? 'cumplido' : compareDays(today, period.end) <= 0 ? 'en-curso' : 'no-cumplido';
  return { period, value, goal, unit, state, interrupted, kind: f.kind };
}

/** Recorre los periodos distintos que tocan días activos entre `from` y `to`. */
function eachPeriod(
  h: Habit,
  logs: HabitLog[],
  from: ISODate,
  to: ISODate,
  today: ISODate,
  weekStartsOn: WeekStart,
): PeriodProgress[] {
  const out: PeriodProgress[] = [];
  const seen = new Set<string>();
  const start = compareDays(from, h.startDate) < 0 ? h.startDate : from;
  for (let d = start; compareDays(d, to) <= 0; d = addDays(d, 1)) {
    if (!isActiveOn(h, d)) continue;
    const s = segmentOn(h, d);
    const p = periodFor(s.frequency, s.start, d, weekStartsOn);
    const key = `${s.start}|${p.start}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const prog = progressOn(h, logs, d, today, weekStartsOn);
    if (prog.state === 'no-toca') continue;
    // Un periodo cortado por pausa o archivo solo cuenta si se cumplió: nunca como fallo.
    if (prog.state === 'no-cumplido' && prog.interrupted) continue;
    out.push(prog);
  }
  return out.sort((a, b) => compareDays(a.period.end, b.period.end));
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
  return eachPeriod(h, logs, from, to, today, weekStartsOn).filter(
    (p) => compareDays(p.period.end, from) >= 0 && compareDays(p.period.end, to) <= 0 && p.state !== 'en-curso',
  );
}

/** Todos los periodos del hábito desde su inicio hasta hoy, incluido el que está en curso. */
export function allPeriods(h: Habit, logs: HabitLog[], today: ISODate, weekStartsOn: WeekStart): PeriodProgress[] {
  return eachPeriod(h, logs, h.startDate, today, today, weekStartsOn);
}
