// Copias de seguridad sobre la base de datos: exportar, importar, instantáneas y borrado.
import { buildBackup, fingerprint, migrate, type Backup } from '../core/backup/format';
import { emptyData, tablesOwnedBySchema, type AppData, type TableName } from '../core/types';
import { USER_TABLES, type AppDB, type Snapshot } from './db';
import { getMeta, setMeta } from './metaRepo';

export const MAX_DAILY_SNAPSHOTS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function readAllData(db: AppDB): Promise<AppData> {
  const data = emptyData();
  await db.transaction('r', USER_TABLES, async () => {
    for (const t of USER_TABLES) (data[t] as unknown) = await db.table(t).toArray();
  });
  return data;
}

export async function hasUserData(db: AppDB): Promise<boolean> {
  for (const t of USER_TABLES) if ((await db.table(t).count()) > 0) return true;
  return false;
}

/** Huella de los datos actuales; con `tables`, solo de esas tablas (p. ej. lo que se ha importado). */
export async function currentFingerprint(db: AppDB, tables?: TableName[]): Promise<string> {
  return fingerprint(await readAllData(db), tables);
}

/** Crea la copia que se exportará. Marca la fecha de la última copia al confirmarse. */
export async function createBackup(db: AppDB, appVersion: string, now = new Date()): Promise<Backup> {
  return buildBackup(await readAllData(db), appVersion, now.toISOString());
}

export async function markExported(db: AppDB, at = new Date()): Promise<void> {
  await setMeta(db, 'lastExportAt', at.toISOString());
}

/** Indicadores que nunca vuelven atrás al importar o restaurar (p. ej. el regalo inicial ya entregado). */
const ONE_WAY_FLAGS = ['regalo-inicial'];

/** Solo para las pruebas: hace fallar la importación a mitad de camino. */
export const importFaults = { failAfterTable: null as TableName | null };

async function replaceAll(db: AppDB, data: AppData, tables: TableName[] = USER_TABLES, keepFlags = false): Promise<void> {
  // Una sola transacción: o se reemplaza todo, o no cambia nada. Las tablas fuera de
  // `tables` no se tocan (p. ej. el juego al importar una copia antigua).
  await db.transaction('rw', USER_TABLES, async () => {
    const flags = keepFlags && tables.includes('progress') ? (await db.progress.bulkGet(ONE_WAY_FLAGS)).filter((f) => f?.value) : [];
    for (const t of tables) {
      await db.table(t).clear();
      if (data[t].length) await db.table(t).bulkAdd(data[t] as unknown[]);
      if (importFaults.failAfterTable === t) throw new Error('Fallo simulado durante la importación');
    }
    for (const f of flags) if (f && !(await db.progress.get(f.key))?.value) await db.progress.put(f);
  });
}

export async function takeSnapshot(db: AppDB, reason: Snapshot['reason'], appVersion: string, now = new Date()): Promise<Snapshot> {
  const backup = await createBackup(db, appVersion, now);
  const snap: Snapshot = { createdAt: now.toISOString(), reason, fingerprint: await fingerprint(backup.data), backup };
  snap.id = await db.snapshots.add(snap);
  return snap;
}

export async function listSnapshots(db: AppDB): Promise<Snapshot[]> {
  return db.snapshots.orderBy('createdAt').reverse().toArray();
}

/** Copia interna diaria (como máximo una al día) y se conservan las 7 últimas. */
export async function dailySnapshotIfNeeded(db: AppDB, appVersion: string, now = new Date()): Promise<boolean> {
  if (!(await hasUserData(db))) return false;
  const last = (await getMeta<string>(db, 'lastDailySnapshotAt')) ?? null;
  if (last && now.getTime() - Date.parse(last) < DAY_MS) return false;
  await takeSnapshot(db, 'diaria', appVersion, now);
  await setMeta(db, 'lastDailySnapshotAt', now.toISOString());
  const daily = await db.snapshots.where('reason').equals('diaria').sortBy('createdAt');
  const extra = daily.length - MAX_DAILY_SNAPSHOTS;
  if (extra > 0) await db.snapshots.bulkDelete(daily.slice(0, extra).map((s) => s.id!));
  // Las instantáneas de otros tipos se conservan 30 días.
  const cutoff = new Date(now.getTime() - 30 * DAY_MS).toISOString();
  const old = await db.snapshots
    .where('createdAt')
    .below(cutoff)
    .filter((s) => s.reason !== 'diaria')
    .primaryKeys();
  if (old.length) await db.snapshots.bulkDelete(old);
  return true;
}

/**
 * Importa una copia ya comprobada (validateBackup). Antes guarda una instantánea
 * para poder deshacer. Devuelve la instantánea creada.
 */
export async function importBackup(db: AppDB, backup: Backup, appVersion: string): Promise<Snapshot> {
  const undo = await takeSnapshot(db, 'antes-de-importar', appVersion);
  await replaceAll(db, backup.data, backup.scope ?? USER_TABLES, true);
  await setMeta(db, 'lastImportAt', new Date().toISOString());
  if (!(await getMeta(db, 'firstDataAt'))) await setMeta(db, 'firstDataAt', new Date().toISOString());
  return undo;
}

export async function restoreSnapshot(db: AppDB, id: number, appVersion: string): Promise<void> {
  const snap = await db.snapshots.get(id);
  if (!snap) throw new Error('Ese punto de restauración ya no existe.');
  await takeSnapshot(db, 'antes-de-restaurar', appVersion);
  // Un punto guardado con una versión anterior se adapta a la estructura actual.
  const from = snap.backup.schemaVersion ?? 1;
  await replaceAll(db, migrate(snap.backup.data, from), tablesOwnedBySchema(from), true);
}

/** Borra todos los datos del usuario. Guarda antes una instantánea para poder deshacerlo. */
export async function deleteAllData(db: AppDB, appVersion: string): Promise<Snapshot> {
  const undo = await takeSnapshot(db, 'antes-de-borrar', appVersion);
  await replaceAll(db, emptyData());
  return undo;
}
