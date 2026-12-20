// Catálogo de objetos (semillas, cultivos recogidos…). Solo datos. Es el único sitio donde
// se definen los objetos y su categoría; su icono se elige aparte por el id.
// Añadir un objeto nuevo = registrar su ficha; inventario, tienda y venta no cambian.

export type ItemCategoryId = 'semillas' | 'cosechas' | 'otros';

export type ItemCategory = { id: ItemCategoryId; name: string };

/** Categorías del inventario, en el orden en que se muestran. «Otros» está preparada para el futuro. */
export const ITEM_CATEGORIES: ItemCategory[] = [
  { id: 'semillas', name: 'Semillas' },
  { id: 'cosechas', name: 'Cultivos y productos' },
  { id: 'otros', name: 'Otros objetos' },
];

export type ItemDef = {
  id: string;
  name: string; // en singular
  plural: string;
  category: ItemCategoryId;
  /** Elaboración propia (se prepara en la cocina): no se compra, y se puede exponer en el escaparate. */
  crafted?: boolean;
};

const registry = new Map<string, ItemDef>();

export function registerItem(def: ItemDef): void {
  registry.set(def.id, def);
}

export function getItem(id: string): ItemDef | undefined {
  return registry.get(id);
}

export function listItems(): ItemDef[] {
  return [...registry.values()];
}

/** «1 zanahoria», «3 zanahorias». */
export function itemCount(id: string, quantity: number): string {
  const it = getItem(id);
  if (!it) return `${quantity} × ${id}`;
  return `${quantity} ${quantity === 1 ? it.name.toLowerCase() : it.plural.toLowerCase()}`;
}

// --- Objetos del juego -------------------------------------------------------------------

export const ITEMS: ItemDef[] = [
  { id: 'semilla-zanahoria', name: 'Semilla de zanahoria', plural: 'Semillas de zanahoria', category: 'semillas' },
  { id: 'semilla-fresa', name: 'Semilla de fresa', plural: 'Semillas de fresa', category: 'semillas' },
  { id: 'zanahoria', name: 'Zanahoria', plural: 'Zanahorias', category: 'cosechas' },
  { id: 'fresa', name: 'Fresa', plural: 'Fresas', category: 'cosechas' },
  // Elaboraciones de la cocina (ver catalog/kitchen.ts).
  { id: 'ensalada-zanahoria', name: 'Ensalada de zanahoria', plural: 'Ensaladas de zanahoria', category: 'cosechas', crafted: true },
  { id: 'macedonia-fresa', name: 'Macedonia de fresa', plural: 'Macedonias de fresa', category: 'cosechas', crafted: true },
  { id: 'bol-huerta', name: 'Bol de la huerta', plural: 'Boles de la huerta', category: 'cosechas', crafted: true },
  // Elaboraciones de máquinas que aún no existen (sus recetas están bloqueadas).
  { id: 'zumo-zanahoria', name: 'Zumo de zanahoria', plural: 'Zumos de zanahoria', category: 'cosechas', crafted: true },
  { id: 'mermelada-fresa', name: 'Mermelada de fresa', plural: 'Mermeladas de fresa', category: 'cosechas', crafted: true },
];
ITEMS.forEach(registerItem);
