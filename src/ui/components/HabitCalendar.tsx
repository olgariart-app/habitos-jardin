// Historial de un hábito en forma de calendario mensual. Tocar un día permite corregirlo.
import { useState } from 'react';
import type { Habit, HabitLog, ISODate } from '../../core/types';
import { addDays, compareDays, endOfMonth, isoWeekday, startOfMonth, type WeekStart } from '../../core/habits/dates';
import { WEEKDAY_SHORT } from '../../core/habits/describe';
import { habitOn, isActiveOn, isDueOn, isPausedOn } from '../../core/habits/progress';
import { LogControl } from './LogControl';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (d: ISODate, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', o);

export function HabitCalendar({ habit, logs, today, weekStartsOn }: { habit: Habit; logs: HabitLog[]; today: ISODate; weekStartsOn: WeekStart }) {
  const [month, setMonth] = useState(startOfMonth(today));
  const [selected, setSelected] = useState<ISODate>(today);
  const first = startOfMonth(month);
  const last = endOfMonth(month);
  const lead = (isoWeekday(first) - weekStartsOn + 7) % 7;
  const headers = weekStartsOn === 1 ? WEEKDAY_SHORT : [WEEKDAY_SHORT[6], ...WEEKDAY_SHORT.slice(0, 6)];
  const amountOn = (d: ISODate) => logs.find((l) => l.date === d)?.amount ?? 0;
  const canPrev = compareDays(first, startOfMonth(habit.startDate)) > 0;
  const canNext = compareDays(last, today) < 0;

  const cells: ISODate[] = [];
  for (let d = first; compareDays(d, last) <= 0; d = addDays(d, 1)) cells.push(d);

  const sel = selected;
  const selAmount = amountOn(sel);
  const selRule = habitOn(habit, sel);
  const selActive = isActiveOn(habit, sel);
  const selPaused = isPausedOn(habit, sel);
  const selDue = isDueOn(habit, sel);

  return (
    <>
      <div className="period-nav small-nav">
        <button aria-label="Mes anterior" disabled={!canPrev} onClick={() => setMonth(startOfMonth(addDays(first, -1)))}>
          ‹
        </button>
        <span>{cap(fmt(first, { month: 'long', year: 'numeric' }))}</span>
        <button aria-label="Mes siguiente" disabled={!canNext} onClick={() => setMonth(addDays(last, 1))}>
          ›
        </button>
      </div>
      <div className="cal">
        {headers.map((h) => (
          <span key={h} className="cal-h">
            {h}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`x${i}`} />
        ))}
        {cells.map((d) => {
          const outside = compareDays(d, today) > 0 || compareDays(d, habit.startDate) < 0;
          const amount = amountOn(d);
          const rule = habitOn(habit, d);
          const done = amount > 0 && amount >= rule.target.amount;
          const partial = amount > 0 && !done;
          const off = !outside && (!isActiveOn(habit, d) || (rule.frequency.kind === 'weekdays' && !isDueOn(habit, d)));
          const cls = ['cal-d', done ? 'done' : '', partial ? 'partial' : '', off ? 'off' : '', d === today ? 'today' : '', d === sel ? 'sel' : ''].join(' ');
          return (
            <button
              key={d}
              className={cls}
              disabled={outside}
              onClick={() => setSelected(d)}
              aria-label={`${d}${done ? ', hecho' : partial ? ', a medias' : ''}${isPausedOn(habit, d) ? ', en pausa' : ''}`}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="muted small">Verde: hecho. Verde claro: a medias. Atenuado: no tocaba o estaba en pausa.</p>

      <div className="day-detail hab-day">
        <div>
          <h3>{cap(fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>
          <small className="muted">
            {selPaused
              ? 'En pausa: este día no cuenta.'
              : !selActive
                ? 'Archivado: este día no cuenta.'
                : selRule.frequency.kind === 'weekdays' && !selDue
                  ? 'Este día no tocaba, pero puedes registrarlo.'
                  : selAmount >= selRule.target.amount
                    ? 'Hecho'
                    : 'Toca o corrige el registro de este día.'}
          </small>
        </div>
        {(selActive || selAmount > 0) && <LogControl habit={selRule} day={sel} amount={selAmount} />}
      </div>
    </>
  );
}
