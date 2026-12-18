import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateBackup } from '../src/core/backup/format';
import { createDB, onSaved, type AppDB } from '../src/data/db';
import {
  MAX_DAILY_SNAPSHOTS,
  createBackup,
  currentFingerprint,
  dailySnapshotIfNeeded,
  deleteAllData,
  importBackup,
  listSnapshots,
  readAllData,
  restoreSnapshot,
} from '../src/data/backupService';
import { loadTestData } from '../src/data/testData';
import { getSettings, setSetting } from '../src/data/settingsRepo';

let db: AppDB;
let n = 0;
beforeEach(async () => {
  db = createDB(`test-${++n}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

describe('ida y vuelta completa', () => {
  it('exportar → borrar todo → importar devuelve exactamente los mismos datos', async () => {
    await loadTestData(db, 7);
    const before = await readAllData(db);
    const fpBefore = await currentFingerprint(db);

    const text = JSON.stringify(await createBackup(db, '0.2.0'));
    await deleteAllData(db, '0.2.0');
    expect((await readAllData(db)).logs).toHaveLength(0);

    const v = await validateBackup(text);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.summary.fingerprint).toBe(fpBefore);
    await importBackup(db, v.backup, '0.2.0');

    expect(await currentFingerprint(db)).toBe(fpBefore);
    const after = await readAllData(db);
    for (const t of Object.keys(before) as (keyof typeof before)[]) {
      const key = t === 'inventory' ? 'itemId' : t === 'settings' ? 'key' : 'id';
      const sort = (rows: Record<string, unknown>[]) => [...rows].sort((a, b) => String(a[key]).localeCompare(String(b[key])));
      expect(sort(after[t] as never)).toEqual(sort(before[t] as never));
    }
  });

  it('los datos sobreviven a cerrar y reabrir la base de datos', async () => {
    await loadTestData(db, 3);
    const fp = await currentFingerprint(db);
    db.close();
    const reopened = createDB(db.name);
    await reopened.open();
    expect(await currentFingerprint(reopened)).toBe(fp);
    reopened.close();
    db = createDB(db.name);
  });

  it('importar en un dispositivo con otros datos los reemplaza por completo', async () => {
    await loadTestData(db, 1);
    const text = JSON.stringify(await createBackup(db, '0.2.0'));
    const fp = await currentFingerprint(db);
    await loadTestData(db, 999); // datos distintos
    expect(await currentFingerprint(db)).not.toBe(fp);
    const v = await validateBackup(text);
    if (!v.ok) throw new Error(v.error);
    await importBackup(db, v.backup, '0.2.0');
    expect(await currentFingerprint(db)).toBe(fp);
  });
});

describe('protección frente a pérdidas', () => {
  it('un archivo dañado no cambia nada', async () => {
    await loadTestData(db, 5);
    const fp = await currentFingerprint(db);
    const v = await validateBackup('{"format":"habitos-jardin-backup"');
    expect(v.ok).toBe(false);
    expect(await currentFingerprint(db)).toBe(fp);
  });

  it('se puede deshacer una importación', async () => {
    await loadTestData(db, 11);
    const fpOriginal = await currentFingerprint(db);
    const other = createDB(`${db.name}-otra`);
    await loadTestData(other, 22);
    const v = await validateBackup(JSON.stringify(await createBackup(other, '0.2.0')));
    await other.delete();
    if (!v.ok) throw new Error(v.error);
    const undo = await importBackup(db, v.backup, '0.2.0');
    expect(await currentFingerprint(db)).not.toBe(fpOriginal);
    await restoreSnapshot(db, undo.id!, '0.2.0');
    expect(await currentFingerprint(db)).toBe(fpOriginal);
  });

  it('se puede deshacer un borrado total', async () => {
    await loadTestData(db, 13);
    const fp = await currentFingerprint(db);
    const undo = await deleteAllData(db, '0.2.0');
    await restoreSnapshot(db, undo.id!, '0.2.0');
    expect(await currentFingerprint(db)).toBe(fp);
  });

  it('copia interna diaria: una al día y solo las 7 últimas', async () => {
    await loadTestData(db, 17);
    const start = Date.parse('2026-12-01T09:00:00Z');
    for (let d = 0; d < 10; d++) {
      expect(await dailySnapshotIfNeeded(db, '0.2.0', new Date(start + d * 864e5))).toBe(true);
      // Una segunda vez el mismo día no crea otra.
      expect(await dailySnapshotIfNeeded(db, '0.2.0', new Date(start + d * 864e5 + 3600e3))).toBe(false);
    }
    const daily = (await listSnapshots(db)).filter((s) => s.reason === 'diaria');
    expect(daily).toHaveLength(MAX_DAILY_SNAPSHOTS);
    expect(daily[0].createdAt).toBe(new Date(start + 9 * 864e5).toISOString());
  });

  it('sin datos no se crean copias internas', async () => {
    expect(await dailySnapshotIfNeeded(db, '0.2.0')).toBe(false);
  });
});

describe('guardado automático', () => {
  it('cada cambio se guarda sin pulsar nada y avisa', async () => {
    let saves = 0;
    const off = onSaved(() => saves++);
    await setSetting(db, 'userName', 'Olga');
    await setSetting(db, 'backupReminderDays', 14);
    await new Promise((r) => setTimeout(r, 200));
    off();
    expect(saves).toBeGreaterThanOrEqual(1);
    db.close();
    const reopened = createDB(db.name);
    expect(await getSettings(reopened)).toMatchObject({ userName: 'Olga', backupReminderDays: 14 });
    reopened.close();
    db = createDB(db.name);
  });
});
