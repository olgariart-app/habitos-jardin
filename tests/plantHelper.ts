// Ayuda para las pruebas: planta dando antes la semilla necesaria (plantar ya gasta semillas).
import { getCrop } from '../src/core/game/catalog/crops';
import type { AppDB } from '../src/data/db';
import { plantSeed } from '../src/data/game/economyRepo';

export async function plantCrop(db: AppDB, plotId: string, sceneId: string, cropId: string, now: Date) {
  const seed = getCrop(cropId)?.seedItemId;
  if (seed) {
    await db.transaction('rw', db.inventory, async () => {
      const have = (await db.inventory.get(seed))?.quantity ?? 0;
      await db.inventory.put({ itemId: seed, quantity: have + 1 });
    });
  }
  const r = await plantSeed(db, plotId, sceneId, cropId, now);
  return r.ok ? { ok: true as const, plot: r.change.plot! } : { ok: false as const, reason: r.reason, plot: (await db.plots.get(plotId)) ?? null };
}
