// Categorías que vienen de serie. Se pueden renombrar, borrar o añadir otras desde Perfil.
export const DEFAULT_CATEGORIES: { name: string; color: string }[] = [
  { name: 'Salud', color: '#7f9a6e' },
  { name: 'Deporte', color: '#b5684a' },
  { name: 'Aprendizaje', color: '#8a9bb0' },
  { name: 'Trabajo', color: '#a28a68' },
  { name: 'Creatividad', color: '#a5809a' },
  { name: 'Hogar', color: '#c9a66b' },
  { name: 'Bienestar', color: '#6f8f86' },
];

/** Colores para categorías nuevas. */
export const CATEGORY_COLORS = DEFAULT_CATEGORIES.map((c) => c.color);

/** Paleta para elegir el color de una categoría (tonos de la app). */
export const CATEGORY_PALETTE = [...CATEGORY_COLORS, '#c98b6b', '#7d8c5a', '#9a6f5a'];
