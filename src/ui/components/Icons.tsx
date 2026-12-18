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

export const IconUser = () => (
  <svg {...common}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" />
  </svg>
);

export const IconTags = () => (
  <svg {...common}>
    <path d="M4 12.5V5.5A1.5 1.5 0 0 1 5.5 4h7l7.5 7.5-8.5 8.5z" />
    <circle cx="8.5" cy="8.5" r="1.3" />
  </svg>
);

export const IconBell = () => (
  <svg {...common}>
    <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </svg>
);

export const IconData = () => (
  <svg {...common}>
    <ellipse cx="12" cy="6" rx="7" ry="2.6" />
    <path d="M5 6v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6" />
    <path d="M5 12v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-6" />
  </svg>
);

export const IconPalette = () => (
  <svg {...common}>
    <path d="M12 4a8 8 0 1 0 0 16c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-.9.7-1.5 1.7-1.5H17a3 3 0 0 0 3-3C20 7.1 16.4 4 12 4z" />
    <circle cx="8" cy="11" r="1" />
    <circle cx="11" cy="7.8" r="1" />
    <circle cx="15" cy="8.2" r="1" />
  </svg>
);
