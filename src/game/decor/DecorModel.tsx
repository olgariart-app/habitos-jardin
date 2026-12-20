// Aspecto 3D de cada objeto de decoración, elegido por su `model` del catálogo. Los de la
// naturaleza y la casa reutilizan piezas de naturaleza.glb y casa.glb; el resto son formas
// sencillas dibujadas aquí con el mismo estilo suave. Cambiar un aspecto no cambia nada de lo
// guardado (los datos solo tienen id, sitio y giro).
import { memo, type ReactElement } from 'react';
import type { Object3D } from 'three';
import { Pieces } from '../scenes/garden/pieces';

/** Piezas de los modelos compartidos: [biblioteca, nombre de la pieza, escala]. */
export const MODEL_PIECES: Record<string, ['naturaleza' | 'casa', string, number]> = {
  arbol: ['naturaleza', 'arbol-b', 0.8],
  arbusto: ['naturaleza', 'arbusto-flor', 1],
  flores: ['naturaleza', 'flores-a', 1.3],
  farol: ['casa', 'farola', 0.85],
  maceta: ['casa', 'maceta', 1.1],
};
const AT_ORIGIN = [{ x: 0, z: 0 }];

const WOOD = '#b98a5e';
const WOOD_DARK = '#8f6644';

function Box({ p, s, c, cast = true }: { p: [number, number, number]; s: [number, number, number]; c: string; cast?: boolean }) {
  return (
    <mesh position={p} castShadow={cast} receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.9} />
    </mesh>
  );
}

function Cyl({ p, r, h, c, top, seg = 16 }: { p: [number, number, number]; r: number; h: number; c: string; top?: number; seg?: number }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <cylinderGeometry args={[top ?? r, r, h, seg]} />
      <meshStandardMaterial color={c} roughness={0.9} />
    </mesh>
  );
}

function Ball({ p, r, c, glow }: { p: [number, number, number]; r: number; c: string; glow?: boolean }) {
  return (
    <mesh position={p} castShadow={!glow}>
      <sphereGeometry args={[r, 16, 12]} />
      <meshStandardMaterial color={c} roughness={0.85} emissive={glow ? c : '#000000'} emissiveIntensity={glow ? 0.7 : 0} />
    </mesh>
  );
}

/** Formas sencillas (medidas en metros, centradas en el origen y mirando hacia +z). */
const SHAPES: Record<string, () => ReactElement> = {
  losa: () => (
    <group>
      {[-0.22, 0.22].flatMap((x) =>
        [-0.22, 0.22].map((z) => <Box key={`${x}${z}`} p={[x + (z > 0 ? 0.03 : 0), 0.02, z]} s={[0.4, 0.04, 0.4]} c="#cdbb9c" cast={false} />),
      )}
    </group>
  ),
  valla: () => (
    <group>
      {[-0.65, 0, 0.65].map((x) => (
        <Box key={x} p={[x, 0.32, 0]} s={[0.09, 0.64, 0.09]} c={WOOD_DARK} />
      ))}
      <Box p={[0, 0.48, 0]} s={[1.45, 0.07, 0.05]} c={WOOD} />
      <Box p={[0, 0.24, 0]} s={[1.45, 0.07, 0.05]} c={WOOD} />
    </group>
  ),
  banco: () => (
    <group>
      <Box p={[0, 0.4, 0]} s={[1.35, 0.07, 0.42]} c={WOOD} />
      <Box p={[0, 0.66, -0.2]} s={[1.35, 0.3, 0.05]} c={WOOD} />
      {[-0.55, 0.55].map((x) => (
        <Box key={x} p={[x, 0.2, 0]} s={[0.08, 0.4, 0.36]} c={WOOD_DARK} />
      ))}
    </group>
  ),
  alfombra: () => (
    <group>
      <Box p={[0, 0.008, 0]} s={[1.9, 0.016, 1.4]} c="#d9a27e" cast={false} />
      <Box p={[0, 0.012, 0]} s={[1.6, 0.016, 1.1]} c="#c46f58" cast={false} />
      <Box p={[0, 0.016, 0]} s={[1.0, 0.016, 0.55]} c="#efd5a8" cast={false} />
    </group>
  ),
  sillon: () => (
    <group>
      <Box p={[0, 0.25, 0.05]} s={[0.9, 0.3, 0.75]} c="#8fa6c2" />
      <Box p={[0, 0.6, -0.3]} s={[0.9, 0.55, 0.18]} c="#8fa6c2" />
      {[-0.4, 0.4].map((x) => (
        <Box key={x} p={[x, 0.45, 0.02]} s={[0.14, 0.3, 0.7]} c="#7c93ae" />
      ))}
      <Box p={[0, 0.43, 0.1]} s={[0.62, 0.08, 0.55]} c="#a9bdd5" />
    </group>
  ),
  lampara: () => (
    <group>
      <Cyl p={[0, 0.03, 0]} r={0.16} h={0.06} c={WOOD_DARK} />
      <Cyl p={[0, 0.7, 0]} r={0.025} h={1.3} c={WOOD_DARK} />
      <Cyl p={[0, 1.38, 0]} r={0.22} top={0.13} h={0.26} c="#f6dfae" />
      <Ball p={[0, 1.3, 0]} r={0.07} c="#ffd88a" glow />
    </group>
  ),
  estanteria: () => (
    <group>
      {[-0.7, 0.7].map((x) => (
        <Box key={x} p={[x, 0.8, 0]} s={[0.06, 1.6, 0.4]} c={WOOD_DARK} />
      ))}
      {[0.06, 0.6, 1.1, 1.58].map((y) => (
        <Box key={y} p={[0, y, 0]} s={[1.4, 0.05, 0.4]} c={WOOD} />
      ))}
      {[
        [-0.45, 0.78, '#c46f58'],
        [-0.33, 0.78, '#7f9a6e'],
        [-0.22, 0.78, '#e3b35b'],
        [0.3, 1.28, '#8fa6c2'],
        [0.42, 1.28, '#c46f58'],
      ].map(([x, y, c]) => (
        <Box key={`${x}`} p={[x as number, y as number, 0]} s={[0.09, 0.3, 0.26]} c={c as string} />
      ))}
      <Cyl p={[0.35, 0.72, 0]} r={0.08} h={0.2} c="#c98b5f" />
      <Ball p={[0.35, 0.88, 0]} r={0.12} c="#7fae4c" />
    </group>
  ),
  mesita: () => (
    <group>
      <Box p={[0, 0.4, 0]} s={[0.95, 0.06, 0.7]} c={WOOD} />
      {[-0.4, 0.4].flatMap((x) => [-0.28, 0.28].map((z) => <Box key={`${x}${z}`} p={[x, 0.19, z]} s={[0.06, 0.38, 0.06]} c={WOOD_DARK} />))}
      <Cyl p={[0.15, 0.48, 0]} r={0.06} h={0.1} c="#f2ead8" />
    </group>
  ),
  planta: () => (
    <group>
      <Cyl p={[0, 0.16, 0]} r={0.14} top={0.19} h={0.32} c="#c98b5f" />
      <Ball p={[0, 0.5, 0]} r={0.22} c="#6f9f48" />
      <Ball p={[0.1, 0.66, 0.05]} r={0.14} c="#83b55a" />
    </group>
  ),
  jarron: () => (
    <group>
      <Cyl p={[0, 0.3, 0]} r={0.15} h={0.6} c={WOOD} />
      <Cyl p={[0, 0.72, 0]} r={0.08} top={0.06} h={0.24} c="#9cc3cf" />
      <Ball p={[-0.05, 0.9, 0]} r={0.06} c="#f2a6a0" />
      <Ball p={[0.05, 0.92, 0.03]} r={0.06} c="#f6d36b" />
      <Ball p={[0, 0.95, -0.05]} r={0.06} c="#f7f1e6" />
    </group>
  ),
};

/** Un objeto de decoración en el origen (quien lo usa lo coloca y lo gira). */
export const DecorModel = memo(function DecorModel({ model, libs }: { model: string; libs: { naturaleza: Object3D | null; casa: Object3D | null } }) {
  const piece = MODEL_PIECES[model];
  if (piece) {
    const lib = libs[piece[0]];
    if (!lib) return null;
    return (
      <group scale={piece[2]}>
        <Pieces lib={lib} name={piece[1]} items={AT_ORIGIN} />
      </group>
    );
  }
  const Shape = SHAPES[model];
  return Shape ? <Shape /> : <Box p={[0, 0.2, 0]} s={[0.4, 0.4, 0.4]} c="#d8c7a8" />;
});

/** ¿Este aspecto necesita la biblioteca de naturaleza o la de la casa? */
export const needsLib = (model: string, lib: 'naturaleza' | 'casa') => MODEL_PIECES[model]?.[0] === lib;
