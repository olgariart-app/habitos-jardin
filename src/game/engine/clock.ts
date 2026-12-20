// Hora con la que se dibuja el cielo (día o noche). Es la del dispositivo; solo las pruebas
// automáticas pueden fijar otra (ver TestHooks) para comprobar el día y la noche.
let fixed: number | null = null;
const listeners = new Set<() => void>();

export function skyNow(): Date {
  return new Date(fixed ?? Date.now());
}

export function setSkyClock(at: Date | string | number | null): void {
  fixed = at === null ? null : new Date(at).getTime();
  listeners.forEach((l) => l());
}

export function onSkyClockChange(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
