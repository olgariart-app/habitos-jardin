// Distribución de cada zona (modo de edición): una fila por zona con la posición de cada
// elemento que se ha movido y la decoración colocada. Solo se guarda una distribución válida
// y nunca más decoración de la comprada (contando todas las zonas).
import { useLiveQuery } from 'dexie-react-hooks';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { countPlaced, normalizeDecor, normalizeLayout, ownershipProblems, validateLayout, type Layout, type LayoutProblem } from '../../core/game/layout';
import type { OwnedItem, PlacedDecor, WorldState } from '../../core/game/types';
import type { AppDB } from '../db';

export type SavedLayout = { items: Layout; decor: PlacedDecor[] };

/** Distribución guardada de una zona (vacía = la de siempre). Ignora ids que ya no existen. */
export async function loadLayout(db: AppDB, scene: SceneDef): Promise<SavedLayout> {
  const row = await db.layout.get(scene.id);
  if (!row) return { items: {}, decor: [] };
  const items = normalizeLayout(scene, row.items ?? {});
  const decor = normalizeDecor(row.decor);
  // Si por lo que sea la guardada ya no es válida (p. ej. cambió la zona), se prueba sin la
  // decoración y, si aun así falla, se usa la de siempre. Nada se borra de la base de datos.
  if (!validateLayout(scene, items, decor).length) return { items, decor };
  if (!validateLayout(scene, items).length) return { items, decor: [] };
  return { items: {}, decor: [] };
}

export type SaveLayoutResult = { ok: true; layout: SavedLayout } | { ok: false; problems: LayoutProblem[] };

/**
 * Guarda la distribución si es válida, en una sola operación. Comprueba dentro de la misma
 * operación que haya unidades compradas para toda la decoración colocada en todas las zonas.
 * Si se da `world`, la posición del personaje se guarda a la vez.
 */
export async function saveLayout(db: AppDB, scene: SceneDef, layout: SavedLayout, world?: WorldState, now = new Date()): Promise<SaveLayoutResult> {
  const items = normalizeLayout(scene, layout.items);
  const decor = normalizeDecor(layout.decor);
  const problems = validateLayout(scene, items, decor);
  if (problems.length) return { ok: false, problems };
  const at = now.toISOString();
  return db.transaction('rw', db.layout, db.collection, db.world, async (): Promise<SaveLayoutResult> => {
    const others = (await db.layout.toArray()).filter((r) => r.sceneId !== scene.id).map((r) => normalizeDecor(r.decor));
    const owned = await db.collection.toArray();
    const missing = ownershipProblems(owned, countPlaced([...others, decor]));
    if (missing.length) return { ok: false, problems: missing };
    await db.layout.put({ sceneId: scene.id, items, decor, updatedAt: at });
    if (world) await db.world.put({ ...world, id: 'main', updatedAt: at });
    return { ok: true, layout: { items, decor } };
  });
}

/** Lo comprado, lo colocado y lo que queda guardado de cada decoración. */
export type DecorStock = { itemId: string; owned: number; placed: number; stored: number }[];

export function decorStock(owned: OwnedItem[], rows: { decor?: PlacedDecor[] }[]): DecorStock {
  const placed = countPlaced(rows.map((r) => normalizeDecor(r.decor)));
  return owned
    .filter((o) => o.quantity > 0)
    .map((o) => ({ itemId: o.itemId, owned: o.quantity, placed: placed[o.itemId] ?? 0, stored: Math.max(0, o.quantity - (placed[o.itemId] ?? 0)) }));
}

export async function loadDecorStock(db: AppDB): Promise<DecorStock> {
  return db.transaction('r', db.layout, db.collection, async () => decorStock(await db.collection.toArray(), await db.layout.toArray()));
}

/** Se actualiza sola cuando se compra, se coloca o se guarda decoración. */
export function useDecorStock(db: AppDB): DecorStock | undefined {
  return useLiveQuery(() => loadDecorStock(db), [db]);
}
