// Reglas de la pantalla Evolución: resumen por tipo de objetivo, actividad del día y tonos del calendario.
import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../src/core/types';
import { dailyCompletion, dayActivity, dotLevel, heatLevel, monthRange, periodSummary, weekRange } from '../src/core/habits/stats';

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
const TODAY = '2026-12-18'; // viernes

describe('resumen de Evolución', () => {
  const gym = habit({ id: 'g', frequency: { kind: 'daysPerWeek', days: 3 } });
  it('3 sesiones de un objetivo semanal de 3 cuentan como 1 objetivo cumplido', () => {
    const logs = ['2026-12-07', '2026-12-09', '2026-12-11'].map((d) => log(d, 1, 'g'));
    const s = periodSummary([gym], logs, weekRange('2026-12-09', 1), 'week', TODAY, 1);
    expect(s.groups.weekly).toEqual({ completed: 1, evaluated: 1, rate: 100 });
    expect(s.total.evaluated).toBe(1);
  });
  it('4 sesiones de 3 siguen siendo 1 objetivo cumplido', () => {
    const logs = ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-12'].map((d) => log(d, 1, 'g'));
    const s = periodSummary([gym], logs, weekRange('2026-12-09', 1), 'week', TODAY, 1);
    expect(s.groups.weekly).toEqual({ completed: 1, evaluated: 1, rate: 100 });
  });
  it('una semana entre dos meses cuenta una sola vez, en el mes donde termina', () => {
    const logs = ['2026-11-30', '2026-12-02', '2026-12-04'].map((d) => log(d, 1, 'g'));
    const nov = periodSummary([gym], logs, monthRange('2026-11-10'), 'month', TODAY, 1);
    const dec = periodSummary([gym], logs, monthRange('2026-12-10'), 'month', TODAY, 1);
    expect(nov.groups.weekly).toEqual({ completed: 0, evaluated: 4, rate: 0 }); // semanas que acaban el 8, 15, 22 y 29
    expect(dec.groups.weekly.completed).toBe(1); // la del 30 nov al 6 dic
    expect(dec.groups.weekly.evaluated).toBe(2); // 6 y 13 de diciembre; la del 20 aún en curso
  });
  it('en la vista semanal no entran los objetivos mensuales', () => {
    const month = habit({ id: 'm', frequency: { kind: 'timesPerMonth', times: 2 } });
    const logs = [log('2026-11-03', 1, 'm'), log('2026-11-05', 1, 'm')];
    const w = periodSummary([month], logs, weekRange('2026-11-25', 1), 'week', TODAY, 1);
    expect(w.groups.monthly.evaluated).toBe(0);
    expect(w.total.rate).toBeNull();
    const m = periodSummary([month], logs, monthRange('2026-11-10'), 'month', TODAY, 1);
    expect(m.groups.monthly).toEqual({ completed: 1, evaluated: 1, rate: 100 });
  });
  it('diarios y semanales juntos en el total', () => {
    const daily = habit({ id: 'd', frequency: { kind: 'daily' } });
    const logs = ['2026-12-07', '2026-12-08', '2026-12-09'].map((d) => log(d, 1, 'd'));
    const s = periodSummary([daily, gym], logs, weekRange('2026-12-09', 1), 'week', TODAY, 1);
    expect(s.groups.daily).toEqual({ completed: 3, evaluated: 7, rate: 43 });
    expect(s.groups.weekly).toEqual({ completed: 0, evaluated: 1, rate: 0 });
    expect(s.total).toEqual({ completed: 3, evaluated: 8, rate: 38 });
    expect(s.open).toBe(false);
  });
});

describe('actividad del día (calendario)', () => {
  const daily = (id: string) => habit({ id, name: id, frequency: { kind: 'daily' } });
  it('2 de 2 hábitos hechos = 100 %', () => {
    const a = dayActivity([daily('a'), daily('b')], [log('2026-12-09', 1, 'a'), log('2026-12-09', 1, 'b')], '2026-12-09', TODAY, 1);
    expect([a.done, a.total, a.rate]).toEqual([2, 2, 100]);
  });
  it('2 de 5 = 40 %', () => {
    const hs = ['a', 'b', 'c', 'd', 'e'].map(daily);
    const a = dayActivity(hs, [log('2026-12-09', 1, 'a'), log('2026-12-09', 1, 'b')], '2026-12-09', TODAY, 1);
    expect(a.rate).toBe(40);
  });
  it('una sesión semanal suma al día en que se hizo', () => {
    const gym = habit({ id: 'g', name: 'Gimnasio', frequency: { kind: 'daysPerWeek', days: 3 } });
    const logs = [log('2026-12-07', 1, 'g'), log('2026-12-09', 1, 'g')];
    const a = dayActivity([daily('a'), gym], logs, '2026-12-09', TODAY, 1);
    expect([a.done, a.total, a.rate]).toEqual([1, 2, 50]);
    const s = a.items.find((i) => i.habit.id === 'g')!;
    expect(s.type).toBe('session');
    expect(s.period).toMatchObject({ value: 2, goal: 3 }); // sesión 2 de 3 esa semana
    // Los días sin sesión no penalizan por el hábito semanal.
    expect(dayActivity([gym], logs, '2026-12-08', TODAY, 1).rate).toBeNull();
  });
  it('una sesión a medias no suma ni resta', () => {
    const run = habit({ id: 'r', frequency: { kind: 'daysPerWeek', days: 3 }, target: { amount: 30, unit: 'minutos' } });
    const a = dayActivity([run], [log('2026-12-09', 10, 'r')], '2026-12-09', TODAY, 1);
    expect(a.items).toHaveLength(1);
    expect(a.rate).toBeNull();
  });
  it('cantidad: 20 de 30 minutos no está hecho', () => {
    const read = habit({ id: 'l', frequency: { kind: 'daily' }, target: { amount: 30, unit: 'minutos' } });
    const a = dayActivity([read], [log('2026-12-09', 20, 'l')], '2026-12-09', TODAY, 1);
    expect(a.items[0]).toMatchObject({ amount: 20, target: 30, done: false });
    expect(a.rate).toBe(0);
  });
  it('sin nada evaluable o en el futuro: neutro', () => {
    const mon = habit({ id: 'w', frequency: { kind: 'weekdays', days: [1] } });
    expect(dayActivity([mon], [], '2026-12-09', TODAY, 1).rate).toBeNull(); // miércoles: no toca
    expect(dayActivity([daily('a')], [], '2026-12-20', TODAY, 1).rate).toBeNull(); // futuro
    expect(dayActivity([daily('a')], [], '2026-10-01', TODAY, 1).rate).toBeNull(); // antes de empezar
  });
});

describe('tonos del calendario', () => {
  it('0 %, 1–33, 34–66, 67–99 y 100 %', () => {
    expect([null, 0, 1, 33, 34, 66, 67, 99, 100].map(heatLevel)).toEqual([null, 0, 1, 1, 2, 2, 3, 3, 4]);
  });
});

describe('calendario de Hábitos (solo hábitos diarios)', () => {
  const daily = (id: string) => habit({ id, name: id, frequency: { kind: 'daily' } });
  const gym = habit({ id: 'g', frequency: { kind: 'daysPerWeek', days: 3 } });
  it('3 de 4 hábitos diarios = 75 %, sin contar las sesiones semanales', () => {
    const hs = [daily('a'), daily('b'), daily('c'), daily('d'), gym];
    const logs = ['a', 'b', 'c', 'g'].map((id) => log('2026-12-09', 1, id));
    expect(dailyCompletion(hs, logs, '2026-12-09', TODAY, 1)).toEqual({ done: 3, total: 4, rate: 75 });
  });
  it('sin hábitos diarios programados: neutro, no 0 %', () => {
    expect(dailyCompletion([gym], [log('2026-12-09', 1, 'g')], '2026-12-09', TODAY, 1).rate).toBeNull();
  });
  it('tonos: gris, claro 1–49, medio 50–99, oscuro 100', () => {
    expect([null, 0, 1, 49, 50, 99, 100].map(dotLevel)).toEqual(['none', 'none', 1, 1, 2, 2, 3]);
  });
});
