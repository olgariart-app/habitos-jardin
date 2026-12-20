import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDB, type AppDB } from '../src/data/db';
import {
  archiveHabit,
  createCategory,
  createHabit,
  deleteCategory,
  deleteHabitForever,
  restoreHabit,
  pauseHabit,
  resumeHabit,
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

  it('pausar y reanudar guardan la pausa; reanudar el mismo día la anula', async () => {
    const id = await createHabit(base, db);
    await pauseHabit(id, db, '2026-12-10');
    expect((await db.habits.get(id))?.pauses).toEqual([{ from: '2026-12-10', to: null }]);
    await resumeHabit(id, db, '2026-12-15');
    expect((await db.habits.get(id))?.pauses).toEqual([{ from: '2026-12-10', to: '2026-12-14' }]);
    await pauseHabit(id, db, '2026-12-16');
    await resumeHabit(id, db, '2026-12-16');
    expect((await db.habits.get(id))?.pauses).toHaveLength(1);
  });

  it('recuperar un archivado convierte el tiempo archivado en pausa', async () => {
    const id = await createHabit(base, db);
    await db.habits.update(id, { archivedAt: '2026-12-05T10:00:00' });
    await restoreHabit(id, db, '2026-12-12');
    const h = await db.habits.get(id);
    expect(h?.archivedAt).toBeNull();
    expect(h?.pauses).toEqual([{ from: '2026-12-05', to: '2026-12-11' }]);
  });

  it('editar la frecuencia guarda la regla anterior', async () => {
    const id = await createHabit({ ...base, startDate: '2026-11-02' }, db);
    await updateHabit(id, { ...base, startDate: '2026-11-02', frequency: { kind: 'daysPerWeek', days: 3 } }, db, 1, '2026-12-18');
    const h = await db.habits.get(id);
    expect(h?.pastRules).toEqual([{ until: '2026-12-13', frequency: { kind: 'daily' }, target: { amount: 20, unit: 'páginas' } }]);
  });
});

describe('categorías: borrar con reasignación', () => {
  it('al borrar una categoría sus hábitos pasan a la elegida y no se borra ninguno', async () => {
    const a = await createCategory('Salud', db);
    const b = await createCategory('Deporte', db, '#b5684a');
    expect((await db.categories.get(b))?.color).toBe('#b5684a');
    const h1 = await createHabit({ ...base, categoryId: a }, db);
    const h2 = await createHabit({ ...base, name: 'Otro', categoryId: a }, db);
    await deleteCategory(a, db, b);
    expect(await db.habits.count()).toBe(2);
    expect((await db.habits.get(h1))?.categoryId).toBe(b);
    expect((await db.habits.get(h2))?.categoryId).toBe(b);
    expect(await db.categories.get(a)).toBeUndefined();
  });
  it('no deja renombrar con un nombre que ya existe', async () => {
    await createCategory('Salud', db);
    const b = await createCategory('Deporte', db);
    const { renameCategory } = await import('../src/data/habitsRepo');
    await expect(renameCategory(b, 'salud', db)).rejects.toThrow(/Ya existe/);
  });
});

describe('puesta al día al abrir la app', () => {
  it('añade las siete categorías de serie sin duplicar las que ya existen', async () => {
    const { ensureDefaultCategories, upgradeLocalData } = await import('../src/data/upgradeService');
    await createCategory('salud', db);
    await ensureDefaultCategories(db);
    const names = (await db.categories.toArray()).map((c) => c.name);
    expect(names).toHaveLength(7);
    expect(names).toEqual(expect.arrayContaining(['salud', 'Deporte', 'Aprendizaje', 'Trabajo', 'Creatividad', 'Hogar', 'Bienestar']));
    await ensureDefaultCategories(db);
    expect(await db.categories.count()).toBe(7);
    // hábito antiguo: se adapta y se guarda antes un punto de restauración
    await db.habits.add({
      ...(base as object),
      id: 'viejo',
      frequency: { kind: 'timesPerWeek', times: 3 },
      order: 1,
      archivedAt: null,
      createdAt: '',
      updatedAt: '',
    } as never);
    expect(await upgradeLocalData(db, 'test')).toBe(1);
    expect((await db.habits.get('viejo'))?.frequency).toEqual({ kind: 'daysPerWeek', days: 3 });
    expect((await listSnapshots(db)).some((s) => s.reason === 'antes-de-actualizar')).toBe(true);
    expect(await upgradeLocalData(db, 'test')).toBe(0);
  });
});
