// Catálogo de cultivos: cada cultivo es una ficha de datos (fases y tiempos). Su aspecto
// en 3D se decide aparte, en src/game. Se rellenará en la fase 5 (zanahoria y fresa).

export type CropStage = {
  id: string; // p. ej. 'semilla', 'brote', 'lista'
  name: string;
  /** Horas desde la siembra a partir de las que empieza esta fase. La primera es 0. */
  fromHours: number;
};

export type CropDef = {
  id: string;
  name: string;
  seedItemId: string; // objeto que se gasta al plantar
  harvestItemId: string; // objeto que se recoge
  harvestQuantity: number;
  stages: CropStage[]; // ordenadas; la última es «lista para recoger»
};

const registry = new Map<string, CropDef>();

export function registerCrop(def: CropDef): void {
  if (!def.stages.length || def.stages[0].fromHours !== 0) throw new Error(`El cultivo «${def.id}» debe empezar en la hora 0`);
  registry.set(def.id, def);
}

export function getCrop(id: string): CropDef | undefined {
  return registry.get(id);
}

export function listCrops(): CropDef[] {
  return [...registry.values()];
}
