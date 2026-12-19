// Movimiento continuo del personaje a lo largo de una ruta. Se avanza un poco en cada
// fotograma según el tiempo transcurrido (nunca de casilla en casilla). En las esquinas
// de la ruta el personaje apunta a un punto un poco más adelante del camino, así toma
// la curva sin frenar ni girar de golpe. El giro del cuerpo también se suaviza.
// Lógica pura: la escena 3D solo copia la posición y el ángulo resultantes.
import type { CharacterState, Vec2 } from './types';

export const WALK_SPEED = 2.2; // metros por segundo
const TURN_RATE = 12; // rapidez del giro del cuerpo
/** Distancia a la que mira por delante en el camino. Pequeña: redondea sin recortar mucho. */
export const LOOK_AHEAD = 0.4;
const SUBSTEP = 1 / 60; // los pasos largos se dividen para que la curva sea igual de suave

export type Walker = {
  character: CharacterState;
  path: Vec2[]; // puntos que faltan por recorrer
  from?: Vec2; // inicio del tramo actual (si falta, la posición al recibir la ruta)
};

export type StepResult = { walker: Walker; moving: boolean; arrived: boolean };

const dist = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.z - a.z);

/** Posición (0 → 1) del punto más cercano a `p` en el tramo a → b. */
function along(p: Vec2, a: Vec2, b: Vec2): number {
  const lx = b.x - a.x;
  const lz = b.z - a.z;
  const len2 = lx * lx + lz * lz;
  return len2 < 1e-12 ? 1 : Math.max(0, Math.min(1, ((p.x - a.x) * lx + (p.z - a.z) * lz) / len2));
}

/** Punto a `ahead` metros por delante en la ruta, empezando en `start` dentro del tramo from → path[0]. */
function lookAheadPoint(start: Vec2, path: Vec2[], ahead: number): Vec2 {
  let from = start;
  let left = ahead;
  for (const p of path) {
    const d = dist(from, p);
    if (d >= left) return { x: from.x + ((p.x - from.x) / d) * left, z: from.z + ((p.z - from.z) / d) * left };
    left -= d;
    from = p;
  }
  return path[path.length - 1];
}

/** Avanza `dt` segundos. `arrived` es true solo en el paso en que llega al final. */
export function step(w: Walker, dt: number, speed = WALK_SPEED): StepResult {
  let t = Math.min(Math.max(dt, 0), 0.1); // evita saltos si el móvil se atasca un momento
  if (!w.path.length) return { walker: w, moving: false, arrived: false };
  let pos = w.character.position;
  let facing = w.character.facing;
  let path = w.path;
  let from = w.from ?? pos;
  while (t > 1e-9 && path.length) {
    const h = Math.min(t, SUBSTEP);
    t -= h;
    const budget = speed * h;
    // Llegada: último tramo y el destino está a menos de un paso.
    if (path.length === 1 && dist(pos, path[0]) <= budget) {
      pos = { ...path[0] };
      path = [];
      break;
    }
    // Se sigue la ruta «persiguiendo» un punto un poco más adelante sobre ella: en las
    // esquinas ese punto dobla antes que el personaje y la trayectoria sale curva.
    let k = along(pos, from, path[0]);
    while (k >= 1 && path.length > 1) {
      from = path[0];
      path = path.slice(1);
      k = along(pos, from, path[0]);
    }
    const onRoute = { x: from.x + (path[0].x - from.x) * k, z: from.z + (path[0].z - from.z) * k };
    const aim = lookAheadPoint(onRoute, path, LOOK_AHEAD);
    const d = dist(pos, aim);
    if (d < 1e-6) continue;
    const move = Math.min(budget, d);
    facing = turnTowards(facing, Math.atan2(aim.x - pos.x, aim.z - pos.z), h);
    pos = { x: pos.x + ((aim.x - pos.x) / d) * move, z: pos.z + ((aim.z - pos.z) / d) * move };
  }
  return {
    walker: { character: { position: pos, facing }, path, from: path.length ? from : undefined },
    moving: true,
    arrived: path.length === 0,
  };
}

function turnTowards(current: number, target: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * Math.min(1, dt * TURN_RATE);
}
