// Panel pequeño de una parcela. Aparece cuando el personaje ha llegado a su lado (nunca
// mientras camina) y desaparece al cerrarlo, al tocar otro sitio o al alejarse. Muestra el
// nombre y el estado de la parcela y, si está vacía, los cultivos que se pueden plantar
// (todos los del catálogo, así un cultivo nuevo aparece sin tocar este panel) con las semillas
// que quedan. Si está plantada, la cuenta atrás y la opción de quitar el cultivo; si está
// madura, el botón de recoger.
import { useEffect, useState } from 'react';
import { getCrop, listCrops } from '../../core/game/catalog/crops';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { emptyPlot, plotGrowth, plotStatus } from '../../core/game/crops';
import { itemCount } from '../../core/game/catalog/items';
import { quantityOf } from '../../core/game/inventory';
import { useEconomy } from '../../data/game/economyRepo';
import { ItemIcon } from '../../shared/ItemIcon';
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

const two = (n: number) => String(n).padStart(2, '0');

/**
 * Tiempo que falta: «2 h 35 min» si falta una hora o más; en la última hora, minutos y
 * segundos («45 min 12 s», «08 min 05 s»).
 */
export function countdownText(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h > 0 ? `${h} h ${two(m)} min` : `${two(m)} min ${two(total % 60)} s`;
}

/**
 * Hora actual, renovada cada segundo mientras el panel está abierto y al volver a la app.
 * Solo vuelve a pintar el panel (HTML), nunca el jardín 3D.
 */
export function useNow(on: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [on]);
  return now;
}

export function PlotPanel({
  scene,
  onPlant,
  onHarvest,
  onRemove,
  onOpenShop,
}: {
  scene: SceneDef;
  /** Devuelven null si ha ido bien o el mensaje de por qué no se ha podido. */
  onPlant: (plotId: string, cropId: string) => Promise<string | null>;
  onHarvest: (plotId: string) => Promise<string | null>;
  onRemove: (plotId: string) => Promise<void>;
  onOpenShop?: () => void;
}) {
  const active = useRuntime((s) => (s.active?.kind === 'plot' && !s.walker?.path.length ? s.active : null));
  const saved = useRuntime((s) => (active ? (s.plots[active.id] ?? null) : null));
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const economy = useEconomy();
  const planted = !!saved?.cropId;
  const now = useNow(!!active && planted);

  // Al cambiar de parcela se olvidan la confirmación y los avisos.
  useEffect(() => {
    setConfirming(false);
    setNote(null);
  }, [active?.id]);
  useEffect(() => setConfirming(false), [saved?.cropId]);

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

  // Un solo toque cuenta: mientras se guarda, los botones no responden.
  const run = async (action: () => Promise<string | null | void>, success?: string) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const error = await action();
      setNote(error ? { kind: 'error', text: error } : success ? { kind: 'ok', text: success } : null);
    } catch {
      setNote({ kind: 'error', text: 'No se ha podido guardar. Inténtalo de nuevo.' });
    } finally {
      setBusy(false);
    }
  };
  const seeds = (cropId: string) => {
    const seed = getCrop(cropId)?.seedItemId;
    return seed ? quantityOf(economy?.items ?? [], seed) : Infinity;
  };
  const crops = listCrops();
  const noSeeds = !!economy && crops.every((c) => seeds(c.id) < 1);
  const growth = plotGrowth(plot, crop, now);
  const chip = empty ? 'Vacía' : !growth ? 'Plantada' : growth.ready ? 'Lista' : crop!.stages[growth.stageIndex].name;

  return (
    <section className="plot-panel" aria-label={name} data-plot={plot.id}>
      <header className="plot-panel-head">
        <div>
          <h2>{name}</h2>
          <span className={`plot-state ${empty ? 'is-empty' : growth?.ready ? 'is-ready' : 'is-planted'}`}>{chip}</span>
        </div>
        <button type="button" className="plot-close" aria-label="Cerrar" onClick={closeInteraction}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>
      {empty ? (
        <>
          <p className="plot-ask">{noSeeds ? 'No tienes semillas.' : '¿Qué quieres plantar?'}</p>
          <div className="plot-crops">
            {crops.map((c) => {
              const n = seeds(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className="plot-crop"
                  disabled={busy || !economy || n < 1}
                  onClick={() => void run(() => onPlant(plot.id, c.id))}
                >
                  <ItemIcon id={c.id} size={30} />
                  <span>
                    {c.name}
                    {Number.isFinite(n) && <small>{n === 1 ? '1 semilla' : `${n} semillas`}</small>}
                  </span>
                </button>
              );
            })}
          </div>
          {onOpenShop && crops.some((c) => seeds(c.id) < 1) && (
            <button type="button" className="plot-link" onClick={onOpenShop}>
              Comprar semillas en la tienda
            </button>
          )}
        </>
      ) : (
        <>
          <div className="plot-planted">
            <ItemIcon id={plot.cropId!} size={34} />
            <div className="plot-planted-name">
              <strong>{crop?.name ?? 'Cultivo'}</strong>
              {growth && <span>{growth.ready ? '¡Lista para recoger!' : 'Estará lista en'}</span>}
            </div>
            {growth && !growth.ready && (
              <strong className="plot-countdown" role="timer">
                {countdownText(growth.remainingMs)}
              </strong>
            )}
          </div>
          {growth && !growth.ready && (
            <div className="plot-bar" aria-hidden="true">
              <i style={{ width: `${Math.round(growth.progress * 100)}%` }} />
            </div>
          )}
          {growth?.ready ? (
            <button
              type="button"
              className="plot-harvest"
              disabled={busy}
              onClick={() =>
                void run(
                  () => onHarvest(plot.id),
                  crop?.harvestItemId ? `Has recogido ${itemCount(crop.harvestItemId, crop.harvestQuantity ?? 1)}.` : undefined,
                )
              }
            >
              {crop?.harvestItemId ? `Recoger ${itemCount(crop.harvestItemId, crop.harvestQuantity ?? 1)}` : 'Recoger'}
            </button>
          ) : confirming ? (
            <div className="plot-confirm">
              <span>¿Quitar {crop ? `la ${crop.name.toLowerCase()}` : 'el cultivo'}? La parcela quedará vacía y se perderá la semilla.</span>
              <div>
                <button type="button" className="plot-btn" disabled={busy} onClick={() => setConfirming(false)}>
                  Cancelar
                </button>
                <button type="button" className="plot-btn is-danger" disabled={busy} onClick={() => void run(() => onRemove(plot.id))}>
                  Quitar
                </button>
              </div>
            </div>
          ) : (
            <div className="plot-foot">
              {plot.plantedAt && <span>{plantedText(plot.plantedAt, now)}</span>}
              <button type="button" className="plot-remove" onClick={() => setConfirming(true)}>
                Quitar cultivo
              </button>
            </div>
          )}
        </>
      )}
      {note && (
        <p className={`plot-note is-${note.kind}`} role={note.kind === 'error' ? 'alert' : 'status'}>
          {note.text}
        </p>
      )}
    </section>
  );
}
