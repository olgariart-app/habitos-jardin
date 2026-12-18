// Adapta hábitos guardados con versiones anteriores de la app a la estructura actual.
import type { Frequency, Habit } from '../types';

/** «Varias veces por semana» ya no se ofrece: pasa a «varios días por semana» con el mismo número. */
function upgradeFrequency(f: Frequency): Frequency {
  return f.kind === 'timesPerWeek' ? { kind: 'daysPerWeek', days: Math.min(7, Math.max(1, f.times)) } : f;
}

export function needsUpgrade(h: Habit): boolean {
  return (
    !Array.isArray(h.pastRules) ||
    !Array.isArray(h.pauses) ||
    h.frequency.kind === 'timesPerWeek' ||
    h.pastRules.some((r) => r.frequency.kind === 'timesPerWeek')
  );
}

export function upgradeHabit(h: Habit): Habit {
  return {
    ...h,
    frequency: upgradeFrequency(h.frequency),
    pastRules: (h.pastRules ?? []).map((r) => ({ ...r, frequency: upgradeFrequency(r.frequency) })),
    pauses: h.pauses ?? [],
  };
}
