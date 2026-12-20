// El pueblo: una zona pequeña junto al jardín con el bazar (tienda de personalización).
// Solo datos; preparado para crecer (más edificios, vecinos…) sin cambiar el resto.
import type { Obstacle, SceneDef } from './scenes';

export const TOWN_ID = 'pueblo';
export const TOWN_SIZE = 12;

/** El bazar: el edificio y su mostrador (donde se abre la tienda). */
export const BAZAAR_BUILDING = { center: { x: 0, z: -2.6 }, w: 4.2, d: 3.0 };

/** Árboles, bancos y faroles del pueblo (fijos). `kind` es el aspecto; los datos no dependen de él. */
export const TOWN_PROPS: { id: string; kind: 'arbol' | 'pino' | 'arbusto' | 'banco' | 'farol' | 'flores'; center: { x: number; z: number }; rot?: number }[] = [
  { id: 'p-arbol-1', kind: 'arbol', center: { x: -4.4, z: -3.8 } },
  { id: 'p-pino-1', kind: 'pino', center: { x: 4.5, z: -4.2 } },
  { id: 'p-arbol-2', kind: 'arbol', center: { x: 4.3, z: 2.4 } },
  { id: 'p-arbusto-1', kind: 'arbusto', center: { x: -3.2, z: -0.6 } },
  { id: 'p-arbusto-2', kind: 'arbusto', center: { x: 3.1, z: -0.7 } },
  { id: 'p-flores-1', kind: 'flores', center: { x: -2.4, z: 2.6 } },
  { id: 'p-banco-1', kind: 'banco', center: { x: -3.6, z: 1.6 }, rot: Math.PI / 2 },
  { id: 'p-banco-2', kind: 'banco', center: { x: 3.0, z: 4.2 }, rot: -Math.PI / 2 },
  { id: 'p-farol-1', kind: 'farol', center: { x: -1.3, z: 0.2 } },
  { id: 'p-farol-2', kind: 'farol', center: { x: 1.3, z: 0.2 } },
];
const PROP_SIZE: Record<string, { w: number; d: number }> = {
  arbol: { w: 1.0, d: 1.0 },
  pino: { w: 1.0, d: 1.0 },
  arbusto: { w: 0.8, d: 0.8 },
  flores: { w: 0.6, d: 0.6 },
  banco: { w: 1.4, d: 0.6 },
  farol: { w: 0.35, d: 0.35 },
};

const OBSTACLES: Obstacle[] = [
  { kind: 'rect', id: 'bazar', center: BAZAAR_BUILDING.center, w: BAZAAR_BUILDING.w, d: BAZAAR_BUILDING.d },
  ...TOWN_PROPS.map((p): Obstacle => {
    const s = PROP_SIZE[p.kind];
    const turned = Math.abs(Math.sin(p.rot ?? 0)) > 0.5;
    return { kind: 'rect', id: p.id, center: p.center, w: turned ? s.d : s.w, d: turned ? s.w : s.d };
  }),
];

export const TOWN_SCENE: SceneDef = {
  id: TOWN_ID,
  name: 'Pueblo',
  size: TOWN_SIZE,
  walkLimit: TOWN_SIZE / 2 - 0.6,
  cell: 0.25,
  spawn: { x: 0, z: 4.6 },
  obstacles: OBSTACLES,
  plots: [],
  interactables: [
    {
      id: 'bazar',
      kind: 'tienda',
      name: 'Bazar del pueblo',
      center: BAZAAR_BUILDING.center,
      w: BAZAAR_BUILDING.w,
      d: BAZAAR_BUILDING.d,
      height: 3,
      stand: { x: 0, z: -0.6 },
      action: 'Entrar al bazar',
    },
    {
      id: 'salida-jardin',
      kind: 'salida',
      name: 'Camino al jardín',
      center: { x: 0, z: TOWN_SIZE / 2 - 0.3 },
      w: 1.4,
      d: 0.6,
      height: 0.6,
      stand: { x: 0, z: 4.6 },
      travel: { sceneId: 'jardin', arriveAt: 'salida-pueblo' },
      action: 'Volver al jardín',
    },
  ],
  viewZoom: 1.25,
  kindOf: 'exterior',
};
