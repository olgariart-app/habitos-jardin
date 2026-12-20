// Tocar y caminar: convierte un toque en una ruta (rodeando obstáculos) y, si se ha tocado
// algo con lo que se puede interactuar, camina hasta su lado. Al llegar se abre su panel
// (ver GameView). Tocar otra cosa mientras camina cambia el destino; alejarse cierra el
// panel. Toda la lógica de rutas es de core/game.
import type { SceneDef } from '../../core/game/catalog/scenes';
import { approachPoint, interactableAt, interactablesOf } from '../../core/game/interactions';
import { findPath, navGridFor } from '../../core/game/navigation';
import type { Vec2 } from '../../core/game/types';
import { getRuntime, setRuntime } from '../engine/runtime';

/** Cierra el panel abierto y quita el resaltado (el personaje se queda donde está). */
export function closeInteraction(): void {
  setRuntime({ active: null });
}

export function goTo(scene: SceneDef, point: Vec2): boolean {
  const rt = getRuntime();
  const from = rt.walker?.character ?? rt.world?.character;
  if (!from) return false;
  const grid = navGridFor(scene);
  const target = interactableAt(interactablesOf(scene), point);
  // Tocar la parcela cuyo panel ya está abierto no cambia nada.
  if (target && rt.active?.id === target.id && !rt.walker?.path.length) return true;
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
