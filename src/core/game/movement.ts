// Movimiento continuo del personaje a lo largo de una ruta. Se avanza un poco en cada
// fotograma según el tiempo transcurrido (no salta de casilla en casilla) y el giro se
// suaviza. Lógica pura: la escena 3D solo copia la posición y el ángulo resultantes.
import type { CharacterState, Vec2 } from './types';

export const WALK_SPEED = 2.2; // metros por segundo
const TURN_RATE = 12; // rapidez del giro

export type Walker = {
  character: CharacterState;
  path: Vec2[]; // puntos que faltan por recorrer
};

export type StepResult = { walker: Walker; moving: boolean; arrived: boolean };

/** Avanza `dt` segundos. `arrived` es true solo en el paso en que llega al final. */
export function step(w: Walker, dt: number, speed = WALK_SPEED): StepResult {
  const t = Math.min(Math.max(dt, 0), 0.1); // evita saltos si el móvil se atasca un momento
  if (!w.path.length) return { walker: w, moving: false, arrived: false };
  let { x, z } = w.character.position;
  let facing = w.character.facing;
  let path = w.path;
  let budget = speed * t;
  // Puede pasar por varios puntos en un mismo paso si están muy cerca.
  while (budget > 0 && path.length) {
    const next = path[0];
    const dx = next.x - x;
    const dz = next.z - z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-4) facing = turnTowards(facing, Math.atan2(dx, dz), t);
    if (dist <= budget) {
      x = next.x;
      z = next.z;
      budget -= dist;
      path = path.slice(1);
    } else {
      x += (dx / dist) * budget;
      z += (dz / dist) * budget;
      budget = 0;
    }
  }
  return {
    walker: { character: { position: { x, z }, facing }, path },
    moving: true,
    arrived: path.length === 0,
  };
}

function turnTowards(current: number, target: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * Math.min(1, dt * TURN_RATE);
}
