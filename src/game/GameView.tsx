// Vista del juego (se carga de forma diferida desde src/game/index.ts). Carga el mundo
// guardado, monta el lienzo 3D y guarda automáticamente: al llegar a un sitio, al pasar la
// app a segundo plano y al salir. Al desmontarse libera toda la memoria 3D.
import { useEffect, useMemo, useState } from 'react';
import { getScene, type SceneDef } from '../core/game/catalog/scenes';
import type { WorldState } from '../core/game/types';
import { getDB } from '../data/db';
import { createAutosaver } from '../data/game/autosave';
import { loadWorld, saveWorld } from '../data/game/gameRepo';
import { GameCanvas } from './engine/GameCanvas';
import { getRuntime, resetRuntime, setRuntime } from './engine/runtime';
import { SceneHost } from './scenes/SceneHost';

export default function GameView({ fallbackScene }: { fallbackScene?: SceneDef }) {
  const db = getDB();
  const [world, setWorld] = useState<WorldState | null>(null);
  const saver = useMemo(() => createAutosaver<WorldState>((w) => saveWorld(db, w)), [db]);

  useEffect(() => {
    let alive = true;
    void loadWorld(db).then((w) => {
      if (!alive) return;
      setRuntime({ world: w, walker: { character: w.character, path: [] } });
      setWorld(w);
    });
    const onHide = () => document.visibilityState === 'hidden' && void saver.flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onHide);
      void saver.flush();
      resetRuntime();
    };
  }, [db, saver]);

  const scene = world ? (getScene(world.sceneId) ?? fallbackScene) : undefined;
  if (!world || !scene) return null;

  const onArrive = () => {
    const rt = getRuntime();
    if (!rt.walker || !rt.world) return;
    const next = { ...rt.world, character: rt.walker.character };
    setRuntime({ world: next, active: rt.pending, pending: null });
    saver.schedule(next);
  };

  return (
    <GameCanvas>
      <SceneHost scene={scene} onArrive={onArrive} />
    </GameCanvas>
  );
}
