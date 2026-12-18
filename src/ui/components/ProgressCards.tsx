// Tarjeta de progreso del día (anillo) y tarjeta pequeña de racha global.
import type { GlobalWeek, Streaks } from '../../core/habits/streaks';
import { GLOBAL_THRESHOLD } from '../../core/habits/streaks';

export function DayProgressCard({
  done,
  total,
  periodicDone,
  periodicTotal,
  isToday,
}: {
  done: number;
  total: number;
  periodicDone: number;
  periodicTotal: number;
  isToday: boolean;
}) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const r = 32;
  const c = 2 * Math.PI * r;
  return (
    <section className="card progress-card" aria-label="Progreso del día">
      <div className="progress-main">
        <svg className="ring" viewBox="0 0 80 80" width="84" height="84" aria-hidden="true">
          <circle cx="40" cy="40" r={r} className="ring-bg" />
          {total > 0 && (
            <circle cx="40" cy="40" r={r} className="ring-fg" strokeDasharray={`${(c * pct) / 100} ${c}`} transform="rotate(-90 40 40)" />
          )}
          <text x="40" y="45" textAnchor="middle" className="ring-text">
            {total ? `${pct}%` : '—'}
          </text>
        </svg>
        <div className="progress-text">
          {total ? (
            <>
              <strong>
                {done} de {total}
              </strong>
              <span>hábitos del día {isToday ? 'completados' : 'completados ese día'}</span>
            </>
          ) : (
            <>
              <strong>Sin hábitos diarios</strong>
              <span>{isToday ? 'Hoy' : 'Ese día'} no toca ninguno.</span>
            </>
          )}
        </div>
      </div>
      {periodicTotal > 0 && (
        <div className="progress-secondary">
          <div>
            <span>Objetivos semanales y mensuales</span>
            <strong>
              {periodicDone} de {periodicTotal}
            </strong>
          </div>
          <span className="bar">
            <span style={{ width: `${(periodicDone / periodicTotal) * 100}%` }} />
          </span>
        </div>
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
