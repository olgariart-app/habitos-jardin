// Hábitos, categorías y registros en la base de datos.
import { useLiveQuery } from 'dexie-react-hooks';
import type { Category, Frequency, Habit, HabitLog, ISODate, Target } from '../core/types';
import { CATEGORY_COLORS } from '../core/habits/categories';
import { addDays, compareDays, localDay } from '../core/habits/dates';
import { openPause, periodOf, segmentsOf } from '../core/habits/progress';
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
  const h: Habit = {
    ...i,
    name: i.name.trim(),
    description: i.description.trim(),
    id: newId(),
    order,
    archivedAt: null,
    pastRules: [],
    pauses: [],
    createdAt: t,
    updatedAt: t,
  };
  await db.habits.add(h);
  await markFirstData(db);
  return h.id;
}

const sameRule = (a: Frequency, b: Frequency, ta: Target, tb: Target) =>
  JSON.stringify(a) === JSON.stringify(b) && ta.amount === tb.amount && ta.unit === tb.unit;

/**
 * Calcula las reglas anteriores al cambiar la frecuencia o el objetivo. La regla nueva
 * se aplica desde el inicio del periodo actual (la semana o el mes en curso, o desde hoy
 * en los diarios y los de cada N días); los periodos anteriores conservan la regla de entonces.
 */
export function rulesAfterEdit(h: Habit, i: HabitInput, today: ISODate, weekStartsOn: 1 | 7): Habit['pastRules'] {
  const kept = { ...h, startDate: i.startDate };
  if (sameRule(h.frequency, i.frequency, h.target, i.target)) return segmentsOf(kept).slice(0, -1).map(toRule);
  const probe: Habit = { ...kept, frequency: i.frequency, target: i.target, pastRules: [] };
  let from = i.frequency.kind === 'everyNDays' ? today : periodOf(probe, today, weekStartsOn).start;
  if (compareDays(from, today) > 0) from = today;
  if (compareDays(from, i.startDate) <= 0) return []; // el hábito empezó en este periodo: no hay pasado que conservar
  const until = addDays(from, -1);
  return segmentsOf(kept)
    .filter((sg) => compareDays(sg.start, until) <= 0)
    .map((sg) => ({ until: sg.end && compareDays(sg.end, until) < 0 ? sg.end : until, frequency: sg.frequency, target: sg.target }));
}
const toRule = (sg: ReturnType<typeof segmentsOf>[number]) => ({ until: sg.end!, frequency: sg.frequency, target: sg.target });

export async function updateHabit(id: string, i: HabitInput, db = getDB(), weekStartsOn: 1 | 7 = 1, today = localDay()): Promise<void> {
  const err = validateHabit(i);
  if (err) throw new Error(err);
  const h = await db.habits.get(id);
  if (!h) throw new Error('Este hábito ya no existe.');
  const pastRules = rulesAfterEdit(h, i, today, weekStartsOn);
  await db.habits.update(id, { ...i, name: i.name.trim(), description: i.description.trim(), pastRules, updatedAt: nowIso() });
}

/** Pausa desde hoy: los días en pausa no cuentan ni en estadísticas ni en rachas. */
export async function pauseHabit(id: string, db = getDB(), today = localDay()): Promise<void> {
  const h = await db.habits.get(id);
  if (!h || openPause(h)) return;
  await db.habits.update(id, { pauses: [...(h.pauses ?? []), { from: today, to: null }], updatedAt: nowIso() });
}

/** Reanuda desde hoy. Si la pausa empezó hoy mismo, se anula sin dejar rastro. */
export async function resumeHabit(id: string, db = getDB(), today = localDay()): Promise<void> {
  const h = await db.habits.get(id);
  if (!h) return;
  await db.habits.update(id, { pauses: closePauses(h, today), updatedAt: nowIso() });
}

function closePauses(h: Habit, today: ISODate): Habit['pauses'] {
  const until = addDays(today, -1);
  return (h.pauses ?? []).map((p) => (p.to === null ? { ...p, to: until } : p)).filter((p) => compareDays(p.to!, p.from) >= 0);
}

/** «Eliminar» = archivar: deja de aparecer, pero conserva su historial y se puede recuperar. */
export async function archiveHabit(id: string, db = getDB()): Promise<void> {
  await db.habits.update(id, { archivedAt: nowIso(), updatedAt: nowIso() });
}

/** Recuperar: el tiempo que estuvo archivado queda como pausa (no cuenta como fallo). */
export async function restoreHabit(id: string, db = getDB(), today = localDay()): Promise<void> {
  const h = await db.habits.get(id);
  if (!h) return;
  const pauses = closePauses(h, today);
  if (h.archivedAt) {
    const from = localDay(new Date(h.archivedAt));
    const to = addDays(today, -1);
    if (compareDays(to, from) >= 0) pauses.push({ from, to });
  }
  await db.habits.update(id, { archivedAt: null, pauses, updatedAt: nowIso() });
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

export async function createCategory(name: string, db = getDB(), color?: string): Promise<string> {
  const clean = name.trim();
  if (!clean) throw new Error('Escribe un nombre para la categoría.');
  const all = await db.categories.toArray();
  if (all.some((c) => c.name.toLowerCase() === clean.toLowerCase())) throw new Error('Ya existe esa categoría.');
  const c: Category = {
    id: newId(),
    name: clean,
    color: color ?? CATEGORY_COLORS[all.length % CATEGORY_COLORS.length],
    order: all.length,
    createdAt: nowIso(),
  };
  await db.categories.add(c);
  await markFirstData(db);
  return c.id;
}

export async function renameCategory(id: string, name: string, db = getDB()): Promise<void> {
  const clean = name.trim();
  if (!clean) throw new Error('Escribe un nombre para la categoría.');
  const all = await db.categories.toArray();
  if (all.some((c) => c.id !== id && c.name.toLowerCase() === clean.toLowerCase())) throw new Error('Ya existe esa categoría.');
  await db.categories.update(id, { name: clean });
}

export async function recolorCategory(id: string, color: string, db = getDB()): Promise<void> {
  await db.categories.update(id, { color });
}

/**
 * Borra la categoría. Sus hábitos pasan a `moveTo` (otra categoría) o quedan
 * «Sin categoría» si es null. Nunca se borra un hábito.
 */
export async function deleteCategory(id: string, db = getDB(), moveTo: string | null = null): Promise<void> {
  if (moveTo === id) throw new Error('Elige otra categoría.');
  await db.transaction('rw', db.categories, db.habits, async () => {
    if (moveTo && !(await db.categories.get(moveTo))) throw new Error('Esa categoría ya no existe.');
    await db.habits.where('categoryId').equals(id).modify({ categoryId: moveTo, updatedAt: nowIso() });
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
