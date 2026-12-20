// Aspecto provisional de los cultivos en cada etapa, hecho con formas sencillas (sin modelos
// todavía). Se elige por el id del cultivo y el id de la etapa que calcula core/game: cambiar
// este aspecto (o sustituirlo por modelos GLB) no cambia cómo crecen ni nada de lo guardado.
// Todas las plantitas de una parcela son una sola malla (una llamada de dibujo por parcela)
// con un material compartido.
import { useEffect, useMemo } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  BoxGeometry,
} from 'three';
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
function frond(angle: number, tilt: number, h: number, color: string, w = 0.022) {
  const g = new ConeGeometry(w, h, 5);
  g.translate(0, h / 2, 0);
  g.rotateX(tilt);
  g.rotateY(angle);
  return tint(g, color);
}

/** Hoja redondeada sobre un tallito (fresa). */
function roundLeaf(angle: number, color: string, out = 0.05, up = 0.055) {
  const g = new SphereGeometry(0.05, 8, 5);
  g.scale(1, 0.32, 1.2);
  g.rotateX(0.35);
  g.translate(0, up, out);
  g.rotateY(angle);
  return tint(g, color);
}

const berry = (x: number, y: number, z: number, r = 0.03) => tint(new SphereGeometry(r, 8, 6).scale(1, 1.2, 1).translate(x, y, z), '#e2524a');
const flower = (x: number, y: number, z: number) => tint(new SphereGeometry(0.02, 6, 4).scale(1, 0.5, 1).translate(x, y, z), '#fff7e8');
const carrotTop = (r: number, h: number) => tint(new CylinderGeometry(r * 0.85, r, h, 10).translate(0, h / 2 - 0.01, 0), '#e98a3c');
/** Tierra recién removida: un montoncito oscuro. */
const mound = () => tint(new SphereGeometry(0.075, 9, 5).scale(1, 0.32, 0.85), '#4f3222');

// Plantita de cada cultivo en cada etapa, con la base en el origen (antes de escalarla).
type Sprout = { parts: () => BufferGeometry[]; scale: number };
const LOOKS: Record<string, Record<string, Sprout>> = {
  zanahoria: {
    semilla: { parts: () => [mound()], scale: 1 },
    brote: { parts: () => [frond(0, 0.1, 0.12, '#8cc05f'), frond(2.2, 0.45, 0.1, '#7fb356'), frond(4.3, 0.45, 0.1, '#93c66a')], scale: 1 },
    crecimiento: {
      parts: () => [
        carrotTop(0.028, 0.03),
        frond(0, 0.05, 0.17, '#8cc05f'),
        frond(0.4, 0.42, 0.15, '#7fb356'),
        frond(2.5, 0.45, 0.14, '#93c66a'),
        frond(4.4, 0.4, 0.15, '#7fb356'),
      ],
      scale: 1.4,
    },
    maduro: {
      parts: () => [
        carrotTop(0.042, 0.05),
        frond(0, 0.05, 0.2, '#86bb58', 0.026),
        frond(0.6, 0.35, 0.19, '#7fb356', 0.026),
        frond(1.9, 0.42, 0.18, '#93c66a', 0.026),
        frond(3.1, 0.38, 0.19, '#7fb356', 0.026),
        frond(4.4, 0.45, 0.17, '#8cc05f', 0.026),
        frond(5.5, 0.3, 0.19, '#93c66a', 0.026),
      ],
      scale: 1.75,
    },
  },
  fresa: {
    semilla: { parts: () => [mound()], scale: 1 },
    brote: { parts: () => [roundLeaf(0.3, '#5f9a45', 0.03, 0.03), roundLeaf(3.4, '#58923f', 0.03, 0.03)], scale: 1 },
    crecimiento: {
      parts: () => [
        tint(new CylinderGeometry(0.008, 0.01, 0.06, 4).translate(0, 0.03, 0), '#5d8c43'),
        roundLeaf(0.3, '#5f9a45'),
        roundLeaf(2.4, '#4f8a3c'),
        roundLeaf(4.5, '#5a9442'),
        flower(0.0, 0.085, 0.0),
      ],
      scale: 1.4,
    },
    maduro: {
      parts: () => [
        tint(new CylinderGeometry(0.01, 0.012, 0.07, 4).translate(0, 0.035, 0), '#5d8c43'),
        roundLeaf(0.2, '#5f9a45', 0.06, 0.065),
        roundLeaf(1.4, '#4f8a3c', 0.06, 0.06),
        roundLeaf(2.6, '#5a9442', 0.06, 0.065),
        roundLeaf(3.8, '#4f8a3c', 0.06, 0.06),
        roundLeaf(5.0, '#5f9a45', 0.06, 0.065),
        berry(0.075, 0.03, -0.02),
        berry(-0.05, 0.028, 0.06),
        berry(-0.03, 0.03, -0.075, 0.026),
      ],
      scale: 1.6,
    },
  },
};

// Brote genérico para un cultivo o una etapa sin aspecto propio.
const GENERIC: Sprout = { parts: () => [frond(0, 0.05, 0.14, '#7fb356'), frond(1.6, 0.5, 0.12, '#8cc05f'), frond(4.7, 0.5, 0.12, '#8cc05f')], scale: 1.2 };

// Señal de plantación (etapa de semilla): estaca con un banderín del color del cultivo.
const MARKER_COLOR: Record<string, string> = { zanahoria: '#e98a3c', fresa: '#e2524a' };
function marker(cropId: string, at: Vec2): BufferGeometry[] {
  const stick = tint(new CylinderGeometry(0.012, 0.014, 0.3, 5).translate(at.x, 0.15, at.z), '#a0764c');
  const flag = tint(new BoxGeometry(0.1, 0.07, 0.012).translate(at.x + 0.05, 0.26, at.z), MARKER_COLOR[cropId] ?? '#e8d9b0');
  return [stick, flag];
}

function patchGeometry(cropId: string, stageId: string, spots: Vec2[], markerAt: Vec2): BufferGeometry {
  const look = LOOKS[cropId]?.[stageId] ?? GENERIC;
  const parts: BufferGeometry[] = [];
  spots.forEach((s, i) => {
    for (const g of look.parts()) {
      g.scale(look.scale, look.scale, look.scale);
      g.rotateY(i * 2.39); // cada plantita girada distinta, siempre igual
      g.translate(s.x, 0, s.z);
      parts.push(g);
    }
  });
  if (stageId === 'semilla') parts.push(...marker(cropId, markerAt));
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat)!;
  parts.forEach((g) => g.dispose());
  flat.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return merged;
}

/**
 * Lo plantado en una parcela, en su etapa. `ready`: maduro y listo para recoger; se añade una
 * señal discreta encima (sin animación, así no obliga a redibujar el jardín).
 */
export function CropPatch({
  cropId,
  stageId,
  ready,
  spots,
  markerAt,
  y,
  material,
  readyMaterial,
}: {
  cropId: string;
  stageId: string;
  ready: boolean;
  spots: Vec2[];
  markerAt: Vec2;
  y: number;
  material: MeshStandardMaterial;
  readyMaterial: MeshStandardMaterial;
}) {
  const geometry = useMemo(() => patchGeometry(cropId, stageId, spots, markerAt), [cropId, stageId, spots, markerAt]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <>
      <mesh geometry={geometry} material={material} position={[0, y, 0]} castShadow name={`cultivo-${cropId}-${stageId}`} />
      {ready && <mesh geometry={READY_GEOMETRY} material={readyMaterial} position={[0, y + 0.75, 0]} scale={[1, 1.4, 1]} name="listo-para-recoger" />}
    </>
  );
}

// Señal de «listo»: un rombo dorado pequeño flotando sobre la parcela (compartido).
const READY_GEOMETRY = new OctahedronGeometry(0.11, 0);

/** Material compartido de todos los cultivos (colores en los vértices). Liberarlo al salir. */
export function createCropMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
}

/** Material de la señal de «listo para recoger». Liberarlo al salir. */
export function createReadyMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: '#f4c64e', emissive: '#f4b73a', emissiveIntensity: 0.45, roughness: 0.4, flatShading: true });
}
