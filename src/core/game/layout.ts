// Distribución de una zona (modo de edición): dónde están la casa y las parcelas, y si una
// distribución es válida. Lógica pura: no sabe nada de modelos 3D ni de la base de datos.
// La zona de siempre (su ficha del catálogo) más la distribución guardada da la zona «real»
// con la que se camina, se toca y se dibuja.
import type { ClearStrip, MovableDef, Obstacle, SceneDef } from './catalog/scenes';
import { accessPoints, interactablesOf } from './interactions';
import { buildNavGrid, costAt, isWalkable, nearestWalkable, walkCosts } from './navigation';
import type { Vec2 } from './types';

export type Layout = Record<string, Vec2>;

export type LayoutProblemKind = 'fuera' | 'solapa' | 'obstaculo' | 'camino' | 'inaccesible';
export type LayoutProblem = { id: string; kind: LayoutProblemKind; message: string };

/** Elementos movibles de la zona con su posición según la distribución. */
export function movablesOf(scene: SceneDef, layout: Layout = {}): MovableDef[] {
  return (scene.movables ?? []).map((m) => (layout[m.id] ? { ...m, center: { ...layout[m.id] } } : m));
}

/** Ajusta un valor a la cuadrícula interna de colocación. */
export function snap(v: number, step: number): number {
  return Math.round(v / step) * step;
}

/** Posición ajustada a la cuadrícula y dentro de los límites de la zona para ese elemento. */
export function placeWithin(scene: SceneDef, m: Pick<MovableDef, 'w' | 'd'>, p: Vec2): Vec2 {
  const step = scene.placeStep ?? 0.25;
  const lim = scene.walkLimit;
  // Ajustada a la cuadrícula sin salirse: si al redondear se sale, la casilla anterior.
  const fit = (v: number, half: number) => {
    const lo = -lim + half;
    const hi = lim - half;
    const s = snap(Math.min(hi, Math.max(lo, v)), step);
    const out = s > hi + 1e-9 ? Math.floor(hi / step) * step : s < lo - 1e-9 ? Math.ceil(lo / step) * step : s;
    return Math.round(out * 1000) / 1000; // sin restos como 0.30000000000000004
  };
  return { x: fit(p.x, m.w / 2), z: fit(p.z, m.d / 2) };
}

/** Solo las posiciones que de verdad han cambiado respecto a las de siempre. */
export function normalizeLayout(scene: SceneDef, layout: Layout): Layout {
  const out: Layout = {};
  for (const m of scene.movables ?? []) {
    const p = layout[m.id];
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    if (Math.abs(p.x - m.center.x) < 1e-6 && Math.abs(p.z - m.center.z) < 1e-6) continue;
    out[m.id] = { x: p.x, z: p.z };
  }
  return out;
}

export function sameLayout(scene: SceneDef, a: Layout, b: Layout): boolean {
  return layoutKey(scene, a) === layoutKey(scene, b);
}

function layoutKey(scene: SceneDef, layout: Layout): string {
  const n = normalizeLayout(scene, layout);
  return Object.keys(n)
    .sort()
    .map((k) => `${k}:${n[k].x},${n[k].z}`)
    .join('|');
}

const applied = new WeakMap<SceneDef, Map<string, SceneDef>>();

/**
 * La zona con la distribución aplicada: parcelas, obstáculos (y lo que va con cada elemento,
 * como las macetas de la casa) y elementos movibles en su nueva posición. Para la misma
 * distribución devuelve siempre el mismo objeto (así la cuadrícula de rutas se reutiliza).
 */
export function applyLayout(scene: SceneDef, layout: Layout = {}): SceneDef {
  const key = layoutKey(scene, layout);
  if (!key) return scene;
  let byKey = applied.get(scene);
  if (!byKey) applied.set(scene, (byKey = new Map()));
  const hit = byKey.get(key);
  if (hit) return hit;
  const n = normalizeLayout(scene, layout);
  const delta = (owner?: string): Vec2 | null => {
    if (!owner || !n[owner]) return null;
    const base = scene.movables?.find((m) => m.id === owner);
    return base ? { x: n[owner].x - base.center.x, z: n[owner].z - base.center.z } : null;
  };
  const moved: SceneDef = {
    ...scene,
    obstacles: scene.obstacles.map((o): Obstacle => {
      const d = delta(o.owner);
      return d ? { ...o, center: { x: o.center.x + d.x, z: o.center.z + d.z } } : o;
    }),
    plots: scene.plots.map((p) => (n[p.id] ? { ...p, center: { ...n[p.id] } } : p)),
    movables: movablesOf(scene, n),
  };
  if (byKey.size > 30) byKey.clear(); // durante la edición se prueban muchas posiciones
  byKey.set(key, moved);
  return moved;
}

// --- Comprobaciones -------------------------------------------------------------------

const rectsOverlap = (a: MovableDef, b: MovableDef) =>
  Math.abs(a.center.x - b.center.x) < (a.w + b.w) / 2 - 1e-6 && Math.abs(a.center.z - b.center.z) < (a.d + b.d) / 2 - 1e-6;

function rectHitsObstacle(m: MovableDef, o: Obstacle): boolean {
  if (o.kind === 'circle') {
    const dx = Math.max(0, Math.abs(o.center.x - m.center.x) - m.w / 2);
    const dz = Math.max(0, Math.abs(o.center.z - m.center.z) - m.d / 2);
    return Math.hypot(dx, dz) < o.r;
  }
  return Math.abs(o.center.x - m.center.x) < (o.w + m.w) / 2 && Math.abs(o.center.z - m.center.z) < (o.d + m.d) / 2;
}

/** Distancia de un tramo recto a un rectángulo (0 si lo cruza). */
function segmentRectDistance(s: ClearStrip, m: MovableDef): number {
  const steps = Math.max(2, Math.ceil(Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z) / 0.05));
  let best = Infinity;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = s.from.x + (s.to.x - s.from.x) * t;
    const z = s.from.z + (s.to.z - s.from.z) * t;
    const dx = Math.max(0, Math.abs(x - m.center.x) - m.w / 2);
    const dz = Math.max(0, Math.abs(z - m.center.z) - m.d / 2);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/**
 * Problemas de una distribución (lista vacía = válida):
 * - fuera: el elemento se sale de la zona por la que se puede andar;
 * - solapa: pisa a otro elemento movible;
 * - obstaculo: pisa un árbol, un arbusto o una roca;
 * - camino: tapa el camino;
 * - inaccesible: no se puede llegar andando a una parcela o a la puerta de la casa.
 */
export function validateLayout(scene: SceneDef, layout: Layout): LayoutProblem[] {
  const items = movablesOf(scene, layout);
  const problems: LayoutProblem[] = [];
  const add = (id: string, kind: LayoutProblemKind, message: string) => {
    if (!problems.some((p) => p.id === id)) problems.push({ id, kind, message });
  };
  const lim = scene.walkLimit + 1e-6;
  const fixed = scene.obstacles.filter((o) => !o.owner);
  for (const m of items) {
    if (Math.abs(m.center.x) + m.w / 2 > lim || Math.abs(m.center.z) + m.d / 2 > lim) add(m.id, 'fuera', `${m.name} se sale del jardín.`);
  }
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (rectsOverlap(items[i], items[j])) {
        add(items[i].id, 'solapa', `${items[i].name} se solapa con ${lower(items[j].name)}.`);
        add(items[j].id, 'solapa', `${items[j].name} se solapa con ${lower(items[i].name)}.`);
      }
    }
  }
  for (const m of items) {
    if (fixed.some((o) => rectHitsObstacle(m, o))) add(m.id, 'obstaculo', `${m.name} choca con un árbol, un arbusto o una roca.`);
    if ((scene.keepClear ?? []).some((s) => segmentRectDistance(s, m) < s.width / 2)) add(m.id, 'camino', `${m.name} tapa el camino.`);
  }
  if (problems.length) return problems;

  // Se tiene que poder llegar andando a cada parcela y a la puerta de la casa.
  const moved = applyLayout(scene, layout);
  const grid = buildNavGrid(moved);
  const start = nearestWalkable(grid, moved.spawn);
  if (!start) return [{ id: items[0]?.id ?? '', kind: 'inaccesible', message: 'No queda sitio para andar.' }];
  const costs = walkCosts(grid, start);
  for (const plot of interactablesOf(moved)) {
    const ok = accessPoints(grid, plot).some((q) => Number.isFinite(costAt(grid, costs, q)));
    const name = moved.plots.find((p) => p.id === plot.id)?.name ?? plot.id;
    if (!ok) add(plot.id, 'inaccesible', `${name} queda encerrada: no se puede llegar andando.`);
  }
  for (const m of items) {
    if (!m.access) continue;
    const door = { x: m.center.x + m.access.x, z: m.center.z + m.access.z };
    const spot = isWalkable(grid, door) ? door : nearestWalkable(grid, door);
    const reachable = spot && Math.hypot(spot.x - door.x, spot.z - door.z) < 0.5 && Number.isFinite(costAt(grid, costs, spot));
    if (!reachable) add(m.id, 'inaccesible', `No se puede llegar andando a la puerta de ${lower(m.name)}.`);
  }
  return problems;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
