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
  /** Parte del tiempo total transcurrida, de 0 a 1 (1 = maduro). */
  progress: number;
  /** Maduro y listo para recoger: se queda así para siempre (no se marchita ni retrocede). */
  ready: boolean;
  /** Milisegundos que faltan para estar maduro (0 si ya lo está). */
  remainingMs: number;
  readyAt: Date;
  /** Próximo momento en que cambia algo (etapa o madurez); null si ya está maduro. */
  nextChangeAt: Date | null;
};

const HOUR = 60 * 60 * 1000;

/** Duración del crecimiento de lo plantado: la que se guardó al plantar o, si no hay, la del catálogo. */
export function growDurationMs(crop: CropDef, plot?: Pick<Plot, 'growHours'>): number {
  const h = plot?.growHours;
  return (typeof h === 'number' && h > 0 ? h : crop.growHours) * HOUR;
}

/**
 * Estado del crecimiento calculado solo con la hora de plantación, la duración y la hora
 * actual. No hay temporizadores: da igual si la app estuvo cerrada horas o días.
 */
export function growthOf(crop: CropDef, plantedAt: ISODateTime, now: Date, durationMs = growDurationMs(crop)): GrowthState {
  const start = Date.parse(plantedAt);
  const elapsed = Math.max(0, now.getTime() - start);
  const progress = Math.min(1, elapsed / durationMs);
  const ready = progress >= 1;
  let i = 0;
  while (i + 1 < crop.stages.length && progress >= crop.stages[i + 1].from) i++;
  const next = ready ? null : i + 1 < crop.stages.length ? crop.stages[i + 1].from : 1;
  return {
    stageIndex: i,
    stageId: crop.stages[i].id,
    progress,
    ready,
    remainingMs: Math.max(0, durationMs - elapsed),
    readyAt: new Date(start + durationMs),
    nextChangeAt: next === null ? null : new Date(start + Math.ceil(next * durationMs)),
  };
}

/** Crecimiento de lo plantado en una parcela, o null si está vacía o el cultivo no existe. */
export function plotGrowth(plot: Plot, crop: CropDef | undefined, now: Date): GrowthState | null {
  if (!plot.cropId || !plot.plantedAt || !crop || crop.id !== plot.cropId) return null;
  return growthOf(crop, plot.plantedAt, now, growDurationMs(crop, plot));
}

/** El próximo momento en que cambia alguna parcela (para volver a dibujar solo entonces). */
export function nextChangeOf(plots: Plot[], cropOf: (id: string) => CropDef | undefined, now: Date): Date | null {
  let best: Date | null = null;
  for (const p of plots) {
    const g = plotGrowth(p, p.cropId ? cropOf(p.cropId) : undefined, now);
    if (g?.nextChangeAt && (!best || g.nextChangeAt < best)) best = g.nextChangeAt;
  }
  return best;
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

/**
 * Planta un cultivo en una parcela vacía. Cada parcela solo admite un cultivo a la vez.
 * Guarda también la duración de ese momento: si más adelante cambia el tiempo del cultivo en
 * el catálogo, lo ya plantado sigue con el suyo y no se reinicia ni salta de etapa.
 */
export function plant(plot: Plot, crop: CropDef, now: Date): Plot {
  if (!isEmpty(plot)) throw new Error('La parcela ya está ocupada');
  return { ...plot, cropId: crop.id, plantedAt: now.toISOString(), growHours: crop.growHours };
}

/** Quita lo plantado: la parcela vuelve a estar vacía (sin dar nada a cambio). */
export function clearPlot(plot: Plot): Plot {
  return { id: plot.id, sceneId: plot.sceneId, cropId: null, plantedAt: null };
}

/** Recoge si está listo. Devuelve la parcela vacía y lo recogido, o null si aún no está. */
export function harvest(plot: Plot, crop: CropDef, now: Date): { plot: Plot; itemId: string; quantity: number } | null {
  if (plot.cropId !== crop.id || !plot.plantedAt || !crop.harvestItemId) return null;
  if (!plotGrowth(plot, crop, now)?.ready) return null;
  return { plot: clearPlot(plot), itemId: crop.harvestItemId, quantity: crop.harvestQuantity ?? 1 };
}
