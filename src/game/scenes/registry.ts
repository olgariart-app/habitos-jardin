// Registro de escenarios: la ficha de datos (core/game/catalog) y su parte visual, que se
// carga de forma diferida escenario a escenario.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { GARDEN_SCENE } from '../../core/game/catalog/garden';
import { HOUSE_GROUND_SCENE, HOUSE_LOFT_SCENE } from '../../core/game/catalog/house';
import { TOWN_SCENE } from '../../core/game/catalog/town';
import { registerScene, type SceneDef } from '../../core/game/catalog/scenes';
import type { Plot, Vec2 } from '../../core/game/types';

export type SceneViewProps = {
  sceneId: string;
  scene: SceneDef; // la zona con la distribución que se está viendo (en edición, el borrador)
  placed: SceneDef; // la zona con la distribución guardada
  onTap: (p: Vec2) => void; // toque sobre algo del escenario (p. ej. una parcela)
  highlight: string | null; // elemento resaltado (al que ha llegado el personaje)
  plots: Record<string, Plot>; // estado guardado de las parcelas (qué tienen plantado)
  now: number; // hora con la que se calcula la etapa de cada cultivo (cambia solo cuando cambia una etapa)
};
type Loader = () => Promise<{ default: ComponentType<SceneViewProps> }>;

const views = new Map<string, LazyExoticComponent<ComponentType<SceneViewProps>>>();

export function registerSceneView(sceneId: string, load: Loader): void {
  views.set(sceneId, lazy(load));
}

export function sceneViewFor(sceneId: string) {
  return views.get(sceneId);
}

// Zonas del juego. Cada parte visual se descarga solo al entrar en su zona.
registerScene(GARDEN_SCENE);
registerSceneView(GARDEN_SCENE.id, () => import('./garden/GardenView'));
registerScene(TOWN_SCENE);
registerSceneView(TOWN_SCENE.id, () => import('./town/TownView'));
registerScene(HOUSE_GROUND_SCENE);
registerSceneView(HOUSE_GROUND_SCENE.id, () => import('./interior/InteriorView'));
registerScene(HOUSE_LOFT_SCENE);
registerSceneView(HOUSE_LOFT_SCENE.id, () => import('./interior/InteriorView'));
