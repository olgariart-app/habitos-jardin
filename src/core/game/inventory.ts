// Inventario con capacidad por casillas. Lógica pura sobre una lista de filas.
// Cada tipo de objeto ocupa UNA casilla, tenga las unidades que tenga (8 zanahorias = 1 casilla).
// Un objeto nuevo solo entra si queda una casilla libre; uno que ya está se suma en la suya.
import type { InventoryItem, ItemDelta } from './types';

export function quantityOf(inv: InventoryItem[], itemId: string): number {
  return inv.find((i) => i.itemId === itemId)?.quantity ?? 0;
}

/** Casillas ocupadas: un tipo de objeto con al menos una unidad = una casilla. */
export function slotsUsed(inv: InventoryItem[]): number {
  return inv.filter((i) => i.quantity > 0).length;
}

export function freeSlots(inv: InventoryItem[], capacity: number): number {
  return Math.max(0, capacity - slotsUsed(inv));
}

export type InventoryError = 'sin-espacio' | 'sin-unidades' | 'cantidad-no-valida';

export type InventoryResult = { ok: true; items: InventoryItem[]; changed: InventoryItem[] } | { ok: false; reason: InventoryError; itemId?: string };

/**
 * Aplica varios cambios a la vez (todo o nada). Comprueba antes que hay unidades para lo que
 * sale y casillas libres para los objetos nuevos que entran. Devuelve el inventario completo
 * y las filas cambiadas (cantidad 0 = la casilla queda libre).
 */
export function applyItemChanges(inv: InventoryItem[], deltas: ItemDelta[], capacity: number): InventoryResult {
  const next = new Map(inv.filter((i) => i.quantity > 0).map((i) => [i.itemId, i.quantity]));
  const touched = new Set<string>();
  for (const d of deltas) {
    if (!Number.isInteger(d.quantity) || !d.itemId) return { ok: false, reason: 'cantidad-no-valida', itemId: d.itemId };
    const q = (next.get(d.itemId) ?? 0) + d.quantity;
    if (q < 0) return { ok: false, reason: 'sin-unidades', itemId: d.itemId };
    next.set(d.itemId, q);
    touched.add(d.itemId);
  }
  const used = [...next.values()].filter((q) => q > 0).length;
  if (used > capacity && used > slotsUsed(inv)) {
    const nuevo = deltas.find((d) => d.quantity > 0 && quantityOf(inv, d.itemId) === 0);
    return { ok: false, reason: 'sin-espacio', itemId: nuevo?.itemId };
  }
  const changed = [...touched].map((itemId) => ({ itemId, quantity: next.get(itemId) ?? 0 }));
  const items = [...next.entries()].filter(([, q]) => q > 0).map(([itemId, quantity]) => ({ itemId, quantity }));
  return { ok: true, items, changed };
}

/** ¿Caben estos objetos? (sin cambiar nada) */
export function canAdd(inv: InventoryItem[], deltas: ItemDelta[], capacity: number): boolean {
  return applyItemChanges(inv, deltas, capacity).ok;
}

/** Devuelve la fila nueva de ese objeto (cantidad 0 = se puede borrar). Sin comprobar capacidad. */
export function addItem(inv: InventoryItem[], itemId: string, quantity: number, maxStack = Infinity): InventoryItem {
  if (quantity < 0 || !Number.isFinite(quantity)) throw new Error('Cantidad no válida');
  return { itemId, quantity: Math.min(maxStack, quantityOf(inv, itemId) + quantity) };
}

/** Gasta objetos; null si no hay suficientes. */
export function removeItem(inv: InventoryItem[], itemId: string, quantity: number): InventoryItem | null {
  const have = quantityOf(inv, itemId);
  if (quantity < 0 || have < quantity) return null;
  return { itemId, quantity: have - quantity };
}
