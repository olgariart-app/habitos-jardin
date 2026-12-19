# Arquitectura

La app tiene dos sistemas separados que comparten solo lo imprescindible: la base de datos
local, las fechas, la copia de seguridad y la PWA.

```
src/
  core/                 Lógica pura (sin pantalla, sin base de datos, sin 3D)
    types.ts            Tipos compartidos y lista de tablas de la copia
    backup/             Formato de la copia de seguridad (hábitos + juego)
    habits/             SISTEMA DE HÁBITOS: frecuencias, progreso, estadísticas, rachas
    game/               SISTEMA DE JUEGO
      types.ts          Mundo, personaje, parcelas, inventario, progresión
      catalog/          Fichas ampliables: escenarios (garden.ts = jardín del MVP), cultivos, objetos
      navigation.ts     Cuadrícula interna + A* + suavizado de rutas
      movement.ts       Movimiento continuo; sigue un punto 40 cm por delante en la ruta,
                        así redondea las esquinas sin frenar ni girar de golpe
      interactions.ts   Qué hay en el punto tocado y dónde ponerse para usarlo
      crops.ts          Crecimiento por hora de siembra, plantar, recoger
      inventory.ts      Añadir y gastar objetos
      camera.ts         Ajustes de la cámara oblicua
      world.ts          Mundo inicial y comprobaciones al cargar
  data/                 Base de datos (Dexie / IndexedDB)
    db.ts               Tablas y versiones (v2 añade «world» y «progress»)
    habitsRepo.ts …     Datos de hábitos
    backupService.ts    Exportar, importar, puntos de restauración
    game/               Datos del juego: gameRepo.ts y guardado automático (autosave.ts)
  game/                 MOTOR 3D (Three.js + React Three Fiber), carga diferida
    index.ts            Única puerta de entrada: loadGameView() con import dinámico
    GameView.tsx        Carga el mundo, monta el lienzo y guarda automáticamente
    engine/             Lienzo (dibujo bajo demanda, resolución limitada, liberación),
                        modelos GLB con caché y recuento, estado en memoria
    scenes/             Registro de escenarios, SceneHost y garden/GardenView.tsx (jardín)
    camera/             Cámara en tres cuartos con zoom y desplazamiento; gestures.ts separa
                        los gestos de cámara de los toques para caminar
    character/          Personaje (modelo o forma provisional) y su movimiento
    interaction/        Tocar el suelo → ruta → caminar
    lab/                Laboratorio solo de desarrollo (/lab.html, no se publica)
  ui/                   Pantallas de la app (Hábitos, Mi mundo, Evolución, Perfil)
```

## Reglas (comprobadas por `tests/architecture.test.ts`)

- `core/habits` y `core/game` no se importan entre sí.
- `core/game` no usa Three.js, React ni la base de datos: un cultivo crece igual se dibuje como se dibuje.
- `src/game` y `data/game` no usan nada de los hábitos (todavía no hay integración).
- Three.js y React Three Fiber solo aparecen dentro de `src/game`.
- El resto de la app solo carga `src/game` con import dinámico, así el 3D no se descarga hasta abrir «Mi mundo».

## Datos

- Tablas de hábitos: `categories`, `habits`, `logs`, `settings`.
- Tablas del juego: `world` (escenario y personaje), `plots`, `inventory`, `progress`.
- Copia de seguridad, estructura 3: un único archivo con todas las tablas.
- Al importar o restaurar una copia de la estructura 1 o 2 (sin juego) solo se sustituyen las
  tablas de hábitos; el juego se queda como está.
- El guardado del juego agrupa cambios seguidos. La posición se guarda mientras camina (como
  mucho cada 2 s y solo si se ha movido 5 cm o más), al llegar a un sitio y, si da tiempo, al
  salir de «Mi mundo» o pasar la app a segundo plano. Siempre la posición real, nunca el
  destino. No escribe en cada fotograma ni muestra el aviso «Guardado» de los hábitos.
- Al cargar, si la posición guardada ya no se puede pisar (escenario cambiado, fuera del mapa
  o datos imposibles), el personaje pasa al punto libre más cercano; si es válida no se toca.
- Importar o restaurar es una sola transacción: si algo falla a mitad, no cambia nada.

## Rendimiento (iPhone)

- Dibujo bajo demanda: solo mientras algo se mueve.
- Resolución máxima de 2 píxeles por punto.
- Al salir de «Mi mundo» se liberan renderer, texturas, geometrías y modelos.
- Modelos GLB con caché compartida; los `.glb` quedan en la caché sin conexión.

## Cómo añadir algo en fases futuras

- Escenario: `registerScene(ficha)` en `core/game/catalog/scenes.ts` y su vista con
  `registerSceneView(id, () => import(...))` en `game/scenes/registry.ts`.
- Cultivo u objeto: `registerCrop` / `registerItem` con su ficha.
- «Mi mundo» carga el juego con `React.lazy(loadGameView)` en `ui/screens/WorldScreen.tsx`.
- Cambiar el personaje: sustituir `public/models/personaje.glb` (o `CHARACTER_MODEL_URL`); el estado guardado no cambia.
- Cambiar el aspecto del jardín: editar las piezas en `tools/make-garden-glb.mjs` y ejecutar `node tools/make-garden-glb.mjs`, que regenera `public/models/jardin.glb` (biblioteca de piezas con nombre, comprimida con meshopt). Las posiciones están en `core/game/catalog/garden.ts`; `GardenView` coloca cada pieza con InstancedMesh.
