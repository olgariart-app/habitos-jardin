// Contador encima de cada parcela plantada, visible sin tocarla: «2 h 35 min», «45 min 12 s»
// o «¡Lista!». Es HTML encima del lienzo (no 3D): el texto cambia cada segundo sin volver a
// dibujar el jardín. Su posición se recoloca solo cuando el jardín se dibuja (al mover la
// cámara o al cambiar algo), proyectando el punto de la parcela a la pantalla.
import { useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { getCrop } from '../../core/game/catalog/crops';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { plotGrowth } from '../../core/game/crops';
import { useRuntime } from '../engine/runtime';
import { countdownText } from '../interaction/PlotPanel';

/** Altura (m) sobre la parcela a la que se ancla el contador. */
const LABEL_HEIGHT = 0.7;

// Elementos de los contadores por parcela (los crea la capa HTML y los coloca el lienzo).
const elements = new Map<string, HTMLElement>();

/** Dentro del lienzo: coloca cada contador sobre su parcela cada vez que se dibuja el jardín. */
export function PlotLabelTracker({ scene }: { scene: SceneDef }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const plots = useRuntime((s) => s.plots);
  const v = new Vector3();
  // Al aparecer o cambiar un contador, un dibujo para colocarlo.
  useEffect(() => {
    const id = requestAnimationFrame(() => invalidate());
    return () => cancelAnimationFrame(id);
  }, [plots, invalidate]);
  useFrame(() => {
    for (const slot of scene.plots) {
      const el = elements.get(slot.id);
      if (!el) continue;
      v.set(slot.center.x, LABEL_HEIGHT, slot.center.z).project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      el.style.visibility = 'visible';
    }
  });
  return null;
}

/** Fuera del lienzo: los contadores en sí. */
export function PlotLabels({ scene }: { scene: SceneDef }) {
  const plots = useRuntime((s) => s.plots);
  const [now, setNow] = useState(() => Date.now());
  const growing = Object.values(plots).some((p) => p.cropId);
  useEffect(() => {
    if (!growing) return;
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [growing]);
  return (
    <div className="plot-labels" aria-hidden="true">
      {scene.plots.map((slot) => {
        const plot = plots[slot.id];
        const g = plot?.cropId ? plotGrowth(plot, getCrop(plot.cropId), new Date(now)) : null;
        if (!g) return null;
        return (
          <div
            key={slot.id}
            data-plot={slot.id}
            className={`plot-label ${g.ready ? 'is-ready' : ''}`}
            ref={(el) => {
              if (el) elements.set(slot.id, el);
              else elements.delete(slot.id);
            }}
          >
            {g.ready ? '¡Lista!' : countdownText(g.remainingMs)}
          </div>
        );
      })}
    </div>
  );
}
