// Ficha de un hábito: progreso, historial editable y acciones (editar, archivar, borrar).
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { ISODate } from '../../core/types';
import { addDays, compareDays, localDay } from '../../core/habits/dates';
import { isActiveOn, isDueOn, progressOn } from '../../core/habits/progress';
import { describeFrequency, describeProgress } from '../../core/habits/describe';
import { monthRange, rangeStats, weekRange } from '../../core/habits/stats';
import { archiveHabit, deleteHabitForever, restoreHabit, useCategories, useHabits, useLogs } from '../../data/habitsRepo';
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
        </p>
      </header>

      {habit.description && <p className="muted">{habit.description}</p>}

      {!habit.archivedAt && (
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
        <h2>Historial</h2>
        <p className="muted small">Puedes corregir cualquier día pasado.</p>
        <ul className="history">
          {days.map((d) => {
            const amount = hl.find((l) => l.date === d)?.amount ?? 0;
            const active = isActiveOn(habit, d);
            const due = isDueOn(habit, d);
            return (
              <li key={d} className={!due && habit.frequency.kind === 'weekdays' ? 'off' : ''}>
                <span>
                  {dayLabel(d, today)}
                  {habit.frequency.kind === 'weekdays' && !due && active && <small className="muted"> · no toca</small>}
                </span>
                {active || amount > 0 ? <LogControl habit={habit} day={d} amount={amount} /> : <small className="muted">archivado</small>}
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
