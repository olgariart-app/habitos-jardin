// Jardín del MVP: casa, camino y parcelas en el mismo sitio que la prueba técnica validada
// en el iPhone, con el estilo visual acogedor aprobado (jardín inicial sencillo, con espacio para crecer).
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
  { id: 'parcela-1', name: 'Parcela 1', center: { x: 0.4, z: 3.4 }, size: 1.4, w: PLOT_W, d: PLOT_D },
  { id: 'parcela-2', name: 'Parcela 2', center: { x: 2.4, z: 3.4 }, size: 1.4, w: PLOT_W, d: PLOT_D },
  { id: 'parcela-3', name: 'Parcela 3', center: { x: 4.4, z: 3.4 }, size: 1.4, w: PLOT_W, d: PLOT_D },
];

// Piezas 3D del jardín. Cada una es un modelo reutilizable (public/models/naturaleza.glb y
// casa.glb) que se coloca por su nombre: para añadir o quitar plantas, piedras u objetos en
// el futuro basta con cambiar estas listas.
export type PlantKind = 'arbol' | 'arbol-b' | 'pino' | 'arbusto' | 'arbusto-flor' | 'flores-a' | 'flores-b' | 'helecho' | 'planta' | 'trebol';
export type Plant = { kind: PlantKind; center: Vec2; scale: number; rot?: number };

const P = (kind: PlantKind, x: number, z: number, scale = 1, rot = 0): Plant => ({ kind, center: { x, z }, scale, rot });

// Jardín inicial: pocos elementos, en los bordes, con mucho césped libre para crecer.
export const PLANTS: Plant[] = [
  // Árboles (tres variedades)
  P('pino', -6.1, -6.1, 1.25, 0.3),
  P('arbol', 4.6, -4.5, 1.35, 1.2),
  P('pino', 6.0, -6.0, 1.05, 2.0),
  P('arbol-b', 1.3, -5.9, 1.2, 4.1),
  P('arbol-b', -5.8, 3.7, 1.25, 2.6),
  P('arbol', 6.0, -1.3, 1.05, 5.0),
  // Arbustos
  P('arbusto-flor', -5.0, 0.9, 1.3, 0.4),
  P('arbusto', -6.25, 0.0, 1.15, 2.2),
  P('arbusto', 2.9, -2.9, 1.3, 1.0),
  P('arbusto-flor', 6.15, 0.4, 1.25, 3.3),
  P('arbusto', -1.4, 6.0, 1.15, 4.4),
  // Flores y plantas pequeñas
  P('flores-a', -1.7, -3.5, 1.5, 0.2),
  P('flores-b', 0.2, -2.5, 1.5, 1.4),
  P('flores-a', 5.9, 2.7, 1.5, 2.1),
  P('flores-b', -5.0, 2.4, 1.5, 3.0),
  P('flores-a', 1.5, 5.8, 1.5, 4.2),
  P('flores-b', 4.7, -2.6, 1.5, 5.1),
  P('helecho', 4.0, -5.1, 1.4, 0.5),
  P('helecho', -5.1, 4.4, 1.26, 2.5),
  P('planta', 2.0, -5.0, 1.4, 1.0),
  P('planta', -6.2, 1.0, 1.4, 3.6),
  P('trebol', 3.3, 0.6, 1.4, 0.0),
  P('trebol', -2.3, 4.3, 1.4, 1.7),
];

// Piedras y objetos.
export type DecorKind = 'roca' | 'roca-b' | 'farola' | 'maceta';
export type Decor = { kind: DecorKind; center: Vec2; rot?: number; scale?: number };

export const DECOR: Decor[] = [
  { kind: 'roca', center: { x: 5.3, z: -2.9 }, rot: 0.4 },
  { kind: 'roca-b', center: { x: -1.4, z: 3.0 }, rot: 2.2 },
  { kind: 'roca', center: { x: 6.1, z: 5.1 }, rot: 3.1, scale: 0.75 },
];

// Camino de tierra (solo visual): de la entrada a la puerta de la casa y a las parcelas.
export const PATH_SEGMENTS: { from: Vec2; to: Vec2 }[] = [
  { from: { x: -3.6, z: -1.6 }, to: { x: -3.6, z: 1.9 } },
  { from: { x: -3.6, z: 1.9 }, to: { x: 5.2, z: 1.9 } },
  { from: { x: -3.6, z: 1.9 }, to: { x: -3.6, z: 6.6 } },
];

// Detalles del suelo (matas de hierba y guijarros): solo visuales, no estorban el paso.
// Se calculan siempre igual a partir de una semilla.
export type DetailKind = 'hierba' | 'hierba-alta' | 'guijarro-1' | 'guijarro-2' | 'guijarro-3';
export type Detail = { kind: DetailKind; center: Vec2; rot: number; scale: number };

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const nearPath = (x: number, z: number, margin: number) =>
  PATH_SEGMENTS.some((s) => {
    const dx = s.to.x - s.from.x;
    const dz = s.to.z - s.from.z;
    const t = Math.max(0, Math.min(1, ((x - s.from.x) * dx + (z - s.from.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (s.from.x + dx * t), z - (s.from.z + dz * t)) < margin;
  });
const insideHouseOrPlots = (x: number, z: number) =>
  (Math.abs(x - HOUSE.center.x) < HOUSE.w / 2 + 0.4 && Math.abs(z - HOUSE.center.z) < HOUSE.d / 2 + 0.6) ||
  GARDEN_PLOTS.some((p) => Math.abs(x - p.center.x) < PLOT_W / 2 + 0.15 && Math.abs(z - p.center.z) < PLOT_D / 2 + 0.15);

export const DETAILS: Detail[] = (() => {
  const r = seeded(20261219);
  const out: Detail[] = [];
  // Pocas matas de hierba, solo por la periferia del jardín y nunca en la zona de cultivo
  // (las parcelas y un margen alrededor), ni sobre el camino o la casa.
  const nearCrops = (x: number, z: number) =>
    GARDEN_PLOTS.some((p) => Math.abs(x - p.center.x) < PLOT_W / 2 + 1.4 && Math.abs(z - p.center.z) < PLOT_D / 2 + 1.4);
  for (let tries = 0; out.length < 14 && tries < 4000; tries++) {
    const x = -6.6 + r() * 13.2;
    const z = -6.6 + r() * 13.2;
    if (Math.max(Math.abs(x), Math.abs(z)) < 5.3) continue; // solo cerca del borde
    if (nearPath(x, z, 0.75) || insideHouseOrPlots(x, z) || nearCrops(x, z)) continue;
    out.push({ kind: r() < 0.6 ? 'hierba' : 'hierba-alta', center: { x, z }, rot: r() * 6.28, scale: 1.3 + r() * 0.8 });
  }
  // Guijarros por el camino y en sus bordes.
  for (const s of PATH_SEGMENTS) {
    const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z);
    const ux = (s.to.x - s.from.x) / len;
    const uz = (s.to.z - s.from.z) / len;
    const n = Math.round(len * 1.6);
    for (let i = 0; i < n; i++) {
      const t = r();
      const side = (r() - 0.5) * 1.1;
      const kind = (['guijarro-1', 'guijarro-2', 'guijarro-3'] as const)[Math.floor(r() * 3)];
      out.push({ kind, center: { x: s.from.x + ux * len * t - uz * side, z: s.from.z + uz * len * t + ux * side }, rot: r() * 6.28, scale: 1.0 + r() * 0.8 });
    }
  }
  return out;
})();

const PLANT_RADIUS: Partial<Record<PlantKind, number>> = { arbol: 0.45, 'arbol-b': 0.4, pino: 0.55, arbusto: 0.4, 'arbusto-flor': 0.38 };
const DECOR_RADIUS: Partial<Record<DecorKind, number>> = { roca: 0.38, 'roca-b': 0.26, farola: 0.15, maceta: 0.2 };
// Macetas y matas que forman parte del modelo de la casa, delante de la fachada.
const HOUSE_EXTRAS: Obstacle[] = [
  { kind: 'circle', id: 'casa-maceta-1', owner: 'casa', center: { x: HOUSE.center.x - 0.72, z: HOUSE.center.z + HOUSE.d / 2 + 0.32 }, r: 0.2 },
  { kind: 'circle', id: 'casa-maceta-2', owner: 'casa', center: { x: HOUSE.center.x + 0.72, z: HOUSE.center.z + HOUSE.d / 2 + 0.32 }, r: 0.2 },
  { kind: 'circle', id: 'casa-mata-1', owner: 'casa', center: { x: HOUSE.center.x - 1.62, z: HOUSE.center.z + HOUSE.d / 2 + 0.25 }, r: 0.3 },
  { kind: 'circle', id: 'casa-mata-2', owner: 'casa', center: { x: HOUSE.center.x + 1.7, z: HOUSE.center.z + HOUSE.d / 2 + 0.25 }, r: 0.25 },
];

const OBSTACLES: Obstacle[] = [
  { kind: 'rect', id: 'casa', owner: 'casa', center: HOUSE.center, w: HOUSE.w, d: HOUSE.d },
  ...HOUSE_EXTRAS,
  ...GARDEN_PLOTS.map((p): Obstacle => ({ kind: 'rect', id: p.id, owner: p.id, center: p.center, w: PLOT_W, d: PLOT_D })),
  ...PLANTS.flatMap((p, i): Obstacle[] => {
    const r = PLANT_RADIUS[p.kind];
    return r ? [{ kind: 'circle', id: `planta-${i}`, center: p.center, r: r * p.scale }] : [];
  }),
  ...DECOR.flatMap((d, i): Obstacle[] => {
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
  // Modo de edición: la casa (con sus macetas) y las tres parcelas se pueden mover.
  movables: [
    // La huella incluye las macetas y matas de la fachada; la puerta tiene que quedar accesible.
    { id: 'casa', name: 'La casa', kind: 'edificio', center: HOUSE.center, w: HOUSE.w + 0.6, d: HOUSE.d + 0.8, access: { x: 0, z: HOUSE.d / 2 + 0.65 } },
    ...GARDEN_PLOTS.map((p) => ({ id: p.id, name: p.name, kind: 'parcela' as const, center: p.center, w: PLOT_W, d: PLOT_D })),
  ],
  // El camino no se puede tapar. El primer tramo empieza a un paso de la puerta (la casa
  // en su sitio de siempre está justo al final del camino).
  interactables: [
    // Tocar la casa lleva a su puerta; desde allí se entra.
    {
      id: 'casa',
      kind: 'puerta',
      name: 'La casa',
      center: HOUSE.center,
      w: HOUSE.w,
      d: HOUSE.d,
      height: 2.6,
      owner: 'casa',
      stand: { x: HOUSE.center.x, z: HOUSE.center.z + HOUSE.d / 2 + 0.65 },
      travel: { sceneId: 'casa-baja', arriveAt: 'salida-casa' },
      action: 'Entrar en casa',
    },
    // El camino sale del jardín por abajo: lleva al pueblo.
    {
      id: 'salida-pueblo',
      kind: 'salida',
      name: 'Camino al pueblo',
      center: { x: -3.6, z: 6.45 },
      w: 1.2,
      d: 0.7,
      height: 0.6,
      stand: { x: -3.6, z: 6.0 },
      travel: { sceneId: 'pueblo', arriveAt: 'salida-jardin' },
      action: 'Ir al pueblo',
    },
  ],
  decorZone: true,
  editLabel: 'el jardín',
  kindOf: 'exterior',
  keepClear: PATH_SEGMENTS.map((s, i) => ({ from: i === 0 ? { x: s.from.x, z: s.from.z + 0.7 } : s.from, to: s.to, width: 0.9 })),
  placeStep: 0.25,
};
