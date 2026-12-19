import type { ReactNode } from 'react';

export function ScreenHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className={`screen-header ${action ? 'with-action' : ''}`}>
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function ComingSoon({ phase, children }: { phase: string; children: ReactNode }) {
  return (
    <section className="card empty">
      <p className="eyebrow">{phase}</p>
      <p>{children}</p>
    </section>
  );
}
