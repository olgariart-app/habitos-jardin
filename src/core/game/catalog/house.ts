// Interior de la casa: dos zonas independientes, la planta baja (cocina y restaurante) y el
// loft (espacio personal). Solo datos: tamaño, paredes, muebles fijos, puertas, escalera,
// estación de cocina, huecos reservados para máquinas futuras y escaparate. La parte 3D los
// dibuja a su manera (src/game/scenes/interior); cambiar un modelo no cambia nada guardado.
import { furnitureObstacles, type FurnitureDef, type InteractableDef, type Obstacle, type ReservedSpot, type SceneDef } from './scenes';

export const HOUSE_GROUND_ID = 'casa-baja';
export const HOUSE_LOFT_ID = 'casa-loft';

/** Lado del suelo de cada planta (metros) y alto de las paredes. */
export const INTERIOR_SIZE = 9;
export const WALL_HEIGHT = 2.6;
const H = INTERIOR_SIZE / 2;

// Escalera (el mismo hueco en las dos plantas): al fondo a la derecha.
export const STAIRS = { center: { x: 3.3, z: -3.0 }, w: 1.2, d: 2.4 };
const STAIRS_STAND = { x: 3.3, z: -1.3 };

// --- Planta baja: cocina y restaurante -------------------------------------------------

/** Estación de cocina (una por hueco). La primera es la encimera; el resto, reservados. */
export const KITCHEN_STATIONS: InteractableDef[] = [
  {
    id: 'cocina-1',
    kind: 'estacion',
    name: 'Encimera de cocina',
    machineId: 'encimera',
    center: { x: -3.1, z: -3.85 },
    w: 1.6,
    d: 0.8,
    height: 1.2,
    stand: { x: -3.1, z: -3.0 },
    action: 'Cocinar',
  },
];

/** Huecos libres para máquinas futuras (horno, fogones, bebidas…). No se colocan todavía. */
export const KITCHEN_RESERVED: ReservedSpot[] = [
  { id: 'cocina-2', center: { x: -1.2, z: -3.85 }, w: 1.6, d: 0.8, requirement: 'Próxima máquina de cocina' },
  { id: 'cocina-3', center: { x: 0.7, z: -3.85 }, w: 1.6, d: 0.8, requirement: 'Próxima máquina de cocina' },
  { id: 'cocina-4', center: { x: -3.85, z: -1.6 }, w: 0.8, d: 1.6, requirement: 'Próxima máquina de cocina' },
];

/** Escaparate: mostrador con cuatro huecos para exponer lo elaborado (relativos al centro). */
export const SHOWCASE: InteractableDef = {
  id: 'escaparate',
  kind: 'escaparate',
  name: 'Escaparate',
  center: { x: 1.0, z: -1.2 },
  w: 2.2,
  d: 0.7,
  height: 1.3,
  stand: { x: 1.0, z: -0.45 },
  action: 'Ver escaparate',
  slots: [-0.78, -0.26, 0.26, 0.78].map((x, i) => ({ id: `hueco-${i + 1}`, at: { x, z: 0 } })),
};

/** Zona de mesas: exactamente 3 mesas y 6 sillas (2 por mesa). El modelo se puede cambiar. */
const TABLES = [
  { id: 'mesa-1', at: { x: -3.0, z: 0.9 } },
  { id: 'mesa-2', at: { x: -1.0, z: 0.9 } },
  { id: 'mesa-3', at: { x: -2.0, z: 3.1 } },
];
export const DINING: FurnitureDef[] = TABLES.flatMap((t): FurnitureDef[] => [
  { id: t.id, model: 'mesa', center: t.at, w: 0.9, d: 0.9 },
  { id: `${t.id}-silla-1`, model: 'silla', center: { x: t.at.x, z: t.at.z - 0.75 }, rot: 0, w: 0.45, d: 0.45 },
  { id: `${t.id}-silla-2`, model: 'silla', center: { x: t.at.x, z: t.at.z + 0.75 }, rot: Math.PI, w: 0.45, d: 0.45 },
]);

const GROUND_FIXED: Obstacle[] = [
  { kind: 'rect', id: 'escalera', center: STAIRS.center, w: STAIRS.w, d: STAIRS.d },
  ...KITCHEN_STATIONS.map((s): Obstacle => ({ kind: 'rect', id: s.id, center: s.center, w: s.w, d: s.d })),
  // Los huecos reservados se ven libres, pero no se pasa por ellos (son de la cocina).
  ...KITCHEN_RESERVED.map((r): Obstacle => ({ kind: 'rect', id: r.id, center: r.center, w: r.w, d: r.d })),
  { kind: 'rect', id: 'escaparate', center: SHOWCASE.center, w: SHOWCASE.w, d: SHOWCASE.d },
  ...furnitureObstacles(DINING),
];

export const HOUSE_GROUND_SCENE: SceneDef = {
  id: HOUSE_GROUND_ID,
  name: 'Cocina y restaurante',
  size: INTERIOR_SIZE,
  walkLimit: H - 0.45,
  cell: 0.25,
  spawn: { x: 1.6, z: 3.6 },
  obstacles: GROUND_FIXED,
  plots: [],
  interactables: [
    {
      id: 'salida-casa',
      kind: 'puerta',
      name: 'Puerta de la casa',
      center: { x: 1.6, z: H - 0.15 },
      w: 1.2,
      d: 0.5,
      height: 2.2,
      stand: { x: 1.6, z: 3.6 },
      travel: { sceneId: 'jardin', arriveAt: 'casa' },
      action: 'Salir al jardín',
    },
    {
      id: 'escalera',
      kind: 'escalera',
      name: 'Escalera',
      center: STAIRS.center,
      w: STAIRS.w,
      d: STAIRS.d,
      height: 2.4,
      stand: STAIRS_STAND,
      travel: { sceneId: HOUSE_LOFT_ID, arriveAt: 'escalera' },
      action: 'Subir al loft',
    },
    ...KITCHEN_STATIONS,
    SHOWCASE,
  ],
  furniture: DINING,
  reserved: KITCHEN_RESERVED,
  decorZone: true,
  editLabel: 'la planta baja',
  viewZoom: 1.55,
  kindOf: 'interior',
  placeStep: 0.25,
};

// --- Loft: espacio personal ---------------------------------------------------------------

/** Muebles iniciales del loft: lo mínimo (una cama y una mesilla). El resto se decora. */
export const LOFT_FURNITURE: FurnitureDef[] = [
  { id: 'cama', model: 'cama', center: { x: -3.1, z: -3.2 }, w: 1.5, d: 2.2 },
  { id: 'mesilla', model: 'mesilla', center: { x: -1.95, z: -3.95 }, w: 0.5, d: 0.5 },
];

export const HOUSE_LOFT_SCENE: SceneDef = {
  id: HOUSE_LOFT_ID,
  name: 'Loft',
  size: INTERIOR_SIZE,
  walkLimit: H - 0.45,
  cell: 0.25,
  spawn: STAIRS_STAND,
  obstacles: [{ kind: 'rect', id: 'escalera', center: STAIRS.center, w: STAIRS.w, d: STAIRS.d }, ...furnitureObstacles(LOFT_FURNITURE)],
  plots: [],
  interactables: [
    {
      id: 'escalera',
      kind: 'escalera',
      name: 'Escalera',
      center: STAIRS.center,
      w: STAIRS.w,
      d: STAIRS.d,
      height: 1.2,
      stand: STAIRS_STAND,
      travel: { sceneId: HOUSE_GROUND_ID, arriveAt: 'escalera' },
      action: 'Bajar a la cocina',
    },
  ],
  furniture: LOFT_FURNITURE,
  decorZone: true,
  editLabel: 'el loft',
  viewZoom: 1.55,
  kindOf: 'interior',
  placeStep: 0.25,
};
