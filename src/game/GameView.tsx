// Vista del juego (se carga de forma diferida desde src/game/index.ts). Carga el mundo
// guardado, monta el lienzo 3D y guarda la posición del personaje automáticamente:
// - mientras camina, como mucho cada 2 s y solo si se ha movido (iOS puede cerrar la app
//   sin avisar, así nunca se pierde más de un par de segundos de paseo);
// - al llegar a un sitio;
// - al salir de «Mi mundo» o pasar la app a segundo plano, si da tiempo.
// Se guarda la posición real en ese momento, nunca el destino al que se dirigía.
// Al desmontarse libera toda la memoria 3D.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getScene, type SceneDef } from '../core/game/catalog/scenes';
import { navGridFor } from '../core/game/navigation';
import type { CameraView, Vec2, WorldState } from '../core/game/types';
import { placeCharacter, shouldSavePosition } from '../core/game/world';
import { getDB } from '../data/db';
import { createAutosaver } from '../data/game/autosave';
import { loadWorld, saveWorld } from '../data/game/gameRepo';
import { GameCanvas } from './engine/GameCanvas';
import { getRuntime, resetRuntime, setRuntime } from './engine/runtime';
import { SceneHost } from './scenes/SceneHost';
import './scenes/registry'; // registra los escenarios (el jardín)

export default function GameView({ fallbackScene }: { fallbackScene?: SceneDef }) {
  const db = getDB();
  const [world, setWorld] = useState<WorldState | null>(null);
  const saver = useMemo(() => createAutosaver<WorldState>((w) => saveWorld(db, w)), [db]);
  const lastSaved = useRef<{ pos: Vec2 | null; at: number }>({ pos: null, at: 0 });

  /** Guarda la posición actual si hace falta. `now`: al salir, escribe sin esperar. */
  const savePosition = useMemo(
    () => (force: boolean, now = false) => {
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
    void loadWorld(db).then((saved) => {
      if (!alive) return;
      let w = saved;
      // Solo si la posición guardada ya no es válida (p. ej. el escenario cambió), se
      // recoloca en el punto libre más cercano. Si es válida no se toca.
      const sc = getScene(w.sceneId) ?? fallbackScene;
      if (sc) {
        const placed = placeCharacter(w.character, navGridFor(sc), sc.spawn);
        if (placed.moved) w = { ...w, character: placed.character };
      }
      lastSaved.current = { pos: saved.character.position, at: Date.now() };
      setRuntime({ world: w, walker: { character: w.character, path: [] } });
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

  const scene = world ? (getScene(world.sceneId) ?? fallbackScene) : undefined;
  if (!world || !scene) return null;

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
    <GameCanvas>
      <SceneHost scene={scene} onArrive={onArrive} onMove={() => savePosition(false)} view={world.camera} onViewChange={onViewChange} />
    </GameCanvas>
  );
}
