// Crecimiento de los cultivos y acciones sobre las parcelas. Lógica pura:
// el estado se calcula con la hora de siembra, así crece aunque la app esté cerrada.
import type { ISODateTime } from '../types';
import type { CropDef } from './catalog/crops';
import type { Plot } from './types';

export type GrowthState = {
  stageIndex: number;
  stageId: string;
  ready: boolean; // en la última fase: se puede recoger
  progress: number; // 0 → 1 hasta estar lista
};

const HOUR = 60 * 60 * 1000;

export function growthOf(crop: CropDef, plantedAt: ISODateTime, now: Date): GrowthState {
  const hours = Math.max(0, (now.getTime() - Date.parse(plantedAt)) / HOUR);
  let i = 0;
  while (i + 1 < crop.stages.length && hours >= crop.stages[i + 1].fromHours) i++;
  const total = crop.stages.at(-1)!.fromHours;
  const ready = i === crop.stages.length - 1;
  return { stageIndex: i, stageId: crop.stages[i].id, ready, progress: ready || total === 0 ? 1 : Math.min(1, hours / total) };
}

export function isEmpty(plot: Plot): boolean {
  return !plot.cropId;
}

export function plant(plot: Plot, crop: CropDef, now: Date): Plot {
  if (!isEmpty(plot)) throw new Error('La parcela ya está ocupada');
  return { ...plot, cropId: crop.id, plantedAt: now.toISOString() };
}

/** Recoge si está listo. Devuelve la parcela vacía y lo recogido, o null si aún no está. */
export function harvest(plot: Plot, crop: CropDef, now: Date): { plot: Plot; itemId: string; quantity: number } | null {
  if (plot.cropId !== crop.id || !plot.plantedAt) return null;
  if (!growthOf(crop, plot.plantedAt, now).ready) return null;
  return { plot: { ...plot, cropId: null, plantedAt: null }, itemId: crop.harvestItemId, quantity: crop.harvestQuantity };
}
