// Calendario mensual minimalista: un círculo por día, coloreado según los hábitos diarios hechos.
import type { ReactNode } from 'react';
import type { Habit, HabitLog, ISODate } from '../../core/types';
import { addDays, compareDays, endOfMonth, isoWeekday, startOfMonth, type WeekStart } from '../../core/habits/dates';
import { WEEKDAY_SHORT } from '../../core/habits/describe';
import { dailyCompletion, dotLevel } from '../../core/habits/stats';

export function MonthDots({
  month,
  day,
  today,
  weekStartsOn,
  habits,
  logs,
  onMonth,
  onSelect,
  children,
}: {
  month: ISODate; // cualquier día del mes que se muestra
  day: ISODate; // día seleccionado
  today: ISODate;
  weekStartsOn: WeekStart;
  habits: Habit[];
  logs: HabitLog[];
  onMonth: (m: ISODate) => void;
  onSelect: (d: ISODate) => void;
  children?: ReactNode; // contenido al pie de la tarjeta (progreso del día)
}) {
  const first = startOfMonth(month);
  const last = endOfMonth(month);
  const lead = (isoWeekday(first) - weekStartsOn + 7) % 7;
  const headers = weekStartsOn === 1 ? WEEKDAY_SHORT : [WEEKDAY_SHORT[6], ...WEEKDAY_SHORT.slice(0, 6)];
  const days: ISODate[] = [];
  for (let d = first; compareDays(d, last) <= 0; d = addDays(d, 1)) days.push(d);
  const title = new Date(`${first}T12:00:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

  return (
    <div className="mdots card">
      <div className="mdots-nav">
        <button aria-label="Mes anterior" onClick={() => onMonth(addDays(first, -1))}>
          ‹
        </button>
        <span>{title.charAt(0).toUpperCase() + title.slice(1)}</span>
        <button aria-label="Mes siguiente" disabled={compareDays(last, today) >= 0} onClick={() => onMonth(addDays(last, 1))}>
          ›
        </button>
      </div>
      <div className="mdots-grid">
        {headers.map((h) => (
          <span key={h} className="mdots-h">
            {h}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`x${i}`} />
        ))}
        {days.map((d) => {
          const future = compareDays(d, today) > 0;
          const c = future ? null : dailyCompletion(habits, logs, d, today, weekStartsOn);
          const lvl = c ? dotLevel(c.rate) : 'none';
          const label = !c ? d : c.total === 0 ? `${d}: sin hábitos diarios` : `${d}: ${c.done} de ${c.total}`;
          return (
            <button
              key={d}
              className={`mdot ${future ? 'future' : ''} ${d === day ? 'sel' : ''} ${d === today ? 'today' : ''}`}
              disabled={future}
              aria-pressed={d === day}
              aria-label={label}
              onClick={() => onSelect(d)}
            >
              <i className={`lv-${lvl}`} />
            </button>
          );
        })}
      </div>
      {children}
    </div>
  );
}
