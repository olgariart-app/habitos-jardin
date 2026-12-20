// Personalización (lógica pura): bazar, colocar decoración (límites, solapes, caminos, accesos,
// zonas permitidas, propiedad), cocina (recetas, tiempos, ingredientes) y escaparate.
import { describe, expect, it } from 'vitest';
import { decorForScene, getDecor, listDecor } from '../src/core/game/catalog/decor';
import { catalogOf } from '../src/core/game/catalog/economy';
import { GARDEN_SCENE } from '../src/core/game/catalog/garden';
import { HOUSE_GROUND_SCENE, HOUSE_LOFT_SCENE } from '../src/core/game/catalog/house';
import { getRecipe, listRecipes, recipeAvailable, recipesFor } from '../src/core/game/catalog/kitchen';
import { buyDecor, type EconomyState } from '../src/core/game/economy';
import { collectRecipe, startRecipe } from '../src/core/game/kitchen';
import { applyLayout, countPlaced, decorFootprint, findFreeSpot, ownershipProblems, validateLayout } from '../src/core/game/layout';
import { placeOnShowcase, removeFromShowcase } from '../src/core/game/showcase';
import type { PlacedDecor } from '../src/core/game/types';
import { arrivalAt } from '../src/core/game/world';

const state = (over: Partial<EconomyState> = {}): EconomyState => ({ coins: 0, items: [], capacity: 20, giftGiven: true, owned: [], ...over });
const deco = (over: Partial<PlacedDecor> & Pick<PlacedDecor, 'itemId'>): PlacedDecor => ({ id: `${over.itemId}-1`, x: 4.5, z: -1.5, rot: 0, ...over });
const t0 = new Date('2026-12-20T10:00:00Z');

describe('tienda del jardín y bazar', () => {
  it('la tienda del jardín no vende elaborados (ni repostería, conservas o bebidas)', () => {
    const list = catalogOf('semillas', () => 'semillas');
    expect(list.map((e) => e.family)).not.toContain('reposteria');
    expect(list.map((e) => e.family)).not.toContain('conservas');
    expect(list.map((e) => e.family)).not.toContain('bebidas');
    expect(list.filter((e) => e.status === 'disponible').map((e) => e.id)).toEqual(['semilla-zanahoria', 'semilla-fresa']);
  });
  it('el bazar tiene ropa, accesorios y decoración de jardín, casa y restaurante', () => {
    const cats = new Set(listDecor().map((d) => d.category));
    expect([...cats].sort()).toEqual(['accesorios', 'deco-casa', 'deco-jardin', 'deco-restaurante', 'ropa']);
    expect(decorForScene('jardin').map((d) => d.id)).toEqual(['arbol-joven', 'arbusto', 'macizo-flores', 'losa-camino', 'valla', 'banco', 'farol', 'maceta']);
    expect(decorForScene('casa-loft').map((d) => d.id)).toContain('sillon');
  });
  it('comprar decoración: cobra, la guarda en la colección y no ocupa casillas', () => {
    const r = buyDecor(state({ coins: 50 }), 'arbusto', 2);
    expect(r.ok && r.state.coins).toBe(20);
    expect(r.ok && r.state.owned).toEqual([{ itemId: 'arbusto', quantity: 2 }]);
    expect(r.ok && r.state.items).toEqual([]);
    expect(r.ok && r.change.kind).toBe('compra-deco');
  });
  it('sin monedas no compra; la ropa se tiene una sola vez', () => {
    expect(buyDecor(state({ coins: 10 }), 'arbusto', 1)).toMatchObject({ ok: false, reason: 'sin-monedas' });
    const once = buyDecor(state({ coins: 100 }), 'jersey', 1);
    expect(once.ok).toBe(true);
    expect(buyDecor(once.ok ? once.state : state(), 'jersey', 1)).toMatchObject({ ok: false, reason: 'ya-lo-tienes' });
    expect(buyDecor(state({ coins: 100 }), 'jersey', 2)).toMatchObject({ ok: false });
    expect(buyDecor(state({ coins: 100 }), 'no-existe', 1)).toMatchObject({ ok: false });
  });
});

describe('colocar decoración', () => {
  it('un objeto bien colocado es válido y estorba el paso; una losa no', () => {
    expect(validateLayout(GARDEN_SCENE, {}, [deco({ itemId: 'arbusto' })])).toEqual([]);
    const moved = applyLayout(GARDEN_SCENE, {}, [deco({ itemId: 'arbusto' }), deco({ id: 'l', itemId: 'losa-camino', x: 3, z: -1.5 })]);
    expect(moved.obstacles.some((o) => o.id === 'arbusto-1')).toBe(true);
    expect(moved.obstacles.some((o) => o.id === 'l')).toBe(false);
  });
  it('fuera de la zona, encima del camino o solapado: no vale', () => {
    expect(validateLayout(GARDEN_SCENE, {}, [deco({ itemId: 'arbusto', x: 6.6 })]).map((p) => p.kind)).toContain('fuera');
    expect(validateLayout(GARDEN_SCENE, {}, [deco({ itemId: 'arbusto', x: -1.4, z: 2.0 })]).map((p) => p.kind)).toContain('camino');
    const two = [deco({ itemId: 'arbusto' }), deco({ id: 'b', itemId: 'arbusto', x: 4.75 })];
    expect(validateLayout(GARDEN_SCENE, {}, two).map((p) => p.kind)).toContain('solapa');
    // Una losa de camino sí puede ir sobre el camino.
    expect(validateLayout(GARDEN_SCENE, {}, [deco({ itemId: 'losa-camino', x: -1.5, z: 2.0 })])).toEqual([]);
  });
  it('no puede tapar el acceso a la casa ni a una parcela', () => {
    const door = GARDEN_SCENE.interactables!.find((i) => i.id === 'casa')!.stand!;
    const ps = validateLayout(GARDEN_SCENE, {}, [deco({ itemId: 'arbusto', x: door.x, z: door.z })]);
    expect(ps.length).toBeGreaterThan(0);
  });
  it('solo en las zonas permitidas: un sillón no va en el jardín', () => {
    expect(validateLayout(GARDEN_SCENE, {}, [deco({ itemId: 'sillon' })]).map((p) => p.kind)).toContain('no-permitido');
    expect(validateLayout(HOUSE_LOFT_SCENE, {}, [deco({ itemId: 'sillon', x: 0.5, z: 2.5 })])).toEqual([]);
  });
  it('en la planta baja no tapa los huecos reservados ni el escaparate', () => {
    const r = HOUSE_GROUND_SCENE.reserved![0];
    expect(validateLayout(HOUSE_GROUND_SCENE, {}, [deco({ itemId: 'planta-interior', x: r.center.x, z: r.center.z })]).length).toBeGreaterThan(0);
    expect(validateLayout(HOUSE_GROUND_SCENE, {}, [deco({ itemId: 'planta-interior', x: 3.5, z: 2.5 })])).toEqual([]);
  });
  it('girar un cuarto de vuelta cambia la huella de lo alargado', () => {
    expect(decorFootprint({ itemId: 'valla', rot: 0 })).toMatchObject({ w: 1.5, d: 0.5 });
    expect(decorFootprint({ itemId: 'valla', rot: 1 })).toMatchObject({ w: 0.5, d: 1.5 });
    expect(decorFootprint({ itemId: 'jersey', rot: 0 })).toBeNull(); // la ropa no se coloca
  });
  it('propiedad: no se coloca más de lo comprado (contando todas las zonas)', () => {
    const placed = countPlaced([[deco({ itemId: 'alfombra' })], [deco({ id: 'x', itemId: 'alfombra' })]]);
    expect(placed).toEqual({ alfombra: 2 });
    expect(ownershipProblems([{ itemId: 'alfombra', quantity: 1 }], placed).map((p) => p.kind)).toEqual(['sin-comprar']);
    expect(ownershipProblems([{ itemId: 'alfombra', quantity: 2 }], placed)).toEqual([]);
    expect(ownershipProblems([], { banco: 1 }).length).toBe(1);
  });
  it('busca un sitio libre válido cerca del personaje', () => {
    const p = findFreeSpot(GARDEN_SCENE, {}, [], { id: 'n', itemId: 'arbusto', rot: 0 }, GARDEN_SCENE.spawn)!;
    expect(p).not.toBeNull();
    expect(validateLayout(GARDEN_SCENE, {}, [{ id: 'n', itemId: 'arbusto', rot: 0, ...p }])).toEqual([]);
    expect(Math.hypot(p.x - GARDEN_SCENE.spawn.x, p.z - GARDEN_SCENE.spawn.z)).toBeLessThan(2.5);
  });
});

describe('viajes entre zonas', () => {
  it('se aparece en el sitio de uso de la puerta, mirando hacia fuera', () => {
    const a = arrivalAt(HOUSE_GROUND_SCENE, 'salida-casa');
    expect(a.position).toEqual({ x: 1.6, z: 3.6 });
    expect(Math.abs(Math.abs(a.facing) - Math.PI)).toBeLessThan(1e-6); // mira hacia dentro de la casa (-z)
    // Si la casa se ha movido en el jardín, la puerta se mueve con ella.
    const moved = applyLayout(GARDEN_SCENE, { casa: { x: 0.25, z: -3.5 } });
    const door = arrivalAt(moved, 'casa').position;
    const base = arrivalAt(GARDEN_SCENE, 'casa').position;
    expect(door.x - base.x).toBeCloseTo(0.25 + 3.6, 5);
  });
});

describe('cocina', () => {
  it('recetas iniciales de la encimera y las futuras bloqueadas sin dependencias inventadas', () => {
    expect(recipesFor('encimera').map((r) => r.id)).toEqual(['ensalada-zanahoria', 'macedonia-fresa', 'bol-huerta']);
    expect(
      listRecipes()
        .filter((r) => !recipeAvailable(r))
        .map((r) => r.id),
    ).toEqual(['zumo-zanahoria', 'mermelada-fresa']);
    for (const r of listRecipes()) for (const i of r.ingredients) expect(['zanahoria', 'fresa']).toContain(i.itemId);
  });
  it('preparar gasta ingredientes y apunta cuándo estará; recoger la da al inventario', () => {
    const s0 = state({ items: [{ itemId: 'zanahoria', quantity: 4 }] });
    const r = startRecipe(s0, {}, 'cocina-1', 'encimera', 'ensalada-zanahoria', t0);
    expect(r.ok && r.state.items).toEqual([{ itemId: 'zanahoria', quantity: 1 }]);
    const job = r.ok ? (r.change.progress![0].value as Record<string, { readyAt: string }>)['cocina-1'] : null;
    expect(job?.readyAt).toBe(new Date(t0.getTime() + getRecipe('ensalada-zanahoria')!.minutes * 60_000).toISOString());
    const kitchen = r.ok ? (r.change.progress![0].value as never) : {};
    expect(collectRecipe(r.ok ? r.state : s0, kitchen, 'cocina-1', t0)).toMatchObject({ ok: false, reason: 'no-lista' });
    const later = new Date(t0.getTime() + 10 * 60_000);
    const c = collectRecipe(r.ok ? r.state : s0, kitchen, 'cocina-1', later);
    expect(c.ok && c.state.items.find((i) => i.itemId === 'ensalada-zanahoria')?.quantity).toBe(1);
    expect(c.ok && c.change.progress![0].value).toEqual({});
  });
  it('sin ingredientes, con la estación ocupada o con una receta bloqueada: no', () => {
    expect(startRecipe(state(), {}, 'cocina-1', 'encimera', 'ensalada-zanahoria', t0)).toMatchObject({ ok: false, reason: 'sin-unidades' });
    const busy = { 'cocina-1': { stationId: 'cocina-1', recipeId: 'x', startedAt: '', readyAt: '' } };
    expect(startRecipe(state({ items: [{ itemId: 'zanahoria', quantity: 9 }] }), busy, 'cocina-1', 'encimera', 'ensalada-zanahoria', t0)).toMatchObject({
      ok: false,
      reason: 'ocupado',
    });
    expect(startRecipe(state({ items: [{ itemId: 'zanahoria', quantity: 9 }] }), {}, 'cocina-1', 'bebidas', 'zumo-zanahoria', t0)).toMatchObject({
      ok: false,
      reason: 'no-disponible',
    });
  });
});

describe('escaparate', () => {
  const slots = ['hueco-1', 'hueco-2'];
  it('exponer saca una unidad del inventario; retirar la devuelve', () => {
    const s0 = state({ items: [{ itemId: 'ensalada-zanahoria', quantity: 1 }] });
    const r = placeOnShowcase(s0, {}, 'hueco-1', 'ensalada-zanahoria', slots);
    expect(r.ok && r.state.items).toEqual([]);
    const shown = r.ok ? (r.change.progress![0].value as never) : {};
    expect(shown).toEqual({ 'hueco-1': { itemId: 'ensalada-zanahoria' } });
    const back = removeFromShowcase(r.ok ? r.state : s0, shown, 'hueco-1');
    expect(back.ok && back.state.items).toEqual([{ itemId: 'ensalada-zanahoria', quantity: 1 }]);
    expect(back.ok && back.state.coins).toBe(0); // no es una tienda
  });
  it('solo elaboraciones, en huecos que existen y libres', () => {
    expect(placeOnShowcase(state({ items: [{ itemId: 'zanahoria', quantity: 3 }] }), {}, 'hueco-1', 'zanahoria', slots)).toMatchObject({ ok: false });
    expect(placeOnShowcase(state({ items: [{ itemId: 'bol-huerta', quantity: 1 }] }), {}, 'hueco-9', 'bol-huerta', slots)).toMatchObject({ ok: false });
    expect(
      placeOnShowcase(state({ items: [{ itemId: 'bol-huerta', quantity: 1 }] }), { 'hueco-1': { itemId: 'bol-huerta' } }, 'hueco-1', 'bol-huerta', slots),
    ).toMatchObject({ ok: false, reason: 'ocupado' });
    expect(getDecor('arbusto')?.placement?.scenes).toEqual(['jardin']);
  });
});
