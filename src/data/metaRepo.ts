// Datos internos del dispositivo (no viajan en la copia de seguridad).
import type { AppDB } from './db';

export type MetaKey = 'lastExportAt' | 'lastImportAt' | 'lastDailySnapshotAt' | 'firstDataAt' | 'defaultCategoriesV1';

export async function getMeta<T = unknown>(db: AppDB, key: MetaKey): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(db: AppDB, key: MetaKey, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}
