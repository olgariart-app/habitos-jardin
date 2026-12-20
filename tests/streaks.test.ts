// Rachas, pausas y cambios de regla (petición de ajustes de Hábitos).
import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../src/core/types';
import { addDays } from '../src/core/habits/dates';
import { habitOn, isActiveOn, progressOn } from '../src/core/habits/progress';
import { rangeStats, weekRange } from '../src/core/habits/stats';
import { constancySummary, globalStreaks, habitStreaks, streaksFrom } from '../src/core/habits/streaks';
import { needsUpgrade, upgradeHabit } from '../src/core/habits/upgrade';
import { migrate } from '../src/core/backup/format';
import { emptyData } from '../src/core/types';
import { rulesAfterEdit } from '../src/data/habitsRepo';

const habit = (over: Partial<Habit> & Pick<Habit, 'frequency'>): Habit => ({
  id: 'h',
  name: 'h',
  description: '',
  categoryId: null,
  target: { amount: 1, unit: 'veces' },
  startDate: '2026-11-02', // lunes
  order: 0,
  archivedAt: null,
  createdAt: '2026-11-02T08:00:00Z',
  updatedAt: '2026-11-02T08:00:00Z',
  pastRules: [],
  pauses: [],
  ...over,
});
const log = (date: string, amount = 1, habitId = 'h'): HabitLog => ({ id: `${habitId}:${date}`, habitId, date, amount, updatedAt: '' });
const days = (from: string, n: number, amount = 1, id = 'h') => Array.from({ length: n }, (_, i) => log(addDays(from, i), amount, id));

describe('rachas: mecánica general', () => {
  it('cumplido suma, no cumplido corta, neutral no hace nada; se guardan todas', () => {
    const s = streaksFrom([
      { start: '1', end: '1', state: 'cumplido' },
      { start: '2', end: '2', state: 'cumplido' },
      { start: '3', end: '3', state: 'no-cumplido' },
      { start: '4', end: '4', state: 'cumplido' },
      { start: '5', end: '5', state: 'neutral' },
      { start: '6', end: '6', state: 'cumplido' },
    ]);
    expect(s).toEqual({
      current: 2,
      best: 2,
      runs: [
        { start: '4', end: '6', length: 2 },
        { start: '1', end: '2', length: 2 },
      ],
    });
  });
});

describe('rachas por hábito', () => {
  const today = '2026-12-18'; // viernes
  it('diario: días seguidos; hoy sin marcar no rompe la racha', () => {
    const h = habit({ frequency: { kind: 'daily' }, startDate: '2026-12-01' });
    const logs = [...days('2026-12-01', 5), ...days('2026-12-08', 10)]; // 1-5 y 8-17; 6 y 7 sin marcar
    const s = habitStreaks(h, logs, today, 1);
    expect(s.current).toBe(10);
    expect(s.best).toBe(10);
    expect(s.runs[1]).toEqual({ start: '2026-12-01', end: '2026-12-05', length: 5 });
  });
  it('días concretos: los días que no tocan no rompen la racha', () => {
    const h = habit({ frequency: { kind: 'weekdays', days: [1, 3, 5] }, startDate: '2026-11-30' });
    const logs = ['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14', '2026-12-16', '2026-12-18'].map((d) =>
      log(d),
    );
    expect(habitStreaks(h, logs, today, 1).current).toBe(9);
  });
  it('semanal: semanas seguidas con el objetivo; la semana en curso sin cumplir no rompe', () => {
    const h = habit({ frequency: { kind: 'daysPerWeek', days: 2 }, startDate: '2026-11-30' });
    const logs = ['2026-11-30', '2026-12-01', '2026-12-07', '2026-12-10', '2026-12-15'].map((d) => log(d));
    const s = habitStreaks(h, logs, today, 1);
    expect(s.current).toBe(2); // semanas del 30/11 y del 7/12; la del 14/12 va 1 de 2
    const done = habitStreaks(h, [...logs, log('2026-12-17')], today, 1);
    expect(done.current).toBe(3); // la semana en curso ya cumplida suma
  });
  it('mensual: meses seguidos', () => {
    const h = habit({ frequency: { kind: 'timesPerMonth', times: 2 }, startDate: '2026-09-01' });
    const logs = ['2026-09-03', '2026-09-10', '2026-10-01', '2026-11-05', '2026-11-20', '2026-12-01', '2026-12-02'].map((d) => log(d));
    const s = habitStreaks(h, logs, today, 1);
    expect(s.current).toBe(2); // noviembre y diciembre; octubre (1 de 2) cortó
    expect(s.best).toBe(2);
  });
  it('cada N días: bloques seguidos', () => {
    const h = habit({ frequency: { kind: 'everyNDays', n: 14 }, startDate: '2026-11-06' });
    const logs = [log('2026-11-10'), log('2026-11-25'), log('2026-12-05')]; // bloques 6/11, 20/11, 4/12
    expect(habitStreaks(h, logs, today, 1).current).toBe(3);
  });
  it('cantidades parciales no cuentan hasta llegar al objetivo', () => {
    const h = habit({ frequency: { kind: 'daily' }, target: { amount: 30, unit: 'minutos' }, startDate: '2026-12-15' });
    const logs = [log('2026-12-15', 30), log('2026-12-16', 20), log('2026-12-17', 30)];
    const s = habitStreaks(h, logs, today, 1);
    expect(s.current).toBe(1);
    expect(s.best).toBe(1);
  });
  it('las pausas no rompen la racha ni cuentan como fallo', () => {
    const h = habit({ frequency: { kind: 'daily' }, startDate: '2026-12-01', pauses: [{ from: '2026-12-06', to: '2026-12-10' }] });
    const logs = [...days('2026-12-01', 5), ...days('2026-12-11', 7)];
    expect(habitStreaks(h, logs, today, 1).current).toBe(12);
    const st = rangeStats([h], logs, weekRange('2026-12-08', 1), today, 1);
    expect(st).toMatchObject({ completed: 3, evaluated: 3 }); // semana del 7/12: 7-10 en pausa no se evalúan
  });
  it('una semana cortada por una pausa reduce el objetivo y no cuenta como fallo', () => {
    const h = habit({ frequency: { kind: 'daysPerWeek', days: 4 }, startDate: '2026-11-30', pauses: [{ from: '2026-12-10', to: null }] });
    // semana del 7/12: activa lunes a miércoles (3 de 7 días) → objetivo ceil(4·3/7) = 2
    expect(progressOn(h, [log('2026-12-07'), log('2026-12-08')], '2026-12-08', today, 1)).toMatchObject({ goal: 2, state: 'cumplido' });
    const st = rangeStats([h], [log('2026-12-07')], weekRange('2026-12-08', 1), today, 1);
    expect(st.evaluated).toBe(0);
    expect(isActiveOn(h, '2026-12-12')).toBe(false);
  });
});

describe('cambios de frecuencia: el pasado conserva su regla', () => {
  const today = '2026-12-18';
  const h = habit({ frequency: { kind: 'daysPerWeek', days: 2 }, startDate: '2026-11-30' });
  const input = { name: 'h', description: '', categoryId: null, target: { amount: 1, unit: 'veces' }, startDate: '2026-11-30' };
  it('la regla nueva empieza al principio de la semana actual', () => {
    const rules = rulesAfterEdit(h, { ...input, frequency: { kind: 'daysPerWeek', days: 4 } }, today, 1);
    expect(rules).toEqual([{ until: '2026-12-13', frequency: { kind: 'daysPerWeek', days: 2 }, target: { amount: 1, unit: 'veces' } }]);
    const edited = { ...h, frequency: { kind: 'daysPerWeek', days: 4 } as const, pastRules: rules };
    expect(habitOn(edited, '2026-12-01').frequency).toEqual({ kind: 'daysPerWeek', days: 2 });
    // dos semanas pasadas con 2 días siguen cumplidas con la regla de entonces
    const logs = ['2026-11-30', '2026-12-01', '2026-12-07', '2026-12-08'].map((d) => log(d));
    expect(habitStreaks(edited, logs, today, 1).current).toBe(2);
    expect(progressOn(edited, logs, '2026-12-18', today, 1).goal).toBe(4);
  });
  it('si solo cambia el nombre, las reglas no cambian', () => {
    expect(rulesAfterEdit(h, { ...input, name: 'otro', frequency: h.frequency }, today, 1)).toEqual([]);
  });
  it('si el hábito empezó en este periodo, no se guarda regla anterior', () => {
    const nuevo = habit({ frequency: { kind: 'daily' }, startDate: '2026-12-16' });
    expect(rulesAfterEdit(nuevo, { ...input, startDate: '2026-12-16', frequency: { kind: 'daysPerWeek', days: 3 } }, today, 1)).toEqual([]);
  });
});

describe('racha global (semanas con al menos el 70 %)', () => {
  const today = '2026-12-18';
  const a = habit({ id: 'a', frequency: { kind: 'daily' }, startDate: '2026-11-30' });
  const b = habit({ id: 'b', frequency: { kind: 'daysPerWeek', days: 2 }, startDate: '2026-11-30' });
  it('cuenta semanas con ≥ 70 %, sin exigir el 100 %', () => {
    const logs = [
      ...days('2026-11-30', 6, 1, 'a'), // 6 de 7 + b cumplido → 7/8 = 88 %
      log('2026-11-30', 1, 'b'),
      log('2026-12-01', 1, 'b'),
      ...days('2026-12-07', 3, 1, 'a'), // 3 de 7 + b no → 3/8 = 38 %
      ...days('2026-12-14', 4, 1, 'a'), // semana en curso
    ];
    const g = globalStreaks([a, b], logs, today, 1);
    expect(g.weeks.map((w) => w.rate)).toEqual([88, 38, 100]);
    expect(g.current).toBe(1);
    expect(g.best).toBe(1);
  });
  it('la semana en curso por debajo del 70 % no rompe la racha', () => {
    const logs = [
      ...days('2026-11-30', 7, 1, 'a'),
      log('2026-11-30', 1, 'b'),
      log('2026-12-01', 1, 'b'),
      ...days('2026-12-07', 7, 1, 'a'),
      log('2026-12-07', 1, 'b'),
      log('2026-12-08', 1, 'b'),
      log('2026-12-14', 1, 'a'),
    ];
    const g = globalStreaks([a, b], logs, today, 1);
    expect(g.current).toBe(2);
  });
  it('resumen de constancia (para conectarlo con el juego más adelante)', () => {
    const s = constancySummary([a], days('2026-12-01', 17, 1, 'a'), today, 1);
    expect(s.global.unit).toBe('semanas');
    expect(s.habits[0]).toMatchObject({ habitId: 'a', current: 17, unit: 'días' });
  });
});

describe('actualización de datos antiguos', () => {
  it('«veces por semana» pasa a «días por semana» y se añaden reglas y pausas', () => {
    const old = { ...habit({ frequency: { kind: 'timesPerWeek', times: 3 } }) } as Partial<Habit>;
    delete old.pastRules;
    delete old.pauses;
    expect(needsUpgrade(old as Habit)).toBe(true);
    const up = upgradeHabit(old as Habit);
    expect(up).toMatchObject({ frequency: { kind: 'daysPerWeek', days: 3 }, pastRules: [], pauses: [] });
    expect(needsUpgrade(up)).toBe(false);
  });
  it('una copia de la versión 1 se adapta al importarla', () => {
    const data = emptyData();
    data.habits = [{ ...habit({ frequency: { kind: 'timesPerWeek', times: 9 } }), pastRules: undefined, pauses: undefined } as unknown as Habit];
    const out = migrate(data, 1);
    expect(out.habits[0].frequency).toEqual({ kind: 'daysPerWeek', days: 7 });
    expect(out.habits[0].pauses).toEqual([]);
  });
});
