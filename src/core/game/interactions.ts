// Interacciones con el entorno: qué hay en el punto tocado y dónde debe ponerse el
// personaje para usarlo. Lógica pura; la escena 3D solo traduce el toque a un punto.
import type { SceneDef } from './catalog/scenes';
import { nearestWalkable, type NavGrid } from './navigation';
import type { Vec2 } from './types';

export type Interactable = { kind: 'plot'; id: string; center: Vec2; size: number; w: number; d: number };

/** Elementos con los que se puede interactuar en un escenario. Se ampliará con más tipos. */
export function interactablesOf(scene: SceneDef): Interactable[] {
  return scene.plots.map((p) => ({ kind: 'plot', id: p.id, center: p.center, size: p.size, w: p.w ?? p.size, d: p.d ?? p.size }));
}

/** Margen alrededor de cada elemento que también cuenta como tocarlo (dedos en un móvil). */
export const TAP_MARGIN = 0.2;

/** El elemento que hay en un punto (con un pequeño margen), el más cercano si hay varios. */
export function interactableAt(list: Interactable[], p: Vec2, margin = TAP_MARGIN): Interactable | null {
  const hits = list.filter((i) => Math.abs(p.x - i.center.x) <= i.w / 2 + margin && Math.abs(p.z - i.center.z) <= i.d / 2 + margin);
  hits.sort((a, b) => Math.hypot(p.x - a.center.x, p.z - a.center.z) - Math.hypot(p.x - b.center.x, p.z - b.center.z));
  return hits[0] ?? null;
}

/** Punto libre junto al elemento, el más cercano al personaje, para caminar hasta él. */
export function approachPoint(grid: NavGrid, target: Interactable, from: Vec2): Vec2 | null {
  return nearestWalkable(grid, target.center, from);
}
