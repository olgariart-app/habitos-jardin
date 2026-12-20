// Controles del modo de edición (HTML encima de la zona): el botón para entrar y, mientras
// se edita, el aviso de lo que se está editando, lo que no está bien colocado, las acciones
// del objeto elegido (girar, guardar en el inventario), la bandeja para añadir decoración
// comprada y los botones Cancelar y Guardar. Guardar solo funciona si todo es válido.
// Solo se puede añadir lo comprado que no está ya colocado (en esta zona o en otra).
import { useState } from 'react';
import { decorForScene, getDecor } from '../../core/game/catalog/decor';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { countPlaced, findFreeSpot, normalizeDecor, normalizeLayout, validateLayout } from '../../core/game/layout';
import { getDB } from '../../data/db';
import { useDecorStock } from '../../data/game/layoutRepo';
import { DecorIcon } from '../../shared/DecorIcon';
import { getRuntime, setRuntime, useRuntime } from '../engine/runtime';
import './edit.css';

export function EditButton({ base, onStart }: { base: SceneDef; onStart: () => void }) {
  const editing = useRuntime((s) => s.edit !== null);
  if (editing) return null;
  const label = base.id === 'jardin' ? 'Editar jardín' : 'Decorar';
  return (
    <button type="button" className="edit-toggle" onClick={onStart} aria-label={label}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{label}</span>
    </button>
  );
}

const newId = (itemId: string) => `${itemId}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

/** Bandeja con la decoración comprada que queda por colocar y se puede poner en esta zona. */
function DecorTray({ base, onClose }: { base: SceneDef; onClose: () => void }) {
  const stock = useDecorStock(getDB());
  const edit = useRuntime((s) => s.edit);
  const savedHere = useRuntime((s) => s.decor);
  const [msg, setMsg] = useState<string | null>(null);
  if (!edit) return null;
  const allowed = decorForScene(base.id);
  // Lo libre = comprado − colocado en otras zonas − colocado en el borrador de esta.
  const inDraft = countPlaced([edit.decor]);
  const inSaved = countPlaced([savedHere]);
  const rows = allowed
    .map((def) => {
      const s = stock?.find((x) => x.itemId === def.id);
      const elsewhere = (s?.placed ?? 0) - (inSaved[def.id] ?? 0);
      return { def, free: (s?.owned ?? 0) - elsewhere - (inDraft[def.id] ?? 0), owned: s?.owned ?? 0 };
    })
    .filter((r) => r.owned > 0);
  const add = (itemId: string) => {
    const rt = getRuntime();
    if (!rt.edit) return;
    const item = { id: newId(itemId), itemId, rot: 0 };
    const near = rt.walker?.character.position ?? base.spawn;
    const spot = findFreeSpot(base, rt.edit.draft, rt.edit.decor, item, near);
    if (!spot) {
      setMsg('No queda sitio libre: mueve o guarda algo primero.');
      return;
    }
    setRuntime({ edit: { ...rt.edit, decor: [...rt.edit.decor, { ...item, ...spot }], selected: item.id } });
    onClose();
  };
  return (
    <div className="edit-tray" role="dialog" aria-label="Añadir decoración">
      <header>
        <strong>Tu decoración</strong>
        <button type="button" className="edit-tray-close" onClick={onClose} aria-label="Cerrar">
          ✕
        </button>
      </header>
      {!stock ? (
        <p>Cargando…</p>
      ) : rows.length === 0 ? (
        <p>No tienes decoración para esta zona. Puedes comprarla en el bazar del pueblo.</p>
      ) : (
        <ul>
          {rows.map(({ def, free, owned }) => (
            <li key={def.id}>
              <button type="button" className="edit-tray-item" disabled={free < 1} onClick={() => add(def.id)} data-decor={def.id}>
                <DecorIcon id={def.id} size={30} />
                <span>
                  {def.name}
                  <small>{free > 0 ? `${free} guardad${free === 1 ? 'o' : 'os'} de ${owned}` : `Todo colocado (${owned})`}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {msg && <p className="edit-problem">{msg}</p>}
    </div>
  );
}

export function EditBar({ base, onSave, onCancel }: { base: SceneDef; onSave: () => Promise<string | null>; onCancel: () => void }) {
  const edit = useRuntime((s) => s.edit);
  const saved = useRuntime((s) => s.layout);
  const savedDecor = useRuntime((s) => s.decor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tray, setTray] = useState(false);
  if (!edit) return null;
  const problems = validateLayout(base, edit.draft, edit.decor);
  const changed =
    JSON.stringify(normalizeLayout(base, edit.draft)) !== JSON.stringify(normalizeLayout(base, saved)) ||
    JSON.stringify(normalizeDecor(edit.decor)) !== JSON.stringify(normalizeDecor(savedDecor));
  const movable = base.movables?.find((m) => m.id === edit.selected);
  const placed = edit.decor.find((d) => d.id === edit.selected);
  const def = placed ? getDecor(placed.itemId) : undefined;
  const label = base.editLabel ?? 'la zona';
  const save = async () => {
    if (busy || problems.length) return;
    setBusy(true);
    setError(null);
    try {
      const msg = await onSave();
      if (msg) setError(msg);
    } catch {
      setError('No se ha podido guardar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };
  const rotate = () => {
    const rt = getRuntime();
    if (!rt.edit || !placed) return;
    setRuntime({ edit: { ...rt.edit, decor: rt.edit.decor.map((d) => (d.id === placed.id ? { ...d, rot: (d.rot + 1) % 4 } : d)) } });
  };
  const store = () => {
    const rt = getRuntime();
    if (!rt.edit || !placed) return;
    setRuntime({ edit: { ...rt.edit, decor: rt.edit.decor.filter((d) => d.id !== placed.id), selected: null } });
  };
  const hint = movable
    ? `${movable.name}: arrástrala a su nuevo sitio.`
    : def
      ? `${def.name}: arrástralo, gíralo o guárdalo en el inventario.`
      : base.decorZone
        ? 'Arrastra un objeto para moverlo o añade decoración que hayas comprado.'
        : 'Arrastra un elemento para cambiarlo de sitio.';
  return (
    <>
      <div className="edit-banner" role="status">
        <strong>Editando {label}</strong>
        {problems.length ? <span className="edit-problem">{problems[0].message}</span> : <span>{hint}</span>}
        {error && <span className="edit-problem">{error}</span>}
      </div>
      {tray && <DecorTray base={base} onClose={() => setTray(false)} />}
      <div className="edit-actions">
        {(base.decorZone || placed) && (
          <div className="edit-tools">
            {base.decorZone && (
              <button type="button" className="edit-btn is-small" onClick={() => setTray((v) => !v)} disabled={busy}>
                Añadir decoración
              </button>
            )}
            {placed && def?.placement?.rotatable && (
              <button type="button" className="edit-btn is-small" onClick={rotate} disabled={busy}>
                Girar
              </button>
            )}
            {placed && (
              <button type="button" className="edit-btn is-small" onClick={store} disabled={busy}>
                Guardar en inventario
              </button>
            )}
          </div>
        )}
        <button type="button" className="edit-btn" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button
          type="button"
          className="edit-btn is-primary"
          onClick={() => void save()}
          disabled={busy || problems.length > 0}
          aria-disabled={problems.length > 0}
        >
          {changed ? 'Guardar' : 'Guardar sin cambios'}
        </button>
      </div>
    </>
  );
}
