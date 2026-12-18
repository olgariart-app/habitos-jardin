// Casos de prueba del documento de requisitos (sección 6, Hábitos).
import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../src/core/types';
import { addDays, endOfMonth, isoWeekday, startOfWeek } from '../src/core/habits/dates';
import { isDueOn, periodOf, progressOn } from '../src/core/habits/progress';
import { dayDetail, evolution, monthHeat, monthRange, previousRange, rangeStats, weekRange } from '../src/core/habits/stats';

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

describe('fechas', () => {
  it('días de la semana y semanas de lunes o domingo', () => {
    expect(isoWeekday('2026-12-18')).toBe(5); // viernes
    expect(startOfWeek('2026-12-18', 1)).toBe('2026-12-14');
    expect(startOfWeek('2026-12-18', 7)).toBe('2026-12-13');
    expect(startOfWeek('2026-12-14', 1)).toBe('2026-12-14');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29'); // bisiesto
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // cambio de hora sin errores
  });
});

describe('hábito diario', () => {
  const h = habit({ frequency: { kind: 'daily' } });
  it('cumplido el día que se registra, en curso hoy sin registro, no cumplido ayer sin registro', () => {
    const logs = [log('2026-12-17')];
    expect(progressOn(h, logs, '2026-12-17', '2026-12-18', 1).state).toBe('cumplido');
    expect(progressOn(h, logs, '2026-12-18', '2026-12-18', 1).state).toBe('en-curso');
    expect(progressOn(h, logs, '2026-12-16', '2026-12-18', 1).state).toBe('no-cumplido');
  });
  it('cuantificable: estudiar 30 minutos al día', () => {
    const s = habit({ frequency: { kind: 'daily' }, target: { amount: 30, unit: 'minutos' } });
    expect(progressOn(s, [log('2026-12-18', 20)], '2026-12-18', '2026-12-18', 1)).toMatchObject({ value: 20, goal: 30, state: 'en-curso' });
    expect(progressOn(s, [log('2026-12-18', 45)], '2026-12-18', '2026-12-18', 1)).toMatchObject({ value: 45, state: 'cumplido' });
  });
});

describe('3 veces por semana', () => {
  const h = habit({ frequency: { kind: 'timesPerWeek', times: 3 } });
  it('muestra cuántas lleva y no da por fallados los días que quedan', () => {
    const p = progressOn(h, [log('2026-12-14'), log('2026-12-16')], '2026-12-17', '2026-12-17', 1);
    expect(p).toMatchObject({ value: 2, goal: 3, state: 'en-curso', period: { start: '2026-12-14', end: '2026-12-20' } });
  });
  it('no exige días concretos', () => {
    const p = progressOn(h, [log('2026-12-18'), log('2026-12-19'), log('2026-12-20')], '2026-12-20', '2026-12-20', 1);
    expect(p.state).toBe('cumplido');
  });
  it('dos veces el mismo día cuentan como 2', () => {
    expect(progressOn(h, [log('2026-12-14', 2)], '2026-12-14', '2026-12-14', 1).value).toBe(2);
  });
  it('la semana terminada sin llegar a 3 es no cumplida', () => {
    expect(progressOn(h, [log('2026-12-07')], '2026-12-08', '2026-12-18', 1).state).toBe('no-cumplido');
  });
  it('es un hábito de cualquier día', () => {
    expect(isDueOn(h, '2026-12-15')).toBe(true);
  });
});

describe('5 días por semana', () => {
  const h = habit({ frequency: { kind: 'daysPerWeek', days: 5 } });
  it('cuenta días distintos', () => {
    const logs = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((d) => log(d, 3));
    expect(progressOn(h, logs, '2026-12-10', '2026-12-10', 1)).toMatchObject({ value: 4, goal: 5, state: 'en-curso' });
    expect(progressOn(h, [...logs, log('2026-12-13')], '2026-12-13', '2026-12-18', 1).state).toBe('cumplido');
  });
});

describe('hábito mensual: un libro al mes', () => {
  const h = habit({ frequency: { kind: 'timesPerMonth', times: 1 } });
  it('periodo del mes entero', () => {
    expect(periodOf(h, '2026-12-18', 1)).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(progressOn(h, [], '2026-12-18', '2026-12-18', 1).state).toBe('en-curso');
    expect(progressOn(h, [log('2026-12-28')], '2026-12-05', '2026-12-31', 1).state).toBe('cumplido');
    expect(progressOn(h, [], '2026-11-10', '2026-12-18', 1).state).toBe('no-cumplido');
  });
});

describe('cada 14 días (bloques fijos desde el inicio)', () => {
  const h = habit({ frequency: { kind: 'everyNDays', n: 14 }, startDate: '2026-11-02' });
  it('bloques de 14 días desde la fecha de inicio', () => {
    expect(periodOf(h, '2026-11-02', 1)).toEqual({ start: '2026-11-02', end: '2026-11-15' });
    expect(periodOf(h, '2026-11-16', 1)).toEqual({ start: '2026-11-16', end: '2026-11-29' });
    expect(periodOf(h, '2026-12-18', 1)).toEqual({ start: '2026-12-14', end: '2026-12-27' });
  });
  it('una vez en el bloque basta', () => {
    expect(progressOn(h, [log('2026-11-20')], '2026-11-29', '2026-12-18', 1).state).toBe('cumplido');
    expect(progressOn(h, [], '2026-11-29', '2026-12-18', 1).state).toBe('no-cumplido');
    expect(progressOn(h, [], '2026-12-18', '2026-12-18', 1).state).toBe('en-curso');
  });
});

describe('días concretos (lunes y jueves)', () => {
  const h = habit({ frequency: { kind: 'weekdays', days: [1, 4] } });
  it('solo toca esos días', () => {
    expect(isDueOn(h, '2026-12-14')).toBe(true);
    expect(isDueOn(h, '2026-12-15')).toBe(false);
    expect(progressOn(h, [], '2026-12-15', '2026-12-18', 1).state).toBe('no-toca');
  });
});

describe('modificación de registros anteriores', () => {
  it('corregir un registro pasado cambia el resultado de su periodo', () => {
    const h = habit({ frequency: { kind: 'timesPerWeek', times: 3 } });
    const logs = [log('2026-12-07'), log('2026-12-08')];
    expect(progressOn(h, logs, '2026-12-08', '2026-12-18', 1).state).toBe('no-cumplido');
    const corrected = [...logs, log('2026-12-11')];
    expect(progressOn(h, corrected, '2026-12-08', '2026-12-18', 1).state).toBe('cumplido');
  });
});

describe('cambio de semana y de mes', () => {
  const h = habit({ frequency: { kind: 'timesPerWeek', times: 3 } });
  it('el lunes empieza de cero', () => {
    const logs = [log('2026-12-11'), log('2026-12-12'), log('2026-12-13')];
    expect(progressOn(h, logs, '2026-12-13', '2026-12-13', 1).state).toBe('cumplido');
    expect(progressOn(h, logs, '2026-12-14', '2026-12-14', 1)).toMatchObject({ value: 0, state: 'en-curso' });
  });
  it('una semana entre dos meses cuenta en el mes en que termina', () => {
    // Semana del lunes 30 nov al domingo 6 dic: cuenta en diciembre.
    const logs = [log('2026-11-30'), log('2026-12-01'), log('2026-12-02')];
    const nov = rangeStats([h], logs, monthRange('2026-11-15'), '2026-12-18', 1);
    const dec = rangeStats([h], logs, monthRange('2026-12-15'), '2026-12-18', 1);
    expect(nov.perHabit[0].evaluated).toBe(4); // semanas que acaban el 8, 15, 22 y 29 de nov
    expect(dec.perHabit[0].completed).toBe(1);
  });
  it('semana que empieza el domingo si se configura así', () => {
    expect(periodOf(h, '2026-12-14', 7)).toEqual({ start: '2026-12-13', end: '2026-12-19' });
  });
});

describe('semanas que empiezan o terminan a mitad de periodo', () => {
  it('un hábito creado en viernes de 3 veces por semana pide 2 esa primera semana', () => {
    const h = habit({ frequency: { kind: 'timesPerWeek', times: 3 }, startDate: '2026-12-18' });
    expect(progressOn(h, [], '2026-12-18', '2026-12-18', 1)).toMatchObject({ goal: 2 });
    expect(progressOn(h, [], '2026-12-21', '2026-12-21', 1)).toMatchObject({ goal: 3 });
  });
  it('los registros anteriores a la fecha de inicio no cuentan', () => {
    const h = habit({ frequency: { kind: 'timesPerWeek', times: 3 }, startDate: '2026-12-17' });
    expect(progressOn(h, [log('2026-12-14'), log('2026-12-17')], '2026-12-17', '2026-12-17', 1).value).toBe(1);
  });
});

describe('estadísticas', () => {
  const daily = habit({ id: 'd', frequency: { kind: 'daily' } });
  const weekly = habit({ id: 'w', frequency: { kind: 'timesPerWeek', times: 3 } });
  const logs = [
    ...['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'].map((d) => log(d, 1, 'd')),
    ...['2026-12-07', '2026-12-09', '2026-12-11'].map((d) => log(d, 1, 'w')),
    ...['2026-12-14', '2026-12-15'].map((d) => log(d, 1, 'd')),
  ];
  it('porcentaje semanal con datos reales', () => {
    const s = rangeStats([daily, weekly], logs, weekRange('2026-12-10', 1), '2026-12-18', 1);
    // diario: 5 de 7 días; semanal: 1 de 1
    expect(s).toMatchObject({ completed: 6, evaluated: 8, rate: 75 });
  });
  it('la semana en curso no penaliza los días que faltan', () => {
    const s = rangeStats([daily, weekly], logs, weekRange('2026-12-17', 1), '2026-12-17', 1);
    // diario: 14, 15 hechos; 16 no; 17 (hoy) aún en curso. Semanal en curso: no cuenta.
    expect(s).toMatchObject({ completed: 2, evaluated: 3 });
  });
  it('comparación con el periodo anterior', () => {
    const r = weekRange('2026-12-17', 1);
    expect(previousRange(r, 'week', 1)).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(previousRange(monthRange('2026-12-17'), 'month', 1)).toEqual({ start: '2026-11-01', end: '2026-11-30' });
  });
  it('evolución de varias semanas', () => {
    const ev = evolution([daily, weekly], logs, 'week', 3, '2026-12-17', 1);
    expect(ev.map((e) => e.range.start)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14']);
    expect(ev[1].rate).toBe(75);
  });
  it('evolución anclada en un periodo pasado (navegar hacia atrás)', () => {
    const ev = evolution([daily, weekly], logs, 'week', 2, '2026-12-17', 1, '2026-12-08');
    expect(ev.map((e) => e.range.start)).toEqual(['2026-11-30', '2026-12-07']);
  });
  it('calendario del mes: hechos, los que tocaban y registros de otros periodos', () => {
    const heat = monthHeat([daily, weekly], logs, '2026-12-01');
    expect(heat.size).toBe(31);
    expect(heat.get('2026-12-09')).toEqual({ done: 1, total: 1, other: 1 });
  });
  it('sin hábitos no hay porcentaje (no se inventan datos)', () => {
    expect(rangeStats([], [], weekRange('2026-12-17', 1), '2026-12-17', 1).rate).toBeNull();
  });
  it('detalle de un día para el calendario', () => {
    const d = dayDetail([daily, weekly], logs, '2026-12-09');
    expect(d.map((e) => [e.habit.id, e.done, e.due])).toEqual([
      ['d', true, true],
      ['w', true, false],
    ]);
  });
  it('un hábito archivado deja de contar desde ese día', () => {
    const arch = habit({ id: 'd', frequency: { kind: 'daily' }, archivedAt: '2026-12-10T12:00:00' });
    const s = rangeStats([arch], logs, weekRange('2026-12-10', 1), '2026-12-18', 1);
    expect(s.evaluated).toBe(3); // 7, 8 y 9 de diciembre
  });
});
