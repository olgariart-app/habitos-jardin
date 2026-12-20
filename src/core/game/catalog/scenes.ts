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

/**
 * Algo con lo que se puede interactuar (además de las parcelas): una puerta, una escalera, la
 * salida hacia otra zona, una estación de cocina, el escaparate o una tienda. Solo datos.
 * - `stand`: dónde se pone el personaje para usarlo (si falta, junto a cualquiera de sus lados).
 * - `travel`: si lleva a otra zona, a cuál y junto a qué elemento de esa zona aparece.
 * - `owner`: elemento movible con el que se mueve (la puerta va con la casa).
 */
export type InteractableKind = 'puerta' | 'salida' | 'escalera' | 'estacion' | 'escaparate' | 'tienda';
export type InteractableDef = {
  id: string;
  kind: InteractableKind;
  name: string;
  center: Vec2;
  w: number;
  d: number;
  height?: number; // alto de la zona que se toca (m)
  stand?: Vec2;
  owner?: string;
  travel?: { sceneId: string; arriveAt: string };
  action?: string; // texto del botón («Entrar», «Subir al loft»…)
  machineId?: string; // estación: qué máquina hay en este hueco
  slots?: { id: string; at: Vec2 }[]; // escaparate: huecos para exponer (relativos al centro)
};

/** Mueble fijo de una zona (mesas, sillas, cama…): id, aspecto y sitio, independiente del modelo. */
export type FurnitureDef = { id: string; model: string; center: Vec2; rot?: number; w: number; d: number; blocks?: boolean };

/** Hueco reservado para algo futuro (p. ej. otra máquina de cocina): se ve libre y no se usa. */
export type ReservedSpot = { id: string; center: Vec2; w: number; d: number; requirement: string };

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
  interactables?: InteractableDef[]; // puertas, salidas, estaciones, escaparate…
  furniture?: FurnitureDef[]; // muebles fijos
  reserved?: ReservedSpot[]; // huecos para el futuro
  decorZone?: boolean; // se puede decorar (modo de edición con decoración)
  editLabel?: string; // cómo se nombra en el modo de edición («el jardín», «el loft»…)
  viewZoom?: number; // zoom inicial de la cámara al entrar (1 = vista general)
  kindOf?: 'exterior' | 'interior';
};

/** Obstáculos de los muebles fijos (los que estorban el paso). */
export function furnitureObstacles(list: FurnitureDef[]): Obstacle[] {
  return list
    .filter((f) => f.blocks !== false)
    .map((f) => {
      const turned = Math.round((f.rot ?? 0) / (Math.PI / 2)) % 2 !== 0;
      return { kind: 'rect', id: f.id, center: f.center, w: turned ? f.d : f.w, d: turned ? f.w : f.d };
    });
}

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
