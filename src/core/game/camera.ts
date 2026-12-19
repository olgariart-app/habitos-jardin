// Ajustes de la cámara oblicua (tres cuartos), validados en la prueba técnica del iPhone.
// Solo números: la cámara 3D los aplica.
export const CAMERA = {
  /** Dirección desde la que mira la cámara (proyección ortográfica, sin perspectiva). */
  offset: { x: 14, y: 15, z: 14 },
  near: 0.1,
  far: 100,
  zoom: { min: 0.8, max: 2.2, initial: 1 },
  /** Margen alrededor del escenario que debe caber en pantalla con zoom 1. */
  fitMargin: 1.1,
} as const;
