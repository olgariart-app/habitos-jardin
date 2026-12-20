// Lógica pura del juego: rutas, movimiento continuo, interacciones, cultivos e inventario.
import { describe, expect, it } from 'vitest';
import { CARROT, STRAWBERRY, getCrop, listCrops, registerCrop, type CropDef } from '../src/core/game/catalog/crops';
import type { SceneDef } from '../src/core/game/catalog/scenes';
import { GARDEN_SCENE as GARDEN } from '../src/core/game/catalog/garden';
import { clearPlot, emptyPlot, growthOf, harvest, plant, plotStatus, plotsOf } from '../src/core/game/crops';
import { approachPoint, interactableAt, interactablesOf } from '../src/core/game/interactions';
import { addItem, quantityOf, removeItem } from '../src/core/game/inventory';
import { step, WALK_SPEED, type Walker } from '../src/core/game/movement';
import { buildNavGrid, findPath, isWalkable, navGridFor } from '../src/core/game/navigation';
import { newWorld, placeCharacter, sanitizeWorld, shouldSavePosition } from '../src/core/game/world';

const scene: SceneDef = {
  id: 'prueba',
  name: 'Prueba',
  size: 10,
  walkLimit: 4.6,
  cell: 0.25,
  spawn: { x: -3, z: 0 },
  obstacles: [{ kind: 'rect', id: 'muro', center: { x: 0, z: 0 }, w: 1, d: 6 }],
  plots: [{ id: 'p1', name: 'Parcela', center: { x: 3, z: 3 }, size: 1.2 }],
};
const grid = buildNavGrid(scene);

describe('rutas (cuadrícula interna)', () => {
  it('línea recta cuando no hay nada en medio', () => {
    expect(findPath(grid, { x: -3, z: -4 }, { x: -3, z: 4 })).toEqual([{ x: -3, z: 4 }]);
  });
  it('rodea un obstáculo sin atravesarlo', () => {
    const path = findPath(grid, { x: -3, z: 0 }, { x: 3, z: 0 });
    expect(path.length).toBeGreaterThan(1);
    expect(path.at(-1)).toEqual({ x: 3, z: 0 });
    // Ningún tramo cruza el muro: se comprueba punto a punto.
    let prev = { x: -3, z: 0 };
    for (const p of path) {
      for (let t = 0; t <= 1; t += 0.02) expect(isWalkable(grid, { x: prev.x + (p.x - prev.x) * t, z: prev.z + (p.z - prev.z) * t })).toBe(true);
      prev = p;
    }
  });
  it('la ruta está suavizada: pocos tramos rectos, no casilla a casilla', () => {
    expect(findPath(grid, { x: -3, z: 0 }, { x: 3, z: 0 }).length).toBeLessThanOrEqual(4);
  });
  it('tocar dentro de un obstáculo lleva al punto libre más cercano', () => {
    const path = findPath(grid, { x: -3, z: 0 }, { x: 0, z: 0 });
    expect(isWalkable(grid, path.at(-1)!)).toBe(true);
  });
  it('la cuadrícula de cada escenario se calcula una sola vez', () => {
    expect(navGridFor(scene)).toBe(navGridFor(scene));
  });
});

describe('movimiento continuo', () => {
  const walker = (path = [{ x: 1, z: 0 }]): Walker => ({ character: { position: { x: 0, z: 0 }, facing: 0 }, path });
  it('avanza poco a poco según el tiempo, sin saltos', () => {
    const r = step(walker(), 0.1);
    expect(r.walker.character.position.x).toBeCloseTo(WALK_SPEED * 0.1);
    expect(r.moving).toBe(true);
    expect(r.arrived).toBe(false);
  });
  it('llega al final y avisa una sola vez', () => {
    let w = walker();
    let arrivals = 0;
    for (let i = 0; i < 20; i++) {
      const r = step(w, 1 / 30);
      if (r.arrived) arrivals++;
      w = r.walker;
    }
    expect(w.character.position).toEqual({ x: 1, z: 0 });
    expect(arrivals).toBe(1);
  });
  it('un fotograma muy largo no hace saltar al personaje', () => {
    expect(step(walker([{ x: 10, z: 0 }]), 5).walker.character.position.x).toBeCloseTo(WALK_SPEED * 0.1);
  });
  it('gira poco a poco hacia donde camina', () => {
    const r = step(walker([{ x: 0, z: -5 }]), 1 / 60);
    expect(r.walker.character.facing).not.toBe(0);
    expect(Math.abs(r.walker.character.facing)).toBeLessThan(Math.PI);
  });
});

describe('interacciones', () => {
  const list = interactablesOf(scene);
  it('detecta la parcela tocada y un punto libre junto a ella', () => {
    const p = interactableAt(list, { x: 3.2, z: 2.9 });
    expect(p?.id).toBe('p1');
    const spot = approachPoint(grid, p!, { x: -3, z: 0 })!;
    expect(isWalkable(grid, spot)).toBe(true);
    expect(Math.hypot(spot.x - 3, spot.z - 3)).toBeLessThan(1.5);
  });
  it('tocar el suelo vacío no es una interacción', () => {
    expect(interactableAt(list, { x: -3, z: -3 })).toBeNull();
  });
});

describe('cultivos (independientes de su aspecto)', () => {
  const crop: CropDef = {
    id: 'prueba',
    name: 'Prueba',
    seedItemId: 'semilla-prueba',
    harvestItemId: 'cosecha-prueba',
    harvestQuantity: 2,
    categoryId: 'semillas-basicas',
    growHours: 6,
    stages: [
      { id: 'semilla', name: 'Semilla', from: 0 },
      { id: 'brote', name: 'Brote', from: 1 / 3 },
    ],
  };
  const t0 = new Date('2026-12-19T10:00:00Z');
  const at = (h: number) => new Date(t0.getTime() + h * 3600_000);
  it('crece con el tiempo aunque la app esté cerrada', () => {
    const plot = plant({ id: 'p1', sceneId: 'prueba', cropId: null, plantedAt: null }, crop, t0);
    expect(growthOf(crop, plot.plantedAt!, at(1))).toMatchObject({ stageId: 'semilla', ready: false });
    expect(growthOf(crop, plot.plantedAt!, at(3))).toMatchObject({ stageId: 'brote', ready: false, progress: 0.5 });
    expect(growthOf(crop, plot.plantedAt!, at(48))).toMatchObject({ stageId: 'brote', ready: true, progress: 1 });
  });
  it('solo se recoge cuando está listo, y la parcela queda libre', () => {
    const plot = plant({ id: 'p1', cropId: null, plantedAt: null }, crop, t0);
    expect(harvest(plot, crop, at(5))).toBeNull();
    const r = harvest(plot, crop, at(6))!;
    expect(r).toMatchObject({ itemId: 'cosecha-prueba', quantity: 2, plot: { cropId: null, plantedAt: null } });
  });
  it('no se planta en una parcela ocupada', () => {
    const plot = plant({ id: 'p1', cropId: null, plantedAt: null }, crop, t0);
    expect(() => plant(plot, crop, t0)).toThrow();
  });
});

describe('plantar en las parcelas (fase de plantación)', () => {
  const now = new Date('2026-12-20T00:15:42.123Z');
  it('el catálogo tiene solo zanahoria y fresa', () => {
    expect(
      listCrops()
        .filter((c) => c.id !== 'prueba')
        .map((c) => c.id),
    ).toEqual(['zanahoria', 'fresa']);
    expect(getCrop('zanahoria')?.name).toBe('Zanahoria');
    expect(getCrop('fresa')?.name).toBe('Fresa');
  });
  it('plantar registra el cultivo y la fecha y hora exactas', () => {
    const p = plant(emptyPlot('parcela-1', 'jardin'), CARROT, now);
    expect(p).toEqual({ id: 'parcela-1', sceneId: 'jardin', cropId: 'zanahoria', plantedAt: '2026-12-20T00:15:42.123Z', growHours: 3 });
    expect(plotStatus(p)).toBe('plantada');
    expect(plotStatus(emptyPlot('parcela-1', 'jardin'))).toBe('vacia');
  });
  it('una parcela ocupada no admite un segundo cultivo', () => {
    const p = plant(emptyPlot('parcela-1', 'jardin'), STRAWBERRY, now);
    expect(() => plant(p, CARROT, now)).toThrow();
    expect(() => plant(p, STRAWBERRY, now)).toThrow();
  });
  it('las parcelas sin datos guardados están vacías y las guardadas se respetan', () => {
    const saved = [{ id: 'parcela-2', sceneId: 'jardin', cropId: 'fresa', plantedAt: now.toISOString() }];
    const plots = plotsOf(GARDEN.plots, 'jardin', saved);
    expect(Object.keys(plots)).toEqual(['parcela-1', 'parcela-2', 'parcela-3']);
    expect(plots['parcela-1']).toEqual(emptyPlot('parcela-1', 'jardin'));
    expect(plots['parcela-2']).toBe(saved[0]);
  });
  it('cada parcela es independiente', () => {
    const a = plant(emptyPlot('parcela-1', 'jardin'), CARROT, now);
    const plots = plotsOf(GARDEN.plots, 'jardin', [a]);
    expect(plotStatus(plots['parcela-2'])).toBe('vacia');
    expect(plotStatus(plots['parcela-3'])).toBe('vacia');
  });
  it('quitar el cultivo deja la parcela vacía y se puede volver a plantar', () => {
    const p = clearPlot(plant(emptyPlot('parcela-1', 'jardin'), CARROT, now));
    expect(p).toEqual(emptyPlot('parcela-1', 'jardin'));
    expect(plant(p, STRAWBERRY, now).cropId).toBe('fresa');
  });
  it('el catálogo se amplía con una ficha nueva sin cambiar la lógica', () => {
    registerCrop({ id: 'prueba-catalogo', name: 'Rábano', categoryId: 'otra', growHours: 1, stages: [{ id: 's', name: 'S', from: 0 }] });
    const p = plant(emptyPlot('x', 'otro-escenario'), getCrop('prueba-catalogo')!, now);
    expect(p.cropId).toBe('prueba-catalogo');
  });
  it('las parcelas tienen nombre e id únicos', () => {
    expect(GARDEN.plots.map((p) => p.name)).toEqual(['Parcela 1', 'Parcela 2', 'Parcela 3']);
    expect(new Set(GARDEN.plots.map((p) => p.id)).size).toBe(3);
  });
});

describe('inventario', () => {
  it('añadir y gastar sin bajar de cero', () => {
    const inv = [{ itemId: 'a', quantity: 2 }];
    expect(addItem(inv, 'a', 3)).toEqual({ itemId: 'a', quantity: 5 });
    expect(addItem(inv, 'b', 1)).toEqual({ itemId: 'b', quantity: 1 });
    expect(addItem(inv, 'a', 50, 10)).toEqual({ itemId: 'a', quantity: 10 });
    expect(removeItem(inv, 'a', 2)).toEqual({ itemId: 'a', quantity: 0 });
    expect(removeItem(inv, 'a', 3)).toBeNull();
    expect(quantityOf(inv, 'zzz')).toBe(0);
  });
});

describe('mundo', () => {
  it('un mundo nuevo empieza en el escenario por defecto', () => {
    expect(newWorld('2026-12-19T10:00:00Z')).toMatchObject({ id: 'main', sceneId: 'jardin' });
  });
  it('sin escenarios registrados todavía, no se toca lo guardado', () => {
    const w = { ...newWorld('x'), sceneId: 'otro' };
    expect(sanitizeWorld(w, 'y')).toBe(w);
  });
});

describe('curvas suaves en las esquinas', () => {
  // Recorre una ruta real alrededor del muro fotograma a fotograma (60 por segundo).
  const walk = (from = { x: -3, z: 0 }, to = { x: 3, z: 0 }) => {
    let w: Walker = { character: { position: from, facing: 0 }, path: findPath(grid, from, to) };
    const pos = [from];
    let arrivals = 0;
    for (let i = 0; i < 2000 && w.path.length; i++) {
      const r = step(w, 1 / 60);
      if (r.arrived) arrivals++;
      w = r.walker;
      pos.push(w.character.position);
    }
    return { pos, arrivals, end: w.character.position };
  };
  const { pos, arrivals, end } = walk();
  it('llega exactamente al destino y avisa una vez', () => {
    expect(end).toEqual({ x: 3, z: 0 });
    expect(arrivals).toBe(1);
  });
  it('nunca se acerca a menos de 15 cm del obstáculo (no lo atraviesa)', () => {
    const tight = buildNavGrid(scene, 0.15);
    expect(pos.every((p) => isWalkable(tight, p))).toBe(true);
  });
  it('velocidad constante: sin saltos ni frenazos', () => {
    const d = pos.slice(1, -1).map((p, i) => Math.hypot(p.x - pos[i].x, p.z - pos[i].z));
    const v = WALK_SPEED / 60;
    expect(Math.max(...d)).toBeLessThanOrEqual(v + 1e-9);
    expect(Math.min(...d.slice(1))).toBeGreaterThan(v * 0.5);
  });
  it('sin cambios bruscos de dirección: en cada fotograma gira poco', () => {
    const dir = pos.slice(1).map((p, i) => Math.atan2(p.x - pos[i].x, p.z - pos[i].z));
    const turns = dir.slice(1).map((a, i) => Math.abs(Math.atan2(Math.sin(a - dir[i]), Math.cos(a - dir[i]))));
    // Antes, en cada esquina giraba de golpe ~45-90°; ahora reparte el giro en varios fotogramas.
    expect(Math.max(...turns)).toBeLessThan(0.35);
  });
});

describe('recolocación al cargar', () => {
  const spawn = scene.spawn;
  it('si la posición guardada es válida, no la toca', () => {
    const c = { position: { x: -2.13, z: 1.77 }, facing: 1 };
    const r = placeCharacter(c, grid, spawn);
    expect(r.moved).toBe(false);
    expect(r.character).toBe(c);
  });
  it('si ahora hay un obstáculo encima, va al punto libre más cercano', () => {
    const r = placeCharacter({ position: { x: 0.1, z: 1 }, facing: 1 }, grid, spawn);
    expect(r.moved).toBe(true);
    expect(isWalkable(grid, r.character.position)).toBe(true);
    expect(Math.hypot(r.character.position.x - 0.1, r.character.position.z - 1)).toBeLessThan(1.2);
    expect(r.character.facing).toBe(1);
  });
  it('fuera del escenario o con datos imposibles vuelve al punto de inicio', () => {
    expect(placeCharacter({ position: { x: 99, z: 0 }, facing: 0 }, grid, spawn).character.position).toEqual(spawn);
    expect(placeCharacter({ position: { x: NaN, z: 0 }, facing: NaN }, grid, spawn).character).toEqual({ position: spawn, facing: 0 });
  });
});

describe('guardado ligero de la posición', () => {
  it('mientras camina guarda como mucho cada 2 s y solo si se ha movido', () => {
    expect(shouldSavePosition(null, { x: 0, z: 0 }, 0, 0)).toBe(true);
    expect(shouldSavePosition({ x: 0, z: 0 }, { x: 1, z: 0 }, 0, 1000)).toBe(false);
    expect(shouldSavePosition({ x: 0, z: 0 }, { x: 1, z: 0 }, 0, 2000)).toBe(true);
    expect(shouldSavePosition({ x: 0, z: 0 }, { x: 0.01, z: 0 }, 0, 9000)).toBe(false);
  });
  it('al salir guarda ya, si se ha movido', () => {
    expect(shouldSavePosition({ x: 0, z: 0 }, { x: 1, z: 0 }, 0, 10, true)).toBe(true);
    expect(shouldSavePosition({ x: 0, z: 0 }, { x: 0, z: 0 }, 0, 10, true)).toBe(false);
  });
});

describe('jardín del MVP (datos)', async () => {
  const { GARDEN_SCENE } = await import('../src/core/game/catalog/garden');
  const { clampView } = await import('../src/core/game/camera');
  const g = navGridFor(GARDEN_SCENE);
  it('mismas medidas que la prueba técnica: 14 m, 3 parcelas, inicio libre', () => {
    expect(GARDEN_SCENE.size).toBe(14);
    expect(GARDEN_SCENE.plots.map((p) => p.id)).toEqual(['parcela-1', 'parcela-2', 'parcela-3']);
    expect(isWalkable(g, GARDEN_SCENE.spawn)).toBe(true);
  });
  it('se puede llegar detrás de la casa y junto a cada parcela', () => {
    expect(findPath(g, GARDEN_SCENE.spawn, { x: -3.6, z: -5.9 }).length).toBeGreaterThan(0);
    for (const p of interactablesOf(GARDEN_SCENE)) expect(approachPoint(g, p, GARDEN_SCENE.spawn)).not.toBeNull();
  });
  it('no hay zonas aisladas: desde el inicio se llega a todo el suelo libre', () => {
    const seen = new Uint8Array(g.n * g.n);
    const toIdx = (v: number) => Math.floor((v + g.half) / g.cell);
    const start = toIdx(GARDEN_SCENE.spawn.x) * g.n + toIdx(GARDEN_SCENE.spawn.z);
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const ix = Math.floor(i / g.n);
      const iz = i % g.n;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const jx = ix + dx;
        const jz = iz + dz;
        if (jx < 0 || jz < 0 || jx >= g.n || jz >= g.n) continue;
        const j = jx * g.n + jz;
        if (!seen[j] && !g.blocked[j]) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    let free = 0;
    let reached = 0;
    for (let i = 0; i < g.blocked.length; i++) if (!g.blocked[i]) (free++, seen[i] && reached++);
    expect(reached).toBe(free);
  });
  it('cada parcela tiene un punto de llegada pegado a ella y con ruta desde el inicio', () => {
    for (const p of interactablesOf(GARDEN_SCENE).filter((t) => t.kind === 'plot')) {
      const a = approachPoint(g, p, GARDEN_SCENE.spawn)!;
      expect(findPath(g, GARDEN_SCENE.spawn, a).length).toBeGreaterThan(0);
      expect(Math.abs(a.x - p.center.x)).toBeLessThan(1.3);
      expect(Math.abs(a.z - p.center.z)).toBeLessThan(1.6);
    }
  });
  it('vista de cámara guardada: se corrige si no es válida', () => {
    expect(clampView(undefined)).toEqual({ x: 0, z: 0.6, zoom: 1 });
    expect(clampView({ x: 50, z: -50, zoom: 9 })).toEqual({ x: 6, z: -6, zoom: 3.5 });
    expect(clampView({ x: NaN, z: 0, zoom: 1 })).toEqual({ x: 0, z: 0.6, zoom: 1 });
  });
});
