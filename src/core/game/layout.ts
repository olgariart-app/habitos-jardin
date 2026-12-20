// Distribución de una zona (modo de edición): dónde están la casa y las parcelas, y si una
// distribución es válida. Lógica pura: no sabe nada de modelos 3D ni de la base de datos.
// La zona de siempre (su ficha del catálogo) más la distribución guardada da la zona «real»
// con la que se camina, se toca y se dibuja.
import { getDecor } from './catalog/decor';
import type { ClearStrip, InteractableDef, MovableDef, Obstacle, SceneDef } from './catalog/scenes';
import { accessPoints, interactablesOf } from './interactions';
import { buildNavGrid, costAt, isWalkable, nearestWalkable, walkCosts } from './navigation';
import type { OwnedItem, PlacedDecor, Vec2 } from './types';

export type Layout = Record<string, Vec2>;

export type LayoutProblemKind = 'fuera' | 'solapa' | 'obstaculo' | 'camino' | 'inaccesible' | 'no-permitido' | 'sin-comprar';

/**
 * Lo que se puede mover en el modo de edición, sea un elemento de la zona (casa, parcelas) o
 * una decoración colocada. `layer`: 'suelo' se pisa (caminos, alfombras); 'objeto' estorba.
 */
export type EditItem = {
  id: string;
  name: string;
  kind: MovableDef['kind'] | 'decoracion';
  center: Vec2;
  w: number;
  d: number;
  layer: 'suelo' | 'objeto';
  rot: number;
  itemId?: string;
};

/** Huella de una decoración colocada (girada a cuartos de vuelta), o null si no se puede colocar. */
export function decorFootprint(p: Pick<PlacedDecor, 'itemId' | 'rot'>): { w: number; d: number; layer: 'suelo' | 'objeto' } | null {
  const pl = getDecor(p.itemId)?.placement;
  if (!pl) return null;
  const turned = (((p.rot % 4) + 4) % 4) % 2 === 1;
  return { w: turned ? pl.d : pl.w, d: turned ? pl.w : pl.d, layer: pl.layer };
}

/** Decoración válida para guardar: objetos que existen, números de verdad y giro entre 0 y 3. */
export function normalizeDecor(list: PlacedDecor[] | undefined): PlacedDecor[] {
  const seen = new Set<string>();
  return (list ?? [])
    .filter(
      (p) =>
        p && typeof p.id === 'string' && !seen.has(p.id) && seen.add(p.id) && Number.isFinite(p.x) && Number.isFinite(p.z) && !!getDecor(p.itemId)?.placement,
    )
    .map((p) => ({ id: p.id, itemId: p.itemId, x: p.x, z: p.z, rot: (((Math.round(p.rot) || 0) % 4) + 4) % 4 }));
}

/** Todo lo que se puede mover en la zona: elementos de la zona y decoración colocada. */
export function editItemsOf(scene: SceneDef, layout: Layout = {}, decor: PlacedDecor[] = []): EditItem[] {
  const movables = movablesOf(scene, layout).map(
    (m): EditItem => ({ id: m.id, name: m.name, kind: m.kind, center: m.center, w: m.w, d: m.d, layer: 'objeto', rot: 0 }),
  );
  const placed = normalizeDecor(decor).flatMap((p): EditItem[] => {
    const f = decorFootprint(p);
    const def = getDecor(p.itemId);
    return f && def
      ? [{ id: p.id, name: def.name, kind: 'decoracion', center: { x: p.x, z: p.z }, w: f.w, d: f.d, layer: f.layer, rot: p.rot, itemId: p.itemId }]
      : [];
  });
  return [...movables, ...placed];
}

/** Cuántas unidades de cada decoración hay colocadas (en una o varias zonas). */
export function countPlaced(lists: PlacedDecor[][]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const list of lists) for (const p of list) out[p.itemId] = (out[p.itemId] ?? 0) + 1;
  return out;
}

/** Decoración colocada de la que no hay suficientes unidades compradas. */
export function ownershipProblems(owned: OwnedItem[], placed: Record<string, number>): LayoutProblem[] {
  return Object.entries(placed)
    .filter(([itemId, n]) => n > (owned.find((o) => o.itemId === itemId)?.quantity ?? 0))
    .map(([itemId]) => ({
      id: itemId,
      kind: 'sin-comprar' as const,
      message: `No tienes suficientes unidades de ${getDecor(itemId)?.name.toLowerCase() ?? itemId}.`,
    }));
}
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

function layoutKey(scene: SceneDef, layout: Layout, decor: PlacedDecor[] = []): string {
  const n = normalizeLayout(scene, layout);
  const moved = Object.keys(n)
    .sort()
    .map((k) => `${k}:${n[k].x},${n[k].z}`)
    .join('|');
  const deco = normalizeDecor(decor)
    .map((p) => `${p.id}=${p.itemId}@${p.x},${p.z},${p.rot}`)
    .sort()
    .join('|');
  return deco ? `${moved}#${deco}` : moved;
}

const applied = new WeakMap<SceneDef, Map<string, SceneDef>>();

/**
 * La zona con la distribución aplicada: parcelas, obstáculos (y lo que va con cada elemento,
 * como las macetas de la casa) y elementos movibles en su nueva posición. Para la misma
 * distribución devuelve siempre el mismo objeto (así la cuadrícula de rutas se reutiliza).
 */
export function applyLayout(scene: SceneDef, layout: Layout = {}, decor: PlacedDecor[] = []): SceneDef {
  const key = layoutKey(scene, layout, decor);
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
  const shift = (p: Vec2, d: Vec2 | null) => (d ? { x: p.x + d.x, z: p.z + d.z } : p);
  // La decoración que estorba el paso es un obstáculo más (con su id como dueño).
  const decorObstacles = editItemsOf(scene, {}, decor)
    .filter((i) => i.kind === 'decoracion' && i.layer === 'objeto')
    .map((i): Obstacle => ({ kind: 'rect', id: i.id, owner: i.id, center: i.center, w: i.w, d: i.d }));
  const moved: SceneDef = {
    ...scene,
    obstacles: [
      ...scene.obstacles.map((o): Obstacle => {
        const d = delta(o.owner);
        return d ? { ...o, center: shift(o.center, d) } : o;
      }),
      ...decorObstacles,
    ],
    plots: scene.plots.map((p) => (n[p.id] ? { ...p, center: { ...n[p.id] } } : p)),
    movables: movablesOf(scene, n),
    interactables: scene.interactables?.map((i): InteractableDef => {
      const d = delta(i.owner);
      return d ? { ...i, center: shift(i.center, d), stand: i.stand && shift(i.stand, d) } : i;
    }),
  };
  if (byKey.size > 30) byKey.clear(); // durante la edición se prueban muchas posiciones
  byKey.set(key, moved);
  return moved;
}

// --- Comprobaciones -------------------------------------------------------------------

type Rect = { center: Vec2; w: number; d: number };
const rectsOverlap = (a: Rect, b: Rect) =>
  Math.abs(a.center.x - b.center.x) < (a.w + b.w) / 2 - 1e-6 && Math.abs(a.center.z - b.center.z) < (a.d + b.d) / 2 - 1e-6;

function rectHitsObstacle(m: Rect, o: Obstacle): boolean {
  if (o.kind === 'circle') {
    const dx = Math.max(0, Math.abs(o.center.x - m.center.x) - m.w / 2);
    const dz = Math.max(0, Math.abs(o.center.z - m.center.z) - m.d / 2);
    return Math.hypot(dx, dz) < o.r;
  }
  return Math.abs(o.center.x - m.center.x) < (o.w + m.w) / 2 && Math.abs(o.center.z - m.center.z) < (o.d + m.d) / 2;
}

/** Distancia de un tramo recto a un rectángulo (0 si lo cruza). */
function segmentRectDistance(s: ClearStrip, m: Rect): number {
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
 * - fuera: se sale de la zona por la que se puede andar;
 * - no-permitido: esa decoración no se puede poner en esta zona;
 * - solapa: pisa a otro elemento (lo que va en el suelo, como caminos y alfombras, puede
 *   quedar debajo de un objeto, pero no debajo de la casa o de una parcela);
 * - obstaculo: pisa un árbol, una roca, un mueble fijo o un hueco reservado;
 * - camino: un objeto tapa el camino (las losas de camino sí pueden ir encima);
 * - inaccesible: no se puede llegar andando a una parcela, una puerta, una escalera…
 */
export function validateLayout(scene: SceneDef, layout: Layout, decor: PlacedDecor[] = []): LayoutProblem[] {
  const items = editItemsOf(scene, layout, decor);
  const problems: LayoutProblem[] = [];
  const add = (id: string, kind: LayoutProblemKind, message: string) => {
    if (!problems.some((p) => p.id === id)) problems.push({ id, kind, message });
  };
  const lim = scene.walkLimit + 1e-6;
  const fixed = scene.obstacles.filter((o) => !o.owner);
  const reserved = (scene.reserved ?? []).map((r): Obstacle => ({ kind: 'rect', id: r.id, center: r.center, w: r.w, d: r.d }));
  // Zonas de uso que no tienen dueño (escaparate, estaciones, salidas): la decoración no las tapa.
  const spots = (scene.interactables ?? []).filter((i) => !i.owner).map((i): Obstacle => ({ kind: 'rect', id: i.id, center: i.center, w: i.w, d: i.d }));
  for (const m of items) {
    if (Math.abs(m.center.x) + m.w / 2 > lim || Math.abs(m.center.z) + m.d / 2 > lim) add(m.id, 'fuera', `${m.name} se sale de la zona.`);
    if (m.itemId && !getDecor(m.itemId)?.placement?.scenes.includes(scene.id)) add(m.id, 'no-permitido', `${m.name} no se puede poner aquí.`);
  }
  const clash = (a: EditItem, b: EditItem) => {
    if (a.kind === 'decoracion' && b.kind === 'decoracion') return a.layer === b.layer; // un objeto sí puede ir sobre una alfombra
    return true; // la casa y las parcelas no admiten nada encima ni debajo
  };
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (clash(items[i], items[j]) && rectsOverlap(items[i], items[j])) {
        add(items[i].id, 'solapa', `${items[i].name} se solapa con ${lower(items[j].name)}.`);
        add(items[j].id, 'solapa', `${items[j].name} se solapa con ${lower(items[i].name)}.`);
      }
    }
  }
  for (const m of items) {
    if (fixed.some((o) => rectHitsObstacle(m, o))) add(m.id, 'obstaculo', `${m.name} choca con algo que no se puede mover.`);
    if (m.kind === 'decoracion' && [...reserved, ...spots].some((o) => rectHitsObstacle(m, o)))
      add(m.id, 'obstaculo', `${m.name} tapa una zona que hay que dejar libre.`);
    if (m.layer === 'objeto' && (scene.keepClear ?? []).some((s) => segmentRectDistance(s, m) < s.width / 2)) add(m.id, 'camino', `${m.name} tapa el camino.`);
  }
  if (problems.length) return problems;

  // Se tiene que poder llegar andando a cada parcela, puerta, escalera, estación…
  const moved = applyLayout(scene, layout, decor);
  const grid = buildNavGrid(moved);
  const start = nearestWalkable(grid, moved.spawn);
  if (!start) return [{ id: items[0]?.id ?? '', kind: 'inaccesible', message: 'No queda sitio para andar.' }];
  const costs = walkCosts(grid, start);
  for (const t of interactablesOf(moved)) {
    let ok: boolean;
    if (t.stand) {
      const spot = isWalkable(grid, t.stand) ? t.stand : nearestWalkable(grid, t.stand);
      ok = !!spot && Math.hypot(spot.x - t.stand.x, spot.z - t.stand.z) < 0.5 && Number.isFinite(costAt(grid, costs, spot));
    } else ok = accessPoints(grid, t).some((q) => Number.isFinite(costAt(grid, costs, q)));
    if (ok) continue;
    const name = t.kind === 'plot' ? (moved.plots.find((p) => p.id === t.id)?.name ?? t.id) : t.name;
    // Se señala lo que más probablemente lo ha causado: el elemento si se ha movido, o la última decoración.
    const culprit = t.kind === 'plot' ? t.id : (t.owner ?? items.filter((i) => i.kind === 'decoracion').at(-1)?.id ?? t.id);
    add(culprit, 'inaccesible', t.kind === 'plot' ? `${name} queda encerrada: no se puede llegar andando.` : `No se puede llegar andando a ${lower(name)}.`);
  }
  for (const m of movablesOf(scene, layout)) {
    if (!m.access) continue;
    const door = { x: m.center.x + m.access.x, z: m.center.z + m.access.z };
    const spot = isWalkable(grid, door) ? door : nearestWalkable(grid, door);
    const reachable = spot && Math.hypot(spot.x - door.x, spot.z - door.z) < 0.5 && Number.isFinite(costAt(grid, costs, spot));
    if (!reachable) add(m.id, 'inaccesible', `No se puede llegar andando a la puerta de ${lower(m.name)}.`);
  }
  return problems;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Sitio libre para colocar una decoración nueva, lo más cerca posible de `near`, en la
 * cuadrícula interna de la zona. Prueba en orden de distancia hasta encontrar uno con el que
 * toda la distribución sea válida. Si no hay ninguno, null (se puede colocar a mano).
 */
export function findFreeSpot(
  scene: SceneDef,
  layout: Layout,
  decor: PlacedDecor[],
  item: Omit<PlacedDecor, 'x' | 'z'>,
  near: Vec2,
  maxTries = 400,
): Vec2 | null {
  const f = decorFootprint(item);
  if (!f) return null;
  const step = scene.placeStep ?? 0.25;
  const lim = scene.walkLimit;
  const seen = new Map<string, Vec2>();
  for (let x = -lim; x <= lim + 1e-6; x += step) {
    for (let z = -lim; z <= lim + 1e-6; z += step) {
      const p = placeWithin(scene, f, { x, z });
      seen.set(`${p.x},${p.z}`, p);
    }
  }
  const candidates = [...seen.values()];
  candidates.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
  for (const p of candidates.slice(0, maxTries)) {
    const next = [...decor, { ...item, x: p.x, z: p.z }];
    if (!validateLayout(scene, layout, next).length) return p;
  }
  return null;
}
