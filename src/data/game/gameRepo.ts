// Datos del juego en la base de datos local: mundo, parcelas, inventario y progresión.
// Usa sus propias tablas; no lee ni escribe nada de los hábitos.
import type { InventoryItem, Plot, ProgressEntry, WorldState } from '../../core/game/types';
import { clearPlot, emptyPlot } from '../../core/game/crops';
import { newWorld, sanitizeWorld } from '../../core/game/world';
import type { AppDB } from '../db';

/** Estado del mundo guardado, o uno nuevo si aún no hay (no se guarda hasta el primer cambio). */
export async function loadWorld(db: AppDB, now = new Date()): Promise<WorldState> {
  const saved = await db.world.get('main');
  return saved ? sanitizeWorld(saved, now.toISOString()) : newWorld(now.toISOString());
}

export async function saveWorld(db: AppDB, world: WorldState, now = new Date()): Promise<void> {
  await db.world.put({ ...world, id: 'main', updatedAt: now.toISOString() });
}

export async function listPlots(db: AppDB, sceneId?: string): Promise<Plot[]> {
  const all = await db.plots.toArray();
  return sceneId ? all.filter((p) => (p.sceneId ?? 'jardin') === sceneId) : all;
}

export async function getPlot(db: AppDB, id: string): Promise<Plot | undefined> {
  return db.plots.get(id);
}

export async function savePlot(db: AppDB, plot: Plot): Promise<void> {
  await db.plots.put(plot);
}

/** Quita el cultivo de una parcela y lo guarda en el momento. Devuelve la parcela vacía. */
export async function removeCrop(db: AppDB, plotId: string, sceneId: string): Promise<Plot> {
  return db.transaction('rw', db.plots, async () => {
    const current = (await db.plots.get(plotId)) ?? emptyPlot(plotId, sceneId);
    const next = clearPlot({ ...current, sceneId: current.sceneId ?? sceneId });
    await db.plots.put(next);
    return next;
  });
}

export async function getInventory(db: AppDB): Promise<InventoryItem[]> {
  return db.inventory.toArray();
}

/** Guarda la cantidad de un objeto; si llega a 0 se quita la fila. */
export async function setInventoryItem(db: AppDB, item: InventoryItem): Promise<void> {
  if (item.quantity <= 0) await db.inventory.delete(item.itemId);
  else await db.inventory.put(item);
}

/** Cambios que deben guardarse juntos (p. ej. recoger: parcela vacía + objeto al inventario). */
export async function saveTogether(db: AppDB, change: { plots?: Plot[]; inventory?: InventoryItem[]; world?: WorldState }): Promise<void> {
  await db.transaction('rw', [db.plots, db.inventory, db.world], async () => {
    for (const p of change.plots ?? []) await db.plots.put(p);
    for (const i of change.inventory ?? []) await setInventoryItem(db, i);
    if (change.world) await db.world.put({ ...change.world, id: 'main' });
  });
}

export async function getProgress<T>(db: AppDB, key: string): Promise<T | undefined> {
  return (await db.progress.get(key))?.value as T | undefined;
}

export async function setProgress(db: AppDB, entry: ProgressEntry): Promise<void> {
  await db.progress.put(entry);
}
