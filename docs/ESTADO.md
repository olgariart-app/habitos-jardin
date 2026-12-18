# Estado de las funcionalidades

Estados: Pendiente · En desarrollo · Implementada · Probada (tests automáticos y simulador) · Validada (confirmada por Olga en su iPhone)

Última actualización: 18 de diciembre de 2026

## Fase 1: análisis y prueba técnica

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Prueba técnica del jardín 3D en Safari | Validada | 60 fps en iPhone 16; ver repositorio `prueba-jardin-3d` |
| Zoom con dos dedos y mover el mapa | Probada | Pendiente de confirmar en el iPhone |

## Fase 2: estructura, persistencia y copias de seguridad

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Estructura modular (core, data, platform, ui) | Probada | Test de arquitectura |
| Cuatro pestañas y navegación | Probada | Hábitos, Mi mundo y Evolución son marcadores hasta su fase |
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

## Fases 3 a 6

| Funcionalidad | Estado |
| --- | --- |
| Hábitos: crear, editar, archivar, categorías | Pendiente |
| Frecuencias flexibles y cálculo de progreso | Pendiente |
| Registro, historial y corrección de registros | Pendiente |
| Estadísticas y calendario | Pendiente |
| Jardín 3D, cámara, personaje, tap-to-move | Pendiente (base probada en la prueba técnica) |
| Cultivos de zanahoria y fresa, inventario | Pendiente |
