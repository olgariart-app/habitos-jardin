# Decisiones técnicas

## 1. PWA en lugar de app nativa (18 dic 2026)

App web instalable desde Safari en la pantalla de inicio. Motivo: funciona en el
iPhone 16 sin Mac ni cuenta de desarrollador de Apple, y se desarrolla entero desde
Windows. La prueba técnica dio 60 fps estables en el jardín 3D.
Alternativa descartada por ahora: Expo + React Native (necesita la cuenta de Apple
para instalarse de forma estable). La separación de capas permite migrar más adelante.

## 2. React + TypeScript + Vite

Ecosistema maduro para interfaces y el mismo que usa react-three-fiber para el 3D.

## 3. IndexedDB con Dexie para los datos

Base de datos del navegador, disponible sin conexión, con transacciones (o se guarda
todo o nada). Dexie simplifica las versiones de la estructura.

## 4. Copias de seguridad por archivo, sin servicios externos

iOS puede negar el almacenamiento persistente a las PWA (en el iPhone de Olga lo
niega) y borrar datos si falta espacio. La protección es un archivo JSON que se
exporta con el menú de compartir de iOS y se guarda donde se quiera (Google Drive).
Se importa con el selector de archivos de iOS. No se integra la API de Google Drive:
no hace falta y evitaría cuentas, permisos y claves.

El archivo lleva versión del formato, versión de la estructura de datos y una suma
de control SHA-256. Al importar se valida todo antes de tocar nada y se guarda un
punto de restauración para poder deshacer.

## 5. Eliminar = archivar

Los hábitos eliminados se archivan para no perder su historial y poder recuperarlos.

## 6. Un registro por hábito y día

El identificador del registro es `hábito:fecha`, así es imposible duplicar registros.

## 7. Crecimiento de cultivos por hora de plantación

Sin temporizadores activos: se guarda la hora de plantación y el estado se calcula
al abrir. Funciona con la app cerrada y no gasta batería.
