// VERSIÓN DE PRUEBA: bosque alrededor del jardín, para ver cómo quedaría el mapa completo
// (zonas que más adelante se podrán desbloquear). Solo se ve al abrir «Mi mundo» con
// «?bosque» en la dirección (…/#/mundo?bosque). Es solo decorado: el personaje sigue sin
// poder salir del jardín, porque los toques fuera del cuadrado no se recogen y la zona por la
// que se camina no cambia (core/game/catalog/garden.ts).
//
// Rendimiento: árboles en versiones ligeras, sin sombras, dibujados de una vez por tipo.
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Color, Fog, MeshStandardMaterial, PlaneGeometry, type Material, type Object3D } from 'three';
import { GARDEN_SIZE } from '../../../core/game/catalog/garden';
import { groupBy, Pieces, tiled, type Placement } from './pieces';

export const forestPreview = () => typeof location !== 'undefined' && /[?&]bosque\b/.test(location.hash);

const HALF = GARDEN_SIZE / 2;
const RADIUS = 28; // hasta dónde llega el bosque (metros desde el centro)
/** Solo donde la cámara puede verlo: ancho de pantalla (x − z) y profundidad (x + z). */
const visible = (x: number, z: number) => Math.abs(x - z) < 27 && Math.abs(x + z) < 38;
const FLOOR = 80;

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** Árboles y plantas del bosque, siempre en el mismo sitio. */
function forestPlacements(): [string, Placement[]][] {
  const r = seeded(4242);
  const list: { piece: string; at: Placement }[] = [];
  const pick = <T,>(items: [T, number][]) => {
    let v = r() * items.reduce((a, [, w]) => a + w, 0);
    for (const [it, w] of items) if ((v -= w) <= 0) return it;
    return items[items.length - 1][0];
  };
  // Árboles en una rejilla con desorden, más claros cerca del jardín.
  const step = 2.8;
  for (let gx = -RADIUS; gx <= RADIUS; gx += step) {
    for (let gz = -RADIUS; gz <= RADIUS; gz += step) {
      const x = gx + (r() - 0.5) * step * 0.8;
      const z = gz + (r() - 0.5) * step * 0.8;
      const edge = Math.max(Math.abs(x), Math.abs(z)) - HALF; // distancia al jardín
      if (edge < 0.9 || !visible(x, z)) continue;
      // Por delante (lados que miran a la cámara) los árboles taparían el jardín: ahí solo
      // matorral cerca del borde y árboles más pequeños y separados más lejos.
      const front = x > HALF || z > HALF;
      if (front && edge < 4.2) {
        if (r() < 0.45)
          list.push({
            piece: pick([
              ['arbusto', 3],
              ['arbusto-flor', 1],
              ['helecho', 2],
            ]),
            at: { x, z, rot: r() * 6.28, scale: 1 + r() * 0.5 },
          });
        continue;
      }
      if (r() < (edge < 2 ? 0.35 : 0.12)) continue; // pequeños claros
      const piece = pick(
        edge < 3
          ? [
              ['arbol', 2],
              ['arbol-b', 2],
              ['pino', 1],
              ['arbol-c', 2],
              ['pino-b', 2],
            ]
          : [
              ['arbol-c', 3],
              ['pino-b', 4],
              ['arbol-b', 1],
            ],
      );
      const scale = (front ? 0.85 : 1.05) + r() * 0.45;
      list.push({ piece, at: { x, z, rot: r() * 6.28, scale } });
    }
  }
  // Sotobosque: helechos, arbustos, setas, piedras y flores sueltas.
  for (let i = 0; i < 320; i++) {
    const x = (r() * 2 - 1) * RADIUS;
    const z = (r() * 2 - 1) * RADIUS;
    const edge = Math.max(Math.abs(x), Math.abs(z)) - HALF;
    if (edge < 0.6 || !visible(x, z)) continue;
    const piece = pick([
      ['helecho', 4],
      ['arbusto', 2],
      ['seta', 2],
      ['roca-b', 1],
      ['hierba-alta', 4],
      ['flores-a', 1],
      ['flores-b', 1],
      ['planta', 2],
    ]);
    list.push({ piece, at: { x, z, rot: r() * 6.28, scale: 1.1 + r() * 0.6 } });
  }
  return groupBy(list);
}

export function Forest({ lib, grass }: { lib: Object3D | null; grass: Material | null }) {
  const placements = useMemo(forestPlacements, []);
  // Bruma suave al fondo: da profundidad y esconde dónde acaba el bosque.
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.fog = new Fog('#dfe0c6', 34, 64);
    return () => {
      scene.fog = null;
    };
  }, [scene]);
  // Suelo del bosque: la textura del césped, más oscura y algo más fría.
  const floor = useMemo(() => {
    const geo = tiled(new PlaneGeometry(FLOOR, FLOOR), FLOOR, FLOOR, 3.2);
    const base = grass as MeshStandardMaterial | null;
    const mat = base?.isMeshStandardMaterial ? base.clone() : new MeshStandardMaterial({ roughness: 1 });
    mat.color = new Color('#7f9d5a');
    return { geo, mat };
  }, [grass]);
  useEffect(
    () => () => {
      floor.geo.dispose();
      floor.mat.dispose();
    },
    [floor],
  );
  return (
    <group name="bosque">
      <mesh geometry={floor.geo} material={floor.mat} rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} receiveShadow />
      {lib && placements.map(([piece, items]) => <Pieces key={piece} lib={lib} name={piece} items={items} shadow={false} />)}
    </group>
  );
}
