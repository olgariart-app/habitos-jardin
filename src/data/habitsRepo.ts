// Hábitos, categorías y registros en la base de datos.
import { useLiveQuery } from 'dexie-react-hooks';
import type { Category, Habit, HabitLog, ISODate } from '../core/types';
import { getDB, type AppDB } from './db';
import { getMeta, setMeta } from './metaRepo';
import { takeSnapshot } from './backupService';

const nowIso = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

async function markFirstData(db: AppDB) {
  if (!(await getMeta(db, 'firstDataAt'))) await setMeta(db, 'firstDataAt', nowIso());
}

// --- Hábitos -------------------------------------------------------------------

export type HabitInput = Pick<Habit, 'name' | 'description' | 'categoryId' | 'frequency' | 'target' | 'startDate'>;

export function validateHabit(i: HabitInput): string | null {
  if (!i.name.trim()) return 'Ponle un nombre al hábito.';
  if (!(i.target.amount >= 1)) return 'El objetivo debe ser al menos 1.';
  if (!i.target.unit.trim()) return 'Indica la unidad (veces, minutos, páginas…).';
  const f = i.frequency;
  if (f.kind === 'weekdays' && f.days.length === 0) return 'Elige al menos un día de la semana.';
  if (f.kind === 'timesPerWeek' && !(f.times >= 1 && f.times <= 21)) return 'Entre 1 y 21 veces por semana.';
  if (f.kind === 'daysPerWeek' && !(f.days >= 1 && f.days <= 7)) return 'Entre 1 y 7 días por semana.';
  if (f.kind === 'timesPerMonth' && !(f.times >= 1 && f.times <= 100)) return 'Entre 1 y 100 veces al mes.';
  if (f.kind === 'everyNDays' && !(f.n >= 2 && f.n <= 365)) return 'Entre 2 y 365 días.';
  if (!/^\d{4}-\d\d-\d\d$/.test(i.startDate)) return 'Fecha de inicio no válida.';
  return null;
}

export async function createHabit(i: HabitInput, db = getDB()): Promise<string> {
  const err = validateHabit(i);
  if (err) throw new Error(err);
  const order = (await db.habits.count()) + 1;
  const t = nowIso();
  const h: Habit = { ...i, name: i.name.trim(), description: i.description.trim(), id: newId(), order, archivedAt: null, createdAt: t, updatedAt: t };
  await db.habits.add(h);
  await markFirstData(db);
  return h.id;
}

export async function updateHabit(id: string, i: HabitInput, db = getDB()): Promise<void> {
  const err = validateHabit(i);
  if (err) throw new Error(err);
  await db.habits.update(id, { ...i, name: i.name.trim(), description: i.description.trim(), updatedAt: nowIso() });
}

/** «Eliminar» = archivar: deja de aparecer, pero conserva su historial y se puede recuperar. */
export async function archiveHabit(id: string, db = getDB()): Promise<void> {
  await db.habits.update(id, { archivedAt: nowIso(), updatedAt: nowIso() });
}

export async function restoreHabit(id: string, db = getDB()): Promise<void> {
  await db.habits.update(id, { archivedAt: null, updatedAt: nowIso() });
}

/** Borrado definitivo (solo desde archivados). Antes guarda un punto de restauración. */
export async function deleteHabitForever(id: string, appVersion: string, db = getDB()): Promise<void> {
  await takeSnapshot(db, 'antes-de-borrar', appVersion);
  await db.transaction('rw', db.habits, db.logs, async () => {
    await db.logs.where('habitId').equals(id).delete();
    await db.habits.delete(id);
  });
}

// --- Registros -----------------------------------------------------------------

/** Fija la cantidad de un día. 0 borra el registro. Nunca crea duplicados. */
export async function setLog(habitId: string, date: ISODate, amount: number, db = getDB()): Promise<void> {
  const id = `${habitId}:${date}`;
  const value = Math.max(0, Math.round(amount * 100) / 100);
  if (value === 0) await db.logs.delete(id);
  else await db.logs.put({ id, habitId, date, amount: value, updatedAt: nowIso() });
  await markFirstData(db);
}

// --- Categorías ----------------------------------------------------------------

export const CATEGORY_COLORS = ['#7f9a6e', '#b5684a', '#c9a66b', '#8a9bb0', '#a5809a', '#6f8f86'];

export async function createCategory(name: string, db = getDB()): Promise<string> {
  const clean = name.trim();
  if (!clean) throw new Error('Escribe un nombre para la categoría.');
  const all = await db.categories.toArray();
  if (all.some((c) => c.name.toLowerCase() === clean.toLowerCase())) throw new Error('Ya existe esa categoría.');
  const c: Category = { id: newId(), name: clean, color: CATEGORY_COLORS[all.length % CATEGORY_COLORS.length], order: all.length, createdAt: nowIso() };
  await db.categories.add(c);
  await markFirstData(db);
  return c.id;
}

export async function renameCategory(id: string, name: string, db = getDB()): Promise<void> {
  if (!name.trim()) throw new Error('Escribe un nombre para la categoría.');
  await db.categories.update(id, { name: name.trim() });
}

/** Borra la categoría; sus hábitos quedan «Sin categoría». */
export async function deleteCategory(id: string, db = getDB()): Promise<void> {
  await db.transaction('rw', db.categories, db.habits, async () => {
    await db.habits.where('categoryId').equals(id).modify({ categoryId: null });
    await db.categories.delete(id);
  });
}

// --- Lecturas en vivo para la interfaz -----------------------------------------

export function useHabits(): Habit[] | undefined {
  return useLiveQuery(() => getDB().habits.orderBy('order').toArray(), []);
}

export function useCategories(): Category[] | undefined {
  return useLiveQuery(() => getDB().categories.orderBy('order').toArray(), []);
}

export function useLogs(): HabitLog[] | undefined {
  return useLiveQuery(() => getDB().logs.toArray(), []);
}
