// Distribución del jardín guardada (modo de edición): una fila por zona con la posición de
// cada elemento que se ha movido. Solo se guarda una distribución válida.
import type { SceneDef } from '../../core/game/catalog/scenes';
import { normalizeLayout, validateLayout, type Layout, type LayoutProblem } from '../../core/game/layout';
import type { WorldState } from '../../core/game/types';
import type { AppDB } from '../db';

/** Distribución guardada de una zona (vacía = la de siempre). Ignora ids que ya no existen. */
export async function loadLayout(db: AppDB, scene: SceneDef): Promise<Layout> {
  const row = await db.layout.get(scene.id);
  if (!row) return {};
  const layout = normalizeLayout(scene, row.items ?? {});
  // Si por lo que sea la guardada ya no es válida (p. ej. cambió el jardín), se usa la de siempre.
  return validateLayout(scene, layout).length ? {} : layout;
}

export type SaveLayoutResult = { ok: true; layout: Layout } | { ok: false; problems: LayoutProblem[] };

/**
 * Guarda la distribución si es válida, en una sola operación. Si se da `world`, la posición
 * del personaje se guarda a la vez (por si ha quedado debajo de algo que se ha movido).
 */
export async function saveLayout(db: AppDB, scene: SceneDef, layout: Layout, world?: WorldState, now = new Date()): Promise<SaveLayoutResult> {
  const clean = normalizeLayout(scene, layout);
  const problems = validateLayout(scene, clean);
  if (problems.length) return { ok: false, problems };
  const at = now.toISOString();
  await db.transaction('rw', db.layout, db.world, async () => {
    await db.layout.put({ sceneId: scene.id, items: clean, updatedAt: at });
    if (world) await db.world.put({ ...world, id: 'main', updatedAt: at });
  });
  return { ok: true, layout: clean };
}
