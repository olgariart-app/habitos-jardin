// Interacciones con el entorno: qué hay en el punto tocado y dónde debe ponerse el
// personaje para usarlo. Lógica pura; la escena 3D solo traduce el toque a un punto.
import type { SceneDef } from './catalog/scenes';
import { nearestWalkable, type NavGrid } from './navigation';
import type { Vec2 } from './types';

export type Interactable = { kind: 'plot'; id: string; center: Vec2; size: number };

/** Elementos con los que se puede interactuar en un escenario. Se ampliará con más tipos. */
export function interactablesOf(scene: SceneDef): Interactable[] {
  return scene.plots.map((p) => ({ kind: 'plot', id: p.id, center: p.center, size: p.size }));
}

/** El elemento que hay en un punto, si hay alguno. */
export function interactableAt(list: Interactable[], p: Vec2): Interactable | null {
  return list.find((i) => Math.abs(p.x - i.center.x) <= i.size / 2 && Math.abs(p.z - i.center.z) <= i.size / 2) ?? null;
}

/** Punto libre junto al elemento, el más cercano al personaje, para caminar hasta él. */
export function approachPoint(grid: NavGrid, target: Interactable, from: Vec2): Vec2 | null {
  return nearestWalkable(grid, target.center, from);
}
