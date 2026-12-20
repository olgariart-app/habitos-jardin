# Estado de las funcionalidades

Estados: Pendiente · En desarrollo · Implementada · Probada (tests automáticos y simulador) · Validada (confirmada por Olga en su iPhone)

Última actualización: 20 de diciembre de 2026

## Fase 1: análisis y prueba técnica

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Prueba técnica del jardín 3D en Safari | Validada | 60 fps en iPhone 16; ver repositorio `prueba-jardin-3d` |
| Zoom con dos dedos y mover el mapa | Probada | Pendiente de confirmar en el iPhone |

## Fase 2: estructura, persistencia y copias de seguridad

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Estructura modular (core, data, platform, ui) | Probada | Test de arquitectura |
| Cuatro pestañas y navegación | Probada | Mi mundo es un marcador hasta la fase 4 |
| Base de datos local con todas las tablas del MVP | Probada | IndexedDB, estructura versión 1 |
| Guardado automático con aviso «Guardado» | Probada | |
| Exportar copia (menú compartir de iOS) | Validada | Guardada en Google Drive desde el iPhone 16 |
| Importar copia desde Archivos | Validada | Recuperada desde Google Drive en el iPhone 16 |
| Comprobación del archivo (formato, versión, suma de control) | Probada | Archivos dañados o manipulados se rechazan |
| Vista previa antes de importar | Probada | |
| Puntos de restauración (diarios y antes de importar/borrar) | Probada | Se conservan 7 diarios |
| Deshacer importación y borrado | Probada | |
| Aviso periódico de copia (3, 7, 14 o 30 días) | Probada | |
| Datos de prueba para ensayar | Probada | |
| Uso sin conexión | Probada | |
| Ensayo completo en el iPhone con Google Drive | Validada | Exportar, borrar e importar (18 dic). Pendiente: reinstalar desde cero |

## Fase 3: sistema de hábitos

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Crear, editar y validar hábitos | Probada | Formulario con resumen de la frecuencia |
| Eliminar = archivar, recuperar y borrar para siempre | Probada | Borrar para siempre guarda antes un punto de restauración |
| Categorías (crear, renombrar, borrar) | Probada | Al borrar una, sus hábitos quedan «Sin categoría» |
| Frecuencias: diaria, días concretos, días/semana, veces/mes, cada N días | Probada | «Veces por semana» se retiró (se convierte en días por semana) |
| Objetivos con cantidad (minutos, páginas…) | Probada | |
| Pantalla Hoy: marcar con un toque, − / +, escribir cantidad | Probada | |
| Progreso diario y semanal («2 de 3 esta semana») | Probada | Lo que falta de un periodo abierto no cuenta como fallo |
| Primera semana o mes incompleto | Probada | El objetivo se reduce en proporción a los días disponibles |
| Sin registros duplicados | Probada | Un registro por hábito y día |
| Historial y corrección de días pasados | Probada | Desde Hoy (‹) o desde el calendario de la ficha del hábito |
| Estadísticas semanales y mensuales, comparación, evolución | Probada | Solo datos reales |
| Calendario interactivo | Probado | Tocar un día muestra el detalle y permite corregirlo |
| Semana de lunes a domingo (configurable) | Probada | Perfil → «La semana empieza el» |

## Ajustes de Hábitos (petición del 18 de diciembre)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Siete categorías de serie (Salud, Deporte, Aprendizaje, Trabajo, Creatividad, Hogar, Bienestar) | Probada | Se pueden personalizar en Perfil |
| Secciones desplegables Diarios / Semanales y Mensuales / Completados | Probada | Con contadores; Diarios abierta por defecto |
| Pausar y reanudar un hábito | Probada | Los días en pausa no cuentan; recuperar un archivado ya no cuenta ese tiempo como fallo |
| Cambios de frecuencia con fecha | Probada | El pasado se calcula con la regla de entonces |
| Rachas por hábito (actual, mejor, anteriores, constancia) | Probada | |
| Racha global (semanas con al menos el 70 %) | Probada | |
| Datos versión 2 y migración automática | Probada | Punto de restauración antes; las copias antiguas se pueden importar |

## Perfil como centro de configuración (18 de diciembre)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Menú con cinco secciones y submenús | Probada | Mi perfil, Configuración de hábitos, Notificaciones, Datos y copias, Apariencia |
| Categorías: renombrar, color, crear, número de hábitos | Probada | |
| Borrar categoría reasignando sus hábitos | Probada | Ningún hábito se borra |
| Guía de Google Drive | Probada | Menú de compartir y app Archivos |
| Notificaciones | Probada | Solo aviso de copia dentro de la app; recordatorios con hora aplazados (límites de iOS) |
| Apariencia | Probada | Tema Cálido; estructura preparada para más temas |

## Evolución rediseñada (19 de diciembre)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Resumen de semana o mes: %, objetivos cumplidos, barra, frase y comparación | Probada | La comparación solo aparece si los dos periodos tienen datos |
| Desglose Diarios / Semanales (+ Mensuales en el mes; Cada X días si hay) | Probada | 3 sesiones de 3 = 1 objetivo; los mensuales no entran en la semana; una semana entre dos meses cuenta una vez |
| Calendario que sigue al periodo (7 días o mes completo) con 4 tonos de verde | Probada | 0 % blanco con borde; futuro o sin objetivos, neutro; filtro por categoría |
| Las sesiones semanales/mensuales suman al color del día en que se hicieron | Probada | Una sesión a medias no suma ni resta |
| Detalle del día (cantidades y «sesión 2 de 3 esa semana») | Probada | Hoy seleccionado por defecto; «Corregir este día» |
| Gráfica «Últimas semanas» | Quitada | Se mantiene la tarjeta Constancia general |

## Hábitos más compacto (19 de diciembre)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Calendario mensual de círculos (sin números) con navegación entre meses | Probada | Solo hábitos diarios: oscuro 100 %, medio 50–99 %, claro 1–49 %, gris sin registros u objetivos; futuros atenuados |
| Progreso del día integrado: fecha, %, barra fina y «X de Y hábitos completados» | Probada | Sin hábitos diarios: estado neutro, no 0 % |
| Quitadas las tarjetas de semana, mes, racha y la tira semanal | Probada | La racha sigue en Evolución |
| Fecha seleccionada en grande bajo el título (día en verde, mes, día de la semana y año) | Probada | Cambia al elegir otro día |
| Botón «+» redondo terracota, flotante abajo a la derecha | Probada | Abre el formulario de siempre; deja espacio al final para no tapar el último hábito |

## Base técnica del videojuego (19 de diciembre)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Separación de sistemas hábitos / juego | Probada | Reglas automáticas en `tests/architecture.test.ts` |
| Lógica del juego: rutas, movimiento continuo, interacciones, cultivos, inventario | Probada (tests) | Sin escenarios ni cultivos reales todavía |
| Datos del juego: tablas propias y guardado automático | Probada | Migración de la base de datos probada actualizando desde la versión publicada |
| Copias con hábitos y juego; las antiguas no tocan el juego | Probada | Exportar, importar y restaurar |
| Motor 3D con carga diferida y liberación de memoria | Probado en el laboratorio | `/lab.html` solo en desarrollo; «Mi mundo» sigue sin cambios |

## Fase 4: jardín 3D básico (19 de diciembre)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Jardín de la prueba técnica en «Mi mundo» (casa, camino, 3 parcelas, 22 plantas, personaje) | Probada (iPhone simulado) | Mismo aspecto, cámara y movimiento; pendiente de validar en el iPhone de Olga |
| Cámara en tres cuartos: zoom con dos dedos, desplazar con un dedo; vista guardada | Probada | Los gestos no mueven al personaje |
| Tocar y caminar rodeando obstáculos, con curvas suaves | Probada | |
| Tocar una parcela: camina hasta ella y se resalta al llegar, sin paneles | Probada | Plantar: fase 5 |
| Guardado de posición al caminar, al cambiar de pestaña y en segundo plano | Probada | |
| Carga diferida, dibujo bajo demanda, liberación al salir, sin conexión | Probada | 20 entradas y salidas seguidas sin acumular memoria gráfica |

## Nuevo aspecto del jardín (19 de diciembre, versión 0.6.1)

Solo cambia la parte visual, con el estilo acogedor aprobado a partir de la imagen de referencia. La lógica, los datos, las copias de seguridad, la cámara y el personaje no cambian.

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Casa de campo: paredes crema con entramado, tejado de tejas, chimenea, puerta con farolillo, ventanas con contraventanas y jardineras | Probada (iPhone simulado) | Mismo sitio y tamaño; sin interior |
| Camino de tierra con losas desde la entrada (portillo) a la casa y a las parcelas | Probada | |
| Tres bancales rectangulares (1,4 × 2 m) con borde de madera | Probada | Mismo resaltado al llegar |
| Árboles redondos, árboles pequeños, pinos, arbustos (con y sin flores), 18 grupos de flores, rocas | Probada | Se puede llegar a todo el suelo libre (prueba automática) |
| Valla parcial con portillo, dos farolas, banco, barril, macetas, caseta de pájaros | Probada | |
| Modelos | Hecho | Una biblioteca GLB original (public/models/jardin.glb, 223 KB) generada con tools/make-garden-glb.mjs; piezas repetidas dibujadas de una vez |
| Rendimiento | Probado | Misma luz y una sola sombra, sin texturas, dibujo bajo demanda, carga diferida y liberación al salir; pendiente de validar en el iPhone de Olga |

## Versión de prueba: bosque alrededor (20 de diciembre, versión 0.7.1)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Farola quitada del jardín | Hecho | |
| Bosque alrededor del jardín (solo visual), en pantalla completa | Prueba, aparcada | Olga decidió (20 dic) dejar el jardín sin bosque de momento. Sigue solo en el enlace `…/#/mundo?bosque`; la versión normal no lo muestra |
| El personaje no sale del cuadrado desbloqueado | Probado | Tocar el bosque no da órdenes; la zona de paseo no cambia |

## Dirección artística del juego y jardín inicial (20 de diciembre, versión 0.7.0)

Solo cambia la parte visual. La lógica, los datos, las copias de seguridad, la cámara, el movimiento y el personaje no cambian.

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Casa modelada en Blender: yeso crema, entramado, tejado de tejas con relieve, chimenea de piedra, puerta con arco, ventanas con profundidad y contraventanas, jardineras, farolillo y macetas | Probada (iPhone simulado) | Mismo sitio y tamaño; sin interior |
| Vegetación del Stylized Nature MegaKit (Quaternius, CC0): 3 tipos de árbol, 2 de arbusto, flores, helecho, plantas, hierba y rocas | Probada | Hojas con degradado y volumen suave |
| Césped y camino con textura; guijarros en el camino; bancales de madera | Probada | |
| Jardín inicial sencillo: sin valla, banco, barril ni caseta; mucho césped libre | Probada | Se puede llegar a todo el suelo libre (prueba automática) |
| Piezas modulares colocadas desde los datos | Hecho | Preparado para añadir plantas, objetos o parcelas más adelante |
| Rendimiento | Probado | 0,94 MB de modelos, misma luz y una sola sombra, dibujo bajo demanda, carga diferida y liberación al salir; pendiente de validar en el iPhone de Olga |

## Primera mecánica: plantar en las parcelas (20 de diciembre, versión 0.8.0)

Solo plantar. Sin crecimiento, recolección, inventario, semillas, riego, monedas ni integración con hábitos.

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Tocar una parcela: el personaje camina a su lado; al llegar se resalta y se abre su panel | Probada (iPhone simulado) | El panel nunca aparece mientras camina |
| Tocar otra parcela durante el camino cambia el destino | Probada | |
| Cerrar el panel (botón ×) quita el resaltado; tocar otro sitio también lo cierra | Probada | |
| Arrastrar o pellizcar sobre una parcela mueve la cámara, no la abre | Probada | |
| Panel pequeño: nombre, estado (Vacía/Plantada), Zanahoria y Fresa con su dibujo | Probada | Abajo, sin tapar el jardín (135 px en un iPhone 15) |
| Plantar zanahoria o fresa: guarda parcela, cultivo y fecha y hora exactas | Probada | Se guarda al momento; el panel pasa a «Plantada hoy a las …» |
| Un solo cultivo por parcela (también con dos toques seguidos) | Probada | |
| Plantitas provisionales en 3D (zanahoria con hojas finas, fresa con hojas redondas y una fresita) | Probada | Una sola llamada de dibujo por parcela; se pueden sustituir por modelos sin tocar lo guardado |
| Lo plantado se conserva al cerrar y abrir la app, en las copias de seguridad y con copias antiguas | Probada | Sin cambios en la estructura de datos (sigue la 3) |
| Catálogo de cultivos ampliable y preparado para fases de crecimiento, cosecha e inventario | Hecho | Aún sin tiempos de crecimiento: se definirán en su fase |
| Sistemas preparados para más zonas | Hecho | Parcelas con id único entre zonas y posición propia; la lógica de cultivos no depende del terreno, la navegación ni la cámara |
| En el iPhone de Olga | Pendiente de validar | |

## Crecimiento por etapas, cuenta atrás y quitar cultivo (20 de diciembre, versión 0.9.0)

Sin recolección, inventario, riego, abono, penalizaciones ni más cultivos.

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Hierbajos: solo unos pocos por la periferia, ninguno en la zona de cultivo | Probada | 14 matas (antes 46) |
| Quitar el cultivo de una parcela, con confirmación | Probada | La parcela queda vacía y se puede volver a plantar |
| Zanahoria 3 h y fresa 4 h, categoría «Semillas básicas» | Probada | Tiempos solo en `core/game/catalog/crops.ts` |
| Cuatro etapas: semilla 0–10 %, brote 10–40 %, creciendo 40–80 %, madurando 80–100 % | Probada | Al 100 %: madura y lista para recoger |
| Cálculo con la hora de plantación, la duración y la hora del dispositivo | Probada | Sin temporizadores; al volver tras horas aparece en su etapa o ya madura |
| Cada plantación guarda su duración | Probada | Si cambia el tiempo en el catálogo, lo ya plantado no se reinicia ni salta de etapa |
| Aspecto provisional de cada etapa y señal dorada discreta de «lista» | Probada (iPhone simulado) | El jardín solo se vuelve a dibujar cuando cambia una etapa |
| Cuenta atrás en el panel de la parcela | Probada | «2 h 35 min»; en la última hora «45 min 12 s»; al llegar a cero, «¡Lista para recoger!» |
| Maduras se quedan para siempre (no se marchitan ni desaparecen) | Probada | |
| Se conserva al cerrar, cambiar de pestaña, salir de Mi mundo, actualizar, sin conexión y en copias | Probada | Copias de versiones anteriores siguen valiendo |
| En el iPhone de Olga | Pendiente de validar | |

## Ajustes tras probarlo (20 de diciembre, versión 0.9.1)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Zona de toque de cada parcela más grande (incluye el borde y las hojas) | Probada | Arregla que costara elegir la parcela 2; pendiente de confirmar en el iPhone |
| Contador encima de cada parcela plantada, sin tocarla («2 h 35 min», «45 min 12 s», «¡Lista!») | Probada | HTML encima del jardín: no lo redibuja cada segundo |
| Lista para recoger: sin «Quitar cultivo» ni nada que parezca un botón | Probada | La recolección llegará en la siguiente fase |

## Ciclo económico: monedas, inventario, tienda, recoger y vender (20 de diciembre, versión 0.10.0)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Monedas (una sola moneda), visibles arriba en «Mi mundo» | Probada | Se guardan en `progress` («monedas») |
| Regalo de bienvenida: 50 monedas, 3 semillas de zanahoria y 2 de fresa | Probada | Una sola vez por partida, de una vez o nada; no vuelve al importar ni restaurar una copia |
| Inventario de 20 casillas, una por tipo de objeto, por categorías | Probada | Semillas · Cultivos y productos · Otros objetos; casillas usadas y libres |
| Tienda de semillas (zanahoria 10, fresa 15) con cantidad, total y saldo | Probada | Rechaza sin monedas o sin espacio, con mensaje claro |
| Plantar gasta una semilla | Probada | Sin semillas no deja; cancelar o un fallo no gasta nada |
| Recoger: 3 unidades por parcela madura, la parcela queda vacía | Probada | Inventario lleno: el cultivo se queda; doble toque no duplica; no se guarda fecha de cosecha |
| Vender zanahorias (6) y fresas (9): cantidad elegida o todo, con confirmación | Probada | Cancelar no cambia nada |
| Registro interno de operaciones (tabla `ledger`, últimas 500) | Probada | No se muestra en pantalla |
| Copias de seguridad estructura 4 (incluyen el registro); las antiguas se siguen importando | Probada | Tests de importación de estructuras 2, 3 y 4 y de fallo a mitad |
| Todo en el iPhone de Olga | Pendiente de validar | Comprar, plantar, madurar, recoger, inventario, vender, cerrar y abrir, modo avión |

## Ampliación del jardín (20 de diciembre, versión 0.11.0)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Precios rentables: semilla de zanahoria 4 y de fresa 5; venta 7 y 9 | Probada | Cada semilla da 3 unidades: 17 de beneficio en 3 h (zanahoria) y 22 en 4 h (fresa) |
| Regalo de bienvenida: 20 monedas, 3 semillas de zanahoria y 2 de fresa | Probada | Solo para partidas nuevas: quien ya lo recibió no lo vuelve a recibir |
| Inventario con selector Todo / Semillas / Cultivos y productos / Otros objetos | Probada | «Todo» los muestra juntos, con las casillas libres detrás |
| Tienda a pantalla completa con catálogo por familias | Probada | Solo se compran las dos semillas; 8 entradas «Próximamente» con candado (una por familia) |
| Ciclo de día y noche (07:00–19:00 de día, transiciones de 1 h) | Probada | Sin bucles: se recalcula al entrar, al volver a la app y en el momento del próximo cambio |
| Modo de edición: mover la casa y las tres parcelas | Probada | Cuadrícula interna de 25 cm; no deja guardar solapes, fuera del jardín, sobre el camino o si algo queda sin paso |
| Acceso a las parcelas desde el camino | Probada | El personaje va al lado de la parcela al que llega antes andando |
| Contador de crecimiento opaco | Probada | Solo cambia el fondo |
| Copias de seguridad estructura 5 (incluyen la distribución del jardín) | Probada | Las copias 2, 3 y 4 se siguen importando sin borrar lo nuevo |
| Todo en el iPhone de Olga | Pendiente de validar | Arrastrar con el dedo, día/noche real, tienda y filtro |

## Personalización: pueblo, bazar, decoración, casa, cocina y escaparate (20 de diciembre, versión 0.12.0)

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Tienda del jardín solo con productos básicos | Probada | Sin repostería, conservas, bebidas ni elaborados. Semillas a la venta; 4 familias básicas con «Próximamente» |
| Pueblo (zona nueva) con el Bazar del pueblo | Probada | Se llega por el camino de abajo del jardín y se vuelve por el mismo camino |
| Bazar: ropa, accesorios y decoración de jardín, casa y restaurante | Probada | Pantalla y catálogo propios. Lo comprado va a «tu colección» y no se coloca solo. La ropa se compra una vez |
| Ropa y accesorios | Solo compra | Se guardan en el armario (inventario «Decoración y ropa»). Vestir al personaje aún no existe |
| Decorar el jardín (añadir, mover, girar, guardar en inventario, cancelar, guardar) | Probada | Mismo modo de edición que la casa y las parcelas. Comprueba límites, solapes, camino, accesos y unidades compradas |
| Comprado / guardado / colocado | Probada | Guardar en el inventario devuelve el objeto sin volver a comprarlo; no se puede colocar lo no comprado ni más de lo comprado (contando todas las zonas) |
| Entrar en casa por la puerta, con fundido | Probada | Tocar la casa lleva a la puerta; «Entrar en casa». Al salir aparece delante de la puerta (también si la casa se ha movido) |
| Planta baja: cocina y restaurante | Probada | Escalera, encimera, 3 huecos reservados para máquinas futuras, escaparate y zona de mesas |
| Zona de mesas: 3 mesas y 6 sillas | Probada | Se puede pasear entre ellas. Cada mueble tiene id propio y su aspecto se puede cambiar sin tocar los datos |
| Escalera entre plantas | Probada | Cada planta es una zona: solo se ve en la que está el personaje |
| Encimera de cocina con 3 recetas | Probada | Ensalada de zanahoria y macedonia de fresa (10 min), bol de la huerta (20 min). Gasta ingredientes, cuenta atrás, recoger al inventario |
| Recetas y máquinas futuras | Bloqueadas | Zumo y mermelada se ven como «Próximamente»; horno, fogones, bebidas y conservas existen en el catálogo pero no están colocadas |
| Escaparate con 4 huecos | Probada | Exponer elaboraciones del inventario (se ven encima) y retirarlas. No vende ni da monedas |
| Loft (planta de arriba) | Probada | Cama y mesilla iniciales; se decora con alfombra, sillón, lámpara, estantería, mesita y planta |
| Decorar la planta baja | Probada | Alfombra, lámpara, plantas y jarrón con flores; no se pueden tapar los huecos reservados, la escalera ni el escaparate |
| Persistencia | Probada | Sobrevive a recargar la app, cambiar de pestaña, salir y entrar de cada zona y reiniciar |
| Copias de seguridad estructura 6 (incluyen la colección) | Probada | Las copias 2 a 5 se siguen importando sin borrar lo nuevo |
| Rendimiento | Probada (simulado) | Cada zona se carga al entrar y se libera al salir; en reposo no se dibuja nada; entrar y salir 6 veces no acumula memoria |
| Todo en el iPhone de Olga | Pendiente de validar | Arrastrar decoración con el dedo, fundido, cocina y escaparate en el móvil real |

## Fases 4 a 6

| Funcionalidad | Estado |
| --- | --- |
| Jardín 3D, cámara, personaje, tap-to-move | Hecho en la fase 4, pendiente de validar en el iPhone |
| Cultivos de zanahoria y fresa | Plantar (0.8.0), crecer (0.9.0) y recoger (0.10.0) hechos |
| Inventario, monedas, tienda y venta | Hechos en la 0.10.0, pendiente de validar en el iPhone |
