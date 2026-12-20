// Crecimiento de los cultivos por etapas, con reloj simulado (sin esperar horas).
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BASIC_SEEDS, CARROT, STRAWBERRY, getCrop, getCropCategory, listCrops, type CropDef } from '../src/core/game/catalog/crops';
import { emptyPlot, growthOf, nextChangeOf, plant, plotGrowth } from '../src/core/game/crops';
import { validateBackup } from '../src/core/backup/format';
import { createDB, type AppDB } from '../src/data/db';
import { createBackup, importBackup } from '../src/data/backupService';
import { listPlots } from '../src/data/game/gameRepo';
import { plantCrop } from './plantHelper';

const H = 3600_000;
const t0 = new Date('2026-12-20T10:00:00.000Z');
const at = (ms: number) => new Date(t0.getTime() + ms);
const carrot = () => plant(emptyPlot('parcela-1', 'jardin'), CARROT, t0);
const strawberry = () => plant(emptyPlot('parcela-2', 'jardin'), STRAWBERRY, t0);

describe('1. duración de cada cultivo (configuración en un solo sitio)', () => {
  it('zanahoria 3 h y fresa 4 h, ambas semillas básicas', () => {
    expect(CARROT.growHours).toBe(3);
    expect(STRAWBERRY.growHours).toBe(4);
    expect(getCropCategory(CARROT.categoryId)).toEqual(BASIC_SEEDS);
    expect(getCropCategory(STRAWBERRY.categoryId)?.name).toBe('Semillas básicas');
    expect(listCrops().map((c) => c.id)).toEqual(['zanahoria', 'fresa']);
  });
  it('maduran exactamente a las 3 h y a las 4 h', () => {
    expect(plotGrowth(carrot(), CARROT, t0)!.readyAt.toISOString()).toBe('2026-12-20T13:00:00.000Z');
    expect(plotGrowth(strawberry(), STRAWBERRY, t0)!.readyAt.toISOString()).toBe('2026-12-20T14:00:00.000Z');
    expect(plotGrowth(carrot(), CARROT, at(3 * H - 1))!.ready).toBe(false);
    expect(plotGrowth(carrot(), CARROT, at(3 * H))!.ready).toBe(true);
    expect(plotGrowth(strawberry(), STRAWBERRY, at(4 * H - 1))!.ready).toBe(false);
    expect(plotGrowth(strawberry(), STRAWBERRY, at(4 * H))!.ready).toBe(true);
  });
});

describe('2. las cuatro etapas (0–10 %, 10–40 %, 40–80 %, 80–100 %)', () => {
  const stageAt = (ms: number, crop: CropDef = CARROT) => plotGrowth(crop === CARROT ? carrot() : strawberry(), crop, at(ms))!.stageId;
  it('zanahoria: cambia a los 18, 72 y 144 minutos', () => {
    expect(stageAt(0)).toBe('semilla');
    expect(stageAt(18 * 60_000 - 1)).toBe('semilla');
    expect(stageAt(18 * 60_000)).toBe('brote');
    expect(stageAt(72 * 60_000 - 1)).toBe('brote');
    expect(stageAt(72 * 60_000)).toBe('crecimiento');
    expect(stageAt(144 * 60_000 - 1)).toBe('crecimiento');
    expect(stageAt(144 * 60_000)).toBe('maduro');
  });
  it('fresa: cambia a los 24, 96 y 192 minutos', () => {
    expect(stageAt(24 * 60_000 - 1, STRAWBERRY)).toBe('semilla');
    expect(stageAt(24 * 60_000, STRAWBERRY)).toBe('brote');
    expect(stageAt(96 * 60_000, STRAWBERRY)).toBe('crecimiento');
    expect(stageAt(192 * 60_000, STRAWBERRY)).toBe('maduro');
  });
  it('el ejemplo: zanahoria plantada a las 10:00', () => {
    expect(stageAt(0.5 * H)).toBe('brote'); // 10:30
    expect(stageAt(1.5 * H)).toBe('crecimiento'); // 11:30
    expect(plotGrowth(carrot(), CARROT, at(3 * H))).toMatchObject({ stageId: 'maduro', ready: true, remainingMs: 0 }); // 13:00
  });
  it('avisa del próximo cambio (para redibujar solo entonces)', () => {
    expect(nextChangeOf([carrot(), strawberry()], getCrop, at(20 * 60_000))?.toISOString()).toBe('2026-12-20T10:24:00.000Z');
    expect(nextChangeOf([carrot()], getCrop, at(2.5 * H))?.toISOString()).toBe('2026-12-20T13:00:00.000Z');
    expect(nextChangeOf([carrot()], getCrop, at(3 * H))).toBeNull();
  });
});

describe('3 y 7. madurez', () => {
  it('pasa sola a madura y se queda así indefinidamente (no se marchita ni retrocede)', () => {
    for (const ms of [3 * H, 5 * H, 24 * H, 365 * 24 * H, 10 * 365 * 24 * H]) {
      expect(plotGrowth(carrot(), CARROT, at(ms))).toMatchObject({ stageId: 'maduro', ready: true, progress: 1, remainingMs: 0, nextChangeAt: null });
    }
  });
  it('la cuenta atrás es el tiempo real que falta', () => {
    expect(plotGrowth(carrot(), CARROT, at(25 * 60_000))!.remainingMs).toBe(2 * H + 35 * 60_000);
    expect(plotGrowth(strawberry(), STRAWBERRY, at(3 * H + 15 * 60_000))!.remainingMs).toBe(45 * 60_000);
  });
});

describe('4. después de cerrar la aplicación', () => {
  it('la etapa sale solo de la hora de plantación, la duración y la hora actual', () => {
    const saved = JSON.parse(JSON.stringify(carrot())); // lo que queda en el móvil al cerrar
    expect(plotGrowth(saved, CARROT, at(1.5 * H))!.stageId).toBe('crecimiento'); // vuelve 1,5 h después
    expect(plotGrowth(saved, CARROT, at(9 * H))!.ready).toBe(true); // vuelve 9 h después: directamente madura
  });
});

describe('8. cambiar la configuración no altera lo ya plantado', () => {
  it('lo plantado conserva su duración aunque cambie el catálogo', () => {
    const p = carrot();
    expect(p.growHours).toBe(3);
    const slower: CropDef = { ...CARROT, growHours: 10 };
    expect(plotGrowth(p, slower, at(3 * H))!.ready).toBe(true);
    expect(p).toEqual({ id: 'parcela-1', sceneId: 'jardin', cropId: 'zanahoria', plantedAt: t0.toISOString(), growHours: 3 });
    // Lo nuevo sí usa el tiempo nuevo.
    expect(plotGrowth(plant(emptyPlot('x', 'jardin'), slower, t0), slower, at(3 * H))!.ready).toBe(false);
  });
  it('lo plantado antes de esta versión (sin duración guardada) usa la del catálogo', () => {
    const old = { id: 'parcela-3', sceneId: 'jardin', cropId: 'fresa', plantedAt: t0.toISOString() };
    expect(plotGrowth(old, STRAWBERRY, at(4 * H))!.ready).toBe(true);
    expect(plotGrowth({ ...old, growHours: Number.NaN }, STRAWBERRY, at(4 * H))!.ready).toBe(true);
  });
  it('si el reloj del móvil va hacia atrás, no hay tiempos negativos', () => {
    expect(growthOf(CARROT, t0.toISOString(), at(-H))).toMatchObject({ stageId: 'semilla', progress: 0, remainingMs: 3 * H });
  });
});

describe('5 y 6. datos: actualización de la app y copias de seguridad', () => {
  let db: AppDB;
  let n = 0;
  beforeEach(async () => {
    db = createDB(`growth-${++n}`);
    await db.open();
  });
  afterEach(async () => {
    db.close();
    await Dexie.delete(db.name);
  });
  it('al volver a abrir la base de datos (como tras actualizar la PWA) cada cultivo sigue en su etapa', async () => {
    await plantCrop(db, 'parcela-1', 'jardin', 'zanahoria', t0);
    await plantCrop(db, 'parcela-2', 'jardin', 'fresa', t0);
    db.close();
    db = createDB(db.name);
    await db.open();
    const plots = await listPlots(db, 'jardin');
    const g = (id: string) => plotGrowth(plots.find((p) => p.id === id)!, getCrop(plots.find((p) => p.id === id)!.cropId!), at(3.5 * H))!;
    expect(g('parcela-1')).toMatchObject({ ready: true });
    expect(g('parcela-2')).toMatchObject({ stageId: 'maduro', ready: false, remainingMs: 0.5 * H });
  });
  it('exportar e importar una copia conserva cultivos y tiempos sin reiniciarlos', async () => {
    await plantCrop(db, 'parcela-1', 'jardin', 'zanahoria', t0);
    await plantCrop(db, 'parcela-2', 'jardin', 'fresa', at(H));
    const before = await listPlots(db);
    const text = JSON.stringify(await createBackup(db, '0.9.0', at(2 * H)));
    await db.plots.clear();
    const v = await validateBackup(text);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await importBackup(db, v.backup, '0.9.0');
    const after = await listPlots(db);
    expect(after).toEqual(before);
    expect(plotGrowth(after[1], STRAWBERRY, at(3 * H))!.stageId).toBe('crecimiento');
  });
  it('una copia hecha con la versión anterior (sin duración guardada) se importa y crece igual', async () => {
    await db.plots.put({ id: 'parcela-1', sceneId: 'jardin', cropId: 'zanahoria', plantedAt: t0.toISOString() });
    const text = JSON.stringify(await createBackup(db, '0.8.0'));
    await db.plots.clear();
    const v = await validateBackup(text);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    await importBackup(db, v.backup, '0.9.0');
    const [p] = await listPlots(db);
    expect(plotGrowth(p, CARROT, at(1.5 * H))!.stageId).toBe('crecimiento');
  });
});
