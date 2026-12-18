// Ficha de un hábito: progreso, historial editable y acciones (editar, archivar, borrar).
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { ISODate } from '../../core/types';
import { addDays, compareDays, localDay } from '../../core/habits/dates';
import { habitOn, isActiveOn, isDueOn, isPausedOn, openPause, progressOn } from '../../core/habits/progress';
import { habitStreaks, streakUnit } from '../../core/habits/streaks';
import { describeFrequency, describeProgress } from '../../core/habits/describe';
import { evolution, monthRange, rangeStats, weekRange } from '../../core/habits/stats';
import { archiveHabit, deleteHabitForever, pauseHabit, restoreHabit, resumeHabit, useCategories, useHabits, useLogs } from '../../data/habitsRepo';
import { APP_VERSION, useAppStatus } from '../appStatus';
import { Dialog } from '../components/Dialog';
import { LogControl } from '../components/LogControl';

export function dayLabel(day: ISODate, today: ISODate): string {
  if (day === today) return 'Hoy';
  if (day === addDays(today, -1)) return 'Ayer';
  const s = new Date(`${day}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const STATE_TEXT = { cumplido: 'Cumplido', 'en-curso': 'En curso', 'no-cumplido': 'No cumplido', 'no-toca': 'Hoy no toca' } as const;

export function HabitDetailScreen() {
  const { id } = useParams();
  const nav = useNavigate();
  const habits = useHabits();
  const logs = useLogs();
  const categories = useCategories();
  const { settings } = useAppStatus();
  const [shown, setShown] = useState(14);
  const [modal, setModal] = useState<'none' | 'archive' | 'delete'>('none');
  const [showRuns, setShowRuns] = useState(false);
  const today = localDay();
  const habit = habits?.find((h) => h.id === id);
  const hl = useMemo(() => (logs ?? []).filter((l) => l.habitId === id), [logs, id]);

  if (!habits || !logs) return null;
  if (!habit) {
    return (
      <section className="card empty">
        <p>Este hábito ya no existe.</p>
        <button className="btn link" onClick={() => nav('/habitos')}>
          Volver a hábitos
        </button>
      </section>
    );
  }

  const ws = settings.weekStartsOn;
  const category = categories?.find((c) => c.id === habit.categoryId);
  const progress = progressOn(habit, hl, today, today, ws);
  const week = rangeStats([habit], hl, weekRange(today, ws), today, ws);
  const month = rangeStats([habit], hl, monthRange(today), today, ws);
  const pct = Math.min(100, progress.goal ? (progress.value / progress.goal) * 100 : 0);
  const streaks = habitStreaks(habit, hl, today, ws);
  const unit = streakUnit(habit);
  const n = (k: number) => `${k} ${k === 1 ? unit.one : unit.many}`;
  const pastRuns = streaks.runs.filter((_r, i) => !(i === 0 && streaks.current > 0));
  const evoKind = habit.frequency.kind === 'timesPerMonth' ? 'month' : 'week';
  const evo = evolution([habit], hl, evoKind, evoKind === 'month' ? 6 : 12, today, ws);
  const paused = openPause(habit);
  const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

  // Historial: días desde hoy hacia atrás, sin pasar de la fecha de inicio.
  const days: ISODate[] = [];
  for (let d = today; days.length < shown && compareDays(d, habit.startDate) >= 0; d = addDays(d, -1)) days.push(d);
  const moreAvailable = days.length === shown && compareDays(addDays(days[days.length - 1], -1), habit.startDate) >= 0;

  return (
    <>
      <header className="screen-header with-back">
        <button className="back" onClick={() => nav(-1)}>
          ‹ Volver
        </button>
        <h1>{habit.name}</h1>
        <p>
          {category && (
            <>
              <i className="dot" style={{ background: category.color }} /> {category.name} ·{' '}
            </>
          )}
          {describeFrequency(habit)}
          {habit.archivedAt && <strong className="warn"> · Archivado</strong>}
          {!habit.archivedAt && paused && <strong className="warn"> · En pausa desde el {fmtDay(paused.from)}</strong>}
        </p>
      </header>

      {habit.description && <p className="muted">{habit.description}</p>}

      {!habit.archivedAt && paused && (
        <section className="card">
          <h2>En pausa</h2>
          <p className="muted small">
            Mientras está en pausa no aparece en Hoy, y estos días no cuentan ni en las estadísticas ni en las rachas. Pulsa
            «Reanudar» cuando quieras retomarlo.
          </p>
        </section>
      )}

      {!habit.archivedAt && !paused && (
        <section className="card">
          <h2>Ahora</h2>
          <span className="bar big">
            <span style={{ width: `${pct}%` }} />
          </span>
          <p className="habit-progress">
            {STATE_TEXT[progress.state]} · {describeProgress(habit, progress)}
          </p>
        </section>
      )}

      <section className="card stat-pair">
        <div>
          <strong>{week.rate === null ? '—' : `${week.rate}%`}</strong>
          <span>esta semana ({week.completed} de {week.evaluated})</span>
        </div>
        <div>
          <strong>{month.rate === null ? '—' : `${month.rate}%`}</strong>
          <span>este mes ({month.completed} de {month.evaluated})</span>
        </div>
      </section>
      <p className="muted small">Un periodo que aún no ha terminado solo cuenta cuando ya lo has cumplido.</p>

      <section className="card">
        <h2>Rachas</h2>
        <div className="stat-pair inner">
          <div>
            <strong>{n(streaks.current)}</strong>
            <span>racha actual</span>
          </div>
          <div>
            <strong>{n(streaks.best)}</strong>
            <span>mejor racha</span>
          </div>
        </div>
        {pastRuns.length > 0 && (
          <>
            <h3 className="sub">Rachas anteriores</h3>
            <ul className="runs">
              {pastRuns.slice(0, showRuns ? undefined : 5).map((r) => (
                <li key={r.start}>
                  <span>
                    {fmtDay(r.start)} – {fmtDay(r.end)}
                  </span>
                  <strong>{n(r.length)}</strong>
                </li>
              ))}
            </ul>
            {pastRuns.length > 5 && !showRuns && (
              <button className="btn link" onClick={() => setShowRuns(true)}>
                Ver todas ({pastRuns.length})
              </button>
            )}
          </>
        )}
        <p className="muted small">
          Los días que no tocan, las pausas y el periodo en curso no rompen la racha. Romperla no borra nada: tu récord se conserva.
        </p>
      </section>

      <section className="card">
        <h2>Constancia</h2>
        <p className="muted small">{evoKind === 'month' ? 'Cumplimiento de los últimos meses' : 'Cumplimiento de las últimas 12 semanas'}</p>
        <div className="evo small-evo" role="img" aria-label="Constancia del hábito">
          {evo.map((e) => (
            <div key={e.range.start} className="evo-col">
              <span className="evo-val">{e.rate === null ? '—' : `${e.rate}%`}</span>
              <span className="evo-track">
                <span style={{ height: `${e.rate ?? 0}%` }} />
              </span>
              <span className="evo-label">
                {evoKind === 'week'
                  ? new Date(`${e.range.start}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'numeric' })
                  : new Date(`${e.range.start}T12:00:00`).toLocaleDateString('es-ES', { month: 'short' })}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Historial</h2>
        <p className="muted small">Puedes corregir cualquier día pasado.</p>
        <ul className="history">
          {days.map((d) => {
            const amount = hl.find((l) => l.date === d)?.amount ?? 0;
            const active = isActiveOn(habit, d);
            const due = isDueOn(habit, d);
            const rule = habitOn(habit, d);
            const pausedDay = isPausedOn(habit, d);
            return (
              <li key={d} className={!due && rule.frequency.kind === 'weekdays' ? 'off' : pausedDay ? 'off' : ''}>
                <span>
                  {dayLabel(d, today)}
                  {rule.frequency.kind === 'weekdays' && !due && active && <small className="muted"> · no toca</small>}
                  {pausedDay && <small className="muted"> · en pausa</small>}
                </span>
                {active || amount > 0 ? <LogControl habit={rule} day={d} amount={amount} /> : <small className="muted">{pausedDay ? '' : 'archivado'}</small>}
              </li>
            );
          })}
        </ul>
        {moreAvailable && (
          <button className="btn secondary" onClick={() => setShown(shown + 30)}>
            Ver más días
          </button>
        )}
      </section>

      <div className="row-actions">
        {!habit.archivedAt ? (
          <>
            <button className="btn secondary" onClick={() => nav(`/habitos/${habit.id}/editar`)}>
              Editar
            </button>
            {paused ? (
              <button className="btn primary" onClick={() => void resumeHabit(habit.id)}>
                Reanudar
              </button>
            ) : (
              <button className="btn secondary" onClick={() => void pauseHabit(habit.id)}>
                Pausar
              </button>
            )}
            <button className="btn danger" onClick={() => setModal('archive')}>
              Eliminar
            </button>
          </>
        ) : (
          <>
            <button className="btn primary" onClick={() => void restoreHabit(habit.id)}>
              Recuperar hábito
            </button>
            <button className="btn danger" onClick={() => setModal('delete')}>
              Borrar para siempre
            </button>
          </>
        )}
      </div>

      {modal === 'archive' && (
        <Dialog
          title="¿Eliminar este hábito?"
          actions={[
            { label: 'Cancelar', onClick: () => setModal('none') },
            {
              label: 'Eliminar',
              kind: 'danger',
              onClick: () => {
                setModal('none');
                void archiveHabit(habit.id);
              },
            },
          ]}
        >
          <p>Dejará de aparecer desde hoy, pero su historial se conserva y sigue contando en las estadísticas de los días pasados.</p>
          <p>Lo encontrarás en «Ver todos mis hábitos → Archivados» y podrás recuperarlo.</p>
        </Dialog>
      )}
      {modal === 'delete' && (
        <Dialog
          title="¿Borrar para siempre?"
          actions={[
            { label: 'Cancelar', onClick: () => setModal('none') },
            {
              label: 'Borrar',
              kind: 'danger',
              onClick: () => {
                setModal('none');
                void deleteHabitForever(habit.id, APP_VERSION).then(() => nav('/habitos/todos', { replace: true }));
              },
            },
          ]}
        >
          <p>Se borrará «{habit.name}» con todo su historial ({hl.length} registros).</p>
          <p>Antes se guarda un punto de restauración en Perfil por si te arrepientes.</p>
        </Dialog>
      )}
    </>
  );
}
