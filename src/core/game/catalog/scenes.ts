// Catálogo de escenarios. Cada escenario es una ficha de datos: tamaño, zona por la que se
// puede andar, obstáculos, parcelas y punto de aparición. La parte 3D lo dibuja a su manera.
import type { Vec2 } from '../types';

export type RectShape = { kind: 'rect'; center: Vec2; w: number; d: number };
export type CircleShape = { kind: 'circle'; center: Vec2; r: number };
export type Shape = RectShape | CircleShape;

export type Obstacle = Shape & { id: string };

/**
 * Parcela de un escenario: su id (único en todo el juego, porque es la clave con la que se
 * guarda lo plantado), su nombre y su posición propia. No depende de ningún modelo 3D.
 */
export type PlotSlot = {
  id: string;
  name: string;
  center: Vec2;
  size: number; // lado de la zona que se toca si la parcela es cuadrada
  w?: number; // ancho y fondo, si no es cuadrada
  d?: number;
};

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

/** Zona en la que empieza el juego (el jardín). Puede haber más zonas, cada una con su ficha. */
export const DEFAULT_SCENE_ID = 'jardin';

const registry = new Map<string, SceneDef>();

export function registerScene(def: SceneDef): void {
  // Lo plantado se guarda por el id de la parcela: tiene que ser único entre todas las zonas.
  for (const other of registry.values()) {
    if (other.id === def.id) continue;
    const dup = def.plots.find((p) => other.plots.some((q) => q.id === p.id));
    if (dup) throw new Error(`La parcela «${dup.id}» ya existe en la zona «${other.id}»`);
  }
  registry.set(def.id, def);
}

export function getScene(id: string): SceneDef | undefined {
  return registry.get(id);
}

export function listScenes(): SceneDef[] {
  return [...registry.values()];
}
