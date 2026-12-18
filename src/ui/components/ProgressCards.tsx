// Tarjeta de progreso del día (anillo) y tarjeta pequeña de racha global.
import type { ReactNode } from 'react';
import type { GlobalWeek, Streaks } from '../../core/habits/streaks';
import { GLOBAL_THRESHOLD } from '../../core/habits/streaks';

export function DayProgressCard({ done, total, isToday }: { done: number; total: number; isToday: boolean }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="card progress-card" aria-label="Progreso del día">
      <div className="progress-head">
        <h2>{isToday ? 'Progreso de hoy' : 'Progreso de ese día'}</h2>
        {total > 0 && <strong className="progress-pct">{pct}%</strong>}
      </div>
      {total > 0 ? (
        <>
          <p className="progress-count">
            <strong>
              {done} de {total}
            </strong>{' '}
            {total === 1 ? 'hábito' : 'hábitos'}
          </p>
          <span className="bar big">
            <span style={{ width: `${pct}%` }} />
          </span>
        </>
      ) : (
        <p className="muted small">{isToday ? 'Hoy' : 'Ese día'} no toca ningún hábito diario.</p>
      )}
    </section>
  );
}

const ico = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
export const IconWeek = () => (
  <svg {...ico}>
    <rect x="4" y="5" width="16" height="15" rx="3" />
    <path d="M8 3v4M16 3v4M4 10h16M8 14.5h8" />
  </svg>
);
export const IconMonth = () => (
  <svg {...ico}>
    <rect x="4" y="5" width="16" height="15" rx="3" />
    <path d="M8 3v4M16 3v4M4 10h16" />
    <path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01" strokeWidth="2.4" />
  </svg>
);
export const IconInterval = () => (
  <svg {...ico}>
    <path d="M19 8a7.5 7.5 0 0 0-13.5 1.5M5 16a7.5 7.5 0 0 0 13.5-1.5" />
    <path d="M19 4v4h-4M5 20v-4h4" />
  </svg>
);

/** Tarjeta secundaria: objetivos de un tipo de periodo (cada hábito cuenta una vez). */
export function PeriodCard({
  icon,
  title,
  done,
  total,
  pct,
  noun,
  empty,
}: {
  icon: ReactNode;
  title: string;
  done: number;
  total: number;
  pct: number;
  noun: string;
  empty: string;
}) {
  return (
    <section className="card period-card" aria-label={title}>
      <div className="period-head">
        <span className="period-icon">{icon}</span>
        <span className="period-title">{title}</span>
      </div>
      {total > 0 ? (
        <>
          <div className="period-nums">
            <strong>
              {done} de {total}
            </strong>
            <span className="period-pct">{pct}%</span>
          </div>
          <p className="period-count">{noun}</p>
          <span className="bar">
            <span style={{ width: `${pct}%` }} />
          </span>
        </>
      ) : (
        <p className="period-empty">{empty}</p>
      )}
    </section>
  );
}

export function StreakCard({ streaks, onOpen }: { streaks: Streaks & { weeks: GlobalWeek[] }; onOpen: () => void }) {
  const w = (n: number) => `${n} ${n === 1 ? 'semana' : 'semanas'}`;
  const recent = streaks.weeks.slice(-8);
  return (
    <button className="card streak-card" onClick={onOpen} aria-label="Ver la constancia en Evolución">
      <svg className="flame" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path
          d="M12 2.5c.6 3-1.6 4.6-2.9 6.3C7.7 10.6 7 12.2 7 14.2 7 17.4 9.3 20 12 20s5-2.6 5-5.8c0-2-1-3.6-2-4.8-.3 1.3-1 2.2-2 2.6.4-3.4-.6-6.9-1-9.5z"
          fill="currentColor"
        />
      </svg>
      <span className="streak-text">
        <strong>{w(streaks.current)} de racha</strong>
        <small>Mejor marca: {w(streaks.best)}</small>
      </span>
      <span className="streak-weeks" aria-hidden="true" title={`Semanas con ${GLOBAL_THRESHOLD}% o más`}>
        {recent.map((wk) => (
          <i key={wk.range.start} className={wk.counted ? 'on' : wk.rate === null ? 'none' : ''} />
        ))}
      </span>
      <span className="streak-go" aria-hidden="true">
        ›
      </span>
    </button>
  );
}
