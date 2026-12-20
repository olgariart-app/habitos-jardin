// Modo de edición dentro del lienzo: marca en el suelo lo que se puede mover (verde si está
// bien colocado, rojo si no), sea un elemento de la zona o una decoración, y permite
// arrastrarlo con el dedo. Toda la lógica (cuadrícula
// interna, límites, solapes, caminos) es de core/game/layout.ts; aquí solo se traduce el dedo
// a un punto del suelo. Sirve para cualquier elemento movible de la zona, no solo el jardín.
import { useEffect, useMemo, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { editItemsOf, placeWithin, validateLayout, type EditItem } from '../../core/game/layout';
import { setItemDrag } from '../camera/gestures';
import { getRuntime, setRuntime, useRuntime } from '../engine/runtime';

/** Altura de la zona que se toca para coger cada tipo de elemento. */
const PICK_HEIGHT: Record<EditItem['kind'], number> = { edificio: 2.2, parcela: 0.7, decoracion: 1 };
const COLORS = { ok: '#7fbf6a', selected: '#f2c14e', bad: '#e0604f' };
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export function EditLayer({ base }: { base: SceneDef }) {
  const edit = useRuntime((s) => s.edit);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const drag = useRef<{ id: string; pointerId: number; offset: { x: number; z: number } } | null>(null);

  const draft = edit?.draft;
  const decor = edit?.decor;
  const items = useMemo(() => editItemsOf(base, draft ?? {}, decor ?? []), [base, draft, decor]);
  const bad = useMemo(() => new Set(draft ? validateLayout(base, draft, decor ?? []).map((p) => p.id) : []), [base, draft, decor]);

  useEffect(() => {
    invalidate();
  }, [draft, decor, edit?.selected, invalidate]);

  // Seguir el dedo mientras arrastra (también fuera del elemento) y soltar.
  useEffect(() => {
    if (!edit) return;
    const el = gl.domElement;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();
    const groundAt = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null;
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      const p = groundAt(e);
      const rt = getRuntime();
      if (!p || !rt.edit) return;
      const m = editItemsOf(base, rt.edit.draft, rt.edit.decor).find((i) => i.id === d.id);
      if (!m) return;
      const next = placeWithin(base, m, { x: p.x + d.offset.x, z: p.z + d.offset.z });
      if (next.x === m.center.x && next.z === m.center.z) return; // solo cambia al pasar de casilla
      if (m.kind === 'decoracion') {
        setRuntime({ edit: { ...rt.edit, decor: rt.edit.decor.map((x) => (x.id === d.id ? { ...x, x: next.x, z: next.z } : x)) } });
      } else setRuntime({ edit: { ...rt.edit, draft: { ...rt.edit.draft, [d.id]: next } } });
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      drag.current = null;
      setItemDrag(false);
      const rt = getRuntime();
      if (rt.edit) setRuntime({ edit: { ...rt.edit, dragging: false } });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (drag.current) setItemDrag(false);
      drag.current = null;
    };
  }, [edit !== null, base, camera, gl]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!edit) return null;

  const start = (id: string, center: { x: number; z: number }) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (drag.current) return; // un solo dedo arrastra
    // Desde el punto del suelo bajo el dedo (no el de la caja que se toca, que está más alta):
    // así el elemento no salta al empezar a arrastrar.
    const ground = e.ray.intersectPlane(GROUND, new THREE.Vector3()) ?? e.point;
    drag.current = { id, pointerId: e.pointerId, offset: { x: center.x - ground.x, z: center.z - ground.z } };
    setItemDrag(true);
    setRuntime({ edit: { ...edit, selected: id, dragging: true } });
  };

  return (
    <group name="edicion">
      {items.map((m) => {
        const color = bad.has(m.id) ? COLORS.bad : edit.selected === m.id ? COLORS.selected : COLORS.ok;
        const h = m.layer === 'suelo' ? 0.25 : (PICK_HEIGHT[m.kind] ?? 1);
        return (
          <group key={m.id} position={[m.center.x, 0, m.center.z]} name={`editable-${m.id}`}>
            {/* Huella en el suelo: relleno suave y borde. */}
            {/* Relleno sobre el suelo (o sobre la tierra del bancal) y borde siempre visible. */}
            <mesh position={[0, m.kind === 'parcela' ? 0.21 : m.layer === 'suelo' ? 0.06 : 0.04, 0]} rotation-x={-Math.PI / 2} renderOrder={10}>
              <planeGeometry args={[m.w, m.d]} />
              <meshBasicMaterial color={color} transparent opacity={0.35} depthWrite={false} />
            </mesh>
            <Outline w={m.w} d={m.d} color={color} />
            {/* Zona invisible para coger el elemento con el dedo. */}
            <mesh position={[0, h / 2, 0]} onPointerDown={start(m.id, m.center)} name={`coger-${m.id}`}>
              <boxGeometry args={[m.w, h, m.d]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Outline({ w, d, color }: { w: number; d: number; color: string }) {
  const geo = useMemo(() => {
    const plane = new THREE.PlaneGeometry(w, d);
    const edges = new THREE.EdgesGeometry(plane);
    plane.dispose();
    return edges;
  }, [w, d]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <lineSegments geometry={geo} position={[0, 0.05, 0]} rotation-x={-Math.PI / 2} renderOrder={11}>
      <lineBasicMaterial color={color} depthTest={false} transparent />
    </lineSegments>
  );
}
