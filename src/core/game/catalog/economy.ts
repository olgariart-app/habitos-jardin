// Economía del juego: moneda, precios, tiendas, regalo inicial y capacidad del inventario.
// Es el ÚNICO sitio con precios y cantidades: la interfaz solo los lee.
// Añadir una tienda nueva = registrar su ficha; un edificio o un personaje podrá abrirla por su id.

export const CURRENCY = { id: 'monedas', name: 'Monedas', singular: 'moneda' };

/** Casillas del inventario al empezar. Se guarda aparte para poder ampliarla más adelante. */
export const INVENTORY_START_CAPACITY = 20;

/** Regalo de bienvenida: se entrega una sola vez por partida. */
export const WELCOME_GIFT = {
  coins: 50,
  items: [
    { itemId: 'semilla-zanahoria', quantity: 3 },
    { itemId: 'semilla-fresa', quantity: 2 },
  ],
};

export type ShopOffer = { itemId: string; price: number }; // precio por unidad
export type ShopDef = { id: string; name: string; offers: ShopOffer[] };

const shops = new Map<string, ShopDef>();

export function registerShop(def: ShopDef): void {
  shops.set(def.id, def);
}

export function getShop(id: string): ShopDef | undefined {
  return shops.get(id);
}

/** Precio de venta por unidad de lo que se puede vender. */
const sellPrices = new Map<string, number>();

export function setSellPrice(itemId: string, price: number): void {
  sellPrices.set(itemId, price);
}

export function sellPriceOf(itemId: string): number | undefined {
  return sellPrices.get(itemId);
}

export function sellableItems(): string[] {
  return [...sellPrices.keys()];
}

// --- Configuración del juego -------------------------------------------------------------

export const SEED_SHOP: ShopDef = {
  id: 'semillas',
  name: 'Semillas',
  offers: [
    { itemId: 'semilla-zanahoria', price: 10 },
    { itemId: 'semilla-fresa', price: 15 },
  ],
};
registerShop(SEED_SHOP);

setSellPrice('zanahoria', 6);
setSellPrice('fresa', 9);
