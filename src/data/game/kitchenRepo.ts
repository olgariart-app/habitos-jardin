// Cocina y escaparate en la base de datos. Cada operación es una sola transacción con el
// inventario (ver economyRepo.runEconomy): los ingredientes y lo elaborado, o el producto y su
// hueco del escaparate, cambian juntos o no cambia nada. Se guarda en «progress».
import { useLiveQuery } from 'dexie-react-hooks';
import { collectRecipe, KITCHEN_KEY, startRecipe, type KitchenState } from '../../core/game/kitchen';
import { placeOnShowcase, removeFromShowcase, SHOWCASE_KEY, type ShowcaseState } from '../../core/game/showcase';
import { getDB, type AppDB } from '../db';
import { runEconomy } from './economyRepo';

const asRecord = <T>(v: unknown): Record<string, T> => (v && typeof v === 'object' ? (v as Record<string, T>) : {});

export const startCooking = (db: AppDB, stationId: string, machineId: string, recipeId: string, now = new Date()) =>
  runEconomy(db, async (s, _p, read) => startRecipe(s, asRecord(await read(KITCHEN_KEY)), stationId, machineId, recipeId, now), now);

export const collectCooking = (db: AppDB, stationId: string, now = new Date()) =>
  runEconomy(db, async (s, _p, read) => collectRecipe(s, asRecord(await read(KITCHEN_KEY)), stationId, now), now);

export const showOnShowcase = (db: AppDB, slotId: string, itemId: string, slots: string[], now = new Date()) =>
  runEconomy(db, async (s, _p, read) => placeOnShowcase(s, asRecord(await read(SHOWCASE_KEY)), slotId, itemId, slots), now);

export const takeFromShowcase = (db: AppDB, slotId: string, now = new Date()) =>
  runEconomy(db, async (s, _p, read) => removeFromShowcase(s, asRecord(await read(SHOWCASE_KEY)), slotId), now);

export async function loadKitchen(db: AppDB = getDB()): Promise<KitchenState> {
  return asRecord((await db.progress.get(KITCHEN_KEY))?.value);
}
export async function loadShowcase(db: AppDB = getDB()): Promise<ShowcaseState> {
  return asRecord((await db.progress.get(SHOWCASE_KEY))?.value);
}

/** Lo que se elabora en cada estación (se actualiza solo). */
export function useKitchen(): KitchenState | undefined {
  return useLiveQuery(() => loadKitchen(getDB()), []);
}
/** Lo expuesto en el escaparate (se actualiza solo). */
export function useShowcase(): ShowcaseState | undefined {
  return useLiveQuery(() => loadShowcase(getDB()), []);
}
