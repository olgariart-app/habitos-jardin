// Iconos de la ropa, los accesorios y la decoración del bazar, elegidos por su id. Solo
// aspecto: dibujos sencillos que no cambian nada de lo guardado. Un objeto nuevo sin icono
// propio muestra una caja de regalo.
import type { ReactElement } from 'react';

const WOOD = '#b98a5e';
const DARK = '#8f6644';

const ICONS: Record<string, ReactElement> = {
  delantal: (
    <>
      <path d="M11 6h10v5l4 2v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V13l4-2z" fill="#f4ead6" stroke="#c9b48c" strokeWidth="1" />
      <rect x="12" y="17" width="8" height="5" rx="1" fill="#e2524a" opacity="0.8" />
      <path d="M7 13H3M25 13h4" stroke="#c9b48c" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  jersey: (
    <>
      <path d="M11 6l-6 4 2 7 3-1v11h12V16l3 1 2-7-6-4c-1 2-3 3-5 3s-4-1-5-3z" fill="#7f9a6e" />
      <path d="M10 20h12M10 23h12" stroke="#a9c098" strokeWidth="1.2" />
    </>
  ),
  'sombrero-paja': (
    <>
      <ellipse cx="16" cy="20" rx="13" ry="4.5" fill="#e8c46a" />
      <path d="M9 19c0-7 3-10 7-10s7 3 7 10z" fill="#f0d27e" />
      <path d="M9 17h14v2H9z" fill="#c46f58" />
    </>
  ),
  panuelo: (
    <>
      <path d="M5 9h22L16 26z" fill="#c46f58" />
      <circle cx="12" cy="13" r="1.3" fill="#fbf3e6" />
      <circle cx="20" cy="13" r="1.3" fill="#fbf3e6" />
      <circle cx="16" cy="18" r="1.3" fill="#fbf3e6" />
    </>
  ),
  'arbol-joven': (
    <>
      <rect x="14.5" y="18" width="3" height="9" fill={DARK} />
      <circle cx="16" cy="13" r="8" fill="#7fae4c" />
      <circle cx="12" cy="11" r="3" fill="#93c46a" />
    </>
  ),
  arbusto: (
    <>
      <ellipse cx="16" cy="20" rx="11" ry="7" fill="#6e9e4c" />
      <circle cx="11" cy="17" r="1.6" fill="#f2a6a0" />
      <circle cx="19" cy="15" r="1.6" fill="#f6d36b" />
      <circle cx="22" cy="20" r="1.6" fill="#f2a6a0" />
    </>
  ),
  'macizo-flores': (
    <>
      <ellipse cx="16" cy="24" rx="12" ry="4" fill="#8f633f" />
      {[
        [9, 18, '#e2524a'],
        [14, 15, '#f6d36b'],
        [19, 17, '#f2a6a0'],
        [23, 20, '#fbf3e6'],
        [12, 21, '#c48bb0'],
      ].map(([x, y, c]) => (
        <g key={`${x}`}>
          <path d={`M${x} ${y}v6`} stroke="#6e9e4c" strokeWidth="1.2" />
          <circle cx={x as number} cy={y as number} r="2.4" fill={c as string} />
        </g>
      ))}
    </>
  ),
  'losa-camino': (
    <>
      <rect x="5" y="5" width="10" height="10" rx="2" fill="#cdbb9c" />
      <rect x="17" y="6" width="10" height="10" rx="2" fill="#d8c7a8" />
      <rect x="6" y="17" width="10" height="10" rx="2" fill="#d8c7a8" />
      <rect x="18" y="18" width="9" height="9" rx="2" fill="#cdbb9c" />
    </>
  ),
  valla: (
    <>
      {[7, 16, 25].map((x) => (
        <path key={x} d={`M${x - 2} 27V10l2-3 2 3v17z`} fill={WOOD} />
      ))}
      <rect x="4" y="13" width="24" height="3" fill={DARK} />
      <rect x="4" y="21" width="24" height="3" fill={DARK} />
    </>
  ),
  banco: (
    <>
      <rect x="4" y="9" width="24" height="5" rx="1" fill={WOOD} />
      <rect x="3" y="17" width="26" height="4" rx="1" fill={WOOD} />
      <path d="M7 21v6M25 21v6" stroke={DARK} strokeWidth="2.4" />
    </>
  ),
  farol: (
    <>
      <path d="M16 12v16" stroke="#4f5a4a" strokeWidth="2" />
      <path d="M11 5h10l-1 8h-8z" fill="#ffd88a" stroke="#4f5a4a" strokeWidth="1.4" />
      <path d="M12 28h8" stroke="#4f5a4a" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  maceta: (
    <>
      <path d="M9 17h14l-2 10H11z" fill="#c98b5f" />
      <circle cx="16" cy="12" r="6" fill="#7fae4c" />
    </>
  ),
  alfombra: (
    <>
      <rect x="4" y="8" width="24" height="16" rx="2" fill="#d9a27e" />
      <rect x="7" y="11" width="18" height="10" rx="1" fill="#c46f58" />
      <rect x="11" y="14" width="10" height="4" rx="1" fill="#efd5a8" />
    </>
  ),
  sillon: (
    <>
      <rect x="7" y="7" width="18" height="12" rx="3" fill="#8fa6c2" />
      <rect x="4" y="14" width="24" height="9" rx="3" fill="#7c93ae" />
      <rect x="9" y="15" width="14" height="5" rx="2" fill="#a9bdd5" />
      <path d="M7 23v4M25 23v4" stroke={DARK} strokeWidth="2" />
    </>
  ),
  'lampara-pie': (
    <>
      <path d="M11 4h10l2 8H9z" fill="#f6dfae" stroke="#c9b48c" strokeWidth="1" />
      <path d="M16 12v14" stroke={DARK} strokeWidth="1.8" />
      <ellipse cx="16" cy="27" rx="5" ry="1.6" fill={DARK} />
    </>
  ),
  estanteria: (
    <>
      <rect x="6" y="4" width="20" height="24" rx="1" fill="none" stroke={DARK} strokeWidth="2" />
      <path d="M6 12h20M6 20h20" stroke={WOOD} strokeWidth="2" />
      <rect x="9" y="6" width="2.5" height="6" fill="#c46f58" />
      <rect x="12" y="7" width="2.5" height="5" fill="#7f9a6e" />
      <rect x="18" y="14" width="2.5" height="6" fill="#8fa6c2" />
      <circle cx="12" cy="24" r="2" fill="#7fae4c" />
    </>
  ),
  mesita: (
    <>
      <rect x="4" y="12" width="24" height="4" rx="1" fill={WOOD} />
      <path d="M7 16v10M25 16v10" stroke={DARK} strokeWidth="2.4" />
      <rect x="18" y="8" width="4" height="4" rx="1" fill="#f2ead8" />
    </>
  ),
  'planta-interior': (
    <>
      <path d="M10 18h12l-1.5 9h-9z" fill="#c98b5f" />
      <path d="M16 18c-1-6-6-8-9-7 1 4 4 7 9 7zM16 18c1-7 5-10 9-9-1 5-4 8-9 9zM16 18V8" fill="#6f9f48" stroke="#6f9f48" strokeWidth="1" />
    </>
  ),
  'jarron-flores': (
    <>
      <path d="M12 16h8l-1 11h-6z" fill="#9cc3cf" />
      <circle cx="12" cy="10" r="3" fill="#f2a6a0" />
      <circle cx="20" cy="10" r="3" fill="#f6d36b" />
      <circle cx="16" cy="7" r="3" fill="#fbf3e6" stroke="#e8dfcf" />
      <path d="M13 12l2 4M19 12l-2 4M16 10v6" stroke="#6e9e4c" strokeWidth="1.2" />
    </>
  ),
};

const GIFT = (
  <>
    <rect x="6" y="12" width="20" height="15" rx="1.5" fill="#e3cfa6" />
    <rect x="5" y="9" width="22" height="5" rx="1" fill="#d9b37a" />
    <path d="M16 9v18" stroke="#c46f58" strokeWidth="2.4" />
    <path d="M16 9c-3-5-8-3-5 0M16 9c3-5 8-3 5 0" fill="none" stroke="#c46f58" strokeWidth="1.6" />
  </>
);

export function DecorIcon({ id, size = 32 }: { id: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="item-icon">
      {ICONS[id] ?? GIFT}
    </svg>
  );
}
