// Catálogo de objetos y recursos (semillas, cosechas…). Solo datos.

export type ItemDef = {
  id: string;
  name: string;
  kind: 'semilla' | 'cosecha' | 'recurso';
  maxStack?: number; // sin límite si no se indica
};

const registry = new Map<string, ItemDef>();

export function registerItem(def: ItemDef): void {
  registry.set(def.id, def);
}

export function getItem(id: string): ItemDef | undefined {
  return registry.get(id);
}

export function listItems(): ItemDef[] {
  return [...registry.values()];
}
