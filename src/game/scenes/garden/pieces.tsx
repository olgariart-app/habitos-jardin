// Piezas de las bibliotecas GLB del jardín: colocar una pieza en muchos sitios con
// InstancedMesh, tomar materiales de muestra y ajustar la repetición de texturas.
import { useMemo } from 'react';
import { BufferGeometry, Euler, InstancedMesh, Matrix4, Quaternion, ShaderChunk, Vector3, type Material, type Mesh, type Object3D } from 'three';

export type Placement = { x: number; z: number; rot?: number; scale?: number };

/** Material de una pieza de muestra de casa.glb (césped o camino), o null si falta. */
export function sampleMaterial(lib: Object3D | null, name: string): Material | null {
  let m: Material | null = null;
  lib?.getObjectByName(name)?.traverse((o) => {
    if ((o as Mesh).isMesh && !m) m = (o as Mesh).material as Material;
  });
  return m;
}

/** Escala las coordenadas de textura para que la textura se repita cada `tile` metros. */
export function tiled<T extends BufferGeometry>(g: T, sx: number, sy: number, tile: number): T {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * sx) / tile, (uv.getY(i) * sy) / tile);
  return g;
}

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

const tmp = {
  m: new Matrix4(),
  q: new Quaternion(),
  e: new Euler(),
  p: new Vector3(),
  s: new Vector3(),
};

/** Dibuja una pieza de una biblioteca en varios sitios con una sola llamada por material. */
export function Pieces({ lib, name, items, shadow = true }: { lib: Object3D; name: string; items: Placement[]; shadow?: boolean }) {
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

export function groupBy(list: { piece: string; at: Placement }[]): [string, Placement[]][] {
  const map = new Map<string, Placement[]>();
  for (const { piece, at } of list) {
    if (!map.has(piece)) map.set(piece, []);
    map.get(piece)!.push(at);
  }
  return [...map];
}
