// Pantalla principal: calendario mensual de constancia, progreso del día y hábitos para registrar.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { Habit, HabitLog, ISODate } from '../../core/types';
import { addDays, compareDays, localDay } from '../../core/habits/dates';
import { habitOn, isActiveOn, isDayBased, isDueOn, progressOn, type PeriodProgress } from '../../core/habits/progress';
import { describeFrequency, describeProgress } from '../../core/habits/describe';
import { useCategories, useHabits, useLogs } from '../../data/habitsRepo';
import { LogControl } from '../components/LogControl';
import { MonthDots } from '../components/MonthDots';
import { dailyCompletion } from '../../core/habits/stats';
import { useAppStatus } from '../appStatus';
import { ScreenHeader } from './Placeholders';

function dayTitle(day: ISODate, today: ISODate) {
  if (day === today) return 'Hoy';
  if (day === addDays(today, -1)) return 'Ayer';
  const d = new Date(`${day}T12:00:00`);
  const s = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Fecha seleccionada en grande: número del día, mes y, debajo, día de la semana y año. */
function DateHero({ day }: { day: ISODate }) {
  const d = new Date(`${day}T12:00:00`);
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return (
    <div className="date-hero" aria-label={d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
      <strong className="date-hero-num">{d.getDate()}</strong>
      <span className="date-hero-sep" aria-hidden="true" />
      <span className="date-hero-text">
        <span className="date-hero-month">{cap(d.toLocaleDateString('es-ES', { month: 'long' }))}</span>
        <small>
          {cap(d.toLocaleDateString('es-ES', { weekday: 'long' }))}, {d.getFullYear()}
        </small>
      </span>
    </div>
  );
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

type SectionKey = 'daily' | 'periodic' | 'done';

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

  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ daily: true, periodic: false, done: false });
  // Mes que se ve en el calendario: al entrar, el del día seleccionado (hoy por defecto).
  const [month, setMonth] = useState<ISODate>(day);
  const colorOf = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c.color])), [categories]);

  const rows = useMemo(() => {
    if (!habits || !logs) return null;
    const active = habits.filter((h) => isActiveOn(h, day));
    return active
      .filter((h) => isDueOn(h, day))
      .map((h) => {
        const hl = logs.filter((l) => l.habitId === h.id);
        // La regla (frecuencia y objetivo) que tenía el hábito ese día.
        return { habit: habitOn(h, day), log: hl.find((l) => l.date === day), progress: progressOn(h, hl, day, today, settings.weekStartsOn) };
      });
  }, [habits, logs, day, today, settings.weekStartsOn]);

  if (!rows || !habits || !logs) return null;

  const isDone = (r: (typeof rows)[number]) => r.progress.state === 'cumplido';
  const dayBased = rows.filter((r) => isDayBased(r.habit.frequency));
  const done = rows.filter(isDone);
  const pendingDaily = dayBased.filter((r) => !isDone(r));
  const periodic = rows.filter((r) => !isDayBased(r.habit.frequency));
  // Progreso del día: solo los hábitos diarios que tocaban, igual que los círculos del calendario.
  const dayProgress = dailyCompletion(habits, logs, day, today, settings.weekStartsOn);
  const pendingPeriodic = periodic.filter((r) => !isDone(r));
  const section = (key: SectionKey, title: string, count: string, list: typeof rows, empty: string) => (
    <section className={`habit-section fold ${open[key] ? 'open' : ''}`}>
      <button className="fold-head" aria-expanded={open[key]} onClick={() => setOpen({ ...open, [key]: !open[key] })}>
        <span>
          {title} <small>({count})</small>
        </span>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open[key] &&
        (list.length === 0 ? (
          <p className="muted small fold-empty">{empty}</p>
        ) : (
          <ul className="habits">
            {list.map((r) => (
              <HabitRow key={r.habit.id} {...r} day={day} color={r.habit.categoryId ? colorOf.get(r.habit.categoryId) : undefined} />
            ))}
          </ul>
        ))}
    </section>
  );

  return (
    <>
      <ScreenHeader title="Hábitos" />
      <DateHero day={day} />

      <MonthDots month={month} day={day} today={today} weekStartsOn={settings.weekStartsOn} habits={habits} logs={logs} onMonth={setMonth} onSelect={setDay}>
        <div className="day-progress" aria-label="Progreso del día">
          <div className="day-progress-head">
            <strong>{dayTitle(day, today)}</strong>
            {dayProgress.rate !== null && <span className="day-progress-pct">{dayProgress.rate}%</span>}
          </div>
          <span className="thin-bar">
            <span style={{ width: `${dayProgress.rate ?? 0}%` }} />
          </span>
          <small className="muted">
            {dayProgress.total === 0
              ? 'Sin hábitos diarios programados'
              : `${dayProgress.done} de ${dayProgress.total} ${dayProgress.total === 1 ? 'hábito completado' : 'hábitos completados'}`}
          </small>
        </div>
      </MonthDots>

      {habits.filter((h) => !h.archivedAt).length === 0 && (
        <section className="card empty">
          <p>Todavía no tienes hábitos. Crea el primero con el botón + de abajo.</p>
        </section>
      )}

      {rows.length > 0 &&
        section(
          'daily',
          'Diarios',
          `${pendingDaily.length} ${pendingDaily.length === 1 ? 'pendiente' : 'pendientes'}`,
          pendingDaily,
          'Nada pendiente del día.',
        )}
      {rows.length > 0 &&
        section(
          'periodic',
          'Semanales / Mensuales',
          `${pendingPeriodic.length} ${pendingPeriodic.length === 1 ? 'pendiente' : 'pendientes'}`,
          pendingPeriodic,
          'Nada pendiente en este periodo.',
        )}
      {rows.length > 0 && section('done', 'Completados', String(done.length), done, 'Aún no has completado ninguno en este periodo.')}

      {day !== today && <p className="muted small center">Estás corrigiendo los registros de {dayTitle(day, today).toLowerCase()}.</p>}

      <p className="center">
        <Link className="btn link" to="/habitos/todos">
          Ver todos mis hábitos
        </Link>
      </p>

      <button className="add-btn fab-round" onClick={() => nav('/habitos/nuevo')} aria-label="Nuevo hábito">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </>
  );
}
