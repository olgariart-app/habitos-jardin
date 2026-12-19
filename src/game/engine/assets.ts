// Carga de modelos 3D (GLB) con caché y recuento de uso: cada modelo se descarga una vez,
// se comparte entre quien lo use y se libera cuando nadie lo necesita. Los archivos .glb se
// guardan además en la caché sin conexión de la app (service worker).
import { useEffect, useState } from 'react';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { disposeObject } from './dispose';

type Entry = { promise: Promise<Object3D>; scene: Object3D | null; users: number };
const cache = new Map<string, Entry>();
let loader: GLTFLoader | null = null;

function acquire(url: string): Entry {
  let e = cache.get(url);
  if (!e) {
    // Los modelos del escenario van comprimidos con meshopt (ver tools/make-garden-glb.mjs).
    loader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const entry: Entry = { promise: Promise.resolve(null as unknown as Object3D), scene: null, users: 0 };
    entry.promise = loader.loadAsync(url).then((gltf) => {
      entry.scene = gltf.scene;
      return gltf.scene;
    });
    cache.set(url, entry);
    e = entry;
  }
  e.users++;
  return e;
}

function release(url: string): void {
  const e = cache.get(url);
  if (!e) return;
  e.users--;
  if (e.users <= 0) {
    cache.delete(url);
    if (e.scene) disposeObject(e.scene);
  }
}

/** Modelo listo para colocar en la escena (una copia que comparte geometría), o null mientras carga. */
export function useModel(url: string | null): Object3D | null {
  const [obj, setObj] = useState<Object3D | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const e = acquire(url);
    e.promise.then(
      (scene) => alive && setObj(scene.clone(true)),
      () => alive && setObj(null), // si falla, quien lo usa muestra su forma provisional
    );
    return () => {
      alive = false;
      setObj(null);
      release(url);
    };
  }, [url]);
  return obj;
}

/** Libera todo (al salir de «Mi mundo»). */
export function releaseAllModels(): void {
  for (const e of cache.values()) if (e.scene) disposeObject(e.scene);
  cache.clear();
}

/** Para pruebas: cuántos modelos hay en memoria. */
export const loadedModelCount = () => cache.size;
