// Cámara oblicua (tres cuartos) con proyección ortográfica: mira al centro del escenario y
// ajusta el zoom para que quepa en la pantalla. Los gestos (zoom y desplazamiento) de la
// prueba técnica se añadirán aquí en la fase del jardín.
import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import type { OrthographicCamera } from 'three';
import { CAMERA } from '../../core/game/camera';

export function IsoCamera({ sceneSize }: { sceneSize: number }) {
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    camera.position.set(CAMERA.offset.x, CAMERA.offset.y, CAMERA.offset.z);
    camera.lookAt(0, 0, 0);
    // La diagonal del suelo vista en tres cuartos ocupa unos √2 · tamaño de ancho.
    const needed = sceneSize * Math.SQRT2 * CAMERA.fitMargin;
    camera.zoom = (Math.min(size.width, size.height * 1.4) / needed) * CAMERA.zoom.initial;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, sceneSize, invalidate]);
  return null;
}
