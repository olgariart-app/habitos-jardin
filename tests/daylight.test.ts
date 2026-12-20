// Ciclo de día y noche: luz según la hora local, transición progresiva y próxima actualización.
import { describe, expect, it } from 'vitest';
import { DAYLIGHT } from '../src/core/game/catalog/daylight';
import { dayPhaseAt, daylightAt, nextDaylightChange } from '../src/core/game/daylight';

// Fechas en hora local (como las da el dispositivo).
const at = (h: number, m = 0) => new Date(2026, 11, 20, h, m, 0, 0);

describe('día y noche', () => {
  it('horario por defecto configurable: día de 07:00 a 19:00', () => {
    expect(DAYLIGHT).toEqual({ dayStart: 7, nightStart: 19, fadeMinutes: 60 });
  });
  it('de día hay luz completa y de noche ninguna', () => {
    for (const h of [8, 10, 12, 15, 18]) expect(daylightAt(at(h))).toBe(1);
    for (const h of [20, 22, 0, 3, 6]) expect(daylightAt(at(h))).toBe(0);
    expect(dayPhaseAt(at(12))).toBe('dia');
    expect(dayPhaseAt(at(23))).toBe('noche');
  });
  it('amanecer y anochecer progresivos, sin saltos', () => {
    expect(daylightAt(at(7))).toBeCloseTo(0.5);
    expect(daylightAt(at(19))).toBeCloseTo(0.5);
    expect(dayPhaseAt(at(6, 45))).toBe('amanecer');
    expect(dayPhaseAt(at(19, 10))).toBe('anochecer');
    let prev = daylightAt(at(18, 20));
    for (let m = 21; m <= 100; m++) {
      const v = daylightAt(new Date(at(18, 0).getTime() + m * 60_000));
      expect(v).toBeLessThanOrEqual(prev + 1e-9); // anochece sin volver atrás
      expect(prev - v).toBeLessThan(0.05); // cada minuto, un cambio pequeño
      prev = v;
    }
    let up = daylightAt(at(6, 20));
    for (let m = 21; m <= 100; m++) {
      const v = daylightAt(new Date(at(6, 0).getTime() + m * 60_000));
      expect(v).toBeGreaterThanOrEqual(up - 1e-9);
      expect(v - up).toBeLessThan(0.05);
      up = v;
    }
  });
  it('otros horarios', () => {
    const cfg = { dayStart: 8, nightStart: 20.5, fadeMinutes: 30 };
    expect(daylightAt(at(7, 30), cfg)).toBe(0);
    expect(daylightAt(at(9), cfg)).toBe(1);
    expect(daylightAt(at(20, 30), cfg)).toBeCloseTo(0.5);
    expect(daylightAt(at(21), cfg)).toBe(0);
  });
  it('sin bucles: fuera de las transiciones espera hasta la siguiente; dentro, un minuto', () => {
    expect(nextDaylightChange(at(12)).getTime()).toBe(at(18, 30).getTime());
    expect(nextDaylightChange(at(23)).getTime()).toBe(at(6, 30).getTime() + 24 * 3600_000);
    expect(nextDaylightChange(at(3)).getTime()).toBe(at(6, 30).getTime());
    expect(nextDaylightChange(at(18, 40)).getTime() - at(18, 40).getTime()).toBe(60_000);
  });
  it('al volver a abrir se calcula con la hora de ese momento (no depende de lo anterior)', () => {
    expect(daylightAt(at(23))).toBe(0);
    expect(daylightAt(at(9))).toBe(1);
  });
});
