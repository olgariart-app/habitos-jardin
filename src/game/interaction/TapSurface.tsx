// Superficie invisible que recoge los toques sobre el suelo del escenario. Usa «click»,
// que solo llega si el dedo se levanta casi en el mismo sitio; además se ignoran los toques
// durante un gesto de cámara (ver camera/gestures.ts).
import type { ThreeEvent } from '@react-three/fiber';
import type { Vec2 } from '../../core/game/types';

export function TapSurface({ size, onTap }: { size: number; onTap: (p: Vec2) => void }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} onClick={(e: ThreeEvent<MouseEvent>) => onTap({ x: e.point.x, z: e.point.z })}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  );
}
