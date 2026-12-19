// Personaje: el modelo provisional de la prueba técnica (o una forma provisional mientras
// carga) que avanza por la ruta con el movimiento continuo de core/game/movement, con el
// mismo balanceo al caminar. Solo pide dibujar mientras camina; parado, la escena no gasta.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { step } from '../../core/game/movement';
import { useModel } from '../engine/assets';
import { getRuntime, setRuntime, useRuntime } from '../engine/runtime';

/** Personaje provisional. Cambiar de personaje = cambiar este archivo; el estado no cambia. */
export const CHARACTER_MODEL_URL = `${import.meta.env.BASE_URL}models/personaje.glb`;

export function Character({
  modelUrl = CHARACTER_MODEL_URL,
  onArrive,
  onMove,
}: {
  modelUrl?: string | null;
  onArrive?: () => void;
  onMove?: () => void; // en cada paso mientras camina (quien lo recibe decide si guarda)
}) {
  const ref = useRef<Group>(null);
  const phase = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  const loaded = useModel(modelUrl);
  const model = useMemo(() => {
    loaded?.traverse((o) => {
      if ((o as Mesh).isMesh) o.castShadow = true;
    });
    return loaded;
  }, [loaded]);
  const walking = useRuntime((s) => !!s.walker?.path.length);
  const start = useRuntime((s) => s.world?.character);

  useEffect(() => {
    if (walking) invalidate(); // arranca el dibujo al recibir una ruta nueva
  }, [walking, invalidate]);
  useEffect(() => {
    if (model) invalidate();
  }, [model, invalidate]);

  useFrame((_, dt) => {
    const g = ref.current;
    const rt = getRuntime();
    if (!g || !rt.walker) return;
    const r = step(rt.walker, dt);
    const moving = r.moving && !r.arrived;
    if (r.moving) {
      setRuntime({ walker: r.walker });
      phase.current += Math.min(dt, 0.1) * 14;
      if (r.arrived) onArrive?.();
      else {
        onMove?.();
        invalidate(); // siguiente fotograma solo mientras camina
      }
    }
    const { position, facing } = r.walker.character;
    const bob = moving ? Math.abs(Math.sin(phase.current)) * 0.07 : 0;
    g.position.set(position.x, bob, position.z);
    g.rotation.set(0, facing, moving ? Math.sin(phase.current) * 0.06 : 0);
  });

  const p = start?.position ?? { x: 0, z: 0 };
  return (
    <group ref={ref} position={[p.x, 0, p.z]} rotation={[0, start?.facing ?? 0, 0]} name="personaje">
      {model ? (
        <primitive object={model} />
      ) : (
        <mesh position={[0, 0.45, 0]} castShadow>
          <capsuleGeometry args={[0.22, 0.45, 4, 12]} />
          <meshStandardMaterial color="#c98b6b" />
        </mesh>
      )}
      {/* Sombra de contacto suave */}
      <mesh position={[0, 0.011, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.28, 24]} />
        <meshBasicMaterial color="#3b3326" transparent opacity={0.25} depthWrite={false} />
      </mesh>
    </group>
  );
}
