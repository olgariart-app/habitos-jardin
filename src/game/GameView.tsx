// Vista del juego (se carga de forma diferida desde src/game/index.ts). Carga el mundo
// guardado, monta el lienzo 3D y guarda la posición del personaje automáticamente:
// - mientras camina, como mucho cada 2 s y solo si se ha movido (iOS puede cerrar la app
//   sin avisar, así nunca se pierde más de un par de segundos de paseo);
// - al llegar a un sitio;
// - al salir de «Mi mundo» o pasar la app a segundo plano, si da tiempo.
// Se guarda la posición real en ese momento, nunca el destino al que se dirigía.
// Al desmontarse libera toda la memoria 3D.
// Zonas: el jardín, el pueblo y las dos plantas de la casa son zonas independientes. Al pasar
// por una puerta, salida o escalera se guarda el mundo con la zona nueva, se descarga la parte
// 3D de la anterior y se carga la de la nueva (con un fundido suave).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getScene, type SceneDef } from '../core/game/catalog/scenes';
import { plotsOf } from '../core/game/crops';
import type { Interactable } from '../core/game/interactions';
import { applyLayout } from '../core/game/layout';
import { navGridFor } from '../core/game/navigation';
import type { CameraView, Vec2, WorldState } from '../core/game/types';
import { arrivalAt, placeCharacter, shouldSavePosition } from '../core/game/world';
import { getDB, type AppDB } from '../data/db';
import { createAutosaver } from '../data/game/autosave';
import { harvestCrop, plantSeed } from '../data/game/economyRepo';
import { getPlot, listPlots, loadWorld, removeCrop, saveWorld } from '../data/game/gameRepo';
import { loadLayout, saveLayout } from '../data/game/layoutRepo';
import { EditBar, EditButton } from './edit/EditBar';
import { GameCanvas } from './engine/GameCanvas';
import { PlotLabels, PlotLabelTracker } from './crops/PlotLabels';
import { InteractPanel } from './interaction/InteractPanel';
import { PlotPanel } from './interaction/PlotPanel';
import { getRuntime, resetRuntime, setRuntime, useRuntime } from './engine/runtime';
import { SceneHost } from './scenes/SceneHost';
import './scenes/registry'; // registra las zonas (jardín, pueblo, casa)

/** Lo guardado de una zona: parcelas y distribución (con su decoración). */
async function loadZone(db: AppDB, scene: SceneDef) {
  const plots = plotsOf(scene.plots, scene.id, await listPlots(db, scene.id).catch(() => []));
  const layout = await loadLayout(db, scene).catch(() => ({ items: {}, decor: [] }));
  return { plots, layout: layout.items, decor: layout.decor };
}

/** Vista de la cámara al llegar a una zona: centrada y con el zoom propio de la zona. */
const arrivalView = (scene: SceneDef): CameraView => ({ x: 0, z: scene.kindOf === 'interior' ? 0.2 : 0.6, zoom: scene.viewZoom ?? 1 });

const FADE_MS = 220;

export default function GameView({
  fallbackScene,
  onOpenShop,
  onOpenBazaar,
}: {
  fallbackScene?: SceneDef;
  onOpenShop?: () => void;
  onOpenBazaar?: () => void;
}) {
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
      const zone = sceneOf ? await loadZone(db, sceneOf) : { plots: {}, layout: {}, decor: [] };
      if (!alive) return;
      let w = saved;
      // Solo si la posición guardada ya no es válida (p. ej. el escenario cambió), se
      // recoloca en el punto libre más cercano. Si es válida no se toca.
      const sc = sceneOf ? applyLayout(sceneOf, zone.layout, zone.decor) : undefined;
      if (sc) {
        const placed = placeCharacter(w.character, navGridFor(sc), sc.spawn);
        if (placed.moved) w = { ...w, character: placed.character };
      }
      lastSaved.current = { pos: saved.character.position, at: Date.now() };
      setRuntime({ world: w, walker: { character: w.character, path: [] }, ...zone });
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
  const decor = useRuntime((s) => s.decor);
  const edit = useRuntime((s) => s.edit);
  const travelling = useRuntime((s) => s.travelling);
  const scene = base ? applyLayout(base, layout, decor) : undefined;
  const shown = base ? applyLayout(base, edit?.draft ?? layout, edit?.decor ?? decor) : undefined;

  // Pasar a otra zona: fundido, se guarda el mundo con la zona nueva y el personaje aparece
  // junto a la puerta o escalera por la que se llega. Lo guardado de cada zona no cambia.
  const travel = useCallback(
    async (target: Interactable) => {
      const rt = getRuntime();
      const link = target.kind !== 'plot' ? target.travel : undefined;
      const to = link ? getScene(link.sceneId) : undefined;
      if (!link || !to || !rt.world || rt.travelling) return;
      setRuntime({ travelling: true, active: null, pending: null, marker: null });
      const fade = new Promise((r) => setTimeout(r, FADE_MS));
      try {
        const zone = await loadZone(db, to);
        const moved = applyLayout(to, zone.layout, zone.decor);
        const arrive = arrivalAt(moved, link.arriveAt);
        const placed = placeCharacter(arrive, navGridFor(moved), moved.spawn).character;
        const next: WorldState = { ...rt.world, sceneId: to.id, character: placed, camera: arrivalView(to) };
        await saveWorld(db, next);
        await fade;
        lastSaved.current = { pos: placed.position, at: Date.now() };
        setRuntime({ world: next, walker: { character: placed, path: [] }, ...zone, edit: null });
        setWorld(next);
      } finally {
        setTimeout(() => setRuntime({ travelling: false }), 40);
      }
    },
    [db],
  );

  // Modo de edición: entrar (el personaje se para y se cierra el panel), cancelar (se vuelve a
  // la distribución guardada) y guardar (solo si es válida y hay unidades compradas de toda la
  // decoración; si el personaje ha quedado debajo de algo, pasa al sitio libre más cercano).
  const startEdit = useCallback(() => {
    const rt = getRuntime();
    const c = rt.walker?.character ?? rt.world?.character;
    setRuntime({
      edit: { draft: { ...rt.layout }, decor: rt.decor.map((d) => ({ ...d })), selected: null, dragging: false },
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
    const moved = applyLayout(base, rt.edit.draft, rt.edit.decor);
    const c = rt.walker?.character ?? rt.world.character;
    const placed = placeCharacter(c, navGridFor(moved), moved.spawn);
    const nextWorld = { ...rt.world, character: placed.character };
    const r = await saveLayout(db, base, { items: rt.edit.draft, decor: rt.edit.decor }, nextWorld);
    if (!r.ok) return r.problems[0]?.message ?? 'La distribución no es válida.';
    lastSaved.current = { pos: placed.character.position, at: Date.now() };
    setRuntime({ layout: r.layout.items, decor: r.layout.decor, edit: null, world: nextWorld, walker: { character: placed.character, path: [] } });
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

  const editable = !!base.decorZone || !!base.movables?.length;
  return (
    <>
      <GameCanvas>
        {/* Una zona nueva monta su propia escena (y la anterior se libera). */}
        <SceneHost
          key={base.id}
          base={base}
          scene={shown}
          placed={scene}
          onArrive={onArrive}
          onMove={() => savePosition(false)}
          view={world.camera}
          onViewChange={onViewChange}
        />
        {shown.plots.length > 0 && <PlotLabelTracker scene={shown} />}
      </GameCanvas>
      {shown.plots.length > 0 && <PlotLabels scene={shown} />}
      {editable && <EditButton base={base} onStart={startEdit} />}
      <EditBar base={base} onSave={saveEdit} onCancel={cancelEdit} />
      <PlotPanel scene={scene} onPlant={onPlant} onHarvest={onHarvest} onRemove={onRemove} onOpenShop={onOpenShop} />
      <InteractPanel scene={scene} onTravel={travel} onOpenBazaar={onOpenBazaar} />
      <div className={`travel-fade${travelling ? ' is-on' : ''}`} aria-hidden="true" />
    </>
  );
}
