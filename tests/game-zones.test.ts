// Zonas: el jardín es la primera. Lo plantado se guarda por el id de la parcela, así que
// varias zonas pueden convivir siempre que no repitan ids (y en cualquier posición).
import { describe, expect, it } from 'vitest';
import { GARDEN_SCENE } from '../src/core/game/catalog/garden';
import { registerScene, type SceneDef } from '../src/core/game/catalog/scenes';
import { emptyPlot, plant, plotsOf } from '../src/core/game/crops';
import { CARROT } from '../src/core/game/catalog/crops';

const zone: Omit<SceneDef, 'plots'> = { id: 'zona-prueba', name: 'Zona', size: 40, walkLimit: 19, cell: 0.25, spawn: { x: 0, z: 0 }, obstacles: [] };

describe('varias zonas', () => {
  it('dos zonas no pueden repetir el id de una parcela', () => {
    registerScene(GARDEN_SCENE);
    expect(() => registerScene({ ...zone, plots: [{ id: 'parcela-1', name: 'Otra', center: { x: 0, z: 0 }, size: 1 }] })).toThrow();
    expect(() => registerScene({ ...zone, plots: [{ id: 'bosque-1', name: 'Bosque', center: { x: 30, z: -12 }, size: 1 }] })).not.toThrow();
  });
  it('plantar funciona igual en otra zona, de otro tamaño y lejos del origen', () => {
    const slots = [{ id: 'bosque-1', name: 'Bosque', center: { x: 30, z: -12 }, size: 1 }];
    const p = plant(emptyPlot('bosque-1', 'zona-prueba'), CARROT, new Date('2026-12-20T01:00:00Z'));
    expect(plotsOf(slots, 'zona-prueba', [p])['bosque-1']).toMatchObject({ sceneId: 'zona-prueba', cropId: 'zanahoria' });
  });
});
