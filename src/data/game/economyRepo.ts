// Economía del juego en la base de datos: saldo, inventario, capacidad, regalo inicial y
// registro de operaciones. Cada operación es UNA transacción: se vuelve a leer el estado dentro
// de ella, se calcula con la lógica pura (core/game/economy.ts) y se escribe todo o nada.
// Así un doble toque no puede duplicar nada: el segundo ve ya el resultado del primero.
import { useLiveQuery } from 'dexie-react-hooks';
import { getCrop } from '../../core/game/catalog/crops';
import { INVENTORY_START_CAPACITY } from '../../core/game/catalog/economy';
import { emptyPlot } from '../../core/game/crops';
import { buy, buyDecor, giveWelcomeGift, harvestPlot, plantWithSeed, sell, type EconomyResult, type EconomyState } from '../../core/game/economy';
import type { LedgerEntry, Plot } from '../../core/game/types';
import { getDB, type AppDB } from '../db';

/** Claves de la tabla «progress». */
export const KEYS = { coins: 'monedas', capacity: 'inventario-capacidad', gift: 'regalo-inicial' } as const;

/** Máximo de operaciones que se conservan en el registro (las más antiguas se borran). */
export const LEDGER_LIMIT = 500;

async function readState(db: AppDB): Promise<EconomyState> {
  const [coins, capacity, gift, items, owned] = await Promise.all([
    db.progress.get(KEYS.coins),
    db.progress.get(KEYS.capacity),
    db.progress.get(KEYS.gift),
    db.inventory.toArray(),
    db.collection.toArray(),
  ]);
  return {
    coins: typeof coins?.value === 'number' ? coins.value : 0,
    capacity: typeof capacity?.value === 'number' && capacity.value > 0 ? capacity.value : INVENTORY_START_CAPACITY,
    giftGiven: !!gift?.value,
    items: items.filter((i) => i.quantity > 0),
    owned: owned.filter((o) => o.quantity > 0),
  };
}

export async function loadEconomy(db: AppDB = getDB()): Promise<EconomyState> {
  return db.transaction('r', [db.progress, db.inventory, db.collection], () => readState(db));
}

const TABLES = (db: AppDB) => [db.progress, db.inventory, db.ledger, db.plots, db.collection];

let seq = 0;

/** Ejecuta una operación de forma atómica. `failAfterWrite` solo existe para las pruebas de errores. */
export async function runEconomy(
  db: AppDB,
  operation: (
    state: EconomyState,
    readPlot: (id: string) => Promise<Plot | undefined>,
    readProgress: (key: string) => Promise<unknown>,
  ) => Promise<EconomyResult> | EconomyResult,
  now = new Date(),
  failAfterWrite = false,
): Promise<EconomyResult> {
  return db.transaction('rw', TABLES(db), async () => {
    const state = await readState(db);
    const r = await operation(
      state,
      (id) => db.plots.get(id),
      async (key) => (await db.progress.get(key))?.value,
    );
    if (!r.ok) return r;
    await db.progress.put({ key: KEYS.coins, value: r.state.coins });
    if (r.state.giftGiven && !state.giftGiven) await db.progress.put({ key: KEYS.gift, value: { entregado: true, at: now.toISOString() } });
    if (!(await db.progress.get(KEYS.capacity))) await db.progress.put({ key: KEYS.capacity, value: r.state.capacity });
    for (const i of r.changedItems) {
      if (i.quantity > 0) await db.inventory.put(i);
      else await db.inventory.delete(i.itemId);
    }
    if (r.change.plot) await db.plots.put(r.change.plot);
    for (const o of r.changedOwned ?? []) {
      if (o.quantity > 0) await db.collection.put(o);
      else await db.collection.delete(o.itemId);
    }
    for (const p of r.change.progress ?? []) await db.progress.put(p);
    const at = now.toISOString();
    const entry: LedgerEntry = {
      id: `${at}#${String(++seq).padStart(4, '0')}`,
      at,
      kind: r.change.kind,
      coins: r.change.coins,
      items: [...r.change.items, ...(r.change.owned ?? [])],
      balance: r.state.coins,
    };
    if (r.change.plot) entry.plotId = r.change.plot.id;
    await db.ledger.put(entry);
    const extra = (await db.ledger.count()) - LEDGER_LIMIT;
    if (extra > 0) await db.ledger.bulkDelete(await db.ledger.orderBy('at').limit(extra).primaryKeys());
    if (failAfterWrite) throw new Error('Fallo simulado');
    return r;
  });
}

/** Entrega el regalo de bienvenida si todavía no se ha entregado. Devuelve true si lo ha entregado ahora. */
export async function ensureWelcomeGift(db: AppDB = getDB(), now = new Date()): Promise<EconomyResult | null> {
  const r = await runEconomy(db, (s) => giveWelcomeGift(s), now);
  return r.ok ? r : r.reason === 'regalo-ya-entregado' ? null : r;
}

export const buyItem = (db: AppDB, shopId: string, itemId: string, quantity: number, now = new Date()) =>
  runEconomy(db, (s) => buy(s, shopId, itemId, quantity), now);

export const buyDecoration = (db: AppDB, decorId: string, quantity: number, now = new Date()) => runEconomy(db, (s) => buyDecor(s, decorId, quantity), now);

export const sellItem = (db: AppDB, itemId: string, quantity: number, now = new Date()) => runEconomy(db, (s) => sell(s, itemId, quantity), now);

export const plantSeed = (db: AppDB, plotId: string, sceneId: string, cropId: string, now = new Date()) =>
  runEconomy(
    db,
    async (s, readPlot) => {
      const current = (await readPlot(plotId)) ?? emptyPlot(plotId, sceneId);
      return plantWithSeed(s, { ...current, sceneId: current.sceneId ?? sceneId }, getCrop(cropId), now);
    },
    now,
  );

export const harvestCrop = (db: AppDB, plotId: string, sceneId: string, now = new Date()) =>
  runEconomy(
    db,
    async (s, readPlot) => {
      const current = (await readPlot(plotId)) ?? emptyPlot(plotId, sceneId);
      return harvestPlot(s, current, current.cropId ? getCrop(current.cropId) : undefined, now);
    },
    now,
  );

export async function listLedger(db: AppDB = getDB()): Promise<LedgerEntry[]> {
  return db.ledger.orderBy('at').toArray();
}

/** Saldo, inventario y capacidad, actualizados solos al cambiar (para las pantallas). */
export function useEconomy(): EconomyState | undefined {
  return useLiveQuery(() => loadEconomy(getDB()), []);
}
