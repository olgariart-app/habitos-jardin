// Zonas nuevas (pueblo, planta baja y loft): fichas de datos válidas, todo accesible andando,
// 3 mesas y 6 sillas, huecos reservados libres y viajes entre zonas coherentes.
import { describe, expect, it } from 'vitest';
import { GARDEN_SCENE } from '../src/core/game/catalog/garden';
import { DINING, HOUSE_GROUND_SCENE, HOUSE_LOFT_SCENE, KITCHEN_RESERVED, SHOWCASE } from '../src/core/game/catalog/house';
import { getMachine } from '../src/core/game/catalog/kitchen';
import type { SceneDef } from '../src/core/game/catalog/scenes';
import { TOWN_SCENE } from '../src/core/game/catalog/town';
import { validateLayout } from '../src/core/game/layout';
import { buildNavGrid, findPath } from '../src/core/game/navigation';

const ALL: SceneDef[] = [GARDEN_SCENE, TOWN_SCENE, HOUSE_GROUND_SCENE, HOUSE_LOFT_SCENE];
const byId = (id: string) => ALL.find((s) => s.id === id)!;

describe('zonas del juego', () => {
  it('cada zona es válida tal cual (todo se alcanza andando desde la entrada)', () => {
    for (const s of ALL) expect(validateLayout(s, {}), s.id).toEqual([]);
  });
  it('cada puerta, salida y escalera lleva a un sitio que existe y vuelve', () => {
    for (const s of ALL) {
      for (const i of s.interactables ?? []) {
        if (!i.travel) continue;
        const dest = byId(i.travel.sceneId);
        const arrive = dest.interactables?.find((t) => t.id === i.travel!.arriveAt);
        expect(arrive?.stand, `${s.id} → ${i.travel.sceneId}`).toBeDefined();
        // Desde donde se aparece se puede volver por donde se ha venido.
        expect(arrive?.travel?.sceneId).toBe(s.id);
      }
    }
  });
  it('se puede andar desde la puerta hasta la escalera, la estación y el escaparate', () => {
    const grid = buildNavGrid(HOUSE_GROUND_SCENE);
    for (const i of HOUSE_GROUND_SCENE.interactables!) {
      expect(findPath(grid, HOUSE_GROUND_SCENE.spawn, i.stand!).length, i.id).toBeGreaterThan(0);
    }
  });
  it('zona de mesas: exactamente 3 mesas y 6 sillas (2 por mesa)', () => {
    const tables = DINING.filter((f) => f.model === 'mesa');
    const chairs = DINING.filter((f) => f.model === 'silla');
    expect(tables).toHaveLength(3);
    expect(chairs).toHaveLength(6);
    for (const t of tables) expect(chairs.filter((c) => c.id.startsWith(`${t.id}-`))).toHaveLength(2);
  });
  it('la cocina tiene una estación disponible y huecos libres para máquinas futuras', () => {
    const stations = HOUSE_GROUND_SCENE.interactables!.filter((i) => i.kind === 'estacion');
    expect(stations.map((s) => s.machineId)).toEqual(['encimera']);
    expect(getMachine('encimera')?.available).toBe(true);
    expect(KITCHEN_RESERVED.length).toBeGreaterThanOrEqual(3);
    // Las máquinas futuras no están colocadas.
    for (const id of ['horno', 'fogones', 'bebidas', 'conservas']) expect(getMachine(id)?.available).toBe(false);
  });
  it('el escaparate tiene huecos con id propio', () => {
    expect(SHOWCASE.slots?.map((s) => s.id)).toEqual(['hueco-1', 'hueco-2', 'hueco-3', 'hueco-4']);
  });
});
