// Monta el escenario actual: cámara, su parte visual, la superficie de toque, la marca del
// punto tocado y el personaje. Sin parte visual registrada, se ve un suelo neutro.
import { Suspense, useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Mesh, MeshBasicMaterial } from 'three';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { getCrop } from '../../core/game/catalog/crops';
import { nextChangeOf } from '../../core/game/crops';
import type { CameraView, Plot } from '../../core/game/types';
import { IsoCamera } from '../camera/IsoCamera';
import { isGesturing } from '../camera/gestures';
import { Character } from '../character/Character';
import { TestHooks } from '../engine/TestHooks';
import { useRuntime } from '../engine/runtime';
import { TapSurface } from '../interaction/TapSurface';
import { goTo } from '../interaction/controller';
import { EditLayer } from '../edit/EditLayer';
import { DecorLayer } from '../decor/DecorLayer';
import { InteractableTargets } from '../interaction/InteractableTargets';
import { sceneViewFor } from './registry';

/** Anillo que se desvanece donde se ha tocado (0,6 s; luego deja de dibujarse). */
function TapMarker() {
  const marker = useRuntime((s) => s.marker);
  const ref = useRef<Mesh>(null);
  const t = useRef({ stamp: -1, time: 0 });
  const invalidate = useThree((s) => s.invalidate);
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m || !marker) return;
    if (t.current.stamp !== marker.stamp) t.current = { stamp: marker.stamp, time: 0 };
    t.current.time += dt;
    const k = Math.min(1, t.current.time / 0.6);
    m.scale.setScalar(0.6 + k * 0.6);
    (m.material as MeshBasicMaterial).opacity = 0.8 * (1 - k);
    if (k < 1) invalidate();
  });
  if (!marker) return null;
  return (
    <mesh ref={ref} position={[marker.at.x, 0.02, marker.at.z]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[0.22, 0.3, 32]} />
      <meshBasicMaterial color="#fff6e5" transparent opacity={0.8} depthWrite={false} />
    </mesh>
  );
}

/**
 * Hora para dibujar los cultivos. No avanza cada segundo: solo se renueva en el momento exacto
 * en que algún cultivo cambia de etapa o madura, al plantar o quitar, y al volver a la app.
 * El crecimiento no depende de este aviso (se calcula siempre con la hora real); el aviso
 * solo sirve para volver a dibujar el jardín cuando hace falta.
 */
function useGrowthClock(plots: Record<string, Plot>): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [plots]);
  useEffect(() => {
    const next = nextChangeOf(Object.values(plots), getCrop, new Date(now));
    if (!next) return;
    const t = setTimeout(() => setNow(Date.now()), Math.max(0, next.getTime() - Date.now()) + 30);
    return () => clearTimeout(t);
  }, [plots, now]);
  return now;
}

export function SceneHost({
  base,
  scene,
  placed,
  onArrive,
  onMove,
  view,
  onViewChange,
  modelUrl,
}: {
  base: SceneDef; // la zona tal como está en el catálogo (sin distribución)
  scene: SceneDef; // con la distribución que se ve (en edición, el borrador)
  placed: SceneDef; // con la distribución guardada (por donde se camina)
  onArrive: () => void;
  onMove?: () => void;
  view?: CameraView;
  onViewChange?: (v: CameraView) => void;
  modelUrl?: string | null;
}) {
  const View = sceneViewFor(scene.id);
  const highlight = useRuntime((s) => s.active?.id ?? null);
  const plots = useRuntime((s) => s.plots);
  const now = useGrowthClock(plots);
  const editing = useRuntime((s) => s.edit !== null);
  const decor = useRuntime((s) => s.edit?.decor ?? s.decor);
  const tap = (p: { x: number; z: number }) => {
    if (!isGesturing() && !editing) goTo(placed, p);
  };
  return (
    <>
      <IsoCamera initial={view} onViewChange={onViewChange} />
      <TestHooks />
      {View ? (
        <Suspense fallback={null}>
          <View sceneId={scene.id} scene={scene} placed={placed} onTap={tap} highlight={editing ? null : highlight} plots={plots} now={now} />
        </Suspense>
      ) : (
        <>
          <hemisphereLight args={['#fff3dc', '#7d8f62', 0.9]} />
          <directionalLight position={[6, 12, 4]} intensity={1.6} color="#ffe2b8" />
          <mesh rotation-x={-Math.PI / 2}>
            <planeGeometry args={[scene.size, scene.size]} />
            <meshStandardMaterial color="#cfd8bd" />
          </mesh>
        </>
      )}
      <DecorLayer decor={decor} />
      {!editing && <InteractableTargets scene={scene} onTap={tap} />}
      <TapSurface size={scene.size} onTap={tap} />
      <TapMarker />
      <EditLayer base={base} />
      <Character modelUrl={modelUrl} onArrive={onArrive} onMove={onMove} />
    </>
  );
}
