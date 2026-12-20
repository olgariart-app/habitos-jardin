// Iconos de los objetos del juego (cultivos, semillas, monedas), elegidos por su id. Solo
// aspecto: cambiarlos no afecta a nada de lo guardado. Los usan el juego y las pantallas,
// por eso están aquí y no dentro de src/game (que se carga aparte) ni de src/ui.
// Un objeto nuevo sin icono propio muestra un brote genérico.
import type { ReactElement } from 'react';

const CARROT = (
  <>
    <path d="M17 9c3-5 7-6 9-5-1 3-4 5-8 6" fill="#7fae5a" />
    <path d="M16 9c-1-5 1-7 3-8 1 3 0 6-2 8" fill="#93c46a" />
    <path d="M15 10c-4-3-8-3-10-1 3 2 6 3 10 2" fill="#6e9e4c" />
    <path d="M11 10.5c3-1.6 6.5-1 7.8 1.4 1 1.9.2 3.8-1.6 5.4L7.4 26.6c-1.2 1.1-3 .2-2.7-1.4L8.2 13.8c.4-1.4 1.4-2.6 2.8-3.3z" fill="#ec8a3a" />
    <path d="M10 16.5l3 1M8.7 20.5l2.6.9M12.4 13.6l2.2.6" stroke="#c5672a" strokeWidth="1.1" strokeLinecap="round" />
  </>
);

const STRAWBERRY = (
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
);

/** Sobre de semillas con el dibujo del cultivo en pequeño. */
const packet = (inner: ReactElement, color: string) => (
  <>
    <path d="M7 5h18l-1.5 3 1.5 3v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11l1.5-3L7 5z" fill="#efe1c4" stroke="#c9b48c" strokeWidth="1" />
    <rect x="9" y="12" width="14" height="13" rx="2" fill={color} />
    <g transform="translate(9.6 12.4) scale(0.4)">{inner}</g>
  </>
);

const COIN = (
  <>
    <circle cx="16" cy="16" r="12" fill="#f2c14e" stroke="#c9952a" strokeWidth="1.6" />
    <circle cx="16" cy="16" r="8.2" fill="none" stroke="#e0a93a" strokeWidth="1.2" />
    <path d="M16 10.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="#fff4cf" />
  </>
);

const SPROUT = (
  <>
    <path d="M16 27V15" stroke="#6e9e4c" strokeWidth="2" strokeLinecap="round" />
    <path d="M16 16c-1-5-5-7-9-6 1 4 5 6 9 6zM16 14c1-5 5-7 9-6-1 4-5 6-9 6z" fill="#7fae5a" />
  </>
);

const ICONS: Record<string, ReactElement> = {
  zanahoria: CARROT,
  fresa: STRAWBERRY,
  'semilla-zanahoria': packet(CARROT, '#fbe3cf'),
  'semilla-fresa': packet(STRAWBERRY, '#fbdcd8'),
  monedas: COIN,
};

// Familias de productos de la tienda (dibujos provisionales para lo que llegará).
const BASKET = (
  <>
    <path d="M5 14h22l-2.4 11.2a2 2 0 0 1-2 1.6H9.4a2 2 0 0 1-2-1.6z" fill="#d9b37a" stroke="#b08a52" strokeWidth="1" />
    <path d="M9 14l4-7M23 14l-4-7" stroke="#b08a52" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="12" cy="13" r="3" fill="#e2524a" />
    <circle cx="17.5" cy="12.5" r="3" fill="#ec8a3a" />
    <circle cx="21.5" cy="13.5" r="2.4" fill="#93c46a" />
  </>
);
const SACK = (
  <>
    <path d="M11 7h10l-2 3c5 2 7 6 7 10 0 5-4 7-10 7S6 25 6 20c0-4 2-8 7-10z" fill="#efe1c4" stroke="#c9b48c" strokeWidth="1" />
    <path d="M12 10h8" stroke="#b08a52" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M13 19c1.5-2.5 4.5-2.5 6 0-1.5 2.5-4.5 2.5-6 0z" fill="#e8c46a" />
  </>
);
const POT = (
  <>
    <path d="M6 14h20v8a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" fill="#b5684a" />
    <path d="M4 14h24" stroke="#8f4f36" strokeWidth="2" strokeLinecap="round" />
    <path d="M12 10c0-2 2-2 2-4M17 10c0-2 2-2 2-4" stroke="#c9b48c" strokeWidth="1.5" strokeLinecap="round" fill="none" />
  </>
);
const CUP = (
  <>
    <path d="M7 11h15v9a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6z" fill="#f2efe8" stroke="#c9b48c" strokeWidth="1" />
    <path d="M22 13h2.5a3 3 0 0 1 0 6H22" fill="none" stroke="#c9b48c" strokeWidth="1.6" />
    <path d="M9 14h11v5a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4z" fill="#a8744f" />
    <path d="M12 8c0-1.5 1.5-1.5 1.5-3M16.5 8c0-1.5 1.5-1.5 1.5-3" stroke="#c9b48c" strokeWidth="1.4" strokeLinecap="round" fill="none" />
  </>
);
const CAKE = (
  <>
    <path d="M8 16h16l-2 10H10z" fill="#d9a7c7" />
    <path d="M9 18l2 8M13 17.5l1 8.5M19 17.5l-1 8.5M23 18l-2 8" stroke="#c48bb0" strokeWidth="1" />
    <path d="M7 16c0-5 4-8 9-8s9 3 9 8z" fill="#fbf3e6" stroke="#e8dfcf" strokeWidth="1" />
    <circle cx="16" cy="7" r="2.2" fill="#e2524a" />
  </>
);
const JAR = (
  <>
    <rect x="9" y="6" width="14" height="4" rx="1" fill="#b5684a" />
    <path d="M9 10h14v14a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z" fill="#f3c2b8" stroke="#c9b48c" strokeWidth="1" />
    <path d="M9 15h14v9a3 3 0 0 1-3 3h-8a3 3 0 0 1-3-3z" fill="#e2524a" opacity="0.85" />
    <rect x="11" y="16" width="10" height="5" rx="1" fill="#fbf3e6" />
  </>
);
const BOX = (
  <>
    <path d="M5 11l11-5 11 5-11 5z" fill="#e3cfa6" stroke="#b08a52" strokeWidth="1" strokeLinejoin="round" />
    <path d="M5 11v11l11 5V16zM27 11v11l-11 5V16z" fill="#d9b37a" stroke="#b08a52" strokeWidth="1" strokeLinejoin="round" />
  </>
);
const SEEDS = (
  <>
    {[
      [11, 12],
      [18, 10],
      [21, 17],
      [13, 19],
      [17, 23],
    ].map(([x, y]) => (
      <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="2.2" ry="3" transform={`rotate(${x * 7} ${x} ${y})`} fill="#c9a36a" stroke="#a7834f" strokeWidth="0.8" />
    ))}
  </>
);

/** Cuenco con lo elaborado (dos colores: base y adorno). */
const bowl = (a: string, b: string) => (
  <>
    <ellipse cx="16" cy="15" rx="11" ry="4" fill={a} />
    <circle cx="12" cy="13.5" r="2.4" fill={b} />
    <circle cx="19" cy="13" r="2.2" fill={b} />
    <circle cx="16" cy="11.8" r="2" fill={a} />
    <path d="M5 15h22a11 9 0 0 1-22 0z" fill="#fbf6ec" stroke="#d8c7a8" strokeWidth="1" />
    <path d="M12 26h8" stroke="#d8c7a8" strokeWidth="1.6" strokeLinecap="round" />
  </>
);

// Elaboraciones de la cocina.
Object.assign(ICONS, {
  'ensalada-zanahoria': bowl('#7fae4c', '#ec8a3a'),
  'macedonia-fresa': bowl('#e2524a', '#f6d36b'),
  'bol-huerta': bowl('#ec8a3a', '#e2524a'),
  'zumo-zanahoria': CUP,
  'mermelada-fresa': JAR,
});

const FAMILY_ICONS: Record<string, ReactElement> = {
  semillas: SEEDS,
  cultivos: BASKET,
  ingredientes: SACK,
  cocina: POT,
  bebidas: CUP,
  reposteria: CAKE,
  conservas: JAR,
  otros: BOX,
};

/** Dibujo provisional de una familia de productos (para lo que aún no tiene imagen propia). */
export function FamilyIcon({ id, size = 32 }: { id: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="item-icon">
      {FAMILY_ICONS[id] ?? BOX}
    </svg>
  );
}

export function ItemIcon({ id, size = 32 }: { id: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="item-icon">
      {ICONS[id] ?? SPROUT}
    </svg>
  );
}
