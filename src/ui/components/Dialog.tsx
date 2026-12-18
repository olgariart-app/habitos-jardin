// Ventana de confirmación propia (no usa alert/confirm del navegador).
import type { ReactNode } from 'react';

export type DialogAction = {
  label: string;
  kind?: 'primary' | 'danger' | 'secondary';
  onClick: () => void;
};

export function Dialog({ title, children, actions }: { title: string; children: ReactNode; actions: DialogAction[] }) {
  return (
    <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="dialog">
        <h2>{title}</h2>
        <div className="dialog-body">{children}</div>
        <div className="dialog-actions">
          {actions.map((a) => (
            <button key={a.label} className={`btn ${a.kind ?? 'secondary'}`} onClick={a.onClick}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
