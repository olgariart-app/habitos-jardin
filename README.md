# Hábitos y jardín

App personal de seguimiento de hábitos con un pequeño jardín 3D, hecha como
aplicación web instalable (PWA) para iPhone.

- Estado de cada funcionalidad: [docs/ESTADO.md](docs/ESTADO.md)
- Decisiones técnicas: [docs/DECISIONES.md](docs/DECISIONES.md)

## Estructura

```
src/
  core/       Lógica de negocio pura (TypeScript). Sin React, sin base de datos, sin navegador.
    types.ts        Modelo de datos del MVP
    backup/         Formato de la copia de seguridad y aviso periódico
  data/       Base de datos local (IndexedDB con Dexie) y servicios de datos
  platform/   Funciones del dispositivo: compartir y abrir archivos, almacenamiento
  ui/         Pantallas y componentes (React)
tests/        Tests automáticos (Vitest)
```

Un test automático impide que `src/core` dependa de las demás carpetas y que algo
fuera de `src/data` use la base de datos directamente.

## Comandos

```bash
npm install
npm test          # tests automáticos
npm run dev       # servidor de desarrollo
npm run build     # versión publicable en dist/
```

Cada cambio en `main` pasa los tests y se publica en GitHub Pages.

## Privacidad

El repositorio y la web son públicos, pero solo contienen el programa. Los datos de
hábitos y del jardín se guardan únicamente en el iPhone y en las copias de seguridad
que exportes tú.
