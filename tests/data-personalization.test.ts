// Personalización en la base de datos: comprar decoración, colocarla sin pasarse de lo
// comprado (entre zonas), cocinar y exponer en una sola operación, y copias de seguridad
// (las de la estructura 5 no borran lo nuevo).
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { canonicalStringify, normalizeData, validateBackup } from '../src/core/backup/format';
import { GARDEN_SCENE } from '../src/core/game/catalog/garden';
import { HOUSE_GROUND_SCENE, HOUSE_LOFT_SCENE } from '../src/core/game/catalog/house';
import { SCHEMA5_TABLES, type AppData } from '../src/core/types';
import { createBackup, importBackup, readAllData } from '../src/data/backupService';
import { createDB, type AppDB } from '../src/data/db';
import { buyDecoration, KEYS, loadEconomy } from '../src/data/game/economyRepo';
import { collectCooking, loadKitchen, loadShowcase, showOnShowcase, startCooking, takeFromShowcase } from '../src/data/game/kitchenRepo';
import { loadDecorStock, loadLayout, saveLayout } from '../src/data/game/layoutRepo';
import { loadTestData } from '../src/data/testData';

const t0 = new Date('2026-12-20T10:00:00Z');
let db: AppDB;
let n = 0;
beforeEach(async () => {
  db = createDB(`perso-${++n}`);
  await db.open();
  await db.progress.put({ key: KEYS.coins, value: 300 });
});
afterEach(async () => {
  db.close();
  await Dexie.delete(db.name);
});

const rug = (id: string, x = 0.5, z = 2.5) => ({ id, itemId: 'alfombra', x, z, rot: 0 });

describe('decoración comprada y colocada', () => {
  it('comprar la guarda en la colección (una sola operación) y no coloca nada', async () => {
    const r = await buyDecoration(db, 'alfombra', 1, t0);
    expect(r.ok).toBe(true);
    expect(await db.collection.toArray()).toEqual([{ itemId: 'alfombra', quantity: 1 }]);
    expect((await loadEconomy(db)).coins).toBe(280);
    expect(await db.layout.count()).toBe(0);
    expect((await db.ledger.toArray()).map((l) => l.kind)).toEqual(['compra-deco']);
  });
  it('no se coloca lo que no se ha comprado', async () => {
    const r = await saveLayout(db, HOUSE_LOFT_SCENE, { items: {}, decor: [rug('a')] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems[0].kind).toBe('sin-comprar');
  });
  it('una alfombra comprada no se puede poner a la vez en el loft y en la planta baja', async () => {
    await buyDecoration(db, 'alfombra', 1, t0);
    expect((await saveLayout(db, HOUSE_LOFT_SCENE, { items: {}, decor: [rug('a')] })).ok).toBe(true);
    const other = await saveLayout(db, HOUSE_GROUND_SCENE, { items: {}, decor: [rug('b', 2.75, 2.0)] });
    expect(other.ok).toBe(false);
    // Guardarla en el inventario desde el loft la deja libre para la planta baja (sin volver a comprarla).
    expect((await saveLayout(db, HOUSE_LOFT_SCENE, { items: {}, decor: [] })).ok).toBe(true);
    expect((await saveLayout(db, HOUSE_GROUND_SCENE, { items: {}, decor: [rug('b', 2.75, 2.0)] })).ok).toBe(true);
    expect(await db.collection.get('alfombra')).toEqual({ itemId: 'alfombra', quantity: 1 });
    expect(await loadDecorStock(db)).toEqual([{ itemId: 'alfombra', owned: 1, placed: 1, stored: 0 }]);
  });
  it('lo colocado se recupera al cerrar y abrir, y cada zona tiene lo suyo', async () => {
    await buyDecoration(db, 'arbusto', 1, t0);
    await buyDecoration(db, 'alfombra', 1, t0);
    const bush = { id: 'b1', itemId: 'arbusto', x: 4.5, z: -1.5, rot: 1 };
    await saveLayout(db, GARDEN_SCENE, { items: { casa: { x: 0.25, z: -3.5 } }, decor: [bush] }, undefined, t0);
    await saveLayout(db, HOUSE_LOFT_SCENE, { items: {}, decor: [rug('a')] }, undefined, t0);
    db.close();
    db = createDB(db.name);
    await db.open();
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual({ items: { casa: { x: 0.25, z: -3.5 } }, decor: [bush] });
    expect(await loadLayout(db, HOUSE_LOFT_SCENE)).toEqual({ items: {}, decor: [rug('a')] });
    expect(await loadLayout(db, HOUSE_GROUND_SCENE)).toEqual({ items: {}, decor: [] });
  });
});

describe('cocina y escaparate', () => {
  it('cocinar, recoger, exponer y retirar: cada paso guardado de una vez', async () => {
    await db.inventory.put({ itemId: 'fresa', quantity: 3 });
    expect((await startCooking(db, 'cocina-1', 'encimera', 'macedonia-fresa', t0)).ok).toBe(true);
    expect(await db.inventory.get('fresa')).toBeUndefined();
    expect((await loadKitchen(db))['cocina-1'].recipeId).toBe('macedonia-fresa');
    // Un segundo toque no prepara otra cosa ni gasta más.
    expect((await startCooking(db, 'cocina-1', 'encimera', 'macedonia-fresa', t0)).ok).toBe(false);
    expect((await collectCooking(db, 'cocina-1', t0)).ok).toBe(false);
    expect((await collectCooking(db, 'cocina-1', new Date(t0.getTime() + 10 * 60_000))).ok).toBe(true);
    expect(await db.inventory.get('macedonia-fresa')).toEqual({ itemId: 'macedonia-fresa', quantity: 1 });
    expect(await loadKitchen(db)).toEqual({});
    const slots = HOUSE_GROUND_SCENE.interactables!.find((i) => i.id === 'escaparate')!.slots!.map((s) => s.id);
    expect((await showOnShowcase(db, 'hueco-3', 'macedonia-fresa', slots, t0)).ok).toBe(true);
    expect(await loadShowcase(db)).toEqual({ 'hueco-3': { itemId: 'macedonia-fresa' } });
    expect(await db.inventory.get('macedonia-fresa')).toBeUndefined();
    expect((await takeFromShowcase(db, 'hueco-3', t0)).ok).toBe(true);
    expect(await db.inventory.get('macedonia-fresa')).toEqual({ itemId: 'macedonia-fresa', quantity: 1 });
    expect((await loadEconomy(db)).coins).toBe(300); // ni el escaparate ni la cocina dan monedas
  });
});

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

describe('copias de seguridad', () => {
  it('una copia nueva lleva la colección, la decoración, la cocina y el escaparate, y vuelve igual', async () => {
    await loadTestData(db, 2);
    await db.progress.put({ key: KEYS.coins, value: 300 });
    await buyDecoration(db, 'alfombra', 1, t0);
    await saveLayout(db, HOUSE_LOFT_SCENE, { items: {}, decor: [rug('a')] }, undefined, t0);
    await db.progress.put({ key: 'escaparate', value: { 'hueco-1': { itemId: 'bol-huerta' } } });
    const before = await readAllData(db);
    const backup = await createBackup(db, '0.12.0');
    expect(backup.schemaVersion).toBe(6);
    expect(backup.counts.collection).toBe(1);
    await db.collection.clear();
    await db.layout.clear();
    const v = await validateBackup(JSON.stringify(backup));
    if (!v.ok) throw new Error(v.error);
    await importBackup(db, v.backup, '0.12.0');
    expect(await readAllData(db)).toEqual(before);
  });
  it('una copia de la estructura 5 (sin colección) no borra la decoración comprada', async () => {
    const src = createDB(`perso-src-${n}`);
    await src.open();
    await loadTestData(src, 3);
    const old: AppData = await readAllData(src);
    src.close();
    await Dexie.delete(src.name);
    const d = normalizeData(old, SCHEMA5_TABLES);
    const text = JSON.stringify({
      format: 'habitos-jardin-backup',
      formatVersion: 1,
      schemaVersion: 5,
      appVersion: '0.11.0',
      exportedAt: '2026-12-20T08:00:00Z',
      counts: Object.fromEntries(SCHEMA5_TABLES.map((t) => [t, d[t].length])),
      checksum: `sha256:${await sha256(canonicalStringify({ schemaVersion: 5, data: d }))}`,
      data: d,
    });
    await buyDecoration(db, 'alfombra', 1, t0);
    const v = await validateBackup(text);
    if (!v.ok) throw new Error(v.error);
    expect(v.summary.scope).toEqual(SCHEMA5_TABLES);
    await importBackup(db, v.backup, '0.12.0');
    expect(await db.collection.toArray()).toEqual([{ itemId: 'alfombra', quantity: 1 }]);
  });
});
