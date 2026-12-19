// Catálogo de escenarios. Cada escenario es una ficha de datos: tamaño, zona por la que se
// puede andar, obstáculos, parcelas y punto de aparición. La parte 3D lo dibuja a su manera.
import type { Vec2 } from '../types';

export type RectShape = { kind: 'rect'; center: Vec2; w: number; d: number };
export type CircleShape = { kind: 'circle'; center: Vec2; r: number };
export type Shape = RectShape | CircleShape;

export type Obstacle = Shape & { id: string };

export type PlotSlot = { id: string; center: Vec2; size: number };

export type SceneDef = {
  id: string;
  name: string;
  size: number; // el suelo va de -size/2 a size/2 en x y en z
  walkLimit: number; // el personaje no sale de este cuadrado
  cell: number; // tamaño de casilla para calcular rutas (no se ve)
  spawn: Vec2;
  obstacles: Obstacle[];
  plots: PlotSlot[];
};

/** Escenario por defecto. Se rellenará en la fase 4 (jardín); por ahora solo existe su ficha. */
export const DEFAULT_SCENE_ID = 'jardin';

const registry = new Map<string, SceneDef>();

export function registerScene(def: SceneDef): void {
  registry.set(def.id, def);
}

export function getScene(id: string): SceneDef | undefined {
  return registry.get(id);
}

export function listScenes(): SceneDef[] {
  return [...registry.values()];
}
