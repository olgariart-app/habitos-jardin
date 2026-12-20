// Economía del juego: monedas, regalo inicial, comprar, plantar con semilla, recoger y vender.
// Lógica pura. Cada operación recibe el estado completo y devuelve el estado nuevo entero o un
// rechazo con su motivo: nunca deja nada a medias (no hay monedas sin semillas ni al revés).
// No sabe nada del jardín, de la tienda en 3D ni de la base de datos.
import type { CropDef } from './catalog/crops';
import { getShop, sellPriceOf, WELCOME_GIFT } from './catalog/economy';
import { getItem } from './catalog/items';
import { isEmpty, plant, plotGrowth, clearPlot } from './crops';
import { applyItemChanges, quantityOf, type InventoryError } from './inventory';
import { getDecor } from './catalog/decor';
import type { InventoryItem, ItemDelta, LedgerKind, OwnedItem, Plot } from './types';

export type EconomyState = {
  coins: number;
  items: InventoryItem[];
  capacity: number;
  giftGiven: boolean;
  /** Decoración y ropa compradas (no ocupan casillas del inventario). */
  owned: OwnedItem[];
};

export type EconomyError =
  | InventoryError
  | 'sin-monedas'
  | 'regalo-ya-entregado'
  | 'no-a-la-venta'
  | 'no-se-vende'
  | 'ocupada'
  | 'vacia'
  | 'no-madura'
  | 'cultivo-desconocido'
  | 'sin-semillas'
  | 'ya-lo-tienes'
  | 'ocupado'
  | 'no-lista'
  | 'no-disponible';

export type Change = {
  kind: LedgerKind;
  coins: number; // monedas que entran (+) o salen (−)
  items: ItemDelta[];
  plot?: Plot; // parcela cambiada (plantar o recoger)
  owned?: ItemDelta[]; // decoración y ropa que entra (+) o sale (−) de la colección
  progress?: { key: string; value: unknown }[]; // otros datos del juego que cambian a la vez (cocina, escaparate)
};

export type EconomyResult =
  | { ok: true; state: EconomyState; change: Change; changedItems: InventoryItem[]; changedOwned?: OwnedItem[] }
  | { ok: false; reason: EconomyError; message: string };

export const fail = (reason: EconomyError, message: string): EconomyResult => ({ ok: false, reason, message });

const MESSAGES: Record<InventoryError, string> = {
  'sin-espacio': 'No queda espacio en el inventario. Vende algo para hacer sitio.',
  'sin-unidades': 'No tienes suficientes unidades.',
  'cantidad-no-valida': 'La cantidad no es válida.',
};

/** Aplica monedas y objetos a la vez. Rechaza saldos negativos y falta de espacio o unidades. */
export function transact(state: EconomyState, change: Change): EconomyResult {
  if (!Number.isInteger(change.coins)) return fail('cantidad-no-valida', MESSAGES['cantidad-no-valida']);
  const coins = state.coins + change.coins;
  if (coins < 0) return fail('sin-monedas', 'No tienes monedas suficientes.');
  const inv = applyItemChanges(state.items, change.items, state.capacity);
  if (!inv.ok) return fail(inv.reason, MESSAGES[inv.reason]);
  // La colección no tiene casillas: solo se comprueba que no quede nada en negativo.
  let owned = state.owned ?? [];
  const changedOwned: OwnedItem[] = [];
  for (const d of change.owned ?? []) {
    if (!Number.isInteger(d.quantity) || d.quantity === 0) return fail('cantidad-no-valida', MESSAGES['cantidad-no-valida']);
    const now = (owned.find((o) => o.itemId === d.itemId)?.quantity ?? 0) + d.quantity;
    if (now < 0) return fail('sin-unidades', MESSAGES['sin-unidades']);
    owned = [...owned.filter((o) => o.itemId !== d.itemId), ...(now > 0 ? [{ itemId: d.itemId, quantity: now }] : [])];
    changedOwned.push({ itemId: d.itemId, quantity: now });
  }
  return { ok: true, state: { ...state, coins, items: inv.items, owned }, change, changedItems: inv.changed, changedOwned };
}

/** Comprar decoración o ropa en el bazar: entra en la colección (no se coloca sola). */
export function buyDecor(state: EconomyState, decorId: string, quantity: number): EconomyResult {
  const def = getDecor(decorId);
  if (!def) return fail('no-a-la-venta', 'Ese objeto no está a la venta aquí.');
  if (!positive(quantity)) return fail('cantidad-no-valida', MESSAGES['cantidad-no-valida']);
  const have = (state.owned ?? []).find((o) => o.itemId === decorId)?.quantity ?? 0;
  if (def.unique && have + quantity > 1) return fail('ya-lo-tienes', `Ya tienes ${def.name.toLowerCase()}.`);
  const cost = def.price * quantity;
  if (cost > state.coins) return fail('sin-monedas', `Te faltan ${cost - state.coins} monedas para esta compra.`);
  return transact(state, { kind: 'compra-deco', coins: -cost, items: [], owned: [{ itemId: decorId, quantity }] });
}

/** Regalo de bienvenida: monedas y semillas juntas, una sola vez. */
export function giveWelcomeGift(state: EconomyState, gift = WELCOME_GIFT): EconomyResult {
  if (state.giftGiven) return fail('regalo-ya-entregado', 'El regalo de bienvenida ya se entregó.');
  const r = transact(state, { kind: 'regalo', coins: gift.coins, items: gift.items });
  return r.ok ? { ...r, state: { ...r.state, giftGiven: true } } : r;
}

const positive = (n: number) => Number.isInteger(n) && n > 0;

/** Comprar `quantity` unidades de un objeto en una tienda. */
export function buy(state: EconomyState, shopId: string, itemId: string, quantity: number): EconomyResult {
  const offer = getShop(shopId)?.offers.find((o) => o.itemId === itemId);
  if (!offer) return fail('no-a-la-venta', 'Ese objeto no está a la venta aquí.');
  if (!positive(quantity)) return fail('cantidad-no-valida', MESSAGES['cantidad-no-valida']);
  const cost = offer.price * quantity;
  if (cost > state.coins) return fail('sin-monedas', `Te faltan ${cost - state.coins} monedas para esta compra.`);
  return transact(state, { kind: 'compra', coins: -cost, items: [{ itemId, quantity }] });
}

/** Vender `quantity` unidades (no más de las que hay). */
export function sell(state: EconomyState, itemId: string, quantity: number): EconomyResult {
  const price = sellPriceOf(itemId);
  if (price === undefined) return fail('no-se-vende', 'Ese objeto no se puede vender.');
  if (!positive(quantity)) return fail('cantidad-no-valida', MESSAGES['cantidad-no-valida']);
  if (quantity > quantityOf(state.items, itemId)) return fail('sin-unidades', 'No tienes tantas unidades para vender.');
  return transact(state, { kind: 'venta', coins: price * quantity, items: [{ itemId, quantity: -quantity }] });
}

/** Plantar gastando una semilla. La parcela y la semilla cambian juntas. */
export function plantWithSeed(state: EconomyState, plot: Plot, crop: CropDef | undefined, now: Date): EconomyResult {
  if (!crop) return fail('cultivo-desconocido', 'Ese cultivo no existe.');
  if (!isEmpty(plot)) return fail('ocupada', 'La parcela ya tiene un cultivo.');
  const seed = crop.seedItemId;
  if (seed && quantityOf(state.items, seed) < 1) return fail('sin-semillas', `No tienes ${getItem(seed)?.plural.toLowerCase() ?? 'semillas'}.`);
  return transact(state, { kind: 'plantar', coins: 0, items: seed ? [{ itemId: seed, quantity: -1 }] : [], plot: plant(plot, crop, now) });
}

/** Recoger un cultivo maduro: el producto entra en el inventario y la parcela queda vacía. */
export function harvestPlot(state: EconomyState, plot: Plot, crop: CropDef | undefined, now: Date): EconomyResult {
  if (isEmpty(plot)) return fail('vacia', 'La parcela está vacía.');
  if (!crop || crop.id !== plot.cropId) return fail('cultivo-desconocido', 'Ese cultivo no existe.');
  if (!plotGrowth(plot, crop, now)?.ready) return fail('no-madura', 'Todavía no está lista para recoger.');
  const items = crop.harvestItemId ? [{ itemId: crop.harvestItemId, quantity: crop.harvestQuantity ?? 1 }] : [];
  const r = transact(state, { kind: 'recoger', coins: 0, items, plot: clearPlot(plot) });
  if (!r.ok && r.reason === 'sin-espacio')
    return fail('sin-espacio', 'El inventario está lleno: vende algo para hacer sitio. El cultivo se queda en la parcela.');
  return r;
}
