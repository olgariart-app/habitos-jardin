// Zonas invisibles para tocar puertas, escaleras, salidas, estaciones, el escaparate o una
// tienda (las parcelas tienen la suya en su escenario). Tocarlas lleva al personaje a su sitio
// de uso; al llegar se abre su panel. Solo datos de la ficha de la zona: sin modelos.
import type { ThreeEvent } from '@react-three/fiber';
import type { SceneDef } from '../../core/game/catalog/scenes';
import type { Vec2 } from '../../core/game/types';
import { isGesturing } from '../camera/gestures';

export function InteractableTargets({ scene, onTap }: { scene: SceneDef; onTap: (p: Vec2) => void }) {
  return (
    <group name="zonas-de-toque">
      {(scene.interactables ?? []).map((i) => {
        const h = i.height ?? 1;
        return (
          <mesh
            key={i.id}
            name={`toque-${i.id}`}
            position={[i.center.x, h / 2, i.center.z]}
            onClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation();
              if (!isGesturing()) onTap(i.center);
            }}
          >
            <boxGeometry args={[i.w + 0.2, h, i.d + 0.2]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        );
      })}
    </group>
  );
}
