import type { ReactNode } from 'react';

export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <header className="screen-header">
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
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
