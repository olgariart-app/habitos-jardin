// Parte visual del jardín: la misma de la prueba técnica validada en el iPhone (suelo,
// borde de tierra, camino, casa, plantas, parcelas y luces con sombras). Las posiciones
// salen de los datos de core/game/catalog/garden.ts.
import { memo } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { GARDEN_PLOTS, GARDEN_SIZE, HOUSE, PATH_SEGMENTS, PLANTS, type Plant } from '../../../core/game/catalog/garden';
import { isGesturing } from '../../camera/gestures';
import type { SceneViewProps } from '../registry';

const LEAF = ['#7f9f6a', '#6d8f5c', '#8faa74'];
const FLOWER = ['#e9a3a0', '#f1d28a', '#c9a9d6'];

function Lights() {
  return (
    <>
      <hemisphereLight args={['#fff3dc', '#7d8f62', 0.9]} />
      <directionalLight
        position={[6, 12, 4]}
        intensity={1.6}
        color="#ffe2b8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0005}
      />
    </>
  );
}

const Ground = memo(function Ground() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow name="suelo">
        <planeGeometry args={[GARDEN_SIZE, GARDEN_SIZE]} />
        <meshStandardMaterial color="#a9c08f" roughness={1} />
      </mesh>
      {/* Borde de tierra alrededor del jardín */}
      <mesh position={[0, -0.26, 0]} receiveShadow>
        <boxGeometry args={[GARDEN_SIZE + 0.4, 0.5, GARDEN_SIZE + 0.4]} />
        <meshStandardMaterial color="#9b7653" roughness={1} />
      </mesh>
      {PATH_SEGMENTS.map((s, i) => {
        const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z) + 1.1;
        const angle = Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z);
        return (
          <mesh key={i} position={[(s.from.x + s.to.x) / 2, 0.005, (s.from.z + s.to.z) / 2]} rotation={[-Math.PI / 2, 0, angle]} receiveShadow>
            <planeGeometry args={[1.1, len]} />
            <meshStandardMaterial color="#d9c29a" roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
});

const House = memo(function House() {
  const { center, w, d, height } = HOUSE;
  return (
    <group position={[center.x, 0, center.z]} name="casa">
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, height, d]} />
        <meshStandardMaterial color="#efe4d2" roughness={0.9} />
      </mesh>
      {/* Tejado a dos aguas */}
      <mesh position={[0, height + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[0.01, d * 0.78, 1.1, 4, 1]} />
        <meshStandardMaterial color="#b86b4b" roughness={0.8} />
      </mesh>
      {/* Puerta y ventanas mirando al jardín (+z) */}
      <mesh position={[0, 0.55, d / 2 + 0.01]}>
        <planeGeometry args={[0.6, 1.1]} />
        <meshStandardMaterial color="#8a5a3c" />
      </mesh>
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, 1.15, d / 2 + 0.01]}>
          <planeGeometry args={[0.55, 0.45]} />
          <meshStandardMaterial color="#9fc3cf" emissive="#f6dfa8" emissiveIntensity={0.25} />
        </mesh>
      ))}
      <mesh position={[w / 2 + 0.01, 1.15, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[0.55, 0.45]} />
        <meshStandardMaterial color="#9fc3cf" emissive="#f6dfa8" emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
});

function PlantMesh({ p }: { p: Plant }) {
  const leaf = LEAF[p.tint % LEAF.length];
  if (p.kind === 'arbol') {
    return (
      <group position={[p.center.x, 0, p.center.z]} scale={p.scale}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.14, 0.9, 8]} />
          <meshStandardMaterial color="#8a6446" roughness={1} />
        </mesh>
        <mesh position={[0, 1.25, 0]} castShadow>
          <icosahedronGeometry args={[0.65, 1]} />
          <meshStandardMaterial color={leaf} roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0.25, 1.65, 0.1]} castShadow>
          <icosahedronGeometry args={[0.4, 1]} />
          <meshStandardMaterial color={leaf} roughness={0.9} flatShading />
        </mesh>
      </group>
    );
  }
  if (p.kind === 'arbusto') {
    return (
      <mesh position={[p.center.x, 0.3 * p.scale, p.center.z]} scale={p.scale} castShadow>
        <icosahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial color={leaf} roughness={0.9} flatShading />
      </mesh>
    );
  }
  const petal = FLOWER[p.tint % FLOWER.length];
  return (
    <group position={[p.center.x, 0, p.center.z]}>
      {[
        [0, 0],
        [0.16, 0.1],
        [-0.12, 0.14],
        [0.05, -0.15],
      ].map(([dx, dz], i) => (
        <group key={i} position={[dx, 0, dz]}>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.2, 4]} />
            <meshStandardMaterial color="#5f7a4f" />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.06, 8, 6]} />
            <meshStandardMaterial color={petal} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const Plants = memo(function Plants() {
  return (
    <group name="plantas">
      {PLANTS.map((p, i) => (
        <PlantMesh key={i} p={p} />
      ))}
    </group>
  );
});

function Plots({ highlight, onTap }: { highlight: string | null; onTap: SceneViewProps['onTap'] }) {
  return (
    <group name="parcelas">
      {GARDEN_PLOTS.map((p) => {
        const on = highlight === p.id;
        return (
          <group key={p.id} position={[p.center.x, 0, p.center.z]} name={p.id}>
            <mesh
              position={[0, 0.09, 0]}
              castShadow
              receiveShadow
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                if (!isGesturing()) onTap(p.center);
              }}
            >
              <boxGeometry args={[p.size, 0.18, p.size]} />
              <meshStandardMaterial
                color={on ? '#9a5a3a' : '#7a5236'}
                emissive={on ? '#f2b27a' : '#000000'}
                emissiveIntensity={on ? 0.35 : 0}
                roughness={1}
              />
            </mesh>
            {/* Surcos */}
            {[-0.4, 0, 0.4].map((x) => (
              <mesh key={x} position={[x, 0.185, 0]} receiveShadow>
                <boxGeometry args={[0.16, 0.02, p.size - 0.2]} />
                <meshStandardMaterial color="#5e3e29" roughness={1} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

export default function GardenView({ onTap, highlight }: SceneViewProps) {
  return (
    <>
      <Lights />
      <Ground />
      <House />
      <Plants />
      <Plots highlight={highlight} onTap={onTap} />
    </>
  );
}
