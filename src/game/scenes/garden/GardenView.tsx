// Parte visual del jardín, con el estilo acogedor aprobado: casa de campo, árboles, pinos,
// arbustos, flores, rocas, valla, farolas y bancales salen de una biblioteca de piezas GLB
// (public/models/jardin.glb, generada con tools/make-garden-glb.mjs). Las piezas repetidas se
// dibujan de una vez (InstancedMesh). El suelo, el camino y la tierra de las parcelas se
// dibujan aquí porque son superficies simples (y la tierra se resalta al llegar).
// Las posiciones salen de los datos de core/game/catalog/garden.ts.
import { memo, useEffect, useMemo } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type Mesh, type Object3D } from 'three';
import {
  DECOR,
  FENCE,
  GARDEN_PLOTS,
  GARDEN_SIZE,
  GATE,
  HOUSE,
  PATH_SEGMENTS,
  PLANTS,
  PLOT_D,
  PLOT_W,
} from '../../../core/game/catalog/garden';
import { isGesturing } from '../../camera/gestures';
import { useModel } from '../../engine/assets';
import type { SceneViewProps } from '../registry';

export const GARDEN_MODEL_URL = `${import.meta.env.BASE_URL}models/jardin.glb`;

const GRASS = '#9cc96b';
const GRASS_PATCH = '#8fbf60';
const PATH = '#dcbf8f';
const SOIL = '#6f4a33';
const SOIL_ON = '#9a5a3a';

type Placement = { x: number; z: number; rot?: number; scale?: number; sx?: number };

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

// Manchas de césped algo más oscuro, para que el suelo no sea plano.
const PATCHES: [number, number, number][] = [
  [-1.2, -0.6, 1.1],
  [3.2, -3.6, 1.3],
  [-5.2, 4.6, 0.9],
  [5.4, 0.2, 0.8],
  [0.8, 6.0, 1.0],
  [-2.0, -5.2, 0.8],
];

const Ground = memo(function Ground() {
  return (
    <group>
      {/* Césped con un borde de tierra por debajo, como una isla. */}
      <mesh position={[0, -0.07, 0]} receiveShadow name="suelo">
        <boxGeometry args={[GARDEN_SIZE + 0.4, 0.14, GARDEN_SIZE + 0.4]} />
        <meshStandardMaterial color={GRASS} roughness={1} />
      </mesh>
      <mesh position={[0, -0.4, 0]}>
        <boxGeometry args={[GARDEN_SIZE + 0.25, 0.52, GARDEN_SIZE + 0.25]} />
        <meshStandardMaterial color="#a0704a" roughness={1} />
      </mesh>
      {PATCHES.map(([x, z, r], i) => (
        <mesh key={i} position={[x, 0.002, z]} rotation-x={-Math.PI / 2} receiveShadow>
          <circleGeometry args={[r, 20]} />
          <meshStandardMaterial color={GRASS_PATCH} roughness={1} />
        </mesh>
      ))}
      {/* Camino de tierra con las uniones redondeadas. */}
      {PATH_SEGMENTS.map((s, i) => {
        const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z);
        const angle = Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z);
        return (
          <mesh key={i} position={[(s.from.x + s.to.x) / 2, 0.005, (s.from.z + s.to.z) / 2]} rotation={[-Math.PI / 2, 0, angle]} receiveShadow>
            <planeGeometry args={[1.1, len]} />
            <meshStandardMaterial color={PATH} roughness={1} />
          </mesh>
        );
      })}
      {PATH_SEGMENTS.flatMap((s) => [s.from, s.to]).map((p, i) => (
        <mesh key={`u${i}`} position={[p.x, 0.006, p.z]} rotation-x={-Math.PI / 2} receiveShadow>
          <circleGeometry args={[0.55, 20]} />
          <meshStandardMaterial color={PATH} roughness={1} />
        </mesh>
      ))}
    </group>
  );
});

const tmp = { m: new Matrix4(), q: new Quaternion(), e: new Euler(), p: new Vector3(), s: new Vector3() };

/** Dibuja una pieza de la biblioteca en varios sitios con una sola llamada por material. */
function Pieces({ lib, name, items, shadow = true }: { lib: Object3D; name: string; items: Placement[]; shadow?: boolean }) {
  const meshes = useMemo(() => {
    const src = lib.getObjectByName(name);
    if (!src || !items.length) return [];
    const out: InstancedMesh[] = [];
    src.updateMatrixWorld(true);
    const toPiece = new Matrix4().copy(src.matrixWorld).invert();
    src.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const local = new Matrix4().multiplyMatrices(toPiece, m.matrixWorld); // forma dentro de la pieza
      const im = new InstancedMesh(m.geometry, m.material, items.length);
      im.name = `${name}`;
      items.forEach((it, i) => {
        const sc = it.scale ?? 1;
        tmp.m.compose(
          tmp.p.set(it.x, 0, it.z),
          tmp.q.setFromEuler(tmp.e.set(0, it.rot ?? 0, 0)),
          tmp.s.set(sc * (it.sx ?? 1), sc, sc),
        );
        tmp.m.multiply(local);
        im.setMatrixAt(i, tmp.m);
      });
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = shadow;
      im.computeBoundingSphere();
      out.push(im);
    });
    return out;
  }, [lib, name, items, shadow]);
  return (
    <>
      {meshes.map((m, i) => (
        // La geometría y los materiales son del modelo compartido: los libera assets.ts.
        <primitive key={i} object={m} dispose={null} />
      ))}
    </>
  );
}

// Colocación de cada pieza, calculada una vez a partir de los datos.
const PLANT_PIECE = (kind: string, tint: number) => (kind === 'flor' ? `flores-${tint % 3}` : kind);

function groupBy(list: { piece: string; at: Placement }[]): Map<string, Placement[]> {
  const map = new Map<string, Placement[]>();
  for (const { piece, at } of list) {
    if (!map.has(piece)) map.set(piece, []);
    map.get(piece)!.push(at);
  }
  return map;
}

const PLACEMENTS = (() => {
  const list: { piece: string; at: Placement }[] = [];
  list.push({ piece: 'casa', at: { x: HOUSE.center.x, z: HOUSE.center.z } });
  for (const p of PLANTS) list.push({ piece: PLANT_PIECE(p.kind, p.tint), at: { x: p.center.x, z: p.center.z, rot: p.rot, scale: p.scale } });
  for (const d of DECOR) list.push({ piece: d.kind, at: { x: d.center.x, z: d.center.z, rot: d.rot, scale: d.scale } });
  for (const p of GARDEN_PLOTS) list.push({ piece: 'bancal', at: { x: p.center.x, z: p.center.z } });
  // Valla: tramos de 1 m aprox. a lo largo de cada segmento, con un poste al final.
  for (const f of FENCE) {
    const dx = f.to.x - f.from.x;
    const dz = f.to.z - f.from.z;
    const len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.round(len));
    const rot = -Math.atan2(dz, dx);
    for (let i = 0; i < n; i++) list.push({ piece: 'valla', at: { x: f.from.x + (dx * i) / n, z: f.from.z + (dz * i) / n, rot, sx: len / n } });
    list.push({ piece: 'poste', at: { x: f.to.x, z: f.to.z, rot } });
  }
  list.push({ piece: 'portillo', at: { x: GATE.center.x, z: GATE.center.z, scale: GATE.width / 1.5 } });
  // Losas sobre el camino, alternando a un lado y a otro.
  let k = 0;
  for (const s of PATH_SEGMENTS) {
    const dx = s.to.x - s.from.x;
    const dz = s.to.z - s.from.z;
    const len = Math.hypot(dx, dz);
    const steps = Math.floor(len / 0.8);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const side = (k++ % 2 ? 1 : -1) * 0.16;
      list.push({
        piece: 'losa',
        at: { x: s.from.x + dx * t + (-dz / len) * side, z: s.from.z + dz * t + (dx / len) * side, rot: k * 1.7 },
      });
    }
  }
  return groupBy(list);
})();

// Piezas pequeñas que no proyectan sombra (se ahorra trabajo en el móvil).
const NO_SHADOW = new Set(['losa', 'flores-0', 'flores-1', 'flores-2']);

const Scenery = memo(function Scenery() {
  const lib = useModel(GARDEN_MODEL_URL);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (lib) invalidate();
  }, [lib, invalidate]);
  if (!lib) return null;
  return (
    <group name="decorado">
      {[...PLACEMENTS].map(([piece, items]) => (
        <Pieces key={piece} lib={lib} name={piece} items={items} shadow={!NO_SHADOW.has(piece)} />
      ))}
    </group>
  );
});

function Plots({ highlight, onTap }: { highlight: string | null; onTap: SceneViewProps['onTap'] }) {
  const w = PLOT_W - 0.2;
  const d = PLOT_D - 0.2;
  return (
    <group name="parcelas">
      {GARDEN_PLOTS.map((p) => {
        const on = highlight === p.id;
        return (
          <group key={p.id} position={[p.center.x, 0, p.center.z]} name={p.id}>
            <mesh
              position={[0, 0.08, 0]}
              receiveShadow
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                if (!isGesturing()) onTap(p.center);
              }}
            >
              <boxGeometry args={[w, 0.16, d]} />
              <meshStandardMaterial
                color={on ? SOIL_ON : SOIL}
                emissive={on ? '#f2b27a' : '#000000'}
                emissiveIntensity={on ? 0.35 : 0}
                roughness={1}
              />
            </mesh>
            {/* Surcos */}
            {[-0.36, 0, 0.36].map((x) => (
              <mesh key={x} position={[x, 0.17, 0]} receiveShadow>
                <boxGeometry args={[0.16, 0.03, d - 0.2]} />
                <meshStandardMaterial color="#583826" roughness={1} />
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
      <Scenery />
      <Plots highlight={highlight} onTap={onTap} />
    </>
  );
}
