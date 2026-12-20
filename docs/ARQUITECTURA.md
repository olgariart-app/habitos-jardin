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
      catalog/          Fichas ampliables: escenarios (garden.ts = jardín del MVP), cultivos, objetos,
                        economy.ts = precios, tiendas, regalo y capacidad (único sitio con números)
      navigation.ts     Cuadrícula interna + A* + suavizado de rutas
      movement.ts       Movimiento continuo; sigue un punto 40 cm por delante en la ruta,
                        así redondea las esquinas sin frenar ni girar de golpe
      interactions.ts   Qué hay en el punto tocado y dónde ponerse para usarlo
      crops.ts          Estado de cada parcela, plantar, quitar, crecimiento por etapas; cosecha preparada
      inventory.ts      Casillas del inventario: añadir y gastar todo o nada
      economy.ts        Regalo, comprar, vender, plantar con semilla y recoger (operaciones puras)
      layout.ts         Distribución de la zona (modo de edición): aplicar, ajustar y comprobar
      daylight.ts       Luz de día según la hora (día y noche)
      camera.ts         Ajustes de la cámara oblicua
      world.ts          Mundo inicial y comprobaciones al cargar
  data/                 Base de datos (Dexie / IndexedDB)
    db.ts               Tablas y versiones (v2 «world» y «progress»; v3 «ledger»; v4 «layout»)
    habitsRepo.ts …     Datos de hábitos
    backupService.ts    Exportar, importar, puntos de restauración
    game/               Datos del juego: gameRepo.ts, economyRepo.ts (transacciones de la economía)
                        layoutRepo.ts (distribución del jardín) y guardado automático (autosave.ts)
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
    edit/               Modo de edición: botón, aviso, Guardar/Cancelar y arrastre en el lienzo
    lab/                Laboratorio solo de desarrollo (/lab.html, no se publica)
  shared/               Iconos de objetos (ItemIcon) que usan el juego y las pantallas
  ui/                   Pantallas de la app (Hábitos, Mi mundo, Evolución, Perfil)
    world/              Monedas, inventario (con filtro) y tienda a pantalla completa (sin 3D)
```

## Reglas (comprobadas por `tests/architecture.test.ts`)

- `core/habits` y `core/game` no se importan entre sí.
- `core/game` no usa Three.js, React ni la base de datos: un cultivo crece igual se dibuje como se dibuje.
- `src/game` y `data/game` no usan nada de los hábitos (todavía no hay integración).
- Three.js y React Three Fiber solo aparecen dentro de `src/game`.
- El resto de la app solo carga `src/game` con import dinámico, así el 3D no se descarga hasta abrir «Mi mundo».

## Datos

- Tablas de hábitos: `categories`, `habits`, `logs`, `settings`.
- Tablas del juego: `world` (escenario y personaje), `plots`, `inventory`, `progress`, `ledger`, `layout`.
- Copia de seguridad, estructura 5: un único archivo con todas las tablas. Una copia antigua solo
  sustituye las tablas que tenía: la 3 no borra el registro (`ledger`) y la 4 no borra la
  distribución del jardín (`layout`).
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

## Economía

- Precios, tiendas, regalo y capacidad solo están en `core/game/catalog/economy.ts`.
- En `progress` se guardan `monedas`, `inventario-capacidad` (20) y `regalo-inicial`.
- Cada operación (`core/game/economy.ts`) recibe el estado y devuelve el estado nuevo entero o
  un motivo con mensaje. `runEconomy` (`data/game/economyRepo.ts`) la ejecuta en una sola
  transacción que vuelve a leer todo dentro: monedas, inventario, parcela y una línea del
  registro (`ledger`) se guardan juntos o no se guarda nada. Así un doble toque no duplica.
- El inventario rechaza objetos nuevos si no hay casilla libre, pero sí deja sumar a una casilla
  que ya existe. Recoger con el inventario lleno deja el cultivo en la parcela.
- El regalo se marca una vez; al importar o restaurar una copia, la marca nunca vuelve a «no
  entregado». Borrar todos los datos empieza partida nueva (y vuelve a dar el regalo).

## Distribución del jardín (modo de edición)

- La ficha de la zona dice qué se puede mover (`movables`: id, huella, posición de siempre y,
  si hace falta, un punto al que hay que poder llegar, como la puerta), qué franjas no se
  pueden tapar (`keepClear`, el camino) y el paso de la cuadrícula interna (`placeStep`).
  Los obstáculos que van con un elemento llevan `owner` (las macetas de la casa).
- Se guarda solo lo que se ha movido: tabla `layout`, una fila por zona `{ sceneId, items }`.
- `applyLayout(zona, distribución)` da la zona «real» (parcelas, obstáculos y movibles en su
  sitio). Con eso se calculan las rutas, lo que se toca y lo que se dibuja.
- `validateLayout` comprueba límites, solapes, árboles y rocas, el camino y que se pueda llegar
  andando a cada parcela y a la puerta. Solo se guarda una distribución válida, en una
  transacción que guarda también la posición del personaje.
- Las parcelas conservan su id: lo plantado no cambia al moverlas.
- Para mover otras cosas (árboles, muebles, edificios) basta con añadirlas a `movables`; la
  vista tiene que dibujarlas en la posición que diga la distribución.

## Día y noche

- Horario en `core/game/catalog/daylight.ts` (07:00 y 19:00, transiciones de 60 min centradas
  en esas horas). `daylightAt(hora)` da 0 (noche) a 1 (día).
- `useDaylight` no tiene bucle: recalcula al entrar, al volver a la app y con un único aviso
  para el próximo cambio (cada minuto solo durante el amanecer y el anochecer).
- El jardín cambia color e intensidad de sus dos luces y el color del fondo, y enciende las
  ventanas (brillo del material) y un halo en la puerta. No se añaden luces (no hay que
  recompilar materiales). No toca los cultivos ni nada más.

## Acceso a las parcelas

- `approachPoint` elige, entre los sitios libres frente a cualquiera de los lados de la parcela,
  el que está más cerca andando del personaje (`walkCosts`, distancias por la cuadrícula), no
  el más cercano al centro. Antes, con parcelas más largas que anchas, el lado del camino
  quedaba más lejos del centro que el de atrás y el personaje rodeaba la parcela.

## Zonas (preparado para un mundo más grande)

- El jardín es la primera zona (`sceneId: 'jardin'`). Cada zona es una ficha con su tamaño,
  obstáculos, parcelas y punto de aparición; el mundo guarda en qué zona está el personaje.
- Los ids de las parcelas son únicos entre todas las zonas (`registerScene` lo comprueba),
  así lo plantado no depende de la zona en la que se mire.
- La lógica de cultivos no importa nada del terreno, la navegación, la cámara ni el jardín
  (lo comprueba `tests/architecture.test.ts`).
- La navegación sí es por zona (una cuadrícula por ficha). Unir zonas o hacer un mapa más
  grande cambiaría esa parte y la vista, no las parcelas ni los cultivos.

## Personalización (versión 0.12.0)

Cada parte está separada y no depende de los modelos 3D:

| Parte | Dónde |
| --- | --- |
| Catálogo de decoración y ropa (precio, zonas permitidas, huella, si gira, capa suelo/objeto) | `core/game/catalog/decor.ts` |
| Compra en el bazar (`buyDecor`) y propiedad (`owned`, tabla `collection`) | `core/game/economy.ts`, `data/game/economyRepo.ts` |
| Colocación (huella girada, validación, propiedad entre zonas, sitio libre) | `core/game/layout.ts` (`editItemsOf`, `validateLayout`, `ownershipProblems`, `findFreeSpot`) |
| Guardar la decoración colocada | `data/game/layoutRepo.ts` (fila `layout` de cada zona: `{ sceneId, items, decor }`) |
| Zonas nuevas (pueblo, planta baja, loft) | `core/game/catalog/town.ts`, `core/game/catalog/house.ts` |
| Puertas, salidas, escalera, estación, escaparate, tienda | `InteractableDef` en la ficha de la zona (`travel`, `stand`, `machineId`, `slots`) |
| Máquinas y recetas | `core/game/catalog/kitchen.ts` (`registerMachine`, `registerRecipe`) |
| Cocinar y recoger | `core/game/kitchen.ts`; guardado en `progress['cocina']` |
| Escaparate | `core/game/showcase.ts`; guardado en `progress['escaparate']` |
| Vistas 3D | `game/scenes/town`, `game/scenes/interior`, `game/decor` (cada una se descarga al entrar en su zona) |
| Paneles | `game/interaction/InteractPanel.tsx`; bandeja de decoración en `game/edit/EditBar.tsx`; bazar en `ui/world/BazaarScreen.tsx` |

- **Comprado, guardado y colocado.** Lo comprado está en `collection` (`{ itemId, quantity }`).
  Lo colocado está en la fila `layout` de cada zona. Lo guardado es comprado menos colocado en
  todas las zonas. `saveLayout` lo comprueba dentro de la misma transacción, así nunca hay más
  objetos colocados que comprados.
- **Viajar entre zonas.** Una puerta con `travel: { sceneId, arriveAt }` lleva a la zona
  indicada. El personaje aparece en el `stand` del elemento `arriveAt` de esa zona, que se mueve
  con la casa si se ha movido. El mundo guarda la zona nueva; `SceneHost` se monta de nuevo
  para esa zona y la anterior se libera (modelos con recuento de uso).
- **Huecos para el futuro.** `reserved` en la planta baja (`cocina-2`, `cocina-3`, `cocina-4`).
  Para añadir un horno: marcarlo como disponible en el catálogo y poner una estación con
  `machineId: 'horno'` en uno de esos huecos. Las recetas que lo usan dejarán de estar bloqueadas.
- **Mesas y sillas.** `DINING` en `catalog/house.ts`: cada una con su id, su sitio y su `model`.
  Cambiar el modelo no cambia los datos.

## Rendimiento (iPhone)

- Dibujo bajo demanda: solo mientras algo se mueve.
- Resolución máxima de 2 píxeles por punto.
- Al salir de «Mi mundo» se liberan renderer, texturas, geometrías y modelos.
- Modelos GLB con caché compartida; los `.glb` quedan en la caché sin conexión.

## Cómo añadir algo en fases futuras

- Decoración nueva: su ficha en `core/game/catalog/decor.ts` (aparece en el bazar y en la bandeja de las zonas que diga `placement.scenes`) y su aspecto en `game/decor/DecorModel.tsx` y `shared/DecorIcon.tsx`.
- Receta nueva: `registerRecipe` en `core/game/catalog/kitchen.ts` (sale sola en el panel de su máquina).
- Escenario: `registerScene(ficha)` en `core/game/catalog/scenes.ts` y su vista con
  `registerSceneView(id, () => import(...))` en `game/scenes/registry.ts`.
- Cultivo: su ficha (categoría, `growHours` y etapas) con `registerCrop` en `core/game/catalog/crops.ts` (aparece solo en el panel) y, si se quiere, su aspecto en `game/crops/CropPatch.tsx` y el icono de su cosecha en `shared/ItemIcon.tsx`; para que gaste semilla y dé cosecha, `seedItemId`, `harvestItemId` y `harvestQuantity`. Sin aspecto propio se ve un brote genérico.
- Objeto: `registerItem` con su ficha (categoría y plural) y su icono en `shared/ItemIcon.tsx`.
- Precio o tienda nuevos: `registerShop` y `setSellPrice` en `core/game/catalog/economy.ts`.
- Producto que llegará (se ve bloqueado en la tienda): `registerUpcoming(tienda, { id, family, name })`. Al darle precio en la tienda pasa a poder comprarse.
- «Mi mundo» carga el juego con `React.lazy(loadGameView)` en `ui/screens/WorldScreen.tsx`.
- Cambiar el personaje: sustituir `public/models/personaje.glb` (o `CHARACTER_MODEL_URL`); el estado guardado no cambia.
- Cambiar el aspecto del jardín: las piezas 3D están en `public/models/naturaleza.glb` (vegetación, Quaternius CC0) y `public/models/casa.glb` (casa y objetos, Blender). Cómo regenerarlas: `docs/RECURSOS-3D.md`. Las posiciones están en `core/game/catalog/garden.ts`; `GardenView` coloca cada pieza por su nombre con InstancedMesh.
