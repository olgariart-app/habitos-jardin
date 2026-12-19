// Comprime un GLB para la app: sin repetidos, posiciones y normales en enteros cortos y
// mallas comprimidas con meshopt (la app lo descomprime con el decodificador de three).
// Uso: node tools/compress-glb.mjs <entrada.glb> <salida.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [input, output] = process.argv.slice(2);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);
await doc.transform(dedup(), weld(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(output, doc);
const root = doc.getRoot();
let tris = 0;
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
const tex = root.listTextures().reduce((a, t) => a + (t.getImage()?.byteLength ?? 0), 0);
const { statSync } = await import('node:fs');
console.log(`${output}: ${(statSync(output).size / 1024).toFixed(0)} KB (texturas ${(tex / 1024).toFixed(0)} KB), ${tris} triángulos, nodos: ${root.listScenes()[0].listChildren().map((n) => n.getName()).join(', ')}`);
