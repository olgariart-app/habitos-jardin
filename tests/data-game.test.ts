// Datos del juego: migración de la base de datos, guardado y copias de seguridad.
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEGACY_TABLES, emptyData, type AppData } from '../src/core/types';
import { canonicalStringify, normalizeData, validateBackup } from '../src/core/backup/format';
import { createDB, type AppDB } from '../src/data/db';
import { createBackup, currentFingerprint, importBackup, readAllData, restoreSnapshot, takeSnapshot } from '../src/data/backupService';
import { createAutosaver } from '../src/data/game/autosave';
import { getInventory, listPlots, loadWorld, removeCrop, saveTogether, saveWorld, setInventoryItem } from '../src/data/game/gameRepo';
import { plantCrop } from './plantHelper';
import { loadTestData } from '../src/data/testData';

let db: AppDB;
let n = 0;
beforeEach(async () => {
  db = createDB(`game-${++n}`);
  await db.open();
});
afterEach(async () => {
  db.close();
  await Dexie.delete(db.name);
});

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Copia exactamente como la hacía la versión anterior de la app (estructura 2, 6 tablas). */
async function legacyBackupText(data: AppData): Promise<string> {
  const legacy = normalizeData(data, LEGACY_TABLES);
  const checksum = `sha256:${await sha256(canonicalStringify({ schemaVersion: 2, data: legacy }))}`;
  const counts = Object.fromEntries(LEGACY_TABLES.map((t) => [t, legacy[t].length]));
  return JSON.stringify({
    format: 'habitos-jardin-backup',
    formatVersion: 1,
    schemaVersion: 2,
    appVersion: '0.4.0',
    exportedAt: '2026-12-19T10:00:00Z',
    counts,
    checksum,
    data: legacy,
  });
}

const WORLD = { id: 'main' as const, sceneId: 'jardin', character: { position: { x: 1.5, z: -2 }, facing: 0.7 }, updatedAt: '2026-12-19T10:00:00Z' };

describe('migración de la base de datos', () => {
  it('abrir la versión nueva conserva todos los datos de la versión 1 y añade las tablas del juego', async () => {
    const name = `old-${n}`;
    // Base de datos tal como la creó la versión anterior.
    const old = new Dexie(name);
    old.version(1).stores({
      categories: 'id, order',
      habits: 'id, categoryId, archivedAt, order',
      logs: 'id, habitId, date, [habitId+date]',
      plots: 'id',
      inventory: 'itemId',
      settings: 'key',
      meta: 'key',
      snapshots: '++id, createdAt, reason',
    });
    await old.open();
    await old.table('habits').add({ id: 'h1', name: 'Leer', categoryId: null, archivedAt: null, order: 0 });
    await old.table('logs').add({ id: 'h1:2026-12-18', habitId: 'h1', date: '2026-12-18', amount: 1 });
    await old.table('settings').add({ key: 'weekStartsOn', value: 1 });
    old.close();

    const fresh = createDB(name);
    await fresh.open();
    expect(fresh.verno).toBe(5);
    expect(await fresh.ledger.count()).toBe(0);
    expect(await fresh.layout.count()).toBe(0);
    expect(await fresh.habits.toArray()).toEqual([{ id: 'h1', name: 'Leer', categoryId: null, archivedAt: null, order: 0 }]);
    expect(await fresh.logs.count()).toBe(1);
    expect(await fresh.settings.get('weekStartsOn')).toEqual({ key: 'weekStartsOn', value: 1 });
    expect(await fresh.world.count()).toBe(0);
    expect(await fresh.progress.count()).toBe(0);
    fresh.close();
    await Dexie.delete(name);
  });
});

describe('guardado del juego', () => {
  it('sin nada guardado empieza un mundo nuevo; lo guardado se recupera al volver a abrir', async () => {
    expect((await loadWorld(db)).sceneId).toBe('jardin');
    await saveWorld(db, WORLD);
    db.close();
    await db.open();
    expect((await loadWorld(db)).character).toEqual(WORLD.character);
  });
  it('inventario: cantidad 0 quita la fila', async () => {
    await setInventoryItem(db, { itemId: 'zanahoria', quantity: 3 });
    await setInventoryItem(db, { itemId: 'zanahoria', quantity: 0 });
    expect(await getInventory(db)).toEqual([]);
  });
  it('cambios que van juntos se guardan juntos', async () => {
    await saveTogether(db, {
      plots: [{ id: 'p1', sceneId: 'jardin', cropId: null, plantedAt: null }],
      inventory: [{ itemId: 'zanahoria', quantity: 2 }],
      world: WORLD,
    });
    expect(await db.plots.count()).toBe(1);
    expect(await db.inventory.count()).toBe(1);
    expect(await db.world.count()).toBe(1);
  });
  it('guardado automático: agrupa cambios seguidos y guarda lo pendiente al salir', async () => {
    vi.useFakeTimers();
    const saved: number[] = [];
    const s = createAutosaver<number>(async (v) => void saved.push(v), 500);
    s.schedule(1);
    s.schedule(2);
    s.schedule(3);
    expect(saved).toEqual([]);
    await vi.advanceTimersByTimeAsync(600);
    expect(saved).toEqual([3]);
    s.schedule(4);
    await s.flush();
    expect(saved).toEqual([3, 4]);
    vi.useRealTimers();
  });
  it('el juego no muestra el aviso «Guardado» de los hábitos ni toca sus tablas', async () => {
    await loadTestData(db, 3);
    const before = await readAllData(db);
    await saveWorld(db, WORLD);
    const after = await readAllData(db);
    for (const t of ['categories', 'habits', 'logs', 'settings'] as const) expect(after[t]).toEqual(before[t]);
  });
});

describe('copias de seguridad con hábitos y juego', () => {
  it('una copia nueva incluye hábitos y juego, y vuelve completa', async () => {
    await loadTestData(db, 5);
    await saveWorld(db, WORLD);
    await setInventoryItem(db, { itemId: 'zanahoria', quantity: 4 });
    const fp = await currentFingerprint(db);
    const backup = await createBackup(db, '0.5.0');
    expect(backup.schemaVersion).toBe(6);
    expect(backup.counts.world).toBe(1);
    expect(backup.counts.inventory).toBeGreaterThan(0);

    const v = await validateBackup(JSON.stringify(backup));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await db.world.clear();
    await db.inventory.clear();
    await db.habits.clear();
    await importBackup(db, v.backup, '0.5.0');
    expect(await currentFingerprint(db)).toBe(fp);
    expect((await db.world.get('main'))?.character).toEqual(WORLD.character);
  });

  it('importar una copia antigua recupera los hábitos y NO borra ni cambia el juego', async () => {
    // Copia antigua con hábitos.
    const src = createDB(`src-${n}`);
    await src.open();
    await loadTestData(src, 4);
    const oldData = await readAllData(src);
    src.close();
    await Dexie.delete(src.name);
    const text = await legacyBackupText(oldData);

    // Este dispositivo ya tiene progreso en el juego.
    await saveWorld(db, WORLD);
    await setInventoryItem(db, { itemId: 'zanahoria', quantity: 4 });
    await db.plots.put({ id: 'p1', sceneId: 'jardin', cropId: 'zanahoria', plantedAt: '2026-12-19T09:00:00Z' });
    const gameBefore = await readAllData(db);

    const v = await validateBackup(text);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.summary.scope).toEqual(['categories', 'habits', 'logs', 'settings']);
    await importBackup(db, v.backup, '0.5.0');

    const after = await readAllData(db);
    expect(after.habits.length).toBe(oldData.habits.length);
    expect(after.logs.length).toBe(oldData.logs.length);
    for (const t of ['world', 'inventory', 'plots', 'progress'] as const) expect(after[t]).toEqual(gameBefore[t]);
    // La comprobación de la importación mira solo lo importado: coincide.
    expect(await currentFingerprint(db, v.summary.scope)).toBe(v.summary.fingerprint);
  });

  it('las copias antiguas siguen siendo válidas (misma suma de control) y una dañada se rechaza', async () => {
    const data = emptyData();
    data.settings = [{ key: 'weekStartsOn', value: 1 }];
    const text = await legacyBackupText(data);
    expect((await validateBackup(text)).ok).toBe(true);
    expect((await validateBackup(text.replace('"weekStartsOn","value":1', '"weekStartsOn","value":7'))).ok).toBe(false);
  });

  it('restaurar un punto antiguo no borra el juego', async () => {
    await loadTestData(db, 3);
    const snap = await takeSnapshot(db, 'diaria', '0.4.0');
    // Simula un punto guardado con la versión anterior (estructura 2, sin tablas del juego).
    const legacy = JSON.parse(await legacyBackupText(snap.backup.data));
    await db.snapshots.update(snap.id!, { backup: legacy });
    await db.habits.clear();
    await saveWorld(db, WORLD);

    await restoreSnapshot(db, snap.id!, '0.5.0');
    expect(await db.habits.count()).toBeGreaterThan(0);
    expect((await db.world.get('main'))?.character).toEqual(WORLD.character);
  });

  it('restaurar un punto nuevo devuelve también el juego a ese momento', async () => {
    await saveWorld(db, WORLD);
    const snap = await takeSnapshot(db, 'diaria', '0.5.0');
    await saveWorld(db, { ...WORLD, character: { position: { x: 0, z: 0 }, facing: 0 } });
    await restoreSnapshot(db, snap.id!, '0.5.0');
    expect((await db.world.get('main'))?.character).toEqual(WORLD.character);
  });

  it('la huella de quien no usa el juego no cambia con esta versión', async () => {
    await loadTestData(db, 4);
    const data = await readAllData(db);
    const legacy = normalizeData(data, LEGACY_TABLES);
    const expected = (await sha256(canonicalStringify(legacy))).slice(0, 12);
    expect(await currentFingerprint(db)).toBe(expected);
  });

  it('si la importación falla a mitad, no queda ningún dato modificado', async () => {
    await loadTestData(db, 4);
    await saveWorld(db, WORLD);
    const before = await readAllData(db);
    const fpBefore = await currentFingerprint(db);

    // Copia que pasa por todas las tablas y falla en la última («progress»): dos filas con
    // la misma clave. Para entonces ya se habrían borrado y escrito hábitos, registros…
    const other = createDB(`other-${n}`);
    await other.open();
    await loadTestData(other, 9);
    const good = await createBackup(other, '0.5.0');
    other.close();
    await Dexie.delete(other.name);
    const broken = {
      ...good,
      data: {
        ...good.data,
        progress: [
          { key: 'x', value: 1 },
          { key: 'x', value: 2 },
        ],
      },
    };

    await expect(importBackup(db, broken, '0.5.0')).rejects.toThrow();
    const after = await readAllData(db);
    for (const t of Object.keys(before) as (keyof typeof before)[]) expect(after[t]).toEqual(before[t]);
    expect(await currentFingerprint(db)).toBe(fpBefore);
  });

  it('si restaurar un punto falla a mitad, tampoco queda nada modificado', async () => {
    await loadTestData(db, 4);
    const snap = await takeSnapshot(db, 'diaria', '0.5.0');
    await db.snapshots.update(snap.id!, {
      backup: {
        ...snap.backup,
        data: {
          ...snap.backup.data,
          progress: [
            { key: 'x', value: 1 },
            { key: 'x', value: 2 },
          ],
        },
      },
    });
    await saveWorld(db, WORLD);
    const before = await readAllData(db);
    await expect(restoreSnapshot(db, snap.id!, '0.5.0')).rejects.toThrow();
    expect(await readAllData(db)).toEqual(before);
  });
});

describe('plantar en las parcelas', () => {
  const t = new Date('2026-12-20T00:20:05.250Z');
  it('plantar guarda la parcela, el cultivo y la hora exacta', async () => {
    const r = await plantCrop(db, 'parcela-1', 'jardin', 'zanahoria', t);
    expect(r).toEqual({ ok: true, plot: { id: 'parcela-1', sceneId: 'jardin', cropId: 'zanahoria', plantedAt: '2026-12-20T00:20:05.250Z', growHours: 3 } });
    expect(await db.plots.get('parcela-1')).toEqual(r.plot);
  });
  it('no se planta un segundo cultivo en una parcela ocupada (ni con dos toques seguidos)', async () => {
    const [a, b] = await Promise.all([plantCrop(db, 'parcela-2', 'jardin', 'fresa', t), plantCrop(db, 'parcela-2', 'jardin', 'zanahoria', t)]);
    expect(a.ok).toBe(true);
    expect(b).toMatchObject({ ok: false, reason: 'ocupada', plot: { cropId: 'fresa' } });
    expect((await db.plots.get('parcela-2'))?.cropId).toBe('fresa');
  });
  it('quitar el cultivo vacía la parcela, se guarda y no toca las demás', async () => {
    await plantCrop(db, 'parcela-1', 'jardin', 'zanahoria', t);
    await plantCrop(db, 'parcela-2', 'jardin', 'fresa', t);
    expect(await removeCrop(db, 'parcela-1', 'jardin')).toEqual({ id: 'parcela-1', sceneId: 'jardin', cropId: null, plantedAt: null });
    expect((await db.plots.get('parcela-1'))?.cropId).toBeNull();
    expect((await db.plots.get('parcela-2'))?.cropId).toBe('fresa');
    expect((await plantCrop(db, 'parcela-1', 'jardin', 'fresa', t)).ok).toBe(true);
  });
  it('un cultivo que no existe no se planta', async () => {
    expect(await plantCrop(db, 'parcela-1', 'jardin', 'patata', t)).toMatchObject({ ok: false, reason: 'cultivo-desconocido' });
    expect(await db.plots.count()).toBe(0);
  });
  it('las tres parcelas son independientes y se conservan al cerrar y abrir', async () => {
    await plantCrop(db, 'parcela-1', 'jardin', 'zanahoria', t);
    await plantCrop(db, 'parcela-3', 'jardin', 'fresa', t);
    db.close();
    const again = createDB(db.name);
    await again.open();
    const plots = await listPlots(again, 'jardin');
    expect(plots.map((p) => [p.id, p.cropId, p.plantedAt])).toEqual([
      ['parcela-1', 'zanahoria', t.toISOString()],
      ['parcela-3', 'fresa', t.toISOString()],
    ]);
    again.close();
    db = createDB(db.name);
    await db.open();
  });
  it('lo plantado va en la copia de seguridad y vuelve igual al importarla, sin tocar los hábitos', async () => {
    await loadTestData(db, 3);
    await db.plots.clear();
    await plantCrop(db, 'parcela-1', 'jardin', 'zanahoria', t);
    await plantCrop(db, 'parcela-2', 'jardin', 'fresa', t);
    const before = await readAllData(db);
    const text = JSON.stringify(await createBackup(db, '0.8.0'));
    await db.plots.clear();
    const v = await validateBackup(text);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await importBackup(db, v.backup, '0.8.0');
    const after = await readAllData(db);
    expect(after.plots).toEqual(before.plots);
    expect(after.habits).toEqual(before.habits);
    expect(after.logs).toEqual(before.logs);
  });
  it('una copia antigua (sin juego) no borra lo plantado', async () => {
    await plantCrop(db, 'parcela-1', 'jardin', 'fresa', t);
    const data = emptyData();
    data.settings = [{ key: 'weekStartsOn', value: 1 }];
    const v = await validateBackup(await legacyBackupText(data));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await importBackup(db, v.backup, '0.8.0');
    expect((await db.plots.get('parcela-1'))?.cropId).toBe('fresa');
  });
});
