// Estado general que comparten las pantallas: ajustes, copias y avisos.
// Conecta la interfaz con la capa de datos; la interfaz no toca la base de datos.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { isBackupDue } from '../core/backup/reminder';
import type { BackupCounts } from '../core/backup/format';
import { getDB, onSaved } from '../data/db';
import { currentFingerprint, dailySnapshotIfNeeded, hasUserData, readAllData } from '../data/backupService';
import { getMeta, setMeta } from '../data/metaRepo';
import { ensureDefaultCategories, upgradeLocalData } from '../data/upgradeService';
import { DEFAULT_SETTINGS, getSettings, type Settings } from '../data/settingsRepo';
import { requestPersistentStorage } from '../platform/files';

declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;
export const APP_VERSION = __APP_VERSION__;
export const BUILD_TIME = __BUILD_TIME__;

export type AppStatus = {
  loaded: boolean;
  settings: Settings;
  hasData: boolean;
  counts: BackupCounts | null;
  fingerprint: string | null;
  lastExportAt: string | null;
  backupDue: boolean;
  persisted: boolean | null;
  lastSavedAt: Date | null;
};

let status: AppStatus = {
  loaded: false,
  settings: DEFAULT_SETTINGS,
  hasData: false,
  counts: null,
  fingerprint: null,
  lastExportAt: null,
  backupDue: false,
  persisted: null,
  lastSavedAt: null,
};
const listeners = new Set<() => void>();
function set(patch: Partial<AppStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

export async function refreshStatus(): Promise<void> {
  const db = getDB();
  const [settings, hasData, lastExportAt, firstDataAt, data] = await Promise.all([
    getSettings(db),
    hasUserData(db),
    getMeta<string>(db, 'lastExportAt'),
    getMeta<string>(db, 'firstDataAt'),
    readAllData(db),
  ]);
  const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])) as BackupCounts;
  set({
    loaded: true,
    settings,
    hasData,
    counts,
    fingerprint: hasData ? await currentFingerprint(db) : null,
    lastExportAt: lastExportAt ?? null,
    backupDue: isBackupDue({
      lastExportAt: lastExportAt ?? null,
      firstDataAt: firstDataAt ?? null,
      reminderDays: settings.backupReminderDays,
      // Las categorías de serie no cuentan: el aviso empieza cuando hay hábitos o registros.
      hasData: counts.habits + counts.logs > 0,
      now: new Date(),
    }),
  });
}

let started = false;
/** Tareas al abrir la app: copia interna diaria, permiso de almacenamiento y estado. */
export async function startup(): Promise<void> {
  if (started) return;
  started = true;
  const db = getDB();
  onSaved((at) => {
    set({ lastSavedAt: at });
    void refreshStatus();
  });
  await upgradeLocalData(db, APP_VERSION).catch(() => 0);
  await ensureDefaultCategories(db).catch(() => undefined);
  if ((await db.habits.count()) > 0 && !(await getMeta(db, 'firstDataAt'))) {
    await setMeta(db, 'firstDataAt', new Date().toISOString());
  }
  await dailySnapshotIfNeeded(db, APP_VERSION).catch(() => false);
  await refreshStatus();
  set({ persisted: await requestPersistentStorage().catch(() => null) });
}

export function useAppStatus(): AppStatus {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
  useEffect(() => {
    void startup();
  }, []);
  return s;
}

export function useRefresh() {
  return useCallback(() => refreshStatus(), []);
}
