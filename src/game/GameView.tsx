// Vista del juego (se carga de forma diferida desde src/game/index.ts). Carga el mundo
// guardado, monta el lienzo 3D y guarda la posición del personaje automáticamente:
// - mientras camina, como mucho cada 2 s y solo si se ha movido (iOS puede cerrar la app
//   sin avisar, así nunca se pierde más de un par de segundos de paseo);
// - al llegar a un sitio;
// - al salir de «Mi mundo» o pasar la app a segundo plano, si da tiempo.
// Se guarda la posición real en ese momento, nunca el destino al que se dirigía.
// Al desmontarse libera toda la memoria 3D.
// Las parcelas se cargan al entrar y lo que se planta se guarda en el momento.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getScene, type SceneDef } from '../core/game/catalog/scenes';
import { plotsOf } from '../core/game/crops';
import { applyLayout } from '../core/game/layout';
import { navGridFor } from '../core/game/navigation';
import type { CameraView, Vec2, WorldState } from '../core/game/types';
import { placeCharacter, shouldSavePosition } from '../core/game/world';
import { getDB } from '../data/db';
import { createAutosaver } from '../data/game/autosave';
import { harvestCrop, plantSeed } from '../data/game/economyRepo';
import { getPlot, listPlots, loadWorld, removeCrop, saveWorld } from '../data/game/gameRepo';
import { loadLayout, saveLayout } from '../data/game/layoutRepo';
import { EditBar, EditButton } from './edit/EditBar';
import { GameCanvas } from './engine/GameCanvas';
import { PlotLabels, PlotLabelTracker } from './crops/PlotLabels';
import { PlotPanel } from './interaction/PlotPanel';
import { getRuntime, resetRuntime, setRuntime, useRuntime } from './engine/runtime';
import { SceneHost } from './scenes/SceneHost';
import './scenes/registry'; // registra los escenarios (el jardín)

export default function GameView({ fallbackScene, onOpenShop }: { fallbackScene?: SceneDef; onOpenShop?: () => void }) {
  const db = getDB();
  const [world, setWorld] = useState<WorldState | null>(null);
  const saver = useMemo(() => createAutosaver<WorldState>((w) => saveWorld(db, w)), [db]);
  const lastSaved = useRef<{ pos: Vec2 | null; at: number }>({ pos: null, at: 0 });

  /** Guarda la posición actual si hace falta. `now`: al salir, escribe sin esperar. */
  const savePosition = useMemo(
    () =>
      (force: boolean, now = false) => {
        const rt = getRuntime();
        const c = rt.walker?.character ?? rt.world?.character;
        if (!rt.world || !c) return;
        const t = Date.now();
        if (shouldSavePosition(lastSaved.current.pos, c.position, lastSaved.current.at, t, force)) {
          lastSaved.current = { pos: c.position, at: t };
          saver.schedule({ ...rt.world, character: c });
        }
        if (now) void saver.flush();
      },
    [saver],
  );

  useEffect(() => {
    let alive = true;
    void loadWorld(db).then(async (saved) => {
      const sceneOf = getScene(saved.sceneId) ?? fallbackScene;
      const plots = sceneOf ? plotsOf(sceneOf.plots, sceneOf.id, await listPlots(db, sceneOf.id).catch(() => [])) : {};
      const layout = sceneOf ? await loadLayout(db, sceneOf).catch(() => ({})) : {};
      if (!alive) return;
      let w = saved;
      // Solo si la posición guardada ya no es válida (p. ej. el escenario cambió), se
      // recoloca en el punto libre más cercano. Si es válida no se toca.
      const sc = sceneOf ? applyLayout(sceneOf, layout) : undefined;
      if (sc) {
        const placed = placeCharacter(w.character, navGridFor(sc), sc.spawn);
        if (placed.moved) w = { ...w, character: placed.character };
      }
      lastSaved.current = { pos: saved.character.position, at: Date.now() };
      setRuntime({ world: w, walker: { character: w.character, path: [] }, plots, layout });
      setWorld(w);
    });
    const onHide = () => document.visibilityState === 'hidden' && savePosition(true, true);
    const onPageHide = () => savePosition(true, true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      savePosition(true, true);
      resetRuntime();
    };
  }, [db, saver, savePosition, fallbackScene]);

  const base = world ? (getScene(world.sceneId) ?? fallbackScene) : undefined;
  // La zona con la distribución guardada (por donde se camina y lo que se toca) y la que se ve
  // (en el modo de edición, el borrador).
  const layout = useRuntime((s) => s.layout);
  const draft = useRuntime((s) => s.edit?.draft ?? null);
  const scene = base ? applyLayout(base, layout) : undefined;
  const shown = base ? applyLayout(base, draft ?? layout) : undefined;

  // Modo de edición: entrar (el personaje se para y se cierra el panel), cancelar (se vuelve a
  // la distribución guardada) y guardar (solo si es válida; si el personaje ha quedado debajo
  // de algo, pasa al sitio libre más cercano y se guarda a la vez).
  const startEdit = useCallback(() => {
    const rt = getRuntime();
    const c = rt.walker?.character ?? rt.world?.character;
    setRuntime({
      edit: { draft: { ...rt.layout }, selected: null, dragging: false },
      active: null,
      pending: null,
      marker: null,
      walker: c ? { character: c, path: [] } : rt.walker,
    });
  }, []);
  const cancelEdit = useCallback(() => setRuntime({ edit: null }), []);
  const saveEdit = useCallback(async (): Promise<string | null> => {
    const rt = getRuntime();
    if (!rt.edit || !rt.world || !base) return null;
    const moved = applyLayout(base, rt.edit.draft);
    const c = rt.walker?.character ?? rt.world.character;
    const placed = placeCharacter(c, navGridFor(moved), moved.spawn);
    const nextWorld = { ...rt.world, character: placed.character };
    const r = await saveLayout(db, base, rt.edit.draft, nextWorld);
    if (!r.ok) return r.problems[0]?.message ?? 'La distribución no es válida.';
    lastSaved.current = { pos: placed.character.position, at: Date.now() };
    setRuntime({ layout: r.layout, edit: null, world: nextWorld, walker: { character: placed.character, path: [] } });
    return null;
  }, [db, base]);

  // Plantar (gasta una semilla) y recoger (el producto va al inventario): cada uno es una sola
  // operación guardada al momento. Devuelven el mensaje de error si no se ha podido.
  const refreshPlot = useCallback(
    async (plotId: string) => {
      const saved = await getPlot(db, plotId);
      if (saved) setRuntime({ plots: { ...getRuntime().plots, [plotId]: saved } });
    },
    [db],
  );
  const onPlant = useCallback(
    async (plotId: string, cropId: string): Promise<string | null> => {
      if (!scene) return null;
      const r = await plantSeed(db, plotId, scene.id, cropId);
      await refreshPlot(plotId);
      return r.ok ? null : r.message;
    },
    [db, scene, refreshPlot],
  );
  const onHarvest = useCallback(
    async (plotId: string): Promise<string | null> => {
      if (!scene) return null;
      const r = await harvestCrop(db, plotId, scene.id);
      await refreshPlot(plotId);
      return r.ok ? null : r.message;
    },
    [db, scene, refreshPlot],
  );

  // Quitar el cultivo: la parcela vuelve a estar vacía y se guarda en el momento.
  const onRemove = useCallback(
    async (plotId: string) => {
      if (!scene) return;
      const plot = await removeCrop(db, plotId, scene.id);
      setRuntime({ plots: { ...getRuntime().plots, [plotId]: plot } });
    },
    [db, scene],
  );

  if (!world || !scene || !base || !shown) return null;

  const onArrive = () => {
    const rt = getRuntime();
    if (!rt.walker || !rt.world) return;
    const next = { ...rt.world, character: rt.walker.character };
    setRuntime({ world: next, active: rt.pending, pending: null });
    savePosition(true);
  };

  // La vista de la cámara se guarda al terminar cada gesto, con el resto del mundo.
  const onViewChange = (v: CameraView) => {
    const rt = getRuntime();
    if (!rt.world) return;
    const c = rt.walker?.character ?? rt.world.character;
    const next = { ...rt.world, camera: v };
    setRuntime({ world: next });
    lastSaved.current = { pos: c.position, at: Date.now() };
    saver.schedule({ ...next, character: c });
  };

  return (
    <>
      <GameCanvas>
        <SceneHost
          base={base}
          scene={shown}
          placed={scene}
          onArrive={onArrive}
          onMove={() => savePosition(false)}
          view={world.camera}
          onViewChange={onViewChange}
        />
        <PlotLabelTracker scene={shown} />
      </GameCanvas>
      <PlotLabels scene={shown} />
      <EditButton onStart={startEdit} />
      <EditBar base={base} onSave={saveEdit} onCancel={cancelEdit} />
      <PlotPanel scene={scene} onPlant={onPlant} onHarvest={onHarvest} onRemove={onRemove} onOpenShop={onOpenShop} />
    </>
  );
}
