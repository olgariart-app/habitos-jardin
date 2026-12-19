// Personaje: muestra el modelo (o una forma provisional mientras no hay modelo) y avanza
// por la ruta con el movimiento continuo de core/game/movement. Solo pide dibujar mientras
// camina; parado, la escena no gasta batería.
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import { step } from '../../core/game/movement';
import { useModel } from '../engine/assets';
import { getRuntime, setRuntime, useRuntime } from '../engine/runtime';

export function Character({
  modelUrl = null,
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
  const model = useModel(modelUrl);
  const walking = useRuntime((s) => !!s.walker?.path.length);
  const start = useRuntime((s) => s.world?.character);

  useFrame((_, dt) => {
    const g = ref.current;
    const rt = getRuntime();
    if (!g || !rt.walker) return;
    const r = step(rt.walker, dt);
    if (r.moving) {
      setRuntime({ walker: r.walker });
      phase.current += Math.min(dt, 0.1) * 14;
      if (r.arrived) onArrive?.();
      else {
        onMove?.();
        invalidate();
      } // siguiente fotograma solo mientras camina
    }
    const { position, facing } = r.walker.character;
    const bob = r.moving && !r.arrived ? Math.abs(Math.sin(phase.current)) * 0.07 : 0;
    g.position.set(position.x, bob, position.z);
    g.rotation.set(0, facing, 0);
  });

  useEffect(() => {
    if (walking) invalidate(); // arranca el dibujo al recibir una ruta nueva
  }, [walking, invalidate]);
  const p = start?.position ?? { x: 0, z: 0 };
  return (
    <group ref={ref} position={[p.x, 0, p.z]} rotation={[0, start?.facing ?? 0, 0]}>
      {model ? (
        <primitive object={model} />
      ) : (
        <mesh position={[0, 0.45, 0]} castShadow>
          <capsuleGeometry args={[0.22, 0.45, 4, 12]} />
          <meshStandardMaterial color="#c98b6b" />
        </mesh>
      )}
    </group>
  );
}
