// Luz de día actual (0 = noche, 1 = día) para dibujar el jardín. No hay ningún bucle: se
// calcula al entrar, al volver a la app y en el momento exacto del siguiente cambio (cada
// minuto durante el amanecer y el anochecer; fuera de ellos, una sola espera hasta el próximo).
import { useEffect, useState } from 'react';
import { daylightAt, nextDaylightChange } from '../../core/game/daylight';
import { onSkyClockChange, skyNow } from './clock';

export function useDaylight(): number {
  const [light, setLight] = useState(() => daylightAt(skyNow()));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const refresh = () => setTick((t) => t + 1);
    document.addEventListener('visibilitychange', refresh);
    const off = onSkyClockChange(refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      off();
    };
  }, []);
  useEffect(() => {
    const now = skyNow();
    setLight(Math.round(daylightAt(now) * 1000) / 1000);
    if (document.visibilityState === 'hidden') return; // al volver se recalcula
    const wait = Math.max(1000, nextDaylightChange(now).getTime() - now.getTime());
    // Los navegadores no esperan más de ~24 días; aquí la espera nunca pasa de 24 h.
    const t = setTimeout(() => setTick((v) => v + 1), Math.min(wait, 86_400_000));
    return () => clearTimeout(t);
  }, [tick]);
  return light;
}
