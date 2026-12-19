# Recursos 3D del jardín

| Archivo | Contenido | Origen | Licencia |
| --- | --- | --- | --- |
| `public/models/naturaleza.glb` | Árboles (redondo, otro redondo, pino), arbustos, flores, helecho, planta, trébol, hierba, rocas y guijarros | [Stylized Nature MegaKit](https://quaternius.com/packs/stylizednaturemegakit.html) de Quaternius, versión gratuita, preparado con `tools/build-nature-glb.mjs` | CC0 1.0 (dominio público) |
| `public/models/casa.glb` | Casa, borde de bancal, farola, maceta y materiales de césped y camino | Modelado en Blender con `tools/blender/make_house.py` (original del proyecto) | Propio |
| `public/models/personaje.glb` | Personaje provisional | `prueba-jardin-3d/tools/make-character-glb.mjs` (original del proyecto) | Propio |

## Regenerar

1. Vegetación: descargar la versión gratuita del paquete de Quaternius, descomprimir y ejecutar
   `node tools/build-nature-glb.mjs "<carpeta>/glTF"`.
2. Casa y objetos: con Blender 4.2+ o el módulo `bpy` de Python (más numpy y pillow),
   `python tools/blender/make_house.py /tmp/casa.glb` y después
   `node tools/compress-glb.mjs /tmp/casa.glb public/models/casa.glb`.

## Dirección artística

Estilo cozy: formas suaves y redondeadas, texturas sutiles, colores naturales y cálidos,
iluminación ambiental suave. Las hojas se colorean con un degradado y normales «redondeadas»
para que las copas se lean como volúmenes blandos. Cada elemento es una pieza con nombre que
se coloca desde los datos de `core/game/catalog/garden.ts`, para poder añadir plantas, objetos
o parcelas más adelante sin rehacer el jardín.
