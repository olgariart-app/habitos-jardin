// Panel de lo que no es una parcela: puertas, salidas y escaleras (pasar a otra zona), la
// tienda del pueblo, la estación de cocina y el escaparate. Aparece cuando el personaje ha
// llegado (nunca mientras camina) y se cierra al tocar otro sitio. Toda la lógica está en
// core/game (kitchen.ts, showcase.ts); aquí solo se muestran los datos y se llama a guardar.
import { useEffect, useState, type ReactNode } from 'react';
import { getItem, itemCount } from '../../core/game/catalog/items';
import { getMachine, listRecipes, recipeAvailable, recipesFor } from '../../core/game/catalog/kitchen';
import type { InteractableDef, SceneDef } from '../../core/game/catalog/scenes';
import type { Interactable } from '../../core/game/interactions';
import { jobReady, missingFor, remainingMs } from '../../core/game/kitchen';
import { quantityOf } from '../../core/game/inventory';
import { getDB } from '../../data/db';
import { useEconomy } from '../../data/game/economyRepo';
import { collectCooking, showOnShowcase, startCooking, takeFromShowcase, useKitchen, useShowcase } from '../../data/game/kitchenRepo';
import { ItemIcon } from '../../shared/ItemIcon';
import { useRuntime } from '../engine/runtime';
import { closeInteraction } from './controller';
import { countdownText, useNow } from './PlotPanel';
import './plotPanel.css';

type Note = { kind: 'ok' | 'error'; text: string } | null;

/** Una acción a la vez: mientras se guarda, los botones no responden. */
function useRunner() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const run = async (action: () => Promise<{ ok: boolean; message?: string }>, success?: string) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const r = await action();
      setNote(!r.ok ? { kind: 'error', text: r.message ?? 'No se ha podido.' } : success ? { kind: 'ok', text: success } : null);
    } catch {
      setNote({ kind: 'error', text: 'No se ha podido guardar. Inténtalo de nuevo.' });
    } finally {
      setBusy(false);
    }
  };
  return { busy, note, run, setNote };
}

function Shell({ t, chip, children }: { t: InteractableDef; chip?: string; children: ReactNode }) {
  return (
    <section className="plot-panel" aria-label={t.name} data-interactable={t.id}>
      <header className="plot-panel-head">
        <div>
          <h2>{t.name}</h2>
          {chip && <span className="plot-state is-planted">{chip}</span>}
        </div>
        <button type="button" className="plot-close" aria-label="Cerrar" onClick={closeInteraction}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>
      {children}
    </section>
  );
}

function NoteLine({ note }: { note: Note }) {
  if (!note) return null;
  return (
    <p className={`plot-note is-${note.kind}`} role={note.kind === 'error' ? 'alert' : 'status'}>
      {note.text}
    </p>
  );
}

const minutesText = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

/** Estación de cocina: recetas de su máquina, preparar, cuenta atrás y recoger. */
function StationPanel({ t }: { t: InteractableDef }) {
  const kitchen = useKitchen();
  const eco = useEconomy();
  const job = kitchen?.[t.id];
  const now = useNow(!!job);
  const { busy, note, run, setNote } = useRunner();
  useEffect(() => setNote(null), [t.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const machine = t.machineId ? getMachine(t.machineId) : undefined;
  if (!machine) return null;
  const recipes = recipesFor(machine.id).filter(recipeAvailable);
  // Recetas de máquinas que aún no existen: se ven bloqueadas con lo que necesitan.
  const locked = listRecipes().filter((r) => !recipeAvailable(r));
  const db = getDB();

  if (job) {
    const ready = jobReady(job, now);
    const recipe = recipes.find((r) => r.id === job.recipeId) ?? listRecipes().find((r) => r.id === job.recipeId);
    const out = recipe?.output;
    const total = recipe ? recipe.minutes * 60_000 : 1;
    const left = remainingMs(job, now);
    return (
      <Shell t={t} chip={ready ? 'Lista' : 'Preparando'}>
        <div className="plot-planted">
          {out && <ItemIcon id={out.itemId} size={34} />}
          <div className="plot-planted-name">
            <strong>{recipe?.name ?? 'Elaboración'}</strong>
            <span>{ready ? '¡Lista para recoger!' : 'Estará lista en'}</span>
          </div>
          {!ready && (
            <strong className="plot-countdown" role="timer">
              {countdownText(left)}
            </strong>
          )}
        </div>
        {!ready && (
          <div className="plot-bar" aria-hidden="true">
            <i style={{ width: `${Math.round((1 - left / total) * 100)}%` }} />
          </div>
        )}
        {ready && out && (
          <button
            type="button"
            className="plot-harvest"
            disabled={busy}
            onClick={() => void run(() => collectCooking(db, t.id), `Has recogido ${itemCount(out.itemId, out.quantity)}.`)}
          >
            Recoger {itemCount(out.itemId, out.quantity)}
          </button>
        )}
        <NoteLine note={note} />
      </Shell>
    );
  }

  return (
    <Shell t={t} chip="Libre">
      <p className="plot-ask">¿Qué quieres preparar?</p>
      <div className="recipe-list">
        {recipes.map((r) => {
          const missing = eco ? missingFor(eco, r) : [];
          return (
            <div key={r.id} className="recipe" data-recipe={r.id}>
              <ItemIcon id={r.output.itemId} size={30} />
              <div className="recipe-info">
                <strong>{r.name}</strong>
                <small>{r.ingredients.map((i) => `${itemCount(i.itemId, i.quantity)} (tienes ${quantityOf(eco?.items ?? [], i.itemId)})`).join(' · ')}</small>
                <small>Tarda {minutesText(r.minutes)}</small>
              </div>
              <button
                type="button"
                className="plot-btn is-primary"
                disabled={busy || !eco || missing.length > 0}
                onClick={() => void run(() => startCooking(db, t.id, machine.id, r.id), `Preparando: ${r.name.toLowerCase()}.`)}
              >
                Preparar
              </button>
            </div>
          );
        })}
      </div>
      {locked.length > 0 && (
        <details className="recipe-locked">
          <summary>Próximamente ({locked.length})</summary>
          {locked.map((r) => (
            <p key={r.id} data-recipe={r.id}>
              <strong>{r.name}</strong> · necesita {getMachine(r.machineId)?.name.toLowerCase() ?? 'otra máquina'}
            </p>
          ))}
        </details>
      )}
      <NoteLine note={note} />
    </Shell>
  );
}

/** Escaparate: exponer elaboraciones del inventario en sus huecos y retirarlas. */
function ShowcasePanel({ t }: { t: InteractableDef }) {
  const shown = useShowcase();
  const eco = useEconomy();
  const [choosing, setChoosing] = useState<string | null>(null);
  const { busy, note, run } = useRunner();
  const db = getDB();
  const slots = t.slots ?? [];
  const crafted = (eco?.items ?? []).filter((i) => i.quantity > 0 && getItem(i.itemId)?.crafted);
  const slotIds = slots.map((s) => s.id);
  return (
    <Shell t={t} chip={`${Object.keys(shown ?? {}).length} de ${slots.length}`}>
      <div className="showcase-slots">
        {slots.map((s, i) => {
          const item = shown?.[s.id]?.itemId;
          return (
            <div key={s.id} className={`showcase-slot${choosing === s.id ? ' is-choosing' : ''}${item ? ' is-full' : ''}`} data-slot={s.id}>
              <span className="showcase-num">{i + 1}</span>
              {item ? <ItemIcon id={item} size={30} /> : <span className="showcase-empty">Vacío</span>}
              {item ? (
                <button
                  type="button"
                  className="plot-btn"
                  aria-label={`Retirar ${getItem(item)?.name.toLowerCase() ?? ''}`}
                  disabled={busy}
                  onClick={() => void run(() => takeFromShowcase(db, s.id), `${getItem(item)?.name ?? 'Producto'}: ha vuelto al inventario.`)}
                >
                  Retirar
                </button>
              ) : (
                <button type="button" className="plot-btn" disabled={busy || !crafted.length} onClick={() => setChoosing(choosing === s.id ? null : s.id)}>
                  Exponer
                </button>
              )}
            </div>
          );
        })}
      </div>
      {choosing && (
        <div className="plot-crops" aria-label="Elige qué exponer">
          {crafted.map((c) => (
            <button
              key={c.itemId}
              type="button"
              className="plot-crop"
              disabled={busy}
              onClick={() =>
                void run(
                  async () => {
                    const r = await showOnShowcase(db, choosing, c.itemId, slotIds);
                    if (r.ok) setChoosing(null);
                    return r;
                  },
                  `${getItem(c.itemId)?.name ?? 'Producto'} en el escaparate.`,
                )
              }
            >
              <ItemIcon id={c.itemId} size={30} />
              <span>
                {getItem(c.itemId)?.name}
                <small>{c.quantity === 1 ? '1 unidad' : `${c.quantity} unidades`}</small>
              </span>
            </button>
          ))}
        </div>
      )}
      {!crafted.length && <p className="showcase-hint">No tienes elaboraciones en el inventario. Prepáralas en la encimera.</p>}
      <NoteLine note={note} />
    </Shell>
  );
}

export function InteractPanel({ scene, onTravel, onOpenBazaar }: { scene: SceneDef; onTravel: (t: Interactable) => void; onOpenBazaar?: () => void }) {
  const active = useRuntime((s) => (s.active && s.active.kind !== 'plot' && !s.walker?.path.length ? s.active : null));
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeInteraction();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
  if (!active) return null;
  // La ficha actual (por si la distribución ha movido la puerta).
  const t = scene.interactables?.find((i) => i.id === active.id) ?? active;
  if (t.kind === 'estacion') return <StationPanel t={t} />;
  if (t.kind === 'escaparate') return <ShowcasePanel t={t} />;
  if (t.kind === 'tienda')
    return (
      <Shell t={t}>
        <p className="plot-ask">Ropa, accesorios y decoración para el jardín, la casa y el restaurante.</p>
        <button type="button" className="plot-harvest" onClick={onOpenBazaar} disabled={!onOpenBazaar}>
          {t.action ?? 'Entrar'}
        </button>
      </Shell>
    );
  return (
    <Shell t={t}>
      <button type="button" className="plot-harvest" onClick={() => onTravel(active)}>
        {t.action ?? 'Pasar'}
      </button>
    </Shell>
  );
}
