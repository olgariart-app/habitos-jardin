// Panel pequeño de una parcela. Aparece cuando el personaje ha llegado a su lado (nunca
// mientras camina) y desaparece al cerrarlo, al tocar otro sitio o al alejarse. Muestra el
// nombre y el estado de la parcela y, si está vacía, los cultivos que se pueden plantar
// (todos los del catálogo, así un cultivo nuevo aparece sin tocar este panel).
import { useEffect, useState } from 'react';
import { getCrop, listCrops } from '../../core/game/catalog/crops';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { emptyPlot, plotStatus } from '../../core/game/crops';
import { CropIcon } from '../crops/CropIcon';
import { useRuntime } from '../engine/runtime';
import { closeInteraction } from './controller';
import './plotPanel.css';

function plantedText(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff === 0) return `Plantada hoy a las ${time}`;
  if (diff === 1) return `Plantada ayer a las ${time}`;
  return `Plantada el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las ${time}`;
}

export function PlotPanel({ scene, onPlant }: { scene: SceneDef; onPlant: (plotId: string, cropId: string) => Promise<void> }) {
  const active = useRuntime((s) => (s.active?.kind === 'plot' && !s.walker?.path.length ? s.active : null));
  const saved = useRuntime((s) => (active ? (s.plots[active.id] ?? null) : null));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeInteraction();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  if (!active) return null;
  const plot = saved ?? emptyPlot(active.id, scene.id);
  const slot = scene.plots.find((p) => p.id === active.id);
  const name = slot?.name ?? 'Parcela';
  const empty = plotStatus(plot) === 'vacia';
  const crop = plot.cropId ? getCrop(plot.cropId) : undefined;

  const choose = async (cropId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await onPlant(plot.id, cropId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="plot-panel" aria-label={name} data-plot={plot.id}>
      <header className="plot-panel-head">
        <div>
          <h2>{name}</h2>
          <span className={`plot-state ${empty ? 'is-empty' : 'is-planted'}`}>{empty ? 'Vacía' : 'Plantada'}</span>
        </div>
        <button type="button" className="plot-close" aria-label="Cerrar" onClick={closeInteraction}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>
      {empty ? (
        <>
          <p className="plot-ask">¿Qué quieres plantar?</p>
          <div className="plot-crops">
            {listCrops().map((c) => (
              <button key={c.id} type="button" className="plot-crop" disabled={busy} onClick={() => void choose(c.id)}>
                <CropIcon cropId={c.id} size={30} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="plot-planted">
          <CropIcon cropId={plot.cropId!} size={34} />
          <div>
            <strong>{crop?.name ?? 'Cultivo'}</strong>
            {plot.plantedAt && <span>{plantedText(plot.plantedAt)}</span>}
          </div>
        </div>
      )}
    </section>
  );
}
