// Catálogo de personalización (bazar del pueblo): ropa y accesorios del personaje, y
// decoración para el jardín, la casa y el restaurante. Solo datos: precio, en qué zonas se
// puede colocar, su huella en el suelo y si se puede girar. Su aspecto en 3D se elige aparte
// por `model` (src/game/decor): cambiar un modelo no cambia nada de lo guardado.
// Añadir un objeto = registrar su ficha; la tienda, el inventario y la colocación no cambian.

export type DecorCategoryId = 'ropa' | 'accesorios' | 'deco-jardin' | 'deco-casa' | 'deco-restaurante';

export const DECOR_CATEGORIES: { id: DecorCategoryId; name: string }[] = [
  { id: 'ropa', name: 'Ropa' },
  { id: 'accesorios', name: 'Accesorios' },
  { id: 'deco-jardin', name: 'Jardín' },
  { id: 'deco-casa', name: 'Casa' },
  { id: 'deco-restaurante', name: 'Restaurante' },
];

/**
 * Cómo se coloca un objeto. `layer`: 'suelo' (caminos, alfombras: se pisan y no estorban) u
 * 'objeto' (estorba el paso). `scenes`: zonas en las que se puede poner.
 */
export type Placement = { scenes: string[]; w: number; d: number; rotatable: boolean; layer: 'suelo' | 'objeto' };

export type DecorDef = {
  id: string;
  name: string;
  plural: string;
  category: DecorCategoryId;
  price: number;
  model: string; // aspecto (lo interpreta src/game/decor)
  /** Ropa y accesorios: se tiene uno o ninguno. La decoración se puede comprar varias veces. */
  unique?: boolean;
  placement?: Placement;
};

const registry = new Map<string, DecorDef>();

export function registerDecor(def: DecorDef): void {
  registry.set(def.id, def);
}

export function getDecor(id: string): DecorDef | undefined {
  return registry.get(id);
}

export function listDecor(): DecorDef[] {
  return [...registry.values()];
}

/** Objetos que se pueden colocar en una zona. */
export function decorForScene(sceneId: string): DecorDef[] {
  return listDecor().filter((d) => d.placement?.scenes.includes(sceneId));
}

/** El bazar del pueblo: su nombre y las categorías que vende (todo el catálogo). */
export const BAZAAR = { id: 'bazar', name: 'Bazar del pueblo' };

// --- Objetos -------------------------------------------------------------------------------

const GARDEN = ['jardin'];
const LOFT = ['casa-loft'];
const RESTAURANT = ['casa-baja'];
const HOME = ['casa-loft', 'casa-baja'];

export const DECOR: DecorDef[] = [
  // Ropa y accesorios (se guardan; vestir al personaje llegará más adelante).
  { id: 'delantal', name: 'Delantal de cocina', plural: 'Delantales de cocina', category: 'ropa', price: 25, model: 'delantal', unique: true },
  { id: 'jersey', name: 'Jersey de lana', plural: 'Jerseys de lana', category: 'ropa', price: 30, model: 'jersey', unique: true },
  { id: 'sombrero-paja', name: 'Sombrero de paja', plural: 'Sombreros de paja', category: 'accesorios', price: 20, model: 'sombrero', unique: true },
  { id: 'panuelo', name: 'Pañuelo', plural: 'Pañuelos', category: 'accesorios', price: 10, model: 'panuelo', unique: true },
  // Jardín
  {
    id: 'arbol-joven',
    name: 'Árbol joven',
    plural: 'Árboles jóvenes',
    category: 'deco-jardin',
    price: 30,
    model: 'arbol',
    placement: { scenes: GARDEN, w: 1, d: 1, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'arbusto',
    name: 'Arbusto',
    plural: 'Arbustos',
    category: 'deco-jardin',
    price: 15,
    model: 'arbusto',
    placement: { scenes: GARDEN, w: 1, d: 1, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'macizo-flores',
    name: 'Macizo de flores',
    plural: 'Macizos de flores',
    category: 'deco-jardin',
    price: 10,
    model: 'flores',
    placement: { scenes: GARDEN, w: 1, d: 1, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'losa-camino',
    name: 'Losa de camino',
    plural: 'Losas de camino',
    category: 'deco-jardin',
    price: 3,
    model: 'losa',
    placement: { scenes: GARDEN, w: 1, d: 1, rotatable: false, layer: 'suelo' },
  },
  {
    id: 'valla',
    name: 'Valla de madera',
    plural: 'Vallas de madera',
    category: 'deco-jardin',
    price: 8,
    model: 'valla',
    placement: { scenes: GARDEN, w: 1.5, d: 0.5, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'banco',
    name: 'Banco',
    plural: 'Bancos',
    category: 'deco-jardin',
    price: 25,
    model: 'banco',
    placement: { scenes: GARDEN, w: 1.5, d: 0.75, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'farol',
    name: 'Farol',
    plural: 'Faroles',
    category: 'deco-jardin',
    price: 20,
    model: 'farol',
    placement: { scenes: GARDEN, w: 0.5, d: 0.5, rotatable: false, layer: 'objeto' },
  },
  {
    id: 'maceta',
    name: 'Maceta',
    plural: 'Macetas',
    category: 'deco-jardin',
    price: 8,
    model: 'maceta',
    placement: { scenes: GARDEN, w: 0.5, d: 0.5, rotatable: true, layer: 'objeto' },
  },
  // Casa (loft)
  {
    id: 'alfombra',
    name: 'Alfombra',
    plural: 'Alfombras',
    category: 'deco-casa',
    price: 20,
    model: 'alfombra',
    placement: { scenes: HOME, w: 2, d: 1.5, rotatable: true, layer: 'suelo' },
  },
  {
    id: 'sillon',
    name: 'Sillón',
    plural: 'Sillones',
    category: 'deco-casa',
    price: 35,
    model: 'sillon',
    placement: { scenes: LOFT, w: 1, d: 1, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'lampara-pie',
    name: 'Lámpara de pie',
    plural: 'Lámparas de pie',
    category: 'deco-casa',
    price: 25,
    model: 'lampara',
    placement: { scenes: HOME, w: 0.5, d: 0.5, rotatable: false, layer: 'objeto' },
  },
  {
    id: 'estanteria',
    name: 'Estantería',
    plural: 'Estanterías',
    category: 'deco-casa',
    price: 30,
    model: 'estanteria',
    placement: { scenes: LOFT, w: 1.5, d: 0.5, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'mesita',
    name: 'Mesita baja',
    plural: 'Mesitas bajas',
    category: 'deco-casa',
    price: 20,
    model: 'mesita',
    placement: { scenes: LOFT, w: 1, d: 0.75, rotatable: true, layer: 'objeto' },
  },
  // Restaurante
  {
    id: 'planta-interior',
    name: 'Planta de interior',
    plural: 'Plantas de interior',
    category: 'deco-restaurante',
    price: 12,
    model: 'planta',
    placement: { scenes: HOME, w: 0.5, d: 0.5, rotatable: true, layer: 'objeto' },
  },
  {
    id: 'jarron-flores',
    name: 'Jarrón con flores',
    plural: 'Jarrones con flores',
    category: 'deco-restaurante',
    price: 15,
    model: 'jarron',
    placement: { scenes: RESTAURANT, w: 0.5, d: 0.5, rotatable: false, layer: 'objeto' },
  },
];
DECOR.forEach(registerDecor);
