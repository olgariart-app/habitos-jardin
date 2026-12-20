// Distribución del jardín en la base de datos: guardar, cancelar (no guardar), recuperar al
// reiniciar, rechazar distribuciones no válidas, conservar lo plantado y copias de seguridad.
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { canonicalStringify, normalizeData, validateBackup } from '../src/core/backup/format';
import { GARDEN_SCENE } from '../src/core/game/catalog/garden';
import { applyLayout } from '../src/core/game/layout';
import { SCHEMA4_TABLES, HABIT_TABLES, type AppData } from '../src/core/types';
import { createBackup, importBackup, readAllData } from '../src/data/backupService';
import { createDB, type AppDB } from '../src/data/db';
import { ensureWelcomeGift, plantSeed } from '../src/data/game/economyRepo';
import { loadWorld } from '../src/data/game/gameRepo';
import { loadLayout, saveLayout } from '../src/data/game/layoutRepo';
import { loadTestData } from '../src/data/testData';

const t0 = new Date('2026-12-20T10:00:00Z');
let db: AppDB;
let n = 0;
beforeEach(async () => {
  db = createDB(`layout-${++n}`);
  await db.open();
});
afterEach(async () => {
  db.close();
  await Dexie.delete(db.name);
});

const movedItems = { 'parcela-3': { x: 4.5, z: 5.25 }, casa: { x: 0.25, z: -3.5 } };
const moved = { items: movedItems, decor: [] };
const EMPTY = { items: {}, decor: [] };

describe('distribución guardada', () => {
  it('sin guardar nada es la de siempre', async () => {
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual(EMPTY);
  });
  it('guardar y recuperar después de cerrar y abrir', async () => {
    expect(await saveLayout(db, GARDEN_SCENE, moved, undefined, t0)).toEqual({ ok: true, layout: moved });
    db.close();
    db = createDB(db.name);
    await db.open();
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual(moved);
    expect(await db.layout.get('jardin')).toEqual({ sceneId: 'jardin', items: movedItems, decor: [], updatedAt: t0.toISOString() });
  });
  it('una distribución no válida no se guarda (y la anterior se queda)', async () => {
    await saveLayout(db, GARDEN_SCENE, moved, undefined, t0);
    const bad = await saveLayout(db, GARDEN_SCENE, { items: { 'parcela-1': { x: 2.4, z: 3.4 } }, decor: [] });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.problems.map((p) => p.kind)).toContain('solapa');
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual(moved);
    expect((await saveLayout(db, GARDEN_SCENE, { items: { 'parcela-1': { x: 6.5, z: 0 } }, decor: [] })).ok).toBe(false);
  });
  it('cancelar = no guardar: lo guardado sigue igual', async () => {
    await saveLayout(db, GARDEN_SCENE, moved, undefined, t0);
    // En la pantalla, cancelar solo descarta el borrador; aquí no se llama a saveLayout.
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual(moved);
  });
  it('volver a la distribución de siempre deja la fila vacía', async () => {
    await saveLayout(db, GARDEN_SCENE, moved, undefined, t0);
    await saveLayout(db, GARDEN_SCENE, { items: { casa: GARDEN_SCENE.movables!.find((m) => m.id === 'casa')!.center }, decor: [] }, undefined, t0);
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual(EMPTY);
  });
  it('mover parcelas conserva lo plantado', async () => {
    await ensureWelcomeGift(db, t0);
    await plantSeed(db, 'parcela-3', 'jardin', 'fresa', t0);
    const before = await db.plots.get('parcela-3');
    await saveLayout(db, GARDEN_SCENE, moved, undefined, t0);
    expect(await db.plots.get('parcela-3')).toEqual(before);
    expect(applyLayout(GARDEN_SCENE, (await loadLayout(db, GARDEN_SCENE)).items).plots.find((p) => p.id === 'parcela-3')?.center).toEqual(
      movedItems['parcela-3'],
    );
  });
  it('guarda a la vez la posición del personaje si se da', async () => {
    const world = await loadWorld(db, t0);
    const w = { ...world, character: { position: { x: 1, z: 1 }, facing: 0 } };
    await saveLayout(db, GARDEN_SCENE, moved, w, t0);
    expect((await db.world.get('main'))?.character.position).toEqual({ x: 1, z: 1 });
  });
  it('si la guardada deja de ser válida (cambió el jardín), se usa la de siempre', async () => {
    await db.layout.put({ sceneId: 'jardin', items: { 'parcela-1': { x: 2.4, z: 3.4 } }, updatedAt: t0.toISOString() });
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual(EMPTY);
  });
});

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

describe('copias de seguridad', () => {
  it('una copia nueva (estructura 6) incluye la distribución y vuelve igual', async () => {
    await loadTestData(db, 2);
    await saveLayout(db, GARDEN_SCENE, moved, undefined, t0);
    const before = await readAllData(db);
    const backup = await createBackup(db, '0.11.0');
    expect(backup.schemaVersion).toBe(6);
    expect(backup.counts.layout).toBe(1);
    await db.layout.clear();
    const v = await validateBackup(JSON.stringify(backup));
    if (!v.ok) throw new Error(v.error);
    await importBackup(db, v.backup, '0.11.0');
    expect(await readAllData(db)).toEqual(before);
  });
  it('una copia de la estructura 4 se importa sin borrar la distribución ni tocar los hábitos de otra forma', async () => {
    const src = createDB(`layout-src-${n}`);
    await src.open();
    await loadTestData(src, 3);
    const old: AppData = await readAllData(src);
    src.close();
    await Dexie.delete(src.name);
    const d = normalizeData(old, SCHEMA4_TABLES);
    const text = JSON.stringify({
      format: 'habitos-jardin-backup',
      formatVersion: 1,
      schemaVersion: 4,
      appVersion: '0.10.0',
      exportedAt: '2026-12-20T08:00:00Z',
      counts: Object.fromEntries(SCHEMA4_TABLES.map((t) => [t, d[t].length])),
      checksum: `sha256:${await sha256(canonicalStringify({ schemaVersion: 4, data: d }))}`,
      data: d,
    });
    await saveLayout(db, GARDEN_SCENE, moved, undefined, t0);
    const v = await validateBackup(text);
    if (!v.ok) throw new Error(v.error);
    expect(v.summary.scope).toEqual(SCHEMA4_TABLES);
    await importBackup(db, v.backup, '0.11.0');
    expect(await loadLayout(db, GARDEN_SCENE)).toEqual(moved);
    const after = await readAllData(db);
    // Los hábitos quedan como en la copia (los ajustes pueden anotar la importación).
    for (const t of HABIT_TABLES.filter((t) => t !== 'settings')) expect(after[t]).toEqual(old[t]);
  });
});
