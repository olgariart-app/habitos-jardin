// Mi mundo: el jardín 3D. El motor (Three.js) se descarga y arranca solo al abrir esta
// pantalla, y al salir de ella se libera toda su memoria.
import { Suspense, lazy } from 'react';
import { loadGameView } from '../../game';
import { ScreenHeader } from './Placeholders';

const GameView = lazy(loadGameView);

export function WorldScreen() {
  return (
    <>
      <ScreenHeader title="Mi mundo" />
      <div className="world-stage">
        <Suspense fallback={<p className="world-loading">Cargando tu jardín…</p>}>
          <GameView />
        </Suspense>
      </div>
    </>
  );
}
