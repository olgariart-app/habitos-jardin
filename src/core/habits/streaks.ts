// Rachas de constancia, por hábito y globales. Se calculan siempre a partir de los
// registros, así que corregir un día pasado las actualiza sin que se desajusten.
// Romper una racha solo pone el contador actual a cero: el historial y el récord se conservan.
import type { Habit, HabitLog, ISODate } from '../types';
import { addDays, compareDays, type WeekStart } from './dates';
import { allPeriods } from './progress';
import { rangeStats, weekRange, type Range } from './stats';

export type StreakRun = { start: ISODate; end: ISODate; length: number };

export type Streaks = {
  current: number; // periodos seguidos cumplidos hasta ahora
  best: number; // récord
  runs: StreakRun[]; // todas las rachas, la más reciente primero (la actual incluida)
};

type Step = { start: ISODate; end: ISODate; state: 'cumplido' | 'no-cumplido' | 'neutral' };

/** Recorre los periodos en orden: cumplido suma, no cumplido corta, neutral no hace nada. */
export function streaksFrom(steps: Step[]): Streaks {
  const runs: StreakRun[] = [];
  let cur: StreakRun | null = null;
  for (const s of steps) {
    if (s.state === 'cumplido') {
      if (cur) {
        cur.end = s.end;
        cur.length++;
      } else cur = { start: s.start, end: s.end, length: 1 };
    } else if (s.state === 'no-cumplido' && cur) {
      runs.push(cur);
      cur = null;
    }
  }
  const current = cur?.length ?? 0;
  if (cur) runs.push(cur);
  return { current, best: runs.reduce((m, r) => Math.max(m, r.length), 0), runs: runs.reverse() };
}

/** Unidad de la racha según la regla actual del hábito. */
export function streakUnit(h: Habit): { one: string; many: string } {
  const f = h.frequency;
  switch (f.kind) {
    case 'daily':
    case 'weekdays':
      return { one: 'día', many: 'días' };
    case 'timesPerWeek':
    case 'daysPerWeek':
      return { one: 'semana', many: 'semanas' };
    case 'timesPerMonth':
      return { one: 'mes', many: 'meses' };
    case 'everyNDays':
      return { one: `bloque de ${f.n} días`, many: `bloques de ${f.n} días` };
  }
}

/**
 * Racha de un hábito, en su propio periodo (días, semanas, meses o bloques).
 * Los días que no tocan, las pausas y el periodo en curso no rompen la racha.
 */
export function habitStreaks(h: Habit, logs: HabitLog[], today: ISODate, weekStartsOn: WeekStart): Streaks {
  const own = logs.filter((l) => l.habitId === h.id);
  return streaksFrom(
    allPeriods(h, own, today, weekStartsOn).map((p) => ({
      start: p.period.start,
      end: p.period.end,
      state: p.state === 'cumplido' ? 'cumplido' : p.state === 'no-cumplido' ? 'no-cumplido' : 'neutral',
    })),
  );
}

/** Una semana cuenta para la racha global si se cumple al menos este porcentaje de sus objetivos. */
export const GLOBAL_THRESHOLD = 70;

export type GlobalWeek = { range: Range; rate: number | null; counted: boolean; open: boolean };

/**
 * Racha global en semanas: una semana suma si cumples al menos el 70 % de los objetivos que
 * terminan en ella, de todas las frecuencias. Semanas sin nada que evaluar no cortan, y la
 * semana en curso nunca corta (suma en cuanto llega al 70 %).
 */
export function globalStreaks(
  habits: Habit[],
  logs: HabitLog[],
  today: ISODate,
  weekStartsOn: WeekStart,
): Streaks & { weeks: GlobalWeek[] } {
  if (habits.length === 0) return { current: 0, best: 0, runs: [], weeks: [] };
  const first = habits.reduce((m, h) => (compareDays(h.startDate, m) < 0 ? h.startDate : m), today);
  const weeks: GlobalWeek[] = [];
  for (let r = weekRange(first, weekStartsOn); compareDays(r.start, today) <= 0; r = weekRange(addDays(r.end, 1), weekStartsOn)) {
    const st = rangeStats(habits, logs, r, today, weekStartsOn);
    weeks.push({ range: r, rate: st.rate, counted: st.rate !== null && st.rate >= GLOBAL_THRESHOLD, open: compareDays(r.end, today) >= 0 });
  }
  const s = streaksFrom(
    weeks.map((w) => ({
      start: w.range.start,
      end: w.range.end,
      state: w.rate === null ? 'neutral' : w.counted ? 'cumplido' : w.open ? 'neutral' : 'no-cumplido',
    })),
  );
  return { ...s, weeks };
}

/**
 * Resumen de constancia para otras partes de la app (por ejemplo, el juego en una fase
 * posterior). Solo lectura: no guarda nada ni tiene efectos.
 */
export type ConstancySummary = {
  global: { current: number; best: number; unit: 'semanas' };
  habits: { habitId: string; current: number; best: number; unit: string }[];
};

export function constancySummary(habits: Habit[], logs: HabitLog[], today: ISODate, weekStartsOn: WeekStart): ConstancySummary {
  const g = globalStreaks(habits, logs, today, weekStartsOn);
  return {
    global: { current: g.current, best: g.best, unit: 'semanas' },
    habits: habits.map((h) => {
      const s = habitStreaks(h, logs, today, weekStartsOn);
      return { habitId: h.id, current: s.current, best: s.best, unit: streakUnit(h).many };
    }),
  };
}
