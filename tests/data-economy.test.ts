// Economía en la base de datos: operaciones atómicas, regalo una sola vez, persistencia,
// copias nuevas y antiguas, fallos a mitad y que los hábitos no cambian.
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { canonicalStringify, normalizeData, validateBackup } from '../src/core/backup/format';
import { SCHEMA3_TABLES, LEGACY_TABLES, HABIT_TABLES, type AppData } from '../src/core/types';
import { createDB, type AppDB } from '../src/data/db';
import { createBackup, importBackup, importFaults, readAllData, restoreSnapshot, takeSnapshot } from '../src/data/backupService';
import { buyItem, ensureWelcomeGift, harvestCrop, KEYS, listLedger, loadEconomy, plantSeed, runEconomy, sellItem } from '../src/data/game/economyRepo';
import { loadTestData } from '../src/data/testData';
import { buy } from '../src/core/game/economy';

const H = 3600_000;
const t0 = new Date('2026-12-20T10:00:00Z');
const at = (ms: number) => new Date(t0.getTime() + ms);

let db: AppDB;
let n = 0;
beforeEach(async () => {
  db = createDB(`eco-${++n}`);
  await db.open();
});
afterEach(async () => {
  importFaults.failAfterTable = null;
  db.close();
  await Dexie.delete(db.name);
});

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Copia tal como la hacía una versión anterior (estructura 2 o 3). */
async function oldBackupText(data: AppData, schemaVersion: 2 | 3): Promise<string> {
  const tables = schemaVersion === 2 ? LEGACY_TABLES : SCHEMA3_TABLES;
  const d = normalizeData(data, tables);
  const checksum = `sha256:${await sha256(canonicalStringify({ schemaVersion, data: d }))}`;
  const counts = Object.fromEntries(tables.map((t) => [t, d[t].length]));
  return JSON.stringify({
    format: 'habitos-jardin-backup',
    formatVersion: 1,
    schemaVersion,
    appVersion: '0.9.1',
    exportedAt: '2026-12-20T07:00:00Z',
    counts,
    checksum,
    data: d,
  });
}
const habitsOf = async (d: AppDB) => {
  const all = await readAllData(d);
  return HABIT_TABLES.map((t) => all[t]);
};

describe('regalo inicial', () => {
  it('se entrega bien y una sola vez, también al «reiniciar»', async () => {
    const r = await ensureWelcomeGift(db, t0);
    expect(r?.ok).toBe(true);
    expect(await loadEconomy(db)).toEqual({
      coins: 20,
      capacity: 20,
      giftGiven: true,
      items: [
        { itemId: 'semilla-fresa', quantity: 2 },
        { itemId: 'semilla-zanahoria', quantity: 3 },
      ],
      owned: [],
    });
    expect(await ensureWelcomeGift(db)).toBeNull();
    db.close();
    db = createDB(db.name);
    await db.open();
    expect(await ensureWelcomeGift(db)).toBeNull();
    // Dos aperturas a la vez tampoco lo duplican.
    await Promise.all([ensureWelcomeGift(db), ensureWelcomeGift(db)]);
    expect((await loadEconomy(db)).coins).toBe(20);
    expect((await listLedger(db)).filter((e) => e.kind === 'regalo')).toHaveLength(1);
  });
  it('si falla a mitad, no queda nada entregado', async () => {
    await expect(runEconomy(db, (s) => ({ ...buy({ ...s, coins: 0 }, 'semillas', 'x', 1) }), t0)).resolves.toMatchObject({ ok: false });
    const { giveWelcomeGift } = await import('../src/core/game/economy');
    await expect(runEconomy(db, (s) => giveWelcomeGift(s), t0, true)).rejects.toThrow('Fallo simulado');
    expect(await loadEconomy(db)).toEqual({ coins: 0, capacity: 20, giftGiven: false, items: [], owned: [] });
    expect(await db.ledger.count()).toBe(0);
    expect((await ensureWelcomeGift(db))?.ok).toBe(true);
  });
  it('sin espacio en el inventario no se entrega (ni las monedas)', async () => {
    await db.inventory.bulkPut(Array.from({ length: 20 }, (_, i) => ({ itemId: `o-${i}`, quantity: 1 })));
    expect(await ensureWelcomeGift(db)).toMatchObject({ ok: false, reason: 'sin-espacio' });
    expect((await loadEconomy(db)).coins).toBe(0);
  });
});

describe('ciclo completo en la base de datos', () => {
  it('comprar → plantar → recoger → vender, con registro de cada paso', async () => {
    await ensureWelcomeGift(db, t0);
    expect((await buyItem(db, 'semillas', 'semilla-fresa', 2, at(1000))).ok).toBe(true);
    expect((await loadEconomy(db)).coins).toBe(10);
    expect((await plantSeed(db, 'parcela-1', 'jardin', 'zanahoria', at(2000))).ok).toBe(true);
    expect((await plantSeed(db, 'parcela-2', 'jardin', 'fresa', at(2000))).ok).toBe(true);
    let eco = await loadEconomy(db);
    expect(eco.items).toEqual([
      { itemId: 'semilla-fresa', quantity: 3 },
      { itemId: 'semilla-zanahoria', quantity: 2 },
    ]);
    // Inmaduro: no se recoge y no cambia nada.
    expect(await harvestCrop(db, 'parcela-1', 'jardin', at(H))).toMatchObject({ ok: false, reason: 'no-madura' });
    // Maduro (reloj simulado): 3 zanahorias y la parcela libre, sin fecha de recolección.
    expect((await harvestCrop(db, 'parcela-1', 'jardin', at(3 * H + 2000))).ok).toBe(true);
    expect(await db.plots.get('parcela-1')).toEqual({ id: 'parcela-1', sceneId: 'jardin', cropId: null, plantedAt: null });
    // Doble toque: la segunda recogida no duplica.
    const [a, b] = await Promise.all([harvestCrop(db, 'parcela-2', 'jardin', at(5 * H)), harvestCrop(db, 'parcela-2', 'jardin', at(5 * H))]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    eco = await loadEconomy(db);
    expect(eco.items.filter((i) => i.itemId === 'zanahoria' || i.itemId === 'fresa')).toEqual([
      { itemId: 'fresa', quantity: 3 },
      { itemId: 'zanahoria', quantity: 3 },
    ]);
    // Vacía: no se recoge.
    expect(await harvestCrop(db, 'parcela-3', 'jardin', at(5 * H))).toMatchObject({ ok: false, reason: 'vacia' });
    // Vender todo.
    expect((await sellItem(db, 'zanahoria', 3, at(6 * H))).ok).toBe(true);
    expect((await sellItem(db, 'fresa', 1, at(6 * H))).ok).toBe(true);
    expect(await sellItem(db, 'fresa', 5, at(6 * H))).toMatchObject({ ok: false, reason: 'sin-unidades' });
    eco = await loadEconomy(db);
    expect(eco.coins).toBe(10 + 21 + 9);
    expect(eco.items.find((i) => i.itemId === 'zanahoria')).toBeUndefined();
    expect(eco.items.find((i) => i.itemId === 'fresa')?.quantity).toBe(2);
    const log = await listLedger(db);
    expect(log.map((e) => e.kind)).toEqual(['regalo', 'compra', 'plantar', 'plantar', 'recoger', 'recoger', 'venta', 'venta']);
    expect(log.at(-1)).toMatchObject({ coins: 9, balance: 40, items: [{ itemId: 'fresa', quantity: -1 }] });
  });
  it('plantar sin semillas o en parcela ocupada no gasta nada', async () => {
    expect(await plantSeed(db, 'parcela-1', 'jardin', 'zanahoria', t0)).toMatchObject({ ok: false, reason: 'sin-semillas' });
    await ensureWelcomeGift(db, t0);
    await plantSeed(db, 'parcela-1', 'jardin', 'zanahoria', t0);
    expect(await plantSeed(db, 'parcela-1', 'jardin', 'fresa', t0)).toMatchObject({ ok: false, reason: 'ocupada' });
    expect((await loadEconomy(db)).items).toEqual([
      { itemId: 'semilla-fresa', quantity: 2 },
      { itemId: 'semilla-zanahoria', quantity: 2 },
    ]);
  });
  it('dos toques seguidos al plantar solo gastan una semilla', async () => {
    await ensureWelcomeGift(db, t0);
    await Promise.all([plantSeed(db, 'parcela-1', 'jardin', 'zanahoria', t0), plantSeed(db, 'parcela-1', 'jardin', 'zanahoria', t0)]);
    expect((await loadEconomy(db)).items.find((i) => i.itemId === 'semilla-zanahoria')?.quantity).toBe(2);
  });
  it('con el inventario lleno la cosecha se queda en la parcela', async () => {
    await ensureWelcomeGift(db, t0);
    await plantSeed(db, 'parcela-1', 'jardin', 'zanahoria', t0);
    await db.inventory.bulkPut(Array.from({ length: 18 }, (_, i) => ({ itemId: `o-${i}`, quantity: 1 })));
    expect(await harvestCrop(db, 'parcela-1', 'jardin', at(4 * H))).toMatchObject({ ok: false, reason: 'sin-espacio' });
    expect((await db.plots.get('parcela-1'))?.cropId).toBe('zanahoria');
  });
  it('un fallo en medio de una compra no deja monedas sin semillas', async () => {
    await ensureWelcomeGift(db, t0);
    await expect(runEconomy(db, (s) => buy(s, 'semillas', 'semilla-fresa', 1), t0, true)).rejects.toThrow();
    expect((await loadEconomy(db)).coins).toBe(20);
    expect((await loadEconomy(db)).items.find((i) => i.itemId === 'semilla-fresa')?.quantity).toBe(2);
  });
  it('el saldo y el inventario se conservan al cerrar y abrir', async () => {
    await ensureWelcomeGift(db, t0);
    await buyItem(db, 'semillas', 'semilla-zanahoria', 2, t0);
    db.close();
    db = createDB(db.name);
    await db.open();
    expect(await loadEconomy(db)).toMatchObject({ coins: 12, giftGiven: true, capacity: 20 });
    expect(await db.progress.get(KEYS.capacity)).toEqual({ key: KEYS.capacity, value: 20 });
  });
});

describe('copias de seguridad', () => {
  it('una copia nueva lleva saldo, inventario, capacidad, regalo, parcelas y registro, y vuelve igual', async () => {
    await loadTestData(db, 3);
    await db.inventory.clear();
    await db.plots.clear();
    await ensureWelcomeGift(db, t0);
    await plantSeed(db, 'parcela-1', 'jardin', 'fresa', t0);
    const before = await readAllData(db);
    const backup = await createBackup(db, '0.10.0');
    expect(backup.schemaVersion).toBe(6);
    expect(backup.counts.ledger).toBe(2);
    await db.ledger.clear();
    await db.progress.clear();
    const v = await validateBackup(JSON.stringify(backup));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await importBackup(db, v.backup, '0.10.0');
    expect(await readAllData(db)).toEqual(before);
  });
  it('una copia de la estructura 3 se importa sin borrar el registro nuevo ni volver a dar el regalo', async () => {
    const src = createDB(`eco-src-${n}`);
    await src.open();
    await loadTestData(src, 3);
    const old = await readAllData(src);
    src.close();
    await Dexie.delete(src.name);
    const text = await oldBackupText(old, 3);

    await ensureWelcomeGift(db, t0);
    await buyItem(db, 'semillas', 'semilla-fresa', 1, t0);
    const ledger = await db.ledger.toArray();
    const v = await validateBackup(text);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.summary.scope).toEqual(SCHEMA3_TABLES);
    await importBackup(db, v.backup, '0.10.0');
    expect(await db.ledger.toArray()).toEqual(ledger);
    expect((await habitsOf(db))[1]).toEqual(old.habits);
    // La copia no tenía regalo; el indicador no vuelve atrás.
    expect((await loadEconomy(db)).giftGiven).toBe(true);
    expect(await ensureWelcomeGift(db)).toBeNull();
  });
  it('una copia de la estructura 2 (sin juego) no toca nada del juego', async () => {
    await ensureWelcomeGift(db, t0);
    const game = await readAllData(db);
    const src = createDB(`eco-src2-${n}`);
    await src.open();
    await loadTestData(src, 2);
    const old = await readAllData(src);
    src.close();
    await Dexie.delete(src.name);
    const v = await validateBackup(await oldBackupText(old, 2));
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await importBackup(db, v.backup, '0.10.0');
    const after = await readAllData(db);
    for (const t of ['inventory', 'progress', 'ledger', 'plots', 'world'] as const) expect(after[t]).toEqual(game[t]);
  });
  it('si la importación falla a mitad, no cambia nada', async () => {
    await loadTestData(db, 2);
    await ensureWelcomeGift(db, t0);
    const before = await readAllData(db);
    const other = createDB(`eco-other-${n}`);
    await other.open();
    await loadTestData(other, 5);
    const text = JSON.stringify(await createBackup(other, '0.10.0'));
    other.close();
    await Dexie.delete(other.name);
    const v = await validateBackup(text);
    if (!v.ok) throw new Error(v.error);
    importFaults.failAfterTable = 'inventory';
    await expect(importBackup(db, v.backup, '0.10.0')).rejects.toThrow('Fallo simulado');
    const after = await readAllData(db);
    expect(after).toEqual(before);
  });
  it('restaurar un punto anterior al regalo lo mantiene como entregado y deja los hábitos igual', async () => {
    await loadTestData(db, 2);
    const habitsBefore = await habitsOf(db);
    const snap = await takeSnapshot(db, 'diaria', '0.10.0');
    await ensureWelcomeGift(db, t0);
    await restoreSnapshot(db, snap.id!, '0.10.0');
    expect((await loadEconomy(db)).giftGiven).toBe(true);
    expect(await habitsOf(db)).toEqual(habitsBefore);
  });
});
