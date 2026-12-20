// Cocina: máquinas (estaciones de elaboración) y recetas. Solo datos. Cada receta dice qué
// máquina necesita, qué ingredientes gasta, cuánto tarda y qué produce. Una máquina puede
// estar bloqueada (aún no existe en el juego): sus recetas se ven, pero no se pueden hacer.
// Añadir una máquina o una receta = registrar su ficha. Dónde va cada máquina en la casa lo
// dice la ficha de la zona (huecos de cocina con id), no el modelo 3D.
import type { ItemDelta } from '../types';

export type MachineDef = {
  id: string;
  name: string;
  available: boolean;
  /** Qué hará falta para tenerla (texto para enseñar). Los requisitos de verdad llegarán con los niveles. */
  requirement?: string;
};

export type RecipeDef = {
  id: string;
  name: string;
  machineId: string;
  ingredients: ItemDelta[]; // cantidades que se gastan (positivas)
  minutes: number; // tiempo de elaboración
  output: ItemDelta;
};

const machines = new Map<string, MachineDef>();
const recipes = new Map<string, RecipeDef>();

export function registerMachine(def: MachineDef): void {
  machines.set(def.id, def);
}
export function getMachine(id: string): MachineDef | undefined {
  return machines.get(id);
}
export function listMachines(): MachineDef[] {
  return [...machines.values()];
}
export function registerRecipe(def: RecipeDef): void {
  if (!(def.minutes > 0)) throw new Error(`La receta «${def.id}» necesita un tiempo mayor que 0`);
  recipes.set(def.id, def);
}
export function getRecipe(id: string): RecipeDef | undefined {
  return recipes.get(id);
}
export function listRecipes(): RecipeDef[] {
  return [...recipes.values()];
}
export function recipesFor(machineId: string): RecipeDef[] {
  return listRecipes().filter((r) => r.machineId === machineId);
}
/** Una receta se puede hacer si su máquina existe y está disponible. */
export function recipeAvailable(r: RecipeDef): boolean {
  return !!getMachine(r.machineId)?.available;
}

// --- Máquinas ------------------------------------------------------------------------------

registerMachine({ id: 'encimera', name: 'Encimera de cocina', available: true });
registerMachine({ id: 'horno', name: 'Horno', available: false, requirement: 'Llegará en una próxima actualización' });
registerMachine({ id: 'fogones', name: 'Fogones', available: false, requirement: 'Llegará en una próxima actualización' });
registerMachine({ id: 'bebidas', name: 'Máquina de bebidas', available: false, requirement: 'Llegará en una próxima actualización' });
registerMachine({ id: 'conservas', name: 'Estación de conservas', available: false, requirement: 'Llegará en una próxima actualización' });

// --- Recetas (solo con lo que ya se cultiva) -------------------------------------------------

registerRecipe({
  id: 'ensalada-zanahoria',
  name: 'Ensalada de zanahoria',
  machineId: 'encimera',
  ingredients: [{ itemId: 'zanahoria', quantity: 3 }],
  minutes: 10,
  output: { itemId: 'ensalada-zanahoria', quantity: 1 },
});
registerRecipe({
  id: 'macedonia-fresa',
  name: 'Macedonia de fresa',
  machineId: 'encimera',
  ingredients: [{ itemId: 'fresa', quantity: 3 }],
  minutes: 10,
  output: { itemId: 'macedonia-fresa', quantity: 1 },
});
registerRecipe({
  id: 'bol-huerta',
  name: 'Bol de la huerta',
  machineId: 'encimera',
  ingredients: [
    { itemId: 'zanahoria', quantity: 2 },
    { itemId: 'fresa', quantity: 2 },
  ],
  minutes: 20,
  output: { itemId: 'bol-huerta', quantity: 1 },
});
// Bloqueadas: necesitan máquinas que todavía no existen.
registerRecipe({
  id: 'zumo-zanahoria',
  name: 'Zumo de zanahoria',
  machineId: 'bebidas',
  ingredients: [{ itemId: 'zanahoria', quantity: 4 }],
  minutes: 15,
  output: { itemId: 'zumo-zanahoria', quantity: 1 },
});
registerRecipe({
  id: 'mermelada-fresa',
  name: 'Mermelada de fresa',
  machineId: 'conservas',
  ingredients: [{ itemId: 'fresa', quantity: 5 }],
  minutes: 30,
  output: { itemId: 'mermelada-fresa', quantity: 1 },
});
