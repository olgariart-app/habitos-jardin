// Laboratorio del motor del juego, SOLO para desarrollo (`npm run dev` → /lab.html).
// No se incluye en la app publicada. Sirve para probar el motor con un escenario de prueba
// sin construir todavía el jardín: carga diferida, tocar y caminar, guardado y liberación.
import { StrictMode, Suspense, lazy, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerScene, type SceneDef } from '../../core/game/catalog/scenes';
import { getRuntime } from '../engine/runtime';
import { loadGameView } from '../index';

const TEST_SCENE: SceneDef = {
  id: 'jardin', // usa el id por defecto para probar el guardado del mundo
  name: 'Escenario de prueba',
  size: 10,
  walkLimit: 4.6,
  cell: 0.25,
  spawn: { x: -3, z: 0 },
  obstacles: [{ kind: 'rect', id: 'muro', center: { x: 0, z: 0 }, w: 1, d: 6 }],
  plots: [{ id: 'parcela-prueba', center: { x: 3, z: 3 }, size: 1.2 }],
};
registerScene(TEST_SCENE);

const GameView = lazy(loadGameView);

(window as unknown as { __lab: unknown }).__lab = {
  runtime: () => getRuntime(),
  // Se importa al pedirlo, para no descargar Three.js antes de entrar al mundo.
  models: async () => (await import('../engine/assets')).loadedModelCount(),
  scene: TEST_SCENE,
};

function Lab() {
  const [on, setOn] = useState(false);
  return (
    <>
      <div className="bar">
        <button onClick={() => setOn(!on)}>{on ? 'Salir del mundo' : 'Entrar al mundo'}</button>
      </div>
      {on && (
        <div className="stage">
          <Suspense fallback={<p>Cargando…</p>}>
            <GameView />
          </Suspense>
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Lab />
  </StrictMode>,
);
