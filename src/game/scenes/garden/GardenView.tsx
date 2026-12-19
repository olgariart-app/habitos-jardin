// Parte visual del jardín, con la dirección artística aprobada (cozy, suave y orgánica):
// - naturaleza.glb: árboles, arbustos, flores, hierba y piedras (Quaternius, CC0, preparados
//   con tools/build-nature-glb.mjs).
// - casa.glb: la casa, el borde de los bancales, la farola, la maceta y los materiales del
//   césped y del camino (modelados en Blender con tools/blender/make_house.py).
// Cada pieza se coloca por su nombre según los datos de core/game/catalog/garden.ts, y las
// repetidas se dibujan de una vez (InstancedMesh). El suelo, el camino y la tierra de las
// parcelas son superficies simples dibujadas aquí con los materiales de casa.glb.
import { memo, useEffect, useMemo } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import {
  BufferGeometry,
  CircleGeometry,
  Color,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderChunk,
  Vector3,
  type Material,
  type Mesh,
  type Object3D,
} from 'three';
import {
  DECOR,
  DETAILS,
  GARDEN_PLOTS,
  GARDEN_SIZE,
  HOUSE,
  PATH_SEGMENTS,
  PLANTS,
  PLOT_D,
  PLOT_W,
} from '../../../core/game/catalog/garden';
import { isGesturing } from '../../camera/gestures';
import { useModel } from '../../engine/assets';
import type { SceneViewProps } from '../registry';

export const NATURE_MODEL_URL = `${import.meta.env.BASE_URL}models/naturaleza.glb`;
export const HOUSE_MODEL_URL = `${import.meta.env.BASE_URL}models/casa.glb`;

/** Metros que ocupa una repetición de la textura del césped y del camino. */
const GRASS_TILE = 2.6;
const PATH_TILE = 1.6;
const PATH_WIDTH = 1.1;

type Placement = { x: number; z: number; rot?: number; scale?: number };

function Lights() {
  return (
    <>
      <hemisphereLight args={['#fff3dc', '#7d8f62', 1.0]} />
      <directionalLight
        position={[6, 12, 4]}
        intensity={1.5}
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

/** Material de una pieza de muestra de casa.glb (césped o camino), o null si falta. */
function sampleMaterial(lib: Object3D | null, name: string): Material | null {
  let m: Material | null = null;
  lib?.getObjectByName(name)?.traverse((o) => {
    if ((o as Mesh).isMesh && !m) m = (o as Mesh).material as Material;
  });
  return m;
}

/** Escala las coordenadas de textura para que la textura se repita cada `tile` metros. */
function tiled<T extends BufferGeometry>(g: T, sx: number, sy: number, tile: number): T {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * sx) / tile, (uv.getY(i) * sy) / tile);
  return g;
}

const Ground = memo(function Ground({ grass, path }: { grass: Material | null; path: Material | null }) {
  const geos = useMemo(() => {
    const size = GARDEN_SIZE + 0.4;
    const ground = tiled(new PlaneGeometry(size, size), size, size, GRASS_TILE);
    const segs = PATH_SEGMENTS.map((s) => {
      const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z);
      return { s, geo: tiled(new PlaneGeometry(PATH_WIDTH, len), PATH_WIDTH, len, PATH_TILE) };
    });
    const joint = tiled(new CircleGeometry(PATH_WIDTH / 2, 24), PATH_WIDTH, PATH_WIDTH, PATH_TILE);
    return { ground, segs, joint };
  }, []);
  useEffect(
    () => () => {
      geos.ground.dispose();
      geos.joint.dispose();
      geos.segs.forEach((s) => s.geo.dispose());
    },
    [geos],
  );
  const grassMat = grass ? <primitive object={grass} attach="material" dispose={null} /> : <meshStandardMaterial color="#9cc96b" roughness={1} />;
  const pathMat = () => (path ? <primitive object={path} attach="material" dispose={null} /> : <meshStandardMaterial color="#dcbf8f" roughness={1} />);
  return (
    <group>
      {/* Césped con un borde de tierra por debajo, como una isla. */}
      <mesh geometry={geos.ground} rotation-x={-Math.PI / 2} receiveShadow name="suelo">
        {grassMat}
      </mesh>
      <mesh position={[0, -0.36, 0]}>
        <boxGeometry args={[GARDEN_SIZE + 0.4, 0.64, GARDEN_SIZE + 0.4]} />
        <meshStandardMaterial color="#8f633f" roughness={1} />
      </mesh>
      <mesh position={[0, -0.045, 0]}>
        <boxGeometry args={[GARDEN_SIZE + 0.46, 0.08, GARDEN_SIZE + 0.46]} />
        <meshStandardMaterial color="#7fae4c" roughness={1} />
      </mesh>
      {/* Camino de tierra con las uniones redondeadas. */}
      {geos.segs.map(({ s, geo }, i) => {
        const angle = Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z);
        return (
          <mesh key={i} geometry={geo} position={[(s.from.x + s.to.x) / 2, 0.006 + i * 0.001, (s.from.z + s.to.z) / 2]} rotation={[-Math.PI / 2, 0, angle]} receiveShadow>
            {pathMat()}
          </mesh>
        );
      })}
      {PATH_SEGMENTS.flatMap((s) => [s.from, s.to])
        .filter((p) => Math.abs(p.z) < GARDEN_SIZE / 2 - 0.5)
        .map((p, i) => (
          <mesh key={`u${i}`} geometry={geos.joint} position={[p.x, 0.01, p.z]} rotation-x={-Math.PI / 2} receiveShadow>
            {pathMat()}
          </mesh>
        ))}
    </group>
  );
});

// Hojas: el paquete de vegetación las ilumina como un volumen (normales hacia fuera). Three
// invierte la normal en la cara de atrás de las hojas de doble cara; aquí se evita para que
// las copas no se vean oscuras y con «ruido».
const FOLIAGE_PATCHED = new WeakSet<Material>();
function patchFoliage(m: Material) {
  if (FOLIAGE_PATCHED.has(m) || !m.name.startsWith('hojas-')) return;
  FOLIAGE_PATCHED.add(m);
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''),
    );
  };
  m.customProgramCacheKey = () => 'hojas';
  m.needsUpdate = true;
}

const tmp = { m: new Matrix4(), q: new Quaternion(), e: new Euler(), p: new Vector3(), s: new Vector3() };

/** Dibuja una pieza de una biblioteca en varios sitios con una sola llamada por material. */
function Pieces({ lib, name, items, shadow = true }: { lib: Object3D; name: string; items: Placement[]; shadow?: boolean }) {
  const meshes = useMemo(() => {
    const src = lib.getObjectByName(name);
    if (!src || !items.length) return [];
    const out: InstancedMesh[] = [];
    // Las piezas están en el origen de su biblioteca; se conserva su propia transformación
    // (escala, compresión), solo se quita la de la raíz de la biblioteca.
    src.updateWorldMatrix(true, true);
    const toPiece = new Matrix4().copy(src.parent?.matrixWorld ?? new Matrix4()).invert();
    src.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const local = new Matrix4().multiplyMatrices(toPiece, m.matrixWorld); // forma dentro de la pieza
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) patchFoliage(mat);
      const im = new InstancedMesh(m.geometry, m.material, items.length);
      im.name = name;
      items.forEach((it, i) => {
        const sc = it.scale ?? 1;
        tmp.m.compose(tmp.p.set(it.x, 0, it.z), tmp.q.setFromEuler(tmp.e.set(0, it.rot ?? 0, 0)), tmp.s.set(sc, sc, sc));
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
function groupBy(list: { piece: string; at: Placement }[]): [string, Placement[]][] {
  const map = new Map<string, Placement[]>();
  for (const { piece, at } of list) {
    if (!map.has(piece)) map.set(piece, []);
    map.get(piece)!.push(at);
  }
  return [...map];
}

const NATURE_PLACEMENTS = groupBy([
  ...PLANTS.map((p) => ({ piece: p.kind, at: { x: p.center.x, z: p.center.z, rot: p.rot, scale: p.scale } })),
  ...DECOR.filter((d) => d.kind === 'roca' || d.kind === 'roca-b').map((d) => ({ piece: d.kind, at: { x: d.center.x, z: d.center.z, rot: d.rot, scale: d.scale } })),
  ...DETAILS.map((d) => ({ piece: d.kind, at: { x: d.center.x, z: d.center.z, rot: d.rot, scale: d.scale } })),
]);

const HOUSE_PLACEMENTS = groupBy([
  { piece: 'casa', at: { x: HOUSE.center.x, z: HOUSE.center.z } },
  ...GARDEN_PLOTS.map((p) => ({ piece: 'bancal', at: { x: p.center.x, z: p.center.z } })),
  ...DECOR.filter((d) => d.kind === 'farola' || d.kind === 'maceta').map((d) => ({ piece: d.kind, at: { x: d.center.x, z: d.center.z, rot: d.rot, scale: d.scale } })),
]);

// Piezas pequeñas que no proyectan sombra (se ahorra trabajo en el móvil).
const NO_SHADOW = new Set(['hierba', 'hierba-alta', 'guijarro-1', 'guijarro-2', 'guijarro-3', 'trebol', 'planta']);

function Library({ lib, placements }: { lib: Object3D; placements: [string, Placement[]][] }) {
  return (
    <>
      {placements.map(([piece, items]) => (
        <Pieces key={piece} lib={lib} name={piece} items={items} shadow={!NO_SHADOW.has(piece)} />
      ))}
    </>
  );
}

function Plots({ highlight, onTap, soil }: { highlight: string | null; onTap: SceneViewProps['onTap']; soil: Material | null }) {
  const w = PLOT_W - 0.2;
  const d = PLOT_D - 0.2;
  // Tierra de los bancales: la textura del camino, más oscura. Una copia por estado (normal
  // y resaltado) que se libera al salir; la textura es la del modelo compartido.
  const mats = useMemo(() => {
    const make = (on: boolean) => {
      const base = soil as MeshStandardMaterial | null;
      const m = base?.isMeshStandardMaterial ? base.clone() : new MeshStandardMaterial({ roughness: 1 });
      m.color = new Color(on ? '#b0714a' : '#7a523a');
      m.emissive = new Color(on ? '#f2b27a' : '#000000');
      m.emissiveIntensity = on ? 0.3 : 0;
      return m;
    };
    return { off: make(false), on: make(true) };
  }, [soil]);
  useEffect(
    () => () => {
      mats.off.dispose();
      mats.on.dispose();
    },
    [mats],
  );
  return (
    <group name="parcelas">
      {GARDEN_PLOTS.map((p) => {
        const on = highlight === p.id;
        return (
          <group key={p.id} position={[p.center.x, 0, p.center.z]} name={p.id}>
            <mesh
              position={[0, 0.08, 0]}
              receiveShadow
              material={on ? mats.on : mats.off}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                if (!isGesturing()) onTap(p.center);
              }}
            >
              <boxGeometry args={[w, 0.16, d]} />
            </mesh>
            {/* Surcos */}
            {[-0.36, 0, 0.36].map((x) => (
              <mesh key={x} position={[x, 0.17, 0]} receiveShadow material={on ? mats.on : mats.off}>
                <boxGeometry args={[0.18, 0.04, d - 0.2]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

export default function GardenView({ onTap, highlight }: SceneViewProps) {
  const nature = useModel(NATURE_MODEL_URL);
  const house = useModel(HOUSE_MODEL_URL);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (nature || house) invalidate();
  }, [nature, house, invalidate]);
  const grass = useMemo(() => sampleMaterial(house, 'muestra-cesped'), [house]);
  const path = useMemo(() => sampleMaterial(house, 'muestra-camino'), [house]);
  return (
    <>
      <Lights />
      <Ground grass={grass} path={path} />
      {nature && (
        <group name="naturaleza">
          <Library lib={nature} placements={NATURE_PLACEMENTS} />
        </group>
      )}
      {house && (
        <group name="casa-y-objetos">
          <Library lib={house} placements={HOUSE_PLACEMENTS} />
        </group>
      )}
      <Plots highlight={highlight} onTap={onTap} soil={path} />
    </>
  );
}
