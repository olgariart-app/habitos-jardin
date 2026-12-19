// Monta el escenario actual: luces, su parte visual (si ya existe), la superficie de toque
// y el personaje. Mientras un escenario no tenga parte visual, se ve solo un suelo neutro.
import { Suspense } from 'react';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { IsoCamera } from '../camera/IsoCamera';
import { Character } from '../character/Character';
import { TapSurface } from '../interaction/TapSurface';
import { goTo } from '../interaction/controller';
import { sceneViewFor } from './registry';

export function SceneHost({ scene, onArrive, onMove }: { scene: SceneDef; onArrive: () => void; onMove?: () => void }) {
  const View = sceneViewFor(scene.id);
  return (
    <>
      <IsoCamera sceneSize={scene.size} />
      <hemisphereLight args={['#fff3dc', '#7d8f62', 0.9]} />
      <directionalLight position={[6, 12, 4]} intensity={1.6} color="#ffe2b8" />
      {View ? (
        <Suspense fallback={null}>
          <View sceneId={scene.id} />
        </Suspense>
      ) : (
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[scene.size, scene.size]} />
          <meshStandardMaterial color="#cfd8bd" />
        </mesh>
      )}
      <TapSurface size={scene.size} onTap={(p) => goTo(scene, p)} />
      <Character onArrive={onArrive} onMove={onMove} />
    </>
  );
}
