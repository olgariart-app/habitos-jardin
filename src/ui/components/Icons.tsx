// Iconos sencillos de trazo, dibujados a mano en SVG.
const common = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export const IconHabits = () => (
  <svg {...common}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M8.5 12.2l2.3 2.3 4.7-4.9" />
  </svg>
);

export const IconWorld = () => (
  <svg {...common}>
    <path d="M12 20v-7" />
    <path d="M12 13c0-3.5 2.6-6 6-6 0 3.4-2.6 6-6 6z" />
    <path d="M12 15c0-2.8-2-4.8-5-4.8 0 2.8 2 4.8 5 4.8z" />
    <path d="M5 20h14" />
  </svg>
);

export const IconStats = () => (
  <svg {...common}>
    <path d="M5 19V11" />
    <path d="M10 19V6" />
    <path d="M15 19v-5" />
    <path d="M20 19V9" />
  </svg>
);

export const IconProfile = () => (
  <svg {...common}>
    <circle cx="12" cy="9" r="3.5" />
    <path d="M5.5 19.5c1.2-3 3.7-4.5 6.5-4.5s5.3 1.5 6.5 4.5" />
  </svg>
);
