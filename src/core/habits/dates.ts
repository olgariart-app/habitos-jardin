// Fechas como días de calendario ('YYYY-MM-DD'), sin horas ni zonas horarias.
// Internamente se convierten a un número de día para sumar y comparar sin errores
// por el cambio de hora.
import type { ISODate } from '../types';

export type WeekStart = 1 | 7; // 1 = lunes, 7 = domingo

export function toDayNumber(d: ISODate): number {
  const [y, m, day] = d.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, day) / 864e5);
}

export function fromDayNumber(n: number): ISODate {
  const dt = new Date(n * 864e5);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/** Día local del dispositivo para un instante (por defecto, ahora). */
export function localDay(at: Date = new Date()): ISODate {
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromDayNumber(toDayNumber(d) + n);
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return toDayNumber(b) - toDayNumber(a);
}

/** 1 = lunes … 7 = domingo. */
export function isoWeekday(d: ISODate): number {
  const w = new Date(toDayNumber(d) * 864e5).getUTCDay(); // 0 = domingo
  return w === 0 ? 7 : w;
}

export function startOfWeek(d: ISODate, weekStartsOn: WeekStart): ISODate {
  const wd = isoWeekday(d);
  const offset = weekStartsOn === 1 ? wd - 1 : wd % 7;
  return addDays(d, -offset);
}

export function endOfWeek(d: ISODate, weekStartsOn: WeekStart): ISODate {
  return addDays(startOfWeek(d, weekStartsOn), 6);
}

export function startOfMonth(d: ISODate): ISODate {
  return `${d.slice(0, 7)}-01`;
}

export function endOfMonth(d: ISODate): ISODate {
  const [y, m] = d.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return addDays(next, -1);
}

export function compareDays(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Todos los días entre a y b, ambos incluidos. */
export function eachDay(a: ISODate, b: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let n = toDayNumber(a); n <= toDayNumber(b); n++) out.push(fromDayNumber(n));
  return out;
}
