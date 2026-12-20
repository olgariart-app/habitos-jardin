// Estado inicial del mundo y comprobaciones al cargarlo.
import type { ISODateTime } from '../types';
import { DEFAULT_SCENE_ID, getScene, listScenes, type SceneDef } from './catalog/scenes';
import { isWalkable, nearestWalkable, type NavGrid } from './navigation';
import type { CharacterState, Vec2, WorldState } from './types';

export function newWorld(now: ISODateTime, sceneId = DEFAULT_SCENE_ID): WorldState {
  const spawn = getScene(sceneId)?.spawn ?? { x: 0, z: 0 };
  return { id: 'main', sceneId, character: { position: { ...spawn }, facing: 0 }, updatedAt: now };
}

/** Si el escenario guardado ya no existe, vuelve al de por defecto sin perder nada más. */
export function sanitizeWorld(w: WorldState, now: ISODateTime): WorldState {
  if (getScene(w.sceneId) || listScenes().length === 0) return w;
  return { ...newWorld(now), updatedAt: w.updatedAt };
}

/**
 * Coloca al personaje en un sitio válido al cargar. Si su posición guardada se puede pisar,
 * no se toca (ni un milímetro). Solo si está bloqueada (p. ej. el escenario cambió y ahora
 * hay un objeto ahí), fuera del escenario o no es un número válido, pasa al punto libre más
 * cercano; si no hay ninguno, al punto de aparición.
 */
export function placeCharacter(c: CharacterState, grid: NavGrid, spawn: Vec2): { character: CharacterState; moved: boolean } {
  const p = c.position;
  const valid = Number.isFinite(p?.x) && Number.isFinite(p?.z);
  const inside = valid && Math.abs(p.x) < grid.half && Math.abs(p.z) < grid.half;
  if (inside && isWalkable(grid, p)) return { character: c, moved: false };
  const spot = inside ? nearestWalkable(grid, p) : null;
  const target = spot ?? (isWalkable(grid, spawn) ? spawn : nearestWalkable(grid, spawn)) ?? spawn;
  return { character: { position: { ...target }, facing: Number.isFinite(c.facing) ? c.facing : 0 }, moved: true };
}

/** Distancia mínima y tiempo mínimo entre guardados de la posición mientras camina. */
export const POSITION_SAVE = { minMeters: 0.05, everyMs: 2000 };

/** ¿Merece la pena guardar la posición? Evita escrituras si no se ha movido o se guardó hace poco. */
export function shouldSavePosition(last: Vec2 | null, current: Vec2, lastAtMs: number, nowMs: number, force = false): boolean {
  if (!last) return true; // nunca se ha guardado
  if (Math.hypot(current.x - last.x, current.z - last.z) < POSITION_SAVE.minMeters) return false;
  return force || nowMs - lastAtMs >= POSITION_SAVE.everyMs;
}

/**
 * Dónde aparece el personaje al llegar a una zona junto a uno de sus elementos (la puerta, la
 * escalera…): en su sitio de uso, mirando hacia fuera de él. Si no existe, en la aparición.
 */
export function arrivalAt(scene: SceneDef, interactableId: string): CharacterState {
  const t = scene.interactables?.find((i) => i.id === interactableId);
  if (!t?.stand) return { position: { ...scene.spawn }, facing: 0 };
  const dx = t.stand.x - t.center.x;
  const dz = t.stand.z - t.center.z;
  return { position: { ...t.stand }, facing: Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0 };
}
