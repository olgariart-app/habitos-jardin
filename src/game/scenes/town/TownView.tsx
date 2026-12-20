// Parte visual del pueblo: césped, un camino hasta el bazar, el bazar (formas sencillas con
// toldo de rayas), árboles y flores de naturaleza.glb, y bancos y faroles. Misma luz del día y
// la noche que el jardín. Pequeño a propósito: el pueblo crecerá más adelante.
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { BAZAAR_BUILDING, TOWN_PROPS, TOWN_SIZE } from '../../../core/game/catalog/town';
import { DecorModel } from '../../decor/DecorModel';
import { useModel } from '../../engine/assets';
import { useDaylight } from '../../engine/useDaylight';
import { Pieces, sampleMaterial } from '../garden/pieces';
import { HOUSE_MODEL_URL, NATURE_MODEL_URL } from '../garden/urls';
import { Box } from '../interior/furniture';
import type { SceneViewProps } from '../registry';
import { SkyLights } from '../sky';

const PIECE: Record<string, string> = { arbol: 'arbol', pino: 'pino', arbusto: 'arbusto', flores: 'flores-b' };

function Bazaar() {
  const { center, w, d } = BAZAAR_BUILDING;
  const stripes = 7;
  return (
    <group position={[center.x, 0, center.z]} name="bazar">
      <Box p={[0, 1.2, 0]} s={[w, 2.4, d]} c="#f3e3c6" />
      <Box p={[0, 0.3, 0]} s={[w + 0.06, 0.6, d + 0.06]} c="#c9a57c" />
      {/* Tejado */}
      <mesh position={[0, 2.75, 0]} rotation-y={Math.PI / 4} castShadow>
        <coneGeometry args={[Math.hypot(w, d) / 2 + 0.25, 1.2, 4]} />
        <meshStandardMaterial color="#c46f58" roughness={0.9} />
      </mesh>
      {/* Toldo de rayas sobre el mostrador */}
      {Array.from({ length: stripes }, (_, i) => (
        <mesh key={i} position={[-w / 2 + (w / stripes) * (i + 0.5), 1.85, d / 2 + 0.35]} rotation-x={0.45} castShadow>
          <boxGeometry args={[w / stripes, 0.04, 0.8]} />
          <meshStandardMaterial color={i % 2 ? '#fdf6e8' : '#7f9a6e'} roughness={0.9} />
        </mesh>
      ))}
      {/* Mostrador, puerta y cartel */}
      <Box p={[-0.8, 0.5, d / 2 + 0.2]} s={[1.6, 1.0, 0.4]} c="#b98a5e" />
      <Box p={[1.1, 0.95, d / 2 + 0.01]} s={[0.9, 1.9, 0.04]} c="#8f6644" />
      <Box p={[0, 2.35, d / 2 + 0.05]} s={[1.8, 0.4, 0.06]} c="#fffaf0" />
      <Box p={[-0.5, 2.35, d / 2 + 0.09]} s={[0.25, 0.25, 0.02]} c="#e3b35b" />
      {/* Cajas con género */}
      {[
        [-1.25, '#f08a3c'],
        [-0.8, '#e0464f'],
        [-0.35, '#7fae4c'],
      ].map(([x, c]) => (
        <Box key={x as number} p={[x as number, 1.08, d / 2 + 0.22]} s={[0.36, 0.16, 0.3]} c={c as string} />
      ))}
    </group>
  );
}

export default function TownView(_: SceneViewProps) {
  const nature = useModel(NATURE_MODEL_URL);
  const house = useModel(HOUSE_MODEL_URL);
  const invalidate = useThree((s) => s.invalidate);
  const k = useDaylight();
  useEffect(() => {
    if (nature || house) invalidate();
  }, [nature, house, invalidate]);
  const grass = useMemo(() => sampleMaterial(house, 'muestra-cesped'), [house]);
  const path = useMemo(() => sampleMaterial(house, 'muestra-camino'), [house]);
  const libs = { naturaleza: nature, casa: house };
  const half = TOWN_SIZE / 2;
  return (
    <>
      <SkyLights k={k} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow name="suelo">
        <planeGeometry args={[TOWN_SIZE + 0.4, TOWN_SIZE + 0.4]} />
        {grass ? <primitive object={grass} attach="material" dispose={null} /> : <meshStandardMaterial color="#9cc96b" roughness={1} />}
      </mesh>
      <mesh position={[0, -0.36, 0]}>
        <boxGeometry args={[TOWN_SIZE + 0.4, 0.64, TOWN_SIZE + 0.4]} />
        <meshStandardMaterial color="#8f633f" roughness={1} />
      </mesh>
      {/* Camino desde el jardín hasta el bazar y plaza delante */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, (half + BAZAAR_BUILDING.center.z + BAZAAR_BUILDING.d / 2) / 2]} receiveShadow>
        <planeGeometry args={[1.3, half - BAZAAR_BUILDING.center.z - BAZAAR_BUILDING.d / 2 + 0.2]} />
        {path ? <primitive object={path} attach="material" dispose={null} /> : <meshStandardMaterial color="#dcbf8f" roughness={1} />}
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.008, -0.4]} receiveShadow>
        <circleGeometry args={[1.8, 32]} />
        {path ? <primitive object={path} attach="material" dispose={null} /> : <meshStandardMaterial color="#dcbf8f" roughness={1} />}
      </mesh>
      <Bazaar />
      <group name="pueblo-objetos">
        {TOWN_PROPS.map((p) => (
          <group key={p.id} position={[p.center.x, 0, p.center.z]} rotation-y={p.rot ?? 0} name={p.id}>
            {PIECE[p.kind] ? nature && <Pieces lib={nature} name={PIECE[p.kind]} items={AT_ORIGIN} /> : <DecorModel model={p.kind} libs={libs} />}
          </group>
        ))}
      </group>
    </>
  );
}
const AT_ORIGIN = [{ x: 0, z: 0 }];
