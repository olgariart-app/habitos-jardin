// Luz del cielo de las zonas exteriores (jardín, pueblo) según la hora del día.
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Color } from 'three';

// Colores del día y de la noche. La noche es azulada pero deja ver bien caminos y parcelas.
const SKY = {
  background: [new Color('#f3ece0'), new Color('#1f2a42')],
  hemiSky: [new Color('#fff3dc'), new Color('#8a9fd6')],
  hemiGround: [new Color('#7d8f62'), new Color('#2f3a52')],
  sun: [new Color('#ffe2b8'), new Color('#b4c6ff')],
};
const mix = ([day, night]: Color[], k: number) => night.clone().lerp(day, k);

/**
 * Luz del jardín según la hora (k: 0 = noche, 1 = día). Siempre las mismas dos luces (cambiar
 * cuántas hay obligaría a recompilar todos los materiales): solo cambian su color e
 * intensidad, y el color del fondo. Cada cambio pide un único dibujo.
 */
export function SkyLights({ k }: { k: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    gl.setClearColor(mix(SKY.background, k));
    scene.userData.daylight = k;
    invalidate();
  }, [gl, scene, k, invalidate]);
  return (
    <>
      <hemisphereLight args={[mix(SKY.hemiSky, k), mix(SKY.hemiGround, k), 0.75 + 0.25 * k]} />
      <directionalLight
        position={[6, 12, 4]}
        intensity={0.5 + 1.0 * k}
        color={mix(SKY.sun, k)}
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
