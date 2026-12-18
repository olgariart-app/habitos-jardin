import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDB, type AppDB } from '../src/data/db';
import {
  archiveHabit,
  createCategory,
  createHabit,
  deleteCategory,
  deleteHabitForever,
  restoreHabit,
  setLog,
  updateHabit,
  validateHabit,
  type HabitInput,
} from '../src/data/habitsRepo';
import { listSnapshots } from '../src/data/backupService';

let db: AppDB;
let n = 0;
beforeEach(async () => {
  db = createDB(`habits-${++n}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const base: HabitInput = {
  name: ' Leer ',
  description: '',
  categoryId: null,
  frequency: { kind: 'daily' },
  target: { amount: 20, unit: 'páginas' },
  startDate: '2026-12-01',
};

describe('hábitos en la base de datos', () => {
  it('crear, editar, archivar y recuperar', async () => {
    const id = await createHabit(base, db);
    expect((await db.habits.get(id))?.name).toBe('Leer');
    await updateHabit(id, { ...base, frequency: { kind: 'timesPerWeek', times: 3 } }, db);
    expect((await db.habits.get(id))?.frequency).toEqual({ kind: 'timesPerWeek', times: 3 });
    await archiveHabit(id, db);
    expect((await db.habits.get(id))?.archivedAt).not.toBeNull();
    await restoreHabit(id, db);
    expect((await db.habits.get(id))?.archivedAt).toBeNull();
  });

  it('rechaza datos no válidos', () => {
    expect(validateHabit({ ...base, name: '  ' })).toMatch(/nombre/);
    expect(validateHabit({ ...base, frequency: { kind: 'weekdays', days: [] } })).toMatch(/día/);
    expect(validateHabit({ ...base, target: { amount: 0, unit: 'veces' } })).toMatch(/al menos 1/);
  });

  it('un registro por hábito y día: sin duplicados, corregir y borrar con 0', async () => {
    const id = await createHabit(base, db);
    await setLog(id, '2026-12-10', 10, db);
    await setLog(id, '2026-12-10', 25, db);
    expect(await db.logs.where({ habitId: id, date: '2026-12-10' }).toArray()).toHaveLength(1);
    expect((await db.logs.get(`${id}:2026-12-10`))?.amount).toBe(25);
    await setLog(id, '2026-12-10', 0, db);
    expect(await db.logs.count()).toBe(0);
  });

  it('borrar para siempre guarda antes un punto de restauración y borra su historial', async () => {
    const id = await createHabit(base, db);
    await setLog(id, '2026-12-10', 20, db);
    await deleteHabitForever(id, 'test', db);
    expect(await db.habits.count()).toBe(0);
    expect(await db.logs.count()).toBe(0);
    const snaps = await listSnapshots(db);
    expect(snaps.some((s) => s.reason === 'antes-de-borrar')).toBe(true);
  });

  it('categorías: nombre único y al borrarla los hábitos quedan sin categoría', async () => {
    const cat = await createCategory('Salud', db);
    await expect(createCategory('salud', db)).rejects.toThrow(/Ya existe/);
    const id = await createHabit({ ...base, categoryId: cat }, db);
    await deleteCategory(cat, db);
    expect((await db.habits.get(id))?.categoryId).toBeNull();
  });
});
