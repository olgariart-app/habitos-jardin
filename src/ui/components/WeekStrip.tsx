// Tira semanal para elegir el día. Los días futuros se ven pero no se pueden elegir.
import type { Habit, HabitLog, ISODate } from '../../core/types';
import { addDays, compareDays, endOfWeek, startOfWeek, type WeekStart } from '../../core/habits/dates';
import { WEEKDAY_SHORT } from '../../core/habits/describe';
import { dayDetail } from '../../core/habits/stats';

export function WeekStrip({
  day,
  today,
  weekStartsOn,
  habits,
  logs,
  onSelect,
}: {
  day: ISODate;
  today: ISODate;
  weekStartsOn: WeekStart;
  habits: Habit[];
  logs: HabitLog[];
  onSelect: (d: ISODate) => void;
}) {
  const start = startOfWeek(day, weekStartsOn);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const isCurrentWeek = compareDays(endOfWeek(day, weekStartsOn), today) >= 0;
  const weekdayLetter = (d: ISODate) => WEEKDAY_SHORT[(new Date(`${d}T12:00:00`).getDay() + 6) % 7];

  return (
    <div className="week-strip-wrap">
      <div className="week-strip">
        <button className="wk-arrow" aria-label="Semana anterior" onClick={() => onSelect(addDays(day, -7))}>
          ‹
        </button>
        {days.map((d) => {
          const future = compareDays(d, today) > 0;
          let mark = '';
          if (!future) {
            const entries = dayDetail(habits, logs, d);
            const due = entries.filter((e) => e.due);
            const doneDue = due.filter((e) => e.done).length;
            const anyDone = entries.some((e) => e.done);
            if (due.length > 0 && doneDue === due.length) mark = 'full';
            else if (anyDone) mark = 'some';
          }
          return (
            <button
              key={d}
              className={`wk-day ${d === day ? 'sel' : ''} ${d === today ? 'today' : ''}`}
              disabled={future}
              aria-pressed={d === day}
              aria-label={`${d}${mark === 'full' ? ', todo hecho' : mark === 'some' ? ', algo hecho' : ''}`}
              onClick={() => onSelect(d)}
            >
              <small>{weekdayLetter(d)}</small>
              <strong>{Number(d.slice(8))}</strong>
              <i className={`wk-mark ${mark}`} />
            </button>
          );
        })}
        <button
          className="wk-arrow"
          aria-label="Semana siguiente"
          disabled={isCurrentWeek}
          onClick={() => {
            const next = addDays(day, 7);
            onSelect(compareDays(next, today) > 0 ? today : next);
          }}
        >
          ›
        </button>
      </div>
    </div>
  );
}
