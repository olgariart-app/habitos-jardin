// Modelo de datos del MVP. Solo tipos: sin React, sin base de datos, sin navegador.
// Las reglas de frecuencia se completan y prueban en la Fase 3.

export type ISODate = string; // 'YYYY-MM-DD' (día local)
export type ISODateTime = string; // fecha y hora en formato ISO 8601

export type Category = {
  id: string;
  name: string;
  color: string;
  order: number;
  createdAt: ISODateTime;
};

export type Frequency =
  | { kind: 'daily' }
  | { kind: 'weekdays'; days: number[] } // 1 = lunes … 7 = domingo
  | { kind: 'timesPerWeek'; times: number } // antigua: ya no se ofrece; se convierte en daysPerWeek
  | { kind: 'daysPerWeek'; days: number }
  | { kind: 'timesPerMonth'; times: number }
  | { kind: 'everyNDays'; n: number };

export type Target = { amount: number; unit: string };

/** Regla que tuvo el hábito hasta un día (incluido). La regla actual es `frequency` + `target`. */
export type PastRule = { until: ISODate; frequency: Frequency; target: Target };

/** Pausa voluntaria: días desde `from` hasta `to` incluidos (`to` null = sigue en pausa). */
export type Pause = { from: ISODate; to: ISODate | null };

export type Habit = {
  id: string;
  name: string;
  description: string;
  categoryId: string | null;
  frequency: Frequency;
  target: Target; // p. ej. 1 vez, 30 minutos
  startDate: ISODate;
  pastRules: PastRule[]; // reglas anteriores, para que el pasado se calcule con la regla de entonces
  pauses: Pause[]; // los días en pausa no cuentan ni en estadísticas ni en rachas
  order: number;
  archivedAt: ISODateTime | null; // eliminar = archivar, para poder recuperarlo
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
};

/** Un registro por hábito y día: el id es `${habitId}:${date}`, así no hay duplicados. */
export type HabitLog = {
  id: string;
  habitId: string;
  date: ISODate;
  amount: number;
  updatedAt: ISODateTime;
};

// Los tipos del juego viven en su propio sistema (core/game); aquí solo se reúnen para la copia.
import type { GardenLayout, InventoryItem, LedgerEntry, OwnedItem, Plot, ProgressEntry, WorldState } from './game/types';
export type { GardenLayout, InventoryItem, LedgerEntry, OwnedItem, Plot, ProgressEntry, WorldState };

export type Setting = {
  key: string;
  value: unknown;
};

/** Todos los datos del usuario que se guardan en una copia de seguridad: hábitos y juego. */
export type AppData = {
  // Hábitos
  categories: Category[];
  habits: Habit[];
  logs: HabitLog[];
  // Ajustes generales de la app
  settings: Setting[];
  // Juego
  plots: Plot[];
  inventory: InventoryItem[];
  world: WorldState[];
  progress: ProgressEntry[];
  ledger: LedgerEntry[]; // registro de operaciones económicas (desde la estructura 4)
  layout: GardenLayout[]; // posición de la casa y las parcelas de cada zona (desde la estructura 5)
  collection: OwnedItem[]; // decoración y ropa compradas (desde la estructura 6)
};

export type TableName = keyof AppData;

/** Campo que identifica cada fila en cada tabla. */
export const TABLE_KEYS: Record<TableName, string> = {
  categories: 'id',
  habits: 'id',
  logs: 'id',
  plots: 'id',
  inventory: 'itemId',
  settings: 'key',
  world: 'id',
  progress: 'key',
  ledger: 'id',
  layout: 'sceneId',
  collection: 'itemId',
};

export const TABLE_NAMES = Object.keys(TABLE_KEYS) as TableName[];

export function emptyData(): AppData {
  return { categories: [], habits: [], logs: [], plots: [], inventory: [], settings: [], world: [], progress: [], ledger: [], layout: [], collection: [] };
}

/** Tablas de cada sistema. Los ajustes son de la app y van con los hábitos. */
export const HABIT_TABLES: TableName[] = ['categories', 'habits', 'logs', 'settings'];
export const GAME_TABLES: TableName[] = ['plots', 'inventory', 'world', 'progress', 'ledger', 'layout', 'collection'];

/** Tablas que tenía la estructura de datos hasta la versión 2 (antes de separar el juego). */
export const LEGACY_TABLES: TableName[] = ['categories', 'habits', 'logs', 'plots', 'inventory', 'settings'];

/** Tablas de la estructura 3 (juego sin registro de operaciones). */
export const SCHEMA3_TABLES: TableName[] = ['categories', 'habits', 'logs', 'plots', 'inventory', 'settings', 'world', 'progress'];

/** Tablas de la estructura 4 (juego sin distribución del jardín). */
export const SCHEMA4_TABLES: TableName[] = [...SCHEMA3_TABLES, 'ledger'];

/** Tablas de la estructura 5 (sin decoración comprada). */
export const SCHEMA5_TABLES: TableName[] = [...SCHEMA4_TABLES, 'layout'];

/** Tablas que existen en una copia según la versión de su estructura de datos. */
export function tablesInSchema(schemaVersion: number): TableName[] {
  if (schemaVersion < 3) return LEGACY_TABLES;
  if (schemaVersion === 3) return SCHEMA3_TABLES;
  if (schemaVersion === 4) return SCHEMA4_TABLES;
  if (schemaVersion === 5) return SCHEMA5_TABLES;
  return TABLE_NAMES;
}

/**
 * Tablas que una copia de esa versión puede sustituir al importarla o restaurarla.
 * Las copias anteriores a la versión 3 no tenían datos del juego: al importarlas,
 * el juego se queda como está.
 */
export function tablesOwnedBySchema(schemaVersion: number): TableName[] {
  if (schemaVersion < 3) return HABIT_TABLES;
  // Una copia de la estructura 3 no tenía registro de operaciones: no lo borra.
  if (schemaVersion === 3) return SCHEMA3_TABLES;
  // Una copia de la estructura 4 no tenía la distribución del jardín: no la borra.
  if (schemaVersion === 4) return SCHEMA4_TABLES;
  // Una copia de la estructura 5 no tenía la decoración comprada: no la borra.
  if (schemaVersion === 5) return SCHEMA5_TABLES;
  return TABLE_NAMES;
}
