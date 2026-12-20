// Iconos de los cultivos para el panel de las parcelas, elegidos por el id del cultivo.
// Solo aspecto: cambiarlos no afecta a nada de lo guardado. Un cultivo nuevo sin icono
// propio muestra un brote genérico.
import type { ReactElement } from 'react';

const ICONS: Record<string, ReactElement> = {
  zanahoria: (
    <>
      <path d="M17 9c3-5 7-6 9-5-1 3-4 5-8 6" fill="#7fae5a" />
      <path d="M16 9c-1-5 1-7 3-8 1 3 0 6-2 8" fill="#93c46a" />
      <path d="M15 10c-4-3-8-3-10-1 3 2 6 3 10 2" fill="#6e9e4c" />
      <path d="M11 10.5c3-1.6 6.5-1 7.8 1.4 1 1.9.2 3.8-1.6 5.4L7.4 26.6c-1.2 1.1-3 .2-2.7-1.4L8.2 13.8c.4-1.4 1.4-2.6 2.8-3.3z" fill="#ec8a3a" />
      <path d="M10 16.5l3 1M8.7 20.5l2.6.9M12.4 13.6l2.2.6" stroke="#c5672a" strokeWidth="1.1" strokeLinecap="round" />
    </>
  ),
  fresa: (
    <>
      <path d="M16 10.5c5.6 0 9.5 2.6 9.5 6.6 0 5.6-5.2 10.9-9.5 10.9S6.5 22.7 6.5 17.1c0-4 3.9-6.6 9.5-6.6z" fill="#e2524a" />
      <path d="M9.5 11.5l3.2.6L14 8.8l2 2.6 2-2.6 1.3 3.3 3.2-.6-1.8 2.8H11.3z" fill="#6e9e4c" />
      <path d="M16 9V4.5" stroke="#6e9e4c" strokeWidth="1.6" strokeLinecap="round" />
      {[
        [11, 17],
        [16, 16.4],
        [21, 17],
        [13.2, 21],
        [18.8, 21],
        [16, 24.6],
      ].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="0.7" ry="1" fill="#ffe7a3" />
      ))}
    </>
  ),
};

const SPROUT = (
  <>
    <path d="M16 27V15" stroke="#6e9e4c" strokeWidth="2" strokeLinecap="round" />
    <path d="M16 16c-1-5-5-7-9-6 1 4 5 6 9 6zM16 14c1-5 5-7 9-6-1 4-5 6-9 6z" fill="#7fae5a" />
  </>
);

export function CropIcon({ cropId, size = 32 }: { cropId: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {ICONS[cropId] ?? SPROUT}
    </svg>
  );
}
