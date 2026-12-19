// Laboratorio del motor del juego, SOLO para desarrollo (`npm run dev` → /lab.html).
// No se incluye en la app publicada: monta el juego fuera de la app para probarlo aislado.
import { StrictMode, Suspense, lazy, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadGameView } from '../index';

const GameView = lazy(loadGameView);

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
