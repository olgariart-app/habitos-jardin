// Parte visual del interior de la casa (planta baja con cocina y restaurante, o loft). Todo
// son formas sencillas: no descarga modelos. Las paredes del fondo son altas y las de delante
// bajas, para ver bien el interior desde la cámara en tres cuartos. Solo se dibuja la planta
// en la que está el personaje (cada planta es una zona): nunca se ven las dos a la vez.
// Luz cálida y fija (sin ciclo de día y noche dentro de casa).
import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { STAIRS, WALL_HEIGHT } from '../../../core/game/catalog/house';
import type { InteractableDef, SceneDef } from '../../../core/game/catalog/scenes';
import { useKitchen, useShowcase } from '../../../data/game/kitchenRepo';
import { jobReady } from '../../../core/game/kitchen';
import { getRecipe } from '../../../core/game/catalog/kitchen';
import type { SceneViewProps } from '../registry';
import { Box, Cyl, Furniture, Product, WOOD, WOOD_DARK, WOOD_LIGHT } from './furniture';

const WALL = '#f1e4cc';
const WAINSCOT = '#c9a57c';
const BACKGROUND = '#e9dcc6';

/** Tarima de madera: una textura pequeña dibujada una vez (se libera al salir). */
function usePlanks() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d')!;
    const tones = ['#d8b089', '#d2a87f', '#dcb68f', '#cfa47b'];
    for (let i = 0; i < 4; i++) {
      g.fillStyle = tones[i];
      g.fillRect(0, i * 32, 128, 32);
      g.fillStyle = 'rgba(120,80,50,0.35)';
      g.fillRect(0, i * 32, 128, 2);
      g.fillRect(((i * 53) % 100) + 10, i * 32, 2, 32);
    }
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(4, 4);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

function Room({ scene, door }: { scene: SceneDef; door?: InteractableDef }) {
  const planks = usePlanks();
  const S = scene.size;
  const H = S / 2;
  return (
    <group name="habitacion">
      <mesh rotation-x={-Math.PI / 2} receiveShadow name="suelo">
        <planeGeometry args={[S, S]} />
        <meshStandardMaterial map={planks} roughness={0.95} />
      </mesh>
      {/* Base de la casa (se ve como una maqueta) */}
      <Box p={[0, -0.21, 0]} s={[S + 0.3, 0.4, S + 0.3]} c="#a98563" cast={false} />
      {/* Paredes del fondo: altas, con zócalo de madera y ventanas */}
      <Box p={[0, WALL_HEIGHT / 2, -H - 0.1]} s={[S + 0.4, WALL_HEIGHT, 0.2]} c={WALL} cast={false} />
      <Box p={[-H - 0.1, WALL_HEIGHT / 2, 0]} s={[0.2, WALL_HEIGHT, S]} c={WALL} cast={false} />
      <Box p={[0, 0.45, -H + 0.01]} s={[S, 0.9, 0.02]} c={WAINSCOT} cast={false} />
      <Box p={[-H + 0.01, 0.45, 0]} s={[0.02, 0.9, S]} c={WAINSCOT} cast={false} />
      {[-1.2, 1.8].map((x) => (
        <Window key={x} at={[x, 1.6, -H + 0.02]} />
      ))}
      <Window at={[-H + 0.02, 1.6, 1.6]} side />
      {/* Paredes de delante: bajas, para ver el interior */}
      <Box p={[0, 0.2, H + 0.1]} s={[S + 0.4, 0.4, 0.2]} c={WAINSCOT} cast={false} />
      <Box p={[H + 0.1, 0.2, 0]} s={[0.2, 0.4, S]} c={WAINSCOT} cast={false} />
      {door && (
        <group position={[door.center.x, 0, H + 0.1]} name="puerta-interior">
          <Box p={[0, 0.22, 0]} s={[1.1, 0.44, 0.24]} c={WOOD_DARK} />
          <Box p={[0, 0.006, -0.55]} s={[1.0, 0.012, 0.6]} c="#b5694f" cast={false} />
        </group>
      )}
    </group>
  );
}

function Window({ at, side }: { at: [number, number, number]; side?: boolean }) {
  return (
    <group position={at} rotation-y={side ? Math.PI / 2 : 0}>
      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[1.1, 0.9]} />
        <meshStandardMaterial color="#cfe6f0" emissive="#fff1c9" emissiveIntensity={0.35} />
      </mesh>
      <Box p={[0, 0, 0.02]} s={[1.2, 0.06, 0.04]} c={WOOD} cast={false} />
      <Box p={[0, 0, 0.02]} s={[0.06, 0.96, 0.04]} c={WOOD} cast={false} />
      <Box p={[0, -0.48, 0.05]} s={[1.3, 0.06, 0.12]} c={WOOD} cast={false} />
    </group>
  );
}

/** Escalera: en la planta baja sube hacia el fondo; en el loft se ve el hueco con barandilla. */
function Stairs({ up }: { up: boolean }) {
  const { center, w, d } = STAIRS;
  const steps = 8;
  return (
    <group position={[center.x, 0, center.z]} name="escalera">
      {up ? (
        Array.from({ length: steps }, (_, i) => {
          const h = ((i + 1) * WALL_HEIGHT) / steps;
          const z = d / 2 - (i + 0.5) * (d / steps);
          return <Box key={i} p={[0, h / 2, z]} s={[w, h, d / steps]} c={i % 2 ? WOOD : WOOD_LIGHT} />;
        })
      ) : (
        <>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]}>
            <planeGeometry args={[w, d]} />
            <meshBasicMaterial color="#5a4632" />
          </mesh>
          {Array.from({ length: 4 }, (_, i) => (
            <Box key={i} p={[0, 0.01, -d / 2 + 0.2 + i * 0.32]} s={[w - 0.1, 0.02, 0.22]} c={WOOD} cast={false} />
          ))}
          {/* Barandilla a los lados (la entrada, hacia la habitación, queda libre) */}
          {[-w / 2, w / 2].map((x) => (
            <group key={x}>
              <Box p={[x, 0.95, 0]} s={[0.06, 0.06, d]} c={WOOD_DARK} />
              {[-d / 2, -d / 4, 0, d / 4].map((z) => (
                <Box key={z} p={[x, 0.47, z]} s={[0.05, 0.94, 0.05]} c={WOOD_DARK} />
              ))}
            </group>
          ))}
          <Box p={[0, 0.95, -d / 2]} s={[w, 0.06, 0.06]} c={WOOD_DARK} />
        </>
      )}
    </group>
  );
}

/** Encimera de cocina (estación). Si hay algo preparándose o listo, se ve encima. */
function Station({ s, cooking }: { s: InteractableDef; cooking: { itemId: string; ready: boolean } | null }) {
  return (
    <group position={[s.center.x, 0, s.center.z]} name={`estacion-${s.id}`}>
      <Box p={[0, 0.43, 0]} s={[s.w, 0.86, s.d]} c="#e9e1d2" />
      <Box p={[0, 0.88, 0]} s={[s.w + 0.06, 0.05, s.d + 0.06]} c={WOOD} />
      {[-0.38, 0.38].map((x) => (
        <Box key={x} p={[x, 0.45, s.d / 2 + 0.005]} s={[0.66, 0.7, 0.01]} c="#d9cdb8" cast={false} />
      ))}
      <Box p={[-0.35, 0.92, 0.05]} s={[0.45, 0.03, 0.3]} c={WOOD_LIGHT} />
      {cooking && (
        <group position={[0.35, 0.91, 0.05]} name={cooking.ready ? 'cocina-lista' : 'cocina-preparando'}>
          <Product itemId={cooking.itemId} />
        </group>
      )}
    </group>
  );
}

/** Hueco reservado para una máquina futura: un rectángulo punteado en el suelo. */
function Reserved({ r }: { r: SceneDef['reserved'] extends (infer T)[] | undefined ? T : never }) {
  const dashes = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const step = 0.2;
    for (let x = -r.w / 2 + 0.1; x < r.w / 2; x += step * 2) {
      out.push({ p: [x, 0.01, -r.d / 2], s: [step, 0.01, 0.03] }, { p: [x, 0.01, r.d / 2], s: [step, 0.01, 0.03] });
    }
    for (let z = -r.d / 2 + 0.1; z < r.d / 2; z += step * 2) {
      out.push({ p: [-r.w / 2, 0.01, z], s: [0.03, 0.01, step] }, { p: [r.w / 2, 0.01, z], s: [0.03, 0.01, step] });
    }
    return out;
  }, [r]);
  return (
    <group position={[r.center.x, 0, r.center.z]} name={`reservado-${r.id}`}>
      {dashes.map((d, i) => (
        <Box key={i} p={d.p} s={d.s} c="#a88b6a" cast={false} />
      ))}
    </group>
  );
}

/** Escaparate: mostrador con vitrina; lo expuesto se ve en su hueco. */
function Showcase({ s, items }: { s: InteractableDef; items: Record<string, string> }) {
  return (
    <group position={[s.center.x, 0, s.center.z]} name="escaparate">
      <Box p={[0, 0.45, 0]} s={[s.w, 0.9, s.d]} c={WOOD} />
      <Box p={[0, 0.92, 0]} s={[s.w + 0.06, 0.04, s.d + 0.06]} c={WOOD_DARK} />
      <Box p={[0, 0.45, s.d / 2 + 0.005]} s={[s.w - 0.2, 0.55, 0.01]} c="#e8d3b4" cast={false} />
      {(s.slots ?? []).map((slot) => (
        <group key={slot.id} position={[slot.at.x, 0.94, slot.at.z]} name={`hueco-${slot.id}`}>
          <Cyl p={[0, 0.01, 0]} r={0.2} h={0.02} c="#f4ead6" />
          {items[slot.id] && (
            <group name={`expuesto-${items[slot.id]}`}>
              <Product itemId={items[slot.id]} />
            </group>
          )}
        </group>
      ))}
      {/* Cristal de la vitrina */}
      <mesh position={[0, 1.18, 0]}>
        <boxGeometry args={[s.w - 0.05, 0.46, s.d - 0.1]} />
        <meshStandardMaterial color="#dff1f5" transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
  );
}

function InteriorLights() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    gl.setClearColor(BACKGROUND);
    scene.userData.daylight = null;
    invalidate();
  }, [gl, scene, invalidate]);
  return (
    <>
      <hemisphereLight args={['#fff1dc', '#9c7b5c', 0.95]} />
      <directionalLight
        position={[5, 10, 6]}
        intensity={1.25}
        color="#ffe0b5"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0005}
      />
    </>
  );
}

export default function InteriorView({ scene }: SceneViewProps) {
  const kitchen = useKitchen();
  const showcase = useShowcase();
  const door = scene.interactables?.find((i) => i.kind === 'puerta');
  const stations = scene.interactables?.filter((i) => i.kind === 'estacion') ?? [];
  const shelf = scene.interactables?.find((i) => i.kind === 'escaparate');
  const stairs = scene.interactables?.find((i) => i.kind === 'escalera');
  const shown: Record<string, string> = {};
  for (const [slot, v] of Object.entries(showcase ?? {})) if (v?.itemId) shown[slot] = v.itemId;
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [kitchen, showcase, invalidate]);
  return (
    <>
      <InteriorLights />
      <Room scene={scene} door={door} />
      {stairs && <Stairs up={!!stairs.travel && stairs.travel.sceneId !== 'casa-baja'} />}
      {stations.map((s) => {
        const job = kitchen?.[s.id];
        const out = job ? getRecipe(job.recipeId)?.output.itemId : undefined;
        return <Station key={s.id} s={s} cooking={out ? { itemId: out, ready: jobReady(job!, new Date()) } : null} />;
      })}
      {(scene.reserved ?? []).map((r) => (
        <Reserved key={r.id} r={r} />
      ))}
      {shelf && <Showcase s={shelf} items={shown} />}
      <group name="muebles">
        {(scene.furniture ?? []).map((f) => (
          <group key={f.id} position={[f.center.x, 0, f.center.z]} rotation-y={f.rot ?? 0} name={`mueble-${f.id}`}>
            <Furniture model={f.model} />
          </group>
        ))}
      </group>
    </>
  );
}
