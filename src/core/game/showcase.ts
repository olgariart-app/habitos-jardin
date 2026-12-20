// Escaparate del restaurante: huecos con id en los que se exponen elaboraciones propias.
// Exponer saca una unidad del inventario y la pone en el hueco; retirarla la devuelve (si
// cabe). Lógica pura; los huecos están en la ficha de la zona, no en el modelo 3D.
// No es una tienda: aquí no se compra ni se vende nada.
import { getItem } from './catalog/items';
import { fail, transact, type EconomyResult, type EconomyState } from './economy';
import { quantityOf } from './inventory';

export type ShowcaseState = Record<string, { itemId: string }>;
export const SHOWCASE_KEY = 'escaparate';

export function placeOnShowcase(state: EconomyState, showcase: ShowcaseState, slotId: string, itemId: string, slots: string[]): EconomyResult {
  if (!slots.includes(slotId)) return fail('no-disponible', 'Ese hueco no existe.');
  if (showcase[slotId]) return fail('ocupado', 'Ese hueco ya tiene algo.');
  if (!getItem(itemId)?.crafted) return fail('no-disponible', 'En el escaparate solo se exponen tus elaboraciones.');
  if (quantityOf(state.items, itemId) < 1) return fail('sin-unidades', 'No tienes esa elaboración en el inventario.');
  return transact(state, {
    kind: 'exponer',
    coins: 0,
    items: [{ itemId, quantity: -1 }],
    progress: [{ key: SHOWCASE_KEY, value: { ...showcase, [slotId]: { itemId } } }],
  });
}

export function removeFromShowcase(state: EconomyState, showcase: ShowcaseState, slotId: string): EconomyResult {
  const shown = showcase[slotId];
  if (!shown) return fail('vacia', 'Ese hueco está vacío.');
  const rest = { ...showcase };
  delete rest[slotId];
  const r = transact(state, { kind: 'retirar', coins: 0, items: [{ itemId: shown.itemId, quantity: 1 }], progress: [{ key: SHOWCASE_KEY, value: rest }] });
  if (!r.ok && r.reason === 'sin-espacio') return fail('sin-espacio', 'No queda sitio en el inventario: el producto se queda en el escaparate.');
  return r;
}
