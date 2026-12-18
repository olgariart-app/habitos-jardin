// Textos legibles para frecuencias y progreso.
import type { Habit } from '../types';
import type { PeriodProgress } from './progress';

export const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D']; // 1..7
export const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function describeFrequency(h: Pick<Habit, 'frequency' | 'target'>): string {
  const f = h.frequency;
  const amount = h.target.amount > 1 || h.target.unit !== 'veces' ? `${h.target.amount} ${h.target.unit}` : '';
  const withAmount = (s: string) => (amount ? `${amount} · ${s}` : s);
  switch (f.kind) {
    case 'daily':
      return withAmount('todos los días');
    case 'weekdays': {
      const days = [...f.days].sort();
      return withAmount(days.length === 7 ? 'todos los días' : days.map((d) => WEEKDAY_NAMES[d - 1]).join(', '));
    }
    case 'timesPerWeek':
      return withAmount(`${f.times} ${f.times === 1 ? 'vez' : 'veces'} por semana`);
    case 'daysPerWeek':
      return withAmount(`${f.days} ${f.days === 1 ? 'día' : 'días'} por semana`);
    case 'timesPerMonth':
      return withAmount(`${f.times} ${f.times === 1 ? 'vez' : 'veces'} al mes`);
    case 'everyNDays':
      return withAmount(`cada ${f.n} días`);
  }
}

/** «2 de 3 esta semana», «20 de 30 minutos»… */
export function describeProgress(h: Habit, p: PeriodProgress): string {
  const scope =
    h.frequency.kind === 'timesPerWeek' || h.frequency.kind === 'daysPerWeek'
      ? ' esta semana'
      : h.frequency.kind === 'timesPerMonth'
        ? ' este mes'
        : h.frequency.kind === 'everyNDays'
          ? ' en este bloque'
          : '';
  const unit = p.unit === 'veces' && p.goal === 1 ? 'vez' : p.unit;
  return `${fmt(p.value)} de ${fmt(p.goal)} ${unit}${scope}`;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString('es-ES', { maximumFractionDigits: 2 }));
