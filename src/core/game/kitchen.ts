// Elaborar en la cocina: empezar una receta en una estación (gasta los ingredientes en ese
// momento) y recoger lo elaborado cuando está listo (entra en el inventario). Lógica pura;
// el tiempo se calcula con la hora de inicio y la duración, como los cultivos (sin relojes).
// Cada estación tiene su id (el hueco de la cocina donde está) y hace una cosa a la vez.
import { getMachine, getRecipe, recipeAvailable, type RecipeDef } from './catalog/kitchen';
import { getItem, itemCount } from './catalog/items';
import { fail, transact, type EconomyResult, type EconomyState } from './economy';
import { quantityOf } from './inventory';
import type { ISODateTime } from '../types';

export type KitchenJob = { stationId: string; recipeId: string; startedAt: ISODateTime; readyAt: ISODateTime };
/** Lo que se está elaborando en cada estación (clave «cocina» de la tabla progress). */
export type KitchenState = Record<string, KitchenJob>;
export const KITCHEN_KEY = 'cocina';

export function jobReady(job: KitchenJob, now: Date): boolean {
  return now.getTime() >= Date.parse(job.readyAt);
}

export function remainingMs(job: KitchenJob, now: Date): number {
  return Math.max(0, Date.parse(job.readyAt) - now.getTime());
}

/** Lo que falta para poder hacer una receta (lista vacía = se puede). */
export function missingFor(state: EconomyState, recipe: RecipeDef): { itemId: string; need: number; have: number }[] {
  return recipe.ingredients.map((i) => ({ itemId: i.itemId, need: i.quantity, have: quantityOf(state.items, i.itemId) })).filter((m) => m.have < m.need);
}

/** Empezar una receta en una estación libre: gasta los ingredientes y apunta cuándo estará. */
export function startRecipe(state: EconomyState, kitchen: KitchenState, stationId: string, machineId: string, recipeId: string, now: Date): EconomyResult {
  const recipe = getRecipe(recipeId);
  if (!recipe || recipe.machineId !== machineId) return fail('no-disponible', 'Esa receta no se hace en esta estación.');
  if (!recipeAvailable(recipe) || !getMachine(machineId)?.available) return fail('no-disponible', 'Esta receta todavía no está disponible.');
  if (kitchen[stationId]) return fail('ocupado', 'La estación ya está preparando algo.');
  const missing = missingFor(state, recipe);
  if (missing.length) return fail('sin-unidades', `Te falta: ${missing.map((m) => itemCount(m.itemId, m.need - m.have)).join(' y ')}.`);
  const job: KitchenJob = { stationId, recipeId, startedAt: now.toISOString(), readyAt: new Date(now.getTime() + recipe.minutes * 60_000).toISOString() };
  return transact(state, {
    kind: 'cocinar',
    coins: 0,
    items: recipe.ingredients.map((i) => ({ itemId: i.itemId, quantity: -i.quantity })),
    progress: [{ key: KITCHEN_KEY, value: { ...kitchen, [stationId]: job } }],
  });
}

/** Recoger lo elaborado: entra en el inventario y la estación queda libre. Si no cabe, se queda. */
export function collectRecipe(state: EconomyState, kitchen: KitchenState, stationId: string, now: Date): EconomyResult {
  const job = kitchen[stationId];
  if (!job) return fail('vacia', 'La estación no está preparando nada.');
  if (!jobReady(job, now)) return fail('no-lista', 'Todavía no está lista.');
  const recipe = getRecipe(job.recipeId);
  if (!recipe) return fail('no-disponible', 'Esa receta ya no existe.');
  const rest = { ...kitchen };
  delete rest[stationId];
  const r = transact(state, { kind: 'recoger-cocina', coins: 0, items: [recipe.output], progress: [{ key: KITCHEN_KEY, value: rest }] });
  if (!r.ok && r.reason === 'sin-espacio')
    return fail('sin-espacio', `No queda sitio en el inventario para ${getItem(recipe.output.itemId)?.name.toLowerCase() ?? 'esto'}. Se queda en la estación.`);
  return r;
}
