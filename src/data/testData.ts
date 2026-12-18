// Datos de prueba para ensayar las copias de seguridad antes de usar datos reales.
// Rellenan todas las tablas; no son funcionalidades (los hábitos llegan en la Fase 3).
import type { AppData, Category, Habit, HabitLog } from '../core/types';
import { emptyData } from '../core/types';
import { DEFAULT_CATEGORIES } from '../core/habits/categories';
import type { AppDB } from './db';
import { USER_TABLES } from './db';
import { setMeta } from './metaRepo';

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function buildTestData(now = new Date(), days = 120, seed = 42): AppData {
  const rnd = seeded(seed);
  const created = new Date(now.getTime() - days * 864e5).toISOString();
  const data = emptyData();

  const ids = ['cat-salud', 'cat-deporte', 'cat-aprendizaje', 'cat-trabajo', 'cat-creatividad', 'cat-hogar', 'cat-bienestar'];
  const categories: Category[] = DEFAULT_CATEGORIES.map((c, i) => ({ id: ids[i], ...c, order: i, createdAt: created }));
  const h = (
    id: string,
    name: string,
    categoryId: string,
    frequency: Habit['frequency'],
    amount: number,
    unit: string,
    order: number,
  ): Habit => ({
    id,
    name,
    description: 'Hábito de prueba',
    categoryId,
    frequency,
    target: { amount, unit },
    startDate: isoDay(new Date(now.getTime() - days * 864e5)),
    order,
    archivedAt: null,
    pastRules: [],
    pauses: [],
    createdAt: created,
    updatedAt: created,
  });
  const habits: Habit[] = [
    h('hab-ejercicio', 'Ejercicio (prueba)', 'cat-deporte', { kind: 'daysPerWeek', days: 3 }, 1, 'veces', 0),
    h('hab-leer', 'Leer (prueba)', 'cat-aprendizaje', { kind: 'daysPerWeek', days: 5 }, 1, 'veces', 1),
    h('hab-estudiar', 'Estudiar (prueba)', 'cat-aprendizaje', { kind: 'daily' }, 30, 'minutos', 2),
    h('hab-libro', 'Terminar un libro (prueba)', 'cat-creatividad', { kind: 'timesPerMonth', times: 1 }, 1, 'veces', 3),
    h('hab-gimnasio', 'Gimnasio (prueba)', 'cat-deporte', { kind: 'everyNDays', n: 14 }, 1, 'veces', 4),
    h('hab-plantas', 'Regar plantas (prueba)', 'cat-hogar', { kind: 'weekdays', days: [1, 4] }, 1, 'veces', 5),
  ];
  habits[5].archivedAt = new Date(now.getTime() - 3 * 864e5).toISOString(); // uno archivado

  const logs: HabitLog[] = [];
  for (let i = days; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 864e5);
    const date = isoDay(d);
    for (const habit of habits) {
      const p = habit.id === 'hab-estudiar' ? 0.7 : habit.id === 'hab-libro' ? 0.03 : habit.id === 'hab-gimnasio' ? 0.07 : 0.45;
      if (rnd() < p) {
        const amount = habit.target.unit === 'minutos' ? 10 + Math.round(rnd() * 40) : 1;
        logs.push({ id: `${habit.id}:${date}`, habitId: habit.id, date, amount, updatedAt: d.toISOString() });
      }
    }
  }

  data.categories = categories;
  data.habits = habits;
  data.logs = logs;
  data.plots = [
    { id: 'parcela-1', cropId: 'zanahoria', plantedAt: new Date(now.getTime() - 3600e3).toISOString() },
    { id: 'parcela-2', cropId: null, plantedAt: null },
    { id: 'parcela-3', cropId: 'fresa', plantedAt: new Date(now.getTime() - 86400e3).toISOString() },
  ];
  data.inventory = [
    { itemId: 'semilla-zanahoria', quantity: 4 },
    { itemId: 'semilla-fresa', quantity: 3 },
    { itemId: 'zanahoria', quantity: 2 },
    { itemId: 'fresa', quantity: 5 },
  ];
  data.settings = [
    { key: 'userName', value: 'Prueba' },
    { key: 'weekStartsOn', value: 1 },
    { key: 'backupReminderDays', value: 7 },
  ];
  return data;
}

/** Reemplaza todo por datos de prueba (con una nueva semilla cada vez, para notar cambios). */
export async function loadTestData(db: AppDB, seed = Date.now() % 100000): Promise<void> {
  const data = buildTestData(new Date(), 120, seed || 1);
  await db.transaction('rw', USER_TABLES, async () => {
    for (const t of USER_TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkAdd(data[t] as unknown[]);
    }
  });
  await setMeta(db, 'firstDataAt', new Date().toISOString());
}
