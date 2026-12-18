// Cuándo recordar que hay que hacer una copia de seguridad. Lógica pura.

export const DEFAULT_REMINDER_DAYS = 7;
export const REMINDER_OPTIONS = [3, 7, 14, 30] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Días completos transcurridos desde una fecha ISO; null si nunca. */
export function daysSince(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY_MS));
}

export type ReminderInput = {
  lastExportAt: string | null;
  firstDataAt: string | null; // cuándo se guardó el primer dato del usuario
  reminderDays: number;
  hasData: boolean;
  now: Date;
};

/**
 * Hay que avisar si hay datos y han pasado más días de los configurados desde la
 * última copia. Si nunca se ha hecho una, se cuenta desde el primer dato guardado.
 */
export function isBackupDue(i: ReminderInput): boolean {
  if (!i.hasData) return false;
  const since = daysSince(i.lastExportAt ?? i.firstDataAt, i.now);
  if (since === null) return true;
  return since >= i.reminderDays;
}
