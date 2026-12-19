// Estado inicial del mundo y comprobaciones al cargarlo.
import type { ISODateTime } from '../types';
import { DEFAULT_SCENE_ID, getScene, listScenes } from './catalog/scenes';
import type { WorldState } from './types';

export function newWorld(now: ISODateTime, sceneId = DEFAULT_SCENE_ID): WorldState {
  const spawn = getScene(sceneId)?.spawn ?? { x: 0, z: 0 };
  return { id: 'main', sceneId, character: { position: { ...spawn }, facing: 0 }, updatedAt: now };
}

/** Si el escenario guardado ya no existe, vuelve al de por defecto sin perder nada más. */
export function sanitizeWorld(w: WorldState, now: ISODateTime): WorldState {
  if (getScene(w.sceneId) || listScenes().length === 0) return w;
  return { ...newWorld(now), updatedAt: w.updatedAt };
}
