// Jardín del MVP: casa, camino y parcelas en el mismo sitio que la prueba técnica validada
// en el iPhone, con el estilo visual acogedor aprobado (vegetación variada, valla, farolas).
// Solo datos (posiciones y medidas). La parte 3D lo dibuja en src/game/scenes/garden.
import type { Vec2 } from '../types';
import { DEFAULT_SCENE_ID, type Obstacle, type SceneDef } from './scenes';

export const GARDEN_SIZE = 14; // el suelo va de -7 a 7 en x y en z

export const HOUSE = { center: { x: -3.6, z: -3.6 }, w: 3.2, d: 3, height: 1.9 };

// Tres parcelas rectangulares (bancales con borde de madera). La zona que se toca para ir a
// cada parcela sigue siendo su cuadrado central de lado `size`; w y d son la medida exterior.
export const PLOT_W = 1.4;
export const PLOT_D = 2.0;
export const GARDEN_PLOTS = [
  { id: 'parcela-1', center: { x: 0.4, z: 3.4 }, size: 1.4 },
  { id: 'parcela-2', center: { x: 2.4, z: 3.4 }, size: 1.4 },
  { id: 'parcela-3', center: { x: 4.4, z: 3.4 }, size: 1.4 },
];

// Piezas 3D del jardín (cada una es un modelo reutilizable de public/models/jardin.glb).
export type PlantKind = 'arbol' | 'arbolito' | 'pino' | 'arbusto' | 'arbusto-flor' | 'flor';
export type Plant = { kind: PlantKind; center: Vec2; scale: number; tint: number; rot?: number };

const P = (kind: PlantKind, x: number, z: number, scale = 1, tint = 0, rot = 0): Plant => ({ kind, center: { x, z }, scale, tint, rot });

export const PLANTS: Plant[] = [
  // Árboles de copa redonda, árboles pequeños y pinos, sobre todo al fondo y a los lados.
  P('arbol', 4.6, -4.4, 1.1, 0, 0.3),
  P('arbol', 1.2, -5.6, 1.0, 0, 1.9),
  P('arbol', -5.7, 3.4, 1.0, 0, 4.0),
  P('arbolito', 5.9, -1.6, 0.95, 0, 0.8),
  P('arbolito', -1.0, -6.0, 0.85, 0, 2.6),
  P('pino', -6.2, -6.2, 1.15, 0, 0),
  P('pino', 6.0, -5.9, 1.2, 0, 1.0),
  P('pino', -6.0, -0.3, 1.0, 0, 2.0),
  P('pino', 3.3, -6.1, 0.9, 0, 3.0),
  // Arbustos redondos, algunos con flores.
  P('arbusto', 6.0, 1.0, 0.8, 0, 1.4),
  P('arbusto', 2.8, -2.8, 0.9, 0, 2.2),
  P('arbusto', -1.4, 5.8, 0.8, 0, 3.1),
  P('arbusto', 6.1, 6.0, 1.0, 0, 0.2),
  P('arbusto-flor', -6.1, 1.5, 0.9, 0, 0.9),
  P('arbusto-flor', 0.8, -3.6, 0.8, 0, 2.5),
  P('arbusto-flor', -5.0, 5.9, 0.9, 0, 1.1),
  P('arbusto-flor', 3.8, 5.9, 0.9, 0, 4.2),
  // Grupos de flores silvestres (tres mezclas de color). No estorban el paso.
  P('flor', -1.6, -3.6, 1, 0, 0),
  P('flor', 0.2, -2.6, 1, 1, 1),
  P('flor', 3.8, -0.6, 1, 2, 2),
  P('flor', 0.6, 0.8, 1, 1, 3),
  P('flor', 3.4, 0.8, 1, 0, 4),
  P('flor', 5.9, 2.2, 1, 2, 5),
  P('flor', -2.4, 3.2, 1, 2, 0.5),
  P('flor', -2.2, 4.8, 1, 0, 1.5),
  P('flor', -5.0, 2.2, 1, 1, 2.5),
  P('flor', -6.1, -3.9, 1, 2, 3.5),
  P('flor', 1.4, 5.7, 1, 1, 4.5),
  P('flor', 5.2, 5.4, 1, 0, 5.5),
  P('flor', -0.6, 5.0, 1, 2, 0.2),
  P('flor', 4.4, -2.6, 1, 1, 1.2),
  P('flor', -4.7, 4.5, 1, 0, 2.2),
  P('flor', 2.2, -4.2, 1, 2, 3.2),
  P('flor', 5.6, -3.0, 1, 0, 4.2),
  P('flor', -6.0, -2.6, 1, 0, 0.7),
];

// Rocas y objetos del jardín.
export type DecorKind = 'roca' | 'roca-grupo' | 'farola' | 'banco' | 'barril' | 'maceta' | 'caseta-pajaros';
export type Decor = { kind: DecorKind; center: Vec2; rot?: number; scale?: number };

export const DECOR: Decor[] = [
  { kind: 'roca', center: { x: 5.3, z: -2.4 }, rot: 0.4 },
  { kind: 'roca-grupo', center: { x: 2.0, z: 0.5 }, rot: 1.2, scale: 0.9 },
  { kind: 'roca', center: { x: 6.1, z: 4.8 }, rot: 2.0, scale: 0.8 },
  { kind: 'roca-grupo', center: { x: -1.3, z: 2.9 }, rot: 2.8, scale: 0.7 },
  { kind: 'roca', center: { x: -0.2, z: -4.6 }, rot: 3.5, scale: 0.7 },
  { kind: 'farola', center: { x: -2.7, z: 1.0 } },
  { kind: 'farola', center: { x: -2.7, z: 6.0 } },
  { kind: 'banco', center: { x: -0.6, z: -2.4 } },
  { kind: 'barril', center: { x: -2.2, z: -1.75 } },
  { kind: 'maceta', center: { x: -2.75, z: -1.8 } },
  { kind: 'maceta', center: { x: -4.45, z: -1.8 }, rot: 1.3 },
  { kind: 'caseta-pajaros', center: { x: 1.6, z: -0.8 }, rot: 0.5 },
];

// Valla de madera parcial (no cierra el jardín): tramos rectos de `from` a `to`, fuera de
// la zona por la que se camina, y un portillo en la entrada del camino.
export const FENCE: { from: Vec2; to: Vec2 }[] = [
  { from: { x: -6.75, z: 6.75 }, to: { x: -4.35, z: 6.75 } },
  { from: { x: -2.85, z: 6.75 }, to: { x: -0.85, z: 6.75 } },
  { from: { x: -6.75, z: 6.75 }, to: { x: -6.75, z: 2.75 } },
];
export const GATE = { center: { x: -3.6, z: 6.75 }, width: 1.5 };

// Camino de tierra (solo visual): de la entrada a la puerta de la casa y a las parcelas.
export const PATH_SEGMENTS: { from: Vec2; to: Vec2 }[] = [
  { from: { x: -3.6, z: -2.0 }, to: { x: -3.6, z: 1.9 } },
  { from: { x: -3.6, z: 1.9 }, to: { x: 5.2, z: 1.9 } },
  { from: { x: -3.6, z: 1.9 }, to: { x: -3.6, z: 6.6 } },
];

const PLANT_RADIUS: Partial<Record<PlantKind, number>> = { arbol: 0.55, arbolito: 0.4, pino: 0.55, arbusto: 0.4, 'arbusto-flor': 0.4 };
const DECOR_RADIUS: Partial<Record<DecorKind, number>> = {
  roca: 0.35,
  'roca-grupo': 0.45,
  farola: 0.15,
  barril: 0.28,
  maceta: 0.2,
  'caseta-pajaros': 0.15,
};

const OBSTACLES: Obstacle[] = [
  { kind: 'rect', id: 'casa', center: HOUSE.center, w: HOUSE.w, d: HOUSE.d },
  ...GARDEN_PLOTS.map((p): Obstacle => ({ kind: 'rect', id: p.id, center: p.center, w: PLOT_W, d: PLOT_D })),
  ...PLANTS.flatMap((p, i): Obstacle[] => {
    const r = PLANT_RADIUS[p.kind];
    return r ? [{ kind: 'circle', id: `planta-${i}`, center: p.center, r: r * p.scale }] : [];
  }),
  ...DECOR.flatMap((d, i): Obstacle[] => {
    if (d.kind === 'banco') return [{ kind: 'rect', id: `objeto-${i}`, center: d.center, w: 1.1, d: 0.5 }];
    const r = DECOR_RADIUS[d.kind];
    return r ? [{ kind: 'circle', id: `objeto-${i}`, center: d.center, r: r * (d.scale ?? 1) }] : [];
  }),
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
