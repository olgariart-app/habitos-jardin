// Economía del juego: moneda, precios, tiendas, regalo inicial y capacidad del inventario.
// Es el ÚNICO sitio con precios y cantidades: la interfaz solo los lee.
// Añadir una tienda nueva = registrar su ficha; un edificio o un personaje podrá abrirla por su id.

export const CURRENCY = { id: 'monedas', name: 'Monedas', singular: 'moneda' };

/** Casillas del inventario al empezar. Se guarda aparte para poder ampliarla más adelante. */
export const INVENTORY_START_CAPACITY = 20;

/**
 * Regalo de bienvenida: se entrega una sola vez por partida. Con las semillas se pueden plantar
 * las tres parcelas desde el primer momento (y dos más), y las monedas dan para 4 o 5 semillas.
 */
export const WELCOME_GIFT = {
  coins: 20,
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

// --- Catálogo de la tienda: familias de productos y productos que llegarán -----------------

/** Familias de productos previstas en el juego (la tienda las muestra todas). */
export type ProductFamily = { id: string; name: string };
export const PRODUCT_FAMILIES: ProductFamily[] = [
  { id: 'semillas', name: 'Semillas' },
  { id: 'cultivos', name: 'Cultivos y frutas' },
  { id: 'ingredientes', name: 'Ingredientes' },
  { id: 'cocina', name: 'Productos de cocina' },
  { id: 'bebidas', name: 'Bebidas' },
  { id: 'reposteria', name: 'Repostería' },
  { id: 'conservas', name: 'Conservas' },
  { id: 'otros', name: 'Otros productos' },
];

/**
 * Producto en el catálogo de una tienda. `disponible`: se puede comprar (tiene precio en la
 * tienda); `proximamente`: solo se enseña, bloqueado, y no se puede comprar de ninguna forma
 * (la compra solo acepta lo que la tienda ofrece con precio).
 */
export type CatalogEntry =
  | { id: string; family: string; name: string; status: 'disponible'; itemId: string; price: number }
  | { id: string; family: string; name: string; status: 'proximamente' };

const upcoming = new Map<string, CatalogEntry[]>();

/** Añade al catálogo de una tienda algo que llegará más adelante (se ve bloqueado). */
export function registerUpcoming(shopId: string, entry: { id: string; family: string; name: string }): void {
  const list = upcoming.get(shopId) ?? [];
  upcoming.set(shopId, [...list.filter((e) => e.id !== entry.id), { ...entry, status: 'proximamente' }]);
}

/**
 * Catálogo completo de una tienda: primero lo que se puede comprar y después lo que llegará,
 * familia a familia. La tienda solo lee esta lista: un producto nuevo aparece sin tocarla.
 */
export function catalogOf(shopId: string, familyOf: (itemId: string) => string): CatalogEntry[] {
  const shop = getShop(shopId);
  const available: CatalogEntry[] = (shop?.offers ?? []).map((o) => ({
    id: o.itemId,
    family: familyOf(o.itemId),
    name: o.itemId,
    status: 'disponible',
    itemId: o.itemId,
    price: o.price,
  }));
  const order = (f: string) => {
    const i = PRODUCT_FAMILIES.findIndex((p) => p.id === f);
    return i < 0 ? PRODUCT_FAMILIES.length : i;
  };
  const all = [...available, ...(upcoming.get(shopId) ?? [])];
  return all
    .map((e, i) => ({ e, i }))
    .sort((a, b) => order(a.e.family) - order(b.e.family) || (a.e.status === b.e.status ? a.i - b.i : a.e.status === 'disponible' ? -1 : 1))
    .map(({ e }) => e);
}

// --- Configuración del juego -------------------------------------------------------------

/**
 * Precios (por unidad). Cada semilla da 3 unidades al recogerla (ver catalog/crops.ts):
 * - Zanahoria: semilla 4, venta 7 → 3 × 7 − 4 = 17 de beneficio en 3 h (≈ 5,7 por hora).
 * - Fresa: semilla 5, venta 9 → 3 × 9 − 5 = 22 de beneficio en 4 h (≈ 5,5 por hora).
 * La zanahoria rinde algo más por hora si se replanta enseguida; la fresa da más por cada
 * plantación (mejor si se va a tardar en volver). Ambas multiplican lo invertido.
 */
export const SEED_SHOP: ShopDef = {
  id: 'semillas',
  name: 'La tienda del jardín',
  offers: [
    { itemId: 'semilla-zanahoria', price: 4 },
    { itemId: 'semilla-fresa', price: 5 },
  ],
};
registerShop(SEED_SHOP);

setSellPrice('zanahoria', 7);
setSellPrice('fresa', 9);

// Lo que llegará: una entrada genérica por familia (aún no hay productos concretos definidos).
registerUpcoming('semillas', { id: 'proximamente-semillas', family: 'semillas', name: 'Nuevas semillas' });
registerUpcoming('semillas', { id: 'proximamente-cultivos', family: 'cultivos', name: 'Más cultivos y frutas' });
registerUpcoming('semillas', { id: 'proximamente-ingredientes', family: 'ingredientes', name: 'Ingredientes' });
registerUpcoming('semillas', { id: 'proximamente-cocina', family: 'cocina', name: 'Productos de cocina' });
registerUpcoming('semillas', { id: 'proximamente-bebidas', family: 'bebidas', name: 'Bebidas' });
registerUpcoming('semillas', { id: 'proximamente-reposteria', family: 'reposteria', name: 'Repostería' });
registerUpcoming('semillas', { id: 'proximamente-conservas', family: 'conservas', name: 'Conservas' });
registerUpcoming('semillas', { id: 'proximamente-otros', family: 'otros', name: 'Otros productos' });
