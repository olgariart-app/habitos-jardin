// Ganchos de solo lectura para las pruebas automáticas (como en la prueba técnica): permiten
// saber dónde está el personaje y en qué punto de la pantalla cae un punto del jardín.
// No cambian nada del juego ni se ven.
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { getRuntime } from './runtime';

export function TestHooks() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const w = window as unknown as { __mundo?: unknown };
    w.__mundo = {
      runtime: () => getRuntime(),
      zoom: () => camera.zoom,
      render: () => ({ ...gl.info.render }),
      view: () => getRuntime().world?.camera ?? null,
      /** Nombres de los objetos del escenario que empiezan por `prefix` (p. ej. 'cultivo-'). */
      names: (prefix: string) => {
        const out: string[] = [];
        scene.traverse((o) => o.name.startsWith(prefix) && out.push(o.name));
        return out;
      },
      toScreen: (x: number, z: number, y = 0) => {
        const v = new Vector3(x, y, z).project(camera);
        const r = gl.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * size.width, y: r.top + ((1 - v.y) / 2) * size.height };
      },
    };
    return () => {
      delete w.__mundo;
    };
  }, [camera, size, gl, scene]);
  return null;
}
