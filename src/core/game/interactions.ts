// Interacciones con el entorno: qué hay en el punto tocado y dónde debe ponerse el
// personaje para usarlo. Lógica pura; la escena 3D solo traduce el toque a un punto.
import type { InteractableDef, SceneDef } from './catalog/scenes';
import { CHARACTER_RADIUS, costAt, isWalkable, nearestWalkable, walkableCellsNear, walkCosts, type NavGrid } from './navigation';
import type { Vec2 } from './types';

export type Interactable =
  | { kind: 'plot'; id: string; center: Vec2; size: number; w: number; d: number; stand?: undefined }
  | ({ size: number } & InteractableDef);

/** Elementos con los que se puede interactuar en un escenario: parcelas y lo que diga su ficha. */
export function interactablesOf(scene: SceneDef): Interactable[] {
  return [
    ...scene.plots.map((p): Interactable => ({ kind: 'plot', id: p.id, center: p.center, size: p.size, w: p.w ?? p.size, d: p.d ?? p.size })),
    ...(scene.interactables ?? []).map((i): Interactable => ({ ...i, size: Math.min(i.w, i.d) })),
  ];
}

/** Margen alrededor de cada elemento que también cuenta como tocarlo (dedos en un móvil). */
export const TAP_MARGIN = 0.2;

/** El elemento que hay en un punto (con un pequeño margen), el más cercano si hay varios. */
export function interactableAt(list: Interactable[], p: Vec2, margin = TAP_MARGIN): Interactable | null {
  const hits = list.filter((i) => Math.abs(p.x - i.center.x) <= i.w / 2 + margin && Math.abs(p.z - i.center.z) <= i.d / 2 + margin);
  hits.sort((a, b) => Math.hypot(p.x - a.center.x, p.z - a.center.z) - Math.hypot(p.x - b.center.x, p.z - b.center.z));
  return hits[0] ?? null;
}

/**
 * Distancia máxima entre el borde del elemento y el sitio donde se pone el personaje para
 * usarlo: su radio y un poco más (la casilla libre más próxima a cualquier lado del bancal).
 */
export const REACH = CHARACTER_RADIUS + 0.4;

/** Sitios libres junto al elemento (por cualquiera de sus lados) desde los que se puede usar. */
export function accessPoints(grid: NavGrid, target: Interactable): Vec2[] {
  // Solo frente a un lado (no en las esquinas en diagonal): así el personaje queda mirando a
  // la parcela y no a medias entre dos.
  const side = 0.05;
  return walkableCellsNear(grid, { center: target.center, w: target.w, d: target.d }, REACH).filter(
    (q) => Math.abs(q.x - target.center.x) <= target.w / 2 + side || Math.abs(q.z - target.center.z) <= target.d / 2 + side,
  );
}

/**
 * Punto libre junto al elemento al que se llega antes andando desde donde está el personaje,
 * por el lado que sea (también el del camino): nunca hace rodear la parcela sin necesidad.
 * Entre sitios igual de lejos, el más centrado en el lado. Si no hay ninguno al alcance, el
 * punto libre más cercano al elemento.
 */
export function approachPoint(grid: NavGrid, target: Interactable, from: Vec2): Vec2 | null {
  // Puertas, escaleras… tienen un sitio fijo delante.
  if (target.stand) return isWalkable(grid, target.stand) ? target.stand : nearestWalkable(grid, target.stand, from);
  const spots = accessPoints(grid, target);
  if (spots.length) {
    const costs = walkCosts(grid, from);
    let best: Vec2 | null = null;
    let bestScore = Infinity;
    for (const q of spots) {
      const c = costAt(grid, costs, q);
      if (!Number.isFinite(c)) continue;
      const score = c + 0.15 * Math.hypot(q.x - target.center.x, q.z - target.center.z);
      if (score < bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (best) return best;
  }
  return nearestWalkable(grid, target.center, from);
}
