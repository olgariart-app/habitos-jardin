// Tocar y caminar: convierte un toque en una ruta (rodeando obstáculos) y, si se ha tocado
// algo con lo que se puede interactuar, camina hasta su lado. Toda la lógica es de core/game.
import type { SceneDef } from '../../core/game/catalog/scenes';
import { approachPoint, interactableAt, interactablesOf } from '../../core/game/interactions';
import { findPath, navGridFor } from '../../core/game/navigation';
import type { Vec2 } from '../../core/game/types';
import { getRuntime, setRuntime } from '../engine/runtime';

export function goTo(scene: SceneDef, point: Vec2): boolean {
  const rt = getRuntime();
  const from = rt.walker?.character ?? rt.world?.character;
  if (!from) return false;
  const grid = navGridFor(scene);
  const target = interactableAt(interactablesOf(scene), point);
  const dest = target ? approachPoint(grid, target, from.position) : point;
  if (!dest) return false;
  const path = findPath(grid, from.position, dest);
  if (!path.length) return false;
  setRuntime({
    walker: { character: from, path },
    marker: { at: path[path.length - 1], stamp: (rt.marker?.stamp ?? 0) + 1 },
    pending: target,
    active: null,
  });
  return true;
}
