// Jardín del MVP: la misma disposición que la prueba técnica validada en el iPhone.
// Solo datos (posiciones y medidas). La parte 3D lo dibuja en src/game/scenes/garden.
import type { Vec2 } from '../types';
import { DEFAULT_SCENE_ID, type Obstacle, type SceneDef } from './scenes';

export const GARDEN_SIZE = 14; // el suelo va de -7 a 7 en x y en z

export const HOUSE = { center: { x: -3.6, z: -3.6 }, w: 3.2, d: 3, height: 1.9 };

export const GARDEN_PLOTS = [
  { id: 'parcela-1', center: { x: 0.4, z: 3.4 }, size: 1.4 },
  { id: 'parcela-2', center: { x: 2.4, z: 3.4 }, size: 1.4 },
  { id: 'parcela-3', center: { x: 4.4, z: 3.4 }, size: 1.4 },
];

export type PlantKind = 'arbol' | 'arbusto' | 'flor';
export type Plant = { kind: PlantKind; center: Vec2; scale: number; tint: number };

// 4 árboles, 8 arbustos y 10 grupos de flores (22 plantas).
export const PLANTS: Plant[] = [
  { kind: 'arbol', center: { x: 4.6, z: -4.4 }, scale: 1.1, tint: 0 },
  { kind: 'arbol', center: { x: 5.6, z: -1.4 }, scale: 0.9, tint: 1 },
  { kind: 'arbol', center: { x: -5.6, z: 3.4 }, scale: 1.0, tint: 2 },
  { kind: 'arbol', center: { x: 1.2, z: -5.6 }, scale: 0.95, tint: 1 },
  { kind: 'arbusto', center: { x: -1.4, z: -5.8 }, scale: 1, tint: 0 },
  { kind: 'arbusto', center: { x: -6.0, z: -0.6 }, scale: 0.9, tint: 1 },
  { kind: 'arbusto', center: { x: -4.2, z: 5.8 }, scale: 1.1, tint: 2 },
  { kind: 'arbusto', center: { x: 6.0, z: 1.2 }, scale: 0.8, tint: 0 },
  { kind: 'arbusto', center: { x: 2.8, z: -2.6 }, scale: 0.9, tint: 2 },
  { kind: 'arbusto', center: { x: -1.6, z: 5.6 }, scale: 0.8, tint: 1 },
  { kind: 'arbusto', center: { x: 6.0, z: 5.8 }, scale: 1, tint: 0 },
  { kind: 'arbusto', center: { x: -1.6, z: -1.6 }, scale: 0.7, tint: 1 },
  { kind: 'flor', center: { x: -1.8, z: -3.4 }, scale: 1, tint: 0 },
  { kind: 'flor', center: { x: -5.6, z: -5.8 }, scale: 1, tint: 1 },
  { kind: 'flor', center: { x: 0.6, z: 1.6 }, scale: 1, tint: 2 },
  { kind: 'flor', center: { x: 3.6, z: 1.6 }, scale: 1, tint: 0 },
  { kind: 'flor', center: { x: 5.8, z: 3.4 }, scale: 1, tint: 1 },
  { kind: 'flor', center: { x: -3.2, z: 1.2 }, scale: 1, tint: 2 },
  { kind: 'flor', center: { x: 4.0, z: -0.4 }, scale: 1, tint: 1 },
  { kind: 'flor', center: { x: -6.0, z: 1.8 }, scale: 1, tint: 0 },
  { kind: 'flor', center: { x: 1.0, z: 5.8 }, scale: 1, tint: 2 },
  { kind: 'flor', center: { x: -0.2, z: -3.0 }, scale: 1, tint: 0 },
];

// Camino de tierra (solo visual): de la puerta de la casa a las parcelas.
export const PATH_SEGMENTS: { from: Vec2; to: Vec2 }[] = [
  { from: { x: -3.6, z: -2.0 }, to: { x: -3.6, z: 1.9 } },
  { from: { x: -3.6, z: 1.9 }, to: { x: 5.2, z: 1.9 } },
];

const OBSTACLES: Obstacle[] = [
  { kind: 'rect', id: 'casa', center: HOUSE.center, w: HOUSE.w, d: HOUSE.d },
  ...GARDEN_PLOTS.map((p): Obstacle => ({ kind: 'rect', id: p.id, center: p.center, w: p.size, d: p.size })),
  ...PLANTS.filter((p) => p.kind !== 'flor').map(
    (p, i): Obstacle => ({ kind: 'circle', id: `planta-${i}`, center: p.center, r: (p.kind === 'arbol' ? 0.55 : 0.4) * p.scale }),
  ),
];

export const GARDEN_SCENE: SceneDef = {
  id: DEFAULT_SCENE_ID,
  name: 'Jardín',
  size: GARDEN_SIZE,
  walkLimit: 6.4,
  cell: 0.25,
  spawn: { x: -2.2, z: 0.6 },
  obstacles: OBSTACLES,
  plots: GARDEN_PLOTS,
};
