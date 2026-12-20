// Parcelas y cultivos: estado de cada parcela, plantar, crecimiento y cosecha. Lógica pura:
// no sabe nada del terreno, de la navegación, de la cámara ni de los modelos 3D. Una parcela
// es solo su id, lo que tiene plantado y cuándo; el crecimiento se calculará con la hora de
// siembra, así crecerá aunque la app esté cerrada.
import type { ISODateTime } from '../types';
import type { CropDef } from './catalog/crops';
import type { PlotSlot } from './catalog/scenes';
import type { Plot } from './types';

export type PlotStatus = 'vacia' | 'plantada';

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
  // Un cultivo con una sola fase todavía no tiene crecimiento definido: nunca está listo.
  if (crop.stages.length < 2) return { stageIndex: 0, stageId: crop.stages[0].id, ready: false, progress: 0 };
  const total = crop.stages.at(-1)!.fromHours;
  const ready = i === crop.stages.length - 1;
  return { stageIndex: i, stageId: crop.stages[i].id, ready, progress: ready || total === 0 ? 1 : Math.min(1, hours / total) };
}

export function isEmpty(plot: Plot): boolean {
  return !plot.cropId;
}

export function plotStatus(plot: Plot): PlotStatus {
  return isEmpty(plot) ? 'vacia' : 'plantada';
}

/** Parcela vacía (así está una parcela que nunca se ha usado y no tiene fila guardada). */
export function emptyPlot(id: string, sceneId: string): Plot {
  return { id, sceneId, cropId: null, plantedAt: null };
}

/**
 * Estado de las parcelas de un escenario: las guardadas tal cual y, para las que nunca se
 * han usado, una vacía. Las filas guardadas de parcelas que ya no existen se ignoran aquí
 * (no se borran: si la parcela vuelve, recupera su cultivo).
 */
export function plotsOf(slots: PlotSlot[], sceneId: string, saved: Plot[]): Record<string, Plot> {
  const byId = new Map(saved.map((p) => [p.id, p]));
  return Object.fromEntries(slots.map((s) => [s.id, byId.get(s.id) ?? emptyPlot(s.id, sceneId)]));
}

/** Planta un cultivo en una parcela vacía. Cada parcela solo admite un cultivo a la vez. */
export function plant(plot: Plot, crop: CropDef, now: Date): Plot {
  if (!isEmpty(plot)) throw new Error('La parcela ya está ocupada');
  return { ...plot, cropId: crop.id, plantedAt: now.toISOString() };
}

/** Recoge si está listo. Devuelve la parcela vacía y lo recogido, o null si aún no está. */
export function harvest(plot: Plot, crop: CropDef, now: Date): { plot: Plot; itemId: string; quantity: number } | null {
  if (plot.cropId !== crop.id || !plot.plantedAt || !crop.harvestItemId) return null;
  if (!growthOf(crop, plot.plantedAt, now).ready) return null;
  return { plot: { ...plot, cropId: null, plantedAt: null }, itemId: crop.harvestItemId, quantity: crop.harvestQuantity ?? 1 };
}
