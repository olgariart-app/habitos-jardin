// Distinguir gestos de cámara de toques para caminar: mientras dura un arrastre o un
// pellizco (y un instante después) los toques no mueven al personaje.
let gestureUntil = 0;

export function isGesturing(): boolean {
  return performance.now() < gestureUntil;
}

export function startGesture(): void {
  gestureUntil = Infinity;
}

/** Termina un gesto en curso (si no había ninguno, no hace nada: un toque normal sigue valiendo). */
export function endGesture(graceMs = 250): void {
  if (gestureUntil === Infinity) gestureUntil = performance.now() + graceMs;
}

export function resetGestures(): void {
  gestureUntil = 0;
}
