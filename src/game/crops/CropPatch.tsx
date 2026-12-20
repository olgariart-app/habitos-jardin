// Aspecto provisional de los cultivos recién plantados, hecho con formas sencillas (sin
// modelos todavía). Se elige por el id del cultivo y se dibuja a partir del estado guardado
// de la parcela: cambiar este aspecto (o sustituirlo por un modelo GLB) no cambia qué hay
// plantado ni cuándo. Todas las plantitas de una parcela son una sola malla (una sola
// llamada de dibujo por parcela), con un material compartido.
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../../core/game/types';

/** Pinta una geometría de un color (los colores van en los vértices: un solo material). */
function tint(g: BufferGeometry, color: string): BufferGeometry {
  const c = new Color(color);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new BufferAttribute(a, 3));
  return g;
}

/** Hoja fina inclinada hacia fuera (zanahoria). */
function frond(angle: number, tilt: number, h: number, color: string) {
  const g = new ConeGeometry(0.022, h, 5);
  g.translate(0, h / 2, 0);
  g.rotateX(tilt);
  g.rotateY(angle);
  return tint(g, color);
}

/** Hoja redondeada sobre un tallito corto (fresa). */
function roundLeaf(angle: number, color: string) {
  const g = new SphereGeometry(0.05, 8, 5);
  g.scale(1, 0.32, 1.2);
  g.rotateX(0.35);
  g.translate(0, 0.055, 0.05);
  g.rotateY(angle);
  return tint(g, color);
}

// Una plantita de cada cultivo, con la base en el origen.
const SPROUTS: Record<string, () => BufferGeometry[]> = {
  zanahoria: () => [
    tint(new CylinderGeometry(0.03, 0.036, 0.035, 8).translate(0, 0.012, 0), '#e98a3c'),
    frond(0, 0.05, 0.17, '#8cc05f'),
    frond(0.4, 0.42, 0.15, '#7fb356'),
    frond(2.5, 0.45, 0.14, '#93c66a'),
    frond(4.4, 0.4, 0.15, '#7fb356'),
  ],
  fresa: () => [
    tint(new CylinderGeometry(0.008, 0.01, 0.06, 4).translate(0, 0.03, 0), '#5d8c43'),
    roundLeaf(0.3, '#5f9a45'),
    roundLeaf(2.4, '#4f8a3c'),
    roundLeaf(4.5, '#5a9442'),
    tint(new SphereGeometry(0.03, 8, 6).scale(1, 1.15, 1).translate(0.06, 0.03, -0.03), '#e2524a'),
  ],
};

// Brote genérico para un cultivo sin aspecto propio.
const GENERIC = () => [frond(0, 0.05, 0.14, '#7fb356'), frond(1.6, 0.5, 0.12, '#8cc05f'), frond(4.7, 0.5, 0.12, '#8cc05f')];

function patchGeometry(cropId: string, spots: Vec2[]): BufferGeometry {
  const make = SPROUTS[cropId] ?? GENERIC;
  const parts: BufferGeometry[] = [];
  spots.forEach((s, i) => {
    for (const g of make()) {
      g.scale(1.3, 1.3, 1.3);
      g.rotateY(i * 2.39); // cada plantita girada distinta, siempre igual
      g.translate(s.x, 0, s.z);
      parts.push(g.index ? g.toNonIndexed() : g);
    }
  });
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return merged;
}

/** Plantitas de un cultivo en los puntos indicados (relativos a la parcela), a la altura `y`. */
export function CropPatch({ cropId, spots, y, material }: { cropId: string; spots: Vec2[]; y: number; material: MeshStandardMaterial }) {
  const geometry = useMemo(() => patchGeometry(cropId, spots), [cropId, spots]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} position={[0, y, 0]} castShadow name={`cultivo-${cropId}`} />;
}

/** Material compartido de todos los cultivos (colores en los vértices). Liberarlo al salir. */
export function createCropMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
}
