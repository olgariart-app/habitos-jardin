// Genera public/models/jardin.glb: la biblioteca de piezas 3D del jardín (casa, árboles,
// pinos, arbustos, flores, rocas, valla, portillo, farola, banco, barril, maceta, caseta de
// pájaros, losa del camino y borde de los bancales). Todo es original y hecho con formas
// redondeadas; los colores van en materiales sencillos, sin texturas.
//
// Cada pieza es un nodo con nombre en la raíz del archivo. Dentro de cada pieza las formas
// se funden en una sola malla por material, para que el jardín se dibuje con pocas
// llamadas a la tarjeta gráfica y las piezas repetidas puedan dibujarse de una vez.
//
// Uso: node tools/make-garden-glb.mjs
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { writeFileSync } from 'node:fs';
import { WebIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

// GLTFExporter usa FileReader para el formato binario; Node no lo trae.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onloadend?.();
    });
  }
};

// ---------- Paleta (materiales compartidos por todas las piezas) ----------
const mat = (name, color, { roughness = 0.9, emissive, emissiveIntensity = 1 } = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  m.name = name;
  if (emissive) {
    m.emissive = new THREE.Color(emissive);
    m.emissiveIntensity = emissiveIntensity;
  }
  return m;
};
const M = {
  crema: mat('crema', '#f4e7cf'),
  vigas: mat('vigas', '#7a4e33'),
  madera: mat('madera', '#b47d4f'),
  maderaClara: mat('maderaClara', '#cf9a63'),
  teja: mat('teja', '#c8643f', { roughness: 0.8 }),
  tejaOscura: mat('tejaOscura', '#a9502f', { roughness: 0.8 }),
  piedra: mat('piedra', '#c4bba9'),
  piedraOscura: mat('piedraOscura', '#9d9484'),
  losa: mat('losa', '#d8cfbd'),
  cristal: mat('cristal', '#a9d4dd', { roughness: 0.3, emissive: '#ffe1a0', emissiveIntensity: 0.25 }),
  luz: mat('luz', '#fff0c4', { roughness: 0.5, emissive: '#ffd27a', emissiveIntensity: 0.8 }),
  metal: mat('metal', '#4a4f4c', { roughness: 0.6 }),
  dorado: mat('dorado', '#e0b766', { roughness: 0.5 }),
  oscuro: mat('oscuro', '#3a2a22'),
  tronco: mat('tronco', '#8d5f3d'),
  hoja: mat('hoja', '#6fa553'),
  hojaClara: mat('hojaClara', '#8dbf5e'),
  hojaAmarilla: mat('hojaAmarilla', '#a8c95f'),
  pino: mat('pino', '#3f8556'),
  pinoClaro: mat('pinoClaro', '#55a066'),
  tallo: mat('tallo', '#5b8f45'),
  rosa: mat('rosa', '#f49ab4', { roughness: 0.7 }),
  blanco: mat('blanco', '#fff8ea', { roughness: 0.7 }),
  amarillo: mat('amarillo', '#f7d354', { roughness: 0.7 }),
  naranja: mat('naranja', '#f4a259', { roughness: 0.7 }),
  lila: mat('lila', '#b99ae6', { roughness: 0.7 }),
  coral: mat('coral', '#ee6f63', { roughness: 0.7 }),
  terracota: mat('terracota', '#c9744c'),
  tierra: mat('tierra', '#6f4a33'),
};

// ---------- Ayudantes ----------
const D = Math.PI / 180;
/** Una forma ya colocada: geometría transformada + material. */
function part(geo, material, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(...s),
  );
  const g = geo.clone().applyMatrix4(m);
  return { geo: g, mat: material };
}
/** Mueve un grupo de formas ya colocadas. */
function xf(parts, opts) {
  return parts.map((pt) => part(pt.geo, pt.mat, opts));
}
const box = (w, h, d, radius = 0) =>
  radius > 0 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, Math.min(w, h, d) / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d);
const sphere = (r, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs);
const cyl = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg);
const torus = (r, t, seg = 16) => new THREE.TorusGeometry(r, t, 6, seg);

/** Pseudoazar fijo (las piezas salen siempre iguales). */
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

/** Abolla una esfera de forma estable (los vértices repetidos se mueven igual). */
function lumpy(geo, amount) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = Math.sin(v.x * 9.1 + v.y * 4.3) * Math.cos(v.z * 7.7 - v.y * 3.1) + Math.sin(v.x * 3.3 + v.z * 5.9) * 0.5;
    v.multiplyScalar(1 + k * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Junta las formas de una pieza en una malla por material. */
function piece(name, parts) {
  const byMat = new Map();
  for (let { geo, mat } of parts) {
    for (const key of Object.keys(geo.attributes)) if (key !== 'position' && key !== 'normal') geo.deleteAttribute(key);
    if (!geo.index) {
      const idx = new Array(geo.attributes.position.count).fill(0).map((_, i) => i);
      geo.setIndex(idx);
    }
    geo = mergeVertices(geo, 1e-4);
    if (!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat).push(geo);
  }
  const g = new THREE.Group();
  g.name = name;
  let i = 0;
  for (const [material, geos] of byMat) {
    const merged = mergeGeometries(geos, false);
    if (!merged) throw new Error(`No se pudo unir ${name}`);
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = `${name}-${i++}`;
    g.add(mesh);
  }
  return g;
}

// ---------- Casa ----------
// Medidas iguales a HOUSE en core/game/catalog/garden.ts: 3,2 × 3 m, paredes de 1,9 m.
// La puerta mira a +z (hacia el jardín). Sin interior.
function window_(parts, { flowers = true } = {}) {
  // Ventana en el plano z = 0 mirando a +z, centrada en (0, 0).
  const w = [];
  w.push(part(box(0.66, 0.6, 0.06, 0.02), M.maderaClara, { p: [0, 0, 0.02] }));
  w.push(part(box(0.5, 0.44, 0.04), M.cristal, { p: [0, 0, 0.04] }));
  w.push(part(box(0.04, 0.44, 0.03), M.maderaClara, { p: [0, 0, 0.065] }));
  w.push(part(box(0.5, 0.04, 0.03), M.maderaClara, { p: [0, 0, 0.065] }));
  for (const sx of [-1, 1]) {
    w.push(part(box(0.24, 0.58, 0.04, 0.015), M.madera, { p: [sx * 0.47, 0, 0.03] }));
    w.push(part(box(0.2, 0.03, 0.02), M.vigas, { p: [sx * 0.47, 0.12, 0.055] }));
    w.push(part(box(0.2, 0.03, 0.02), M.vigas, { p: [sx * 0.47, -0.12, 0.055] }));
  }
  if (flowers) {
    w.push(part(box(0.74, 0.16, 0.2, 0.03), M.madera, { p: [0, -0.38, 0.1] }));
    const cols = [M.rosa, M.coral, M.amarillo, M.blanco, M.rosa, M.lila];
    for (let i = 0; i < 6; i++) {
      const x = -0.28 + i * 0.112;
      w.push(part(sphere(0.07, 8, 6), M.hojaClara, { p: [x, -0.28, 0.12 + (i % 2) * 0.03] }));
      w.push(part(sphere(0.045, 8, 6), cols[i], { p: [x + 0.02, -0.22, 0.15 + (i % 2) * 0.02] }));
    }
  }
  parts.push(...w);
  return w;
}

function house() {
  const W = 3.2;
  const Dd = 3;
  const H = 1.9;
  const p = [];
  // Zócalo de piedra y paredes crema algo redondeadas.
  p.push(part(box(W + 0.12, 0.3, Dd + 0.12, 0.06), M.piedra, { p: [0, 0.15, 0] }));
  p.push(part(box(W, H - 0.25, Dd, 0.08), M.crema, { p: [0, 0.25 + (H - 0.25) / 2, 0] }));
  // Entramado de madera: esquinas, solera, carrera y travesaño.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.16, H - 0.25, 0.16, 0.03), M.vigas, { p: [sx * (W / 2 - 0.02), 0.25 + (H - 0.25) / 2, sz * (Dd / 2 - 0.02)] }));
  p.push(part(box(W + 0.06, 0.12, 0.06, 0.02), M.vigas, { p: [0, 0.34, Dd / 2 + 0.02] }));
  p.push(part(box(W + 0.06, 0.14, 0.06, 0.02), M.vigas, { p: [0, H - 0.07, Dd / 2 + 0.02] }));
  p.push(part(box(0.06, 0.12, Dd + 0.06, 0.02), M.vigas, { p: [W / 2 + 0.02, 0.34, 0] }));
  p.push(part(box(0.06, 0.14, Dd + 0.06, 0.02), M.vigas, { p: [W / 2 + 0.02, H - 0.07, 0] }));
  for (const sx of [-1, 1]) {
    // Postes junto a la puerta, travesaño bajo las ventanas y tornapuntas.
    p.push(part(box(0.1, H - 0.4, 0.06, 0.02), M.vigas, { p: [sx * 0.52, 0.34 + (H - 0.4) / 2, Dd / 2 + 0.02] }));
    p.push(part(box(0.95, 0.09, 0.06, 0.02), M.vigas, { p: [sx * 1.05, 0.82, Dd / 2 + 0.02] }));
    p.push(part(box(0.07, 0.62, 0.05, 0.02), M.vigas, { p: [sx * 1.05, 0.58, Dd / 2 + 0.02], r: [0, 0, sx * 52 * D] }));
  }
  p.push(part(box(0.06, 0.09, 1.0, 0.02), M.vigas, { p: [W / 2 + 0.02, 0.82, -1.0] }));
  p.push(part(box(0.06, 0.09, 1.0, 0.02), M.vigas, { p: [W / 2 + 0.02, 0.82, 1.0] }));
  p.push(part(box(0.06, H - 0.4, 0.1, 0.02), M.vigas, { p: [W / 2 + 0.02, 0.34 + (H - 0.4) / 2, -0.5] }));
  p.push(part(box(0.06, H - 0.4, 0.1, 0.02), M.vigas, { p: [W / 2 + 0.02, 0.34 + (H - 0.4) / 2, 0.5] }));

  // Hastiales (triángulos de los lados) en crema con vigas.
  const rise = 1.15;
  const gable = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
  // Prisma triangular: un vértice arriba, base de ancho Dd y alto rise, a lo largo de x.
  gable.rotateZ(Math.PI / 2); // eje a lo largo de x
  gable.rotateX(-Math.PI / 2);
  gable.computeBoundingBox();
  const bb = gable.boundingBox;
  gable.translate(0, -bb.min.y, 0);
  gable.scale(W - 0.04, rise / (bb.max.y - bb.min.y), Dd / (bb.max.z - bb.min.z));
  gable.computeVertexNormals();
  p.push(part(gable, M.crema, { p: [0, H - 0.02, 0] }));
  p.push(part(box(0.06, rise * 0.85, 0.1, 0.02), M.vigas, { p: [W / 2, H + rise * 0.42, 0] }));
  p.push(part(box(0.06, 0.08, Dd * 0.55, 0.02), M.vigas, { p: [W / 2, H + 0.45, 0] }));

  // Tejado a dos aguas con hileras de tejas, alero y cumbrera.
  const over = 0.3;
  const hd = Dd / 2 + over;
  const a = Math.atan(rise / (Dd / 2));
  const L = hd / Math.cos(a);
  const ridgeY = H + rise + 0.06;
  for (const sz of [1, -1]) {
    const slab = [];
    slab.push(part(box(W + 0.5, 0.08, L, 0.03), M.tejaOscura));
    const rows = 11;
    for (let i = 0; i < rows; i++) {
      const t = L / 2 - (i + 0.5) * (L / rows);
      slab.push(part(cyl(0.1, 0.1, W + 0.5, 10), i % 2 ? M.teja : M.tejaOscura, { p: [0, 0.07, t], r: [0, 0, Math.PI / 2], s: [1, 0.75, 1] }));
    }
    // Tablas del borde (los lados del tejado).
    for (const sx of [-1, 1]) slab.push(part(box(0.07, 0.16, L + 0.04, 0.02), M.vigas, { p: [sx * ((W + 0.5) / 2 + 0.02), 0.02, 0] }));
    const cy = ridgeY - (hd / 2) * Math.tan(a);
    p.push(...xf(slab, { p: [0, cy, sz * (hd / 2)], r: [sz * a, 0, 0] }));
  }
  p.push(part(cyl(0.12, 0.12, W + 0.6, 12), M.tejaOscura, { p: [0, ridgeY + 0.1, 0], r: [0, 0, Math.PI / 2] }));

  // Chimenea de piedra.
  p.push(part(box(0.5, 1.3, 0.5, 0.05), M.piedra, { p: [-0.95, H + rise - 0.1, -0.45] }));
  p.push(part(box(0.62, 0.12, 0.62, 0.04), M.piedraOscura, { p: [-0.95, H + rise + 0.6, -0.45] }));
  for (const [dx, dy] of [[-0.12, -0.2], [0.1, 0.1], [-0.08, 0.35]]) p.push(part(box(0.2, 0.1, 0.04, 0.02), M.piedraOscura, { p: [-0.95 + dx, H + rise + dy, -0.45 + 0.26] }));

  // Puerta de madera con marco, tablas, pomo y escalón.
  p.push(part(box(0.86, 1.38, 0.08, 0.04), M.vigas, { p: [0, 0.3 + 0.69, Dd / 2 + 0.02] }));
  p.push(part(box(0.7, 1.24, 0.06, 0.03), M.maderaClara, { p: [0, 0.3 + 0.62, Dd / 2 + 0.06] }));
  for (const x of [-0.18, 0, 0.18]) p.push(part(box(0.02, 1.16, 0.02), M.madera, { p: [x, 0.3 + 0.62, Dd / 2 + 0.095] }));
  p.push(part(box(0.62, 0.06, 0.02), M.madera, { p: [0, 0.6, Dd / 2 + 0.1] }));
  p.push(part(box(0.62, 0.06, 0.02), M.madera, { p: [0, 1.25, Dd / 2 + 0.1] }));
  p.push(part(sphere(0.04, 8, 6), M.dorado, { p: [0.24, 0.92, Dd / 2 + 0.12] }));
  p.push(part(box(1.0, 0.14, 0.5, 0.04), M.piedra, { p: [0, 0.07, Dd / 2 + 0.28] }));
  // Farolillo junto a la puerta.
  p.push(part(box(0.04, 0.04, 0.16), M.metal, { p: [0.6, 1.5, Dd / 2 + 0.1] }));
  p.push(part(box(0.14, 0.2, 0.14, 0.02), M.luz, { p: [0.6, 1.36, Dd / 2 + 0.2] }));
  p.push(part(cone(0.13, 0.1, 4), M.metal, { p: [0.6, 1.51, Dd / 2 + 0.2], r: [0, Math.PI / 4, 0] }));
  p.push(part(box(0.16, 0.03, 0.16), M.metal, { p: [0.6, 1.25, Dd / 2 + 0.2] }));

  // Ventanas: dos al frente y una en el lado que mira a la cámara (+x), más una en el hastial.
  const front = [];
  for (const x of [-1.1, 1.1]) front.push(...xf(window_([]), { p: [x, 1.2, Dd / 2] }));
  p.push(...front);
  p.push(...xf(window_([]), { p: [W / 2, 1.2, 0], r: [0, Math.PI / 2, 0] }));
  p.push(...xf(window_([], { flowers: false }), { p: [W / 2, H + 0.42, 0], r: [0, Math.PI / 2, 0], s: [0.6, 0.6, 0.6] }));

  // Arbustos pegados a la fachada.
  for (const [x, s] of [[-1.55, 0.9], [1.6, 0.8]]) {
    p.push(part(lumpy(sphere(0.32, 12, 9), 0.04), M.hoja, { p: [x, 0.3 * s, Dd / 2 + 0.25], s: [s, s * 0.85, s] }));
    p.push(part(lumpy(sphere(0.22, 12, 9), 0.04), M.hojaClara, { p: [x + 0.18 * s, 0.24 * s, Dd / 2 + 0.38], s: [s, s * 0.85, s] }));
  }
  return piece('casa', p);
}

// ---------- Vegetación ----------
function tree() {
  const p = [];
  p.push(part(cyl(0.11, 0.18, 1.1, 10), M.tronco, { p: [0, 0.55, 0] }));
  p.push(part(cyl(0.06, 0.08, 0.5, 8), M.tronco, { p: [0.18, 0.95, 0.05], r: [0, 0, -40 * D] }));
  for (const r of [0, 2.1, 4.2]) p.push(part(cone(0.1, 0.25, 6), M.tronco, { p: [Math.cos(r) * 0.15, 0.08, Math.sin(r) * 0.15], r: [Math.sin(r) * 0.6, 0, -Math.cos(r) * 0.6] }));
  const blobs = [
    [0, 1.5, 0, 0.72, M.hoja],
    [0.48, 1.3, 0.22, 0.5, M.hoja],
    [-0.45, 1.35, -0.15, 0.55, M.hoja],
    [-0.15, 1.25, 0.45, 0.45, M.hoja],
    [0.25, 1.35, -0.42, 0.45, M.hoja],
    [0.12, 2.0, 0.05, 0.52, M.hojaClara],
    [-0.3, 1.82, 0.2, 0.4, M.hojaClara],
    [0.42, 1.75, -0.1, 0.38, M.hojaClara],
  ];
  for (const [x, y, z, r, m] of blobs) p.push(part(lumpy(sphere(r, 12, 9), 0.035), m, { p: [x, y, z] }));
  return piece('arbol', p);
}

function smallTree() {
  const p = [];
  p.push(part(cyl(0.07, 0.12, 1.0, 10), M.tronco, { p: [0, 0.5, 0] }));
  p.push(part(lumpy(sphere(0.5, 12, 9), 0.04), M.hojaAmarilla, { p: [0, 1.45, 0], s: [1, 1.25, 1] }));
  p.push(part(lumpy(sphere(0.32, 12, 8), 0.04), M.hojaClara, { p: [0.28, 1.2, 0.18] }));
  p.push(part(lumpy(sphere(0.3, 12, 8), 0.04), M.hojaClara, { p: [-0.25, 1.25, -0.15] }));
  p.push(part(lumpy(sphere(0.26, 12, 8), 0.04), M.hojaAmarilla, { p: [0.05, 1.95, 0.05] }));
  return piece('arbolito', p);
}

function pine() {
  const p = [];
  p.push(part(cyl(0.09, 0.14, 0.5, 10), M.tronco, { p: [0, 0.25, 0] }));
  const tiers = [
    [0.85, 1.05, 0.85, M.pino],
    [0.68, 0.95, 1.4, M.pinoClaro],
    [0.5, 0.85, 1.92, M.pino],
    [0.3, 0.6, 2.38, M.pinoClaro],
  ];
  for (const [r, h, y, m] of tiers) {
    const g = cone(r, h, 14);
    p.push(part(g, m, { p: [0, y, 0] }));
    // Borde redondeado de cada piso.
    p.push(part(torus(r * 0.93, 0.07, 18), m, { p: [0, y - h / 2 + 0.03, 0], r: [Math.PI / 2, 0, 0] }));
  }
  return piece('pino', p);
}

function bush(name, withFlowers) {
  const p = [];
  const blobs = [
    [0, 0.33, 0, 0.42, M.hoja],
    [0.32, 0.26, 0.14, 0.32, M.hojaClara],
    [-0.3, 0.26, -0.06, 0.33, M.hoja],
    [0.05, 0.27, 0.32, 0.28, M.hojaClara],
    [0.06, 0.55, -0.04, 0.28, M.hojaClara],
  ];
  for (const [x, y, z, r, m] of blobs) p.push(part(lumpy(sphere(r, 12, 8), 0.04), m, { p: [x, y, z] }));
  if (withFlowers) {
    seed = 99;
    for (let i = 0; i < 14; i++) {
      const [bx, by, bz, br] = blobs[i % blobs.length];
      const th = rand() * Math.PI * 2;
      const ph = rand() * 1.1;
      const x = bx + Math.sin(ph) * Math.cos(th) * br;
      const y = by + Math.cos(ph) * br;
      const z = bz + Math.sin(ph) * Math.sin(th) * br;
      p.push(part(sphere(0.055, 8, 6), i % 3 === 0 ? M.blanco : M.rosa, { p: [x, y, z] }));
    }
  }
  return piece(name, p);
}

function flowers(name, colA, colB, s) {
  seed = s;
  const p = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + rand();
    p.push(part(lumpy(sphere(0.12, 10, 8), 0.05), M.tallo, { p: [Math.cos(a) * 0.15, 0.04, Math.sin(a) * 0.15], s: [1, 0.55, 1] }));
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + rand() * 0.6;
    const r = 0.06 + rand() * 0.3;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.18 + rand() * 0.16;
    p.push(part(cyl(0.012, 0.016, h, 5), M.tallo, { p: [x, h / 2, z] }));
    p.push(part(sphere(0.075, 10, 7), i % 3 === 2 ? colB : colA, { p: [x, h + 0.01, z], s: [1, 0.55, 1] }));
    p.push(part(sphere(0.03, 6, 5), i % 3 === 2 ? M.blanco : M.amarillo, { p: [x, h + 0.04, z] }));
  }
  return piece(name, p);
}

// ---------- Rocas y camino ----------
function rock(name, list) {
  const p = [];
  for (const [x, z, r, sy, m] of list) p.push(part(lumpy(sphere(r, 12, 9), 0.09), m, { p: [x, r * sy * 0.45, z], s: [1, sy, 0.9] }));
  return piece(name, p);
}

function stone() {
  return piece('losa', [part(lumpy(cyl(0.22, 0.24, 0.06, 12), 0.04), M.losa, { p: [0, 0.03, 0], s: [1, 1, 0.8] })]);
}

// ---------- Valla, portillo y bancal ----------
function fencePost(name = 'poste') {
  const p = [];
  p.push(part(box(0.1, 0.6, 0.1, 0.02), M.madera, { p: [0, 0.3, 0] }));
  p.push(part(cone(0.085, 0.1, 4), M.madera, { p: [0, 0.65, 0], r: [0, Math.PI / 4, 0] }));
  return p;
}
function fence() {
  // Tramo de 1 m a lo largo de x: poste en x = 0 y dos travesaños hasta x = 1.
  const p = [...fencePost()];
  p.push(part(box(1.0, 0.07, 0.05, 0.02), M.maderaClara, { p: [0.5, 0.22, 0] }));
  p.push(part(box(1.0, 0.07, 0.05, 0.02), M.maderaClara, { p: [0.5, 0.44, 0] }));
  return piece('valla', p);
}
function gate() {
  // Portillo de 1,5 m centrado en x = 0, a lo largo de x.
  const p = [];
  for (const sx of [-1, 1]) p.push(...xf(fencePost(), { p: [sx * 0.75, 0, 0], s: [1.25, 1.25, 1.25] }));
  for (let i = 0; i < 6; i++) {
    const x = -0.55 + i * 0.22;
    p.push(part(box(0.09, 0.5, 0.04, 0.02), M.maderaClara, { p: [x, 0.32, 0] }));
    p.push(part(sphere(0.045, 8, 6), M.maderaClara, { p: [x, 0.57, 0] }));
  }
  p.push(part(box(1.3, 0.06, 0.04), M.madera, { p: [0, 0.2, 0.03] }));
  p.push(part(box(1.3, 0.06, 0.04), M.madera, { p: [0, 0.46, 0.03] }));
  p.push(part(box(1.36, 0.06, 0.04), M.madera, { p: [0, 0.33, 0.04], r: [0, 0, 11 * D] }));
  return piece('portillo', p);
}
function bed() {
  // Borde de madera de un bancal de 1,4 × 2 m (la tierra la dibuja el juego).
  const p = [];
  for (const sx of [-1, 1]) p.push(part(box(0.1, 0.22, 2.0, 0.025), M.madera, { p: [sx * 0.65, 0.11, 0] }));
  for (const sz of [-1, 1]) p.push(part(box(1.2, 0.22, 0.1, 0.025), M.madera, { p: [0, 0.11, sz * 0.95] }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.15, 0.27, 0.15, 0.03), M.vigas, { p: [sx * 0.65, 0.135, sz * 0.95] }));
  return piece('bancal', p);
}

// ---------- Objetos ----------
function lamp() {
  const p = [];
  p.push(part(cyl(0.12, 0.15, 0.14, 12), M.metal, { p: [0, 0.07, 0] }));
  p.push(part(cyl(0.035, 0.045, 1.35, 8), M.metal, { p: [0, 0.8, 0] }));
  p.push(part(box(0.2, 0.26, 0.2, 0.03), M.luz, { p: [0, 1.6, 0] }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(part(box(0.03, 0.28, 0.03), M.metal, { p: [sx * 0.1, 1.6, sz * 0.1] }));
  p.push(part(box(0.24, 0.04, 0.24), M.metal, { p: [0, 1.46, 0] }));
  p.push(part(cone(0.2, 0.16, 4), M.metal, { p: [0, 1.81, 0], r: [0, Math.PI / 4, 0] }));
  p.push(part(sphere(0.03, 6, 5), M.metal, { p: [0, 1.91, 0] }));
  return piece('farola', p);
}
function bench() {
  // Mira hacia +z.
  const p = [];
  for (const z of [-0.12, 0, 0.12]) p.push(part(box(1.0, 0.05, 0.11, 0.02), M.maderaClara, { p: [0, 0.42, z] }));
  for (const y of [0.6, 0.74]) p.push(part(box(1.0, 0.09, 0.04, 0.02), M.maderaClara, { p: [0, y, -0.2], r: [-12 * D, 0, 0] }));
  for (const sx of [-1, 1]) {
    p.push(part(box(0.07, 0.42, 0.07, 0.02), M.vigas, { p: [sx * 0.42, 0.21, 0.12] }));
    p.push(part(box(0.07, 0.82, 0.07, 0.02), M.vigas, { p: [sx * 0.42, 0.41, -0.18], r: [-8 * D, 0, 0] }));
    p.push(part(box(0.07, 0.05, 0.4, 0.02), M.vigas, { p: [sx * 0.46, 0.6, -0.02] }));
  }
  return piece('banco', p);
}
function barrel() {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector2(0.23 + Math.sin(t * Math.PI) * 0.05, t * 0.62));
  }
  const p = [];
  p.push(part(new THREE.LatheGeometry(pts, 16), M.madera));
  p.push(part(cyl(0.22, 0.22, 0.02, 16), M.maderaClara, { p: [0, 0.615, 0] }));
  for (const y of [0.12, 0.5]) p.push(part(torus(0.255 + Math.sin((y / 0.62) * Math.PI) * 0.05 - 0.02, 0.018, 20), M.metal, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
  return piece('barril', p);
}
function pot() {
  const p = [];
  p.push(part(cyl(0.2, 0.14, 0.3, 14), M.terracota, { p: [0, 0.15, 0] }));
  p.push(part(torus(0.2, 0.035, 16), M.terracota, { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }));
  p.push(part(cyl(0.18, 0.18, 0.02, 12), M.tierra, { p: [0, 0.29, 0] }));
  p.push(part(lumpy(sphere(0.2, 12, 9), 0.05), M.hoja, { p: [0, 0.42, 0] }));
  p.push(part(lumpy(sphere(0.13, 10, 8), 0.05), M.hojaClara, { p: [0.12, 0.5, 0.08] }));
  for (const [x, y, z] of [[0.08, 0.6, 0.02], [-0.12, 0.52, 0.1], [0.05, 0.48, 0.18], [-0.05, 0.56, -0.13]]) p.push(part(sphere(0.05, 8, 6), M.coral, { p: [x, y, z] }));
  return piece('maceta', p);
}
function birdhouse() {
  const p = [];
  p.push(part(box(0.07, 1.05, 0.07, 0.02), M.vigas, { p: [0, 0.52, 0] }));
  p.push(part(box(0.3, 0.3, 0.26, 0.04), M.crema, { p: [0, 1.2, 0] }));
  const roof = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
  roof.rotateZ(Math.PI / 2);
  roof.rotateX(-Math.PI / 2);
  roof.computeBoundingBox();
  const bb = roof.boundingBox;
  roof.translate(0, -bb.min.y, 0);
  roof.scale(0.4 / 1, 0.18 / (bb.max.y - bb.min.y), 0.38 / (bb.max.z - bb.min.z));
  roof.computeVertexNormals();
  p.push(part(roof, M.teja, { p: [0, 1.35, 0], r: [0, Math.PI / 2, 0] }));
  p.push(part(cyl(0.05, 0.05, 0.02, 12), M.oscuro, { p: [0, 1.23, 0.135], r: [Math.PI / 2, 0, 0] }));
  p.push(part(cyl(0.012, 0.012, 0.1, 6), M.vigas, { p: [0, 1.13, 0.17], r: [Math.PI / 2, 0, 0] }));
  return piece('caseta-pajaros', p);
}

// ---------- Exportar ----------
const root = new THREE.Group();
root.name = 'Jardin';
root.add(
  house(),
  tree(),
  smallTree(),
  pine(),
  bush('arbusto', false),
  bush('arbusto-flor', true),
  flowers('flores-0', M.rosa, M.blanco, 11),
  flowers('flores-1', M.amarillo, M.naranja, 23),
  flowers('flores-2', M.lila, M.coral, 37),
  rock('roca', [[0, 0, 0.36, 0.7, M.piedra], [0.32, 0.18, 0.16, 0.8, M.piedraOscura]]),
  rock('roca-grupo', [[0, 0, 0.3, 0.75, M.piedraOscura], [0.3, -0.2, 0.22, 0.8, M.piedra], [-0.22, 0.25, 0.18, 0.8, M.piedra], [0.18, 0.3, 0.12, 0.9, M.piedraOscura]]),
  stone(),
  fence(),
  piece('poste', fencePost()),
  gate(),
  bed(),
  lamp(),
  bench(),
  barrel(),
  pot(),
  birdhouse(),
);

const exporter = new GLTFExporter();
const glb = await exporter.parseAsync(root, { binary: true });
// Compresión: posiciones y normales en enteros cortos y mallas comprimidas con meshopt
// (la app lo descomprime con el decodificador de three). Mismo aspecto, mucho menos peso.
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new WebIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.readBinary(new Uint8Array(glb));
await doc.transform(quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
const packed = await io.writeBinary(doc);
const out = new URL('../public/models/jardin.glb', import.meta.url);
writeFileSync(out, packed);
console.log(`sin comprimir ${(glb.byteLength / 1024).toFixed(1)} KB → comprimido ${(packed.byteLength / 1024).toFixed(1)} KB`);
let tris = 0;
root.traverse((o) => {
  if (o.isMesh) tris += o.geometry.index.count / 3;
});
console.log(`jardin.glb: ${(glb.byteLength / 1024).toFixed(1)} KB, ${root.children.length} piezas, ${tris} triángulos`);
for (const c of root.children) {
  let t = 0;
  c.traverse((o) => o.isMesh && (t += o.geometry.index.count / 3));
  console.log(`  ${c.name}: ${c.children.length} mallas, ${t} triángulos`);
}
