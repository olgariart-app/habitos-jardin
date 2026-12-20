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
  /** Vista de la cámara que se usó por última vez (opcional: si falta, vista general). */
  camera?: CameraView;
  updatedAt: ISODateTime;
};

/** Desplazamiento (punto del suelo al que mira) y zoom relativo a la vista general (1 = todo el jardín). */
export type CameraView = { x: number; z: number; zoom: number };

/**
 * Parcela de cultivo. La etapa y la madurez no se guardan: se calculan con `plantedAt`, la
 * duración y la hora actual (sin temporizadores).
 */
export type Plot = {
  id: string;
  sceneId?: string; // escenario al que pertenece (las copias antiguas no lo tenían)
  cropId: string | null;
  plantedAt: ISODateTime | null;
  /** Horas de crecimiento que tenía el cultivo al plantarlo (si falta, las del catálogo). */
  growHours?: number;
};

/** Cantidad de un objeto en el inventario. */
export type InventoryItem = {
  itemId: string; // p. ej. 'semilla-zanahoria', 'zanahoria'
  quantity: number;
};

/** Cambio de unidades de un objeto (positivo: entra; negativo: sale). */
export type ItemDelta = { itemId: string; quantity: number };

export type LedgerKind = 'regalo' | 'compra' | 'venta' | 'plantar' | 'recoger' | 'compra-deco' | 'cocinar' | 'recoger-cocina' | 'exponer' | 'retirar';

/**
 * Registro interno de una operación (para pruebas y depuración): qué pasó, cuántas monedas
 * entraron o salieron, qué objetos cambiaron y el saldo final. Las parcelas no guardan fecha
 * de recolección; esta hora es solo la del historial.
 */
export type LedgerEntry = {
  id: string; // `${at}#${n}`: único y ordenado por hora
  at: ISODateTime;
  kind: LedgerKind;
  coins: number;
  items: ItemDelta[];
  balance: number;
  plotId?: string;
};

/** Progresión futura (desbloqueos, estadísticas del juego…): clave y valor libres. */
export type ProgressEntry = {
  key: string;
  value: unknown;
};

/**
 * Distribución de una zona: dónde está cada elemento que se puede mover (la casa, las
 * parcelas…), por su id. Un elemento que no aparece está en su sitio de siempre. No guarda
 * nada de lo plantado: las parcelas conservan sus cultivos aunque cambien de sitio.
 */
export type GardenLayout = {
  sceneId: string;
  items: Record<string, Vec2>;
  /** Decoración colocada en la zona (desde la versión 0.12). Sin ella, ninguna. */
  decor?: PlacedDecor[];
  updatedAt: ISODateTime;
};

/**
 * Una decoración colocada: su propio id (cada unidad colocada es distinta), qué objeto del
 * catálogo es, dónde está y cuántos cuartos de vuelta está girada (0–3). Nada del modelo 3D.
 */
export type PlacedDecor = { id: string; itemId: string; x: number; z: number; rot: number };

/** Decoración y ropa que tiene el jugador (comprada), colocada o no. Tabla `collection`. */
export type OwnedItem = { itemId: string; quantity: number };
