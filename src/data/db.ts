// Base de datos local (IndexedDB, mediante Dexie). Es lo único que sabe dónde
// se guardan los datos; el resto de la app usa los repositorios y servicios.
import Dexie, { type Table } from 'dexie';
import type { Category, Habit, HabitLog, InventoryItem, Plot, Setting, TableName } from '../core/types';
import type { Backup } from '../core/backup/format';

/** Datos internos del dispositivo que NO van en la copia (fechas de copias, etc.). */
export type MetaEntry = { key: string; value: unknown };

/** Instantánea interna para poder deshacer (importaciones, cambios de estructura, copia diaria). */
export type Snapshot = {
  id?: number;
  createdAt: string;
  reason: 'diaria' | 'antes-de-importar' | 'antes-de-restaurar' | 'antes-de-borrar' | 'antes-de-actualizar';
  fingerprint: string;
  backup: Backup;
};

export class AppDB extends Dexie {
  categories!: Table<Category, string>;
  habits!: Table<Habit, string>;
  logs!: Table<HabitLog, string>;
  plots!: Table<Plot, string>;
  inventory!: Table<InventoryItem, string>;
  settings!: Table<Setting, string>;
  meta!: Table<MetaEntry, string>;
  snapshots!: Table<Snapshot, number>;

  constructor(name = 'habitos-jardin') {
    super(name);
    // Versión 1 de la estructura. Los cambios futuros se añaden como version(2)…,
    // con su migración, y nunca se modifica una versión ya publicada.
    this.version(1).stores({
      categories: 'id, order',
      habits: 'id, categoryId, archivedAt, order',
      logs: 'id, habitId, date, [habitId+date]',
      plots: 'id',
      inventory: 'itemId',
      settings: 'key',
      meta: 'key',
      snapshots: '++id, createdAt, reason',
    });
  }
}

export const USER_TABLES: TableName[] = ['categories', 'habits', 'logs', 'plots', 'inventory', 'settings'];

// --- Aviso de guardado automático ---------------------------------------------
type Listener = (at: Date) => void;
const listeners = new Set<Listener>();

export function onSaved(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

let pending: ReturnType<typeof setTimeout> | null = null;
/**
 * Se llama dentro de la transacción de Dexie: se aplaza con setTimeout para avisar
 * fuera de ella (y una sola vez aunque se hayan escrito muchas filas seguidas).
 */
function notifySaved() {
  if (pending) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = null;
    const at = new Date();
    listeners.forEach((l) => l(at));
  }, 120);
}

/** Engancha el aviso «Guardado» a cada escritura confirmada en las tablas del usuario. */
function watchWrites(db: AppDB) {
  for (const name of USER_TABLES) {
    const table = db.table(name);
    table.hook('creating', function () {
      this.onsuccess = notifySaved;
    });
    table.hook('updating', function () {
      this.onsuccess = notifySaved;
    });
    table.hook('deleting', function () {
      this.onsuccess = notifySaved;
    });
  }
}

let instance: AppDB | null = null;

export function getDB(): AppDB {
  if (!instance) {
    instance = new AppDB();
    watchWrites(instance);
  }
  return instance;
}

/** Solo para tests: usar una base de datos con otro nombre. */
export function createDB(name: string): AppDB {
  const db = new AppDB(name);
  watchWrites(db);
  return db;
}
