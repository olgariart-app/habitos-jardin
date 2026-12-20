// Catálogo de cultivos: cada cultivo es una ficha de datos con su categoría, su tiempo
// total de crecimiento y sus etapas. Es el ÚNICO sitio donde están esos tiempos.
// Su aspecto en 3D y su icono se deciden aparte, en src/game, por el id del cultivo y de la
// etapa: cambiar el modelo de una zanahoria no cambia cómo crece ni nada de lo guardado.
//
// Para añadir un cultivo nuevo basta con registrar su ficha aquí (y, si se quiere, su aspecto
// en src/game/crops); la lógica de plantar y crecer no cambia.

export type CropStage = {
  id: string; // p. ej. 'semilla', 'brote', 'crecimiento', 'maduro'
  name: string;
  /** Parte del tiempo total (0 → 1) a partir de la que empieza esta etapa. La primera es 0. */
  from: number;
};

export type CropCategory = { id: string; name: string };

export type CropDef = {
  id: string;
  name: string;
  categoryId: string;
  /** Tiempo total desde que se planta hasta que está maduro y se puede recoger, en horas. */
  growHours: number;
  /** Etapas ordenadas. La última dura hasta el 100 %; a partir de ahí, maduro para siempre. */
  stages: CropStage[];
  /** Semilla que se gasta al plantar (sin semilla, plantar es gratis). */
  seedItemId?: string;
  /** Lo que se recoge al madurar y cuántas unidades da una parcela. */
  harvestItemId?: string;
  harvestQuantity?: number;
};

// --- Categorías -------------------------------------------------------------------------

const categories = new Map<string, CropCategory>();

export function registerCropCategory(def: CropCategory): void {
  categories.set(def.id, def);
}

export function getCropCategory(id: string): CropCategory | undefined {
  return categories.get(id);
}

// --- Cultivos ---------------------------------------------------------------------------

const registry = new Map<string, CropDef>();

export function registerCrop(def: CropDef): void {
  const s = def.stages;
  if (!s.length || s[0].from !== 0) throw new Error(`El cultivo «${def.id}» debe empezar en el 0 %`);
  if (s.some((x, i) => i > 0 && !(x.from > s[i - 1].from)) || s.at(-1)!.from >= 1)
    throw new Error(`Las etapas de «${def.id}» deben ir en orden, entre el 0 y el 100 %`);
  if (!(def.growHours > 0)) throw new Error(`El cultivo «${def.id}» necesita un tiempo de crecimiento`);
  registry.set(def.id, def);
}

export function getCrop(id: string): CropDef | undefined {
  return registry.get(id);
}

/** Cultivos disponibles, en el orden en que se registraron. */
export function listCrops(): CropDef[] {
  return [...registry.values()];
}

// --- Configuración del juego -------------------------------------------------------------

export const BASIC_SEEDS: CropCategory = { id: 'semillas-basicas', name: 'Semillas básicas' };
registerCropCategory(BASIC_SEEDS);

/**
 * Etapas de las semillas básicas, como parte del tiempo total:
 * 1. semilla 0–10 %, 2. brote 10–40 %, 3. crecimiento avanzado 40–80 %,
 * 4. maduro 80–100 % (aspecto final). Al llegar al 100 % está listo para recoger y se queda así.
 */
export const BASIC_STAGES: CropStage[] = [
  { id: 'semilla', name: 'Recién plantada', from: 0 },
  { id: 'brote', name: 'Brote', from: 0.1 },
  { id: 'crecimiento', name: 'Creciendo', from: 0.4 },
  { id: 'maduro', name: 'Madurando', from: 0.8 },
];

export const CARROT: CropDef = {
  id: 'zanahoria',
  name: 'Zanahoria',
  categoryId: BASIC_SEEDS.id,
  growHours: 3,
  stages: BASIC_STAGES,
  seedItemId: 'semilla-zanahoria',
  harvestItemId: 'zanahoria',
  harvestQuantity: 3,
};
export const STRAWBERRY: CropDef = {
  id: 'fresa',
  name: 'Fresa',
  categoryId: BASIC_SEEDS.id,
  growHours: 4,
  stages: BASIC_STAGES,
  seedItemId: 'semilla-fresa',
  harvestItemId: 'fresa',
  harvestQuantity: 3,
};

registerCrop(CARROT);
registerCrop(STRAWBERRY);
