// Hoja que sube desde abajo, para paneles que no son una pregunta (tienda, inventario).
// Se cierra con la ✕, tocando fuera o con Escape; cerrar no cambia ningún dato.
import { useEffect, type ReactNode } from 'react';

export function Sheet({ title, onClose, children, aside }: { title: string; onClose: () => void; children: ReactNode; aside?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="dialog-backdrop sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="dialog sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-head">
          <h2>{title}</h2>
          {aside}
          <button type="button" className="sheet-close" aria-label="Cerrar" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
