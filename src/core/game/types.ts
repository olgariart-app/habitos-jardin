// Tipos del sistema de juego. Solo datos: no saben nada de 3D, React ni base de datos.
// La escena 3D dibuja estos datos; nunca al revés.
import type { ISODateTime } from '../types';

/** Punto en el suelo del escenario (x a lo ancho, z en profundidad), en metros. */
export type Vec2 = { x: number; z: number };

/** Estado del personaje que se guarda. */
export type CharacterState = {
  position: Vec2;
  facing: number; // ángulo en radianes alrededor del eje vertical
};

/** Fila única con el estado general del mundo (tabla `world`, id 'main'). */
export type WorldState = {
  id: 'main';
  sceneId: string; // escenario en el que está el personaje
  character: CharacterState;
  updatedAt: ISODateTime;
};

/** Parcela de cultivo. El crecimiento se calcula a partir de `plantedAt` (sin temporizadores). */
export type Plot = {
  id: string;
  sceneId?: string; // escenario al que pertenece (las copias antiguas no lo tenían)
  cropId: string | null;
  plantedAt: ISODateTime | null;
};

/** Cantidad de un objeto en el inventario. */
export type InventoryItem = {
  itemId: string; // p. ej. 'semilla-zanahoria', 'zanahoria'
  quantity: number;
};

/** Progresión futura (desbloqueos, estadísticas del juego…): clave y valor libres. */
export type ProgressEntry = {
  key: string;
  value: unknown;
};
