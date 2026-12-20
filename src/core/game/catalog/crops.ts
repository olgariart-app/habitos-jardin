// Catálogo de cultivos: cada cultivo es una ficha de datos. Su aspecto en 3D y su icono se
// deciden aparte, en src/game, por el id del cultivo: cambiar el modelo de una zanahoria no
// cambia nada de lo guardado (qué hay plantado ni cuándo se plantó).
//
// Para añadir un cultivo nuevo basta con registrar su ficha aquí (y, si se quiere, su aspecto
// en src/game/crops); la lógica de plantar no cambia.

export type CropStage = {
  id: string; // p. ej. 'sembrada', 'brote', 'lista'
  name: string;
  /** Horas desde la siembra a partir de las que empieza esta fase. La primera es 0. */
  fromHours: number;
};

export type CropDef = {
  id: string;
  name: string;
  /**
   * Fases de crecimiento, ordenadas; si hay más de una, la última es «lista para recoger».
   * Con una sola fase el cultivo todavía no crece (el crecimiento se definirá más adelante).
   */
  stages: CropStage[];
  // Para fases futuras (semillas, cosecha e inventario). Todavía no se usan al plantar.
  seedItemId?: string; // objeto que se gastará al plantar
  harvestItemId?: string; // objeto que se recogerá
  harvestQuantity?: number;
};

const registry = new Map<string, CropDef>();

export function registerCrop(def: CropDef): void {
  if (!def.stages.length || def.stages[0].fromHours !== 0) throw new Error(`El cultivo «${def.id}» debe empezar en la hora 0`);
  registry.set(def.id, def);
}

export function getCrop(id: string): CropDef | undefined {
  return registry.get(id);
}

/** Cultivos disponibles, en el orden en que se registraron. */
export function listCrops(): CropDef[] {
  return [...registry.values()];
}

// --- Cultivos del juego ---------------------------------------------------------------
// Por ahora solo se pueden plantar. Los tiempos de crecimiento y la cosecha se añadirán
// en su fase, como más fases en `stages`.

export const CARROT: CropDef = { id: 'zanahoria', name: 'Zanahoria', stages: [{ id: 'sembrada', name: 'Recién plantada', fromHours: 0 }] };
export const STRAWBERRY: CropDef = { id: 'fresa', name: 'Fresa', stages: [{ id: 'sembrada', name: 'Recién plantada', fromHours: 0 }] };

registerCrop(CARROT);
registerCrop(STRAWBERRY);
