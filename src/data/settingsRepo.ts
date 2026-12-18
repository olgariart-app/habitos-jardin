// Preferencias del usuario (sí viajan en la copia de seguridad).
import { DEFAULT_REMINDER_DAYS } from '../core/backup/reminder';
import type { AppDB } from './db';
import { getMeta, setMeta } from './metaRepo';

export type Settings = {
  userName: string;
  weekStartsOn: 1 | 7; // 1 = lunes, 7 = domingo
  backupReminderDays: number;
  theme: 'calido'; // preparado para más temas en el futuro
};

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  weekStartsOn: 1,
  backupReminderDays: DEFAULT_REMINDER_DAYS,
  theme: 'calido',
};

export async function getSettings(db: AppDB): Promise<Settings> {
  const rows = await db.settings.toArray();
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in out) (out as Record<string, unknown>)[r.key] = r.value;
  return out;
}

export async function setSetting<K extends keyof Settings>(db: AppDB, key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value });
  if (!(await getMeta(db, 'firstDataAt'))) await setMeta(db, 'firstDataAt', new Date().toISOString());
}
