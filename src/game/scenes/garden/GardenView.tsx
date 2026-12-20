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
import { CircleGeometry, Color, MeshStandardMaterial, PlaneGeometry, type Material, type Object3D } from 'three';
import { DECOR, DETAILS, GARDEN_PLOTS, GARDEN_SIZE, HOUSE, PATH_SEGMENTS, PLANTS, PLOT_D, PLOT_W } from '../../../core/game/catalog/garden';
import { isGesturing } from '../../camera/gestures';
import { getCrop } from '../../../core/game/catalog/crops';
import { plotGrowth } from '../../../core/game/crops';
import { CropPatch, createCropMaterial, createReadyMaterial } from '../../crops/CropPatch';
import { useModel } from '../../engine/assets';
import type { SceneViewProps } from '../registry';
import { Forest, forestPreview } from './Forest';
import { groupBy, Pieces, sampleMaterial, tiled, type Placement } from './pieces';

export const NATURE_MODEL_URL = `${import.meta.env.BASE_URL}models/naturaleza.glb`;
export const HOUSE_MODEL_URL = `${import.meta.env.BASE_URL}models/casa.glb`;

/** Metros que ocupa una repetición de la textura del césped y del camino. */
const GRASS_TILE = 2.6;
const PATH_TILE = 1.6;
const PATH_WIDTH = 1.1;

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

const Ground = memo(function Ground({ grass, path, island }: { grass: Material | null; path: Material | null; island: boolean }) {
  const geos = useMemo(() => {
    const size = GARDEN_SIZE + 0.4;
    const ground = tiled(new PlaneGeometry(size, size), size, size, GRASS_TILE);
    const segs = PATH_SEGMENTS.map((s) => {
      const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z);
      return {
        s,
        geo: tiled(new PlaneGeometry(PATH_WIDTH, len), PATH_WIDTH, len, PATH_TILE),
      };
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
      {island && (
        <>
          <mesh position={[0, -0.36, 0]}>
            <boxGeometry args={[GARDEN_SIZE + 0.4, 0.64, GARDEN_SIZE + 0.4]} />
            <meshStandardMaterial color="#8f633f" roughness={1} />
          </mesh>
          <mesh position={[0, -0.045, 0]}>
            <boxGeometry args={[GARDEN_SIZE + 0.46, 0.08, GARDEN_SIZE + 0.46]} />
            <meshStandardMaterial color="#7fae4c" roughness={1} />
          </mesh>
        </>
      )}
      {/* Camino de tierra con las uniones redondeadas. */}
      {geos.segs.map(({ s, geo }, i) => {
        const angle = Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z);
        return (
          <mesh
            key={i}
            geometry={geo}
            position={[(s.from.x + s.to.x) / 2, 0.006 + i * 0.001, (s.from.z + s.to.z) / 2]}
            rotation={[-Math.PI / 2, 0, angle]}
            receiveShadow
          >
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

// Colocación de cada pieza, calculada una vez a partir de los datos.
const NATURE_PLACEMENTS = groupBy([
  ...PLANTS.map((p) => ({
    piece: p.kind,
    at: { x: p.center.x, z: p.center.z, rot: p.rot, scale: p.scale },
  })),
  ...DECOR.filter((d) => d.kind === 'roca' || d.kind === 'roca-b').map((d) => ({
    piece: d.kind,
    at: { x: d.center.x, z: d.center.z, rot: d.rot, scale: d.scale },
  })),
  ...DETAILS.map((d) => ({
    piece: d.kind,
    at: { x: d.center.x, z: d.center.z, rot: d.rot, scale: d.scale },
  })),
]);

const HOUSE_PLACEMENTS = groupBy([
  { piece: 'casa', at: { x: HOUSE.center.x, z: HOUSE.center.z } },
  ...GARDEN_PLOTS.map((p) => ({
    piece: 'bancal',
    at: { x: p.center.x, z: p.center.z },
  })),
  ...DECOR.filter((d) => d.kind === 'farola' || d.kind === 'maceta').map((d) => ({
    piece: d.kind,
    at: { x: d.center.x, z: d.center.z, rot: d.rot, scale: d.scale },
  })),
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

// Dónde van las plantitas dentro de un bancal: tres por surco (relativo al centro).
const FURROWS = [-0.36, 0, 0.36];
const CROP_SPOTS = FURROWS.flatMap((x) => [-0.52, 0, 0.52].map((z) => ({ x, z })));
const FURROW_TOP = 0.19;
// Señal de plantación (estaca), en la esquina del fondo del bancal.
const MARKER_AT = { x: 0.48, z: -0.78 };

function Plots({
  highlight,
  onTap,
  soil,
  plots,
  now,
}: {
  highlight: string | null;
  onTap: SceneViewProps['onTap'];
  soil: Material | null;
  plots: SceneViewProps['plots'];
  now: number;
}) {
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
  const cropMaterial = useMemo(createCropMaterial, []);
  const readyMaterial = useMemo(createReadyMaterial, []);
  useEffect(
    () => () => {
      mats.off.dispose();
      mats.on.dispose();
    },
    [mats],
  );
  useEffect(
    () => () => {
      cropMaterial.dispose();
      readyMaterial.dispose();
    },
    [cropMaterial, readyMaterial],
  );
  return (
    <group name="parcelas">
      {GARDEN_PLOTS.map((p) => {
        const on = highlight === p.id;
        return (
          <group key={p.id} position={[p.center.x, 0, p.center.z]} name={p.id}>
            <mesh position={[0, 0.08, 0]} receiveShadow material={on ? mats.on : mats.off}>
              <boxGeometry args={[w, 0.16, d]} />
            </mesh>
            {/* Zona de toque invisible, algo mayor que el bancal y con la altura de lo plantado:
                tocar el borde o las hojas también elige la parcela. */}
            <mesh
              position={[0, 0.45, 0]}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                if (!isGesturing()) onTap(p.center);
              }}
            >
              <boxGeometry args={[PLOT_W + 0.3, 0.9, PLOT_D + 0.3]} />
              <meshBasicMaterial visible={false} />
            </mesh>
            {/* Surcos */}
            {FURROWS.map((x) => (
              <mesh key={x} position={[x, 0.17, 0]} receiveShadow material={on ? mats.on : mats.off}>
                <boxGeometry args={[0.18, 0.04, d - 0.2]} />
              </mesh>
            ))}
            {/* Lo plantado (según el estado guardado de la parcela) */}
            {(() => {
              const plot = plots[p.id];
              const crop = plot?.cropId ? getCrop(plot.cropId) : undefined;
              const g = plot && crop ? plotGrowth(plot, crop, new Date(now)) : null;
              if (!plot?.cropId) return null;
              return (
                <CropPatch
                  cropId={plot.cropId}
                  stageId={g?.stageId ?? 'brote'}
                  ready={!!g?.ready}
                  spots={CROP_SPOTS}
                  markerAt={MARKER_AT}
                  y={FURROW_TOP}
                  material={cropMaterial}
                  readyMaterial={readyMaterial}
                />
              );
            })()}
          </group>
        );
      })}
    </group>
  );
}

export default function GardenView({ onTap, highlight, plots, now }: SceneViewProps) {
  const nature = useModel(NATURE_MODEL_URL);
  const house = useModel(HOUSE_MODEL_URL);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (nature || house) invalidate();
  }, [nature, house, invalidate]);
  const grass = useMemo(() => sampleMaterial(house, 'muestra-cesped'), [house]);
  const forest = useMemo(forestPreview, []);
  const path = useMemo(() => sampleMaterial(house, 'muestra-camino'), [house]);
  return (
    <>
      <Lights />
      <Ground grass={grass} path={path} island={!forest} />
      {forest && <Forest lib={nature} grass={grass} />}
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
      <Plots highlight={highlight} onTap={onTap} soil={path} plots={plots} now={now} />
    </>
  );
}
