// Lógica pura de inventario y economía: casillas, monedas, regalo, tienda, plantar, recoger y vender.
import { describe, expect, it } from 'vitest';
import { CARROT, STRAWBERRY } from '../src/core/game/catalog/crops';
import { INVENTORY_START_CAPACITY, PRODUCT_FAMILIES, SEED_SHOP, WELCOME_GIFT, catalogOf, getShop, sellPriceOf } from '../src/core/game/catalog/economy';
import { getCrop, listCrops } from '../src/core/game/catalog/crops';
import { ITEM_CATEGORIES, getItem } from '../src/core/game/catalog/items';
import { emptyPlot, plant } from '../src/core/game/crops';
import { buy, giveWelcomeGift, harvestPlot, plantWithSeed, sell, type EconomyState } from '../src/core/game/economy';
import { applyItemChanges, freeSlots, slotsUsed } from '../src/core/game/inventory';

const H = 3600_000;
const t0 = new Date('2026-12-20T10:00:00Z');
const state = (over: Partial<EconomyState> = {}): EconomyState => ({ coins: 0, items: [], capacity: 20, giftGiven: false, ...over });
const fullInventory = (n = 20) => Array.from({ length: n }, (_, i) => ({ itemId: `objeto-${i}`, quantity: 1 }));

describe('catálogo central', () => {
  it('precios, regalo y capacidad aprobados', () => {
    expect(SEED_SHOP.offers).toEqual([
      { itemId: 'semilla-zanahoria', price: 4 },
      { itemId: 'semilla-fresa', price: 5 },
    ]);
    expect(sellPriceOf('zanahoria')).toBe(7);
    expect(sellPriceOf('fresa')).toBe(9);
    expect(sellPriceOf('semilla-zanahoria')).toBeUndefined();
    expect(WELCOME_GIFT).toEqual({
      coins: 20,
      items: [
        { itemId: 'semilla-zanahoria', quantity: 3 },
        { itemId: 'semilla-fresa', quantity: 2 },
      ],
    });
    expect(INVENTORY_START_CAPACITY).toBe(20);
    expect(CARROT).toMatchObject({ seedItemId: 'semilla-zanahoria', harvestItemId: 'zanahoria', harvestQuantity: 3, growHours: 3 });
    expect(STRAWBERRY).toMatchObject({ seedItemId: 'semilla-fresa', harvestItemId: 'fresa', harvestQuantity: 3, growHours: 4 });
  });
  it('categorías del inventario', () => {
    expect(ITEM_CATEGORIES.map((c) => c.name)).toEqual(['Semillas', 'Cultivos y productos', 'Otros objetos']);
    expect(getItem('semilla-fresa')?.category).toBe('semillas');
    expect(getItem('fresa')?.category).toBe('cosechas');
  });
});

describe('economía equilibrada', () => {
  const offerOf = (itemId: string) => getShop('semillas')?.offers.find((o) => o.itemId === itemId)?.price ?? Infinity;
  const profit = (cropId: string) => {
    const c = getCrop(cropId)!;
    return (c.harvestQuantity ?? 1) * (sellPriceOf(c.harvestItemId!) ?? 0) - offerOf(c.seedItemId!);
  };
  it('cultivar y vender siempre da beneficio (cada cultivo con semilla en la tienda)', () => {
    for (const c of listCrops().filter((c) => c.seedItemId && c.harvestItemId)) {
      expect(profit(c.id)).toBeGreaterThan(0);
      // Lo recogido de una semilla vale al menos el triple de lo que cuesta.
      expect((c.harvestQuantity ?? 1) * (sellPriceOf(c.harvestItemId!) ?? 0)).toBeGreaterThanOrEqual(3 * offerOf(c.seedItemId!));
    }
    expect(profit('zanahoria')).toBe(17);
    expect(profit('fresa')).toBe(22);
  });
  it('la fresa (más lenta) da más por plantación y parecido por hora', () => {
    const perHour = (id: string) => profit(id) / getCrop(id)!.growHours;
    expect(profit('fresa')).toBeGreaterThan(profit('zanahoria'));
    expect(Math.abs(perHour('fresa') - perHour('zanahoria')) / perHour('zanahoria')).toBeLessThan(0.15);
  });
  it('con el regalo se puede empezar y reinvertir', () => {
    // Las semillas del regalo llenan las 3 parcelas y las monedas dan para más.
    const seeds = WELCOME_GIFT.items.reduce((n, i) => n + i.quantity, 0);
    expect(seeds).toBeGreaterThanOrEqual(3);
    expect(Math.floor(WELCOME_GIFT.coins / offerOf('semilla-fresa'))).toBeGreaterThanOrEqual(3);
    // Una cosecha de zanahorias paga más de 5 semillas nuevas.
    expect(3 * sellPriceOf('zanahoria')!).toBeGreaterThan(5 * offerOf('semilla-zanahoria'));
  });
});

describe('catálogo de la tienda', () => {
  const familyOf = (id: string) => (getItem(id)?.category === 'semillas' ? 'semillas' : 'cultivos');
  it('muestra todas las familias previstas; solo las dos semillas se pueden comprar', () => {
    const list = catalogOf('semillas', familyOf);
    expect(PRODUCT_FAMILIES.map((f) => f.name)).toEqual([
      'Semillas',
      'Cultivos y frutas',
      'Ingredientes',
      'Productos de cocina',
      'Bebidas',
      'Repostería',
      'Conservas',
      'Otros productos',
    ]);
    for (const f of PRODUCT_FAMILIES) expect(list.some((e) => e.family === f.id)).toBe(true);
    expect(list.filter((e) => e.status === 'disponible').map((e) => e.id)).toEqual(['semilla-zanahoria', 'semilla-fresa']);
    expect(list.filter((e) => e.status === 'proximamente').length).toBe(8);
    // Lo disponible va primero dentro de su familia.
    expect(list.slice(0, 3).map((e) => e.status)).toEqual(['disponible', 'disponible', 'proximamente']);
  });
  it('lo bloqueado no se puede comprar de ninguna forma', () => {
    for (const e of catalogOf('semillas', familyOf).filter((e) => e.status === 'proximamente')) {
      expect(buy(state({ coins: 1000 }), 'semillas', e.id, 1)).toMatchObject({ ok: false, reason: 'no-a-la-venta' });
    }
  });
});

describe('inventario con casillas', () => {
  it('añade objetos nuevos y acumula iguales en la misma casilla', () => {
    const a = applyItemChanges([], [{ itemId: 'zanahoria', quantity: 3 }], 20);
    expect(a).toMatchObject({ ok: true, items: [{ itemId: 'zanahoria', quantity: 3 }] });
    const b = applyItemChanges(a.ok ? a.items : [], [{ itemId: 'zanahoria', quantity: 5 }], 20);
    expect(b.ok && b.items).toEqual([{ itemId: 'zanahoria', quantity: 8 }]);
    expect(slotsUsed(b.ok ? b.items : [])).toBe(1);
  });
  it('consume y elimina unidades (la casilla queda libre al llegar a 0)', () => {
    const inv = [{ itemId: 'fresa', quantity: 2 }];
    const a = applyItemChanges(inv, [{ itemId: 'fresa', quantity: -1 }], 20);
    expect(a.ok && a.items).toEqual([{ itemId: 'fresa', quantity: 1 }]);
    const b = applyItemChanges(inv, [{ itemId: 'fresa', quantity: -2 }], 20);
    expect(b.ok && b.items).toEqual([]);
    expect(b.ok && b.changed).toEqual([{ itemId: 'fresa', quantity: 0 }]);
    expect(applyItemChanges(inv, [{ itemId: 'fresa', quantity: -3 }], 20)).toMatchObject({ ok: false, reason: 'sin-unidades' });
  });
  it('lleno: rechaza objetos nuevos pero acumula los que ya están', () => {
    const inv = fullInventory();
    expect(freeSlots(inv, 20)).toBe(0);
    expect(applyItemChanges(inv, [{ itemId: 'zanahoria', quantity: 1 }], 20)).toMatchObject({ ok: false, reason: 'sin-espacio' });
    const r = applyItemChanges(inv, [{ itemId: 'objeto-3', quantity: 10 }], 20);
    expect(r.ok && r.items.find((i) => i.itemId === 'objeto-3')?.quantity).toBe(11);
  });
  it('rechaza operaciones que superan la capacidad sin perder nada', () => {
    const inv = fullInventory(19);
    const r = applyItemChanges(
      inv,
      [
        { itemId: 'a', quantity: 1 },
        { itemId: 'b', quantity: 1 },
      ],
      20,
    );
    expect(r).toMatchObject({ ok: false, reason: 'sin-espacio' });
    expect(inv).toEqual(fullInventory(19)); // no se ha tocado
    // Liberar una casilla y ocupar otra en la misma operación sí cabe.
    expect(
      applyItemChanges(
        fullInventory(),
        [
          { itemId: 'objeto-0', quantity: -1 },
          { itemId: 'nuevo', quantity: 2 },
        ],
        20,
      ).ok,
    ).toBe(true);
  });
  it('cantidades no válidas', () => {
    expect(applyItemChanges([], [{ itemId: 'x', quantity: 1.5 }], 20)).toMatchObject({ ok: false, reason: 'cantidad-no-valida' });
  });
});

describe('regalo inicial', () => {
  it('monedas y semillas juntas, una sola vez', () => {
    const r = giveWelcomeGift(state());
    expect(r.ok && r.state).toEqual({
      coins: 20,
      giftGiven: true,
      capacity: 20,
      items: [
        { itemId: 'semilla-zanahoria', quantity: 3 },
        { itemId: 'semilla-fresa', quantity: 2 },
      ],
    });
    expect(giveWelcomeGift(r.ok ? r.state : state())).toMatchObject({ ok: false, reason: 'regalo-ya-entregado' });
  });
  it('sin espacio para las semillas no entrega nada (ni las monedas)', () => {
    expect(giveWelcomeGift(state({ items: fullInventory() }))).toMatchObject({ ok: false, reason: 'sin-espacio' });
  });
});

describe('tienda', () => {
  it('comprar zanahorias, fresas y varias unidades', () => {
    let s = state({ coins: 100 });
    const a = buy(s, 'semillas', 'semilla-zanahoria', 1);
    expect(a.ok && a.state.coins).toBe(96);
    s = a.ok ? a.state : s;
    const b = buy(s, 'semillas', 'semilla-fresa', 4);
    expect(b.ok && b.state.coins).toBe(76);
    expect(b.ok && b.state.items).toEqual([
      { itemId: 'semilla-zanahoria', quantity: 1 },
      { itemId: 'semilla-fresa', quantity: 4 },
    ]);
    const c = buy(b.ok ? b.state : s, 'semillas', 'semilla-zanahoria', 3);
    expect(c.ok && c.state).toMatchObject({
      coins: 64,
      items: [
        { itemId: 'semilla-zanahoria', quantity: 4 },
        { itemId: 'semilla-fresa', quantity: 4 },
      ],
    });
    expect(c.ok && c.change).toMatchObject({ kind: 'compra', coins: -12 });
    // Justo lo que cuesta: se queda a 0, nunca en negativo.
    const d = buy(state({ coins: 10 }), 'semillas', 'semilla-fresa', 2);
    expect(d.ok && d.state.coins).toBe(0);
    expect(buy(d.ok ? d.state : state(), 'semillas', 'semilla-zanahoria', 1)).toMatchObject({ ok: false, reason: 'sin-monedas' });
  });
  it('rechaza sin monedas suficientes, sin espacio o productos que no vende', () => {
    expect(buy(state({ coins: 9 }), 'semillas', 'semilla-fresa', 2)).toMatchObject({ ok: false, reason: 'sin-monedas' });
    expect(buy(state({ coins: 100, items: fullInventory() }), 'semillas', 'semilla-fresa', 1)).toMatchObject({ ok: false, reason: 'sin-espacio' });
    expect(buy(state({ coins: 100 }), 'semillas', 'zanahoria', 1)).toMatchObject({ ok: false, reason: 'no-a-la-venta' });
    expect(buy(state({ coins: 100 }), 'semillas', 'semilla-fresa', 0)).toMatchObject({ ok: false, reason: 'cantidad-no-valida' });
    expect(buy(state({ coins: 100 }), 'semillas', 'semilla-fresa', -2)).toMatchObject({ ok: false, reason: 'cantidad-no-valida' });
  });
});

describe('plantar con semillas', () => {
  const seeds = state({
    items: [
      { itemId: 'semilla-zanahoria', quantity: 2 },
      { itemId: 'semilla-fresa', quantity: 1 },
    ],
  });
  it('planta y descuenta la semilla correcta', () => {
    const r = plantWithSeed(seeds, emptyPlot('parcela-1', 'jardin'), CARROT, t0);
    expect(r.ok && r.state.items).toEqual([
      { itemId: 'semilla-zanahoria', quantity: 1 },
      { itemId: 'semilla-fresa', quantity: 1 },
    ]);
    expect(r.ok && r.change.plot).toMatchObject({ cropId: 'zanahoria', plantedAt: t0.toISOString(), growHours: 3 });
    const f = plantWithSeed(seeds, emptyPlot('parcela-2', 'jardin'), STRAWBERRY, t0);
    expect(f.ok && f.state.items).toEqual([{ itemId: 'semilla-zanahoria', quantity: 2 }]);
  });
  it('sin semillas no planta; en una parcela ocupada tampoco (y no gasta)', () => {
    expect(plantWithSeed(state(), emptyPlot('parcela-1', 'jardin'), CARROT, t0)).toMatchObject({ ok: false, reason: 'sin-semillas' });
    const busy = plant(emptyPlot('parcela-1', 'jardin'), STRAWBERRY, t0);
    expect(plantWithSeed(seeds, busy, CARROT, t0)).toMatchObject({ ok: false, reason: 'ocupada' });
  });
});

describe('recoger', () => {
  const planted = plant(emptyPlot('parcela-1', 'jardin'), CARROT, t0);
  it('recoge un cultivo maduro: 3 zanahorias al inventario y la parcela libre', () => {
    const r = harvestPlot(state(), planted, CARROT, new Date(t0.getTime() + 3 * H));
    expect(r.ok && r.state.items).toEqual([{ itemId: 'zanahoria', quantity: 3 }]);
    expect(r.ok && r.change.plot).toEqual({ id: 'parcela-1', sceneId: 'jardin', cropId: null, plantedAt: null });
  });
  it('no recoge inmaduros ni parcelas vacías', () => {
    expect(harvestPlot(state(), planted, CARROT, new Date(t0.getTime() + 2 * H))).toMatchObject({ ok: false, reason: 'no-madura' });
    expect(harvestPlot(state(), emptyPlot('parcela-1', 'jardin'), CARROT, t0)).toMatchObject({ ok: false, reason: 'vacia' });
  });
  it('con el inventario lleno se rechaza y el cultivo se queda', () => {
    const r = harvestPlot(state({ items: fullInventory() }), planted, CARROT, new Date(t0.getTime() + 3 * H));
    expect(r).toMatchObject({ ok: false, reason: 'sin-espacio' });
    expect(planted.cropId).toBe('zanahoria');
    // Si ya hay zanahorias, se acumulan aunque esté lleno.
    const inv = [...fullInventory(19), { itemId: 'zanahoria', quantity: 1 }];
    const ok = harvestPlot(state({ items: inv }), planted, CARROT, new Date(t0.getTime() + 3 * H));
    expect(ok.ok && ok.state.items.find((i) => i.itemId === 'zanahoria')?.quantity).toBe(4);
  });
});

describe('vender', () => {
  const s = state({
    coins: 5,
    items: [
      { itemId: 'zanahoria', quantity: 4 },
      { itemId: 'fresa', quantity: 2 },
    ],
  });
  it('una unidad, varias y todas', () => {
    const a = sell(s, 'zanahoria', 1);
    expect(a.ok && a.state).toMatchObject({
      coins: 12,
      items: [
        { itemId: 'zanahoria', quantity: 3 },
        { itemId: 'fresa', quantity: 2 },
      ],
    });
    const b = sell(s, 'fresa', 2);
    expect(b.ok && b.state).toMatchObject({ coins: 23, items: [{ itemId: 'zanahoria', quantity: 4 }] });
    const c = sell(s, 'zanahoria', 4);
    expect(c.ok && c.state.coins).toBe(33);
    expect(c.ok && c.change).toMatchObject({ kind: 'venta', coins: 28, items: [{ itemId: 'zanahoria', quantity: -4 }] });
  });
  it('no vende más de lo que hay, cantidades negativas ni lo que no se vende', () => {
    expect(sell(s, 'zanahoria', 5)).toMatchObject({ ok: false, reason: 'sin-unidades' });
    expect(sell(s, 'zanahoria', -1)).toMatchObject({ ok: false, reason: 'cantidad-no-valida' });
    expect(sell(s, 'semilla-fresa', 1)).toMatchObject({ ok: false, reason: 'no-se-vende' });
  });
});
