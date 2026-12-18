// Pantalla principal: los hábitos del día, marcar rápido y progreso.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { Habit, HabitLog, ISODate } from '../../core/types';
import { addDays, compareDays, localDay } from '../../core/habits/dates';
import { isActiveOn, isDueOn, progressOn, type PeriodProgress } from '../../core/habits/progress';
import { describeFrequency, describeProgress } from '../../core/habits/describe';
import { useCategories, useHabits, useLogs } from '../../data/habitsRepo';
import { LogControl } from '../components/LogControl';
import { useAppStatus } from '../appStatus';
import { ScreenHeader } from './Placeholders';

function dayTitle(day: ISODate, today: ISODate) {
  if (day === today) return 'Hoy';
  if (day === addDays(today, -1)) return 'Ayer';
  const d = new Date(`${day}T12:00:00`);
  const s = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function HabitRow({ habit, log, progress, day, color }: { habit: Habit; log?: HabitLog; progress: PeriodProgress; day: ISODate; color?: string }) {
  const pct = Math.min(100, progress.goal ? (progress.value / progress.goal) * 100 : 0);
  return (
    <li className={`habit ${progress.state === 'cumplido' ? 'is-done' : ''}`}>
      <Link to={`/habitos/${habit.id}`} className="habit-main">
        <span className="habit-name">
          {color && <i className="dot" style={{ background: color }} />}
          {habit.name}
        </span>
        <span className="habit-sub">{describeFrequency(habit)}</span>
        <span className="bar">
          <span style={{ width: `${pct}%` }} />
        </span>
        <span className="habit-progress">
          {progress.state === 'cumplido' ? 'Cumplido · ' : ''}
          {describeProgress(habit, progress)}
        </span>
      </Link>
      <LogControl habit={habit} day={day} amount={log?.amount ?? 0} />
    </li>
  );
}

export function HabitsScreen() {
  const habits = useHabits();
  const logs = useLogs();
  const categories = useCategories();
  const { settings } = useAppStatus();
  const nav = useNavigate();
  const today = localDay();
  const [params] = useSearchParams();
  const asked = params.get('dia');
  const [day, setDay] = useState<ISODate>(asked && /^\d{4}-\d\d-\d\d$/.test(asked) && compareDays(asked, today) <= 0 ? asked : today);

  const colorOf = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c.color])), [categories]);

  const rows = useMemo(() => {
    if (!habits || !logs) return null;
    const active = habits.filter((h) => isActiveOn(h, day));
    return active
      .filter((h) => isDueOn(h, day))
      .map((h) => {
        const hl = logs.filter((l) => l.habitId === h.id);
        return { habit: h, log: hl.find((l) => l.date === day), progress: progressOn(h, hl, day, today, settings.weekStartsOn) };
      });
  }, [habits, logs, day, today, settings.weekStartsOn]);

  if (!rows) return null;

  const dayBased = rows.filter((r) => r.habit.frequency.kind === 'daily' || r.habit.frequency.kind === 'weekdays');
  const periodic = rows.filter((r) => !dayBased.includes(r));
  const doneDay = dayBased.filter((r) => r.progress.state === 'cumplido').length;
  const pending = rows.filter((r) => r.progress.state !== 'cumplido');
  const done = rows.filter((r) => r.progress.state === 'cumplido');
  const sorted = [...pending, ...done];
  const section = (list: typeof rows, title: string) =>
    list.length > 0 && (
      <section className="habit-section">
        <h2 className="section-title">{title}</h2>
        <ul className="habits">
          {list.map((r) => (
            <HabitRow key={r.habit.id} {...r} day={day} color={r.habit.categoryId ? colorOf.get(r.habit.categoryId) : undefined} />
          ))}
        </ul>
      </section>
    );

  return (
    <>
      <ScreenHeader
        title="Hábitos"
        subtitle={
          <span className="day-nav">
            <button aria-label="Día anterior" onClick={() => setDay(addDays(day, -1))}>
              ‹
            </button>
            <span>{dayTitle(day, today)}</span>
            <button aria-label="Día siguiente" disabled={compareDays(day, today) >= 0} onClick={() => setDay(addDays(day, 1))}>
              ›
            </button>
            {day !== today && (
              <button className="today-link" onClick={() => setDay(today)}>
                Volver a hoy
              </button>
            )}
          </span>
        }
      />

      {habits && habits.filter((h) => !h.archivedAt).length === 0 ? (
        <section className="card empty">
          <p>Todavía no tienes hábitos. Crea el primero con el botón de abajo.</p>
        </section>
      ) : (
        <section className="card summary">
          <div>
            <strong>
              {doneDay} de {dayBased.length}
            </strong>
            <span>hábitos del día</span>
          </div>
          <div>
            <strong>
              {done.length} de {rows.length}
            </strong>
            <span>objetivos cumplidos (contando semanales y mensuales)</span>
          </div>
          <span className="bar big">
            <span style={{ width: `${dayBased.length ? (doneDay / dayBased.length) * 100 : 0}%` }} />
          </span>
        </section>
      )}

      {section(sorted.filter((r) => dayBased.includes(r)), 'Del día')}
      {section(sorted.filter((r) => periodic.includes(r)), 'Semana, mes y otros periodos')}

      {day !== today && <p className="muted small center">Estás corrigiendo los registros de {dayTitle(day, today).toLowerCase()}.</p>}

      <p className="center">
        <Link className="btn link" to="/habitos/todos">
          Ver todos mis hábitos
        </Link>
      </p>

      <button className="fab" onClick={() => nav('/habitos/nuevo')} aria-label="Nuevo hábito">
        + Nuevo hábito
      </button>
    </>
  );
}
