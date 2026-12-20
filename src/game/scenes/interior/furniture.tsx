// Muebles del interior de la casa, con formas sencillas y cálidas. Cada uno se elige por el
// `model` de su ficha (core/game/catalog/house.ts): cambiar un aspecto no cambia los datos.
import { memo, type ReactElement } from 'react';
import { getItem } from '../../../core/game/catalog/items';

export const WOOD = '#b98a5e';
export const WOOD_DARK = '#8f6644';
export const WOOD_LIGHT = '#d6b088';

export function Box({ p, s, c, cast = true, name }: { p: [number, number, number]; s: [number, number, number]; c: string; cast?: boolean; name?: string }) {
  return (
    <mesh position={p} castShadow={cast} receiveShadow name={name}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={0.9} />
    </mesh>
  );
}

export function Cyl({ p, r, h, c, top, seg = 20 }: { p: [number, number, number]; r: number; h: number; c: string; top?: number; seg?: number }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <cylinderGeometry args={[top ?? r, r, h, seg]} />
      <meshStandardMaterial color={c} roughness={0.9} />
    </mesh>
  );
}

const MODELS: Record<string, () => ReactElement> = {
  mesa: () => (
    <group>
      <Cyl p={[0, 0.74, 0]} r={0.45} h={0.05} c={WOOD} seg={28} />
      <Cyl p={[0, 0.37, 0]} r={0.05} h={0.72} c={WOOD_DARK} />
      <Cyl p={[0, 0.02, 0]} r={0.24} h={0.04} c={WOOD_DARK} />
      {/* Mantel pequeño y un jarroncito */}
      <Cyl p={[0, 0.775, 0]} r={0.28} h={0.01} c="#f4ead6" seg={24} />
      <Cyl p={[0, 0.85, 0]} r={0.04} top={0.03} h={0.13} c="#9cc3cf" seg={10} />
    </group>
  ),
  silla: () => (
    <group>
      <Box p={[0, 0.45, 0]} s={[0.42, 0.05, 0.4]} c={WOOD} />
      <Box p={[0, 0.72, -0.18]} s={[0.42, 0.42, 0.05]} c={WOOD} />
      {[-0.17, 0.17].flatMap((x) => [-0.16, 0.16].map((z) => <Box key={`${x}${z}`} p={[x, 0.22, z]} s={[0.05, 0.44, 0.05]} c={WOOD_DARK} />))}
      <Box p={[0, 0.49, 0.02]} s={[0.36, 0.04, 0.34]} c="#c46f58" />
    </group>
  ),
  cama: () => (
    <group>
      <Box p={[0, 0.2, 0]} s={[1.5, 0.3, 2.2]} c={WOOD} />
      <Box p={[0, 0.6, -1.05]} s={[1.5, 0.9, 0.1]} c={WOOD_DARK} />
      <Box p={[0, 0.42, 0.05]} s={[1.4, 0.18, 2.0]} c="#f7f1e6" />
      <Box p={[0, 0.53, 0.35]} s={[1.44, 0.06, 1.35]} c="#7f9a6e" />
      <Box p={[0, 0.55, -0.7]} s={[1.0, 0.12, 0.38]} c="#fffaf0" />
    </group>
  ),
  mesilla: () => (
    <group>
      <Box p={[0, 0.25, 0]} s={[0.45, 0.5, 0.42]} c={WOOD} />
      <Box p={[0, 0.3, 0.215]} s={[0.3, 0.06, 0.02]} c={WOOD_DARK} />
      <Cyl p={[0, 0.58, 0]} r={0.06} h={0.14} c={WOOD_DARK} />
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.07, 0.13, 0.16, 16]} />
        <meshStandardMaterial color="#f6dfae" emissive="#ffcf80" emissiveIntensity={0.5} />
      </mesh>
    </group>
  ),
};

export const Furniture = memo(function Furniture({ model }: { model: string }) {
  const M = MODELS[model];
  return M ? <M /> : <Box p={[0, 0.3, 0]} s={[0.5, 0.6, 0.5]} c={WOOD} />;
});

/** Colores de cada producto elaborado (para dibujarlo en el escaparate o la encimera). */
const PRODUCT_COLORS: Record<string, [string, string]> = {
  'ensalada-zanahoria': ['#7fae4c', '#f08a3c'],
  'macedonia-fresa': ['#e0464f', '#f6d36b'],
  'bol-huerta': ['#f08a3c', '#e0464f'],
  'zumo-zanahoria': ['#f39a3d', '#f6d36b'],
  'mermelada-fresa': ['#c2343d', '#e0464f'],
};

/** Un producto elaborado servido en un cuenco. */
export const Product = memo(function Product({ itemId }: { itemId: string }) {
  const [a, b] = PRODUCT_COLORS[itemId] ?? ['#d8c7a8', '#efe3cf'];
  return (
    <group name={`producto-${itemId}`} userData={{ label: getItem(itemId)?.name }}>
      <Cyl p={[0, 0.05, 0]} r={0.13} top={0.17} h={0.1} c="#fbf6ec" />
      <mesh position={[0, 0.1, 0]} castShadow>
        <sphereGeometry args={[0.14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={a} roughness={0.8} />
      </mesh>
      <mesh position={[0.05, 0.2, 0.03]}>
        <sphereGeometry args={[0.05, 10, 8]} />
        <meshStandardMaterial color={b} roughness={0.8} />
      </mesh>
    </group>
  );
});
