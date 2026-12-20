// Ganchos de solo lectura para las pruebas automáticas (como en la prueba técnica): permiten
// saber dónde está el personaje y en qué punto de la pantalla cae un punto del jardín.
// No cambian nada del juego ni se ven; solo `setSkyClock` fija la hora del cielo (día/noche)
// para comprobar su aspecto sin esperar.
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Color, Vector3 } from 'three';
import { loadedModelCount } from './assets';
import { setSkyClock } from './clock';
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
      /** Memoria gráfica en uso (geometrías y texturas) y modelos cargados: para ver que se liberan. */
      memory: () => ({ ...gl.info.memory, models: loadedModelCount() }),
      view: () => getRuntime().world?.camera ?? null,
      setSkyClock: (at: string | null) => setSkyClock(at),
      /** Luz de la escena: intensidades y color de fondo (para comprobar el día y la noche). */
      lights: () => {
        const out: { type: string; intensity: number; color: string }[] = [];
        scene.traverse((o) => {
          const l = o as unknown as { isLight?: boolean; type: string; intensity: number; color: { getHexString(): string } };
          if (l.isLight) out.push({ type: l.type, intensity: l.intensity, color: l.color.getHexString() });
        });
        const c = new Color();
        gl.getClearColor(c);
        return { lights: out, background: c.getHexString(), daylight: scene.userData.daylight ?? null };
      },
      /** Nombres de los objetos del escenario que empiezan por `prefix` (p. ej. 'cultivo-'). */
      names: (prefix: string) => {
        const out: string[] = [];
        scene.traverse((o) => o.name.startsWith(prefix) && out.push(o.name));
        return out;
      },
      /** Posición en el suelo del primer objeto con ese nombre (p. ej. 'parcela-1' o 'casa-pos'). */
      positionOf: (name: string) => {
        const o = scene.getObjectByName(name);
        return o ? { x: o.position.x, z: o.position.z } : null;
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
