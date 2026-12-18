// Actualizaciones de la app instalada. En el iPhone, una app de la pantalla de inicio
// suele «despertar» en vez de abrirse de nuevo, así que no buscaría versiones nuevas.
// Aquí se busca al abrir, cada vez que la app vuelve a primer plano y cada hora.
// Cuando hay una versión nueva se instala y la pantalla se recarga sola (los datos
// ya están guardados, no se pierde nada).
import { registerSW } from 'virtual:pwa-register';

export function setupUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (navigator.onLine) void registration.update().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      window.addEventListener('pageshow', check);
      setInterval(check, 60 * 60 * 1000);
    },
  });
}
