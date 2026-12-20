// Catálogo de escenarios. Cada escenario es una ficha de datos: tamaño, zona por la que se
// puede andar, obstáculos, parcelas y punto de aparición. La parte 3D lo dibuja a su manera.
import type { Vec2 } from '../types';

export type RectShape = { kind: 'rect'; center: Vec2; w: number; d: number };
export type CircleShape = { kind: 'circle'; center: Vec2; r: number };
export type Shape = RectShape | CircleShape;

/** `owner`: id del elemento movible al que pertenece (se mueve con él, p. ej. las macetas de la casa). */
export type Obstacle = Shape & { id: string; owner?: string };

/**
 * Elemento que el jugador puede cambiar de sitio en el modo de edición. Solo datos: su id,
 * su huella en el suelo y su posición de siempre. La parte 3D lo dibuja donde diga la
 * distribución guardada. `access`: punto (relativo al centro) al que hay que poder llegar
 * andando, p. ej. la puerta de la casa. Las parcelas se mueven con el mismo id que tienen.
 */
export type MovableDef = {
  id: string;
  name: string;
  kind: 'edificio' | 'parcela';
  center: Vec2;
  w: number;
  d: number;
  access?: Vec2;
};

/** Franja que tiene que quedar libre (un camino): ningún elemento movible puede taparla. */
export type ClearStrip = { from: Vec2; to: Vec2; width: number };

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
  movables?: MovableDef[]; // lo que se puede cambiar de sitio (modo de edición)
  keepClear?: ClearStrip[]; // caminos que no se pueden tapar
  placeStep?: number; // paso de la cuadrícula interna de colocación (metros)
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
