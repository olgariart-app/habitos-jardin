// Registro de la parte visual de cada escenario: qué componente 3D dibuja cada ficha del
// catálogo (core/game/catalog/scenes). Se carga de forma diferida, escenario a escenario.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export type SceneViewProps = { sceneId: string };
type Loader = () => Promise<{ default: ComponentType<SceneViewProps> }>;

const views = new Map<string, LazyExoticComponent<ComponentType<SceneViewProps>>>();

export function registerSceneView(sceneId: string, load: Loader): void {
  views.set(sceneId, lazy(load));
}

export function sceneViewFor(sceneId: string) {
  return views.get(sceneId);
}

// El jardín se registrará aquí en la fase 4:
// registerSceneView('jardin', () => import('./garden/GardenView'));
