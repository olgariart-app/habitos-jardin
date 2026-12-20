// Estado del juego mientras se está jugando (en memoria). Separado de los hábitos y de la
// escena 3D: la escena lo lee y lo dibuja; los datos que deben durar se guardan aparte.
import { useSyncExternalStore } from 'react';
import type { Walker } from '../../core/game/movement';
import type { Interactable } from '../../core/game/interactions';
import type { Layout } from '../../core/game/layout';
import type { PlacedDecor, Plot, Vec2, WorldState } from '../../core/game/types';

export type GameRuntime = {
  world: WorldState | null;
  walker: Walker | null;
  marker: { at: Vec2; stamp: number } | null; // punto tocado
  pending: Interactable | null; // elemento al que se dirige el personaje
  active: Interactable | null; // elemento junto al que ha llegado (su panel está abierto)
  plots: Record<string, Plot>; // estado de las parcelas del escenario (lo guardado)
  layout: Layout; // distribución guardada de la zona (dónde están la casa y las parcelas)
  decor: PlacedDecor[]; // decoración colocada y guardada en la zona
  travelling: boolean; // pasando de una zona a otra (fundido)
  edit: EditState | null; // modo de edición del jardín (null = jugando)
  contextLost: number;
};

/** Modo de edición: distribución y decoración en borrador (aún sin guardar) y elemento elegido. */
export type EditState = { draft: Layout; decor: PlacedDecor[]; selected: string | null; dragging: boolean };

const initial: GameRuntime = {
  world: null,
  walker: null,
  marker: null,
  pending: null,
  active: null,
  plots: {},
  layout: {},
  decor: [],
  travelling: false,
  edit: null,
  contextLost: 0,
};
let state = initial;
const listeners = new Set<() => void>();

export const getRuntime = () => state;

export function setRuntime(patch: Partial<GameRuntime>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

/** Vuelve al estado inicial al salir de «Mi mundo» (no queda nada en memoria). */
export function resetRuntime(): void {
  state = initial;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useRuntime<T>(select: (s: GameRuntime) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}
