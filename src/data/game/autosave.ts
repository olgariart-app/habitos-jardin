// Guardado automático del juego: agrupa cambios seguidos (p. ej. la posición del personaje)
// y los escribe una sola vez tras una pausa corta. `flush` guarda ya lo pendiente
// (al salir de Mi mundo o al pasar la app a segundo plano). Nunca guarda en cada fotograma.

export type Autosaver<T> = {
  schedule: (value: T) => void;
  flush: () => Promise<void>;
  pending: () => boolean;
};

export function createAutosaver<T>(
  save: (value: T) => Promise<void>,
  delayMs = 800,
  onError: (e: unknown) => void = (e) => console.error('No se pudo guardar el juego', e),
): Autosaver<T> {
  let next: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> = Promise.resolve();

  const flush = async () => {
    if (timer) clearTimeout(timer);
    timer = null;
    const item = next;
    next = null;
    if (item) running = running.then(() => save(item.value)).catch(onError);
    await running;
  };

  return {
    schedule(value: T) {
      next = { value };
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
    },
    flush,
    pending: () => next !== null,
  };
}
