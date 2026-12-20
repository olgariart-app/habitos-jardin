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
      crops.ts          Estado de cada parcela, plantar, quitar, crecimiento por etapas; cosecha preparada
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
    crops/              Aspecto de los cultivos (plantitas provisionales e iconos), por id
    interaction/        Tocar el suelo → ruta → caminar; panel de la parcela (PlotPanel)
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

## Parcelas y cultivos

- Una parcela guardada es solo `{ id, sceneId, cropId, plantedAt, growHours }` (tabla `plots`).
  Vacía = `cropId` nulo. Una parcela que nunca se ha usado no tiene fila y se considera vacía.
  `growHours` es la duración que tenía el cultivo al plantarlo (las plantadas con la 0.8.0 no
  la tienen y usan la del catálogo).
- Plantar y quitar (`plantCrop`, `removeCrop` en `data/game/gameRepo.ts`) se guardan al momento,
  en una transacción que vuelve a leer la parcela: si ya estaba ocupada, plantar no la cambia.
- La posición y el nombre de cada parcela están en la ficha de su zona (`PlotSlot`), no en el
  modelo 3D. El aspecto de lo plantado se elige por el id del cultivo y de la etapa en `game/crops`.

### Crecimiento

- La etapa y la madurez nunca se guardan: `plotGrowth` (core/game/crops.ts) las calcula con
  `plantedAt`, la duración y la hora actual. Progreso = tiempo pasado / duración (de 0 a 1).
- Cada cultivo del catálogo tiene `growHours` y sus etapas, cada una con el porcentaje en que
  empieza (`BASIC_STAGES`: 0, 10, 40 y 80 %). La etapa es la última cuyo porcentaje se ha
  alcanzado. Al 100 % está maduro (`ready`) y se queda así para siempre.
- El jardín no se redibuja cada segundo: `SceneHost` programa un único aviso para el próximo
  cambio de etapa de cualquier parcela (`nextChangeOf`) y vuelve a calcular al volver a la app.
  La cuenta atrás del panel es HTML y se actualiza cada segundo sin tocar el 3D.

## Zonas (preparado para un mundo más grande)

- El jardín es la primera zona (`sceneId: 'jardin'`). Cada zona es una ficha con su tamaño,
  obstáculos, parcelas y punto de aparición; el mundo guarda en qué zona está el personaje.
- Los ids de las parcelas son únicos entre todas las zonas (`registerScene` lo comprueba),
  así lo plantado no depende de la zona en la que se mire.
- La lógica de cultivos no importa nada del terreno, la navegación, la cámara ni el jardín
  (lo comprueba `tests/architecture.test.ts`).
- La navegación sí es por zona (una cuadrícula por ficha). Unir zonas o hacer un mapa más
  grande cambiaría esa parte y la vista, no las parcelas ni los cultivos.

## Rendimiento (iPhone)

- Dibujo bajo demanda: solo mientras algo se mueve.
- Resolución máxima de 2 píxeles por punto.
- Al salir de «Mi mundo» se liberan renderer, texturas, geometrías y modelos.
- Modelos GLB con caché compartida; los `.glb` quedan en la caché sin conexión.

## Cómo añadir algo en fases futuras

- Escenario: `registerScene(ficha)` en `core/game/catalog/scenes.ts` y su vista con
  `registerSceneView(id, () => import(...))` en `game/scenes/registry.ts`.
- Cultivo: su ficha (categoría, `growHours` y etapas) con `registerCrop` en `core/game/catalog/crops.ts` (aparece solo en el panel) y, si se quiere, su aspecto en `game/crops/CropPatch.tsx` y su icono en `game/crops/CropIcon.tsx`. Sin aspecto propio se ve un brote genérico.
- Objeto: `registerItem` con su ficha.
- «Mi mundo» carga el juego con `React.lazy(loadGameView)` en `ui/screens/WorldScreen.tsx`.
- Cambiar el personaje: sustituir `public/models/personaje.glb` (o `CHARACTER_MODEL_URL`); el estado guardado no cambia.
- Cambiar el aspecto del jardín: las piezas 3D están en `public/models/naturaleza.glb` (vegetación, Quaternius CC0) y `public/models/casa.glb` (casa y objetos, Blender). Cómo regenerarlas: `docs/RECURSOS-3D.md`. Las posiciones están en `core/game/catalog/garden.ts`; `GardenView` coloca cada pieza por su nombre con InstancedMesh.
