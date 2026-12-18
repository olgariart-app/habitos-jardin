// Control para registrar un día: casilla (hábitos de «1 vez») o − cantidad + (el resto).
import { useState } from 'react';
import type { Habit, ISODate } from '../../core/types';
import { setLog } from '../../data/habitsRepo';

export function LogControl({ habit, day, amount }: { habit: Habit; day: ISODate; amount: number }) {
  const simple = habit.target.unit === 'veces' && habit.target.amount === 1;
  const done = amount >= habit.target.amount;
  const step = habit.target.unit === 'minutos' ? 5 : 1;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  if (simple) {
    return (
      <button
        className={`check ${done ? 'on' : ''}`}
        aria-label={done ? `Desmarcar ${habit.name}` : `Marcar ${habit.name}`}
        aria-pressed={done}
        onClick={() => void setLog(habit.id, day, done ? 0 : 1)}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 12.5l4 4 8-9" />
        </svg>
      </button>
    );
  }

  if (editing) {
    return (
      <form
        className="qty-edit"
        onSubmit={(e) => {
          e.preventDefault();
          const v = Number(draft.replace(',', '.'));
          if (Number.isFinite(v) && v >= 0) void setLog(habit.id, day, v);
          setEditing(false);
        }}
      >
        <input autoFocus inputMode="decimal" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Cantidad" />
        <button className="btn primary small-btn">OK</button>
      </form>
    );
  }

  return (
    <div className={`stepper ${done ? 'on' : ''}`}>
      <button aria-label="Restar" disabled={amount <= 0} onClick={() => void setLog(habit.id, day, Math.max(0, amount - step))}>
        −
      </button>
      <button
        className="qty"
        onClick={() => {
          setDraft(String(amount || ''));
          setEditing(true);
        }}
        aria-label="Escribir cantidad"
      >
        {amount.toLocaleString('es-ES', { maximumFractionDigits: 2 })}
        {habit.target.unit !== 'veces' && <small>{habit.target.unit.slice(0, 3)}</small>}
      </button>
      <button aria-label="Sumar" onClick={() => void setLog(habit.id, day, amount + step)}>
        +
      </button>
    </div>
  );
}
