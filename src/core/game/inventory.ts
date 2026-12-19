// Inventario: añadir y gastar objetos. Lógica pura sobre una lista de filas.
import type { InventoryItem } from './types';

export function quantityOf(inv: InventoryItem[], itemId: string): number {
  return inv.find((i) => i.itemId === itemId)?.quantity ?? 0;
}

/** Devuelve la fila nueva de ese objeto (cantidad 0 = se puede borrar). */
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
