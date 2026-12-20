// Rutas para «tocar y caminar»: una cuadrícula interna (no se ve) marca por dónde se puede
// andar y A* busca el camino. Después se suaviza en tramos rectos para que el movimiento
// sea continuo y natural. Lógica pura: sirve para cualquier escenario del catálogo.
import type { Obstacle, SceneDef } from './catalog/scenes';
import type { Vec2 } from './types';

export const CHARACTER_RADIUS = 0.3;

export type NavGrid = {
  cell: number;
  n: number;
  half: number;
  blocked: Uint8Array; // 1 = no se puede pisar
};

function hits(o: Obstacle, x: number, z: number, pad: number): boolean {
  if (o.kind === 'circle') {
    const dx = x - o.center.x;
    const dz = z - o.center.z;
    return dx * dx + dz * dz < (o.r + pad) * (o.r + pad);
  }
  return Math.abs(x - o.center.x) < o.w / 2 + pad && Math.abs(z - o.center.z) < o.d / 2 + pad;
}

/** Crea la cuadrícula de un escenario. Se calcula una vez por escenario (ver navGridFor). */
export function buildNavGrid(scene: Pick<SceneDef, 'size' | 'walkLimit' | 'cell' | 'obstacles'>, radius = CHARACTER_RADIUS): NavGrid {
  const n = Math.round(scene.size / scene.cell);
  const half = scene.size / 2;
  const blocked = new Uint8Array(n * n);
  for (let ix = 0; ix < n; ix++) {
    for (let iz = 0; iz < n; iz++) {
      const x = -half + (ix + 0.5) * scene.cell;
      const z = -half + (iz + 0.5) * scene.cell;
      const outside = Math.abs(x) > scene.walkLimit || Math.abs(z) > scene.walkLimit;
      blocked[ix * n + iz] = outside || scene.obstacles.some((o) => hits(o, x, z, radius)) ? 1 : 0;
    }
  }
  return { cell: scene.cell, n, half, blocked };
}

const cache = new WeakMap<object, NavGrid>();
/** Cuadrícula de un escenario, guardada para no recalcularla. */
export function navGridFor(scene: SceneDef): NavGrid {
  let g = cache.get(scene);
  if (!g) {
    g = buildNavGrid(scene);
    cache.set(scene, g);
  }
  return g;
}

const center = (g: NavGrid, i: number) => -g.half + (i + 0.5) * g.cell;
const toCell = (g: NavGrid, v: number) => Math.min(g.n - 1, Math.max(0, Math.floor((v + g.half) / g.cell)));

export function isWalkable(g: NavGrid, p: Vec2): boolean {
  return g.blocked[toCell(g, p.x) * g.n + toCell(g, p.z)] === 0;
}

/** Punto libre más cercano (por si se toca dentro de un obstáculo, p. ej. una parcela). */
export function nearestWalkable(g: NavGrid, p: Vec2, from?: Vec2): Vec2 | null {
  const cx = toCell(g, p.x);
  const cz = toCell(g, p.z);
  let best: Vec2 | null = null;
  let bestScore = Infinity;
  for (let r = 0; r < g.n; r++) {
    for (let ix = cx - r; ix <= cx + r; ix++) {
      for (let iz = cz - r; iz <= cz + r; iz++) {
        if (Math.max(Math.abs(ix - cx), Math.abs(iz - cz)) !== r) continue;
        if (ix < 0 || iz < 0 || ix >= g.n || iz >= g.n || g.blocked[ix * g.n + iz]) continue;
        const q = { x: center(g, ix), z: center(g, iz) };
        // Entre puntos igual de cercanos al objetivo, el más cercano al personaje.
        const score = Math.hypot(q.x - p.x, q.z - p.z) * 10 + (from ? Math.hypot(q.x - from.x, q.z - from.z) * 0.01 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = q;
        }
      }
    }
    if (best) return best;
  }
  return null;
}

function lineIsClear(g: NavGrid, a: Vec2, b: Vec2): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (g.cell / 3));
  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    if (!isWalkable(g, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
  }
  return true;
}

/**
 * Puntos por los que pasa el personaje para ir de `from` a `to` rodeando obstáculos,
 * ya suavizados en tramos rectos. Lista vacía si no hay camino.
 */
export function findPath(g: NavGrid, from: Vec2, to: Vec2): Vec2[] {
  const goal = isWalkable(g, to) ? to : nearestWalkable(g, to, from);
  if (!goal) return [];
  const start = isWalkable(g, from) ? from : nearestWalkable(g, from);
  if (!start) return [];
  if (lineIsClear(g, start, goal)) return [goal];

  const { n, blocked } = g;
  const sIdx = toCell(g, start.x) * n + toCell(g, start.z);
  const gIdx = toCell(g, goal.x) * n + toCell(g, goal.z);
  const cost = new Float32Array(n * n).fill(Infinity);
  const f = new Float32Array(n * n).fill(Infinity);
  const came = new Int32Array(n * n).fill(-1);
  const closed = new Uint8Array(n * n);
  const inOpen = new Uint8Array(n * n);
  const open: number[] = [sIdx];
  inOpen[sIdx] = 1;
  const h = (i: number) => {
    const dx = Math.abs(Math.floor(i / n) - Math.floor(gIdx / n));
    const dz = Math.abs((i % n) - (gIdx % n));
    return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
  };
  cost[sIdx] = 0;
  f[sIdx] = h(sIdx);

  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    inOpen[cur] = 0;
    if (cur === gIdx) break;
    closed[cur] = 1;
    const cx = Math.floor(cur / n);
    const cz = cur % n;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
        const ni = nx * n + nz;
        if (blocked[ni] || closed[ni]) continue;
        if (dx && dz && (blocked[nx * n + cz] || blocked[cx * n + nz])) continue; // sin cortar esquinas
        const c = cost[cur] + (dx && dz ? Math.SQRT2 : 1);
        if (c < cost[ni]) {
          cost[ni] = c;
          f[ni] = c + h(ni);
          came[ni] = cur;
          if (!inOpen[ni]) {
            inOpen[ni] = 1;
            open.push(ni);
          }
        }
      }
    }
  }
  if (came[gIdx] === -1) return [];

  const cells: Vec2[] = [];
  for (let i = gIdx; i !== sIdx && i !== -1; i = came[i]) cells.push({ x: center(g, Math.floor(i / n)), z: center(g, i % n) });
  cells.reverse();
  cells[cells.length - 1] = goal;

  // Suavizado: se salta los puntos intermedios cuando hay línea recta libre.
  const out: Vec2[] = [];
  let anchor = start;
  let k = 0;
  while (k < cells.length) {
    let far = k;
    for (let j = cells.length - 1; j > k; j--) {
      if (lineIsClear(g, anchor, cells[j])) {
        far = j;
        break;
      }
    }
    out.push(cells[far]);
    anchor = cells[far];
    k = far + 1;
  }
  return out;
}

/**
 * Distancia andando (en metros) desde `from` hasta cada casilla de la cuadrícula, rodeando
 * obstáculos (Infinity = no se puede llegar). Sirve para elegir, entre varios sitios posibles,
 * el que está más cerca de verdad y no solo en línea recta.
 */
export function walkCosts(g: NavGrid, from: Vec2): Float32Array {
  const { n, blocked } = g;
  const cost = new Float32Array(n * n).fill(Infinity);
  const start = isWalkable(g, from) ? from : nearestWalkable(g, from);
  if (!start) return cost;
  const s = toCell(g, start.x) * n + toCell(g, start.z);
  cost[s] = 0;
  const done = new Uint8Array(n * n);
  // Cola de prioridad sencilla (montículo binario) sobre índices de casilla.
  const heap: number[] = [s];
  const less = (a: number, b: number) => cost[heap[a]] < cost[heap[b]];
  const swap = (a: number, b: number) => ([heap[a], heap[b]] = [heap[b], heap[a]]);
  const push = (i: number) => {
    heap.push(i);
    for (let k = heap.length - 1; k > 0; ) {
      const p = (k - 1) >> 1;
      if (!less(k, p)) break;
      swap(k, p);
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ; ) {
        const l = 2 * k + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && less(l, m)) m = l;
        if (r < heap.length && less(r, m)) m = r;
        if (m === k) break;
        swap(k, m);
        k = m;
      }
    }
    return top;
  };
  while (heap.length) {
    const cur = pop();
    if (done[cur]) continue;
    done[cur] = 1;
    const cx = Math.floor(cur / n);
    const cz = cur % n;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
        const ni = nx * n + nz;
        if (blocked[ni] || done[ni]) continue;
        if (dx && dz && (blocked[nx * n + cz] || blocked[cx * n + nz])) continue;
        const c = cost[cur] + (dx && dz ? Math.SQRT2 : 1) * g.cell;
        if (c < cost[ni]) {
          cost[ni] = c;
          push(ni);
        }
      }
    }
  }
  return cost;
}

/** Distancia andando hasta un punto, leída de un mapa de `walkCosts`. */
export function costAt(g: NavGrid, costs: Float32Array, p: Vec2): number {
  return costs[toCell(g, p.x) * g.n + toCell(g, p.z)];
}

/** Casillas libres cuyo centro está a `reach` metros o menos de un rectángulo (sus bordes). */
export function walkableCellsNear(g: NavGrid, rect: { center: Vec2; w: number; d: number }, reach: number): Vec2[] {
  const out: Vec2[] = [];
  const x0 = toCell(g, rect.center.x - rect.w / 2 - reach);
  const x1 = toCell(g, rect.center.x + rect.w / 2 + reach);
  const z0 = toCell(g, rect.center.z - rect.d / 2 - reach);
  const z1 = toCell(g, rect.center.z + rect.d / 2 + reach);
  for (let ix = x0; ix <= x1; ix++) {
    for (let iz = z0; iz <= z1; iz++) {
      if (g.blocked[ix * g.n + iz]) continue;
      const q = { x: center(g, ix), z: center(g, iz) };
      const dx = Math.max(0, Math.abs(q.x - rect.center.x) - rect.w / 2);
      const dz = Math.max(0, Math.abs(q.z - rect.center.z) - rect.d / 2);
      if (Math.hypot(dx, dz) <= reach) out.push(q);
    }
  }
  return out;
}
