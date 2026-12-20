// Horario del ciclo de día y noche del jardín (hora local del dispositivo). Solo datos: se
// puede ajustar aquí sin tocar nada más.
export type DaylightConfig = {
  dayStart: number; // hora (0–24, admite decimales: 6.5 = 06:30) en que es de día
  nightStart: number; // hora en que es de noche
  fadeMinutes: number; // duración del amanecer y del anochecer, centrados en esas horas
};

export const DAYLIGHT: DaylightConfig = { dayStart: 7, nightStart: 19, fadeMinutes: 60 };
