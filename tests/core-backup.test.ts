import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT_VERSION,
  backupFileName,
  buildBackup,
  canonicalStringify,
  fingerprint,
  validateBackup,
} from '../src/core/backup/format';
import { daysSince, isBackupDue } from '../src/core/backup/reminder';
import { buildTestData } from '../src/data/testData';
import { emptyData } from '../src/core/types';

const NOW = new Date('2026-12-18T10:00:00Z');

describe('formato de la copia', () => {
  it('el JSON canónico no depende del orden de las claves', () => {
    expect(canonicalStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalStringify({ a: { c: 3, d: 2 }, b: 1 }));
  });

  it('la huella no depende del orden de las filas', async () => {
    const d = buildTestData(NOW);
    const shuffled = { ...d, logs: [...d.logs].reverse(), habits: [...d.habits].reverse() };
    expect(await fingerprint(shuffled)).toBe(await fingerprint(d));
  });

  it('una copia válida se acepta y conserva todos los datos', async () => {
    const data = buildTestData(NOW);
    const backup = await buildBackup(data, '0.2.0', NOW.toISOString());
    const res = await validateBackup(JSON.stringify(backup));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.backup.data).toEqual(backup.data);
    expect(res.summary.counts.logs).toBe(data.logs.length);
    expect(res.summary.fingerprint).toBe(await fingerprint(data));
    expect(res.summary.firstLogDate).not.toBeNull();
  });

  it('una copia vacía también es válida', async () => {
    const backup = await buildBackup(emptyData(), '0.2.0', NOW.toISOString());
    expect((await validateBackup(JSON.stringify(backup))).ok).toBe(true);
  });

  it('rechaza un archivo que no es JSON', async () => {
    const r = await validateBackup('esto no es json');
    expect(r.ok).toBe(false);
  });

  it('rechaza un JSON de otra cosa', async () => {
    const r = await validateBackup(JSON.stringify({ hola: 1 }));
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('no es una copia') });
  });

  it('rechaza una copia modificada (suma de control)', async () => {
    const backup = await buildBackup(buildTestData(NOW), '0.2.0', NOW.toISOString());
    backup.data.logs[0].amount = 999;
    const r = await validateBackup(JSON.stringify(backup));
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('suma de control') });
  });

  it('rechaza una copia truncada', async () => {
    const text = JSON.stringify(await buildBackup(buildTestData(NOW), '0.2.0', NOW.toISOString()));
    expect((await validateBackup(text.slice(0, text.length / 2))).ok).toBe(false);
  });

  it('rechaza una copia sin una tabla', async () => {
    const backup = await buildBackup(buildTestData(NOW), '0.2.0', NOW.toISOString());
    delete (backup.data as Partial<typeof backup.data>).plots;
    expect(await validateBackup(JSON.stringify(backup))).toMatchObject({ ok: false, error: expect.stringContaining('plots') });
  });

  it('rechaza filas duplicadas', async () => {
    const backup = await buildBackup(buildTestData(NOW), '0.2.0', NOW.toISOString());
    backup.data.habits.push({ ...backup.data.habits[0] });
    expect(await validateBackup(JSON.stringify(backup))).toMatchObject({ ok: false, error: expect.stringContaining('duplicadas') });
  });

  it('rechaza copias de una versión futura del formato', async () => {
    const backup = await buildBackup(buildTestData(NOW), '0.2.0', NOW.toISOString());
    (backup as { formatVersion: number }).formatVersion = BACKUP_FORMAT_VERSION + 1;
    expect(await validateBackup(JSON.stringify(backup))).toMatchObject({ ok: false, error: expect.stringContaining('más nueva') });
  });

  it('nombre de archivo con fecha', () => {
    expect(backupFileName(new Date(2026, 11, 18, 9, 5))).toBe('habitos-jardin-copia-2026-12-18-0905.json');
  });
});

describe('aviso de copia periódica', () => {
  const base = { reminderDays: 7, hasData: true, now: NOW, firstDataAt: null };
  it('sin datos no avisa', () => {
    expect(isBackupDue({ ...base, hasData: false, lastExportAt: null })).toBe(false);
  });
  it('con datos y sin ninguna copia avisa', () => {
    expect(isBackupDue({ ...base, lastExportAt: null })).toBe(true);
  });
  it('cuenta desde el primer dato si nunca se ha exportado', () => {
    expect(isBackupDue({ ...base, lastExportAt: null, firstDataAt: '2026-12-15T10:00:00Z' })).toBe(false);
    expect(isBackupDue({ ...base, lastExportAt: null, firstDataAt: '2026-12-10T10:00:00Z' })).toBe(true);
  });
  it('no avisa a los 6 días y sí a los 7 y a los 8', () => {
    expect(isBackupDue({ ...base, lastExportAt: '2026-12-12T10:00:01Z' })).toBe(false);
    expect(isBackupDue({ ...base, lastExportAt: '2026-12-11T10:00:00Z' })).toBe(true);
    expect(isBackupDue({ ...base, lastExportAt: '2026-12-10T10:00:00Z' })).toBe(true);
  });
  it('desaparece justo después de exportar', () => {
    expect(isBackupDue({ ...base, lastExportAt: NOW.toISOString() })).toBe(false);
  });
  it('respeta el plazo configurado', () => {
    expect(isBackupDue({ ...base, reminderDays: 30, lastExportAt: '2026-12-01T10:00:00Z' })).toBe(false);
  });
  it('daysSince', () => {
    expect(daysSince(null, NOW)).toBeNull();
    expect(daysSince('2026-12-16T09:00:00Z', NOW)).toBe(2);
  });
});
