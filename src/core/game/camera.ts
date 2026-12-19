// Ajustes de la cámara oblicua (tres cuartos), los mismos de la prueba técnica del iPhone.
// Solo números y cálculos: la cámara 3D los aplica.
import type { CameraView } from './types';

export const CAMERA = {
  /** Dirección y distancia fijas desde las que mira la cámara (ortográfica, sin rotación). */
  offset: { x: 14, y: 15, z: 14 },
  near: 0.1,
  far: 100,
  /** Punto al que mira la vista general. */
  home: { x: 0, z: 0.6 },
  /** Hasta 3,5 veces más cerca que la vista general; nunca más lejos. */
  maxZoom: 3.5,
  /** El centro de la vista no sale del jardín. */
  panLimit: 6,
} as const;

/** Zoom de la vista general para que todo el jardín quepa en pantalla (medidas de la prueba). */
export function baseZoomFor(width: number, height: number): number {
  return Math.min(width / 20.6, height / 15);
}

/** Corrige una vista guardada: dentro de los límites y con números válidos. */
export function clampView(v: CameraView | undefined): CameraView {
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  if (!v || !ok(v.x) || !ok(v.z) || !ok(v.zoom)) return { x: CAMERA.home.x, z: CAMERA.home.z, zoom: 1 };
  const c = (n: number, lim: number) => Math.max(-lim, Math.min(lim, n));
  return { x: c(v.x, CAMERA.panLimit), z: c(v.z, CAMERA.panLimit), zoom: Math.max(1, Math.min(CAMERA.maxZoom, v.zoom)) };
}
