// Distribución del jardín (modo de edición) y acceso a las parcelas: lógica pura.
import { describe, expect, it } from 'vitest';
import { GARDEN_SCENE, HOUSE } from '../src/core/game/catalog/garden';
import { applyLayout, movablesOf, normalizeLayout, placeWithin, validateLayout } from '../src/core/game/layout';
import { approachPoint, interactablesOf } from '../src/core/game/interactions';
import { findPath, isWalkable, navGridFor } from '../src/core/game/navigation';
import type { SceneDef } from '../src/core/game/catalog/scenes';
import type { Vec2 } from '../src/core/game/types';

const scene = GARDEN_SCENE;
const plotsOf = (s = scene) => interactablesOf(s).filter((t) => t.kind === 'plot');
const pathLength = (from: Vec2, path: Vec2[]) =>
  path.reduce((n, p, i) => n + Math.hypot(p.x - (i ? path[i - 1] : from).x, p.z - (i ? path[i - 1] : from).z), 0);

describe('distribución por defecto', () => {
  it('la casa y las tres parcelas se pueden mover y la de siempre es válida', () => {
    expect(movablesOf(scene).map((m) => m.id)).toEqual(['casa', 'parcela-1', 'parcela-2', 'parcela-3']);
    expect(validateLayout(scene, {})).toEqual([]);
    expect(applyLayout(scene, {})).toBe(scene);
  });
});

describe('mover elementos', () => {
  it('mover una parcela cambia su sitio, su obstáculo y su zona de toque; el resto sigue igual', () => {
    const layout = { 'parcela-3': { x: 4.5, z: 5.25 } };
    expect(validateLayout(scene, layout)).toEqual([]);
    const moved = applyLayout(scene, layout);
    expect(moved.plots.find((p) => p.id === 'parcela-3')?.center).toEqual({ x: 4.5, z: 5.25 });
    expect(moved.obstacles.find((o) => o.id === 'parcela-3')?.center).toEqual({ x: 4.5, z: 5.25 });
    expect(moved.plots.find((p) => p.id === 'parcela-1')?.center).toEqual({ x: 0.4, z: 3.4 });
    // La misma distribución devuelve el mismo objeto (la cuadrícula de rutas se reutiliza).
    expect(applyLayout(scene, { 'parcela-3': { x: 4.5, z: 5.25 } })).toBe(moved);
    // El id de la parcela no cambia: lo plantado (guardado por id) se conserva.
    expect(moved.plots.map((p) => p.id)).toEqual(scene.plots.map((p) => p.id));
  });
  it('mover la casa mueve también sus macetas y la puerta', () => {
    const to = { x: 2.5, z: -2.5 };
    const layout = { casa: to };
    // Hay un arbusto en (2.9, -2.9): ahí no cabe.
    expect(validateLayout(scene, layout)[0]).toMatchObject({ id: 'casa', kind: 'obstaculo' });
    const ok = { casa: { x: 0.25, z: -3.5 } };
    expect(validateLayout(scene, ok)).toEqual([]);
    const moved = applyLayout(scene, ok);
    const dx = 0.25 - HOUSE.center.x;
    const pot = moved.obstacles.find((o) => o.id === 'casa-maceta-1')!;
    const orig = scene.obstacles.find((o) => o.id === 'casa-maceta-1')!;
    expect(pot.center.x).toBeCloseTo(orig.center.x + dx);
    // Donde estaba la casa ahora se puede andar.
    expect(isWalkable(navGridFor(moved), HOUSE.center)).toBe(true);
  });
  it('se ajusta a la cuadrícula interna y no sale de los límites', () => {
    const m = movablesOf(scene).find((i) => i.id === 'parcela-1')!;
    expect(placeWithin(scene, m, { x: 0.13, z: 3.38 })).toEqual({ x: 0.25, z: 3.5 });
    const far = placeWithin(scene, m, { x: 20, z: -20 });
    expect(far.x + m.w / 2).toBeLessThanOrEqual(scene.walkLimit);
    expect(far.z - m.d / 2).toBeGreaterThanOrEqual(-scene.walkLimit);
  });
  it('normaliza: lo que está en su sitio de siempre o tiene datos raros no se guarda', () => {
    expect(normalizeLayout(scene, { 'parcela-1': { x: 0.4, z: 3.4 }, 'no-existe': { x: 1, z: 1 }, 'parcela-2': { x: NaN, z: 1 } })).toEqual({});
  });
});

describe('distribuciones no válidas', () => {
  it('solapes entre elementos', () => {
    const p = validateLayout(scene, { 'parcela-2': { x: 0.9, z: 3.4 } });
    expect(p.map((x) => [x.id, x.kind])).toEqual([
      ['parcela-1', 'solapa'],
      ['parcela-2', 'solapa'],
    ]);
    expect(validateLayout(scene, { casa: { x: 1.5, z: 3.5 } }).some((x) => x.id === 'casa' && x.kind === 'solapa')).toBe(true);
  });
  it('fuera de los límites', () => {
    expect(validateLayout(scene, { 'parcela-1': { x: 6.5, z: 3.4 } })[0]).toMatchObject({ id: 'parcela-1', kind: 'fuera' });
  });
  it('encima del camino', () => {
    expect(validateLayout(scene, { 'parcela-1': { x: 0.4, z: 1.9 } })[0]).toMatchObject({ id: 'parcela-1', kind: 'camino' });
  });
  it('sobre un árbol o una roca', () => {
    expect(validateLayout(scene, { 'parcela-3': { x: 5.25, z: -2.75 } })[0]).toMatchObject({ id: 'parcela-3', kind: 'obstaculo' });
  });
  it('una parcela encerrada (sin forma de llegar andando) no vale', () => {
    // Zona de prueba sin árboles ni caminos: tres bancales que encierran a otro en la esquina.
    const plot = (id: string, x: number, z: number) => ({ id, name: `Parcela ${id}`, center: { x, z }, size: 1.4, w: 1.4, d: 2 });
    const plots = [plot('a', 0, 0), plot('b', -2, 0), plot('c', 2, 0), plot('d', 0, -3)];
    const test: SceneDef = {
      id: 'prueba-encierro',
      name: 'Prueba',
      size: 10,
      walkLimit: 4.5,
      cell: 0.25,
      spawn: { x: -3, z: -3 },
      obstacles: plots.map((p) => ({ kind: 'rect' as const, id: p.id, owner: p.id, center: p.center, w: 1.4, d: 2 })),
      plots,
      movables: plots.map((p) => ({ id: p.id, name: `La parcela ${p.id}`, kind: 'parcela' as const, center: p.center, w: 1.4, d: 2 })),
    };
    expect(validateLayout(test, {})).toEqual([]);
    const layout = { a: { x: 3.8, z: 3.5 }, b: { x: 2.4, z: 3.5 }, c: { x: 3.8, z: 1.5 }, d: { x: 2.4, z: 1.5 } };
    expect(validateLayout(test, layout)).toEqual([{ id: 'a', kind: 'inaccesible', message: 'Parcela a queda encerrada: no se puede llegar andando.' }]);
  });
});

describe('acercarse a las parcelas', () => {
  const grid = navGridFor(scene);
  it('desde el camino va directo al lado del camino, sin rodear la parcela', () => {
    for (const t of plotsOf()) {
      const from = { x: t.center.x, z: 1.9 };
      const spot = approachPoint(grid, t, from)!;
      expect(spot.z).toBeLessThan(t.center.z - t.d / 2); // lado del camino (delante)
      const path = findPath(grid, from, spot);
      expect(pathLength(from, path)).toBeLessThan(0.6);
    }
  });
  it('desde detrás se queda detrás; desde un lado, en ese lado', () => {
    const p1 = plotsOf().find((t) => t.id === 'parcela-1')!;
    expect(approachPoint(grid, p1, { x: 0.4, z: 5.6 })!.z).toBeGreaterThan(p1.center.z + p1.d / 2);
    expect(approachPoint(grid, p1, { x: -2, z: 3.4 })!.x).toBeLessThan(p1.center.x - p1.w / 2);
  });
  it('el punto elegido nunca está dentro de una parcela ni de otro obstáculo, y la ruta no atraviesa nada', () => {
    for (const t of plotsOf()) {
      for (const from of [scene.spawn, { x: 5.5, z: 5.8 }, { x: 1, z: 5.9 }, { x: 3, z: 0 }]) {
        const spot = approachPoint(grid, t, from)!;
        expect(isWalkable(grid, spot)).toBe(true);
        const path = findPath(grid, from, spot);
        expect(path.length).toBeGreaterThan(0);
        let prev = from;
        for (const p of path) {
          for (let k = 0; k <= 20; k++) {
            const q = { x: prev.x + ((p.x - prev.x) * k) / 20, z: prev.z + ((p.z - prev.z) * k) / 20 };
            if (k > 0) expect(isWalkable(grid, q)).toBe(true);
          }
          prev = p;
        }
      }
    }
  });
  it('la ruta no es mucho más larga que la distancia en línea recta', () => {
    for (const t of plotsOf()) {
      const from = scene.spawn;
      const spot = approachPoint(grid, t, from)!;
      const direct = Math.hypot(spot.x - from.x, spot.z - from.z);
      expect(pathLength(from, findPath(grid, from, spot))).toBeLessThan(direct * 1.3 + 0.3);
    }
  });
  it('también funciona después de reorganizar el jardín', () => {
    const moved = applyLayout(scene, { 'parcela-2': { x: 2.5, z: 5.25 }, casa: { x: 0.25, z: -3.5 } });
    expect(validateLayout(scene, { 'parcela-2': { x: 2.5, z: 5.25 }, casa: { x: 0.25, z: -3.5 } })).toEqual([]);
    const g = navGridFor(moved);
    const p2 = interactablesOf(moved).find((t) => t.id === 'parcela-2')!;
    expect(p2.center).toEqual({ x: 2.5, z: 5.25 });
    const spot = approachPoint(g, p2, { x: 2.5, z: 1.9 })!;
    expect(isWalkable(g, spot)).toBe(true);
    expect(findPath(g, { x: 2.5, z: 1.9 }, spot).length).toBeGreaterThan(0);
    // Donde estaba antes la parcela 2 ya se puede andar.
    expect(isWalkable(g, { x: 2.4, z: 3.4 })).toBe(true);
  });
});
