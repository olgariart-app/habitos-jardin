// Controles del modo de edición (HTML encima del jardín): el botón para entrar y, mientras
// se edita, el aviso de que se está editando, lo que no está bien colocado y los botones
// Cancelar y Guardar. Guardar solo funciona si la distribución es válida.
import { useState } from 'react';
import type { SceneDef } from '../../core/game/catalog/scenes';
import { normalizeLayout, validateLayout } from '../../core/game/layout';
import { useRuntime } from '../engine/runtime';
import './edit.css';

export function EditButton({ onStart }: { onStart: () => void }) {
  const editing = useRuntime((s) => s.edit !== null);
  if (editing) return null;
  return (
    <button type="button" className="edit-toggle" onClick={onStart} aria-label="Editar jardín">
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
      <span>Editar jardín</span>
    </button>
  );
}

export function EditBar({ base, onSave, onCancel }: { base: SceneDef; onSave: () => Promise<string | null>; onCancel: () => void }) {
  const edit = useRuntime((s) => s.edit);
  const saved = useRuntime((s) => s.layout);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!edit) return null;
  const problems = validateLayout(base, edit.draft);
  const changed = JSON.stringify(normalizeLayout(base, edit.draft)) !== JSON.stringify(normalizeLayout(base, saved));
  const selected = base.movables?.find((m) => m.id === edit.selected);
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
  return (
    <>
      <div className="edit-banner" role="status">
        <strong>Editando el jardín</strong>
        {problems.length ? (
          <span className="edit-problem">{problems[0].message}</span>
        ) : (
          <span>{selected ? `${selected.name}: arrástrala a su nuevo sitio.` : 'Arrastra la casa o una parcela para cambiarla de sitio.'}</span>
        )}
        {error && <span className="edit-problem">{error}</span>}
      </div>
      <div className="edit-actions">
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
