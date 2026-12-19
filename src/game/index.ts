// Puerta de entrada al videojuego. El resto de la app solo puede cargarlo así, de forma
// diferida: Three.js y React Three Fiber se descargan y arrancan al abrir «Mi mundo»,
// nunca al abrir Hábitos, Evolución o Perfil.
export const loadGameView = () => import('./GameView');
