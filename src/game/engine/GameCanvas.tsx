// Lienzo 3D con los ajustes de rendimiento para el iPhone:
// - Solo dibuja cuando algo cambia (frameloop «demand»), no 60 veces por segundo sin motivo.
// - Resolución limitada a 2 píxeles por punto.
// - Al salir libera la tarjeta gráfica (renderer, texturas, modelos).
import { useEffect, useRef, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import { CAMERA } from '../../core/game/camera';
import { releaseAllModels } from './assets';
import { getRuntime, setRuntime } from './runtime';

/** Vuelve a dibujar al volver a la app (iOS puede haber descartado la imagen). */
function RedrawOnResume() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const on = () => document.visibilityState === 'visible' && invalidate();
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [invalidate]);
  return null;
}

export function GameCanvas({ children, background = '#f3ece0' }: { children: ReactNode; background?: string }) {
  const gl = useRef<WebGLRenderer | null>(null);
  useEffect(
    () => () => {
      releaseAllModels();
      const r = gl.current;
      gl.current = null;
      if (r) {
        r.dispose();
        // Safari libera la memoria gráfica de inmediato (si no se ha liberado ya).
        if (!r.getContext().isContextLost()) r.forceContextLoss();
      }
    },
    [],
  );
  return (
    <Canvas
      orthographic
      shadows
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ near: CAMERA.near, far: CAMERA.far, position: [CAMERA.offset.x, CAMERA.offset.y, CAMERA.offset.z] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl: r }) => {
        gl.current = r;
        r.setClearColor(background);
        r.domElement.addEventListener('webglcontextlost', () => setRuntime({ contextLost: getRuntime().contextLost + 1 }));
      }}
      style={{ touchAction: 'none' }}
    >
      <RedrawOnResume />
      {children}
    </Canvas>
  );
}
