// Base de datos local (IndexedDB, mediante Dexie). Es lo único que sabe dónde
// se guardan los datos; el resto de la app usa los repositorios y servicios.
import Dexie, { type Table } from 'dexie';
import type {
  Category,
  GardenLayout,
  OwnedItem,
  Habit,
  HabitLog,
  InventoryItem,
  LedgerEntry,
  Plot,
  ProgressEntry,
  Setting,
  TableName,
  WorldState,
} from '../core/types';
import { HABIT_TABLES, TABLE_NAMES } from '../core/types';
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
  world!: Table<WorldState, string>;
  progress!: Table<ProgressEntry, string>;
  ledger!: Table<LedgerEntry, string>;
  layout!: Table<GardenLayout, string>;
  collection!: Table<OwnedItem, string>;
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
    // Versión 2: tablas propias del juego (estado del mundo y progresión). Solo añade
    // tablas nuevas y vacías: las de hábitos y sus datos no cambian.
    this.version(2).stores({
      world: 'id',
      progress: 'key',
    });
    // Versión 3: registro de operaciones económicas del juego (tabla nueva y vacía). El saldo,
    // la capacidad del inventario y el regalo inicial van en «progress», que ya existía.
    this.version(3).stores({
      ledger: 'id, at, kind',
    });
    // Versión 4: distribución del jardín (dónde están la casa y las parcelas). Tabla nueva y
    // vacía: sin fila, cada zona usa su distribución de siempre.
    this.version(4).stores({
      layout: 'sceneId',
    });
    // Versión 5: decoración y ropa compradas en el bazar del pueblo (tabla nueva y vacía). Lo
    // colocado va en «layout» de cada zona; la cocina y el escaparate, en «progress».
    this.version(5).stores({
      collection: 'itemId',
    });
  }
}

/** Tablas con datos del usuario: todas van en la copia de seguridad (hábitos y juego). */
export const USER_TABLES: TableName[] = TABLE_NAMES;

/** Tablas que muestran el aviso «Guardado». El juego guarda a menudo y tendrá su propio aviso. */
const NOTICE_TABLES: TableName[] = HABIT_TABLES;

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
  for (const name of NOTICE_TABLES) {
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
