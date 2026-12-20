// Cámara en tres cuartos con ángulo fijo (sin rotación), la de la prueba técnica.
// Un dedo: tocar = caminar; arrastrar (más de 8 px) = desplazar la vista.
// Dos dedos: pellizcar para acercar o alejar, y arrastrar para desplazar.
// En el ordenador: rueda del ratón para el zoom.
// Con el dibujo bajo demanda, cada cambio de vista pide un fotograma (invalidate).
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA, baseZoomFor, clampView } from '../../core/game/camera';
import type { CameraView } from '../../core/game/types';
import { endGesture, isItemDragging, resetGestures, startGesture } from './gestures';

const VIEW_DIR = new THREE.Vector3(CAMERA.offset.x, CAMERA.offset.y, CAMERA.offset.z);
const DRAG_THRESHOLD = 8;

export function IsoCamera({ initial, onViewChange }: { initial?: CameraView; onViewChange?: (v: CameraView) => void }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const start = useRef(clampView(initial));
  const target = useRef(new THREE.Vector3(start.current.x, 0, start.current.z));
  const factor = useRef(start.current.zoom); // zoom relativo a la vista general
  const baseZoom = useRef(1);
  const report = useRef(onViewChange);
  report.current = onViewChange;

  const apply = () => {
    target.current.x = THREE.MathUtils.clamp(target.current.x, -CAMERA.panLimit, CAMERA.panLimit);
    target.current.z = THREE.MathUtils.clamp(target.current.z, -CAMERA.panLimit, CAMERA.panLimit);
    camera.zoom = baseZoom.current * factor.current;
    camera.position.copy(target.current).add(VIEW_DIR);
    camera.lookAt(target.current);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    invalidate();
  };
  const view = (): CameraView => ({ x: target.current.x, z: target.current.z, zoom: factor.current });

  // Vista general según el tamaño de la pantalla, conservando el zoom relativo.
  useLayoutEffect(() => {
    baseZoom.current = baseZoomFor(size.width, size.height);
    apply();
  }, [camera, size.width, size.height]);

  useEffect(() => {
    const el = gl.domElement;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();
    const groundAt = (clientX: number, clientY: number) => {
      const r = el.getBoundingClientRect();
      ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null;
    };
    const zoomAround = (newFactor: number, x: number, y: number) => {
      const before = groundAt(x, y);
      factor.current = THREE.MathUtils.clamp(newFactor, 1, CAMERA.maxZoom);
      apply();
      const after = groundAt(x, y);
      if (before && after) {
        target.current.add(before.sub(after));
        apply();
      }
    };

    const pts = new Map<number, { x: number; y: number }>();
    let last: { dist: number; mx: number; my: number } | null = null;
    let drag: { id: number; sx: number; sy: number; x: number; y: number; active: boolean } | null = null;
    let changed = false;
    const pinchState = () => {
      const [a, b] = [...pts.values()];
      return { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, active: false };
      else if (pts.size === 2) {
        drag = null;
        last = pinchState();
        startGesture();
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1 && drag && drag.id === e.pointerId) {
        // Si el dedo está arrastrando la casa o una parcela (modo de edición), la vista no se mueve.
        if (isItemDragging()) {
          drag.x = e.clientX;
          drag.y = e.clientY;
          return;
        }
        if (!drag.active && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > DRAG_THRESHOLD) {
          drag.active = true;
          startGesture();
        }
        if (drag.active) {
          const from = groundAt(drag.x, drag.y);
          const to = groundAt(e.clientX, e.clientY);
          if (from && to) {
            target.current.add(from.sub(to));
            apply();
            changed = true;
          }
        }
        drag.x = e.clientX;
        drag.y = e.clientY;
        return;
      }
      if (pts.size !== 2 || !last) return;
      const now = pinchState();
      const from = groundAt(last.mx, last.my);
      const to = groundAt(now.mx, now.my);
      if (from && to) {
        target.current.add(from.sub(to));
        apply();
      }
      if (last.dist > 0) zoomAround(factor.current * (now.dist / last.dist), now.mx, now.my);
      changed = true;
      last = now;
    };
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size < 2) last = null;
      if (drag && drag.id === e.pointerId) drag = null;
      if (pts.size === 0) {
        endGesture();
        if (changed) report.current?.(view()); // se guarda al terminar el gesto, no durante
        changed = false;
      }
    };
    let wheelTimer: ReturnType<typeof setTimeout> | null = null;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAround(factor.current * Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
      if (wheelTimer) clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => report.current?.(view()), 300);
    };

    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      if (wheelTimer) clearTimeout(wheelTimer);
      resetGestures();
    };
  }, [camera, gl]);

  return null;
}
