// Pantalla principal: los hábitos del día, marcar rápido y progreso.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { Habit, HabitLog, ISODate } from '../../core/types';
import { addDays, compareDays, localDay, startOfWeek } from '../../core/habits/dates';
import { habitOn, isActiveOn, isDayBased, isDueOn, progressOn, type PeriodProgress } from '../../core/habits/progress';
import { describeFrequency, describeProgress } from '../../core/habits/describe';
import { useCategories, useHabits, useLogs } from '../../data/habitsRepo';
import { LogControl } from '../components/LogControl';
import { WeekStrip } from '../components/WeekStrip';
import { DayProgressCard, IconInterval, IconMonth, IconWeek, PeriodCard, StreakCard } from '../components/ProgressCards';
import { globalStreaks } from '../../core/habits/streaks';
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
  // Racha global a fecha de hoy, con el mismo cálculo que Evolución.
  const global = useMemo(() => (habits && logs ? globalStreaks(habits, logs, today, settings.weekStartsOn) : null), [habits, logs, today, settings.weekStartsOn]);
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
  const doneDay = dayBased.filter(isDone).length;
  const done = rows.filter(isDone);
  const pendingDaily = dayBased.filter((r) => !isDone(r));
  const periodic = rows.filter((r) => !isDayBased(r.habit.frequency));
  // Cada hábito es un solo objetivo de su periodo (semana, mes o bloque de N días).
  const kindOf = (r: (typeof rows)[number]) => r.habit.frequency.kind;
  const weekly = periodic.filter((r) => kindOf(r) === 'daysPerWeek' || kindOf(r) === 'timesPerWeek');
  const monthly = periodic.filter((r) => kindOf(r) === 'timesPerMonth');
  const interval = periodic.filter((r) => kindOf(r) === 'everyNDays');
  const summarize = (list: typeof rows) => ({
    done: list.filter(isDone).length,
    total: list.length,
    // Avance real hacia los objetivos: 2 de 4 libros = 50 %.
    pct: list.length ? Math.round((list.reduce((sum, r) => sum + Math.min(1, r.progress.goal ? r.progress.value / r.progress.goal : 0), 0) / list.length) * 100) : 0,
  });
  const ws = settings.weekStartsOn;
  const weekTitle =
    startOfWeek(day, ws) === startOfWeek(today, ws)
      ? 'Esta semana'
      : `Semana del ${new Date(`${startOfWeek(day, ws)}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
  const monthTitle =
    day.slice(0, 7) === today.slice(0, 7)
      ? 'Este mes'
      : (() => {
          const m = new Date(`${day}T12:00:00`).toLocaleDateString('es-ES', { month: 'long' });
          return m.charAt(0).toUpperCase() + m.slice(1);
        })();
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
      <ScreenHeader title="Hábitos" subtitle={dayTitle(day, today)} />

      <WeekStrip day={day} today={today} weekStartsOn={settings.weekStartsOn} habits={habits!} logs={logs!} onSelect={setDay} />
      {day !== today && (
        <p className="center back-today">
          <button className="btn link" onClick={() => setDay(today)}>
            Volver a hoy
          </button>
        </p>
      )}

      {habits && habits.filter((h) => !h.archivedAt).length === 0 ? (
        <section className="card empty">
          <p>Todavía no tienes hábitos. Crea el primero con el botón de abajo.</p>
        </section>
      ) : (
        <>
          <DayProgressCard done={doneDay} total={dayBased.length} isToday={day === today} />
          <div className="period-cards">
            <PeriodCard icon={<IconWeek />} title={weekTitle} {...summarize(weekly)} noun="objetivos semanales" empty="Sin objetivos semanales." />
            <PeriodCard icon={<IconMonth />} title={monthTitle} {...summarize(monthly)} noun="objetivos mensuales" empty="Sin objetivos mensuales." />
            {interval.length > 0 && (
              <PeriodCard icon={<IconInterval />} title="Cada X días" {...summarize(interval)} noun="en su bloque" empty="" />
            )}
          </div>
          {global && <StreakCard streaks={global} onOpen={() => nav('/evolucion?ver=constancia')} />}
        </>
      )}

      {rows.length > 0 && section('daily', 'Diarios', `${pendingDaily.length} ${pendingDaily.length === 1 ? 'pendiente' : 'pendientes'}`, pendingDaily, 'Nada pendiente del día.')}
      {rows.length > 0 && section(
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

      <button className="fab" onClick={() => nav('/habitos/nuevo')} aria-label="Nuevo hábito">
        + Nuevo hábito
      </button>
    </>
  );
}
