// Prepara public/models/naturaleza.glb: la vegetación y las piedras del jardín a partir del
// Stylized Nature MegaKit de Quaternius (versión gratuita, licencia CC0).
//
// Qué hace con cada modelo:
// - Lo escala a medidas del jardín (metros) y pone su origen en la base.
// - Hojas: usa la silueta de la textura como recorte y les da color con un degradado suave
//   (más oscuro abajo, más claro arriba) y normales «redondeadas», para que las copas se
//   iluminen como volúmenes blandos (el paquete original lo hace con un shader propio).
// - Corteza, flores, hierba y piedras: texturas reducidas (256–512 px), sin mapas de normales.
// - Todo junto en un archivo, con texturas WebP y mallas comprimidas (meshopt).
//
// Uso: node tools/build-nature-glb.mjs <carpeta glTF del paquete>
//   (la carpeta «glTF» que trae el zip «Stylized Nature MegaKit[Standard]»)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, getBounds, meshopt, mergeDocuments, prune, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { join } from 'node:path';

const SRC = process.argv[2];
if (!SRC) throw new Error('Falta la carpeta glTF del paquete de Quaternius');

// Piezas: nombre en el juego, modelo original, medida y color de hojas (sRGB).
const PIECES = [
  { name: 'arbol', src: 'CommonTree_1', fit: 'h', size: 3.0, leaf: ['#5f9a3c', '#a9d16a'] },
  { name: 'arbol-b', src: 'CommonTree_2', fit: 'h', size: 2.7, leaf: ['#5d8f35', '#b4d36c'] },
  { name: 'pino', src: 'Pine_2', fit: 'h', size: 3.3, leaf: ['#2f6e43', '#6fae62'] },
  // Versiones más ligeras para el bosque de alrededor (muchas copias, sin sombra).
  { name: 'arbol-c', src: 'CommonTree_5', fit: 'h', size: 3.2, leaf: ['#567f33', '#9cc25e'] },
  { name: 'pino-b', src: 'Pine_5', fit: 'h', size: 3.6, leaf: ['#2c6340', '#5f9e5a'] },
  { name: 'seta', src: 'Mushroom_Common', fit: 'h', size: 0.22 },
  { name: 'arbusto', src: 'Bush_Common', fit: 'h', size: 0.75, leaf: ['#4f8a38', '#93c25c'] },
  { name: 'arbusto-flor', src: 'Bush_Common_Flowers', fit: 'h', size: 0.7, leaf: ['#5a933d', '#a2cb66'] },
  { name: 'flores-a', src: 'Flower_3_Group', fit: 'h', size: 0.45 },
  { name: 'flores-b', src: 'Flower_4_Group', fit: 'h', size: 0.42 },
  { name: 'planta', src: 'Plant_1_Big', fit: 'h', size: 0.32 },
  { name: 'helecho', src: 'Fern_1', fit: 'h', size: 0.42 },
  { name: 'trebol', src: 'Clover_2', fit: 'max', size: 0.35 },
  { name: 'hierba', src: 'Grass_Common_Short', fit: 'h', size: 0.2 },
  { name: 'hierba-alta', src: 'Grass_Wispy_Short', fit: 'h', size: 0.28 },
  { name: 'roca', src: 'Rock_Medium_1', fit: 'max', size: 0.75 },
  { name: 'roca-b', src: 'Rock_Medium_2', fit: 'max', size: 0.5 },
  { name: 'guijarro-1', src: 'Pebble_Round_1', fit: 'max', size: 0.2 },
  { name: 'guijarro-2', src: 'Pebble_Round_2', fit: 'max', size: 0.16 },
  { name: 'guijarro-3', src: 'Pebble_Round_3', fit: 'max', size: 0.13 },
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// Caché de imágenes procesadas (para que piezas que comparten textura la compartan).
const imageCache = new Map();
async function processImage(key, bytes, fn) {
  if (!imageCache.has(key)) imageCache.set(key, await fn(sharp(Buffer.from(bytes))));
  return imageCache.get(key);
}
const toWebp = (img, size, quality = 82, bright = 1) => img.resize(size, size, { fit: 'fill' }).modulate({ brightness: bright }).webp({ quality, alphaQuality: 90 }).toBuffer();
/** Silueta blanca con su transparencia: el color lo ponen el material y el degradado. */
async function maskWebp(img, size) {
  const { data, info } = await img.resize(size, size, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 255;
  return sharp(data, { raw: info }).webp({ quality: 90, alphaQuality: 90 }).toBuffer();
}

async function prepare(piece) {
  const doc = await io.read(join(SRC, `${piece.src}.gltf`));
  const root = doc.getRoot();
  const scene = root.listScenes()[0];

  // Medidas: escala y origen en la base, centrado en x/z.
  const b = getBounds(scene);
  const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
  const k = piece.size / (piece.fit === 'h' ? size[1] : Math.max(...size));
  const wrap = doc.createNode(piece.name).setScale([k, k, k]).setTranslation([-((b.min[0] + b.max[0]) / 2) * k, -b.min[1] * k, -((b.min[2] + b.max[2]) / 2) * k]);
  for (const n of scene.listChildren()) {
    scene.removeChild(n);
    wrap.addChild(n);
  }
  scene.addChild(wrap);

  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      const mname = mat?.getName() ?? '';
      const isLeaf = /^Leaves_(NormalTree|TwistedTree|Pine)/.test(mname);
      if (isLeaf && piece.leaf) {
        // Degradado por altura y normales hacia fuera desde el centro de la copa.
        const pos = prim.getAttribute('POSITION');
        const nor = prim.getAttribute('NORMAL');
        let min = [Infinity, Infinity, Infinity];
        let max = [-Infinity, -Infinity, -Infinity];
        const v = [0, 0, 0];
        for (let i = 0; i < pos.getCount(); i++) {
          pos.getElement(i, v);
          min = min.map((m, j) => Math.min(m, v[j]));
          max = max.map((m, j) => Math.max(m, v[j]));
        }
        const c = min.map((m, j) => (m + max[j]) / 2);
        const [lo, hi] = piece.leaf.map((h) => hex(h).map(srgbToLinear));
        const colors = new Float32Array(pos.getCount() * 4);
        const n = [0, 0, 0];
        for (let i = 0; i < pos.getCount(); i++) {
          pos.getElement(i, v);
          const t = Math.min(1, Math.max(0, (v[1] - min[1]) / (max[1] - min[1] || 1)));
          const tt = t * t * (3 - 2 * t);
          for (let j = 0; j < 3; j++) colors[i * 4 + j] = lo[j] + (hi[j] - lo[j]) * tt;
          colors[i * 4 + 3] = 1;
          if (nor) {
            nor.getElement(i, n);
            const d = [v[0] - c[0], (v[1] - c[1]) * 0.8 + (max[1] - min[1]) * 0.15, v[2] - c[2]];
            const len = Math.hypot(...d) || 1;
            const m = d.map((x, j) => (x / len) * 0.85 + n[j] * 0.15);
            const ml = Math.hypot(...m) || 1;
            nor.setElement(i, m.map((x) => x / ml));
          }
        }
        const colorAcc = doc.createAccessor().setType('VEC4').setArray(colors).setBuffer(root.listBuffers()[0]);
        prim.setAttribute('COLOR_0', colorAcc);
        const leafMat = mat.clone().setName(`hojas-${piece.name}`).setBaseColorFactor([1, 1, 1, 1]).setAlphaCutoff(0.4).setRoughnessFactor(1);
        const tex = mat.getBaseColorTexture();
        const masked = await processImage(`mask:${tex.getURI()}`, tex.getImage(), (img) => maskWebp(img, 256));
        const t2 = doc.createTexture(`mascara-${tex.getURI()}`).setImage(masked).setMimeType('image/webp');
        leafMat.setBaseColorTexture(t2);
        prim.setMaterial(leafMat);
      } else {
        prim.setAttribute('COLOR_0', null); // en el original son todo unos
      }
    }
  }
  // Texturas: sin mapas de normales y más pequeñas.
  for (const mat of root.listMaterials()) {
    mat.setNormalTexture(null).setRoughnessFactor(1).setMetallicFactor(0);
    if (mat.getName().startsWith('hojas-')) continue;
    const tex = mat.getBaseColorTexture();
    if (!tex || tex.getMimeType() === 'image/webp') continue;
    const uri = tex.getURI();
    const size = /Bark/.test(uri) ? 256 : 512;
    const bright = /Rocks/.test(uri) ? 1.35 : 1; // piedras algo más claras y cálidas
    tex.setImage(await processImage(`tex:${uri}`, tex.getImage(), (img) => toWebp(img, size, 82, bright))).setMimeType('image/webp');
  }
  await doc.transform(prune());
  return doc;
}

const out = await io.read(join(SRC, `${PIECES[0].src}.gltf`)); // se vacía abajo
for (const s of out.getRoot().listScenes()) s.dispose();
for (const n of out.getRoot().listNodes()) n.dispose();
await out.transform(prune());
const mainScene = out.createScene('Naturaleza');
out.getRoot().setDefaultScene(mainScene);

for (const piece of PIECES) {
  const doc = await prepare(piece);
  const map = mergeDocuments(out, doc);
  for (const s of doc.getRoot().listScenes()) {
    const merged = map.get(s);
    for (const n of merged.listChildren()) {
      merged.removeChild(n);
      mainScene.addChild(n);
    }
    merged.dispose();
  }
}
// Un solo búfer, sin repetidos, comprimido.
const buffer = out.getRoot().listBuffers()[0];
for (const acc of out.getRoot().listAccessors()) acc.setBuffer(buffer);
for (const b of out.getRoot().listBuffers()) if (b !== buffer) b.dispose();
for (const t of out.getRoot().listTextures()) t.setURI('');
await MeshoptEncoder.ready;
await out.transform(dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
const glb = await io.writeBinary(out);
const target = new URL('../public/models/naturaleza.glb', import.meta.url);
await import('node:fs').then((fs) => fs.writeFileSync(target, glb));

let tris = 0;
for (const m of out.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
const texBytes = out.getRoot().listTextures().reduce((a, t) => a + (t.getImage()?.byteLength ?? 0), 0);
console.log(`naturaleza.glb: ${(glb.byteLength / 1024).toFixed(0)} KB (texturas ${(texBytes / 1024).toFixed(0)} KB), ${PIECES.length} piezas, ${tris} triángulos, ${out.getRoot().listTextures().length} texturas`);
