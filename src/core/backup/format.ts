// Formato del archivo de copia de seguridad: crear, comprobar y resumir.
// Lógica pura: no lee ni escribe en la base de datos.
import { upgradeHabit } from '../habits/upgrade';
import {
  LEGACY_TABLES,
  TABLE_KEYS,
  TABLE_NAMES,
  emptyData,
  tablesInSchema,
  tablesOwnedBySchema,
  type AppData,
  type ISODateTime,
  type TableName,
} from '../types';

export const BACKUP_FORMAT = 'habitos-jardin-backup';
export const BACKUP_FORMAT_VERSION = 1;
/** Versión de la estructura de datos. Sube cuando cambian las tablas. */
export const SCHEMA_VERSION = 6; // 3: tablas propias del juego (mundo y progresión); 4: registro de operaciones; 5: distribución del jardín; 6: decoración comprada

export type BackupCounts = Record<TableName, number>;

export type Backup = {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  appVersion: string;
  exportedAt: ISODateTime;
  counts: BackupCounts;
  checksum: string; // 'sha256:<hex>' de los datos
  data: AppData;
  /**
   * Solo en memoria, nunca en el archivo: tablas que esta copia sustituye al importarla.
   * Una copia antigua (sin datos del juego) no toca las tablas del juego.
   */
  scope?: TableName[];
};

export type BackupSummary = {
  exportedAt: ISODateTime;
  appVersion: string;
  counts: BackupCounts;
  firstLogDate: string | null;
  lastLogDate: string | null;
  fingerprint: string; // huella de las tablas que se importan (scope)
  scope: TableName[];
};

export type ValidationResult = { ok: true; backup: Backup; summary: BackupSummary } | { ok: false; error: string };

/** JSON con las claves ordenadas: el mismo contenido produce siempre el mismo texto. */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',')}}`;
}

/**
 * Ordena las filas de cada tabla por su clave, para que el orden no afecte a la huella.
 * Con `tables` solo incluye esas tablas (las copias antiguas tienen menos tablas y su
 * suma de control se calculó solo con ellas).
 */
export function normalizeData(data: AppData, tables: TableName[] = TABLE_NAMES): AppData {
  const out = emptyData();
  for (const t of TABLE_NAMES) {
    if (!tables.includes(t)) {
      delete (out as Partial<AppData>)[t];
      continue;
    }
    const key = TABLE_KEYS[t];
    const rows = [...((data[t] ?? []) as unknown as Record<string, unknown>[])];
    rows.sort((a, b) => String(a[key]).localeCompare(String(b[key])));
    (out[t] as unknown) = rows;
  }
  return out;
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function countsOf(data: AppData): BackupCounts {
  return Object.fromEntries(TABLE_NAMES.map((t) => [t, data[t].length])) as BackupCounts;
}

async function checksumOf(schemaVersion: number, data: AppData): Promise<string> {
  return `sha256:${await sha256Hex(canonicalStringify({ schemaVersion, data: normalizeData(data, tablesInSchema(schemaVersion)) }))}`;
}

/**
 * Huella corta de los datos: si dos huellas coinciden, los datos son idénticos.
 * Por defecto: las tablas de siempre y las nuevas del juego solo si tienen algo (así la
 * huella de quien no ha usado el juego no cambia con esta versión). Con `tables` (parte de
 * las tablas), solo esas: sirve para comprobar una importación de una copia antigua.
 */
export async function fingerprint(data: AppData, tables?: TableName[]): Promise<string> {
  const all = !tables || TABLE_NAMES.every((t) => tables.includes(t));
  const use = !all ? tables : TABLE_NAMES.filter((t) => LEGACY_TABLES.includes(t) || (data[t]?.length ?? 0) > 0);
  return (await sha256Hex(canonicalStringify(normalizeData(data, use)))).slice(0, 12);
}

export async function buildBackup(data: AppData, appVersion: string, exportedAt: ISODateTime): Promise<Backup> {
  const normalized = normalizeData(data);
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    appVersion,
    exportedAt,
    counts: countsOf(normalized),
    checksum: await checksumOf(SCHEMA_VERSION, normalized),
    data: normalized,
  };
}

export function backupFileName(exportedAt: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const d = exportedAt;
  return `habitos-jardin-copia-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

/**
 * Migraciones entre versiones de la estructura de datos.
 * migrations[n] convierte datos de la versión n a la n + 1.
 */
const migrations: Record<number, (data: AppData) => AppData> = {
  // 1 → 2: los hábitos guardan reglas anteriores y pausas; «veces por semana» pasa a «días por semana».
  1: (data) => ({ ...data, habits: data.habits.map(upgradeHabit) }),
  // 2 → 3: tablas propias del juego (vacías) y escenario de cada parcela.
  2: (data) => ({
    ...data,
    plots: (data.plots ?? []).map((p) => ({ sceneId: 'jardin', ...p })),
    inventory: data.inventory ?? [],
    world: data.world ?? [],
    progress: data.progress ?? [],
  }),
  // 3 → 4: registro de operaciones económicas (vacío).
  3: (data) => ({ ...data, ledger: data.ledger ?? [] }),
  // 4 → 5: distribución del jardín (vacía = la de siempre).
  4: (data) => ({ ...data, layout: data.layout ?? [] }),
  // 5 → 6: decoración y ropa compradas (vacía).
  5: (data) => ({ ...data, collection: data.collection ?? [] }),
};

export function migrate(data: AppData, fromVersion: number): AppData {
  let out = data;
  for (let v = fromVersion; v < SCHEMA_VERSION; v++) {
    const step = migrations[v];
    if (!step) throw new Error(`Falta la migración de la versión ${v} a la ${v + 1}`);
    out = step(out);
  }
  return out;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Comprueba un archivo de copia antes de importarlo. No modifica nada. */
export async function validateBackup(text: string): Promise<ValidationResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El archivo no es una copia de seguridad válida (no se puede leer).' };
  }
  if (!isObject(parsed) || parsed.format !== BACKUP_FORMAT) {
    return { ok: false, error: 'Este archivo no es una copia de seguridad de esta app.' };
  }
  const { formatVersion, schemaVersion, data } = parsed;
  if (typeof formatVersion !== 'number' || formatVersion > BACKUP_FORMAT_VERSION) {
    return { ok: false, error: 'La copia es de una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.' };
  }
  if (typeof schemaVersion !== 'number' || schemaVersion < 1 || schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'La versión de los datos de la copia no es compatible.' };
  }
  if (!isObject(data)) return { ok: false, error: 'La copia está incompleta: faltan los datos.' };

  for (const t of tablesInSchema(schemaVersion)) {
    const rows = data[t];
    if (!Array.isArray(rows)) return { ok: false, error: `La copia está incompleta: falta la tabla «${t}».` };
    const key = TABLE_KEYS[t];
    const seen = new Set<string>();
    for (const r of rows) {
      if (!isObject(r) || (typeof r[key] !== 'string' && typeof r[key] !== 'number')) {
        return { ok: false, error: `La copia tiene una fila dañada en «${t}».` };
      }
      const k = String(r[key]);
      if (seen.has(k)) return { ok: false, error: `La copia tiene filas duplicadas en «${t}».` };
      seen.add(k);
    }
  }

  const typed = data as unknown as AppData;
  if (parsed.checksum !== (await checksumOf(schemaVersion, typed))) {
    return {
      ok: false,
      error: 'La copia está dañada o ha sido modificada (la suma de control no coincide). No se ha importado nada.',
    };
  }

  let current: AppData;
  const scope = tablesOwnedBySchema(schemaVersion);
  try {
    current = normalizeData(migrate(typed, schemaVersion));
  } catch (e) {
    return { ok: false, error: `No se pudo actualizar la copia: ${(e as Error).message}` };
  }

  const backup: Backup = {
    format: BACKUP_FORMAT,
    formatVersion,
    schemaVersion: SCHEMA_VERSION,
    appVersion: String(parsed.appVersion ?? 'desconocida'),
    exportedAt: String(parsed.exportedAt ?? ''),
    counts: countsOf(current),
    checksum: await checksumOf(SCHEMA_VERSION, current),
    data: current,
    scope,
  };
  const dates = current.logs.map((l) => l.date).sort();
  return {
    ok: true,
    backup,
    summary: {
      exportedAt: backup.exportedAt,
      appVersion: backup.appVersion,
      counts: backup.counts,
      firstLogDate: dates[0] ?? null,
      lastLogDate: dates.at(-1) ?? null,
      fingerprint: await fingerprint(current, scope),
      scope,
    },
  };
}
